import test from 'node:test';
import assert from 'node:assert/strict';
import { FUTURE_EXPERIMENTS_DATA_GATE } from '../src/lib/analyze/domain.ts';
import { createAnalyzeFixtures } from '../src/lib/analyze/fixtures.ts';
import {
  EXPERIMENTS_V18_CANDIDATE_SKILL_IDS,
  EXPERIMENTS_V18_CAPABILITY_GAP_AUDIT,
  EXPERIMENTS_V18_COUNCIL_SPECIALISTS,
  EXPERIMENTS_V18_SCRIPT_CONTRACT_MAP,
  resolveAnalyzeSkillPassports,
} from '../src/lib/analyze/skills-platforms.ts';
import {
  assessPracticalSignificance,
  assessProviderCapability,
  calculateAbsoluteEffect,
  calculateCohensH,
  calculateRelativeLift,
  calculateSampleProgress,
  calculateSupportedConfidenceInterval,
  calculateSupportedTestStatistic,
  compareProtocolRevisions,
  compareReplicationContexts,
  createExperimentDecisionReceipt,
  detectContradictoryResults,
  detectDuplicateHypothesis,
  detectExperimentCollision,
  detectProtocolDeviation,
  detectProtocolDrift,
  detectStaleExperimentDecision,
  estimateProportionSampleSize,
  evaluateAssignmentIntegrity,
  evaluateDecisionEligibility,
  evaluateGuardrails,
  evaluateSampleRatioMismatch,
  evaluateStatisticalResult,
  evaluateStoppingRule,
  evaluateValidityGates,
  interpretSupportedOutcome,
  lockExperimentProtocol,
  prepareExperimentBridgeProposal,
  validateApplicabilityScope,
  validateBinaryGroupObservations,
  validateExperimentHandoff,
  validateExperimentLifecycleTransition,
  validateHypothesis,
  validateMethodologyCompatibility,
  validateOpportunityIntake,
  validateProtocol,
  validateProtocolAmendment,
  validateReplicationComparability,
} from '../src/lib/analyze/engines.ts';

