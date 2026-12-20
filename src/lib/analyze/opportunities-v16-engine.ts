import {
  addMoney,
  subtractMoney,
  calculateBreakEvenViews,
  fromMajor,
  major,
  money,
  multiply,
  percent,
} from '../shared/economics/money.ts';
// Pure TypeScript Analytical Engines for VAS Analyze — Opportunities V16 (Section 31).
// Owns all deterministic math, action-specific Hard Gates, Economics & Break-Even calculations,
// Transparent Priority MCDA, Pareto Dominance, Value of Information, Validation Readiness,
// Validation Feedback Loop, Benefit Overlap, Lifecycle Transitions, and Controlled Handoffs.

import type { ActionProposal, ID, RevisionRef } from './domain.ts';
import {
  OPPORTUNITY_TARGET_TO_ACTION_MODULE,
  type CriterionAssessment,
  type DuplicateCandidateFinding,
  type EconomicsScenario,
  type EconomicsScenarioInput,
  type EconomicsScenarioOutput,
  type EvidenceContradictionFinding,
  type FeasibilityAssessment,
  type HardGateEvaluation,
  type OpportunityAction,
  type OpportunityDecisionReceipt,
  type OpportunityEvidenceAssessment,
  type OpportunityEvidenceStatus,
  type OpportunityHandoff,
  type OpportunityKillCriterion,
  type OpportunitySignalItem,
  type OpportunityStatus,
  type OpportunityTransferabilityRecord,
  type OpportunityV16Record,
  type OpportunityValidationProposal,
  type OpportunityValidationResultRef,
  type OpportunityValueEstimate,
  type PriorityPolicy,
  type PriorityResult,
  type QualitativeVoIClassification,
  type RecoveryCandidateInput,
  type RecoveryMatrixQuad,
  type SubstitutionAlternative,
  type ValidationReadinessAssessment,
  type ValueOfInformationInput,
} from './opportunities-v16-domain.ts';

export type OpportunityCalcResult<T> =
  | {
      status: 'ok' | 'limited';
      value: T;
      limitations: readonly string[];
    }
  | {
      status: 'insufficient-data' | 'invalid-input' | 'incompatible' | 'blocked';
      reasons: readonly string[];
    };

// ============================================================================
// 1. SIGNAL RESOLUTION & DUPLICATE CANDIDATE GUARD (Sections 10 & 31)
// ============================================================================

export function validateSignalReferences(
  opportunity: OpportunityV16Record,
  signals: readonly OpportunitySignalItem[],
): { valid: boolean; missingSignalIds: readonly ID[]; crossWorkspaceIds: readonly ID[] } {
  const missingSignalIds: ID[] = [];
  const crossWorkspaceIds: ID[] = [];

  for (const ref of opportunity.signalRefs) {
    const match = signals.find((s) => s.id === ref.entityId);
    if (!match) {
      missingSignalIds.push(ref.entityId);
    } else if (match.workspaceId !== opportunity.workspaceId) {
      crossWorkspaceIds.push(ref.entityId);
    }
  }

  return {
    valid:
      opportunity.signalRefs.length > 0 &&
      missingSignalIds.length === 0 &&
      crossWorkspaceIds.length === 0,
    missingSignalIds,
    crossWorkspaceIds,
  };
}

export function resolveOpportunitySignals(
  opportunity: OpportunityV16Record,
  signals: readonly OpportunitySignalItem[],
): readonly OpportunitySignalItem[] {
  return opportunity.signalRefs
    .map((ref) =>
      signals.find((s) => s.id === ref.entityId && s.workspaceId === opportunity.workspaceId),
    )
    .filter((s): s is OpportunitySignalItem => Boolean(s));
}

export function detectDuplicateCandidates(
  opportunities: readonly OpportunityV16Record[],
): readonly DuplicateCandidateFinding[] {
  const findings: DuplicateCandidateFinding[] = [];
  const paired = new Set<string>();

  for (let i = 0; i < opportunities.length; i++) {
    for (let j = i + 1; j < opportunities.length; j++) {
      const a = opportunities[i];
      const b = opportunities[j];
      if (a.workspaceId !== b.workspaceId) continue;
      if (
        a.duplicateResolution === 'preserved-distinct' &&
        b.duplicateResolution === 'preserved-distinct'
      ) {
        continue;
      }

      const sharedDimensions: string[] = [];
      const sharedPubs = a.publicationRefs.some((pa) =>
        b.publicationRefs.some((pb) => pa.entityId === pb.entityId),
      );
      const sharedFindings = a.sourceFindingRefs.some((fa) =>
        b.sourceFindingRefs.some((fb) => fa.entityId === fb.entityId),
      );
      const sharedGoals = a.strategicGoalRefs.some((ga) =>
        b.strategicGoalRefs.some((gb) => ga.entityId === gb.entityId),
      );
      const sharedTags = a.interventionTags.some((t) => b.interventionTags.includes(t));

      if (sharedPubs) sharedDimensions.push('publication-scope');
      if (sharedFindings) sharedDimensions.push('source-finding');
      if (sharedGoals) sharedDimensions.push('strategic-objective');
      if (sharedTags) sharedDimensions.push('proposed-intervention');

      if (sharedPubs && sharedTags && (sharedFindings || sharedGoals)) {
        const key = [a.id, b.id].sort().join('::');
        if (!paired.has(key)) {
          paired.add(key);
          findings.push({
            id: `dup-${a.id}-${b.id}`,
            candidateIds: [a.id, b.id],
            sharedDimensions,
            summary: `Candidates "${a.id}" and "${b.id}" target overlapping publications and interventions (${sharedDimensions.join(', ')}) — review to link, consolidate, or preserve independently (never auto-merged).`,
          });
        }
      }
    }
  }

  return findings;
}

// ============================================================================
// 2. EVIDENCE GOVERNANCE, COMPARABILITY & CONTRADICTION DETECTOR (Section 12)
// ============================================================================

export function validateComparability(assessments: readonly OpportunityEvidenceAssessment[]): {
  comparable: boolean;
  status: 'matched' | 'partially-matched' | 'incompatible' | 'unknown';
  reasons: readonly string[];
} {
  if (assessments.length === 0) {
    return {
      comparable: false,
      status: 'unknown',
      reasons: ['No evidence assessments recorded for comparability verification.'],
    };
  }
  if (
    assessments.some(
      (a) => a.comparability === 'incompatible' || a.revisionAlignmentState === 'mismatch',
    )
  ) {
    return {
      comparable: false,
      status: 'incompatible',
      reasons: [
        'One or more evidence assessments have incompatible baselines or mismatched publication revisions.',
      ],
    };
  }
  if (
    assessments.some(
      (a) => a.comparability === 'partially-matched' || a.comparability === 'unknown',
    )
  ) {
    return {
      comparable: true,
      status: 'partially-matched',
      reasons: [
        'Baseline comparability is partially matched (e.g., unresolved traffic-source mix).',
      ],
    };
  }
  return { comparable: true, status: 'matched', reasons: [] };
}

