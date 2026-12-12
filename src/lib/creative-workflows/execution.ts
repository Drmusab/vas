// Pure TypeScript Approval Gates, Execution Plan Preparation, Event Reducer, Cancellation & Retry Services.
// Enforces Sections 26, 28, 29, 30, 31, 32.

import type {
  AgentRunPolicy,
  ApprovalKind,
  ApprovalRecord,
  BudgetLedger,
  CandidateArtifactRecord,
  ExecutionPlan,
  ExecutionScope,
  ID,
  NodeAttemptRecord,
  NodeDefinition,
  NodeExecutionState,
  RuntimeCapabilityDescriptor,
  ProductionEntityRecord,
  RunEventEnvelope,
  WorkflowRevision,
  WorkflowRun,
  WorkflowRunStatus,
} from './domain.ts';
import {
  compareWorkflowRevisions,
  resolveDependencyClosure,
  validateGraph,
  type GraphValidationContext,
} from './graph-validation.ts';
import { reserveMockBudget } from './patch-council.ts';

export interface ApprovalEvaluationResult {
  authorized: boolean;
  reason?: string;
  matchingApproval?: ApprovalRecord;
}

export interface ExecutionPlanPreparationResult {
  ok: boolean;
  plan?: ExecutionPlan;
  blockingReasons: readonly string[];
  budget?: Pick<
    BudgetLedger,
    'generationAttempts' | 'toolCalls' | 'estimatedProviderSpendUsd' | 'mediaProcessingDurationMs'
  >;
}

export interface ReducedRunState {
  run: WorkflowRun;
  nodeStates: Readonly<Record<ID, NodeExecutionState>>;
  attempts: readonly NodeAttemptRecord[];
  stagedCandidateIds: readonly ID[];
  quarantinedLateCandidateIds: readonly ID[];
  processedEventIds: readonly ID[];
  lastSequence: number;
  rejectedEvents: readonly { eventId: ID; reason: string }[];
  exhaustedBudgetDimension?: string;
}

export interface CancellationAssessment {
  runId: ID;
  mode: 'confirmed' | 'best-effort-active' | 'unknown-outcome' | 'completed-after-cancel' | 'none';
  localStopped: boolean;
  externalConfirmedStopped: boolean;
  gpuReleaseConfirmed: false;
  providerSpendStoppedConfirmed: boolean;
  autoRetryPermitted: boolean;
  lateArtifactIds: readonly ID[];
  explanation: string;
}

export interface RetryPlanPreparationResult {
  ok: boolean;
  retryPlan?: ExecutionPlan;
  newRunSeed?: {
    parentRunId: ID;
    idempotencyKey: string;
  };
  blockingReasons: readonly string[];
}

const VALID_RUN_TRANSITIONS: Readonly<Record<WorkflowRunStatus, readonly WorkflowRunStatus[]>> = {
  queued: ['running', 'cancel-requested', 'cancelled', 'failed'],
  running: [
    'completed',
    'failed',
    'budget-exhausted',
    'cancel-requested',
    'cancelling',
    'cancelled',
    'unknown-outcome',
  ],
  'cancel-requested': [
    'cancelling',
    'cancelled',
    'unknown-outcome',
    'completed-after-cancel',
    'failed',
  ],
  cancelling: ['cancelled', 'unknown-outcome', 'completed-after-cancel', 'failed'],
  completed: [],
  failed: [],
  'budget-exhausted': [],
  cancelled: ['completed-after-cancel'],
  'unknown-outcome': [],
  'completed-after-cancel': [],
};

