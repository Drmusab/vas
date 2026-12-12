import test from 'node:test';
import assert from 'node:assert/strict';
import { FUTURE_AUDIENCE_DATA_GATE } from '../src/lib/analyze/domain.ts';
import {
  AUDIENCE_AFFINITY_FORMATS,
  AUDIENCE_AFFINITY_TOPICS,
} from '../src/lib/analyze/audience-v17-fixtures.ts';
import { createAnalyzeFixtures } from '../src/lib/analyze/fixtures.ts';
import {
  AUDIENCE_V17_CANDIDATE_SKILL_IDS,
  AUDIENCE_V17_CAPABILITY_GAPS,
  AUDIENCE_V17_COUNCIL_SPECIALISTS,
  AUDIENCE_V17_SCRIPT_CONTRACT_MAP,
  resolveAnalyzeSkillPassports,
} from '../src/lib/analyze/skills-platforms.ts';
import {
  applySuppressionPolicy,
  buildAffinityMatrix,
  buildNeedsEvidenceSummary,
  calculateAffinityIndex,
  calculatePopulationShare,
  calculateRelativeGrowth,
  calculateShareChange,
  calculateThemePrevalence,
  compareAffinityResults,
  compareAudienceSnapshots,
  compareSegmentDefinitions,
  deduplicateFeedbackReferences,
  detectAudienceBlindSpots,
  detectDefinitionChanges,
  evaluateSampleCoverage,
  evaluateTargetAlignment,
  groupFeedbackByTheme,
  prepareAudienceHandoffProposal,
  propagateAudienceDefinitionDrift,
  resolveContradictorySignals,
  resolveReviewedClassification,
  resolveSegmentDefinition,
  validateAffinityInputs,
  validateAudienceHandoff,
  validateAudienceMetricCompatibility,
  validateFeedbackReference,
  validateObservationUnit,
  validatePartitionIntegrity,
  validatePopulationScope,
  validateRelationshipObservation,
  validateReportingWindow,
  validateStrategyReference,
} from '../src/lib/analyze/engines.ts';

test('Audience V17 Dataset A — Partition Integrity Guard allows 100% chart for exclusive 62k/24k/14k partition and blocks overlapping or suppressed cohorts', () => {
  const fx = createAnalyzeFixtures().v17Audience;

  const currObs = fx.countObservations.filter(
    (o) => o.workspaceId === 'VAS' && o.snapshotRef.entityId === 'asnap-vas-curr-28d',
  );
  const exclusiveSegs = fx.segments.filter(
    (s) =>
      s.workspaceId === 'VAS' &&
      s.partitionGroupId === 'part-yt-regularity-100k' &&
      s.definitionVersion === 'yt-reg-v2',
  );
  assert.equal(exclusiveSegs.length, 3);

  const validPart = validatePartitionIntegrity({
    segments: exclusiveSegs,
    observations: currObs,
    expectedPartitionGroupId: 'part-yt-regularity-100k',
  });
  assert.equal(validPart.exclusiveVisualAllowed, true);
  assert.equal(validPart.totalDenominator, 100_000);
  assert.equal(validPart.sumNumerators, 100_000);

  // Verify exact shares: New 62.0%, Casual 24.0%, Regular 14.0%
  const newShare = calculatePopulationShare(currObs.find((o) => o.id === 'aco-new-curr')!);
  const casualShare = calculatePopulationShare(currObs.find((o) => o.id === 'aco-casual-curr')!);
  const regShare = calculatePopulationShare(currObs.find((o) => o.id === 'aco-regular-curr')!);
  assert.equal(newShare.status, 'ok');
  assert.equal(newShare.value.sharePercent, 62.0);
  assert.equal(casualShare.status, 'ok');
  assert.equal(casualShare.value.sharePercent, 24.0);
  assert.equal(regShare.status, 'ok');
  assert.equal(regShare.value.sharePercent, 14.0);

  // Adding overlapping Returning Viewers (38k) or Series Followers (22,640) MUST block 100% donut/stacked chart!
  const returningSeg = fx.segments.find((s) => s.id === 'seg-beh-returning')!;
  const invalidOverlap = validatePartitionIntegrity({
    segments: [...exclusiveSegs, returningSeg],
    observations: currObs,
    expectedPartitionGroupId: 'part-yt-regularity-100k',
  });
  assert.equal(invalidOverlap.exclusiveVisualAllowed, false);
  assert.ok(invalidOverlap.reasons.some((r) => r.includes('overlapping')));

  // Privacy suppression (<100 viewers) hides exact count (42) across shares and partition checks!
  const suppressedObs = fx.countObservations.find(
    (o) => o.segmentRef?.segmentId === 'seg-priv-micro-arctic',
  )!;
  const supCheck = applySuppressionPolicy(suppressedObs);
  assert.equal(supCheck.suppressed, true);
  assert.equal(supCheck.displayCount, null);
  assert.equal(calculatePopulationShare(suppressedObs).status, 'suppressed');
});