export function detectEvidenceContradictions(
  opportunityId: ID,
  assessments: readonly OpportunityEvidenceAssessment[],
): EvidenceContradictionFinding | null {
  const scoped = assessments.filter((a) => a.opportunityRef.entityId === opportunityId);
  const supporting = scoped.filter((a) => a.direction === 'supporting');
  const opposing = scoped.filter((a) => a.direction === 'opposing');

  if (supporting.length > 0 && opposing.length > 0) {
    return {
      id: `econtr-${opportunityId}`,
      opportunityId,
      supportingAssessmentIds: supporting.map((s) => s.id),
      opposingAssessmentIds: opposing.map((o) => o.id),
      summary: `${supporting.length} supporting and ${opposing.length} opposing evidence item(s) coexist on ${opportunityId}; both remain visible without averaging or concealing counter-evidence.`,
    };
  }
  return null;
}

export function evaluateEvidenceAdequacy(
  opportunityId: ID,
  assessments: readonly OpportunityEvidenceAssessment[],
): {
  derivedStatus: OpportunityEvidenceStatus;
  supportingCount: number;
  opposingCount: number;
  contradiction: EvidenceContradictionFinding | null;
} {
  const scoped = assessments.filter((a) => a.opportunityRef.entityId === opportunityId);
  if (scoped.length === 0) {
    return {
      derivedStatus: 'not-assessed',
      supportingCount: 0,
      opposingCount: 0,
      contradiction: null,
    };
  }

  const supporting = scoped.filter((a) => a.direction === 'supporting');
  const opposing = scoped.filter((a) => a.direction === 'opposing');
  const contradiction = detectEvidenceContradictions(opportunityId, scoped);

  if (opposing.length > 0 && supporting.length === 0) {
    return {
      derivedStatus: 'contradicted',
      supportingCount: 0,
      opposingCount: opposing.length,
      contradiction,
    };
  }
  if (supporting.length > 0 && opposing.length > 0) {
    return {
      derivedStatus: 'mixed',
      supportingCount: supporting.length,
      opposingCount: opposing.length,
      contradiction,
    };
  }
  if (supporting.some((s) => s.adequacy === 'sufficient' && s.comparability === 'matched')) {
    return {
      derivedStatus: 'supported',
      supportingCount: supporting.length,
      opposingCount: 0,
      contradiction: null,
    };
  }
  if (supporting.some((s) => s.adequacy === 'limited' || s.adequacy === 'sufficient')) {
    return {
      derivedStatus: 'preliminary',
      supportingCount: supporting.length,
      opposingCount: 0,
      contradiction: null,
    };
  }
  return {
    derivedStatus: 'insufficient',
    supportingCount: supporting.length,
    opposingCount: opposing.length,
    contradiction,
  };
}

export function detectEvidenceDrift(input: {
  opportunity: OpportunityV16Record;
  invalidatedSourceEntityId: ID;
}): OpportunityV16Record {
  const affected =
    input.opportunity.signalRefs.some((r) => r.entityId === input.invalidatedSourceEntityId) ||
    input.opportunity.sourceFindingRefs.some(
      (r) => r.entityId === input.invalidatedSourceEntityId,
    ) ||
    input.opportunity.supportingEvidenceRefs.some(
      (r) => r.entityId === input.invalidatedSourceEntityId,
    );

  if (!affected) return input.opportunity;
  return {
    ...input.opportunity,
    freshness: 'stale',
    limitations: [
      `Marked stale: upstream reference "${input.invalidatedSourceEntityId}" changed or was invalidated; re-evaluation required.`,
      ...input.opportunity.limitations,
    ],
  };
}

// ============================================================================
// 3. ACTION-SCOPED HARD GATE ENGINE (Section 13 — Overrides Priority Scores!)
// ============================================================================

export function validateGateFreshness(gates: readonly HardGateEvaluation[]): {
  allFresh: boolean;
  staleGateIds: readonly ID[];
} {
  const staleGateIds = gates.filter((g) => g.mandatory && g.freshness === 'stale').map((g) => g.id);
  return { allFresh: staleGateIds.length === 0, staleGateIds };
}

export function evaluateHardGates(
  gates: readonly HardGateEvaluation[],
  opportunityId: ID,
  action: OpportunityAction,
): readonly HardGateEvaluation[] {
  return gates.filter((g) => g.opportunityRef.entityId === opportunityId && g.action === action);
}

export function evaluateActionEligibility(input: {
  opportunity: OpportunityV16Record;
  gates: readonly HardGateEvaluation[];
  action: OpportunityAction;
}): {
  action: OpportunityAction;
  eligible: boolean;
  requiresWarningAcknowledgement: boolean;
  blockingReasons: readonly string[];
  warnings: readonly string[];
} {
  const actionGates = evaluateHardGates(input.gates, input.opportunity.id, input.action);
  const blockingReasons: string[] = [];
  const warnings: string[] = [];

  if (
    input.opportunity.freshness === 'stale' &&
    (input.action === 'approve-for-validation' || input.action === 'approve-for-development')
  ) {
    blockingReasons.push(
      `Opportunity "${input.opportunity.id}" is marked stale; re-evaluate evidence and assumptions before approval.`,
    );
  }

  if (actionGates.length === 0 && input.action !== 'investigate') {
    blockingReasons.push(
      `Mandatory Hard Gates have not been evaluated for action "${input.action}".`,
    );
  }

  for (const g of actionGates) {
    if (g.mandatory && g.freshness === 'stale') {
      blockingReasons.push(
        `Stale mandatory ${g.gate} gate receipt ("${g.id}") requires re-evaluation.`,
      );
      continue;
    }
    if (g.outcome === 'block') {
      if (g.mandatory || !g.waivable) {
        blockingReasons.push(`[${g.gate.toUpperCase()} BLOCKED] ${g.reason}`);
      } else {
        warnings.push(`[${g.gate}] ${g.reason}`);
      }
    } else if (
      (g.outcome === 'unknown' || g.outcome === 'not-evaluated') &&
      g.mandatory &&
      input.action !== 'investigate'
    ) {
      // Section 13 Rule: Missing/unknown mandatory gate NEVER becomes a pass and blocks approval!
      blockingReasons.push(
        `[${g.gate.toUpperCase()} ${g.outcome.toUpperCase()}] Mandatory gate "${g.gate}" is ${g.outcome}: ${g.reason}`,
      );
    } else if (g.outcome === 'not-applicable' && !g.reason.trim()) {
      blockingReasons.push(`Gate "${g.gate}" marked not-applicable without a documented reason.`);
    } else if (g.outcome === 'warn') {
      warnings.push(`[${g.gate} warning] ${g.reason}`);
    }
  }

  const unacknowledgedWarnings = actionGates.some(
    (g) => g.outcome === 'warn' && g.mandatory && !g.acknowledgedByUser,
  );

  return {
    action: input.action,
    eligible:
      blockingReasons.length === 0 &&
      !(
        unacknowledgedWarnings &&
        (input.action === 'approve-for-validation' || input.action === 'approve-for-development')
      ),
    requiresWarningAcknowledgement: unacknowledgedWarnings,
    blockingReasons:
      unacknowledgedWarnings &&
      (input.action === 'approve-for-validation' || input.action === 'approve-for-development')
        ? [
            ...blockingReasons,
            'Mandatory gate warning(s) require explicit human acknowledgement before approval.',
          ]
        : blockingReasons,
    warnings,
  };
}

// ============================================================================
// 4. CONTENT RECOVERY MATRIX & TRANSFERABILITY (Sections 14 & 15)
// ============================================================================