test('Experiments V18 Statistical Engine — verifies mandatory EXP-024 (108/2000 vs 122/2000), Cohen’s h 0.0377 (5.92% vs 6.84%), Sample Planner, SRM, and all boundary rejections', () => {
  const fx = createAnalyzeFixtures().v18Experiments;

  // 1. Mandatory Section 19.4 Fixture (EXP-024: 108/2,000 = 5.4% vs 122/2,000 = 6.1%)
  const prot024 = fx.protocols.find((p) => p.id === 'PROT-024')!;
  const snap024 = fx.resultSnapshots.find((s) => s.id === 'RES-024')!;
  const stat024 = evaluateStatisticalResult({ protocol: prot024, snapshot: snap024 });
  assert.equal(stat024.status, 'calculated');
  if (stat024.status === 'calculated') {
    assert.equal(stat024.controlRatePct, 5.4);
    assert.equal(stat024.treatmentRatePct, 6.1);
    assert.equal(stat024.absoluteEffectPp, 0.7);
    assert.equal(stat024.relativeLiftPct, 12.96);
    assert.notEqual(stat024.absoluteEffectInterval, null);
    assert.equal(stat024.absoluteEffectInterval?.lower, -0.74);
    assert.equal(stat024.absoluteEffectInterval?.upper, 2.14);
    assert.equal(stat024.absoluteEffectInterval?.unit, 'percentage-points');
  }

  // 2. Section 46 Cohen's h Acceptance Test: 5.92% vs 6.84% -> ~0.0377 (correcting screenshot's fake 0.41!)
  assert.equal(calculateCohensH(0.0592, 0.0684), 0.0377);
  const prot018 = fx.protocols.find((p) => p.id === 'PROT-018')!;
  const snap018 = fx.resultSnapshots.find((s) => s.id === 'RES-018')!;
  const stat018 = evaluateStatisticalResult({ protocol: prot018, snapshot: snap018 });
  assert.equal(stat018.status, 'calculated');
  if (stat018.status === 'calculated') {
    assert.equal(stat018.controlRatePct, 5.92);
    assert.equal(stat018.treatmentRatePct, 6.84);
    assert.equal(stat018.cohensH, 0.0377);
    assert.equal(stat018.absoluteEffectPp, 0.92);
    assert.equal(stat018.absoluteEffectInterval?.lower, 0.31);
    assert.equal(stat018.absoluteEffectInterval?.upper, 1.53);
  }

  // 3. Zero baseline rate -> relative lift unavailable (null, never 0 or Infinity)
  assert.equal(calculateRelativeLift(0, 0.05), null);
  assert.equal(calculateAbsoluteEffect(0.054, 0.061), 0.7);

  // 4. Zero denominator & successes exceeding sample -> invalid-input
  assert.equal(
    validateBinaryGroupObservations([
      {
        variantId: 'A',
        variantLabel: 'A',
        role: 'control',
        assignedUnits: 0,
        analyzableUnits: 0,
        successes: 0,
        excludedUnits: 0,
        missingOutcomeUnits: 0,
      },
      {
        variantId: 'B',
        variantLabel: 'B',
        role: 'treatment',
        assignedUnits: 100,
        analyzableUnits: 100,
        successes: 10,
        excludedUnits: 0,
        missingOutcomeUnits: 0,
      },
    ]).valid,
    false,
  );
  assert.equal(
    calculateSupportedConfidenceInterval({
      controlSuccesses: 120,
      controlSample: 100,
      treatmentSuccesses: 50,
      treatmentSample: 100,
    }).status,
    'invalid-input',
  );

  // 5. Sparse event counts (< 10 successes) -> assumptions-not-met (never clamped!)
  assert.equal(
    calculateSupportedConfidenceInterval({
      controlSuccesses: 3,
      controlSample: 500,
      treatmentSuccesses: 6,
      treatmentSample: 500,
    }).status,
    'assumptions-not-met',
  );
  assert.equal(
    calculateSupportedTestStatistic({
      controlSuccesses: 2,
      controlSample: 200,
      treatmentSuccesses: 4,
      treatmentSample: 200,
    }).status,
    'assumptions-not-met',
  );

  // 6. Missing required variance (descriptive continuous APV% EXP-025) -> descriptive-only
  const prot025 = fx.protocols.find((p) => p.id === 'PROT-025')!;
  const snap025 = fx.resultSnapshots.find((s) => s.id === 'RES-025')!;
  assert.equal(
    evaluateStatisticalResult({ protocol: prot025, snapshot: snap025 }).status,
    'descriptive-only',
  );

  // 7. Incompatible experimental units -> unsupported
  assert.equal(
    evaluateStatisticalResult({
      protocol: prot024,
      snapshot: { ...snap024, experimentalUnit: 'session' },
    }).status,
    'unsupported',
  );

  // 8. Unsupported multi-arm inference -> unsupported (no fabricated significance)
  if (snap024.kind === 'binary-aggregate') {
    const multiArmSnap = {
      ...snap024,
      groups: [
        ...snap024.groups,
        {
          variantId: 'VAR-024-C',
          variantLabel: 'Variant C',
          role: 'treatment' as const,
          assignedUnits: 2000,
          analyzableUnits: 2000,
          successes: 130,
          excludedUnits: 0,
          missingOutcomeUnits: 0,
        },
      ],
    };
    assert.equal(
      evaluateStatisticalResult({ protocol: prot024, snapshot: multiArmSnap }).status,
      'unsupported',
    );
  }

  // 9. Level 1 Provider-Native Verdict (EXP-029) -> native-verdict only
  const prot029 = fx.protocols.find((p) => p.id === 'PROT-029')!;
  const snap029 = fx.resultSnapshots.find((s) => s.id === 'RES-029')!;
  assert.equal(
    evaluateStatisticalResult({ protocol: prot029, snapshot: snap029 }).status,
    'native-verdict',
  );

  // 10. Sample Size Planner & Sample Ratio Mismatch (SRM)
  const sp = estimateProportionSampleSize({
    baselineProbability: 0.054,
    mdeValue: 0.5,
    effectUnit: 'percentage-points',
    alpha: 0.05,
    plannedPower: 0.8,
    allocationRatio: 0.5,
  });
  assert.equal(sp.status, 'ok');
  if (sp.status === 'ok') {
    assert.equal(sp.value.requiredPerGroup, 33472);
    assert.equal(sp.value.totalRequired, 66944);
  }
  assert.equal(
    estimateProportionSampleSize({
      baselineProbability: 0.054,
      mdeValue: 0,
      effectUnit: 'percentage-points',
      alpha: 0.05,
      plannedPower: 0.8,
      allocationRatio: 0.5,
    }).status,
    'invalid-input',
  );

  const prog024 = calculateSampleProgress(
    fx.samplePlans.find((p) => p.id === 'SPLAN-024'),
    snap024,
  );
  assert.equal(prog024.analyzableTotal, 4000);

  const srm024 = evaluateSampleRatioMismatch({ plannedControlRatio: 0.5, snapshot: snap024 });
  assert.equal(srm024.mismatchFlagged, false);
  const snap031 = fx.resultSnapshots.find((s) => s.id === 'RES-031')!;
  const srm031 = evaluateSampleRatioMismatch({ plannedControlRatio: 0.5, snapshot: snap031 });
  assert.equal(srm031.mismatchFlagged, true);
  assert.equal(srm031.chiSquareStatistic, 144.4);
});

