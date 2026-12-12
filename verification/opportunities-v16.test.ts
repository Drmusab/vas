import test from 'node:test';
import assert from 'node:assert/strict';
import { FUTURE_OPPORTUNITIES_DATA_GATE } from '../src/lib/analyze/domain.ts';
import { createAnalyzeFixtures } from '../src/lib/analyze/fixtures.ts';
import {
  OPPORTUNITIES_V16_CANDIDATE_SKILL_IDS,
  OPPORTUNITIES_V16_COUNCIL_SPECIALISTS,
  OPPORTUNITIES_V16_SCRIPT_CONTRACT_MAP,
  resolveAnalyzeSkillPassports,
} from '../src/lib/analyze/skills-platforms.ts';
import {
  assessTransferability,
  assessValidationCost,
  buildValidationProposal,
  calculateBreakEven,
  calculateEconomicsScenario,
  calculateOutlierRatio,
  calculateParetoFrontier,
  calculatePriorityScore,
  calculateSensitivityGrid,
  classifyRecoveryCandidate,
  compareAlternatives,
  compareScenarios,
  createDecisionReceipt,
  detectBenefitOverlap,
  detectDuplicateCandidates,
  detectEvidenceContradictions,
  detectEvidenceDrift,
  detectStaleDecision,
  detectValidationScopeMismatch,
  evaluateActionEligibility,
  evaluateEvidenceAdequacy,
  evaluateHardGates,
  evaluateKillCriteria,
  evaluatePortfolioCapacity,
  evaluateValidationReadiness,
  evaluateValueOfInformation,
  interpretValidationOutcomeRef,
  normalizeCriterionWeights,
  prepareOpportunityV16Handoff,
  rankEligibleOpportunities,
  resolveOpportunitySignals,
  validateComparability,
  validateEconomicsInput,
  validateGateFreshness,
  validateLifecycleTransition,
  validateOpportunityV16Handoff,
  validatePriorityPolicy,
  validateProposalReferences,
  validateSignalReferences,
} from '../src/lib/analyze/engines.ts';

test('Opportunities V16 Economics Engine — computes exact mandatory -$1,355 fixture, preserves negative net value, guards 0 effort/cost/RPM/lift<-100%, and blocks incompatible currencies & horizons', () => {
  const fx = createAnalyzeFixtures().v16Opportunities;

  // 1. Mandatory Section 17 Test Fixture (OPP-031):
  // 100,000 views, 15% lift, $15 RPM, 30h, $50/h, $80 cash ->
  // +15,000 views, $225 rev, $1,500 time, $1,580 cost, -$1,355 incremental net value!
  const mandatoryScenario = fx.economicsScenarios.find((s) => s.id === 'econ-031-base')!;
  const res = calculateEconomicsScenario(mandatoryScenario.input);
  assert.equal(res.status, 'ok');
  assert.equal(res.value.additionalViews, 15_000);
  assert.equal(res.value.additionalRevenue, 225);
  assert.equal(res.value.timeCost, 1_500);
  assert.equal(res.value.estimatedEconomicCost, 1_580);
  assert.equal(res.value.incrementalNetValue, -1_355);
  assert.equal(res.value.breakEvenAdditionalViews, 105_333.33);
  assert.equal(res.value.breakEvenLiftPct, 105.33);

  // 2. Zero production effort -> netValuePerHour unavailable (null)
  const zeroEffort = calculateEconomicsScenario({
    ...mandatoryScenario.input,
    productionHours: 0,
  });
  assert.equal(zeroEffort.status, 'ok');
  assert.equal(zeroEffort.value.netValuePerHour, null);

  // 3. Zero economic cost -> roiPct unavailable (null)
  const zeroCost = calculateEconomicsScenario({
    ...mandatoryScenario.input,
    productionHours: 0,
    additionalCashExpenses: 0,
  });
  assert.equal(zeroCost.status, 'ok');
  assert.equal(zeroCost.value.roiPct, null);

  // 4. Zero RPM -> revenue-based break-even unavailable (null)
  const zeroRpm = calculateBreakEven({
    estimatedEconomicCost: 500,
    revenuePerThousandViews: 0,
    baselineViews: 100_000,
  });
  assert.equal(zeroRpm.breakEvenAdditionalViews, null);
  assert.equal(zeroRpm.breakEvenLiftPct, null);

  // 5. Relative lift below -100% -> input rejected!
  assert.equal(
    validateEconomicsInput({ ...mandatoryScenario.input, hypotheticalLiftPct: -105 }).valid,
    false,
  );
  assert.equal(
    calculateEconomicsScenario({ ...mandatoryScenario.input, hypotheticalLiftPct: -105 }).status,
    'invalid-input',
  );

  // 6. Incompatible currencies (USD vs EUR) & horizons (90d vs 30d) blocked
  const usdScenario = fx.economicsScenarios.find((s) => s.id === 'econ-024-base')!;
  const eurScenario = fx.economicsScenarios.find((s) => s.id === 'econ-eur-incompat')!;
  assert.equal(compareScenarios(usdScenario, eurScenario).status, 'incompatible');
  assert.equal(
    compareScenarios(usdScenario, {
      ...usdScenario,
      input: { ...usdScenario.input, horizonDays: 30 },
    }).status,
    'incompatible',
  );

  // 7. Sensitivity grid deterministic evaluation
  const sens = calculateSensitivityGrid(mandatoryScenario.input, [15, 30], [0.5, 1.0]);
  assert.equal(sens.length, 4);
});

