import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assessDispatchEligibility,
  assessMetricComparability,
  calculateDistributionCoverage,
  calculateNativeEngagementRate,
  calculateReleaseBlastRadius,
  calculateReleaseFingerprint,
  compareRemotePublicationSnapshots,
  createReleaseRevision,
  deriveCapabilityFreshness,
  deriveChannelOperationalStatus,
  derivePartialReleaseOutcome,
  derivePublicationVerification,
  deriveReleaseReadinessStages,
  detectCapabilityDrift,
  detectReleaseCollisions,
  evaluateReleaseGates,
  evaluateRetryEligibility,
  inspectMessageIntegrityEvidence,
  resolveEffectiveCapability,
  validateAuthorizationBinding,
  validateCalendarReference,
  validateChannelDestination,
  validateCommunityHandoff,
  validateCompetitorObservation,
  validateMetricSnapshot,
  validatePublicationTransition,
  validateReceiptBinding,
} from '../src/lib/channels/engine.ts';
import {
  CHANNELS_EVALUATION_CLOCK,
  createChannelsFixtureDataset,
} from '../src/lib/channels/fixtures.ts';
import {
  CHANNELS_DEFAULT_HREF,
  CHANNELS_ROOT,
  channelsPageForPath,
  channelsPages,
} from '../src/lib/channels/navigation.ts';

test('V27.1 Navigation, 11 Platforms & Canonical Skills Map Reuse (Sections 5, 7, 8)', () => {
  assert.equal(channelsPages.length, 7);
  assert.deepEqual(
    channelsPages.map((p) => [p.id, p.href]),
    [
      ['overview', '/channels/overview'],
      ['connected-channels', '/channels/connected-channels'],
      ['distribution', '/channels/distribution'],
      ['publishing', '/channels/publishing'],
      ['audience', '/channels/audience'],
      ['competitors', '/channels/competitors'],
      ['operations', '/channels/operations'],
    ],
  );
  assert.equal(channelsPageForPath(CHANNELS_ROOT)?.href, CHANNELS_DEFAULT_HREF);

  const ds = createChannelsFixtureDataset();
  const core = ds.platforms.filter((p) => p.targetTier === 'core');
  const extended = ds.platforms.filter((p) => p.targetTier === 'extended');
  assert.equal(core.length, 6);
  assert.equal(extended.length, 5);

  const distSkills = ds.skillBridges.filter((s) => s.lifecycleStage === 'Distribution Repurposing');
  assert.equal(distSkills.length, 12);
  const totalScripts = distSkills.reduce((sum, s) => sum + s.scriptCount, 0);
  const totalFindings = distSkills.reduce((sum, s) => sum + s.findingCount, 0);
  const meanQuality = Number(
    (distSkills.reduce((sum, s) => sum + s.auditQuality, 0) / distSkills.length).toFixed(1),
  );
  assert.equal(totalScripts, 50);
  assert.equal(totalFindings, 22);
  assert.equal(meanQuality, 91.7);
  assert.equal(ds.skillsMapRepoSnapshotDate, '2026-09-07');
  assert.equal(ds.skillsMapAnalysisReferenceDate, '2026-11-28');
  assert.ok(ds.adapters.every((a) => a.liveExternalExecutionEnabled === false));
});