test('Experiments V18 Protocol Governance, Provider Feasibility, Stopping Rules & Collisions', () => {
  const fullFx = createAnalyzeFixtures();
  const fx = fullFx.v18Experiments;
  const hyp024 = fx.hypotheses.find((h) => h.id === 'HYP-024')!;

  assert.equal(validateHypothesis(hyp024).readyForProtocol, true);
  assert.equal(
    detectDuplicateHypothesis(
      {
        id: 'HYP-DUP-TEST',
        workspaceId: 'VAS',
        domain: 'packaging',
        intervention: hyp024.intervention,
        populationScope: hyp024.populationScope,
        candidateMetricRef: hyp024.candidateMetricRef,
      },
      fx.hypotheses,
    ).length > 0,
    true,
  );

  // Opportunity Intake Check (VAL-024 <- OPP-024)
  const val024 = fullFx.v16Opportunities.validationProposals.find((v) => v.id === 'VAL-024')!;
  assert.equal(
    validateOpportunityIntake({
      proposal: val024,
      currentOpportunityRevisionId: 'opp-rev-2',
      existingHypotheses: fx.hypotheses,
    }).eligibleForDraft,
    true,
  );
  assert.equal(
    validateOpportunityIntake({
      proposal: val024,
      currentOpportunityRevisionId: 'opp-rev-99-stale',
      existingHypotheses: fx.hypotheses,
    }).staleSourceReference,
    true,
  );

  // Missing primary metric & undefined experimental unit block Protocol Lock
  const draftProt = fx.protocols.find((p) => p.id === 'PROT-041')!;
  assert.equal(
    validateProtocol({
      ...draftProt,
      primaryMetricRef: { entityId: '', revisionId: 'v1' },
    }).canLock,
    false,
  );
  assert.equal(
    validateProtocol({
      ...draftProt,
      experimentalUnit: 'unknown',
    }).canLock,
    false,
  );
  assert.equal(
    validateMethodologyCompatibility({
      design: 'switchback',
      analysisMethod: 'independent-proportions',
      experimentalUnit: 'time-period',
      variantCount: 2,
      stoppingRule: draftProt.stoppingRule,
    }).compatible,
    false,
  );

  // Locking draft protocol succeeds; re-locking locked protocol is blocked
  const lockedRes = lockExperimentProtocol({
    protocol: draftProt,
    lockedBy: 'Dr. Musab',
    lockedAtIso: '2026-11-29T12:00:00Z',
  });
  assert.equal(lockedRes.status, 'ok');
  const prot024 = fx.protocols.find((p) => p.id === 'PROT-024')!;
  assert.equal(
    lockExperimentProtocol({
      protocol: prot024,
      lockedBy: 'Dr. Musab',
      lockedAtIso: '2026-11-29T12:00:00Z',
    }).status,
    'blocked',
  );

  // Protocol Amendment on Locked Protocol + Unplanned Primary Metric Switch Warning
  const amendRes = validateProtocolAmendment({
    lockedProtocol: prot024,
    proposedChanges: {
      primaryMetricRef: { entityId: 'watch-time-hours', revisionId: 'yt-v2026.2' },
    },
    hasActiveOrCompletedRuns: true,
    rationale: 'Post-start metric switch check.',
    createdAtIso: '2026-11-30T10:00:00Z',
  });
  assert.equal(amendRes.status, 'ok');
  if (amendRes.status === 'ok') {
    assert.equal(amendRes.value.preservedLockedProtocol.status, 'locked');
    assert.equal(amendRes.value.amendmentDraft.status, 'draft');
    assert.equal(amendRes.value.requiresNewRunAndReapproval, true);
    assert.notEqual(amendRes.value.exploratoryDowngradeWarning, null);
    assert.equal(
      compareProtocolRevisions(prot024, amendRes.value.amendmentDraft).primaryMetricSwitched,
      true,
    );
  }

  // Unsupported provider assignment blocks controlled inference
  const obsCap = fx.providerCapabilities.find((c) => c.id === 'cap-obs-descriptive-l2')!;
  assert.equal(assessProviderCapability({ protocol: prot024, capability: obsCap }).feasible, false);

  // Unplanned early stopping requires validity review
  const earlyStopEval = evaluateStoppingRule({
    protocol: prot024,
    snapshot: fx.resultSnapshots.find((s) => s.id === 'RES-024'),
    deviations: [
      {
        id: 'dev-stop-early',
        workspaceId: 'VAS',
        experimentId: 'EXP-024',
        runId: 'RUN-024-1',
        originalProtocolRef: { entityId: 'PROT-024', revisionId: 'prot-rev-1' },
        affectedComponent: 'Stopping Rule — Early Peek',
        expectedBehavior: 'Wait for 4,000 units.',
        observedDifference: 'Stopped at 900 units after peek.',
        detectedAt: '2026-11-27T12:00:00Z',
        evidenceRef: { entityId: 'RUN-024-1', revisionId: 'run-rev-1' },
        materiality: 'material-invalidating',
        interpretationImpact: 'Inflates false-positive rate.',
        reviewerDecision: 'Block confirmatory claim.',
        resolution: 'Rerun.',
      },
    ],
  });
  assert.equal(earlyStopEval.adhered, false);
  assert.equal(earlyStopEval.status, 'blocked');

  // Protocol Drift & Concurrent Collision Detection (EXP-041 & EXP-042)
  const prot031 = fx.protocols.find((p) => p.id === 'PROT-031')!;
  const run031 = fx.runs.find((r) => r.id === 'RUN-031-1')!;
  const vars031 = fx.variableComparisons.filter((v) => v.protocolId === 'PROT-031');
  const devs031 = fx.deviations.filter((d) => d.experimentId === 'EXP-031');
  assert.equal(
    detectProtocolDrift({ protocol: prot031, run: run031, variables: vars031 }).drifted,
    true,
  );
  assert.equal(detectProtocolDeviation(vars031, devs031).hasMaterialDeviation, true);
  assert.equal(
    evaluateAssignmentIntegrity({
      protocol: prot031,
      srm: evaluateSampleRatioMismatch({
        plannedControlRatio: 0.5,
        snapshot: fx.resultSnapshots.find((s) => s.id === 'RES-031'),
      }),
      deviations: devs031,
    }).valid,
    false,
  );

  const collisions = detectExperimentCollision(
    fx.experiments
      .filter((e) => e.id === 'EXP-041' || e.id === 'EXP-042')
      .map((record) => ({
        record,
        protocol: fx.protocols.find((p) => p.id === record.currentProtocolRef.entityId)!,
        activeWindowStart: '2026-11-12',
        activeWindowEnd: '2026-11-24',
      })),
  );
  assert.equal(collisions.length, 1);
  assert.equal(
    validateExperimentLifecycleTransition({
      current: 'draft',
      next: 'running',
      protocolLocked: false,
    }).allowed,
    false,
  );
});

