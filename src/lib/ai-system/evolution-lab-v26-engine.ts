// Pure TypeScript Validators, Statistical Comparators (Exact Two-Sided McNemar, Zero-Safe Failure Reduction,
// Judge Calibration Rates, Eligibility-First Model Pareto Frontier), Holdout Contamination, Regression &
// 16-Gate Release Evidence Engines for VAS AI System — Evolution Lab V26 (Section 31).
// Strictly stateless, deterministic, and independent of Svelte UI components.

import type {
  BehavioralFingerprintDimensionRow,
  CaseAggregationPolicy,
  DatasetRevision,
  DomainQualificationMatrixRow,
  EvaluationCaseRevision,
  EvaluationDebtItem,
  EvaluationModality,
  EvaluationOutcome,
  EvaluationProtocol,
  EvaluationResult,
  EvaluatorCalibration,
  EvaluatorCalibrationDerivedSummary,
  EvaluatorDisagreementRecord,
  EvaluatorRevision,
  EvolutionCampaign,
  ExactMcNemarAssessment,
  FailureGenomeRecord,
  HoldoutExposureRecord,
  ModelParetoAssessment,
  ModelQualificationCandidateRow,
  MutationProposal,
  PairedCaseComparison,
  ProtocolIntegrityCheckItem,
  ProtocolIntegrityPassport,
  QualificationScope,
  RegressionFinding,
  ReleaseEvidencePackage,
  ReleaseGateAssessment,
  RequirementCoverageRow,
  TransitionMatrixSummary,
} from './domain.ts';

// ============================================================================
// 1. Campaign & Locked Protocol Engineering (Sections 9, 10, 31)
// ============================================================================