test('Opportunities V16 Priority, Hard Gates, Portfolio Overlap, Pareto Frontier & Recovery Matrix — blocks high-score rights-restricted candidate, rejects missing/zero weights, and separates CTR from Exposure', () => {
  const fullFx = createAnalyzeFixtures();
  const fx = fullFx.v16Opportunities;
  const policy = fx.priorityPolicies.find((p) => p.id === 'pol-opp-v16')!;

  assert.equal(validatePriorityPolicy(policy).valid, true);
  assert.equal(normalizeCriterionWeights(policy).status, 'ok');

  // All criterion weights zero -> invalid-policy!
  const zeroWeightPolicy = {
    ...policy,
    criteria: policy.criteria.map((c) => ({ ...c, weight: 0 })),
  };
  assert.equal(validatePriorityPolicy(zeroWeightPolicy).valid, false);
  assert.equal(
    calculatePriorityScore({ policy: zeroWeightPolicy, assessments: [] }).status,
    'invalid-policy',
  );

  // Missing mandatory criterion (OPP-033) -> status: 'incomplete' (NEVER imputed as 0!)
  const pa033 = fx.priorityAssessments.find((pa) => pa.id === 'pa-033-incomplete')!;
  const score033 = calculatePriorityScore({ policy, assessments: pa033.assessments });
  assert.equal(score033.status, 'incomplete');

  // Blocked high-score candidate (OPP-019 raw scores 94/85/92/80) -> Hard Gate overrides score!
  const opp019 = fx.opportunities.find((o) => o.id === 'OPP-019')!;
  const elig019 = evaluateActionEligibility({
    opportunity: opp019,
    gates: fx.hardGates,
    action: 'prioritize',
  });
  assert.equal(elig019.eligible, false);
  const pa019 = fx.priorityAssessments.find((pa) => pa.id === 'pa-019')!;
  const score019 = calculatePriorityScore({
    policy,
    assessments: pa019.assessments,
    isActionBlocked: !elig019.eligible,
    blockingReasons: elig019.blockingReasons,
  });
  assert.equal(score019.status, 'blocked');

  // Action-specific Hard Gates on OPP-024: investigate & validate pass, approve-for-development blocked!
  const opp024 = fx.opportunities.find((o) => o.id === 'OPP-024')!;
  assert.equal(evaluateHardGates(fx.hardGates, 'OPP-024', 'investigate').length, 1);
  assert.equal(
    evaluateActionEligibility({ opportunity: opp024, gates: fx.hardGates, action: 'investigate' })
      .eligible,
    true,
  );
  assert.equal(
    evaluateActionEligibility({
      opportunity: opp024,
      gates: fx.hardGates,
      action: 'approve-for-validation',
    }).eligible,
    true,
  );
  assert.equal(
    evaluateActionEligibility({
      opportunity: opp024,
      gates: fx.hardGates,
      action: 'approve-for-development',
    }).eligible,
    false,
  );

  // Unknown mandatory gate (OPP-033) & Stale gate receipt prevent approval!
  const opp033 = fx.opportunities.find((o) => o.id === 'OPP-033')!;
  assert.equal(
    evaluateActionEligibility({
      opportunity: opp033,
      gates: fx.hardGates,
      action: 'approve-for-validation',
    }).eligible,
    false,
  );
  const staleGates = fx.hardGates.map((g) =>
    g.id === 'hg-024-val-ev' ? { ...g, freshness: 'stale' as const } : g,
  );
  assert.equal(validateGateFreshness(staleGates).allFresh, false);
  assert.equal(
    evaluateActionEligibility({
      opportunity: opp024,
      gates: staleGates,
      action: 'approve-for-validation',
    }).eligible,
    false,
  );

  // Ranking excludes blocked & incomplete candidates
  const pa024 = fx.priorityAssessments.find((pa) => pa.id === 'pa-024')!;
  const score024 = calculatePriorityScore({ policy, assessments: pa024.assessments });
  assert.equal(score024.status, 'rankable');
  const ranking = rankEligibleOpportunities([
    { opportunityId: 'OPP-024', priority: score024 },
    { opportunityId: 'OPP-019', priority: score019 },
    { opportunityId: 'OPP-033', priority: score033 },
  ]);
  assert.equal(ranking.rankedEligible.length, 1);
  assert.equal(ranking.excluded.length, 2);

  // Duplicate candidate guard (OPP-024 vs OPP-033), Overlapping benefits, Capacity & Pareto Frontier
  assert.ok(detectDuplicateCandidates(fx.opportunities).length >= 1);
  const overlap = detectBenefitOverlap({
    shortlistedOpportunities: [opp024, fx.opportunities.find((o) => o.id === 'OPP-031')!],
    feasibilityAssessments: fx.feasibilityAssessments,
    valueEstimates: fx.valueEstimates,
  });
  assert.equal(overlap.hasOverlapOrIncompatibility, true);
  assert.equal(overlap.canSumValuesDirectly, false);

  const cap = evaluatePortfolioCapacity({
    shortlistedIds: ['OPP-024', 'OPP-017', 'OPP-031'],
    feasibilityAssessments: fx.feasibilityAssessments,
    availableRunwayHours: 28,
  });
  assert.equal(cap.exceedsRunwayCapacity, true);
  assert.equal(cap.totalShortlistedHours, 44);

  const frontier = calculateParetoFrontier(
    [
      {
        opportunityId: 'OPP-024',
        effortOrCost: 6,
        valueMetric: 645.6,
        unitKey: 'USD::90d',
        eligible: true,
      },
      {
        opportunityId: 'OPP-031',
        effortOrCost: 30,
        valueMetric: -1355,
        unitKey: 'USD::90d',
        eligible: true,
      },
      {
        opportunityId: 'OPP-019',
        effortOrCost: 24,
        valueMetric: 940,
        unitKey: 'EUR::30d',
        eligible: false,
      },
    ],
    'USD::90d',
  );
  assert.equal(frontier.plotted.find((p) => p.opportunityId === 'OPP-024')?.paretoOptimal, true);
  assert.equal(frontier.plotted.find((p) => p.opportunityId === 'OPP-031')?.paretoOptimal, false);
  assert.ok(frontier.unplottableIds.includes('OPP-019'));

  // Content Recovery Matrix: Hidden Gem vs Missing Baseline, plus Zero/Missing Outlier Baseline Guard
  const gem = classifyRecoveryCandidate(
    fx.recoveryCandidates.find((r) => r.id === 'rec-ep02-hidden-gem')!,
  );
  assert.equal(gem.quadrant, 'hidden-gem');
  const unclass = classifyRecoveryCandidate(
    fx.recoveryCandidates.find((r) => r.id === 'rec-tt-unclassifiable')!,
  );
  assert.equal(unclass.quadrant, 'not-classifiable');
  assert.equal(
    calculateOutlierRatio({
      targetObservation: fullFx.observations[0],
      baseline: { ...fullFx.baselines[0], value: 0 },
      targetPublicationAgeDays: 28,
    }).status,
    'not-computable',
  );
  assert.equal(assessTransferability(fx.transferabilityRecords[0]).feasibleForValidation, true);
  assert.equal(compareAlternatives(fx.substitutions).hasNoActionBaseline, true);
});

