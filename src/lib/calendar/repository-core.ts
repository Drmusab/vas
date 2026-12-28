// Framework-Independent Canonical Calendar Repository Core (CAL-01 Slices 1–2, D1–D4).
// Single canonical owner of session-only CalendarSchedulingWindow entities (manual production bookings
// AND canonical Distribution publication scheduling windows — clearly separated by metadata).
// Routes every mutation through the shared validation contract (`validation.ts`), supports non-mutating
// Schedule Impact Previews with stale-preview rejection, revision-safe Undo/Redo that never restores
// revoked authorizations or alters immutable delivery history, and live V27/V30 authorization invalidation.

import type { ChannelsFixtureDataset } from '../channels/domain.ts';
import { invalidateAuthorizationsForSchedulingChange } from '../channels/engine.ts';
import {
  invalidatePublishingAuthorizationsForCalendarChange,
  type Release as PublishingV30Release,
} from '../channels/publishing/repository.ts';
import type { ReadinessSnapshotLike } from '../channels/scoped-bridge.ts';
import { createLatestLoader, type CatalogState, type LatestLoader } from '../workspaces/catalog.ts';
import type { ScopedRunwaySchedule } from '../workspaces/runway-calendar.ts';
import { buildCalendarReadSnapshot, type CalendarProjectionSources } from './adapters.ts';
import { evaluateCalendarConflicts } from './conflicts.ts';
import {
  detachAndFreeze,
  freezeDetached,
  type CalendarAuditEntry,
  type CalendarBookingInput,
  type CalendarBookingRef,
  type CalendarCommandResult,
  type CalendarConflictFinding,
  type CalendarDistributionScheduleInput,
  type CalendarOperationKind,
  type CalendarReadQuery,
  type CalendarReadSnapshot,
  type CalendarRescheduleWindowInput,
  type CalendarScheduleImpactPreview,
  type CalendarSchedulingWindow,
  type CalendarScopeQuery,
  type CalendarWindowRef,
} from './model.ts';
import { parseStrictUtcMs, systemClock, type TemporalClock } from './time.ts';
import {
  inspectDownstreamReleaseImpact,
  previewSchedulingChange,
  validateSchedulingOperation,
  verifyPreviewFreshness,
  type SchedulingValidationRequest,
  type SchedulingValidationSources,
} from './validation.ts';

export interface CalendarCommandContext {
  readonly catalog: CatalogState;
  readonly runwaySchedules?: readonly ScopedRunwaySchedule[];
  readonly channelsDataset?: ChannelsFixtureDataset;
  readonly publishingV30Items?: readonly PublishingV30Release[];
  readonly readinessSnapshot?: ReadinessSnapshotLike | null;
  readonly allowNonCatalogLegacyWorkspace?: boolean;
}

interface ReversibleHistoryEntry {
  readonly commandId: string;
  readonly operation: CalendarOperationKind;
  readonly workspaceId: string;
  readonly projectId: string | null;
  readonly windowId: string;
  /** Snapshot of the window immediately BEFORE this operation (`null` when newly created). */
  readonly previousWindow: CalendarSchedulingWindow | null;
  /** Snapshot of the window immediately AFTER this operation. */
  readonly nextWindow: CalendarSchedulingWindow;
  /** Expected live revision required for this entry to apply without intervening drift. */
  readonly expectedLiveRevision: number;
}

const MAX_UNDO_HISTORY = 50;
const MAX_PROJECTION_CACHE = 24;
const MAX_CONFLICT_CACHE = 16;
const LIVE_CACHE_TTL_MS = 5_000;

interface CacheEntry<T> {
  readonly value: T;
  readonly expiresAtMs: number | null;
}

function buildSourceFingerprint(params: {
  readonly repoRevision: number;
  readonly clockIso: string;
  readonly catalog: CatalogState;
  readonly runwaySchedules?: readonly ScopedRunwaySchedule[];
  readonly channelsDataset?: ChannelsFixtureDataset;
  readonly publishingV30Items?: readonly PublishingV30Release[];
}): string {
  const wsPart = params.catalog.workspaces
    .map((w) => `${w.workspaceId}@${w.revision}:${w.archived ? 1 : 0}`)
    .join(',');
  const projPart = params.catalog.projects
    .map(
      (p) =>
        `${p.workspaceId}/${p.projectId}@${p.revision}:${p.status}:${p.archived ? 1 : 0}:${p.milestones.length}`,
    )
    .join(',');
  const rwPart = (params.runwaySchedules ?? [])
    .map((r) => `${r.workspaceId}/${r.projectId}@${r.revision}:${r.result.rows.length}`)
    .join(',');
  const ds = params.channelsDataset;
  const chPart = ds
    ? `${ds.evaluationClockIso}|c${ds.connections.length}|e${ds.calendarEvents.length}|r${ds.releasePackages.map((r) => `${r.revisionId}:${r.status}`).join(',')}|a${ds.authorizations.map((a) => `${a.id}:${a.revoked ? 1 : 0}`).join(',')}|p${ds.publicationRecords.length}|d${ds.distributionPlans?.length ?? 0}`
    : 'none';
  const v30Part = (params.publishingV30Items ?? [])
    .map(
      (item) =>
        `${item.id}@${item.head.id}:${item.history.length}:${item.events.length}:${item.attempts.length}:${item.locked ? 1 : 0}:${item.held ? 1 : 0}`,
    )
    .join(',');
  return `${params.repoRevision}|${params.clockIso}|${wsPart}|${projPart}|${rwPart}|${chPart}|${v30Part}`;
}

export class CalendarRepositoryCore {
  private _windows: readonly CalendarSchedulingWindow[] = [];
  private clock: TemporalClock = systemClock();
  private _usesSystemClock = true;
  private readonly scopeLoader: LatestLoader<string, CalendarReadSnapshot> = createLatestLoader();
  private _revision = 0;
  private _commandSeq = 0;
  private _undoStack: ReversibleHistoryEntry[] = [];
  private _redoStack: ReversibleHistoryEntry[] = [];
  private _auditLog: CalendarAuditEntry[] = [];
  private readonly _projectionCache = new Map<string, CacheEntry<CalendarReadSnapshot>>();
  private readonly _conflictCache = new Map<
    string,
    CacheEntry<readonly CalendarConflictFinding[]>
  >();

  private clearReadCaches(): void {
    this._projectionCache.clear();
    this._conflictCache.clear();
  }

  private earliestWindowTransitionMs(nowMs: number): number {
    let earliest = Infinity;
    for (const w of this._windows) {
      const pw = w.permittedWindow;
      if (!pw) continue;
      const openMs = parseStrictUtcMs(pw.openUtcIso);
      const endMs = parseStrictUtcMs(pw.endUtcIso);
      if (Number.isFinite(openMs) && openMs > nowMs && openMs < earliest) earliest = openMs;
      if (Number.isFinite(endMs) && endMs > nowMs && endMs < earliest) earliest = endMs;
      if (pw.policy === 'grace' && pw.graceSeconds > 0 && Number.isFinite(endMs)) {
        const effEnd = endMs + pw.graceSeconds * 1000;
        if (effEnd > nowMs && effEnd < earliest) earliest = effEnd;
      }
    }
    return earliest;
  }

  constructor(initialWindows: readonly CalendarSchedulingWindow[] = [], clock?: TemporalClock) {
    this._windows = detachAndFreeze([...initialWindows]);
    if (clock) {
      this.clock = clock;
      this._usesSystemClock = false;
    }
  }

  get revision(): number {
    return this._revision;
  }

  get canUndo(): boolean {
    return this._undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this._redoStack.length > 0;
  }

  /** Returns deeply frozen, detached copies of canonical Calendar windows. */
  get windows(): readonly CalendarSchedulingWindow[] {
    return detachAndFreeze(this._windows);
  }

  /** Returns deeply frozen, detached append-only audit trail of all Calendar command outcomes. */
  get auditLog(): readonly CalendarAuditEntry[] {
    return detachAndFreeze(this._auditLog);
  }

