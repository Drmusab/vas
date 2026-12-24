import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ContextLifetimeRegistry,
  memoryContextStorage,
  generateSessionKey,
  sealPayload,
  openPayload,
  purgeContextDraftHistory,
} from '../src/lib/ai-system/context-memory-v24-engine.ts';
import {
  defaultWorkspaceContextPolicy,
  type WorkspaceContextPolicy,
} from '../src/lib/workspaces/catalog.ts';
import {
  AGENTS_V21_SCENARIOS_A_TO_U,
  AI_SYSTEM_WORKSPACES,
  createAiSystemFixtureDataset,
} from '../src/lib/ai-system/fixtures.ts';
import {
  ALL_CAPABILITY_MATRIX_DIMENSIONS,
  assessAgentOverlap,
  assessBindingEligibility,
  assessConsumerImpact,
  assessModelPolicyCompatibility,
  assessReadiness,
  assessReplacementEligibility,
  assessRequiredCapabilityCoverage,
  buildAgentCapabilityMatrix,
  calculateJaccardSimilarity,
  compareAgentRevisionsV21,
  composeMinimalCouncil,
  createAgentDraft,
  deriveAgentRelationships,
  detectBoundaryCollisions,
  detectCapabilityGaps,
  detectConfigurationConflicts,
  evaluateAgentManagementPermission,
  planAgentRetirement,
  resolveAgentAvailability,
  resolveAgentRevisionState,
  resolveCapabilityBindings,
  resolveContextRequirements,
  resolveEffectiveAuthority,
  sanitizeManifestExport,
  validateAgentDefinition,
  validateAgentManifest,
  validateHandoff,
  validateInputContract,
  validateMigrationProposal,
  validateMissionContract,
  validateOutputContract,
} from '../src/lib/ai-system/engines.ts';
import { calculateAvailableBudget } from '../src/lib/ai-system/engines.ts';
import type { AgentContractSpecification } from '../src/lib/ai-system/domain.ts';

function buildAssessmentMap(ds: ReturnType<typeof createAiSystemFixtureDataset>) {
  const map = new Map<string, ReturnType<typeof assessBindingEligibility>[]>();
  for (const rev of ds.agentRevisions) {
    const bindings = resolveCapabilityBindings(rev, ds.capabilityBindings);
    map.set(
      rev.id,
      bindings.map((binding) =>
        assessBindingEligibility({
          revision: rev,
          binding,
          capabilityIdentities: ds.capabilityIdentities,
          capabilityRevisions: ds.capabilityRevisions,
          certificationReceipts: ds.certificationReceipts,
          quarantines: ds.quarantines,
          permissionPolicies: ds.permissionPolicies,
          activationRules: ds.activationRules,
          contracts: ds.contractSpecifications,
          currentPolicyRevisionId: 'v2.0',
        }),
      ),
    );
  }
  return map;
}

test('46.1 Registry & Lifecycle Separation: P0 profiles (AGT-001, AGT-005, AGT-014), 21 scenarios A–U, quarantine identification, and Global scope isolation', () => {
  const ds = createAiSystemFixtureDataset();

  assert.equal(AGENTS_V21_SCENARIOS_A_TO_U.length, 21);
  for (const requiredId of ['AGT-001', 'AGT-005', 'AGT-014', 'AGT-027', 'AGT-031']) {
    const found = ds.agents.find((a) => a.id === requiredId);
    assert.ok(found, `Expected canonical agent ${requiredId}`);
    assert.equal(validateAgentDefinition(found, ds.agents).valid, true);
  }

  // Lifecycle state vs Availability separation: AGT-031 v0.8 remains historically 'released' while availability is 'quarantined'
  const agt031 = ds.agents.find((a) => a.id === 'AGT-031')!;
  const rev031 = ds.agentRevisions.find((r) => r.id === 'agt-031-rev-v08')!;
  assert.equal(resolveAgentRevisionState(rev031), 'released');
  assert.equal(resolveAgentAvailability(agt031, rev031, ds.quarantines), 'quarantined');

  // VAS Global configuration mode never exposes workspace operational context items or unauthorized consumer metadata
  const agt014 = ds.agents.find((a) => a.id === 'AGT-014')!;
  const v12 = ds.agentRevisions.find((r) => r.id === 'agt-014-rev-v12')!;
  const globalCtx = resolveContextRequirements({
    revision: v12,
    workspaceId: 'VAS',
    scopeMode: 'global-configuration',
    contextPolicies: ds.contextPolicies,
    memoryPolicies: ds.memoryPolicies,
    contextItems: ds.contextItems,
  });
  assert.equal(globalCtx.authorizedItemCount, 0);

  const assessmentMap = buildAssessmentMap(ds);
  const globalConsumers = assessConsumerImpact({
    agent: agt014,
    candidateRevision: v12,
    candidateBindings: resolveCapabilityBindings(v12, ds.capabilityBindings),
    candidateBindingAssessments: assessmentMap.get(v12.id)!,
    contracts: ds.contractSpecifications,
    consumerBindings: ds.consumerBindings,
    quarantines: ds.quarantines,
    workspaceId: 'VAS',
    scopeMode: 'global-configuration',
  });
  assert.equal(
    globalConsumers.every((c) => c.scopeRedacted && !c.displayLabel.includes('VSA-CONFIDENTIAL')),
    true,
  );
});

