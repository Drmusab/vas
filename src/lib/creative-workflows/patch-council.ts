// Pure TypeScript Typed Graph Patch, Creative Council Governance & Budget Governor Services.
// Enforces Deterministic Shell — Bounded Agentic Core (Sections 21–25).

import type {
  AgentFinding,
  AgentRunPolicy,
  ApprovalRecord,
  BudgetLedger,
  CouncilProposal,
  CouncilSession,
  CouncilSpecialistDescriptor,
  GraphEdge,
  GraphFinding,
  GraphNode,
  GraphPatchOperation,
  ID,
  WorkflowRevision,
} from './domain.ts';
import {
  compareWorkflowRevisions,
  resolveDependencyClosure,
  validateGraph,
  type GraphValidationContext,
  type WorkflowRevisionDiff,
} from './graph-validation.ts';

export interface GraphPatchPreviewResult {
  proposalId: ID;
  staleAgainstCurrent: boolean;
  operationErrors: readonly string[];
  cleanedOrphanEdgeIds: readonly ID[];
  draftRevision: WorkflowRevision;
  diff: WorkflowRevisionDiff;
  affectedDownstreamNodeIds: readonly ID[];
  validationFindings: readonly GraphFinding[];
  blockingFindings: readonly GraphFinding[];
  validToApprove: boolean;
}

export interface ApplyGraphPatchResult {
  ok: boolean;
  status: 'applied' | 'stale' | 'rejected-validation' | 'missing-approval';
  reason?: string;
  committedRevision?: WorkflowRevision;
  findings: readonly GraphFinding[];
}

export interface AgentPolicyEvaluation {
  permitted: boolean;
  authorityViolations: readonly string[];
  effectiveBlockingFindings: readonly AgentFinding[];
  advisoryOnlyFindings: readonly AgentFinding[];
}

export interface BudgetDelta {
  llmInputTokens?: number;
  llmOutputTokens?: number;
  modelCalls?: number;
  toolCalls?: number;
  councilReviewRounds?: number;
  generationAttempts?: number;
  reasoningDurationMs?: number;
  mediaProcessingDurationMs?: number;
  estimatedProviderSpendUsd?: number;
}

export interface BudgetReservationResult {
  allowed: boolean;
  exhaustedDimension?: string;
  reason?: string;
  projectedLedger: BudgetLedger;
}

function applyOperationsToDraft(
  base: WorkflowRevision,
  operations: readonly GraphPatchOperation[],
  nextRevisionId: ID,
  timestamp: string,
): {
  draft: WorkflowRevision;
  operationErrors: string[];
  cleanedOrphanEdgeIds: ID[];
} {
  let nodes: GraphNode[] = base.nodes.map((n) => ({
    ...n,
    parameters: [...n.parameters],
    contextRefs: [...n.contextRefs],
  }));
  let edges: GraphEdge[] = base.edges.map((e) => ({
    ...e,
    source: { ...e.source },
    target: { ...e.target },
  }));
  const operationErrors: string[] = [];
  const cleanedOrphanEdgeIds: ID[] = [];

  for (const op of operations) {
    if (op.op === 'add-node') {
      if (nodes.some((n) => n.id === op.node.id)) {
        operationErrors.push(`Cannot add duplicate node ID "${op.node.id}".`);
      } else {
        nodes = [
          ...nodes,
          {
            ...op.node,
            parameters: [...op.node.parameters],
            contextRefs: [...op.node.contextRefs],
          },
        ];
      }
    } else if (op.op === 'remove-node') {
      if (!nodes.some((n) => n.id === op.nodeId)) {
        operationErrors.push(`Cannot remove non-existent node "${op.nodeId}".`);
      } else {
        nodes = nodes.filter((n) => n.id !== op.nodeId);
        const orphanEdges = edges.filter(
          (e) => e.source.nodeId === op.nodeId || e.target.nodeId === op.nodeId,
        );
        for (const oe of orphanEdges) cleanedOrphanEdgeIds.push(oe.id);
        edges = edges.filter((e) => e.source.nodeId !== op.nodeId && e.target.nodeId !== op.nodeId);
      }
    } else if (op.op === 'set-parameter') {
      const idx = nodes.findIndex((n) => n.id === op.nodeId);
      if (idx === -1) {
        operationErrors.push(`Cannot set parameter on missing node "${op.nodeId}".`);
      } else {
        const target = nodes[idx];
        const nextParams = target.parameters.some((p) => p.key === op.parameter.key)
          ? target.parameters.map((p) => (p.key === op.parameter.key ? op.parameter : p))
          : [...target.parameters, op.parameter];
        nodes = nodes.map((n, i) => (i === idx ? { ...n, parameters: nextParams } : n));
      }
    } else if (op.op === 'set-node-enabled') {
      const idx = nodes.findIndex((n) => n.id === op.nodeId);
      if (idx === -1) {
        operationErrors.push(`Cannot toggle enabled state on missing node "${op.nodeId}".`);
      } else {
        nodes = nodes.map((n, i) => (i === idx ? { ...n, enabled: op.enabled } : n));
      }
    } else if (op.op === 'connect-edge') {
      if (edges.some((e) => e.id === op.edge.id)) {
        operationErrors.push(`Cannot add duplicate edge ID "${op.edge.id}".`);
      } else {
        edges = [
          ...edges,
          { ...op.edge, source: { ...op.edge.source }, target: { ...op.edge.target } },
        ];
      }
    } else if (op.op === 'disconnect-edge') {
      if (!edges.some((e) => e.id === op.edgeId)) {
        operationErrors.push(`Cannot disconnect missing edge "${op.edgeId}".`);
      } else {
        edges = edges.filter((e) => e.id !== op.edgeId);
      }
    }
  }

  return {
    draft: {
      ...base,
      id: nextRevisionId,
      parentRevisionId: base.id,
      nodes,
      edges,
      createdAt: timestamp,
      published: false,
    },
    operationErrors,
    cleanedOrphanEdgeIds,
  };
}

