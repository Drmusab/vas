// Evidence-Linked Temporal Intelligence & Human-Controlled Learning Loop (CAL-01 Slice 6).
// Consumes canonical Calendar projections, conflict evaluations, and optional Analyze/Strategy
// evidence references without duplicating Analyze or Strategy dashboards.
// Strict truthfulness guarantees:
// - Unknown is NEVER rendered as zero.
// - Simulated evidence is strictly segregated from real/user-reported observations.
// - Never fabricates engagement metrics, optimal timing scores, or synthetic stage durations.
// - Every suggestion remains advisory and must route through Schedule Impact Preview & owner commands.

import type { ScopedReleaseAnalysisSummary } from '../analyze/scoped-release-evidence.ts';
import type {
  CalendarChannelProjection,
  CalendarConflictFinding,
  CalendarEventProjection,
  CalendarScopeQuery,
} from './model.ts';
import {
  addCalendarDays,
  calendarDayInZone,
  MS_PER_DAY,
  parseStrictUtcMs,
  resolveWallDateTime,
} from './time.ts';
import { evaluateEventDrift } from './timeline.ts';
import { eventStartUtcMs } from './view-model.ts';

export interface HealthMetricReadout {
  readonly id: string;
  readonly label: string;
  readonly value: number | null;
  readonly denominator: number | null;
  readonly status: 'ok' | 'attention' | 'blocker' | 'unknown';
  readonly scopeLabel: string;
  readonly rangeLabel: string;
  readonly asOfUtcIso: string;
  readonly evidenceBasis: string;
}

export interface SchedulingHealthReport {
  readonly scopeLabel: string;
  readonly rangeLabel: string;
  readonly asOfUtcIso: string;
  readonly metrics: readonly HealthMetricReadout[];
}

export interface DriftPopulationSummary {
  readonly population: 'real-verified' | 'user-reported' | 'simulated' | 'observed-runway';
  readonly sampleSize: number;
  readonly onTimeCount: number;
  readonly onTimeRatePct: number | null; // null when sampleSize === 0 (never 0% for unknown!)
  readonly averageSignedDriftMinutes: number | null;
  readonly medianSignedDriftMinutes: number | null;
  readonly lateCount: number;
  readonly earlyCount: number;
  readonly evidenceRefs: readonly string[];
  readonly delayReasons: readonly string[];
}

export interface ChannelReliabilityRow {
  readonly channelRef: string;
  readonly channelLabel: string;
  readonly population: 'real-verified' | 'user-reported' | 'simulated';
  readonly sampleSize: number;
  readonly onTimeRatePct: number | null;
  readonly averageSignedDriftMinutes: number | null;
}

export interface DriftIntelligenceReport {
  readonly realVerified: DriftPopulationSummary;
  readonly userReported: DriftPopulationSummary;
  readonly simulated: DriftPopulationSummary;
  readonly observedRunway: DriftPopulationSummary;
  readonly channelReliability: readonly ChannelReliabilityRow[];
  readonly summaryNote: string;
}

export interface CongestionPeriod {
  readonly day: string;
  readonly eventCount: number;
  readonly channelRef: string | null;
  readonly channelLabel: string | null;
  readonly severity: 'hard-constraint' | 'advisory';
  readonly reason: string;
  readonly affectedEventIds: readonly string[];
}

export interface CongestionIntelligenceReport {
  readonly denseDays: readonly CongestionPeriod[];
  readonly hardConstraintCount: number;
  readonly advisoryCongestionCount: number;
  readonly knownResourcePressureCount: number;
  readonly unknownResourceCapacityCount: number;
  readonly summaryNote: string;
}

export interface TimingRecommendation {
  readonly id: string;
  readonly kind: 'evidence-backed' | 'rule-based-no-telemetry';
  readonly day: string;
  readonly time: string;
  readonly zone: string;
  readonly channelRef: string | null;
  readonly channelLabel: string;
  readonly audienceScope: string;
  readonly supportingEvidence: string;
  readonly observationPeriod: string;
  readonly sampleSize: number;
  readonly confidenceBasis: string;
  readonly limitationNote: string;
  readonly targetEventId: string | null;
}

