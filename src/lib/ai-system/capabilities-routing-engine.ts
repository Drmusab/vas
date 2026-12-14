// Pure TypeScript Skills/Tools Capability OS & Eligibility-First Model Routing Engines for VAS AI System V20.
// Strictly stateless, deterministic, and independent of Svelte UI components.

import type { RegistrySnapshot } from '../research/models.ts';
import type {
  AgentQuarantineRecord,
  AgentRevision,
  AgentRun,
  ApprovalRequest,
  CapabilityBlastRadiusReport,
  CapabilityCollision,
  CapabilityIdentity,
  CapabilityRevision,
  CapabilityRow,
  CertificationReceipt,
  CertificationStage,
  CouncilSession,
  ExcludedRouteExplanation,
  InvocationValidationResult,
  ModelPricingFixture,
  ModelProfile,
  ModelRoute,
  ModelRoutingRequest,
  OperationSnapshot,
  PermissionEffect,
  ProgressiveSkillLayer,
  ProviderDescriptor,
  RevisionRef,
  RoutingDecision,
  SchemaContract,
  SkillLifecycleState,
  SkillsMapSnapshotSummary,
} from './domain.ts';

// ============================================================================
// 1. Skills Map Audit Snapshot & Canonical Capability Engines (Sections 13–16)
// ============================================================================

export function summarizeSkillsMapCatalog(snapshot: RegistrySnapshot): SkillsMapSnapshotSummary {
  const qualitySum = snapshot.skills.reduce((acc, s) => acc + s.quality, 0);
  const meanAuditQuality =
    snapshot.skills.length > 0 ? Math.round((qualitySum / snapshot.skills.length) * 10) / 10 : 0;

  return {
    snapshotDate: snapshot.generated,
    sourcePath: snapshot.sourcePath,
    sha256: snapshot.sha256,
    totalMappedSkills: snapshot.totalSkills,
    lifecycleStagesCount: snapshot.stages.length,
    totalScriptFiles: snapshot.totalScripts,
    totalSupportingFiles: 6368,
    totalAuditFindings: snapshot.totalFindings,
    meanAuditQuality,
    componentCoverage: [
      {
        component: 'References',
        skillsContainingCount: 300,
        caveat: 'Reference markdown presence does not verify schema or runtime compatibility.',
      },
      {
        component: 'Scripts',
        skillsContainingCount: 298,
        caveat:
          '1,932 script files are historical metadata only; never auto-exposed as callable tools.',
      },
      {
        component: 'Tests',
        skillsContainingCount: 296,
        caveat:
          'Presence of tests/ directory does not establish passing or current test execution.',
      },
      {
        component: 'Agent metadata',
        skillsContainingCount: 259,
        caveat: 'Presence of agents/ metadata does not establish a released VAS agent.',
      },
      {
        component: 'Schemas',
        skillsContainingCount: 228,
        caveat: '78 mapped skills lack formal input/output schema manifests.',
      },
      {
        component: 'Examples',
        skillsContainingCount: 196,
        caveat: 'Examples are illustrative fixtures, not certified invocation receipts.',
      },
      {
        component: 'Assets',
        skillsContainingCount: 9,
        caveat:
          'Static asset folders are local documentation/template resources, not canonical Media Library assets.',
      },
    ],
    interpretationLimitations: [
      `Dated Skills Map audit snapshot (${snapshot.generated}); not a live verified runtime inventory.`,
      'Mean audit quality (95.5) reflects static library audit structure, not operational readiness.',
      'Zero audit findings on a prototype skill do not make that skill certified or production-ready.',
    ],
  };
}

export function projectCapabilityRows(
  identities: readonly CapabilityIdentity[],
  revisions: readonly CapabilityRevision[],
  receipts: readonly CertificationReceipt[],
  snapshotSkillsById: ReadonlyMap<
    string,
    { quality: number; findingCount: number; scriptCount: number }
  >,
): CapabilityRow[] {
  return identities.map((identity) => {
    const rev =
      revisions.find((r) => r.id === identity.activeRevisionId) ??
      revisions.find((r) => r.capabilityId === identity.id);
    const receipt = rev
      ? receipts.find((rc) => rev.certificationReceiptRefs.includes(rc.id))
      : undefined;
    const snap = snapshotSkillsById.get(identity.id);
    return {
      id: identity.id,
      revisionId: rev?.id ?? 'unversioned',
      name: identity.name,
      kind: identity.kind,
      lifecycleStage: rev?.lifecycleStage ?? identity.lifecycleStage,
      classification: rev?.classification ?? identity.classification,
      executionKind: rev?.executionKind ?? 'declarative',
      lifecycle: rev?.lifecycle ?? 'prototype',
      certificationStage: receipt?.stageReached ?? 'indexed',
      auditQuality: snap?.quality ?? null,
      findingCount: snap?.findingCount ?? 0,
      scriptCount: snap?.scriptCount ?? 0,
      verifiedRuntime: false,
      truthLabel:
        identity.origin === 'skills-map-snapshot'
          ? 'Capability not verified'
          : 'Fixture-based evaluation',
    };
  });
}

