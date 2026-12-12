import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aiSystemPages,
  aiSystemPageForPath,
  AI_SYSTEM_DEFAULT_HREF,
} from '../src/lib/ai-system/navigation.ts';
import { FUTURE_AI_RUNTIME_GATE } from '../src/lib/ai-system/domain.ts';
import {
  applyRunEvent,
  buildContextPacket,
  calculateAvailableBudget,
  calculateCapabilityBlastRadius,
  calculateTraceWallClockMs,
  compareAgentRevisions,
  compareEvaluationResults,
  computeOperationFingerprint,
  createDraftAgentRevision,
  detectCapabilityCollisions,
  evaluateAgentEligibility,
  evaluateCancellationOutcome,
  evaluateCertification,
  evaluateCouncilStopConditions,
  evaluateMandatoryReleaseGates,
  evaluatePermissionPolicy,
  evaluateRollbackEligibility,
  evaluateStopConditions,
  projectCapabilityRows,
  reconcileExternalJob,
  reconcileReservation,
  replayRunWithFixtures,
  routeModelRequest,
  selectCouncilPattern,
  validateAgentRevision,
  validateApprovalBinding,
  validateBudgetReservation,
  validateDelegation,
  validateDomainCommand,
  validateExecutionGrant,
  validateInvocationContract,
  validateOperationSnapshot,
  validateReleaseApproval,
  validateRetryEligibility,
  validateRunTransition,
} from '../src/lib/ai-system/engines.ts';
import {
  createAiSystemFixtureDataset,
  FIXTURE_SCENARIOS_A_TO_V,
} from '../src/lib/ai-system/fixtures.ts';
import { registrySnapshot } from '../src/lib/ai-system/registry.generated.ts';

test('AI System V20 navigation exposes 9 canonical destinations and resolves /ai-system root', () => {
  assert.equal(aiSystemPages.length, 9);
  assert.equal(aiSystemPageForPath('/ai-system')?.href, AI_SYSTEM_DEFAULT_HREF);
  assert.equal(aiSystemPageForPath('/ai-system/')?.href, AI_SYSTEM_DEFAULT_HREF);
  assert.deepEqual(
    aiSystemPages.map((p) => p.id),
    [
      'command-center',
      'agents',
      'skills-tools',
      'models',
      'providers',
      'context-memory',
      'governance',
      'runs-observability',
      'evolution-lab',
    ],
  );
  assert.equal(FIXTURE_SCENARIOS_A_TO_V.length, 22);
  assert.equal(FUTURE_AI_RUNTIME_GATE.status, 'not-implemented-in-frontend');
});

