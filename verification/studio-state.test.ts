import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CREATIVE_COACH_TOPICS,
  GATE_03_CAPABILITY_MAP,
  PROVIDER_DESCRIPTORS,
  SPECIALIST_PROFILES,
  createStudioFixtures,
} from '../src/lib/studio/fixtures.ts';
import {
  FUTURE_CIB_GATES,
  type ExecutionProposal,
  type StudioAuthorization,
} from '../src/lib/studio/domain.ts';
import {
  studioPages,
  studioPageForPath,
  STUDIO_DEFAULT_HREF,
} from '../src/lib/studio/navigation.ts';
import {
  DeterministicMockProviderAdapter,
  STUDIO_SKILL_CANDIDATES,
  STUDIO_SKILLS_SNAPSHOT_META,
  VIDEO_EDITOR_HANDOFF_SCRIPT_MAP,
  resolveStudioSkillPassports,
} from '../src/lib/studio/skills-adapters.ts';
import {
  buildHandoffManifest,
  buildRegistrationProposal,
  calculateDependencyImpact,
  classifyOperationRisk,
  compareArtifactVersions,
  compareDocumentRevisions,
  evaluateAuthorizationScope,
  evaluateCapabilityEvidence,
  evaluateDeliveryEligibility,
  evaluateDocumentOwnership,
  evaluateQualityChecks,
  evaluateRetryEligibility,
  evaluateUnknownOutcome,
  invalidateStaleAuthorization,
  isMutatingOperation,
  prepareCreativeCommand,
  previewProposalImpact,
  propagateStaleAssociations,
  reconcileDocumentSnapshot,
  reduceJobEvent,
  reduceSessionEvent,
  resolveCapabilityRoutes,
  resolveDocumentBinding,
  resolveStudioContext,
  validateAssetReferences,
  validateCommandReceipt,
  validateCreativeCommand,
  validateDeclarativeStudioImport,
  validateDocumentScope,
  validateExecutionProposal,
  validateInterchangeCompatibility,
  validateOperationParameters,
  validateRevisionGuard,
  validateTemporalReference,
} from '../src/lib/studio/services.ts';

test('Studio V13 navigation resolves /studio to /studio/execution-hub and exposes 4 focused views', () => {
  assert.equal(STUDIO_DEFAULT_HREF, '/studio/execution-hub');
  assert.equal(studioPages.length, 4);
  assert.deepEqual(
    studioPages.map((p) => p.id),
    ['execution-hub', 'creative-applications', 'review-compare', 'operations'],
  );
  assert.equal(studioPageForPath('/studio')?.id, 'execution-hub');
  assert.equal(studioPageForPath('/studio/')?.id, 'execution-hub');
  assert.equal(studioPageForPath('/studio/review-compare')?.id, 'review-compare');
  assert.equal(studioPageForPath('/studio/unknown'), undefined);
});

test('Scenario A — Unsupported VFX fine rotoscoping capability is blocked with explicit manual fallback and never silently dropped', () => {
  const fx = createStudioFixtures();
  const routes = resolveCapabilityRoutes({
    requiredCapabilityId: 'cap-vfx-rotoscope',
    preferredProviderId: 'filmcraft',
    providers: PROVIDER_DESCRIPTORS,
    installations: fx.installations,
    sessions: fx.sessions.filter((s) => s.workspaceId === 'VAS'),
    snapshots: fx.capabilitySnapshots,
    evidenceRecords: fx.evidenceRecords,
  });

  assert.ok(routes.length >= 1);
  const fcRoute = routes.find((r) => r.providerId === 'filmcraft')!;
  assert.equal(fcRoute.suitability, 'blocked');
  assert.ok(fcRoute.manualGuidance.length > 10);

  const vfxProposal = fx.proposals.find((p) => p.id === 'prop-sc03-vfx-roto')!;
  const binding = fx.documentBindings.find((b) => b.id === 'doc-fc-main-cut')!;
  const snap = fx.documentSnapshots.filter((s) => s.documentBindingId === binding.id).at(-1)!;
  const capSnap = fx.capabilitySnapshots.find((c) => c.providerId === 'filmcraft')!;

  const val = validateExecutionProposal({
    proposal: vfxProposal,
    binding,
    latestSnapshot: snap,
    capabilitySnapshot: capSnap,
    knownAssets: fx.knownAssets,
  });
  assert.equal(val.valid, false);
  assert.equal(val.blocked, true);
  assert.ok(val.errors.some((r) => r.includes('cap-vfx-rotoscope')));
});

