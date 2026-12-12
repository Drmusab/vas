// Pure TypeScript Agent Registry & Dynamic Council Engines for VAS AI System V20.
// Strictly stateless, deterministic, and independent of Svelte UI components.

import type {
  AgentDefinition,
  AgentDependencyHealth,
  AgentQuarantineRecord,
  AgentReleaseStatus,
  AgentRevision,
  AgentRunPolicy,
  BudgetAvailabilitySummary,
  CapabilityRevision,
  CouncilSelectionResult,
  CouncilSession,
  RevisionRef,
  TaskComplexityAssessmentInput,
} from './domain.ts';

export interface AgentRevisionValidationResult {
  valid: boolean;
  reasons: readonly string[];
}

export interface AgentDependencyResolution {
  health: AgentDependencyHealth;
  missingCapabilityRefs: readonly RevisionRef[];
  quarantinedCapabilityRefs: readonly RevisionRef[];
  unverifiedPrototypeRefs: readonly RevisionRef[];
  reasons: readonly string[];
}

export interface AgentEligibilityResult {
  eligible: boolean;
  dependencyHealth: AgentDependencyHealth;
  reasons: readonly string[];
}

export interface DelegationValidationRequest {
  callerAllowedOperations: readonly string[];
  workspaceAllowedOperations: readonly string[];
  taskAllowedOperations: readonly string[];
  receivingAgentAllowedOperations: readonly string[];
  grantAllowedOperations: readonly string[];
  requestedOperationIds: readonly string[];
  callerWorkspaceId: string;
  targetWorkspaceId: string;
  currentDelegationDepth: number;
  currentActiveAgents: number;
  runPolicy: AgentRunPolicy;
  receivingAgentEligibility: AgentEligibilityResult;
}

export interface DelegationValidationResult {
  allowed: boolean;
  reasons: readonly string[];
}

export function validateAgentRevision(
  revision: AgentRevision,
  existingRevisions: readonly AgentRevision[],
): AgentRevisionValidationResult {
  const reasons: string[] = [];

  if (!revision.id.trim() || !revision.agentId.trim() || !revision.version.trim()) {
    reasons.push('Agent revision requires non-empty id, agentId, and version.');
  }
  if (!revision.mission.trim() || !revision.role.trim()) {
    reasons.push('Agent revision requires explicit role and mission declarations.');
  }

  const sameIdExisting = existingRevisions.find((item) => item.id === revision.id);
  if (sameIdExisting && sameIdExisting.releaseStatus === 'released') {
    const mutated =
      sameIdExisting.mission !== revision.mission ||
      sameIdExisting.instructionRevisionRef.revisionId !==
        revision.instructionRevisionRef.revisionId ||
      sameIdExisting.permissionPolicyRef.revisionId !== revision.permissionPolicyRef.revisionId ||
      sameIdExisting.modelPolicyRef.revisionId !== revision.modelPolicyRef.revisionId;
    if (mutated) {
      reasons.push(
        `Released agent revision ${revision.id} (${revision.version}) is immutable; create a new draft revision instead of overwriting released content.`,
      );
    }
  }

  if (revision.parentRevisionId) {
    const parent = existingRevisions.find((item) => item.id === revision.parentRevisionId);
    if (!parent) {
      reasons.push(`Parent revision ${revision.parentRevisionId} does not exist in registry.`);
    } else if (parent.agentId !== revision.agentId) {
      reasons.push('Parent revision belongs to a different agent identity.');
    }
  }

  if (
    revision.executionBacking === 'deterministic-validator' &&
    revision.defaultWriteAuthority !== 'none'
  ) {
    reasons.push('Deterministic validators cannot hold autonomous write authority.');
  }

  return {
    valid: reasons.length === 0,
    reasons,
  };
}

export function createDraftAgentRevision(
  baseRevision: AgentRevision,
  draftMeta: {
    newRevisionId: string;
    newVersion: string;
    mission?: string;
    instructionRevisionRef?: RevisionRef;
    skillRefs?: readonly RevisionRef[];
    permissionPolicyRef?: RevisionRef;
    changeSummary: string;
    createdAt: string;
  },
): AgentRevision {
  return {
    ...baseRevision,
    id: draftMeta.newRevisionId,
    parentRevisionId: baseRevision.id,
    version: draftMeta.newVersion,
    mission: draftMeta.mission ?? baseRevision.mission,
    instructionRevisionRef: draftMeta.instructionRevisionRef ?? baseRevision.instructionRevisionRef,
    skillRefs: draftMeta.skillRefs ?? baseRevision.skillRefs,
    permissionPolicyRef: draftMeta.permissionPolicyRef ?? baseRevision.permissionPolicyRef,
    releaseStatus: 'draft',
    changeSummary: draftMeta.changeSummary,
    createdAt: draftMeta.createdAt,
  };
}