export function resolveCapabilityRevision(
  capabilityId: string,
  expectedRevisionId: string | null,
  revisions: readonly CapabilityRevision[],
): CapabilityRevision | null {
  if (expectedRevisionId) {
    return (
      revisions.find((rev) => rev.capabilityId === capabilityId && rev.id === expectedRevisionId) ??
      null
    );
  }
  return revisions.find((rev) => rev.capabilityId === capabilityId) ?? null;
}

export interface CertificationEvaluationResult {
  eligibleForCertification: boolean;
  eligibleForRelease: boolean;
  effectiveStage: CertificationStage;
  failedOrMissingDimensions: readonly string[];
  staleBindingReasons: readonly string[];
  reasons: readonly string[];
}

export function evaluateCertification(
  revision: CapabilityRevision,
  receipts: readonly CertificationReceipt[],
  allRevisions: readonly CapabilityRevision[],
  currentPolicyRevisionId: string,
): CertificationEvaluationResult {
  const failedOrMissingDimensions: string[] = [];
  const staleBindingReasons: string[] = [];
  const reasons: string[] = [];

  if (revision.lifecycle === 'prototype' && revision.certificationReceiptRefs.length === 0) {
    return {
      eligibleForCertification: false,
      eligibleForRelease: false,
      effectiveStage: 'indexed',
      failedOrMissingDimensions: ['all-mandatory-gates'],
      staleBindingReasons: [],
      reasons: [
        `Capability ${revision.capabilityId}@${revision.version} is an unverified prototype without synthetic certification receipts.`,
      ],
    };
  }

  const receipt = receipts.find(
    (item) =>
      revision.certificationReceiptRefs.includes(item.id) &&
      item.capabilityRevisionRef.entityId === revision.capabilityId &&
      item.capabilityRevisionRef.revisionId === revision.id,
  );

  if (!receipt) {
    return {
      eligibleForCertification: false,
      eligibleForRelease: false,
      effectiveStage: 'contract-validated',
      failedOrMissingDimensions: ['missing-bound-receipt'],
      staleBindingReasons: [],
      reasons: [
        `No certification receipt bound to exact revision ${revision.capabilityId}@${revision.id}.`,
      ],
    };
  }

  if (receipt.policyRef.revisionId !== currentPolicyRevisionId) {
    staleBindingReasons.push(
      `Receipt policy ${receipt.policyRef.revisionId} differs from active policy ${currentPolicyRevisionId}.`,
    );
  }

  for (const depRef of revision.dependencyRefs) {
    const pinnedInReceipt = receipt.dependencyRefs.find(
      (d) => d.entityId === depRef.entityId && d.revisionId === depRef.revisionId,
    );
    if (!pinnedInReceipt) {
      staleBindingReasons.push(
        `Dependency ${depRef.entityId}@${depRef.revisionId} changed since certification receipt ${receipt.id} was issued.`,
      );
    }
    const depRecord = allRevisions.find(
      (r) => r.capabilityId === depRef.entityId && r.id === depRef.revisionId,
    );
    if (!depRecord || depRecord.lifecycle === 'disabled' || depRecord.lifecycle === 'quarantined') {
      failedOrMissingDimensions.push(`dependency:${depRef.entityId}`);
    }
  }

  for (const gate of receipt.gates) {
    if (!gate.mandatory) continue;
    if (gate.state !== 'passed') {
      failedOrMissingDimensions.push(`${gate.dimension}:${gate.state}`);
    }
  }

  const eligibleForCertification =
    failedOrMissingDimensions.length === 0 && staleBindingReasons.length === 0;
  const hasHumanReleaseGate = receipt.gates.some(
    (g) => g.dimension === 'human-approval' && g.state === 'passed',
  );
  const eligibleForRelease =
    eligibleForCertification &&
    hasHumanReleaseGate &&
    revision.lifecycle !== 'quarantined' &&
    revision.lifecycle !== 'disabled';

  if (!eligibleForCertification) {
    reasons.push(
      ...failedOrMissingDimensions.map((d) => `Mandatory certification check incomplete: ${d}.`),
      ...staleBindingReasons,
    );
  } else {
    reasons.push(
      `All mandatory certification checks passed for ${revision.capabilityId}@${revision.version} (synthetic demonstration receipt).`,
    );
  }

  return {
    eligibleForCertification,
    eligibleForRelease,
    effectiveStage: eligibleForRelease
      ? 'released'
      : eligibleForCertification
        ? 'certified'
        : receipt.stageReached,
    failedOrMissingDimensions,
    staleBindingReasons,
    reasons,
  };
}