test('46.2 Configuration, Immutability, Mission Linter & Draft Branching: released immutable, missing non-goals blocked, contradictory responsibilities caught', () => {
  const ds = createAiSystemFixtureDataset();
  const agt014 = ds.agents.find((a) => a.id === 'AGT-014')!;
  const v12 = ds.agentRevisions.find((r) => r.id === 'agt-014-rev-v12')!;
  const m12 = ds.missions.find((m) => m.id === 'mis-agt-014-v12')!;
  const b12 = resolveCapabilityBindings(v12, ds.capabilityBindings);

  // Branch draft preserves immutable baseline and sets parentRevisionId
  const branched = createAgentDraft({
    agent: agt014,
    baseRevision: v12,
    baseMission: m12,
    baseBindings: b12,
    newRevisionId: 'agt-014-v13-draft-test',
    newVersion: 'v1.3-draft.1',
    createdBy: 'human:agent-engineer',
    createdAt: '2026-12-05T10:00:00Z',
  });
  assert.equal(branched.draftRevision.parentRevisionId, 'agt-014-rev-v12');
  assert.equal(resolveAgentRevisionState(branched.draftRevision), 'draft');
  assert.equal(resolveAgentRevisionState(v12), 'released');
  assert.equal(branched.updatedAgent.defaultReleasedRevisionId, 'agt-014-rev-v12');

  // Missing non-goals produces explicit LINT-MISSION-003 finding
  const missingNonGoalsCheck = validateMissionContract({
    ...m12,
    nonGoals: [],
  });
  assert.equal(missingNonGoalsCheck.valid, false);
  assert.equal(
    missingNonGoalsCheck.findings.some((f) => f.ruleId === 'LINT-MISSION-003'),
    true,
  );

  // Contradictory responsibility vs non-goal produces LINT-MISSION-006
  const contradictoryCheck = validateMissionContract({
    ...m12,
    responsibilities: ['Publish content.'],
  });
  assert.equal(contradictoryCheck.valid, false);
  assert.equal(
    contradictoryCheck.findings.some((f) => f.ruleId === 'LINT-MISSION-006'),
    true,
  );
});

test('46.3 Capability Bindings & Contracts (Fixtures C, D, E): prototype not certified, missing revision blocked, optional unavailable degrades gracefully, unsupported schema flagged', () => {
  const ds = createAiSystemFixtureDataset();
  const assessmentMap = buildAssessmentMap(ds);

  // Fixture C: AGT-017 v1.0 required prototype skill scene-prompt-packager-skill blocks coverage despite 100 static audit score
  const rev017 = ds.agentRevisions.find((r) => r.id === 'agt-017-rev-v10')!;
  const m017 = ds.missions.find((m) => m.id === 'mis-agt-017-v10')!;
  const b017 = resolveCapabilityBindings(rev017, ds.capabilityBindings);
  const a017 = assessmentMap.get(rev017.id)!;
  assert.equal(
    a017.some(
      (a) =>
        a.capabilityRevisionRef.entityId === 'scene-prompt-packager-skill' &&
        a.eligibility === 'prototype',
    ),
    true,
  );
  const cov017 = assessRequiredCapabilityCoverage({
    mission: m017,
    bindings: b017,
    assessments: a017,
  });
  assert.equal(cov017.allRequiredEligible, false);

  // Fixture D: AGT-021 v0.9 missing required capability revision caprev-missing-v99
  const rev021 = ds.agentRevisions.find((r) => r.id === 'agt-021-rev-v09')!;
  const a021 = assessmentMap.get(rev021.id)!;
  assert.equal(
    a021.some((a) => a.requirement === 'required' && a.eligibility === 'revision-unresolved'),
    true,
  );

  // Fixture E: AGT-005 v1.1 optional unavailable capability video-editor-handoff-skill degrades gracefully
  const rev005 = ds.agentRevisions.find((r) => r.id === 'agt-005-rev-v11')!;
  const m005 = ds.missions.find((m) => m.id === 'mis-agt-005-v11')!;
  const b005 = resolveCapabilityBindings(rev005, ds.capabilityBindings);
  const a005 = assessmentMap.get(rev005.id)!;
  const cov005 = assessRequiredCapabilityCoverage({
    mission: m005,
    bindings: b005,
    assessments: a005,
  });
  assert.equal(cov005.allRequiredEligible, true);
  assert.equal(cov005.degradedOptionalBindingIds.length, 1);

  // Unsupported contract construct returns 'unsupported' (never silently valid)
  const unsupportedSpec: AgentContractSpecification = {
    ...ds.contractSpecifications[0],
    unsupportedConstructs: ['recursive-$dynamicRef'],
  };
  assert.equal(validateInputContract(unsupportedSpec).status, 'unsupported');
  assert.equal(
    validateOutputContract({ ...unsupportedSpec, direction: 'output' }).status,
    'unsupported',
  );
});

