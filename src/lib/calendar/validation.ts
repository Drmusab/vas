// Unified Scheduling Validation & Non-Mutating Schedule Impact Preview Engine (CAL-01 Slice 2).
// One pure validation contract shared across Calendar commands, Distribution → Calendar proposals,
// and Calendar → Publishing handoff gates. Reuses `conflicts.ts`, `handoff-gate.ts`, `time.ts`,
// Distribution V29 lifecycle derivation, and Readiness evaluation — zero duplicate business logic.

import type { ChannelsFixtureDataset } from '../channels/domain.ts';
import { deriveIntentLifecycle } from '../channels/distribution-v29-engine.ts';
import type { Release as PublishingV30Release } from '../channels/publishing/repository.ts';
import {
  evaluateReadinessForDownstream,
  type ReadinessSnapshotLike,
} from '../channels/scoped-bridge.ts';
import { canEdit, findProject, findWorkspace, type CatalogState } from '../workspaces/catalog.ts';
import type { ScopedRunwaySchedule } from '../workspaces/runway-calendar.ts';
import { evaluateCalendarConflicts, type CandidateSchedulingWindow } from './conflicts.ts';
import {
  resolveCanonicalWindowForIntake,
  validatePublishingWindowGate,
  validateReleaseCalendarHandoff,
} from './handoff-gate.ts';
import {
  bookingKinds,
  detachAndFreeze,
  type CalendarAlternativeSlot,
  type CalendarConflictFinding,
  type CalendarOperationKind,
  type CalendarScheduleImpactPreview,
  type CalendarSchedulingWindow,
  type CalendarScopeQuery,
  type CalendarValidationFinding,
  type CalendarValidationResult,
} from './model.ts';
import {
  disambiguateWallDateTime,
  evaluateSchedulingWindow,
  parseCalendarDay,
  resolveWallDateTime,
  type SchedulePoint,
  type SchedulingWindowSpec,
} from './time.ts';

export {
  resolveCanonicalWindowForIntake,
  validatePublishingWindowGate,
  validateReleaseCalendarHandoff,
};

export interface SchedulingValidationSources {
  readonly catalog: CatalogState;
  readonly runwaySchedules: readonly ScopedRunwaySchedule[];
  readonly canonicalWindows: readonly CalendarSchedulingWindow[];
  readonly repositoryRevision: number;
  readonly channelsDataset?: ChannelsFixtureDataset;
  readonly publishingV30Items?: readonly PublishingV30Release[];
  readonly readinessSnapshot?: ReadinessSnapshotLike | null;
  readonly clockIso: string;
}

export interface SchedulingValidationRequest {
  readonly operation: CalendarOperationKind;
  readonly workspaceId: string;
  readonly projectId: string | null;
  readonly targetWindow?: CalendarSchedulingWindow | null;
  readonly expectedWindowRevision?: number | null;
  readonly expectedPlanRevisionRef?: string | null;
  readonly expectedBindingRevisionRef?: string | null;
  readonly title?: string;
  readonly bookingKind?: string;
  readonly channelRef?: string | null;
  readonly sourceRequestRef?: string | null;
  readonly waveRef?: string | null;
  readonly intentRef?: string | null;
  readonly day?: string;
  readonly time?: string;
  readonly zone?: string;
  readonly durationMinutes?: number;
  readonly disambiguation?: 'earlier' | 'later';
  readonly windowPolicy?: SchedulingWindowSpec['policy'];
  readonly graceSeconds?: number;
  readonly resourceRefs?: readonly string[];
  readonly allowNonCatalogLegacyWorkspace?: boolean;
}

function buildSourceRevisionMap(
  sources: SchedulingValidationSources,
  req: SchedulingValidationRequest,
  affectedV27ReleaseRevs: readonly string[],
  affectedV30ReleaseRevs: readonly string[],
): Record<string, string> {
  const map: Record<string, string> = {
    calendarRepo: `r${sources.repositoryRevision}`,
  };
  const ws = findWorkspace(sources.catalog, req.workspaceId);
  if (ws) map[`workspace:${ws.workspaceId}`] = `r${ws.revision}`;
  if (req.projectId) {
    const proj = findProject(sources.catalog, {
      workspaceId: req.workspaceId,
      projectId: req.projectId,
    });
    if (proj) map[`project:${proj.projectId}`] = `r${proj.revision}:${proj.status}`;
  }
  if (req.targetWindow) {
    map[`window:${req.targetWindow.id}`] =
      `r${req.targetWindow.revision}:${req.targetWindow.status}`;
  }
  if (req.expectedPlanRevisionRef) {
    map['distributionPlan'] = req.expectedPlanRevisionRef;
  }
  if (req.expectedBindingRevisionRef) {
    map['distributionBinding'] = req.expectedBindingRevisionRef;
  }
  for (const r of affectedV27ReleaseRevs) {
    map[`releaseV27:${r}`] = r;
  }
  for (const r of affectedV30ReleaseRevs) {
    map[`releaseV30:${r}`] = r;
  }
  return map;
}

/**
 * Computes downstream Releases (V27 & V30) and active Authorizations affected by changing
 * or cancelling a Calendar scheduling window, strictly without mutating any owner record.
 */