export function previewGraphPatch(
  proposal: CouncilProposal,
  currentRevision: WorkflowRevision,
  ctx: GraphValidationContext,
  timestamp = '2026-11-28T09:00:00Z',
): GraphPatchPreviewResult {
  const staleAgainstCurrent = proposal.baseWorkflowRevisionId !== currentRevision.id;
  const nextRevisionId = `${currentRevision.workflowId}-rev-patch-${proposal.id}`;
  const { draft, operationErrors, cleanedOrphanEdgeIds } = applyOperationsToDraft(
    currentRevision,
    proposal.graphPatch,
    nextRevisionId,
    timestamp,
  );
  const diff = compareWorkflowRevisions(currentRevision, draft);
  const { findings } = validateGraph(draft, ctx);
  const blockingFindings = findings.filter((f) => f.severity === 'blocking');

  const touchedSeeds = new Set<ID>([...diff.addedNodeIds, ...diff.modifiedNodeIds]);
  const closure = resolveDependencyClosure(
    draft,
    { kind: 'stale-branch' },
    ctx.definitions,
    touchedSeeds,
    ctx.temporalBindings ?? [],
  );

  return {
    proposalId: proposal.id,
    staleAgainstCurrent,
    operationErrors,
    cleanedOrphanEdgeIds,
    draftRevision: draft,
    diff,
    affectedDownstreamNodeIds: closure.downstreamNodeIds,
    validationFindings: findings,
    blockingFindings,
    validToApprove:
      !staleAgainstCurrent && operationErrors.length === 0 && blockingFindings.length === 0,
  };
}

export function validateGraphPatch(
  proposal: CouncilProposal,
  currentRevision: WorkflowRevision,
  ctx: GraphValidationContext,
): {
  valid: boolean;
  stale: boolean;
  findings: readonly GraphFinding[];
  operationErrors: readonly string[];
} {
  const preview = previewGraphPatch(proposal, currentRevision, ctx);
  const extraFindings: GraphFinding[] = preview.operationErrors.map((msg, idx) => ({
    id: `fnd-patch-op-${proposal.id}-${idx}`,
    code: 'PATCH_OPERATION_INVALID',
    category: 'structure',
    severity: 'blocking',
    message: msg,
    constraint: 'Every GraphPatchOperation must resolve cleanly against the base revision.',
    nodeIds: [],
    edgeIds: [],
    relatedRefs: [],
  }));
  if (preview.staleAgainstCurrent) {
    extraFindings.push({
      id: `fnd-patch-stale-${proposal.id}`,
      code: 'PATCH_BASE_REVISION_STALE',
      category: 'approval',
      severity: 'blocking',
      message: `Proposal "${proposal.title}" targets revision ${proposal.baseWorkflowRevisionId}, which is stale against current revision ${currentRevision.id}.`,
      constraint: 'Outdated proposals become stale and cannot overwrite newer graph edits.',
      nodeIds: [],
      edgeIds: [],
      relatedRefs: [],
    });
  }
  const allFindings = [...extraFindings, ...preview.validationFindings];
  return {
    valid: preview.validToApprove,
    stale: preview.staleAgainstCurrent,
    findings: allFindings,
    operationErrors: preview.operationErrors,
  };
}