export interface InvocationValidationInput {
  capabilityId: string;
  expectedRevisionId: string;
  revisions: readonly CapabilityRevision[];
  receipts: readonly CertificationReceipt[];
  quarantines: readonly AgentQuarantineRecord[];
  schemas: readonly SchemaContract[];
  providedInputKeys: readonly string[];
  simulatedOutputKeys?: readonly string[];
  permissionEffect: PermissionEffect;
  hasValidExecutionGrant: boolean;
  availableBudgetMicrosUsd: number;
  requiredCostMicrosUsd: number;
  providerAvailable: boolean;
  currentPolicyRevisionId: string;
}

export function validateInvocationContract(
  input: InvocationValidationInput,
): InvocationValidationResult {
  const rev = resolveCapabilityRevision(
    input.capabilityId,
    input.expectedRevisionId,
    input.revisions,
  );
  if (!rev || rev.lifecycle === 'disabled' || rev.lifecycle === 'deprecated') {
    return {
      status: 'capability-unverified',
      capabilityRevisionRef: null,
      loadedLayers: ['discovery-metadata'],
      estimatedTokens: 60,
      reasons: [
        `Capability ${input.capabilityId}@${input.expectedRevisionId} is unavailable or disabled.`,
      ],
    };
  }

  const ref: RevisionRef = { entityId: rev.capabilityId, revisionId: rev.id };
  const isQuarantined =
    rev.lifecycle === 'quarantined' ||
    input.quarantines.some(
      (q) =>
        q.active &&
        q.targetKind === 'capability-revision' &&
        q.affectedRef.entityId === rev.capabilityId &&
        q.affectedRef.revisionId === rev.id,
    );

  if (isQuarantined) {
    return {
      status: 'capability-unverified',
      capabilityRevisionRef: ref,
      loadedLayers: ['discovery-metadata'],
      estimatedTokens: rev.progressiveLayers['discovery-metadata'].tokenEstimate,
      reasons: [`Capability ${rev.capabilityId}@${rev.version} is quarantined.`],
    };
  }

  // Dependency check before certification so missing dependencies surface explicitly (Fixture E)
  for (const depRef of rev.dependencyRefs) {
    const dep = resolveCapabilityRevision(depRef.entityId, depRef.revisionId, input.revisions);
    if (!dep || dep.lifecycle === 'disabled' || dep.lifecycle === 'quarantined') {
      return {
        status: 'missing-dependency',
        capabilityRevisionRef: ref,
        loadedLayers: ['discovery-metadata', 'selected-instructions'],
        estimatedTokens:
          rev.progressiveLayers['discovery-metadata'].tokenEstimate +
          rev.progressiveLayers['selected-instructions'].tokenEstimate,
        reasons: [
          `Required dependency ${depRef.entityId}@${depRef.revisionId} is missing, disabled, or quarantined.`,
        ],
      };
    }
  }

  const cert = evaluateCertification(
    rev,
    input.receipts,
    input.revisions,
    input.currentPolicyRevisionId,
  );
  if (
    !cert.eligibleForCertification ||
    rev.lifecycle === 'prototype' ||
    rev.lifecycle === 'draft'
  ) {
    return {
      status: 'capability-unverified',
      capabilityRevisionRef: ref,
      loadedLayers: ['discovery-metadata', 'selected-instructions'],
      estimatedTokens:
        rev.progressiveLayers['discovery-metadata'].tokenEstimate +
        rev.progressiveLayers['selected-instructions'].tokenEstimate,
      reasons: cert.reasons,
    };
  }

  const inputSchema = input.schemas.find((s) => s.id === rev.inputSchemaRef.entityId);
  if (inputSchema) {
    const missingFields = inputSchema.requiredFields.filter(
      (field) => !input.providedInputKeys.includes(field),
    );
    if (missingFields.length > 0) {
      return {
        status: 'input-invalid',
        capabilityRevisionRef: ref,
        loadedLayers: ['discovery-metadata', 'selected-instructions', 'required-resources'],
        estimatedTokens:
          rev.progressiveLayers['discovery-metadata'].tokenEstimate +
          rev.progressiveLayers['selected-instructions'].tokenEstimate +
          rev.progressiveLayers['required-resources'].tokenEstimate,
        reasons: [`Input payload missing required schema fields: ${missingFields.join(', ')}.`],
      };
    }
  }

  if (input.permissionEffect === 'deny') {
    return {
      status: 'permission-denied',
      capabilityRevisionRef: ref,
      loadedLayers: ['discovery-metadata', 'selected-instructions'],
      estimatedTokens:
        rev.progressiveLayers['discovery-metadata'].tokenEstimate +
        rev.progressiveLayers['selected-instructions'].tokenEstimate,
      reasons: [
        'Deterministic Permission Gateway denied invocation for this actor/workspace/resource.',
      ],
    };
  }

  if (input.permissionEffect === 'require-approval' && !input.hasValidExecutionGrant) {
    return {
      status: 'approval-required',
      capabilityRevisionRef: ref,
      loadedLayers: ['discovery-metadata', 'selected-instructions', 'required-resources'],
      estimatedTokens:
        rev.progressiveLayers['discovery-metadata'].tokenEstimate +
        rev.progressiveLayers['selected-instructions'].tokenEstimate +
        rev.progressiveLayers['required-resources'].tokenEstimate,
      reasons: [
        'Operation requires human approval and an active scoped ExecutionGrant before dispatch.',
      ],
    };
  }

  if (input.requiredCostMicrosUsd > input.availableBudgetMicrosUsd) {
    return {
      status: 'budget-exceeded',
      capabilityRevisionRef: ref,
      loadedLayers: ['discovery-metadata', 'selected-instructions', 'required-resources'],
      estimatedTokens:
        rev.progressiveLayers['discovery-metadata'].tokenEstimate +
        rev.progressiveLayers['selected-instructions'].tokenEstimate +
        rev.progressiveLayers['required-resources'].tokenEstimate,
      reasons: [
        `Required operation reservation (${input.requiredCostMicrosUsd} microdollars) exceeds available budget (${input.availableBudgetMicrosUsd} microdollars).`,
      ],
    };
  }

  if (!input.providerAvailable) {
    return {
      status: 'runtime-unavailable',
      capabilityRevisionRef: ref,
      loadedLayers: ['discovery-metadata', 'selected-instructions', 'required-resources'],
      estimatedTokens:
        rev.progressiveLayers['discovery-metadata'].tokenEstimate +
        rev.progressiveLayers['selected-instructions'].tokenEstimate +
        rev.progressiveLayers['required-resources'].tokenEstimate,
      reasons: [
        'Selected delegated runtime or provider adapter is unavailable in this environment.',
      ],
    };
  }

  const allLayers: readonly ProgressiveSkillLayer[] = [
    'discovery-metadata',
    'selected-instructions',
    'required-resources',
    'authorized-invocation',
  ];
  const totalLayerTokens = allLayers.reduce(
    (sum, layer) => sum + rev.progressiveLayers[layer].tokenEstimate,
    0,
  );

  if (input.simulatedOutputKeys) {
    const outputSchema = input.schemas.find((s) => s.id === rev.outputSchemaRef.entityId);
    if (outputSchema) {
      const missingOut = outputSchema.requiredFields.filter(
        (field) => !input.simulatedOutputKeys!.includes(field),
      );
      if (missingOut.length > 0) {
        return {
          status: 'output-invalid',
          capabilityRevisionRef: ref,
          loadedLayers: allLayers,
          estimatedTokens: totalLayerTokens,
          reasons: [
            `Transport completed, but output contract failed validation; missing required fields: ${missingOut.join(', ')}.`,
          ],
        };
      }
    }
  }

  return {
    status: 'eligible',
    capabilityRevisionRef: ref,
    loadedLayers: allLayers,
    estimatedTokens: totalLayerTokens,
    reasons: [
      `Capability ${rev.capabilityId}@${rev.version} validated across exact revision, dependencies, schemas, permission policy, and budget.`,
    ],
  };
}

