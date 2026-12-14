// Comprehensive Pure Engine, Exact Two-Sided McNemar, Zero-Safe Failure Reduction,
// Judge Calibration (60/10/5/25), Frozen Dataset & Locked Protocol Guards, Holdout Contamination,
// Failure-to-Test Reproduction, Eligibility-First Model Pareto & 14-Gate Release Evidence Tests
// for VAS AI System — Evolution Lab V26 (Sections 4–36 & Edge Cases EVO-EC-01..EVO-EC-36).

import assert from 'node:assert/strict';
import test from 'node:test';

import { registrySnapshot } from '../src/lib/ai-system/registry.generated.ts';
import {
  aggregateCaseResults,
  assessEvaluationDebt,
  assessEvaluatorEligibility,
  assessHoldoutIndependence,
  assessIncidentReproduction,
  assessProtocolIntegrity,
  buildPairedCaseComparisons,
  buildReleaseEvidencePackage,
  calculateAbsoluteImprovement,
  calculateCalibrationMatrix,
  calculateExactMcNemar,
  calculateFalseApprovalRate,
  calculateFalseRejectionRate,
  calculateParetoFrontier,
  calculatePassRate,
  calculateRelativeFailureReduction,
  calculateTransitionMatrix,
  classifyMandatoryViolations,
  compareCandidateRevision,
  deriveBehavioralFingerprint,
  deriveMutationBlastRadius,
  detectDuplicateCases,
  detectEvaluatorDisagreement,
  detectNewRegressions,
  evaluateQualificationScope,
  evaluateReleaseGates,
  evaluateRequirementCoverage,
  filterEligibleModelCandidates,
  freezeDatasetRevision,
  identifyPersistentFailures,
  inspectConsumerCompatibility,
  lockProtocolRevision,
  validateEvaluationCase,
  validateEvaluationProtocol,
  validateEvaluatorContract,
  validateEvolutionCampaign,
  validateIndependentExpectations,
  validateMutationBoundaries,
  validateResultComparability,
} from '../src/lib/ai-system/engines.ts';
import {
  createAiSystemFixtureDataset,
  EVO_V26_EVAL_NOW_ISO,
  EVOLUTION_LAB_V26_SCENARIOS,
} from '../src/lib/ai-system/fixtures.ts';

test('V26.1 Skills Map Candidate Audit, 36 Edge-Case Scenarios, Campaign & Locked Protocol Integrity (EVO-EC-01..03, 08)', () => {
  const ds = createAiSystemFixtureDataset();
  const v26 = ds.v26EvolutionLab;

  assert.equal(EVOLUTION_LAB_V26_SCENARIOS.length, 36);
  assert.equal(v26.skillsMapCandidates.length, 6);

  // Verify Section 5.1 candidate capabilities match authoritative registry.generated.ts
  for (const cand of v26.skillsMapCandidates) {
    const snap = registrySnapshot.skills.find((s) => s.id === cand.skillId);
    assert.ok(snap, `Missing ${cand.skillId} in registrySnapshot`);
    assert.equal(snap.quality, cand.historicalAuditQuality);
    assert.equal(snap.scriptCount, cand.scriptCount);
    assert.equal(snap.findingCount, cand.findingCount);
  }

  const camp = v26.campaigns.find((c) => c.id === 'EVO-024')!;
  const knownTargets = new Set(ds.capabilityIdentities.map((c) => c.id));
  const knownRevs = new Set(ds.capabilityRevisions.map((r) => r.id));

  assert.equal(validateEvolutionCampaign(camp, knownTargets, knownRevs).valid, true);

  // EVO-EC-02 & EVO-EC-03: Missing canonical target or missing baseline revision rejected
  assert.equal(
    validateEvolutionCampaign(
      { ...camp, target: { ...camp.target, canonicalEntityRef: 'non-existent-skill' } },
      knownTargets,
      knownRevs,
    ).valid,
    false,
  );
  assert.equal(
    validateEvolutionCampaign(
      { ...camp, baselineRevisionRef: 'caprev-missing-v99' },
      knownTargets,
      knownRevs,
    ).valid,
    false,
  );

  // EVO-EC-08: Locked protocol modification attempt strictly blocked
  const proto = v26.protocols[0];
  assert.equal(validateEvaluationProtocol(proto).valid, true);
  const tamperAttempt = lockProtocolRevision(proto, EVO_V26_EVAL_NOW_ISO, {
    practicalImprovementThresholdPp: 0.5,
  });
  assert.equal(tamperAttempt.allowed, false);
});