export function applyGraphPatch(
  proposal: CouncilProposal,
  currentRevision: WorkflowRevision,
  approval: ApprovalRecord | undefined,
  ctx: GraphValidationContext,
  nextRevisionId = `${currentRevision.workflowId}-rev-${Date.now()}`,
  timestamp = '2026-11-28T09:05:00Z',
): ApplyGraphPatchResult {
  if (proposal.baseWorkflowRevisionId !== currentRevision.id || proposal.status === 'stale') {
    return {
      ok: false,
      status: 'stale',
      reason: `Proposal base revision (${proposal.baseWorkflowRevisionId}) no longer matches current revision (${currentRevision.id}).`,
      findings: [],
    };
  }

  if (
    !approval ||
    approval.kind !== 'graph-patch' ||
    approval.decision !== 'approved' ||
    approval.subjectId !== proposal.id ||
    approval.subjectRevisionId !== currentRevision.id ||
    approval.workspaceId !== currentRevision.workspaceId ||
    approval.projectId !== currentRevision.projectId
  ) {
    return {
      ok: false,
      status: 'missing-approval',
      reason:
        'Explicit Gate 1 (graph-patch) human approval scoped to this proposal and base revision is required.',
      findings: [],
    };
  }

  const { draft, operationErrors } = applyOperationsToDraft(
    currentRevision,
    proposal.graphPatch,
    nextRevisionId,
    timestamp,
  );
  if (operationErrors.length > 0) {
    return {
      ok: false,
      status: 'rejected-validation',
      reason: operationErrors.join(' '),
      findings: [],
    };
  }

  const revalidated = validateGraph(draft, ctx);
  if (revalidated.summary.blockingCount > 0) {
    return {
      ok: false,
      status: 'rejected-validation',
      reason: `Resulting graph failed deterministic validation (${revalidated.summary.blockingCount} blocking finding(s)). Original graph preserved.`,
      findings: revalidated.findings,
    };
  }

  return {
    ok: true,
    status: 'applied',
    committedRevision: {
      ...draft,
      summary: `Applied Council patch "${proposal.title}" (${proposal.graphPatch.length} op(s))`,
    },
    findings: revalidated.findings,
  };
}

export function evaluateAgentPolicy(
  session: CouncilSession,
  policy: AgentRunPolicy,
  specialists: readonly CouncilSpecialistDescriptor[],
  requestedTools: readonly ID[],
  requestedDelegationDepth: number,
  findings: readonly AgentFinding[],
): AgentPolicyEvaluation {
  const violations: string[] = [];

  // Count active non-deterministic specialists
  const activeNonControllerCount = session.activeSpecialistIds.filter((id) => {
    const sp = specialists.find((s) => s.id === id);
    return sp ? !sp.deterministicController : true;
  }).length;

  if (activeNonControllerCount > policy.maxConcurrentSpecialists) {
    violations.push(
      `Active specialist count (${activeNonControllerCount}) exceeds maxConcurrentSpecialists (${policy.maxConcurrentSpecialists}).`,
    );
  }

  if (session.reviewRoundsCompleted > policy.maxCouncilReviewRounds) {
    violations.push(
      `Council review rounds (${session.reviewRoundsCompleted}) exceed maxCouncilReviewRounds (${policy.maxCouncilReviewRounds}).`,
    );
  }

  if (requestedDelegationDepth > policy.maxDelegationDepth) {
    violations.push(
      `Requested delegation depth (${requestedDelegationDepth}) exceeds maxDelegationDepth (${policy.maxDelegationDepth}); recursive agent spawning is prohibited.`,
    );
  }

  for (const toolId of requestedTools) {
    if (!policy.allowedToolIds.includes(toolId)) {
      violations.push(`Unauthorized tool "${toolId}" is not in policy allowlist.`);
    }
  }

  // Findings rule (Section 22): Only deterministic validation or policy establishes formal execution blockers.
  // Simulated agent assessments are advisory until backed by policy or owner decision.
  const effectiveBlockingFindings = findings.filter(
    (f) => f.severity === 'blocking' && f.basis === 'deterministic-validation',
  );
  const advisoryOnlyFindings = findings.filter(
    (f) => !(f.severity === 'blocking' && f.basis === 'deterministic-validation'),
  );

  return {
    permitted: violations.length === 0,
    authorityViolations: violations,
    effectiveBlockingFindings,
    advisoryOnlyFindings,
  };
}