test('Audience V17 Composition Dynamics — separates pp share shifts from % count growth, blocks v1->v2 definition changes, and rejects cross-platform unique viewer summation', () => {
  const fx = createAnalyzeFixtures().v17Audience;

  // Scope & Unit validation
  const ytScope = fx.populationScopes.find((s) => s.id === 'scope-vas-yt-monthly')!;
  assert.equal(validatePopulationScope(ytScope, 'VAS').valid, true);
  assert.equal(validatePopulationScope(ytScope, 'vas-workspace').valid, false);
  assert.equal(
    validateObservationUnit('estimated-unique-viewer', 'feedback-item').compatible,
    false,
  );
  assert.equal(
    validateReportingWindow(
      '2026-10-04T00:00:00Z',
      '2026-11-01T00:00:00Z',
      '2026-11-01T00:00:00Z',
      '2026-11-29T00:00:00Z',
    ).comparable,
    true,
  );

  // Cross-platform unique-viewer sum rejected (100k YT + 18.5k TikTok != 118.5k unique humans)
  const ytObs = fx.countObservations.find((o) => o.id === 'aco-new-curr')!;
  const ttObs = fx.countObservations.find(
    (o) => o.populationScopeRef !== 'scope-vas-yt-monthly' && o.workspaceId === 'VAS',
  );
  if (ttObs) {
    const crossCheck = validateAudienceMetricCompatibility({
      observations: [ytObs, ttObs],
      scopes: fx.populationScopes,
      attemptGlobalUniqueViewerSum: true,
    });
    assert.equal(crossCheck.compatible, false);
  }

  // Regular Viewers Oct (10k / 100k = 10.0%) -> Nov (14k / 100k = 14.0%): +4.0 pp share shift vs +40.0% relative growth!
  const regV2 = resolveSegmentDefinition(fx.segments, 'seg-yt-regular', 'yt-reg-v2')!;
  const regV1 = resolveSegmentDefinition(fx.segments, 'seg-yt-regular', 'yt-reg-v1')!;
  const regPrevObs = fx.countObservations.find(
    (o) =>
      o.snapshotRef.entityId === 'asnap-vas-prev-28d' &&
      o.segmentRef?.segmentId === 'seg-yt-regular',
  )!;
  const regCurrObs = fx.countObservations.find((o) => o.id === 'aco-regular-curr')!;

  const shareShift = calculateShareChange({
    previousObs: regPrevObs,
    currentObs: regCurrObs,
    previousSegment: regV2,
    currentSegment: regV2,
  });
  assert.equal(shareShift.status, 'ok');
  assert.equal(shareShift.value.percentagePointDelta, 4.0);

  const relGrowth = calculateRelativeGrowth({
    previousCount: regPrevObs.numerator,
    currentCount: regCurrObs.numerator,
    previousSegment: regV2,
    currentSegment: regV2,
  });
  assert.equal(relGrowth.status, 'ok');
  assert.equal(relGrowth.value.relativeGrowthPct, 47.4);

  // Changed cohort definition (yt-reg-v1 vs yt-reg-v2) MUST block direct trend delta!
  assert.equal(compareSegmentDefinitions(regV1, regV2).compatibleForTrend, false);
  const blockedShift = calculateShareChange({
    previousObs: regPrevObs,
    currentObs: regCurrObs,
    previousSegment: regV1,
    currentSegment: regV2,
  });
  assert.equal(blockedShift.status, 'incompatible');

  // Snapshot comparison includes explicit anti-migration disclaimer
  const snapComp = compareAudienceSnapshots({
    baselineSnapshot: fx.snapshots.find((s) => s.id === 'asnap-vas-prev-28d')!,
    comparisonSnapshot: fx.snapshots.find((s) => s.id === 'asnap-vas-curr-28d')!,
    baselineObservations: fx.countObservations.filter(
      (o) => o.snapshotRef.entityId === 'asnap-vas-prev-28d',
    ),
    comparisonObservations: fx.countObservations.filter(
      (o) => o.snapshotRef.entityId === 'asnap-vas-curr-28d',
    ),
    segments: fx.segments.filter((s) => s.workspaceId === 'VAS'),
  });
  assert.ok(snapComp.antiMigrationDisclaimer.includes('never proof'));
  assert.equal(detectDefinitionChanges(fx.driftEvents).length, 1);
});