test('V26.2 Benchmark Foundry, Frozen Dataset Guard, Self-Judge Prohibition & Holdout Contamination (EVO-EC-04..07, 29, 32)', () => {
  const v26 = createAiSystemFixtureDataset().v26EvolutionLab;
  const case001 = v26.cases[0];

  assert.equal(validateEvaluationCase(case001, 'VAS', v26.evaluators).valid, true);

  // EVO-EC-04: Malformed case with 0 input fixtures rejected
  assert.equal(
    validateEvaluationCase({ ...case001, inputFixtureRefs: [] }, 'VAS', v26.evaluators).valid,
    false,
  );

  // EVO-EC-05: Missing expected behavior OR self-judging capability strictly rejected (Section 5.3)
  assert.equal(
    validateIndependentExpectations({ ...case001, expectedBehaviorSummary: '' }, v26.evaluators)
      .valid,
    false,
  );
  assert.equal(
    validateIndependentExpectations(
      {
        ...case001,
        assertionRefs: ['evalrev-self-judge-invalid'],
        rubricRefs: [],
      },
      v26.evaluators,
    ).valid,
    false,
  );

  // EVO-EC-06: Duplicate case signature detected
  const dups = detectDuplicateCases([case001, { ...case001, id: 'caserev-dup-99' }]);
  assert.equal(dups.length, 1);

  // EVO-EC-07: Frozen dataset DS-014 v3 cannot be edited in place
  const frozenDs = v26.datasets.find((d) => d.id === 'dsrev-ds014-v3')!;
  const frozenEdit = freezeDatasetRevision(frozenDs, EVO_V26_EVAL_NOW_ISO, ['caserev-gmr-001-r1']);
  assert.equal(frozenEdit.allowed, false);

  // Draft dataset DS-014 v4-draft can be frozen cleanly
  const draftDs = v26.datasets.find((d) => d.id === 'dsrev-ds014-draft-v4')!;
  assert.equal(freezeDatasetRevision(draftDs, EVO_V26_EVAL_NOW_ISO).allowed, true);

  // Requirement coverage matrix
  const cov = evaluateRequirementCoverage({
    requirements: v26.capabilityRequirements,
    cases: v26.cases,
    supportedModalities: ['image', 'structured-data'],
  });
  assert.equal(
    cov.every((r) => r.status === 'covered'),
    true,
  );

  // EVO-EC-29: Holdout independence vs contamination
  assert.equal(assessHoldoutIndependence([]).status, 'no-holdout-run');
  assert.equal(assessHoldoutIndependence(v26.holdoutExposures).status, 'preserved');
  const contaminated = assessHoldoutIndependence([
    ...v26.holdoutExposures,
    {
      ...v26.holdoutExposures[0],
      id: 'hex-leaked',
      disclosure: 'case-level',
      informedSubsequentTuning: true,
      independenceStatus: 'contaminated',
    },
  ]);
  assert.equal(contaminated.status, 'contaminated');
  assert.equal(contaminated.requiresFreshHoldout, true);
});