test('46.4 Authority Envelope, Policy Boundaries & Use-vs-Edit Separation (Fixtures F, G, H)', () => {
  const ds = createAiSystemFixtureDataset();
  const agt014 = ds.agents.find((a) => a.id === 'AGT-014')!;
  const v12 = ds.agentRevisions.find((r) => r.id === 'agt-014-rev-v12')!;
  const budget = calculateAvailableBudget(ds.budgetAccounts[0], ds.budgetReservations);

  // 9-row Reference Permission Matrix for AGT-014 v1.2 distinguishes Allowed, Requires approval, Not granted, Explicitly denied, and Scope mismatch
  const envelope = resolveEffectiveAuthority({
    agent: agt014,
    revision: v12,
    workspaceId: 'VAS',
    permissionPolicies: ds.permissionPolicies,
    activePolicyRevisionId: 'v2.0',
    budgetSummary: budget,
  });
  assert.equal(envelope.length, 9);
  const byLabel = new Map(envelope.map((r) => [r.operationLabel, r.taskEffectiveState]));
  assert.equal(byLabel.get('Read approved scene brief'), 'allowed-by-policy');
  assert.equal(byLabel.get('Inspect staged image'), 'allowed-by-policy');
  assert.equal(byLabel.get('Produce review report'), 'allowed-by-policy');
  assert.equal(byLabel.get('Propose asset registration'), 'requires-approval');
  assert.equal(byLabel.get('Commit canonical asset registration'), 'not-granted');
  assert.equal(byLabel.get('Modify approved storyboard'), 'explicitly-denied');
  assert.equal(byLabel.get('Publish content'), 'explicitly-denied');
  assert.equal(byLabel.get('Change own instructions'), 'explicitly-denied');
  assert.equal(byLabel.get('Read another workspace'), 'scope-mismatch');

  // Fixture F & G on AGT-021 v0.9: mission exceeds authority (LINT-AUTH-002) and local-only + vision model policy has no eligible route
  const agt021 = ds.agents.find((a) => a.id === 'AGT-021')!;
  const rev021 = ds.agentRevisions.find((r) => r.id === 'agt-021-rev-v09')!;
  const m021 = ds.missions.find((m) => m.id === 'mis-agt-021-v09')!;
  const conflicts021 = detectConfigurationConflicts({
    agent: agt021,
    allAgents: ds.agents,
    revision: rev021,
    allRevisions: ds.agentRevisions,
    mission: m021,
    instructions: ds.instructions,
    instructionProfiles: ds.instructionProfiles,
    bindings: resolveCapabilityBindings(rev021, ds.capabilityBindings),
    permissionPolicies: ds.permissionPolicies,
    contracts: ds.contractSpecifications,
  });
  assert.equal(conflicts021.valid, false);
  assert.equal(
    conflicts021.findings.some((f) => f.ruleId === 'LINT-AUTH-002'),
    true,
  );

  const model021 = assessModelPolicyCompatibility({
    revision: rev021,
    workspaceId: 'VAS',
    modelPolicies: ds.modelPolicies,
    routes: ds.modelRoutes,
    models: ds.models,
    providers: ds.providers,
    pricingFixtures: ds.pricingFixtures,
  });
  assert.equal(model021.eligible, false);

  // Fixture H: Cross-workspace context request denied
  const agt011Rev = ds.agentRevisions.find((r) => r.id === 'agt-011-rev-v13')!;
  const crossWs = resolveContextRequirements({
    revision: agt011Rev,
    workspaceId: 'VAS',
    targetContextWorkspaceId: 'vas-workspace',
    scopeMode: 'workspace-operational',
    contextPolicies: ds.contextPolicies,
    memoryPolicies: ds.memoryPolicies,
    contextItems: ds.contextItems,
  });
  assert.equal(crossWs.resolved, false);
  assert.equal(crossWs.crossWorkspaceDenied, true);

  // Use-vs-Edit separation: invoker can request invocation, CANNOT edit drafts or approve releases
  assert.equal(
    evaluateAgentManagementPermission('creative-producer-invoker', 'request-invocation').allowed,
    true,
  );
  assert.equal(
    evaluateAgentManagementPermission('creative-producer-invoker', 'edit-agent-draft').allowed,
    false,
  );
  assert.equal(
    evaluateAgentManagementPermission('agent-engineer', 'request-release').allowed,
    false,
  );
  assert.equal(
    evaluateAgentManagementPermission('governance-lead', 'request-release').allowed,
    true,
  );
});