test('Scenario B — Semantic creative intent produces structured ExecutionProposal and blocks command execution without Stage 2 authorization', () => {
  const fx = createStudioFixtures();
  const binding = fx.documentBindings.find((b) => b.id === 'doc-fc-main-cut')!;
  const session = fx.sessions.find((s) => s.id === 'sess-fc-01')!;
  const snap = fx.documentSnapshots.filter((s) => s.documentBindingId === binding.id).at(-1)!;
  const capSnap = fx.capabilitySnapshots.find((c) => c.providerId === 'filmcraft')!;
  const scene = fx.scenes.find((s) => s.id === 'SC-03')!;

  const proposal: ExecutionProposal = {
    id: 'prop-semantic-test',
    revisionId: 'p-rev-1',
    title: 'Tighten opening pause by 6 frames while preserving warm SC-02 grade',
    priority: 'P1',
    workspaceId: 'VAS',
    projectId: 'valley',
    sceneRef: { entityId: 'SC-03', revisionId: scene.revisionId },
    documentBindingId: binding.id,
    proposedProviderId: 'filmcraft',
    baseDocumentRevisionId: snap.revisionId,
    contextSnapshotId: 'ctx-1',
    capabilitySnapshotId: capSnap.id,
    origin: 'user',
    riskClass: classifyOperationRisk({
      kind: 'apply-parameter',
      documentBindingId: binding.id,
      targetRef: 'scene:SC-03',
      parameterSchemaRef: { entityId: 'schema-1', revisionId: 'rev-1' },
      parameterKey: 'openingTrimFrames',
      value: 6,
    }),
    estimatedResourceImpact: 'Low',
    operations: [
      {
        kind: 'apply-parameter',
        documentBindingId: binding.id,
        targetRef: 'scene:SC-03',
        parameterSchemaRef: { entityId: 'schema-1', revisionId: 'rev-1' },
        parameterKey: 'openingTrimFrames',
        value: 6,
      },
    ],
    requiredCapabilityIds: ['cap-editorial-trim'],
    requiredPermissionIds: ['perm-studio-edit'],
    rationale: 'Compiled from semantic intent',
    impactSummary: ['Adjusts opening trim parameter'],
    predictedLimitations: ['Requires Stage 2 authorization'],
    status: 'awaiting-review',
  };

  assert.equal(isMutatingOperation(proposal.operations[0]), true);
  assert.equal(validateOperationParameters(proposal.operations[0], scene.intentLock).valid, true);
  assert.equal(
    validateAssetReferences([fx.knownAssets[0]], 'VAS', 'valley', fx.knownAssets).valid,
    true,
  );
  assert.ok(previewProposalImpact(proposal, snap).operationSummaries.length > 0);

  // Stage 1 acceptance alone does NOT authorize command execution
  const stage1Only: StudioAuthorization = {
    id: 'auth-stage1',
    stage: 'proposal-acceptance',
    workspaceId: 'VAS',
    projectId: 'valley',
    proposalRevisionId: 'prop-semantic-test@p-rev-1',
    documentBindingId: binding.id,
    expectedDocumentRevisionId: snap.revisionId,
    capabilitySnapshotId: capSnap.id,
    allowedOperationIds: ['apply-parameter'],
    policyRevisionId: 'pol-studio-v13',
    state: 'approved',
    simulation: true,
  };

  const cmd = prepareCreativeCommand({
    commandId: 'cmd-no-stage2',
    proposal,
    operationIndex: 0,
    sessionId: session.id,
    actor: 'user',
  });

  const blocked = validateCreativeCommand({
    command: cmd,
    binding,
    session,
    latestSnapshot: snap,
    capabilitySnapshot: capSnap,
    observations: fx.ownershipObservations,
    authorizations: [...fx.authorizations, stage1Only],
    knownAssets: fx.knownAssets,
    proposalRevisionId: 'prop-semantic-test@p-rev-1',
    intentLock: scene.intentLock,
  });

  assert.equal(blocked.valid, false);
  assert.ok(blocked.blockingReasons.some((r) => r.toLowerCase().includes('authorization')));
});