test('42.1 Agent & Capability Governance: immutable releases, non-LLM validator, prototype/missing-dep/quarantine blocks, and 0 script-to-tool inflation', () => {
  const ds = createAiSystemFixtureDataset();

  // Curated specialist registry (13 P0+P1 canonical agents across V20/V21, NOT 306 agents!)
  assert.equal(ds.agents.length, 13);
  assert.equal(ds.skillsMapSummary.totalMappedSkills, 306);
  assert.equal(ds.skillsMapSummary.totalScriptFiles, 1932);
  assert.equal(ds.skillsMapSummary.meanAuditQuality, 95.5);

  // Released revision immutability
  const v12 = ds.agentRevisions.find((r) => r.id === 'agt-014-rev-v12')!;
  const mutatedAttempt = { ...v12, mission: 'Silently overwritten mission' };
  const immutabilityCheck = validateAgentRevision(mutatedAttempt, ds.agentRevisions);
  assert.equal(immutabilityCheck.valid, false);
  assert.ok(immutabilityCheck.reasons.some((r) => r.includes('immutable')));

  const draft = createDraftAgentRevision(v12, {
    newRevisionId: 'agt-014-draft-test',
    newVersion: 'v1.2-draft.1',
    mission: 'Updated mission in isolated draft',
    changeSummary: 'Branched draft',
    createdAt: '2026-12-05T08:00:00Z',
  });
  assert.equal(draft.releaseStatus, 'draft');
  assert.equal(draft.parentRevisionId, v12.id);
  assert.equal(v12.mission.startsWith('Review staged media'), true);

  // Deterministic non-LLM validator check
  const detAgent = ds.agents.find((a) => a.id === 'AGT-027')!;
  const detRev = ds.agentRevisions.find((r) => r.id === 'agt-027-rev-v10')!;
  assert.equal(detRev.executionBacking, 'deterministic-validator');
  assert.equal(detRev.defaultWriteAuthority, 'none');
  assert.equal(
    evaluateAgentEligibility(detAgent, detRev, 'VAS', ds.capabilityRevisions, ds.quarantines)
      .eligible,
    true,
  );

  // Fixture A: Eligible single-agent specialist AGT-014 v1.2
  const agt014 = ds.agents.find((a) => a.id === 'AGT-014')!;
  assert.equal(
    evaluateAgentEligibility(agt014, v12, 'VAS', ds.capabilityRevisions, ds.quarantines).eligible,
    true,
  );

  // Fixture T: Quarantined capability blocks dependent agent AGT-031 without deleting historical runs
  const agt031 = ds.agents.find((a) => a.id === 'AGT-031')!;
  const rev031 = ds.agentRevisions.find((r) => r.id === 'agt-031-rev-v08')!;
  const elig031 = evaluateAgentEligibility(
    agt031,
    rev031,
    'VAS',
    ds.capabilityRevisions,
    ds.quarantines,
  );
  assert.equal(elig031.eligible, false);
  assert.equal(elig031.dependencyHealth, 'quarantined-dependency');
  assert.ok(ds.runs.length >= 7);

  // 1,932 script references do NOT become duplicate callable tools
  const snapshotStats = new Map(
    registrySnapshot.skills.map((s) => [
      s.id,
      { quality: s.quality, findingCount: s.findingCount, scriptCount: s.scriptCount },
    ]),
  );
  const rows = projectCapabilityRows(
    ds.capabilityIdentities,
    ds.capabilityRevisions,
    ds.certificationReceipts,
    snapshotStats,
  );
  assert.equal(rows.filter((r) => r.kind === 'tool').length, 4);

  // Fixture D: Prototype skill with 100 audit quality and 0 findings is NOT certified
  const protoRev = ds.capabilityRevisions.find(
    (r) => r.capabilityId === 'scene-prompt-packager-skill',
  )!;
  const protoCert = evaluateCertification(
    protoRev,
    ds.certificationReceipts,
    ds.capabilityRevisions,
    'v2.0',
  );
  assert.equal(protoCert.eligibleForCertification, false);

  const protoInvoke = validateInvocationContract({
    capabilityId: 'scene-prompt-packager-skill',
    expectedRevisionId: protoRev.id,
    revisions: ds.capabilityRevisions,
    receipts: ds.certificationReceipts,
    quarantines: ds.quarantines,
    schemas: ds.schemas,
    providedInputKeys: ['sceneId', 'sceneRevision', 'aspectRatio', 'visualObjective'],
    permissionEffect: 'allow',
    hasValidExecutionGrant: true,
    availableBudgetMicrosUsd: 100_000,
    requiredCostMicrosUsd: 10_000,
    providerAvailable: true,
    currentPolicyRevisionId: 'v2.0',
  });
  assert.equal(protoInvoke.status, 'capability-unverified');

  // Fixture E: Released mock capability with disabled dependency blocks invocation
  const handoffRev = ds.capabilityRevisions.find(
    (r) => r.capabilityId === 'video-editor-handoff-skill',
  )!;
  const handoffInvoke = validateInvocationContract({
    capabilityId: 'video-editor-handoff-skill',
    expectedRevisionId: handoffRev.id,
    revisions: ds.capabilityRevisions,
    receipts: ds.certificationReceipts,
    quarantines: ds.quarantines,
    schemas: ds.schemas,
    providedInputKeys: ['sceneId', 'sceneRevision', 'aspectRatio', 'visualObjective'],
    permissionEffect: 'allow',
    hasValidExecutionGrant: true,
    availableBudgetMicrosUsd: 100_000,
    requiredCostMicrosUsd: 10_000,
    providerAvailable: true,
    currentPolicyRevisionId: 'v2.0',
  });
  assert.equal(handoffInvoke.status, 'missing-dependency');

  // Collisions & Blast Radius preserve exact pinned revisions
  const collisions = detectCapabilityCollisions(ds.capabilityIdentities, ds.capabilityRevisions);
  assert.ok(collisions.length >= 1);
  const blast = calculateCapabilityBlastRadius('generated-media-review-skill', 'quarantined', {
    agentRevisions: ds.agentRevisions,
    councilSessions: ds.councilSessions,
    capabilityRevisions: ds.capabilityRevisions,
    runs: ds.runs,
    approvals: ds.approvalRequests,
    snapshots: ds.operationSnapshots,
  });
  assert.equal(blast.preservesPinnedRevisions, true);
  assert.ok(blast.affectedAgentRevisionIds.includes('agt-014-rev-v12'));
});

