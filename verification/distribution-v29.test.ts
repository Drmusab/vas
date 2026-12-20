import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_COMMUNICATION_PURPOSES } from '../src/lib/channels/domain.ts';
import {
  applyDistributionPlaybook,
  buildDistributionIntent,
  buildNarrativeDistributionAtlas,
  calculateDependencyClosure,
  calculateDistributionImpact,
  calculateMarginalContribution,
  calculateNarrativeCoverage,
  calculateRemainingEffort,
  collectUniquePreparationWork,
  compareDistributionScenarios,
  comparePlanRevisions,
  computeDistributionIntentId,
  createDistributionPlanDraft,
  deriveCoverageGaps,
  deriveCoverageRatioSummary,
  deriveDistributionDebt,
  deriveIntentLifecycle,
  derivePortfolioSummary,
  detectDependencyCycles,
  detectDuplicateBindings,
  detectDuplicateHandoff,
  detectMissingCaveatReviews,
  detectStaleVariantReferences,
  detectUnavailableJourneyTargets,
  detectVariantRedundancy,
  evaluateScenarioFeasibility,
  expandWaveDependencies,
  previewBatchAssignment,
  resolveBindingEligibility,
  resolveChannelSubstitutions,
  resolveContentFamily,
  resolveContentValidity,
  resolveLinkMechanismEligibility,
  resolvePrerequisiteState,
  resolveVariantPreparation,
  validateDependencyEndpoints,
  validateDestinationBinding,
  validateDistributionIntent,
  validateV29DistributionPlan,
  validateIntegrityEvidence,
  validateJourneyEdge,
  validateRedistributionEligibility,
  validateSourceRevisionRefs,
} from '../src/lib/channels/engine.ts';
import {
  CHANNELS_EVALUATION_CLOCK,
  createChannelsFixtureDataset,
} from '../src/lib/channels/fixtures.ts';

function buildPlanResolutions(
  ds: ReturnType<typeof createChannelsFixtureDataset>,
  planId = 'DST-024',
) {
  const v29 = ds.v29Distribution;
  const plan = v29.plans.find((p) => p.id === planId)!;
  const bindings = v29.bindings.filter((b) => b.planId === plan.id);
  const resolutions = new Map<string, ReturnType<typeof resolveBindingEligibility>>();
  const eligMap = new Map<string, ReturnType<typeof resolveBindingEligibility>['eligibility']>();
  const integMap = new Map<
    string,
    ReturnType<typeof resolveBindingEligibility>['integrityOutcome']
  >();
  const prepMap = new Map<string, ReturnType<typeof resolveBindingEligibility>['preparation']>();

  for (const b of bindings) {
    const variant = v29.contentFamilyVariants.find(
      (v) => v.revisionId === b.contentVariantRevisionRef,
    );
    const res = resolveBindingEligibility({
      workspaceId: plan.workspaceId,
      binding: b,
      variant,
      assets: ds.assets,
      rightsRecords: ds.rightsRecords,
      formatProfiles: ds.formatProfiles,
      stories: ds.stories,
      integrityAssessments: v29.integrityAssessments,
      v28Destinations: ds.v28Connected.destinations,
      v28Connections: ds.v28Connected.connections,
      v28Links: ds.v28Connected.connectionLinks,
      v28Grants: ds.v28Connected.grants,
      v28Credentials: ds.v28Connected.credentialProjections,
      v28Snapshots: ds.v28Connected.currentSnapshots,
      v28Evidence: ds.v28Connected.capabilityEvidence,
      v28Bindings: ds.v28Connected.workspaceBindings,
      adapters: ds.adapters,
      clockIso: CHANNELS_EVALUATION_CLOCK,
    });
    resolutions.set(b.revisionId, res);
    eligMap.set(b.revisionId, res.eligibility);
    integMap.set(b.revisionId, res.integrityOutcome);
    prepMap.set(b.revisionId, res.preparation);
  }

  return { plan, bindings, resolutions, eligMap, integMap, prepMap };
}