export function evaluateApprovalScope(
  approvals: readonly ApprovalRecord[],
  requiredKind: ApprovalKind,
  expected: {
    workspaceId: ID;
    projectId: ID;
    subjectId: ID;
    subjectRevisionId: ID;
    contextSnapshotId: ID;
    policyRevisionId: ID;
    requireReadinessGate?: boolean;
  },
): ApprovalEvaluationResult {
  const candidates = approvals.filter(
    (a) =>
      a.kind === requiredKind &&
      a.workspaceId === expected.workspaceId &&
      a.projectId === expected.projectId &&
      a.subjectId === expected.subjectId,
  );

  if (candidates.length === 0) {
    return {
      authorized: false,
      reason: `No ${requiredKind} authorization exists for subject "${expected.subjectId}".`,
    };
  }

  const latest = candidates.at(-1)!;
  if (latest.decision === 'revoked') {
    return {
      authorized: false,
      reason: `Authorization ${latest.id} (${requiredKind}) was explicitly revoked.`,
    };
  }
  if (latest.decision === 'stale') {
    return {
      authorized: false,
      reason: `Authorization ${latest.id} (${requiredKind}) is stale due to upstream graph or context edits.`,
    };
  }
  if (latest.decision !== 'approved') {
    return {
      authorized: false,
      reason: `Authorization ${latest.id} (${requiredKind}) is "${latest.decision}", not approved.`,
    };
  }
  if (latest.subjectRevisionId !== expected.subjectRevisionId) {
    return {
      authorized: false,
      reason: `Authorization ${latest.id} pins revision ${latest.subjectRevisionId}, not ${expected.subjectRevisionId}.`,
    };
  }
  if (latest.contextSnapshotId !== expected.contextSnapshotId) {
    return {
      authorized: false,
      reason: `Authorization ${latest.id} pins context snapshot ${latest.contextSnapshotId}, not ${expected.contextSnapshotId}.`,
    };
  }
  if (latest.policyRevisionId !== expected.policyRevisionId) {
    return {
      authorized: false,
      reason: `Authorization ${latest.id} pins policy ${latest.policyRevisionId}, not ${expected.policyRevisionId}.`,
    };
  }
  if (expected.requireReadinessGate && !latest.readinessReceiptRef) {
    return {
      authorized: false,
      reason: `Target operation requires an associated Readiness gate receipt on authorization ${latest.id}.`,
    };
  }

  return {
    authorized: true,
    matchingApproval: latest,
  };
}

/**
 * Selectively invalidates approvals when execution-relevant graph content or context changes.
 * Purely visual layout edits (`GraphLayoutRevision`) NEVER invalidate approvals (Scenario D).
 */
export function invalidateStaleApprovals(
  approvals: readonly ApprovalRecord[],
  previousRevision: WorkflowRevision,
  nextRevision: WorkflowRevision,
  nextContextSnapshotId: ID,
  nextPolicyRevisionId: ID,
): readonly ApprovalRecord[] {
  const diff = compareWorkflowRevisions(previousRevision, nextRevision);
  const logicalGraphChanged =
    previousRevision.id !== nextRevision.id && diff.executionRelevantChanged;

  return approvals.map((app) => {
    if (app.decision !== 'approved' && app.decision !== 'pending') return app;
    if (app.workspaceId !== nextRevision.workspaceId || app.projectId !== nextRevision.projectId) {
      return app;
    }
    if (app.subjectRevisionId !== previousRevision.id) return app;

    const contextChanged = app.contextSnapshotId !== nextContextSnapshotId;
    const policyChanged = app.policyRevisionId !== nextPolicyRevisionId;

    if (app.kind === 'graph-patch') {
      if (logicalGraphChanged || contextChanged || policyChanged) {
        return { ...app, decision: 'stale' };
      }
      return app;
    }

    if (app.kind === 'execution') {
      if (logicalGraphChanged || contextChanged || policyChanged) {
        return { ...app, decision: 'stale' };
      }
      return app;
    }

    // artifact-registration approvals only go stale if context/policy changed for pending reviews
    if (
      app.kind === 'artifact-registration' &&
      app.decision === 'pending' &&
      (contextChanged || policyChanged)
    ) {
      return { ...app, decision: 'stale' };
    }

    return app;
  });
}