export function classifyRecoveryCandidate(input: RecoveryCandidateInput): {
  quadrant: RecoveryMatrixQuad;
  exposureDeltaPct: number | null;
  viewingDeltaPp: number | null;
  ctrDeltaPp: number | null;
  summary: string;
} {
  // Section 14.1: Never treat CTR as exposure; require valid comparable impressions & viewing performance!
  if (
    !input.comparabilityValid ||
    input.exposureImpressions === null ||
    input.matchedBaselineImpressions === null ||
    input.matchedBaselineImpressions <= 0 ||
    input.observedAvgPctViewed === null ||
    input.matchedBaselineAvgPctViewed === null
  ) {
    return {
      quadrant: 'not-classifiable',
      exposureDeltaPct: null,
      viewingDeltaPp: null,
      ctrDeltaPp: null,
      summary:
        'Cannot classify recovery quadrant: required exposure (impressions/reach) or matched viewing baseline is missing or incomparable.',
    };
  }

  const exposureDeltaPct = Number(
    (
      ((input.exposureImpressions - input.matchedBaselineImpressions) /
        input.matchedBaselineImpressions) *
      100
    ).toFixed(1),
  );
  const viewingDeltaPp = Number(
    (input.observedAvgPctViewed - input.matchedBaselineAvgPctViewed).toFixed(1),
  );
  const ctrDeltaPp =
    input.observedCtrPct !== null && input.matchedBaselineCtrPct !== null
      ? Number((input.observedCtrPct - input.matchedBaselineCtrPct).toFixed(1))
      : null;

  const exposureBelow = exposureDeltaPct < 0;
  const viewingAbove = viewingDeltaPp >= 0;

  if (exposureBelow && viewingAbove) {
    return {
      quadrant: 'hidden-gem',
      exposureDeltaPct,
      viewingDeltaPp,
      ctrDeltaPp,
      summary: `Hidden Gem candidate: Exposure ${exposureDeltaPct}% below baseline while viewing retention is +${viewingDeltaPp} pp above matched cohort (packaging hypothesis remains preliminary, not proven).`,
    };
  }
  if (!exposureBelow && viewingAbove) {
    return {
      quadrant: 'expansion-candidate',
      exposureDeltaPct,
      viewingDeltaPp,
      ctrDeltaPp,
      summary: `Expansion candidate: Exposure (+${exposureDeltaPct}%) and viewing (+${viewingDeltaPp} pp) both exceed matched baseline.`,
    };
  }
  if (!exposureBelow && !viewingAbove) {
    return {
      quadrant: 'content-or-expectation-investigation',
      exposureDeltaPct,
      viewingDeltaPp,
      ctrDeltaPp,
      summary: `Content / Expectation Investigation: Above-baseline exposure (+${exposureDeltaPct}%) paired with below-baseline viewing (${viewingDeltaPp} pp).`,
    };
  }
  return {
    quadrant: 'low-priority-recovery-investigation',
    exposureDeltaPct,
    viewingDeltaPp,
    ctrDeltaPp,
    summary: `Low-Priority Recovery Investigation: Both exposure (${exposureDeltaPct}%) and viewing (${viewingDeltaPp} pp) trail matched baseline.`,
  };
}

export function assessTransferability(record: OpportunityTransferabilityRecord): {
  feasibleForValidation: boolean;
  blockingFactors: readonly string[];
} {
  const blockingFactors: string[] = [];
  if (record.rightsStatus === 'restricted' || record.rightsStatus === 'unknown') {
    blockingFactors.push(`Target platform/format rights are "${record.rightsStatus}".`);
  }
  if (record.transferStatus === 'blocked-by-constraints') {
    blockingFactors.push('Format constraints or scientific meaning-loss risk block transfer.');
  }
  return {
    feasibleForValidation: blockingFactors.length === 0,
    blockingFactors,
  };
}

// ============================================================================
// 5. OPPORTUNITY ECONOMICS SIMULATOR & BREAK-EVEN ENGINE (Section 17)
// ============================================================================

export function validateEconomicsInput(input: EconomicsScenarioInput): {
  valid: boolean;
  errors: readonly string[];
} {
  const errors: string[] = [];
  if (!Number.isFinite(input.baselineViews) || input.baselineViews < 0) {
    errors.push('Baseline views must be a finite non-negative number.');
  }
  if (!Number.isFinite(input.hypotheticalLiftPct) || input.hypotheticalLiftPct < -100) {
    errors.push('Hypothetical relative lift percentage cannot be below -100%.');
  }
  if (!Number.isFinite(input.revenuePerThousandViews) || input.revenuePerThousandViews < 0) {
    errors.push('Revenue per thousand views (RPM) must be finite and non-negative.');
  }
  if (!Number.isFinite(input.productionHours) || input.productionHours < 0) {
    errors.push('Production hours must be finite and non-negative.');
  }
  if (!Number.isFinite(input.timeValuePerHour) || input.timeValuePerHour < 0) {
    errors.push('Economic time value per hour must be finite and non-negative.');
  }
  if (!Number.isFinite(input.additionalCashExpenses) || input.additionalCashExpenses < 0) {
    errors.push('Additional cash expenses must be finite and non-negative.');
  }
  if (!input.currency.trim()) {
    errors.push('Currency code is required.');
  }
  if (!Number.isFinite(input.horizonDays) || input.horizonDays <= 0) {
    errors.push('Analysis horizon (days) must be positive.');
  }
  return { valid: errors.length === 0, errors };
}

export function calculateBreakEven(input: {
  currency?: string;
  estimatedEconomicCost: number;
  revenuePerThousandViews: number;
  baselineViews: number;
}): {
  breakEvenAdditionalViews: number | null;
  breakEvenLiftPct: number | null;
} {
  if (input.revenuePerThousandViews <= 0) {
    return { breakEvenAdditionalViews: null, breakEvenLiftPct: null };
  }
  const breakEvenAdditionalViews = calculateBreakEvenViews(
    fromMajor(input.estimatedEconomicCost, input.currency),
    money(0, input.currency),
    fromMajor(input.revenuePerThousandViews, input.currency),
    true,
    true,
  );
  if (breakEvenAdditionalViews === null)
    return { breakEvenAdditionalViews: null, breakEvenLiftPct: null };
  const breakEvenLiftPct =
    input.baselineViews > 0
      ? Number(((breakEvenAdditionalViews / input.baselineViews) * 100).toFixed(2))
      : null;

  return { breakEvenAdditionalViews, breakEvenLiftPct };
}