test('V29.1 Campaign Portfolio, Asset-vs-Binding Deduplication & 6 Communication Purposes (Sections 6, 7, 10, 32)', () => {
  const ds = createChannelsFixtureDataset();
  const v29 = ds.v29Distribution;
  const { plan, bindings, eligMap, integMap } = buildPlanResolutions(ds);

  assert.equal(ALL_COMMUNICATION_PURPOSES.length, 6);
  assert.deepEqual(ALL_COMMUNICATION_PURPOSES, [
    'discover',
    'understand',
    'discuss',
    'deepen',
    'apply',
    'return',
  ]);

  const family = resolveContentFamily({
    workspaceId: 'ws-ai-learning-demo',
    storyRef: 'ST-024',
    variants: v29.contentFamilyVariants,
  });
  for (const code of ['MV-024', 'SC-024-A', 'CC-024', 'TH-024', 'NL-024', 'LP-024', 'AR-024']) {
    assert.ok(
      family.some((v) => v.id === code),
      `Expected content family derivative ${code}`,
    );
  }

  const stale = detectStaleVariantReferences({
    plan,
    stories: ds.stories,
    variants: family,
    bindings,
  });
  assert.equal(stale.length, 0);

  const summary = derivePortfolioSummary({
    workspaceId: 'ws-ai-learning-demo',
    plans: v29.plans,
    bindings,
    variants: family,
    bindingEligibilities: eligMap,
    integrityOutcomes: integMap,
    staleVariants: stale,
  });

  assert.equal(summary.activeCampaignCount, 1);
  assert.equal(summary.assignedBindingCount, 9);
  // Shared vertical video AST-ST024-SHORT54@r2 and diagram AST-ST024-DIAGRAM@r1 serve multiple bindings without asset duplication!
  assert.ok(
    summary.distinctAssetCount < summary.assignedBindingCount,
    'Distinct assets must not be inflated by multi-destination bindings',
  );
  assert.equal(summary.distinctAssetCount, 4);

  // Zero credentials/secrets in V29 serialized state
  const serialized = JSON.stringify(v29);
  assert.ok(!serialized.includes('accessToken'));
  assert.ok(!serialized.includes('refreshToken'));
  assert.ok(!serialized.includes('clientSecret'));
});

test('V29.2 Source Lineage, Candidate vs Approved Derivative & Scenario G Localization Drift (Sections 7, 21, 33G, 34)', () => {
  const ds = createChannelsFixtureDataset();
  const v29 = ds.v29Distribution;

  // Missing story revision rejected
  assert.equal(
    validateSourceRevisionRefs({
      sourceRevisionRefs: ['ST-MISSING@v1'],
      stories: ds.stories,
      workspaceId: 'ws-ai-learning-demo',
    }).outcome,
    'source-missing-or-unapproved',
  );

  // Proposed/in-preparation derivatives (NL-024, AR-024) and missing derivatives (FM-024-GAP) never masquerade as approved deliverables
  const nl024 = v29.contentFamilyVariants.find((v) => v.id === 'NL-024')!;
  const fmGap = v29.contentFamilyVariants.find((v) => v.id === 'FM-024-GAP')!;
  const mv024 = v29.contentFamilyVariants.find((v) => v.id === 'MV-024')!;

  const prepNl = resolveVariantPreparation({ variant: nl024, assets: ds.assets });
  assert.equal(prepNl.state, 'in-preparation');
  assert.equal(prepNl.isApprovedDeliverable, false);

  const prepMissing = resolveVariantPreparation({ variant: fmGap, assets: ds.assets });
  assert.equal(prepMissing.state, 'missing');
  assert.equal(prepMissing.isApprovedDeliverable, false);

  // Withdrawn Library asset blocks derivative availability
  const withdrawnAssets = ds.assets.map((a) =>
    a.id === 'AST-ST024-MASTER' ? { ...a, withdrawn: true } : a,
  );
  assert.equal(
    resolveVariantPreparation({ variant: mv024, assets: withdrawnAssets }).state,
    'missing',
  );

  // Scenario G: English source & English variants move to ST-024@v8 while Arabic AR-024@r1 stays on ST-024@v7
  const storiesV8 = ds.stories.map((s) =>
    s.id === 'ST-024' ? { ...s, latestAvailableRevisionId: 'v8' } : s,
  );
  const variantsV8En = v29.contentFamilyVariants.map((v) =>
    v.storyRef === 'ST-024' && v.languageTag.startsWith('en')
      ? { ...v, sourceRevisionRef: 'ST-024@v8' }
      : v,
  );
  const planV8 = {
    ...v29.plans[0],
    sourceRevisionRefs: ['ST-024@v8'],
  };
  const drift = detectStaleVariantReferences({
    plan: planV8,
    stories: storiesV8,
    variants: variantsV8En,
    bindings: v29.bindings,
  });
  assert.equal(drift.length, 1);
  assert.equal(drift[0].bindingRevisionRef, 'DB-009@r1');
  assert.equal(drift[0].isLocalizationDrift, true);
});

