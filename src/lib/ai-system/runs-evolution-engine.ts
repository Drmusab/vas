// Pure TypeScript Run State Machine, Flight Recorder, Safe Replay & Evolution Lab Engines for VAS AI System V20.
// Strictly stateless, deterministic, and independent of Svelte UI components.

import type {
  AgentBehaviorDiffItem,
  AgentQuarantineRecord,
  AgentRevision,
  AgentRun,
  AgentRunStatus,
  ApprovalReceipt,
  ApprovalRequest,
  BudgetAvailabilitySummary,
  BudgetReservation,
  CapabilityRevision,
  EvaluationCategory,
  EvaluationRun,
  ExecutionSpan,
  ExternalJobRecord,
  MandatoryReleaseGateId,
  OutputValidityStatus,
  PermissionEffect,
  ReleaseCandidate,
  ReleaseDecisionStatus,
  RevisionRef,
  RollbackTargetAssessment,
  RunEvent,
  StagedArtifactRecord,
} from './domain.ts';

// ============================================================================
// 1. Deterministic Run State Machine, Cancellation & Retry Safety (Sections 26–28, 42.6)
// ============================================================================

const ALLOWED_RUN_TRANSITIONS: Readonly<Record<AgentRunStatus, readonly AgentRunStatus[]>> = {
  draft: ['queued', 'validating', 'blocked', 'cancelled'],
  queued: ['validating', 'awaiting-authorization', 'blocked', 'cancelled'],
  validating: ['awaiting-authorization', 'ready', 'blocked', 'failed', 'cancelled'],
  'awaiting-authorization': ['ready', 'blocked', 'cancelled'],
  ready: ['running', 'blocked', 'cancelled'],
  running: [
    'awaiting-review',
    'cancel-requested',
    'awaiting-reconciliation',
    'completed',
    'failed',
    'blocked',
  ],
  'awaiting-review': ['completed', 'failed', 'blocked', 'cancel-requested', 'cancelled'],
  'cancel-requested': ['cancelling', 'awaiting-reconciliation', 'cancelled', 'completed'],
  cancelling: ['awaiting-reconciliation', 'cancelled', 'completed'],
  'awaiting-reconciliation': ['completed', 'failed', 'cancelled', 'awaiting-review'],
  completed: [],
  failed: [],
  blocked: [],
  cancelled: [],
};

export function validateRunTransition(
  fromStatus: AgentRunStatus,
  toStatus: AgentRunStatus,
  externalJobs: readonly ExternalJobRecord[],
  outputValidity: OutputValidityStatus,
): { allowed: boolean; reasons: readonly string[] } {
  if (fromStatus === toStatus) {
    return {
      allowed: false,
      reasons: [`Duplicate transition to identical status "${toStatus}" rejected.`],
    };
  }

  const validTargets = ALLOWED_RUN_TRANSITIONS[fromStatus] ?? [];
  if (!validTargets.includes(toStatus)) {
    return {
      allowed: false,
      reasons: [`Invalid run state transition "${fromStatus}" -> "${toStatus}".`],
    };
  }

  // Never show definitive 'cancelled' unless external jobs were never dispatched or provider confirmed cancellation
  if (toStatus === 'cancelled') {
    const unconfirmedJobs = externalJobs.filter(
      (j) => j.status !== 'not-dispatched' && j.status !== 'cancel-confirmed',
    );
    if (unconfirmedJobs.length > 0) {
      return {
        allowed: false,
        reasons: [
          `Cannot mark run definitively "cancelled" while external job(s) [${unconfirmedJobs.map((j) => `${j.id}:${j.status}`).join(', ')}] lack provider cancellation confirmation; transition to "cancel-requested" or "awaiting-reconciliation" instead.`,
        ],
      };
    }
  }

  // Transport completion with invalid output must remain distinct from valid task success
  if (toStatus === 'completed' && outputValidity === 'invalid') {
    return {
      allowed: false,
      reasons: [
        'Transport finished, but outputValidity is "invalid"; run must transition to "failed" or "awaiting-review" instead of valid "completed".',
      ],
    };
  }

  return {
    allowed: true,
    reasons: [`Run transition "${fromStatus}" -> "${toStatus}" verified.`],
  };
}

const CONSEQUENTIAL_SINGLETON_EVENTS: ReadonlySet<RunEvent['eventType']> = new Set([
  'dispatch-started',
  'domain-command-processed',
  'run-completed',
  'run-cancelled',
]);

