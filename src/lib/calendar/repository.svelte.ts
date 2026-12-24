// Canonical Session-Scoped Calendar Repository retained inside ProductionSession (CAL-01 Slices 1–2, D1).
// Delegates pure storage, unified validation, previews, commands, undo/redo, and late-async guards
// to CalendarRepositoryCore while wiring Svelte 5 reactivity and all ProductionSession owners.

import { channelsWorkspace } from '../channels/workspace.svelte.ts';
import { productionSpaces } from '../integration/production-spaces.svelte.ts';
import type { ProductionSession } from '../integration/session.ts';
import { workspaceRegistry } from '../workspaces/registry.svelte.ts';
import {
  buildScopedRunwaySchedule,
  type ScopedRunwaySchedule,
} from '../workspaces/runway-calendar.ts';
import type { CalendarProjectionSources } from './adapters.ts';
import type {
  CalendarAuditEntry,
  CalendarBookingInput,
  CalendarBookingRef,
  CalendarCommandResult,
  CalendarConflictFinding,
  CalendarDistributionScheduleInput,
  CalendarReadQuery,
  CalendarReadSnapshot,
  CalendarRescheduleWindowInput,
  CalendarScheduleImpactPreview,
  CalendarSchedulingWindow,
  CalendarScopeQuery,
  CalendarWindowRef,
} from './model.ts';
import type { CatalogState } from '../workspaces/catalog.ts';
import { CalendarRepositoryCore, type CalendarCommandContext } from './repository-core.ts';
import type { TemporalClock } from './time.ts';

function collectSessionRunwaySchedules(
  session: ProductionSession,
): readonly ScopedRunwaySchedule[] {
  const registry = workspaceRegistry(session);
  const spaces = productionSpaces(session);
  const byScope = new Map<string, ScopedRunwaySchedule>();

  for (const seeded of registry.runwaySchedules) {
    byScope.set(`${seeded.workspaceId}:${seeded.projectId}`, seeded);
  }

  for (const project of registry.data.projects) {
    const liveRunway = spaces.peekRunway(project);
    if (!liveRunway) continue;
    const plan = liveRunway.base?.plan ?? liveRunway.p;
    const result = liveRunway.base?.result ?? liveRunway.audit.result;
    const key = `${project.workspaceId}:${project.projectId}`;
    if (!plan.tasks.length && !plan.milestones.length) {
      byScope.delete(key);
    } else {
      byScope.set(key, buildScopedRunwaySchedule(project, plan, liveRunway.ctx, result));
    }
  }

  return [...byScope.values()];
}

export class CalendarRepository {
  private readonly core = new CalendarRepositoryCore();
  revision = $state(0);
  canUndo = $state(false);
  canRedo = $state(false);

  private syncState(): void {
    this.revision = this.core.revision;
    this.canUndo = this.core.canUndo;
    this.canRedo = this.core.canRedo;
  }

  private sessionContext(session: ProductionSession): CalendarCommandContext {
    const registry = workspaceRegistry(session);
    const channels = channelsWorkspace(session);
    return {
      catalog: registry.data,
      runwaySchedules: collectSessionRunwaySchedules(session),
      channelsDataset: channels.dataset,
      publishingV30Items: channels.publishingItems,
    };
  }

  /** Returns deeply frozen, detached copies of canonical Calendar windows. */
  get windows(): readonly CalendarSchedulingWindow[] {
    void this.revision;
    return this.core.windows;
  }

  get auditLog(): readonly CalendarAuditEntry[] {
    void this.revision;
    return this.core.auditLog;
  }

  setClock(clock: TemporalClock): void {
    this.core.setClock(clock);
  }

  nowIso(): string {
    return this.core.nowIso();
  }

  findWindow(workspaceId: string, windowId: string): CalendarSchedulingWindow | undefined {
    void this.revision;
    return this.core.findWindow(workspaceId, windowId);
  }

  evaluateScopeConflicts(
    session: ProductionSession,
    scope: CalendarScopeQuery,
  ): readonly CalendarConflictFinding[] {
    void this.revision;
    return this.core.evaluateConflicts(this.sessionContext(session), scope);
  }

  previewBookingSession(
    session: ProductionSession,
    input: CalendarBookingInput,
    ref?: CalendarBookingRef,
  ): CalendarScheduleImpactPreview {
    void this.revision;
    return this.core.previewBooking(this.sessionContext(session), input, ref);
  }

  saveBooking(
    catalog: CatalogState,
    input: CalendarBookingInput,
    ref?: CalendarBookingRef,
    session?: ProductionSession,
    preview?: CalendarScheduleImpactPreview,
  ): CalendarSchedulingWindow {
    const extra = session
      ? (() => {
          const ctx = this.sessionContext(session);
          return {
            runwaySchedules: ctx.runwaySchedules,
            channelsDataset: ctx.channelsDataset,
            publishingV30Items: ctx.publishingV30Items,
          };
        })()
      : undefined;
    const booking = this.core.saveBooking(catalog, input, ref, extra, preview);
    this.syncState();
    return booking;
  }

