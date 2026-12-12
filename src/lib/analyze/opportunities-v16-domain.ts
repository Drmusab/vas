// Strict TypeScript Domain Contracts for VAS Analyze — Opportunities V16 (Section 30).
// Reuses shared Analyze V14 contracts (ID, RevisionRef, ActionProposal, MetricDefinition,
// ComparisonBaseline, ExperimentResult, LearningRecord) without duplication.
// Strictly frontend-only, deterministic, and non-destructive.

import type { ActionProposal, ID, RevisionRef } from './domain.ts';

export type OpportunityCategory =
  | 'recovery'
  | 'expansion'
  | 'efficiency'
  | 'transfer'
  | 'conversion'
  | 'portfolio'
  | 'evergreen'
  | 'risk-reduction';

export type InterventionTag =
  | 'packaging-optimization'
  | 'thumbnail-testing'
  | 'title-testing'
  | 'evergreen-refresh'
  | 'short-form-repurposing'
  | 'series-expansion'
  | 'accessibility-improvement'
  | 'asset-reuse'
  | 'production-simplification'
  | 'distribution-improvement';

export type OpportunityEvidenceStatus =
  'insufficient' | 'preliminary' | 'supported' | 'mixed' | 'contradicted' | 'not-assessed';

export type OpportunityStatus =
  | 'detected'
  | 'investigating'
  | 'eligible'
  | 'prioritized'
  | 'approved-for-validation'
  | 'approved-for-development'
  | 'deferred'
  | 'rejected'
  | 'expired';

export type OpportunityFreshness = 'current' | 'review-due' | 'stale';

export type OpportunityAction =
  'investigate' | 'prioritize' | 'approve-for-validation' | 'approve-for-development';

export type ValidationOutcome =
  'not-tested' | 'supported' | 'not-supported' | 'inconclusive' | 'invalid' | 'needs-replication';

export type OpportunityWorkbenchMode =
  | 'portfolio'
  | 'frontier'
  | 'recovery'
  | 'scenario-evaluation'
  | 'validation-readiness'
  | 'decision-review';

export type OpportunityDockPanelId =
  | 'recovery-matrix'
  | 'hidden-gems'
  | 'outlier-autopsy'
  | 'economics'
  | 'sensitivity'
  | 'decay'
  | 'capital-efficiency'
  | 'validation-readiness'
  | 'voi'
  | 'substitution'
  | 'failure-memory'
  | 'evidence-graph'
  | 'decision-receipts';

export type OpportunitySignalSourceKind =
  | 'content-retention-finding'
  | 'audience-finding'
  | 'overview-anomaly'
  | 'channels-observation'
  | 'competitor-reference'
  | 'research-finding'
  | 'strategy-goal-gap'
  | 'learning-record'
  | 'experiment-outcome'
  | 'runway-capacity'
  | 'library-asset-rights'
  | 'manual-hypothesis';

export interface OpportunitySignalItem {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  sourceKind: OpportunitySignalSourceKind;
  sourceEntityRef: RevisionRef;
  publicationId?: ID;
  title: string;
  observedSummary: string;
  limitations: readonly string[];
  capturedAt: string;
}

// Section 30.2: Canonical Opportunity V16 Record (zero duplicated derived scores/values/aggregate gates!)
export interface OpportunityV16Record {
  id: ID;
  revisionId: ID;
  workspaceId: ID;

  projectId?: ID;
  seriesId?: ID;
  episodeId?: ID;

  title: string;
  description: string;
  category: OpportunityCategory;
  interventionTags: readonly InterventionTag[];

  signalRefs: readonly RevisionRef[];
  sourceFindingRefs: readonly RevisionRef[];
  publicationRefs: readonly RevisionRef[];
  strategicGoalRefs: readonly RevisionRef[];
  strategicObjectiveLabel: string;
  nextOwnerModule: OpportunityHandoff['targetModule'];

  hypothesis: string;
  proposedIntervention: string;
  candidateCreationReason: string;