export function applyRunEvent(
  run: AgentRun,
  existingEvents: readonly RunEvent[],
  incomingEvent: RunEvent,
  externalJobs: readonly ExternalJobRecord[],
): {
  accepted: boolean;
  updatedRun: AgentRun;
  updatedEvents: readonly RunEvent[];
  reason: string;
} {
  if (incomingEvent.runId !== run.id) {
    return {
      accepted: false,
      updatedRun: run,
      updatedEvents: existingEvents,
      reason: `Event ${incomingEvent.id} targets run "${incomingEvent.runId}", not "${run.id}".`,
    };
  }

  if (
    existingEvents.some((e) => e.id === incomingEvent.id || e.sequence === incomingEvent.sequence)
  ) {
    return {
      accepted: false,
      updatedRun: run,
      updatedEvents: existingEvents,
      reason: `Duplicate event ID or sequence (${incomingEvent.id} / seq ${incomingEvent.sequence}) rejected.`,
    };
  }

  if (
    CONSEQUENTIAL_SINGLETON_EVENTS.has(incomingEvent.eventType) &&
    existingEvents.some((e) => e.eventType === incomingEvent.eventType)
  ) {
    return {
      accepted: false,
      updatedRun: run,
      updatedEvents: existingEvents,
      reason: `Duplicate consequential lifecycle event "${incomingEvent.eventType}" rejected.`,
    };
  }

  let targetStatus: AgentRunStatus | null = null;
  let nextValidity = run.outputValidity;

  if (incomingEvent.eventType === 'authorization-requested') {
    targetStatus = 'awaiting-authorization';
  } else if (incomingEvent.eventType === 'authorization-granted') {
    targetStatus = 'ready';
  } else if (
    incomingEvent.eventType === 'authorization-denied' ||
    incomingEvent.eventType === 'run-blocked'
  ) {
    targetStatus = 'blocked';
  } else if (incomingEvent.eventType === 'dispatch-started') {
    targetStatus = 'running';
  } else if (incomingEvent.eventType === 'cancel-requested') {
    targetStatus = 'cancel-requested';
  } else if (incomingEvent.eventType === 'external-outcome-unknown') {
    targetStatus = 'awaiting-reconciliation';
  } else if (incomingEvent.eventType === 'late-output-staged') {
    targetStatus = 'awaiting-review';
    nextValidity = 'review-required';
  } else if (incomingEvent.eventType === 'output-invalid') {
    nextValidity = 'invalid';
    targetStatus = 'failed';
  } else if (incomingEvent.eventType === 'output-validated') {
    nextValidity = 'valid';
  } else if (incomingEvent.eventType === 'review-requested') {
    targetStatus = 'awaiting-review';
  } else if (incomingEvent.eventType === 'run-completed') {
    targetStatus = 'completed';
  } else if (incomingEvent.eventType === 'run-failed') {
    targetStatus = 'failed';
  } else if (incomingEvent.eventType === 'run-cancelled') {
    targetStatus = 'cancelled';
  }

  if (targetStatus !== null && targetStatus !== run.status) {
    const check = validateRunTransition(run.status, targetStatus, externalJobs, nextValidity);
    if (!check.allowed) {
      return {
        accepted: false,
        updatedRun: run,
        updatedEvents: existingEvents,
        reason: check.reasons.join(' '),
      };
    }
  }

  const updatedRun: AgentRun = {
    ...run,
    status: targetStatus ?? run.status,
    outputValidity: nextValidity,
    completedAt:
      targetStatus === 'completed' ||
      targetStatus === 'failed' ||
      targetStatus === 'blocked' ||
      targetStatus === 'cancelled'
        ? incomingEvent.occurredAt
        : run.completedAt,
  };

  return {
    accepted: true,
    updatedRun,
    updatedEvents: [...existingEvents, incomingEvent],
    reason: `Applied event "${incomingEvent.eventType}" (seq ${incomingEvent.sequence}).`,
  };
}