test('46.5 Council Minimality & Structured Handoff Guards (Fixtures J, K, L, R)', () => {
  const ds = createAiSystemFixtureDataset();
  const assessmentMap = buildAssessmentMap(ds);

  // Single-agent minimality: CP-MEDIA-REVIEW without independent critique or cross-domain coordination assigns 1 specialist and omits optional slots
  const cpMedia = ds.councilProfiles.find((c) => c.id === 'CP-MEDIA-REVIEW')!;
  const singlePreview = composeMinimalCouncil({
    profile: cpMedia,
    workspaceId: 'VAS',
    requiresIndependentCritique: false,
    requiresCrossDomainCoordination: false,
    availableBudgetMicrosUsd: 90_000,
    agents: ds.agents,
    revisions: ds.agentRevisions,
    allBindings: ds.capabilityBindings,
    assessmentsByRevisionId: assessmentMap,
    quarantines: ds.quarantines,
    modelPolicies: ds.modelPolicies,
    routes: ds.modelRoutes,
    models: ds.models,
    providers: ds.providers,
    pricingFixtures: ds.pricingFixtures,
  });
  assert.equal(singlePreview.result.kind, 'eligible');
  if (singlePreview.result.kind === 'eligible') {
    assert.equal(singlePreview.result.assignments.length, 1);
    assert.equal(singlePreview.recommendedPattern, 'single-agent');
    assert.equal(singlePreview.result.omittedOptionalRoleIds.length, 2);
  }

  // Fixture L: Council cannot satisfy strict model-diverse independent review -> blocked + human escalation
  const cpStrict = ds.councilProfiles.find((c) => c.id === 'CP-INDEP-STRICT')!;
  const strictPreview = composeMinimalCouncil({
    profile: cpStrict,
    workspaceId: 'VAS',
    requiresIndependentCritique: true,
    requiresCrossDomainCoordination: false,
    requireDistinctModelForIndependence: true,
    availableBudgetMicrosUsd: 90_000,
    agents: ds.agents,
    revisions: ds.agentRevisions,
    allBindings: ds.capabilityBindings,
    assessmentsByRevisionId: assessmentMap,
    quarantines: ds.quarantines,
    modelPolicies: ds.modelPolicies,
    routes: ds.modelRoutes,
    models: ds.models,
    providers: ds.providers,
    pricingFixtures: ds.pricingFixtures,
  });
  assert.equal(strictPreview.result.kind, 'blocked');
  assert.equal(strictPreview.independenceSatisfied, false);
  assert.equal(strictPreview.requiresHumanEscalation, true);

  // Fixture R: Quarantined agent AGT-031 excluded from CP-SHORTS-REPURPOSE -> incomplete with unfilled required role
  const cpShorts = ds.councilProfiles.find((c) => c.id === 'CP-SHORTS-REPURPOSE')!;
  const shortsPreview = composeMinimalCouncil({
    profile: cpShorts,
    workspaceId: 'VAS',
    requiresIndependentCritique: false,
    requiresCrossDomainCoordination: false,
    availableBudgetMicrosUsd: 90_000,
    agents: ds.agents,
    revisions: ds.agentRevisions,
    allBindings: ds.capabilityBindings,
    assessmentsByRevisionId: assessmentMap,
    quarantines: ds.quarantines,
    modelPolicies: ds.modelPolicies,
    routes: ds.modelRoutes,
    models: ds.models,
    providers: ds.providers,
    pricingFixtures: ds.pricingFixtures,
  });
  assert.equal(shortsPreview.result.kind, 'incomplete');
  assert.equal(
    shortsPreview.exclusions.some((ex) => ex.agentId === 'AGT-031'),
    true,
  );

  // Structured Handoffs: Valid return-result vs Fixture J depth exceeded vs Fixture K cycle vs Null grant authority escalation
  const runHandoff = (id: string) =>
    validateHandoff({
      handoff: ds.handoffs.find((h) => h.id === id)!,
      agents: ds.agents,
      revisions: ds.agentRevisions,
      contracts: ds.contractSpecifications,
      quarantines: ds.quarantines,
      delegationPolicies: ds.delegationPolicies,
      permissionPolicies: ds.permissionPolicies,
      executionGrants: ds.executionGrants,
      operationSnapshots: ds.operationSnapshots,
      operationContracts: ds.operationContracts,
      originatingActorAllowedOps: ['op-stage-review-report', 'op-request-asset-registration'],
      workspaceAllowedOps: ['op-stage-review-report', 'op-request-asset-registration'],
      parentTaskAllowedOps: ['op-stage-review-report'],
      authorizedContextSnapshotIds: ['cpkt-sc03-r7-01'],
      remainingBudgetMicrosUsd: 90_000,
      nowIso: '2026-12-05T10:00:00Z',
    });

  const hValid = runHandoff('HND-901-VALID');
  assert.equal(hValid.valid, true);
  assert.equal(hValid.responsibilityOwnerId, 'AGT-001');

  const hDepth = runHandoff('HND-902-DEPTH');
  assert.equal(hDepth.valid, false);
  assert.equal(
    hDepth.reasons.some((r) => r.includes('depth limit reached')),
    true,
  );

  const hCycle = runHandoff('HND-903-CYCLE');
  assert.equal(hCycle.valid, false);
  assert.equal(hCycle.cycleDetected, true);

  const hNullGrant = runHandoff('HND-904-NULL-GRANT');
  assert.equal(hNullGrant.valid, false);
});

