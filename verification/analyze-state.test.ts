import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANALYZE_DEFAULT_HREF,
  analyzePageForPath,
  analyzePages,
} from '../src/lib/analyze/navigation.ts';
import { FUTURE_ANALYZE_DATA_GATE, type ComparisonBaseline } from '../src/lib/analyze/domain.ts';
import {
  FIXED_ANALYZE_CLOCK,
  METRIC_DEFINITIONS,
  createAnalyzeFixtures,
} from '../src/lib/analyze/fixtures.ts';
import {
  ANALYZE_SKILL_CANDIDATES,
  ANALYZE_SKILLS_SNAPSHOT_META,
  EXPERIMENTATION_LOOP_SCRIPT_MAP,
  PLATFORM_CAPABILITY_DESCRIPTORS,
  resolveAnalyzeSkillPassports,
} from '../src/lib/analyze/skills-platforms.ts';
import {
  aggregateMetricObservations,
  buildMatchedBaseline,
  calculateContentAge,
  calculateMetricDelta,
  calculateOutlierRatio,
  calculateRetentionDifference,
  calculateSupportedEffectEstimate,
  detectLearningDrift,
  evaluateBaselineValidity,
  evaluateDataCoverage,
  evaluateExperimentGuardrails,
  evaluateExperimentValidity,
  evaluateFindingEvidence,
  identifyDataQualityFindings,
  prepareActionProposal,
  propagateEvidenceInvalidation,
  resolveContentTimeBindings,
  resolveLearningApplicability,
  resolveMetricDefinition,
  resolvePublicationAlignment,
  validateActionHandoff,
  validateAggregationCompatibility,
  validateEvidencePassport,
  validateExperimentDesign,
  validateExperimentTransition,
  validateLearningRecord,
  validateMetricObservation,
  validateRetentionSeries,
} from '../src/lib/analyze/engines.ts';

test('Analyze V14 navigation defines exact 6 primary views and resolves /analyze to /analyze/overview', () => {
  assert.equal(ANALYZE_DEFAULT_HREF, '/analyze/overview');
  assert.equal(analyzePages.length, 6);
  assert.deepEqual(
    analyzePages.map((p) => p.id),
    ['overview', 'content-retention', 'audience', 'opportunities', 'experiments', 'learning'],
  );
  assert.equal(analyzePageForPath('/analyze')?.id, 'overview');
  assert.equal(analyzePageForPath('/analyze/')?.id, 'overview');
  assert.equal(analyzePageForPath('/analyze/experiments')?.id, 'experiments');
  assert.equal(analyzePageForPath('/analyze/not-a-view'), undefined);
});

