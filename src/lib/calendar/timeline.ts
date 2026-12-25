// Pure Delivery Timeline Projection & Operational Awareness Helpers (CAL-01 Slice 4).
// Projects existing canonical Calendar read models into chronological grouped lanes with
// Planned / Actual / Simulated / Dependency / Resource layers. Never duplicates Runway Gantt,
// Publishing lifecycle engines, or Distribution dependency calculators, and never fabricates
// lifecycle timestamps or stage durations.

import type {
  CalendarConflictFinding,
  CalendarEventProjection,
  CalendarWindowProjection,
  DistributionRequestProjection,
  PublishingReleaseProjection,
} from './model.ts';
import {
  addCalendarDays,
  calendarDayInZone,
  formatCalendarDay,
  MS_PER_DAY,
  MS_PER_MINUTE,
  parseStrictUtcMs,
  zonedDaySpanBounds,
} from './time.ts';
import { eventStartUtcMs, isRunwayEvent } from './view-model.ts';

export type TimelineGroupBy = 'workspace' | 'project' | 'channel';
export type TimelineRangeDays = 14 | 30 | 60;

export interface TimelineLayerState {
  readonly planned: boolean;
  readonly actual: boolean;
  readonly simulated: boolean;
  readonly dependencies: boolean;
  readonly resources: boolean;
}

export const defaultTimelineLayers: TimelineLayerState = {
  planned: true,
  actual: true,
  simulated: true,
  dependencies: true,
  resources: false,
};

export type TimelineEvidenceClassification =
  'confirmed-delivery' | 'user-reported' | 'simulated-receipt' | 'observed-runway' | 'unavailable';

export type TimelineMilestoneStage =
  | 'preparation'
  | 'review'
  | 'authorization'
  | 'delivery'
  | 'verification'
  | 'booking'
  | 'window'
  | 'milestone';

export interface TimelineDriftAssessment {
  readonly available: boolean;
  readonly signedMinutes: number | null;
  readonly label: string;
  readonly baselineUtcIso: string | null;
  readonly actualUtcIso: string | null;
  readonly evidenceKind: TimelineEvidenceClassification;
  readonly isSimulated: boolean;
}

export interface TimelineItem {
  readonly event: CalendarEventProjection;
  readonly laneKey: string;
  readonly stage: TimelineMilestoneStage;
  readonly plannedStartUtcMs: number | null;
  readonly plannedEndUtcMs: number | null;
  readonly plannedLeftPct: number | null;
  readonly plannedWidthPct: number;
  readonly windowLeftPct: number | null;
  readonly windowWidthPct: number;
  readonly actualUtcMs: number | null;
  readonly actualLeftPct: number | null;
  readonly evidenceClassification: TimelineEvidenceClassification;
  readonly drift: TimelineDriftAssessment;
  readonly passportRef: string | null;
  readonly passportDeepLink: string | null;
  readonly criticalPath: boolean;
  readonly resourceRefs: readonly string[];
  readonly dependencyRefs: readonly string[];
  readonly pendingPrerequisiteRefs: readonly string[];
  readonly conflictCount: number;
  readonly hasHardConflict: boolean;
}

export interface TimelineLane {
  readonly key: string;
  readonly label: string;
  readonly subtitle: string;
  readonly groupBy: TimelineGroupBy;
  readonly workspaceId: string;
  readonly items: readonly TimelineItem[];
  readonly blockerCount: number;
  readonly simulatedCount: number;
  readonly actualCount: number;
}

export interface TimelineDependencyEdge {
  readonly id: string;
  readonly fromEventId: string;
  readonly toEventId: string;
  readonly fromLaneKey: string;
  readonly toLaneKey: string;
  readonly fromPct: number;
  readonly toPct: number;
  readonly pendingPrerequisite: boolean;
  readonly critical: boolean;
  readonly sourceOwner: 'Runway' | 'Distribution';
}

export interface TimelineTick {
  readonly day: string;
  readonly label: string;
  readonly leftPct: number;
  readonly isToday: boolean;
  readonly isWeekStart: boolean;
}