export function detectCapabilityCollisions(
  identities: readonly CapabilityIdentity[],
  revisions: readonly CapabilityRevision[],
): CapabilityCollision[] {
  const collisions: CapabilityCollision[] = [];

  // 1. Duplicate entryPointRef across distinct capabilities
  const byEntryPoint = new Map<string, string[]>();
  for (const rev of revisions) {
    if (!rev.entryPointRef) continue;
    const list = byEntryPoint.get(rev.entryPointRef) ?? [];
    if (!list.includes(rev.capabilityId)) {
      list.push(rev.capabilityId);
    }
    byEntryPoint.set(rev.entryPointRef, list);
  }
  for (const [entryPoint, capIds] of byEntryPoint.entries()) {
    if (capIds.length > 1) {
      collisions.push({
        id: `col-entrypoint-${capIds.join('-')}`,
        kind: 'duplicate-entrypoint',
        capabilityIds: capIds,
        severity: 'warning',
        explanation: `Multiple capabilities reference the same authorized entry point "${entryPoint}".`,
        recommendedReviewAction:
          'Verify whether one capability should wrap the other as a tool dependency rather than sharing an entry point.',
      });
    }
  }

  // 2. Name and source folder mismatch
  for (const rev of revisions) {
    const folderPrefix = rev.sourceRef.split('/')[0];
    if (
      folderPrefix &&
      !rev.sourceRef.startsWith('synthetic://') &&
      folderPrefix !== rev.capabilityId
    ) {
      collisions.push({
        id: `col-folder-${rev.id}`,
        kind: 'name-folder-mismatch',
        capabilityIds: [rev.capabilityId],
        severity: 'review-candidate',
        explanation: `Capability ID "${rev.capabilityId}" differs from source folder prefix "${folderPrefix}".`,
        recommendedReviewAction:
          'Confirm canonical ID mapping in registry metadata before binding to released agents.',
      });
    }
  }

  // 3. Conflicting dependency versions across active revisions
  const activeRevs = identities
    .map((i) => revisions.find((r) => r.id === i.activeRevisionId))
    .filter((r): r is CapabilityRevision => r !== undefined);

  const depVersionUsers = new Map<string, Map<string, string[]>>();
  for (const rev of activeRevs) {
    for (const dep of rev.dependencyRefs) {
      const verMap = depVersionUsers.get(dep.entityId) ?? new Map<string, string[]>();
      const users = verMap.get(dep.revisionId) ?? [];
      users.push(rev.capabilityId);
      verMap.set(dep.revisionId, users);
      depVersionUsers.set(dep.entityId, verMap);
    }
  }
  for (const [depId, verMap] of depVersionUsers.entries()) {
    if (verMap.size > 1) {
      const involved = [...verMap.values()].flat();
      collisions.push({
        id: `col-depver-${depId}`,
        kind: 'conflicting-dependency-version',
        capabilityIds: involved,
        severity: 'review-candidate',
        explanation: `Capabilities pin different revisions of shared dependency "${depId}" (${[...verMap.keys()].join(' vs ')}).`,
        recommendedReviewAction:
          'Preserve pinned versions; verify compatibility before combining these capabilities in one council.',
      });
    }
  }

  return collisions;
}