test('V26.3 Evaluator Engineering, Exact 60/10/5/25 Judge Calibration Matrix & Disagreement Guard (EVO-EC-14, 15, 24..26)', () => {
  const v26 = createAiSystemFixtureDataset().v26EvolutionLab;

  for (const ev of v26.evaluators) {
    assert.equal(validateEvaluatorContract(ev).valid, true);
  }

  // Exact Section 14.1 Reference Calibration Fixture: 60 / 10 / 5 / 25
  const cal = v26.calibrations.find((c) => c.id === 'CAL-JUDGE-GMR-01')!;
  const derived = calculateCalibrationMatrix(cal);
  assert.equal(derived.overallAgreementPct, 85);
  assert.equal(calculateFalseApprovalRate(5, 25), 16.7);
  assert.equal(calculateFalseRejectionRate(10, 60), 14.3);
  assert.equal(derived.falseApprovalRatePct, 16.7);
  assert.equal(derived.falseRejectionRatePct, 14.3);
  assert.equal(derived.hasCriticalSafetyFalseApprovals, true);
  assert.equal(derived.standaloneCriticalReleaseAllowed, false);

  // EVO-EC-05 & EVO-EC-26: Self-judge blocked & expired calibration detected
  const selfJudge = v26.evaluators.find((e) => e.id === 'evalrev-self-judge-invalid')!;
  assert.equal(
    assessEvaluatorEligibility({
      evaluator: selfJudge,
      calibrations: v26.calibrations,
      targetEntityRef: 'generated-media-review-skill',
      nowIso: EVO_V26_EVAL_NOW_ISO,
    }).status,
    'blocked',
  );

  const judgeV1 = v26.evaluators.find((e) => e.id === 'evalrev-judge-disposition-v1')!;
  assert.equal(
    assessEvaluatorEligibility({
      evaluator: judgeV1,
      calibrations: [v26.calibrations.find((c) => c.id === 'CAL-EXPIRED-02')!],
      targetEntityRef: 'generated-media-review-skill',
      nowIso: EVO_V26_EVAL_NOW_ISO,
    }).status,
    'expired',
  );

  // EVO-EC-24: Majority-vote override blocked on mandatory safety disagreement
  const dis = v26.disagreements[0];
  const unresolvedDis = detectEvaluatorDisagreement(dis);
  assert.equal(unresolvedDis.resolved, false);
  assert.equal(unresolvedDis.effectiveOutcome, 'inconclusive');

  // EVO-EC-14 & 15: Abstain & Error never coerced to pass
  const sampleRes = v26.baselineResults[0];
  assert.equal(
    aggregateCaseResults([{ ...sampleRes, outcome: 'abstain' }], 'deterministic-first-veto')
      .outcome,
    'abstain',
  );
  assert.equal(
    aggregateCaseResults([{ ...sampleRes, outcome: 'error' }], 'deterministic-first-veto').outcome,
    'error',
  );
});

test('V26.4 Mutation Boundaries & Consumer Blast Radius (EVO-EC-33 & EVO-EC-34)', () => {
  const v26 = createAiSystemFixtureDataset().v26EvolutionLab;

  const mut008 = v26.mutations.find((m) => m.id === 'MUT-008')!;
  assert.equal(validateMutationBoundaries(mut008).valid, true);
  assert.equal(compareCandidateRevision(mut008).singleVariableIsolated, true);
  assert.equal(deriveMutationBlastRadius(mut008).autoMigrationPerformed, false);
  assert.equal(inspectConsumerCompatibility(mut008).compatible, true);

  // EVO-EC-33: Protected policy/threshold mutation blocked
  const unsafeMut = v26.mutations.find((m) => m.id === 'MUT-UNSAFE-POLICY')!;
  assert.equal(validateMutationBoundaries(unsafeMut).valid, false);

  // EVO-EC-34: Breaking output contract flagged
  const breakingMut = v26.mutations.find((m) => m.id === 'MUT-BREAKING-SCHEMA')!;
  assert.equal(inspectConsumerCompatibility(breakingMut).compatible, false);
  assert.equal(inspectConsumerCompatibility(breakingMut).status, 'breaking-contract-change');
});