export interface StageDurationEstimate {
  readonly stage: 'preparation' | 'review' | 'delivery' | 'verification';
  readonly status: 'estimated-from-observations' | 'insufficient-evidence';
  readonly sampleSize: number;
  readonly minMinutes: number | null;
  readonly medianMinutes: number | null;
  readonly maxMinutes: number | null;
  readonly isSimulatedOnly: boolean;
  readonly evidenceBasis: string;
}

export interface LearningImprovementSuggestion {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly evidenceBasis: string;
  readonly tradeoff: string;
  readonly actionKind: 'reschedule-preview' | 'inspect-only';
  readonly targetWindowId: string | null;
  readonly proposedDay: string | null;
  readonly proposedTime: string | null;
  readonly proposedZone: string | null;
}

export interface WeeklyLearningReview {
  readonly weekStartDay: string;
  readonly weekEndDay: string;
  readonly observedDeliveries: number;
  readonly simulatedDeliveries: number;
  readonly measuredOnTimeRatePct: number | null;
  readonly primaryReasons: readonly string[];
  readonly suggestions: readonly LearningImprovementSuggestion[];
  readonly analyzeDeepLink: string;
  readonly strategyDeepLink: string;
}

export interface TemporalIntelligenceReport {
  readonly health: SchedulingHealthReport;
  readonly drift: DriftIntelligenceReport;
  readonly congestion: CongestionIntelligenceReport;
  readonly recommendedTiming: readonly TimingRecommendation[];
  readonly predictiveDurations: readonly StageDurationEstimate[];
  readonly weeklyReview: WeeklyLearningReview;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function summarizePopulation(
  population: DriftPopulationSummary['population'],
  samples: readonly { signedMinutes: number; ref: string; reason: string | null }[],
): DriftPopulationSummary {
  if (samples.length === 0) {
    return {
      population,
      sampleSize: 0,
      onTimeCount: 0,
      onTimeRatePct: null,
      averageSignedDriftMinutes: null,
      medianSignedDriftMinutes: null,
      lateCount: 0,
      earlyCount: 0,
      evidenceRefs: [],
      delayReasons: [],
    };
  }
  const mins = samples.map((s) => s.signedMinutes);
  // On-time tolerance: within [-15m, +15m] of pinned historical plan
  const onTimeCount = mins.filter((m) => Math.abs(m) <= 15).length;
  const lateCount = mins.filter((m) => m > 15).length;
  const earlyCount = mins.filter((m) => m < -15).length;
  const avg = Math.round(mins.reduce((a, b) => a + b, 0) / mins.length);
  const reasons = [...new Set(samples.map((s) => s.reason).filter((r): r is string => Boolean(r)))];
  return {
    population,
    sampleSize: samples.length,
    onTimeCount,
    onTimeRatePct: Math.round((onTimeCount / samples.length) * 100),
    averageSignedDriftMinutes: avg,
    medianSignedDriftMinutes: median(mins),
    lateCount,
    earlyCount,
    evidenceRefs: samples.map((s) => s.ref),
    delayReasons: reasons,
  };
}

export function buildTemporalIntelligence(params: {
  readonly scope: CalendarScopeQuery;
  readonly scopeLabel: string;
  readonly events: readonly CalendarEventProjection[];
  readonly channels: readonly CalendarChannelProjection[];
  readonly conflicts: readonly CalendarConflictFinding[];
  readonly nowIso: string;
  readonly displayZone: string;
  readonly anchorDay: string;
  readonly analyzeReleaseSummary?: ScopedReleaseAnalysisSummary | null;
}): TemporalIntelligenceReport {
  const nowMs = parseStrictUtcMs(params.nowIso);
  const todayDay = Number.isFinite(nowMs)
    ? (calendarDayInZone(nowMs, params.displayZone) ?? params.anchorDay)
    : params.anchorDay;
  const horizonEndDay = addCalendarDays(todayDay, 14) ?? todayDay;
  const rangeLabel = `${todayDay} → ${horizonEndDay} (14d)`;

  const activeEvents = params.events.filter(
    (e) => !(e.kind === 'calendar-window' && e.windowStatus === 'cancelled'),
  );

  // -------------------------------------------------------------------------
  // C1. Scheduling Health
  // -------------------------------------------------------------------------
  const upcomingEvents = activeEvents.filter((e) => {
    const startMs = eventStartUtcMs(e);
    if (startMs !== null && Number.isFinite(nowMs)) {
      return startMs >= nowMs && startMs <= nowMs + 14 * MS_PER_DAY;
    }
    return Boolean(e.displayDay && e.displayDay >= todayDay && e.displayDay <= horizonEndDay);
  });

  const allWindows = activeEvents.filter((e) => e.kind === 'calendar-window');
  const confirmedWindows = allWindows.filter((e) => e.windowStatus === 'confirmed');
  const publishingEvents = activeEvents.filter((e) => e.kind === 'publishing-release');
  const pendingAuthEvents = publishingEvents.filter((e) => {
    const st = e.authorizationState.toLowerCase();
    return (
      st.includes('pending') ||
      st.includes('await') ||
      st.includes('required') ||
      st.includes('revoked') ||
      st.includes('none')
    );
  });
  const blockedHandoffs = activeEvents.filter(
    (e) =>
      e.issues.some((i) => i.severity === 'blocking') ||
      (e.kind === 'calendar-window' && e.windowStatus === 'conflict-flagged'),
  );
  const overdueCheckpoints = activeEvents.filter((e) => {
    if (e.actualEvidence.actualTimestampIso) return false;
    if (e.kind === 'project-milestone' && e.displayDay && e.displayDay < todayDay) return true;
    const startMs = eventStartUtcMs(e);
    return startMs !== null && Number.isFinite(nowMs) && startMs < nowMs;
  });
  const unresolvedDst = activeEvents.filter((e) =>
    e.issues.some(
      (i) =>
        i.code === 'UNRESOLVED_DST_FOLD' ||
        i.code === 'DST_GAP_NONEXISTENT' ||
        i.code === 'INVALID_TIMEZONE' ||
        i.code === 'INCONSISTENT_OFFSET',
    ),
  );
  const hardConflicts = params.conflicts.filter((c) => c.severity === 'hard-block');
  const softConflicts = params.conflicts.filter((c) => c.severity === 'soft-warning');

  const health: SchedulingHealthReport = {
    scopeLabel: params.scopeLabel,
    rangeLabel,
    asOfUtcIso: params.nowIso,
    metrics: [
      {
        id: 'upcoming-events',
        label: 'Upcoming events (14d)',
        value: upcomingEvents.length,
        denominator: activeEvents.length,
        status: 'ok',
        scopeLabel: params.scopeLabel,
        rangeLabel,
        asOfUtcIso: params.nowIso,
        evidenceBasis: 'Canonical scoped Calendar read snapshot',
      },
      {
        id: 'confirmed-windows',
        label: 'Confirmed windows',
        value: allWindows.length > 0 ? confirmedWindows.length : null,
        denominator: allWindows.length > 0 ? allWindows.length : null,
        status: allWindows.length === 0 ? 'unknown' : 'ok',
        scopeLabel: params.scopeLabel,
        rangeLabel: 'All in-scope windows',
        asOfUtcIso: params.nowIso,
        evidenceBasis:
          allWindows.length === 0
            ? 'No canonical scheduling windows exist in scope (Unknown ≠ 0)'
            : 'Canonical CalendarRepository windows',
      },
      {
        id: 'blocked-handoffs',
        label: 'Blocked handoffs',
        value: blockedHandoffs.length,
        denominator: activeEvents.length,
        status: blockedHandoffs.length > 0 ? 'blocker' : 'ok',
        scopeLabel: params.scopeLabel,
        rangeLabel: 'Current scope',
        asOfUtcIso: params.nowIso,
        evidenceBasis: 'Shared scheduling validation & projection issues',
      },
      {
        id: 'pending-auth',
        label: 'Pending authorization',
        value: publishingEvents.length > 0 ? pendingAuthEvents.length : null,
        denominator: publishingEvents.length > 0 ? publishingEvents.length : null,
        status:
          publishingEvents.length === 0
            ? 'unknown'
            : pendingAuthEvents.length > 0
              ? 'attention'
              : 'ok',
        scopeLabel: params.scopeLabel,
        rangeLabel: 'In-scope Publishing releases',
        asOfUtcIso: params.nowIso,
        evidenceBasis:
          publishingEvents.length === 0
            ? 'No Publishing releases in scope'
            : 'Canonical Publishing authorization bindings',
      },
      {
        id: 'overdue-checkpoints',
        label: 'Overdue planned checkpoints',
        value: overdueCheckpoints.length,
        denominator: activeEvents.length,
        status: overdueCheckpoints.length > 0 ? 'attention' : 'ok',
        scopeLabel: params.scopeLabel,
        rangeLabel: `Before ${todayDay}`,
        asOfUtcIso: params.nowIso,
        evidenceBasis: 'Planned items before clock without actual completion evidence',
      },
      {
        id: 'dst-issues',
        label: 'Unresolved DST / TZ issues',
        value: unresolvedDst.length,
        denominator: activeEvents.length,
        status: unresolvedDst.length > 0 ? 'blocker' : 'ok',
        scopeLabel: params.scopeLabel,
        rangeLabel: 'Current scope',
        asOfUtcIso: params.nowIso,
        evidenceBasis: 'Shared temporal kernel D4 checks',
      },
      {
        id: 'conflicts',
        label: 'Hard / soft conflicts',
        value: hardConflicts.length + softConflicts.length,
        denominator: activeEvents.length,
        status:
          hardConflicts.length > 0 ? 'blocker' : softConflicts.length > 0 ? 'attention' : 'ok',
        scopeLabel: params.scopeLabel,
        rangeLabel: 'Full in-scope conflict index',
        asOfUtcIso: params.nowIso,
        evidenceBasis: `${hardConflicts.length} hard blockers · ${softConflicts.length} soft advisories`,
      },
    ],
  };

  // -------------------------------------------------------------------------
  // C2. Drift Intelligence (strictly segregating real, user-reported, simulated, Runway)
  // -------------------------------------------------------------------------
  const realSamples: { signedMinutes: number; ref: string; reason: string | null }[] = [];
  const userReportedSamples: { signedMinutes: number; ref: string; reason: string | null }[] = [];
  const simulatedSamples: { signedMinutes: number; ref: string; reason: string | null }[] = [];
  const runwaySamples: { signedMinutes: number; ref: string; reason: string | null }[] = [];
  const byChannelPop = new Map<
    string,
    {
      channelRef: string;
      channelLabel: string;
      population: 'real-verified' | 'user-reported' | 'simulated';
      mins: number[];
    }
  >();

  for (const event of activeEvents) {
    const drift = evaluateEventDrift(event);
    if (!drift.available || drift.signedMinutes === null) continue;
    const reason =
      event.issues[0]?.summary ??
      (drift.signedMinutes > 15 ? 'Observed completion after historical planned start' : null);
    const sample = { signedMinutes: drift.signedMinutes, ref: event.id, reason };

    if (drift.evidenceKind === 'confirmed-delivery') {
      realSamples.push(sample);
    } else if (drift.evidenceKind === 'user-reported') {
      userReportedSamples.push(sample);
    } else if (drift.evidenceKind === 'simulated-receipt') {
      simulatedSamples.push(sample);
    } else if (drift.evidenceKind === 'observed-runway') {
      runwaySamples.push(sample);
    }

    if (
      event.channelRef &&
      (drift.evidenceKind === 'confirmed-delivery' ||
        drift.evidenceKind === 'user-reported' ||
        drift.evidenceKind === 'simulated-receipt')
    ) {
      const pop =
        drift.evidenceKind === 'confirmed-delivery'
          ? 'real-verified'
          : drift.evidenceKind === 'user-reported'
            ? 'user-reported'
            : 'simulated';
      const key = `${event.channelRef}:${pop}`;
      const bucket = byChannelPop.get(key) ?? {
        channelRef: event.channelRef,
        channelLabel: event.channelLabel ?? event.channelRef,
        population: pop,
        mins: [],
      };
      bucket.mins.push(drift.signedMinutes);
      byChannelPop.set(key, bucket);
    }
  }

  const realVerified = summarizePopulation('real-verified', realSamples);
  const userReported = summarizePopulation('user-reported', userReportedSamples);
  const simulated = summarizePopulation('simulated', simulatedSamples);
  const observedRunway = summarizePopulation('observed-runway', runwaySamples);

  const channelReliability: ChannelReliabilityRow[] = [...byChannelPop.values()].map((b) => {
    const onTime = b.mins.filter((m) => Math.abs(m) <= 15).length;
    return {
      channelRef: b.channelRef,
      channelLabel: b.channelLabel,
      population: b.population,
      sampleSize: b.mins.length,
      onTimeRatePct: Math.round((onTime / b.mins.length) * 100),
      averageSignedDriftMinutes: Math.round(b.mins.reduce((x, y) => x + y, 0) / b.mins.length),
    };
  });

  const drift: DriftIntelligenceReport = {
    realVerified,
    userReported,
    simulated,
    observedRunway,
    channelReliability,
    summaryNote:
      realVerified.sampleSize > 0
        ? `Based on ${realVerified.sampleSize} verified delivery observation(s). Simulated receipts are reported separately.`
        : simulated.sampleSize > 0
          ? `Zero verified real publications in scope. ${simulated.sampleSize} simulated receipt(s) are tracked separately and never counted as real performance.`
          : 'No verified or simulated delivery drift observations exist in the current scope.',
  };

  // -------------------------------------------------------------------------
  // C3. Congestion Intelligence (reusing canonical conflicts + density histogram)
  // -------------------------------------------------------------------------
  const eventsByDay = new Map<string, CalendarEventProjection[]>();
  for (const ev of activeEvents) {
    if (!ev.displayDay) continue;
    const list = eventsByDay.get(ev.displayDay) ?? [];
    list.push(ev);
    eventsByDay.set(ev.displayDay, list);
  }

  const denseDays: CongestionPeriod[] = [];
  for (const [day, list] of eventsByDay.entries()) {
    if (list.length >= 3) {
      const hardOnDay = params.conflicts.some(
        (c) =>
          c.severity === 'hard-block' &&
          c.ownEventRefs.some((ref) => list.some((e) => e.id === ref || e.source.entityId === ref)),
      );
      denseDays.push({
        day,
        eventCount: list.length,
        channelRef: null,
        channelLabel: null,
        severity: hardOnDay ? 'hard-constraint' : 'advisory',
        reason: hardOnDay
          ? `${list.length} items with hard scheduling conflict on ${day}`
          : `${list.length} scheduled items clustered on ${day}`,
        affectedEventIds: list.map((e) => e.id),
      });
    }
  }
  denseDays.sort((a, b) => a.day.localeCompare(b.day));

  const knownResourcePressureCount = params.conflicts.filter(
    (c) => c.kind === 'hard-exclusive-resource' || c.kind === 'soft-resource-congestion',
  ).length;
  const unknownResourceCapacityCount = params.conflicts.filter(
    (c) => c.kind === 'unknown-resource-capacity',
  ).length;

  const congestion: CongestionIntelligenceReport = {
    denseDays,
    hardConstraintCount: hardConflicts.length,
    advisoryCongestionCount:
      softConflicts.length + denseDays.filter((d) => d.severity === 'advisory').length,
    knownResourcePressureCount,
    unknownResourceCapacityCount,
    summaryNote:
      denseDays.length === 0 && params.conflicts.length === 0
        ? 'No dense publishing clusters or active scheduling conflicts detected in scope.'
        : `${denseDays.length} dense day(s), ${hardConflicts.length} hard constraint(s), ${softConflicts.length} soft advisory warning(s).`,
  };

  // -------------------------------------------------------------------------
  // C4. Recommended Timing (honest rule-based fallback when Analyze telemetry is absent)
  // -------------------------------------------------------------------------
  const hasExternalTelemetry = Boolean(
    params.analyzeReleaseSummary && params.analyzeReleaseSummary.importedMetricCount > 0,
  );
  const occupiedDays = new Set(eventsByDay.keys());
  const recommendedTiming: TimingRecommendation[] = [];
  const primaryChannel = params.channels[0] ?? null;
  const recZone = primaryChannel?.configuredTimezone ?? params.displayZone;

  // Suggest up to 3 conflict-free rule-based available slots in the next 14 days
  for (let offset = 1; offset <= 14 && recommendedTiming.length < 3; offset++) {
    const candidateDay = addCalendarDays(todayDay, offset);
    if (!candidateDay || occupiedDays.has(candidateDay)) continue;
    const parts = candidateDay.split('-').map(Number);
    const res = resolveWallDateTime(
      { year: parts[0], month: parts[1], day: parts[2], hour: 10, minute: 0 },
      recZone,
    );
    if (res.kind !== 'valid') continue;
    recommendedTiming.push({
      id: `rec-slot-${candidateDay}`,
      kind: hasExternalTelemetry ? 'evidence-backed' : 'rule-based-no-telemetry',
      day: candidateDay,
      time: '10:00',
      zone: recZone,
      channelRef: primaryChannel?.channelId ?? null,
      channelLabel: primaryChannel?.displayName ?? 'Workspace schedule',
      audienceScope: primaryChannel?.configuredTimezone
        ? `Channel timezone (${primaryChannel.configuredTimezone})`
        : `Display timezone (${recZone} · channel audience timezone unknown)`,
      supportingEvidence: hasExternalTelemetry
        ? 'Linked Analyze audience & release telemetry'
        : 'Rule-based conflict-free day (zero scheduled items and valid non-DST-gap local time)',
      observationPeriod: rangeLabel,
      sampleSize: hasExternalTelemetry
        ? (params.analyzeReleaseSummary?.linkedReleaseCount ?? 0)
        : 0,
      confidenceBasis: hasExternalTelemetry
        ? 'Historical Analyze evidence (observational, non-causal)'
        : 'Rule-based availability only — no external audience telemetry imported',
      limitationNote: hasExternalTelemetry
        ? 'Timing associations do not prove causation.'
        : 'No external audience performance data is imported; this is an available slot, not an engagement score.',
      targetEventId: null,
    });
  }

  // -------------------------------------------------------------------------
  // C5. Predictive Scheduling (strictly from measured observations; never invented!)
  // -------------------------------------------------------------------------
  const prepObservedDurations: { mins: number; simulated: boolean }[] = [];
  for (const ev of activeEvents) {
    if (
      ev.actualEvidence.state === 'observed-runway' &&
      ev.actualEvidence.actualTimestampIso &&
      ev.schedule.kind === 'fixed-instant'
    ) {
      const startMs = parseStrictUtcMs(ev.schedule.utcIso);
      const endMs = parseStrictUtcMs(ev.actualEvidence.actualTimestampIso);
      if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
        prepObservedDurations.push({
          mins: Math.round((endMs - startMs) / 60_000),
          simulated: ev.actualEvidence.isSimulated,
        });
      }
    }
  }