export function reserveMockBudget(
  ledger: BudgetLedger,
  policy: AgentRunPolicy,
  delta: BudgetDelta,
): BudgetReservationResult {
  const projected: BudgetLedger = {
    ...ledger,
    llmInputTokens: ledger.llmInputTokens + (delta.llmInputTokens ?? 0),
    llmOutputTokens: ledger.llmOutputTokens + (delta.llmOutputTokens ?? 0),
    modelCalls: ledger.modelCalls + (delta.modelCalls ?? 0),
    toolCalls: ledger.toolCalls + (delta.toolCalls ?? 0),
    councilReviewRounds: ledger.councilReviewRounds + (delta.councilReviewRounds ?? 0),
    generationAttempts: ledger.generationAttempts + (delta.generationAttempts ?? 0),
    reasoningDurationMs: ledger.reasoningDurationMs + (delta.reasoningDurationMs ?? 0),
    mediaProcessingDurationMs:
      ledger.mediaProcessingDurationMs + (delta.mediaProcessingDurationMs ?? 0),
    estimatedProviderSpendUsd: Number(
      (ledger.estimatedProviderSpendUsd + (delta.estimatedProviderSpendUsd ?? 0)).toFixed(4),
    ),
  };

  const totalTokens = projected.llmInputTokens + projected.llmOutputTokens;
  const totalWallMs = projected.reasoningDurationMs + projected.mediaProcessingDurationMs;

  let exhaustedDimension: string | undefined;
  let reason: string | undefined;

  if (projected.modelCalls > policy.maxModelCalls) {
    exhaustedDimension = 'maxModelCalls';
    reason = `Model calls (${projected.modelCalls}) exceed limit (${policy.maxModelCalls}).`;
  } else if (projected.toolCalls > policy.maxToolCalls) {
    exhaustedDimension = 'maxToolCalls';
    reason = `Tool calls (${projected.toolCalls}) exceed limit (${policy.maxToolCalls}).`;
  } else if (totalTokens > policy.maxTotalTokens) {
    exhaustedDimension = 'maxTotalTokens';
    reason = `Total LLM tokens (${totalTokens}) exceed limit (${policy.maxTotalTokens}).`;
  } else if (projected.councilReviewRounds > policy.maxCouncilReviewRounds) {
    exhaustedDimension = 'maxCouncilReviewRounds';
    reason = `Council review rounds (${projected.councilReviewRounds}) exceed limit (${policy.maxCouncilReviewRounds}).`;
  } else if (projected.generationAttempts > policy.maxGenerationAttempts) {
    exhaustedDimension = 'maxGenerationAttempts';
    reason = `Generation attempts (${projected.generationAttempts}) exceed limit (${policy.maxGenerationAttempts}).`;
  } else if (totalWallMs > policy.maxWallTimeMs) {
    exhaustedDimension = 'maxWallTimeMs';
    reason = `Simulated wall duration (${totalWallMs} ms) exceeds deadline (${policy.maxWallTimeMs} ms).`;
  } else if (
    policy.maxCostUsd !== undefined &&
    projected.estimatedProviderSpendUsd > policy.maxCostUsd
  ) {
    exhaustedDimension = 'maxCostUsd';
    reason = `Estimated spend ($${projected.estimatedProviderSpendUsd.toFixed(2)}) exceeds cap ($${policy.maxCostUsd.toFixed(2)}).`;
  }

  if (exhaustedDimension) {
    return {
      allowed: false,
      exhaustedDimension,
      reason,
      projectedLedger: {
        ...ledger,
        exhaustedDimension,
      },
    };
  }

  return {
    allowed: true,
    projectedLedger: projected,
  };
}

export function consumeMockBudget(
  ledger: BudgetLedger,
  policy: AgentRunPolicy,
  delta: BudgetDelta,
): { committed: boolean; ledger: BudgetLedger; exhaustedDimension?: string; reason?: string } {
  const res = reserveMockBudget(ledger, policy, delta);
  if (!res.allowed) {
    return {
      committed: false,
      ledger: res.projectedLedger,
      exhaustedDimension: res.exhaustedDimension,
      reason: res.reason,
    };
  }
  return {
    committed: true,
    ledger: {
      ...res.projectedLedger,
      revisionId: `rev-${Date.now()}`,
    },
  };
}
