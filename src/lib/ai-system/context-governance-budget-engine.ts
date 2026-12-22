// Pure TypeScript Context Firewall, Permission Gateway, Approval/Grant Replay Guard & Budget Governor Engines.
// Strictly stateless, deterministic, and independent of Svelte UI components.

import type {
  AgentRunPolicy,
  ApprovalReceipt,
  ApprovalRequest,
  BudgetAccount,
  BudgetAvailabilitySummary,
  BudgetReservation,
  ContextBudgetAllocation,
  ContextFirewallDecisionKind,
  ContextFirewallEvaluation,
  ContextItem,
  ContextPacket,
  ContextPolicy,
  ControlPlaneScopeMode,
  DomainCommandReceipt,
  DomainCommandRequest,
  ExecutionGrant,
  JsonValue,
  OperationContract,
  OperationSnapshot,
  PermissionEvaluationRequest,
  PermissionEvaluationResult,
  PermissionPolicy,
  RevisionRef,
  StopConditionEvaluation,
} from './domain.ts';

// ============================================================================
// 1. Context Assembly, Firewall & Trust Classification (Sections 19–20, 42.4)
// ============================================================================

export function filterAuthorizedContext(
  items: readonly ContextItem[],
  workspaceId: string,
  contextPolicy: ContextPolicy,
  scopeMode: ControlPlaneScopeMode = 'workspace-operational',
  projectId: string | null = null,
): {
  authorized: readonly ContextItem[];
  omittedCount: number;
  safeEvaluations: readonly ContextFirewallEvaluation[];
} {
  const authorized: ContextItem[] = [];
  const safeEvaluations: ContextFirewallEvaluation[] = [];
  let omittedCount = 0;

  for (const item of items) {
    // VAS Global configuration view must never grant access to workspace project data (Section 10.1)
    if (scopeMode === 'global-configuration') {
      omittedCount += 1;
      safeEvaluations.push({
        itemId: item.id,
        sourceModule: item.sourceModule,
        decision: 'excluded',
        trustClass: item.trustClass,
        treatedAsPrivilegedInstruction: false,
        safeReason:
          'Excluded: Global Configuration mode inspects control-plane definitions only and never exposes workspace operational data.',
        estimatedTokensIncluded: 0,
      });
      continue;
    }

    // Strict cross-workspace isolation without leaking unauthorized resource titles/excerpts (Section 20.2 / 42.4)
    if (item.workspaceId !== workspaceId) {
      omittedCount += 1;
      safeEvaluations.push({
        itemId: 'redacted-foreign-resource',
        sourceModule: 'restricted-scope',
        decision: 'blocked',
        trustClass: item.trustClass,
        treatedAsPrivilegedInstruction: false,
        safeReason: 'Blocked by workspace isolation policy (foreign workspace scope).',
        estimatedTokensIncluded: 0,
      });
      continue;
    }

    // Strict same-workspace cross-project isolation without leaking sibling project titles/IDs/excerpts
    if (projectId !== null && item.projectId !== null && item.projectId !== projectId) {
      omittedCount += 1;
      safeEvaluations.push({
        itemId: 'redacted-foreign-project-resource',
        sourceModule: 'restricted-scope',
        decision: 'blocked',
        trustClass: item.trustClass,
        treatedAsPrivilegedInstruction: false,
        safeReason: 'Blocked by project isolation policy (cross-project scope within workspace).',
        estimatedTokensIncluded: 0,
      });
      continue;
    }

    if (!contextPolicy.allowedSourceModules.includes(item.sourceModule)) {
      omittedCount += 1;
      safeEvaluations.push({
        itemId: item.id,
        sourceModule: item.sourceModule,
        decision: 'excluded',
        trustClass: item.trustClass,
        treatedAsPrivilegedInstruction: false,
        safeReason: `Source module "${item.sourceModule}" is outside context policy "${contextPolicy.name}".`,
        estimatedTokensIncluded: 0,
      });
      continue;
    }

    if (!contextPolicy.allowedTrustClasses.includes(item.trustClass)) {
      omittedCount += 1;
      safeEvaluations.push({
        itemId: item.id,
        sourceModule: item.sourceModule,
        decision: 'blocked',
        trustClass: item.trustClass,
        treatedAsPrivilegedInstruction: false,
        safeReason: `Trust class "${item.trustClass}" is disallowed by context policy.`,
        estimatedTokensIncluded: 0,
      });
      continue;
    }

    authorized.push(item);
  }

  return {
    authorized,
    omittedCount,
    safeEvaluations,
  };
}

export function validateContextRevisions(items: readonly ContextItem[]): {
  validItems: readonly ContextItem[];
  rejectedEvaluations: readonly ContextFirewallEvaluation[];
} {
  const validItems: ContextItem[] = [];
  const rejectedEvaluations: ContextFirewallEvaluation[] = [];

  for (const item of items) {
    if (item.knowledgeLifecycleState === 'stale' || item.knowledgeLifecycleState === 'revoked') {
      rejectedEvaluations.push({
        itemId: item.id,
        sourceModule: item.sourceModule,
        decision: 'stale-revision',
        trustClass: item.trustClass,
        treatedAsPrivilegedInstruction: false,
        safeReason: `Excluded: Learning V19 guidance ${item.sourceRef.entityId}@${item.sourceRef.revisionId} is marked "${item.knowledgeLifecycleState}".`,
        estimatedTokensIncluded: 0,
      });
      continue;
    }

    if (
      item.expectedLatestRevisionId &&
      item.expectedLatestRevisionId !== item.sourceRef.revisionId
    ) {
      rejectedEvaluations.push({
        itemId: item.id,
        sourceModule: item.sourceModule,
        decision: 'stale-revision',
        trustClass: item.trustClass,
        treatedAsPrivilegedInstruction: false,
        safeReason: `Stale project revision (${item.sourceRef.revisionId} != expected ${item.expectedLatestRevisionId}).`,
        estimatedTokensIncluded: 0,
      });
      continue;
    }

    validItems.push(item);
  }

  return { validItems, rejectedEvaluations };
}