test('46.6 Overlap Jaccard (Fixtures M & N), Capability Matrix, Capability Gaps & Boundary Collisions', () => {
  const ds = createAiSystemFixtureDataset();
  const assessmentMap = buildAssessmentMap(ds);

  // Empty capability sets -> not-comparable (never 100% similarity!)
  const emptyJaccard = calculateJaccardSimilarity([], []);
  assert.equal(emptyJaccard.comparability, 'not-comparable');
  assert.equal(emptyJaccard.similarityRatio, null);

  // Fixture M & N: AGT-014 v1.2 (5 caps) vs AGT-017 v1.0 (6 caps) share 4 of 7 union IDs = 57.14% + distinct authority scopes
  const agt014 = ds.agents.find((a) => a.id === 'AGT-014')!;
  const rev014 = ds.agentRevisions.find((r) => r.id === 'agt-014-rev-v12')!;
  const agt017 = ds.agents.find((a) => a.id === 'AGT-017')!;
  const rev017 = ds.agentRevisions.find((r) => r.id === 'agt-017-rev-v10')!;

  const overlap = assessAgentOverlap({
    leftAgent: agt014,
    leftRevision: rev014,
    leftMission: ds.missions.find((m) => m.id === 'mis-agt-014-v12'),
    leftBindings: resolveCapabilityBindings(rev014, ds.capabilityBindings),
    rightAgent: agt017,
    rightRevision: rev017,
    rightMission: ds.missions.find((m) => m.id === 'mis-agt-017-v10'),
    rightBindings: resolveCapabilityBindings(rev017, ds.capabilityBindings),
    consumerBindings: ds.consumerBindings,
    evaluationRuns: ds.evaluationRuns,
    workspaceId: 'VAS',
    scopeMode: 'workspace-operational',
  });

  const capIdDim = overlap.dimensions.find((d) => d.dimension === 'capability-identity')!;
  assert.equal(capIdDim.numerator, 4);
  assert.equal(capIdDim.denominator, 7);
  assert.equal((capIdDim.similarityRatio! * 100).toFixed(2), '57.14');

  // Missing behavioral evaluation on prototype AGT-017 stays not-comparable (never imputed as 0!)
  const behaviorDim = overlap.dimensions.find((d) => d.dimension === 'behavior')!;
  assert.equal(behaviorDim.comparability, 'not-comparable');
  assert.equal(behaviorDim.similarityRatio, null);
  assert.equal(overlap.classifications.includes('distinct-authority-requirements'), true);

  // Relationships redact foreign workspace consumer VSA-CONFIDENTIAL-EP04
  const rels = deriveAgentRelationships({
    selectedAgent: agt014,
    selectedRevision: rev014,
    allAgents: ds.agents,
    allRevisions: ds.agentRevisions,
    allBindings: ds.capabilityBindings,
    consumerBindings: ds.consumerBindings,
    roleBlueprints: ds.roleBlueprints,
    councilProfiles: ds.councilProfiles,
    delegationPolicies: ds.delegationPolicies,
    workspaceId: 'VAS',
    scopeMode: 'workspace-operational',
  });
  assert.equal(
    rels.some((e) => e.toLabel.includes('VSA-CONFIDENTIAL')),
    false,
  );
  assert.equal(
    rels.some((e) => e.evidenceRef === 'scope-redacted'),
    true,
  );

  // 11-dimension Capability Matrix covers all registered agents
  const revMap = new Map(
    ds.agents.map((a) => [
      a.id,
      ds.agentRevisions.find((r) => r.id === (a.defaultReleasedRevisionId ?? a.activeRevisionId))!,
    ]),
  );
  const matrix = buildAgentCapabilityMatrix({
    agents: ds.agents,
    revisionsByAgentId: revMap,
    allBindings: ds.capabilityBindings,
    assessmentsByRevisionId: assessmentMap,
  });
  assert.equal(matrix.length, ds.agents.length * ALL_CAPABILITY_MATRIX_DIMENSIONS.length);

  // Section 28 Media Authenticity Gap Detector escalates legal/canonical-commit items instead of spawning a new agent
  const gaps = detectCapabilityGaps({
    taskTitle: 'Media Authenticity Review',
    requirements: ds.mediaAuthenticityGapRequirements,
    agents: ds.agents,
    revisions: ds.agentRevisions,
    missions: ds.missions,
    allBindings: ds.capabilityBindings,
    capabilityRevisions: ds.capabilityRevisions,
    certificationReceipts: ds.certificationReceipts,
    permissionPolicies: ds.permissionPolicies,
    quarantines: ds.quarantines,
    workspaceId: 'VAS',
    currentPolicyRevisionId: 'v2.0',
  });
  assert.equal(gaps.orderedRecommendation.action, 'escalate-to-human');

  // Section 29 Boundary Collision Detector identifies Script proposal overlap between AGT-004 and AGT-005
  const collisions = detectBoundaryCollisions({
    agents: ds.agents,
    revisions: ds.agentRevisions,
    contracts: ds.contractSpecifications,
  });
  assert.ok(collisions.some((c) => c.canonicalOwnerModule === 'Script'));
});

