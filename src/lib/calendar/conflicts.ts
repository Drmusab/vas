// Pure Reusable Scheduling Conflict Evaluation & Alternative Slot Engine (CAL-01 Slice 2).
// Reuses existing Distribution V29 (`detectDependencyCycles`, `expandWaveDependencies`, `resolvePrerequisiteState`),
// Channels V27 (`detectReleaseCollisions`), and Runway (`capacity`) engines — ZERO business-logic duplication.
// Evaluates the COMPLETE relevant workspace scope (never limited to rendered month cells) and redacts
// sibling-project details when reporting shared-resource conflicts in project scope.

import type { ChannelsFixtureDataset } from '../channels/domain.ts';
import {
  detectDependencyCycles,
  expandWaveDependencies,
  resolvePrerequisiteState,
} from '../channels/distribution-v29-engine.ts';
import { detectReleaseCollisions } from '../channels/engine.ts';
import { capacity as evaluateRunwayCapacity } from '../runway/analysis.ts';
import { MIN as RUNWAY_MIN } from '../runway/models.ts';
import { findWorkspace, type CatalogState } from '../workspaces/catalog.ts';
import type { ScopedRunwaySchedule } from '../workspaces/runway-calendar.ts';
import type {
  CalendarAlternativeSlot,
  CalendarConflictFinding,
  CalendarOperationKind,
  CalendarSchedulingWindow,
  CalendarScopeQuery,
} from './model.ts';
import {
  evaluateSchedulingWindow,
  formatOffsetMinutes,
  intervalsIntersect,
  isValidIanaTimezone,
  offsetMinutesAt,
  parseStrictUtcMs,
  utcToZonedParts,
} from './time.ts';

/** Default soft congestion window on the same channel (non-overlapping but closely spaced: 2 hours). */
export const DEFAULT_CHANNEL_CONGESTION_MINUTES = 120;

export interface ConflictEvaluationContext {
  readonly catalog: CatalogState;
  readonly runwaySchedules: readonly ScopedRunwaySchedule[];
  readonly canonicalWindows: readonly CalendarSchedulingWindow[];
  readonly channelsDataset?: ChannelsFixtureDataset;
  readonly clockIso: string;
  readonly channelCongestionMinutes?: number;
}