export function inspectDownstreamReleaseImpact(
  sources: Pick<SchedulingValidationSources, 'channelsDataset' | 'publishingV30Items'>,
  workspaceId: string,
  windowId: string | null,
  sourceRequestRef: string | null,
): {
  readonly affectedV27ReleaseRevisionIds: readonly string[];
  readonly affectedV30ReleaseIds: readonly string[];
  readonly affectedV30RevisionIds: readonly string[];
  readonly invalidatedAuthorizationIds: readonly string[];
  readonly historicalProtectedReleaseIds: readonly string[];
} {
  const ds = sources.channelsDataset;
  if (!ds || (!windowId && !sourceRequestRef)) {
    return {
      affectedV27ReleaseRevisionIds: [],
      affectedV30ReleaseIds: [],
      affectedV30RevisionIds: [],
      invalidatedAuthorizationIds: [],
      historicalProtectedReleaseIds: [],
    };
  }
  const matchRefs = new Set([windowId, sourceRequestRef].filter((x): x is string => Boolean(x)));
  const publishedV27 = new Set(
    ds.publicationRecords
      .filter((p) => p.workspaceId === workspaceId)
      .map((p) => p.releasePackageRevisionRef),
  );

  const affectedV27: string[] = [];
  const historicalProtected: string[] = [];
  const authIds = new Set<string>();

  for (const rel of ds.releasePackages) {
    if (
      rel.workspaceId !== workspaceId ||
      rel.status === 'superseded' ||
      !rel.calendarEventRef ||
      !matchRefs.has(rel.calendarEventRef)
    ) {
      continue;
    }
    if (publishedV27.has(rel.revisionId)) {
      historicalProtected.push(rel.revisionId);
      continue;
    }
    affectedV27.push(rel.revisionId);
    for (const auth of ds.authorizations) {
      if (auth.releaseRevisionRef === rel.revisionId && !auth.revoked) {
        authIds.add(auth.id);
      }
    }
  }

  const affectedV30Ids: string[] = [];
  const affectedV30Revs: string[] = [];
  for (const item of sources.publishingV30Items ?? []) {
    const p = item.head.payload;
    if (p.workspace !== workspaceId || !p.window.ref || !matchRefs.has(p.window.ref)) continue;
    const hasHistory =
      item.attempts.length > 0 ||
      item.events.length > 0 ||
      ds.publicationRecords.some(
        (rec) => rec.workspaceId === workspaceId && rec.publicationIntentRef === p.occurrence,
      );
    if (hasHistory) {
      historicalProtected.push(item.head.id);
      continue;
    }
    affectedV30Ids.push(item.id);
    affectedV30Revs.push(item.head.id);
    for (const auth of ds.authorizations) {
      if (auth.releaseRevisionRef === item.head.id && !auth.revoked) {
        authIds.add(auth.id);
      }
    }
  }

  return {
    affectedV27ReleaseRevisionIds: affectedV27,
    affectedV30ReleaseIds: affectedV30Ids,
    affectedV30RevisionIds: affectedV30Revs,
    invalidatedAuthorizationIds: [...authIds],
    historicalProtectedReleaseIds: historicalProtected,
  };
}

/**
 * Pure Unified Scheduling Validation Contract (CAL-01 Slice 2).
 * Evaluates scope, source revisions, lifecycle, temporal/DST rules, canonical window bounds,
 * conflicts (dependencies, resources, channels), Readiness, and release authorization.
 */