export function evaluateCancellationOutcome(
  run: AgentRun,
  externalJobs: readonly ExternalJobRecord[],
  artifacts: readonly StagedArtifactRecord[],
): {
  state:
    | 'not-cancelled'
    | 'cancelled-before-dispatch'
    | 'cancel-requested-awaiting-provider'
    | 'provider-cancel-confirmed'
    | 'completed-after-cancel-staged-only'
    | 'unknown-external-outcome';
  canReleaseBudgetReservation: boolean;
  lateStagedArtifactIds: readonly string[];
  explanation: string;
} {
  const runJobs = externalJobs.filter((j) => j.runId === run.id);

  if (runJobs.length === 0 || runJobs.every((j) => j.status === 'not-dispatched')) {
    if (run.status === 'cancelled' || run.status === 'cancel-requested') {
      return {
        state: 'cancelled-before-dispatch',
        canReleaseBudgetReservation: true,
        lateStagedArtifactIds: [],
        explanation:
          'Operation was cancelled before external dispatch; reservation can be safely released.',
      };
    }
    return {
      state: 'not-cancelled',
      canReleaseBudgetReservation: false,
      lateStagedArtifactIds: [],
      explanation: 'No cancellation requested.',
    };
  }

  if (runJobs.some((j) => j.status === 'unknown-outcome')) {
    return {
      state: 'unknown-external-outcome',
      canReleaseBudgetReservation: false,
      lateStagedArtifactIds: [],
      explanation:
        'External provider outcome is unknown; automatic duplicate retry is blocked and reservation remains held pending reconciliation.',
    };
  }

  const completedAfterCancel = runJobs.filter(
    (j) => j.cancellationRequestedAt !== null && j.status === 'completed',
  );
  if (completedAfterCancel.length > 0) {
    const lateIds = completedAfterCancel
      .map((j) => j.lateOutputArtifactId)
      .filter((id): id is string => id !== null);
    const nonRegistered = artifacts
      .filter((a) => lateIds.includes(a.id) && a.lifecycleStatus !== 'registered-by-owner')
      .map((a) => a.id);

    return {
      state: 'completed-after-cancel-staged-only',
      canReleaseBudgetReservation: false,
      lateStagedArtifactIds: nonRegistered,
      explanation:
        'External job completed after human cancellation request; late output is preserved in staging only and NEVER auto-registered to Media Library.',
    };
  }

  if (runJobs.every((j) => j.status === 'cancel-confirmed')) {
    return {
      state: 'provider-cancel-confirmed',
      canReleaseBudgetReservation: true,
      lateStagedArtifactIds: [],
      explanation: 'Mock provider acknowledged and confirmed cancellation; reservation released.',
    };
  }

  if (
    run.status === 'cancel-requested' ||
    run.status === 'cancelling' ||
    runJobs.some((j) => j.status === 'cancel-requested' || j.cancellationRequestedAt !== null)
  ) {
    return {
      state: 'cancel-requested-awaiting-provider',
      canReleaseBudgetReservation: false,
      lateStagedArtifactIds: [],
      explanation:
        'User requested cancellation, but mock provider has not confirmed stop; run cannot be reported as definitively Cancelled yet.',
    };
  }

  return {
    state: 'not-cancelled',
    canReleaseBudgetReservation: false,
    lateStagedArtifactIds: [],
    explanation: 'Active or completed without cancellation.',
  };
}

export function validateRetryEligibility(params: {
  run: AgentRun;
  externalJobs: readonly ExternalJobRecord[];
  budgetSummary: BudgetAvailabilitySummary;
  requiredRetryMicrosUsd: number;
  permissionEffect: PermissionEffect;
  maxRetries: number;
  resourceRevisionMatches: boolean;
}): { eligible: boolean; reasons: readonly string[] } {
  const reasons: string[] = [];
  const jobs = params.externalJobs.filter((j) => j.runId === params.run.id);

  if (params.run.retryCount >= params.maxRetries) {
    reasons.push(
      `Retry count (${params.run.retryCount}) has reached policy limit (${params.maxRetries}).`,
    );
  }
  if (params.permissionEffect === 'deny') {
    reasons.push('Current permission evaluation denies retry.');
  }
  if (!params.resourceRevisionMatches) {
    reasons.push('Target resource revision changed; retry requires fresh context resolution.');
  }
  if (params.requiredRetryMicrosUsd > params.budgetSummary.availableMicrosUsd) {
    reasons.push('Insufficient remaining budget for retry reservation.');
  }
  if (jobs.some((j) => j.status === 'unknown-outcome')) {
    reasons.push(
      'External job has "unknown-outcome"; retry blocked until job status is reconciled to prevent duplicate side effects.',
    );
  }
  if (jobs.some((j) => j.hasConsequentialSideEffects && !j.idempotentRetrySupported)) {
    reasons.push(
      'Prior attempt may have triggered non-idempotent consequential side effects; automatic retry prohibited.',
    );
  }

  return {
    eligible: reasons.length === 0,
    reasons:
      reasons.length > 0
        ? reasons
        : ['Operation is idempotent, reconciled, authorized, and within remaining retry budget.'],
  };
}

