// Pure Deterministic TypeScript Engines & Validators for VAS Analyze — Experiments V18 (Section 38).
// Implements Hypothesis Governance, Opportunity Intake, Protocol Lock & Drift, Provider Feasibility,
// Fixed-Horizon Two-Proportion Sample Planner, Binary Effect & Unpooled Normal CI Engine (EXP-024),
// 11-Gate Validity Inspector, Chi-Square SRM, Practical Significance, Replication Comparability,
// Collision Detection, Scientific Decision Gate, Applicability Envelopes, and Handoff Validation.
// Zero Svelte state, zero `any`, zero fabricated statistics, zero post-hoc observed power.

import type { ActionProposal, ID, RevisionRef } from './domain.ts';
import type { OpportunityValidationProposal } from './opportunities-v16-domain.ts';
import {
  EXPERIMENT_TARGET_TO_ACTION_MODULE,
  type ApplicabilityEnvelope,
  type BinaryGroupObservation,
  type ConfidenceInterval,
  type ExperimentCalcResult,
  type ExperimentCollisionFinding,
  type ExperimentDecisionKind,
  type ExperimentDecisionReceipt,
  type ExperimentGuardrailEvaluation,
  type ExperimentHandoff,
  type ExperimentLifecycle,
  type ExperimentOutcome,
  type ExperimentProtocol,
  type ExperimentProviderCapability,
  type ExperimentRecord,
  type ExperimentResultSnapshot,
  type ExperimentRun,
  type ExperimentValidityAssessment,
  type HypothesisQualityEvaluation,
  type HypothesisRecord,
  type PracticalSignificanceAssessment,
  type ProportionSamplePlan,
  type ProportionSamplePlanInput,
  type ProtocolDeviationRecord,
  type ReplicationLink,
  type SampleRatioMismatchEvaluation,
  type StatisticalResult,
  type ValidityGateEvaluation,
  type VariableComparison,
} from './experiments-v18-domain.ts';

// ============================================================================
// 0. VALIDATED DETERMINISTIC NUMERICAL UTILITIES (Standard Normal Quantile & CDF)
// ============================================================================

/**
 * Acklam's rational approximation for the inverse standard normal CDF Phi^{-1}(p).
 * Relative error < 1.15e-9 across (0, 1).
 */
export function inverseStandardNormal(p: number): number {
  if (!Number.isFinite(p) || p <= 0 || p >= 1) {
    return Number.NaN;
  }
  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2,
    -3.066479806614716e1, 2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1,
    -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734,
    4.374664141464968, 2.938163982698783,
  ];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];

  const pLow = 0.02425;
  const pHigh = 1 - pLow;

  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    return (
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
    );
  }
  const q = Math.sqrt(-2 * Math.log(1 - p));
  return -(
    (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  );
}

/**
 * Two-sided tail probability 2 * (1 - Phi(|z|)) via Abramowitz & Stegun 7.1.26 erfc.
 */
export function standardNormalTwoSidedPValue(z: number): number {
  if (!Number.isFinite(z)) return Number.NaN;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly =
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  const erfc = poly * Math.exp(-x * x);
  return Math.min(1, Math.max(0, erfc));
}