  setClock(clock: TemporalClock): void {
    this.clock = clock;
    this._usesSystemClock = false;
    this.clearReadCaches();
  }

  nowIso(): string {
    return this.clock.nowIso();
  }

  /**
   * Look up a single canonical scheduling window strictly within an exact workspaceId scope (D2).
   * Matches either exact window ID or `sourceRequestRef` for non-cancelled Distribution windows.
   */
  findWindow(workspaceId: string, windowId: string): CalendarSchedulingWindow | undefined {
    const match = this._windows.find(
      (w) =>
        w.workspaceId === workspaceId &&
        (w.id === windowId || (w.sourceRequestRef === windowId && w.status !== 'cancelled')),
    );
    return match ? detachAndFreeze(match) : undefined;
  }

  private buildValidationSources(ctx: CalendarCommandContext): SchedulingValidationSources {
    return {
      catalog: ctx.catalog,
      runwaySchedules: ctx.runwaySchedules ?? [],
      canonicalWindows: this._windows,
      repositoryRevision: this._revision,
      channelsDataset: ctx.channelsDataset,
      publishingV30Items: ctx.publishingV30Items,
      readinessSnapshot: ctx.readinessSnapshot,
      clockIso: this.nowIso(),
    };
  }

  private nextId(prefix: string): string {
    let seq = this._revision + 1;
    while (this._windows.some((w) => w.id === `${prefix}-${seq}`)) seq += 1;
    return `${prefix}-${seq}`;
  }

  private nextCommandId(): string {
    this._commandSeq += 1;
    return `CAL-CMD-${this._commandSeq}`;
  }

  private appendAudit(
    entry: Omit<CalendarAuditEntry, 'id' | 'occurredAtUtcIso'>,
  ): CalendarAuditEntry {
    const full = detachAndFreeze<CalendarAuditEntry>({
      ...entry,
      id: `CAL-AUD-${this._auditLog.length + 1}`,
      occurredAtUtcIso: this.nowIso(),
    });
    this._auditLog = [...this._auditLog, full];
    return full;
  }

  private pushUndo(entry: ReversibleHistoryEntry): void {
    this._undoStack = [...this._undoStack.slice(-(MAX_UNDO_HISTORY - 1)), entry];
    this._redoStack = [];
  }

  private replaceWindow(next: CalendarSchedulingWindow): CalendarSchedulingWindow {
    this._windows = detachAndFreeze([
      ...this._windows.filter(
        (window) => window.id !== next.id || window.workspaceId !== next.workspaceId,
      ),
      next,
    ]);
    this._revision += 1;
    this.clearReadCaches();
    return detachAndFreeze(next);
  }

  /**
   * Invalidates active un-dispatched V27 & V30 release authorizations whenever a Calendar
   * window changes or is cancelled. NEVER rewrites immutable release snapshots, NEVER reactivates
   * revoked authorizations, and strictly preserves historical delivery receipts & timestamps.
   */
  private invalidateLinkedAuthorizations(
    ctx: CalendarCommandContext,
    workspaceId: string,
    refs: readonly (string | null | undefined)[],
  ): {
    readonly invalidatedV27ReleaseRevisionIds: readonly string[];
    readonly invalidatedV27AuthorizationIds: readonly string[];
    readonly invalidatedV30ReleaseIds: readonly string[];
    readonly invalidatedV30AuthorizationIds: readonly string[];
  } {
    const ds = ctx.channelsDataset;
    const uniqueRefs = [...new Set(refs.filter((r): r is string => Boolean(r)))];
    if (!ds || uniqueRefs.length === 0) {
      return {
        invalidatedV27ReleaseRevisionIds: [],
        invalidatedV27AuthorizationIds: [],
        invalidatedV30ReleaseIds: [],
        invalidatedV30AuthorizationIds: [],
      };
    }

    const v27RelIds = new Set<string>();
    const v27AuthIds = new Set<string>();
    const v30RelIds = new Set<string>();
    const v30AuthIds = new Set<string>();

    for (const calRef of uniqueRefs) {
      const inv27 = invalidateAuthorizationsForSchedulingChange({
        workspaceId,
        calendarEventId: calRef,
        releases: ds.releasePackages,
        authorizations: ds.authorizations,
        publications: ds.publicationRecords,
      });
      if (
        inv27.invalidatedReleaseRevisionIds.length > 0 ||
        inv27.invalidatedAuthorizationIds.length > 0
      ) {
        ds.releasePackages = [...inv27.nextReleases];
        ds.authorizations = [...inv27.nextAuthorizations];
        for (const id of inv27.invalidatedReleaseRevisionIds) v27RelIds.add(id);
        for (const id of inv27.invalidatedAuthorizationIds) v27AuthIds.add(id);
      }

      if (ctx.publishingV30Items && ctx.publishingV30Items.length > 0) {
        const inv30 = invalidatePublishingAuthorizationsForCalendarChange(
          ds,
          ctx.publishingV30Items,
          workspaceId,
          calRef,
        );
        for (const id of inv30.invalidatedReleaseIds) v30RelIds.add(id);
        for (const id of inv30.invalidatedAuthorizationIds) v30AuthIds.add(id);
      }
    }

    return {
      invalidatedV27ReleaseRevisionIds: [...v27RelIds],
      invalidatedV27AuthorizationIds: [...v27AuthIds],
      invalidatedV30ReleaseIds: [...v30RelIds],
      invalidatedV30AuthorizationIds: [...v30AuthIds],
    };
  }

  private findEditableBooking(ref: CalendarBookingRef): CalendarSchedulingWindow {
    const booking = this._windows.find(
      (window) =>
        window.id === ref.windowId &&
        window.workspaceId === ref.workspaceId &&
        window.projectId === ref.projectId,
    );
    if (
      !booking ||
      !booking.bookingKind ||
      booking.readOnly ||
      booking.provenance !== 'calendar-repository' ||
      booking.channelRef !== null ||
      booking.sourceRequestRef !== null ||
      booking.status !== 'confirmed'
    ) {
      throw new Error('This production booking is unavailable for editing.');
    }
    if (booking.revision !== ref.expectedRevision) {
      throw new Error('The booking has changed. Reopen it before making further changes.');
    }
    return booking;
  }

  private buildBookingValidationRequest(
    input: CalendarBookingInput,
    previous: CalendarSchedulingWindow | null,
    ref?: CalendarBookingRef,
  ): SchedulingValidationRequest {
    return {
      operation: ref ? 'reschedule-booking' : 'create-booking',
      workspaceId: input.workspaceId,
      projectId: input.projectId,
      targetWindow: previous,
      expectedWindowRevision: ref?.expectedRevision ?? null,
      title: input.title,
      bookingKind: input.kind,
      channelRef: null,
      sourceRequestRef: null,
      day: input.day,
      time: input.time,
      zone: input.zone,
      durationMinutes: input.durationMinutes,
      disambiguation: input.disambiguation,
      windowPolicy: 'strict',
      graceSeconds: 0,
      resourceRefs: input.resourceRefs ?? [],
    };
  }

  // -------------------------------------------------------------------------
  // 1. Scope-Wide Conflict Inspection (Complete Scope, Never Visible-Only)
  // -------------------------------------------------------------------------