export function prepareExecutionPlan(
  revision: WorkflowRevision,
  scope: ExecutionScope,
  contextSnapshotId: ID,
  ledger: BudgetLedger,
  policy: AgentRunPolicy,
  ctx: GraphValidationContext,
  staleNodeIds: ReadonlySet<ID> = new Set(),
  requestedPlanId?: ID,
): ExecutionPlanPreparationResult {
  const blockingReasons: string[] = [];
  const validation = validateGraph(revision, { ...ctx, policy });
  if (validation.summary.blockingCount > 0) {
    for (const f of validation.findings.filter((x) => x.severity === 'blocking')) {
      blockingReasons.push(`[${f.code}] ${f.message}`);
    }
  }

  const closure = resolveDependencyClosure(
    revision,
    scope,
    ctx.definitions,
    staleNodeIds,
    ctx.temporalBindings ?? [],
  );

  if (closure.orderedNodeIds.length === 0) {
    blockingReasons.push('Selected execution scope contains zero enabled nodes.');
  }

  if (closure.missingUpstreamNodeIds.length > 0) {
    blockingReasons.push(
      `Cannot execute scope: missing required upstream inputs on node(s): ${closure.missingUpstreamNodeIds.join(', ')}.`,
    );
  }

  // If running a single selected node, block if any required upstream node is stale
  if (scope.kind === 'selected-node') {
    const staleUpstream = closure.upstreamNodeIds.filter((id) => staleNodeIds.has(id));
    if (staleUpstream.length > 0) {
      blockingReasons.push(
        `Selected node "${scope.targetNodeId}" has stale upstream dependency node(s): ${staleUpstream.join(', ')}. Use "Re-run Stale Branch" instead.`,
      );
    }
  }

  const defMap = new Map<ID, NodeDefinition>(ctx.definitions.map((d) => [d.id, d]));
  const runtimeRefs = new Map<string, { entityId: ID; revisionId: ID }>();
  const permissions = new Set<ID>();
  const sideEffects = new Set<string>();
  let mediaGenCount = 0;
  let toolCallCount = 0;

  for (const nodeId of closure.orderedNodeIds) {
    const node = revision.nodes.find((n) => n.id === nodeId);
    const def = node ? defMap.get(node.definitionId) : undefined;
    if (!node || !def) continue;

    const rt: RuntimeCapabilityDescriptor | undefined = ctx.runtimes.find(
      (r) => r.runtime === def.runtime,
    );
    if (!rt || rt.verificationStatus === 'unavailable') {
      blockingReasons.push(`Node "${node.label}" requires unavailable runtime "${def.runtime}".`);
    } else {
      runtimeRefs.set(rt.id, { entityId: rt.id, revisionId: rt.revisionId });
    }

    for (const perm of def.requiredPermissionIds) permissions.add(perm);
    if (def.sideEffect !== 'none') {
      sideEffects.add(`${node.label}: ${def.sideEffect}`);
    }
    if (def.resourceClass === 'gpu-media') mediaGenCount += 1;
    if (def.category === 'skill' || def.category === 'agent' || def.category === 'evaluation') {
      toolCallCount += 1;
    }
  }

  const budget = {
    generationAttempts: mediaGenCount,
    toolCalls: toolCallCount,
    estimatedProviderSpendUsd: mediaGenCount * 0.12,
    mediaProcessingDurationMs: mediaGenCount * 12000,
  };
  const budgetCheck = reserveMockBudget(ledger, policy, budget);
  if (!budgetCheck.allowed) {
    blockingReasons.push(
      `Budget reservation failed (${budgetCheck.exhaustedDimension}): ${budgetCheck.reason}`,
    );
  }

  if (blockingReasons.length > 0) {
    return { ok: false, blockingReasons };
  }

  const target =
    'targetNodeId' in scope
      ? scope.targetNodeId
      : 'shotRef' in scope
        ? scope.shotRef
        : 'sceneRef' in scope
          ? scope.sceneRef
          : scope.kind === 'stale-branch'
            ? closure.orderedNodeIds
            : null;
  const planId =
    requestedPlanId ??
    `plan-${JSON.stringify([revision.workspaceId, revision.projectId, revision.id, contextSnapshotId, policy.revisionId, scope.kind, target])}`;
  return {
    ok: true,
    budget,
    blockingReasons: [],
    plan: {
      id: planId,
      workflowRevisionId: revision.id,
      workspaceId: revision.workspaceId,
      projectId: revision.projectId,
      scope,
      contextSnapshotId,
      policyRevisionId: policy.revisionId,
      runtimeCapabilityRefs: [...runtimeRefs.values()],
      nodeIds: closure.orderedNodeIds,
      dependencyRefs: [...revision.contextRefs],
      temporalBindingIds: [...revision.temporalBindingIds],
      estimatedBudgetRef: { entityId: ledger.id, revisionId: ledger.revisionId },
      requestedPermissionIds: [...permissions],
      approvalRequirementIds: [`req-exec-${planId}`],
      sideEffectSummary: [...sideEffects],
      idempotencyKey: `idem-${planId}`,
      simulation: true,
    },
  };
}