  supportingEvidenceRefs: readonly RevisionRef[];
  counterEvidenceRefs: readonly RevisionRef[];

  alternativeExplanations: readonly string[];
  limitations: readonly string[];

  valueEstimateRef: RevisionRef | null;
  feasibilityAssessmentRef: RevisionRef | null;
  priorityAssessmentRef: RevisionRef | null;

  validationProposalRefs: readonly RevisionRef[];
  gateEvaluationRefs: readonly RevisionRef[];

  evidenceStatus: OpportunityEvidenceStatus;
  status: OpportunityStatus;
  freshness: OpportunityFreshness;

  validationResultRef: RevisionRef | null;
  shortlisted?: boolean;
  draftAnnotation?: string;
  duplicateResolution?: 'unreviewed' | 'preserved-distinct' | 'linked';

  createdAt: string;
  updatedAt: string;
}

export interface DuplicateCandidateFinding {
  id: ID;
  candidateIds: readonly ID[];
  sharedDimensions: readonly string[];
  summary: string;
}

// Section 30.3: Evidence Assessment & Section 12 Contradiction Detector
export interface OpportunityEvidenceAssessment {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  opportunityRef: RevisionRef;
  sourceRef: RevisionRef;

  direction: 'supporting' | 'opposing' | 'contextual';
  evidenceKind:
    'observational' | 'experimental' | 'manual-review' | 'external-reference' | 'synthetic';
  comparability: 'matched' | 'partially-matched' | 'incompatible' | 'unknown';
  adequacy: 'sufficient' | 'limited' | 'insufficient' | 'not-assessed';

  sourceRelevance: string;
  measurementDefinition: string;
  sampleAdequacy: string;
  populationScope: string;
  revisionAlignmentState: 'verified' | 'unverified' | 'mismatch';

  observation: string;
  interpretation: string | null;
  limitations: readonly string[];
  observedAt: string;
  reviewedAt?: string;
}

export interface EvidenceContradictionFinding {
  id: ID;
  opportunityId: ID;
  supportingAssessmentIds: readonly ID[];
  opposingAssessmentIds: readonly ID[];
  summary: string;
}

// Section 30.4: Action-Scoped Hard Gate Engine (7 Gates × 4 Actions)
export type HardGateKind =
  'evidence' | 'rights' | 'capacity' | 'strategy' | 'quality' | 'safety' | 'comparability';

export type HardGateOutcome =
  'pass' | 'warn' | 'block' | 'unknown' | 'not-applicable' | 'not-evaluated';

export interface HardGateEvaluation {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  opportunityRef: RevisionRef;
  policyRef: RevisionRef;

  gate: HardGateKind;
  action: OpportunityAction;

  mandatory: boolean;
  waivable: boolean;
  acknowledgedByUser?: boolean;

  outcome: HardGateOutcome;
  reason: string;
  evidenceRefs: readonly RevisionRef[];
  resolutionInstruction?: string;

  evaluatedAt: string;
  freshness: OpportunityFreshness;
}

// Section 14: Content Recovery Matrix & Hidden Gems Explorer
export type RecoveryMatrixQuad =
  | 'hidden-gem'
  | 'expansion-candidate'
  | 'content-or-expectation-investigation'
  | 'low-priority-recovery-investigation'
  | 'not-classifiable';

export interface RecoveryCandidateInput {
  id: ID;
  workspaceId: ID;
  opportunityId?: ID;
  publicationId: ID;
  publicationTitle: string;
  platform: string;
  contentAgeDays: number;
  exposureImpressions: number | null;
  matchedBaselineImpressions: number | null;
  observedCtrPct: number | null;
  matchedBaselineCtrPct: number | null;
  observedAvgPctViewed: number | null;
  matchedBaselineAvgPctViewed: number | null;
  comparabilityValid: boolean;
  trafficMixNote: string;
  reusableAssetIds: readonly ID[];
  rightsNote: string;
  proposedIntervention: string;
  estimatedEffortHours: number;
  validationRequirement: string;
}