  evaluateConflicts(
    ctx: CalendarCommandContext,
    scope: CalendarScopeQuery,
  ): readonly CalendarConflictFinding[] {
    const nowMs = this.clock.nowMs();
    const fp = buildSourceFingerprint({
      repoRevision: this._revision,
      clockIso: this._usesSystemClock ? 'live' : this.nowIso(),
      catalog: ctx.catalog,
      runwaySchedules: ctx.runwaySchedules,
      channelsDataset: ctx.channelsDataset,
      publishingV30Items: ctx.publishingV30Items,
    });
    const cacheKey = `${scope.mode}:${'workspaceId' in scope ? (scope.workspaceId ?? '') : ''}:${'projectId' in scope ? (scope.projectId ?? '') : ''}|${fp}`;
    const cached = this._conflictCache.get(cacheKey);
    if (cached && (cached.expiresAtMs === null || nowMs < cached.expiresAtMs)) {
      this._conflictCache.delete(cacheKey);
      this._conflictCache.set(cacheKey, cached);
      return cached.value;
    }
    const evaluated = freezeDetached(
      evaluateCalendarConflicts(
        {
          catalog: ctx.catalog,
          runwaySchedules: ctx.runwaySchedules ?? [],
          canonicalWindows: this._windows,
          channelsDataset: ctx.channelsDataset,
          clockIso: new Date(nowMs).toISOString(),
        },
        scope,
      ),
    );
    if (this._conflictCache.size >= MAX_CONFLICT_CACHE) {
      const oldest = this._conflictCache.keys().next().value;
      if (oldest !== undefined) this._conflictCache.delete(oldest);
    }
    const expiresAtMs = this._usesSystemClock
      ? Math.min(nowMs + LIVE_CACHE_TTL_MS, this.earliestWindowTransitionMs(nowMs))
      : null;
    this._conflictCache.set(cacheKey, { value: evaluated, expiresAtMs });
    return evaluated;
  }

  // -------------------------------------------------------------------------
  // 2. Manual Creative Production Bookings (Unified Validation + Preview + Undo)
  // -------------------------------------------------------------------------

  previewBooking(
    ctx: CalendarCommandContext,
    input: CalendarBookingInput,
    ref?: CalendarBookingRef,
  ): CalendarScheduleImpactPreview {
    const previous = ref
      ? (this._windows.find(
          (w) =>
            w.id === ref.windowId &&
            w.workspaceId === ref.workspaceId &&
            w.projectId === ref.projectId,
        ) ?? null)
      : null;
    return previewSchedulingChange(
      this.buildValidationSources(ctx),
      this.buildBookingValidationRequest(input, previous, ref),
    );
  }

  /**
   * Create or reschedule one workspace-owned creative production booking through the shared
   * validation contract. Preserves exact Slice 1.1 call signature and error semantics while
   * adding optional full-scope context, stale-preview rejection, and reversible undo history.
   */
  saveBooking(
    catalog: CatalogState,
    input: CalendarBookingInput,
    ref?: CalendarBookingRef,
    extraCtx?: Omit<CalendarCommandContext, 'catalog'>,
    preview?: CalendarScheduleImpactPreview,
  ): CalendarSchedulingWindow {
    const previous = ref ? this.findEditableBooking(ref) : null;
    if (previous && previous.workspaceId !== input.workspaceId) {
      throw new Error('A booking cannot be moved to a different workspace.');
    }

    const ctx: CalendarCommandContext = { catalog, ...extraCtx };
    const sources = this.buildValidationSources(ctx);
    const req = this.buildBookingValidationRequest(input, previous, ref);
    const evaluated = validateSchedulingOperation(sources, req);

    if (preview) {
      const freshness = verifyPreviewFreshness(preview, evaluated.validation.evaluatedRevisions);
      if (!freshness.fresh) {
        this.appendAudit({
          operation: req.operation,
          outcome: 'rejected',
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          windowId: previous?.id ?? null,
          fromRevision: previous?.revision ?? null,
          toRevision: null,
          invalidatedAuthorizationIds: [],
          reasonCodes: ['STALE_PREVIEW'],
          summary: `Rejected stale preview ${preview.previewId}: ${freshness.driftedKeys.join(', ')}.`,
        });
        throw new Error(
          `Preview is stale and cannot be committed (${freshness.driftedKeys.join(', ')}). Review a fresh preview.`,
        );
      }
    }

    if (
      !evaluated.validation.ok ||
      !evaluated.resolvedSchedule ||
      !evaluated.resolvedPermittedWindow
    ) {
      const first = evaluated.validation.hardBlockers[0] ?? evaluated.validation.unknowns[0];
      this.appendAudit({
        operation: req.operation,
        outcome: 'rejected',
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        windowId: previous?.id ?? null,
        fromRevision: previous?.revision ?? null,
        toRevision: null,
        invalidatedAuthorizationIds: [],
        reasonCodes: evaluated.validation.hardBlockers.map((b) => b.code),
        summary: first?.summary ?? 'Booking validation failed.',
      });
      // Map canonical finding to crisp user-facing message preserving Slice 1.1 error contract
      if (first?.code === 'WORKSPACE_ARCHIVED' || first?.code === 'WORKSPACE_NOT_FOUND') {
        throw new Error('Select an active workspace before booking time.');
      }
      if (
        first?.code === 'PROJECT_NOT_FOUND_OR_FOREIGN' ||
        first?.code === 'PROJECT_NOT_EDITABLE'
      ) {
        throw new Error('Choose a Draft or Active project in this workspace.');
      }
      if (first?.code === 'INVALID_BOOKING_KIND') {
        throw new Error('Choose a booking type.');
      }
      throw new Error(first?.summary ?? 'Booking validation failed.');
    }

    const now = this.nowIso();
    const id = previous?.id ?? this.nextId('CAL-BKG');
    const nextWindow: CalendarSchedulingWindow = {
      id,
      revision: (previous?.revision ?? 0) + 1,
      workspaceId: input.workspaceId,
      projectId: input.projectId,
      channelRef: null,
      title: input.title.trim(),
      bookingKind: input.kind,
      schedule: evaluated.resolvedSchedule,
      permittedWindow: evaluated.resolvedPermittedWindow,
      status: 'confirmed',
      sourceRequestRef: null,
      waveRef: null,
      intentRef: null,
      planRevisionRef: null,
      bindingRevisionRef: null,
      ...(input.resourceRefs && input.resourceRefs.length > 0
        ? { resourceRefs: [...input.resourceRefs] }
        : {}),
      ownerModule: 'Calendar',
      provenance: 'calendar-repository',
      readOnly: false,
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
    };

    const saved = this.replaceWindow(nextWindow);
    const commandId = this.nextCommandId();
    this.pushUndo({
      commandId,
      operation: req.operation,
      workspaceId: saved.workspaceId,
      projectId: saved.projectId,
      windowId: saved.id,
      previousWindow: previous ? detachAndFreeze(previous) : null,
      nextWindow: saved,
      expectedLiveRevision: saved.revision,
    });
    this.appendAudit({
      operation: req.operation,
      outcome: 'committed',
      workspaceId: saved.workspaceId,
      projectId: saved.projectId,
      windowId: saved.id,
      fromRevision: previous?.revision ?? null,
      toRevision: saved.revision,
      invalidatedAuthorizationIds: [],
      reasonCodes: [],
      summary: `${previous ? 'Rescheduled' : 'Created'} production booking "${saved.title}" (${saved.id} r${saved.revision}).`,
    });
    return saved;
  }