test('Metric Semantic Engine — distinguishes missing from legitimate zero, deduplicates observations, and blocks incompatible versions, currencies, unweighted ratios, and cumulative snapshot sums', () => {
  const fx = createAnalyzeFixtures();
  const revDef = resolveMetricDefinition(METRIC_DEFINITIONS, 'estimated-revenue')!;
  const strikesDef = resolveMetricDefinition(METRIC_DEFINITIONS, 'rights-strikes')!;
  const viewsDef = resolveMetricDefinition(METRIC_DEFINITIONS, 'views')!;
  const ctrDef = resolveMetricDefinition(METRIC_DEFINITIONS, 'impressions-ctr')!;
  const subsDef = resolveMetricDefinition(METRIC_DEFINITIONS, 'subscribers-gained')!;
  const uniquesDef = resolveMetricDefinition(METRIC_DEFINITIONS, 'unique-viewers')!;

  // 1. Missing metric -> insufficient-data, NEVER 0
  const missingRev = fx.observations.find((o) => o.id === 'obs-dep03-rev-missing')!;
  const missingCheck = validateMetricObservation(missingRev, revDef);
  assert.equal(missingCheck.isMissing, true);
  assert.equal(missingCheck.isLegitimateZero, false);
  const missingAgg = aggregateMetricObservations([missingRev], revDef);
  assert.equal(missingAgg.status, 'insufficient-data');

  // 2. Legitimate zero -> preserved as 0
  const zeroStrikes = fx.observations.find((o) => o.id === 'obs-dep03-strikes-zero')!;
  const zeroCheck = validateMetricObservation(zeroStrikes, strikesDef);
  assert.equal(zeroCheck.isMissing, false);
  assert.equal(zeroCheck.isLegitimateZero, true);
  const zeroAgg = aggregateMetricObservations([zeroStrikes], strikesDef);
  assert.equal(zeroAgg.status, 'ok');
  assert.equal(zeroAgg.value.value, 0);

  // 3. Duplicate observation deduplication -> 4.82M, NOT 9.64M
  const dep03Views = fx.observations.filter(
    (o) => o.publicationId === 'pub-dep-ep03-yt' && o.metricDefinitionId === 'views',
  );
  assert.equal(dep03Views.length, 2);
  const dedupAgg = aggregateMetricObservations(dep03Views, viewsDef);
  assert.equal(dedupAgg.status, 'ok');
  assert.equal(dedupAgg.value.value, 4_820_000);
  assert.equal(dedupAgg.value.duplicateIds.length, 1);

  // 4. Incompatible metric version rejected
  const legacyTt = fx.observations.find((o) => o.id === 'obs-tt-short-stale')!;
  assert.equal(aggregateMetricObservations([legacyTt], viewsDef).status, 'incompatible');

  // 5. Missing denominator blocks multi-observation weighted-ratio pooling
  const ctrWithDenom = fx.observations.find((o) => o.id === 'obs-dep03-ctr-28d')!;
  const ctrNoDenom = fx.observations.find((o) => o.id === 'obs-ep02-ctr-missing-denom')!;
  assert.equal(
    validateAggregationCompatibility([ctrWithDenom, ctrNoDenom], ctrDef).compatible,
    false,
  );

  // 6. Different currencies (USD vs EUR) rejected
  const revUsd = fx.observations.find((o) => o.id === 'obs-ep01-rev-usd')!;
  const revEur = fx.observations.find((o) => o.id === 'obs-ep02-rev-eur')!;
  assert.equal(validateAggregationCompatibility([revUsd, revEur], revDef).compatible, false);

  // 7. Cumulative snapshots & non-additive unique viewers rejected from summation
  const snap1 = fx.observations.find((o) => o.id === 'obs-dep03-subs-28d')!;
  const snap2 = { ...snap1, id: 'obs-dep03-subs-14d', periodEnd: '2026-11-15T12:00:00Z' };
  assert.equal(
    validateAggregationCompatibility([snap1, snap2], {
      ...subsDef,
      aggregationRule: 'sum-compatible',
    }).compatible,
    false,
  );
  assert.equal(
    validateAggregationCompatibility(
      [
        { ...snap1, id: 'u1', metricDefinitionId: 'unique-viewers', unit: 'viewers' },
        {
          ...snap1,
          id: 'u2',
          metricDefinitionId: 'unique-viewers',
          unit: 'viewers',
          publicationId: 'pub-dep-ep02-yt',
        },
      ],
      uniquesDef,
    ).compatible,
    false,
  );

  // 8. Percentage-point vs relative-percent deltas
  const apvDef = resolveMetricDefinition(METRIC_DEFINITIONS, 'avg-pct-viewed')!;
  const ppDelta = calculateMetricDelta({
    currentValue: 46.8,
    baselineValue: 40.6,
    definition: apvDef,
  });
  assert.equal(ppDelta.status, 'ok');
  assert.equal(ppDelta.value.displayMode, 'percentage-points');
  assert.equal(ppDelta.value.formattedDelta, '+6.2 pp');

  const cov = evaluateDataCoverage(
    fx.observations.filter((o) => o.publicationId === 'pub-dep-ep03-yt'),
    ['views', 'estimated-revenue'],
  );
  assert.deepEqual(cov.missingMetricIds, ['estimated-revenue']);
});

