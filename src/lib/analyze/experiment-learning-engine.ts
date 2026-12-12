// Pure TypeScript Creative Experimentation, Quality Guardrails, Adaptive Learning,
// Drift Sentinel, and Cross-Module Action Proposal Gateway Engines (Sections 14, 15, 18, 22).

import type {
  ActionProposal,
  CalculationResult,
  ContentFormat,
  ExperimentDesign,
  ExperimentResult,
  ExperimentValidityStatus,
  ID,
  LearningRecord,
  RevisionRef,
} from './domain.ts';

export function validateExperimentDesign(design: ExperimentDesign): {
  valid: boolean;
  errors: readonly string[];
  warnings: readonly string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!design.hypothesisStatement.trim()) {
    errors.push('ExperimentDesign requires an explicit testable hypothesisStatement.');
  }
  const hasControl = design.variants.some((v) => v.role === 'control');
  const hasTreatment = design.variants.some((v) => v.role === 'treatment');
  if (!hasControl || !hasTreatment) {
    errors.push(
      'ExperimentDesign must define at least one control variant and one treatment variant.',
    );
  }
  if (!design.primaryMetricRef.entityId.trim()) {
    errors.push('ExperimentDesign requires a versioned primaryMetricRef.');
  }
  if (!design.stoppingRule.trim() || design.minimumPerVariantSample <= 0) {
    errors.push('ExperimentDesign requires a stoppingRule and positive minimumPerVariantSample.');
  }
  if (design.guardrails.length === 0) {
    errors.push('ExperimentDesign must include at least one creative/factual quality guardrail.');
  }
  if (
    design.designKind === 'pre-post' ||
    design.designKind === 'descriptive-pilot' ||
    design.designKind === 'matched-observational'
  ) {
    warnings.push(
      `Design kind "${design.designKind}" is non-randomized and cannot establish confirmatory causal proof without randomized replication.`,
    );
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validateExperimentTransition(
  design: ExperimentDesign,
  nextState: ExperimentDesign['lifecycleState'],
): { allowed: boolean; reason?: string } {
  const preflight = validateExperimentDesign(design);
  if (!preflight.valid && nextState !== 'draft') {
    return { allowed: false, reason: preflight.errors[0] };
  }
  if (
    (nextState === 'approved' ||
      nextState === 'running-simulated' ||
      nextState === 'completed-simulated') &&
    !design.approvalRef &&
    nextState !== 'approved'
  ) {
    return {
      allowed: false,
      reason: 'Experiment requires explicit human approval before simulated execution.',
    };
  }
  return { allowed: true };
}

export function evaluateExperimentGuardrails(design: ExperimentDesign): {
  allBlockingPassed: boolean;
  violatedGuardrailIds: readonly ID[];
  findings: readonly string[];
} {
  const violatedGuardrailIds: ID[] = [];
  const findings: string[] = [];

  for (const g of design.guardrails) {
    if (g.violatedInSimulation) {
      violatedGuardrailIds.push(g.id);
      findings.push(
        `${g.blocking ? '[BLOCKING GUARDRAIL]' : '[WARNING GUARDRAIL]'} ${g.ruleDescription}: ${g.violationDetail ?? 'Constraint violated in variant review.'}`,
      );
    }
  }

  const allBlockingPassed = !design.guardrails.some((g) => g.blocking && g.violatedInSimulation);
  return { allBlockingPassed, violatedGuardrailIds, findings };
}

export function calculateSupportedEffectEstimate(design: ExperimentDesign): CalculationResult<{
  controlValue: number;
  treatmentValue: number;
  absoluteDifference: number;
  relativeDifferencePct: number | null;
  unit: string;
}> {
  const control = design.variants.find((v) => v.role === 'control');
  const treatment = design.variants.find((v) => v.role === 'treatment');

  if (
    !control ||
    !treatment ||
    control.primaryMetricValue === undefined ||
    control.primaryMetricValue === null ||
    treatment.primaryMetricValue === undefined ||
    treatment.primaryMetricValue === null
  ) {
    return {
      status: 'insufficient-data',
      reasons: ['Control or treatment primary metric observation is missing.'],
    };
  }

  if ((control.simulatedExposureCount ?? 0) <= 0 || (treatment.simulatedExposureCount ?? 0) <= 0) {
    return {
      status: 'insufficient-data',
      reasons: ['Variant exposure count is zero; effect estimate cannot be computed.'],
    };
  }

  const absDiff = Number((treatment.primaryMetricValue - control.primaryMetricValue).toFixed(2));
  const relDiff =
    control.primaryMetricValue > 0
      ? Number(
          (
            ((treatment.primaryMetricValue - control.primaryMetricValue) /
              control.primaryMetricValue) *
            100
          ).toFixed(1),
        )
      : null;

  return {
    status: 'ok',
    value: {
      controlValue: control.primaryMetricValue,
      treatmentValue: treatment.primaryMetricValue,
      absoluteDifference: absDiff,
      relativeDifferencePct: relDiff,
      unit: design.primaryMetricUnit,
    },
    methodRef: 'analyze.experiment.point-difference@v14',
    evidenceRefs: [design.id],
    limitations: [
      'Aggregate fixture point difference only; p-values and parametric confidence intervals are never fabricated without raw unit-level variance.',
    ],
  };
}

export function evaluateExperimentValidity(design: ExperimentDesign): {
  validity: ExperimentValidityStatus;
  winnerVariantId?: ID;
  validityFindings: readonly string[];
  guardrailFindings: readonly string[];
} {
  const validityFindings: string[] = [];
  const guardrailEval = evaluateExperimentGuardrails(design);

  if (!guardrailEval.allBlockingPassed) {
    validityFindings.push(
      'Automatic adoption blocked: treatment violated a required creative/factual/rights quality guardrail despite surface metric gains.',
    );
    return {
      validity: 'invalid',
      validityFindings,
      guardrailFindings: guardrailEval.findings,
    };
  }

  if (design.contaminationDetected || design.postHocMetricSwitched) {
    if (design.contaminationDetected) {
      validityFindings.push(
        'Experimental unit contamination or severe assignment imbalance detected.',
      );
    }
    if (design.postHocMetricSwitched) {
      validityFindings.push(
        'Post-hoc primary metric switching invalidates confirmatory inference.',
      );
    }
    return {
      validity: 'invalid',
      validityFindings,
      guardrailFindings: guardrailEval.findings,
    };
  }

  if (design.designKind === 'pre-post' || design.designKind === 'descriptive-pilot') {
    validityFindings.push(
      `Design "${design.designKind}" lacks a concurrent randomized control and is confounded by timing/seasonality (${design.confounderRefs.length} confounder(s) noted).`,
    );
    return {
      validity: 'invalid',
      validityFindings,
      guardrailFindings: guardrailEval.findings,
    };
  }

  const control = design.variants.find((v) => v.role === 'control');
  const treatment = design.variants.find((v) => v.role === 'treatment');
  const minExp = Math.min(
    control?.simulatedExposureCount ?? 0,
    treatment?.simulatedExposureCount ?? 0,
  );

  if (!design.stoppingRuleSatisfied || minExp < design.minimumPerVariantSample) {
    validityFindings.push(
      `Insufficient exposure (${minExp}/${design.minimumPerVariantSample} per variant) or stopping rule not yet satisfied.`,
    );
    return {
      validity: 'inconclusive',
      validityFindings,
      guardrailFindings: guardrailEval.findings,
    };
  }

  const effect = calculateSupportedEffectEstimate(design);
  if (effect.status !== 'ok') {
    return {
      validity: 'inconclusive',
      validityFindings: [...effect.reasons],
      guardrailFindings: guardrailEval.findings,
    };
  }

  // Higher secondary CTR alone NEVER declares a winner when primary metric failed to improve meaningfully
  const primaryDiff = effect.value.absoluteDifference;
  const secondaryCtrGain = (treatment?.secondaryCtrPct ?? 0) - (control?.secondaryCtrPct ?? 0);

  if (primaryDiff <= 0 && secondaryCtrGain > 0) {
    validityFindings.push(
      `Secondary CTR rose (+${secondaryCtrGain.toFixed(1)} pp), but primary metric (${design.primaryMetricRef.entityId}) changed by ${primaryDiff} ${design.primaryMetricUnit}; higher CTR alone never determines a winner.`,
    );
    return {
      validity: 'inconclusive',
      validityFindings,
      guardrailFindings: guardrailEval.findings,
    };
  }

  if (primaryDiff <= 0) {
    validityFindings.push(
      `Treatment did not outperform control on primary metric (${primaryDiff} ${design.primaryMetricUnit}).`,
    );
    return {
      validity: 'not-supported',
      winnerVariantId: control?.id,
      validityFindings,
      guardrailFindings: guardrailEval.findings,
    };
  }

  if (design.designKind === 'matched-observational') {
    validityFindings.push(
      'Positive matched-observational association observed; requires randomized or switchback replication before confirming.',
    );
    return {
      validity: 'needs-replication',
      validityFindings,
      guardrailFindings: guardrailEval.findings,
    };
  }

  validityFindings.push(
    `Randomized/platform-managed design met exposure & stopping criteria with +${primaryDiff} ${design.primaryMetricUnit} primary lift and zero blocking guardrail violations.`,
  );
  return {
    validity: 'supported',
    winnerVariantId: treatment?.id,
    validityFindings,
    guardrailFindings: guardrailEval.findings,
  };
}

export function validateLearningRecord(record: LearningRecord): {
  valid: boolean;
  errors: readonly string[];
} {
  const errors: string[] = [];
  if (!record.title.trim() || !record.findingSummary.trim() || !record.conditionalGuidance.trim()) {
    errors.push('LearningRecord requires title, findingSummary, and conditionalGuidance.');
  }
  if (record.scope.platforms.length === 0 || record.scope.contentFormats.length === 0) {
    errors.push(
      'LearningRecord must declare explicit platform and contentFormat applicability bounds (universal unscoped rules are prohibited).',
    );
  }
  if (record.scope.excludes.length === 0) {
    errors.push('LearningRecord must state explicit exclusions where the lesson does not apply.');
  }
  if (record.supportingEvidenceIds.length === 0) {
    errors.push(
      'LearningRecord must reference at least one supporting EvidencePassport/observation.',
    );
  }
  if (record.status === 'retracted' && !record.retractionReason?.trim()) {
    errors.push('Retracted LearningRecord must preserve an explicit retractionReason.');
  }
  return { valid: errors.length === 0, errors };
}

export function resolveLearningApplicability(
  record: LearningRecord,
  context: {
    workspaceId: ID;
    platform: string;
    contentFormat: ContentFormat;
    topicTag?: string;
  },
): { applicable: boolean; reasons: readonly string[] } {
  const reasons: string[] = [];

  if (record.workspaceId !== context.workspaceId) {
    reasons.push(
      `LearningRecord "${record.id}" belongs to workspace "${record.workspaceId}", outside "${context.workspaceId}".`,
    );
  }
  if (record.status === 'retracted' || record.status === 'superseded') {
    reasons.push(
      `LearningRecord "${record.id}" is "${record.status}" and disabled for active reuse.`,
    );
  }
  if (record.status === 'draft') {
    reasons.push(`LearningRecord "${record.id}" is still an unreviewed draft.`);
  }
  if (!record.scope.platforms.includes(context.platform)) {
    reasons.push(
      `Scope mismatch: record applies to [${record.scope.platforms.join(', ')}], not "${context.platform}".`,
    );
  }
  if (!record.scope.contentFormats.includes(context.contentFormat)) {
    reasons.push(
      `Format mismatch: record applies to [${record.scope.contentFormats.join(', ')}], not "${context.contentFormat}".`,
    );
  }

  return { applicable: reasons.length === 0, reasons };
}

export function detectLearningDrift(input: {
  record: LearningRecord;
  activeMetricVersionById: Readonly<Record<ID, string>>;
  staleEvidenceIds: readonly ID[];
  referenceClockIso: string;
}): { driftDetected: boolean; reasons: readonly string[] } {
  const reasons: string[] = [];
  const r = input.record;

  if (r.status === 'retracted' || r.status === 'superseded') {
    return { driftDetected: false, reasons: [] };
  }

  if (r.contradictoryEvidenceIds.length > 0) {
    reasons.push(
      `Contradictory evidence (${r.contradictoryEvidenceIds.join(', ')}) challenges current guidance.`,
    );
  }

  const staleRefs = r.supportingEvidenceIds.filter((id) => input.staleEvidenceIds.includes(id));
  if (staleRefs.length > 0) {
    reasons.push(`Supporting evidence (${staleRefs.join(', ')}) was invalidated or marked stale.`);
  }

  if (r.supportingMetricVersion) {
    const [metricId, ver] = r.supportingMetricVersion.split('@');
    const currentVer = input.activeMetricVersionById[metricId];
    if (currentVer && currentVer !== ver) {
      reasons.push(
        `Metric definition "${metricId}" changed from ${ver} to ${currentVer}; reassess learning validity.`,
      );
    }
  }

  if (r.reviewDueAt && Date.parse(r.reviewDueAt) < Date.parse(input.referenceClockIso)) {
    reasons.push(`Scheduled reassessment window expired at ${r.reviewDueAt}.`);
  }

  return { driftDetected: reasons.length > 0, reasons };
}

export function propagateEvidenceInvalidation(input: {
  invalidatedEvidenceId: ID;
  records: readonly LearningRecord[];
  results: readonly ExperimentResult[];
}): {
  affectedLearningIds: readonly ID[];
  updatedRecords: readonly LearningRecord[];
} {
  const affectedLearningIds: ID[] = [];
  const updatedRecords = input.records.map((rec) => {
    if (
      rec.supportingEvidenceIds.includes(input.invalidatedEvidenceId) &&
      rec.status !== 'retracted' &&
      rec.status !== 'superseded'
    ) {
      affectedLearningIds.push(rec.id);
      return { ...rec, status: 'review-required' as const };
    }
    return rec;
  });

  return { affectedLearningIds, updatedRecords };
}

export function prepareActionProposal(input: {
  id: ID;
  workspaceId: ID;
  title: string;
  destinationModule: ActionProposal['destinationModule'];
  destinationHref: string;
  targetRef?: RevisionRef;
  currentCanonicalTargetRevisionId?: ID;
  evidenceIds: readonly ID[];
  findingRefs: readonly RevisionRef[];
  learningRecordRefs: readonly RevisionRef[];
  summary: string;
  rationale: string;
  expectedBenefit: string;
  uncertainties: readonly string[];
  qualityGuardrails: readonly string[];
  guardrailBlocked?: boolean;
}): ActionProposal {
  const isStale =
    Boolean(input.targetRef) &&
    Boolean(input.currentCanonicalTargetRevisionId) &&
    input.targetRef!.revisionId !== input.currentCanonicalTargetRevisionId;

  return {
    id: input.id,
    revisionId: 'ap-rev-1',
    workspaceId: input.workspaceId,
    title: input.title,
    destinationModule: input.destinationModule,
    destinationHref: input.destinationHref,
    targetRef: input.targetRef,
    currentCanonicalTargetRevisionId: input.currentCanonicalTargetRevisionId,
    evidenceIds: input.evidenceIds,
    findingRefs: input.findingRefs,
    learningRecordRefs: input.learningRecordRefs,
    summary: input.summary,
    rationale: input.rationale,
    expectedBenefit: input.expectedBenefit,
    uncertainties: input.uncertainties,
    qualityGuardrails: input.qualityGuardrails,
    guardrailBlocked: input.guardrailBlocked,
    requiresApproval: true,
    status: isStale ? 'stale' : 'draft',
  };
}

export function validateActionHandoff(
  proposal: ActionProposal,
  expectedWorkspaceId: ID,
): { valid: boolean; blockingReasons: readonly string[] } {
  const blocking: string[] = [];

  if (proposal.workspaceId !== expectedWorkspaceId) {
    blocking.push(
      `ActionProposal "${proposal.id}" belongs to workspace "${proposal.workspaceId}", outside "${expectedWorkspaceId}".`,
    );
  }
  if (proposal.requiresApproval !== true) {
    blocking.push('ActionProposals must always require explicit human approval.');
  }
  if (proposal.guardrailBlocked) {
    blocking.push(
      'ActionProposal violates a creative, factual, rights, or accessibility guardrail and cannot be handed off automatically.',
    );
  }
  if (
    proposal.status === 'stale' ||
    (proposal.targetRef &&
      proposal.currentCanonicalTargetRevisionId &&
      proposal.targetRef.revisionId !== proposal.currentCanonicalTargetRevisionId)
  ) {
    blocking.push(
      `Target entity "${proposal.targetRef?.entityId ?? 'target'}" advanced from ${proposal.targetRef?.revisionId ?? 'unknown'} to ${proposal.currentCanonicalTargetRevisionId ?? 'newer'}; renewed review is required.`,
    );
  }
  if (proposal.evidenceIds.length === 0 && proposal.findingRefs.length === 0) {
    blocking.push('ActionProposal must cite at least one EvidencePassport or AnalyticalFinding.');
  }
  if (proposal.qualityGuardrails.length === 0) {
    blocking.push('ActionProposal must include explicit qualityGuardrails.');
  }

  return { valid: blocking.length === 0, blockingReasons: blocking };
}