export function calculateEconomicsScenario(
  input: EconomicsScenarioInput,
): OpportunityCalcResult<EconomicsScenarioOutput> {
  const check = validateEconomicsInput(input);
  if (!check.valid) {
    return { status: 'invalid-input', reasons: check.errors };
  }

  const additionalViews = Number(
    ((input.baselineViews * input.hypotheticalLiftPct) / 100).toFixed(2),
  );
  const currency = input.currency;
  const rpm = fromMajor(input.revenuePerThousandViews, currency);
  const earned = multiply(rpm, Math.round(additionalViews * 100), 100000);
  const labor = multiply(
    fromMajor(input.timeValuePerHour, currency),
    Math.round(input.productionHours * 10000),
    10000,
  );
  const expenses = fromMajor(input.additionalCashExpenses, currency);
  const costs = addMoney(labor, expenses);
  const net = subtractMoney(earned, costs);
  const additionalRevenue = major(earned),
    timeCost = major(labor),
    cashExpenses = major(expenses),
    estimatedEconomicCost = major(costs),
    incrementalNetValue = major(net);
  if (
    additionalRevenue === null ||
    timeCost === null ||
    cashExpenses === null ||
    estimatedEconomicCost === null ||
    incrementalNetValue === null ||
    !costs ||
    !net
  )
    return {
      status: 'invalid-input',
      reasons: ['Unsupported currency, precision or unsafe monetary value.'],
    };
  const roiPct = estimatedEconomicCost > 0 ? percent(net, costs) : null;

  const netValuePerHour =
    input.productionHours > 0
      ? major(multiply(net, 10000, Math.round(input.productionHours * 10000)))
      : null;

  const be = calculateBreakEven({
    currency,
    estimatedEconomicCost,
    revenuePerThousandViews: input.revenuePerThousandViews,
    baselineViews: input.baselineViews,
  });

  return {
    status: 'ok',
    value: {
      additionalViews,
      additionalRevenue,
      timeCost,
      cashExpenses,
      estimatedEconomicCost,
      incrementalNetValue,
      roiPct,
      netValuePerHour,
      breakEvenAdditionalViews: be.breakEvenAdditionalViews,
      breakEvenLiftPct: be.breakEvenLiftPct,
    },
    limitations: [
      'Hypothetical economic scenario under declared assumptions — never a financial forecast or guaranteed outcome.',
    ],
  };
}

export function compareScenarios(
  scenarioA: EconomicsScenario,
  scenarioB: EconomicsScenario,
): OpportunityCalcResult<{
  outputA: EconomicsScenarioOutput;
  outputB: EconomicsScenarioOutput;
  netValueDelta: number;
}> {
  if (scenarioA.input.currency !== scenarioB.input.currency) {
    return {
      status: 'incompatible',
      reasons: [
        `Incompatible currencies ("${scenarioA.input.currency}" vs "${scenarioB.input.currency}"); direct comparison blocked.`,
      ],
    };
  }
  if (scenarioA.input.horizonDays !== scenarioB.input.horizonDays) {
    return {
      status: 'incompatible',
      reasons: [
        `Incompatible analysis horizons (${scenarioA.input.horizonDays}d vs ${scenarioB.input.horizonDays}d); reconcile horizons before comparing.`,
      ],
    };
  }

  const resA = calculateEconomicsScenario(scenarioA.input);
  const resB = calculateEconomicsScenario(scenarioB.input);
  if ('reasons' in resA) return resA;
  if ('reasons' in resB) return resB;

  return {
    status: 'ok',
    value: {
      outputA: resA.value,
      outputB: resB.value,
      netValueDelta: Number(
        (resA.value.incrementalNetValue - resB.value.incrementalNetValue).toFixed(2),
      ),
    },
    limitations: ['Comparative scenario delta under identical currency and analysis horizon.'],
  };
}

// ============================================================================
// 6. TRANSPARENT PRIORITY ENGINE (Section 19 — MCDA)
// ============================================================================

export function validatePriorityPolicy(policy: PriorityPolicy): {
  valid: boolean;
  totalApplicableWeight: number;
  errors: readonly string[];
} {
  const errors: string[] = [];
  if (policy.criteria.length === 0) {
    errors.push('PriorityPolicy requires at least one criterion.');
  }
  let totalWeight = 0;
  for (const c of policy.criteria) {
    if (!Number.isFinite(c.weight) || c.weight < 0) {
      errors.push(`Criterion "${c.id}" has invalid negative or non-finite weight.`);
    } else {
      totalWeight += c.weight;
    }
    if (!Number.isFinite(c.minScore) || !Number.isFinite(c.maxScore) || c.maxScore <= c.minScore) {
      errors.push(`Criterion "${c.id}" has invalid score range [${c.minScore}..${c.maxScore}].`);
    }
  }
  if (totalWeight <= 0) {
    errors.push('Total PriorityPolicy criterion weight must be strictly positive.');
  }
  return { valid: errors.length === 0, totalApplicableWeight: totalWeight, errors };
}

export function normalizeCriterionWeights(
  policy: PriorityPolicy,
): OpportunityCalcResult<Readonly<Record<ID, number>>> {
  const check = validatePriorityPolicy(policy);
  if (!check.valid) {
    return { status: 'invalid-input', reasons: check.errors };
  }
  const map: Record<ID, number> = {};
  for (const c of policy.criteria) {
    map[c.id] = c.weight / check.totalApplicableWeight;
  }
  return { status: 'ok', value: map, limitations: [] };
}

export function calculatePriorityScore(input: {
  policy: PriorityPolicy;
  assessments: readonly CriterionAssessment[];
  isActionBlocked?: boolean;
  blockingReasons?: readonly string[];
}): PriorityResult {
  const policyCheck = validatePriorityPolicy(input.policy);
  if (!policyCheck.valid) {
    return { status: 'invalid-policy', reasons: policyCheck.errors };
  }

  const hasExplicitHardBlock =
    Boolean(input.isActionBlocked) &&
    ((input.blockingReasons ?? []).length === 0 ||
      (input.blockingReasons ?? []).some((r) => r.includes('BLOCKED') || r.includes('Stale')));
  if (hasExplicitHardBlock) {
    return {
      status: 'blocked',
      reasons:
        input.blockingReasons && input.blockingReasons.length > 0
          ? input.blockingReasons
          : [
              'Blocked by mandatory Hard Gate — blocked opportunities cannot be ranked as eligible investments.',
            ],
    };
  }

  const missingReasons: string[] = [];
  for (const crit of input.policy.criteria) {
    const found = input.assessments.find((a) => a.criterionId === crit.id);
    if (!found || found.applicability === 'unknown' || found.rawScore === null) {
      if (crit.required) {
        // Section 19: Never silently assign 0 or redistribute required weights when evidence is missing!
        missingReasons.push(
          `Missing mandatory criterion "${crit.label}" — score never imputed as 0 and weights are not silently redistributed.`,
        );
      }
    } else if (found.rawScore < crit.minScore || found.rawScore > crit.maxScore) {
      return {
        status: 'incompatible',
        reasons: [
          `Raw score ${found.rawScore} for "${crit.label}" falls outside [${crit.minScore}..${crit.maxScore}].`,
        ],
      };
    }
  }

  if (missingReasons.length > 0) {
    return { status: 'incomplete', reasons: missingReasons };
  }

  if (input.isActionBlocked) {
    return {
      status: 'incomplete',
      reasons:
        input.blockingReasons && input.blockingReasons.length > 0
          ? input.blockingReasons
          : ['Mandatory gate evaluation is incomplete or unknown.'],
    };
  }

  const applicableCriteria = input.policy.criteria.filter((crit) => {
    const found = input.assessments.find((a) => a.criterionId === crit.id);
    return found?.applicability === 'applicable' && found.rawScore !== null;
  });

  const applicableWeightSum = applicableCriteria.reduce((acc, c) => acc + c.weight, 0);
  if (applicableWeightSum <= 0) {
    return { status: 'invalid-policy', reasons: ['Zero applicable criterion weight sum.'] };
  }

  const contributions = applicableCriteria.map((crit) => {
    const found = input.assessments.find((a) => a.criterionId === crit.id)!;
    const normalizedScore = (found.rawScore! - crit.minScore) / (crit.maxScore - crit.minScore);
    const normalizedWeight = crit.weight / applicableWeightSum;
    const contribution = Number((normalizedScore * normalizedWeight * 100).toFixed(2));
    return {
      criterionId: crit.id,
      label: crit.label,
      rawScore: found.rawScore!,
      normalizedScore: Number((normalizedScore * 100).toFixed(1)),
      normalizedWeight: Number((normalizedWeight * 100).toFixed(1)),
      contribution,
    };
  });

  const score = Number(contributions.reduce((acc, c) => acc + c.contribution, 0).toFixed(1));

  return {
    status: 'rankable',
    score,
    contributions,
    nonProbabilityDisclaimer: `Policy-weighted priority index (${score}/100 under ${input.policy.id}@${input.policy.revisionId}) — NOT a ${score}% probability of success.`,
  };
}