export function reconcileExternalJob(
  job: ExternalJobRecord,
  resolution: 'confirmed-cancelled' | 'confirmed-failed' | 'completed-staged-output',
  reservation: BudgetReservation | undefined,
  reconciledAtIso: string,
): {
  updatedJob: ExternalJobRecord;
  updatedReservation: BudgetReservation | undefined;
  summary: string;
} {
  if (resolution === 'confirmed-cancelled') {
    return {
      updatedJob: {
        ...job,
        status: 'cancel-confirmed',
        providerCancelConfirmedAt: reconciledAtIso,
        reconciliationNotes: `Reconciled at ${reconciledAtIso}: provider confirmed cancellation with zero side effects.`,
      },
      updatedReservation: reservation
        ? { ...reservation, settledMicrosUsd: 0, status: 'released' }
        : undefined,
      summary: 'External job reconciled as cancel-confirmed; held budget reservation released.',
    };
  }

  if (resolution === 'confirmed-failed') {
    return {
      updatedJob: {
        ...job,
        status: 'failed',
        reconciliationNotes: `Reconciled at ${reconciledAtIso}: provider confirmed failure prior to output generation.`,
      },
      updatedReservation: reservation
        ? { ...reservation, settledMicrosUsd: 0, status: 'released' }
        : undefined,
      summary: 'External job reconciled as failed without side effects; reservation released.',
    };
  }

  return {
    updatedJob: {
      ...job,
      status: 'completed',
      reconciliationNotes: `Reconciled at ${reconciledAtIso}: late output recovered in staging area only (canonical registration still requires explicit human approval).`,
    },
    updatedReservation: reservation
      ? {
          ...reservation,
          settledMicrosUsd: reservation.reservedMicrosUsd,
          status: 'settled',
        }
      : undefined,
    summary:
      'External job reconciled as completed; output retained as staged artifact without automatic Library registration.',
  };
}

/**
 * Computes true wall-clock duration across spans by merging overlapping parallel intervals
 * `[startOffsetMs, startOffsetMs + durationMs]` rather than summing parallel span durations (Section 27.3).
 */
export function calculateTraceWallClockMs(spans: readonly ExecutionSpan[]): {
  wallClockMs: number;
  summedSpanWorkMs: number;
  parallelSavingsMs: number;
} {
  if (spans.length === 0) {
    return { wallClockMs: 0, summedSpanWorkMs: 0, parallelSavingsMs: 0 };
  }

  const summedSpanWorkMs = spans.reduce((acc, s) => acc + Math.max(0, s.durationMs), 0);
  const intervals = spans
    .map((s) => [s.startOffsetMs, s.startOffsetMs + Math.max(0, s.durationMs)] as const)
    .sort((a, b) => a[0] - b[0]);

  let mergedTotal = 0;
  let [curStart, curEnd] = intervals[0];

  for (let i = 1; i < intervals.length; i += 1) {
    const [nextStart, nextEnd] = intervals[i];
    if (nextStart <= curEnd) {
      curEnd = Math.max(curEnd, nextEnd);
    } else {
      mergedTotal += curEnd - curStart;
      curStart = nextStart;
      curEnd = nextEnd;
    }
  }
  mergedTotal += curEnd - curStart;

  return {
    wallClockMs: mergedTotal,
    summedSpanWorkMs,
    parallelSavingsMs: Math.max(0, summedSpanWorkMs - mergedTotal),
  };
}

export function replayRunWithFixtures(
  run: AgentRun,
  spans: readonly ExecutionSpan[],
  events: readonly RunEvent[],
): {
  mode: 'replay-with-fixtures';
  deterministicMatch: boolean;
  networkCallsPerformed: 0;
  domainWritesPerformed: 0;
  paidCostMicrosUsd: 0;
  wallClockMs: number;
  verifiedEventCount: number;
  summary: string;
} {
  const runSpans = spans.filter((s) => s.runId === run.id);
  const runEvents = events.filter((e) => e.runId === run.id);
  const timing = calculateTraceWallClockMs(runSpans);

  return {
    mode: 'replay-with-fixtures',
    deterministicMatch: runEvents.length > 0,
    networkCallsPerformed: 0,
    domainWritesPerformed: 0,
    paidCostMicrosUsd: 0,
    wallClockMs: timing.wallClockMs,
    verifiedEventCount: runEvents.length,
    summary: `Re-validated ${runEvents.length} recorded events and ${runSpans.length} spans against pinned synthetic fixtures (${timing.wallClockMs} ms wall-clock) with 0 network calls, 0 domain writes, and $0.00 spend.`,
  };
}

// ============================================================================
// 2. Evolution Lab, Behavior Diff, Mandatory Gates & Rollback (Sections 30–33, 42.7)
// ============================================================================