test('Audience V17 Dataset B — Voice of Audience enforces 420-sample denominator honesty, multi-label grouping, duplicate collapse, multilingual/dialect integrity, andNeeds DNA', () => {
  const fx = createAnalyzeFixtures().v17Audience;

  // Exact Dataset B prevalence: 86/420 = 20.5%, 63/420 = 15.0%, 48/420 = 11.4%, 35/420 = 8.3%, 28/420 = 6.7%
  const practical = calculateThemePrevalence({
    matchingFeedbackCount: 86,
    eligibleSampledComments: 420,
  });
  assert.equal(practical.status, 'ok');
  assert.equal(practical.value.prevalenceAmongSampledCommentsPct, 20.5);
  assert.ok(
    practical.value.prohibitedInterpretation.includes('Invalid to claim 20.5% of all viewers'),
  );

  const beginner = calculateThemePrevalence({
    matchingFeedbackCount: 63,
    eligibleSampledComments: 420,
  });
  assert.equal(beginner.status, 'ok');
  assert.equal(beginner.value.prevalenceAmongSampledCommentsPct, 15.0);

  // Deduplication collapses cross-posted cluster & hides privacy-suppressed feedback
  const vasFb = fx.feedbackItems.filter((f) => validateFeedbackReference(f, 'VAS').visibleInUi);
  const dedup = deduplicateFeedbackReferences(vasFb);
  assert.ok(dedup.removedDuplicateCount >= 1);

  // Multi-label classification & human-review override priority
  const grouped = groupFeedbackByTheme(vasFb, fx.classifications);
  assert.ok(grouped['practical-need'].length >= 2);
  assert.ok(grouped.preference.some((fb) => fb.id === 'fb-04-dual'));
  assert.ok(grouped['practical-need'].some((fb) => fb.id === 'fb-04-dual'));

  const humanOverride = resolveReviewedClassification(
    [
      ...fx.classifications,
      {
        id: 'fcls-override-test',
        revisionId: 'cls-rev-99',
        feedbackRef: 'fb-05-sarcasm',
        classifications: ['expectation-mismatch'],
        jobRefs: ['understand'],
        themeIds: ['vthm-beginner-context'],
        method: 'human-review',
        rationale: 'Verified ironic tone during human review.',
        reviewStatus: 'reviewed',
        limitations: [],
      },
    ],
    'fb-05-sarcasm',
  );
  assert.equal(humanOverride?.method, 'human-review');

  // Multilingual & ambiguity coverage: English, Iraqi Arabic, AR-EN code-switched, MSA Arabic with missing translation, sarcasm flag
  assert.ok(vasFb.some((f) => f.language === 'ar-IQ'));
  assert.ok(vasFb.some((f) => f.language === 'ar-MSA'));
  assert.ok(vasFb.some((f) => f.language === 'ar-en-mixed'));
  assert.ok(
    vasFb.some((f) => f.ambiguityFlags.includes('sarcasm-candidate-requires-human-review')),
  );
  assert.equal(
    fx.translations.find((t) => t.feedbackId === 'fb-06-msa-missing-tr'),
    undefined,
  );

  // Needs DNA summary
  const needSummary = buildNeedsEvidenceSummary(
    fx.needSignals.find((n) => n.id === 'need-practical-examples')!,
  );
  assert.equal(needSummary.dimensions.length, 7);
});