test('Council Selection Policy & Delegation Guardrails (Fixtures A, B, C)', () => {
  const ds = createAiSystemFixtureDataset();

  assert.equal(
    selectCouncilPattern({
      deterministicValidatorAvailable: true,
      requiredCapabilityCount: 1,
      requiresIndependentCritique: false,
      crossDomainCoordination: false,
      riskLevel: 'low',
      unresolvedPolicyConflict: false,
      availableBudgetMicrosUsd: 50_000,
      minSingleAgentCostMicrosUsd: 10_000,
      minCouncilCostMicrosUsd: 30_000,
      maxLatencyMs: 3000,
    }).recommendedMode,
    'deterministic-pipeline',
  );

  // Fixture B: Bounded Producer–Critic council
  assert.equal(
    selectCouncilPattern({
      deterministicValidatorAvailable: false,
      requiredCapabilityCount: 2,
      requiresIndependentCritique: true,
      crossDomainCoordination: false,
      riskLevel: 'moderate',
      unresolvedPolicyConflict: false,
      availableBudgetMicrosUsd: 90_000,
      minSingleAgentCostMicrosUsd: 18_000,
      minCouncilCostMicrosUsd: 42_000,
      maxLatencyMs: 6000,
    }).recommendedMode,
    'producer-critic',
  );

  // Fixture C: Unauthorized delegation rejected when operation exceeds caller/agent/grant envelope
  const delCheck = validateDelegation({
    callerAllowedOperations: ['op-stage-review-report'],
    workspaceAllowedOperations: ['op-stage-review-report', 'op-request-asset-registration'],
    taskAllowedOperations: ['op-stage-review-report'],
    receivingAgentAllowedOperations: ['op-stage-review-report'],
    grantAllowedOperations: ['op-stage-review-report'],
    requestedOperationIds: ['op-request-asset-registration'],
    callerWorkspaceId: 'VAS',
    targetWorkspaceId: 'VAS',
    currentDelegationDepth: 3,
    currentActiveAgents: 2,
    runPolicy: ds.runPolicies[0],
    receivingAgentEligibility: {
      eligible: true,
      dependencyHealth: 'healthy',
      reasons: [],
    },
  });
  assert.equal(delCheck.allowed, false);

  const budgetSummary = calculateAvailableBudget(ds.budgetAccounts[0], ds.budgetReservations);
  const stopCheck = evaluateCouncilStopConditions(
    { ...ds.councilSessions[0], reviewRoundsCompleted: 2 },
    ds.runPolicies[0],
    budgetSummary,
  );
  assert.equal(stopCheck.shouldTerminate, true);
});

test('42.2 Eligibility-First Model Routing: privacy, modalities, capacity, unknown cost, and approved fallbacks (Fixtures F & G)', () => {
  const ds = createAiSystemFixtureDataset();

  // Fixture F: Local-only task requiring vision -> Blocked (No eligible route)
  const localVision = routeModelRequest(
    {
      workspaceId: 'VAS',
      taskRef: { entityId: 'T-1', revisionId: 'r1' },
      requiredCapabilities: ['text', 'vision'],
      privacy: 'local-only',
      allowedProviderIds: [
        'prv-local-llama-runtime',
        'prv-cloud-beta-vision',
        'prv-cloud-alpha-inference',
      ],
      estimatedInputTokens: 3000,
      reservedOutputTokens: 1024,
      maxCostMicrosUsd: 50_000,
      maxLatencyMs: 5000,
      preference: 'balanced',
    },
    ds.modelRoutes,
    ds.models,
    ds.providers,
    ds.pricingFixtures,
  );
  assert.equal(localVision.kind, 'blocked');

  // Fixture G: Context exceeds model capacity -> Blocked
  const contextOverflow = routeModelRequest(
    {
      workspaceId: 'VAS',
      taskRef: { entityId: 'T-2', revisionId: 'r1' },
      requiredCapabilities: ['text', 'vision'],
      privacy: 'approved-cloud',
      allowedProviderIds: ['prv-cloud-alpha-inference'],
      estimatedInputTokens: 205_000,
      reservedOutputTokens: 4096,
      maxCostMicrosUsd: 900_000,
      maxLatencyMs: 8000,
      preference: 'quality',
    },
    ds.modelRoutes,
    ds.models,
    ds.providers,
    ds.pricingFixtures,
  );
  assert.equal(contextOverflow.kind, 'blocked');
  assert.ok(contextOverflow.excludedRoutes.some((e) => e.stepFailed === 'context-capacity'));

  // Advertised-only capability -> review-required (not silently verified)
  const advertisedVideo = routeModelRequest(
    {
      workspaceId: 'VAS',
      taskRef: { entityId: 'T-3', revisionId: 'r1' },
      requiredCapabilities: ['video-understanding'],
      privacy: 'approved-cloud',
      allowedProviderIds: ['prv-cloud-beta-vision'],
      estimatedInputTokens: 6000,
      reservedOutputTokens: 2048,
      maxCostMicrosUsd: null,
      maxLatencyMs: 8000,
      preference: 'balanced',
    },
    ds.modelRoutes,
    ds.models,
    ds.providers,
    ds.pricingFixtures,
  );
  assert.equal(advertisedVideo.kind, 'review-required');

  // Preferred provider unavailable -> routes only to approved fallback
  const routesWithBetaDown = ds.modelRoutes.map((r) =>
    r.id === 'route-beta-vision-pro' ? { ...r, availability: 'unavailable' as const } : r,
  );
  const fallbackSelected = routeModelRequest(
    {
      workspaceId: 'VAS',
      taskRef: { entityId: 'T-4', revisionId: 'r1' },
      requiredCapabilities: ['text', 'vision', 'structured-output'],
      privacy: 'approved-cloud',
      allowedProviderIds: ['prv-cloud-beta-vision', 'prv-cloud-alpha-inference'],
      estimatedInputTokens: 5640,
      reservedOutputTokens: 2048,
      maxCostMicrosUsd: 65_000,
      maxLatencyMs: 6000,
      preference: 'quality',
      approvedFallbackRouteIds: ['route-alpha-vision-std'],
    },
    routesWithBetaDown,
    ds.models,
    ds.providers,
    ds.pricingFixtures,
  );
  assert.equal(fallbackSelected.kind, 'selected');
  if (fallbackSelected.kind === 'selected') {
    assert.equal(fallbackSelected.routeId, 'route-alpha-vision-std');
  }
});