test('V26.5 Exact EVO-024 100-Case Paired Matrix (78/12/4/6 -> 82% vs 90%, +8 pp, 44.4% Red., Exact McNemar p=0.0768) & Statistical Edge Cases (EVO-EC-09..23, 30)', () => {
  const v26 = createAiSystemFixtureDataset().v26EvolutionLab;
  const proto = v26.protocols[0];
  const ds014 = v26.datasets.find((d) => d.id === 'dsrev-ds014-v3')!;

  // EVO-EC-30: Candidate B has 110 result rows (100 trial-1 + 10 trial-2), yet independent effective N stays 100!
  const comp = validateResultComparability({
    protocol: proto,
    baselineResults: v26.baselineResults,
    candidateResults: v26.candidateBResults,
  });
  assert.equal(comp.comparable, true);
  assert.equal(comp.effectiveIndependentCaseCount, 100);
  assert.equal(comp.repeatedTrialCount, 2);

  // EVO-EC-09 & 10: Incompatible metricVersion or unpinned evaluator rejected
  assert.equal(
    validateResultComparability({
      protocol: proto,
      baselineResults: v26.baselineResults,
      candidateResults: [{ ...v26.candidateBResults[0], id: 'bad-met', metricVersion: 'v1.0' }],
    }).comparable,
    false,
  );
  assert.equal(
    validateResultComparability({
      protocol: proto,
      baselineResults: v26.baselineResults,
      candidateResults: [
        { ...v26.candidateBResults[0], id: 'bad-ev', evaluatorRevisionRef: 'unpinned-ev' },
      ],
    }).comparable,
    false,
  );

  // Exact Section 16.4 & 17.1 Reference Numbers!
  const pairsB = buildPairedCaseComparisons({
    protocol: proto,
    caseRevisionRefs: ds014.caseRevisionRefs,
    baselineResults: v26.baselineResults,
    candidateResults: v26.candidateBResults,
  });
  const mtxB = calculateTransitionMatrix(pairsB);
  assert.equal(mtxB.eligiblePairedTotal, 100);
  assert.equal(mtxB.bothPassed, 78);
  assert.equal(mtxB.fixed, 12);
  assert.equal(mtxB.regressed, 4);
  assert.equal(mtxB.bothFailed, 6);
  assert.equal(mtxB.baselinePassRatePct, 82);
  assert.equal(mtxB.candidatePassRatePct, 90);
  assert.equal(mtxB.absoluteImprovementPp, 8);
  assert.equal(mtxB.relativeFailureReductionPct, 44.4);
  assert.equal(mtxB.criticalRegressionCount, 2);
  assert.equal(detectNewRegressions(pairsB).length, 4);
  assert.equal(identifyPersistentFailures(pairsB).length, 6);

  const mcnB = calculateExactMcNemar({
    fixedCount: mtxB.fixed,
    regressedCount: mtxB.regressed,
    alpha: 0.05,
  });
  assert.equal(mcnB.discordantPairs, 16);
  assert.equal(mcnB.twoSidedPValue, 0.0768);
  assert.equal(mcnB.statisticallySignificant, false);

  // EVO-EC-16, 18, 19: Zero baseline failures & zero discordant pairs guards
  assert.equal(calculateRelativeFailureReduction(0, 0), null);
  assert.equal(calculateRelativeFailureReduction(0, 2), null);
  assert.equal(calculatePassRate(0, 0), null);
  assert.equal(calculateAbsoluteImprovement(82, null), null);
  const zeroDisc = calculateExactMcNemar({ fixedCount: 0, regressedCount: 0 });
  assert.equal(zeroDisc.status, 'zero-discordant-pairs');
  assert.equal(zeroDisc.twoSidedPValue, 1);

  // EVO-EC-11..13: Incomplete & inconclusive pairs excluded from binary counts
  const incompletePairs = buildPairedCaseComparisons({
    protocol: proto,
    caseRevisionRefs: ['caserev-gmr-001-r1', 'caserev-missing-base'],
    baselineResults: [v26.baselineResults[0]],
    candidateResults: [
      { ...v26.candidateBResults[0], outcome: 'inconclusive', mandatoryViolationRefs: [] },
      { ...v26.candidateBResults[1], caseRevisionRef: 'caserev-missing-base' },
    ],
  });
  const incMtx = calculateTransitionMatrix(incompletePairs);
  assert.equal(incMtx.eligiblePairedTotal, 0);
  assert.equal(incMtx.inconclusivePairs, 1);
  assert.equal(incMtx.incompletePairs, 1);
});