export function validateSchedulingOperation(
  sources: SchedulingValidationSources,
  req: SchedulingValidationRequest,
): {
  readonly validation: CalendarValidationResult;
  readonly conflicts: readonly CalendarConflictFinding[];
  readonly resolvedSchedule: Exclude<SchedulePoint, { readonly kind: 'date-only' }> | null;
  readonly resolvedPermittedWindow: SchedulingWindowSpec | null;
  readonly affectedEventRefs: readonly string[];
  readonly affectedDependencyRefs: readonly string[];
  readonly downstream: ReturnType<typeof inspectDownstreamReleaseImpact>;
} {
  const hardBlockers: CalendarValidationFinding[] = [];
  const advisoryWarnings: CalendarValidationFinding[] = [];
  const unknowns: CalendarValidationFinding[] = [];

  const pushFinding = (f: CalendarValidationFinding) => {
    if (f.severity === 'hard-block') hardBlockers.push(f);
    else if (f.severity === 'advisory-warning') advisoryWarnings.push(f);
    else unknowns.push(f);
  };

  // 1. Workspace & Project Isolation + Lifecycle
  const ws = findWorkspace(sources.catalog, req.workspaceId);
  const dsWs = sources.channelsDataset?.workspaces.find((w) => w.id === req.workspaceId);
  if (ws) {
    if (ws.archived) {
      pushFinding({
        code: 'WORKSPACE_ARCHIVED',
        severity: 'hard-block',
        category: 'lifecycle',
        summary: `Workspace "${ws.name}" is archived and read-only.`,
        sourceRef: ws.workspaceId,
        ownerModule: 'Workspaces',
        remediation: 'Restore the workspace from Archive before modifying schedules.',
        affectedRefs: [ws.workspaceId],
      });
    }
  } else if (!(req.allowNonCatalogLegacyWorkspace && dsWs)) {
    pushFinding({
      code: 'WORKSPACE_NOT_FOUND',
      severity: 'hard-block',
      category: 'scope',
      summary: `Workspace "${req.workspaceId}" does not exist in active session workspaces.`,
      sourceRef: req.workspaceId,
      ownerModule: 'Workspaces',
      remediation: 'Select an active workspace before scheduling.',
      affectedRefs: [req.workspaceId],
    });
  }

  if (req.projectId !== null) {
    const proj = findProject(sources.catalog, {
      workspaceId: req.workspaceId,
      projectId: req.projectId,
    });
    if (!proj) {
      pushFinding({
        code: 'PROJECT_NOT_FOUND_OR_FOREIGN',
        severity: 'hard-block',
        category: 'scope',
        summary: `Project "${req.projectId}" does not exist in workspace "${req.workspaceId}".`,
        sourceRef: req.projectId,
        ownerModule: 'Workspaces',
        remediation: 'Choose a Draft or Active project in this workspace.',
        affectedRefs: [req.projectId],
      });
    } else if (
      !canEdit(sources.catalog, { workspaceId: req.workspaceId, projectId: req.projectId })
    ) {
      pushFinding({
        code: 'PROJECT_NOT_EDITABLE',
        severity: 'hard-block',
        category: 'lifecycle',
        summary: `Project "${proj.title}" is "${proj.status}"${proj.archived ? ' (archived)' : ''} and cannot be mutated.`,
        sourceRef: proj.projectId,
        ownerModule: 'Workspaces',
        remediation: 'Resume the project to Draft or Active before scheduling changes.',
        affectedRefs: [proj.projectId],
      });
    }
  }

  // 2. Target Window Existence, Ownership & Revision Freshness
  const target = req.targetWindow ?? null;
  if (
    target &&
    (req.operation === 'reschedule-booking' ||
      req.operation === 'cancel-booking' ||
      req.operation === 'confirm-distribution-window' ||
      req.operation === 'reschedule-window' ||
      req.operation === 'cancel-window')
  ) {
    if (target.workspaceId !== req.workspaceId) {
      pushFinding({
        code: 'CROSS_WORKSPACE_WINDOW_MUTATION',
        severity: 'hard-block',
        category: 'scope',
        summary: `Window "${target.id}" belongs to workspace "${target.workspaceId}", not "${req.workspaceId}".`,
        sourceRef: target.id,
        ownerModule: 'Calendar',
        remediation: 'Open the owning workspace Calendar to modify this window.',
        affectedRefs: [target.id],
      });
    }
    if (target.readOnly || target.provenance === 'legacy-channels-v27-fixture') {
      pushFinding({
        code: 'LEGACY_FIXTURE_READ_ONLY',
        severity: 'hard-block',
        category: 'lifecycle',
        summary: `Window "${target.id}" is a read-only legacy fixture and cannot be mutated directly.`,
        sourceRef: target.id,
        ownerModule: 'Calendar',
        remediation: 'Create a canonical Calendar window in an active workspace instead.',
        affectedRefs: [target.id],
      });
    }
    if (
      req.expectedWindowRevision !== undefined &&
      req.expectedWindowRevision !== null &&
      target.revision !== req.expectedWindowRevision
    ) {
      pushFinding({
        code: 'STALE_WINDOW_REVISION',
        severity: 'hard-block',
        category: 'revision',
        summary: `Window "${target.id}" revision changed (expected r${req.expectedWindowRevision}, current r${target.revision}).`,
        sourceRef: target.id,
        ownerModule: 'Calendar',
        remediation: 'Reload the latest window state and review a fresh preview before committing.',
        affectedRefs: [target.id],
      });
    }
    if (target.status === 'cancelled') {
      pushFinding({
        code: 'WINDOW_ALREADY_CANCELLED',
        severity: 'hard-block',
        category: 'lifecycle',
        summary: `Window "${target.id}" is already cancelled and immutable.`,
        sourceRef: target.id,
        ownerModule: 'Calendar',
        remediation: 'Create a new scheduling proposal or booking if needed.',
        affectedRefs: [target.id],
      });
    }
  }

  // 3. Distribution Source Reference & Intent Lifecycle Freshness
  const ds = sources.channelsDataset;
  const affectedDependencyRefs: string[] = [];
  if (
    req.operation === 'propose-distribution-window' ||
    req.operation === 'confirm-distribution-window' ||
    (req.sourceRequestRef && ds)
  ) {
    if (ds) {
      const matchedIntent = req.intentRef
        ? ds.v29Distribution.intentPayloads.find(
            (i) => i.id === req.intentRef && i.workspaceId === req.workspaceId,
          )
        : req.sourceRequestRef
          ? ds.v29Distribution.intentPayloads.find(
              (i) =>
                i.calendarRequestRef === req.sourceRequestRef && i.workspaceId === req.workspaceId,
            )
          : undefined;
      const matchedWave = req.waveRef
        ? ds.v29Distribution.waves.find((w) => w.id === req.waveRef)
        : req.sourceRequestRef
          ? ds.v29Distribution.waves.find((w) => w.calendarRequestRef === req.sourceRequestRef)
          : undefined;

      if (req.intentRef && !matchedIntent) {
        pushFinding({
          code: 'MISSING_DISTRIBUTION_INTENT',
          severity: 'hard-block',
          category: 'source',
          summary: `Distribution intent "${req.intentRef}" was not found in workspace "${req.workspaceId}".`,
          sourceRef: req.intentRef,
          ownerModule: 'Distribution',
          remediation: 'Refresh Distribution intents before proposing or confirming a window.',
          affectedRefs: [req.intentRef],
        });
      }

      if (matchedIntent) {
        const lifecycle = deriveIntentLifecycle({
          intentId: matchedIntent.id,
          events: ds.v29Distribution.intentEvents,
        });
        if (lifecycle === 'invalidated' || lifecycle === 'superseded') {
          pushFinding({
            code: 'STALE_DISTRIBUTION_INTENT',
            severity: 'hard-block',
            category: 'revision',
            summary: `Distribution intent "${matchedIntent.id}" is "${lifecycle}" and cannot be scheduled.`,
            sourceRef: matchedIntent.id,
            ownerModule: 'Distribution',
            remediation: 'Prepare a fresh Distribution intent revision before scheduling.',
            affectedRefs: [matchedIntent.id],
          });
        }
        if (
          req.expectedPlanRevisionRef &&
          matchedIntent.distributionPlanRevisionRef !== req.expectedPlanRevisionRef
        ) {
          pushFinding({
            code: 'STALE_PLAN_REVISION',
            severity: 'hard-block',
            category: 'revision',
            summary: `Distribution plan revision drifted (expected ${req.expectedPlanRevisionRef}, current ${matchedIntent.distributionPlanRevisionRef}).`,
            sourceRef: matchedIntent.distributionPlanRevisionRef,
            ownerModule: 'Distribution',
            remediation: 'Re-open the latest Distribution plan revision before confirming.',
            affectedRefs: [matchedIntent.id],
          });
        }
        if (
          req.expectedBindingRevisionRef &&
          matchedIntent.destinationBindingRevisionRef !== req.expectedBindingRevisionRef
        ) {
          pushFinding({
            code: 'STALE_BINDING_REVISION',
            severity: 'hard-block',
            category: 'revision',
            summary: `Destination binding revision drifted (expected ${req.expectedBindingRevisionRef}, current ${matchedIntent.destinationBindingRevisionRef}).`,
            sourceRef: matchedIntent.destinationBindingRevisionRef,
            ownerModule: 'Distribution',
            remediation: 'Re-open the latest destination binding before confirming.',
            affectedRefs: [matchedIntent.id],
          });
        }
        affectedDependencyRefs.push(...matchedIntent.dependencyRefs);
      } else if (req.waveRef && !matchedWave) {
        pushFinding({
          code: 'MISSING_DISTRIBUTION_WAVE',
          severity: 'hard-block',
          category: 'source',
          summary: `Distribution wave "${req.waveRef}" was not found.`,
          sourceRef: req.waveRef,
          ownerModule: 'Distribution',
          remediation: 'Verify wave identity in Channels → Distribution.',
          affectedRefs: [req.waveRef],
        });
      }

      if (matchedWave) {
        const waveDeps = ds.v29Distribution.dependencies
          .filter((d) => d.dependent.kind === 'wave' && d.dependent.ref === matchedWave.id)
          .map((d) => d.id);
        affectedDependencyRefs.push(...waveDeps);
      }

      // Check channel existence & configured timezone (D4: unknown stays unknown, never invented)
      if (req.channelRef) {
        const dest = ds.destinations.find(
          (d) => d.id === req.channelRef && d.workspaceAccessRefs.includes(req.workspaceId),
        );
        if (!dest) {
          pushFinding({
            code: 'CHANNEL_NOT_IN_WORKSPACE',
            severity: 'hard-block',
            category: 'scope',
            summary: `Channel "${req.channelRef}" is not bound to workspace "${req.workspaceId}".`,
            sourceRef: req.channelRef,
            ownerModule: 'Channels',
            remediation: 'Connect or bind the destination channel inside the active workspace.',
            affectedRefs: [req.channelRef],
          });
        } else if (!dest.configuredTimezone) {
          pushFinding({
            code: 'UNKNOWN_CHANNEL_TIMEZONE',
            severity: 'unknown',
            category: 'temporal',
            summary: `Channel "${dest.displayName}" has no configured target-audience timezone (remains Unknown until configured by user).`,
            sourceRef: dest.id,
            ownerModule: 'Channels',
            remediation:
              'Explicit IANA scheduling zone from the user is preserved; configure a channel timezone if target-audience conversion is needed.',
            affectedRefs: [dest.id],
          });
        }
      }
    }
  }

  // 4. Input & Temporal / DST Resolution + Scheduling Window Policy (D4)
  let resolvedSchedule: Exclude<SchedulePoint, { readonly kind: 'date-only' }> | null =
    target?.schedule ?? null;
  let resolvedPermittedWindow: SchedulingWindowSpec | null = target?.permittedWindow ?? null;
  let candidateStartMs: number | null = null;
  let candidateEndMs: number | null = null;
  let candidateZone = req.zone ?? target?.permittedWindow?.zone ?? 'UTC';
  const alternatives: CalendarAlternativeSlot[] = [];

  const needsScheduleResolution =
    req.operation === 'create-booking' ||
    req.operation === 'reschedule-booking' ||
    req.operation === 'propose-distribution-window' ||
    req.operation === 'reschedule-window' ||
    (req.operation === 'publishing-handoff' && !target && Boolean(req.day && req.time));

  if (needsScheduleResolution) {
    if (req.title !== undefined && !req.title.trim()) {
      pushFinding({
        code: 'EMPTY_TITLE',
        severity: 'hard-block',
        category: 'source',
        summary: 'Enter a title for the video, activity, or release window.',
        sourceRef: target?.id ?? null,
        ownerModule: 'Calendar',
        remediation: 'Provide a descriptive title before saving.',
        affectedRefs: target ? [target.id] : [],
      });
    }
    if (
      (req.operation === 'create-booking' || req.operation === 'reschedule-booking') &&
      req.bookingKind !== undefined &&
      !bookingKinds.includes(req.bookingKind as (typeof bookingKinds)[number])
    ) {
      pushFinding({
        code: 'INVALID_BOOKING_KIND',
        severity: 'hard-block',
        category: 'source',
        summary: `Unsupported booking type "${req.bookingKind}".`,
        sourceRef: null,
        ownerModule: 'Calendar',
        remediation: 'Choose a supported booking type.',
        affectedRefs: [],
      });
    }

    const parsedDay = req.day ? parseCalendarDay(req.day) : null;
    const parsedTime = req.time ? /^(\d{2}):(\d{2})$/.exec(req.time) : null;
    if (!parsedDay || !parsedTime) {
      pushFinding({
        code: 'INVALID_WALL_DATETIME',
        severity: 'hard-block',
        category: 'temporal',
        summary: 'Choose a valid date (YYYY-MM-DD) and start time (HH:mm).',
        sourceRef: target?.id ?? null,
        ownerModule: 'Calendar',
        remediation: 'Provide a valid calendar date and wall-clock time.',
        affectedRefs: target ? [target.id] : [],
      });
    }

    const dur = req.durationMinutes;
    if (dur === undefined || !Number.isSafeInteger(dur) || dur <= 0) {
      pushFinding({
        code: 'INVALID_DURATION',
        severity: 'hard-block',
        category: 'window',
        summary: 'Enter a positive duration in whole minutes.',
        sourceRef: target?.id ?? null,
        ownerModule: 'Calendar',
        remediation: 'Specify a positive integer duration in minutes.',
        affectedRefs: target ? [target.id] : [],
      });
    }

    const grace = req.graceSeconds ?? target?.permittedWindow?.graceSeconds ?? 0;
    const policy = req.windowPolicy ?? target?.permittedWindow?.policy ?? 'strict';
    if (!Number.isSafeInteger(grace) || grace < 0 || (policy === 'strict' && grace > 0)) {
      pushFinding({
        code: 'INVALID_WINDOW_POLICY',
        severity: 'hard-block',
        category: 'window',
        summary: `Invalid scheduling window policy "${policy}" with graceSeconds=${grace}.`,
        sourceRef: target?.id ?? null,
        ownerModule: 'Calendar',
        remediation:
          'Use graceSeconds = 0 for strict windows, or a non-negative integer for grace policy.',
        affectedRefs: target ? [target.id] : [],
      });
    }

    if (parsedDay && parsedTime && dur !== undefined && Number.isSafeInteger(dur) && dur > 0) {
      const wall = { ...parsedDay, hour: Number(parsedTime[1]), minute: Number(parsedTime[2]) };
      const zone = req.zone ?? '';
      const resolution = resolveWallDateTime(wall, zone);
      if (resolution.kind === 'invalid-zone') {
        pushFinding({
          code: resolution.reasonCode,
          severity: 'hard-block',
          category: 'temporal',
          summary: `Invalid or empty IANA timezone "${zone}".`,
          sourceRef: target?.id ?? null,
          ownerModule: 'Calendar',
          remediation:
            'Enter a valid IANA timezone such as UTC, Asia/Baghdad, or America/New_York.',
          affectedRefs: target ? [target.id] : [],
        });
      } else if (resolution.kind === 'invalid-input') {
        pushFinding({
          code: 'INVALID_WALL_DATETIME',
          severity: 'hard-block',
          category: 'temporal',
          summary: 'Local wall-clock date/time is invalid.',
          sourceRef: target?.id ?? null,
          ownerModule: 'Calendar',
          remediation: 'Enter a valid wall-clock date and time.',
          affectedRefs: target ? [target.id] : [],
        });
      } else if (resolution.kind === 'nonexistent') {
        pushFinding({
          code: 'DST_GAP_NONEXISTENT',
          severity: 'hard-block',
          category: 'temporal',
          summary: `Local time ${req.day}T${req.time} does not exist in ${resolution.zone} (DST spring-forward gap).`,
          sourceRef: target?.id ?? null,
          ownerModule: 'Calendar',
          remediation: `Choose a valid nearby time such as ${resolution.previousValid.localIso} or ${resolution.nextValid.localIso}.`,
          affectedRefs: target ? [target.id] : [],
        });
        for (const cand of [resolution.previousValid, resolution.nextValid]) {
          const endIso = new Date(cand.utcMs + dur * 60_000).toISOString();
          alternatives.push({
            label: `${cand.localIso.slice(0, 16).replace('T', ' ')} (${resolution.zone} UTC${cand.offsetLabel})`,
            startUtcIso: cand.utcIso,
            endUtcIso: endIso,
            zone: resolution.zone,
            offsetLabel: cand.offsetLabel,
            localIso: cand.localIso,
            day: cand.localIso.slice(0, 10),
            time: cand.localIso.slice(11, 16),
            reason: 'Nearest valid wall-clock time outside the DST spring-forward gap.',
            tradeoff: 'Adjusts local wall time away from the nonexistent DST transition.',
            withinPermittedWindow: true,
          });
        }
      } else if (resolution.kind === 'ambiguous' && !req.disambiguation) {
        pushFinding({
          code: 'UNRESOLVED_DST_FOLD',
          severity: 'hard-block',
          category: 'temporal',
          summary: `This time occurs twice in ${resolution.zone} (DST fall-back fold). Choose the earlier or later occurrence.`,
          sourceRef: target?.id ?? null,
          ownerModule: 'Calendar',
          remediation: 'Explicitly select the earlier or later DST occurrence before confirming.',
          affectedRefs: target ? [target.id] : [],
        });
        for (const [idx, cand] of resolution.candidates.entries()) {
          const endIso = new Date(cand.utcMs + dur * 60_000).toISOString();
          alternatives.push({
            label: `${idx === 0 ? 'Earlier' : 'Later'} · ${cand.localIso.slice(0, 16).replace('T', ' ')} (UTC${cand.offsetLabel})`,
            startUtcIso: cand.utcIso,
            endUtcIso: endIso,
            zone: resolution.zone,
            offsetLabel: cand.offsetLabel,
            localIso: cand.localIso,
            day: cand.localIso.slice(0, 10),
            time: cand.localIso.slice(11, 16),
            reason: `Explicit DST fold occurrence (${idx === 0 ? 'earlier' : 'later'}, UTC${cand.offsetLabel}).`,
            tradeoff:
              idx === 0
                ? 'Executes on the first (pre-transition) occurrence.'
                : 'Executes 1 hour later on the second (post-transition) occurrence.',
            withinPermittedWindow: true,
          });
        }
      } else {
        const dis = disambiguateWallDateTime(wall, zone, req.disambiguation ?? 'earlier');
        if (!dis.ok) {
          pushFinding({
            code: dis.code,
            severity: 'hard-block',
            category: 'temporal',
            summary: dis.message,
            sourceRef: target?.id ?? null,
            ownerModule: 'Calendar',
            remediation: 'Choose a valid local wall-clock instant and offset.',
            affectedRefs: target ? [target.id] : [],
          });
        } else {
          const endMs = dis.instant.utcMs + dur * 60_000;
          if (!Number.isFinite(endMs)) {
            pushFinding({
              code: 'INVALID_DURATION',
              severity: 'hard-block',
              category: 'window',
              summary: 'The booking duration is too long.',
              sourceRef: target?.id ?? null,
              ownerModule: 'Calendar',
              remediation: 'Use a bounded duration in whole minutes.',
              affectedRefs: target ? [target.id] : [],
            });
          } else {
            const pw: SchedulingWindowSpec = {
              openUtcIso: dis.instant.utcIso,
              endUtcIso: new Date(endMs).toISOString(),
              zone: dis.zone,
              inclusivity: 'half-open',
              policy,
              graceSeconds: grace,
            };
            const winEval = evaluateSchedulingWindow(pw, sources.clockIso);
            if (!winEval.valid) {
              pushFinding({
                code: winEval.reasonCode,
                severity: 'hard-block',
                category: 'window',
                summary: `The scheduling window bounds or timezone are invalid (${winEval.reasonCode}).`,
                sourceRef: target?.id ?? null,
                ownerModule: 'Calendar',
                remediation: 'Fix the window start/end bounds and IANA timezone.',
                affectedRefs: target ? [target.id] : [],
              });
            } else {
              resolvedSchedule = {
                kind: 'fixed-instant',
                utcIso: dis.instant.utcIso,
                schedulingZone: dis.zone,
                offsetMinutes: dis.instant.offsetMinutes,
                offsetLabel: dis.instant.offsetLabel,
                localIso: dis.instant.localIso,
                disambiguation: dis.disambiguation,
                provenance: 'disambiguated-wall',
              };
              resolvedPermittedWindow = pw;
              candidateStartMs = dis.instant.utcMs;
              candidateEndMs = endMs;
              candidateZone = dis.zone;

              // Rescheduling a channel-bound publication window into the past is a hard blocker; manual bookings in the past warn only
              if (winEval.state === 'expired') {
                const isPublicationSchedule =
                  req.operation === 'reschedule-window' &&
                  Boolean(req.channelRef || target?.channelRef);
                pushFinding({
                  code: 'WINDOW_EXPIRED',
                  severity: isPublicationSchedule ? 'hard-block' : 'advisory-warning',
                  category: 'window',
                  summary: `Scheduled window (${pw.openUtcIso} → ${pw.endUtcIso}) is already in the past relative to ${sources.clockIso}.`,
                  sourceRef: target?.id ?? null,
                  ownerModule: 'Calendar',
                  remediation: isPublicationSchedule
                    ? 'Select a future window before confirming a publication schedule.'
                    : 'Verify whether recording a past production slot is intentional.',
                  affectedRefs: target ? [target.id] : [],
                });
              }
            }
          }
        }
      }
    }
  } else if (target && target.permittedWindow) {
    // Confirming or handing off an existing target window: validate its stored schedule & window bounds
    const winEval = evaluateSchedulingWindow(target.permittedWindow, sources.clockIso);
    if (!winEval.valid) {
      pushFinding({
        code: winEval.reasonCode,
        severity: 'hard-block',
        category: 'window',
        summary: `Target window "${target.id}" has invalid bounds or timezone (${winEval.reasonCode}).`,
        sourceRef: target.id,
        ownerModule: 'Calendar',
        remediation: 'Reschedule the window with valid bounds and timezone before confirming.',
        affectedRefs: [target.id],
      });
    } else if (
      winEval.state === 'expired' &&
      (req.operation === 'confirm-distribution-window' || req.operation === 'publishing-handoff')
    ) {
      pushFinding({
        code: 'WINDOW_EXPIRED',
        severity: 'hard-block',
        category: 'window',
        summary: `Target window "${target.id}" expired at ${target.permittedWindow.endUtcIso} (policy: ${target.permittedWindow.policy}).`,
        sourceRef: target.id,
        ownerModule: 'Calendar',
        remediation: 'Reschedule to a future permitted window before confirmation or handoff.',
        affectedRefs: [target.id],
      });
    }
    candidateStartMs = Date.parse(target.permittedWindow.openUtcIso);
    candidateEndMs = Date.parse(target.permittedWindow.endUtcIso);
    candidateZone = target.permittedWindow.zone;
  }

  // 5. Readiness Gate Evaluation (when provided for publication confirmation / handoff)
  if (
    sources.readinessSnapshot !== undefined &&
    (req.operation === 'confirm-distribution-window' || req.operation === 'publishing-handoff')
  ) {
    const rd = evaluateReadinessForDownstream(sources.readinessSnapshot, 'channels');
    if (!rd.eligible) {
      pushFinding({
        code: 'READINESS_NOT_APPROVED',
        severity: 'hard-block',
        category: 'readiness',
        summary: rd.reason,
        sourceRef: req.projectId ?? req.workspaceId,
        ownerModule: 'Readiness',
        remediation:
          'Obtain a current signed Readiness GO authorization (or satisfy all CONDITIONAL GO conditions) before confirming or handing off.',
        affectedRefs: [target?.id ?? req.sourceRequestRef ?? req.workspaceId],
      });
    }
  }

  // 6. Complete-Scope Conflict Evaluation (dependencies, resources, channels, sibling redaction)
  const scope: CalendarScopeQuery =
    req.projectId !== null
      ? { mode: 'project', workspaceId: req.workspaceId, projectId: req.projectId }
      : { mode: 'workspace', workspaceId: req.workspaceId };

  const candidateForConflicts: CandidateSchedulingWindow | undefined =
    candidateStartMs !== null &&
    candidateEndMs !== null &&
    Number.isFinite(candidateStartMs) &&
    Number.isFinite(candidateEndMs) &&
    req.operation !== 'cancel-booking' &&
    req.operation !== 'cancel-window'
      ? {
          windowId: target?.id ?? null,
          workspaceId: req.workspaceId,
          projectId: req.projectId,
          channelRef: req.channelRef ?? target?.channelRef ?? null,
          sourceRequestRef: req.sourceRequestRef ?? target?.sourceRequestRef ?? null,
          waveRef: req.waveRef ?? target?.waveRef ?? null,
          intentRef: req.intentRef ?? target?.intentRef ?? null,
          bindingRevisionRef: req.expectedBindingRevisionRef ?? target?.bindingRevisionRef ?? null,
          startUtcMs: candidateStartMs,
          endUtcMs: candidateEndMs,
          zone: candidateZone,
          resourceRefs: req.resourceRefs ?? target?.resourceRefs ?? [],
          operation: req.operation,
        }
      : undefined;

  const conflicts = candidateForConflicts
    ? evaluateCalendarConflicts(
        {
          catalog: sources.catalog,
          runwaySchedules: sources.runwaySchedules,
          canonicalWindows: sources.canonicalWindows,
          channelsDataset: sources.channelsDataset,
          clockIso: sources.clockIso,
        },
        scope,
        candidateForConflicts,
      )
    : [];

  for (const c of conflicts) {
    const category: CalendarValidationFinding['category'] =
      c.kind === 'dependency-cycle' ||
      c.kind === 'planned-dependency-order' ||
      c.kind === 'handoff-prerequisite-pending'
        ? 'dependency'
        : c.kind === 'hard-exclusive-resource' ||
            c.kind === 'soft-resource-congestion' ||
            c.kind === 'unknown-resource-capacity'
          ? 'resource'
          : c.kind === 'hard-window-violation'
            ? 'window'
            : 'channel';
    pushFinding({
      code: c.kind.toUpperCase().replaceAll('-', '_'),
      severity:
        c.severity === 'hard-block'
          ? 'hard-block'
          : c.severity === 'soft-warning'
            ? 'advisory-warning'
            : 'unknown',
      category,
      summary: c.summary,
      sourceRef: c.resourceRef ?? c.channelRef ?? c.ownEventRefs[0] ?? null,
      ownerModule:
        category === 'dependency'
          ? 'Distribution'
          : category === 'resource'
            ? 'Runway'
            : category === 'channel'
              ? 'Channels'
              : 'Calendar',
      remediation: c.remediation,
      affectedRefs: c.ownEventRefs,
    });
    for (const alt of c.suggestedAlternatives) {
      if (!alternatives.some((a) => a.startUtcIso === alt.startUtcIso)) {
        alternatives.push(alt);
      }
    }
  }

  // 7. Downstream Release & Authorization Impact (V27 & V30)
  const downstream = inspectDownstreamReleaseImpact(
    sources,
    req.workspaceId,
    target?.id ?? null,
    req.sourceRequestRef ?? target?.sourceRequestRef ?? null,
  );
  if (
    downstream.invalidatedAuthorizationIds.length > 0 &&
    (req.operation === 'reschedule-window' || req.operation === 'cancel-window')
  ) {
    pushFinding({
      code: 'AUTHORIZATION_WILL_BE_INVALIDATED',
      severity: 'advisory-warning',
      category: 'authorization',
      summary: `Committing this scheduling change will permanently revoke ${downstream.invalidatedAuthorizationIds.length} active release authorization(s) (${downstream.invalidatedAuthorizationIds.join(', ')}). Immutable release snapshots and historical delivery receipts remain untouched.`,
      sourceRef: target?.id ?? null,
      ownerModule: 'Governance',
      remediation:
        'Branch a new draft release revision in Channels → Publishing and obtain fresh human authorization after rescheduling.',
      affectedRefs: [
        ...downstream.affectedV27ReleaseRevisionIds,
        ...downstream.affectedV30RevisionIds,
      ],
    });
  }

  // Unknowns block confirmation/handoff ONLY when they represent unknown exclusive resource capacity on confirm/handoff
  const blockingUnknowns =
    req.operation === 'confirm-distribution-window' || req.operation === 'publishing-handoff'
      ? unknowns.filter((u) => u.category === 'resource')
      : [];

  const ok = hardBlockers.length === 0 && blockingUnknowns.length === 0;
  const outcome: CalendarValidationResult['outcome'] = !ok
    ? 'blocked'
    : advisoryWarnings.length > 0 || unknowns.length > 0
      ? 'valid-with-warnings'
      : 'valid';

  const affectedEventRefs = [
    ...new Set([
      ...(target ? [target.id] : []),
      ...conflicts.flatMap((c) => c.ownEventRefs),
      ...downstream.affectedV27ReleaseRevisionIds,
      ...downstream.affectedV30RevisionIds,
    ]),
  ];

  const evaluatedRevisions = buildSourceRevisionMap(
    sources,
    req,
    downstream.affectedV27ReleaseRevisionIds,
    downstream.affectedV30RevisionIds,
  );

  return {
    validation: {
      ok,
      operation: req.operation,
      outcome,
      hardBlockers,
      advisoryWarnings,
      unknowns,
      evaluatedAtUtcIso: sources.clockIso,
      evaluatedRevisions,
      affectedRefs: affectedEventRefs,
      alternatives,
    },
    conflicts,
    resolvedSchedule,
    resolvedPermittedWindow,
    affectedEventRefs,
    affectedDependencyRefs: [...new Set(affectedDependencyRefs)],
    downstream,
  };
}