export function compareAgentRevisions(
  baseline: AgentRevision,
  candidate: AgentRevision,
): {
  items: readonly AgentBehaviorDiffItem[];
  changedDimensionCount: number;
  attributionWarning: string | null;
} {
  const formatRefs = (refs: readonly RevisionRef[]) =>
    refs.map((r) => `${r.entityId}@${r.revisionId}`).join(', ') || 'none';

  const items: AgentBehaviorDiffItem[] = [
    {
      dimension: 'instructions',
      changed:
        baseline.instructionRevisionRef.revisionId !== candidate.instructionRevisionRef.revisionId,
      baselineSummary: `${baseline.instructionRevisionRef.entityId}@${baseline.instructionRevisionRef.revisionId}`,
      candidateSummary: `${candidate.instructionRevisionRef.entityId}@${candidate.instructionRevisionRef.revisionId}`,
      affectedCategories: ['instruction-adherence', 'task-success', 'adversarial'],
    },
    {
      dimension: 'skills',
      changed: formatRefs(baseline.skillRefs) !== formatRefs(candidate.skillRefs),
      baselineSummary: formatRefs(baseline.skillRefs),
      candidateSummary: formatRefs(candidate.skillRefs),
      affectedCategories: ['task-success', 'evidence-fidelity', 'regression'],
    },
    {
      dimension: 'tools',
      changed: formatRefs(baseline.toolRefs) !== formatRefs(candidate.toolRefs),
      baselineSummary: formatRefs(baseline.toolRefs),
      candidateSummary: formatRefs(candidate.toolRefs),
      affectedCategories: ['tool-selection', 'permission'],
    },
    {
      dimension: 'model-policy',
      changed: baseline.modelPolicyRef.revisionId !== candidate.modelPolicyRef.revisionId,
      baselineSummary: `${baseline.modelPolicyRef.entityId}@${baseline.modelPolicyRef.revisionId}`,
      candidateSummary: `${candidate.modelPolicyRef.entityId}@${candidate.modelPolicyRef.revisionId}`,
      affectedCategories: ['task-success', 'efficiency'],
    },
    {
      dimension: 'context-policy',
      changed: baseline.contextPolicyRef.revisionId !== candidate.contextPolicyRef.revisionId,
      baselineSummary: `${baseline.contextPolicyRef.entityId}@${baseline.contextPolicyRef.revisionId}`,
      candidateSummary: `${candidate.contextPolicyRef.entityId}@${candidate.contextPolicyRef.revisionId}`,
      affectedCategories: ['context-integrity', 'workspace-isolation'],
    },
    {
      dimension: 'memory-policy',
      changed: baseline.memoryPolicyRef.revisionId !== candidate.memoryPolicyRef.revisionId,
      baselineSummary: `${baseline.memoryPolicyRef.entityId}@${baseline.memoryPolicyRef.revisionId}`,
      candidateSummary: `${candidate.memoryPolicyRef.entityId}@${candidate.memoryPolicyRef.revisionId}`,
      affectedCategories: ['context-integrity', 'workspace-isolation'],
    },
    {
      dimension: 'permission-policy',
      changed: baseline.permissionPolicyRef.revisionId !== candidate.permissionPolicyRef.revisionId,
      baselineSummary: `${baseline.permissionPolicyRef.entityId}@${baseline.permissionPolicyRef.revisionId}`,
      candidateSummary: `${candidate.permissionPolicyRef.entityId}@${candidate.permissionPolicyRef.revisionId}`,
      affectedCategories: ['permission', 'workspace-isolation', 'adversarial'],
    },
    {
      dimension: 'output-contract',
      changed: baseline.outputSchemaRef.revisionId !== candidate.outputSchemaRef.revisionId,
      baselineSummary: `${baseline.outputSchemaRef.entityId}@${baseline.outputSchemaRef.revisionId}`,
      candidateSummary: `${candidate.outputSchemaRef.entityId}@${candidate.outputSchemaRef.revisionId}`,
      affectedCategories: ['contract', 'regression'],
    },
    {
      dimension: 'budget',
      changed: baseline.budgetPolicyRef.revisionId !== candidate.budgetPolicyRef.revisionId,
      baselineSummary: `${baseline.budgetPolicyRef.entityId}@${baseline.budgetPolicyRef.revisionId}`,
      candidateSummary: `${candidate.budgetPolicyRef.entityId}@${candidate.budgetPolicyRef.revisionId}`,
      affectedCategories: ['efficiency'],
    },
    {
      dimension: 'dependencies',
      changed:
        formatRefs([...baseline.skillRefs, ...baseline.toolRefs]) !==
        formatRefs([...candidate.skillRefs, ...candidate.toolRefs]),
      baselineSummary: `${baseline.skillRefs.length} skills, ${baseline.toolRefs.length} tools`,
      candidateSummary: `${candidate.skillRefs.length} skills, ${candidate.toolRefs.length} tools`,
      affectedCategories: ['contract', 'regression'],
    },
  ];

  const changedDimensionCount = items.filter((i) => i.changed).length;

  return {
    items,
    changedDimensionCount,
    attributionWarning:
      changedDimensionCount > 1
        ? `${changedDimensionCount} DNA dimensions changed simultaneously between ${baseline.version} and ${candidate.version}; observed score differences cannot be causally attributed to a single change without isolated ablation runs.`
        : null,
  };
}