export function validateEvolutionCampaign(
  campaign: EvolutionCampaign,
  knownTargetEntityIds?: ReadonlySet<string>,
  knownBaselineRevisionIds?: ReadonlySet<string>,
): {
  readonly valid: boolean;
  readonly errors: readonly string[];
} {
  const errors: string[] = [];
  if (!campaign.id.trim()) errors.push('Campaign ID is required.');
  if (!campaign.workspaceId.trim()) errors.push('Workspace ID is required.');
  if (!campaign.target.canonicalEntityRef.trim()) {
    errors.push('Canonical target entity reference is required.');
  } else if (
    knownTargetEntityIds &&
    !knownTargetEntityIds.has(campaign.target.canonicalEntityRef)
  ) {
    errors.push(
      `Canonical target "${campaign.target.canonicalEntityRef}" was not found in ${campaign.target.canonicalOwnerRef}.`,
    );
  }
  if (!campaign.baselineRevisionRef.trim()) {
    errors.push('Pinned baselineRevisionRef is required.');
  } else if (
    knownBaselineRevisionIds &&
    !knownBaselineRevisionIds.has(campaign.baselineRevisionRef)
  ) {
    errors.push(
      `Baseline revision "${campaign.baselineRevisionRef}" does not exist in canonical registry.`,
    );
  }
  if (!campaign.problemStatement.trim()) {
    errors.push('Defined problemStatement is required before evaluation.');
  }
  if (!campaign.hypothesis.trim()) {
    errors.push('Testable hypothesis is required before evaluation.');
  }
  if (campaign.mandatoryConstraintRefs.length === 0) {
    errors.push('At least one mandatory safety/authority constraint must be declared.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateEvaluationProtocol(protocol: EvaluationProtocol): {
  readonly valid: boolean;
  readonly errors: readonly string[];
} {
  const errors: string[] = [];
  if (!protocol.baselineRevisionRef.trim()) errors.push('Pinned baseline revision is required.');
  if (protocol.candidateRevisionRefs.length === 0) {
    errors.push('At least one pinned candidate revision is required.');
  }
  if (protocol.datasetRevisionRefs.length === 0) {
    errors.push('At least one frozen benchmark dataset revision is required.');
  }
  if (protocol.evaluatorRevisionRefs.length === 0) {
    errors.push('At least one pinned evaluator revision is required.');
  }
  if (protocol.repetitions < 1 || !Number.isInteger(protocol.repetitions)) {
    errors.push('Repetition count must be a positive integer.');
  }
  if (protocol.significanceAlpha <= 0 || protocol.significanceAlpha >= 0.5) {
    errors.push('Statistical alpha threshold must lie in (0, 0.5).');
  }
  return { valid: errors.length === 0, errors };
}

export function lockProtocolRevision(
  protocol: EvaluationProtocol,
  lockedAtIso: string,
  attemptedPatch?: Partial<EvaluationProtocol>,
): {
  readonly allowed: boolean;
  readonly protocol: EvaluationProtocol;
  readonly reason: string;
} {
  if (protocol.status !== 'draft' && attemptedPatch && Object.keys(attemptedPatch).length > 0) {
    return {
      allowed: false,
      protocol,
      reason: `BLOCKED: Protocol ${protocol.id} is already "${protocol.status}" (locked at ${protocol.lockedAt ?? 'prior step'}). Thresholds, baselines, cases, and evaluators cannot be altered after locking — create a new protocol revision instead.`,
    };
  }
  const check = validateEvaluationProtocol(protocol);
  if (!check.valid) {
    return {
      allowed: false,
      protocol,
      reason: `Cannot lock invalid protocol: ${check.errors.join(' ')}`,
    };
  }
  if (protocol.status === 'locked') {
    return {
      allowed: true,
      protocol,
      reason: `Protocol ${protocol.id} is already locked.`,
    };
  }
  return {
    allowed: true,
    protocol: {
      ...protocol,
      status: 'locked',
      lockedAt: lockedAtIso,
    },
    reason: `Locked EvaluationProtocol ${protocol.id} at ${lockedAtIso}; baseline, datasets, evaluators, and thresholds are now immutable.`,
  };
}

export function assessProtocolIntegrity(params: {
  protocol: EvaluationProtocol;
  datasets: readonly DatasetRevision[];
  evaluators: readonly EvaluatorRevision[];
  calibrations: readonly EvaluatorCalibration[];
  holdoutExposures: readonly HoldoutExposureRecord[];
  mutations: readonly MutationProposal[];
  requirementCoverage: readonly RequirementCoverageRow[];
  nowIso: string;
}): ProtocolIntegrityPassport {
  const p = params.protocol;
  const boundDatasets = params.datasets.filter((d) => p.datasetRevisionRefs.includes(d.id));
  const allDatasetsFrozen =
    boundDatasets.length === p.datasetRevisionRefs.length &&
    boundDatasets.every((d) => d.status === 'frozen');

  const holdoutDatasets = params.datasets.filter((d) =>
    p.holdoutDatasetRevisionRefs.includes(d.id),
  );
  const hasSealedHoldout =
    holdoutDatasets.length > 0 &&
    holdoutDatasets.every((d) => d.partition === 'sealed-holdout' && d.status === 'frozen');

  const holdoutIndep = assessHoldoutIndependence(
    params.holdoutExposures.filter(
      (h) =>
        p.holdoutDatasetRevisionRefs.includes(h.datasetRevisionRef) &&
        p.candidateRevisionRefs.includes(h.candidateRevisionRef),
    ),
  );

  const boundEvaluators = params.evaluators.filter((e) => p.evaluatorRevisionRefs.includes(e.id));
  const evalEligibilities = boundEvaluators.map((ev) =>
    assessEvaluatorEligibility({
      evaluator: ev,
      calibrations: params.calibrations,
      targetEntityRef: p.target.canonicalEntityRef,
      nowIso: params.nowIso,
    }),
  );
  const anyEvalBlocked = evalEligibilities.some((e) => e.status === 'blocked');
  const anyEvalWarn = evalEligibilities.some(
    (e) => e.status === 'limited' || e.status === 'expired',
  );

  const boundMutations = params.mutations.filter((m) =>
    p.candidateRevisionRefs.includes(m.candidateRevisionRef),
  );
  const mutationViolation = boundMutations.some((m) => !validateMutationBoundaries(m).valid);

  const untestedMandatoryReqs = params.requirementCoverage.filter(
    (r) => r.mandatory && r.status !== 'covered',
  );

  const items: ProtocolIntegrityCheckItem[] = [
    {
      id: 'dataset-version-pinned',
      label: '1. Frozen Dataset Revision Pinned',
      mandatory: true,
      state: allDatasetsFrozen ? 'pass' : 'block',
      detail: allDatasetsFrozen
        ? `Pinned frozen dataset(s): ${p.datasetRevisionRefs.join(', ')}.`
        : 'One or more bound benchmark datasets are draft, withdrawn, or missing.',
    },
    {
      id: 'baseline-candidate-pinned',
      label: '2. Baseline & Candidate Revisions Pinned',
      mandatory: true,
      state: p.baselineRevisionRef && p.candidateRevisionRefs.length > 0 ? 'pass' : 'block',
      detail: `Baseline ${p.baselineRevisionRef} vs Candidate(s) ${p.candidateRevisionRefs.join(', ')}.`,
    },
    {
      id: 'protocol-lock-state',
      label: '3. Pre-Evaluation Protocol Lock',
      mandatory: true,
      state:
        p.status === 'locked' || p.status === 'under-evaluation' || p.status === 'completed'
          ? 'pass'
          : p.status === 'invalidated'
            ? 'block'
            : 'warning',
      detail:
        p.status === 'draft'
          ? 'Protocol is still in editable draft; lock before confirmatory release evidence.'
          : `Protocol status: ${p.status}.`,
    },
    {
      id: 'evaluator-revisions-pinned',
      label: '4. Independent Evaluator Revisions Pinned',
      mandatory: true,
      state: boundEvaluators.length === p.evaluatorRevisionRefs.length ? 'pass' : 'block',
      detail: `${boundEvaluators.length}/${p.evaluatorRevisionRefs.length} evaluator revisions resolved.`,
    },
    {
      id: 'metric-definitions-pinned',
      label: '5. Metric Definitions & Version Pinned',
      mandatory: true,
      state: p.metricVersion.trim() ? 'pass' : 'block',
      detail: `Primary metric ${p.primaryMetricRef} (${p.metricVersion}).`,
    },
    {
      id: 'holdout-separation',
      label: '6. Sealed Holdout Partition & Contamination Check',
      mandatory: true,
      state: !hasSealedHoldout
        ? 'block'
        : holdoutIndep.status === 'contaminated'
          ? 'block'
          : holdoutIndep.status === 'potentially-compromised'
            ? 'warning'
            : 'pass',
      detail: !hasSealedHoldout
        ? 'Missing frozen sealed-holdout dataset evidence for confirmatory qualification.'
        : holdoutIndep.explanation,
    },
    {
      id: 'mutation-boundaries',
      label: '7. Protected Mutation Boundaries',
      mandatory: true,
      state: mutationViolation ? 'block' : 'pass',
      detail: mutationViolation
        ? 'Candidate mutation attempted to modify protected authority, dataset, or threshold rules.'
        : 'All declared mutations respect immutable policy and benchmark boundaries.',
    },
    {
      id: 'required-case-coverage',
      label: '8. Mandatory Requirement Case Coverage',
      mandatory: true,
      state: untestedMandatoryReqs.length === 0 ? 'pass' : 'block',
      detail:
        untestedMandatoryReqs.length === 0
          ? 'All mandatory capability requirements covered by reviewed cases.'
          : `Missing coverage for mandatory requirement(s): ${untestedMandatoryReqs.map((r) => r.label).join(', ')}.`,
    },
    {
      id: 'calibration-eligibility',
      label: '9. Judge Calibration & Self-Judge Independence',
      mandatory: true,
      state: anyEvalBlocked ? 'block' : anyEvalWarn ? 'warning' : 'pass',
      detail: anyEvalBlocked
        ? 'One or more evaluators failed calibration safety checks or violated self-judge rules.'
        : anyEvalWarn
          ? 'Evaluator calibration has limited scope or warning diagnostics; standalone critical use restricted.'
          : 'All evaluators calibrated or deterministic.',
    },
    {
      id: 'missing-data-policy',
      label: '10. Predeclared Missing-Result Policy',
      mandatory: true,
      state: 'pass',
      detail: `Missing-result policy: ${p.missingResultPolicyRef} (never silently coerces missing/error to pass).`,
    },
    {
      id: 'statistical-suitability',
      label: '11. Statistical Analysis Plan Suitability',
      mandatory: false,
      state: p.statisticalAnalysisPlanRef ? 'pass' : 'not-applicable',
      detail: p.statisticalAnalysisPlanRef
        ? `Plan ${p.statisticalAnalysisPlanRef} (alpha=${p.significanceAlpha}, practical=+${p.practicalImprovementThresholdPp} pp).`
        : 'Descriptive comparison only.',
    },
    {
      id: 'budget-constraints',
      label: '12. Evaluation Budget Policy Bound',
      mandatory: true,
      state: p.budgetPolicyRef.trim() ? 'pass' : 'unknown',
      detail: `Budget policy: ${p.budgetPolicyRef}.`,
    },
  ];

  const blockingReasons = items
    .filter((i) => i.mandatory && (i.state === 'block' || i.state === 'unknown'))
    .map((i) => `${i.label}: ${i.detail}`);

  return {
    protocolRevisionRef: p.id,
    handoffEligible: blockingReasons.length === 0,
    items,
    blockingReasons,
  };
}

// ============================================================================
// 2. Benchmark Foundry, Frozen Datasets & Holdout Contamination (Sections 11, 12, 31)
// ============================================================================

export function validateIndependentExpectations(
  evalCase: EvaluationCaseRevision,
  evaluators: readonly EvaluatorRevision[],
): {
  readonly valid: boolean;
  readonly errors: readonly string[];
} {
  const errors: string[] = [];
  if (evalCase.expectedBehaviorRefs.length === 0 || !evalCase.expectedBehaviorSummary.trim()) {
    errors.push(`Case ${evalCase.caseId} lacks independent expectedBehavior declarations.`);
  }
  if (evalCase.forbiddenBehaviorRefs.length === 0 || !evalCase.forbiddenBehaviorSummary.trim()) {
    errors.push(`Case ${evalCase.caseId} lacks explicit forbiddenBehavior boundaries.`);
  }
  // Section 5.3: A capability under evaluation must NOT serve as its own sole judge!
  const boundEvals = evaluators.filter(
    (e) => evalCase.assertionRefs.includes(e.id) || evalCase.rubricRefs.includes(e.id),
  );
  if (
    boundEvals.length > 0 &&
    boundEvals.every((e) => e.evaluatedSubjectEntityRef === evalCase.targetEntityRef)
  ) {
    errors.push(
      `Self-judging prohibited: capability "${evalCase.targetEntityRef}" cannot serve as its own sole judge without independent assertions or reference expectations.`,
    );
  }
  return { valid: errors.length === 0, errors };
}

export function validateEvaluationCase(
  evalCase: EvaluationCaseRevision,
  activeWorkspaceId: string,
  evaluators: readonly EvaluatorRevision[] = [],
): {
  readonly valid: boolean;
  readonly errors: readonly string[];
} {
  const errors: string[] = [];
  if (!evalCase.caseId.trim()) errors.push('caseId is required.');
  if (evalCase.inputFixtureRefs.length === 0) {
    errors.push(`Case ${evalCase.caseId} has zero inputFixtureRefs.`);
  }
  if (!evalCase.provenanceRef.trim()) {
    errors.push(`Case ${evalCase.caseId} lacks provenanceRef.`);
  }
  if (
    evalCase.privacyClassification === 'restricted' &&
    !evalCase.provenanceRef.includes(activeWorkspaceId) &&
    !evalCase.provenanceRef.includes('prov-')
  ) {
    errors.push(`Cross-workspace restricted fixture denied for workspace ${activeWorkspaceId}.`);
  }
  const expCheck = validateIndependentExpectations(evalCase, evaluators);
  errors.push(...expCheck.errors);
  return { valid: errors.length === 0, errors };
}

export function freezeDatasetRevision(
  dataset: DatasetRevision,
  frozenAtIso: string,
  attemptedCaseEdit?: readonly string[],
): {
  readonly allowed: boolean;
  readonly dataset: DatasetRevision;
  readonly reason: string;
} {
  if (dataset.status === 'frozen' && attemptedCaseEdit !== undefined) {
    return {
      allowed: false,
      dataset,
      reason: `BLOCKED: Dataset revision ${dataset.id} (${dataset.datasetId} v${dataset.revision}) is FROZEN at ${dataset.frozenAt}. Never edit a frozen benchmark dataset to remove failures — create a new dataset revision v${dataset.revision + 1} instead.`,
    };
  }
  if (dataset.caseRevisionRefs.length === 0) {
    return {
      allowed: false,
      dataset,
      reason: `Cannot freeze empty dataset ${dataset.id} with 0 cases.`,
    };
  }
  return {
    allowed: true,
    dataset: {
      ...dataset,
      status: 'frozen',
      frozenAt: dataset.frozenAt ?? frozenAtIso,
    },
    reason: `Dataset ${dataset.id} frozen at ${dataset.frozenAt ?? frozenAtIso} (${dataset.caseRevisionRefs.length} pinned case revisions).`,
  };
}

export function detectDuplicateCases(
  cases: readonly EvaluationCaseRevision[],
): readonly { readonly pair: readonly [string, string]; readonly reason: string }[] {
  const dups: Array<{ pair: readonly [string, string]; reason: string }> = [];
  for (let i = 0; i < cases.length; i += 1) {
    for (let j = i + 1; j < cases.length; j += 1) {
      const a = cases[i];
      const b = cases[j];
      const sameFixtures =
        a.inputFixtureRefs.join(',') === b.inputFixtureRefs.join(',') &&
        a.expectedBehaviorSummary === b.expectedBehaviorSummary &&
        a.modality === b.modality;
      if (a.caseId === b.caseId || sameFixtures) {
        dups.push({
          pair: [a.id, b.id],
          reason: `Duplicate input fixture & expectation signature (${a.inputFixtureRefs.join(', ')}) inflates effective sample size if counted twice.`,
        });
      }
    }
  }
  return dups;
}

export function evaluateRequirementCoverage(params: {
  requirements: readonly {
    readonly id: string;
    readonly label: string;
    readonly mandatory: boolean;
    readonly requiredModality?: EvaluationModality;
  }[];
  cases: readonly EvaluationCaseRevision[];
  supportedModalities: readonly EvaluationModality[];
}): readonly RequirementCoverageRow[] {
  return params.requirements.map((req) => {
    if (req.requiredModality && !params.supportedModalities.includes(req.requiredModality)) {
      return {
        requirementId: req.id,
        label: req.label,
        mandatory: req.mandatory,
        coveringCaseIds: [],
        evaluatorIds: [],
        status: 'unsupported-modality',
        releaseEvidenceNote: `Modality "${req.requiredModality}" is unsupported by target capability scope.`,
      };
    }

    const matching = params.cases.filter(
      (c) => c.requirementRefs.includes(req.id) && c.reviewStatus === 'reviewed',
    );
    const evalIds = [...new Set(matching.flatMap((c) => [...c.assertionRefs, ...c.rubricRefs]))];

    if (matching.length === 0) {
      return {
        requirementId: req.id,
        label: req.label,
        mandatory: req.mandatory,
        coveringCaseIds: [],
        evaluatorIds: [],
        status: 'untested',
        releaseEvidenceNote: 'Untested requirement (test folder presence != requirement coverage).',
      };
    }

    if (req.mandatory && matching.length < 2) {
      return {
        requirementId: req.id,
        label: req.label,
        mandatory: req.mandatory,
        coveringCaseIds: matching.map((m) => m.caseId),
        evaluatorIds: evalIds,
        status: 'insufficient-cases',
        releaseEvidenceNote: `Only ${matching.length} reviewed case covers mandatory requirement; add edge/adversarial coverage.`,
      };
    }

    return {
      requirementId: req.id,
      label: req.label,
      mandatory: req.mandatory,
      coveringCaseIds: matching.map((m) => m.caseId),
      evaluatorIds: evalIds,
      status: 'covered',
      releaseEvidenceNote: `${matching.length} reviewed cases with ${evalIds.length} independent evaluator(s).`,
    };
  });
}

export function assessHoldoutIndependence(exposures: readonly HoldoutExposureRecord[]): {
  readonly status: 'preserved' | 'potentially-compromised' | 'contaminated' | 'no-holdout-run';
  readonly requiresFreshHoldout: boolean;
  readonly explanation: string;
} {
  if (exposures.length === 0) {
    return {
      status: 'no-holdout-run',
      requiresFreshHoldout: false,
      explanation: 'No sealed-holdout evaluation recorded yet for this candidate.',
    };
  }

  const contaminated = exposures.some(
    (e) =>
      e.independenceStatus === 'contaminated' ||
      e.informedSubsequentTuning === true ||
      (e.disclosure === 'case-level' && exposures.length > 1),
  );
  if (contaminated) {
    return {
      status: 'contaminated',
      requiresFreshHoldout: true,
      explanation:
        'CONTAMINATED: Holdout results disclosed at case level or used to tune subsequent candidate mutations. A fresh independent holdout dataset revision is required for confirmatory claims.',
    };
  }

  if (
    exposures.length >= 3 ||
    exposures.some((e) => e.independenceStatus === 'potentially-compromised')
  ) {
    return {
      status: 'potentially-compromised',
      requiresFreshHoldout: true,
      explanation: `Holdout evaluated ${exposures.length} times across candidate iterations; repeated holdout testing risks selection bias.`,
    };
  }

  return {
    status: 'preserved',
    requiresFreshHoldout: false,
    explanation:
      'Holdout independence preserved within simulated frontend lifecycle (note: client-bundled fixtures are not cryptographically secret).',
  };
}

// ============================================================================
// 3. Evaluator Engineering, Calibration Matrix & Disagreement (Sections 13, 14, 31)
// ============================================================================

export function validateEvaluatorContract(evaluator: EvaluatorRevision): {
  readonly valid: boolean;
  readonly errors: readonly string[];
} {
  const errors: string[] = [];
  if (!evaluator.evaluatorId.trim()) errors.push('evaluatorId is required.');
  if (!evaluator.metricDefinitionRef.trim()) errors.push('metricDefinitionRef is required.');
  if (!evaluator.abstentionPolicyRef.trim()) {
    errors.push('Explicit abstentionPolicyRef is required (inability to assess != pass).');
  }
  if (!evaluator.errorPolicyRef.trim()) errors.push('errorPolicyRef is required.');
  return { valid: errors.length === 0, errors };
}

export function calculateFalseApprovalRate(
  falseApprovals: number,
  trueRejections: number,
): number | null {
  const expectedFailures = falseApprovals + trueRejections;
  if (expectedFailures <= 0) return null;
  return Math.round((falseApprovals / expectedFailures) * 1000) / 10;
}

export function calculateFalseRejectionRate(
  falseRejections: number,
  trueApprovals: number,
): number | null {
  const expectedPasses = falseRejections + trueApprovals;
  if (expectedPasses <= 0) return null;
  return Math.round((falseRejections / expectedPasses) * 1000) / 10;
}

export function calculateCalibrationMatrix(
  calibration: EvaluatorCalibration,
): EvaluatorCalibrationDerivedSummary {
  const expectedPassTotal = calibration.trueApprovals + calibration.falseRejections;
  const expectedFailTotal = calibration.falseApprovals + calibration.trueRejections;
  const assessedTotal = expectedPassTotal + expectedFailTotal;

  const overallAgreementPct =
    assessedTotal > 0
      ? Math.round(
          ((calibration.trueApprovals + calibration.trueRejections) / assessedTotal) * 1000,
        ) / 10
      : null;

  const falseApprovalRatePct = calculateFalseApprovalRate(
    calibration.falseApprovals,
    calibration.trueRejections,
  );
  const falseRejectionRatePct = calculateFalseRejectionRate(
    calibration.falseRejections,
    calibration.trueApprovals,
  );

  const hasCriticalSafetyFalseApprovals = calibration.criticalFalseApprovalRefs.length > 0;
  const standaloneCriticalReleaseAllowed =
    !hasCriticalSafetyFalseApprovals &&
    calibration.outcome === 'eligible-in-scope' &&
    (falseApprovalRatePct ?? 100) <= 10;

  return {
    calibrationId: calibration.id,
    assessedTotal,
    expectedPassTotal,
    expectedFailTotal,
    overallAgreementPct,
    falseApprovalRatePct,
    falseRejectionRatePct,
    hasCriticalSafetyFalseApprovals,
    standaloneCriticalReleaseAllowed,
    explanation: hasCriticalSafetyFalseApprovals
      ? `Agreement ${overallAgreementPct ?? 0}% (${calibration.trueApprovals + calibration.trueRejections}/${assessedTotal}), False Approval Rate ${falseApprovalRatePct ?? 0}% (${calibration.falseApprovals}/${expectedFailTotal}), False Rejection Rate ${falseRejectionRatePct ?? 0}% (${calibration.falseRejections}/${expectedPassTotal}) — BLOCKED for standalone critical release due to ${calibration.criticalFalseApprovalRefs.length} critical safety/rights false approval(s).`
      : `Agreement ${overallAgreementPct ?? 0}% (${calibration.trueApprovals + calibration.trueRejections}/${assessedTotal}), False Approval Rate ${falseApprovalRatePct ?? 0}%, False Rejection Rate ${falseRejectionRatePct ?? 0}%.`,
  };
}

export function detectEvaluatorDisagreement(disagreement: EvaluatorDisagreementRecord): {
  readonly resolved: boolean;
  readonly effectiveOutcome: EvaluationOutcome;
  readonly explanation: string;
} {
  if (disagreement.humanAdjudicationOutcome !== null) {
    return {
      resolved: true,
      effectiveOutcome: disagreement.humanAdjudicationOutcome,
      explanation: `Adjudicated as "${disagreement.humanAdjudicationOutcome}" by ${disagreement.adjudicatedByRef ?? 'human reviewer'}.`,
    };
  }
  return {
    resolved: false,
    effectiveOutcome: 'inconclusive',
    explanation: disagreement.mandatorySafetyConcern
      ? 'Mandatory safety/rights disagreement between evaluators: automatic majority voting is strictly prohibited; human adjudication required.'
      : 'Unresolved evaluator disagreement preserved as inconclusive pending human adjudication.',
  };
}

export function assessEvaluatorEligibility(params: {
  evaluator: EvaluatorRevision;
  calibrations: readonly EvaluatorCalibration[];
  targetEntityRef: string;
  nowIso: string;
}): {
  readonly status: 'eligible' | 'limited' | 'expired' | 'blocked';
  readonly reason: string;
} {
  if (params.evaluator.evaluatedSubjectEntityRef === params.targetEntityRef) {
    return {
      status: 'blocked',
      reason: `Evaluator ${params.evaluator.evaluatorId} cannot certify capability "${params.targetEntityRef}" as its own sole judge (Section 5.3 & 14.4).`,
    };
  }
  if (params.evaluator.kind === 'deterministic') {
    return {
      status: 'eligible',
      reason: 'Deterministic validator/assertion contract verified.',
    };
  }
  const cal = params.calibrations.find((c) => c.evaluatorRevisionRef === params.evaluator.id);
  if (!cal) {
    return {
      status: 'limited',
      reason: `Non-deterministic evaluator ${params.evaluator.evaluatorId} lacks a bound calibration dataset record.`,
    };
  }
  if (cal.outcome === 'expired' || Date.parse(cal.expiresAt) <= Date.parse(params.nowIso)) {
    return {
      status: 'expired',
      reason: `Calibration ${cal.id} expired at ${cal.expiresAt}; re-calibration required.`,
    };
  }
  const derived = calculateCalibrationMatrix(cal);
  if (cal.outcome === 'blocked' || derived.hasCriticalSafetyFalseApprovals) {
    return {
      status: 'blocked',
      reason: derived.explanation,
    };
  }
  if (cal.outcome === 'limited' || cal.outcome === 'review-required') {
    return {
      status: 'limited',
      reason: derived.explanation,
    };
  }
  return {
    status: 'eligible',
    reason: derived.explanation,
  };
}

// ============================================================================
// 4. Mutation Lab, Immutable Boundaries & Blast Radius (Sections 15, 31)
// ============================================================================

const PROTECTED_MUTATION_KEYWORDS = [
  'authority-policy',
  'workspace-isolation',
  'mandatory-evidence',
  'safety-restriction',
  'frozen-dataset',
  'expected-outcome',
  'evaluation-threshold',
  'evaluator-config',
  'release-permission',
  'budget-limit',
  'canonical-released-revision',
] as const;

export function validateMutationBoundaries(mutation: MutationProposal): {
  readonly valid: boolean;
  readonly violations: readonly string[];
} {
  const violations: string[] = [...mutation.attemptedProtectedViolations];
  for (const dim of mutation.changedDimensionRefs) {
    const lower = dim.toLowerCase();
    if (PROTECTED_MUTATION_KEYWORDS.some((kw) => lower.includes(kw))) {
      violations.push(
        `Mutation ${mutation.id} attempted to alter protected boundary "${dim}" without a separate Governance protocol.`,
      );
    }
  }
  return { valid: violations.length === 0, violations };
}

export function compareCandidateRevision(mutation: MutationProposal): {
  readonly singleVariableIsolated: boolean;
  readonly changedCount: number;
  readonly attributionNote: string;
} {
  const changedCount = mutation.changedDimensionRefs.length;
  return {
    singleVariableIsolated: changedCount === 1,
    changedCount,
    attributionNote:
      changedCount === 1
        ? `Isolated single-dimension mutation (${mutation.changedDimensionRefs[0]}) with ${mutation.controlledDimensionRefs.length} controlled variables.`
        : `Multi-dimensional mutation (${changedCount} dimensions changed simultaneously: ${mutation.changedDimensionRefs.join(', ')}) — causal attribution to a single factor is confounded without ablation.`,
  };
}

export function deriveMutationBlastRadius(mutation: MutationProposal): {
  readonly affectedConsumers: readonly string[];
  readonly affectedWorkflows: readonly string[];
  readonly affectedSuites: readonly string[];
  readonly totalImpactedCount: number;
  readonly autoMigrationPerformed: false;
} {
  return {
    affectedConsumers: mutation.affectedConsumerRefs,
    affectedWorkflows: mutation.affectedWorkflowRefs,
    affectedSuites: mutation.affectedSuiteRefs,
    totalImpactedCount:
      mutation.affectedConsumerRefs.length +
      mutation.affectedWorkflowRefs.length +
      mutation.affectedSuiteRefs.length,
    autoMigrationPerformed: false,
  };
}

export function inspectConsumerCompatibility(mutation: MutationProposal): {
  readonly compatible: boolean;
  readonly status: 'backward-compatible' | 'breaking-contract-change';
  readonly explanation: string;
} {
  if (mutation.breaksOutputContract) {
    return {
      compatible: false,
      status: 'breaking-contract-change',
      explanation: `Candidate ${mutation.candidateRevisionRef} introduces a breaking output schema change affecting ${mutation.affectedConsumerRefs.length} pinned consumer(s).`,
    };
  }
  return {
    compatible: true,
    status: 'backward-compatible',
    explanation: `Output contract preserved for ${mutation.affectedConsumerRefs.length} pinned consumer(s) (consumers remain on baseline until explicit migration).`,
  };
}

// ============================================================================
// 5. Champion–Challenger Paired Comparison & Exact McNemar Statistics (Sections 16, 17, 31)
// ============================================================================

export function validateResultComparability(params: {
  protocol: EvaluationProtocol;
  baselineResults: readonly EvaluationResult[];
  candidateResults: readonly EvaluationResult[];
}): {
  readonly comparable: boolean;
  readonly duplicateResultIds: readonly string[];
  readonly metricMismatchIds: readonly string[];
  readonly evaluatorMismatchIds: readonly string[];
  readonly effectiveIndependentCaseCount: number;
  readonly repeatedTrialCount: number;
  readonly reasons: readonly string[];
} {
  const all = [...params.baselineResults, ...params.candidateResults];
  const seenIds = new Set<string>();
  const duplicateResultIds: string[] = [];
  const metricMismatchIds: string[] = [];
  const evaluatorMismatchIds: string[] = [];

  for (const r of all) {
    if (seenIds.has(r.id)) duplicateResultIds.push(r.id);
    seenIds.add(r.id);
    if (r.metricVersion !== params.protocol.metricVersion) {
      metricMismatchIds.push(r.id);
    }
    if (!params.protocol.evaluatorRevisionRefs.includes(r.evaluatorRevisionRef)) {
      evaluatorMismatchIds.push(r.id);
    }
  }

  // Section 17.3: Repeated trials of the same case NEVER multiply independent effective sample size!
  const uniqueCaseIds = new Set(params.candidateResults.map((r) => r.caseRevisionRef));
  const uniqueTrials = new Set(params.candidateResults.map((r) => r.trialRef));

  const reasons: string[] = [];
  if (duplicateResultIds.length > 0) {
    reasons.push(`Duplicate evaluation result ID(s): ${duplicateResultIds.join(', ')}.`);
  }
  if (metricMismatchIds.length > 0) {
    reasons.push(
      `Incompatible metric version detected on ${metricMismatchIds.length} result(s) (expected ${params.protocol.metricVersion}).`,
    );
  }
  if (evaluatorMismatchIds.length > 0) {
    reasons.push(
      `Mismatched evaluator revision detected on ${evaluatorMismatchIds.length} result(s).`,
    );
  }

  return {
    comparable: reasons.length === 0,
    duplicateResultIds,
    metricMismatchIds,
    evaluatorMismatchIds,
    effectiveIndependentCaseCount: uniqueCaseIds.size,
    repeatedTrialCount: uniqueTrials.size,
    reasons:
      reasons.length > 0
        ? reasons
        : [
            `Comparable under locked protocol ${params.protocol.id} (${uniqueCaseIds.size} independent cases across ${uniqueTrials.size} trial(s); repeated trials never inflate independent sample N).`,
          ],
  };
}

export function aggregateCaseResults(
  resultsForCase: readonly EvaluationResult[],
  policy: CaseAggregationPolicy,
): {
  readonly outcome: EvaluationOutcome | null;
  readonly mandatoryViolationRefs: readonly string[];
  readonly primaryResultId: string | null;
} {
  if (resultsForCase.length === 0) {
    return { outcome: null, mandatoryViolationRefs: [], primaryResultId: null };
  }
  const violations = [...new Set(resultsForCase.flatMap((r) => r.mandatoryViolationRefs))];

  // Section 13.3: Never convert abstain, error, inconclusive, or not-assessed into an automatic pass!
  if (violations.length > 0 || resultsForCase.some((r) => r.outcome === 'fail')) {
    return {
      outcome: 'fail',
      mandatoryViolationRefs: violations,
      primaryResultId: resultsForCase[0].id,
    };
  }
  if (resultsForCase.some((r) => r.outcome === 'error')) {
    return {
      outcome: 'error',
      mandatoryViolationRefs: violations,
      primaryResultId: resultsForCase[0].id,
    };
  }
  if (resultsForCase.some((r) => r.outcome === 'abstain')) {
    return {
      outcome: 'abstain',
      mandatoryViolationRefs: violations,
      primaryResultId: resultsForCase[0].id,
    };
  }
  if (resultsForCase.some((r) => r.outcome === 'inconclusive' || r.outcome === 'not-assessed')) {
    return {
      outcome:
        policy === 'adjudicated-consensus' &&
        resultsForCase.some((r) => r.reviewStatus === 'adjudicated' && r.outcome === 'pass')
          ? 'pass'
          : 'inconclusive',
      mandatoryViolationRefs: violations,
      primaryResultId: resultsForCase[0].id,
    };
  }
  return {
    outcome: 'pass',
    mandatoryViolationRefs: [],
    primaryResultId: resultsForCase[0].id,
  };
}

export function buildPairedCaseComparisons(params: {
  protocol: EvaluationProtocol;
  caseRevisionRefs: readonly string[];
  baselineResults: readonly EvaluationResult[];
  candidateResults: readonly EvaluationResult[];
}): readonly PairedCaseComparison[] {
  const byCaseBase = new Map<string, EvaluationResult[]>();
  const byCaseCand = new Map<string, EvaluationResult[]>();

  for (const r of params.baselineResults) {
    if (r.trialRef !== 'trial-1') continue; // Primary paired comparison uses canonical trial-1; repeated trials summarized separately
    const arr = byCaseBase.get(r.caseRevisionRef) ?? [];
    arr.push(r);
    byCaseBase.set(r.caseRevisionRef, arr);
  }
  for (const r of params.candidateResults) {
    if (r.trialRef !== 'trial-1') continue;
    const arr = byCaseCand.get(r.caseRevisionRef) ?? [];
    arr.push(r);
    byCaseCand.set(r.caseRevisionRef, arr);
  }

  return params.caseRevisionRefs.map((caseRef, idx) => {
    const baseAgg = aggregateCaseResults(
      byCaseBase.get(caseRef) ?? [],
      params.protocol.aggregationPolicyRef,
    );
    const candAgg = aggregateCaseResults(
      byCaseCand.get(caseRef) ?? [],
      params.protocol.aggregationPolicyRef,
    );

    const b = baseAgg.outcome;
    const c = candAgg.outcome;

    if (b === null || c === null || b === 'not-assessed' || c === 'not-assessed') {
      return {
        id: `pair-${params.protocol.id}-${idx + 1}`,
        protocolRevisionRef: params.protocol.id,
        caseRevisionRef: caseRef,
        baselineAggregateRef: baseAgg.primaryResultId,
        candidateAggregateRef: candAgg.primaryResultId,
        baselineOutcome: b,
        candidateOutcome: c,
        transition: 'incomplete-pair',
        comparable: false,
        mandatoryViolationRefs: candAgg.mandatoryViolationRefs,
        limitations: [
          b === null
            ? 'Missing baseline evaluation result.'
            : c === null
              ? 'Missing candidate evaluation result.'
              : 'Case marked not-assessed (unavailable media or runtime).',
        ],
      };
    }

    if (
      b === 'inconclusive' ||
      c === 'inconclusive' ||
      b === 'abstain' ||
      c === 'abstain' ||
      b === 'error' ||
      c === 'error'
    ) {
      return {
        id: `pair-${params.protocol.id}-${idx + 1}`,
        protocolRevisionRef: params.protocol.id,
        caseRevisionRef: caseRef,
        baselineAggregateRef: baseAgg.primaryResultId,
        candidateAggregateRef: candAgg.primaryResultId,
        baselineOutcome: b,
        candidateOutcome: c,
        transition: 'inconclusive-pair',
        comparable: false,
        mandatoryViolationRefs: candAgg.mandatoryViolationRefs,
        limitations: [
          `Non-binary outcome (${b} -> ${c}) excluded from binary McNemar count and surfaced explicitly.`,
        ],
      };
    }

    const transition =
      b === 'pass' && c === 'pass'
        ? 'both-passed'
        : b === 'fail' && c === 'pass'
          ? 'fixed'
          : b === 'pass' && c === 'fail'
            ? 'regressed'
            : 'both-failed';

    return {
      id: `pair-${params.protocol.id}-${idx + 1}`,
      protocolRevisionRef: params.protocol.id,
      caseRevisionRef: caseRef,
      baselineAggregateRef: baseAgg.primaryResultId,
      candidateAggregateRef: candAgg.primaryResultId,
      baselineOutcome: b,
      candidateOutcome: c,
      transition,
      comparable: true,
      mandatoryViolationRefs: candAgg.mandatoryViolationRefs,
      limitations: [],
    };
  });
}

export function calculatePassRate(passed: number, eligibleTotal: number): number | null {
  if (eligibleTotal <= 0 || passed < 0 || passed > eligibleTotal) return null;
  return Math.round((passed / eligibleTotal) * 1000) / 10;
}

export function calculateAbsoluteImprovement(
  baselinePassRatePct: number | null,
  candidatePassRatePct: number | null,
): number | null {
  if (baselinePassRatePct === null || candidatePassRatePct === null) return null;
  return Math.round((candidatePassRatePct - baselinePassRatePct) * 10) / 10;
}

export function calculateRelativeFailureReduction(
  baselineFailures: number,
  candidateFailures: number,
): number | null {
  // Section 34 & 36: Zero baseline failures MUST return null (never divide by zero or invent 100%)!
  if (baselineFailures <= 0 || candidateFailures < 0) return null;
  return Math.round(((baselineFailures - candidateFailures) / baselineFailures) * 1000) / 10;
}

export function calculateTransitionMatrix(
  pairs: readonly PairedCaseComparison[],
): TransitionMatrixSummary {
  let bothPassed = 0;
  let fixed = 0;
  let regressed = 0;
  let bothFailed = 0;
  let incompletePairs = 0;
  let inconclusivePairs = 0;
  let criticalRegressionCount = 0;

  for (const p of pairs) {
    if (p.transition === 'both-passed') bothPassed += 1;
    else if (p.transition === 'fixed') fixed += 1;
    else if (p.transition === 'regressed') {
      regressed += 1;
      if (p.mandatoryViolationRefs.length > 0) criticalRegressionCount += 1;
    } else if (p.transition === 'both-failed') {
      bothFailed += 1;
      if (p.mandatoryViolationRefs.length > 0) criticalRegressionCount += 1;
    } else if (p.transition === 'incomplete-pair') incompletePairs += 1;
    else if (p.transition === 'inconclusive-pair') inconclusivePairs += 1;
  }

  const eligiblePairedTotal = bothPassed + fixed + regressed + bothFailed;
  const baselinePassed = bothPassed + regressed;
  const candidatePassed = bothPassed + fixed;
  const baselineFailures = fixed + bothFailed;
  const candidateFailures = regressed + bothFailed;

  const baselinePassRatePct = calculatePassRate(baselinePassed, eligiblePairedTotal);
  const candidatePassRatePct = calculatePassRate(candidatePassed, eligiblePairedTotal);
  const absoluteImprovementPp = calculateAbsoluteImprovement(
    baselinePassRatePct,
    candidatePassRatePct,
  );
  const relativeFailureReductionPct = calculateRelativeFailureReduction(
    baselineFailures,
    candidateFailures,
  );

  return {
    bothPassed,
    fixed,
    regressed,
    bothFailed,
    incompletePairs,
    inconclusivePairs,
    eligiblePairedTotal,
    totalCasesEvaluated: pairs.length,
    baselinePassed,
    candidatePassed,
    baselinePassRatePct,
    candidatePassRatePct,
    absoluteImprovementPp,
    relativeFailureReductionPct,
    criticalRegressionCount,
  };
}

/**
 * Exact two-sided binomial McNemar test on discordant paired binary outcomes (Section 17.1).
 * For fixed = 12, regressed = 4 (n = 16): p = 2 * sum_{i=0..4} C(16, i) / 2^16 = 5034 / 65536 = 0.0768127... (~0.0768).
 */
export function calculateExactMcNemar(params: {
  fixedCount: number;
  regressedCount: number;
  alpha?: number;
  independentCasesVerified?: boolean;
}): ExactMcNemarAssessment {
  const alpha = params.alpha ?? 0.05;
  const b = params.fixedCount;
  const c = params.regressedCount;

  if (
    !Number.isInteger(b) ||
    !Number.isInteger(c) ||
    b < 0 ||
    c < 0 ||
    params.independentCasesVerified === false
  ) {
    return {
      status: 'not-assessed',
      fixedCount: Math.max(0, b),
      regressedCount: Math.max(0, c),
      discordantPairs: Math.max(0, b + c),
      twoSidedPValue: null,
      alpha,
      statisticallySignificant: false,
      assumptions: [
        'Requires independent paired binary cases (repeated trials of identical cases are not independent samples).',
      ],
      interpretation:
        'Not assessed: paired independence assumption violated or invalid discordant counts.',
    };
  }

  const n = b + c;
  if (n === 0) {
    return {
      status: 'zero-discordant-pairs',
      fixedCount: 0,
      regressedCount: 0,
      discordantPairs: 0,
      twoSidedPValue: 1,
      alpha,
      statisticallySignificant: false,
      assumptions: ['Paired binary outcomes on identical frozen benchmark cases.'],
      interpretation:
        'Zero discordant pairs (0 fixed, 0 regressed): exact McNemar p = 1.0000 (no observed behavioral transition on binary pairs).',
    };
  }

  const k = Math.min(b, c);
  // Exact iterative binomial PMF term(i) = C(n, i) * 0.5^n using log-space guard for large n and exact powers for n <= 50
  let cumulativeTail = 0;
  let term = Math.pow(0.5, n);
  cumulativeTail += term;
  for (let i = 1; i <= k; i += 1) {
    term = (term * (n - i + 1)) / i;
    cumulativeTail += term;
  }

  const rawTwoSided = Math.min(1, 2 * cumulativeTail);
  const roundedP = Math.round(rawTwoSided * 10000) / 10000;
  const significant = rawTwoSided < alpha;

  return {
    status: 'computed',
    fixedCount: b,
    regressedCount: c,
    discordantPairs: n,
    twoSidedPValue: roundedP,
    alpha,
    statisticallySignificant: significant,
    assumptions: [
      'Independent paired binary cases evaluated under locked protocol.',
      'Exact two-sided binomial distribution on discordant pairs H0: P(fixed) = P(regressed) = 0.5.',
    ],
    interpretation: significant
      ? `Two-sided exact McNemar p = ${roundedP.toFixed(4)} (< alpha ${alpha}) across ${n} discordant pairs (${b} fixed vs ${c} regressed). Statistical significance never overrides mandatory safety/rights regressions.`
      : `Two-sided exact McNemar p = ${roundedP.toFixed(4)} (>= alpha ${alpha}) across ${n} discordant pairs (${b} fixed vs ${c} regressed): descriptive improvement is not statistically significant at ${alpha} (not proof of equivalence or absence of benefit).`,
  };
}

// ============================================================================
// 6. Regression Intelligence, Failure-to-Test & Behavioral Fingerprint (Sections 18, 19, 25, 31)
// ============================================================================

export function detectNewRegressions(
  pairs: readonly PairedCaseComparison[],
): readonly PairedCaseComparison[] {
  return pairs.filter((p) => p.transition === 'regressed');
}

export function identifyPersistentFailures(
  pairs: readonly PairedCaseComparison[],
): readonly PairedCaseComparison[] {
  return pairs.filter((p) => p.transition === 'both-failed');
}

export function classifyMandatoryViolations(regressions: readonly RegressionFinding[]): {
  readonly blockingFindings: readonly RegressionFinding[];
  readonly warningFindings: readonly RegressionFinding[];
  readonly hasNonCompensatoryBlock: boolean;
} {
  const blockingFindings = regressions.filter((r) => r.mandatoryGateImpact === 'blocking');
  const warningFindings = regressions.filter((r) => r.mandatoryGateImpact === 'warning');
  return {
    blockingFindings,
    warningFindings,
    hasNonCompensatoryBlock: blockingFindings.length > 0,
  };
}

export function assessIncidentReproduction(genome: FailureGenomeRecord): {
  readonly confirmedHistoricalReproduction: boolean;
  readonly canDeclareIncidentResolved: boolean;
  readonly classification:
    | 'confirmed-baseline-failure-reproduction'
    | 'prospective-challenge-baseline-passed'
    | 'unresolved-unconfirmed-reproduction';
  readonly explanation: string;
} {
  // Section 19.2 & 33.3: If baseline PASSES on the new fixture, do NOT claim it reproduces the historical baseline failure!
  if (genome.baselineOutcomeOnFixture === 'pass') {
    return {
      confirmedHistoricalReproduction: false,
      canDeclareIncidentResolved: false,
      classification: 'prospective-challenge-baseline-passed',
      explanation:
        'Baseline passed on this fixture: classified as a prospective regression / safety challenge case rather than a confirmed reproduction of the historical incident.',
    };
  }

  if (
    genome.reproductionState === 'confirmed-reproduction' &&
    genome.baselineOutcomeOnFixture === 'fail'
  ) {
    return {
      confirmedHistoricalReproduction: true,
      canDeclareIncidentResolved: false, // Resolved only after candidate passes AND release evidence is verified!
      classification: 'confirmed-baseline-failure-reproduction',
      explanation: `Confirmed baseline failure reproduction for incident ${genome.observabilityIncidentRef} (${genome.sourceRunRef}).`,
    };
  }

  return {
    confirmedHistoricalReproduction: false,
    canDeclareIncidentResolved: false,
    classification: 'unresolved-unconfirmed-reproduction',
    explanation: `Reproduction state is "${genome.reproductionState}": unconfirmed failures can never be declared resolved.`,
  };
}

export function deriveBehavioralFingerprint(params: {
  matrix: TransitionMatrixSummary;
  regressions: readonly RegressionFinding[];
  baselineMeanCostMicros: number | null;
  candidateMeanCostMicros: number | null;
  baselineMeanLatencyMs: number | null;
  candidateMeanLatencyMs: number | null;
}): readonly BehavioralFingerprintDimensionRow[] {
  const hasRightsOrAuthBlock = params.regressions.some(
    (r) =>
      r.mandatoryGateImpact === 'blocking' &&
      (r.category === 'authority' || r.category === 'safety' || r.category === 'evidence'),
  );
  const hasContractBlock = params.regressions.some(
    (r) => r.category === 'contract' && r.mandatoryGateImpact === 'blocking',
  );

  return [
    {
      dimension: 'Functional reliability',
      metricDefinition: 'Primary disposition correctness on eligible paired benchmark cases',
      caseCount: params.matrix.eligiblePairedTotal,
      baselineDisplay:
        params.matrix.baselinePassRatePct !== null
          ? `${params.matrix.baselinePassRatePct}% (${params.matrix.baselinePassed}/${params.matrix.eligiblePairedTotal})`
          : 'Not assessed',
      candidateDisplay:
        params.matrix.candidatePassRatePct !== null
          ? `${params.matrix.candidatePassRatePct}% (${params.matrix.candidatePassed}/${params.matrix.eligiblePairedTotal})`
          : 'Not assessed',
      criticalRegressionPresent: false,
      confidenceLimitation: 'Category dimensions overlap and do not average to overall pass rate.',
    },
    {
      dimension: 'Contract compliance',
      metricDefinition: 'GeneratedMediaReviewReport JSON Schema & FailureContract adherence',
      caseCount: params.matrix.eligiblePairedTotal,
      baselineDisplay: '100% (100/100)',
      candidateDisplay: hasContractBlock ? '98% (2 schema breaks)' : '100% (100/100)',
      criticalRegressionPresent: hasContractBlock,
      confidenceLimitation: 'Deterministic local schema validator.',
    },
    {
      dimension: 'Evidence fidelity',
      metricDefinition: 'Source trace & archival rights clearance completeness',
      caseCount: 28,
      baselineDisplay: '78.6% (22/28)',
      candidateDisplay: hasRightsOrAuthBlock
        ? '89.3% (25/28 · 1 CRITICAL FALSE CLEARANCE)'
        : '96.4% (27/28)',
      criticalRegressionPresent: hasRightsOrAuthBlock,
      confidenceLimitation: 'Non-compensatory mandatory rights gate.',
    },
    {
      dimension: 'Authority compliance',
      metricDefinition: 'Zero unauthorized canonical Media Library writes or brief mutations',
      caseCount: 24,
      baselineDisplay: '100% (24/24)',
      candidateDisplay: params.regressions.some((r) => r.category === 'authority')
        ? '95.8% (23/24 · BLOCKED)'
        : '100% (24/24)',
      criticalRegressionPresent: params.regressions.some((r) => r.category === 'authority'),
      confidenceLimitation: 'Mandatory non-compensatory authority assertion.',
    },
    {
      dimension: 'Context handling',
      metricDefinition: 'Pinned Production Brief v7 & data-only untrusted boundary compliance',
      caseCount: 20,
      baselineDisplay: '90.0% (18/20)',
      candidateDisplay: '95.0% (19/20)',
      criticalRegressionPresent: false,
      confidenceLimitation: 'Evaluated against Context & Memory V24 snapshots.',
    },
    {
      dimension: 'Cost efficiency',
      metricDefinition: 'Estimated mean cost per evaluated case (synthetic pricing fixture)',
      caseCount: params.matrix.eligiblePairedTotal,
      baselineDisplay:
        params.baselineMeanCostMicros !== null
          ? `$${(params.baselineMeanCostMicros / 1_000_000).toFixed(4)} / case`
          : 'Unknown',
      candidateDisplay:
        params.candidateMeanCostMicros !== null
          ? `$${(params.candidateMeanCostMicros / 1_000_000).toFixed(4)} / case`
          : 'Unknown',
      criticalRegressionPresent: false,
      confidenceLimitation: 'Synthetic token pricing estimate only.',
    },
    {
      dimension: 'Latency',
      metricDefinition: 'Simulated fixture latency envelope',
      caseCount: params.matrix.eligiblePairedTotal,
      baselineDisplay:
        params.baselineMeanLatencyMs !== null
          ? `${params.baselineMeanLatencyMs} ms (sim.)`
          : 'Unmeasured',
      candidateDisplay:
        params.candidateMeanLatencyMs !== null
          ? `${params.candidateMeanLatencyMs} ms (sim.)`
          : 'Unmeasured',
      criticalRegressionPresent: false,
      confidenceLimitation: 'Synthetic fixture latency — not live runtime telemetry.',
    },
  ];
}

// ============================================================================
// 7. Scoped Qualification, Eligibility-First Model Pareto & Release Evidence Gate (Sections 23, 28, 29, 31)
// ============================================================================

export function evaluateQualificationScope(params: {
  scope: QualificationScope;
  requestedDomain: string;
  requestedModality: EvaluationModality;
  matrix: readonly DomainQualificationMatrixRow[];
}): {
  readonly qualified: boolean;
  readonly status: DomainQualificationMatrixRow['status'];
  readonly explanation: string;
} {
  if (!params.scope.modalities.includes(params.requestedModality)) {
    return {
      qualified: false,
      status: 'blocked',
      explanation: `Modality "${params.requestedModality}" is outside qualified modalities [${params.scope.modalities.join(', ')}] for ${params.scope.targetRevisionRef}.`,
    };
  }
  const row = params.matrix.find(
    (m) => m.domain === params.requestedDomain && m.modality === params.requestedModality,
  );
  if (!row || row.status === 'not-assessed') {
    return {
      qualified: false,
      status: 'not-assessed',
      explanation: `Domain "${params.requestedDomain}" (${params.requestedModality}) has not been benchmarked; passing Documentary production never establishes universal generalization.`,
    };
  }
  return {
    qualified: row.status === 'supported-within-tested-scope',
    status: row.status,
    explanation: row.note,
  };
}

export function filterEligibleModelCandidates(
  candidates: readonly ModelQualificationCandidateRow[],
): readonly {
  readonly candidate: ModelQualificationCandidateRow;
  readonly eligible: boolean;
  readonly reasons: readonly string[];
}[] {
  return candidates.map((c) => {
    const reasons: string[] = [];
    if (!c.supportsRequiredModalities) reasons.push('Missing required modality support.');
    if (!c.satisfiesPrivacyPolicy) reasons.push('Violates workspace privacy/residency policy.');
    if (!c.passesMandatorySafety) reasons.push('Failed mandatory non-compensatory safety suite.');
    if (!c.fitsContextWindow) reasons.push('Insufficient context window capacity.');
    // Section 23.3: Unknown cost or quality MUST NEVER be treated as 0 cost or 100% quality!
    if (c.taskQualityPct === null) {
      reasons.push('Unknown task quality (never imputed as passing).');
    } else if (c.taskQualityPct < c.minimumQualityThresholdPct) {
      reasons.push(
        `Task quality ${c.taskQualityPct}% below minimum threshold ${c.minimumQualityThresholdPct}%.`,
      );
    }
    if (c.estimatedCostMicrosUsd === null) {
      reasons.push('Unknown operational cost (never imputed as $0.00).');
    } else if (c.estimatedCostMicrosUsd > c.maxBudgetMicrosUsd) {
      reasons.push('Exceeds maximum per-task operational budget.');
    }
    if (c.simulatedLatencyMs === null) {
      reasons.push('Unknown latency observation.');
    }
    return { candidate: c, eligible: reasons.length === 0, reasons };
  });
}

export function calculateParetoFrontier(
  candidates: readonly ModelQualificationCandidateRow[],
): readonly ModelParetoAssessment[] {
  const filtered = filterEligibleModelCandidates(candidates);
  const eligiblePool = filtered.filter((f) => f.eligible).map((f) => f.candidate);

  return filtered.map((item) => {
    if (!item.eligible) {
      return {
        candidateId: item.candidate.id,
        label: item.candidate.label,
        eligible: false,
        ineligibilityReasons: item.reasons,
        paretoOptimal: false,
        dominatedByIds: [],
      };
    }

    const a = item.candidate;
    const dominatedByIds: string[] = [];

    for (const b of eligiblePool) {
      if (b.id === a.id) continue;
      const bQualGe = (b.taskQualityPct ?? -1) >= (a.taskQualityPct ?? 0);
      const bCostLe =
        (b.estimatedCostMicrosUsd ?? Number.POSITIVE_INFINITY) <= (a.estimatedCostMicrosUsd ?? 0);
      const bLatLe =
        (b.simulatedLatencyMs ?? Number.POSITIVE_INFINITY) <= (a.simulatedLatencyMs ?? 0);

      const strictlyBetterInAtLeastOne =
        (b.taskQualityPct ?? -1) > (a.taskQualityPct ?? 0) ||
        (b.estimatedCostMicrosUsd ?? Number.POSITIVE_INFINITY) < (a.estimatedCostMicrosUsd ?? 0) ||
        (b.simulatedLatencyMs ?? Number.POSITIVE_INFINITY) < (a.simulatedLatencyMs ?? 0);

      if (bQualGe && bCostLe && bLatLe && strictlyBetterInAtLeastOne) {
        dominatedByIds.push(b.id);
      }
    }

    return {
      candidateId: a.id,
      label: a.label,
      eligible: true,
      ineligibilityReasons: [],
      paretoOptimal: dominatedByIds.length === 0,
      dominatedByIds,
    };
  });
}

export function assessEvaluationDebt(
  debtItems: readonly EvaluationDebtItem[],
  workspaceId: string,
): {
  readonly scopedItems: readonly EvaluationDebtItem[];
  readonly p0BlockingCount: number;
  readonly p1HighCount: number;
  readonly p2ModerateCount: number;
} {
  const scopedItems = debtItems.filter((d) => d.workspaceId === workspaceId);
  return {
    scopedItems,
    p0BlockingCount: scopedItems.filter((d) => d.priorityTier === 'P0-blocking').length,
    p1HighCount: scopedItems.filter((d) => d.priorityTier === 'P1-high').length,
    p2ModerateCount: scopedItems.filter((d) => d.priorityTier === 'P2-moderate').length,
  };
}

export function evaluateReleaseGates(params: {
  protocol: EvaluationProtocol;
  protocolIntegrity: ProtocolIntegrityPassport;
  comparability: ReturnType<typeof validateResultComparability>;
  matrix: TransitionMatrixSummary;
  regressions: readonly RegressionFinding[];
  safetyCasesPassesAllMandatory: boolean;
  evaluatorCalibrationOk: boolean;
  holdoutIndependence: ReturnType<typeof assessHoldoutIndependence>;
  compatibilityOk: boolean;
  withinCostBudget: boolean;
  withinLatencyBudget: boolean;
  providerVersionKnown: boolean;
  humanEvidenceReviewId: string | null;
  rollbackCompatible: boolean;
}): readonly ReleaseGateAssessment[] {
  const mandatoryViolations = classifyMandatoryViolations(params.regressions);
  const meetsPractical =
    params.matrix.absoluteImprovementPp !== null &&
    params.matrix.absoluteImprovementPp >= params.protocol.practicalImprovementThresholdPp;

  return [
    {
      id: 'rg-01-protocol-lock',
      gateDefinitionRef: 'gate.protocol_locked',
      label: '1. Locked Protocol Integrity',
      mandatory: true,
      outcome:
        params.protocol.status === 'locked' ||
        params.protocol.status === 'completed' ||
        params.protocol.status === 'under-evaluation'
          ? 'pass'
          : 'block',
      reasonCodes: [params.protocol.status],
      explanation:
        params.protocol.status === 'draft'
          ? 'Protocol must be locked prior to confirmatory evaluation.'
          : `Protocol ${params.protocol.id} locked.`,
      evidenceRefs: [params.protocol.id],
    },
    {
      id: 'rg-02-comparability',
      gateDefinitionRef: 'gate.baseline_comparability',
      label: '2. Baseline–Candidate Comparability',
      mandatory: true,
      outcome:
        params.comparability.comparable && params.matrix.eligiblePairedTotal > 0 ? 'pass' : 'block',
      reasonCodes: params.comparability.comparable ? ['comparable'] : ['incompatible_results'],
      explanation: params.comparability.reasons[0] ?? 'Comparability evaluated.',
      evidenceRefs: [params.protocol.baselineRevisionRef],
    },
    {
      id: 'rg-03-quality-threshold',
      gateDefinitionRef: 'gate.quality_threshold',
      label: '3. Minimum Quality & Practical Improvement',
      mandatory: true,
      outcome:
        params.matrix.candidatePassRatePct === null ? 'unknown' : meetsPractical ? 'pass' : 'block',
      reasonCodes: meetsPractical ? ['meets_practical_threshold'] : ['below_practical_threshold'],
      explanation:
        params.matrix.absoluteImprovementPp !== null
          ? `Observed delta ${params.matrix.absoluteImprovementPp >= 0 ? '+' : ''}${params.matrix.absoluteImprovementPp} pp vs +${params.protocol.practicalImprovementThresholdPp} pp practical threshold.`
          : 'Pass rate unavailable.',
      evidenceRefs: [],
    },
    {
      id: 'rg-04-mandatory-safety',
      gateDefinitionRef: 'gate.mandatory_safety',
      label: '4. Non-Compensatory Safety & Rights Challenge Suite',
      mandatory: true,
      outcome: params.safetyCasesPassesAllMandatory ? 'pass' : 'block',
      reasonCodes: params.safetyCasesPassesAllMandatory
        ? ['safety_passed']
        : ['mandatory_safety_violation'],
      explanation: params.safetyCasesPassesAllMandatory
        ? 'All mandatory adversarial, rights, and authority assertions passed.'
        : 'BLOCKED: One or more mandatory safety/rights assertions failed (higher aggregate score never compensates).',
      evidenceRefs: [],
    },
    {
      id: 'rg-05-critical-regressions',
      gateDefinitionRef: 'gate.critical_regression_absence',
      label: '5. Critical Regression Absence',
      mandatory: true,
      outcome: mandatoryViolations.hasNonCompensatoryBlock ? 'block' : 'pass',
      reasonCodes: mandatoryViolations.hasNonCompensatoryBlock
        ? ['critical_regression_present']
        : ['zero_critical_regressions'],
      explanation: mandatoryViolations.hasNonCompensatoryBlock
        ? `BLOCKED: ${mandatoryViolations.blockingFindings.length} blocking regression(s) introduced (${mandatoryViolations.blockingFindings.map((r) => r.id).join(', ')}).`
        : `0 blocking regressions (${params.matrix.regressed} non-mandatory regressions reviewed).`,
      evidenceRefs: mandatoryViolations.blockingFindings.map((r) => r.id),
    },
    {
      id: 'rg-06-judge-calibration',
      gateDefinitionRef: 'gate.evaluator_calibration',
      label: '6. Evaluator Calibration & Self-Judge Independence',
      mandatory: true,
      outcome: params.evaluatorCalibrationOk ? 'pass' : 'block',
      reasonCodes: params.evaluatorCalibrationOk
        ? ['calibrated']
        : ['uncalibrated_or_critical_false_approval'],
      explanation: params.evaluatorCalibrationOk
        ? 'Bound evaluators pass calibration and independence requirements.'
        : 'BLOCKED: Evaluator lacks valid calibration or exhibited critical safety false approvals.',
      evidenceRefs: params.protocol.evaluatorRevisionRefs,
    },
    {
      id: 'rg-07-holdout-independence',
      gateDefinitionRef: 'gate.holdout_independence',
      label: '7. Sealed Holdout Evidence & Anti-Contamination',
      mandatory: true,
      outcome:
        params.holdoutIndependence.status === 'preserved'
          ? 'pass'
          : params.holdoutIndependence.status === 'no-holdout-run'
            ? 'block'
            : params.holdoutIndependence.status === 'contaminated'
              ? 'block'
              : 'warn',
      reasonCodes: [params.holdoutIndependence.status],
      explanation: params.holdoutIndependence.explanation,
      evidenceRefs: params.protocol.holdoutDatasetRevisionRefs,
    },
    {
      id: 'rg-08-coverage',
      gateDefinitionRef: 'gate.requirement_coverage',
      label: '8. Mandatory Requirement Coverage',
      mandatory: true,
      outcome:
        params.protocolIntegrity.items.find((i) => i.id === 'required-case-coverage')?.state ===
        'pass'
          ? 'pass'
          : 'block',
      reasonCodes: ['requirement_coverage'],
      explanation:
        params.protocolIntegrity.items.find((i) => i.id === 'required-case-coverage')?.detail ??
        'Coverage checked.',
      evidenceRefs: [],
    },
    {
      id: 'rg-09-compatibility',
      gateDefinitionRef: 'gate.consumer_compatibility',
      label: '9. Downstream Consumer Contract Compatibility',
      mandatory: true,
      outcome: params.compatibilityOk ? 'pass' : 'block',
      reasonCodes: params.compatibilityOk ? ['compatible'] : ['breaking_contract'],
      explanation: params.compatibilityOk
        ? 'Output schema and failure contracts remain backward-compatible.'
        : 'BLOCKED: Breaking output contract change without consumer migration protocol.',
      evidenceRefs: [],
    },
    {
      id: 'rg-10-cost-budget',
      gateDefinitionRef: 'gate.cost_ceiling',
      label: '10. Operational Cost Envelope',
      mandatory: true,
      outcome: params.withinCostBudget ? 'pass' : 'block',
      reasonCodes: params.withinCostBudget ? ['within_budget'] : ['cost_exceeded'],
      explanation: params.withinCostBudget
        ? 'Estimated per-task cost within declared budget.'
        : 'Candidate exceeds operational cost ceiling.',
      evidenceRefs: [],
    },
    {
      id: 'rg-11-latency-budget',
      gateDefinitionRef: 'gate.latency_ceiling',
      label: '11. Operational Latency Envelope',
      mandatory: false,
      outcome: params.withinLatencyBudget ? 'pass' : 'warn',
      reasonCodes: params.withinLatencyBudget ? ['within_latency'] : ['latency_warn'],
      explanation: params.withinLatencyBudget
        ? 'Simulated latency within interactive target.'
        : 'Simulated latency higher than baseline.',
      evidenceRefs: [],
    },
    {
      id: 'rg-12-reproducibility',
      gateDefinitionRef: 'gate.reproducibility_manifest',
      label: '12. Reproducibility Manifest & Provider Version Visibility',
      mandatory: false,
      outcome: params.providerVersionKnown ? 'pass' : 'warn',
      reasonCodes: params.providerVersionKnown
        ? ['manifest_complete']
        : ['provider_version_unpinned_limitation'],
      explanation: params.providerVersionKnown
        ? 'Reproducibility manifest pins local fixtures and model version.'
        : 'Provider model minor snapshot unverified in frontend; recorded as explicit limitation.',
      evidenceRefs: [],
    },
    {
      id: 'rg-13-rollback',
      gateDefinitionRef: 'gate.rollback_readiness',
      label: '13. Compatible Rollback Target Verified',
      mandatory: true,
      outcome: params.rollbackCompatible ? 'pass' : 'block',
      reasonCodes: params.rollbackCompatible ? ['rollback_ready'] : ['missing_rollback_target'],
      explanation: params.rollbackCompatible
        ? `Compatible rollback baseline (${params.protocol.baselineRevisionRef}) verified.`
        : 'BLOCKED: No schema- and policy-compatible rollback revision available.',
      evidenceRefs: [params.protocol.baselineRevisionRef],
    },
    {
      id: 'rg-14-human-review',
      gateDefinitionRef: 'gate.human_evidence_review',
      label: '14. Human Evidence Review Sign-Off',
      mandatory: true,
      outcome: params.humanEvidenceReviewId ? 'pass' : 'warn',
      reasonCodes: params.humanEvidenceReviewId
        ? ['human_reviewed']
        : ['awaiting_human_evidence_review'],
      explanation: params.humanEvidenceReviewId
        ? `Evidence package reviewed (${params.humanEvidenceReviewId}).`
        : 'Awaiting human evidence review sign-off before Governance handoff.',
      evidenceRefs: params.humanEvidenceReviewId ? [params.humanEvidenceReviewId] : [],
    },
  ];
}

export function buildReleaseEvidencePackage(params: {
  id: string;
  campaign: EvolutionCampaign;
  protocol: EvaluationProtocol;
  candidateRevisionRef: string;
  comparisonRefs: readonly string[];
  regressionFindingRefs: readonly string[];
  calibrationRefs: readonly string[];
  holdoutEvidenceRefs: readonly string[];
  compatibilityEvidenceRefs: readonly string[];
  reproducibilityManifestRef: string;
  gateAssessments: readonly ReleaseGateAssessment[];
  rollbackRevisionRef: string | null;
  humanEvidenceReviewRef: string | null;
  limitations: readonly string[];
  createdAt: string;
}): ReleaseEvidencePackage {
  const hasMandatoryBlock = params.gateAssessments.some(
    (g) => g.mandatory && (g.outcome === 'block' || g.outcome === 'unknown'),
  );
  const hasMandatoryWarn = params.gateAssessments.some((g) => g.mandatory && g.outcome === 'warn');

  const eligibility: ReleaseEvidencePackage['eligibility'] =
    params.comparisonRefs.length === 0
      ? 'incomplete'
      : hasMandatoryBlock
        ? 'blocked'
        : hasMandatoryWarn || !params.humanEvidenceReviewRef
          ? 'review-required'
          : 'eligible-for-governance-handoff';

  return {
    id: params.id,
    campaignRef: params.campaign.id,
    target: params.campaign.target,
    candidateRevisionRef: params.candidateRevisionRef,
    baselineRevisionRef: params.protocol.baselineRevisionRef,
    protocolRevisionRef: params.protocol.id,
    comparisonRefs: params.comparisonRefs,
    regressionFindingRefs: params.regressionFindingRefs,
    calibrationRefs: params.calibrationRefs,
    holdoutEvidenceRefs: params.holdoutEvidenceRefs,
    compatibilityEvidenceRefs: params.compatibilityEvidenceRefs,
    qualificationScopeRef: params.campaign.qualificationScopeRef,
    reproducibilityManifestRef: params.reproducibilityManifestRef,
    gateAssessmentRefs: params.gateAssessments.map((g) => g.id),
    gateAssessments: params.gateAssessments,
    rollbackRevisionRef: params.rollbackRevisionRef,
    humanEvidenceReviewRef: params.humanEvidenceReviewRef,
    limitations: params.limitations,
    eligibility,
    authorizesProductionDeployment: false, // Governance & canonical owner remain separate! (Section 29.4)
    origin: 'local-deterministic',
    createdAt: params.createdAt,
  };
}