function deterministicFingerprint(payload: string): string {
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `local-fp-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

// ============================================================================
// 1. HYPOTHESIS GOVERNANCE & OPPORTUNITY INTAKE (Sections 10, 11 & 38)
// ============================================================================

export function validateHypothesis(hypothesis: HypothesisRecord): HypothesisQualityEvaluation {
  const checks = [
    {
      id: 'specific-statement',
      label: 'Specific falsifiable statement',
      passed: hypothesis.statement.trim().length >= 20,
      detail:
        hypothesis.statement.trim().length >= 20
          ? 'Hypothesis connects intervention to expected direction.'
          : 'Statement is missing or vague.',
    },
    {
      id: 'measurable-outcome',
      label: 'Measurable candidate metric',
      passed: Boolean(hypothesis.candidateMetricRef?.entityId.trim()),
      detail: hypothesis.candidateMetricRef
        ? `Pinned to ${hypothesis.candidateMetricRef.entityId}@${hypothesis.candidateMetricRef.revisionId}.`
        : 'Candidate primary metric reference is missing.',
    },
    {
      id: 'identifiable-intervention',
      label: 'Identifiable intervention & comparison',
      passed:
        hypothesis.intervention.trim().length >= 8 &&
        hypothesis.comparisonConcept.trim().length >= 6,
      detail: 'Intervention and control comparison are explicitly specified.',
    },
    {
      id: 'falsifiable-alternatives',
      label: 'Contradictable with alternative explanations',
      passed: hypothesis.alternativeExplanations.length > 0,
      detail:
        hypothesis.alternativeExplanations.length > 0
          ? `${hypothesis.alternativeExplanations.length} alternative explanation(s) documented.`
          : 'Document at least one non-causal alternative explanation.',
    },
    {
      id: 'explicit-scope',
      label: 'Explicit target population scope',
      passed: hypothesis.populationScope.trim().length >= 8,
      detail: hypothesis.populationScope || 'Target population scope missing.',
    },
    {
      id: 'practical-threshold',
      label: 'Minimum practically useful effect',
      passed:
        hypothesis.minimumUsefulEffect !== null &&
        Number.isFinite(hypothesis.minimumUsefulEffect.value) &&
        hypothesis.minimumUsefulEffect.value > 0,
      detail: hypothesis.minimumUsefulEffect
        ? `MUE = +${hypothesis.minimumUsefulEffect.value} ${hypothesis.minimumUsefulEffect.unit}.`
        : 'Minimum practically useful effect threshold is required.',
    },
    {
      id: 'constraints-documented',
      label: 'Known limitations & constraints noted',
      passed: hypothesis.limitations.length > 0,
      detail:
        hypothesis.limitations.length > 0
          ? `${hypothesis.limitations.length} limitation(s) recorded.`
          : 'Document ethical, quality, or measurement limitations.',
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    hypothesisId: hypothesis.id,
    passedCount,
    totalCount: checks.length,
    readyForProtocol: passedCount === checks.length && hypothesis.status !== 'rejected',
    checks,
  };
}

export function detectDuplicateHypothesis(
  candidate: Pick<
    HypothesisRecord,
    'id' | 'workspaceId' | 'domain' | 'intervention' | 'populationScope' | 'candidateMetricRef'
  >,
  existing: readonly HypothesisRecord[],
): readonly { existingId: ID; reason: string }[] {
  const norm = (s: string) => s.trim().toLowerCase();
  return existing
    .filter(
      (h) =>
        h.id !== candidate.id &&
        h.workspaceId === candidate.workspaceId &&
        h.status !== 'superseded' &&
        h.domain === candidate.domain &&
        h.candidateMetricRef?.entityId === candidate.candidateMetricRef?.entityId &&
        (norm(h.intervention) === norm(candidate.intervention) ||
          (norm(h.populationScope) === norm(candidate.populationScope) &&
            norm(h.intervention).slice(0, 24) === norm(candidate.intervention).slice(0, 24))),
    )
    .map((h) => ({
      existingId: h.id,
      reason: `Overlaps domain "${h.domain}", metric "${h.candidateMetricRef?.entityId ?? 'none'}", and intervention scope with "${h.id}".`,
    }));
}

export function validateOpportunityIntake(input: {
  proposal: OpportunityValidationProposal;
  currentOpportunityRevisionId: string;
  existingHypotheses: readonly HypothesisRecord[];
}): {
  eligibleForDraft: boolean;
  staleSourceReference: boolean;
  duplicateIds: readonly ID[];
  findings: readonly string[];
} {
  const findings: string[] = [];
  const staleSourceReference =
    input.proposal.opportunityRef.revisionId !== input.currentOpportunityRevisionId;

  if (staleSourceReference) {
    findings.push(
      `Validation proposal "${input.proposal.id}" pins ${input.proposal.opportunityRef.entityId}@${input.proposal.opportunityRef.revisionId}, whereas current opportunity revision is ${input.currentOpportunityRevisionId}.`,
    );
  }
  if (!input.proposal.candidatePrimaryMetricRef?.entityId) {
    findings.push('Validation proposal lacks a candidate primary metric reference.');
  }
  if (!input.proposal.hypothesis.trim() || !input.proposal.proposedIntervention.trim()) {
    findings.push('Validation proposal must specify both hypothesis and proposed intervention.');
  }

  const dups = detectDuplicateHypothesis(
    {
      id: `intake-${input.proposal.id}`,
      workspaceId: input.proposal.workspaceId,
      domain: 'packaging',
      intervention: input.proposal.proposedIntervention,
      populationScope: input.proposal.populationScope,
      candidateMetricRef: input.proposal.candidatePrimaryMetricRef,
    },
    input.existingHypotheses,
  );

  return {
    eligibleForDraft: !staleSourceReference && findings.length === 0,
    staleSourceReference,
    duplicateIds: dups.map((d) => d.existingId),
    findings: [
      ...findings,
      'Opportunity validation approval never auto-approves the experimental protocol — explicit human protocol review and lock are required.',
    ],
  };
}

// ============================================================================
// 2. PROTOCOL GOVERNANCE, METHODOLOGY COMPATIBILITY & LOCK (Sections 12–14 & 38)
// ============================================================================

export function validateMethodologyCompatibility(input: {
  design: ExperimentProtocol['design'];
  analysisMethod: ExperimentProtocol['analysisMethod'];
  experimentalUnit: ExperimentProtocol['experimentalUnit'];
  variantCount: number;
  stoppingRule: ExperimentProtocol['stoppingRule'];
}): {
  compatible: boolean;
  blockingReasons: readonly string[];
  warnings: readonly string[];
} {
  const blockingReasons: string[] = [];
  const warnings: string[] = [];

  if (input.experimentalUnit === 'unknown') {
    blockingReasons.push('Undefined experimental unit — required feasibility finding before lock.');
  }

  if (input.analysisMethod === 'independent-proportions') {
    if (input.design !== 'randomized-ab') {
      blockingReasons.push(
        `Independent-proportions z-test/CI is restricted to two-arm randomized-ab designs; incompatible with "${input.design}".`,
      );
    }
    if (input.variantCount !== 2) {
      blockingReasons.push(
        `Independent-proportions MVP requires exactly 2 arms (found ${input.variantCount}); multi-arm inference requires an explicit multiplicity procedure.`,
      );
    }
    if (
      input.experimentalUnit === 'cluster' ||
      input.experimentalUnit === 'time-period' ||
      input.experimentalUnit === 'publication'
    ) {
      blockingReasons.push(
        `Experimental unit "${input.experimentalUnit}" violates independent-observation assumptions for standard two-proportion inference.`,
      );
    }
    if (input.stoppingRule.kind === 'sequential') {
      blockingReasons.push(
        'Fixed-horizon independent-proportions test cannot be applied to a sequential stopping design without a validated sequential boundary.',
      );
    }
  }

  if (
    input.analysisMethod === 'bayesian' ||
    input.analysisMethod === 'sequential' ||
    input.analysisMethod === 'frequentist-other'
  ) {
    blockingReasons.push(
      `Analysis engine "${input.analysisMethod}" is deferred in the frontend-only MVP and cannot be selected as an operational inferential calculator.`,
    );
  }

  if (input.design === 'before-after' || input.design === 'matched-comparison') {
    warnings.push(
      `Observational design "${input.design}" supports descriptive or associational interpretation only — never confirmatory causal proof.`,
    );
  }

  if (input.stoppingRule.kind === 'sequential' && !input.stoppingRule.boundarySpecificationRef) {
    blockingReasons.push(
      'Sequential stopping rule cannot claim inferential support without a verified boundary specification.',
    );
  }

  return {
    compatible: blockingReasons.length === 0,
    blockingReasons,
    warnings,
  };
}

export function validateProtocolCompleteness(protocol: ExperimentProtocol): {
  complete: boolean;
  missingFields: readonly string[];
} {
  const missingFields: string[] = [];
  if (!protocol.hypothesisRef.entityId.trim()) missingFields.push('hypothesisRef');
  if (!protocol.primaryMetricRef.entityId.trim()) missingFields.push('primaryMetricRef');
  if (protocol.experimentalUnit === 'unknown') missingFields.push('experimentalUnit');
  if (!protocol.targetPopulation.trim()) missingFields.push('targetPopulation');
  if (protocol.variantRefs.length < 2) missingFields.push('variantRefs (>= 2 conditions)');
  if (protocol.guardrailRefs.length === 0) missingFields.push('guardrailRefs (>= 1 guardrail)');
  if (protocol.decisionCriteria.length === 0) missingFields.push('decisionCriteria');
  if (!protocol.missingDataPolicy.trim()) missingFields.push('missingDataPolicy');
  if (!protocol.multiplicityPolicy.trim()) missingFields.push('multiplicityPolicy');
  if (
    protocol.stoppingRule.kind === 'fixed-horizon' &&
    (protocol.stoppingRule.targetSample === null || protocol.stoppingRule.targetSample <= 0) &&
    (protocol.stoppingRule.maximumDurationDays === null ||
      protocol.stoppingRule.maximumDurationDays <= 0)
  ) {
    missingFields.push('stoppingRule (targetSample or maximumDurationDays)');
  }

  return {
    complete: missingFields.length === 0,
    missingFields,
  };
}

export function validateProtocol(protocol: ExperimentProtocol): {
  canLock: boolean;
  completeness: ReturnType<typeof validateProtocolCompleteness>;
  compatibility: ReturnType<typeof validateMethodologyCompatibility>;
  errors: readonly string[];
  warnings: readonly string[];
} {
  const completeness = validateProtocolCompleteness(protocol);
  const compatibility = validateMethodologyCompatibility({
    design: protocol.design,
    analysisMethod: protocol.analysisMethod,
    experimentalUnit: protocol.experimentalUnit,
    variantCount: protocol.variantRefs.length,
    stoppingRule: protocol.stoppingRule,
  });

  const errors = [
    ...completeness.missingFields.map((f) => `Missing required protocol field: ${f}.`),
    ...compatibility.blockingReasons,
  ];
  const warnings = [...compatibility.warnings];
  if (protocol.bundledIntervention) {
    warnings.push(
      'Bundled intervention flagged: observed effects apply to the combined package and cannot be attributed to a single component.',
    );
  }

  return {
    canLock: errors.length === 0,
    completeness,
    compatibility,
    errors,
    warnings,
  };
}

export function lockExperimentProtocol(input: {
  protocol: ExperimentProtocol;
  lockedBy: string;
  lockedAtIso: string;
}): ExperimentCalcResult<ExperimentProtocol> {
  if (input.protocol.status === 'locked') {
    return {
      status: 'blocked',
      reasons: ['Protocol revision is already locked; create an amendment draft for changes.'],
    };
  }
  const check = validateProtocol(input.protocol);
  if (!check.canLock) {
    return { status: 'invalid-input', reasons: check.errors };
  }

  const fingerprintPayload = JSON.stringify({
    id: input.protocol.id,
    rev: input.protocol.revisionId,
    hyp: input.protocol.hypothesisRef,
    design: input.protocol.design,
    method: input.protocol.analysisMethod,
    unit: input.protocol.experimentalUnit,
    primaryMetric: input.protocol.primaryMetricRef,
    stoppingRule: input.protocol.stoppingRule,
  });

  return {
    status: 'ok',
    value: {
      ...input.protocol,
      status: 'locked',
      lockedBy: input.lockedBy.trim() || 'Lead Experiment Reviewer',
      lockedAt: input.lockedAtIso,
      approvalReceiptId: `pr-lock-${input.protocol.id}-${input.protocol.revisionId}`,
      localProtocolFingerprint: deterministicFingerprint(fingerprintPayload),
    },
    assumptions: [
      'Local protocol fingerprint tracks in-memory pre-registration state; it is not an external cryptographic audit signature.',
    ],
    limitations: check.warnings,
  };
}

export function compareProtocolRevisions(
  older: ExperimentProtocol,
  newer: ExperimentProtocol,
): {
  changedFields: readonly string[];
  materialChange: boolean;
  primaryMetricSwitched: boolean;
} {
  const changedFields: string[] = [];
  if (older.primaryMetricRef.entityId !== newer.primaryMetricRef.entityId) {
    changedFields.push('primaryMetricRef');
  }
  if (older.design !== newer.design) changedFields.push('design');
  if (older.analysisMethod !== newer.analysisMethod) changedFields.push('analysisMethod');
  if (older.experimentalUnit !== newer.experimentalUnit) changedFields.push('experimentalUnit');
  if (older.targetPopulation !== newer.targetPopulation) changedFields.push('targetPopulation');
  if (JSON.stringify(older.stoppingRule) !== JSON.stringify(newer.stoppingRule)) {
    changedFields.push('stoppingRule');
  }
  if (older.exclusionCriteria.join('|') !== newer.exclusionCriteria.join('|')) {
    changedFields.push('exclusionCriteria');
  }

  const primaryMetricSwitched = older.primaryMetricRef.entityId !== newer.primaryMetricRef.entityId;
  return {
    changedFields,
    materialChange: changedFields.length > 0,
    primaryMetricSwitched,
  };
}

export function validateProtocolAmendment(input: {
  lockedProtocol: ExperimentProtocol;
  proposedChanges: Partial<ExperimentProtocol>;
  hasActiveOrCompletedRuns: boolean;
  rationale: string;
  createdAtIso: string;
}): ExperimentCalcResult<{
  preservedLockedProtocol: ExperimentProtocol;
  amendmentDraft: ExperimentProtocol;
  requiresNewRunAndReapproval: boolean;
  exploratoryDowngradeWarning: string | null;
}> {
  if (input.lockedProtocol.status !== 'locked') {
    return {
      status: 'invalid-input',
      reasons: ['Protocol is still a draft; edit it directly rather than creating an amendment.'],
    };
  }
  if (!input.rationale.trim()) {
    return {
      status: 'invalid-input',
      reasons: ['Protocol amendment requires an explicit documented rationale.'],
    };
  }

  const nextRevNumber = Number(input.lockedProtocol.revisionId.replace(/[^0-9]/g, '') || '1') + 1;
  const nextRevId = `prot-rev-${nextRevNumber}`;

  const draftCandidate: ExperimentProtocol = {
    ...input.lockedProtocol,
    ...input.proposedChanges,
    revisionId: nextRevId,
    status: 'draft',
    analysisRole: 'amendment',
    lockedAt: undefined,
    lockedBy: undefined,
    approvalReceiptId: undefined,
    localProtocolFingerprint: undefined,
    amendedFromRevisionId: input.lockedProtocol.revisionId,
    amendmentRationale: input.rationale.trim(),
    createdAt: input.createdAtIso,
  };

  const diff = compareProtocolRevisions(input.lockedProtocol, draftCandidate);
  const requiresNewRunAndReapproval = input.hasActiveOrCompletedRuns && diff.materialChange;
  const exploratoryDowngradeWarning =
    input.hasActiveOrCompletedRuns && diff.primaryMetricSwitched
      ? 'Post-start primary metric change cannot be claimed as pre-registered confirmatory inference; existing run observations become exploratory only.'
      : null;

  return {
    status: 'ok',
    value: {
      preservedLockedProtocol: input.lockedProtocol,
      amendmentDraft: draftCandidate,
      requiresNewRunAndReapproval,
      exploratoryDowngradeWarning,
    },
    assumptions: ['Locked protocol revision remains immutable in memory.'],
    limitations: exploratoryDowngradeWarning ? [exploratoryDowngradeWarning] : [],
  };
}

export function detectProtocolDrift(input: {
  protocol: ExperimentProtocol;
  run: ExperimentRun;
  variables: readonly VariableComparison[];
}): {
  drifted: boolean;
  reasons: readonly string[];
} {
  const reasons: string[] = [];
  if (input.run.protocolRef.revisionId !== input.protocol.revisionId) {
    reasons.push(
      `Run "${input.run.id}" executed under ${input.run.protocolRef.revisionId}, whereas active protocol is ${input.protocol.revisionId}.`,
    );
  }
  const unexpectedVars = input.variables.filter(
    (v) => v.observedState === 'deviation' || v.observedState === 'uncontrolled',
  );
  for (const v of unexpectedVars) {
    reasons.push(`Variable "${v.variableLabel}" observed state is "${v.observedState}".`);
  }
  return { drifted: reasons.length > 0, reasons };
}

// ============================================================================
// 3. PROVIDER CAPABILITY & FEASIBILITY (Sections 15 & 38)
// ============================================================================

export function assessProviderCapability(input: {
  protocol: ExperimentProtocol;
  capability?: ExperimentProviderCapability;
}): {
  feasible: boolean;
  controlledInferenceSupported: boolean;
  blockingReasons: readonly string[];
  warnings: readonly string[];
} {
  if (!input.capability) {
    return {
      feasible: false,
      controlledInferenceSupported: false,
      blockingReasons: ['Missing provider or simulation capability contract reference.'],
      warnings: [],
    };
  }

  const cap = input.capability;
  const blockingReasons: string[] = [];
  const warnings: string[] = [];

  if (cap.verificationState === 'unsupported') {
    blockingReasons.push(`Provider "${cap.providerName}" does not support experimentation.`);
  }
  if (!cap.supportedDesigns.includes(input.protocol.design)) {
    blockingReasons.push(
      `Provider "${cap.providerName}" does not support study design "${input.protocol.design}".`,
    );
  }
  if (
    (input.protocol.design === 'randomized-ab' || input.protocol.design === 'randomized-abn') &&
    (cap.assignmentControl === 'unsupported' || cap.assignmentControl === 'not-verified')
  ) {
    blockingReasons.push(
      `Provider "${cap.providerName}" assignment control is "${cap.assignmentControl}" — randomized controlled inference is blocked.`,
    );
  }
  if (
    input.protocol.analysisMethod === 'independent-proportions' &&
    cap.resultGranularity === 'native-verdict'
  ) {
    blockingReasons.push(
      `Provider "${cap.providerName}" exposes Level 1 native verdicts only without raw arm counts/denominators; independent-proportions calculation is unsupported.`,
    );
  }
  if (cap.verificationState === 'permission-required') {
    warnings.push(
      'Documented platform feature requires account permissions not verified in local frontend mode.',
    );
  }

  return {
    feasible: blockingReasons.length === 0,
    controlledInferenceSupported:
      blockingReasons.length === 0 &&
      (cap.assignmentControl === 'supported' || cap.assignmentControl === 'provider-controlled'),
    blockingReasons,
    warnings: [...warnings, ...cap.limitations],
  };
}

export function validateMetricAvailability(
  metricRef: RevisionRef,
  capability?: ExperimentProviderCapability,
): { available: boolean; reason: string } {
  if (!capability) {
    return { available: false, reason: 'No provider capability contract available.' };
  }
  const found = capability.availableMetricRefs.some((m) => m.entityId === metricRef.entityId);
  return found
    ? {
        available: true,
        reason: `Metric "${metricRef.entityId}" is available under ${capability.providerName}.`,
      }
    : {
        available: false,
        reason: `Metric "${metricRef.entityId}" is unavailable in ${capability.providerName} capability contract.`,
      };
}

export function assessDataRequirements(
  protocol: ExperimentProtocol,
  capability?: ExperimentProviderCapability,
): { satisfied: boolean; issues: readonly string[] } {
  const issues: string[] = [];
  const metricCheck = validateMetricAvailability(protocol.primaryMetricRef, capability);
  if (!metricCheck.available) issues.push(metricCheck.reason);
  const capCheck = assessProviderCapability({ protocol, capability });
  issues.push(...capCheck.blockingReasons);
  return { satisfied: issues.length === 0, issues };
}

export function validateAssignmentRequirements(
  protocol: ExperimentProtocol,
  capability?: ExperimentProviderCapability,
): { valid: boolean; reason: string } {
  if (
    protocol.design === 'randomized-ab' &&
    (!capability ||
      capability.assignmentControl === 'unsupported' ||
      capability.assignmentControl === 'not-verified')
  ) {
    return {
      valid: false,
      reason: 'Randomized A/B requires verified or fixture-supported unit assignment.',
    };
  }
  return { valid: true, reason: 'Assignment mechanism matches study design requirements.' };
}

// ============================================================================
// 4. SAMPLE SIZE PLANNER (Sections 16 & 38 — Fixed-Horizon Two-Proportion)
// ============================================================================

export function validateSamplePlanInput(input: ProportionSamplePlanInput): {
  valid: boolean;
  targetProbability: number | null;
  errors: readonly string[];
} {
  const errors: string[] = [];
  if (
    !Number.isFinite(input.baselineProbability) ||
    input.baselineProbability <= 0 ||
    input.baselineProbability >= 1
  ) {
    errors.push('Baseline probability p0 must be finite and strictly between 0 and 1.');
  }
  if (!Number.isFinite(input.mdeValue) || input.mdeValue === 0) {
    errors.push('Minimum detectable effect (MDE) must be finite and non-zero.');
  }
  if (!Number.isFinite(input.alpha) || input.alpha <= 0 || input.alpha >= 0.5) {
    errors.push('Two-sided significance level alpha must lie in (0, 0.5).');
  }
  if (!Number.isFinite(input.plannedPower) || input.plannedPower < 0.5 || input.plannedPower >= 1) {
    errors.push('Planned statistical power (1 - beta) must lie in [0.50, 1.0).');
  }
  if (!Number.isFinite(input.allocationRatio) || Math.abs(input.allocationRatio - 0.5) > 1e-9) {
    errors.push(
      'Equal allocation (0.50 / 0.50) is required by this fixed-horizon sample size formula.',
    );
  }

  let targetProbability: number | null = null;
  if (errors.length === 0) {
    targetProbability =
      input.effectUnit === 'percentage-points'
        ? input.baselineProbability + input.mdeValue / 100
        : input.baselineProbability * (1 + input.mdeValue / 100);

    if (
      !Number.isFinite(targetProbability) ||
      targetProbability <= 0 ||
      targetProbability >= 1 ||
      Math.abs(targetProbability - input.baselineProbability) < 1e-9
    ) {
      errors.push(
        `Proposed target probability (${targetProbability !== null ? (targetProbability * 100).toFixed(2) : 'invalid'}%) falls outside the valid (0%, 100%) range.`,
      );
      targetProbability = null;
    }
  }

  return { valid: errors.length === 0, targetProbability, errors };
}

export function estimateProportionSampleSize(
  input: ProportionSamplePlanInput,
): ExperimentCalcResult<{
  baselineProbability: number;
  targetProbability: number;
  absoluteMdePp: number;
  requiredPerGroup: number;
  totalRequired: number;
}> {
  const check = validateSamplePlanInput(input);
  if (!check.valid || check.targetProbability === null) {
    return { status: 'invalid-input', reasons: check.errors };
  }

  const p0 = input.baselineProbability;
  const p1 = check.targetProbability;
  const pBar = (p0 + p1) / 2;

  const zAlpha = inverseStandardNormal(1 - input.alpha / 2);
  const zBeta = inverseStandardNormal(input.plannedPower);

  const numerator =
    zAlpha * Math.sqrt(2 * pBar * (1 - pBar)) + zBeta * Math.sqrt(p0 * (1 - p0) + p1 * (1 - p1));
  const diff = p1 - p0;
  const requiredPerGroup = Math.ceil((numerator * numerator) / (diff * diff));
  const totalRequired = requiredPerGroup * 2;

  return {
    status: 'ok',
    value: {
      baselineProbability: p0,
      targetProbability: Number(p1.toFixed(6)),
      absoluteMdePp: Number(((p1 - p0) * 100).toFixed(4)),
      requiredPerGroup,
      totalRequired,
    },
    assumptions: [
      'Normal approximation for two independent proportions with equal 1:1 allocation and fixed-horizon two-sided test.',
      'Pre-experiment design power only — post-hoc observed power is never computed as validity confirmation.',
    ],
    limitations: [
      'Achieving the planned sample size ensures target sensitivity under assumptions; it never guarantees a positive or conclusive outcome.',
    ],
  };
}

export function calculateSampleProgress(
  plan: ProportionSamplePlan | undefined,
  snapshot: ExperimentResultSnapshot | undefined,
): {
  requiredTotal: number | null;
  plannedTotal: number | null;
  observedAssignedTotal: number | null;
  analyzableTotal: number | null;
  excludedOrMissingTotal: number | null;
  progressPct: number | null;
} {
  const requiredTotal = plan?.totalRequired ?? null;
  const plannedTotal = plan ? plan.plannedSamplePerGroup * 2 : null;

  if (!snapshot || snapshot.kind !== 'binary-aggregate') {
    return {
      requiredTotal,
      plannedTotal,
      observedAssignedTotal: null,
      analyzableTotal: null,
      excludedOrMissingTotal: null,
      progressPct: null,
    };
  }

  const observedAssignedTotal = snapshot.groups.reduce((acc, g) => acc + g.assignedUnits, 0);
  const analyzableTotal = snapshot.groups.reduce((acc, g) => acc + g.analyzableUnits, 0);
  const excludedOrMissingTotal = snapshot.groups.reduce(
    (acc, g) => acc + g.excludedUnits + g.missingOutcomeUnits,
    0,
  );
  const denom = requiredTotal ?? plannedTotal;
  const progressPct =
    denom && denom > 0 ? Number(Math.min(999, (analyzableTotal / denom) * 100).toFixed(1)) : null;

  return {
    requiredTotal,
    plannedTotal,
    observedAssignedTotal,
    analyzableTotal,
    excludedOrMissingTotal,
    progressPct,
  };
}

// ============================================================================
// 5. STATISTICAL ANALYSIS ENGINE (Sections 19, 20, 38 & 46 — EXP-024 Verified)
// ============================================================================

export function validateBinaryGroupObservations(groups: readonly BinaryGroupObservation[]): {
  valid: boolean;
  errors: readonly string[];
} {
  const errors: string[] = [];
  if (groups.length < 2) {
    errors.push('At least two experimental arms are required.');
    return { valid: false, errors };
  }

  for (const g of groups) {
    if (
      !Number.isFinite(g.assignedUnits) ||
      !Number.isFinite(g.analyzableUnits) ||
      !Number.isFinite(g.successes) ||
      !Number.isInteger(g.analyzableUnits) ||
      !Number.isInteger(g.successes)
    ) {
      errors.push(`Arm "${g.variantId}" contains non-finite or non-integer unit counts.`);
      continue;
    }
    if (g.assignedUnits <= 0 || g.analyzableUnits <= 0) {
      errors.push(`Arm "${g.variantId}" has zero or negative denominator.`);
    }
    if (g.successes < 0 || g.successes > g.analyzableUnits) {
      errors.push(
        `Arm "${g.variantId}" successes (${g.successes}) fall outside [0, ${g.analyzableUnits}].`,
      );
    }
    if (g.analyzableUnits > g.assignedUnits) {
      errors.push(
        `Arm "${g.variantId}" analyzable units (${g.analyzableUnits}) exceed assigned units (${g.assignedUnits}).`,
      );
    }
    if (g.excludedUnits < 0 || g.missingOutcomeUnits < 0) {
      errors.push(`Arm "${g.variantId}" has negative exclusions or missing counts.`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function calculateAbsoluteEffect(pControl: number, pTreatment: number): number {
  return Number(((pTreatment - pControl) * 100).toFixed(4));
}

export function calculateRelativeLift(pControl: number, pTreatment: number): number | null {
  if (!Number.isFinite(pControl) || !Number.isFinite(pTreatment) || pControl <= 0) {
    return null;
  }
  return Number((((pTreatment - pControl) / pControl) * 100).toFixed(2));
}

export function calculateCohensH(pControl: number, pTreatment: number): number | null {
  if (
    !Number.isFinite(pControl) ||
    !Number.isFinite(pTreatment) ||
    pControl < 0 ||
    pControl > 1 ||
    pTreatment < 0 ||
    pTreatment > 1
  ) {
    return null;
  }
  const h = 2 * (Math.asin(Math.sqrt(pTreatment)) - Math.asin(Math.sqrt(pControl)));
  return Number(h.toFixed(4));
}

export function calculateSupportedConfidenceInterval(input: {
  controlSuccesses: number;
  controlSample: number;
  treatmentSuccesses: number;
  treatmentSample: number;
  confidenceLevel?: number;
}): ExperimentCalcResult<{ interval: ConfidenceInterval; unpooledSePp: number }> {
  const level = input.confidenceLevel ?? 0.95;
  if (
    input.controlSample <= 0 ||
    input.treatmentSample <= 0 ||
    input.controlSuccesses < 0 ||
    input.controlSuccesses > input.controlSample ||
    input.treatmentSuccesses < 0 ||
    input.treatmentSuccesses > input.treatmentSample
  ) {
    return {
      status: 'invalid-input',
      reasons: ['Invalid binary counts or zero denominator for confidence interval.'],
    };
  }

  const controlFailures = input.controlSample - input.controlSuccesses;
  const treatmentFailures = input.treatmentSample - input.treatmentSuccesses;

  if (
    input.controlSample < 30 ||
    input.treatmentSample < 30 ||
    input.controlSuccesses < 10 ||
    controlFailures < 10 ||
    input.treatmentSuccesses < 10 ||
    treatmentFailures < 10
  ) {
    return {
      status: 'assumptions-not-met',
      reasons: [
        'Sparse event counts or boundary proportions (< 10 successes or non-events in an arm) violate large-sample unpooled normal interval assumptions; interval is never clamped or fabricated.',
      ],
    };
  }

  const pA = input.controlSuccesses / input.controlSample;
  const pB = input.treatmentSuccesses / input.treatmentSample;
  const se = Math.sqrt(
    (pA * (1 - pA)) / input.controlSample + (pB * (1 - pB)) / input.treatmentSample,
  );
  const z = inverseStandardNormal(1 - (1 - level) / 2);
  const diff = pB - pA;

  return {
    status: 'ok',
    value: {
      interval: {
        lower: Number(((diff - z * se) * 100).toFixed(2)),
        upper: Number(((diff + z * se) * 100).toFixed(2)),
        confidenceLevel: level,
        unit: 'percentage-points',
        methodId: 'unpooled-normal-wald-diff-proportions-v18',
      },
      unpooledSePp: Number((se * 100).toFixed(4)),
    },
    assumptions: [
      'Large-sample independent binary observations; unpooled variance SE = sqrt(pA(1-pA)/nA + pB(1-pB)/nB).',
    ],
    limitations: [
      'Approximate normal interval for absolute percentage-point difference — never relabeled as a relative-lift interval.',
    ],
  };
}

export function calculateSupportedTestStatistic(input: {
  controlSuccesses: number;
  controlSample: number;
  treatmentSuccesses: number;
  treatmentSample: number;
}): ExperimentCalcResult<{ zStatistic: number; pValue: number; pooledNullSePp: number }> {
  const ciCheck = calculateSupportedConfidenceInterval(input);
  if (ciCheck.status !== 'ok') {
    return { status: ciCheck.status, reasons: ciCheck.reasons };
  }

  const pA = input.controlSuccesses / input.controlSample;
  const pB = input.treatmentSuccesses / input.treatmentSample;
  const pPooled =
    (input.controlSuccesses + input.treatmentSuccesses) /
    (input.controlSample + input.treatmentSample);
  const se0 = Math.sqrt(
    pPooled * (1 - pPooled) * (1 / input.controlSample + 1 / input.treatmentSample),
  );
  if (se0 <= 0) {
    return {
      status: 'assumptions-not-met',
      reasons: ['Zero pooled variance; two-proportion z-statistic is undefined.'],
    };
  }
  const z = (pB - pA) / se0;
  const pValue = standardNormalTwoSidedPValue(z);

  return {
    status: 'ok',
    value: {
      zStatistic: Number(z.toFixed(4)),
      pValue: Number(pValue.toFixed(4)),
      pooledNullSePp: Number((se0 * 100).toFixed(4)),
    },
    assumptions: ['Two-sided fixed-horizon z-test using pooled null variance under H0: pA = pB.'],
    limitations: ['Valid only when protocol was pre-registered without interim peeking.'],
  };
}

export function evaluateStatisticalResult(input: {
  protocol: ExperimentProtocol;
  snapshot?: ExperimentResultSnapshot;
}): StatisticalResult {
  if (!input.snapshot) {
    return { status: 'unavailable', reasons: ['No observation result snapshot loaded for run.'] };
  }
  const snap = input.snapshot;
  const sourceResultRef: RevisionRef = { entityId: snap.id, revisionId: snap.revisionId };
  const protocolRef: RevisionRef = {
    entityId: input.protocol.id,
    revisionId: input.protocol.revisionId,
  };

  if (snap.kind === 'unsupported') {
    return { status: 'unsupported', reasons: [snap.reason] };
  }

  if (snap.kind === 'provider-native-verdict') {
    return {
      status: 'native-verdict',
      sourceResultRef,
      providerId: snap.providerId,
      verdict: snap.nativeVerdict,
      nativeMetricLabel: snap.nativeMetricLabel,
      nativeMethodDescription: snap.nativeMethodDescription,
      limitations: [
        ...snap.limitations,
        'Level 1 provider-native verdict preserved verbatim — raw samples, p-values, and confidence intervals are never fabricated.',
      ],
    };
  }

  if (snap.kind === 'qualitative') {
    return {
      status: 'qualitative-summary',
      sourceResultRef,
      summary: snap.qualitativeSummary,
      findingRefs: snap.findingRefs,
      limitations: snap.limitations,
    };
  }

  if (snap.kind === 'descriptive-comparative') {
    if (snap.controlAssignedUnits <= 0 || snap.treatmentAssignedUnits <= 0) {
      return { status: 'invalid-input', reasons: ['Zero denominator in descriptive comparison.'] };
    }
    const absDiff = Number((snap.treatmentValue - snap.controlValue).toFixed(2));
    const relDiff =
      snap.controlValue > 0
        ? Number((((snap.treatmentValue - snap.controlValue) / snap.controlValue) * 100).toFixed(2))
        : null;
    const secCtrDelta =
      snap.secondaryControlCtrPct !== undefined &&
      snap.secondaryControlCtrPct !== null &&
      snap.secondaryTreatmentCtrPct !== undefined &&
      snap.secondaryTreatmentCtrPct !== null
        ? Number((snap.secondaryTreatmentCtrPct - snap.secondaryControlCtrPct).toFixed(2))
        : null;

    return {
      status: 'descriptive-only',
      sourceResultRef,
      protocolRef,
      engineId: 'vas-descriptive-diff-v18',
      engineVersion: '18.0.0-fe',
      unitLabel: snap.unitLabel,
      controlValue: snap.controlValue,
      treatmentValue: snap.treatmentValue,
      absoluteDifference: absDiff,
      relativeDifferencePct: relDiff,
      secondaryCtrDeltaPp: secCtrDelta,
      limitations: [
        ...snap.limitations,
        'Descriptive aggregate difference only — unit-level variance is unavailable, so parametric confidence intervals and p-values are intentionally omitted.',
      ],
    };
  }

  // Binary Aggregate Snapshot
  const groupValidation = validateBinaryGroupObservations(snap.groups);
  if (!groupValidation.valid) {
    return { status: 'invalid-input', reasons: groupValidation.errors };
  }

  if (snap.groups.length !== 2) {
    return {
      status: 'unsupported',
      reasons: [
        `Multi-arm binary inference (${snap.groups.length} arms) is unsupported without a multiplicity-adjusted engine; no significance is fabricated.`,
      ],
    };
  }

  if (snap.experimentalUnit !== input.protocol.experimentalUnit) {
    return {
      status: 'unsupported',
      reasons: [
        `Incompatible experimental units: protocol specifies "${input.protocol.experimentalUnit}" whereas result snapshot reports "${snap.experimentalUnit}".`,
      ],
    };
  }

  const compat = validateMethodologyCompatibility({
    design: input.protocol.design,
    analysisMethod: input.protocol.analysisMethod,
    experimentalUnit: input.protocol.experimentalUnit,
    variantCount: snap.groups.length,
    stoppingRule: input.protocol.stoppingRule,
  });

  const control = snap.groups.find((g) => g.role === 'control') ?? snap.groups[0];
  const treatment = snap.groups.find((g) => g.role === 'treatment') ?? snap.groups[1];

  const pA = control.successes / control.analyzableUnits;
  const pB = treatment.successes / treatment.analyzableUnits;

  if (input.protocol.analysisMethod === 'descriptive') {
    return {
      status: 'descriptive-only',
      sourceResultRef,
      protocolRef,
      engineId: 'vas-descriptive-diff-v18',
      engineVersion: '18.0.0-fe',
      unitLabel: 'pp',
      controlValue: Number((pA * 100).toFixed(2)),
      treatmentValue: Number((pB * 100).toFixed(2)),
      absoluteDifference: Number(((pB - pA) * 100).toFixed(2)),
      relativeDifferencePct: calculateRelativeLift(pA, pB),
      secondaryCtrDeltaPp: null,
      limitations: [
        ...snap.limitations,
        `Descriptive mode selected for design "${input.protocol.design}" — inferential z-tests are withheld.`,
      ],
    };
  }

  if (!compat.compatible) {
    return { status: 'unsupported', reasons: compat.blockingReasons };
  }

  const ciRes = calculateSupportedConfidenceInterval({
    controlSuccesses: control.successes,
    controlSample: control.analyzableUnits,
    treatmentSuccesses: treatment.successes,
    treatmentSample: treatment.analyzableUnits,
    confidenceLevel: 0.95,
  });

  if (ciRes.status !== 'ok') {
    return {
      status:
        ciRes.status === 'blocked' || ciRes.status === 'incompatible'
          ? 'unsupported'
          : ciRes.status,
      reasons: ciRes.reasons,
    };
  }

  const testRes = calculateSupportedTestStatistic({
    controlSuccesses: control.successes,
    controlSample: control.analyzableUnits,
    treatmentSuccesses: treatment.successes,
    treatmentSample: treatment.analyzableUnits,
  });

  const absPp = Number(calculateAbsoluteEffect(pA, pB).toFixed(2));
  const relLift = calculateRelativeLift(pA, pB);
  const riskRatio = pA > 0 ? Number((pB / pA).toFixed(4)) : null;
  const cohensH = calculateCohensH(pA, pB);

  return {
    status: 'calculated',
    sourceResultRef,
    protocolRef,
    engineId: 'vas-freq-two-prop-v18',
    engineVersion: '18.0.0-fe',
    method: 'independent-proportions',
    controlRate: Number(pA.toFixed(6)),
    treatmentRate: Number(pB.toFixed(6)),
    controlRatePct: Number((pA * 100).toFixed(2)),
    treatmentRatePct: Number((pB * 100).toFixed(2)),
    absoluteEffectPp: absPp,
    relativeLiftPct: relLift,
    riskRatio,
    cohensH,
    zStatistic: testRes.status === 'ok' ? testRes.value.zStatistic : null,
    pValue: testRes.status === 'ok' ? testRes.value.pValue : null,
    unpooledSePp: ciRes.value.unpooledSePp,
    pooledNullSePp: testRes.status === 'ok' ? testRes.value.pooledNullSePp : 0,
    absoluteEffectInterval: ciRes.value.interval,
    assumptions: [...ciRes.assumptions, ...(testRes.status === 'ok' ? testRes.assumptions : [])],
    limitations: [...snap.limitations, ...ciRes.limitations],
  };
}

// ============================================================================
// 6. SAMPLE RATIO MISMATCH, STOPPING, GUARDRAILS & VALIDITY GATES (Sections 22–26)
// ============================================================================

export function evaluateSampleRatioMismatch(input: {
  plannedControlRatio: number | null;
  snapshot?: ExperimentResultSnapshot;
}): SampleRatioMismatchEvaluation {
  if (
    !input.snapshot ||
    input.snapshot.kind !== 'binary-aggregate' ||
    input.snapshot.groups.length !== 2 ||
    input.plannedControlRatio === null ||
    input.plannedControlRatio <= 0 ||
    input.plannedControlRatio >= 1
  ) {
    return {
      status: 'not-applicable',
      plannedControlRatio: input.plannedControlRatio,
      observedControlShare: null,
      totalAssignedUnits: 0,
      expectedCounts: [],
      observedCounts: [],
      chiSquareStatistic: null,
      degreesOfFreedom: null,
      pValue: null,
      mismatchFlagged: false,
      summary:
        'Sample Ratio Mismatch check requires planned two-arm allocation ratios and observed assigned-unit counts.',
    };
  }

  const control =
    input.snapshot.groups.find((g) => g.role === 'control') ?? input.snapshot.groups[0];
  const treatment =
    input.snapshot.groups.find((g) => g.role === 'treatment') ?? input.snapshot.groups[1];

  // Section 23 Rule: Test strictly on ASSIGNED units, never conversion/success counts!
  const obsA = control.assignedUnits;
  const obsB = treatment.assignedUnits;
  const total = obsA + obsB;

  const expA = total * input.plannedControlRatio;
  const expB = total * (1 - input.plannedControlRatio);

  if (total <= 0 || expA < 5 || expB < 5) {
    return {
      status: 'insufficient-counts',
      plannedControlRatio: input.plannedControlRatio,
      observedControlShare: total > 0 ? Number((obsA / total).toFixed(4)) : null,
      totalAssignedUnits: total,
      expectedCounts: [expA, expB],
      observedCounts: [obsA, obsB],
      chiSquareStatistic: null,
      degreesOfFreedom: null,
      pValue: null,
      mismatchFlagged: false,
      summary: 'Expected assigned counts < 5; asymptotic chi-square SRM test is omitted.',
    };
  }

  const chiSq = ((obsA - expA) * (obsA - expA)) / expA + ((obsB - expB) * (obsB - expB)) / expB;
  // Exact identity for df = 1: P(ChiSq_1 >= x) = 2 * (1 - Phi(sqrt(x)))
  const pVal = standardNormalTwoSidedPValue(Math.sqrt(chiSq));
  const mismatchFlagged = pVal < 0.001;
  const observedShare = Number((obsA / total).toFixed(4));

  return {
    status: 'checked',
    plannedControlRatio: input.plannedControlRatio,
    observedControlShare: observedShare,
    totalAssignedUnits: total,
    expectedCounts: [Number(expA.toFixed(1)), Number(expB.toFixed(1))],
    observedCounts: [obsA, obsB],
    chiSquareStatistic: Number(chiSq.toFixed(3)),
    degreesOfFreedom: 1,
    pValue: Number(pVal.toFixed(5)),
    mismatchFlagged,
    summary: mismatchFlagged
      ? `Potential Sample Ratio Mismatch detected (observed ${(observedShare * 100).toFixed(1)}% vs planned ${(input.plannedControlRatio * 100).toFixed(1)}%, Chi-Sq = ${chiSq.toFixed(2)}, p = ${pVal.toFixed(5)}) — investigate assignment pipeline rather than deleting observations.`
      : `Assigned units (${obsA.toLocaleString()} vs ${obsB.toLocaleString()}) align with planned ${(input.plannedControlRatio * 100).toFixed(0)}/${((1 - input.plannedControlRatio) * 100).toFixed(0)} allocation (Chi-Sq = ${chiSq.toFixed(2)}, p = ${pVal.toFixed(4)}). Balanced counts alone do not prove randomization.`,
  };
}

export function evaluateAssignmentIntegrity(input: {
  protocol: ExperimentProtocol;
  srm: SampleRatioMismatchEvaluation;
  deviations: readonly ProtocolDeviationRecord[];
}): { valid: boolean; summary: string } {
  if (input.srm.mismatchFlagged) {
    return { valid: false, summary: input.srm.summary };
  }
  const assignDev = input.deviations.find((d) =>
    d.affectedComponent.toLowerCase().includes('assignment'),
  );
  if (assignDev && assignDev.materiality === 'material-invalidating') {
    return { valid: false, summary: assignDev.observedDifference };
  }
  return { valid: true, summary: input.srm.summary };
}

export function evaluateStoppingRule(input: {
  protocol: ExperimentProtocol;
  snapshot?: ExperimentResultSnapshot;
  deviations: readonly ProtocolDeviationRecord[];
}): { adhered: boolean; status: 'passed' | 'warning' | 'blocked'; explanation: string } {
  const earlyStopDev = input.deviations.find((d) =>
    d.affectedComponent.toLowerCase().includes('stopping'),
  );
  if (earlyStopDev) {
    return {
      adhered: false,
      status: earlyStopDev.materiality === 'material-invalidating' ? 'blocked' : 'warning',
      explanation: `Unplanned stopping deviation: ${earlyStopDev.observedDifference} — validity review required.`,
    };
  }

  if (input.protocol.stoppingRule.kind === 'fixed-horizon') {
    const target = input.protocol.stoppingRule.targetSample;
    if (
      target &&
      input.snapshot?.kind === 'binary-aggregate' &&
      input.snapshot.groups.reduce((a, g) => a + g.analyzableUnits, 0) < target
    ) {
      return {
        adhered: false,
        status: 'warning',
        explanation: `Analyzable sample has not yet reached pre-specified fixed-horizon target (${target.toLocaleString()} total units); interim peeking cannot declare a confirmatory winner.`,
      };
    }
  }

  return {
    adhered: true,
    status: 'passed',
    explanation: 'Pre-specified stopping governance respected.',
  };
}

export function evaluateGuardrails(guardrails: readonly ExperimentGuardrailEvaluation[]): {
  allMandatorySatisfied: boolean;
  hasBreach: boolean;
  hasUncertainMandatory: boolean;
  blockingReasons: readonly string[];
} {
  const blockingReasons: string[] = [];
  let hasBreach = false;
  let hasUncertainMandatory = false;

  for (const g of guardrails) {
    if (g.outcome === 'breached') {
      hasBreach = true;
      if (g.mandatory) {
        blockingReasons.push(`[MANDATORY GUARDRAIL BREACHED — ${g.label}] ${g.explanation}`);
      }
    } else if (
      g.mandatory &&
      (g.outcome === 'uncertain' || g.outcome === 'not-measured' || g.outcome === 'review-required')
    ) {
      hasUncertainMandatory = true;
      blockingReasons.push(
        `[MANDATORY GUARDRAIL ${g.outcome.toUpperCase()} — ${g.label}] Absence of detected harm is not proof of safety: ${g.explanation}`,
      );
    }
  }

  return {
    allMandatorySatisfied: blockingReasons.length === 0,
    hasBreach,
    hasUncertainMandatory,
    blockingReasons,
  };
}

export function detectProtocolDeviation(
  variables: readonly VariableComparison[],
  deviations: readonly ProtocolDeviationRecord[],
): { hasMaterialDeviation: boolean; summaries: readonly string[] } {
  const summaries: string[] = [];
  for (const v of variables) {
    if (v.observedState === 'deviation' || v.observedState === 'uncontrolled') {
      summaries.push(`Unexpected variable change on "${v.variableLabel}" (${v.observedState}).`);
    }
  }
  for (const d of deviations) {
    if (d.materiality !== 'minor-documented') {
      summaries.push(`[${d.materiality}] ${d.observedDifference}`);
    }
  }
  return {
    hasMaterialDeviation:
      variables.some(
        (v) => v.observedState === 'deviation' || v.observedState === 'uncontrolled',
      ) || deviations.some((d) => d.materiality === 'material-invalidating'),
    summaries,
  };
}

export function evaluateValidityGates(
  gates: readonly ValidityGateEvaluation[],
  design: ExperimentProtocol['design'],
): {
  overallValidity: ExperimentValidityAssessment['overallValidity'];
  permittedInterpretation: ExperimentValidityAssessment['permittedInterpretation'];
  blockingGateIds: readonly ID[];
  unknownMandatoryGateIds: readonly ID[];
} {
  const blockingGateIds = gates
    .filter((g) => g.mandatory && g.outcome === 'blocked')
    .map((g) => g.id);
  const unknownMandatoryGateIds = gates
    .filter((g) => g.mandatory && (g.outcome === 'unknown' || g.outcome === 'not-evaluated'))
    .map((g) => g.id);
  const hasWarnings = gates.some((g) => g.outcome === 'warning');

  if (blockingGateIds.length > 0) {
    return {
      overallValidity: 'invalid',
      permittedInterpretation: 'none',
      blockingGateIds,
      unknownMandatoryGateIds,
    };
  }
  if (unknownMandatoryGateIds.length > 0) {
    return {
      overallValidity: 'pending',
      permittedInterpretation: 'none',
      blockingGateIds,
      unknownMandatoryGateIds,
    };
  }
  if (design === 'before-after' || design === 'matched-comparison') {
    return {
      overallValidity: 'limited',
      permittedInterpretation: design === 'matched-comparison' ? 'associational' : 'descriptive',
      blockingGateIds,
      unknownMandatoryGateIds,
    };
  }
  if (design === 'qualitative') {
    return {
      overallValidity: hasWarnings ? 'limited' : 'valid',
      permittedInterpretation: 'qualitative',
      blockingGateIds,
      unknownMandatoryGateIds,
    };
  }
  if (design === 'provider-undisclosed') {
    return {
      overallValidity: 'limited',
      permittedInterpretation: 'descriptive',
      blockingGateIds,
      unknownMandatoryGateIds,
    };
  }

  return {
    overallValidity: hasWarnings ? 'limited' : 'valid',
    permittedInterpretation: hasWarnings ? 'associational' : 'causal-within-assumptions',
    blockingGateIds,
    unknownMandatoryGateIds,
  };
}

// ============================================================================
// 7. PRACTICAL SIGNIFICANCE, OUTCOME & SCIENTIFIC DECISION GATE (Sections 21, 33, 34)
// ============================================================================

export function assessPracticalSignificance(input: {
  statResult: StatisticalResult;
  validity: ExperimentValidityAssessment['overallValidity'];
  minimumUsefulEffectPp: number | null;
  equivalenceMarginPp?: number | null;
  acceptableHarmThresholdPp?: number;
  guardrails: readonly ExperimentGuardrailEvaluation[];
  implementationBurdenNote?: string;
}): PracticalSignificanceAssessment {
  const burden =
    input.implementationBurdenNote ?? 'Low-to-moderate packaging/editorial update burden.';
  const grd = evaluateGuardrails(input.guardrails);

  if (input.validity === 'invalid') {
    return {
      state: 'invalid',
      minimumUsefulEffectPp: input.minimumUsefulEffectPp,
      observedEffectPp: null,
      intervalLowerPp: null,
      intervalUpperPp: null,
      mandatoryGuardrailsSatisfied: grd.allMandatorySatisfied,
      implementationBurdenNote: burden,
      summary: 'Experiment is methodologically invalid; practical effectiveness cannot be claimed.',
    };
  }

  if (input.statResult.status !== 'calculated') {
    return {
      state: 'not-assessable',
      minimumUsefulEffectPp: input.minimumUsefulEffectPp,
      observedEffectPp: null,
      intervalLowerPp: null,
      intervalUpperPp: null,
      mandatoryGuardrailsSatisfied: grd.allMandatorySatisfied,
      implementationBurdenNote: burden,
      summary:
        'Quantitative confidence interval is unavailable for this study type; evaluate descriptively with caution.',
    };
  }

  const obs = input.statResult.absoluteEffectPp;
  const ci = input.statResult.absoluteEffectInterval;
  const mue = input.minimumUsefulEffectPp ?? 0.5;
  const harmLimit = -Math.abs(input.acceptableHarmThresholdPp ?? 0.25);

  if (!ci) {
    return {
      state: 'not-assessable',
      minimumUsefulEffectPp: mue,
      observedEffectPp: obs,
      intervalLowerPp: null,
      intervalUpperPp: null,
      mandatoryGuardrailsSatisfied: grd.allMandatorySatisfied,
      implementationBurdenNote: burden,
      summary: 'Uncertainty interval unavailable.',
    };
  }

  if (
    input.equivalenceMarginPp &&
    input.equivalenceMarginPp > 0 &&
    ci.lower >= -input.equivalenceMarginPp &&
    ci.upper <= input.equivalenceMarginPp
  ) {
    return {
      state: 'equivalent-within-margin',
      minimumUsefulEffectPp: mue,
      observedEffectPp: obs,
      intervalLowerPp: ci.lower,
      intervalUpperPp: ci.upper,
      mandatoryGuardrailsSatisfied: grd.allMandatorySatisfied,
      implementationBurdenNote: burden,
      summary: `95% CI [${ci.lower} pp, ${ci.upper} pp] lies wholly inside pre-specified equivalence margin (±${input.equivalenceMarginPp} pp).`,
    };
  }

  if (ci.upper <= 0 || (obs < 0 && ci.lower <= harmLimit)) {
    return {
      state: 'possible-meaningful-harm',
      minimumUsefulEffectPp: mue,
      observedEffectPp: obs,
      intervalLowerPp: ci.lower,
      intervalUpperPp: ci.upper,
      mandatoryGuardrailsSatisfied: grd.allMandatorySatisfied,
      implementationBurdenNote: burden,
      summary: `Observed effect (${obs} pp, 95% CI [${ci.lower}, ${ci.upper}] pp) indicates negative effect or plausible meaningful harm.`,
    };
  }

  if (ci.lower >= mue) {
    return {
      state: 'meaningful-benefit-supported',
      minimumUsefulEffectPp: mue,
      observedEffectPp: obs,
      intervalLowerPp: ci.lower,
      intervalUpperPp: ci.upper,
      mandatoryGuardrailsSatisfied: grd.allMandatorySatisfied,
      implementationBurdenNote: burden,
      summary: grd.allMandatorySatisfied
        ? `Lower 95% CI bound (+${ci.lower} pp) exceeds pre-specified minimum useful effect (+${mue} pp) with mandatory guardrails satisfied.`
        : `Primary effect exceeds +${mue} pp, but mandatory guardrail breach/uncertainty blocks adoption.`,
    };
  }

  if (ci.lower > 0 && ci.upper < mue) {
    return {
      state: 'statistically-detectable-but-practically-small',
      minimumUsefulEffectPp: mue,
      observedEffectPp: obs,
      intervalLowerPp: ci.lower,
      intervalUpperPp: ci.upper,
      mandatoryGuardrailsSatisfied: grd.allMandatorySatisfied,
      implementationBurdenNote: burden,
      summary: `Statistically positive (95% CI [+${ci.lower}, +${ci.upper}] pp > 0), but entire interval falls below practical threshold (+${mue} pp) — no automatic adoption.`,
    };
  }

  if (ci.lower > 0 && ci.lower < mue && ci.upper >= mue) {
    return {
      state: 'positive-but-practical-benefit-uncertain',
      minimumUsefulEffectPp: mue,
      observedEffectPp: obs,
      intervalLowerPp: ci.lower,
      intervalUpperPp: ci.upper,
      mandatoryGuardrailsSatisfied: grd.allMandatorySatisfied,
      implementationBurdenNote: burden,
      summary: `Statistically positive (+${obs} pp), but lower bound (+${ci.lower} pp) is below the +${mue} pp practical usefulness threshold.`,
    };
  }

  return {
    state: 'inconclusive',
    minimumUsefulEffectPp: mue,
    observedEffectPp: obs,
    intervalLowerPp: ci.lower,
    intervalUpperPp: ci.upper,
    mandatoryGuardrailsSatisfied: grd.allMandatorySatisfied,
    implementationBurdenNote: burden,
    summary: `Point estimate is ${obs >= 0 ? '+' : ''}${obs} pp, but 95% CI [${ci.lower}, +${ci.upper}] pp spans zero and includes possible harm — non-significance is inconclusive, NEVER proof of equivalence.`,
  };
}

export function interpretSupportedOutcome(input: {
  statResult: StatisticalResult;
  validityEval: ReturnType<typeof evaluateValidityGates>;
  practical: PracticalSignificanceAssessment;
}): ExperimentOutcome {
  if (input.validityEval.overallValidity === 'invalid') {
    return 'not-interpretable';
  }
  if (input.validityEval.overallValidity === 'pending') {
    return 'pending';
  }
  if (input.statResult.status === 'unavailable') {
    return 'pending';
  }
  if (input.statResult.status === 'native-verdict') {
    return 'inconclusive';
  }
  if (input.statResult.status === 'descriptive-only') {
    return input.statResult.absoluteDifference > 0 ? 'inconclusive' : 'not-supported';
  }
  if (input.practical.state === 'equivalent-within-margin') {
    return 'equivalent';
  }
  if (input.practical.state === 'meaningful-benefit-supported') {
    return 'supported';
  }
  if (
    input.practical.state === 'possible-meaningful-harm' &&
    input.statResult.status === 'calculated' &&
    (input.statResult.absoluteEffectInterval?.upper ?? 1) <= 0
  ) {
    return 'not-supported';
  }
  return 'inconclusive';
}

export function validateApplicabilityScope(envelope?: ApplicabilityEnvelope | null): {
  valid: boolean;
  errors: readonly string[];
} {
  if (!envelope) {
    return { valid: false, errors: ['Missing Applicability Envelope.'] };
  }
  const errors: string[] = [];
  if (envelope.platformRefs.length === 0) errors.push('Specify at least one tested platform.');
  if (envelope.contentFormats.length === 0) errors.push('Specify at least one content format.');
  if (!envelope.populationScope.trim()) errors.push('Population scope is required.');
  if (envelope.applicableConditions.length === 0) {
    errors.push('List explicit applicable conditions.');
  }
  if (envelope.excludedConditions.length === 0) {
    errors.push('List explicit excluded contexts to prevent global over-generalization.');
  }
  return { valid: errors.length === 0, errors };
}

export function evaluateDecisionEligibility(input: {
  protocol: ExperimentProtocol;
  validityEval: ReturnType<typeof evaluateValidityGates>;
  outcome: ExperimentOutcome;
  practical: PracticalSignificanceAssessment;
  guardrails: readonly ExperimentGuardrailEvaluation[];
  applicability?: ApplicabilityEnvelope | null;
  replications: readonly ReplicationLink[];
}): {
  adoptEligible: boolean;
  adoptBlockingReasons: readonly string[];
  recommendedDecision: ExperimentDecisionKind;
  permittedDecisions: readonly ExperimentDecisionKind[];
} {
  const adoptBlockingReasons: string[] = [];
  const grd = evaluateGuardrails(input.guardrails);
  const appCheck = validateApplicabilityScope(input.applicability);

  if (input.protocol.status !== 'locked') {
    adoptBlockingReasons.push('Protocol is not locked.');
  }
  if (input.protocol.analysisRole !== 'confirmatory') {
    adoptBlockingReasons.push(
      `Analysis role is "${input.protocol.analysisRole}" (not pre-registered confirmatory).`,
    );
  }
  if (input.validityEval.overallValidity !== 'valid') {
    adoptBlockingReasons.push(
      `Overall validity is "${input.validityEval.overallValidity}" (requires "valid").`,
    );
  }
  if (input.validityEval.unknownMandatoryGateIds.length > 0) {
    adoptBlockingReasons.push(
      `Unknown mandatory validity gate(s): ${input.validityEval.unknownMandatoryGateIds.join(', ')}.`,
    );
  }
  if (input.outcome !== 'supported') {
    adoptBlockingReasons.push(`Experimental outcome is "${input.outcome}" (requires "supported").`);
  }
  if (input.practical.state !== 'meaningful-benefit-supported') {
    adoptBlockingReasons.push(
      `Practical significance is "${input.practical.state}" (trivial or uncertain benefits cannot auto-adopt).`,
    );
  }
  if (!grd.allMandatorySatisfied) {
    adoptBlockingReasons.push(...grd.blockingReasons);
  }
  if (!appCheck.valid) {
    adoptBlockingReasons.push(...appCheck.errors);
  }

  const hasContradictoryReplication = input.replications.some(
    (r) => r.assessment === 'contradicted',
  );
  if (hasContradictoryReplication) {
    adoptBlockingReasons.push(
      'Contradictory replication detected — restrict applicability or re-evaluate before broad adoption.',
    );
  }

  const adoptEligible = adoptBlockingReasons.length === 0;
  let recommendedDecision: ExperimentDecisionKind = 'defer';

  if (adoptEligible) {
    recommendedDecision = 'adopt';
  } else if (!grd.allMandatorySatisfied || input.validityEval.overallValidity === 'invalid') {
    recommendedDecision = input.outcome === 'not-supported' || grd.hasBreach ? 'reject' : 'retest';
  } else if (hasContradictoryReplication || input.validityEval.overallValidity === 'limited') {
    recommendedDecision = 'restrict';
  } else if (input.outcome === 'inconclusive') {
    recommendedDecision = 'retest';
  }

  const permittedDecisions: ExperimentDecisionKind[] = adoptEligible
    ? ['adopt', 'restrict', 'request-replication', 'retest', 'defer', 'reject']
    : ['restrict', 'request-replication', 'retest', 'defer', 'reject'];

  return {
    adoptEligible,
    adoptBlockingReasons,
    recommendedDecision,
    permittedDecisions,
  };
}

// ============================================================================
// 8. REPLICATION, CONTRADICTIONS, COLLISIONS & GOVERNANCE (Sections 27–35 & 38)
// ============================================================================

export function validateReplicationComparability(input: {
  link: ReplicationLink;
  originalMetricId: ID;
  relatedMetricId: ID;
  originalUnit: string;
  relatedUnit: string;
}): {
  canShareForestAxis: boolean;
  poolingPermitted: false;
  reason: string;
} {
  if (
    input.link.comparability === 'incompatible' ||
    input.originalMetricId !== input.relatedMetricId ||
    input.originalUnit !== input.relatedUnit
  ) {
    return {
      canShareForestAxis: false,
      poolingPermitted: false,
      reason:
        'Studies use incompatible metrics, units, or study designs — excluded from shared quantitative axis and never automatically pooled.',
    };
  }
  return {
    canShareForestAxis: true,
    poolingPermitted: false,
    reason:
      'Compatible percentage-point effect scale for side-by-side Forest Plot inspection; automatic meta-analytic pooling remains disabled.',
  };
}

export function compareReplicationContexts(links: readonly ReplicationLink[]): {
  hasContradiction: boolean;
  consistentCount: number;
  contradictedCount: number;
} {
  return {
    hasContradiction: links.some((l) => l.assessment === 'contradicted'),
    consistentCount: links.filter((l) => l.assessment === 'consistent').length,
    contradictedCount: links.filter((l) => l.assessment === 'contradicted').length,
  };
}

export function detectContradictoryResults(
  links: readonly ReplicationLink[],
): readonly ReplicationLink[] {
  return links.filter(
    (l) => l.assessment === 'contradicted' || l.assessment === 'context-dependent',
  );
}

export function detectExperimentCollision(
  experiments: readonly {
    record: ExperimentRecord;
    protocol: ExperimentProtocol;
    activeWindowStart?: string;
    activeWindowEnd?: string;
  }[],
): readonly ExperimentCollisionFinding[] {
  const findings: ExperimentCollisionFinding[] = [];
  for (let i = 0; i < experiments.length; i++) {
    for (let j = i + 1; j < experiments.length; j++) {
      const a = experiments[i];
      const b = experiments[j];
      if (a.record.workspaceId !== b.record.workspaceId) continue;

      const sharedPubs = a.record.publicationIds.filter((p) => b.record.publicationIds.includes(p));
      if (sharedPubs.length === 0) continue;

      const startA = a.activeWindowStart ?? '2026-11-01';
      const endA = a.activeWindowEnd ?? '2026-11-29';
      const startB = b.activeWindowStart ?? '2026-11-01';
      const endB = b.activeWindowEnd ?? '2026-11-29';
      const windowsOverlap = startA <= endB && startB <= endA;

      if (windowsOverlap) {
        findings.push({
          id: `col-${a.record.id}-${b.record.id}`,
          workspaceId: a.record.workspaceId,
          experimentAId: a.record.id,
          experimentBId: b.record.id,
          sharedPublicationIds: sharedPubs,
          overlappingWindowSummary: `${startA > startB ? startA : startB} → ${endA < endB ? endA : endB}`,
          sharedTargets: [
            `Shared publication(s): ${sharedPubs.join(', ')}`,
            `Domains: ${a.record.domain} vs ${b.record.domain}`,
          ],
          outcome: 'mutually-exclusive-design-required',
          attributionRiskSummary:
            'Potential attribution ambiguity if concurrent interventions on the same publication are not independently assigned or modeled as a factorial design.',
          proposedRemedies: [
            'Separate testing windows sequentially',
            'Combine interventions into an explicitly labeled bundled comparison',
            'Model as a 2×2 factorial design if provider supports orthogonal assignment',
            'Defer one experiment until primary review completes',
          ],
        });
      }
    }
  }
  return findings;
}

export function validateExperimentLifecycleTransition(input: {
  current: ExperimentLifecycle;
  next: ExperimentLifecycle;
  protocolLocked: boolean;
}): { allowed: boolean; reason?: string } {
  const allowedNext: Record<ExperimentLifecycle, readonly ExperimentLifecycle[]> = {
    draft: ['under-review', 'approved', 'archived'],
    'under-review': ['draft', 'approved', 'cancelled'],
    approved: ['running', 'cancelled', 'archived'],
    running: ['paused', 'completed', 'cancelled'],
    paused: ['running', 'completed', 'cancelled'],
    completed: ['archived'],
    cancelled: ['draft', 'archived'],
    archived: [],
  };

  if ((input.next === 'approved' || input.next === 'running') && !input.protocolLocked) {
    return {
      allowed: false,
      reason: 'Protocol must be locked before approving or starting a simulated run.',
    };
  }

  if (!allowedNext[input.current].includes(input.next)) {
    return {
      allowed: false,
      reason: `Invalid operational lifecycle transition from "${input.current}" to "${input.next}".`,
    };
  }

  return { allowed: true };
}

export function createExperimentDecisionReceipt(input: {
  id: ID;
  workspaceId: ID;
  experimentRef: RevisionRef;
  protocolRef: RevisionRef;
  resultRef: RevisionRef;
  validityAssessmentRef: RevisionRef;
  outcome: ExperimentOutcome;
  decision: ExperimentDecisionKind;
  eligibility: ReturnType<typeof evaluateDecisionEligibility>;
  applicabilityRef: RevisionRef | null;
  evidenceRefs: readonly RevisionRef[];
  guardrailRefs: readonly RevisionRef[];
  rationale: string;
  limitations: readonly string[];
  decidedBy: string;
  decidedAtIso: string;
  supersedesDecisionId?: ID;
}): ExperimentCalcResult<ExperimentDecisionReceipt> {
  if (!input.rationale.trim()) {
    return {
      status: 'invalid-input',
      reasons: ['Scientific decision receipt requires an explicit human rationale.'],
    };
  }
  if (input.decision === 'adopt' && !input.eligibility.adoptEligible) {
    return {
      status: 'blocked',
      reasons: input.eligibility.adoptBlockingReasons,
    };
  }

  return {
    status: 'ok',
    value: {
      id: input.id,
      workspaceId: input.workspaceId,
      experimentRef: input.experimentRef,
      protocolRef: input.protocolRef,
      resultRef: input.resultRef,
      validityAssessmentRef: input.validityAssessmentRef,
      outcome: input.outcome,
      decision: input.decision,
      applicabilityRef: input.applicabilityRef,
      evidenceRefs: input.evidenceRefs,
      guardrailRefs: input.guardrailRefs,
      rationale: input.rationale.trim(),
      limitations: input.limitations,
      decidedBy: input.decidedBy.trim() || 'Lead Scientific Reviewer',
      decidedAt: input.decidedAtIso,
      historicalStatus: 'current-active',
      supersedesDecisionId: input.supersedesDecisionId,
    },
    assumptions: [
      'Append-only scientific decision receipt; does not authorize production or publishing.',
    ],
    limitations: input.limitations,
  };
}

export function detectStaleExperimentDecision(input: {
  receipt: ExperimentDecisionReceipt;
  currentProtocolRevisionId: string;
  currentResultRevisionId: string;
  hasNewContradictoryReplication: boolean;
  driftTriggerNote?: string;
}): {
  stale: boolean;
  reasons: readonly string[];
} {
  const reasons: string[] = [];
  if (input.receipt.protocolRef.revisionId !== input.currentProtocolRevisionId) {
    reasons.push(
      `Decision receipt "${input.receipt.id}" pins ${input.receipt.protocolRef.revisionId}, whereas active protocol is ${input.currentProtocolRevisionId}.`,
    );
  }
  if (input.receipt.resultRef.revisionId !== input.currentResultRevisionId) {
    reasons.push(
      `Decision receipt "${input.receipt.id}" pins result ${input.receipt.resultRef.revisionId}, whereas active snapshot is ${input.currentResultRevisionId}.`,
    );
  }
  if (input.hasNewContradictoryReplication) {
    reasons.push('Subsequent contradictory replication requires scope re-evaluation.');
  }
  if (input.driftTriggerNote) {
    reasons.push(input.driftTriggerNote);
  }
  return { stale: reasons.length > 0, reasons };
}

export function validateExperimentHandoff(input: {
  handoff: ExperimentHandoff;
  receipt?: ExperimentDecisionReceipt;
  currentExperimentRevisionId: string;
}): {
  valid: boolean;
  reasons: readonly string[];
} {
  const reasons: string[] = [];
  if (!input.receipt || input.receipt.id !== input.handoff.decisionReceiptId) {
    reasons.push('Handoff requires a recorded human ExperimentDecisionReceipt.');
  }
  if (input.handoff.experimentRef.revisionId !== input.currentExperimentRevisionId) {
    reasons.push(
      `Stale experiment revision (${input.handoff.experimentRef.revisionId} vs ${input.currentExperimentRevisionId}).`,
    );
  }
  if (input.handoff.targetModule === 'learning' && !input.handoff.applicabilityRef?.entityId) {
    reasons.push(
      'Learning Candidate handoff requires an explicit ApplicabilityEnvelope reference.',
    );
  }
  if (!input.handoff.requestedAction.trim()) {
    reasons.push('Requested action summary is required.');
  }
  return { valid: reasons.length === 0, reasons };
}

export function prepareExperimentBridgeProposal(input: {
  id: ID;
  experiment: ExperimentRecord;
  handoff: ExperimentHandoff;
  evidencePassportId: ID;
}): ActionProposal {
  const routeMeta = EXPERIMENT_TARGET_TO_ACTION_MODULE[input.handoff.targetModule];
  return {
    id: input.id,
    revisionId: 'ap-exp-v18-rev-1',
    workspaceId: input.experiment.workspaceId,
    title: `[${input.experiment.id} → ${input.handoff.targetModule}] ${input.experiment.title}`,
    destinationModule: routeMeta.module,
    destinationHref: routeMeta.href,
    targetRef: {
      entityId: input.experiment.currentProtocolRef.entityId,
      revisionId: input.experiment.currentProtocolRef.revisionId,
      module: 'Analyze',
    },
    currentCanonicalTargetRevisionId: input.experiment.currentProtocolRef.revisionId,
    evidenceIds: [input.evidencePassportId],
    findingRefs: [
      {
        entityId: input.experiment.id,
        revisionId: input.experiment.revisionId,
        module: 'Analyze',
      },
    ],
    learningRecordRefs: [],
    summary: input.handoff.requestedAction,
    rationale: `Governed by Scientific Decision Receipt ${input.handoff.decisionReceiptId} on ${input.experiment.id}@${input.experiment.revisionId}.`,
    expectedBenefit:
      'Scoped evidence-backed proposal routed to canonical owning module for review.',
    uncertainties: input.handoff.limitations,
    qualityGuardrails: [
      'Experiments never directly publishes, schedules capacity, or promotes Learning Records without destination review.',
    ],
    guardrailBlocked: false,
    requiresApproval: true,
    status: input.handoff.status === 'approved-for-preview' ? 'approved-for-handoff' : 'draft',
  };
}