export function calculateCapabilityBlastRadius(
  capabilityId: string,
  targetState: SkillLifecycleState,
  context: {
    agentRevisions: readonly AgentRevision[];
    councilSessions: readonly CouncilSession[];
    capabilityRevisions: readonly CapabilityRevision[];
    runs: readonly AgentRun[];
    approvals: readonly ApprovalRequest[];
    snapshots: readonly OperationSnapshot[];
  },
): CapabilityBlastRadiusReport {
  const affectedAgentRevs = context.agentRevisions.filter(
    (rev) =>
      rev.skillRefs.some((s) => s.entityId === capabilityId) ||
      rev.toolRefs.some((t) => t.entityId === capabilityId),
  );
  const affectedAgentIds = new Set(affectedAgentRevs.map((r) => r.agentId));
  const affectedAgentRevIds = new Set(affectedAgentRevs.map((r) => r.id));

  const affectedCouncilSessionIds = context.councilSessions
    .filter((cs) =>
      cs.participants.some(
        (p) =>
          affectedAgentIds.has(p.agentRef.entityId) ||
          affectedAgentRevIds.has(p.agentRef.revisionId),
      ),
    )
    .map((cs) => cs.id);

  const capRevs = context.capabilityRevisions.filter((r) => r.capabilityId === capabilityId);
  const affectedWorkflowIds = [...new Set(capRevs.flatMap((r) => r.dependentWorkflowIds))];

  const affectedActiveRunIds = context.runs
    .filter(
      (run) =>
        (run.status === 'running' ||
          run.status === 'awaiting-authorization' ||
          run.status === 'awaiting-review' ||
          run.status === 'queued') &&
        (run.selectedCapabilityRefs.some((c) => c.entityId === capabilityId) ||
          run.agentRevisionRefs.some((a) => affectedAgentRevIds.has(a.revisionId))),
    )
    .map((r) => r.id);

  const affectedRouteIds = [
    ...new Set(
      context.runs
        .filter((r) => r.selectedCapabilityRefs.some((c) => c.entityId === capabilityId))
        .map((r) => r.selectedRouteId)
        .filter((id): id is string => id !== null),
    ),
  ];

  const affectedEvalSuites = [
    ...new Set(affectedAgentRevs.flatMap((r) => r.evaluationSuiteRefs.map((s) => s.entityId))),
  ];

  const affectedPendingApprovalIds = context.approvals
    .filter((app) => {
      if (app.status !== 'pending') return false;
      const snap = context.snapshots.find((s) => s.id === app.operationSnapshotId);
      if (!snap) return false;
      return (
        affectedAgentIds.has(snap.requestingAgentRef.entityId) ||
        snap.operationContractRef.entityId.includes(capabilityId)
      );
    })
    .map((a) => a.id);

  return {
    capabilityId,
    targetState,
    affectedAgentRevisionIds: [...affectedAgentRevIds],
    affectedCouncilSessionIds,
    affectedWorkflowIds,
    affectedProviderRouteIds: affectedRouteIds,
    affectedEvaluationSuiteIds: affectedEvalSuites,
    affectedActiveRunIds,
    affectedPendingApprovalIds,
    preservesPinnedRevisions: true,
  };
}