export function rankEligibleOpportunities(
  items: readonly { opportunityId: ID; priority: PriorityResult }[],
): {
  rankedEligible: readonly { opportunityId: ID; score: number; rank: number }[];
  excluded: readonly {
    opportunityId: ID;
    status: Exclude<PriorityResult['status'], 'rankable'>;
    reasons: readonly string[];
  }[];
} {
  const rankable = items
    .filter(
      (i): i is { opportunityId: ID; priority: Extract<PriorityResult, { status: 'rankable' }> } =>
        i.priority.status === 'rankable',
    )
    .sort((a, b) => b.priority.score - a.priority.score)
    .map((item, idx) => ({
      opportunityId: item.opportunityId,
      score: item.priority.score,
      rank: idx + 1,
    }));

  const excluded = items
    .filter(
      (i): i is { opportunityId: ID; priority: Exclude<PriorityResult, { status: 'rankable' }> } =>
        i.priority.status !== 'rankable',
    )
    .map((i) => ({
      opportunityId: i.opportunityId,
      status: i.priority.status,
      reasons: i.priority.reasons,
    }));

  return { rankedEligible: rankable, excluded };
}

// ============================================================================
// 7. PARETO FRONTIER, PORTFOLIO CAPACITY, OVERLAP & SENSITIVITY (Sections 16, 24, 25)
// ============================================================================

export function calculateParetoFrontier(
  points: readonly {
    opportunityId: ID;
    effortOrCost: number | null; // lower is better
    valueMetric: number | null; // higher is better
    unitKey: string;
    eligible: boolean;
  }[],
  expectedUnitKey: string,
): {
  plotted: readonly {
    opportunityId: ID;
    effortOrCost: number;
    valueMetric: number;
    paretoOptimal: boolean;
    dominatedByIds: readonly ID[];
  }[];
  unplottableIds: readonly ID[];
} {
  const compatible = points.filter(
    (p) =>
      p.unitKey === expectedUnitKey &&
      p.effortOrCost !== null &&
      p.valueMetric !== null &&
      Number.isFinite(p.effortOrCost) &&
      Number.isFinite(p.valueMetric),
  ) as {
    opportunityId: ID;
    effortOrCost: number;
    valueMetric: number;
    unitKey: string;
    eligible: boolean;
  }[];

  const unplottableIds = points
    .filter((p) => !compatible.some((c) => c.opportunityId === p.opportunityId))
    .map((p) => p.opportunityId);

  // Pareto Dominance: B dominates A if B.effort <= A.effort AND B.value >= A.value with at least one strict inequality
  const plotted = compatible.map((pt) => {
    const dominatedByIds = compatible
      .filter(
        (other) =>
          other.opportunityId !== pt.opportunityId &&
          other.effortOrCost <= pt.effortOrCost &&
          other.valueMetric >= pt.valueMetric &&
          (other.effortOrCost < pt.effortOrCost || other.valueMetric > pt.valueMetric),
      )
      .map((o) => o.opportunityId);

    return {
      opportunityId: pt.opportunityId,
      effortOrCost: pt.effortOrCost,
      valueMetric: pt.valueMetric,
      paretoOptimal: dominatedByIds.length === 0,
      dominatedByIds,
    };
  });

  return { plotted, unplottableIds };
}

export function compareAlternatives(alternatives: readonly SubstitutionAlternative[]): {
  hasNoActionBaseline: boolean;
  lowestEffortOption?: SubstitutionAlternative;
} {
  const sorted = [...alternatives].sort((a, b) => a.estimatedEffortHours - b.estimatedEffortHours);
  return {
    hasNoActionBaseline: alternatives.some((a) => a.isNoActionBaseline),
    lowestEffortOption: sorted.find((a) => !a.isNoActionBaseline) ?? sorted[0],
  };
}

export function evaluatePortfolioCapacity(input: {
  shortlistedIds: readonly ID[];
  feasibilityAssessments: readonly FeasibilityAssessment[];
  availableRunwayHours: number | null;
}): {
  totalShortlistedHours: number;
  availableRunwayHours: number | null;
  exceedsRunwayCapacity: boolean;
  displacedHours: number;
} {
  const totalShortlistedHours = input.shortlistedIds.reduce((sum, oppId) => {
    const fa = input.feasibilityAssessments.find((f) => f.opportunityRef.entityId === oppId);
    return sum + (fa?.estimatedEffortHours ?? 0);
  }, 0);

  if (input.availableRunwayHours === null) {
    return {
      totalShortlistedHours,
      availableRunwayHours: null,
      exceedsRunwayCapacity: false,
      displacedHours: 0,
    };
  }

  const displacedHours = Math.max(0, totalShortlistedHours - input.availableRunwayHours);
  return {
    totalShortlistedHours,
    availableRunwayHours: input.availableRunwayHours,
    exceedsRunwayCapacity: displacedHours > 0,
    displacedHours,
  };
}

export function detectBenefitOverlap(input: {
  shortlistedOpportunities: readonly OpportunityV16Record[];
  feasibilityAssessments: readonly FeasibilityAssessment[];
  valueEstimates: readonly OpportunityValueEstimate[];
}): {
  hasOverlapOrIncompatibility: boolean;
  canSumValuesDirectly: boolean;
  warnings: readonly string[];
} {
  const warnings: string[] = [];
  const opps = input.shortlistedOpportunities;

  // Check unit/currency/horizon compatibility across shortlisted value estimates
  const ests = opps
    .map((o) => input.valueEstimates.find((v) => v.opportunityRef.entityId === o.id))
    .filter((v): v is OpportunityValueEstimate => Boolean(v));

  const unitKeys = new Set(
    ests.map((e) => `${e.unit}::${e.currency ?? 'none'}::${e.horizonDays}d`),
  );
  if (unitKeys.size > 1) {
    warnings.push(
      'Shortlisted opportunities use heterogeneous value units, currencies, or horizons — direct portfolio value summation is blocked.',
    );
  }

  for (let i = 0; i < opps.length; i++) {
    for (let j = i + 1; j < opps.length; j++) {
      const a = opps[i];
      const b = opps[j];
      const sharedPubs = a.publicationRefs
        .filter((pa) => b.publicationRefs.some((pb) => pb.entityId === pa.entityId))
        .map((p) => p.entityId);
      if (sharedPubs.length > 0) {
        warnings.push(
          `Benefit Overlap Guard: "${a.id}" and "${b.id}" both modify/target publication(s) [${sharedPubs.join(', ')}] — incremental lifts interact and cannot be summed blindly.`,
        );
      }

      const faA = input.feasibilityAssessments.find((f) => f.opportunityRef.entityId === a.id);
      const faB = input.feasibilityAssessments.find((f) => f.opportunityRef.entityId === b.id);
      const sharedAssets = (faA?.requiredAssetRefs ?? [])
        .filter((ra) => (faB?.requiredAssetRefs ?? []).some((rb) => rb.entityId === ra.entityId))
        .map((r) => r.entityId);
      if (sharedAssets.length > 0) {
        warnings.push(
          `Shared Asset Contention: "${a.id}" and "${b.id}" depend on the same Library asset(s) [${sharedAssets.join(', ')}].`,
        );
      }
    }
  }

  return {
    hasOverlapOrIncompatibility: warnings.length > 0,
    canSumValuesDirectly: warnings.length === 0 && ests.length === opps.length && opps.length > 0,
    warnings,
  };
}