let previewCounter = 0;

/**
 * Generates a detached, deeply frozen, non-mutating Schedule Impact Preview before committing
 * any scheduling command. Captures exact `expectedSourceRevisions` so stale previews are rejected at commit.
 */
export function previewSchedulingChange(
  sources: SchedulingValidationSources,
  req: SchedulingValidationRequest,
): CalendarScheduleImpactPreview {
  const evaluated = validateSchedulingOperation(sources, req);
  previewCounter += 1;

  const isCancel = req.operation === 'cancel-booking' || req.operation === 'cancel-window';
  const affectedReleaseRevisionRefs = [
    ...evaluated.downstream.affectedV27ReleaseRevisionIds,
    ...evaluated.downstream.affectedV30RevisionIds,
  ];
  const hasDownstreamInvalidation = evaluated.downstream.invalidatedAuthorizationIds.length > 0;

  const atomicityNotice = hasDownstreamInvalidation
    ? 'CalendarRepository updates the canonical scheduling window and revokes affected un-dispatched release authorizations in session memory. Existing immutable release snapshots and historical receipts are preserved untouched; creating a new release revision and fresh authorization requires a separate explicit human action in Channels → Publishing (no cross-owner cascade).'
    : 'Commits atomically to the canonical session-scoped CalendarRepository only. Runway tasks, Distribution intents, and Publishing release snapshots are never auto-mutated.';

  return detachAndFreeze<CalendarScheduleImpactPreview>({
    previewId: `CAL-PREV-${sources.repositoryRevision}-${previewCounter}`,
    operation: req.operation,
    workspaceId: req.workspaceId,
    projectId: req.projectId,
    targetWindowId: req.targetWindow?.id ?? null,
    previousSchedule: req.targetWindow?.schedule ?? null,
    previousPermittedWindow: req.targetWindow?.permittedWindow ?? null,
    proposedSchedule: isCancel ? null : evaluated.resolvedSchedule,
    proposedPermittedWindow: isCancel ? null : evaluated.resolvedPermittedWindow,
    validation: evaluated.validation,
    conflicts: evaluated.conflicts,
    affectedEventRefs: evaluated.affectedEventRefs,
    affectedDependencyRefs: evaluated.affectedDependencyRefs,
    affectedReleaseRevisionRefs,
    invalidatedAuthorizationIds: evaluated.downstream.invalidatedAuthorizationIds,
    suggestedAlternatives: evaluated.validation.alternatives,
    expectedSourceRevisions: evaluated.validation.evaluatedRevisions,
    atomicityNotice,
    canCommit: evaluated.validation.ok,
    evaluatedAtUtcIso: sources.clockIso,
  });
}

/**
 * Verifies that every revision recorded in a preview still matches live source revisions at commit time.
 * Rejects stale previews deterministically so outdated previews cannot apply silently.
 */
export function verifyPreviewFreshness(
  preview: CalendarScheduleImpactPreview,
  currentEvaluatedRevisions: Readonly<Record<string, string>>,
): { readonly fresh: boolean; readonly driftedKeys: readonly string[] } {
  const drifted: string[] = [];
  for (const [key, expected] of Object.entries(preview.expectedSourceRevisions)) {
    if (currentEvaluatedRevisions[key] !== expected) {
      drifted.push(
        `${key} (preview: ${expected}, current: ${currentEvaluatedRevisions[key] ?? 'missing'})`,
      );
    }
  }
  return { fresh: drifted.length === 0, driftedKeys: drifted };
}