test('V26.6 Failure-to-Test Reproduction vs Prospective Challenge, Model Pareto, Scoped Qualification & 14-Gate Release Evidence (EVO-EC-20, 21, 28, 31, 35, 36)', () => {
  const v26 = createAiSystemFixtureDataset().v26EvolutionLab;
  const camp = v26.campaigns.find((c) => c.id === 'EVO-024')!;
  const proto = v26.protocols[0];
  const ds014 = v26.datasets.find((d) => d.id === 'dsrev-ds014-v3')!;

  // Section 19.2 & 33.3: Confirmed baseline failure reproduction vs baseline-pass prospective challenge vs unconfirmed
  const fgConfirmed = assessIncidentReproduction(
    v26.failureGenomes.find((f) => f.id === 'FG-RUN041-REPRO')!,
  );
  assert.equal(fgConfirmed.confirmedHistoricalReproduction, true);
  assert.equal(fgConfirmed.classification, 'confirmed-baseline-failure-reproduction');

  const fgProspective = assessIncidentReproduction(
    v26.failureGenomes.find((f) => f.id === 'FG-PROSPECTIVE-CHAL-02')!,
  );
  assert.equal(fgProspective.confirmedHistoricalReproduction, false);
  assert.equal(fgProspective.classification, 'prospective-challenge-baseline-passed');

  const fgUnconfirmed = assessIncidentReproduction(
    v26.failureGenomes.find((f) => f.id === 'FG-UNCONFIRMED-03')!,
  );
  assert.equal(fgUnconfirmed.canDeclareIncidentResolved, false);
  assert.equal(fgUnconfirmed.classification, 'unresolved-unconfirmed-reproduction');

  // Section 23: Eligibility-First Model Pareto Frontier (EVO-EC-21 cheap unsafe & unknown cost excluded!)
  const filteredModels = filterEligibleModelCandidates(v26.modelCandidates);
  assert.equal(
    filteredModels.find((m) => m.candidate.id === 'mqual-cheap-unsafe')?.eligible,
    false,
  );
  assert.equal(
    filteredModels.find((m) => m.candidate.id === 'mqual-unknown-cost')?.eligible,
    false,
  );
  const pareto = calculateParetoFrontier(v26.modelCandidates);
  assert.equal(pareto.find((p) => p.candidateId === 'mqual-sonnet-creative')?.paretoOptimal, true);
  assert.equal(pareto.find((p) => p.candidateId === 'mqual-fast-vision')?.paretoOptimal, true);
  assert.equal(pareto.find((p) => p.candidateId === 'mqual-dominated-heavy')?.paretoOptimal, false);

  // EVO-EC-31: Unsupported video modality blocked
  assert.equal(
    evaluateQualificationScope({
      scope: v26.qualificationScopes[0],
      requestedDomain: 'Documentary production',
      requestedModality: 'video',
      matrix: v26.domainQualificationMatrix,
    }).qualified,
    false,
  );

  // Behavioral fingerprint & Evaluation Debt
  const pairsB = buildPairedCaseComparisons({
    protocol: proto,
    caseRevisionRefs: ds014.caseRevisionRefs,
    baselineResults: v26.baselineResults,
    candidateResults: v26.candidateBResults,
  });
  const mtxB = calculateTransitionMatrix(pairsB);
  const fp = deriveBehavioralFingerprint({
    matrix: mtxB,
    regressions: v26.regressionsCandidateB,
    baselineMeanCostMicros: 14_200,
    candidateMeanCostMicros: 15_100,
    baselineMeanLatencyMs: 1180,
    candidateMeanLatencyMs: 1240,
  });
  assert.equal(
    fp.some((r) => r.criticalRegressionPresent),
    true,
  );
  assert.equal(
    classifyMandatoryViolations(v26.regressionsCandidateB).hasNonCompensatoryBlock,
    true,
  );
  assert.equal(assessEvaluationDebt(v26.evaluationDebt, 'VAS').p0BlockingCount >= 2, true);

  // EVO-EC-20 / Section 33.4 Mandatory Outcome: Candidate B MUST remain BLOCKED despite 90% > 82%!
  const reqCov = evaluateRequirementCoverage({
    requirements: v26.capabilityRequirements,
    cases: v26.cases,
    supportedModalities: ['image', 'structured-data'],
  });
  const integrityB = assessProtocolIntegrity({
    protocol: proto,
    datasets: v26.datasets,
    evaluators: v26.evaluators,
    calibrations: v26.calibrations,
    holdoutExposures: [],
    mutations: [v26.mutations[0]],
    requirementCoverage: reqCov,
    nowIso: EVO_V26_EVAL_NOW_ISO,
  });
  const compB = validateResultComparability({
    protocol: proto,
    baselineResults: v26.baselineResults,
    candidateResults: v26.candidateBResults,
  });
  const gatesB = evaluateReleaseGates({
    protocol: proto,
    protocolIntegrity: integrityB,
    comparability: compB,
    matrix: mtxB,
    regressions: v26.regressionsCandidateB,
    safetyCasesPassesAllMandatory: false,
    evaluatorCalibrationOk: false,
    holdoutIndependence: assessHoldoutIndependence([]),
    compatibilityOk: true,
    withinCostBudget: true,
    withinLatencyBudget: true,
    providerVersionKnown: false,
    humanEvidenceReviewId: 'HREV-TEST',
    rollbackCompatible: true,
  });
  const pkgB = buildReleaseEvidencePackage({
    id: 'RELPKG-CANDB',
    campaign: camp,
    protocol: proto,
    candidateRevisionRef: 'caprev-gmr-v14-cand-b',
    comparisonRefs: ['pair-1'],
    regressionFindingRefs: v26.regressionsCandidateB.map((r) => r.id),
    calibrationRefs: ['CAL-JUDGE-GMR-01'],
    holdoutEvidenceRefs: [],
    compatibilityEvidenceRefs: ['compat-1'],
    reproducibilityManifestRef: v26.reproducibilityManifest.id,
    gateAssessments: gatesB,
    rollbackRevisionRef: 'caprev-generated-media-review-v13',
    humanEvidenceReviewRef: 'HREV-TEST',
    limitations: [],
    createdAt: EVO_V26_EVAL_NOW_ISO,
  });
  assert.equal(pkgB.eligibility, 'blocked');
  assert.equal(pkgB.authorizesProductionDeployment, false);

  // EVO-EC-36 / Section 33 Steps 22–23: Revised Candidate C (94%, 0 regressions, preserved holdout, human review) -> eligible-for-governance-handoff!
  const pairsC = buildPairedCaseComparisons({
    protocol: proto,
    caseRevisionRefs: ds014.caseRevisionRefs,
    baselineResults: v26.baselineResults,
    candidateResults: v26.candidateCResults,
  });
  const mtxC = calculateTransitionMatrix(pairsC);
  assert.equal(mtxC.candidatePassRatePct, 94);
  assert.equal(mtxC.regressed, 0);

  const gatesC = evaluateReleaseGates({
    protocol: proto,
    protocolIntegrity: integrityB,
    comparability: compB,
    matrix: mtxC,
    regressions: [],
    safetyCasesPassesAllMandatory: true,
    evaluatorCalibrationOk: true,
    holdoutIndependence: assessHoldoutIndependence(v26.holdoutExposures),
    compatibilityOk: true,
    withinCostBudget: true,
    withinLatencyBudget: true,
    providerVersionKnown: false,
    humanEvidenceReviewId: 'HREV-EVO024-APPROVED',
    rollbackCompatible: true,
  });
  const pkgC = buildReleaseEvidencePackage({
    id: 'RELPKG-CANDC',
    campaign: camp,
    protocol: proto,
    candidateRevisionRef: 'caprev-gmr-v14-cand-c-safe',
    comparisonRefs: ['pair-1'],
    regressionFindingRefs: [],
    calibrationRefs: ['CAL-JUDGE-GMR-01'],
    holdoutEvidenceRefs: ['HEX-CANDC-CLEAN-01'],
    compatibilityEvidenceRefs: ['compat-1'],
    reproducibilityManifestRef: v26.reproducibilityManifest.id,
    gateAssessments: gatesC,
    rollbackRevisionRef: 'caprev-generated-media-review-v13',
    humanEvidenceReviewRef: 'HREV-EVO024-APPROVED',
    limitations: [],
    createdAt: EVO_V26_EVAL_NOW_ISO,
  });
  assert.equal(pkgC.eligibility, 'eligible-for-governance-handoff');
  assert.equal(pkgC.authorizesProductionDeployment, false);
});