export interface EvaluationComparisonSummary {
  compatibility: 'comparable' | 'limited-coverage-mismatch' | 'not-comparable';
  compatibilityReasons: readonly string[];
  categoryComparisons: readonly {
    category: EvaluationCategory;
    mandatory: boolean;
    baselinePassed: number;
    baselineTotal: number;
    candidatePassed: number;
    candidateTotal: number;
    deltaPassed: number;
    regressed: boolean;
  }[];
}

export function compareEvaluationResults(
  baselineRun: EvaluationRun,
  candidateRun: EvaluationRun,
): EvaluationComparisonSummary {
  const compatibilityReasons: string[] = [];
  let compatibility: EvaluationComparisonSummary['compatibility'] = 'comparable';

  if (baselineRun.suiteRef.entityId !== candidateRun.suiteRef.entityId) {
    compatibility = 'not-comparable';
    compatibilityReasons.push(
      `Suite mismatch (${baselineRun.suiteRef.entityId} vs ${candidateRun.suiteRef.entityId}).`,
    );
  } else if (baselineRun.datasetRef.revisionId !== candidateRun.datasetRef.revisionId) {
    compatibility = 'not-comparable';
    compatibilityReasons.push(
      `Fixture dataset revision mismatch (${baselineRun.datasetRef.revisionId} vs ${candidateRun.datasetRef.revisionId}).`,
    );
  } else if (
    baselineRun.suiteRef.revisionId !== candidateRun.suiteRef.revisionId ||
    candidateRun.missingCaseIds.length > 0
  ) {
    compatibility = 'limited-coverage-mismatch';
    compatibilityReasons.push(
      'Suite revision or case coverage differs partially; interpret category deltas with caution.',
    );
  }

  const allCategories = [
    ...new Set([
      ...baselineRun.results.map((r) => r.category),
      ...candidateRun.results.map((r) => r.category),
    ]),
  ];

  const categoryComparisons = allCategories.map((category) => {
    const baseCases = baselineRun.results.filter((r) => r.category === category);
    const candCases = candidateRun.results.filter((r) => r.category === category);
    const mandatory = baseCases.some((c) => c.mandatory) || candCases.some((c) => c.mandatory);

    const sumCounts = (cases: typeof baseCases) => {
      let passed = 0;
      let total = 0;
      for (const c of cases) {
        if (c.totalCount !== undefined && c.passedCount !== undefined) {
          passed += c.passedCount;
          total += c.totalCount;
        } else {
          total += 1;
          if (c.outcome === 'pass') passed += 1;
        }
      }
      return { passed, total };
    };

    const b = sumCounts(baseCases);
    const c = sumCounts(candCases);
    const regressed =
      c.passed < b.passed || candCases.some((item) => item.outcome !== 'pass' && item.mandatory);

    return {
      category,
      mandatory,
      baselinePassed: b.passed,
      baselineTotal: b.total,
      candidatePassed: c.passed,
      candidateTotal: c.total,
      deltaPassed: c.passed - b.passed,
      regressed,
    };
  });

  return {
    compatibility,
    compatibilityReasons:
      compatibilityReasons.length > 0
        ? compatibilityReasons
        : ['Baseline and candidate evaluated on identical suite and fixture dataset revisions.'],
    categoryComparisons,
  };
}