// Section 15.3 & 15.4: Outlier Autopsy & Opportunity Transferability
export interface OutlierAutopsyRecord {
  id: ID;
  workspaceId: ID;
  opportunityId: ID;
  publicationId: ID;
  publicationTitle: string;
  observedValue: number;
  matchedMedianValue: number | null;
  metricLabel: string;
  contentAgeDays: number;
  persistenceSummary: string;
  distributionConditions: string;
  productionCharacteristics: string;
  selectionAndSurvivorshipBiasNotes: readonly string[];
  alternativeExplanations: readonly string[];
  linkedLearningRecordIds: readonly ID[];
  repeatabilityVerdict: 'conditional-candidate' | 'non-repeatable-spike' | 'insufficient-evidence';
  missingEvidence: readonly string[];
}

export interface OpportunityTransferabilityRecord {
  id: ID;
  workspaceId: ID;
  opportunityId: ID;
  sourceFormatPlatform: string;
  targetFormatPlatform: string;
  audienceDifferenceSummary: string;
  formatConstraintSummary: string;
  meaningPreservationRisk: 'low' | 'moderate' | 'high';
  rightsStatus: 'cleared' | 'restricted' | 'unknown';
  assetAvailability: string;
  estimatedEffortHours: number;
  strategicRelevance: string;
  requiredValidation: string;
  transferStatus: 'validation-required' | 'conditional-fit' | 'blocked-by-constraints';
}

// Section 30.5: Opportunity Economics Simulator
export interface EconomicsScenarioInput {
  baselineViews: number;
  hypotheticalLiftPct: number;
  revenuePerThousandViews: number;
  productionHours: number;
  timeValuePerHour: number;
  additionalCashExpenses: number;
  currency: string;
  horizonDays: number;
}

export interface EconomicsScenarioOutput {
  additionalViews: number;
  additionalRevenue: number;
  timeCost: number;
  cashExpenses: number;
  estimatedEconomicCost: number;
  incrementalNetValue: number;
  roiPct: number | null;
  netValuePerHour: number | null;
  breakEvenAdditionalViews: number | null;
  breakEvenLiftPct: number | null;
}

export interface EconomicsScenario {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  opportunityRef: RevisionRef;
  mode: 'conservative' | 'base' | 'optimistic' | 'custom';
  input: EconomicsScenarioInput;
  assumptionRefs: readonly RevisionRef[];
  limitations: readonly string[];
  origin: 'synthetic-scenario';
}

// Section 30.6: Multi-Objective Value Estimate
export interface OpportunityValueEstimate {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  opportunityRef: RevisionRef;
  objectiveRef: RevisionRef;
  metricDefinitionRef: RevisionRef;
  unit: string;
  currency?: string;
  lowerScenarioValue: number | null;
  baseScenarioValue: number | null;
  upperScenarioValue: number | null;
  horizonDays: number;
  assumptionRefs: readonly RevisionRef[];
  evidenceRefs: readonly RevisionRef[];
  estimateKind: 'hypothetical-scenario' | 'historical-reference' | 'manual-estimate';
  limitations: readonly string[];
}

// Section 30.7: Feasibility Assessment
export interface FeasibilityAssessment {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  opportunityRef: RevisionRef;
  estimatedEffortHours: number | null;
  effortBasis:
    'historical-reference' | 'expert-estimate' | 'initial-assumption' | 'simulated-estimate';
  capacitySnapshotRef: RevisionRef | null;
  availableRunwayHoursSnapshot?: number | null;
  requiredAssetRefs: readonly RevisionRef[];
  rightsReceiptRefs: readonly RevisionRef[];
  dependencyRefs: readonly RevisionRef[];
  status: 'feasible' | 'conditional' | 'blocked' | 'unknown';
  limitations: readonly string[];
}

// Section 30.8 & 20: Validation Readiness Passport, MVV & Friction
export type ValidationReadinessStatus =
  | 'not-assessed'
  | 'insufficient-evidence'
  | 'not-testable'
  | 'needs-definition'
  | 'needs-capability-verification'
  | 'needs-feasibility-review'
  | 'ready-for-proposal'
  | 'blocked'
  | 'already-validated';