test('V29.3 Capability-Aware Routing, Duplicate Binding Guard, Batch Preview & Scenario D Substitution (Sections 9, 14, 18, 33D)', () => {
  const ds = createChannelsFixtureDataset();
  const v29 = ds.v29Distribution;
  const { bindings, resolutions } = buildPlanResolutions(ds);

  // DB-001 (YouTube Master Direct) is eligible; DB-004 (TikTok Manual) is conditional manual-route-candidate; DB-003 (distorted) is blocked; DB-008 (in-prep) is preparation-required
  assert.equal(resolutions.get('DB-001@r2')?.eligibility, 'eligible');
  assert.equal(resolutions.get('DB-004@r2')?.routingClassification, 'manual-route-candidate');
  assert.equal(resolutions.get('DB-003@r1')?.eligibility, 'blocked');
  assert.equal(resolutions.get('DB-008@r1')?.routingClassification, 'preparation-required');

  // Cross-workspace destination binding is deterministically blocked
  const db001 = bindings.find((b) => b.revisionId === 'DB-001@r2')!;
  const crossWs = resolveBindingEligibility({
    workspaceId: 'ws-medical-media',
    binding: db001,
    variant: v29.contentFamilyVariants.find((v) => v.id === 'MV-024'),
    assets: ds.assets,
    rightsRecords: ds.rightsRecords,
    formatProfiles: ds.formatProfiles,
    stories: ds.stories,
    integrityAssessments: v29.integrityAssessments,
    v28Destinations: ds.v28Connected.destinations,
    v28Connections: ds.v28Connected.connections,
    v28Links: ds.v28Connected.connectionLinks,
    v28Grants: ds.v28Connected.grants,
    v28Credentials: ds.v28Connected.credentialProjections,
    v28Snapshots: ds.v28Connected.currentSnapshots,
    v28Evidence: ds.v28Connected.capabilityEvidence,
    v28Bindings: ds.v28Connected.workspaceBindings,
    adapters: ds.adapters,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(crossWs.eligibility, 'blocked');
  assert.ok(crossWs.reasonCodes.includes('DESTINATION_OUTSIDE_ACTIVE_WORKSPACE_SCOPE'));

  // Duplicate binding occurrence blocked vs intentional distinct repeat occurrence allowed
  const dupAttempt = detectDuplicateBindings({
    candidate: { ...db001 },
    existingBindings: bindings,
  });
  assert.equal(dupAttempt.isDuplicate, true);
  assert.equal(
    validateDestinationBinding({
      binding: { ...db001, revisionId: 'DB-DUP@r1' },
      existingBindings: bindings,
    }).outcome,
    'binding-duplicate-blocked',
  );
  assert.equal(
    detectDuplicateBindings({
      candidate: { ...db001, occurrenceRef: 'OCC-WAVE06-REDISCOVERY-02' },
      existingBindings: bindings,
    }).isDuplicate,
    false,
  );

  // Batch assignment preview reports incompatible formats and duplicates explicitly without silent skipping
  const batch = previewBatchAssignment({
    planId: 'DST-024',
    workspaceId: 'ws-ai-learning-demo',
    variantRevisionRefs: ['MV-024@r3', 'SC-024-A@r2'],
    targetSlots: v29.matrixSlots.filter(
      (s) =>
        s.slotId === 'CHN-YT-SHORTS::FMT-YT-SHORT' ||
        s.slotId === 'CHN-MED-ARCHIVE::FMT-MED-ARTICLE',
    ),
    locale: 'en-US',
    occurrenceRef: 'OCC-BATCH-TEST',
    variants: v29.contentFamilyVariants,
    existingBindings: bindings,
    formatProfiles: ds.formatProfiles,
    v28Destinations: ds.v28Connected.destinations,
    v28Bindings: ds.v28Connected.workspaceBindings,
  });
  assert.equal(batch.length, 4);
  assert.ok(batch.some((b) => b.outcome === 'ready-to-stage-draft'));
  assert.ok(batch.some((b) => b.outcome === 'incompatible-format-blocked'));
  assert.ok(batch.some((b) => b.outcome === 'destination-ineligible-blocked'));

  // Redundancy detector preserves multi-locale & multi-destination pairs as complementary
  const redundancy = detectVariantRedundancy({
    bindings,
    variants: v29.contentFamilyVariants,
  });
  assert.ok(redundancy.some((r) => r.classification === 'justified-complementary-difference'));

  // Scenario D: Direct route capability loss surfaces Manual Passport & compatible format substitutions
  const db005 = bindings.find((b) => b.revisionId === 'DB-005@r2')!;
  const subs = resolveChannelSubstitutions({
    workspaceId: 'ws-ai-learning-demo',
    unavailableBinding: db005,
    variant: v29.contentFamilyVariants.find(
      (v) => v.revisionId === db005.contentVariantRevisionRef,
    ),
    slots: v29.matrixSlots,
    formatProfiles: ds.formatProfiles,
    v28Destinations: ds.v28Connected.destinations,
    v28Bindings: ds.v28Connected.workspaceBindings,
  });
  assert.ok(subs.some((s) => s.proposedDeliveryMode === 'manual' && s.requiresPublishingReview));
});

test('V29.4 Narrative Coverage Formula, Empty Denominator Guard & Scenario B Non-Compensatory Integrity (Sections 12, 13, 33B)', () => {
  const ds = createChannelsFixtureDataset();
  const v29 = ds.v29Distribution;
  const { plan, bindings, eligMap, prepMap } = buildPlanResolutions(ds);

  // Empty required-obligation set returns percentage=null ('Not applicable') without division by zero
  const emptySummary = deriveCoverageRatioSummary({
    assessments: [],
    scope: 'entire-plan',
    basis: 'reviewed-eligible',
  });
  assert.equal(emptySummary.percentage, null);
  assert.ok(emptySummary.displayLabel.startsWith('Not applicable'));

  // Reviewed-eligible basis leaves Failure Modes (OBL-CON-FAILURE-MODES) missing because NL-024 is still in-preparation!
  const reviewedCov = calculateNarrativeCoverage({
    plan,
    obligations: v29.obligations,
    bindings,
    variants: v29.contentFamilyVariants,
    bindingEligibilities: eligMap,
    bindingPreparations: prepMap,
    scope: 'entire-plan',
    basis: 'reviewed-eligible',
  });
  const failureGap = deriveCoverageGaps(reviewedCov.assessments).find(
    (a) => a.obligationRef === 'OBL-CON-FAILURE-MODES',
  );
  assert.ok(failureGap, 'Failure Modes must remain uncovered under reviewed-eligible basis');
  assert.equal(failureGap!.state, 'missing');

  // Planned basis (which includes in-preparation NL-024@r1) covers OBL-CON-FAILURE-MODES
  const plannedCov = calculateNarrativeCoverage({
    plan,
    obligations: v29.obligations,
    bindings,
    variants: v29.contentFamilyVariants,
    bindingEligibilities: eligMap,
    bindingPreparations: prepMap,
    scope: 'entire-plan',
    basis: 'planned',
  });
  assert.equal(
    plannedCov.assessments.find((a) => a.obligationRef === 'OBL-CON-FAILURE-MODES')?.state,
    'covered',
  );

  // Scenario B: Short-form rewrite SC-024-RISK omits mandatory caveat -> blocked by Message Integrity Gate
  const db003 = bindings.find((b) => b.revisionId === 'DB-003@r1')!;
  const scRisk = v29.contentFamilyVariants.find((v) => v.id === 'SC-024-RISK')!;
  const integrity = validateIntegrityEvidence({
    binding: db003,
    variant: scRisk,
    stories: ds.stories,
    assessments: v29.integrityAssessments,
  });
  assert.equal(integrity.outcome, 'block');
  assert.ok(integrity.blockingReasons.some((r) => r.includes('OMITTED_MANDATORY_CAVEATS')));

  const caveatGaps = detectMissingCaveatReviews({
    plan,
    obligations: v29.obligations,
    bindings,
    variants: v29.contentFamilyVariants,
    assessments: v29.integrityAssessments,
  });
  assert.ok(caveatGaps.some((g) => g.bindingRevisionRef === 'DB-003@r1'));
});

test('V29.5 Distribution Waves, Anchor Dependency Guard & Scenario E Combined Wave+Binding Cycle Detection (Sections 11, 33E, 34)', () => {
  const ds = createChannelsFixtureDataset();
  const v29 = ds.v29Distribution;
  const { plan, bindings } = buildPlanResolutions(ds);
  const waves = v29.waves.filter((w) => w.planId === plan.id);
  const deps = v29.dependencies.filter((d) => d.planRevisionRef === plan.revisionId);

  // Baseline graph is acyclic; optional W01 teaser does NOT block W02 Anchor DB-001; W03 DB-002 has valid future conditional prerequisite
  const baseCycle = detectDependencyCycles({ bindings, waves, dependencies: deps });
  assert.equal(baseCycle.hasCycle, false);

  const db001Prereq = resolvePrerequisiteState({
    binding: bindings.find((b) => b.revisionId === 'DB-001@r2')!,
    dependencies: deps,
    publications: ds.publicationRecords,
  });
  assert.equal(db001Prereq.allMandatorySatisfiedNow, true);
  assert.deepEqual(db001Prereq.unsatisfiedOptionalDependencyIds, ['DEP-OPT-W01']);

  const db002Prereq = resolvePrerequisiteState({
    binding: bindings.find((b) => b.revisionId === 'DB-002@r2')!,
    dependencies: deps,
    publications: ds.publicationRecords,
  });
  assert.equal(db002Prereq.allMandatorySatisfiedNow, false);
  assert.equal(db002Prereq.hasValidFutureConditionalPrerequisites, true);

  // Self-dependency & negative delay validation
  const selfAndNeg = validateDependencyEndpoints({
    id: 'DEP-BAD',
    planRevisionRef: plan.revisionId,
    dependent: { kind: 'binding', ref: 'DB-001@r2' },
    prerequisite: { kind: 'binding', ref: 'DB-001@r2' },
    condition: 'minimum-delay',
    mandatory: true,
    minimumDelaySeconds: -60,
    currentlySatisfiedInFixture: false,
    futureConditionalAcceptable: false,
    evidenceRefs: [],
    notes: 'Invalid self + negative delay',
  });
  assert.equal(selfAndNeg.valid, false);
  assert.equal(selfAndNeg.isSelfDependency, true);
  assert.equal(selfAndNeg.hasNegativeDelay, true);

  // Scenario E: Cross-level cycle (W03 -> DB-001@r2 AND DB-001@r2 -> W03) is acyclic at wave-only and binding-only levels, but cyclic after expandWaveDependencies!
  const crossLevelDeps = [
    ...deps,
    {
      id: 'DEP-CROSS-CYCLE',
      planRevisionRef: plan.revisionId,
      dependent: { kind: 'binding' as const, ref: 'DB-001@r2' },
      prerequisite: { kind: 'wave' as const, ref: 'W03' },
      condition: 'wave-prerequisite' as const,
      mandatory: true,
      minimumDelaySeconds: null,
      currentlySatisfiedInFixture: false,
      futureConditionalAcceptable: true,
      evidenceRefs: [],
      notes: 'Cross-level cycle test',
    },
  ];
  const expanded = expandWaveDependencies({
    bindings,
    waves,
    dependencies: crossLevelDeps,
  });
  assert.ok(expanded.some((e) => e.viaWaveExpansion));
  const cycleRes = detectDependencyCycles({
    bindings,
    waves,
    dependencies: crossLevelDeps,
  });
  assert.equal(cycleRes.hasCycle, true);
  assert.ok(cycleRes.affectedBindingRefs.includes('DB-001@r2'));

  const closure = calculateDependencyClosure({
    seedBindingRefs: ['DB-002@r2'],
    bindings,
    waves,
    dependencies: deps,
  });
  assert.ok(closure.includes('DB-001@r2'));
});

test('V29.6 Audience Journey & CTA Bridge Validator (Sections 16 & 34)', () => {
  const ds = createChannelsFixtureDataset();
  const v29 = ds.v29Distribution;
  const { bindings } = buildPlanResolutions(ds);

  // JRN-003 (clickable-post-link on Instagram Carousel) is deterministically blocked
  const jrn003 = v29.journeyEdges.find((j) => j.id === 'JRN-003')!;
  const igFmt = ds.formatProfiles.find((f) => f.id === 'FMT-IG-CAROUSEL')!;
  assert.equal(
    resolveLinkMechanismEligibility({
      mechanism: 'clickable-post-link',
      formatProfile: igFmt,
    }).outcome,
    'block',
  );
  const check003 = validateJourneyEdge({
    edge: jrn003,
    bindings,
    variants: v29.contentFamilyVariants,
    formatProfiles: ds.formatProfiles,
    publications: ds.publicationRecords,
  });
  assert.equal(check003.outcome, 'block');

  // Intentional complementary audience journey loop (JRN-004 DB-001 -> DB-008 and JRN-005 DB-008 -> DB-001) is allowed!
  const jrn005 = v29.journeyEdges.find((j) => j.id === 'JRN-005')!;
  const check005 = validateJourneyEdge({
    edge: jrn005,
    bindings,
    variants: v29.contentFamilyVariants,
    formatProfiles: ds.formatProfiles,
    publications: ds.publicationRecords,
  });
  assert.notEqual(check005.outcome, 'block');

  const flagged = detectUnavailableJourneyTargets({
    edges: v29.journeyEdges,
    bindings,
    variants: v29.contentFamilyVariants,
    formatProfiles: ds.formatProfiles,
    publications: ds.publicationRecords,
  });
  assert.ok(flagged.some((f) => f.edgeId === 'JRN-003' && f.outcome === 'block'));
});

test('V29.7 Scenario Lab, Scenario F Shared Asset Economics, Unknown Estimates & Playbooks (Sections 17, 22, 33F, 34)', () => {
  const ds = createChannelsFixtureDataset();
  const v29 = ds.v29Distribution;
  const { plan, bindings, eligMap, integMap, prepMap } = buildPlanResolutions(ds);

  // Scenario F: DB-002 (YT Shorts) + DB-004 (TikTok) share WORK-VERT-CLIP-024 (2.0h), plus 0.5h + 0.5h adaptations + 0.5h shared review, and completed WORK-MASTER-QC = 0.0h -> exact 3.5h!
  const sharedWork = collectUniquePreparationWork({
    selectedBindingRevisionRefs: ['DB-002@r2', 'DB-004@r2'],
    workItems: v29.workItems,
  });
  const sharedEffort = calculateRemainingEffort(sharedWork);
  assert.equal(sharedEffort.completedWorkItemCount, 1);
  assert.equal(sharedEffort.sharedWorkHoursCountedOnce, 2.0);
  assert.equal(sharedEffort.knownRemainingHours, 3.5);
  assert.equal(sharedEffort.unknownEstimateCount, 0);

  // Negative or non-finite work estimate is flagged invalid/unknown rather than subtracted
  const invalidEffort = calculateRemainingEffort([
    {
      id: 'WORK-NEG',
      taskRef: 'BAD',
      label: 'Invalid Negative Estimate',
      kind: 'review',
      ownerModuleRef: 'Script',
      estimatedRemainingHours: -2.5,
      prerequisiteWorkItemRefs: [],
      requiredByBindingRevisionRefs: ['DB-001@r2'],
      status: 'planned',
      estimateSourceRef: null,
      isSimulated: true,
    },
  ]);
  assert.equal(invalidEffort.knownRemainingHours, 0);
  assert.equal(invalidEffort.unknownEstimateCount, 1);
  assert.deepEqual(invalidEffort.invalidEstimateItemIds, ['WORK-NEG']);

  // Evaluate Lean (blocked by omitting Failure Modes), Balanced (8.0h <= 8.0h budget -> conditional), Extended (unknown estimate -> unknown)
  const waves = v29.waves.filter((w) => w.planId === plan.id);
  const deps = v29.dependencies.filter((d) => d.planRevisionRef === plan.revisionId);
  const evals = compareDistributionScenarios(
    v29.scenarios.map((scenario) =>
      evaluateScenarioFeasibility({
        scenario,
        plan,
        allBindings: bindings,
        variants: v29.contentFamilyVariants,
        obligations: v29.obligations,
        waves,
        dependencies: deps,
        workItems: v29.workItems,
        bindingEligibilities: eligMap,
        bindingIntegrityOutcomes: integMap,
        bindingPreparations: prepMap,
      }),
    ),
  );
  const leanEval = evals.find((e) => e.scenarioRef === 'SCEN-024-LEAN')!;
  const balEval = evals.find((e) => e.scenarioRef === 'SCEN-024-BALANCED')!;
  const extEval = evals.find((e) => e.scenarioRef === 'SCEN-024-EXTENDED')!;
  assert.equal(leanEval.feasibility, 'blocked');
  assert.equal(balEval.feasibility, 'conditional');
  assert.equal(balEval.knownRemainingHours, 8.0);
  assert.equal(extEval.feasibility, 'unknown');
  assert.equal(extEval.unknownEstimateCount, 1);

  // Zero-budget scenario with remaining work is blocked
  const zeroBudgetEval = evaluateScenarioFeasibility({
    scenario: {
      ...v29.scenarios.find((s) => s.id === 'SCEN-024-BALANCED')!,
      id: 'SCEN-ZERO',
      preparationBudgetHours: 0,
    },
    plan,
    allBindings: bindings,
    variants: v29.contentFamilyVariants,
    obligations: v29.obligations,
    waves,
    dependencies: deps,
    workItems: v29.workItems,
    bindingEligibilities: eligMap,
    bindingIntegrityOutcomes: integMap,
    bindingPreparations: prepMap,
  });
  assert.equal(zeroBudgetEval.feasibility, 'blocked');

  // Marginal contribution provides qualitative rationale without numeric reach forecasts
  const marginal = calculateMarginalContribution({
    scenario: v29.scenarios.find((s) => s.id === 'SCEN-024-BALANCED')!,
    targetBindingRevisionRef: 'DB-008@r1',
    allBindings: bindings,
    variants: v29.contentFamilyVariants,
    workItems: v29.workItems,
  });
  assert.ok(marginal.additionalUniqueConceptCoverage.includes('failure-modes'));
  assert.equal(marginal.deltaKnownEffortHours, 2.5);

  // Scenario adoption & Playbook application create new draft revisions without mutating base plan
  const draft = applyDistributionPlaybook({
    basePlan: plan,
    playbook: v29.playbooks[0],
    availableBindings: bindings,
    variants: v29.contentFamilyVariants,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(draft.revision, plan.revision + 1);
  assert.equal(draft.status, 'draft');
  assert.equal(draft.supersedesRevisionRef, plan.revisionId);
  const diff = comparePlanRevisions({ previous: plan, candidate: draft });
  assert.equal(diff.previousBudgetHours, 8.0);
  assert.equal(diff.candidateBudgetHours, 8.5);
});

test('V29.8 Content Validity, Scenarios A & C Immutable Intent Handoff, Duplicate Guard & Selective Revision Impact (Sections 19, 20, 23, 33A, 33C)', () => {
  const ds = createChannelsFixtureDataset();
  const v29 = ds.v29Distribution;
  const { plan, bindings, resolutions, eligMap, integMap, prepMap } = buildPlanResolutions(ds);
  const passport = v29.validityPassports.find((vp) => vp.planRevisionRef === plan.revisionId)!;

  // Evergreen classification never overrides expired underlying rights!
  const validityOk = resolveContentValidity({
    passport,
    rightsRecords: ds.rightsRecords,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(validityOk.outcome, 'validity-current');

  const expiredRights = ds.rightsRecords.map((r) =>
    r.id === 'RIGHTS-ST024-CORE-CLEARED' ? { ...r, status: 'expired' as const } : r,
  );
  assert.equal(
    resolveContentValidity({
      passport,
      rightsRecords: expiredRights,
      clockIso: CHANNELS_EVALUATION_CLOCK,
    }).outcome,
    'validity-blocked',
  );

  // Repeat distribution requires distinct occurrenceRef
  assert.equal(
    validateRedistributionEligibility({
      passport,
      rightsRecords: ds.rightsRecords,
      proposedOccurrenceRef: 'OCC-S02-ANCHOR-01',
      existingOccurrencesForBindingTarget: ['OCC-S02-ANCHOR-01'],
      clockIso: CHANNELS_EVALUATION_CLOCK,
    }).outcome,
    'redistribution-blocked',
  );
  assert.equal(
    validateRedistributionEligibility({
      passport,
      rightsRecords: ds.rightsRecords,
      proposedOccurrenceRef: 'OCC-S02-WAVE06-REPEAT-02',
      existingOccurrencesForBindingTarget: ['OCC-S02-ANCHOR-01'],
      clockIso: CHANNELS_EVALUATION_CLOCK,
    }).outcome,
    'redistribution-eligible-for-review',
  );

  // Scenario A: Approve plan -> DB-001@r2 produces planning-ready immutable intent; DB-002@r2 produces conditional-planning-ready; DB-003@r1 is intent-blocked!
  const approvedPlan = { ...plan, status: 'approved' as const };
  const waves = v29.waves.filter((w) => w.planId === plan.id);
  const deps = v29.dependencies.filter((d) => d.planRevisionRef === plan.revisionId);
  const cycle = detectDependencyCycles({ bindings, waves, dependencies: deps });

  const db001 = bindings.find((b) => b.revisionId === 'DB-001@r2')!;
  const mv024 = v29.contentFamilyVariants.find((v) => v.id === 'MV-024')!;
  const db001Prereq = resolvePrerequisiteState({
    binding: db001,
    dependencies: deps,
    publications: ds.publicationRecords,
  });
  const check001 = validateDistributionIntent({
    plan: approvedPlan,
    binding: db001,
    variant: mv024,
    bindingResolution: resolutions.get(db001.revisionId)!,
    prerequisiteState: db001Prereq,
    cycleResult: cycle,
    validityDecision: validityOk,
  });
  assert.equal(check001.outcome, 'planning-ready');

  const intent001 = buildDistributionIntent({
    plan: approvedPlan,
    binding: db001,
    variant: mv024,
    wave: waves.find((w) => w.id === db001.waveRef),
    bindingResolution: resolutions.get(db001.revisionId)!,
    prerequisiteState: db001Prereq,
    validationDecision: check001,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.ok(intent001 !== null);
  assert.equal(Object.isFrozen(intent001), true);
  assert.equal(intent001!.grantsPublishingAuthority, false);
  assert.equal(intent001!.locale, 'en-US');
  assert.equal(intent001!.platformFormatRef, 'FMT-YT-LONG');

  // Conditional planning handoff on DB-002@r2 (waiting on W02 anchor publication)
  const db002 = bindings.find((b) => b.revisionId === 'DB-002@r2')!;
  const sc024A = v29.contentFamilyVariants.find((v) => v.id === 'SC-024-A')!;
  const db002Prereq = resolvePrerequisiteState({
    binding: db002,
    dependencies: deps,
    publications: ds.publicationRecords,
  });
  const check002 = validateDistributionIntent({
    plan: approvedPlan,
    binding: db002,
    variant: sc024A,
    bindingResolution: resolutions.get(db002.revisionId)!,
    prerequisiteState: db002Prereq,
    cycleResult: cycle,
    validityDecision: validityOk,
  });
  assert.equal(check002.outcome, 'conditional-planning-ready');

  // Distorted DB-003@r1 is strictly blocked
  const db003 = bindings.find((b) => b.revisionId === 'DB-003@r1')!;
  const check003 = validateDistributionIntent({
    plan: approvedPlan,
    binding: db003,
    variant: v29.contentFamilyVariants.find((v) => v.id === 'SC-024-RISK'),
    bindingResolution: resolutions.get(db003.revisionId)!,
    prerequisiteState: resolvePrerequisiteState({
      binding: db003,
      dependencies: deps,
      publications: ds.publicationRecords,
    }),
    cycleResult: cycle,
    validityDecision: validityOk,
  });
  assert.equal(check003.outcome, 'intent-blocked');

  // Duplicate handoff detection & separate lifecycle event progression
  const candidateId = computeDistributionIntentId({
    planRevisionRef: approvedPlan.revisionId,
    bindingRevisionRef: db001.revisionId,
    sourceRevisionRefs: db001.sourceRevisionRefs,
    variantRevisionRef: db001.contentVariantRevisionRef,
    destinationChannelRef: db001.destinationChannelRef,
    platformFormatRef: db001.platformFormatRef,
    locale: db001.locale,
    deliveryMode: 'direct',
  });
  const events = [
    {
      id: 'EVT-1',
      intentRef: intent001!.id,
      kind: 'handed-off' as const,
      evidenceRefs: [],
      reason: 'Handed off',
      occurredAt: CHANNELS_EVALUATION_CLOCK,
    },
    {
      id: 'EVT-2',
      intentRef: intent001!.id,
      kind: 'acknowledged' as const,
      evidenceRefs: [],
      reason: 'Publishing acknowledged',
      occurredAt: CHANNELS_EVALUATION_CLOCK,
    },
  ];
  assert.equal(
    detectDuplicateHandoff({
      candidateIntentId: candidateId,
      existingIntents: [intent001!],
      intentEvents: events,
    }).isDuplicate,
    true,
  );
  assert.equal(deriveIntentLifecycle({ intentId: intent001!.id, events }), 'acknowledged');

  // Scenario C: Source revision ST-024@v7 -> ST-024@v8 selective impact preserves historical publications and frozen intent payloads!
  const impact = calculateDistributionImpact({
    workspaceId: 'ws-ai-learning-demo',
    triggerKind: 'claim-correction',
    storyId: 'ST-024',
    previousRevisionRef: 'ST-024@v7',
    currentRevisionRef: 'ST-024@v8',
    changeRefs: ['CLM-MEM-02-FIX'],
    variants: [
      ...v29.contentFamilyVariants,
      {
        ...mv024,
        id: 'VAR-UNKNOWN-LINEAGE',
        revisionId: 'VAR-UNKNOWN-LINEAGE@r1',
        sourceRevisionRef: '',
      },
    ],
    bindings,
    journeyEdges: v29.journeyEdges,
    intents: [intent001!],
    releases: ds.releasePackages,
    publications: ds.publicationRecords,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.equal(
    impact.items.find((i) => i.affectedEntityRef === 'VAR-UNKNOWN-LINEAGE@r1')?.impact,
    'unknown',
  );
  assert.ok(
    impact.items
      .filter((i) => i.entityKind === 'historical-publication')
      .every((i) => i.impact === 'unaffected'),
  );
  assert.equal(impact.items.find((i) => i.affectedEntityRef === intent001!.id)?.impact, 'affected');
  assert.deepEqual(intent001!.sourceRevisionRefs, ['ST-024@v7']);

  // Plan validation, Debt & 6-layer Atlas projection smoke checks
  const cov = calculateNarrativeCoverage({
    plan,
    obligations: v29.obligations,
    bindings,
    variants: v29.contentFamilyVariants,
    bindingEligibilities: eligMap,
    bindingPreparations: prepMap,
    scope: 'entire-plan',
    basis: 'reviewed-eligible',
  });
  const debt = deriveDistributionDebt({
    plan,
    obligations: v29.obligations,
    coverageAssessments: cov.assessments,
    bindings,
    variants: v29.contentFamilyVariants,
    staleVariants: [],
    missingCaveats: [],
    cycleResult: cycle,
    scenarioEvaluation: undefined,
  });
  assert.ok(debt.length >= 3);

  const planVal = validateV29DistributionPlan({
    plan,
    stories: ds.stories,
    bindings,
    cycleResult: cycle,
    coverageAssessments: cov.assessments,
    obligations: v29.obligations,
    bindingEligibilities: eligMap,
    integrityOutcomes: integMap,
    validityPassport: passport,
    rightsRecords: ds.rightsRecords,
    clockIso: CHANNELS_EVALUATION_CLOCK,
  });
  assert.ok(planVal.findings.length >= 2);

  const atlas = buildNarrativeDistributionAtlas({
    plan,
    stories: ds.stories,
    variants: v29.contentFamilyVariants,
    bindings,
    v28Destinations: ds.v28Connected.destinations,
    intents: [intent001!],
    intentEvents: events,
    bindingEligibilities: eligMap,
    integrityOutcomes: integMap,
    staleBindingRefs: new Set(),
    purposeFilter: 'all',
    destinationFilter: 'all',
    localeFilter: 'all',
    waveFilter: 'all',
  });
  assert.ok(atlas.nodes.some((n) => n.layerIndex === 0));
  assert.ok(atlas.nodes.some((n) => n.layerIndex === 5));
  assert.equal(
    createDistributionPlanDraft({ basePlan: plan, clockIso: CHANNELS_EVALUATION_CLOCK }).revision,
    3,
  );
});