test('46.7 & 46.8 Readiness Passport (4 Purposes, Fixtures A, B, Q), Breaking Diff (Fixture O), Migration (Fixtures P & T), Replacement (Fixture S) & Retirement', () => {
  const ds = createAiSystemFixtureDataset();
  const assessmentMap = buildAssessmentMap(ds);
  const budget = calculateAvailableBudget(ds.budgetAccounts[0], ds.budgetReservations);

  const checkReadiness = (
    agentId: string,
    revId: string,
    purpose: 'configuration' | 'evaluation-request' | 'release' | 'simulated-invocation',
  ) => {
    const agent = ds.agents.find((a) => a.id === agentId)!;
    const revision = ds.agentRevisions.find((r) => r.id === revId)!;
    return assessReadiness({
      agent,
      allAgents: ds.agents,
      revision,
      allRevisions: ds.agentRevisions,
      purpose,
      taskRef: null,
      workspaceId: 'VAS',
      scopeMode: 'workspace-operational',
      mission: ds.missions.find((m) => m.id === revision.missionRef?.entityId),
      instructions: ds.instructions,
      instructionProfiles: ds.instructionProfiles,
      bindings: resolveCapabilityBindings(revision, ds.capabilityBindings),
      bindingAssessments: assessmentMap.get(revision.id)!,
      contracts: ds.contractSpecifications,
      modelPolicies: ds.modelPolicies,
      routes: ds.modelRoutes,
      models: ds.models,
      providers: ds.providers,
      pricingFixtures: ds.pricingFixtures,
      contextPolicies: ds.contextPolicies,
      memoryPolicies: ds.memoryPolicies,
      contextItems: ds.contextItems,
      permissionPolicies: ds.permissionPolicies,
      quarantines: ds.quarantines,
      evaluationRuns: ds.evaluationRuns,
      releaseCandidates: ds.releaseCandidates,
      budgetSummary: budget,
      activePolicyRevisionId: 'v2.0',
      assessedAt: '2026-12-05T10:00:00Z',
    });
  };

  // Fixture A: AGT-014 v1.2 is eligible across all 4 purposes
  assert.equal(checkReadiness('AGT-014', 'agt-014-rev-v12', 'configuration').decision, 'eligible');
  assert.equal(checkReadiness('AGT-014', 'agt-014-rev-v12', 'release').decision, 'eligible');
  assert.equal(
    checkReadiness('AGT-014', 'agt-014-rev-v12', 'simulated-invocation').decision,
    'eligible',
  );

  // Fixture B: Valid draft AGT-005 v1.2-draft is configuration + evaluation-request eligible, but BLOCKED for release & simulated-invocation!
  assert.equal(checkReadiness('AGT-005', 'agt-005-rev-v12d', 'configuration').decision, 'eligible');
  assert.equal(
    checkReadiness('AGT-005', 'agt-005-rev-v12d', 'evaluation-request').decision,
    'eligible',
  );
  assert.equal(checkReadiness('AGT-005', 'agt-005-rev-v12d', 'release').decision, 'blocked');
  assert.equal(
    checkReadiness('AGT-005', 'agt-005-rev-v12d', 'simulated-invocation').decision,
    'blocked',
  );

  // Fixture Q: Stale mandatory evaluation receipt on AGT-019 v1.3-stale blocks release
  const staleRelease = checkReadiness('AGT-019', 'agt-019-rev-v13-stale', 'release');
  assert.equal(staleRelease.decision, 'blocked');
  assert.equal(staleRelease.checks.find((c) => c.dimension === 'reliability')?.outcome, 'stale');

  // Fixture O: Output schema missing continuityFindings breaks consumer compatibility
  const v12 = ds.agentRevisions.find((r) => r.id === 'agt-014-rev-v12')!;
  const v10 = ds.agentRevisions.find((r) => r.id === 'agt-014-rev-v10')!;
  const diffO = compareAgentRevisionsV21({
    baseline: v12,
    candidate: v10,
    baselineMission: ds.missions.find((m) => m.id === 'mis-agt-014-v12'),
    candidateMission: ds.missions.find((m) => m.id === 'mis-agt-014-v12'),
    baselineBindings: resolveCapabilityBindings(v12, ds.capabilityBindings),
    candidateBindings: resolveCapabilityBindings(v10, ds.capabilityBindings),
    contracts: ds.contractSpecifications,
  });
  assert.equal(diffO.hasBreakingChange, true);

  const impactO = assessConsumerImpact({
    agent: ds.agents.find((a) => a.id === 'AGT-014')!,
    candidateRevision: v10,
    candidateBindings: resolveCapabilityBindings(v10, ds.capabilityBindings),
    candidateBindingAssessments: assessmentMap.get(v10.id)!,
    contracts: ds.contractSpecifications,
    consumerBindings: ds.consumerBindings,
    quarantines: ds.quarantines,
    workspaceId: 'VAS',
    scopeMode: 'workspace-operational',
  });
  assert.equal(
    impactO.some((i) => i.impact === 'confirmed-compatibility-failure'),
    true,
  );

  // Fixture T: Stale consumer binding invalidates migration proposal MIG-402-STALE
  const staleProp = ds.migrationProposals.find((p) => p.id === 'MIG-402-STALE')!;
  const cbAnalyze = ds.consumerBindings.find((c) => c.id === staleProp.consumerBindingId);
  const rev019 = ds.agentRevisions.find((r) => r.id === 'agt-019-rev-v12')!;
  const migCheck = validateMigrationProposal({
    proposal: staleProp,
    consumerBinding: cbAnalyze,
    targetAgent: ds.agents.find((a) => a.id === 'AGT-019'),
    targetRevision: rev019,
    targetBindings: resolveCapabilityBindings(rev019, ds.capabilityBindings),
    targetBindingAssessments: assessmentMap.get(rev019.id)!,
    contracts: ds.contractSpecifications,
    evaluationRuns: ds.evaluationRuns,
    quarantines: ds.quarantines,
    activePolicyRevisionId: 'v2.0',
  });
  assert.equal(migCheck.nextStatus, 'stale');
  assert.equal(migCheck.canOwnerAccept, false);

  // Fixture S: No eligible replacement exists for AGT-011 wardrobe continuity specialist
  const agt011 = ds.agents.find((a) => a.id === 'AGT-011')!;
  const rev011 = ds.agentRevisions.find((r) => r.id === 'agt-011-rev-v13')!;
  const rep011 = assessReplacementEligibility({
    unavailableAgent: agt011,
    unavailableRevision: rev011,
    unavailableMission: ds.missions.find((m) => m.id === 'mis-agt-011-v13'),
    unavailableBindings: resolveCapabilityBindings(rev011, ds.capabilityBindings),
    workspaceId: 'VAS',
    maxCostMicrosUsd: 70_000,
    allAgents: ds.agents,
    allRevisions: ds.agentRevisions,
    allMissions: ds.missions,
    allBindings: ds.capabilityBindings,
    assessmentsByRevisionId: assessmentMap,
    contracts: ds.contractSpecifications,
    modelPolicies: ds.modelPolicies,
    routes: ds.modelRoutes,
    models: ds.models,
    providers: ds.providers,
    pricingFixtures: ds.pricingFixtures,
    evaluationRuns: ds.evaluationRuns,
    quarantines: ds.quarantines,
    activePolicyRevisionId: 'v2.0',
  });
  assert.equal(rep011.recommendation, 'no-eligible-replacement');
  assert.equal(rep011.selectedSubstituteRef, null);

  // Retirement planner preserves historical runs and blocks full retirement while pinned consumers remain
  const agt014 = ds.agents.find((a) => a.id === 'AGT-014')!;
  const retirePlan = planAgentRetirement({
    agent: agt014,
    targetAvailability: 'retired',
    reason: 'Test retirement guard',
    revisions: ds.agentRevisions,
    consumerBindings: ds.consumerBindings,
    councilProfiles: ds.councilProfiles,
    runs: ds.runs,
    replacementAssessment: rep011,
  });
  assert.equal(retirePlan.canCompleteWithoutBreakingPins, false);
  assert.ok(retirePlan.historicalRunIdsPreserved.includes('RUN-2041'));
});