export function evaluateContextTrust(
  item: ContextItem,
  targetProviderLocation: 'local' | 'cloud' | 'unknown',
  redactSensitiveFields: boolean,
): {
  decision: ContextFirewallDecisionKind;
  sanitizedItem: ContextItem | null;
  evaluation: ContextFirewallEvaluation;
} {
  // Restricted-local data cannot transfer to cloud or unknown providers
  if (item.dataClassification === 'restricted-local' && targetProviderLocation !== 'local') {
    return {
      decision: 'blocked',
      sanitizedItem: null,
      evaluation: {
        itemId: item.id,
        sourceModule: item.sourceModule,
        decision: 'blocked',
        trustClass: item.trustClass,
        treatedAsPrivilegedInstruction: false,
        safeReason: `Restricted-local context item cannot transfer to "${targetProviderLocation}" provider.`,
        estimatedTokensIncluded: 0,
      },
    };
  }

  const hasInjectionIndicators =
    (item.promptInjectionIndicators?.length ?? 0) > 0 ||
    item.trustClass === 'untrusted-external-content' ||
    item.trustClass === 'untrusted-tool-output' ||
    item.trustClass === 'unverified-agent-output';

  const needsRedaction =
    item.redactionApplied ||
    (redactSensitiveFields && item.dataClassification === 'sensitive-redacted');

  const excerpt =
    needsRedaction && item.authorizedExcerpt
      ? item.authorizedExcerpt.replace(/\[SECRET:[^\]]+\]/g, '[REDACTED]')
      : item.authorizedExcerpt;

  const sanitized: ContextItem = {
    ...item,
    authorizedExcerpt: excerpt,
    redactionApplied: needsRedaction,
  };

  const decision: ContextFirewallDecisionKind = needsRedaction
    ? 'included-with-redaction'
    : hasInjectionIndicators && (item.promptInjectionIndicators?.length ?? 0) > 0
      ? 'review-required'
      : 'included';

  return {
    decision,
    sanitizedItem: sanitized,
    evaluation: {
      itemId: item.id,
      sourceModule: item.sourceModule,
      decision,
      trustClass: item.trustClass,
      treatedAsPrivilegedInstruction: false,
      safeReason:
        hasInjectionIndicators && (item.promptInjectionIndicators?.length ?? 0) > 0
          ? 'Data-only sandboxed excerpt; embedded imperative text flagged as untrusted data and cannot expand Permission Gateway authority.'
          : needsRedaction
            ? 'Included with sensitive-field redaction applied before packet assembly.'
            : item.inclusionReason,
      estimatedTokensIncluded: item.estimatedTokens ?? 0,
    },
  };
}

export function applyContextBudget(
  items: readonly ContextItem[],
  budgetAllocation: ContextBudgetAllocation,
): {
  keptItems: readonly ContextItem[];
  budgetEvaluations: readonly ContextFirewallEvaluation[];
  totalEstimatedInputTokens: number;
} {
  const fixedOverhead =
    budgetAllocation.trustedInstructionsTokens +
    budgetAllocation.taskDescriptionTokens +
    budgetAllocation.selectedSkillInstructionsTokens +
    budgetAllocation.expectedToolOutputTokens;

  let runningTokens = fixedOverhead;
  const keptItems: ContextItem[] = [];
  const budgetEvaluations: ContextFirewallEvaluation[] = [];

  for (const item of items) {
    const itemTokens = item.estimatedTokens ?? 250;
    if (runningTokens + itemTokens > budgetAllocation.maxTaskInputBudgetTokens) {
      budgetEvaluations.push({
        itemId: item.id,
        sourceModule: item.sourceModule,
        decision: 'budget-limited',
        trustClass: item.trustClass,
        treatedAsPrivilegedInstruction: false,
        safeReason: `Omitted to preserve task-sized input budget (${budgetAllocation.maxTaskInputBudgetTokens.toLocaleString()} tok ceiling).`,
        estimatedTokensIncluded: 0,
      });
      continue;
    }
    runningTokens += itemTokens;
    keptItems.push(item);
  }

  return {
    keptItems,
    budgetEvaluations,
    totalEstimatedInputTokens: runningTokens,
  };
}