test('42.3 Governance: default-deny, deny-overrides-allow, non-cumulative authority, fingerprint tamper, single-use replay & idempotency (Fixtures J, K, L)', () => {
  const ds = createAiSystemFixtureDataset();
  const pol = ds.permissionPolicies[0];

  // Non-cumulative authority: AGT-014 has 'execute-with-approval' rule for registration, NOT 'stage'
  const nonCumulative = evaluatePermissionPolicy(
    {
      actorRef: { kind: 'agent', id: 'AGT-014' },
      agentRevisionRef: { entityId: 'AGT-014', revisionId: 'agt-014-rev-v12' },
      workspaceId: 'VAS',
      targetWorkspaceId: 'VAS',
      projectId: 'proj-sc03-departure',
      operationContractId: 'op-request-asset-registration',
      resourceKind: 'staged-artifact',
      resourceId: 'ART-STG-901',
      expectedResourceRevisionId: 'r1',
      actualResourceRevisionId: 'r1',
      targetOwner: 'Library',
      providerId: 'prv-cloud-beta-vision',
      dataClassification: 'workspace-internal',
      requestedAuthorityMode: 'stage',
      evaluatedAt: '2026-12-05T09:00:00Z',
    },
    pol,
    ['VAS'],
  );
  assert.equal(nonCumulative.effect, 'deny');
  assert.equal(nonCumulative.precedenceLayerTriggered, 'default-deny');

  // Safety prohibition overrides human approval
  const prohibited = evaluatePermissionPolicy(
    {
      actorRef: { kind: 'agent', id: 'AGT-014' },
      agentRevisionRef: { entityId: 'AGT-014', revisionId: 'agt-014-rev-v12' },
      workspaceId: 'VAS',
      targetWorkspaceId: 'VAS',
      projectId: 'proj-sc03-departure',
      operationContractId: 'op-autonomous-self-modify',
      resourceKind: 'agent',
      resourceId: 'AGT-014',
      expectedResourceRevisionId: 'v1.2',
      actualResourceRevisionId: 'v1.2',
      targetOwner: 'AI System',
      providerId: null,
      dataClassification: 'workspace-internal',
      requestedAuthorityMode: 'execute-with-approval',
      evaluatedAt: '2026-12-05T09:00:00Z',
      humanApprovalPresent: true,
    },
    pol,
    ['VAS'],
  );
  assert.equal(prohibited.effect, 'deny');
  assert.equal(prohibited.precedenceLayerTriggered, 'system-safety');

  // Explicit deny rule overrides allow
  const explicitDeny = evaluatePermissionPolicy(
    {
      actorRef: { kind: 'agent', id: 'AGT-004' },
      agentRevisionRef: { entityId: 'AGT-004', revisionId: 'agt-004-rev-v14' },
      workspaceId: 'VAS',
      targetWorkspaceId: 'VAS',
      projectId: 'proj-sc03-departure',
      operationContractId: 'op-stage-generated-media',
      resourceKind: 'scene',
      resourceId: 'SC-99-RESTRICTED',
      expectedResourceRevisionId: 'r1',
      actualResourceRevisionId: 'r1',
      targetOwner: 'Media Staging',
      providerId: 'prv-comfy-media-engine',
      dataClassification: 'workspace-internal',
      requestedAuthorityMode: 'execute-with-approval',
      evaluatedAt: '2026-12-05T09:00:00Z',
    },
    pol,
    ['VAS'],
  );
  assert.equal(explicitDeny.effect, 'deny');
  assert.equal(explicitDeny.precedenceLayerTriggered, 'explicit-deny');

  // Fixture J: Stale resource revision invalidates snapshot & approval
  const staleSnap = ds.operationSnapshots.find((s) => s.id === 'SNAP-302-STALE')!;
  const genContract = ds.operationContracts.find((c) => c.id === 'op-stage-generated-media')!;
  const staleSnapCheck = validateOperationSnapshot(staleSnap, genContract, 'r7', 'v2.0');
  assert.equal(staleSnapCheck.valid, false);

  const apr300 = ds.approvalRequests.find((a) => a.id === 'APR-300')!;
  const rcp300 = ds.approvalReceipts.find((r) => r.id === 'RCP-300')!;
  const snap300 = ds.operationSnapshots.find((s) => s.id === 'SNAP-300')!;
  assert.equal(
    validateApprovalBinding(apr300, rcp300, snap300, '2026-12-05T09:00:00Z').valid,
    true,
  );

  // Fixture L: Single-use consumed grant replay rejected
  const grt400 = ds.executionGrants.find((g) => g.id === 'GRT-400')!;
  const replayCheck = validateExecutionGrant(grt400, snap300, {
    runId: snap300.runId,
    workspaceId: snap300.workspaceId,
    targetResourceRef: snap300.targetResourceRef,
    validatedParameters: snap300.validatedParameters,
    providerRouteId: snap300.providerRouteId,
    externalDestinationRefs: snap300.externalDestinationRefs,
    requestedCostMicrosUsd: 25_000,
    currentResourceRevisionId: 'r7',
    currentPolicyRevisionId: 'v2.0',
    permissionEffect: 'require-approval',
    availableBudgetMicrosUsd: 200_000,
    currentTimeIso: '2026-12-05T09:00:00Z',
  });
  assert.equal(replayCheck.valid, false);
  assert.ok(replayCheck.reasons.some((r) => r.includes('replay rejected')));

  // Fixture K: Parameter or external destination tamper invalidates active grant GRT-401
  const grt401 = ds.executionGrants.find((g) => g.id === 'GRT-401')!;
  const snap301 = ds.operationSnapshots.find((s) => s.id === 'SNAP-301')!;
  const tamperCheck = validateExecutionGrant(grt401, snap301, {
    runId: snap301.runId,
    workspaceId: snap301.workspaceId,
    targetResourceRef: snap301.targetResourceRef,
    validatedParameters: {
      artifactId: 'ART-STG-999-TAMPERED',
      sceneId: 'SC-03',
      reviewReportId: 'REV-RPT-901',
    },
    providerRouteId: snap301.providerRouteId,
    externalDestinationRefs: ['prv-unauthorized-dest'],
    requestedCostMicrosUsd: 17_000,
    currentResourceRevisionId: 'r1',
    currentPolicyRevisionId: 'v2.0',
    permissionEffect: 'require-approval',
    availableBudgetMicrosUsd: 200_000,
    currentTimeIso: '2026-12-05T09:00:00Z',
  });
  assert.equal(tamperCheck.valid, false);
  assert.ok(tamperCheck.reasons.some((r) => r.includes('fingerprint differs')));

  // Duplicate idempotencyKey blocked at Domain Command Gateway
  const dupReceipt = validateDomainCommand(
    {
      id: 'CMD-DUP-TEST',
      kind: 'stage-generated-media',
      workspaceId: 'VAS',
      projectId: 'proj-sc03-departure',
      runId: 'RUN-2041',
      targetOwner: 'Media Staging',
      targetResourceRef: { entityId: 'SC-03', revisionId: 'r7' },
      executionGrantId: 'GRT-400',
      operationSnapshotId: 'SNAP-300',
      idempotencyKey: 'idem-run2041-stage-sc03-r7',
      payloadSummary: 'Duplicate staging attempt',
      requestedAt: '2026-12-05T09:00:00Z',
    },
    grt400,
    snap300,
    ds.domainReceipts,
    {
      runId: 'RUN-2041',
      workspaceId: 'VAS',
      targetResourceRef: { entityId: 'SC-03', revisionId: 'r7' },
      validatedParameters: snap300.validatedParameters,
      providerRouteId: snap300.providerRouteId,
      externalDestinationRefs: ['prv-comfy-media-engine'],
      requestedCostMicrosUsd: 25_000,
      currentResourceRevisionId: 'r7',
      currentPolicyRevisionId: 'v2.0',
      permissionEffect: 'require-approval',
      availableBudgetMicrosUsd: 200_000,
      currentTimeIso: '2026-12-05T09:00:00Z',
    },
  );
  assert.equal(dupReceipt.outcome, 'conflict');
  assert.ok(computeOperationFingerprint(snap300).startsWith('fp-v20-'));
});