export function resolveAgentDependencies(
  revision: AgentRevision,
  capabilityRevisions: readonly CapabilityRevision[],
  quarantines: readonly AgentQuarantineRecord[],
): AgentDependencyResolution {
  const missingCapabilityRefs: RevisionRef[] = [];
  const quarantinedCapabilityRefs: RevisionRef[] = [];
  const unverifiedPrototypeRefs: RevisionRef[] = [];
  const reasons: string[] = [];

  const allRefs = [...revision.skillRefs, ...revision.toolRefs];
  for (const capRef of allRefs) {
    const match = capabilityRevisions.find(
      (cap) => cap.capabilityId === capRef.entityId && cap.id === capRef.revisionId,
    );
    if (!match || match.lifecycle === 'disabled') {
      missingCapabilityRefs.push(capRef);
      reasons.push(
        `Capability ${capRef.entityId}@${capRef.revisionId} is missing or disabled in registry.`,
      );
      continue;
    }

    const activeQuarantine = quarantines.some(
      (q) =>
        q.active &&
        q.targetKind === 'capability-revision' &&
        q.affectedRef.entityId === capRef.entityId &&
        q.affectedRef.revisionId === capRef.revisionId,
    );
    if (match.lifecycle === 'quarantined' || activeQuarantine) {
      quarantinedCapabilityRefs.push(capRef);
      reasons.push(`Capability ${capRef.entityId}@${capRef.revisionId} is currently quarantined.`);
      continue;
    }

    if (match.lifecycle === 'prototype' || match.lifecycle === 'draft') {
      unverifiedPrototypeRefs.push(capRef);
      reasons.push(
        `Capability ${capRef.entityId}@${capRef.revisionId} is ${match.lifecycle} (not certified for released runs).`,
      );
    }

    for (const transitiveDep of match.dependencyRefs) {
      const depMatch = capabilityRevisions.find(
        (cap) => cap.capabilityId === transitiveDep.entityId && cap.id === transitiveDep.revisionId,
      );
      if (!depMatch || depMatch.lifecycle === 'disabled') {
        missingCapabilityRefs.push(transitiveDep);
        reasons.push(
          `Transitive dependency ${transitiveDep.entityId}@${transitiveDep.revisionId} required by ${match.capabilityId} is missing or disabled.`,
        );
      }
    }
  }

  let health: AgentDependencyHealth = 'healthy';
  if (missingCapabilityRefs.length > 0) {
    health = 'missing-dependency';
  } else if (quarantinedCapabilityRefs.length > 0) {
    health = 'quarantined-dependency';
  } else if (unverifiedPrototypeRefs.length > 0) {
    health = 'unverified';
  }

  return {
    health,
    missingCapabilityRefs,
    quarantinedCapabilityRefs,
    unverifiedPrototypeRefs,
    reasons,
  };
}