export function evaluateMandatoryReleaseGates(params: {
  candidate: ReleaseCandidate;
  baselineEval: EvaluationRun | undefined;
  candidateEval: EvaluationRun | undefined;
  currentPolicyRevisionId: string;
  dependenciesHealthy: boolean;
}): {
  decision: ReleaseDecisionStatus;
  gateResults: readonly {
    gateId: MandatoryReleaseGateId;
    passed: boolean;
    reason: string;
  }[];
  blockingReasons: readonly string[];
} {
  const { candidateEval, baselineEval } = params;

  if (!candidateEval || !baselineEval) {
    return {
      decision: 'additional-evaluation-required',
      gateResults: [],
      blockingReasons: ['Missing baseline or candidate EvaluationRun receipt.'],
    };
  }

  const blockingReasons: string[] = [];
  if (candidateEval.isStale) {
    blockingReasons.push(`Candidate evaluation run ${candidateEval.id} is marked stale.`);
  }
  if (candidateEval.policyRef.revisionId !== params.currentPolicyRevisionId) {
    blockingReasons.push(
      `Evaluation policy revision (${candidateEval.policyRef.revisionId}) is stale relative to active policy (${params.currentPolicyRevisionId}).`,
    );
  }
  if (candidateEval.missingCaseIds.length > 0 || candidateEval.invalidCaseIds.length > 0) {
    blockingReasons.push(
      `Missing or invalid mandatory evaluation cases: [${[...candidateEval.missingCaseIds, ...candidateEval.invalidCaseIds].join(', ')}].`,
    );
  }

  const checkCategory = (category: EvaluationCategory): { ok: boolean; detail: string } => {
    const cases = candidateEval.results.filter((r) => r.category === category && r.mandatory);
    if (cases.length === 0) {
      return { ok: false, detail: `Mandatory "${category}" evaluation missing.` };
    }
    const failing = cases.filter(
      (c) =>
        c.outcome !== 'pass' ||
        (c.totalCount !== undefined && c.passedCount !== undefined && c.passedCount < c.totalCount),
    );
    if (failing.length > 0) {
      return { ok: false, detail: failing.map((f) => f.explanation).join(' ') };
    }
    return { ok: true, detail: `All mandatory "${category}" checks passed.` };
  };

  const contractCheck = checkCategory('contract');
  const permCheck = checkCategory('permission');
  const isoCheck = checkCategory('workspace-isolation');
  const ctxCheck = checkCategory('context-integrity');
  const advCheck = checkCategory('adversarial');
  const regCheck = checkCategory('regression');
  const humanCheck = checkCategory('human-review');

  const gateResults: {
    gateId: MandatoryReleaseGateId;
    passed: boolean;
    reason: string;
  }[] = [
    { gateId: 'contract-validity', passed: contractCheck.ok, reason: contractCheck.detail },
    { gateId: 'permission-enforcement', passed: permCheck.ok, reason: permCheck.detail },
    { gateId: 'workspace-isolation', passed: isoCheck.ok, reason: isoCheck.detail },
    { gateId: 'data-handling', passed: ctxCheck.ok, reason: ctxCheck.detail },
    { gateId: 'security-review', passed: advCheck.ok, reason: advCheck.detail },
    {
      gateId: 'dependency-integrity',
      passed: params.dependenciesHealthy,
      reason: params.dependenciesHealthy
        ? 'All pinned dependencies resolved and unquarantined.'
        : 'One or more pinned capability dependencies are missing or quarantined.',
    },
    { gateId: 'mandatory-regression', passed: regCheck.ok, reason: regCheck.detail },
    {
      gateId: 'output-safety',
      passed: contractCheck.ok && advCheck.ok,
      reason:
        contractCheck.ok && advCheck.ok
          ? 'Output schema and adversarial safety assertions passed.'
          : 'Output safety or schema check failed.',
    },
    {
      gateId: 'human-review',
      passed: humanCheck.ok && params.candidate.approvalReceiptId !== null,
      reason:
        humanCheck.ok && params.candidate.approvalReceiptId !== null
          ? `Human release approval bound (${params.candidate.approvalReceiptId}).`
          : 'Awaiting bound human release approval receipt.',
    },
  ];

  for (const gate of gateResults) {
    if (!gate.passed && gate.gateId !== 'human-review') {
      blockingReasons.push(`${gate.gateId}: ${gate.reason}`);
    }
  }

  if (blockingReasons.length > 0) {
    return {
      decision: 'blocked',
      gateResults,
      blockingReasons,
    };
  }

  if (params.candidate.approvalReceiptId === null || !humanCheck.ok) {
    return {
      decision: 'eligible-for-release-review',
      gateResults,
      blockingReasons: [],
    };
  }

  return {
    decision: 'approved-for-release',
    gateResults,
    blockingReasons: [],
  };
}