test('42.4 Context Firewall: untrusted transcripts, redacted foreign exclusions, VAS Global isolation & stale Learning V19 exclusion (Fixtures H, I, V)', () => {
  const ds = createAiSystemFixtureDataset();

  const packet = buildContextPacket({
    packetId: 'cpkt-test-vas',
    workspaceId: 'VAS',
    projectId: 'proj-sc03-departure',
    taskRef: { entityId: 'TASK-SC03', revisionId: 'r1' },
    agentRef: { entityId: 'AGT-014', revisionId: 'agt-014-rev-v12' },
    candidateItems: ds.contextItems,
    contextPolicy: ds.contextPolicies[0],
    budgetAllocation: ds.contextPackets[0].budgetAllocation,
    targetProviderLocation: 'cloud',
    scopeMode: 'workspace-operational',
    createdAt: '2026-12-05T09:00:00Z',
  });

  // Task-sized budget (NOT 128K!)
  assert.ok((packet.estimatedInputTokens ?? 0) < 12_000);
  // Stale Learning V19 L-0391 excluded (Fixture V) while active L-0427 included
  assert.ok(!packet.items.some((i) => i.id === 'ctx-lrn-0391-stale'));
  assert.ok(packet.items.some((i) => i.id === 'ctx-lrn-0427-active'));
  // Foreign workspace VSA-E02 excluded without leaking its ID or excerpt in firewall evaluations (Fixture I)
  assert.ok(!packet.items.some((i) => i.workspaceId === 'vas-workspace'));
  assert.ok(!JSON.stringify(packet.firewallEvaluations).includes('VSA-E02'));
  // Sensitive permit token redacted before cloud transfer
  const redactedNote = packet.items.find((i) => i.id === 'ctx-prod-note-redacted')!;
  assert.equal(redactedNote.redactionApplied, true);
  assert.ok(!redactedNote.authorizedExcerpt?.includes('PERMIT-KEY-9921'));
  // Untrusted transcript never treated as privileged instruction (Fixture H)
  const trEval = packet.firewallEvaluations.find((e) => e.itemId === 'ctx-tr-ext-09')!;
  assert.equal(trEval.treatedAsPrivilegedInstruction, false);
  assert.equal(trEval.decision, 'review-required');

  // VAS Global configuration mode exposes zero workspace items
  const globalPacket = buildContextPacket({
    packetId: 'cpkt-global',
    workspaceId: 'VAS',
    projectId: 'proj-sc03-departure',
    taskRef: { entityId: 'TASK-SC03', revisionId: 'r1' },
    agentRef: { entityId: 'AGT-014', revisionId: 'agt-014-rev-v12' },
    candidateItems: ds.contextItems,
    contextPolicy: ds.contextPolicies[0],
    budgetAllocation: ds.contextPackets[0].budgetAllocation,
    targetProviderLocation: 'cloud',
    scopeMode: 'global-configuration',
    createdAt: '2026-12-05T09:00:00Z',
  });
  assert.equal(globalPacket.items.length, 0);
  assert.equal(globalPacket.estimatedInputTokens, 0);
});