test('46.9 Manifest Import Security & Sanitized Export (Fixture I)', () => {
  const ds = createAiSystemFixtureDataset();
  const wsIds = AI_SYSTEM_WORKSPACES.map((w) => w.id);

  // Fixture I: Untrusted manifest attempting to grant permissions and force released status has privileges stripped and enters strictly as draft
  const untrustedCheck = validateAgentManifest({
    rawJson: ds.sampleUntrustedPrivilegeManifestJson,
    conflictMode: 'create-new-draft-identity',
    authorizedWorkspaceIds: wsIds,
    existingAgents: ds.agents,
    existingRevisions: ds.agentRevisions,
    capabilityRevisions: ds.capabilityRevisions,
    instructions: ds.instructions,
    contracts: ds.contractSpecifications,
    modelPolicies: ds.modelPolicies,
    contextPolicies: ds.contextPolicies,
    memoryPolicies: ds.memoryPolicies,
    permissionPolicies: ds.permissionPolicies,
  });
  assert.equal(untrustedCheck.acceptedAsDraft, true);
  assert.ok(untrustedCheck.strippedPrivilegeClaims.length >= 2);
  assert.equal(
    untrustedCheck.issues.some((i) => i.code === 'prohibited-permission-grant'),
    true,
  );

  // Embedded API key / secret is hard-blocked
  const secretCheck = validateAgentManifest({
    rawJson: ds.sampleSecretRejectedManifestJson,
    conflictMode: 'create-new-draft-identity',
    authorizedWorkspaceIds: wsIds,
    existingAgents: ds.agents,
    existingRevisions: ds.agentRevisions,
    capabilityRevisions: ds.capabilityRevisions,
    instructions: ds.instructions,
    contracts: ds.contractSpecifications,
    modelPolicies: ds.modelPolicies,
    contextPolicies: ds.contextPolicies,
    memoryPolicies: ds.memoryPolicies,
    permissionPolicies: ds.permissionPolicies,
  });
  assert.equal(secretCheck.acceptedAsDraft, false);
  assert.equal(
    secretCheck.issues.some((i) => i.code === 'prohibited-secret-or-credential'),
    true,
  );

  // Duplicate identity under reject-on-conflict is blocked without overwriting released AGT-014
  const agt014 = ds.agents.find((a) => a.id === 'AGT-014')!;
  const v12 = ds.agentRevisions.find((r) => r.id === 'agt-014-rev-v12')!;
  const exported = sanitizeManifestExport({
    agent: agt014,
    revision: v12,
    mission: ds.missions.find((m) => m.id === 'mis-agt-014-v12')!,
    bindings: resolveCapabilityBindings(v12, ds.capabilityBindings),
    exportedAt: '2026-12-05T12:00:00Z',
  });
  assert.equal(exported.sanitized, true);
  const exportedJson = JSON.stringify(exported);
  assert.equal(exportedJson.includes('sk-live-'), false);
  assert.equal(exportedJson.includes('GRT-400'), false);

  const dupConflictCheck = validateAgentManifest({
    rawJson: exportedJson,
    conflictMode: 'reject-on-conflict',
    authorizedWorkspaceIds: wsIds,
    existingAgents: ds.agents,
    existingRevisions: ds.agentRevisions,
    capabilityRevisions: ds.capabilityRevisions,
    instructions: ds.instructions,
    contracts: ds.contractSpecifications,
    modelPolicies: ds.modelPolicies,
    contextPolicies: ds.contextPolicies,
    memoryPolicies: ds.memoryPolicies,
    permissionPolicies: ds.permissionPolicies,
  });
  assert.equal(dupConflictCheck.acceptedAsDraft, false);
  assert.equal(
    dupConflictCheck.issues.some((i) => i.code === 'duplicate-identity'),
    true,
  );
});