export interface ValidationReadinessCheckItem {
  id: string;
  label: string;
  description: string;
  passed: boolean | null;
}

export interface ValidationReadinessAssessment {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  opportunityRef: RevisionRef;
  status: ValidationReadinessStatus;
  hypothesisTestable: boolean | null;
  interventionDefined: boolean;
  metricAvailable: boolean | null;
  comparisonMeasurable: boolean | null;
  rightsAndFeasibilityReady: boolean | null;
  decisionRelevanceClear: boolean | null;
  capabilityRef: RevisionRef | null;
  previousExperimentRefs: readonly RevisionRef[];
  checks: readonly ValidationReadinessCheckItem[];
  unresolvedQuestions: readonly string[];
  blockers: readonly string[];
  minimumViableValidation: string;
  validationFriction: {
    estimatedDays: number | null;
    directExpenseUsd: number | null;
    effortHours: number | null;
    delayImpactSummary: string;
    requiredPlatformCapability: string;
    expectedEvidenceGain: string;
  };
  recommendedNextStep: string;
  limitations: readonly string[];
}

// Section 21: Value of Information (VoI) Lens (Qualitative + Optional Illustrative EVSI)
export type QualitativeVoIClassification =
  | 'additional-evidence-unlikely-to-change-decision'
  | 'validation-potentially-valuable'
  | 'validation-cost-may-exceed-usefulness'
  | 'evidence-gap-prevents-assessment'
  | 'reversible-low-cost-intervention'
  | 'high-cost-irreversible-requires-validation';

export interface ValueOfInformationInput {
  id: ID;
  workspaceId: ID;
  opportunityId: ID;
  fullImplementationCostUsd: number | null;
  limitedValidationCostUsd: number | null;
  currency: string;
  reversible: boolean;
  uncertaintySummary: string;
  potentialAvoidableLossUsd: number | null;
  delayCostSummary: string;
  existingEvidenceSufficient: boolean;
  // Optional P2 quantitative scenario tree (must sum to 1.0 to compute EVSI!)
  illustrativeProbabilityBranches?: readonly {
    outcomeLabel: string;
    probability: number;
    netPayoffIfInvestUsd: number;
    netPayoffIfAbstainUsd: number;
  }[];
}

// Section 30.9: Opportunity Validation Proposal (e.g., VAL-024)
export interface OpportunityValidationProposal {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  opportunityRef: RevisionRef;
  hypothesis: string;
  proposedIntervention: string;
  comparisonConcept: string | null;
  publicationRefs: readonly RevisionRef[];
  populationScope: string;
  candidatePrimaryMetricRef: RevisionRef | null;
  candidateGuardrailMetricRefs: readonly RevisionRef[];
  minimumMeaningfulEffect: {
    value: number;
    unit: string;
  } | null;
  estimatedEffortHours: number | null;
  platformCapabilityRef: RevisionRef | null;
  evidenceRefs: readonly RevisionRef[];
  counterEvidenceRefs: readonly RevisionRef[];
  decisionToInform: string;
  killCriteriaRefs: readonly ID[];
  limitations: readonly string[];
  status: 'draft' | 'reviewed' | 'approved-for-preview' | 'rejected' | 'stale';
}

// Section 30.10: Validation Result Reference (Consumed Read-Only from Experiments)
export interface OpportunityValidationResultRef {
  id: ID;
  workspaceId: ID;
  opportunityRef: RevisionRef;
  experimentRef: RevisionRef;
  outcome: ValidationOutcome;
  testedIntervention: string;
  populationScope: string;
  testedPlatform: string;
  testedFormat: string;
  primaryMetricRef: RevisionRef;
  observedEffect: number | null;
  effectUnit: string;
  validityAssessmentRef: RevisionRef;
  guardrailSummary: string;
  applicabilityConditions: readonly string[];
  limitations: readonly string[];
  reviewedAt?: string;
}