  cancelBooking(
    catalog: CatalogState,
    ref: CalendarBookingRef,
    extraCtx?: Omit<CalendarCommandContext, 'catalog'>,
    preview?: CalendarScheduleImpactPreview,
  ): CalendarSchedulingWindow {
    const previous = this.findEditableBooking(ref);
    const ctx: CalendarCommandContext = { catalog, ...extraCtx };
    const sources = this.buildValidationSources(ctx);
    const req: SchedulingValidationRequest = {
      operation: 'cancel-booking',
      workspaceId: previous.workspaceId,
      projectId: previous.projectId,
      targetWindow: previous,
      expectedWindowRevision: ref.expectedRevision,
    };
    const evaluated = validateSchedulingOperation(sources, req);

    if (preview) {
      const freshness = verifyPreviewFreshness(preview, evaluated.validation.evaluatedRevisions);
      if (!freshness.fresh) {
        throw new Error(
          `Preview is stale and cannot be committed (${freshness.driftedKeys.join(', ')}).`,
        );
      }
    }

    if (!evaluated.validation.ok) {
      const first = evaluated.validation.hardBlockers[0];
      if (first?.code === 'WORKSPACE_ARCHIVED' || first?.code === 'WORKSPACE_NOT_FOUND') {
        throw new Error('Select an active workspace before booking time.');
      }
      if (
        first?.code === 'PROJECT_NOT_FOUND_OR_FOREIGN' ||
        first?.code === 'PROJECT_NOT_EDITABLE'
      ) {
        throw new Error('Choose a Draft or Active project in this workspace.');
      }
      throw new Error(first?.summary ?? 'Unable to cancel booking.');
    }

    const cancelled = this.replaceWindow({
      ...previous,
      revision: previous.revision + 1,
      status: 'cancelled',
      updatedAt: this.nowIso(),
    });
    const commandId = this.nextCommandId();
    this.pushUndo({
      commandId,
      operation: 'cancel-booking',
      workspaceId: cancelled.workspaceId,
      projectId: cancelled.projectId,
      windowId: cancelled.id,
      previousWindow: detachAndFreeze(previous),
      nextWindow: cancelled,
      expectedLiveRevision: cancelled.revision,
    });
    this.appendAudit({
      operation: 'cancel-booking',
      outcome: 'committed',
      workspaceId: cancelled.workspaceId,
      projectId: cancelled.projectId,
      windowId: cancelled.id,
      fromRevision: previous.revision,
      toRevision: cancelled.revision,
      invalidatedAuthorizationIds: [],
      reasonCodes: [],
      summary: `Cancelled production booking "${cancelled.title}" (${cancelled.id} r${cancelled.revision}).`,
    });
    return cancelled;
  }

  // -------------------------------------------------------------------------
  // 3. Distribution → Calendar Canonical Scheduling Windows (Propose / Confirm / Reschedule / Cancel)
  //    Never silently confirms Distribution requests or mutates immutable DistributionIntentPayload!
  // -------------------------------------------------------------------------

  private buildDistributionProposalRequest(
    ctx: CalendarCommandContext,
    input: CalendarDistributionScheduleInput,
  ): {
    readonly existing: CalendarSchedulingWindow | null;
    readonly req: SchedulingValidationRequest;
  } {
    const existing =
      this._windows.find(
        (w) =>
          w.workspaceId === input.workspaceId &&
          w.sourceRequestRef === input.calendarRequestRef &&
          w.status !== 'cancelled',
      ) ?? null;
    return {
      existing,
      req: {
        operation: 'propose-distribution-window',
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        targetWindow: existing,
        expectedWindowRevision: existing?.revision ?? null,
        expectedPlanRevisionRef: input.expectedPlanRevisionRef ?? null,
        expectedBindingRevisionRef: input.expectedBindingRevisionRef ?? null,
        title: input.title,
        channelRef: input.channelRef,
        sourceRequestRef: input.calendarRequestRef,
        waveRef: input.waveRef ?? null,
        intentRef: input.intentId ?? null,
        day: input.day,
        time: input.time,
        zone: input.zone,
        durationMinutes: input.durationMinutes,
        disambiguation: input.disambiguation,
        windowPolicy: input.windowPolicy ?? 'strict',
        graceSeconds: input.graceSeconds ?? 0,
        resourceRefs: input.resourceRefs ?? [],
        allowNonCatalogLegacyWorkspace: ctx.allowNonCatalogLegacyWorkspace,
      },
    };
  }

  previewDistributionProposal(
    ctx: CalendarCommandContext,
    input: CalendarDistributionScheduleInput,
  ): CalendarScheduleImpactPreview {
    const { req } = this.buildDistributionProposalRequest(ctx, input);
    return previewSchedulingChange(this.buildValidationSources(ctx), req);
  }