test('V27.2 Account Topology Separation, Effective Capability Intersection & Drift (Sections 6, 10, 33)', () => {
  const ds = createChannelsFixtureDataset();

  // Multi-channel account: 1 Google Brand Account manages 2 YouTube channels
  const googleAcc = ds.accounts.find((a) => a.id === 'ACC-GOOGLE-AI')!;
  assert.deepEqual(googleAcc.channelRefs, ['CHN-YT-MAIN', 'CHN-YT-SHORTS']);

  // Cross-workspace destination access blocked
  const medDest = ds.destinations.find((d) => d.id === 'CHN-MED-YT')!;
  const medAcc = ds.accounts.find((a) => a.id === 'ACC-MED-GOOGLE')!;
  const crossWs = validateChannelDestination({
    workspaceId: 'ws-ai-learning-demo',
    destination: medDest,
    account: medAcc,
  });
  assert.equal(crossWs.outcome, 'invalid-destination');
  assert.ok(crossWs.reasonCodes.includes('WORKSPACE_DESTINATION_UNAUTHORIZED'));

  // Wrong destination account rejected
  const ytMain = ds.destinations.find((d) => d.id === 'CHN-YT-MAIN')!;
  const wrongAcct = validateChannelDestination({
    workspaceId: 'ws-ai-learning-demo',
    destination: ytMain,
    account: googleAcc,
    expectedAccountRef: 'ACC-META-AI',
  });
  assert.equal(wrongAcct.outcome, 'invalid-destination');
  assert.ok(wrongAcct.reasonCodes.includes('WRONG_DESTINATION_ACCOUNT_SELECTED'));

  // Governance policy denial overrides supported platform capability
  const ytPubSnap = ds.capabilitySnapshots.find((s) => s.id === 'CAP-YT-MAIN-PUBLISH')!;
  const ytConn = ds.connections.find((c) => c.id === 'CONN-GOOGLE-AI')!;
  const adp = ds.adapters.find((a) => a.adapterId === 'ADP-MOCK-NATIVE-V27')!;
  const govDenied = resolveEffectiveCapability({
    workspaceId: 'ws-ai-learning-demo',
    destination: ytMain,
    account: googleAcc,
    connection: ytConn,
    snapshot: ytPubSnap,
    adapter: adp,
    operation: 'publish',
    governancePolicyAllows: false,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(govDenied.assessment.outcome, 'operation-blocked');
  assert.ok(govDenied.assessment.reasonCodes.includes('VAS_GOVERNANCE_POLICY_DENIED'));

  // Freshness & Drift detection (stale IG comments + expired Medium connection)
  assert.equal(
    deriveCapabilityFreshness({
      checkedAt: '2026-11-18T10:00:00Z',
      expiresAt: '2026-12-25T10:00:00Z',
      clockIso: CHANNELS_EVALUATION_CLOCK,
    }),
    'stale',
  );
  assert.equal(
    deriveCapabilityFreshness({
      checkedAt: '2026-10-15T10:00:00Z',
      expiresAt: '2026-11-15T10:00:00Z',
      clockIso: CHANNELS_EVALUATION_CLOCK,
    }),
    'expired',
  );
  const drifts = detectCapabilityDrift({
    workspaceId: 'ws-ai-learning-demo',
    destinations: ds.destinations,
    connections: ds.connections,
    snapshots: ds.capabilitySnapshots,
    variants: ds.variantBindings,
    releases: ds.releasePackages,
    manualPackages: ds.manualPackages,
    interactions: ds.audienceInteractions,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.ok(drifts.some((d) => d.driftKind === 'expired-authorization'));
  assert.ok(drifts.some((d) => d.driftKind === 'stale-capability-evidence'));

  // Explainable operational status (never a fake health percentage)
  const opStatus = deriveChannelOperationalStatus({
    destination: ytMain,
    account: googleAcc,
    connection: ytConn,
    publishSnapshot: ytPubSnap,
    openIncidents: [],
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(opStatus.status, 'operational');
});

test('V27.3 Distribution Lineage, Plan-Derived Coverage, Message Integrity & Blast Radius (Sections 11, 32)', () => {
  const ds = createChannelsFixtureDataset();
  const plan = ds.distributionPlans.find((p) => p.id === 'DPLAN-ST024-01')!;
  const st024 = ds.stories.find((s) => s.id === 'ST-024')!;

  // Coverage map marks unplanned formats (image-or-carousel, livestream-derived-clip) as 'not-required'
  const coverage = calculateDistributionCoverage({
    plan,
    bindings: ds.variantBindings,
    formatProfiles: ds.formatProfiles,
    destinations: ds.destinations,
    releases: ds.releasePackages,
    publications: ds.publicationRecords,
  });
  const carouselCov = coverage.find((c) => c.formatCategory === 'image-or-carousel')!;
  const clipCov = coverage.find((c) => c.formatCategory === 'livestream-derived-clip')!;
  assert.equal(carouselCov.status, 'not-required');
  assert.equal(clipCov.status, 'not-required');

  // Message Integrity Checker flags shortened 45s Instagram Reel omitting required bounded-context qualification
  const igVariant = ds.variantBindings.find((v) => v.id === 'VAR-ST024-IG')!;
  const igMeta = ds.metadataSnapshots.find((m) => m.id === igVariant.metadataRevisionRef)!;
  const integrity = inspectMessageIntegrityEvidence({
    binding: igVariant,
    story: st024,
    metadata: igMeta,
  });
  assert.equal(integrity.status, 'review-required');
  assert.equal(integrity.missingQualifications.length, 1);

  // Release Blast Radius when ST-024 advances to v8 keeps all pinned v7 releases untouched
  const st024V8 = { ...st024, latestAvailableRevisionId: 'v8' };
  const blast = calculateReleaseBlastRadius({
    story: st024V8,
    variants: ds.variantBindings,
    releases: ds.releasePackages,
    manualPackages: ds.manualPackages,
    publications: ds.publicationRecords,
    destinations: ds.destinations,
  });
  assert.ok(blast.length >= 14);
  assert.ok(blast.every((item) => item.pinnedSourceRevision === 'v7'));
  assert.ok(blast.some((item) => item.impactClassification === 'new-source-version-available'));
  assert.ok(
    blast.some((item) => item.impactClassification === 'updated-release-revision-required'),
  );
});

test('V27.4 Immutable Release Revisions, Fingerprint Binding, 15 Non-Compensatory Gates & Calendar DST (Sections 12–14)', () => {
  const ds = createChannelsFixtureDataset();
  const relYt = ds.releasePackages.find((r) => r.revisionId === 'REL-ST024-YT-r1')!;
  const authYt = ds.authorizations.find((a) => a.id === 'AUTH-YT-024')!;

  // Fingerprint is deterministic and does not depend on authorization ID
  const fp1 = calculateReleaseFingerprint(relYt);
  const fp2 = calculateReleaseFingerprint({ ...relYt });
  assert.equal(fp1, fp2);
  assert.equal(relYt.releaseFingerprint, fp1);

  // Modifying an authorized payload branches a new draft revision and invalidates old authorization transfer
  const branched = createReleaseRevision({
    previous: relYt,
    changes: { deliveryMode: 'manual' },
    createdAt: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(branched.preservedPrevious.revisionId, 'REL-ST024-YT-r1');
  assert.equal(branched.preservedPrevious.deliveryMode, 'direct');
  assert.equal(branched.nextDraft.revisionId, 'REL-ST024-YT-r2');
  assert.equal(branched.nextDraft.status, 'draft');
  assert.notEqual(branched.nextDraft.releaseFingerprint, relYt.releaseFingerprint);

  const authOnBranched = validateAuthorizationBinding({
    release: branched.nextDraft,
    authorization: authYt,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(authOnBranched.outcome, 'authorization-invalid');
  assert.ok(authOnBranched.reasonCodes.includes('AUTHORIZATION_FINGERPRINT_MISMATCH'));

  // Non-compensatory preflight: Instagram Reel passes format/destination checks but BLOCKS on missing rights
  const relIg = ds.releasePackages.find((r) => r.revisionId === 'REL-ST024-IG-r1')!;
  const igEval = evaluateReleaseGates({
    release: relIg,
    story: ds.stories.find((s) => s.id === 'ST-024'),
    binding: ds.variantBindings.find((v) => v.id === 'VAR-ST024-IG'),
    destination: ds.destinations.find((d) => d.id === 'CHN-IG-REELS'),
    account: ds.accounts.find((a) => a.id === 'ACC-META-AI'),
    connection: ds.connections.find((c) => c.id === 'CONN-META-AI'),
    publishSnapshot: ds.capabilitySnapshots.find((s) => s.id === 'CAP-IG-PUBLISH'),
    adapter: ds.adapters.find((a) => a.adapterId === 'ADP-MOCK-NATIVE-V27'),
    formatProfile: ds.formatProfiles.find((f) => f.id === 'FMT-IG-REEL'),
    requirements: ds.platformRequirements.find((rq) => rq.id === 'REQ-INSTAGRAM-2026Q4'),
    assets: ds.assets,
    rightsRecords: ds.rightsRecords,
    metadata: ds.metadataSnapshots.find((m) => m.id === 'META-ST024-IG-r1'),
    settings: ds.publicationSettings[0],
    authorization: undefined,
    calendarEvent: ds.calendarEvents.find((c) => c.id === 'CAL-EVT-205'),
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(igEval.gates.length, 15);
  assert.equal(igEval.nonCompensatoryVerdict, 'blocked');
  assert.ok(igEval.blockingGateCategories.includes('rights-evidence'));
  const igStages = deriveReleaseReadinessStages({
    release: relIg,
    gates: igEval.gates,
    publication: undefined,
  });
  assert.equal(igStages.destinationCapability, 'eligible');
  assert.equal(igStages.releasePreflight, 'blocked');
  assert.equal(igStages.headlineVerdict, 'blocked');

  // Calendar DST ambiguity warning & past-window block
  const dstCal = ds.calendarEvents.find((c) => c.id === 'CAL-EVT-DST-WARN')!;
  const dstCheck = validateCalendarReference({
    release: { ...relYt, calendarEventRef: dstCal.id },
    calendarEvent: dstCal,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(dstCheck.outcome, 'calendar-warning');
  assert.ok(dstCheck.reasonCodes.includes('DST_TRANSITION_AMBIGUITY'));

  // Release Collision Detector: hard duplicate vs reviewed intentional repost
  const dupCollisions = detectReleaseCollisions({
    releases: [relYt, { ...relYt, revisionId: 'REL-ST024-YT-DUP' }],
    publications: [],
    settings: ds.publicationSettings,
    assets: ds.assets,
    destinations: ds.destinations,
  });
  assert.ok(
    dupCollisions.some((c) => c.severity === 'hard-block' && c.kind === 'same-payload-queued'),
  );

  const repostCollisions = detectReleaseCollisions({
    releases: [
      relYt,
      {
        ...relYt,
        revisionId: 'REL-ST024-YT-REPOST',
        publicationSettingsRef: 'PSET-INTENTIONAL-REPOST',
      },
    ],
    publications: [],
    settings: ds.publicationSettings,
    assets: ds.assets,
    destinations: ds.destinations,
  });
  assert.ok(repostCollisions.some((c) => c.severity === 'reviewed-repost'));
});

test('V27.5 Manual Passport Honesty, Separate Unknown-Outcome Retry Guard, Partial Campaign & Three-Way Drift (Sections 15–18, 32.4)', () => {
  const ds = createChannelsFixtureDataset();

  // Manual Publishing Passport open/copy/export NEVER marks published
  const openManual = validatePublicationTransition({
    fromExecution: 'not-started',
    toExecution: 'completed',
    trigger: 'manual-package-opened-or-copied',
  });
  assert.equal(openManual.outcome, 'transition-blocked');
  assert.ok(openManual.reasonCodes.includes('MANUAL_OPEN_OR_EXPORT_IS_NOT_PUBLICATION'));

  // User-reported manual receipt derives 'user-reported', NEVER 'verified'
  const userReportedPub = {
    ...ds.publicationRecords[1],
    id: 'PUB-TT-MANUAL-TEST',
    verificationState: 'pending' as const,
  };
  const derivedManualVerif = derivePublicationVerification({
    publication: userReportedPub,
    receipts: [
      {
        id: 'RCPT-USER-1',
        publicationRecordRef: 'PUB-TT-MANUAL-TEST',
        operationRef: null,
        attemptRef: null,
        destinationChannelRef: 'CHN-TT-MAIN',
        kind: 'user-reported',
        externalPublicationId: 'https://tiktok.demo/post/1',
        evidenceRefs: ['MP-TT-024'],
        summary: 'User reported',
        observedAt: CHANNELS_EVALUATION_CLOCK,
        origin: 'user-reported',
      },
    ],
  });
  assert.equal(derivedManualVerif, 'user-reported');

  // Unverified fabricated live provider confirmation receipt is rejected
  const fakeProviderRcpt = validateReceiptBinding({
    publication: userReportedPub,
    receipt: {
      id: 'RCPT-FAKE-LIVE',
      publicationRecordRef: 'PUB-TT-MANUAL-TEST',
      operationRef: null,
      attemptRef: null,
      destinationChannelRef: 'CHN-TT-MAIN',
      kind: 'provider-confirmation',
      externalPublicationId: 'live-123',
      evidenceRefs: [],
      summary: 'Unverified provider claim',
      observedAt: CHANNELS_EVALUATION_CLOCK,
      origin: 'imported-unverified',
    },
  });
  assert.equal(fakeProviderRcpt.outcome, 'receipt-rejected');

  // Section 32.4 Separate Unknown-Outcome Scenario: retry strictly blocked!
  const fbUnknown = ds.publicationRecords.find((p) => p.id === 'PUB-ST022-FB-UNKNOWN')!;
  const recFb = ds.reconciliationProposals.find((r) => r.id === 'REC-FB-01')!;
  assert.equal(fbUnknown.publicationOutcome, 'outcome-unknown');
  assert.equal(fbUnknown.externalPublicationId, null);

  const retryBlocked = evaluateRetryEligibility({
    publication: fbUnknown,
    reconciliationProposal: recFb,
  });
  assert.equal(retryBlocked.outcome, 'retry-blocked');
  assert.ok(retryBlocked.reasonCodes.includes('OUTCOME_UNKNOWN_AUTOMATIC_AND_BLIND_RETRY_BLOCKED'));

  // Only after authoritative failure confirmation AND approved retry proposal does retry become eligible
  const retryAllowedAfterConfirm = evaluateRetryEligibility({
    publication: {
      ...fbUnknown,
      executionState: 'failed',
      publicationOutcome: 'failed-confirmed',
    },
    reconciliationProposal: {
      ...recFb,
      proposedAction: 'request-authorized-retry',
      status: 'approved-in-simulation',
    },
  });
  assert.equal(retryAllowedAfterConfirm.outcome, 'retry-eligible-with-authorization');

  // Partial Multi-Platform Campaign: 1 verified destination out of 7 = 'partial-or-mixed-outcomes'
  const plan = ds.distributionPlans.find((p) => p.id === 'DPLAN-ST024-01')!;
  const relYt = ds.releasePackages.find((r) => r.revisionId === 'REL-ST024-YT-r1')!;
  const batch = derivePartialReleaseOutcome({
    plan,
    releases: ds.releasePackages,
    publications: [
      {
        id: 'PUB-YT-VERIFIED',
        workspaceId: 'ws-ai-learning-demo',
        releasePackageRevisionRef: relYt.revisionId,
        destinationChannelRef: 'CHN-YT-MAIN',
        publicationIntentRef: 'INTENT-YT',
        operationRef: 'RUN-1',
        attemptRefs: ['ATT-1'],
        providerIdempotencySupported: true,
        externalPublicationId: 'yt-1',
        externalUrl: 'https://youtube.demo/1',
        receiptRefs: ['R-1'],
        executionState: 'completed',
        publicationOutcome: 'published',
        verificationState: 'verified',
        reconciliationState: 'not-required',
        publishedAt: CHANNELS_EVALUATION_CLOCK,
        lastVerifiedAt: CHANNELS_EVALUATION_CLOCK,
        origin: 'synthetic-fixture',
      },
    ],
    readinessByReleaseId: new Map(),
  });
  assert.equal(batch.totalPlannedDestinations, 7);
  assert.equal(batch.verifiedDestinations, 1);
  assert.equal(batch.campaignOverallVerdict, 'partial-or-mixed-outcomes');

  // Dispatch eligibility blocks manual delivery from automated adapter dispatch
  const relTt = ds.releasePackages.find((r) => r.revisionId === 'REL-ST024-TT-r1')!;
  const ttDispatch = assessDispatchEligibility({
    release: relTt,
    gates: [],
    collisions: [],
    existingPublication: undefined,
  });
  assert.equal(ttDispatch.outcome, 'dispatch-blocked');
  assert.ok(ttDispatch.reasonCodes.includes('MANUAL_DELIVERY_USES_PASSPORT_WORKFLOW'));

  // Three-way Native vs. VAS Drift detects external YouTube title & thumbnail edits
  const drift = compareRemotePublicationSnapshots(ds.remoteDriftRecords[0]);
  assert.equal(drift.hasNativeDrift, true);
  assert.deepEqual(drift.changedFromApproved, ['title', 'thumbnail']);
});

test('V27.6 Native Metric Semantics, Community Question Routing & Competitor Anti-Fabrication (Sections 19, 20)', () => {
  const ds = createChannelsFixtureDataset();

  // Null missing metric preserved vs genuine zero observation
  const nullSnap = ds.metricSnapshots.find((m) => m.id === 'MSNAP-TT-WATCHTIME-NULL')!;
  const zeroSnap = ds.metricSnapshots.find((m) => m.id === 'MSNAP-LI-POLICY-STRIKES-ZERO')!;
  assert.equal(validateMetricSnapshot(nullSnap).outcome, 'metric-missing-preserved-null');
  assert.equal(nullSnap.value, null);
  assert.equal(validateMetricSnapshot(zeroSnap).outcome, 'metric-valid');
  assert.equal(zeroSnap.value, 0);
  assert.ok(validateMetricSnapshot(zeroSnap).reasonCodes.includes('GENUINE_ZERO_OBSERVATION'));

  // Section 19.2 Canonical Denominator Example: 240 / 8,000 = 3.0% vs 240 / 20,000 = 1.2%
  const reachEr = calculateNativeEngagementRate({
    interactions: 240,
    denominator: 8000,
    denominatorKind: 'reach',
  });
  const followersEr = calculateNativeEngagementRate({
    interactions: 240,
    denominator: 20_000,
    denominatorKind: 'followers',
  });
  const zeroDenom = calculateNativeEngagementRate({
    interactions: 240,
    denominator: 0,
    denominatorKind: 'reach',
  });
  assert.equal(reachEr.percentage, 3.0);
  assert.equal(followersEr.percentage, 1.2);
  assert.equal(zeroDenom.percentage, null);
  assert.equal(zeroDenom.reasonCode, 'ZERO_DENOMINATOR_DIVISION_BLOCKED');

  const snapReach = ds.metricSnapshots.find((m) => m.id === 'MSNAP-IG-ER-BY-REACH')!;
  const snapFollowers = ds.metricSnapshots.find((m) => m.id === 'MSNAP-IG-ER-BY-FOLLOWERS')!;
  const erComp = assessMetricComparability(snapReach, snapFollowers);
  assert.equal(erComp.outcome, 'incompatible');
  assert.ok(erComp.reasonCodes.includes('METRIC_DEFINITION_OR_DENOMINATOR_MISMATCH'));

  // Cross-platform followers cannot be summed/compared as unique individuals
  const ytSubs = ds.metricSnapshots.find((m) => m.id === 'MSNAP-YT-SUBS')!;
  const igFols = ds.metricSnapshots.find((m) => m.id === 'MSNAP-IG-FOLLOWERS')!;
  const crossFol = assessMetricComparability(ytSubs, igFols);
  assert.equal(crossFol.outcome, 'incompatible');
  assert.ok(crossFol.reasonCodes.includes('CROSS_PLATFORM_FOLLOWERS_NON_ADDITIVE_NON_UNIQUE'));

  // Community question handoff to Research Lab
  const commHandoff = validateCommunityHandoff({
    interaction: ds.audienceInteractions[0],
    targetDestination: 'Research Lab',
  });
  assert.equal(commHandoff.outcome, 'handoff-valid');

  // Competitor anti-fabrication: valid public vs stale public vs blocked private CTR
  const validPub = validateCompetitorObservation({
    observation: ds.competitorObservations[0],
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(validPub.outcome, 'public-observation-valid');

  const stalePub = validateCompetitorObservation({
    observation: ds.competitorObservations[2],
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(stalePub.outcome, 'stale-public-observation');

  const privateBlocked = validateCompetitorObservation({
    observation: {
      ...ds.competitorObservations[0],
      id: 'COBS-FAKE-PRIVATE',
      observation: 'Competitor private CTR is 12.1% with internal retention curve.',
      privateMetricClaimAttempted: 'private CTR 12.1%',
    },
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(privateBlocked.outcome, 'blocked-private-or-unsourced');
  assert.ok(
    privateBlocked.reasonCodes.includes('PROHIBITED_PRIVATE_COMPETITOR_METRIC_FABRICATION'),
  );
});