// Each staged output belongs to the attempt that produced it, including on replay.
export function simulatePlanOutputs(
  plan: ExecutionPlan,
  revision: WorkflowRevision,
  runId: ID,
  definitions: readonly NodeDefinition[],
  runtimes: readonly RuntimeCapabilityDescriptor[],
  entities: readonly ProductionEntityRecord[],
) {
  const candidates: CandidateArtifactRecord[] = [];
  const events: RunEventEnvelope[] = [];
  const nodes = new Map(revision.nodes.map((n) => [n.id, n]));
  const defs = new Map(definitions.map((d) => [d.id, d]));
  const scopedEntities = entities.filter(
    (e) => e.workspaceId === plan.workspaceId && e.projectId === plan.projectId,
  );
  const startedAt = Date.parse('2026-11-28T09:25:00Z');
  function append(event: RunEventEnvelope['event']) {
    const sequence = events.length + 1;
    events.push({
      eventId: `${runId}-ev-${sequence}`,
      sequence,
      timestamp: new Date(startedAt + sequence * 1000).toISOString(),
      event,
      simulation: true,
    });
  }
  append({ kind: 'run-started', runId });
  for (const [i, nodeId] of plan.nodeIds.entries()) {
    const node = nodes.get(nodeId);
    const def = node && defs.get(node.definitionId);
    const attemptId = `att-${runId}-${i}`;
    const outputRefs: ID[] = [];
    append({ kind: 'node-started', runId, nodeId, attemptId });
    if (node && def?.producesMedia) {
      const runtime = runtimes.find((r) => r.runtime === def.runtime);
      if (!runtime) throw Error(`Missing runtime for approved node ${nodeId}.`);
      const id = `cand-${runId}-${i}`;
      const refs = [...node.contextRefs, ...revision.contextRefs].filter(
        (ref) =>
          (!ref.workspaceId || ref.workspaceId === plan.workspaceId) &&
          (!ref.projectId || ref.projectId === plan.projectId),
      );
      const linked = refs.map((ref) => ({
        ref,
        entity: scopedEntities.find((e) => e.ref.entityId === ref.entityId),
      }));
      const ofType = (type: ProductionEntityRecord['entityType']) =>
        linked.find((item) => item.entity?.entityType === type)?.ref;
      const seed = node.parameters.find((p) => p.key === 'seed')?.value;
      outputRefs.push(id);
      candidates.push({
        id,
        label: `${node.label} · ${def.producesMedia}`,
        approachTitle: node.label,
        artifactRef: {
          kind: 'candidate',
          candidateId: id,
          mediaType: def.producesMedia,
          stagingRef: `stage://${plan.workspaceId}/${plan.projectId}/${runId}/${id}`,
        },
        context: {
          workspaceId: plan.workspaceId,
          projectId: plan.projectId,
          workflowRevisionId: plan.workflowRevisionId,
          runId,
          nodeId,
          attemptId,
          variantId: id,
          contextSnapshotId: plan.contextSnapshotId,
          sceneRef: ofType('scene'),
          shotRef: ofType('shot'),
        },
        sourceAssetRefs: linked
          .filter((item) => item.entity?.entityType === 'asset')
          .map((item) => item.ref),
        skillRef: def.skillRef,
        subgraphRef: def.subgraphRef,
        runtimeDescriptorId: runtime.id,
        parametersSnapshot: node.parameters,
        seed: seed?.kind === 'number' ? seed.value : undefined,
        rightsRef: ofType('brand-policy'),
        freshness: linked.some(
          ({ ref, entity }) => entity && entity.ref.revisionId !== ref.revisionId,
        )
          ? 'stale'
          : 'current',
        reviewStatus: 'pending',
        quarantinedLateArrival: false,
        reviewerNotes: 'Local simulation. Human review pending.',
        rubric: [
          {
            criterion: 'rights-clearance',
            status: 'review-needed',
            basis: 'Review source rights before Library registration.',
          },
        ],
        createdAt: new Date(startedAt + (events.length + 2) * 1000).toISOString(),
      });
    }
    append({ kind: 'node-completed', runId, nodeId, attemptId, outputRefs });
    for (const candidateId of outputRefs) append({ kind: 'artifact-staged', runId, candidateId });
  }
  append({ kind: 'run-finished', runId, status: 'completed' });
  return { candidates, events, durationMs: (events.length - 1) * 1000 };
}