  /**
   * Idempotently creates or updates a `status: 'proposed'` canonical CalendarSchedulingWindow
   * for an unresolved Distribution calendarRequestRef. NEVER auto-confirms and NEVER modifies
   * immutable DistributionIntentPayload records.
   */
  proposeDistributionWindow(
    ctx: CalendarCommandContext,
    input: CalendarDistributionScheduleInput,
    preview?: CalendarScheduleImpactPreview,
  ): CalendarCommandResult {
    const sources = this.buildValidationSources(ctx);
    const { existing, req } = this.buildDistributionProposalRequest(ctx, input);
    const livePreview = previewSchedulingChange(sources, req);

    if (preview) {
      const freshness = verifyPreviewFreshness(preview, livePreview.expectedSourceRevisions);
      if (!freshness.fresh) {
        const auditEntry = this.appendAudit({
          operation: 'propose-distribution-window',
          outcome: 'rejected',
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          windowId: existing?.id ?? null,
          fromRevision: existing?.revision ?? null,
          toRevision: null,
          invalidatedAuthorizationIds: [],
          reasonCodes: ['STALE_PREVIEW'],
          summary: `Rejected stale preview ${preview.previewId}: ${freshness.driftedKeys.join(', ')}.`,
        });
        return {
          ok: false,
          reasonCodes: ['STALE_PREVIEW'],
          summary: auditEntry.summary,
          validation: livePreview.validation,
          preview: livePreview,
          auditEntry,
        };
      }
    }

    if (
      !livePreview.canCommit ||
      !livePreview.proposedSchedule ||
      !livePreview.proposedPermittedWindow
    ) {
      const codes = livePreview.validation.hardBlockers.map((b) => b.code);
      const summary =
        livePreview.validation.hardBlockers[0]?.summary ??
        'Distribution proposal validation failed.';
      const auditEntry = this.appendAudit({
        operation: 'propose-distribution-window',
        outcome: 'rejected',
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        windowId: existing?.id ?? null,
        fromRevision: existing?.revision ?? null,
        toRevision: null,
        invalidatedAuthorizationIds: [],
        reasonCodes: codes,
        summary,
      });
      return {
        ok: false,
        reasonCodes: codes,
        summary,
        validation: livePreview.validation,
        preview: livePreview,
        auditEntry,
      };
    }

    // Strict idempotency: identical request already projected with identical schedule & metadata -> return existing!
    if (
      existing &&
      existing.status === 'proposed' &&
      existing.title === input.title.trim() &&
      existing.channelRef === input.channelRef &&
      existing.permittedWindow?.openUtcIso === livePreview.proposedPermittedWindow.openUtcIso &&
      existing.permittedWindow?.endUtcIso === livePreview.proposedPermittedWindow.endUtcIso &&
      existing.permittedWindow?.zone === livePreview.proposedPermittedWindow.zone &&
      existing.permittedWindow?.policy === livePreview.proposedPermittedWindow.policy &&
      existing.permittedWindow?.graceSeconds === livePreview.proposedPermittedWindow.graceSeconds
    ) {
      const auditEntry = this.appendAudit({
        operation: 'propose-distribution-window',
        outcome: 'committed',
        workspaceId: existing.workspaceId,
        projectId: existing.projectId,
        windowId: existing.id,
        fromRevision: existing.revision,
        toRevision: existing.revision,
        invalidatedAuthorizationIds: [],
        reasonCodes: ['IDEMPOTENT_NO_OP'],
        summary: `Distribution proposal "${existing.id}" for ${input.calendarRequestRef} already matches current schedule (idempotent).`,
      });
      return {
        ok: true,
        window: detachAndFreeze(existing),
        commandId: this.nextCommandId(),
        invalidatedV27ReleaseRevisionIds: [],
        invalidatedV27AuthorizationIds: [],
        invalidatedV30ReleaseIds: [],
        invalidatedV30AuthorizationIds: [],
        preview: livePreview,
        auditEntry,
      };
    }

    const now = this.nowIso();
    const nextWindow: CalendarSchedulingWindow = {
      id: existing?.id ?? this.nextId('CAL-WIN'),
      revision: (existing?.revision ?? 0) + 1,
      workspaceId: input.workspaceId,
      projectId: input.projectId,
      channelRef: input.channelRef,
      title: input.title.trim(),
      schedule: livePreview.proposedSchedule as Exclude<
        CalendarSchedulingWindow['schedule'],
        { readonly kind: 'date-only' }
      >,
      permittedWindow: livePreview.proposedPermittedWindow,
      status: 'proposed', // Explicit human confirmation required to transition proposed -> confirmed
      sourceRequestRef: input.calendarRequestRef,
      waveRef: input.waveRef ?? null,
      intentRef: input.intentId ?? null,
      planRevisionRef: input.expectedPlanRevisionRef ?? null,
      bindingRevisionRef: input.expectedBindingRevisionRef ?? null,
      ...(input.resourceRefs && input.resourceRefs.length > 0
        ? { resourceRefs: [...input.resourceRefs] }
        : {}),
      ownerModule: 'Calendar',
      provenance: 'calendar-repository',
      readOnly: false,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    const saved = this.replaceWindow(nextWindow);
    const commandId = this.nextCommandId();
    this.pushUndo({
      commandId,
      operation: 'propose-distribution-window',
      workspaceId: saved.workspaceId,
      projectId: saved.projectId,
      windowId: saved.id,
      previousWindow: existing ? detachAndFreeze(existing) : null,
      nextWindow: saved,
      expectedLiveRevision: saved.revision,
    });
    const auditEntry = this.appendAudit({
      operation: 'propose-distribution-window',
      outcome: 'committed',
      workspaceId: saved.workspaceId,
      projectId: saved.projectId,
      windowId: saved.id,
      fromRevision: existing?.revision ?? null,
      toRevision: saved.revision,
      invalidatedAuthorizationIds: [],
      reasonCodes: [],
      summary: `Proposed canonical Calendar window ${saved.id} (r${saved.revision}) for Distribution request ${input.calendarRequestRef} (awaiting explicit confirmation).`,
    });

    return {
      ok: true,
      window: saved,
      commandId,
      invalidatedV27ReleaseRevisionIds: [],
      invalidatedV27AuthorizationIds: [],
      invalidatedV30ReleaseIds: [],
      invalidatedV30AuthorizationIds: [],
      preview: livePreview,
      auditEntry,
    };
  }

  private resolveTargetWindow(ref: CalendarWindowRef): CalendarSchedulingWindow | null {
    return (
      this._windows.find(
        (w) =>
          w.id === ref.windowId &&
          w.workspaceId === ref.workspaceId &&
          w.projectId === ref.projectId,
      ) ?? null
    );
  }

  previewConfirmDistributionWindow(
    ctx: CalendarCommandContext,
    ref: CalendarWindowRef,
  ): CalendarScheduleImpactPreview {
    const target = this.resolveTargetWindow(ref);
    return previewSchedulingChange(this.buildValidationSources(ctx), {
      operation: 'confirm-distribution-window',
      workspaceId: ref.workspaceId,
      projectId: ref.projectId,
      targetWindow: target,
      expectedWindowRevision: ref.expectedRevision,
      channelRef: target?.channelRef ?? null,
      sourceRequestRef: target?.sourceRequestRef ?? null,
      waveRef: target?.waveRef ?? null,
      intentRef: target?.intentRef ?? null,
      expectedPlanRevisionRef: target?.planRevisionRef ?? null,
      expectedBindingRevisionRef: target?.bindingRevisionRef ?? null,
      resourceRefs: target?.resourceRefs ?? [],
      allowNonCatalogLegacyWorkspace: ctx.allowNonCatalogLegacyWorkspace,
    });
  }

  confirmDistributionWindow(
    ctx: CalendarCommandContext,
    ref: CalendarWindowRef,
    preview?: CalendarScheduleImpactPreview,
  ): CalendarCommandResult {
    const target = this.resolveTargetWindow(ref);
    const livePreview = this.previewConfirmDistributionWindow(ctx, ref);

    if (!target || target.bookingKind || target.status !== 'proposed') {
      const code = !target
        ? 'WINDOW_NOT_FOUND'
        : target.bookingKind
          ? 'BOOKING_ALREADY_CONFIRMED'
          : 'WINDOW_NOT_PROPOSED';
      const summary = !target
        ? `Calendar window "${ref.windowId}" was not found in exact scope.`
        : `Window "${target.id}" has status "${target.status}" and cannot be confirmed as a Distribution proposal.`;
      const auditEntry = this.appendAudit({
        operation: 'confirm-distribution-window',
        outcome: 'rejected',
        workspaceId: ref.workspaceId,
        projectId: ref.projectId,
        windowId: ref.windowId,
        fromRevision: target?.revision ?? null,
        toRevision: null,
        invalidatedAuthorizationIds: [],
        reasonCodes: [code],
        summary,
      });
      return {
        ok: false,
        reasonCodes: [code],
        summary,
        validation: livePreview.validation,
        preview: livePreview,
        auditEntry,
      };
    }

    if (preview) {
      const freshness = verifyPreviewFreshness(preview, livePreview.expectedSourceRevisions);
      if (!freshness.fresh) {
        const auditEntry = this.appendAudit({
          operation: 'confirm-distribution-window',
          outcome: 'rejected',
          workspaceId: ref.workspaceId,
          projectId: ref.projectId,
          windowId: target.id,
          fromRevision: target.revision,
          toRevision: null,
          invalidatedAuthorizationIds: [],
          reasonCodes: ['STALE_PREVIEW'],
          summary: `Rejected stale confirmation preview ${preview.previewId}: ${freshness.driftedKeys.join(', ')}.`,
        });
        return {
          ok: false,
          reasonCodes: ['STALE_PREVIEW'],
          summary: auditEntry.summary,
          validation: livePreview.validation,
          preview: livePreview,
          auditEntry,
        };
      }
    }

    if (!livePreview.canCommit) {
      const codes = [
        ...livePreview.validation.hardBlockers.map((b) => b.code),
        ...livePreview.validation.unknowns
          .filter((u) => u.category === 'resource')
          .map((u) => u.code),
      ];
      const summary =
        livePreview.validation.hardBlockers[0]?.summary ??
        livePreview.validation.unknowns[0]?.summary ??
        'Window confirmation blocked by validation.';
      const auditEntry = this.appendAudit({
        operation: 'confirm-distribution-window',
        outcome: 'rejected',
        workspaceId: ref.workspaceId,
        projectId: ref.projectId,
        windowId: target.id,
        fromRevision: target.revision,
        toRevision: null,
        invalidatedAuthorizationIds: [],
        reasonCodes: codes,
        summary,
      });
      return {
        ok: false,
        reasonCodes: codes,
        summary,
        validation: livePreview.validation,
        preview: livePreview,
        auditEntry,
      };
    }

    const confirmed = this.replaceWindow({
      ...target,
      revision: target.revision + 1,
      status: 'confirmed',
      updatedAt: this.nowIso(),
    });
    const commandId = this.nextCommandId();
    this.pushUndo({
      commandId,
      operation: 'confirm-distribution-window',
      workspaceId: confirmed.workspaceId,
      projectId: confirmed.projectId,
      windowId: confirmed.id,
      previousWindow: detachAndFreeze(target),
      nextWindow: confirmed,
      expectedLiveRevision: confirmed.revision,
    });
    const auditEntry = this.appendAudit({
      operation: 'confirm-distribution-window',
      outcome: 'committed',
      workspaceId: confirmed.workspaceId,
      projectId: confirmed.projectId,
      windowId: confirmed.id,
      fromRevision: target.revision,
      toRevision: confirmed.revision,
      invalidatedAuthorizationIds: [],
      reasonCodes: [],
      summary: `Confirmed canonical Calendar window ${confirmed.id} (r${confirmed.revision}).`,
    });

    return {
      ok: true,
      window: confirmed,
      commandId,
      invalidatedV27ReleaseRevisionIds: [],
      invalidatedV27AuthorizationIds: [],
      invalidatedV30ReleaseIds: [],
      invalidatedV30AuthorizationIds: [],
      preview: livePreview,
      auditEntry,
    };
  }

  previewRescheduleWindow(
    ctx: CalendarCommandContext,
    ref: CalendarWindowRef,
    next: CalendarRescheduleWindowInput,
  ): CalendarScheduleImpactPreview {
    const target = this.resolveTargetWindow(ref);
    return previewSchedulingChange(this.buildValidationSources(ctx), {
      operation: 'reschedule-window',
      workspaceId: ref.workspaceId,
      projectId: ref.projectId,
      targetWindow: target,
      expectedWindowRevision: ref.expectedRevision,
      title: next.title ?? target?.title ?? '',
      channelRef: target?.channelRef ?? null,
      sourceRequestRef: target?.sourceRequestRef ?? null,
      waveRef: target?.waveRef ?? null,
      intentRef: target?.intentRef ?? null,
      expectedPlanRevisionRef: target?.planRevisionRef ?? null,
      expectedBindingRevisionRef: target?.bindingRevisionRef ?? null,
      day: next.day,
      time: next.time,
      zone: next.zone,
      durationMinutes: next.durationMinutes,
      disambiguation: next.disambiguation,
      windowPolicy: next.windowPolicy ?? target?.permittedWindow?.policy ?? 'strict',
      graceSeconds: next.graceSeconds ?? target?.permittedWindow?.graceSeconds ?? 0,
      resourceRefs: next.resourceRefs ?? target?.resourceRefs ?? [],
      allowNonCatalogLegacyWorkspace: ctx.allowNonCatalogLegacyWorkspace,
    });
  }

  rescheduleWindow(
    ctx: CalendarCommandContext,
    ref: CalendarWindowRef,
    next: CalendarRescheduleWindowInput,
    preview?: CalendarScheduleImpactPreview,
  ): CalendarCommandResult {
    const target = this.resolveTargetWindow(ref);
    const livePreview = this.previewRescheduleWindow(ctx, ref, next);

    if (!target) {
      const auditEntry = this.appendAudit({
        operation: 'reschedule-window',
        outcome: 'rejected',
        workspaceId: ref.workspaceId,
        projectId: ref.projectId,
        windowId: ref.windowId,
        fromRevision: null,
        toRevision: null,
        invalidatedAuthorizationIds: [],
        reasonCodes: ['WINDOW_NOT_FOUND'],
        summary: `Calendar window "${ref.windowId}" was not found in scope.`,
      });
      return {
        ok: false,
        reasonCodes: ['WINDOW_NOT_FOUND'],
        summary: auditEntry.summary,
        validation: livePreview.validation,
        preview: livePreview,
        auditEntry,
      };
    }

    if (preview) {
      const freshness = verifyPreviewFreshness(preview, livePreview.expectedSourceRevisions);
      if (!freshness.fresh) {
        const auditEntry = this.appendAudit({
          operation: 'reschedule-window',
          outcome: 'rejected',
          workspaceId: ref.workspaceId,
          projectId: ref.projectId,
          windowId: target.id,
          fromRevision: target.revision,
          toRevision: null,
          invalidatedAuthorizationIds: [],
          reasonCodes: ['STALE_PREVIEW'],
          summary: `Rejected stale reschedule preview ${preview.previewId}: ${freshness.driftedKeys.join(', ')}.`,
        });
        return {
          ok: false,
          reasonCodes: ['STALE_PREVIEW'],
          summary: auditEntry.summary,
          validation: livePreview.validation,
          preview: livePreview,
          auditEntry,
        };
      }
    }

    if (
      !livePreview.canCommit ||
      !livePreview.proposedSchedule ||
      !livePreview.proposedPermittedWindow
    ) {
      const codes = livePreview.validation.hardBlockers.map((b) => b.code);
      const summary =
        livePreview.validation.hardBlockers[0]?.summary ?? 'Reschedule blocked by validation.';
      const auditEntry = this.appendAudit({
        operation: 'reschedule-window',
        outcome: 'rejected',
        workspaceId: ref.workspaceId,
        projectId: ref.projectId,
        windowId: target.id,
        fromRevision: target.revision,
        toRevision: null,
        invalidatedAuthorizationIds: [],
        reasonCodes: codes,
        summary,
      });
      return {
        ok: false,
        reasonCodes: codes,
        summary,
        validation: livePreview.validation,
        preview: livePreview,
        auditEntry,
      };
    }

    const updated = this.replaceWindow({
      ...target,
      revision: target.revision + 1,
      title: next.title ? next.title.trim() : target.title,
      schedule: livePreview.proposedSchedule as Exclude<
        CalendarSchedulingWindow['schedule'],
        { readonly kind: 'date-only' }
      >,
      permittedWindow: livePreview.proposedPermittedWindow,
      ...(next.resourceRefs ? { resourceRefs: [...next.resourceRefs] } : {}),
      updatedAt: this.nowIso(),
    });

    // Permanently revoke affected un-dispatched authorizations without modifying immutable snapshots or receipts!
    const inv = this.invalidateLinkedAuthorizations(ctx, updated.workspaceId, [
      updated.id,
      updated.sourceRequestRef,
    ]);
    const allRevokedAuths = [
      ...new Set([...inv.invalidatedV27AuthorizationIds, ...inv.invalidatedV30AuthorizationIds]),
    ];

    const commandId = this.nextCommandId();
    this.pushUndo({
      commandId,
      operation: 'reschedule-window',
      workspaceId: updated.workspaceId,
      projectId: updated.projectId,
      windowId: updated.id,
      previousWindow: detachAndFreeze(target),
      nextWindow: updated,
      expectedLiveRevision: updated.revision,
    });
    const auditEntry = this.appendAudit({
      operation: 'reschedule-window',
      outcome: 'committed',
      workspaceId: updated.workspaceId,
      projectId: updated.projectId,
      windowId: updated.id,
      fromRevision: target.revision,
      toRevision: updated.revision,
      invalidatedAuthorizationIds: allRevokedAuths,
      reasonCodes: allRevokedAuths.length > 0 ? ['AUTHORIZATION_INVALIDATED_ON_RESCHEDULE'] : [],
      summary: `Rescheduled Calendar window ${updated.id} (r${target.revision} → r${updated.revision})${allRevokedAuths.length > 0 ? `; permanently revoked ${allRevokedAuths.length} authorization(s)` : ''}.`,
    });

    return {
      ok: true,
      window: updated,
      commandId,
      ...inv,
      preview: livePreview,
      auditEntry,
    };
  }

  previewCancelWindow(
    ctx: CalendarCommandContext,
    ref: CalendarWindowRef,
  ): CalendarScheduleImpactPreview {
    const target = this.resolveTargetWindow(ref);
    return previewSchedulingChange(this.buildValidationSources(ctx), {
      operation: 'cancel-window',
      workspaceId: ref.workspaceId,
      projectId: ref.projectId,
      targetWindow: target,
      expectedWindowRevision: ref.expectedRevision,
      allowNonCatalogLegacyWorkspace: ctx.allowNonCatalogLegacyWorkspace,
    });
  }

  cancelWindow(
    ctx: CalendarCommandContext,
    ref: CalendarWindowRef,
    preview?: CalendarScheduleImpactPreview,
  ): CalendarCommandResult {
    const target = this.resolveTargetWindow(ref);
    const livePreview = this.previewCancelWindow(ctx, ref);
    if (!target || !livePreview.canCommit) {
      const codes = !target
        ? ['WINDOW_NOT_FOUND']
        : livePreview.validation.hardBlockers.map((b) => b.code);
      const summary = !target
        ? `Calendar window "${ref.windowId}" was not found.`
        : (livePreview.validation.hardBlockers[0]?.summary ?? 'Cancellation blocked.');
      const auditEntry = this.appendAudit({
        operation: 'cancel-window',
        outcome: 'rejected',
        workspaceId: ref.workspaceId,
        projectId: ref.projectId,
        windowId: ref.windowId,
        fromRevision: target?.revision ?? null,
        toRevision: null,
        invalidatedAuthorizationIds: [],
        reasonCodes: codes,
        summary,
      });
      return {
        ok: false,
        reasonCodes: codes,
        summary,
        validation: livePreview.validation,
        preview: livePreview,
        auditEntry,
      };
    }

    if (preview) {
      const freshness = verifyPreviewFreshness(preview, livePreview.expectedSourceRevisions);
      if (!freshness.fresh) {
        const auditEntry = this.appendAudit({
          operation: 'cancel-window',
          outcome: 'rejected',
          workspaceId: ref.workspaceId,
          projectId: ref.projectId,
          windowId: target.id,
          fromRevision: target.revision,
          toRevision: null,
          invalidatedAuthorizationIds: [],
          reasonCodes: ['STALE_PREVIEW'],
          summary: `Rejected stale cancel preview ${preview.previewId}.`,
        });
        return {
          ok: false,
          reasonCodes: ['STALE_PREVIEW'],
          summary: auditEntry.summary,
          validation: livePreview.validation,
          preview: livePreview,
          auditEntry,
        };
      }
    }

    const cancelled = this.replaceWindow({
      ...target,
      revision: target.revision + 1,
      status: 'cancelled',
      updatedAt: this.nowIso(),
    });
    const inv = this.invalidateLinkedAuthorizations(ctx, cancelled.workspaceId, [
      cancelled.id,
      cancelled.sourceRequestRef,
    ]);
    const allRevokedAuths = [
      ...new Set([...inv.invalidatedV27AuthorizationIds, ...inv.invalidatedV30AuthorizationIds]),
    ];

    const commandId = this.nextCommandId();
    this.pushUndo({
      commandId,
      operation: 'cancel-window',
      workspaceId: cancelled.workspaceId,
      projectId: cancelled.projectId,
      windowId: cancelled.id,
      previousWindow: detachAndFreeze(target),
      nextWindow: cancelled,
      expectedLiveRevision: cancelled.revision,
    });
    const auditEntry = this.appendAudit({
      operation: 'cancel-window',
      outcome: 'committed',
      workspaceId: cancelled.workspaceId,
      projectId: cancelled.projectId,
      windowId: cancelled.id,
      fromRevision: target.revision,
      toRevision: cancelled.revision,
      invalidatedAuthorizationIds: allRevokedAuths,
      reasonCodes: [],
      summary: `Cancelled Calendar window ${cancelled.id} (r${cancelled.revision}).`,
    });

    return {
      ok: true,
      window: cancelled,
      commandId,
      ...inv,
      preview: livePreview,
      auditEntry,
    };
  }

  // -------------------------------------------------------------------------
  // 4. Safe Compensating Undo / Redo (Fresh Revision, Lifecycle & History Guards)
  //    NEVER restores revoked authorizations or alters historical delivery receipts!
  // -------------------------------------------------------------------------

  private applyHistoryStep(
    ctx: CalendarCommandContext,
    direction: 'undo' | 'redo',
  ): CalendarCommandResult {
    const stack = direction === 'undo' ? this._undoStack : this._redoStack;
    const entry = stack.at(-1);
    const sources = this.buildValidationSources(ctx);

    if (!entry) {
      const emptyValidation = validateSchedulingOperation(sources, {
        operation: direction,
        workspaceId: ctx.catalog.workspaces[0]?.workspaceId ?? '',
        projectId: null,
      }).validation;
      const auditEntry = this.appendAudit({
        operation: direction,
        outcome: 'rejected',
        workspaceId: '',
        projectId: null,
        windowId: null,
        fromRevision: null,
        toRevision: null,
        invalidatedAuthorizationIds: [],
        reasonCodes: [direction === 'undo' ? 'NOTHING_TO_UNDO' : 'NOTHING_TO_REDO'],
        summary: direction === 'undo' ? 'Nothing to undo.' : 'Nothing to redo.',
      });
      return {
        ok: false,
        reasonCodes: auditEntry.reasonCodes,
        summary: auditEntry.summary,
        validation: emptyValidation,
        preview: null,
        auditEntry,
      };
    }

    const current = this._windows.find(
      (w) => w.workspaceId === entry.workspaceId && w.id === entry.windowId,
    );

    // 1. Intervening mutation guard: current revision MUST match exact expectedLiveRevision!
    if (!current || current.revision !== entry.expectedLiveRevision) {
      const code = direction === 'undo' ? 'STALE_UNDO_REVISION' : 'STALE_REDO_REVISION';
      const summary = `Cannot ${direction} "${entry.windowId}": an intervening edit changed its revision (expected r${entry.expectedLiveRevision}, current ${current ? `r${current.revision}` : 'missing'}).`;
      const auditEntry = this.appendAudit({
        operation: direction,
        outcome: 'rejected',
        workspaceId: entry.workspaceId,
        projectId: entry.projectId,
        windowId: entry.windowId,
        fromRevision: current?.revision ?? null,
        toRevision: null,
        invalidatedAuthorizationIds: [],
        reasonCodes: [code],
        summary,
      });
      const val = validateSchedulingOperation(sources, {
        operation: direction,
        workspaceId: entry.workspaceId,
        projectId: entry.projectId,
        allowNonCatalogLegacyWorkspace: ctx.allowNonCatalogLegacyWorkspace,
      }).validation;
      return {
        ok: false,
        reasonCodes: [code],
        summary,
        validation: val,
        preview: null,
        auditEntry,
      };
    }

    // 2. Historical publication evidence immutability guard (NEVER undo/redo published delivery history!)
    const downstream = inspectDownstreamReleaseImpact(
      sources,
      entry.workspaceId,
      current.id,
      current.sourceRequestRef,
    );
    if (downstream.historicalProtectedReleaseIds.length > 0) {
      const code = 'HISTORICAL_PUBLICATION_EVIDENCE_IMMUTABLE';
      const summary = `Cannot ${direction} "${entry.windowId}": linked release(s) (${downstream.historicalProtectedReleaseIds.join(', ')}) have immutable historical delivery/publication evidence.`;
      const auditEntry = this.appendAudit({
        operation: direction,
        outcome: 'rejected',
        workspaceId: entry.workspaceId,
        projectId: entry.projectId,
        windowId: entry.windowId,
        fromRevision: current.revision,
        toRevision: null,
        invalidatedAuthorizationIds: [],
        reasonCodes: [code],
        summary,
      });
      const val = validateSchedulingOperation(sources, {
        operation: direction,
        workspaceId: entry.workspaceId,
        projectId: entry.projectId,
        allowNonCatalogLegacyWorkspace: ctx.allowNonCatalogLegacyWorkspace,
      }).validation;
      return {
        ok: false,
        reasonCodes: [code],
        summary,
        validation: val,
        preview: null,
        auditEntry,
      };
    }

    // 3. Revalidate current workspace & project lifecycle constraints (archived/paused blocks undo/redo!)
    const lifecycleCheck = validateSchedulingOperation(sources, {
      operation: direction,
      workspaceId: entry.workspaceId,
      projectId: entry.projectId,
      allowNonCatalogLegacyWorkspace: ctx.allowNonCatalogLegacyWorkspace,
    });
    if (!lifecycleCheck.validation.ok) {
      const codes = lifecycleCheck.validation.hardBlockers.map((b) => b.code);
      const summary =
        lifecycleCheck.validation.hardBlockers[0]?.summary ??
        `Cannot ${direction}: workspace or project is read-only or archived.`;
      const auditEntry = this.appendAudit({
        operation: direction,
        outcome: 'rejected',
        workspaceId: entry.workspaceId,
        projectId: entry.projectId,
        windowId: entry.windowId,
        fromRevision: current.revision,
        toRevision: null,
        invalidatedAuthorizationIds: [],
        reasonCodes: codes,
        summary,
      });
      return {
        ok: false,
        reasonCodes: codes,
        summary,
        validation: lifecycleCheck.validation,
        preview: null,
        auditEntry,
      };
    }

    // 4. Compute compensating target state with monotonic revision (preserving cancelled record when undoing create)
    const targetTemplate = direction === 'undo' ? entry.previousWindow : entry.nextWindow;
    const restoredWindow: CalendarSchedulingWindow = targetTemplate
      ? {
          ...targetTemplate,
          revision: current.revision + 1,
          updatedAt: this.nowIso(),
        }
      : {
          ...current,
          revision: current.revision + 1,
          status: 'cancelled',
          updatedAt: this.nowIso(),
        };

    // 5. Revalidate conflicts on the restored state when active (not cancelled)
    if (restoredWindow.status !== 'cancelled' && restoredWindow.permittedWindow) {
      const scope: CalendarScopeQuery =
        restoredWindow.projectId !== null
          ? {
              mode: 'project',
              workspaceId: restoredWindow.workspaceId,
              projectId: restoredWindow.projectId,
            }
          : { mode: 'workspace', workspaceId: restoredWindow.workspaceId };
      const restoredConflicts = evaluateCalendarConflicts(
        {
          catalog: ctx.catalog,
          runwaySchedules: ctx.runwaySchedules ?? [],
          canonicalWindows: this._windows,
          channelsDataset: ctx.channelsDataset,
          clockIso: this.nowIso(),
        },
        scope,
        {
          windowId: restoredWindow.id,
          workspaceId: restoredWindow.workspaceId,
          projectId: restoredWindow.projectId,
          channelRef: restoredWindow.channelRef,
          sourceRequestRef: restoredWindow.sourceRequestRef,
          waveRef: restoredWindow.waveRef ?? null,
          intentRef: restoredWindow.intentRef ?? null,
          bindingRevisionRef: restoredWindow.bindingRevisionRef ?? null,
          startUtcMs: Date.parse(restoredWindow.permittedWindow.openUtcIso),
          endUtcMs: Date.parse(restoredWindow.permittedWindow.endUtcIso),
          zone: restoredWindow.permittedWindow.zone,
          resourceRefs: restoredWindow.resourceRefs ?? [],
          operation: direction,
        },
      );
      const hardConflict = restoredConflicts.find((c) => c.severity === 'hard-block');
      if (hardConflict) {
        const code = hardConflict.kind.toUpperCase().replaceAll('-', '_');
        const auditEntry = this.appendAudit({
          operation: direction,
          outcome: 'rejected',
          workspaceId: restoredWindow.workspaceId,
          projectId: restoredWindow.projectId,
          windowId: restoredWindow.id,
          fromRevision: current.revision,
          toRevision: null,
          invalidatedAuthorizationIds: [],
          reasonCodes: [code],
          summary: `Cannot ${direction} "${restoredWindow.id}": ${hardConflict.summary}`,
        });
        return {
          ok: false,
          reasonCodes: [code],
          summary: auditEntry.summary,
          validation: lifecycleCheck.validation,
          preview: null,
          auditEntry,
        };
      }
    }

    // 6. Commit compensating window & permanently revoke any active authorizations on linked releases
    //    (restoring an earlier schedule NEVER reactivates previously revoked authorizations!)
    const saved = this.replaceWindow(restoredWindow);
    const inv = this.invalidateLinkedAuthorizations(ctx, saved.workspaceId, [
      saved.id,
      saved.sourceRequestRef,
    ]);
    const allRevokedAuths = [
      ...new Set([...inv.invalidatedV27AuthorizationIds, ...inv.invalidatedV30AuthorizationIds]),
    ];

    if (direction === 'undo') {
      this._undoStack = this._undoStack.slice(0, -1);
      this._redoStack = [
        ...this._redoStack,
        {
          ...entry,
          expectedLiveRevision: saved.revision,
        },
      ];
    } else {
      this._redoStack = this._redoStack.slice(0, -1);
      this._undoStack = [
        ...this._undoStack,
        {
          ...entry,
          expectedLiveRevision: saved.revision,
        },
      ];
    }

    const auditEntry = this.appendAudit({
      operation: direction,
      outcome: direction === 'undo' ? 'undone' : 'redone',
      workspaceId: saved.workspaceId,
      projectId: saved.projectId,
      windowId: saved.id,
      fromRevision: current.revision,
      toRevision: saved.revision,
      invalidatedAuthorizationIds: allRevokedAuths,
      reasonCodes: [],
      summary: `${direction === 'undo' ? 'Undid' : 'Redid'} "${entry.operation}" on ${saved.id} (r${current.revision} → r${saved.revision}; revoked authorizations remain revoked).`,
    });

    const syntheticPreview = previewSchedulingChange(this.buildValidationSources(ctx), {
      operation: direction,
      workspaceId: saved.workspaceId,
      projectId: saved.projectId,
      targetWindow: saved,
      allowNonCatalogLegacyWorkspace: ctx.allowNonCatalogLegacyWorkspace,
    });

    return {
      ok: true,
      window: saved,
      commandId: this.nextCommandId(),
      ...inv,
      preview: syntheticPreview,
      auditEntry,
    };
  }

  undo(ctx: CalendarCommandContext): CalendarCommandResult {
    return this.applyHistoryStep(ctx, 'undo');
  }

  redo(ctx: CalendarCommandContext): CalendarCommandResult {
    return this.applyHistoryStep(ctx, 'redo');
  }

  // -------------------------------------------------------------------------
  // 5. Detached Read Projections & Late-Async Scope Guard
  // -------------------------------------------------------------------------

  project(
    sources: Omit<CalendarProjectionSources, 'canonicalWindows' | 'clock'> & {
      readonly clock?: TemporalClock;
    },
    query: CalendarReadQuery,
  ): CalendarReadSnapshot {
    const usesLiveClock = !sources.clock && this._usesSystemClock;
    const clock = sources.clock ?? this.clock;
    const nowMs = clock.nowMs();
    const fp = buildSourceFingerprint({
      repoRevision: this._revision,
      clockIso: usesLiveClock ? 'live' : clock.nowIso(),
      catalog: sources.catalog,
      runwaySchedules: sources.runwaySchedules,
      channelsDataset: sources.channelsDataset,
      publishingV30Items: sources.publishingV30Items,
    });
    const rangeKey = query.range
      ? query.range.kind === 'day-span'
        ? `day:${query.range.startDay}:${query.range.endDay}`
        : `utc:${query.range.startUtcIso}:${query.range.endUtcIso}`
      : 'all';
    const scopeKey = `${query.scope.mode}:${'workspaceId' in query.scope ? (query.scope.workspaceId ?? '') : ''}:${'projectId' in query.scope ? (query.scope.projectId ?? '') : ''}`;
    const flagsKey = `${query.displayZone ?? 'UTC'}|${query.includeUnscheduled ? 1 : 0}${query.includeLegacyFixtures ? 1 : 0}${query.includeRunway ?? 1}${query.includeChannels ?? 1}${query.includeStandaloneWindows ?? 1}`;
    const cacheKey = `${scopeKey}|${rangeKey}|${flagsKey}|${fp}`;

    const cached = this._projectionCache.get(cacheKey);
    if (cached && (cached.expiresAtMs === null || nowMs < cached.expiresAtMs)) {
      this._projectionCache.delete(cacheKey);
      this._projectionCache.set(cacheKey, cached);
      return cached.value;
    }

    const built = buildCalendarReadSnapshot(
      {
        ...sources,
        canonicalWindows: this._windows,
        clock,
      },
      query,
    );
    if (this._projectionCache.size >= MAX_PROJECTION_CACHE) {
      const oldest = this._projectionCache.keys().next().value;
      if (oldest !== undefined) this._projectionCache.delete(oldest);
    }
    const expiresAtMs = usesLiveClock
      ? Math.min(nowMs + LIVE_CACHE_TTL_MS, this.earliestWindowTransitionMs(nowMs))
      : null;
    this._projectionCache.set(cacheKey, { value: built, expiresAtMs });
    return built;
  }

  loadScopeAsync(
    scopeKey: string,
    run: () => Promise<CalendarReadSnapshot>,
    onApply: (scopeKey: string, snapshot: CalendarReadSnapshot) => void,
  ): Promise<boolean> {
    return this.scopeLoader.load(scopeKey, run, (key, snapshot) => {
      onApply(key, detachAndFreeze(snapshot));
    });
  }

  cancelPendingLoads(): void {
    this.scopeLoader.cancel();
  }
}