test('burn after use verifies AES-GCM binding, non-extractable key and one-time consumption', async () => {
  const transient = memoryContextStorage();
  const persisted = memoryContextStorage();
  const registry = new ContextLifetimeRegistry(transient, persisted);
  const now = '2026-12-24T12:00:00.000Z';
  const scope = { workspaceId: 'workspace-a', agentRef: 'agent-a' };
  const meta = await registry.create({
    ...scope,
    runRef: 'run-a',
    payload: 'sensitive local context',
    policy: { ...defaultWorkspaceContextPolicy },
    nowIso: now,
  });
  const stored = transient.get(meta.storageKey!);
  assert.ok(stored && !stored.includes('sensitive local context'));
  await assert.rejects(
    registry.read(meta.contextId, { ...scope, workspaceId: 'workspace-b' }, now),
    /binding mismatch/,
  );
  const key = await generateSessionKey();
  assert.equal(key.extractable, false);
  await assert.rejects(crypto.subtle.exportKey('raw', key));
  const sealed = await sealPayload(key, 'secret', 'a');
  await assert.rejects(openPayload(key, sealed, 'b'));
  await assert.rejects(openPayload(key, { ivB64: 'bad', ciphertextB64: 'bad' }), /Invalid/);
  assert.equal(await registry.consume(meta.contextId, scope, now), 'sensitive local context');
  assert.equal(transient.get(meta.storageKey!), null);
  await assert.rejects(registry.read(meta.contextId, scope, now), /burned/);
  registry.burn(meta.contextId, 'manual', now);
  assert.equal(registry.audit.length, 1);
  assert.equal(registry.audit[0].keyDestroyed, true);
  assert.equal(registry.audit[0].neverClaimsDeletedEverywhere, true);
});

test('TTL, persistent review, scoped run burn and reload preserve only permitted contexts', async () => {
  const transient = memoryContextStorage();
  const persistent = memoryContextStorage();
  const scope = { workspaceId: 'workspace-a', agentRef: 'agent-a' };
  const now = '2026-12-24T12:00:00.000Z';
  const after = '2026-12-24T12:01:00.000Z';
  const retired: string[] = [];
  const registry = new ContextLifetimeRegistry(
    transient,
    persistent,
    () => {},
    (meta) => retired.push(meta.requestId ?? ''),
  );
  const create = (policy: WorkspaceContextPolicy, workspaceId = scope.workspaceId) =>
    registry.create({
      ...scope,
      workspaceId,
      runRef: 'run-1',
      requestId: 'request-1',
      payload: 'payload',
      policy,
      nowIso: now,
    });
  const burn = await create({ ...defaultWorkspaceContextPolicy });
  const other = await create({ ...defaultWorkspaceContextPolicy }, 'workspace-b');
  const ttl = await create({
    ...defaultWorkspaceContextPolicy,
    defaultLifetime: 'ttl',
    ttlMinutes: 1,
  });
  const durable = await create({
    ...defaultWorkspaceContextPolicy,
    defaultLifetime: 'persistent',
    persistentJustification: 'Reviewed research',
    reviewCadenceDays: 1,
  });
  assert.equal(registry.burnForRun(scope.workspaceId, 'run-1', 'used', now), 1);
  assert.deepEqual(retired, ['request-1']);
  await assert.rejects(registry.read(burn.contextId, scope, now), /burned/);
  assert.equal(
    await registry.read(other.contextId, { ...scope, workspaceId: 'workspace-b' }, now),
    'payload',
  );
  assert.equal(await registry.read(ttl.contextId, scope, now), 'payload');
  assert.equal(registry.sweep(after), 1);
  await assert.rejects(registry.read(ttl.contextId, scope, after), /burned/);
  registry.endSession(after);
  const reload = new ContextLifetimeRegistry();
  reload.configureStorage(transient, persistent);
  assert.equal(reload.contexts.length, 1);
  assert.equal(await reload.read(durable.contextId, scope, after), 'payload');
  assert.equal(reload.pendingReviews('2026-12-25T12:00:00.000Z').length, 1);
  reload.review(durable.contextId, scope, '2026-12-25T12:00:00.000Z');
  assert.equal(reload.pendingReviews('2026-12-25T12:00:00.000Z').length, 0);
  assert.equal(reload.audit.length, 3);
  assert.equal(new Set(reload.audit.map((entry) => entry.id)).size, 3);
});

test('burned request history cannot be restored through either draft stack', () => {
  const undo = [
    { requestId: 'burned', content: 'secret' },
    { requestId: 'other', content: 'keep' },
  ];
  const redo = [
    { requestId: 'other', content: 'keep' },
    { requestId: 'burned', content: 'secret' },
  ];
  assert.deepEqual(purgeContextDraftHistory(undo, 'burned'), [
    { requestId: 'other', content: 'keep' },
  ]);
  assert.deepEqual(purgeContextDraftHistory(redo, 'burned'), [
    { requestId: 'other', content: 'keep' },
  ]);
});

test('session-end and policy change cancel pending encryption', async () => {
  const registry = new ContextLifetimeRegistry();
  const input = {
    workspaceId: 'a',
    agentRef: 'b',
    runRef: null,
    payload: 'secret',
    policy: { ...defaultWorkspaceContextPolicy },
    nowIso: '2026-12-24T12:00:00.000Z',
  };
  const pending = registry.create(input);
  registry.endSession(input.nowIso);
  await assert.rejects(pending, /changed/);
  const next = registry.create(input);
  registry.burnForWorkspace('a', 'policy-change', input.nowIso);
  await assert.rejects(next, /changed/);
  assert.equal(registry.contexts.length, 0);
});