// ============================================================================
// 2. Eligibility-First Model Routing Engines (Sections 17, 35.5–35.6)
// ============================================================================

export function evaluatePrivacyRequirements(
  request: ModelRoutingRequest,
  model: ModelProfile,
  provider: ProviderDescriptor,
): { ok: boolean; reasons: readonly string[] } {
  const reasons: string[] = [];

  if (!request.allowedProviderIds.includes(provider.id)) {
    reasons.push(`Provider "${provider.name}" (${provider.id}) is not in allowedProviderIds.`);
  }
  if (request.privacy === 'local-only' && model.executionLocation !== 'local') {
    reasons.push(
      `Task requires local-only privacy, but model "${model.displayName}" executes in "${model.executionLocation}".`,
    );
  }
  if (request.privacy === 'local-only' && provider.dataResidency !== 'local-device') {
    reasons.push(
      `Task requires local-only execution, but provider "${provider.name}" residency is "${provider.dataResidency}".`,
    );
  }
  if (request.dataResidency && provider.dataResidency !== request.dataResidency) {
    reasons.push(
      `Provider data residency "${provider.dataResidency}" does not match required "${request.dataResidency}".`,
    );
  }

  return { ok: reasons.length === 0, reasons };
}

export function validateContextCapacity(
  request: ModelRoutingRequest,
  model: ModelProfile,
): { ok: boolean; reasons: readonly string[] } {
  const reasons: string[] = [];

  if (request.estimatedInputTokens === null) {
    reasons.push('Estimated input token count is unknown; cannot verify model context capacity.');
    return { ok: false, reasons };
  }
  if (model.contextLimitTokens === null || model.outputLimitTokens === null) {
    reasons.push(`Model "${model.displayName}" has unverified context or output token limits.`);
    return { ok: false, reasons };
  }
  if (request.reservedOutputTokens > model.outputLimitTokens) {
    reasons.push(
      `Reserved output allowance (${request.reservedOutputTokens} tok) exceeds model output limit (${model.outputLimitTokens} tok).`,
    );
  }
  const totalNeeded = request.estimatedInputTokens + request.reservedOutputTokens;
  if (totalNeeded > model.contextLimitTokens) {
    reasons.push(
      `Total context requirement (${totalNeeded.toLocaleString()} tok) exceeds model capacity (${model.contextLimitTokens.toLocaleString()} tok).`,
    );
  }

  return { ok: reasons.length === 0, reasons };
}

export interface EvaluatedCandidateRoute {
  route: ModelRoute;
  model: ModelProfile;
  provider: ProviderDescriptor;
  estimatedCostMicrosUsd: number | null;
  requiresCapabilityReview: boolean;
  reviewReasons: readonly string[];
}