test('Scenario C — Revision guard blocks stale commands and invalidates stale authorizations when external document advances', () => {
  const fx = createStudioFixtures();
  const binding = {
    ...fx.documentBindings.find((b) => b.id === 'doc-fc-main-cut')!,
    lastObservedRevisionId: 'v0.28',
  };
  const snapV28 = {
    ...fx.documentSnapshots.filter((s) => s.documentBindingId === binding.id).at(-1)!,
    revisionId: 'v0.28',
  };

  const guard = validateRevisionGuard({
    expectedRevisionId: 'v0.27',
    binding,
    latestSnapshot: snapV28,
    requireExactMatch: true,
  });
  assert.equal(guard.valid, false);
  assert.notEqual(guard.syncState, 'in-sync');

  const authV27: StudioAuthorization = {
    id: 'auth-exec-v27',
    stage: 'execution-authorization',
    workspaceId: 'VAS',
    projectId: 'valley',
    proposalRevisionId: 'prop-sc03-color@p-rev-1',
    documentBindingId: binding.id,
    expectedDocumentRevisionId: 'v0.27',
    capabilitySnapshotId: 'capsnap-fc-01',
    allowedOperationIds: ['apply-parameter'],
    policyRevisionId: 'pol-1',
    state: 'approved',
    simulation: true,
  };

  const invalidated = invalidateStaleAuthorization([authV27], binding.id, 'v0.28');
  assert.equal(invalidated[0].state, 'stale');

  const scopeEval = evaluateAuthorizationScope(invalidated, 'execution-authorization', {
    workspaceId: 'VAS',
    projectId: 'valley',
    proposalRevisionId: 'prop-sc03-color@p-rev-1',
    documentBindingId: binding.id,
    expectedDocumentRevisionId: 'v0.28',
    capabilitySnapshotId: 'capsnap-fc-01',
  });
  assert.equal(scopeEval.authorized, false);
});

test('Scenario D — Single-writer ownership conflict blocks concurrent interactive and headless writers', () => {
  const fx = createStudioFixtures();
  const binding = fx.documentBindings.find((b) => b.id === 'doc-fc-main-cut')!;
  const session = fx.sessions.find((s) => s.id === 'sess-fc-01')!;
  const conflictObservations = fx.ownershipObservations.map((o) =>
    o.canonicalDocumentId === binding.canonicalDocumentId
      ? { ...o, mode: 'conflict' as const, contendingSessionId: 'sess-headless-99' }
      : o,
  );

  const ownership = evaluateDocumentOwnership({
    binding,
    session,
    observations: conflictObservations,
    requireWriteAuthority: true,
  });
  assert.equal(ownership.eligible, false);
  assert.equal(ownership.mode, 'conflict');
});

test('Scenario E & F — Lost acknowledgment (unknown-outcome) and partial batch execution strictly block blind automatic retries', async () => {
  const fx = createStudioFixtures();
  let activeScenario: 'lost-acknowledgment' | 'partial-batch' = 'lost-acknowledgment';

  const adapter = new DeterministicMockProviderAdapter({
    providerId: 'filmcraft',
    getScenario: () => activeScenario,
    lookupInstallation: () => fx.installations[0],
    lookupSession: (sid) => fx.sessions.find((s) => s.id === sid),
    lookupSnapshot: () => fx.capabilitySnapshots[0],
    lookupDocSnapshot: () => fx.documentSnapshots.at(-1)!,
  });

  const prop = fx.proposals.find((p) => p.id === 'prop-sc03-color')!;
  const cmd = prepareCreativeCommand({
    commandId: 'cmd-sim-lost',
    proposal: prop,
    operationIndex: 0,
    sessionId: 'sess-fc-01',
    actor: 'user',
    authorizationId: 'auth-test',
  });

  const lostReceipt = await adapter.executeFixture(cmd);
  assert.equal(lostReceipt.status, 'unknown-outcome');

  const unknownCheck = evaluateUnknownOutcome(cmd, lostReceipt, fx.documentSnapshots.at(-1));
  assert.equal(unknownCheck.isUnknownOutcome, true);
  assert.equal(unknownCheck.autoResendPermitted, false);

  const lostRecon = reconcileDocumentSnapshot({
    command: cmd,
    receipt: lostReceipt,
    previousSnapshot: fx.documentSnapshots.at(-1),
    observedSnapshot: fx.documentSnapshots.at(-1),
  });
  assert.equal(lostRecon.result, 'unresolved');

  const lostRetry = evaluateRetryEligibility({
    command: cmd,
    receipt: lostReceipt,
    reconciliation: lostRecon,
    currentObservedRevisionId: 'v0.27',
  });
  assert.equal(lostRetry.autoRetryPermitted, false);
  assert.equal(lostRetry.manualRetryReviewEligible, false);

  // Scenario F: Partial batch (2 of 3 succeeded)
  activeScenario = 'partial-batch';
  const partialReceipt = await adapter.executeFixture(cmd);
  assert.equal(partialReceipt.status, 'partial');
  assert.equal(partialReceipt.stepOutcomes.length, 3);

  const partialRecon = reconcileDocumentSnapshot({
    command: cmd,
    receipt: partialReceipt,
    previousSnapshot: fx.documentSnapshots.at(-1),
    observedSnapshot: fx.documentSnapshots.at(-1),
  });
  assert.equal(partialRecon.result, 'partial');
  assert.equal(partialRecon.recommendedAction, 'prepare-compensation');

  const partialRetry = evaluateRetryEligibility({
    command: cmd,
    receipt: partialReceipt,
    reconciliation: partialRecon,
    currentObservedRevisionId: 'v0.28-partial',
  });
  assert.equal(partialRetry.autoRetryPermitted, false);
  assert.equal(partialRetry.manualRetryReviewEligible, false);
});