export function calculateSensitivityGrid(
  baseInput: EconomicsScenarioInput,
  liftVariantsPct: readonly number[],
  effortMultipliers: readonly number[],
): readonly {
  liftPct: number;
  effortMultiplier: number;
  hours: number;
  netValue: number | null;
}[] {
  const rows: {
    liftPct: number;
    effortMultiplier: number;
    hours: number;
    netValue: number | null;
  }[] = [];

  for (const liftPct of liftVariantsPct) {
    for (const mult of effortMultipliers) {
      const hours = Number((baseInput.productionHours * mult).toFixed(1));
      const calc = calculateEconomicsScenario({
        ...baseInput,
        hypotheticalLiftPct: liftPct,
        productionHours: hours,
      });
      rows.push({
        liftPct,
        effortMultiplier: mult,
        hours,
        netValue: calc.status === 'ok' ? calc.value.incrementalNetValue : null,
      });
    }
  }
  return rows;
}

// ============================================================================
// 8. VALIDATION READINESS, VALUE OF INFORMATION & FEEDBACK LOOP (Sections 20–23)
// ============================================================================

export function evaluateValidationReadiness(assessment: ValidationReadinessAssessment): {
  passedChecksCount: number;
  totalChecksCount: number;
  canBuildProposal: boolean;
  effectiveStatus: ValidationReadinessAssessment['status'];
} {
  const passedChecksCount = assessment.checks.filter((c) => c.passed === true).length;
  const totalChecksCount = assessment.checks.length;

  let effectiveStatus = assessment.status;
  if (assessment.blockers.length > 0 && effectiveStatus !== 'already-validated') {
    effectiveStatus =
      assessment.hypothesisTestable === false
        ? 'not-testable'
        : assessment.metricAvailable === false || !assessment.interventionDefined
          ? 'needs-definition'
          : effectiveStatus;
  }

  return {
    passedChecksCount,
    totalChecksCount,
    canBuildProposal:
      effectiveStatus === 'ready-for-proposal' ||
      effectiveStatus === 'needs-capability-verification' ||
      effectiveStatus === 'needs-feasibility-review',
    effectiveStatus,
  };
}

export function evaluateValueOfInformation(input: ValueOfInformationInput): {
  mode: 'qualitative-only' | 'qualitative-plus-illustrative-evsi';
  qualitativeClassification: QualitativeVoIClassification;
  validationToFullCostRatioPct: number | null;
  illustrativeEvsiUsd: number | null;
  netValueOfValidationUsd: number | null;
  rationale: string;
} {
  if (
    input.fullImplementationCostUsd === null ||
    input.limitedValidationCostUsd === null ||
    input.fullImplementationCostUsd <= 0
  ) {
    return {
      mode: 'qualitative-only',
      qualitativeClassification: 'evidence-gap-prevents-assessment',
      validationToFullCostRatioPct: null,
      illustrativeEvsiUsd: null,
      netValueOfValidationUsd: null,
      rationale:
        'Missing full implementation or validation cost estimate prevents ratio comparison.',
    };
  }

  const ratioPct = Number(
    ((input.limitedValidationCostUsd / input.fullImplementationCostUsd) * 100).toFixed(1),
  );

  let qualitativeClassification: QualitativeVoIClassification = 'validation-potentially-valuable';
  if (input.existingEvidenceSufficient) {
    qualitativeClassification = 'additional-evidence-unlikely-to-change-decision';
  } else if (input.limitedValidationCostUsd >= input.fullImplementationCostUsd * 0.75) {
    qualitativeClassification = 'validation-cost-may-exceed-usefulness';
  } else if (input.reversible && input.fullImplementationCostUsd <= 250) {
    qualitativeClassification = 'reversible-low-cost-intervention';
  } else if (!input.reversible && input.fullImplementationCostUsd >= 1500) {
    qualitativeClassification = 'high-cost-irreversible-requires-validation';
  }

  // Optional P2 Illustrative EVSI ONLY when a valid probability distribution summing to 1.0 is supplied!
  const branches = input.illustrativeProbabilityBranches;
  if (branches && branches.length >= 2) {
    const probSum = branches.reduce((s, b) => s + b.probability, 0);
    const validProbs =
      branches.every(
        (b) => Number.isFinite(b.probability) && b.probability >= 0 && b.probability <= 1,
      ) && Math.abs(probSum - 1) <= 0.001;

    if (validProbs) {
      const expectedInvestPrior = branches.reduce(
        (s, b) => s + b.probability * b.netPayoffIfInvestUsd,
        0,
      );
      const expectedAbstainPrior = branches.reduce(
        (s, b) => s + b.probability * b.netPayoffIfAbstainUsd,
        0,
      );
      const bestPrior = Math.max(expectedInvestPrior, expectedAbstainPrior);

      const expectedPosterior = branches.reduce(
        (s, b) => s + b.probability * Math.max(b.netPayoffIfInvestUsd, b.netPayoffIfAbstainUsd),
        0,
      );
      const illustrativeEvsiUsd = Number((expectedPosterior - bestPrior).toFixed(2));
      const netValueOfValidationUsd = Number(
        (illustrativeEvsiUsd - input.limitedValidationCostUsd).toFixed(2),
      );

      return {
        mode: 'qualitative-plus-illustrative-evsi',
        qualitativeClassification,
        validationToFullCostRatioPct: ratioPct,
        illustrativeEvsiUsd,
        netValueOfValidationUsd,
        rationale: `Validation costs ${ratioPct}% of full implementation ($${input.limitedValidationCostUsd} vs $${input.fullImplementationCostUsd}). Illustrative EVSI under explicit user scenario probabilities = $${illustrativeEvsiUsd} (not an empirically calibrated forecast).`,
      };
    }
  }

  // Default: strictly qualitative VoI without fabricating probabilities!
  return {
    mode: 'qualitative-only',
    qualitativeClassification,
    validationToFullCostRatioPct: ratioPct,
    illustrativeEvsiUsd: null,
    netValueOfValidationUsd: null,
    rationale: `Validation costs ${ratioPct}% of full implementation ($${input.limitedValidationCostUsd} vs $${input.fullImplementationCostUsd}). Qualitative VoI mode active (zero fabricated probabilities).`,
  };
}