export function evaluateAgentEligibility(
  agent: AgentDefinition,
  revision: AgentRevision,
  workspaceId: string,
  capabilityRevisions: readonly CapabilityRevision[],
  quarantines: readonly AgentQuarantineRecord[],
): AgentEligibilityResult {
  const reasons: string[] = [];
  const deps = resolveAgentDependencies(revision, capabilityRevisions, quarantines);

  if (agent.id !== revision.agentId) {
    reasons.push('Agent revision does not belong to the selected agent definition.');
  }

  const agentQuarantined = quarantines.some(
    (q) =>
      q.active &&
      q.targetKind === 'agent-revision' &&
      q.affectedRef.entityId === agent.id &&
      q.affectedRef.revisionId === revision.id,
  );
  const blockedStatuses: readonly AgentReleaseStatus[] = [
    'draft',
    'prototype',
    'under-review',
    'disabled',
    'quarantined',
    'deprecated',
  ];

  if (agentQuarantined || revision.releaseStatus === 'quarantined') {
    reasons.push(`Agent ${agent.id} (${revision.version}) is quarantined from ordinary runs.`);
  } else if (blockedStatuses.includes(revision.releaseStatus)) {
    reasons.push(
      `Agent ${agent.id} (${revision.version}) has status "${revision.releaseStatus}"; only "released" revisions can enter ordinary runs.`,
    );
  }

  if (
    !agent.allowedWorkspaceIds.includes(workspaceId) ||
    !revision.allowedWorkspaceIds.includes(workspaceId)
  ) {
    reasons.push(`Agent ${agent.id} is not authorized for workspace "${workspaceId}".`);
  }

  if (deps.health === 'missing-dependency' || deps.health === 'quarantined-dependency') {
    reasons.push(...deps.reasons);
  } else if (deps.health === 'unverified') {
    reasons.push(
      ...deps.reasons,
      'Unverified prototype capabilities block ordinary agent eligibility until certified.',
    );
  }

  return {
    eligible: reasons.length === 0,
    dependencyHealth: deps.health,
    reasons:
      reasons.length > 0
        ? reasons
        : [
            `Agent ${agent.id} (${revision.version}) passed release, workspace, and dependency gates.`,
          ],
  };
}

export function assessTaskComplexity(
  input: TaskComplexityAssessmentInput,
): CouncilSelectionResult['complexityTier'] {
  if (input.unresolvedPolicyConflict) {
    return 'human-only';
  }
  if (
    input.deterministicValidatorAvailable &&
    input.requiredCapabilityCount <= 1 &&
    !input.requiresIndependentCritique &&
    !input.crossDomainCoordination
  ) {
    return 'deterministic';
  }
  if (
    !input.requiresIndependentCritique &&
    !input.crossDomainCoordination &&
    input.requiredCapabilityCount <= 2 &&
    (input.riskLevel === 'low' || input.riskLevel === 'moderate')
  ) {
    return 'single-specialist';
  }
  if (!input.crossDomainCoordination && input.requiredCapabilityCount <= 3) {
    return 'bounded-review';
  }
  return 'multi-role';
}

/**
 * Implements Section 12.1 Council Selection Policy preference order:
 * Deterministic function -> Single agent -> Producer-Critic -> Specialized council -> Human escalation.
 */
export function selectCouncilPattern(input: TaskComplexityAssessmentInput): CouncilSelectionResult {
  const tier = assessTaskComplexity(input);

  if (tier === 'human-only') {
    return {
      recommendedMode: 'escalation',
      complexityTier: tier,
      maxRecommendedAgents: 0,
      sameModelAcrossRoles: true,
      reasons: ['Unresolved policy conflict requires immediate human escalation before execution.'],
    };
  }

  if (tier === 'deterministic') {
    return {
      recommendedMode: 'deterministic-pipeline',
      complexityTier: tier,
      maxRecommendedAgents: 0,
      sameModelAcrossRoles: true,
      reasons: [
        'Deterministic validator satisfies contract checks reliably without invoking an LLM-backed agent.',
      ],
    };
  }

  if (
    input.availableBudgetMicrosUsd < input.minSingleAgentCostMicrosUsd ||
    input.maxLatencyMs < 800
  ) {
    return {
      recommendedMode: 'escalation',
      complexityTier: 'human-only',
      maxRecommendedAgents: 0,
      sameModelAcrossRoles: true,
      reasons: [
        'Available budget or latency ceiling is insufficient for even a single-agent invocation; escalating to human review.',
      ],
    };
  }

  if (tier === 'single-specialist') {
    return {
      recommendedMode: 'single-agent',
      complexityTier: tier,
      maxRecommendedAgents: 1,
      sameModelAcrossRoles: true,
      reasons: [
        'Single specialist satisfies required capabilities within risk envelope; multi-agent coordination overhead avoided.',
      ],
    };
  }

  if (input.availableBudgetMicrosUsd < input.minCouncilCostMicrosUsd || input.maxLatencyMs < 2500) {
    if (input.riskLevel === 'critical' || input.riskLevel === 'high') {
      return {
        recommendedMode: 'escalation',
        complexityTier: 'human-only',
        maxRecommendedAgents: 0,
        sameModelAcrossRoles: true,
        reasons: [
          'High-risk task requires independent critique, but budget/latency cannot cover Producer–Critic review; escalating to human.',
        ],
      };
    }
    return {
      recommendedMode: 'single-agent',
      complexityTier: 'single-specialist',
      maxRecommendedAgents: 1,
      sameModelAcrossRoles: true,
      reasons: [
        'Budget/latency ceiling constrains multi-agent council; bounded to single specialist with human review gate.',
      ],
    };
  }

  if (tier === 'bounded-review') {
    return {
      recommendedMode: 'producer-critic',
      complexityTier: tier,
      maxRecommendedAgents: 2,
      sameModelAcrossRoles: true,
      reasons: [
        'Independent critique justified by task risk or quality gate; bounded 2-role Producer–Critic council selected.',
      ],
    };
  }

  return {
    recommendedMode: 'supervisor',
    complexityTier: 'multi-role',
    maxRecommendedAgents: 4,
    sameModelAcrossRoles: input.riskLevel !== 'critical',
    reasons: [
      'Cross-domain coordination across 3+ specialized capabilities justifies a bounded Supervisor council.',
    ],
  };
}