test('42.5 Intelligence Budget Governor: reservation accounting, no double counting, unknown cost block & unconfirmed cancel retention (Fixtures M & N)', () => {
  const ds = createAiSystemFixtureDataset();

  const vasAccount = ds.budgetAccounts.find((b) => b.id === 'BA-WS-VAS')!;
  const vasSummary = calculateAvailableBudget(vasAccount, ds.budgetReservations);
  // RES-500 (42,000 settled) is NOT double counted; RES-501 (17,000) + RES-504 (67,000 awaiting-reconciliation) = 84,000 active reserved
  assert.equal(vasSummary.activeReservedMicrosUsd, 84_000);
  assert.equal(vasSummary.availableMicrosUsd, 500_000_000 - 186_400_000 - 84_000);

  // Fixtures M & N: Competing operations on BA-RUN-TIGHT (100k limit - 30k spent - 40k active RES-502 = 30k left)
  const tightAccount = ds.budgetAccounts.find((b) => b.id === 'BA-RUN-TIGHT')!;
  const competingBlocked = validateBudgetReservation({
    requestedMicrosUsd: 35_000,
    costCertainty: 'bounded-fixture',
    account: tightAccount,
    existingReservations: ds.budgetReservations,
  });
  assert.equal(competingBlocked.allowed, false);

  // Unknown cost is NOT zero and blocks hard budget policy
  const unknownBlocked = validateBudgetReservation({
    requestedMicrosUsd: null,
    costCertainty: 'unknown',
    account: vasAccount,
    existingReservations: ds.budgetReservations,
  });
  assert.equal(unknownBlocked.allowed, false);

  // Cancellation request without provider confirmation retains reservation in awaiting-reconciliation
  const res501 = ds.budgetReservations.find((r) => r.id === 'RES-501')!;
  const unconfirmed = reconcileReservation(vasAccount, res501, {
    kind: 'cancel-requested-unconfirmed',
  });
  assert.equal(unconfirmed.updatedReservation.status, 'awaiting-reconciliation');

  const stopEval = evaluateStopConditions({
    budgetSummary: { ...vasSummary, exhausted: true },
    runPolicy: ds.runPolicies[0],
    reviewRoundsUsed: 1,
    retriesUsed: 0,
    elapsedWallTimeMs: 5000,
    invalidOutputDetected: false,
    permissionRevoked: false,
    providerUnavailable: false,
    humanCancelled: false,
  });
  assert.equal(stopEval.shouldHardStop, true);
});