export function estimateRouteCostMicrosUsd(
  request: ModelRoutingRequest,
  pricing: ModelPricingFixture | undefined,
): number | null {
  if (!pricing || pricing.costCertainty === 'unknown') {
    return null;
  }
  if (pricing.perOperationMicrosUsd !== null && pricing.inputMicrosPer1kTokens === null) {
    return pricing.perOperationMicrosUsd;
  }
  if (
    request.estimatedInputTokens === null ||
    pricing.inputMicrosPer1kTokens === null ||
    pricing.outputMicrosPer1kTokens === null
  ) {
    return null;
  }
  const inCost = Math.ceil((request.estimatedInputTokens / 1000) * pricing.inputMicrosPer1kTokens);
  const outCost = Math.ceil(
    (request.reservedOutputTokens / 1000) * pricing.outputMicrosPer1kTokens,
  );
  return inCost + outCost + (pricing.perOperationMicrosUsd ?? 0);
}

export function filterEligibleRoutes(
  request: ModelRoutingRequest,
  routes: readonly ModelRoute[],
  models: readonly ModelProfile[],
  providers: readonly ProviderDescriptor[],
  pricingFixtures: readonly ModelPricingFixture[],
): {
  eligible: readonly EvaluatedCandidateRoute[];
  reviewCandidates: readonly EvaluatedCandidateRoute[];
  excluded: readonly ExcludedRouteExplanation[];
} {
  const eligible: EvaluatedCandidateRoute[] = [];
  const reviewCandidates: EvaluatedCandidateRoute[] = [];
  const excluded: ExcludedRouteExplanation[] = [];

  for (const route of routes) {
    const model = models.find(
      (m) => m.id === route.modelRef.entityId && m.revisionId === route.modelRef.revisionId,
    );
    const provider = providers.find(
      (p) => p.id === route.providerRef.entityId && p.revisionId === route.providerRef.revisionId,
    );

    if (!model || !provider) {
      excluded.push({
        routeId: route.id,
        stepFailed: 'provider-availability',
        reasons: ['Model profile or provider descriptor missing from canonical registry.'],
      });
      continue;
    }

    // Step 1: Permissions and privacy
    const privacy = evaluatePrivacyRequirements(request, model, provider);
    if (!privacy.ok) {
      excluded.push({
        routeId: route.id,
        stepFailed: 'permissions-privacy',
        reasons: privacy.reasons,
      });
      continue;
    }

    // Step 2: Required capabilities
    const hardCapFailures: string[] = [];
    const softCapWarnings: string[] = [];
    for (const reqCap of request.requiredCapabilities) {
      const state = model.capabilities[reqCap] ?? 'unsupported';
      if (state === 'unsupported') {
        hardCapFailures.push(
          `Model "${model.displayName}" does not support required capability "${reqCap}".`,
        );
      } else if (state === 'unknown' || state === 'stale' || state === 'advertised') {
        softCapWarnings.push(
          `Capability "${reqCap}" on "${model.displayName}" is "${state}" (not fixture-verified).`,
        );
      }
    }
    if (hardCapFailures.length > 0) {
      excluded.push({
        routeId: route.id,
        stepFailed: 'required-capabilities',
        reasons: hardCapFailures,
      });
      continue;
    }

    // Step 3: Provider availability and verification
    if (
      route.availability !== 'available' ||
      provider.connectivityState !== 'simulated-connected' ||
      provider.compatibilityState === 'version-mismatch' ||
      provider.authenticationState === 'unauthenticated' ||
      provider.authenticationState === 'expired'
    ) {
      excluded.push({
        routeId: route.id,
        stepFailed: 'provider-availability',
        reasons: [
          `Route availability="${route.availability}", connectivity="${provider.connectivityState}", auth="${provider.authenticationState}", compatibility="${provider.compatibilityState}".`,
        ],
      });
      continue;
    }

    // Step 4: Context and output requirements
    const capacity = validateContextCapacity(request, model);
    if (!capacity.ok) {
      excluded.push({
        routeId: route.id,
        stepFailed: 'context-capacity',
        reasons: capacity.reasons,
      });
      continue;
    }

    // Step 5: Applicable evaluation evidence
    if (route.evaluationRefs.length === 0) {
      softCapWarnings.push(`Route "${route.label}" has no linked evaluation suite receipts.`);
    }

    // Step 6: Cost and latency budget
    const pricing = route.pricingRef
      ? pricingFixtures.find(
          (pf) =>
            pf.id === route.pricingRef!.entityId && pf.revisionId === route.pricingRef!.revisionId,
        )
      : undefined;
    const estCost = estimateRouteCostMicrosUsd(request, pricing);

    if (request.maxCostMicrosUsd !== null) {
      if (estCost === null) {
        excluded.push({
          routeId: route.id,
          stepFailed: 'cost-latency-budget',
          reasons: [
            `Route "${route.label}" has unknown bounded cost and cannot satisfy hard ceiling of ${request.maxCostMicrosUsd} microdollars.`,
          ],
        });
        continue;
      }
      if (estCost > request.maxCostMicrosUsd) {
        excluded.push({
          routeId: route.id,
          stepFailed: 'cost-latency-budget',
          reasons: [
            `Estimated cost (${estCost} microdollars) exceeds ceiling (${request.maxCostMicrosUsd} microdollars).`,
          ],
        });
        continue;
      }
    }

    if (request.maxLatencyMs !== null) {
      if (route.estimatedLatencyMs === null || route.estimatedLatencyMs > request.maxLatencyMs) {
        excluded.push({
          routeId: route.id,
          stepFailed: 'cost-latency-budget',
          reasons: [
            `Estimated latency (${route.estimatedLatencyMs ?? 'unknown'} ms) exceeds ceiling (${request.maxLatencyMs} ms).`,
          ],
        });
        continue;
      }
    }

    const candidate: EvaluatedCandidateRoute = {
      route,
      model,
      provider,
      estimatedCostMicrosUsd: estCost,
      requiresCapabilityReview: softCapWarnings.length > 0,
      reviewReasons: softCapWarnings,
    };

    if (softCapWarnings.length > 0) {
      reviewCandidates.push(candidate);
    } else {
      eligible.push(candidate);
    }
  }

  return { eligible, reviewCandidates, excluded };
}