export function validateRunTransition(
  from: WorkflowRunStatus,
  to: WorkflowRunStatus,
): { valid: boolean; reason?: string } {
  if (from === to) return { valid: true };
  const allowed = VALID_RUN_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    return {
      valid: false,
      reason: `Invalid WorkflowRunStatus transition: ${from} → ${to}.`,
    };
  }
  return { valid: true };
}

export function reduceRunEvent(
  state: ReducedRunState,
  envelope: RunEventEnvelope,
  maxEvents = 250,
): ReducedRunState {
  // Duplicate event handling (idempotent ignore)
  if (state.processedEventIds.includes(envelope.eventId)) {
    return state;
  }

  // Out-of-order sequence rejection
  if (envelope.sequence <= state.lastSequence) {
    return {
      ...state,
      rejectedEvents: [
        ...state.rejectedEvents,
        {
          eventId: envelope.eventId,
          reason: `Out-of-order sequence ${envelope.sequence} (last processed: ${state.lastSequence}).`,
        },
      ],
    };
  }

  const ev = envelope.event;
  if (ev.runId !== state.run.id) {
    return {
      ...state,
      rejectedEvents: [
        ...state.rejectedEvents,
        {
          eventId: envelope.eventId,
          reason: `Mismatched runId "${ev.runId}" for run "${state.run.id}".`,
        },
      ],
    };
  }

  const nextProcessed = [...state.processedEventIds, envelope.eventId].slice(-maxEvents);
  let nextRun = { ...state.run };
  const nextNodeStates = { ...state.nodeStates };
  let nextAttempts = [...state.attempts];
  let nextStaged = [...state.stagedCandidateIds];
  let nextQuarantined = [...state.quarantinedLateCandidateIds];
  let nextExhausted = state.exhaustedBudgetDimension;

  const cancelWasRequested =
    state.run.status === 'cancel-requested' ||
    state.run.status === 'cancelling' ||
    state.run.status === 'cancelled' ||
    state.run.status === 'completed-after-cancel';

  if (ev.kind === 'run-started') {
    const tr = validateRunTransition(nextRun.status, 'running');
    if (!tr.valid) {
      return {
        ...state,
        lastSequence: envelope.sequence,
        processedEventIds: nextProcessed,
        rejectedEvents: [
          ...state.rejectedEvents,
          { eventId: envelope.eventId, reason: tr.reason! },
        ],
      };
    }
    nextRun = { ...nextRun, status: 'running' };
  } else if (ev.kind === 'node-started') {
    nextNodeStates[ev.nodeId] = 'running';
    nextAttempts = [
      ...nextAttempts.filter((a) => a.attemptId !== ev.attemptId),
      {
        attemptId: ev.attemptId,
        runId: ev.runId,
        nodeId: ev.nodeId,
        state: 'running',
        providerJobId: nextRun.providerJobId,
        outputCandidateIds: [],
        startedAt: envelope.timestamp,
      },
    ];
  } else if (ev.kind === 'node-completed') {
    nextNodeStates[ev.nodeId] = 'completed';
    nextAttempts = nextAttempts.map((a) =>
      a.attemptId === ev.attemptId
        ? {
            ...a,
            state: 'completed',
            outputCandidateIds: [...ev.outputRefs],
            completedAt: envelope.timestamp,
          }
        : a,
    );
  } else if (ev.kind === 'node-failed') {
    nextNodeStates[ev.nodeId] = 'failed';
    nextAttempts = nextAttempts.map((a) =>
      a.attemptId === ev.attemptId
        ? {
            ...a,
            state: 'failed',
            errorCode: ev.errorCode,
            errorMessage: ev.message,
            completedAt: envelope.timestamp,
          }
        : a,
    );
  } else if (ev.kind === 'artifact-staged') {
    nextStaged = [...nextStaged, ev.candidateId];
    if (cancelWasRequested) {
      nextQuarantined = [...nextQuarantined, ev.candidateId];
    }
  } else if (ev.kind === 'budget-exhausted') {
    nextExhausted = ev.dimension;
    const tr = validateRunTransition(nextRun.status, 'budget-exhausted');
    if (tr.valid) nextRun = { ...nextRun, status: 'budget-exhausted' };
  } else if (ev.kind === 'cancellation-requested') {
    const tr = validateRunTransition(nextRun.status, 'cancel-requested');
    if (!tr.valid) {
      return {
        ...state,
        lastSequence: envelope.sequence,
        processedEventIds: nextProcessed,
        rejectedEvents: [
          ...state.rejectedEvents,
          { eventId: envelope.eventId, reason: tr.reason! },
        ],
      };
    }
    nextRun = { ...nextRun, status: 'cancel-requested' };
  } else if (ev.kind === 'external-status-changed') {
    nextRun = { ...nextRun, externalJobStatus: ev.status };
  } else if (ev.kind === 'run-finished') {
    const tr = validateRunTransition(nextRun.status, ev.status);
    if (!tr.valid) {
      return {
        ...state,
        lastSequence: envelope.sequence,
        processedEventIds: nextProcessed,
        rejectedEvents: [
          ...state.rejectedEvents,
          { eventId: envelope.eventId, reason: tr.reason! },
        ],
      };
    }
    nextRun = { ...nextRun, status: ev.status };
  }

  return {
    run: nextRun,
    nodeStates: nextNodeStates,
    attempts: nextAttempts,
    stagedCandidateIds: nextStaged,
    quarantinedLateCandidateIds: nextQuarantined,
    processedEventIds: nextProcessed,
    lastSequence: envelope.sequence,
    rejectedEvents: state.rejectedEvents,
    exhaustedBudgetDimension: nextExhausted,
  };
}