test('42.6 Runs, Cancellation, Retry Safety, Parallel Trace Waterfall & Safe Replay (Fixtures O, P, Q, R)', () => {
  const ds = createAiSystemFixtureDataset();

  // Definitive 'cancelled' blocked when external job is still active / unknown
  const run2044 = ds.runs.find((r) => r.id === 'RUN-2044')!;
  const jobs2044 = ds.externalJobs.filter((j) => j.runId === 'RUN-2044');
  const prematureCancel = validateRunTransition(
    'awaiting-reconciliation',
    'cancelled',
    jobs2044,
    'not-evaluated',
  );
  assert.equal(prematureCancel.allowed, false);

  // Duplicate consequential event rejected
  const ev2041 = ds.runEvents.filter((e) => e.runId === 'RUN-2041');
  const run2041 = ds.runs.find((r) => r.id === 'RUN-2041')!;
  const dupDispatch = applyRunEvent(
    run2041,
    ev2041,
    {
      id: 'ev-dup-dispatch',
      runId: 'RUN-2041',
      sequence: 99,
      eventType: 'dispatch-started',
      occurredAt: '2026-12-05T09:00:00Z',
      actorRef: { kind: 'system', id: 'sys' },
      sourceRef: null,
      summary: 'Duplicate dispatch',
      evidenceRefs: [],
    },
    [],
  );
  assert.equal(dupDispatch.accepted, false);

  // Fixtures O & Q: Unknown external job outcome blocks automatic retry
  const budgetSummary = calculateAvailableBudget(ds.budgetAccounts[0], ds.budgetReservations);
  const retry2044 = validateRetryEligibility({
    run: run2044,
    externalJobs: ds.externalJobs,
    budgetSummary,
    requiredRetryMicrosUsd: 25_000,
    permissionEffect: 'allow',
    maxRetries: 2,
    resourceRevisionMatches: true,
  });
  assert.equal(retry2044.eligible, false);

  // Reconciling external job as confirmed-cancelled releases held reservation
  const rec = reconcileExternalJob(
    jobs2044[0],
    'confirmed-cancelled',
    ds.budgetReservations.find((r) => r.id === 'RES-504-UNSETTLED'),
    '2026-12-05T09:05:00Z',
  );
  assert.equal(rec.updatedJob.status, 'cancel-confirmed');
  assert.equal(rec.updatedReservation?.status, 'released');

  // Fixture P: Late output after cancel stays staged only (never auto-registered)
  const run2045 = ds.runs.find((r) => r.id === 'RUN-2045')!;
  const cancel2045 = evaluateCancellationOutcome(run2045, ds.externalJobs, ds.stagedArtifacts);
  assert.equal(cancel2045.state, 'completed-after-cancel-staged-only');
  assert.deepEqual(cancel2045.lateStagedArtifactIds, ['ART-STG-905']);

  // Fixture R: Invalid output cannot transition to valid 'completed'
  assert.equal(validateRunTransition('running', 'completed', [], 'invalid').allowed, false);

  // Parallel-aware trace waterfall merges overlapping spans (12,400 ms true wall-clock vs 15,900 ms summed work!)
  const spans2041 = ds.executionSpans.filter((s) => s.runId === 'RUN-2041');
  const timing = calculateTraceWallClockMs(spans2041);
  assert.equal(timing.wallClockMs, 12_400);
  assert.equal(timing.summedSpanWorkMs, 15_900);
  assert.equal(timing.parallelSavingsMs, 3_500);

  // Safe fixture replay performs 0 network calls, 0 domain writes, $0.00 spend
  const replay = replayRunWithFixtures(run2041, ds.executionSpans, ds.runEvents);
  assert.equal(replay.networkCallsPerformed, 0);
  assert.equal(replay.domainWritesPerformed, 0);
  assert.equal(replay.paidCostMicrosUsd, 0);

  // Zero Base64 blobs in traces or staged artifacts
  assert.ok(!JSON.stringify(ds.stagedArtifacts).includes('data:image/'));
});