export function rankEligibleModels(
  candidates: readonly EvaluatedCandidateRoute[],
  preference: ModelRoutingRequest['preference'],
): EvaluatedCandidateRoute[] {
  return [...candidates].sort((a, b) => {
    if (preference === 'quality') {
      return a.route.qualityPreferenceRank - b.route.qualityPreferenceRank;
    }
    if (preference === 'speed') {
      return a.route.speedPreferenceRank - b.route.speedPreferenceRank;
    }
    if (preference === 'cost') {
      return a.route.costPreferenceRank - b.route.costPreferenceRank;
    }
    const scoreA =
      a.route.qualityPreferenceRank + a.route.speedPreferenceRank + a.route.costPreferenceRank;
    const scoreB =
      b.route.qualityPreferenceRank + b.route.speedPreferenceRank + b.route.costPreferenceRank;
    return scoreA - scoreB;
  });
}

export function resolveApprovedFallback(
  selectedRouteId: string,
  eligibleRouteIds: readonly string[],
  approvedFallbackRouteIds: readonly string[] | undefined,
): string[] {
  if (!approvedFallbackRouteIds || approvedFallbackRouteIds.length === 0) {
    return [];
  }
  return approvedFallbackRouteIds.filter(
    (id) => id !== selectedRouteId && eligibleRouteIds.includes(id),
  );
}

export function routeModelRequest(
  request: ModelRoutingRequest,
  routes: readonly ModelRoute[],
  models: readonly ModelProfile[],
  providers: readonly ProviderDescriptor[],
  pricingFixtures: readonly ModelPricingFixture[],
): RoutingDecision {
  const { eligible, reviewCandidates, excluded } = filterEligibleRoutes(
    request,
    routes,
    models,
    providers,
    pricingFixtures,
  );

  if (eligible.length > 0) {
    const ranked = rankEligibleModels(eligible, request.preference);
    const winner = ranked[0];
    const fallbacks = resolveApprovedFallback(
      winner.route.id,
      ranked.map((r) => r.route.id),
      request.approvedFallbackRouteIds,
    );
    return {
      kind: 'selected',
      routeId: winner.route.id,
      reasons: [
        `Selected "${winner.route.label}" via ${winner.provider.name} after passing privacy, capability, availability, context, evaluation, and budget checks (preference: ${request.preference}).`,
      ],
      approvedFallbackRouteIds: fallbacks,
      estimatedCostMicrosUsd: winner.estimatedCostMicrosUsd,
      excludedRoutes: excluded,
    };
  }

  if (reviewCandidates.length > 0) {
    return {
      kind: 'review-required',
      reasons: [
        'No fully fixture-verified route matched; candidate routes have advertised/unverified capabilities or missing evaluation receipts.',
        ...reviewCandidates.flatMap((c) => c.reviewReasons),
      ],
      candidateRouteIds: reviewCandidates.map((c) => c.route.id),
      excludedRoutes: excluded,
    };
  }

  return {
    kind: 'blocked',
    reasons: [
      'No eligible route satisfies mandatory privacy, capability, capacity, and budget constraints.',
    ],
    excludedRoutes: excluded,
  };
}