test('Matched Baseline & Outlier Engine — enforces content-age comparability, excludes mismatched publications with reasons, and blocks zero-baseline division', () => {
  const fx = createAnalyzeFixtures();
  const viewsDef = resolveMetricDefinition(METRIC_DEFINITIONS, 'views')!;
  const targetPub = fx.publications.find((p) => p.publicationId === 'pub-dep-ep03-yt')!;

  const baseline = buildMatchedBaseline({
    id: 'bl-test',
    targetPublication: targetPub,
    candidatePublications: fx.publications.filter((p) => p.workspaceId === 'VAS'),
    observations: fx.observations,
    metricDefinition: viewsDef,
    targetContentAgeDays: 28,
    referenceClockIso: FIXED_ANALYZE_CLOCK,
  });

  assert.equal(baseline.validity, 'comparable');
  assert.equal(baseline.sampleSize, 3);
  assert.ok(baseline.excludedPublications.some((e) => e.publicationId === 'pub-dep-fresh-yt'));
  assert.ok(baseline.excludedPublications.some((e) => e.publicationId === 'pub-dep-short-tt'));
  assert.equal(evaluateBaselineValidity(baseline).usable, true);

  // Outlier Ratio on 7.24M vs 4.29M median = 1.69x
  const outlierObs = fx.observations.find((o) => o.id === 'obs-ice04-views-28d')!;
  const outlierRes = calculateOutlierRatio({
    targetObservation: outlierObs,
    baseline: fx.baselines[0],
    targetPublicationAgeDays: 28,
  });
  assert.equal(outlierRes.status, 'ok');
  assert.equal(outlierRes.value.ratio, 1.69);

  // Unequal content age (3d vs 28d) -> incompatible
  const unequalRes = calculateOutlierRatio({
    targetObservation: outlierObs,
    baseline: fx.baselines[0],
    targetPublicationAgeDays: 3,
  });
  assert.equal(unequalRes.status, 'incompatible');

  // Zero baseline -> not-computable
  const zeroBaseline: ComparisonBaseline = {
    ...fx.baselines[0],
    value: 0,
  };
  const zeroRes = calculateOutlierRatio({
    targetObservation: outlierObs,
    baseline: zeroBaseline,
    targetPublicationAgeDays: 28,
  });
  assert.equal(zeroRes.status, 'not-computable');

  assert.equal(calculateContentAge('2026-11-01T12:00:00Z', FIXED_ANALYZE_CLOCK).ageDays, 28);
});

test('Semantic Retention & Revision Alignment Engine — preserves missing bins, allows >100% watch-ratio replay peaks, downgrades coarse bin precision, and rejects newsletter video curves', () => {
  const fx = createAnalyzeFixtures();
  const depPub = fx.publications.find((p) => p.publicationId === 'pub-dep-ep03-yt')!;
  const depSeries = fx.retentionSeries.find((r) => r.publicationId === 'pub-dep-ep03-yt')!;

  const val = validateRetentionSeries(depSeries, depPub);
  assert.equal(val.valid, true);
  assert.equal(val.missingBinCount, 1);
  assert.equal(val.hasReplayPeakAbove100, true);

  // Remaining-audience metric kind cannot exceed 100%
  const invalidRemaining = validateRetentionSeries(
    { ...depSeries, metricKind: 'remaining-audience' },
    depPub,
  );
  assert.equal(invalidRemaining.valid, false);

  // Newsletter format cannot have a video retention curve
  const subPub = fx.publications.find((p) => p.publicationId === 'pub-sub-dispatch-01')!;
  assert.equal(
    validateRetentionSeries(
      { ...depSeries, publishedArtifactRef: subPub.publishedArtifactRef },
      subPub,
    ).valid,
    false,
  );

  // Alignment stays pinned to v0.27 and warns about newer Studio draft v0.28; TikTok short is unresolved
  const aligned = resolvePublicationAlignment({
    publication: depPub,
    alignments: fx.alignments,
    requestedPublishedTimeMs: 220_000,
  });
  assert.equal(aligned.status, 'aligned');
  assert.ok(aligned.newerUnpublishedDraftWarning?.includes('v0.28'));

  const ttPub = fx.publications.find((p) => p.publicationId === 'pub-dep-short-tt')!;
  const unresolved = resolvePublicationAlignment({
    publication: ttPub,
    alignments: fx.alignments,
  });
  assert.equal(unresolved.status, 'unresolved');

  // Coarse platform bins downgrade exact-reference claims to bin-level
  const bindings = resolveContentTimeBindings({
    publication: depPub,
    series: depSeries,
    alignment: aligned.alignment,
    bindings: [
      {
        ...fx.timeBindings[0],
        precision: 'exact-reference',
      },
    ],
  });
  assert.equal(bindings[0].precision, 'bin-level');

  // Missing retention bin stays null in difference series
  const diffs = calculateRetentionDifference(depSeries);
  assert.equal(diffs.status, 'ok');
  assert.equal(diffs.value[5].deltaPercentagePoints, null);
});