export interface DeliveryTimelineModel {
  readonly startDay: string;
  readonly endDay: string;
  readonly rangeDays: TimelineRangeDays;
  readonly displayZone: string;
  readonly startUtcMs: number;
  readonly endUtcMs: number;
  readonly todayPct: number | null;
  readonly ticks: readonly TimelineTick[];
  readonly lanes: readonly TimelineLane[];
  readonly edges: readonly TimelineDependencyEdge[];
  readonly totalItemsInRange: number;
  readonly hasAuthoritativeResources: boolean;
}

export interface OperationalAwarenessSummary {
  readonly upcomingWindows: readonly CalendarWindowProjection[];
  readonly blockedHandoffs: readonly CalendarEventProjection[];
  readonly missingPrerequisites: readonly DistributionRequestProjection[];
  readonly pendingAuthorizations: readonly PublishingReleaseProjection[];
  readonly staleRevisions: readonly CalendarEventProjection[];
  readonly unresolvedRequests: readonly DistributionRequestProjection[];
  readonly proposedWindows: readonly CalendarWindowProjection[];
  readonly passportLinkedEvents: readonly PublishingReleaseProjection[];
  readonly conflicts: readonly CalendarConflictFinding[];
  readonly totalAttentionCount: number;
}

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value * 100) / 100));
}

export function classifyEvidence(event: CalendarEventProjection): TimelineEvidenceClassification {
  const ev = event.actualEvidence;
  if (ev.state === 'simulated' || ev.isSimulated) return 'simulated-receipt';
  if (ev.state === 'user-reported') return 'user-reported';
  if (ev.state === 'observed-runway') return 'observed-runway';
  if (ev.actualTimestampIso && !ev.isSimulated && ev.verificationState === 'verified') {
    return 'confirmed-delivery';
  }
  return 'unavailable';
}

export function deriveMilestoneStage(event: CalendarEventProjection): TimelineMilestoneStage {
  if (event.kind === 'calendar-window') {
    return event.bookingKind ? 'booking' : 'window';
  }
  if (event.kind === 'project-milestone') {
    if (event.milestoneKind === 'Review') return 'review';
    return 'milestone';
  }
  if (isRunwayEvent(event)) {
    return event.protectedGate ? 'review' : 'preparation';
  }
  if (event.kind === 'distribution-request') {
    return 'preparation';
  }
  const stage = event.lifecycleStage.toLowerCase();
  if (stage.includes('verif')) return 'verification';
  if (stage.includes('publish') || stage.includes('dispatch') || stage.includes('deliver')) {
    return 'delivery';
  }
  if (stage.includes('auth') || stage.includes('approv') || stage.includes('lock')) {
    return 'authorization';
  }
  if (stage.includes('review')) return 'review';
  return 'preparation';
}

/**
 * Computes signed drift strictly against the event's own pinned historical planned baseline
 * (permittedWindow.openUtcIso for releases/windows, or fixed-instant startUtcIso).
 * Never compares against "now" or fabricates timestamps when evidence is missing.
 */
export function evaluateEventDrift(event: CalendarEventProjection): TimelineDriftAssessment {
  const evidenceKind = classifyEvidence(event);
  const actualIso = event.actualEvidence.actualTimestampIso;
  if (!actualIso || evidenceKind === 'unavailable') {
    return {
      available: false,
      signedMinutes: null,
      label: 'No actual timestamp evidence',
      baselineUtcIso: null,
      actualUtcIso: null,
      evidenceKind,
      isSimulated: event.actualEvidence.isSimulated,
    };
  }
  const actualMs = parseStrictUtcMs(actualIso);
  // Historical pinned baseline: for Publishing releases, permittedWindow.openUtcIso is the immutable
  // release-revision snapshot; fallback to event's own fixed-instant start when no window exists.
  const baselineIso =
    event.permittedWindow?.openUtcIso ??
    (event.schedule.kind === 'fixed-instant' ? event.schedule.utcIso : null);
  if (!Number.isFinite(actualMs) || !baselineIso) {
    return {
      available: false,
      signedMinutes: null,
      label: 'Missing historical planned baseline',
      baselineUtcIso: baselineIso,
      actualUtcIso: actualIso,
      evidenceKind,
      isSimulated: event.actualEvidence.isSimulated,
    };
  }
  const baselineMs = parseStrictUtcMs(baselineIso);
  if (!Number.isFinite(baselineMs)) {
    return {
      available: false,
      signedMinutes: null,
      label: 'Invalid planned baseline',
      baselineUtcIso: null,
      actualUtcIso: actualIso,
      evidenceKind,
      isSimulated: event.actualEvidence.isSimulated,
    };
  }
  const signedMinutes = Math.round((actualMs - baselineMs) / MS_PER_MINUTE);
  const abs = Math.abs(signedMinutes);
  const formatted =
    abs === 0
      ? 'On time (0m)'
      : abs >= 60
        ? `${signedMinutes > 0 ? '+' : '-'}${Math.floor(abs / 60)}h ${abs % 60}m`
        : `${signedMinutes > 0 ? '+' : '-'}${abs}m`;
  return {
    available: true,
    signedMinutes,
    label: event.actualEvidence.isSimulated ? `${formatted} (simulated)` : formatted,
    baselineUtcIso: baselineIso,
    actualUtcIso: actualIso,
    evidenceKind,
    isSimulated: event.actualEvidence.isSimulated,
  };
}