// Section 30.11: Transparent Priority Policy & MCDA Engine
export interface PriorityCriterion {
  id: ID;
  label: string;
  description: string;
  rubricRef: RevisionRef;
  weight: number;
  required: boolean;
  minScore: number;
  maxScore: number;
}

export interface PriorityPolicy {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  label: string;
  strategyPolicyRef?: RevisionRef;
  criteria: readonly PriorityCriterion[];
}

export interface OpportunityPriorityAssessment {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  opportunityRef: RevisionRef;
  policyRef: RevisionRef;
  assessments: readonly CriterionAssessment[];
}

export interface CriterionAssessment {
  criterionId: ID;
  rawScore: number | null;
  explanation: string;
  evidenceRefs: readonly RevisionRef[];
  applicability: 'applicable' | 'not-applicable' | 'unknown';
}

export type PriorityResult =
  | {
      status: 'rankable';
      score: number;
      contributions: readonly {
        criterionId: ID;
        label: string;
        rawScore: number;
        normalizedScore: number;
        normalizedWeight: number;
        contribution: number;
      }[];
      nonProbabilityDisclaimer: string;
    }
  | {
      status: 'blocked' | 'incomplete' | 'incompatible' | 'invalid-policy';
      reasons: readonly string[];
    };

// Section 24, 25, 26 & 27: Substitution, Decay, Assumption Ledger, Failure Memory, Kill Criteria & Evidence Graph
export interface SubstitutionAlternative {
  id: ID;
  workspaceId: ID;
  primaryOpportunityId: ID;
  label: string;
  isNoActionBaseline?: boolean;
  potentialValueSummary: string;
  estimatedEffortHours: number;
  cashExpenseUsd: number;
  evidenceAdequacy: OpportunityEvidenceStatus;
  rightsStatus: 'pass' | 'warn' | 'block' | 'not-applicable';
  qualityGuardrailNote: string;
  reversibility: 'high' | 'moderate' | 'low';
  strategicFitSummary: string;
  validationRequirement: string;
}

export interface OpportunityDecayProfile {
  id: ID;
  workspaceId: ID;
  opportunityId: ID;
  decayKind: 'time-sensitive' | 'evergreen' | 'seasonal' | 'recurring' | 'uncertain';
  evidenceFreshness: OpportunityFreshness;
  relevanceWindowSummary: string;
  scenarioHorizonCheckpoints: readonly {
    horizonLabel: string;
    hypotheticalRetainedValueRatioPct: number | null;
    assumptionNote: string;
  }[];
  limitations: readonly string[];
}

export interface ScenarioAssumptionRecord {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  opportunityId: ID;
  scenarioId: ID;
  description: string;
  currentValueLabel: string;
  source: string;
  reviewStatus: 'reviewed' | 'draft' | 'stale';
  reviewDate: string;
}

export interface FailureMemoryRecord {
  id: ID;
  workspaceId: ID;
  relatedOpportunityId: ID;
  historicalRef: RevisionRef;
  recordKind:
    | 'valid-negative-experiment'
    | 'inconclusive-experiment'
    | 'invalid-experiment'
    | 'rejected-opportunity'
    | 'deferred-investment'
    | 'abandoned-implementation';
  title: string;
  testedIntervention: string;
  conditions: string;
  outcomeSummary: string;
  validitySummary: string;
  failureReason: string;
  similarityToCurrent: string;
  newEvidenceRequiredToReopen: string;
  limitations: readonly string[];
}

export interface OpportunityKillCriterion {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  opportunityId: ID;
  conditionLabel: string;
  category:
    | 'rights'
    | 'cost-limit'
    | 'valid-negative-test'
    | 'invalidated-evidence'
    | 'superseded-goal'
    | 'quality-safety'
    | 'relevance';
  triggered: boolean;
  triggerDetail?: string;
}