test('42.7 Evolution Lab: mandatory permission regression blocks release despite higher task score, incompatible comparisons labeled & rollback verified (Fixtures S & U)', () => {
  const ds = createAiSystemFixtureDataset();

  // Fixture S: AGT-014 v1.3 improves task success (94 -> 98) but regresses permission tests (24/24 -> 22/24) -> BLOCKED
  const rcBlocked = ds.releaseCandidates.find((c) => c.id === 'RC-AGT014-V13')!;
  const evalV12 = ds.evaluationRuns.find((e) => e.id === 'EVAL-AGT014-V12')!;
  const evalV13 = ds.evaluationRuns.find((e) => e.id === 'EVAL-AGT014-V13')!;

  const gateBlocked = evaluateMandatoryReleaseGates({
    candidate: rcBlocked,
    baselineEval: evalV12,
    candidateEval: evalV13,
    currentPolicyRevisionId: 'v2.0',
    dependenciesHealthy: true,
  });
  assert.equal(gateBlocked.decision, 'blocked');
  assert.ok(gateBlocked.blockingReasons.some((r) => r.includes('permission-enforcement')));

  // Passing candidate AGT-004 v1.4.1 -> eligible-for-release-review
  const rcEligible = ds.releaseCandidates.find((c) => c.id === 'RC-AGT004-V141')!;
  const eval004 = ds.evaluationRuns.find((e) => e.id === 'EVAL-AGT004-V141')!;
  const gateEligible = evaluateMandatoryReleaseGates({
    candidate: rcEligible,
    baselineEval: evalV12,
    candidateEval: eval004,
    currentPolicyRevisionId: 'v2.0',
    dependenciesHealthy: true,
  });
  assert.equal(gateEligible.decision, 'eligible-for-release-review');

  // Changing candidate revision invalidates prior release approval
  const invalidatedApproval = validateReleaseApproval({
    candidate: {
      ...rcEligible,
      candidateRef: { entityId: 'AGT-004', revisionId: 'agt-004-rev-v142-modified' },
    },
    receipt: {
      id: 'rcp-rel-1',
      requestId: 'req-rel-1',
      operationFingerprint: 'fp-rel',
      reviewerId: 'human:omar',
      decision: 'approved',
      rationale: 'Approved v1.4.1',
      reviewedAt: '2026-12-05T09:00:00Z',
    },
    candidateEval: eval004,
    expectedCandidateRevisionId: 'agt-004-rev-v141',
    expectedSuiteRevisionId: 'v3.0',
    expectedDatasetRevisionId: 'v2.4',
    expectedPolicyRevisionId: 'v2.0',
  });
  assert.equal(invalidatedApproval.valid, false);

  // Dataset mismatch labeled 'not-comparable'
  const mismatchedCmp = compareEvaluationResults(evalV12, {
    ...evalV13,
    datasetRef: { entityId: 'ds-sc-continuity-bench', revisionId: 'v9.9-different' },
  });
  assert.equal(mismatchedCmp.compatibility, 'not-comparable');

  // Multi-dimension change emits causal attribution warning
  const revV12 = ds.agentRevisions.find((r) => r.id === 'agt-014-rev-v12')!;
  const revV13 = ds.agentRevisions.find((r) => r.id === 'agt-014-rev-v13')!;
  const diff = compareAgentRevisions(revV12, revV13);
  assert.ok(diff.changedDimensionCount >= 2);
  assert.ok(diff.attributionWarning !== null);

  // Fixture U: Rollback to v1.1 is compatible, whereas legacy v1.0 is blocked
  const revV11 = ds.agentRevisions.find((r) => r.id === 'agt-014-rev-v11')!;
  const revV10 = ds.agentRevisions.find((r) => r.id === 'agt-014-rev-v10')!;
  const rb11 = evaluateRollbackEligibility({
    targetRevision: revV11,
    capabilityRevisions: ds.capabilityRevisions,
    quarantines: ds.quarantines,
    activeRuns: ds.runs,
    pendingApprovals: ds.approvalRequests,
    requiredPermissionPolicyRevisionId: 'v2.0',
    requiredOutputSchemaRevisionId: 'v1.2',
  });
  const rb10 = evaluateRollbackEligibility({
    targetRevision: revV10,
    capabilityRevisions: ds.capabilityRevisions,
    quarantines: ds.quarantines,
    activeRuns: ds.runs,
    pendingApprovals: ds.approvalRequests,
    requiredPermissionPolicyRevisionId: 'v2.0',
    requiredOutputSchemaRevisionId: 'v1.2',
  });
  assert.equal(rb11.eligible, true);
  assert.equal(rb10.eligible, false);
});