test('Scenario G & H — Offline-media export V03 is blocked from delivery, and newer candidate V04 never inherits V01 approval', () => {
  const fx = createStudioFixtures();
  const v01 = fx.artifactCandidates.find((c) => c.id === 'art-sc03-v01')!;
  const v03 = fx.artifactCandidates.find((c) => c.id === 'art-sc03-v03-offline')!;
  const v04 = fx.artifactCandidates.find((c) => c.id === 'art-sc03-v04')!;

  // V01 is approved, QC passed, and Library registered -> eligible
  const v01Deliv = evaluateDeliveryEligibility({
    candidate: v01,
    qualityChecks: fx.qualityChecks,
    reviewFindings: fx.reviewFindings,
    authorizations: fx.authorizations,
    readinessGateApproved: true,
  });
  assert.equal(v01Deliv.eligible, true);

  // Scenario G: V03 completed export technically, but hasOfflineMedia === true -> blocked
  const v03Qc = evaluateQualityChecks(v03, fx.qualityChecks);
  assert.equal(v03Qc.allRequiredPassed, false);
  const v03Deliv = evaluateDeliveryEligibility({
    candidate: v03,
    qualityChecks: fx.qualityChecks,
    reviewFindings: fx.reviewFindings,
    authorizations: fx.authorizations,
    readinessGateApproved: true,
  });
  assert.equal(v03Deliv.eligible, false);
  assert.ok(v03Deliv.blockingReasons.some((r) => r.toLowerCase().includes('offline')));

  const v03Reg = buildRegistrationProposal({
    candidate: v03,
    authorizations: fx.authorizations,
    simulateLibraryConfirmation: true,
  });
  assert.equal(v03Reg.status, 'blocked');

  // Scenario H: V04 is newer than V01, does NOT inherit V01 creative approval or Library registration
  assert.equal(v04.reviewState, 'pending');
  assert.equal(v04.registrationState, 'not-requested');
  const v04Deliv = evaluateDeliveryEligibility({
    candidate: v04,
    qualityChecks: fx.qualityChecks,
    reviewFindings: fx.reviewFindings,
    authorizations: fx.authorizations,
    readinessGateApproved: true,
  });
  assert.equal(v04Deliv.eligible, false);
  assert.ok(v04Deliv.blockingReasons.length >= 2);
});

test('Scenario I & J — Creative Coach covers Editorial Pacing & Motion Graphics safely, and Interchange compatibility reports feature loss honestly', () => {
  assert.equal(CREATIVE_COACH_TOPICS.length, 2);
  assert.deepEqual(
    CREATIVE_COACH_TOPICS.map((t) => t.domain),
    ['editorial-pacing', 'motion-graphics'],
  );
  assert.ok(SPECIALIST_PROFILES.some((s) => s.role === 'coordinator' && s.deterministicController));

  const otio = validateInterchangeCompatibility({
    format: 'opentimelineio',
    usesNestedCompositions: true,
    usesProviderSpecificColorGrade: true,
    usesBezierMotionCurves: true,
    usesDynamicDataCharts: true,
    usesStyledRtlCaptions: true,
  });
  assert.ok(otio.some((f) => f.support === 'lost' || f.support === 'requires-bake'));

  const nativeReport = validateInterchangeCompatibility({
    format: 'native-project',
    usesNestedCompositions: true,
    usesProviderSpecificColorGrade: true,
    usesBezierMotionCurves: true,
    usesDynamicDataCharts: true,
    usesStyledRtlCaptions: true,
  });
  assert.ok(nativeReport.every((f) => f.support === 'preserved'));
});