export function validateDelegation(
  request: DelegationValidationRequest,
): DelegationValidationResult {
  const reasons: string[] = [];

  if (request.callerWorkspaceId !== request.targetWorkspaceId) {
    reasons.push(
      `Cross-workspace delegation denied (${request.callerWorkspaceId} -> ${request.targetWorkspaceId}).`,
    );
  }
  if (request.currentDelegationDepth > request.runPolicy.maxDelegationDepth) {
    reasons.push(
      `Delegation depth ${request.currentDelegationDepth} exceeds policy maximum (${request.runPolicy.maxDelegationDepth}).`,
    );
  }
  if (request.currentActiveAgents > request.runPolicy.maxActiveAgents) {
    reasons.push(
      `Active council agent count ${request.currentActiveAgents} exceeds policy maximum (${request.runPolicy.maxActiveAgents}).`,
    );
  }
  if (!request.receivingAgentEligibility.eligible) {
    reasons.push(...request.receivingAgentEligibility.reasons);
  }

  for (const opId of request.requestedOperationIds) {
    if (!request.callerAllowedOperations.includes(opId)) {
      reasons.push(`Delegated operation "${opId}" exceeds originating caller authority.`);
    }
    if (!request.workspaceAllowedOperations.includes(opId)) {
      reasons.push(`Delegated operation "${opId}" is not permitted by workspace policy.`);
    }
    if (!request.taskAllowedOperations.includes(opId)) {
      reasons.push(`Delegated operation "${opId}" exceeds task authority envelope.`);
    }
    if (!request.receivingAgentAllowedOperations.includes(opId)) {
      reasons.push(`Receiving agent policy does not permit delegated operation "${opId}".`);
    }
    if (!request.grantAllowedOperations.includes(opId)) {
      reasons.push(`Delegated operation "${opId}" is absent from the scoped delegation grant.`);
    }
  }

  return {
    allowed: reasons.length === 0,
    reasons:
      reasons.length > 0
        ? reasons
        : [
            'Delegation verified within caller, workspace, task, agent, and grant authority envelopes.',
          ],
  };
}

export function evaluateCouncilStopConditions(
  session: CouncilSession,
  policy: AgentRunPolicy,
  budgetSummary: BudgetAvailabilitySummary,
): { shouldTerminate: boolean; reasons: readonly string[] } {
  const reasons: string[] = [];

  if (
    session.reviewRoundsCompleted >=
    Math.min(session.maxReviewRounds, policy.maxCouncilReviewRounds)
  ) {
    reasons.push(
      `Maximum council review rounds reached (${session.reviewRoundsCompleted}/${Math.min(session.maxReviewRounds, policy.maxCouncilReviewRounds)}).`,
    );
  }
  if (session.participants.length > policy.maxActiveAgents) {
    reasons.push(
      `Council participant count (${session.participants.length}) exceeds maxActiveAgents (${policy.maxActiveAgents}).`,
    );
  }
  if (session.participants.some((p) => p.delegationDepth > policy.maxDelegationDepth)) {
    reasons.push(
      `Council delegation depth exceeds maxDelegationDepth (${policy.maxDelegationDepth}).`,
    );
  }
  if (budgetSummary.exhausted && policy.stopOnBudgetExhaustion) {
    reasons.push('Council budget exhausted; hard stop enforced.');
  }

  return {
    shouldTerminate: reasons.length > 0,
    reasons,
  };
}