export interface OpportunityEvidenceGraphData {
  opportunityId: ID;
  workspaceId: ID;
  nodes: readonly {
    id: ID;
    kind:
      | 'opportunity'
      | 'signal'
      | 'publication'
      | 'supporting-evidence'
      | 'counter-evidence'
      | 'strategic-goal'
      | 'assumption'
      | 'feasibility-rights'
      | 'skill'
      | 'validation-proposal'
      | 'experiment-result'
      | 'learning-record';
    label: string;
    refLabel: string;
    state: 'valid' | 'stale' | 'missing' | 'incompatible';
  }[];
  edges: readonly {
    id: ID;
    fromId: ID;
    toId: ID;
    relationshipLabel: string;
  }[];
}

// Section 30.12 & 30.13: Append-Only Decision Receipt & Controlled Handoff
export interface OpportunityDecisionReceipt {
  id: ID;
  workspaceId: ID;
  opportunityRef: RevisionRef;
  policyRef: RevisionRef;
  decision:
    | 'investigate'
    | 'prioritize'
    | 'approve-for-validation'
    | 'approve-for-development'
    | 'substitute'
    | 'defer'
    | 'reject'
    | 'reopen';
  gateEvaluationRefs: readonly RevisionRef[];
  evidenceRefs: readonly RevisionRef[];
  scenarioRefs: readonly RevisionRef[];
  alternativeRefs: readonly RevisionRef[];
  rationale: string;
  limitations: readonly string[];
  decidedBy: string;
  decidedAt: string;
}

export interface OpportunityHandoff {
  id: ID;
  workspaceId: ID;
  opportunityRef: RevisionRef;
  decisionReceiptRef: ID;
  targetModule:
    | 'experiments'
    | 'strategy'
    | 'idea-lab'
    | 'research-lab'
    | 'series-studio'
    | 'channels'
    | 'learning'
    | 'blueprint'
    | 'studio';
  linkedActionProposalId?: ID;
  requestedAction: string;
  evidenceRefs: readonly RevisionRef[];
  counterEvidenceRefs: readonly RevisionRef[];
  validationProposalRef?: RevisionRef;
  limitations: readonly string[];
  requiresApproval: true;
  status: 'draft' | 'approved-for-preview' | 'rejected' | 'stale';
}

export interface OpportunityCouncilSpecialist {
  id: ID;
  name: string;
  role:
    | 'opportunity-coordinator'
    | 'opportunity-analyst'
    | 'evidence-critic'
    | 'performance-analyst'
    | 'economics-analyst'
    | 'portfolio-analyst'
    | 'feasibility-analyst'
    | 'risk-analyst'
    | 'validation-advisor';
  mvpDefault: boolean;
  focusSummary: string;
  simulatedAssessment: string;
}

export const OPPORTUNITY_TARGET_TO_ACTION_MODULE: Readonly<
  Record<
    OpportunityHandoff['targetModule'],
    { module: ActionProposal['destinationModule']; href: string }
  >
> = {
  experiments: { module: 'strategy', href: '/analyze/experiments' },
  strategy: { module: 'strategy', href: '/strategy' },
  'idea-lab': { module: 'idea', href: '/pre-production/ideas' },
  'research-lab': { module: 'research', href: '/pre-production/research/sources-evidence' },
  'series-studio': { module: 'series-studio', href: '/series-studio/episodes' },
  channels: { module: 'channels', href: '/channels' },
  learning: { module: 'strategy', href: '/analyze/learning' },
  blueprint: { module: 'storyboard', href: '/pre-production/production-plan/blueprint' },
  studio: { module: 'studio', href: '/studio/execution-hub' },
};

export const FUTURE_OPPORTUNITIES_DATA_GATE = {
  gateId: 'OPP-DATA-00',
  title: 'Future Live Portfolio Telemetry, Financial Accounting & Experiment Execution Gate',
  scope:
    'Verify live platform traffic-mix APIs, accounting cost feeds, and production booking pipelines without altering frontend decision contracts.',
  status: 'documentation-only-deferred',
} as const;