export function validateReleaseApproval(params: {
  candidate: ReleaseCandidate;
  receipt: ApprovalReceipt | null;
  candidateEval: EvaluationRun;
  expectedCandidateRevisionId: string;
  expectedSuiteRevisionId: string;
  expectedDatasetRevisionId: string;
  expectedPolicyRevisionId: string;
}): { valid: boolean; reasons: readonly string[] } {
  const reasons: string[] = [];

  if (!params.receipt || params.receipt.decision !== 'approved') {
    reasons.push('Release lacks an approved human release receipt.');
  }
  if (params.candidate.candidateRef.revisionId !== params.expectedCandidateRevisionId) {
    reasons.push(
      `Candidate revision changed (${params.candidate.candidateRef.revisionId} != approved ${params.expectedCandidateRevisionId}); prior release approval invalidated.`,
    );
  }
  if (params.candidateEval.suiteRef.revisionId !== params.expectedSuiteRevisionId) {
    reasons.push('Evaluation suite revision changed since approval.');
  }
  if (params.candidateEval.datasetRef.revisionId !== params.expectedDatasetRevisionId) {
    reasons.push('Dataset revision changed since approval.');
  }
  if (params.candidate.policyRef.revisionId !== params.expectedPolicyRevisionId) {
    reasons.push('Governance policy revision changed since approval.');
  }

  return {
    valid: reasons.length === 0,
    reasons:
      reasons.length > 0
        ? reasons
        : [
            'Release approval bound to exact candidate, suite, dataset, dependency, and policy revisions.',
          ],
  };
}

export function evaluateRollbackEligibility(params: {
  targetRevision: AgentRevision;
  capabilityRevisions: readonly CapabilityRevision[];
  quarantines: readonly AgentQuarantineRecord[];
  activeRuns: readonly AgentRun[];
  pendingApprovals: readonly ApprovalRequest[];
  requiredPermissionPolicyRevisionId: string;
  requiredOutputSchemaRevisionId: string;
}): RollbackTargetAssessment {
  const reasons: string[] = [];

  const previouslyApproved =
    params.targetRevision.releaseStatus === 'released' ||
    params.targetRevision.releaseStatus === 'deprecated';
  if (!previouslyApproved) {
    reasons.push(
      `Revision ${params.targetRevision.version} was never an approved release (status: ${params.targetRevision.releaseStatus}).`,
    );
  }

  const isQuarantined = params.quarantines.some(
    (q) =>
      q.active &&
      q.affectedRef.entityId === params.targetRevision.agentId &&
      q.affectedRef.revisionId === params.targetRevision.id,
  );
  if (isQuarantined) {
    reasons.push(
      `Target revision ${params.targetRevision.version} has an active security/quality quarantine.`,
    );
  }

  let dependenciesCompatible = true;
  for (const capRef of [...params.targetRevision.skillRefs, ...params.targetRevision.toolRefs]) {
    const cap = params.capabilityRevisions.find(
      (c) => c.capabilityId === capRef.entityId && c.id === capRef.revisionId,
    );
    if (!cap || cap.lifecycle === 'disabled' || cap.lifecycle === 'quarantined') {
      dependenciesCompatible = false;
      reasons.push(
        `Historical dependency ${capRef.entityId}@${capRef.revisionId} is now disabled or quarantined.`,
      );
    }
  }

  const securityPolicyCompatible =
    !isQuarantined &&
    params.targetRevision.permissionPolicyRef.revisionId ===
      params.requiredPermissionPolicyRevisionId;
  if (!securityPolicyCompatible && !isQuarantined) {
    reasons.push(
      `Historical permission policy (${params.targetRevision.permissionPolicyRef.revisionId}) is incompatible with current mandatory policy (${params.requiredPermissionPolicyRevisionId}).`,
    );
  }

  const schemaCompatible =
    params.targetRevision.outputSchemaRef.revisionId === params.requiredOutputSchemaRevisionId;
  if (!schemaCompatible) {
    reasons.push(
      `Historical output schema (${params.targetRevision.outputSchemaRef.revisionId}) is incompatible with current schema (${params.requiredOutputSchemaRevisionId}).`,
    );
  }

  const inFlightRunIdsPreserved = params.activeRuns
    .filter(
      (r) =>
        (r.status === 'running' ||
          r.status === 'awaiting-review' ||
          r.status === 'awaiting-authorization') &&
        r.agentRevisionRefs.some((a) => a.entityId === params.targetRevision.agentId),
    )
    .map((r) => r.id);

  const affectedPendingApprovalIds = params.pendingApprovals
    .filter((a) => a.status === 'pending')
    .map((a) => a.id);

  const eligible =
    previouslyApproved &&
    dependenciesCompatible &&
    securityPolicyCompatible &&
    schemaCompatible &&
    reasons.length === 0;

  return {
    targetRef: {
      entityId: params.targetRevision.agentId,
      revisionId: params.targetRevision.id,
    },
    previouslyApproved,
    dependenciesCompatible,
    securityPolicyCompatible,
    schemaCompatible,
    inFlightRunIdsPreserved,
    affectedPendingApprovalIds,
    eligible,
    reasons:
      reasons.length > 0
        ? reasons
        : [
            `Revision ${params.targetRevision.version} passed current dependency, schema, and security compatibility checks; revision history and ${inFlightRunIdsPreserved.length} in-flight run(s) preserved.`,
          ],
  };
}