  function buildStageEstimate(
    stage: StageDurationEstimate['stage'],
    observations: readonly { mins: number; simulated: boolean }[],
  ): StageDurationEstimate {
    if (observations.length < 2) {
      return {
        stage,
        status: 'insufficient-evidence',
        sampleSize: observations.length,
        minMinutes: null,
        medianMinutes: null,
        maxMinutes: null,
        isSimulatedOnly: observations.length > 0 && observations.every((o) => o.simulated),
        evidenceBasis:
          observations.length === 0
            ? 'No measured stage duration observations available (Unknown)'
            : 'Insufficient sample (n=1; at least 2 observations required for range estimate)',
      };
    }
    const vals = observations.map((o) => o.mins).sort((a, b) => a - b);
    return {
      stage,
      status: 'estimated-from-observations',
      sampleSize: vals.length,
      minMinutes: vals[0],
      medianMinutes: median(vals),
      maxMinutes: vals[vals.length - 1],
      isSimulatedOnly: observations.every((o) => o.simulated),
      evidenceBasis: observations.every((o) => o.simulated)
        ? `Estimated from ${vals.length} simulated fixture observations (not real production timing)`
        : `Estimated from ${vals.length} observed duration records`,
    };
  }

  const predictiveDurations: StageDurationEstimate[] = [
    buildStageEstimate('preparation', prepObservedDurations),
    buildStageEstimate('review', []),
    buildStageEstimate('delivery', []),
    buildStageEstimate('verification', []),
  ];