export function buildValidationProposal(input: {
  id: ID;
  opportunity: OpportunityV16Record;
  readiness: ValidationReadinessAssessment;
  primaryMetricRef: RevisionRef | null;
  guardrailMetricRefs: readonly RevisionRef[];
  populationScope: string;
  comparisonConcept: string;
  decisionToInform: string;
}): OpportunityCalcResult<OpportunityValidationProposal> {
  if (input.readiness.hypothesisTestable === false || input.readiness.status === 'not-testable') {
    return {
      status: 'blocked',
      reasons: ['Cannot build Validation Proposal: opportunity hypothesis is marked not testable.'],
    };
  }
  if (!input.primaryMetricRef) {
    return {
      status: 'insufficient-data',
      reasons: ['Needs definition: a candidate primary outcome metric reference is required.'],
    };
  }

  return {
    status: 'ok',
    value: {
      id: input.id,
      revisionId: 'val-rev-1',
      workspaceId: input.opportunity.workspaceId,
      opportunityRef: { entityId: input.opportunity.id, revisionId: input.opportunity.revisionId },
      hypothesis: input.opportunity.hypothesis,
      proposedIntervention: input.opportunity.proposedIntervention,
      comparisonConcept: input.comparisonConcept,
      publicationRefs: input.opportunity.publicationRefs,
      populationScope: input.populationScope,
      candidatePrimaryMetricRef: input.primaryMetricRef,
      candidateGuardrailMetricRefs: input.guardrailMetricRefs,
      minimumMeaningfulEffect: { value: 1.0, unit: 'percentage-points' },
      estimatedEffortHours: input.readiness.validationFriction.effortHours,
      platformCapabilityRef: input.readiness.capabilityRef,
      evidenceRefs: input.opportunity.supportingEvidenceRefs,
      counterEvidenceRefs: input.opportunity.counterEvidenceRefs,
      decisionToInform: input.decisionToInform,
      killCriteriaRefs: [],
      limitations: [
        ...input.opportunity.limitations,
        'Structured validation proposal only — Experiments owns final protocol, sample sizing, stopping rules, and execution.',
      ],
      status: 'draft',
    },
    limitations: ['Requires review in Analyze → Experiments; never auto-starts an experiment.'],
  };
}

export function validateProposalReferences(proposal: OpportunityValidationProposal): {
  valid: boolean;
  errors: readonly string[];
} {
  const errors: string[] = [];
  if (!proposal.hypothesis.trim()) errors.push('Proposal hypothesis is empty.');
  if (!proposal.candidatePrimaryMetricRef) errors.push('Candidate primary metric is missing.');
  if (!proposal.decisionToInform.trim()) errors.push('Decision to inform must be specified.');
  return { valid: errors.length === 0, errors };
}

export function assessValidationCost(readiness: ValidationReadinessAssessment) {
  return readiness.validationFriction;
}

export function detectValidationScopeMismatch(input: {
  result: OpportunityValidationResultRef;
  targetPlatform: string;
  targetFormat: string;
}): { scopeMatches: boolean; mismatchReason?: string } {
  if (
    input.result.testedPlatform !== input.targetPlatform ||
    input.result.testedFormat !== input.targetFormat
  ) {
    return {
      scopeMatches: false,
      mismatchReason: `Scope mismatch: experiment tested "${input.result.testedPlatform} · ${input.result.testedFormat}", which cannot automatically generalize to "${input.targetPlatform} · ${input.targetFormat}".`,
    };
  }
  return { scopeMatches: true };
}

export function interpretValidationOutcomeRef(
  result: OpportunityValidationResultRef,
  targetPlatform: string,
  targetFormat: string,
): {
  reEvaluationAction:
    | 'reconsider-development-in-scope'
    | 'propose-rejection-or-substitution'
    | 'retain-uncertainty-or-revise-test'
    | 'no-conclusion-invalid-test'
    | 'keep-under-scoped-replication-review'
    | 'scope-mismatch-retest-required';
  autoAuthorizesDevelopment: false;
  summary: string;
} {
  const scopeCheck = detectValidationScopeMismatch({ result, targetPlatform, targetFormat });
  if (!scopeCheck.scopeMatches) {
    return {
      reEvaluationAction: 'scope-mismatch-retest-required',
      autoAuthorizesDevelopment: false,
      summary: scopeCheck.mismatchReason!,
    };
  }

  switch (result.outcome) {
    case 'supported':
      return {
        reEvaluationAction: 'reconsider-development-in-scope',
        autoAuthorizesDevelopment: false,
        summary:
          'Experiment supports the tested intervention within its defined scope. Re-evaluate economic cost and Hard Gates in a new opportunity revision — NEVER auto-authorizes execution or Learning validation.',
      };
    case 'not-supported':
      return {
        reEvaluationAction: 'propose-rejection-or-substitution',
        autoAuthorizesDevelopment: false,
        summary:
          'Valid negative experiment: central hypothesis not supported within scope. Recommend rejection, scope revision, or lower-cost substitution.',
      };
    case 'inconclusive':
      return {
        reEvaluationAction: 'retain-uncertainty-or-revise-test',
        autoAuthorizesDevelopment: false,
        summary:
          'Outcome inconclusive: preserve uncertainty and consider lower-cost alternative or revised validation.',
      };
    case 'invalid':
      return {
        reEvaluationAction: 'no-conclusion-invalid-test',
        autoAuthorizesDevelopment: false,
        summary:
          'Invalid experiment (e.g., guardrail violation or confounded design): draw neither a success nor a failure conclusion.',
      };
    case 'needs-replication':
    default:
      return {
        reEvaluationAction: 'keep-under-scoped-replication-review',
        autoAuthorizesDevelopment: false,
        summary: 'Single-context finding requires replication before broad portfolio commitment.',
      };
  }
}

// ============================================================================
// 9. BRANCHING LIFECYCLE, KILL CRITERIA, DECISION RECEIPTS & HANDOFFS (Sections 26–34)
// ============================================================================

export function validateLifecycleTransition(input: {
  opportunity: OpportunityV16Record;
  nextStatus: OpportunityStatus;
  gates: readonly HardGateEvaluation[];
  rationale: string;
  hasUnaddressedSimilarFailure?: boolean;
}): { allowed: boolean; reason?: string } {
  if (!input.rationale.trim()) {
    return {
      allowed: false,
      reason: 'Human decision rationale is required to record a lifecycle transition.',
    };
  }

  // Reopening a previously rejected/deferred/expired decision or materially similar failed proposal requires explicit justification
  if (
    (input.opportunity.status === 'rejected' || input.hasUnaddressedSimilarFailure) &&
    (input.nextStatus === 'investigating' ||
      input.nextStatus === 'prioritized' ||
      input.nextStatus === 'approved-for-validation' ||
      input.nextStatus === 'approved-for-development') &&
    input.rationale.trim().length < 15
  ) {
    return {
      allowed: false,
      reason:
        'Failure Memory Guard: Reopening a rejected or historically failed intervention requires an explicit >=15-char explanation of changed conditions or new evidence.',
    };
  }

  if (input.nextStatus === 'prioritized') {
    const check = evaluateActionEligibility({
      opportunity: input.opportunity,
      gates: input.gates,
      action: 'prioritize',
    });
    if (!check.eligible) {
      return { allowed: false, reason: check.blockingReasons[0] };
    }
  }

  if (input.nextStatus === 'approved-for-validation') {
    const check = evaluateActionEligibility({
      opportunity: input.opportunity,
      gates: input.gates,
      action: 'approve-for-validation',
    });
    if (!check.eligible) {
      return { allowed: false, reason: check.blockingReasons[0] };
    }
  }

  if (input.nextStatus === 'approved-for-development') {
    const check = evaluateActionEligibility({
      opportunity: input.opportunity,
      gates: input.gates,
      action: 'approve-for-development',
    });
    if (!check.eligible) {
      return { allowed: false, reason: check.blockingReasons[0] };
    }
  }

  return { allowed: true };
}