test('Experiment & Guardrail Engine — supports inconclusive (higher CTR != winner), invalid pre/post, and blocking scientific accuracy guardrails', () => {
  const fx = createAnalyzeFixtures();
  const thumbExp = fx.experiments.find((e) => e.id === 'exp-thumb-packaging')!;
  const hookExp = fx.experiments.find((e) => e.id === 'exp-hook-variant')!;
  const alarmExp = fx.experiments.find((e) => e.id === 'exp-sensational-title')!;
  const prePostExp = fx.experiments.find((e) => e.id === 'exp-publish-window')!;

  assert.equal(validateExperimentDesign(thumbExp).valid, true);
  assert.equal(evaluateExperimentValidity(thumbExp).validity, 'supported');
  assert.equal(calculateSupportedEffectEstimate(thumbExp).status, 'ok');

  // Higher CTR (+0.9 pp) with -0.6 pp primary APV -> inconclusive, never supported!
  const hookVal = evaluateExperimentValidity(hookExp);
  assert.equal(hookVal.validity, 'inconclusive');
  assert.equal(hookVal.winnerVariantId, undefined);

  // Sensational title (+2.4 pp CTR) violates Research Lab Claim CLM-04 guardrail -> invalid!
  const grdEval = evaluateExperimentGuardrails(alarmExp);
  assert.equal(grdEval.allBlockingPassed, false);
  assert.equal(evaluateExperimentValidity(alarmExp).validity, 'invalid');

  // Non-randomized pre/post holiday slot -> invalid
  assert.equal(evaluateExperimentValidity(prePostExp).validity, 'invalid');

  // Unapproved draft cannot transition directly to completed-simulated
  assert.equal(
    validateExperimentTransition({ ...thumbExp, approvalRef: undefined }, 'completed-simulated')
      .allowed,
    false,
  );
});