test('Experiments V18 Scientific Decision Gate, Practical Significance, Guardrails, Replication, Drift, Handoffs & Skills Map', () => {
  const fx = createAnalyzeFixtures().v18Experiments;

  // 1. EXP-024: Positive point estimate (+0.70 pp) with uncertain interval (-0.74 to +2.14 pp) -> Inconclusive & Adopt Blocked (NOT equivalent!)
  const prot024 = fx.protocols.find((p) => p.id === 'PROT-024')!;
  const stat024 = evaluateStatisticalResult({
    protocol: prot024,
    snapshot: fx.resultSnapshots.find((s) => s.id === 'RES-024'),
  });
  const val024 = evaluateValidityGates(
    fx.validityAssessments.find((v) => v.id === 'VALA-024')!.gates,
    prot024.design,
  );
  const grd024 = fx.guardrails.filter((g) => g.experimentId === 'EXP-024');
  const prac024 = assessPracticalSignificance({
    statResult: stat024,
    validity: val024.overallValidity,
    minimumUsefulEffectPp: 0.5,
    guardrails: grd024,
  });
  assert.equal(prac024.state, 'inconclusive');
  const out024 = interpretSupportedOutcome({
    statResult: stat024,
    validityEval: val024,
    practical: prac024,
  });
  assert.equal(out024, 'inconclusive');
  assert.notEqual(out024, 'equivalent');
  const dec024 = evaluateDecisionEligibility({
    protocol: prot024,
    validityEval: val024,
    outcome: out024,
    practical: prac024,
    guardrails: grd024,
    applicability: fx.applicabilityEnvelopes.find((a) => a.id === 'APP-024-DRAFT'),
    replications: [],
  });
  assert.equal(dec024.adoptEligible, false);

  // 2. Significant but trivial benefit (95% CI [+0.05, +0.35] pp < +0.50 pp MUE) -> No automatic adoption!
  if (stat024.status === 'calculated') {
    const trivialStat = {
      ...stat024,
      absoluteEffectPp: 0.2,
      absoluteEffectInterval: {
        lower: 0.05,
        upper: 0.35,
        confidenceLevel: 0.95,
        unit: 'percentage-points' as const,
        methodId: 'test',
      },
    };
    const pracTrivial = assessPracticalSignificance({
      statResult: trivialStat,
      validity: 'valid',
      minimumUsefulEffectPp: 0.5,
      guardrails: grd024,
    });
    assert.equal(pracTrivial.state, 'statistically-detectable-but-practically-small');
    assert.equal(
      evaluateDecisionEligibility({
        protocol: prot024,
        validityEval: val024,
        outcome: 'inconclusive',
        practical: pracTrivial,
        guardrails: grd024,
        applicability: fx.applicabilityEnvelopes.find((a) => a.id === 'APP-024-DRAFT'),
        replications: [],
      }).adoptEligible,
      false,
    );
  }

  // 3. Mandatory Guardrail Breach (EXP-026) -> Adoption Blocked despite +2.40 pp CTR!
  const prot026 = fx.protocols.find((p) => p.id === 'PROT-026')!;
  const grd026 = fx.guardrails.filter((g) => g.experimentId === 'EXP-026');
  assert.equal(evaluateGuardrails(grd026).allMandatorySatisfied, false);
  const val026 = evaluateValidityGates(
    fx.validityAssessments.find((v) => v.id === 'VALA-026')!.gates,
    prot026.design,
  );
  assert.equal(val026.overallValidity, 'invalid');

  // 4. Unknown Mandatory Validity Gate -> Adoption Blocked!
  const unknownVal = evaluateValidityGates(
    fx.validityAssessments.find((v) => v.id === 'VALA-041')!.gates,
    'randomized-ab',
  );
  assert.equal(unknownVal.overallValidity, 'pending');

  // 5. Supported Result with Scoped Applicability (EXP-VSA-01) vs Contradictory Replication (EXP-018 + EXP-038)
  const protVsa = fx.protocols.find((p) => p.id === 'PROT-VSA-01')!;
  const statVsa = evaluateStatisticalResult({
    protocol: protVsa,
    snapshot: fx.resultSnapshots.find((s) => s.id === 'RES-VSA-01'),
  });
  const valVsa = evaluateValidityGates(
    fx.validityAssessments.find((v) => v.id === 'VALA-VSA-01')!.gates,
    protVsa.design,
  );
  const grdVsa = fx.guardrails.filter((g) => g.experimentId === 'EXP-VSA-01');
  const appVsa = fx.applicabilityEnvelopes.find((a) => a.id === 'APP-VSA-01')!;
  assert.equal(validateApplicabilityScope(appVsa).valid, true);
  const pracVsa = assessPracticalSignificance({
    statResult: statVsa,
    validity: valVsa.overallValidity,
    minimumUsefulEffectPp: 0.5,
    guardrails: grdVsa,
  });
  const outVsa = interpretSupportedOutcome({
    statResult: statVsa,
    validityEval: valVsa,
    practical: pracVsa,
  });
  assert.equal(outVsa, 'supported');
  const decVsa = evaluateDecisionEligibility({
    protocol: protVsa,
    validityEval: valVsa,
    outcome: outVsa,
    practical: pracVsa,
    guardrails: grdVsa,
    applicability: appVsa,
    replications: [],
  });
  assert.equal(decVsa.adoptEligible, true);

  // Contradictory replication blocks unrestricted adopt on EXP-018
  const rep018 = fx.replications.filter((r) => r.originalExperimentRef.entityId === 'EXP-018');
  assert.equal(compareReplicationContexts(rep018).hasContradiction, true);
  assert.equal(detectContradictoryResults(rep018).length > 0, true);

  // Incompatible replication units (completion-rate vs avg-pct-viewed) -> No shared axis & No automatic pooling!
  const repVsa = fx.replications.find((r) => r.id === 'rep-vsa-01-02')!;
  const repCheck = validateReplicationComparability({
    link: repVsa,
    originalMetricId: 'completion-rate',
    relatedMetricId: 'avg-pct-viewed',
    originalUnit: 'percentage-points',
    relatedUnit: 'pp (Block APV%)',
  });
  assert.equal(repCheck.canShareForestAxis, false);
  assert.equal(repCheck.poolingPermitted, false);

  // 6. Decision Receipt, Stale Drift Flag & Controlled Handoff Validation
  const recCreated = createExperimentDecisionReceipt({
    id: 'DEC-TEST-01',
    workspaceId: 'vas-workspace',
    experimentRef: { entityId: 'EXP-VSA-01', revisionId: 'exp-rev-1' },
    protocolRef: { entityId: 'PROT-VSA-01', revisionId: 'prot-rev-1' },
    resultRef: { entityId: 'RES-VSA-01', revisionId: 'res-rev-1' },
    validityAssessmentRef: { entityId: 'VALA-VSA-01', revisionId: 'va-rev-1' },
    outcome: 'supported',
    decision: 'adopt',
    eligibility: decVsa,
    applicabilityRef: { entityId: 'APP-VSA-01', revisionId: 'app-rev-1' },
    evidenceRefs: [],
    guardrailRefs: [],
    rationale: 'Scoped adoption within reviewed educational explainers.',
    limitations: ['Requires replication outside VSA.'],
    decidedBy: 'Dr. Musab',
    decidedAtIso: '2026-11-30T12:00:00Z',
  });
  assert.equal(recCreated.status, 'ok');

  const dec018Receipt = fx.decisionReceipts.find((r) => r.id === 'DEC-EXP-018')!;
  assert.equal(
    detectStaleExperimentDecision({
      receipt: dec018Receipt,
      currentProtocolRevisionId: 'prot-rev-2-amended',
      currentResultRevisionId: 'res-rev-1',
      hasNewContradictoryReplication: true,
    }).stale,
    true,
  );

  const handoff024 = fx.handoffs.find((h) => h.id === 'ehnd-024-opp')!;
  assert.equal(
    validateExperimentHandoff({
      handoff: handoff024,
      receipt: fx.decisionReceipts.find((r) => r.id === 'DEC-EXP-024'),
      currentExperimentRevisionId: 'exp-rev-1',
    }).valid,
    true,
  );
  // Unapproved / missing receipt handoff -> invalid
  assert.equal(
    validateExperimentHandoff({
      handoff: handoff024,
      receipt: undefined,
      currentExperimentRevisionId: 'exp-rev-1',
    }).valid,
    false,
  );
  const bridge = prepareExperimentBridgeProposal({
    id: 'ap-exp-bridge-test',
    experiment: fx.experiments.find((e) => e.id === 'EXP-024')!,
    handoff: handoff024,
    evidencePassportId: 'evp-exp-thumb-01',
  });
  assert.equal(bridge.requiresApproval, true);

  // 7. Skills Map, 25 Script Contracts, Capability Gaps & Deferred Gate Verification
  const passports = resolveAnalyzeSkillPassports();
  const v18Skills = passports.filter((p) =>
    EXPERIMENTS_V18_CANDIDATE_SKILL_IDS.includes(p.requestedId),
  );
  assert.equal(v18Skills.length, 6);
  assert.equal(EXPERIMENTS_V18_SCRIPT_CONTRACT_MAP.length, 25);
  assert.ok(EXPERIMENTS_V18_SCRIPT_CONTRACT_MAP.every((s) => s.verifiedInRegistry));
  assert.equal(EXPERIMENTS_V18_CAPABILITY_GAP_AUDIT.length, 6);
  assert.equal(EXPERIMENTS_V18_COUNCIL_SPECIALISTS.length, 10);
  assert.equal(FUTURE_EXPERIMENTS_DATA_GATE.gateId, 'EXP-DATA-00');
});