test('Scenario K & L — Many-to-many document bindings isolate workspaces, and upstream Script Block revision selectively invalidates only SC-03', () => {
  const fx = createStudioFixtures();
  const ctx = resolveStudioContext({
    workspaceId: 'VAS',
    projectId: 'valley',
    sceneId: 'SC-03',
    scenes: fx.scenes,
    bindings: fx.documentBindings,
  });
  assert.equal(ctx.valid, true);
  assert.equal(ctx.primaryBinding?.id, 'doc-fc-main-cut');
  assert.ok(fx.documentBindings.filter((b) => b.workspaceId === 'VAS').length >= 3);

  const crossScope = validateDocumentScope(
    fx.documentBindings.find((b) => b.workspaceId === 'vas-workspace')!,
    'VAS',
    'valley',
  );
  assert.equal(crossScope.valid, false);

  const resolvedVert = resolveDocumentBinding(
    'doc-fc-vertical-cut',
    fx.documentBindings,
    'VAS',
    'valley',
  );
  assert.equal(resolvedVert.valid, true);
  assert.equal(resolvedVert.binding?.purpose, 'vertical-cut');

  // Scenario L: Selective stale propagation
  const changedRef = {
    entityId: 'BLK-03-01',
    revisionId: 'rev-99',
    workspaceId: 'VAS',
    projectId: 'valley',
    module: 'Script',
  };
  const impact = calculateDependencyImpact({
    changedRef,
    scenes: fx.scenes,
    proposals: fx.proposals,
    authorizations: fx.authorizations,
    candidates: fx.artifactCandidates,
    findings: fx.reviewFindings,
  });
  assert.deepEqual(impact.affectedSceneIds, ['SC-03']);
  assert.ok(impact.unaffectedSceneIds.includes('SC-01'));
  assert.ok(impact.unaffectedSceneIds.includes('SC-02'));

  const propagated = propagateStaleAssociations({
    changedRef,
    scenes: fx.scenes,
    proposals: fx.proposals,
    authorizations: fx.authorizations,
    candidates: fx.artifactCandidates,
    findings: fx.reviewFindings,
  });
  assert.ok(
    propagated.proposals
      .filter((p) => p.sceneRef?.entityId === 'SC-03' && p.status !== 'rejected')
      .every((p) => p.status === 'stale'),
  );
});

test('Scenario M & N — Honest preview sources, rational frame-rate validation, and secure declarative manifest import/export', () => {
  const fx = createStudioFixtures();
  const sc03 = fx.scenes.find((s) => s.id === 'SC-03')!;
  const sc04 = fx.scenes.find((s) => s.id === 'SC-04')!;
  assert.equal(sc03.previewSource.kind, 'local-poster');
  assert.equal(sc04.previewSource.kind, 'unavailable');

  for (const tref of fx.temporalReferences) {
    assert.equal(validateTemporalReference(tref).valid, true);
  }
  const badSeqRef = validateTemporalReference({
    id: 'tref-bad',
    label: 'Unpinned sequence edit with invalid denominator',
    contextRef: { entityId: 'SC-03', revisionId: 'rev-1' },
    timeDomain: 'sequence',
    range: {
      startFrame: -5,
      durationFrames: 48,
      rate: { numerator: 24, denominator: 0 },
    },
  });
  assert.equal(badSeqRef.valid, false);

  // Scenario N: Handoff manifest export & security validation
  const manifest = buildHandoffManifest({
    id: 'manifest-sc03-test',
    workspaceId: 'VAS',
    projectId: 'valley',
    scriptRefs: [sc03.scriptBlockRef],
    sceneRefs: [{ entityId: sc03.id, revisionId: sc03.revisionId }],
    shotRefs: sc03.shotRefs,
    assetRefs: sc03.assetSummary.videoRefs,
    workflowRefs: sc03.workflowRef ? [sc03.workflowRef] : [],
    temporalBindingIds: ['tref-sc03-cut-0012'],
    requiredCapabilityIds: ['cap-editorial-trim'],
    targetProviderId: 'filmcraft',
    targetDocumentBindingId: 'doc-fc-main-cut',
    reviewReceiptRefs: ['qc-v04-tech'],
    authorizationRefs: ['auth-v01-creative'],
    limitations: ['Frontend Simulation'],
  });
  const json = JSON.stringify(manifest);
  assert.equal(validateDeclarativeStudioImport(json, 'VAS', 'valley').valid, true);
  assert.equal(validateDeclarativeStudioImport(json, 'vas-workspace', 'vsa').valid, false);
  assert.equal(
    validateDeclarativeStudioImport(
      JSON.stringify({ ...manifest, payload: 'eval(process.exit(1))' }),
      'VAS',
      'valley',
    ).valid,
    false,
  );
});