export function correlateNodeAttempt(
  run: WorkflowRun,
  attempts: readonly NodeAttemptRecord[],
  candidates: readonly CandidateArtifactRecord[],
  attemptId: ID,
): {
  runId: ID;
  attemptId: ID;
  nodeId?: ID;
  providerJobId?: string;
  candidateArtifactIds: readonly ID[];
} {
  const attempt = attempts.find((a) => a.attemptId === attemptId && a.runId === run.id);
  const linkedCandidates = candidates.filter(
    (c) => c.context.runId === run.id && c.context.attemptId === attemptId,
  );
  return {
    runId: run.id,
    attemptId,
    nodeId: attempt?.nodeId,
    providerJobId: attempt?.providerJobId ?? run.providerJobId,
    candidateArtifactIds: linkedCandidates.map((c) => c.id),
  };
}

export function evaluateCancellationState(
  run: WorkflowRun,
  candidates: readonly CandidateArtifactRecord[],
): CancellationAssessment {
  const lateArtifacts = candidates
    .filter((c) => c.context.runId === run.id && c.quarantinedLateArrival)
    .map((c) => c.id);

  if (run.status === 'completed-after-cancel' || lateArtifacts.length > 0) {
    return {
      runId: run.id,
      mode: 'completed-after-cancel',
      localStopped: true,
      externalConfirmedStopped: false,
      gpuReleaseConfirmed: false,
      providerSpendStoppedConfirmed: false,
      autoRetryPermitted: false,
      lateArtifactIds: lateArtifacts,
      explanation:
        'External job produced candidate output after local cancellation request. Late candidates are quarantined for explicit human disposition and never auto-registered.',
    };
  }

  if (run.status === 'unknown-outcome' || run.externalJobStatus === 'unknown') {
    return {
      runId: run.id,
      mode: 'unknown-outcome',
      localStopped: true,
      externalConfirmedStopped: false,
      gpuReleaseConfirmed: false,
      providerSpendStoppedConfirmed: false,
      autoRetryPermitted: false,
      lateArtifactIds: [],
      explanation:
        'Outcome is unknown: frontend cannot verify whether the external job completed, failed, or stopped. Automatic retry is blocked to prevent duplicate spend or side effects.',
    };
  }

  if (
    (run.status === 'cancel-requested' ||
      run.status === 'cancelling' ||
      run.status === 'cancelled') &&
    run.externalJobStatus === 'active'
  ) {
    return {
      runId: run.id,
      mode: 'best-effort-active',
      localStopped: true,
      externalConfirmedStopped: false,
      gpuReleaseConfirmed: false,
      providerSpendStoppedConfirmed: false,
      autoRetryPermitted: false,
      lateArtifactIds: [],
      explanation:
        'Best-effort cancellation: local workflow stopped waiting, but simulated delegated job remains active without stop confirmation.',
    };
  }

  if (run.status === 'cancelled' && run.externalJobStatus === 'cancel-confirmed') {
    return {
      runId: run.id,
      mode: 'confirmed',
      localStopped: true,
      externalConfirmedStopped: true,
      gpuReleaseConfirmed: false,
      providerSpendStoppedConfirmed: true,
      autoRetryPermitted: false,
      lateArtifactIds: [],
      explanation:
        'Simulated runtime acknowledged stop request (cancel-confirmed). Hardware VRAM release remains unverified in frontend-only mode.',
    };
  }

  return {
    runId: run.id,
    mode: 'none',
    localStopped: run.status !== 'running' && run.status !== 'queued',
    externalConfirmedStopped: false,
    gpuReleaseConfirmed: false,
    providerSpendStoppedConfirmed: false,
    autoRetryPermitted: false,
    lateArtifactIds: [],
    explanation: 'No cancellation sequence active for this run.',
  };
}