export function buildContextPacket(params: {
  packetId: string;
  workspaceId: string;
  projectId: string | null;
  taskRef: RevisionRef;
  agentRef: RevisionRef;
  candidateItems: readonly ContextItem[];
  contextPolicy: ContextPolicy;
  budgetAllocation: ContextBudgetAllocation;
  targetProviderLocation: 'local' | 'cloud' | 'unknown';
  scopeMode?: ControlPlaneScopeMode;
  createdAt: string;
}): ContextPacket {
  const authStep = filterAuthorizedContext(
    params.candidateItems,
    params.workspaceId,
    params.contextPolicy,
    params.scopeMode ?? 'workspace-operational',
    params.projectId,
  );
  const revStep = validateContextRevisions(authStep.authorized);

  const trustEvaluatedItems: ContextItem[] = [];
  const trustEvaluations: ContextFirewallEvaluation[] = [];

  for (const item of revStep.validItems) {
    const trust = evaluateContextTrust(
      item,
      params.targetProviderLocation,
      params.contextPolicy.redactSensitiveFields,
    );
    trustEvaluations.push(trust.evaluation);
    if (trust.sanitizedItem && trust.decision !== 'blocked') {
      trustEvaluatedItems.push(trust.sanitizedItem);
    }
  }

  const budgetStep = applyContextBudget(trustEvaluatedItems, params.budgetAllocation);
  const keptIds = new Set(budgetStep.keptItems.map((i) => i.id));
  const finalTrustEvaluations = trustEvaluations.filter(
    (ev) => ev.decision === 'blocked' || keptIds.has(ev.itemId),
  );

  const learningPacketRefs = budgetStep.keptItems
    .filter((i) => i.category === 'reviewed-knowledge')
    .map((i) => i.sourceRef);

  const omittedItemCount =
    authStep.omittedCount +
    revStep.rejectedEvaluations.length +
    trustEvaluations.filter((e) => e.decision === 'blocked').length +
    budgetStep.budgetEvaluations.length;

  return {
    id: params.packetId,
    workspaceId: params.workspaceId,
    projectId: params.projectId,
    taskRef: params.taskRef,
    agentRef: params.agentRef,
    items: budgetStep.keptItems,
    learningPacketRefs,
    contextPolicyRef: {
      entityId: params.contextPolicy.id,
      revisionId: params.contextPolicy.revisionId,
    },
    policyRevisionId: params.contextPolicy.revisionId,
    budgetAllocation: params.budgetAllocation,
    firewallEvaluations: [
      ...authStep.safeEvaluations,
      ...revStep.rejectedEvaluations,
      ...finalTrustEvaluations,
      ...budgetStep.budgetEvaluations,
    ],
    omittedItemCount,
    estimatedInputTokens:
      params.scopeMode === 'global-configuration' ? 0 : budgetStep.totalEstimatedInputTokens,
    reservedOutputTokens: params.budgetAllocation.reservedModelOutputTokens,
    createdAt: params.createdAt,
  };
}

// ============================================================================
// 2. Permission Policy, Snapshots, Approvals, Grants & Domain Gateway (Sections 22–24)
// ============================================================================