export interface CandidateSchedulingWindow {
  readonly windowId: string | null;
  readonly workspaceId: string;
  readonly projectId: string | null;
  readonly channelRef: string | null;
  readonly sourceRequestRef: string | null;
  readonly waveRef: string | null;
  readonly intentRef: string | null;
  readonly bindingRevisionRef: string | null;
  readonly startUtcMs: number;
  readonly endUtcMs: number;
  readonly zone: string;
  readonly resourceRefs: readonly string[];
  readonly operation: CalendarOperationKind;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function buildAlternativeFromUtc(
  startUtcMs: number,
  durationMs: number,
  zone: string,
  reason: string,
  tradeoff: string,
  permittedBounds?: { readonly openUtcMs: number; readonly endUtcMs: number } | null,
): CalendarAlternativeSlot {
  const safeZone = isValidIanaTimezone(zone) ? zone : 'UTC';
  const endUtcMs = startUtcMs + durationMs;
  const p = utcToZonedParts(startUtcMs, safeZone);
  const offset = offsetMinutesAt(startUtcMs, safeZone);
  const offsetLabel = formatOffsetMinutes(offset);
  const day = `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
  const time = `${pad2(p.hour)}:${pad2(p.minute)}`;
  const localIso = `${day}T${time}:${pad2(p.second)}${offsetLabel}`;
  const withinPermittedWindow = permittedBounds
    ? startUtcMs >= permittedBounds.openUtcMs && endUtcMs <= permittedBounds.endUtcMs
    : true;

  return {
    label: `${day} ${time} (${safeZone} UTC${offsetLabel})`,
    startUtcIso: new Date(startUtcMs).toISOString(),
    endUtcIso: new Date(endUtcMs).toISOString(),
    zone: safeZone,
    offsetLabel,
    localIso,
    day,
    time,
    reason,
    tradeoff,
    withinPermittedWindow,
  };
}

/**
 * Proposes up to `maxCount` non-conflicting alternative time slots near a conflicting candidate
 * without ever auto-moving or choosing a winner on behalf of the user.
 */
export function suggestAlternativeSlots(input: {
  readonly candidate: CandidateSchedulingWindow;
  readonly busyIntervals: readonly { readonly startUtcMs: number; readonly endUtcMs: number }[];
  readonly minStartUtcMs?: number;
  readonly maxCount?: number;
  readonly reason: string;
}): readonly CalendarAlternativeSlot[] {
  const durationMs = Math.max(60_000, input.candidate.endUtcMs - input.candidate.startUtcMs);
  const maxCount = input.maxCount ?? 3;
  const minStart = input.minStartUtcMs ?? input.candidate.startUtcMs;
  const out: CalendarAlternativeSlot[] = [];

  // Candidate offsets: right after each conflicting interval end, plus +1h, +2h, +3h, +24h steps
  const candidateStarts = new Set<number>();
  for (const b of input.busyIntervals) {
    if (b.endUtcMs >= minStart) candidateStarts.add(b.endUtcMs);
  }
  const baseStart = Math.max(minStart, input.candidate.startUtcMs);
  for (const stepMin of [60, 120, 180, 240, 1440, 2880]) {
    candidateStarts.add(baseStart + stepMin * 60_000);
  }

  const sorted = [...candidateStarts].sort((a, b) => a - b);
  for (const startMs of sorted) {
    if (out.length >= maxCount) break;
    if (startMs < minStart) continue;
    const endMs = startMs + durationMs;
    const overlaps = input.busyIntervals.some((b) =>
      intervalsIntersect(startMs, endMs, b.startUtcMs, b.endUtcMs),
    );
    if (overlaps) continue;
    const deltaMin = Math.round((startMs - input.candidate.startUtcMs) / 60_000);
    const tradeoff =
      deltaMin === 0
        ? 'Keeps original slot timing.'
        : deltaMin > 0
          ? `Shifts schedule later by ${deltaMin >= 1440 ? `${Math.round(deltaMin / 60)}h` : `${deltaMin}m`}; requires human confirmation.`
          : `Shifts schedule earlier by ${Math.abs(deltaMin)}m; requires human confirmation.`;
    out.push(
      buildAlternativeFromUtc(startMs, durationMs, input.candidate.zone, input.reason, tradeoff),
    );
  }

  return out;
}

function windowIntervalMs(
  w: CalendarSchedulingWindow,
): { readonly startUtcMs: number; readonly endUtcMs: number } | null {
  if (w.status === 'cancelled') return null;
  if (w.permittedWindow) {
    const s = parseStrictUtcMs(w.permittedWindow.openUtcIso);
    const e = parseStrictUtcMs(w.permittedWindow.endUtcIso);
    if (Number.isFinite(s) && Number.isFinite(e) && e > s) {
      return { startUtcMs: s, endUtcMs: e };
    }
  }
  if (w.schedule.kind === 'fixed-instant') {
    const s = parseStrictUtcMs(w.schedule.utcIso);
    if (Number.isFinite(s)) return { startUtcMs: s, endUtcMs: s + 60_000 };
  }
  return null;
}

/**
 * Evaluates all scheduling conflicts across the COMPLETE relevant workspace scope (never restricted
 * to rendered calendar cells). Protects sibling-project privacy when `scope.mode === 'project'`.
 */
export function evaluateCalendarConflicts(
  ctx: ConflictEvaluationContext,
  scope: CalendarScopeQuery,
  candidate?: CandidateSchedulingWindow,
): readonly CalendarConflictFinding[] {
  const findings: CalendarConflictFinding[] = [];
  const congestionMs =
    (ctx.channelCongestionMinutes ?? DEFAULT_CHANNEL_CONGESTION_MINUTES) * 60_000;

  const targetWorkspaceIds: readonly string[] =
    scope.mode === 'global'
      ? scope.workspaceId
        ? [scope.workspaceId]
        : ctx.catalog.workspaces.filter((w) => !w.archived).map((w) => w.workspaceId)
      : [scope.workspaceId];

  const viewerProjectId = scope.mode === 'project' ? scope.projectId : null;

  for (const wsId of targetWorkspaceIds) {
    const ws = findWorkspace(ctx.catalog, wsId);
    if (ws?.archived) continue;

    // Complete workspace-level active windows (including all sibling projects for shared resource/channel evaluation)
    const wsWindows = ctx.canonicalWindows.filter(
      (w) => w.workspaceId === wsId && w.status !== 'cancelled',
    );
    const wsRunwaySchedules = ctx.runwaySchedules.filter((s) => s.workspaceId === wsId);
    const ds = ctx.channelsDataset;

    // -----------------------------------------------------------------------
    // 1. Scheduling-window boundary / validity violations on in-scope windows
    // -----------------------------------------------------------------------
    for (const w of wsWindows) {
      if (viewerProjectId && w.projectId !== null && w.projectId !== viewerProjectId) continue;
      if (candidate && candidate.windowId === w.id) continue;
      if (!w.permittedWindow) continue;
      const ev = evaluateSchedulingWindow(w.permittedWindow, ctx.clockIso);
      if (!ev.valid) {
        findings.push({
          id: `conflict-win-invalid-${w.id}`,
          kind: 'hard-window-violation',
          severity: 'hard-block',
          summary: `Calendar window "${w.title}" (${w.id}) has invalid bounds or timezone (${ev.reasonCode}).`,
          scopeMode: scope.mode,
          ownEventRefs: [w.id],
          hasRedactedSiblingConflict: false,
          siblingConflictCount: 0,
          resourceRef: null,
          channelRef: w.channelRef,
          policyReason: 'Canonical scheduling windows must have valid IANA zones and open < end.',
          remediation: 'Update the window bounds or timezone before confirmation.',
          suggestedAlternatives: [],
        });
      }
    }

    // -----------------------------------------------------------------------
    // 2. Distribution V29 Dependency Cycles, Planned Order & Handoff Prerequisites
    //    Reuses `detectDependencyCycles`, `expandWaveDependencies`, `resolvePrerequisiteState` directly!
    // -----------------------------------------------------------------------
    if (ds) {
      const wsPlans = ds.v29Distribution.plans.filter(
        (p) => p.workspaceId === wsId && p.status !== 'superseded' && p.status !== 'archived',
      );
      const wsPlanIds = new Set(wsPlans.map((p) => p.id));
      const wsPlanRevIds = new Set(wsPlans.map((p) => p.revisionId));
      const wsBindings = ds.v29Distribution.bindings.filter(
        (b) => b.workspaceId === wsId && wsPlanIds.has(b.planId),
      );
      const wsWaves = ds.v29Distribution.waves.filter((w) => wsPlanIds.has(w.planId));
      const wsDeps = ds.v29Distribution.dependencies.filter((d) =>
        wsPlanRevIds.has(d.planRevisionRef),
      );

      if (wsDeps.length > 0 && wsBindings.length > 0) {
        const cycle = detectDependencyCycles({
          bindings: wsBindings,
          waves: wsWaves,
          dependencies: wsDeps,
        });
        if (cycle.hasCycle || cycle.invalidEndpointDependencyIds.length > 0) {
          findings.push({
            id: `conflict-cycle-${wsId}`,
            kind: 'dependency-cycle',
            severity: 'hard-block',
            summary:
              cycle.blockingReason ??
              'Mandatory prerequisite cycle or invalid dependency edge detected in Distribution.',
            scopeMode: scope.mode,
            ownEventRefs: [...cycle.affectedBindingRefs, ...cycle.affectedWaveRefs],
            hasRedactedSiblingConflict: false,
            siblingConflictCount: 0,
            resourceRef: null,
            channelRef: null,
            cyclePath: cycle.cyclePaths[0],
            policyReason:
              'Distribution dependency graphs must be acyclic for mandatory prerequisites.',
            remediation:
              cycle.proposedResolution ??
              'Resolve the cyclic dependency edges in Channels → Distribution (edges are never auto-deleted).',
            suggestedAlternatives: [],
          });
        }

        // Map binding/wave planned timestamps from canonical windows + candidate + legacy calendarEvents
        const plannedStartByBindingOrWave = new Map<string, number>();
        const resolvePlannedMs = (calRef: string | null): number | null => {
          if (!calRef) return null;
          if (
            candidate &&
            candidate.workspaceId === wsId &&
            (candidate.windowId === calRef || candidate.sourceRequestRef === calRef)
          ) {
            return candidate.startUtcMs;
          }
          const cw = wsWindows.find((w) => w.id === calRef || w.sourceRequestRef === calRef);
          if (cw) {
            const iv = windowIntervalMs(cw);
            if (iv) return iv.startUtcMs;
          }
          const leg = ds.calendarEvents.find((e) => e.id === calRef && e.workspaceId === wsId);
          if (leg) {
            const ms = parseStrictUtcMs(leg.normalizedUtcIso);
            if (Number.isFinite(ms)) return ms;
          }
          return null;
        };

        for (const wave of wsWaves) {
          const ms = resolvePlannedMs(wave.calendarRequestRef);
          if (ms !== null) plannedStartByBindingOrWave.set(wave.id, ms);
        }
        for (const b of wsBindings) {
          const intent = ds.v29Distribution.intentPayloads.find(
            (i) => i.workspaceId === wsId && i.destinationBindingRevisionRef === b.revisionId,
          );
          const wave = b.waveRef ? wsWaves.find((w) => w.id === b.waveRef) : undefined;
          const ref = intent?.calendarRequestRef ?? wave?.calendarRequestRef ?? null;
          const ms = resolvePlannedMs(ref);
          if (ms !== null) plannedStartByBindingOrWave.set(b.revisionId, ms);
        }

        // Planned dependency ordering check (allows future planning when dependent >= prereq + minDelay!)
        const expanded = expandWaveDependencies({
          bindings: wsBindings,
          waves: wsWaves,
          dependencies: wsDeps,
        });
        for (const edge of expanded) {
          const depObj = wsDeps.find((d) => d.id === edge.sourceDependencyId);
          const minDelayMs = (depObj?.minimumDelaySeconds ?? 0) * 1000;
          const depTime = plannedStartByBindingOrWave.get(edge.dependentBindingRef);
          const preTime = plannedStartByBindingOrWave.get(edge.prerequisiteBindingRef);
          if (depTime !== undefined && preTime !== undefined && depTime < preTime + minDelayMs) {
            const relevantToCandidate =
              !candidate ||
              candidate.bindingRevisionRef === edge.dependentBindingRef ||
              candidate.bindingRevisionRef === edge.prerequisiteBindingRef ||
              (candidate.waveRef !== null &&
                wsBindings.some(
                  (b) =>
                    b.waveRef === candidate.waveRef &&
                    (b.revisionId === edge.dependentBindingRef ||
                      b.revisionId === edge.prerequisiteBindingRef),
                ));
            if (!relevantToCandidate) continue;

            const suggested = candidate
              ? suggestAlternativeSlots({
                  candidate,
                  busyIntervals: [],
                  minStartUtcMs: preTime + minDelayMs,
                  reason: `Satisfies mandatory dependency ${edge.sourceDependencyId} after ${edge.prerequisiteBindingRef}.`,
                })
              : [];
            findings.push({
              id: `conflict-dep-order-${edge.sourceDependencyId}-${edge.dependentBindingRef}`,
              kind: 'planned-dependency-order',
              severity: 'hard-block',
              summary: `Planned schedule for ${edge.dependentBindingRef} (${new Date(depTime).toISOString()}) precedes mandatory prerequisite ${edge.prerequisiteBindingRef} (${new Date(preTime + minDelayMs).toISOString()}).`,
              scopeMode: scope.mode,
              ownEventRefs: [edge.dependentBindingRef, edge.prerequisiteBindingRef],
              hasRedactedSiblingConflict: false,
              siblingConflictCount: 0,
              resourceRef: null,
              channelRef: candidate?.channelRef ?? null,
              policyReason:
                'Planned precedence requires a dependent delivery to be scheduled at or after its mandatory prerequisite plus required delay.',
              remediation:
                'Move the dependent delivery after its prerequisite window, or adjust the prerequisite first.',
              suggestedAlternatives: suggested,
            });
          }
        }

        // Actual handoff prerequisite check (STRICTLY for `publishing-handoff`, NOT blocking future planning!)
        if (candidate && candidate.operation === 'publishing-handoff') {
          const matchingBinding = wsBindings.find(
            (b) =>
              (candidate.bindingRevisionRef && b.revisionId === candidate.bindingRevisionRef) ||
              (candidate.waveRef && b.waveRef === candidate.waveRef) ||
              (candidate.channelRef && b.destinationChannelRef === candidate.channelRef),
          );
          if (matchingBinding) {
            const prereqState = resolvePrerequisiteState({
              binding: matchingBinding,
              dependencies: wsDeps,
              publications: ds.publicationRecords,
            });
            if (!prereqState.allMandatorySatisfiedNow) {
              findings.push({
                id: `conflict-handoff-prereq-${matchingBinding.revisionId}`,
                kind: 'handoff-prerequisite-pending',
                severity: 'hard-block',
                summary: `Actual publishing handoff for ${matchingBinding.revisionId} is blocked until mandatory prerequisite(s) complete: ${prereqState.pendingMandatoryDependencyIds.join(', ') || prereqState.reasonCodes.join(', ')}.`,
                scopeMode: scope.mode,
                ownEventRefs: [
                  matchingBinding.revisionId,
                  ...prereqState.pendingMandatoryDependencyIds,
                ],
                hasRedactedSiblingConflict: false,
                siblingConflictCount: 0,
                resourceRef: null,
                channelRef: candidate.channelRef,
                policyReason:
                  'Future planning is permitted ahead of prerequisite completion, but actual handoff requires verified prerequisite completion.',
                remediation:
                  'Complete and verify mandatory prerequisite publication(s) before handoff.',
                suggestedAlternatives: [],
              });
            }
          }
        }
      }

      // Reuse Channels V27 `detectReleaseCollisions` for same-workspace releases
      const wsReleases = ds.releasePackages.filter(
        (r) =>
          r.workspaceId === wsId &&
          r.status !== 'superseded' &&
          (!viewerProjectId || r.projectId === viewerProjectId),
      );
      if (wsReleases.length > 0) {
        const releaseCollisions = detectReleaseCollisions({
          releases: wsReleases,
          publications: ds.publicationRecords.filter((p) => p.workspaceId === wsId),
          settings: ds.publicationSettings,
          assets: ds.assets.filter((a) => a.workspaceId === wsId),
          destinations: ds.destinations,
        });
        for (const col of releaseCollisions) {
          if (candidate?.channelRef && col.destinationChannelRef !== candidate.channelRef) {
            continue;
          }
          findings.push({
            id: `conflict-rel-${col.id}`,
            kind: 'release-collision',
            severity: col.severity === 'hard-block' ? 'hard-block' : 'soft-warning',
            summary: col.summary,
            scopeMode: scope.mode,
            ownEventRefs: [...col.releaseRevisionRefs],
            hasRedactedSiblingConflict: false,
            siblingConflictCount: 0,
            resourceRef: null,
            channelRef: col.destinationChannelRef,
            policyReason: `Channels release collision rule (${col.kind}).`,
            remediation: col.remediation,
            suggestedAlternatives: [],
          });
        }
      }
    }

    // -----------------------------------------------------------------------
    // 3. Runway Authoritative Resource Capacity & Shared-Resource Overlaps
    //    Reuses Runway `capacity()` + enforces sibling-project privacy redaction!
    // -----------------------------------------------------------------------
    // Build workspace-level resource pool from authoritative Runway schedules
    const resourcePool = new Map<
      string,
      {
        readonly capacity: number;
        readonly stale: boolean;
        readonly tasks: {
          readonly projectId: string;
          readonly taskId: string;
          readonly startUtcMs: number;
          readonly endUtcMs: number;
          readonly units: number;
        }[];
      }
    >();

    for (const sched of wsRunwaySchedules) {
      const runwayConflicts = evaluateRunwayCapacity(sched.plan, sched.ctx, sched.result);
      // Surface existing Runway capacity findings for visible projects
      if (!candidate && (!viewerProjectId || sched.projectId === viewerProjectId)) {
        for (const rc of runwayConflicts) {
          findings.push({
            id: `conflict-rw-${sched.projectId}-${rc.resource}-${rc.from}`,
            kind:
              rc.state === 'Missing capacity data' || rc.state === 'Stale snapshot'
                ? 'unknown-resource-capacity'
                : rc.state === 'At risk'
                  ? 'soft-resource-congestion'
                  : 'hard-exclusive-resource',
            severity:
              rc.state === 'Missing capacity data' || rc.state === 'Stale snapshot'
                ? 'unknown'
                : rc.state === 'At risk'
                  ? 'soft-warning'
                  : 'hard-block',
            summary: `Runway resource "${rc.resource}" is "${rc.state}" (load ${rc.load} / capacity ${rc.available}).`,
            scopeMode: scope.mode,
            ownEventRefs: rc.ids.map((id) => `runway:${sched.projectId}:${id}`),
            hasRedactedSiblingConflict: false,
            siblingConflictCount: 0,
            resourceRef: rc.resource,
            channelRef: null,
            policyReason: 'Authoritative Runway resource capacity snapshot.',
            remediation:
              'Open Production Plan → Runway to review resource capacity or assignments.',
            suggestedAlternatives: [],
          });
        }
      }

      for (const r of sched.ctx.resources.rows) {
        const existing = resourcePool.get(r.id) ?? {
          capacity: sched.plan.capacityOverrides[r.id] ?? r.capacity,
          stale: sched.ctx.resources.stale,
          tasks: [],
        };
        for (const t of sched.plan.tasks) {
          const demandUnits = t.demand
            .filter((d) => d.resource === r.id)
            .reduce((sum, d) => sum + d.units, 0);
          if (demandUnits <= 0) continue;
          const row = sched.result.rows.find((x) => x.id === t.id);
          if (!row) continue;
          existing.tasks.push({
            projectId: sched.projectId,
            taskId: t.id,
            startUtcMs: row.start * RUNWAY_MIN,
            endUtcMs: row.finish * RUNWAY_MIN,
            units: demandUnits,
          });
        }
        resourcePool.set(r.id, existing);
      }
    }

    // Evaluate candidate resource reservations against workspace-wide pool & other Calendar windows
    if (candidate && candidate.workspaceId === wsId && candidate.resourceRefs.length > 0) {
      for (const resId of candidate.resourceRefs) {
        const authRes = resourcePool.get(resId);
        if (!authRes || authRes.stale) {
          findings.push({
            id: `conflict-res-unknown-${resId}`,
            kind: 'unknown-resource-capacity',
            severity: 'unknown',
            summary: !authRes
              ? `Resource "${resId}" has no authoritative capacity record in workspace "${wsId}"; availability is unknown.`
              : `Resource "${resId}" capacity snapshot is stale; availability cannot be verified.`,
            scopeMode: scope.mode,
            ownEventRefs: candidate.windowId ? [candidate.windowId] : [],
            hasRedactedSiblingConflict: false,
            siblingConflictCount: 0,
            resourceRef: resId,
            channelRef: null,
            policyReason: 'Unknown resource capacity is never treated as confirmed availability.',
            remediation:
              'Supply or refresh an authoritative Resources capacity snapshot in Production Plan → Runway before confirming exclusive bookings.',
            suggestedAlternatives: [],
          });
          continue;
        }

        // Gather all overlapping commitments (Runway tasks + other confirmed Calendar windows)
        const ownRefs: string[] = [];
        let siblingCount = 0;
        let overlappingUnits = 0;
        const busyIntervals: { startUtcMs: number; endUtcMs: number }[] = [];

        for (const rt of authRes.tasks) {
          if (
            intervalsIntersect(candidate.startUtcMs, candidate.endUtcMs, rt.startUtcMs, rt.endUtcMs)
          ) {
            overlappingUnits += rt.units;
            busyIntervals.push({ startUtcMs: rt.startUtcMs, endUtcMs: rt.endUtcMs });
            if (viewerProjectId && rt.projectId !== viewerProjectId) {
              siblingCount += 1;
            } else {
              ownRefs.push(`runway:${rt.projectId}:${rt.taskId}`);
            }
          }
        }

        for (const w of wsWindows) {
          if (w.id === candidate.windowId) continue;
          if (!(w.resourceRefs ?? []).includes(resId)) continue;
          const iv = windowIntervalMs(w);
          if (!iv) continue;
          if (
            intervalsIntersect(candidate.startUtcMs, candidate.endUtcMs, iv.startUtcMs, iv.endUtcMs)
          ) {
            overlappingUnits += 1;
            busyIntervals.push(iv);
            if (viewerProjectId && w.projectId !== null && w.projectId !== viewerProjectId) {
              siblingCount += 1;
            } else {
              ownRefs.push(w.id);
            }
          }
        }

        const totalUnits = overlappingUnits + 1;
        if (totalUnits > authRes.capacity) {
          const suggested = suggestAlternativeSlots({
            candidate,
            busyIntervals,
            reason: `Avoids exclusive resource overlap on ${resId}.`,
          });
          const hasRedacted = siblingCount > 0;
          findings.push({
            id: `conflict-res-over-${resId}`,
            kind: 'hard-exclusive-resource',
            severity: 'hard-block',
            summary: hasRedacted
              ? `Shared resource "${resId}" exceeds capacity (${totalUnits}/${authRes.capacity}) due to ${siblingCount} overlapping commitment(s) in another project within this workspace (details redacted for project isolation).`
              : `Resource "${resId}" exceeds authoritative capacity (${totalUnits}/${authRes.capacity}) during this interval.`,
            scopeMode: scope.mode,
            ownEventRefs: ownRefs,
            hasRedactedSiblingConflict: hasRedacted,
            siblingConflictCount: siblingCount,
            resourceRef: resId,
            channelRef: null,
            policyReason: 'Exclusive authoritative resource capacity cannot be double-booked.',
            remediation:
              'Choose an alternative time slot where the resource is free; VAS never auto-moves existing commitments.',
            suggestedAlternatives: suggested,
          });
        } else if (totalUnits >= authRes.capacity && overlappingUnits > 0) {
          findings.push({
            id: `conflict-res-cong-${resId}`,
            kind: 'soft-resource-congestion',
            severity: 'soft-warning',
            summary:
              siblingCount > 0
                ? `Shared resource "${resId}" reaches full capacity (${totalUnits}/${authRes.capacity}) alongside ${siblingCount} commitment(s) in another project within this workspace (details redacted).`
                : `Resource "${resId}" reaches full capacity (${totalUnits}/${authRes.capacity}) during this interval.`,
            scopeMode: scope.mode,
            ownEventRefs: ownRefs,
            hasRedactedSiblingConflict: siblingCount > 0,
            siblingConflictCount: siblingCount,
            resourceRef: resId,
            channelRef: null,
            policyReason: 'Advisory warning when resource reaches 100% simultaneous utilization.',
            remediation: 'Confirm headroom or select a less congested slot.',
            suggestedAlternatives: [],
          });
        }
      }
    }

    // -----------------------------------------------------------------------
    // 4. Channel Scheduling Conflicts (Hard Same-Slot Overlap & Soft Congestion)
    //    Evaluated across ALL active in-scope channel windows (never just visible month!)
    // -----------------------------------------------------------------------
    const channelItems: {
      readonly id: string;
      readonly projectId: string | null;
      readonly channelRef: string;
      readonly startUtcMs: number;
      readonly endUtcMs: number;
    }[] = [];

    for (const w of wsWindows) {
      if (!w.channelRef || w.id === candidate?.windowId) continue;
      const iv = windowIntervalMs(w);
      if (!iv) continue;
      channelItems.push({
        id: w.id,
        projectId: w.projectId,
        channelRef: w.channelRef,
        startUtcMs: iv.startUtcMs,
        endUtcMs: iv.endUtcMs,
      });
    }

    if (candidate && candidate.workspaceId === wsId && candidate.channelRef) {
      const sameChannel = channelItems.filter((c) => c.channelRef === candidate.channelRef);
      const hardOverlaps = sameChannel.filter((c) =>
        intervalsIntersect(candidate.startUtcMs, candidate.endUtcMs, c.startUtcMs, c.endUtcMs),
      );
      if (hardOverlaps.length > 0) {
        const ownRefs: string[] = [];
        let siblingCount = 0;
        for (const ov of hardOverlaps) {
          if (viewerProjectId && ov.projectId !== null && ov.projectId !== viewerProjectId) {
            siblingCount += 1;
          } else {
            ownRefs.push(ov.id);
          }
        }
        const suggested = suggestAlternativeSlots({
          candidate,
          busyIntervals: sameChannel,
          reason: `Avoids overlapping publication window on channel ${candidate.channelRef}.`,
        });
        findings.push({
          id: `conflict-ch-overlap-${candidate.channelRef}`,
          kind: 'channel-same-slot-hard',
          severity: 'hard-block',
          summary:
            siblingCount > 0
              ? `Channel ${candidate.channelRef} already has ${siblingCount} overlapping scheduled window(s) in another project within this workspace (details redacted).`
              : `Channel ${candidate.channelRef} already has an overlapping scheduled window (${ownRefs.join(', ')}).`,
          scopeMode: scope.mode,
          ownEventRefs: ownRefs,
          hasRedactedSiblingConflict: siblingCount > 0,
          siblingConflictCount: siblingCount,
          resourceRef: null,
          channelRef: candidate.channelRef,
          policyReason: 'Two confirmed releases cannot occupy the exact same channel slot.',
          remediation:
            'Choose a non-overlapping slot; VAS does not automatically pick a winner or move existing slots.',
          suggestedAlternatives: suggested,
        });
      } else {
        // Non-overlapping but within soft congestion proximity
        const nearSlots = sameChannel.filter(
          (c) =>
            Math.abs(candidate.startUtcMs - c.endUtcMs) < congestionMs ||
            Math.abs(c.startUtcMs - candidate.endUtcMs) < congestionMs,
        );
        if (nearSlots.length > 0) {
          const ownRefs: string[] = [];
          let siblingCount = 0;
          for (const near of nearSlots) {
            if (viewerProjectId && near.projectId !== null && near.projectId !== viewerProjectId) {
              siblingCount += 1;
            } else {
              ownRefs.push(near.id);
            }
          }
          const suggested = suggestAlternativeSlots({
            candidate,
            busyIntervals: sameChannel.map((c) => ({
              startUtcMs: c.startUtcMs - congestionMs,
              endUtcMs: c.endUtcMs + congestionMs,
            })),
            reason: `Provides at least ${Math.round(congestionMs / 60_000)}m cadence buffer on ${candidate.channelRef}.`,
          });
          findings.push({
            id: `conflict-ch-cong-${candidate.channelRef}`,
            kind: 'channel-congestion-soft',
            severity: 'soft-warning',
            summary:
              siblingCount > 0
                ? `Channel ${candidate.channelRef} has another release scheduled within ${Math.round(congestionMs / 60_000)} minutes in another project within this workspace (details redacted).`
                : `Channel ${candidate.channelRef} already has a closely spaced release (${ownRefs.join(', ')}) within ${Math.round(congestionMs / 60_000)} minutes.`,
            scopeMode: scope.mode,
            ownEventRefs: ownRefs,
            hasRedactedSiblingConflict: siblingCount > 0,
            siblingConflictCount: siblingCount,
            resourceRef: null,
            channelRef: candidate.channelRef,
            policyReason: 'Advisory same-channel cadence spacing threshold.',
            remediation:
              'Review whether close spacing is intentional or select a wider-spaced alternative.',
            suggestedAlternatives: suggested,
          });
        }
      }
    } else if (!candidate) {
      // Pairwise check across existing workspace channel windows when auditing scope health
      const byChannel = new Map<string, typeof channelItems>();
      for (const item of channelItems) {
        const list = byChannel.get(item.channelRef) ?? [];
        list.push(item);
        byChannel.set(item.channelRef, list);
      }
      for (const [ch, list] of byChannel) {
        const sorted = [...list].sort((a, b) => a.startUtcMs - b.startUtcMs);
        for (let i = 0; i < sorted.length - 1; i++) {
          const a = sorted[i];
          const b = sorted[i + 1];
          const aVisible =
            !viewerProjectId || a.projectId === null || a.projectId === viewerProjectId;
          const bVisible =
            !viewerProjectId || b.projectId === null || b.projectId === viewerProjectId;
          if (!aVisible && !bVisible) continue;
          const hasRedacted = !aVisible || !bVisible;
          const ownRefs = [aVisible ? a.id : null, bVisible ? b.id : null].filter(
            (x): x is string => x !== null,
          );

          if (intervalsIntersect(a.startUtcMs, a.endUtcMs, b.startUtcMs, b.endUtcMs)) {
            findings.push({
              id: `conflict-ch-pair-${ch}-${a.id}-${b.id}`,
              kind: 'channel-same-slot-hard',
              severity: 'hard-block',
              summary: hasRedacted
                ? `Channel ${ch} has an overlapping window with another project in this workspace (details redacted).`
                : `Channel ${ch} has overlapping windows: ${a.id} and ${b.id}.`,
              scopeMode: scope.mode,
              ownEventRefs: ownRefs,
              hasRedactedSiblingConflict: hasRedacted,
              siblingConflictCount: hasRedacted ? 1 : 0,
              resourceRef: null,
              channelRef: ch,
              policyReason: 'Two confirmed releases cannot occupy the exact same channel slot.',
              remediation: 'Reschedule one of the windows after human review.',
              suggestedAlternatives: [],
            });
          } else if (b.startUtcMs - a.endUtcMs < congestionMs) {
            findings.push({
              id: `conflict-ch-near-${ch}-${a.id}-${b.id}`,
              kind: 'channel-congestion-soft',
              severity: 'soft-warning',
              summary: hasRedacted
                ? `Channel ${ch} has closely spaced releases (<${Math.round(congestionMs / 60_000)}m apart) involving another project in this workspace (details redacted).`
                : `Channel ${ch} has closely spaced windows (${a.id} and ${b.id}, <${Math.round(congestionMs / 60_000)}m apart).`,
              scopeMode: scope.mode,
              ownEventRefs: ownRefs,
              hasRedactedSiblingConflict: hasRedacted,
              siblingConflictCount: hasRedacted ? 1 : 0,
              resourceRef: null,
              channelRef: ch,
              policyReason: 'Advisory same-channel cadence spacing threshold.',
              remediation: 'Consider spacing releases further apart if unintentional.',
              suggestedAlternatives: [],
            });
          }
        }
      }
    }
  }

  return findings;
}