test('Audience V17 Dataset C — Affinity Matrix computes exact 1.50x index, blocks 0% reference rate (never Infinity), preserves unobserved cells, and separates engagement ratios', () => {
  const fx = createAnalyzeFixtures().v17Audience;

  // Exact Dataset C calculation: 300/1,000 (30.0%) ÷ 800/4,000 (20.0%) = 1.50x
  const exactInput = fx.affinityInputs.find((a) => a.id === 'aff-doc-longform-series')!;
  const exactRes = calculateAffinityIndex(exactInput);
  assert.equal(exactRes.status, 'comparable');
  assert.equal(exactRes.index, 1.5);
  assert.equal(exactRes.segmentRate, 30.0);
  assert.equal(exactRes.referenceRate, 20.0);
  assert.equal(exactRes.metricKindLabel, 'Relative Interest Affinity');

  // Zero reference rate -> undefined-reference-rate, NEVER Infinity!
  const zeroRefInput = fx.affinityInputs.find((a) => a.referenceInterestedUnits === 0)!;
  assert.equal(validateAffinityInputs(zeroRefInput).statusIfInvalid, 'undefined-reference-rate');
  assert.equal(calculateAffinityIndex(zeroRefInput).status, 'undefined-reference-rate');

  // Engagement-per-impression ratio labeled distinctly from interest prevalence
  const engRatioInput = fx.affinityInputs.find(
    (a) => a.signalKind === 'engagement-per-impression',
  )!;
  const engRatioRes = calculateAffinityIndex(engRatioInput);
  assert.equal(engRatioRes.status, 'limited');
  assert.equal(engRatioRes.metricKindLabel, 'Relative Engagement Ratio');

  // Full 7x5 matrix preserves unobserved cells as insufficient-data and compares opposing cohorts
  const seriesMat = buildAffinityMatrix({
    topics: AUDIENCE_AFFINITY_TOPICS,
    formats: AUDIENCE_AFFINITY_FORMATS,
    measurements: fx.affinityInputs.filter((a) => a.workspaceId === 'VAS'),
    segmentId: 'seg-beh-series-followers',
  });
  const newMat = buildAffinityMatrix({
    topics: AUDIENCE_AFFINITY_TOPICS,
    formats: AUDIENCE_AFFINITY_FORMATS,
    measurements: fx.affinityInputs.filter((a) => a.workspaceId === 'VAS'),
    segmentId: 'seg-yt-new',
  });
  assert.equal(seriesMat.length, 7);
  assert.equal(seriesMat[0].cells.length, 5);
  assert.ok(seriesMat.some((r) => r.cells.some((c) => c.result.status === 'insufficient-data')));

  const div = compareAffinityResults(seriesMat[0].cells[0].result, newMat[0].cells[0].result);
  assert.equal(div.pattern, 'opposing-pattern');
});