export function prepareRetryPlan(
  previousRun: WorkflowRun,
  revision: WorkflowRevision,
  approvals: readonly ApprovalRecord[],
  contextSnapshotId: ID,
  ledger: BudgetLedger,
  policy: AgentRunPolicy,
  ctx: GraphValidationContext,
  existingCandidates: readonly CandidateArtifactRecord[],
): RetryPlanPreparationResult {
  const blockingReasons: string[] = [];

  if (previousRun.status === 'unknown-outcome' || previousRun.externalJobStatus === 'unknown') {
    blockingReasons.push(
      `Run ${previousRun.id} has an unknown external job outcome. Reconcile external job state before preparing a retry.`,
    );
  }
  if (previousRun.externalJobStatus === 'active') {
    blockingReasons.push(
      `External job "${previousRun.providerJobId ?? previousRun.id}" is still active; retrying now risks duplicate side effects.`,
    );
  }
  if (previousRun.workflowRevisionId !== revision.id) {
    blockingReasons.push(
      `Previous run ${previousRun.id} targeted revision ${previousRun.workflowRevisionId}, whereas active revision is ${revision.id}. Prepare a fresh plan instead.`,
    );
  }

  // Check execution approval remains valid (Gate 2)
  const appCheck = evaluateApprovalScope(approvals, 'execution', {
    workspaceId: revision.workspaceId,
    projectId: revision.projectId,
    subjectId: previousRun.planId,
    subjectRevisionId: revision.id,
    contextSnapshotId,
    policyRevisionId: policy.revisionId,
  });
  if (!appCheck.authorized) {
    blockingReasons.push(`Execution authorization invalid for retry: ${appCheck.reason}`);
  }

  const planRes = prepareExecutionPlan(
    revision,
    { kind: 'entire-workflow' },
    contextSnapshotId,
    ledger,
    policy,
    ctx,
    new Set(),
    `plan-retry-${previousRun.id}`,
  );
  if (!planRes.ok) {
    blockingReasons.push(...planRes.blockingReasons);
  }

  if (blockingReasons.length > 0 || !planRes.plan) {
    return { ok: false, blockingReasons };
  }

  const priorCount = existingCandidates.filter((c) => c.context.runId === previousRun.id).length;
  const idempotencyKey = `idem-retry-${previousRun.id}-prevcands-${priorCount}`;

  return {
    ok: true,
    blockingReasons: [],
    retryPlan: {
      ...planRes.plan,
      idempotencyKey,
    },
    newRunSeed: {
      parentRunId: previousRun.id,
      idempotencyKey,
    },
  };
}