export function evaluateKillCriteria(
  criteria: readonly OpportunityKillCriterion[],
  opportunityId: ID,
): {
  anyTriggered: boolean;
  triggeredCriteria: readonly OpportunityKillCriterion[];
} {
  const triggeredCriteria = criteria.filter(
    (c) => c.opportunityId === opportunityId && c.triggered,
  );
  return {
    anyTriggered: triggeredCriteria.length > 0,
    triggeredCriteria,
  };
}

export function createDecisionReceipt(input: {
  id: ID;
  opportunity: OpportunityV16Record;
  policyRef: RevisionRef;
  decision: OpportunityDecisionReceipt['decision'];
  rationale: string;
  decidedBy: string;
  decidedAt: string;
  scenarioRefs?: readonly RevisionRef[];
  alternativeRefs?: readonly RevisionRef[];
}): OpportunityDecisionReceipt {
  return {
    id: input.id,
    workspaceId: input.opportunity.workspaceId,
    opportunityRef: { entityId: input.opportunity.id, revisionId: input.opportunity.revisionId },
    policyRef: input.policyRef,
    decision: input.decision,
    gateEvaluationRefs: input.opportunity.gateEvaluationRefs,
    evidenceRefs: input.opportunity.supportingEvidenceRefs,
    scenarioRefs: input.scenarioRefs ?? [],
    alternativeRefs: input.alternativeRefs ?? [],
    rationale: input.rationale.trim(),
    limitations: [...input.opportunity.limitations],
    decidedBy: input.decidedBy,
    decidedAt: input.decidedAt,
  };
}

export function detectStaleDecision(
  receipt: OpportunityDecisionReceipt,
  currentOpportunity: OpportunityV16Record,
  currentPolicyRevisionId: ID,
): { stale: boolean; reasons: readonly string[] } {
  const reasons: string[] = [];
  if (receipt.opportunityRef.revisionId !== currentOpportunity.revisionId) {
    reasons.push(
      `Decision receipt "${receipt.id}" was recorded against opportunity revision ${receipt.opportunityRef.revisionId} (current: ${currentOpportunity.revisionId}).`,
    );
  }
  if (receipt.policyRef.revisionId !== currentPolicyRevisionId) {
    reasons.push(
      `Priority policy changed from ${receipt.policyRef.revisionId} to ${currentPolicyRevisionId}.`,
    );
  }
  if (currentOpportunity.freshness === 'stale') {
    reasons.push(`Opportunity "${currentOpportunity.id}" is currently marked stale.`);
  }
  return { stale: reasons.length > 0, reasons };
}

export function prepareOpportunityV16Handoff(input: {
  id: ID;
  actionProposalId: ID;
  opportunity: OpportunityV16Record;
  receipt: OpportunityDecisionReceipt;
  targetModule: OpportunityHandoff['targetModule'];
  validationProposal?: OpportunityValidationProposal;
  customRequestedAction?: string;
}): OpportunityCalcResult<{
  opportunityHandoff: OpportunityHandoff;
  sharedActionProposal: ActionProposal;
}> {
  if (input.opportunity.freshness === 'stale') {
    return {
      status: 'blocked',
      reasons: [
        'Cannot prepare handoff from a stale Opportunity; re-evaluate stale evidence/assumptions first.',
      ],
    };
  }

  const dest = OPPORTUNITY_TARGET_TO_ACTION_MODULE[input.targetModule];
  const requestedAction =
    input.customRequestedAction?.trim() ||
    (input.targetModule === 'experiments' && input.validationProposal
      ? `Review Validation Proposal ${input.validationProposal.id}: ${input.validationProposal.proposedIntervention}`
      : input.targetModule === 'learning'
        ? `Scoped Learning Draft (Requires Review) — ${input.opportunity.title}`
        : `${input.opportunity.proposedIntervention}`);

  const opportunityHandoff: OpportunityHandoff = {
    id: input.id,
    workspaceId: input.opportunity.workspaceId,
    opportunityRef: { entityId: input.opportunity.id, revisionId: input.opportunity.revisionId },
    decisionReceiptRef: input.receipt.id,
    targetModule: input.targetModule,
    linkedActionProposalId: input.actionProposalId,
    requestedAction,
    evidenceRefs: input.opportunity.supportingEvidenceRefs,
    counterEvidenceRefs: input.opportunity.counterEvidenceRefs,
    validationProposalRef: input.validationProposal
      ? { entityId: input.validationProposal.id, revisionId: input.validationProposal.revisionId }
      : undefined,
    limitations: [
      ...input.opportunity.limitations,
      'Local structured handoff preview only — never mutates destination modules, starts experiments, or authorizes production.',
    ],
    requiresApproval: true,
    status: 'draft',
  };

  const sharedActionProposal: ActionProposal = {
    id: input.actionProposalId,
    revisionId: 'ap-opp-v16-1',
    workspaceId: input.opportunity.workspaceId,
    title: `Opportunities V16 → ${input.targetModule}: ${input.opportunity.title}`,
    destinationModule: dest.module,
    destinationHref: dest.href,
    evidenceIds: input.opportunity.supportingEvidenceRefs.map((r) => r.entityId),
    findingRefs: input.opportunity.sourceFindingRefs,
    learningRecordRefs: [],
    summary: requestedAction,
    rationale: `${input.opportunity.hypothesis} (Decision Receipt: ${input.receipt.id})`,
    expectedBenefit: `Support objective "${input.opportunity.strategicObjectiveLabel}" under verified constraints.`,
    uncertainties: [...input.opportunity.alternativeExplanations, ...input.opportunity.limitations],
    qualityGuardrails: [
      'Readiness retains GO/NO-GO production authorization; Experiments retains protocol & validity ownership.',
      'Approval activates a local read-only handoff preview only — zero automatic upstream/downstream mutation.',
    ],
    guardrailBlocked: false,
    requiresApproval: true,
    status: 'draft',
  };

  return {
    status: 'ok',
    value: { opportunityHandoff, sharedActionProposal },
    limitations: ['Requires explicit human approval before preview activation.'],
  };
}

export function validateOpportunityV16Handoff(input: {
  handoff: OpportunityHandoff;
  activeWorkspaceId: ID;
}): {
  valid: boolean;
  authorizedForPreviewOnly: boolean;
  errors: readonly string[];
} {
  const errors: string[] = [];
  if (input.handoff.workspaceId !== input.activeWorkspaceId) {
    errors.push(
      `Cross-workspace mismatch: OpportunityHandoff "${input.handoff.id}" (${input.handoff.workspaceId}) rejected in "${input.activeWorkspaceId}".`,
    );
  }
  if (!input.handoff.decisionReceiptRef.trim()) {
    errors.push('Handoff requires a linked OpportunityDecisionReceipt.');
  }
  if (input.handoff.status === 'stale' || input.handoff.status === 'rejected') {
    errors.push(`Handoff status "${input.handoff.status}" cannot be activated.`);
  }
  return {
    valid: errors.length === 0,
    authorizedForPreviewOnly:
      errors.length === 0 && input.handoff.status === 'approved-for-preview',
    errors,
  };
}