  cancelBooking(
    catalog: CatalogState,
    ref: CalendarBookingRef,
    session?: ProductionSession,
    preview?: CalendarScheduleImpactPreview,
  ): CalendarSchedulingWindow {
    const extra = session
      ? (() => {
          const ctx = this.sessionContext(session);
          return {
            runwaySchedules: ctx.runwaySchedules,
            channelsDataset: ctx.channelsDataset,
            publishingV30Items: ctx.publishingV30Items,
          };
        })()
      : undefined;
    const booking = this.core.cancelBooking(catalog, ref, extra, preview);
    this.syncState();
    return booking;
  }

  previewDistributionProposalSession(
    session: ProductionSession,
    input: CalendarDistributionScheduleInput,
  ): CalendarScheduleImpactPreview {
    void this.revision;
    return this.core.previewDistributionProposal(this.sessionContext(session), input);
  }

  proposeDistributionWindowSession(
    session: ProductionSession,
    input: CalendarDistributionScheduleInput,
    preview?: CalendarScheduleImpactPreview,
  ): CalendarCommandResult {
    const result = this.core.proposeDistributionWindow(
      this.sessionContext(session),
      input,
      preview,
    );
    this.syncState();
    return result;
  }

  previewConfirmDistributionWindowSession(
    session: ProductionSession,
    ref: CalendarWindowRef,
  ): CalendarScheduleImpactPreview {
    void this.revision;
    return this.core.previewConfirmDistributionWindow(this.sessionContext(session), ref);
  }

  confirmDistributionWindowSession(
    session: ProductionSession,
    ref: CalendarWindowRef,
    preview?: CalendarScheduleImpactPreview,
  ): CalendarCommandResult {
    const result = this.core.confirmDistributionWindow(this.sessionContext(session), ref, preview);
    this.syncState();
    return result;
  }

  previewRescheduleWindowSession(
    session: ProductionSession,
    ref: CalendarWindowRef,
    next: CalendarRescheduleWindowInput,
  ): CalendarScheduleImpactPreview {
    void this.revision;
    return this.core.previewRescheduleWindow(this.sessionContext(session), ref, next);
  }

  rescheduleWindowSession(
    session: ProductionSession,
    ref: CalendarWindowRef,
    next: CalendarRescheduleWindowInput,
    preview?: CalendarScheduleImpactPreview,
  ): CalendarCommandResult {
    const result = this.core.rescheduleWindow(this.sessionContext(session), ref, next, preview);
    this.syncState();
    return result;
  }

  cancelWindowSession(
    session: ProductionSession,
    ref: CalendarWindowRef,
    preview?: CalendarScheduleImpactPreview,
  ): CalendarCommandResult {
    const result = this.core.cancelWindow(this.sessionContext(session), ref, preview);
    this.syncState();
    return result;
  }

  undoSession(session: ProductionSession): CalendarCommandResult {
    const result = this.core.undo(this.sessionContext(session));
    this.syncState();
    return result;
  }

  redoSession(session: ProductionSession): CalendarCommandResult {
    const result = this.core.redo(this.sessionContext(session));
    this.syncState();
    return result;
  }

  project(
    sources: Omit<CalendarProjectionSources, 'canonicalWindows' | 'clock'> & {
      readonly clock?: TemporalClock;
    },
    query: CalendarReadQuery,
  ): CalendarReadSnapshot {
    void this.revision;
    return this.core.project(sources, query);
  }

  /**
   * Reads directly from all canonical ProductionSession owners (Workspaces, Runway, Channels/Distribution/Publishing)
   * without requiring the user to have previously visited those modules.
   */
  querySession(session: ProductionSession, query: CalendarReadQuery): CalendarReadSnapshot {
    void this.revision;
    const registry = workspaceRegistry(session);
    const channels = channelsWorkspace(session);
    const runwaySchedules = collectSessionRunwaySchedules(session);

    return this.core.project(
      {
        catalog: registry.data,
        runwaySchedules,
        channelsDataset: channels.dataset,
        publishingV30Items: channels.publishingItems,
      },
      query,
    );
  }

  loadScopeAsync(
    scopeKey: string,
    run: () => Promise<CalendarReadSnapshot>,
    onApply: (scopeKey: string, snapshot: CalendarReadSnapshot) => void,
  ): Promise<boolean> {
    return this.scopeLoaderLoad(scopeKey, run, onApply);
  }

  private scopeLoaderLoad(
    scopeKey: string,
    run: () => Promise<CalendarReadSnapshot>,
    onApply: (scopeKey: string, snapshot: CalendarReadSnapshot) => void,
  ): Promise<boolean> {
    return this.core.loadScopeAsync(scopeKey, run, onApply);
  }

  cancelPendingLoads(): void {
    this.core.cancelPendingLoads();
  }
}

export function calendarRepository(session: ProductionSession): CalendarRepository {
  return session.owner(CalendarRepository);
}