test('Adaptive Learning, Drift Sentinel, Handoff Gateway, Privacy, Competitors & Verified Skills Map', () => {
  const fx = createAnalyzeFixtures();
  const validRec = fx.learningRecords.find((r) => r.id === 'lr-warm-doc-packaging')!;
  const driftedRec = fx.learningRecords.find((r) => r.id === 'lr-universal-short-intro')!;
  const retractedRec = fx.learningRecords.find((r) => r.id === 'lr-retracted-alarmist-curiosity')!;

  assert.equal(validateLearningRecord(validRec).valid, true);

  // Learning scope mismatch rejected (YouTube long-form lesson applied to Substack newsletter)
  assert.equal(
    resolveLearningApplicability(validRec, {
      workspaceId: 'VAS',
      platform: 'YouTube',
      contentFormat: 'long-form',
    }).applicable,
    true,
  );
  assert.equal(
    resolveLearningApplicability(validRec, {
      workspaceId: 'VAS',
      platform: 'Substack',
      contentFormat: 'newsletter',
    }).applicable,
    false,
  );

  // Retracted record disabled for reuse & preserved in history
  assert.equal(
    resolveLearningApplicability(retractedRec, {
      workspaceId: 'VAS',
      platform: 'YouTube',
      contentFormat: 'long-form',
    }).applicable,
    false,
  );

  // Learning Drift Sentinel detects contradictory evidence & expired review window
  const drift = detectLearningDrift({
    record: driftedRec,
    activeMetricVersionById: { 'avg-pct-viewed': 'yt-v2026.2' },
    staleEvidenceIds: [],
    referenceClockIso: FIXED_ANALYZE_CLOCK,
  });
  assert.equal(drift.driftDetected, true);

  // Evidence invalidation marks dependent validated records review-required
  const inv = propagateEvidenceInvalidation({
    invalidatedEvidenceId: 'evp-exp-thumb-01',
    records: fx.learningRecords,
    results: fx.experimentResults,
  });
  assert.ok(inv.affectedLearningIds.includes('lr-warm-doc-packaging'));

  // Action Proposal Gateway: blocks stale target revision & cross-workspace handoff
  const staleProp = fx.actionProposals.find((p) => p.id === 'ap-stale-script-03')!;
  assert.equal(validateActionHandoff(staleProp, 'VAS').valid, false);
  const currentProp = fx.actionProposals.find((p) => p.id === 'ap-studio-pacing-01')!;
  assert.equal(validateActionHandoff(currentProp, 'VAS').valid, true);
  assert.equal(validateActionHandoff(currentProp, 'vas-workspace').valid, false);

  const prepStale = prepareActionProposal({
    id: 'ap-new-stale',
    workspaceId: 'VAS',
    title: 'Test stale target',
    destinationModule: 'script',
    destinationHref: '/pre-production/script',
    targetRef: { entityId: 'BLK-03-01', revisionId: 'rev-1' },
    currentCanonicalTargetRevisionId: 'rev-4',
    evidenceIds: ['evp-dep03-dropoff'],
    findingRefs: [],
    learningRecordRefs: [],
    summary: 'Summary',
    rationale: 'Rationale',
    expectedBenefit: 'Benefit',
    uncertainties: ['Uncertainty'],
    qualityGuardrails: ['Preserve accuracy'],
  });
  assert.equal(prepStale.status, 'stale');

  // Evidence Passport, Finding Evidence & Data Quality Observatory
  assert.equal(validateEvidencePassport(fx.passports[0], 'VAS').valid, true);
  assert.equal(evaluateFindingEvidence(fx.findings[0], fx.passports[0]).valid, true);
  const dq = identifyDataQualityFindings({
    workspaceId: 'VAS',
    publications: fx.publications,
    observations: fx.observations,
    definitions: METRIC_DEFINITIONS,
    alignments: fx.alignments,
  });
  assert.ok(dq.some((d) => d.category === 'duplicate-record'));
  assert.ok(dq.some((d) => d.category === 'currency-mismatch'));

  // Competitor privacy honesty & Skills Map exact verification
  assert.ok(
    fx.competitors.every(
      (c) =>
        c.privateCtrAvailability === 'unavailable' &&
        c.privateRetentionAvailability === 'unavailable' &&
        c.privateAvdAvailability === 'unavailable' &&
        c.privateRevenueAvailability === 'unavailable',
    ),
  );

  assert.equal(ANALYZE_SKILLS_SNAPSHOT_META.totalSkills, 306);
  assert.equal(ANALYZE_SKILLS_SNAPSHOT_META.analyticsLearningSkills, 17);
  assert.equal(ANALYZE_SKILLS_SNAPSHOT_META.analyticsLearningScripts, 160);
  assert.equal(ANALYZE_SKILLS_SNAPSHOT_META.analyticsLearningFindings, 21);
  assert.equal(resolveAnalyzeSkillPassports().length, ANALYZE_SKILL_CANDIDATES.length);
  assert.equal(EXPERIMENTATION_LOOP_SCRIPT_MAP.length, 11);
  assert.equal(PLATFORM_CAPABILITY_DESCRIPTORS.length, 10);
  assert.equal(FUTURE_ANALYZE_DATA_GATE.gateId, 'ANALYZE-DATA-00');
});