test('Audience V17 Datasets D & E — Relationship loyalty guard, Strategy v1.9 stale alignment check, Contradiction co-occurrence, Silent 99.63% audit, Handoff governance, and Skills Map verification', () => {
  const fx = createAnalyzeFixtures().v17Audience;

  // Relationship observation rejects psychological loyalty claims
  for (const rel of fx.relationshipObservations) {
    assert.equal(validateRelationshipObservation(rel).valid, true);
  }
  assert.equal(
    validateRelationshipObservation({
      ...fx.relationshipObservations[0],
      interpretation: 'This proves viewer loyalty unconditionally.',
    }).claimsPsychologicalLoyaltyError,
    true,
  );

  // Strategy v2.3 vs stale v1.9 alignment evaluation (qualitative status only, zero fake %)
  const staleAssumption = fx.strategyAssumptions.find(
    (a) => a.strategyRevisionRef.revisionId === 'v1.9',
  )!;
  assert.equal(validateStrategyReference(staleAssumption, 'VAS').staleAgainstStrategy, true);
  const evals = evaluateTargetAlignment(
    fx.alignmentAssessments.filter((a) => a.workspaceId === 'VAS'),
  );
  assert.equal(evals.find((a) => a.id === 'algn-stale-format')?.effectiveStatus, 'stale');
  assert.equal(evals.find((a) => a.id === 'algn-knowledge')?.effectiveStatus, 'possible-mismatch');

  // Contradiction Explorer preserves both opposing sides + co-occurring single-comment proof (fb-04-dual)
  const ctr = resolveContradictorySignals(fx.contradictions[0]);
  assert.equal(ctr.preservesBothSides, true);
  assert.equal(ctr.hasCoOccurringSameViewerItems, true);
  assert.equal(ctr.segmentLinkageKnown, false);

  // Silent Audience (368 commenters / 100,000 monthly viewers = 0.37% vocal, 99.63% silent!) & Blind Spots
  const silent = evaluateSampleCoverage({
    sampledFeedbackCount: 420,
    distinctCommentersCount: 368,
    totalViewerPopulation: 100_000,
    sameScopeAndWindow: true,
  });
  assert.equal(silent.commenterParticipationPct, 0.37);
  assert.equal(silent.silentAudiencePct, 99.63);
  assert.equal(detectAudienceBlindSpots(fx.blindSpots, 'VAS').length, 4);

  // Definition drift propagation marks dependent findings stale & blocks handoff!
  const driftedFindings = propagateAudienceDefinitionDrift({
    changedSegmentId: 'seg-ev-example-seekers',
    findings: fx.findings,
  });
  const driftedPractical = driftedFindings.find((f) => f.id === 'afnd-practical-examples')!;
  assert.equal(driftedPractical.reviewStatus, 'stale');
  assert.equal(
    prepareAudienceHandoffProposal({
      id: 'ahp-blocked',
      actionProposalId: 'ap-blocked',
      finding: driftedPractical,
      targetModule: 'experiments',
    }).status,
    'incompatible',
  );

  // Valid reviewed finding prepares approval-gated handoff across destinations & blocks cross-workspace leak
  const validFinding = fx.findings.find((f) => f.id === 'afnd-practical-examples')!;
  const prep = prepareAudienceHandoffProposal({
    id: 'ahp-ok',
    actionProposalId: 'ap-ok',
    finding: validFinding,
    targetModule: 'learning',
  });
  assert.equal(prep.status, 'ok');
  assert.equal(prep.value.audienceProposal.requiresApproval, true);
  assert.ok(prep.value.audienceProposal.summary.includes('Observed Preference Only'));
  assert.equal(
    validateAudienceHandoff({
      proposal: prep.value.audienceProposal,
      activeWorkspaceId: 'vas-workspace',
    }).valid,
    false,
  );

  // Skills Map, Script Contracts, Capability Gaps, Council Specialists & Deferred AUD-DATA-00 Gate
  const passports = resolveAnalyzeSkillPassports();
  for (const reqId of AUDIENCE_V17_CANDIDATE_SKILL_IDS) {
    assert.ok(
      passports.some((p) => p.requestedId === reqId || p.registryId === reqId),
      `Missing Audience V17 skill passport for ${reqId}`,
    );
  }
  assert.equal(AUDIENCE_V17_SCRIPT_CONTRACT_MAP.length, 10);
  assert.ok(AUDIENCE_V17_SCRIPT_CONTRACT_MAP.every((sc) => sc.verifiedInRegistry));
  assert.equal(AUDIENCE_V17_CAPABILITY_GAPS.length, 6);
  assert.equal(AUDIENCE_V17_COUNCIL_SPECIALISTS.length, 9);
  assert.equal(AUDIENCE_V17_COUNCIL_SPECIALISTS.filter((s) => s.mvpDefault).length, 3);
  assert.equal(FUTURE_AUDIENCE_DATA_GATE.gateId, 'AUD-DATA-00');
});