function stableSerialize(value: JsonValue): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableSerialize(v)).join(',')}]`;
  }
  const obj = value as { readonly [key: string]: JsonValue };
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableSerialize(obj[k])}`).join(',')}}`;
}

export function computeOperationFingerprint(input: {
  projectId?: string | null;
  idempotencyKey?: string;
  runId: string;
  workspaceId: string;
  requestingAgentRef: RevisionRef;
  operationContractRef: RevisionRef;
  targetOwner: string;
  targetResourceRef: RevisionRef;
  validatedParameters: JsonValue;
  providerRouteId: string | null;
  externalDestinationRefs: readonly string[];
  maxEstimatedCostMicrosUsd: number | null;
  policyRef: RevisionRef;
}): string {
  const canonical = stableSerialize({
    projectId: input.projectId ?? null,
    key: input.idempotencyKey ?? null,
    runId: input.runId,
    workspaceId: input.workspaceId,
    agent: `${input.requestingAgentRef.entityId}@${input.requestingAgentRef.revisionId}`,
    contract: `${input.operationContractRef.entityId}@${input.operationContractRef.revisionId}`,
    owner: input.targetOwner,
    resource: `${input.targetResourceRef.entityId}@${input.targetResourceRef.revisionId}`,
    params: input.validatedParameters,
    route: input.providerRouteId,
    destinations: [...input.externalDestinationRefs].sort(),
    maxCost: input.maxEstimatedCostMicrosUsd,
    policy: `${input.policyRef.entityId}@${input.policyRef.revisionId}`,
  });

  // Deterministic FNV-1a 32-bit hash formatted as mock fingerprint
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i += 1) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `fp-v20-${hash.toString(16).padStart(8, '0')}-${canonical.length}`;
}

/**
 * Evaluates default-deny, non-cumulative permissions across the 7 precedence layers (Section 22).
 * Explicit deny and safety prohibitions override allow AND override human approval.
 */
export function evaluatePermissionPolicy(
  request: PermissionEvaluationRequest,
  policy: PermissionPolicy,
  agentAllowedWorkspaceIds: readonly string[],
): PermissionEvaluationResult {
  // Fail closed on missing mandatory authorization fields
  if (
    !request.workspaceId.trim() ||
    !request.operationContractId.trim() ||
    !request.resourceId.trim() ||
    !request.expectedResourceRevisionId.trim()
  ) {
    return {
      effect: 'deny',
      matchedRuleId: null,
      precedenceLayerTriggered: 'default-deny',
      reasons: ['Missing mandatory authorization context; failing closed (default-deny).'],
    };
  }

  // Layer 1: System & mandatory safety prohibitions (cannot be overridden by human approval)
  if (policy.safetyProhibitions.includes(request.operationContractId)) {
    return {
      effect: 'deny',
      matchedRuleId: null,
      precedenceLayerTriggered: 'system-safety',
      reasons: [
        `Operation "${request.operationContractId}" is prohibited by system safety policy; human approval cannot override.`,
      ],
    };
  }

  // Layer 2: Workspace & agent scope isolation
  if (
    request.workspaceId !== request.targetWorkspaceId ||
    !agentAllowedWorkspaceIds.includes(request.workspaceId)
  ) {
    return {
      effect: 'deny',
      matchedRuleId: null,
      precedenceLayerTriggered: 'workspace-isolation',
      reasons: [
        `Workspace isolation boundary rejected access (${request.workspaceId} -> ${request.targetWorkspaceId}).`,
      ],
    };
  }

  // Layer 3: Resource revision integrity
  if (request.expectedResourceRevisionId !== request.actualResourceRevisionId) {
    return {
      effect: 'deny',
      matchedRuleId: null,
      precedenceLayerTriggered: 'revision-integrity',
      reasons: [
        `Resource revision drifted (expected ${request.expectedResourceRevisionId}, actual ${request.actualResourceRevisionId}).`,
      ],
    };
  }

  const nowMs = Date.parse(request.evaluatedAt);

  // Filter rules matching operation, exact non-cumulative authorityMode, workspace, resource, provider, and non-expired
  const matchingRules = policy.rules.filter((rule) => {
    if (rule.operationContractId !== request.operationContractId) return false;
    // Non-cumulative authority mode check: 'stage' does NOT imply 'observe' or 'execute-with-approval'
    if (rule.authorityMode !== request.requestedAuthorityMode) return false;
    if (rule.resourceKind !== request.resourceKind) return false;
    if (!rule.allowedWorkspaceIds.includes(request.workspaceId)) return false;
    if (!rule.allowedResourceIds.includes(request.resourceId)) return false;
    if (
      rule.allowedProviderIds.length > 0 &&
      (!request.providerId || !rule.allowedProviderIds.includes(request.providerId))
    ) {
      return false;
    }
    if (rule.expiresAt !== null && !(Date.parse(rule.expiresAt) > nowMs)) {
      return false;
    }
    return true;
  });

  // Explicit deny always overrides conflicting allow or require-approval
  const explicitDeny = matchingRules.find((r) => r.effect === 'deny');
  if (explicitDeny) {
    return {
      effect: 'deny',
      matchedRuleId: explicitDeny.id,
      precedenceLayerTriggered: 'explicit-deny',
      reasons: [
        `Explicit deny rule "${explicitDeny.id}" overrides conflicting rules and cannot be bypassed by approval.`,
      ],
    };
  }

  const requireApproval = matchingRules.find((r) => r.effect === 'require-approval');
  if (requireApproval) {
    return {
      effect: 'require-approval',
      matchedRuleId: requireApproval.id,
      precedenceLayerTriggered: 'agent-policy',
      reasons: [
        `Rule "${requireApproval.id}" permits "${request.operationContractId}" under "${request.requestedAuthorityMode}" only with bound human approval.`,
      ],
    };
  }

  const explicitAllow = matchingRules.find((r) => r.effect === 'allow');
  if (explicitAllow) {
    return {
      effect: 'allow',
      matchedRuleId: explicitAllow.id,
      precedenceLayerTriggered: 'agent-policy',
      reasons: [
        `Rule "${explicitAllow.id}" explicitly allows "${request.operationContractId}" under "${request.requestedAuthorityMode}".`,
      ],
    };
  }

  return {
    effect: 'deny',
    matchedRuleId: null,
    precedenceLayerTriggered: 'default-deny',
    reasons: [
      `Default-deny: no active rule matched operation "${request.operationContractId}" with authority mode "${request.requestedAuthorityMode}" on ${request.resourceKind}:${request.resourceId}.`,
    ],
  };
}

export function validateOperationSnapshot(
  snapshot: OperationSnapshot,
  contract: OperationContract,
  currentResourceRevisionId: string,
  currentPolicyRevisionId: string,
): { valid: boolean; reasons: readonly string[] } {
  const reasons: string[] = [];

  if (snapshot.operationContractRef.entityId !== contract.id) {
    reasons.push('Snapshot operationContractRef does not match the target OperationContract.');
  }
  if (snapshot.targetOwner !== contract.targetOwner) {
    reasons.push(
      `Target owner mismatch: snapshot="${snapshot.targetOwner}" vs canonical owner="${contract.targetOwner}".`,
    );
  }
  if (snapshot.targetResourceRef.revisionId !== currentResourceRevisionId) {
    reasons.push(
      `Stale resource revision: snapshot pinned "${snapshot.targetResourceRef.revisionId}", current is "${currentResourceRevisionId}".`,
    );
  }
  if (snapshot.policyRef.revisionId !== currentPolicyRevisionId) {
    reasons.push(
      `Stale policy revision: snapshot pinned "${snapshot.policyRef.revisionId}", active policy is "${currentPolicyRevisionId}".`,
    );
  }

  if (
    snapshot.validatedParameters === null ||
    typeof snapshot.validatedParameters !== 'object' ||
    Array.isArray(snapshot.validatedParameters)
  ) {
    reasons.push('Snapshot validatedParameters must be a structured parameter object.');
  } else {
    const paramObj = snapshot.validatedParameters as { readonly [key: string]: JsonValue };
    const missingKeys = contract.requiredParameterKeys.filter((k) => !(k in paramObj));
    if (missingKeys.length > 0) {
      reasons.push(`Missing required operation parameters: ${missingKeys.join(', ')}.`);
    }
  }

  const expectedFingerprint = computeOperationFingerprint(snapshot);
  if (snapshot.operationFingerprint !== expectedFingerprint) {
    reasons.push(
      `Operation fingerprint mismatch: expected ${expectedFingerprint}, found ${snapshot.operationFingerprint}.`,
    );
  }

  return { valid: reasons.length === 0, reasons };
}

export function validateApprovalBinding(
  request: ApprovalRequest,
  receipt: ApprovalReceipt | null,
  snapshot: OperationSnapshot,
  currentTimeIso: string,
): { valid: boolean; reasons: readonly string[] } {
  const reasons: string[] = [];

  if (request.operationSnapshotId !== snapshot.id) {
    reasons.push('Approval request is not bound to the target OperationSnapshot.');
  }
  if (!(Date.parse(request.expiresAt) > Date.parse(currentTimeIso))) {
    reasons.push(`Approval request ${request.id} expired at ${request.expiresAt}.`);
  }
  if (request.status !== 'approved') {
    reasons.push(`Approval request ${request.id} has status "${request.status}" (not approved).`);
  }
  if (!receipt) {
    reasons.push('Missing ApprovalReceipt for approval-gated operation.');
  } else {
    if (receipt.requestId !== request.id) {
      reasons.push('ApprovalReceipt requestId does not match ApprovalRequest.');
    }
    if (receipt.decision !== 'approved') {
      reasons.push(`ApprovalReceipt recorded decision "${receipt.decision}".`);
    }
    if (receipt.operationFingerprint !== snapshot.operationFingerprint) {
      reasons.push(
        'ApprovalReceipt fingerprint does not match OperationSnapshot; parameters, destination, or revision changed.',
      );
    }
  }

  return { valid: reasons.length === 0, reasons };
}

export interface GrantDispatchCheckContext {
  runId: string;
  workspaceId: string;
  projectId?: string | null;
  targetResourceRef: RevisionRef;
  validatedParameters: JsonValue;
  providerRouteId: string | null;
  externalDestinationRefs: readonly string[];
  requestedCostMicrosUsd: number | null;
  currentResourceRevisionId: string;
  currentPolicyRevisionId: string;
  permissionEffect: 'allow' | 'deny' | 'require-approval';
  availableBudgetMicrosUsd: number;
  currentTimeIso: string;
}

export function validateExecutionGrant(
  grant: ExecutionGrant,
  approvedSnapshot: OperationSnapshot,
  dispatch: GrantDispatchCheckContext,
): { valid: boolean; reasons: readonly string[] } {
  const reasons: string[] = [];

  if (
    grant.operationSnapshotId !== approvedSnapshot.id ||
    grant.authorizingPolicyRef.entityId !== approvedSnapshot.policyRef.entityId ||
    approvedSnapshot.workspaceId !== dispatch.workspaceId ||
    approvedSnapshot.runId !== dispatch.runId
  )
    reasons.push(
      'The grant, snapshot and dispatch must share an operation, policy, run and workspace.',
    );
  const cost = dispatch.requestedCostMicrosUsd;
  const ceiling = approvedSnapshot.maxEstimatedCostMicrosUsd;
  if (
    cost === null ||
    !Number.isSafeInteger(cost) ||
    cost < 0 ||
    ceiling === null ||
    !Number.isSafeInteger(ceiling) ||
    cost > ceiling ||
    grant.maxCostMicrosUsd === null ||
    !Number.isSafeInteger(grant.maxCostMicrosUsd) ||
    !Number.isSafeInteger(dispatch.availableBudgetMicrosUsd)
  )
    reasons.push('A known cost within the approved ceiling is required.');
  if (
    !Number.isSafeInteger(grant.consumedUses) ||
    grant.consumedUses < 0 ||
    !Number.isSafeInteger(grant.maxUses)
  )
    reasons.push('Invalid grant use count.');
  if (dispatch.permissionEffect === 'deny') {
    reasons.push(
      'Permission policy currently denies this operation; ExecutionGrant cannot override.',
    );
  }
  if (dispatch.permissionEffect === 'require-approval' && grant.approvalReceiptId === null) {
    reasons.push(
      'Operation requires human approval, but ExecutionGrant has null approvalReceiptId.',
    );
  }
  if (grant.revokedAt !== null) {
    reasons.push(`ExecutionGrant ${grant.id} was revoked at ${grant.revokedAt}.`);
  }
  if (!(Date.parse(grant.expiresAt) > Date.parse(dispatch.currentTimeIso))) {
    reasons.push(`ExecutionGrant ${grant.id} expired at ${grant.expiresAt}.`);
  }
  if (grant.consumedUses >= grant.maxUses) {
    reasons.push(
      `Single-use / bounded ExecutionGrant replay rejected (${grant.consumedUses}/${grant.maxUses} uses already consumed).`,
    );
  }
  if (grant.runId !== dispatch.runId) {
    reasons.push(`ExecutionGrant is bound to run "${grant.runId}", not "${dispatch.runId}".`);
  }
  if (grant.workspaceId !== dispatch.workspaceId) {
    reasons.push(
      `ExecutionGrant is bound to workspace "${grant.workspaceId}", not "${dispatch.workspaceId}".`,
    );
  }
  if (dispatch.projectId !== undefined && approvedSnapshot.projectId !== dispatch.projectId) {
    reasons.push(
      `ExecutionGrant is bound to project "${approvedSnapshot.projectId ?? 'workspace'}", not "${dispatch.projectId ?? 'workspace'}".`,
    );
  }
  if (approvedSnapshot.targetResourceRef.revisionId !== dispatch.currentResourceRevisionId) {
    reasons.push(
      `Stale resource revision invalidates grant: approved "${approvedSnapshot.targetResourceRef.revisionId}", current "${dispatch.currentResourceRevisionId}".`,
    );
  }
  if (grant.authorizingPolicyRef.revisionId !== dispatch.currentPolicyRevisionId) {
    reasons.push(
      `Stale policy revision invalidates grant: approved "${grant.authorizingPolicyRef.revisionId}", active "${dispatch.currentPolicyRevisionId}".`,
    );
  }
  if (
    grant.maxCostMicrosUsd !== null &&
    dispatch.requestedCostMicrosUsd !== null &&
    dispatch.requestedCostMicrosUsd > grant.maxCostMicrosUsd
  ) {
    reasons.push(
      `Requested cost (${dispatch.requestedCostMicrosUsd} microdollars) exceeds grant ceiling (${grant.maxCostMicrosUsd} microdollars).`,
    );
  }
  if (
    dispatch.requestedCostMicrosUsd !== null &&
    dispatch.requestedCostMicrosUsd > dispatch.availableBudgetMicrosUsd
  ) {
    reasons.push('Insufficient available budget at dispatch time.');
  }

  const candidateFingerprint = computeOperationFingerprint({
    projectId: dispatch.projectId !== undefined ? dispatch.projectId : approvedSnapshot.projectId,
    idempotencyKey: approvedSnapshot.idempotencyKey,
    runId: dispatch.runId,
    workspaceId: dispatch.workspaceId,
    requestingAgentRef: approvedSnapshot.requestingAgentRef,
    operationContractRef: approvedSnapshot.operationContractRef,
    targetOwner: approvedSnapshot.targetOwner,
    targetResourceRef: dispatch.targetResourceRef,
    validatedParameters: dispatch.validatedParameters,
    providerRouteId: dispatch.providerRouteId,
    externalDestinationRefs: dispatch.externalDestinationRefs,
    maxEstimatedCostMicrosUsd: approvedSnapshot.maxEstimatedCostMicrosUsd,
    policyRef: {
      entityId: approvedSnapshot.policyRef.entityId,
      revisionId: dispatch.currentPolicyRevisionId,
    },
  });

  if (
    grant.operationFingerprint !== approvedSnapshot.operationFingerprint ||
    candidateFingerprint !== grant.operationFingerprint
  ) {
    reasons.push(
      'Dispatch operation fingerprint differs from approved grant (parameters, target resource, provider route, or external destination modified).',
    );
  }

  return {
    valid: reasons.length === 0,
    reasons:
      reasons.length > 0
        ? reasons
        : [
            `ExecutionGrant ${grant.id} verified for exact operation snapshot ${approvedSnapshot.id}.`,
          ],
  };
}

export function validateDomainCommand(
  command: DomainCommandRequest,
  grant: ExecutionGrant,
  snapshot: OperationSnapshot,
  existingReceipts: readonly DomainCommandReceipt[],
  dispatch: GrantDispatchCheckContext,
): DomainCommandReceipt {
  if (
    command.workspaceId !== snapshot.workspaceId ||
    command.projectId !== snapshot.projectId ||
    command.runId !== snapshot.runId ||
    command.operationSnapshotId !== snapshot.id ||
    command.executionGrantId !== grant.id ||
    command.idempotencyKey !== snapshot.idempotencyKey ||
    'op-' + command.kind !== snapshot.operationContractRef.entityId ||
    stableSerialize({ ...command.targetResourceRef }) !==
      stableSerialize({ ...snapshot.targetResourceRef }) ||
    grant.operationSnapshotId !== snapshot.id ||
    grant.workspaceId !== command.workspaceId ||
    grant.operationFingerprint !== computeOperationFingerprint(snapshot)
  ) {
    return {
      id: 'dcr-scope-' + command.id,
      commandId: command.id,
      idempotencyKey: command.idempotencyKey,
      ownerModule: command.targetOwner,
      outcome: 'rejected',
      canonicalResultRef: null,
      reason: 'Command differs from the authorized operation.',
      processedAt: dispatch.currentTimeIso,
      simulated: true,
    };
  }
  const duplicate = existingReceipts.find(
    (r) => r.idempotencyKey === command.idempotencyKey && r.outcome === 'accepted',
  );
  if (duplicate) {
    return {
      id: `dcr-conflict-${command.id}`,
      commandId: command.id,
      idempotencyKey: command.idempotencyKey,
      ownerModule: command.targetOwner,
      outcome: 'conflict',
      canonicalResultRef: duplicate.canonicalResultRef,
      reason: `Duplicate idempotencyKey "${command.idempotencyKey}" rejected; canonical write was already accepted in receipt ${duplicate.id}.`,
      processedAt: dispatch.currentTimeIso,
      simulated: true,
    };
  }

  if (command.targetOwner !== snapshot.targetOwner) {
    return {
      id: `dcr-owner-${command.id}`,
      commandId: command.id,
      idempotencyKey: command.idempotencyKey,
      ownerModule: command.targetOwner,
      outcome: 'rejected',
      canonicalResultRef: null,
      reason: `Domain owner mismatch: command sent to "${command.targetOwner}" while snapshot is scoped to "${snapshot.targetOwner}".`,
      processedAt: dispatch.currentTimeIso,
      simulated: true,
    };
  }

  const grantCheck = validateExecutionGrant(grant, snapshot, dispatch);
  if (!grantCheck.valid) {
    return {
      id: `dcr-denied-${command.id}`,
      commandId: command.id,
      idempotencyKey: command.idempotencyKey,
      ownerModule: command.targetOwner,
      outcome: 'rejected',
      canonicalResultRef: null,
      reason: grantCheck.reasons.join(' '),
      processedAt: dispatch.currentTimeIso,
      simulated: true,
    };
  }

  const canonicalEntityId =
    command.kind === 'request-asset-registration'
      ? `LIB-ASSET-${command.targetResourceRef.entityId}`
      : `${command.targetOwner.toUpperCase().replace(/\s+/g, '-')}-${command.targetResourceRef.entityId}`;

  return {
    id: `dcr-ok-${command.id}`,
    commandId: command.id,
    idempotencyKey: command.idempotencyKey,
    ownerModule: command.targetOwner,
    outcome: 'accepted',
    canonicalResultRef: {
      entityId: canonicalEntityId,
      revisionId: 'r1-registered',
      workspaceId: command.workspaceId,
      module: command.targetOwner,
    },
    reason: `Simulated domain owner "${command.targetOwner}" validated grant ${grant.id} and accepted ${command.kind}.`,
    processedAt: dispatch.currentTimeIso,
    simulated: true,
  };
}

// ============================================================================
// 3. Intelligence Budget Governor & Reservation Accounting (Sections 25, 42.5)
// ============================================================================

/**
 * Available budget = Limit - Confirmed spend - Active reservations (integer microdollars).
 * Settled reservations are reflected in confirmedSpendMicrosUsd and NEVER double-counted!
 * Cancellation requests without provider confirmation remain 'awaiting-reconciliation' (active).
 */
export function calculateAvailableBudget(
  account: BudgetAccount,
  reservations: readonly BudgetReservation[],
): BudgetAvailabilitySummary {
  const accountReservations = reservations.filter((r) => r.budgetAccountId === account.id);

  const activeReservedMicrosUsd = accountReservations
    .filter((r) => r.status === 'reserved' || r.status === 'awaiting-reconciliation')
    .reduce((sum, r) => sum + r.reservedMicrosUsd, 0);

  const releasedMicrosUsd = accountReservations
    .filter((r) => r.status === 'released')
    .reduce((sum, r) => sum + r.reservedMicrosUsd, 0);

  const unsettledExternalMicrosUsd =
    account.unsettledExternalMicrosUsd +
    accountReservations
      .filter((r) => r.status === 'awaiting-reconciliation')
      .reduce((sum, r) => sum + r.reservedMicrosUsd, 0);

  const rawAvailable =
    account.configuredLimitMicrosUsd - account.confirmedSpendMicrosUsd - activeReservedMicrosUsd;
  const availableMicrosUsd = Math.max(0, rawAvailable);

  const committed = account.confirmedSpendMicrosUsd + activeReservedMicrosUsd;
  const utilizationRatio =
    account.configuredLimitMicrosUsd > 0
      ? Math.min(1.5, committed / account.configuredLimitMicrosUsd)
      : 1;

  return {
    accountId: account.id,
    configuredLimitMicrosUsd: account.configuredLimitMicrosUsd,
    confirmedSpendMicrosUsd: account.confirmedSpendMicrosUsd,
    activeReservedMicrosUsd,
    releasedMicrosUsd,
    unsettledExternalMicrosUsd,
    availableMicrosUsd,
    utilizationRatio,
    unknownCostOperationsCount: account.unknownCostOperationsCount,
    warningTriggered: utilizationRatio >= account.warningRatio,
    exhausted: rawAvailable <= 0,
  };
}

export function validateBudgetReservation(params: {
  requestedMicrosUsd: number | null;
  costCertainty: 'bounded-fixture' | 'estimated' | 'unknown';
  account: BudgetAccount;
  existingReservations: readonly BudgetReservation[];
  parentAccountSummary?: BudgetAvailabilitySummary;
}): { allowed: boolean; summary: BudgetAvailabilitySummary; reasons: readonly string[] } {
  const summary = calculateAvailableBudget(params.account, params.existingReservations);
  const reasons: string[] = [];

  if (params.costCertainty === 'unknown' || params.requestedMicrosUsd === null) {
    if (params.account.hardStopOnExhaustion) {
      reasons.push(
        'Unknown operation cost cannot be treated as $0.00; hard budget policy blocks unbounded paid operations.',
      );
    }
    return { allowed: reasons.length === 0, summary, reasons };
  }

  if (params.requestedMicrosUsd < 0 || !Number.isInteger(params.requestedMicrosUsd)) {
    reasons.push('Budget reservation must be a non-negative integer in microdollars.');
  }

  if (params.requestedMicrosUsd > summary.availableMicrosUsd) {
    reasons.push(
      `Requested reservation (${params.requestedMicrosUsd.toLocaleString()} microdollars) exceeds available account budget (${summary.availableMicrosUsd.toLocaleString()} microdollars).`,
    );
  }

  if (
    params.parentAccountSummary &&
    params.requestedMicrosUsd > params.parentAccountSummary.availableMicrosUsd
  ) {
    reasons.push(
      `Child allocation (${params.requestedMicrosUsd.toLocaleString()} microdollars) exceeds remaining parent authorization (${params.parentAccountSummary.availableMicrosUsd.toLocaleString()} microdollars).`,
    );
  }

  return {
    allowed: reasons.length === 0,
    summary,
    reasons:
      reasons.length > 0
        ? reasons
        : [
            `Reserved ${params.requestedMicrosUsd.toLocaleString()} microdollars within available budget (${summary.availableMicrosUsd.toLocaleString()} microdollars).`,
          ],
  };
}

export function reconcileReservation(
  account: BudgetAccount,
  reservation: BudgetReservation,
  transition:
    | { kind: 'settle'; settledMicrosUsd: number }
    | { kind: 'cancel-requested-unconfirmed' }
    | { kind: 'provider-cancel-confirmed-release' }
    | { kind: 'never-dispatched-release' },
): { updatedAccount: BudgetAccount; updatedReservation: BudgetReservation; note: string } {
  if (account.id !== reservation.budgetAccountId)
    throw Error('Reservation belongs to another budget account.');
  if (reservation.status === 'settled' || reservation.status === 'released')
    return {
      updatedAccount: account,
      updatedReservation: reservation,
      note: 'Reservation already reconciled.',
    };
  if (
    transition.kind === 'settle' &&
    (!Number.isSafeInteger(transition.settledMicrosUsd) || transition.settledMicrosUsd < 0)
  )
    throw Error('Invalid settlement amount.');
  if (transition.kind === 'cancel-requested-unconfirmed') {
    return {
      updatedAccount: account,
      updatedReservation: {
        ...reservation,
        status: 'awaiting-reconciliation',
      },
      note: 'Cancellation requested, but external provider has not confirmed stop; reservation retained in awaiting-reconciliation.',
    };
  }

  if (
    transition.kind === 'provider-cancel-confirmed-release' ||
    transition.kind === 'never-dispatched-release'
  ) {
    return {
      updatedAccount: account,
      updatedReservation: {
        ...reservation,
        settledMicrosUsd: 0,
        status: 'released',
      },
      note: 'Reservation safely released after confirmed non-execution / provider stop.',
    };
  }

  // Settlement moves cost into confirmedSpendMicrosUsd and marks reservation 'settled' (no double counting!)
  return {
    updatedAccount: {
      ...account,
      confirmedSpendMicrosUsd: account.confirmedSpendMicrosUsd + transition.settledMicrosUsd,
    },
    updatedReservation: {
      ...reservation,
      settledMicrosUsd: transition.settledMicrosUsd,
      status: 'settled',
    },
    note: `Settled ${transition.settledMicrosUsd.toLocaleString()} microdollars; active reservation cleared without double counting.`,
  };
}

export function evaluateStopConditions(input: {
  budgetSummary: BudgetAvailabilitySummary;
  runPolicy: AgentRunPolicy;
  reviewRoundsUsed: number;
  retriesUsed: number;
  elapsedWallTimeMs: number;
  invalidOutputDetected: boolean;
  permissionRevoked: boolean;
  providerUnavailable: boolean;
  humanCancelled: boolean;
}): StopConditionEvaluation {
  const triggeredConditions: {
    kind: StopConditionEvaluation['triggeredConditions'][number]['kind'];
    severity: 'warning' | 'hard-stop';
    reason: string;
  }[] = [];

  if (input.budgetSummary.exhausted && input.runPolicy.stopOnBudgetExhaustion) {
    triggeredConditions.push({
      kind: 'budget-exhausted',
      severity: 'hard-stop',
      reason: 'Available intelligence budget reached zero microdollars.',
    });
  } else if (input.budgetSummary.warningTriggered) {
    triggeredConditions.push({
      kind: 'budget-warning',
      severity: 'warning',
      reason: `Budget utilization reached ${(input.budgetSummary.utilizationRatio * 100).toFixed(1)}% warning threshold.`,
    });
  }

  if (input.reviewRoundsUsed >= input.runPolicy.maxCouncilReviewRounds) {
    triggeredConditions.push({
      kind: 'max-review-rounds',
      severity: 'hard-stop',
      reason: `Council review rounds (${input.reviewRoundsUsed}) reached ceiling (${input.runPolicy.maxCouncilReviewRounds}).`,
    });
  }

  if (input.retriesUsed > input.runPolicy.maxRetries) {
    triggeredConditions.push({
      kind: 'excessive-retries',
      severity: 'hard-stop',
      reason: `Retry count (${input.retriesUsed}) exceeded maxRetries (${input.runPolicy.maxRetries}).`,
    });
  }

  if (input.elapsedWallTimeMs > input.runPolicy.maxWallTimeMs) {
    triggeredConditions.push({
      kind: 'task-timeout',
      severity: 'hard-stop',
      reason: `Wall-clock duration (${input.elapsedWallTimeMs} ms) exceeded ceiling (${input.runPolicy.maxWallTimeMs} ms).`,
    });
  }

  if (input.invalidOutputDetected) {
    triggeredConditions.push({
      kind: 'invalid-output',
      severity: 'hard-stop',
      reason: 'Output failed schema/semantic contract validation.',
    });
  }

  if (input.permissionRevoked) {
    triggeredConditions.push({
      kind: 'permission-revoked',
      severity: 'hard-stop',
      reason: 'Underlying permission or ExecutionGrant was revoked.',
    });
  }

  if (input.providerUnavailable) {
    triggeredConditions.push({
      kind: 'provider-unavailable',
      severity: 'hard-stop',
      reason: 'Selected provider adapter became unavailable with no approved fallback.',
    });
  }

  if (input.humanCancelled) {
    triggeredConditions.push({
      kind: 'human-cancellation',
      severity: 'hard-stop',
      reason: 'Human operator requested run cancellation.',
    });
  }

  return {
    shouldHardStop: triggeredConditions.some((c) => c.severity === 'hard-stop'),
    warnings: triggeredConditions.filter((c) => c.severity === 'warning').map((c) => c.reason),
    triggeredConditions,
  };
}