test('Opportunities V16 Validation Readiness, Value of Information, Validation Feedback Loop, Failure Memory, Receipts, Handoffs & Skills Map', () => {
  const fx = createAnalyzeFixtures().v16Opportunities;
  const opp024 = fx.opportunities.find((o) => o.id === 'OPP-024')!;
  const opp019 = fx.opportunities.find((o) => o.id === 'OPP-019')!;

  // Signal & Evidence Contradiction checks
  assert.equal(validateSignalReferences(opp024, fx.signals).valid, true);
  assert.equal(resolveOpportunitySignals(opp024, fx.signals).length, 2);
  const ev024 = fx.evidenceAssessments.filter((e) => e.opportunityRef.entityId === 'OPP-024');
  assert.equal(validateComparability(ev024).status, 'partially-matched');
  assert.notEqual(detectEvidenceContradictions('OPP-024', fx.evidenceAssessments), null);
  assert.equal(evaluateEvidenceAdequacy('OPP-024', fx.evidenceAssessments).derivedStatus, 'mixed');
  assert.equal(
    detectEvidenceDrift({ opportunity: opp024, invalidatedSourceEntityId: 'osig-ctr-gap-024' })
      .freshness,
    'stale',
  );

  // Validation Readiness (OPP-024 4/6 checks; not-testable OPP-019 blocked; missing metric -> insufficient-data)
  const vr024 = fx.validationReadiness.find((v) => v.id === 'vr-024')!;
  const vrEval024 = evaluateValidationReadiness(vr024);
  assert.equal(vrEval024.passedChecksCount, 4);
  assert.equal(vrEval024.totalChecksCount, 6);
  assert.equal(assessValidationCost(vr024).directExpenseUsd, 40);

  const vr019 = fx.validationReadiness.find((v) => v.id === 'vr-019-blocked')!;
  assert.equal(
    buildValidationProposal({
      id: 'VAL-BLOCKED',
      opportunity: opp019,
      readiness: vr019,
      primaryMetricRef: { entityId: 'views', revisionId: 'yt-v2026.2' },
      guardrailMetricRefs: [],
      populationScope: 'YouTube',
      comparisonConcept: 'Control',
      decisionToInform: 'Decision',
    }).status,
    'blocked',
  );

  assert.equal(
    buildValidationProposal({
      id: 'VAL-NO-METRIC',
      opportunity: opp024,
      readiness: vr024,
      primaryMetricRef: null,
      guardrailMetricRefs: [],
      populationScope: 'YouTube',
      comparisonConcept: 'Control',
      decisionToInform: 'Decision',
    }).status,
    'insufficient-data',
  );
  assert.equal(validateProposalReferences(fx.validationProposals[0]).valid, true);

  // Value of Information: Qualitative ($180 / $2,400 = 7.5% without probabilities) + Quantitative Illustrative EVSI
  const voi024 = evaluateValueOfInformation(fx.voiInputs.find((v) => v.id === 'voi-024')!);
  assert.equal(voi024.mode, 'qualitative-only');
  assert.equal(voi024.validationToFullCostRatioPct, 7.5);
  assert.equal(voi024.illustrativeEvsiUsd, null);

  const voi028 = evaluateValueOfInformation(fx.voiInputs.find((v) => v.id === 'voi-028-evsi')!);
  assert.equal(voi028.mode, 'qualitative-plus-illustrative-evsi');
  assert.equal(voi028.illustrativeEvsiUsd, 960);
  assert.equal(voi028.netValueOfValidationUsd, 600);

  // Validation Feedback Loop: Supported, Negative, Inconclusive, Invalid, and Scope-Mismatched!
  const resSup = fx.validationResults.find((r) => r.id === 'vres-supported-01')!;
  const supEval = interpretValidationOutcomeRef(resSup, 'YouTube', 'long-form');
  assert.equal(supEval.reEvaluationAction, 'reconsider-development-in-scope');
  assert.equal(supEval.autoAuthorizesDevelopment, false);

  // Scope mismatch: YouTube long-form result tested against Substack newsletter!
  assert.equal(
    detectValidationScopeMismatch({
      result: resSup,
      targetPlatform: 'Substack',
      targetFormat: 'article',
    }).scopeMatches,
    false,
  );
  assert.equal(
    interpretValidationOutcomeRef(resSup, 'Substack', 'article').reEvaluationAction,
    'scope-mismatch-retest-required',
  );

  assert.equal(
    interpretValidationOutcomeRef(
      fx.validationResults.find((r) => r.id === 'vres-negative-02')!,
      'YouTube',
      'short-video',
    ).reEvaluationAction,
    'propose-rejection-or-substitution',
  );
  assert.equal(
    interpretValidationOutcomeRef(
      fx.validationResults.find((r) => r.id === 'vres-inconclusive-03')!,
      'YouTube',
      'long-form',
    ).reEvaluationAction,
    'retain-uncertainty-or-revise-test',
  );
  assert.equal(
    interpretValidationOutcomeRef(
      fx.validationResults.find((r) => r.id === 'vres-invalid-04')!,
      'YouTube',
      'long-form',
    ).reEvaluationAction,
    'no-conclusion-invalid-test',
  );

  // Lifecycle, Failure Memory Reopening Guard, Kill Criteria, Receipts & Controlled Handoff
  assert.equal(
    validateLifecycleTransition({
      opportunity: { ...opp024, status: 'rejected' },
      nextStatus: 'investigating',
      gates: fx.hardGates,
      rationale: 'Too short',
      hasUnaddressedSimilarFailure: true,
    }).allowed,
    false,
  );
  assert.equal(evaluateKillCriteria(fx.killCriteria, 'OPP-031').anyTriggered, true);

  const receipt = createDecisionReceipt({
    id: 'drec-test-1',
    opportunity: opp024,
    policyRef: { entityId: 'pol-opp-v16', revisionId: 'pol-rev-2' },
    decision: 'approve-for-validation',
    rationale: 'Approved single-episode packaging validation VAL-024.',
    decidedBy: 'Dr. Musab',
    decidedAt: '2026-11-30T12:00:00Z',
  });
  assert.equal(detectStaleDecision(receipt, opp024, 'pol-rev-3').stale, true);

  const hndPrep = prepareOpportunityV16Handoff({
    id: 'ohnd-test-1',
    actionProposalId: 'ap-opp-test-1',
    opportunity: opp024,
    receipt,
    targetModule: 'experiments',
    validationProposal: fx.validationProposals[0],
  });
  assert.equal(hndPrep.status, 'ok');
  assert.equal(hndPrep.value.opportunityHandoff.requiresApproval, true);
  assert.equal(
    validateOpportunityV16Handoff({
      handoff: hndPrep.value.opportunityHandoff,
      activeWorkspaceId: 'vas-workspace',
    }).valid,
    false,
  );

  // Skills Map, Verified Script Contracts, 9 Council Specialists & OPP-DATA-00 Gate
  const passports = resolveAnalyzeSkillPassports();
  for (const reqId of OPPORTUNITIES_V16_CANDIDATE_SKILL_IDS) {
    assert.ok(
      passports.some((p) => p.requestedId === reqId || p.registryId === reqId),
      `Missing Opportunities V16 skill passport for ${reqId}`,
    );
  }
  assert.equal(OPPORTUNITIES_V16_SCRIPT_CONTRACT_MAP.length, 10);
  assert.ok(OPPORTUNITIES_V16_SCRIPT_CONTRACT_MAP.every((sc) => sc.verifiedInRegistry));
  assert.equal(OPPORTUNITIES_V16_COUNCIL_SPECIALISTS.length, 9);
  assert.equal(OPPORTUNITIES_V16_COUNCIL_SPECIALISTS.filter((s) => s.mvpDefault).length, 3);
  assert.equal(FUTURE_OPPORTUNITIES_DATA_GATE.gateId, 'OPP-DATA-00');
});