function laneDescriptor(
  event: CalendarEventProjection,
  groupBy: TimelineGroupBy,
): { key: string; label: string; subtitle: string } {
  if (groupBy === 'channel') {
    const key = event.channelRef
      ? `ch:${event.channelRef}`
      : `ch:unassigned:${event.scope.workspaceId}`;
    return {
      key,
      label: event.channelLabel ?? 'Workspace / No channel',
      subtitle: event.channelTimezone
        ? `${event.scope.workspaceName} · ${event.channelTimezone}`
        : `${event.scope.workspaceName} · Channel timezone unknown`,
    };
  }
  if (groupBy === 'project') {
    const key = event.scope.projectId
      ? `proj:${event.scope.workspaceId}:${event.scope.projectId}`
      : `proj:${event.scope.workspaceId}:ws`;
    return {
      key,
      label: event.scope.projectTitle ?? `${event.scope.workspaceName} (Workspace-level)`,
      subtitle: event.scope.projectStatus
        ? `${event.scope.workspaceName} · ${event.scope.projectStatus}`
        : event.scope.workspaceName,
    };
  }
  return {
    key: `ws:${event.scope.workspaceId}`,
    label: event.scope.workspaceName,
    subtitle: event.scope.workspaceId,
  };
}

export function buildDeliveryTimeline(params: {
  readonly events: readonly CalendarEventProjection[];
  readonly conflicts: readonly CalendarConflictFinding[];
  readonly anchorDay: string;
  readonly rangeDays: TimelineRangeDays;
  readonly displayZone: string;
  readonly groupBy: TimelineGroupBy;
  readonly nowIso: string;
  readonly layers: TimelineLayerState;
}): DeliveryTimelineModel {
  const halfBack = Math.floor(params.rangeDays / 4);
  const startDay = addCalendarDays(params.anchorDay, -halfBack) ?? params.anchorDay;
  const endDay = addCalendarDays(startDay, params.rangeDays - 1) ?? startDay;
  const span = zonedDaySpanBounds(startDay, endDay, params.displayZone);
  const startUtcMs = span ? span.startUtcMs : Date.parse(startDay + 'T00:00:00.000Z');
  const endUtcMs = span ? span.endUtcMs : startUtcMs + params.rangeDays * MS_PER_DAY;
  const totalMs = Math.max(1, endUtcMs - startUtcMs);

  const nowMs = parseStrictUtcMs(params.nowIso);
  const todayDay = Number.isFinite(nowMs) ? calendarDayInZone(nowMs, params.displayZone) : null;
  const todayPct =
    Number.isFinite(nowMs) && nowMs >= startUtcMs && nowMs <= endUtcMs
      ? clampPct(((nowMs - startUtcMs) / totalMs) * 100)
      : null;

  const tickStep = params.rangeDays === 14 ? 1 : params.rangeDays === 30 ? 3 : 7;
  const ticks: TimelineTick[] = [];
  for (let i = 0; i < params.rangeDays; i += tickStep) {
    const day = addCalendarDays(startDay, i);
    if (!day) continue;
    const fmt = formatCalendarDay(day);
    const dayMs = Date.parse(day + 'T00:00:00.000Z');
    const leftPct = clampPct(((dayMs - startUtcMs) / totalMs) * 100);
    const dow = new Date(dayMs).getUTCDay();
    ticks.push({
      day,
      label: `${fmt.month} ${fmt.day}`,
      leftPct,
      isToday: day === todayDay,
      isWeekStart: dow === 1,
    });
  }

  // Index conflicts by event ref for O(1) lookup (supports 1,000+ timeline rows cleanly)
  const conflictsByRef = new Map<string, { count: number; hard: boolean }>();
  for (const c of params.conflicts) {
    for (const ref of c.ownEventRefs) {
      const prev = conflictsByRef.get(ref) ?? { count: 0, hard: false };
      conflictsByRef.set(ref, {
        count: prev.count + 1,
        hard: prev.hard || c.severity === 'hard-block',
      });
    }
  }

  const lanesMap = new Map<
    string,
    {
      key: string;
      label: string;
      subtitle: string;
      workspaceId: string;
      items: TimelineItem[];
      blockerCount: number;
      simulatedCount: number;
      actualCount: number;
    }
  >();

  let hasAuthoritativeResources = false;
  const itemByLookup = new Map<string, TimelineItem>();

  for (const event of params.events) {
    if (event.kind === 'calendar-window' && event.windowStatus === 'cancelled') continue;

    let plannedStartMs = eventStartUtcMs(event);
    if (plannedStartMs === null && event.schedule.kind === 'date-only') {
      plannedStartMs = Date.parse(event.schedule.day + 'T12:00:00.000Z');
    }
    const plannedEndMs = event.endUtcIso ? parseStrictUtcMs(event.endUtcIso) : null;
    const windowOpenMs = event.permittedWindow
      ? parseStrictUtcMs(event.permittedWindow.openUtcIso)
      : null;
    const windowEndMs = event.permittedWindow
      ? parseStrictUtcMs(event.permittedWindow.endUtcIso)
      : null;
    const actualIso = event.actualEvidence.actualTimestampIso;
    const actualUtcMs = actualIso ? parseStrictUtcMs(actualIso) : null;
    const evidenceClassification = classifyEvidence(event);

    const hasVisiblePlanned =
      params.layers.planned &&
      plannedStartMs !== null &&
      ((plannedEndMs !== null && plannedEndMs >= startUtcMs && plannedStartMs <= endUtcMs) ||
        (plannedStartMs >= startUtcMs && plannedStartMs <= endUtcMs));
    const hasVisibleWindow =
      params.layers.planned &&
      windowOpenMs !== null &&
      windowEndMs !== null &&
      windowEndMs >= startUtcMs &&
      windowOpenMs <= endUtcMs;
    const hasVisibleActual =
      actualUtcMs !== null &&
      Number.isFinite(actualUtcMs) &&
      actualUtcMs >= startUtcMs &&
      actualUtcMs <= endUtcMs &&
      ((evidenceClassification === 'simulated-receipt' && params.layers.simulated) ||
        (evidenceClassification !== 'simulated-receipt' &&
          evidenceClassification !== 'unavailable' &&
          params.layers.actual));

    if (!hasVisiblePlanned && !hasVisibleWindow && !hasVisibleActual) continue;

    const desc = laneDescriptor(event, params.groupBy);
    let lane = lanesMap.get(desc.key);
    if (!lane) {
      lane = {
        key: desc.key,
        label: desc.label,
        subtitle: desc.subtitle,
        workspaceId: event.scope.workspaceId,
        items: [],
        blockerCount: 0,
        simulatedCount: 0,
        actualCount: 0,
      };
      lanesMap.set(desc.key, lane);
    }

    const plannedLeftPct =
      plannedStartMs !== null ? clampPct(((plannedStartMs - startUtcMs) / totalMs) * 100) : null;
    const plannedWidthPct =
      plannedStartMs !== null && plannedEndMs !== null && plannedEndMs > plannedStartMs
        ? Math.max(1.2, clampPct(((plannedEndMs - plannedStartMs) / totalMs) * 100))
        : 0;

    const windowLeftPct =
      windowOpenMs !== null && windowEndMs !== null
        ? clampPct(((Math.max(startUtcMs, windowOpenMs) - startUtcMs) / totalMs) * 100)
        : null;
    const windowWidthPct =
      windowOpenMs !== null && windowEndMs !== null && windowEndMs > windowOpenMs
        ? Math.max(
            1.4,
            clampPct(
              ((Math.min(endUtcMs, windowEndMs) - Math.max(startUtcMs, windowOpenMs)) / totalMs) *
                100,
            ),
          )
        : 0;

    const actualLeftPct =
      actualUtcMs !== null && Number.isFinite(actualUtcMs)
        ? clampPct(((actualUtcMs - startUtcMs) / totalMs) * 100)
        : null;

    const resourceRefs =
      event.kind === 'runway-task' || event.kind === 'runway-milestone'
        ? event.resourceRefs
        : event.kind === 'calendar-window'
          ? (event.resourceRefs ?? [])
          : [];
    if (resourceRefs.length > 0) hasAuthoritativeResources = true;

    const dependencyRefs =
      event.kind === 'runway-task' ||
      event.kind === 'runway-milestone' ||
      event.kind === 'distribution-request'
        ? event.dependencyRefs
        : [];
    const pendingPrerequisiteRefs =
      event.kind === 'distribution-request' ? event.pendingPrerequisiteRefs : [];

    const cInfo = conflictsByRef.get(event.id) ??
      conflictsByRef.get(event.source.entityId) ??
      (event.kind === 'calendar-window' ? conflictsByRef.get(event.windowId) : undefined) ?? {
        count: 0,
        hard: false,
      };

    const passportRef = event.kind === 'publishing-release' ? event.passportRef : null;
    const item: TimelineItem = {
      event,
      laneKey: desc.key,
      stage: deriveMilestoneStage(event),
      plannedStartUtcMs: plannedStartMs,
      plannedEndUtcMs: plannedEndMs,
      plannedLeftPct,
      plannedWidthPct,
      windowLeftPct,
      windowWidthPct,
      actualUtcMs,
      actualLeftPct,
      evidenceClassification,
      drift: evaluateEventDrift(event),
      passportRef,
      passportDeepLink: passportRef ? event.source.deepLink : null,
      criticalPath: isRunwayEvent(event) ? event.critical : false,
      resourceRefs,
      dependencyRefs,
      pendingPrerequisiteRefs,
      conflictCount: cInfo.count,
      hasHardConflict: cInfo.hard,
    };

    lane.items.push(item);
    if (cInfo.hard || event.issues.some((iss) => iss.severity === 'blocking')) {
      lane.blockerCount += 1;
    }
    if (evidenceClassification === 'simulated-receipt') lane.simulatedCount += 1;
    else if (evidenceClassification !== 'unavailable') lane.actualCount += 1;

    itemByLookup.set(event.id, item);
    itemByLookup.set(event.source.entityId, item);
    if (event.kind === 'runway-task' || event.kind === 'runway-milestone') {
      itemByLookup.set(event.runwayItemId, item);
    }
    if (event.kind === 'calendar-window') {
      itemByLookup.set(event.windowId, item);
    }
  }

  // Build dependency edges strictly from canonical source dependencyRefs (no duplicate graph engine)
  const edges: TimelineDependencyEdge[] = [];
  if (params.layers.dependencies) {
    const seenEdges = new Set<string>();
    for (const lane of lanesMap.values()) {
      for (const target of lane.items) {
        if (target.dependencyRefs.length === 0 || target.plannedLeftPct === null) continue;
        for (const depRef of target.dependencyRefs) {
          const baseRef = depRef.includes(':') ? depRef.slice(0, depRef.lastIndexOf(':')) : depRef;
          const source = itemByLookup.get(depRef) ?? itemByLookup.get(baseRef);
          if (!source || source.event.id === target.event.id) continue;
          // Enforce strict workspace isolation on dependency links (D2)
          if (source.event.scope.workspaceId !== target.event.scope.workspaceId) continue;
          if (source.plannedLeftPct === null) continue;
          const edgeId = `${source.event.id}->${target.event.id}`;
          if (seenEdges.has(edgeId)) continue;
          seenEdges.add(edgeId);
          edges.push({
            id: edgeId,
            fromEventId: source.event.id,
            toEventId: target.event.id,
            fromLaneKey: source.laneKey,
            toLaneKey: target.laneKey,
            fromPct: source.plannedLeftPct,
            toPct: target.plannedLeftPct,
            pendingPrerequisite: target.pendingPrerequisiteRefs.includes(depRef),
            critical: source.criticalPath && target.criticalPath,
            sourceOwner: isRunwayEvent(target.event) ? 'Runway' : 'Distribution',
          });
        }
      }
    }
  }

  const lanes: TimelineLane[] = [...lanesMap.values()]
    .map((lane) => ({
      ...lane,
      groupBy: params.groupBy,
      items: lane.items.sort(
        (a, b) =>
          (a.plannedStartUtcMs ?? a.actualUtcMs ?? 0) - (b.plannedStartUtcMs ?? b.actualUtcMs ?? 0),
      ),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const totalItemsInRange = lanes.reduce((sum, l) => sum + l.items.length, 0);

  return {
    startDay,
    endDay,
    rangeDays: params.rangeDays,
    displayZone: params.displayZone,
    startUtcMs,
    endUtcMs,
    todayPct,
    ticks,
    lanes,
    edges,
    totalItemsInRange,
    hasAuthoritativeResources,
  };
}

export function buildOperationalAwarenessSummary(params: {
  readonly events: readonly CalendarEventProjection[];
  readonly conflicts: readonly CalendarConflictFinding[];
  readonly nowIso: string;
}): OperationalAwarenessSummary {
  const nowMs = parseStrictUtcMs(params.nowIso);
  const horizonMs = Number.isFinite(nowMs) ? nowMs + 14 * MS_PER_DAY : Infinity;

  const upcomingWindows: CalendarWindowProjection[] = [];
  const blockedHandoffs: CalendarEventProjection[] = [];
  const missingPrerequisites: DistributionRequestProjection[] = [];
  const pendingAuthorizations: PublishingReleaseProjection[] = [];
  const staleRevisions: CalendarEventProjection[] = [];
  const unresolvedRequests: DistributionRequestProjection[] = [];
  const proposedWindows: CalendarWindowProjection[] = [];
  const passportLinkedEvents: PublishingReleaseProjection[] = [];

  for (const event of params.events) {
    if (event.kind === 'calendar-window' && event.windowStatus === 'cancelled') continue;

    if (event.staleOrMissingSource) {
      staleRevisions.push(event);
    }

    if (event.kind === 'calendar-window') {
      if (!event.bookingKind && event.windowStatus === 'proposed') {
        proposedWindows.push(event);
      }
      const startMs = eventStartUtcMs(event);
      if (
        event.windowStatus === 'confirmed' &&
        startMs !== null &&
        Number.isFinite(nowMs) &&
        startMs >= nowMs &&
        startMs <= horizonMs
      ) {
        upcomingWindows.push(event);
      }
      if (event.windowStatus === 'conflict-flagged') {
        blockedHandoffs.push(event);
      }
    } else if (event.kind === 'distribution-request') {
      if (event.proposalState === 'unresolved-request') {
        unresolvedRequests.push(event);
      }
      if (event.pendingPrerequisiteRefs.length > 0) {
        missingPrerequisites.push(event);
      }
    } else if (event.kind === 'publishing-release') {
      if (event.passportRef) {
        passportLinkedEvents.push(event);
      }
      const authLower = event.authorizationState.toLowerCase();
      if (
        authLower.includes('pending') ||
        authLower.includes('await') ||
        authLower.includes('required') ||
        authLower.includes('revoked') ||
        authLower.includes('none')
      ) {
        pendingAuthorizations.push(event);
      }
      if (event.issues.some((i) => i.severity === 'blocking')) {
        blockedHandoffs.push(event);
      }
    }
  }

  const totalAttentionCount =
    unresolvedRequests.length +
    proposedWindows.length +
    params.conflicts.length +
    blockedHandoffs.length +
    missingPrerequisites.length +
    pendingAuthorizations.length +
    staleRevisions.length;

  return {
    upcomingWindows,
    blockedHandoffs,
    missingPrerequisites,
    pendingAuthorizations,
    staleRevisions,
    unresolvedRequests,
    proposedWindows,
    passportLinkedEvents,
    conflicts: params.conflicts,
    totalAttentionCount,
  };
}