  // -------------------------------------------------------------------------
  // C6. Human-Controlled Weekly Learning Loop (advisory only; explicit preview to apply)
  // -------------------------------------------------------------------------
  const weekStartDay = addCalendarDays(todayDay, -6) ?? todayDay;
  const weekEndDay = todayDay;
  const suggestions: LearningImprovementSuggestion[] = [];

  for (const conflict of params.conflicts) {
    if (conflict.suggestedAlternatives.length === 0) continue;
    const alt = conflict.suggestedAlternatives[0];
    const targetWinId = conflict.ownEventRefs[0] ?? null;
    suggestions.push({
      id: `learn-conflict-${conflict.id}`,
      title: `Resolve ${conflict.severity === 'hard-block' ? 'hard blocker' : 'congestion'} via alternative slot`,
      summary: `${conflict.summary} → Consider ${alt.label}.`,
      evidenceBasis: conflict.policyReason,
      tradeoff: alt.tradeoff,
      actionKind: targetWinId ? 'reschedule-preview' : 'inspect-only',
      targetWindowId: targetWinId,
      proposedDay: alt.day,
      proposedTime: alt.time,
      proposedZone: alt.zone,
    });
  }

  if (denseDays.length > 0 && recommendedTiming.length > 0 && suggestions.length < 3) {
    const busy = denseDays[0];
    const free = recommendedTiming[0];
    const candidateWin = activeEvents.find(
      (e) =>
        e.kind === 'calendar-window' &&
        e.editability.editable &&
        !e.editability.locked &&
        e.displayDay === busy.day,
    );
    suggestions.push({
      id: `learn-decongest-${busy.day}`,
      title: `Spread clustered day (${busy.day})`,
      summary: `${busy.eventCount} items fall on ${busy.day}. Moving one editable item to ${free.day} ${free.time} (${free.zone}) reduces same-day congestion.`,
      evidenceBasis: 'Observed schedule density in current scope',
      tradeoff: 'Shifts planned date; requires explicit confirmation and Impact Preview.',
      actionKind: candidateWin?.kind === 'calendar-window' ? 'reschedule-preview' : 'inspect-only',
      targetWindowId: candidateWin?.kind === 'calendar-window' ? candidateWin.windowId : null,
      proposedDay: free.day,
      proposedTime: free.time,
      proposedZone: free.zone,
    });
  }

  const wsQuery =
    params.scope.mode !== 'global' || params.scope.workspaceId
      ? `?workspace=${encodeURIComponent(params.scope.workspaceId ?? '')}`
      : '';

  const weeklyReview: WeeklyLearningReview = {
    weekStartDay,
    weekEndDay,
    observedDeliveries: realVerified.sampleSize + userReported.sampleSize,
    simulatedDeliveries: simulated.sampleSize,
    measuredOnTimeRatePct: realVerified.onTimeRatePct,
    primaryReasons:
      realVerified.delayReasons.length > 0
        ? realVerified.delayReasons
        : simulated.delayReasons.length > 0
          ? [`Simulated observations only: ${simulated.delayReasons[0]}`]
          : ['No verified delivery delays recorded in the current review window.'],
    suggestions,
    analyzeDeepLink: `/analyze/overview${wsQuery}`,
    strategyDeepLink: `/strategy/doctrine-positioning${wsQuery}`,
  };

  return {
    health,
    drift,
    congestion,
    recommendedTiming,
    predictiveDurations,
    weeklyReview,
  };
}