test('Scenario O — Preserves all 12 Gate 03 domains, 17 Skills Map passports, 11 handoff scripts, CIB-00..05 gates, reducers, and diffs', () => {
  const expectedDomains = [
    'editorial',
    'motion',
    'color',
    'audio',
    'graphics',
    'vfx',
    'restoration',
    'timing',
    'captions',
    'templates',
    'dynamic-data',
    'delivery',
  ];
  const coveredDomains = new Set(GATE_03_CAPABILITY_MAP.map((g) => g.domain));
  for (const dom of expectedDomains) {
    assert.ok(
      coveredDomains.has(dom as (typeof GATE_03_CAPABILITY_MAP)[number]['domain']),
      `Missing Gate 03 domain: ${dom}`,
    );
  }

  assert.equal(STUDIO_SKILLS_SNAPSHOT_META.totalSkills, 306);
  const passports = resolveStudioSkillPassports();
  assert.equal(passports.length, STUDIO_SKILL_CANDIDATES.length);
  assert.equal(passports.length, 17);
  assert.ok(passports.every((p) => p.verificationState === 'not-verified' && p.scriptCount >= 0));
  assert.equal(VIDEO_EDITOR_HANDOFF_SCRIPT_MAP.length, 11);
  assert.equal(FUTURE_CIB_GATES.length, 6);

  const fx = createStudioFixtures();
  const capEval = evaluateCapabilityEvidence({
    provider: PROVIDER_DESCRIPTORS[0],
    installation: fx.installations[0],
    session: fx.sessions[0],
    snapshot: fx.capabilitySnapshots[0],
    evidenceRecords: fx.evidenceRecords,
    requiredCapabilityId: 'cap-editorial-trim',
  });
  assert.equal(capEval.eligibleForSimulation, true);

  const sessRed = reduceSessionEvent(
    {
      session: fx.sessions[0],
      processedEventIds: [],
      lastSequence: 9,
      rejectedReasons: [],
    },
    {
      id: 'ev-loss',
      sessionId: fx.sessions[0].id,
      sequence: 10,
      observedAt: '2026-11-28T17:00:00Z',
      kind: 'connection-lost',
      detail: 'Simulated socket drop',
      simulation: true,
    },
  );
  assert.equal(sessRed.session.state, 'disconnected');

  const jobRed = reduceJobEvent(
    fx.jobs[0],
    {
      id: 'ev-job',
      sessionId: fx.jobs[0].sessionId,
      jobId: fx.jobs[0].id,
      sequence: 11,
      observedAt: '2026-11-28T17:01:00Z',
      kind: 'connection-lost',
      detail: 'Lost job telemetry',
      simulation: true,
    },
    { nextState: 'unknown-outcome', nextExternalState: 'unknown' },
  );
  assert.equal(jobRed.state, 'unknown-outcome');

  const matchingCmd = fx.commands.find((c) => c.id === fx.receipts[0].commandId)!;
  assert.equal(validateCommandReceipt(fx.receipts[0], matchingCmd).valid, true);
  const snapDiff = compareDocumentRevisions(fx.documentSnapshots[0], fx.documentSnapshots[1]);
  assert.ok(snapDiff.changedParameterKeys.length >= 1);
  const artDiff = compareArtifactVersions(fx.artifactCandidates[0], fx.artifactCandidates[3]);
  assert.equal(artDiff.inheritsPreviousApproval, false);
  assert.ok(artDiff.summaryNotes.length >= 1);
});
