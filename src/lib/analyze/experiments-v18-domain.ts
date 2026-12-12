// Canonical Strict TypeScript Domain Contracts for VAS Analyze — Experiments V18 (Section 37).
// Strictly Frontend-Only: Hypothesis-to-Evidence Validation & Scientific Decision System.
// Preserves independent multi-dimensional experiment semantics (Protocol, Lifecycle, Validity,
// Outcome, Decision, Replication, Freshness, Origin, Handoff) without backend execution.

import type { ActionProposal, ID, RevisionRef } from './domain.ts';

// ============================================================================
// 1. CORE TAXONOMY & MULTI-DIMENSIONAL ENUMS (Sections 9, 36 & 37.1)
// ============================================================================

export type ExperimentDomain =
  | 'packaging'
  | 'opening-hook'
  | 'narrative'
  | 'visual-treatment'
  | 'audio-treatment'
  | 'content-format'
  | 'distribution'
  | 'conversion'
  | 'audience-utility'
  | 'production-efficiency';

export type StudyDesign =
  | 'randomized-ab'
  | 'randomized-abn'
  | 'factorial'
  | 'switchback'
  | 'matched-comparison'
  | 'before-after'
  | 'holdout'
  | 'qualitative'
  | 'provider-undisclosed'
  | 'simulation';

export type AnalysisMethod =
  | 'descriptive'
  | 'independent-proportions'
  | 'frequentist-other'
  | 'bayesian'
  | 'sequential'
  | 'provider-native'
  | 'qualitative';

export type ExperimentDataOrigin = 'synthetic' | 'provider-native-fixture' | 'local-import';

export type ExperimentLifecycle =
  | 'draft'
  | 'under-review'
  | 'approved'
  | 'running'
  | 'paused'
  | 'completed'
  | 'cancelled'
  | 'archived';

export type ExperimentValidity = 'pending' | 'valid' | 'limited' | 'invalid';

export type ExperimentOutcome =
  'pending' | 'supported' | 'not-supported' | 'inconclusive' | 'equivalent' | 'not-interpretable';

export type ExperimentDecisionKind =
  'adopt' | 'reject' | 'retest' | 'request-replication' | 'defer' | 'restrict';

export type ExperimentFreshness = 'current' | 'review-due' | 'stale';

export type ExperimentWorkbenchMode = 'design' | 'monitoring' | 'analysis' | 'decision';

export type ExperimentSavedViewId =
  'all' | 'active-review' | 'null-negative-inconclusive' | 'replications' | 'collisions';

export type ExperimentDockTabId =
  | 'replay'
  | 'deviations'
  | 'collisions'
  | 'failure-atlas'
  | 'replication'
  | 'provenance'
  | 'decisions'
  | 'learning-preview'
  | 'skills-map';

export type ExperimentalUnitKind =
  | 'viewer'
  | 'session'
  | 'impression'
  | 'publication'
  | 'cluster'
  | 'time-period'
  | 'other'
  | 'unknown';

export type ExperimentCalcResult<T> =
  | {
      status: 'ok';
      value: T;
      assumptions: readonly string[];
      limitations: readonly string[];
    }
  | {
      status:
        | 'invalid-input'
        | 'unsupported'
        | 'unavailable'
        | 'incompatible'
        | 'blocked'
        | 'assumptions-not-met';
      reasons: readonly string[];
    };

// ============================================================================
// 2. HYPOTHESIS REGISTRY & OPPORTUNITY INTAKE (Sections 10, 11 & 37.2)
// ============================================================================

export interface HypothesisFamilyRecord {
  id: ID;
  workspaceId: ID;
  title: string;
  questionSummary: string;
  memberHypothesisIds: readonly ID[];
  scopeDisclaimer: string;
}

export interface HypothesisRecord {
  id: ID;
  revisionId: string;
  workspaceId: ID;
  projectId?: ID;
  seriesId?: ID;
  episodeId?: ID;
  hypothesisFamilyId?: ID;
  domain: ExperimentDomain;
  title: string;
  originalObservation: string;
  statement: string;
  sourceOpportunityRef?: RevisionRef;
  sourceValidationProposalRef?: RevisionRef;
  sourceFindingRefs: readonly RevisionRef[];
  intervention: string;
  comparisonConcept: string;
  populationScope: string;
  expectedDirection: 'increase' | 'decrease' | 'equivalence' | 'non-directional';
  candidateMetricRef: RevisionRef | null;
  candidateGuardrailLabel?: string;
  minimumUsefulEffect: {
    value: number;
    unit: 'percentage-points' | 'relative-percent' | 'hours' | 'seconds';
  } | null;
  supportingEvidenceRefs: readonly RevisionRef[];
  counterEvidenceRefs: readonly RevisionRef[];
  alternativeExplanations: readonly string[];
  limitations: readonly string[];
  status: 'draft' | 'under-review' | 'reviewed' | 'rejected' | 'superseded';
  createdAt: string;
  updatedAt: string;
}

export interface HypothesisQualityEvaluation {
  hypothesisId: ID;
  passedCount: number;
  totalCount: number;
  readyForProtocol: boolean;
  checks: readonly {
    id: string;
    label: string;
    passed: boolean;
    detail: string;
  }[];
}

export interface OpportunityIntakeReview {
  id: ID;
  workspaceId: ID;
  opportunityRef: RevisionRef;
  validationProposalRef: RevisionRef;
  linkedHypothesisId: ID | null;
  linkedProtocolId: ID | null;
  intakeStatus: 'pending-review' | 'linked-draft' | 'redesign-requested' | 'stale-source';
  acceptedModifications: readonly string[];
  feasibilityNotes: readonly string[];
}

// ============================================================================
// 3. VARIANTS, VARIABLE ISOLATION & PROTOCOL LOCK (Sections 12–14 & 37.3–37.6)
// ============================================================================

export interface ExperimentVariantRef {
  id: ID;
  experimentId: ID;
  label: string;
  role: 'control' | 'treatment' | 'holdout';
  creativeRevisionRefs: readonly RevisionRef[];
  publicationRefs: readonly RevisionRef[];
  interventionDescription: string;
  plannedAllocationRatio: number | null;
  previewAssetRef?: RevisionRef;
  posterCaption: string;
}

export interface VariableDefinition {
  id: ID;
  label: string;
  role: 'intervention' | 'controlled' | 'covariate' | 'outcome' | 'potential-confounder';
}

export type VariableValue = string | number | boolean | RevisionRef | null;

export interface VariableComparison {
  id: ID;
  protocolId: ID;
  variableId: ID;
  variableLabel: string;
  variantValues: Readonly<Record<string, VariableValue>>;
  expectedState: 'changed' | 'controlled' | 'required' | 'not-applicable';
  observedState: 'matches-protocol' | 'deviation' | 'uncontrolled' | 'unknown';
  evidenceRefs: readonly RevisionRef[];
}

export type StoppingRule =
  | {
      kind: 'fixed-horizon';
      targetSample: number | null;
      maximumDurationDays: number | null;
      earlyTerminationPolicy: string;
    }
  | {
      kind: 'sequential';
      procedureId: string;
      plannedInterimSamples: readonly number[];
      maximumSample: number;
      boundarySpecificationRef: RevisionRef | null;
    }
  | {
      kind: 'provider-controlled';
      providerPolicyRef: RevisionRef;
      limitations: readonly string[];
    }
  | {
      kind: 'qualitative';
      completionCriteria: readonly string[];
    };

export interface ExperimentProtocol {
  id: ID;
  revisionId: string;
  workspaceId: ID;
  hypothesisRef: RevisionRef;
  design: StudyDesign;
  analysisMethod: AnalysisMethod;
  analysisRole: 'confirmatory' | 'exploratory' | 'subgroup-unplanned' | 'amendment';
  bundledIntervention: boolean;
  experimentalUnit: ExperimentalUnitKind;
  targetPopulation: string;
  eligibilityRules: readonly string[];
  assignmentMechanismRef: RevisionRef | null;
  assignmentSummary: string;
  variantRefs: readonly RevisionRef[];
  variableComparisonRefs: readonly RevisionRef[];
  primaryMetricRef: RevisionRef;
  secondaryMetricRefs: readonly RevisionRef[];
  guardrailRefs: readonly RevisionRef[];
  samplePlanRef: RevisionRef | null;
  exposureAndMeasurementWindow: string;
  equivalenceMarginPp?: number | null;
  acceptableHarmThresholdPp?: number;
  stoppingRule: StoppingRule;
  exclusionCriteria: readonly string[];
  missingDataPolicy: string;
  multiplicityPolicy: string;
  decisionCriteria: readonly string[];
  providerCapabilityRef: RevisionRef | null;
  limitations: readonly string[];
  status: 'draft' | 'under-review' | 'locked' | 'superseded';
  createdAt: string;
  lockedAt?: string;
  lockedBy?: string;
  approvalReceiptId?: string;
  localProtocolFingerprint?: string;
  amendedFromRevisionId?: string;
  amendmentRationale?: string;
}

// ============================================================================
// 4. PROVIDER CAPABILITY & SAMPLE SIZE PLANNER (Sections 15, 16 & 37.7–37.8)
// ============================================================================

export interface ExperimentProviderCapability {
  id: ID;
  revisionId: string;
  providerId: string;
  providerName: string;
  feasibilityLevel: 1 | 2 | 3;
  supportedDomains: readonly ExperimentDomain[];
  supportedDesigns: readonly StudyDesign[];
  assignmentControl: 'supported' | 'provider-controlled' | 'unsupported' | 'not-verified';
  resultGranularity: 'unit-level' | 'aggregate' | 'native-verdict' | 'qualitative' | 'unavailable';
  availableMetricRefs: readonly RevisionRef[];
  requiredPermissions: readonly string[];
  verificationState:
    | 'fixture-supported'
    | 'partially-supported'
    | 'not-verified'
    | 'unsupported'
    | 'permission-required'
    | 'manual-import-only';
  lastVerificationRef: string;
  executionMode: 'simulation-only';
  limitations: readonly string[];
}

export interface ProportionSamplePlanInput {
  baselineProbability: number;
  mdeValue: number;
  effectUnit: 'percentage-points' | 'relative-percent';
  alpha: number;
  plannedPower: number;
  allocationRatio: number;
}

export interface ProportionSamplePlan {
  id: ID;
  revisionId: string;
  workspaceId: ID;
  method: 'two-independent-proportions-fixed-horizon';
  baselineProbability: number;
  targetProbability: number;
  minimumUsefulEffectPp: number;
  alpha: number;
  plannedPower: number;
  allocationRatio: 0.5;
  requiredPerGroup: number | null;
  totalRequired: number | null;
  plannedSamplePerGroup: number;
  assumptions: readonly string[];
}

// ============================================================================
// 5. RESULT SNAPSHOTS, TIME SERIES & STATISTICAL RESULTS (Sections 18–21 & 37.9–37.10)
// ============================================================================

export interface BinaryGroupObservation {
  variantId: ID;
  variantLabel: string;
  role: 'control' | 'treatment' | 'holdout';
  assignedUnits: number;
  analyzableUnits: number;
  successes: number;
  excludedUnits: number;
  missingOutcomeUnits: number;
  secondaryRatePct?: number | null;
}

export interface ExperimentTimeSeriesPoint {
  dayIndex: number;
  dateLabel: string;
  periodControlAnalyzable: number | null;
  periodControlSuccesses: number | null;
  periodTreatmentAnalyzable: number | null;
  periodTreatmentSuccesses: number | null;
  cumulativeControlRatePct: number | null;
  cumulativeTreatmentRatePct: number | null;
  availability: 'available' | 'missing-gap';
  protocolEventLabel?: string;
  plannedAnalysisPoint?: boolean;
}

export interface ResultSnapshotBase {
  id: ID;
  revisionId: string;
  workspaceId: ID;
  experimentRunId: ID;
  protocolRef: RevisionRef;
  datasetRevision: string;
  metricDefinitionRef: RevisionRef;
  experimentalUnit: ExperimentalUnitKind;
  origin: ExperimentDataOrigin;
  observedAt: string;
  periodStart: string;
  periodEnd: string;
  provenanceRefs: readonly RevisionRef[];
  timeSeries?: readonly ExperimentTimeSeriesPoint[];
  limitations: readonly string[];
}

export type ExperimentResultSnapshot =
  | (ResultSnapshotBase & {
      kind: 'binary-aggregate';
      groups: readonly BinaryGroupObservation[];
    })
  | (ResultSnapshotBase & {
      kind: 'descriptive-comparative';
      unitLabel: string;
      controlLabel: string;
      treatmentLabel: string;
      controlAssignedUnits: number;
      treatmentAssignedUnits: number;
      controlValue: number;
      treatmentValue: number;
      secondaryControlCtrPct?: number | null;
      secondaryTreatmentCtrPct?: number | null;
    })
  | (ResultSnapshotBase & {
      kind: 'provider-native-verdict';
      providerId: string;
      nativeVerdict: string;
      nativeMetricLabel: string;
      nativeMethodDescription: string | null;
      nativeStoppingSummary: string;
    })
  | (ResultSnapshotBase & {
      kind: 'qualitative';
      findingRefs: readonly RevisionRef[];
      qualitativeSummary: string;
    })
  | (ResultSnapshotBase & {
      kind: 'unsupported';
      reason: string;
    });

export interface ConfidenceInterval {
  lower: number;
  upper: number;
  confidenceLevel: number;
  unit: 'percentage-points' | 'relative-percent' | 'ratio';
  methodId: string;
}

export type StatisticalResult =
  | {
      status: 'calculated';
      sourceResultRef: RevisionRef;
      protocolRef: RevisionRef;
      engineId: 'vas-freq-two-prop-v18';
      engineVersion: '18.0.0-fe';
      method: 'independent-proportions';
      controlRate: number;
      treatmentRate: number;
      controlRatePct: number;
      treatmentRatePct: number;
      absoluteEffectPp: number;
      relativeLiftPct: number | null;
      riskRatio: number | null;
      cohensH: number | null;
      zStatistic: number | null;
      pValue: number | null;
      unpooledSePp: number;
      pooledNullSePp: number;
      absoluteEffectInterval: ConfidenceInterval | null;
      assumptions: readonly string[];
      limitations: readonly string[];
    }
  | {
      status: 'descriptive-only';
      sourceResultRef: RevisionRef;
      protocolRef: RevisionRef;
      engineId: 'vas-descriptive-diff-v18';
      engineVersion: '18.0.0-fe';
      unitLabel: string;
      controlValue: number;
      treatmentValue: number;
      absoluteDifference: number;
      relativeDifferencePct: number | null;
      secondaryCtrDeltaPp: number | null;
      limitations: readonly string[];
    }
  | {
      status: 'native-verdict';
      sourceResultRef: RevisionRef;
      providerId: string;
      verdict: string;
      nativeMetricLabel: string;
      nativeMethodDescription: string | null;
      limitations: readonly string[];
    }
  | {
      status: 'qualitative-summary';
      sourceResultRef: RevisionRef;
      summary: string;
      findingRefs: readonly RevisionRef[];
      limitations: readonly string[];
    }
  | {
      status: 'unavailable' | 'unsupported' | 'invalid-input' | 'assumptions-not-met';
      reasons: readonly string[];
    };

export type PracticalSignificanceState =
  | 'meaningful-benefit-supported'
  | 'positive-but-practical-benefit-uncertain'
  | 'statistically-detectable-but-practically-small'
  | 'possible-meaningful-harm'
  | 'inconclusive'
  | 'equivalent-within-margin'
  | 'invalid'
  | 'not-assessable';

export interface PracticalSignificanceAssessment {
  state: PracticalSignificanceState;
  minimumUsefulEffectPp: number | null;
  observedEffectPp: number | null;
  intervalLowerPp: number | null;
  intervalUpperPp: number | null;
  mandatoryGuardrailsSatisfied: boolean;
  implementationBurdenNote: string;
  summary: string;
}

// ============================================================================
// 6. VALIDITY, SRM, CONFOUNDERS & GUARDRAILS (Sections 22–26 & 37.11)
// ============================================================================

export type ValidityGateKind =
  | 'protocol-integrity'
  | 'methodology'
  | 'assignment'
  | 'variable-isolation'
  | 'sample-integrity'
  | 'measurement'
  | 'stopping-rule'
  | 'multiplicity'
  | 'confounders'
  | 'guardrails'
  | 'result-provenance';

export interface ValidityGateEvaluation {
  id: ID;
  kind: ValidityGateKind;
  label: string;
  mandatory: boolean;
  outcome: 'passed' | 'warning' | 'blocked' | 'unknown' | 'not-applicable' | 'not-evaluated';
  evidenceRefs: readonly RevisionRef[];
  explanation: string;
  remediation?: string;
}

export interface ExperimentValidityAssessment {
  id: ID;
  revisionId: string;
  protocolRef: RevisionRef;
  resultRef: RevisionRef;
  gates: readonly ValidityGateEvaluation[];
  overallValidity: ExperimentValidity;
  permittedInterpretation:
    'causal-within-assumptions' | 'associational' | 'descriptive' | 'qualitative' | 'none';
  limitations: readonly string[];
}

export interface SampleRatioMismatchEvaluation {
  status: 'checked' | 'not-applicable' | 'insufficient-counts';
  plannedControlRatio: number | null;
  observedControlShare: number | null;
  totalAssignedUnits: number;
  expectedCounts: readonly number[];
  observedCounts: readonly number[];
  chiSquareStatistic: number | null;
  degreesOfFreedom: number | null;
  pValue: number | null;
  mismatchFlagged: boolean;
  summary: string;
}

export type ConfounderDiagnosticState =
  | 'no-detected-issue'
  | 'potential-issue'
  | 'needs-investigation'
  | 'material-concern'
  | 'unknown'
  | 'not-applicable';

export type ExperimentConfounderCategory =
  | 'temporal-bias'
  | 'seasonality'
  | 'traffic-source-shift'
  | 'selection-bias'
  | 'external-events'
  | 'distribution-changes'
  | 'platform-algorithm-changes'
  | 'novelty-effects'
  | 'carryover-effects'
  | 'variant-contamination'
  | 'experiment-interference'
  | 'missingness'
  | 'survivorship-bias'
  | 'measurement-changes'
  | 'unplanned-exclusions';

export interface ExperimentConfounderFinding {
  id: ID;
  workspaceId: ID;
  experimentId: ID;
  affectedProtocolOrRunRef: RevisionRef;
  category: ExperimentConfounderCategory;
  state: ConfounderDiagnosticState;
  description: string;
  supportingEvidenceRefs: readonly RevisionRef[];
  interpretationImpact: string;
  reviewState: 'unreviewed' | 'reviewed' | 'mitigated';
  resolutionRequirement: string;
  limitations: readonly string[];
}

export type ExperimentGuardrailOutcome =
  'passed' | 'breached' | 'uncertain' | 'not-measured' | 'review-required' | 'not-applicable';

export interface ExperimentGuardrailEvaluation {
  id: ID;
  workspaceId: ID;
  experimentId: ID;
  kind: 'quantitative' | 'qualitative-policy';
  label: string;
  ownerModule: string;
  policyOrMetricRef: RevisionRef;
  mandatory: boolean;
  thresholdDirection?: 'min' | 'max';
  thresholdValue?: number;
  unit?: string;
  observedSummary: string;
  outcome: ExperimentGuardrailOutcome;
  explanation: string;
}

// ============================================================================
// 7. COLLISIONS, REPLAY, DEVIATIONS, REPLICATION & FAILURE ATLAS (Sections 27–32)
// ============================================================================

export type ExperimentCollisionOutcome =
  | 'no-detected-collision'
  | 'potential-overlap'
  | 'requires-review'
  | 'mutually-exclusive-design-required'
  | 'approved-coordinated-design'
  | 'blocking-interference'
  | 'unknown';

export interface ExperimentCollisionFinding {
  id: ID;
  workspaceId: ID;
  experimentAId: ID;
  experimentBId: ID;
  sharedPublicationIds: readonly ID[];
  overlappingWindowSummary: string;
  sharedTargets: readonly string[];
  outcome: ExperimentCollisionOutcome;
  attributionRiskSummary: string;
  proposedRemedies: readonly string[];
}

export type ExperimentReplayEventCategory =
  | 'hypothesis-created'
  | 'protocol-drafted'
  | 'protocol-reviewed'
  | 'protocol-locked'
  | 'execution-approved-for-preview'
  | 'simulated-run-started'
  | 'observation-snapshot-received'
  | 'assignment-anomaly-detected'
  | 'protocol-deviation-recorded'
  | 'interim-review-reached'
  | 'run-completed'
  | 'validity-assessed'
  | 'statistical-analysis-generated'
  | 'decision-reviewed'
  | 'learning-candidate-proposed'
  | 'result-superseded';

export interface ExperimentReplayEvent {
  id: ID;
  workspaceId: ID;
  experimentId: ID;
  category: ExperimentReplayEventCategory;
  timestamp: string;
  actor: string;
  refLabel: string;
  summary: string;
  knownStateSummary: string;
}

export interface ProtocolDeviationRecord {
  id: ID;
  workspaceId: ID;
  experimentId: ID;
  runId: ID;
  originalProtocolRef: RevisionRef;
  affectedComponent: string;
  expectedBehavior: string;
  observedDifference: string;
  detectedAt: string;
  evidenceRef: RevisionRef;
  materiality: 'minor-documented' | 'material-invalidating' | 'requires-scope-restriction';
  interpretationImpact: string;
  reviewerDecision: string;
  resolution: string;
}

export interface ReplicationLink {
  id: ID;
  workspaceId: ID;
  familyLabel: string;
  originalExperimentRef: RevisionRef;
  relatedExperimentRef: RevisionRef;
  relationship:
    'direct-replication' | 'conceptual-replication' | 'context-extension' | 'protocol-refinement';
  comparability: 'compatible' | 'partially-compatible' | 'incompatible' | 'unknown';
  assessment: 'pending' | 'consistent' | 'context-dependent' | 'contradicted' | 'insufficient';
  contextDifferenceSummary: string;
  limitations: readonly string[];
}

export interface ExperimentContradictionFinding {
  id: ID;
  workspaceId: ID;
  title: string;
  supportingExperimentId: ID;
  opposingExperimentId: ID;
  contextDifference: string;
  measurementDifference: string;
  governanceRule: string;
}

export type FailureAtlasReason =
  | 'weak-initial-hypothesis'
  | 'insufficient-observations'
  | 'incompatible-measurement'
  | 'unsupported-assignment'
  | 'protocol-deviations'
  | 'contaminated-comparison'
  | 'guardrail-breach'
  | 'small-practical-benefit'
  | 'context-dependent-effect'
  | 'valid-evidence-of-harm';

export interface FailureAtlasEntry {
  id: ID;
  workspaceId: ID;
  experimentId: ID;
  hypothesisId: ID;
  resultClassification:
    | 'valid-negative-effect'
    | 'hypothesis-not-supported'
    | 'inconclusive-result'
    | 'invalid-result'
    | 'insufficient-observations'
    | 'operationally-cancelled';
  primaryReason: FailureAtlasReason;
  methodologicalLesson: string;
  antiCherryPickingNote: string;
}

export interface ExperimentSensitivityScenario {
  id: ID;
  workspaceId: ID;
  experimentId: ID;
  role: 'primary-prespecified' | 'sensitivity-check' | 'exploratory-check';
  label: string;
  changedAssumption: string;
  reason: string;
  controlSuccesses: number;
  controlSample: number;
  treatmentSuccesses: number;
  treatmentSample: number;
  limitation: string;
  interpretationImpact: string;
}

// ============================================================================
// 8. RUNS, RECORDS, APPLICABILITY, RECEIPTS & HANDOFFS (Sections 33–41 & 37.12–37.16)
// ============================================================================

export interface ExperimentRun {
  id: ID;
  revisionId: string;
  workspaceId: ID;
  experimentId: ID;
  protocolRef: RevisionRef;
  lifecycle: ExperimentLifecycle;
  executionMode: 'simulation-only';
  resultRefs: readonly RevisionRef[];
  deviationRefs: readonly RevisionRef[];
  startedAt?: string;
  completedAt?: string;
}

export interface ExperimentRecord {
  id: ID;
  revisionId: string;
  workspaceId: ID;
  projectId?: ID;
  seriesId?: ID;
  episodeId?: ID;
  publicationIds: readonly ID[];
  title: string;
  domain: ExperimentDomain;
  hypothesisRef: RevisionRef;
  currentProtocolRef: RevisionRef;
  runRefs: readonly RevisionRef[];
  replicationRefs: readonly RevisionRef[];
  latestReviewedRunRef: RevisionRef | null;
  latestDecisionRef: RevisionRef | null;
  freshness: ExperimentFreshness;
  driftTriggerNote?: string;
  legacyV14ValidityAlias?: 'supported' | 'inconclusive' | 'invalid';
  createdAt: string;
  updatedAt: string;
}

export interface ApplicabilityEnvelope {
  id: ID;
  revisionId: string;
  workspaceId: ID;
  experimentId: ID;
  testedIntervention: string;
  platformRefs: readonly string[];
  contentFormats: readonly string[];
  topicOrGenreScope: string;
  populationScope: string;
  experimentalUnit: ExperimentalUnitKind;
  metricDefinitionRef: RevisionRef;
  supportingResultRefs: readonly RevisionRef[];
  applicableConditions: readonly string[];
  excludedConditions: readonly string[];
  invalidationConditions: readonly string[];
  unresolvedQuestions: readonly string[];
  replicationRequired: boolean;
}

export interface ExperimentDecisionReceipt {
  id: ID;
  workspaceId: ID;
  experimentRef: RevisionRef;
  protocolRef: RevisionRef;
  resultRef: RevisionRef;
  validityAssessmentRef: RevisionRef;
  outcome: ExperimentOutcome;
  decision: ExperimentDecisionKind;
  applicabilityRef: RevisionRef | null;
  evidenceRefs: readonly RevisionRef[];
  guardrailRefs: readonly RevisionRef[];
  rationale: string;
  limitations: readonly string[];
  decidedBy: string;
  decidedAt: string;
  historicalStatus: 'current-active' | 'flagged-for-re-evaluation' | 'superseded';
  driftTriggerSummary?: string;
  supersedesDecisionId?: ID;
}

export interface LearningCandidatePreview {
  id: ID;
  workspaceId: ID;
  sourceExperimentRef: RevisionRef;
  decisionReceiptId: ID;
  candidateKind: 'scoped-intervention-lesson' | 'methodological-guardrail-lesson';
  proposedStatement: string;
  supportingExperimentRefs: readonly RevisionRef[];
  counterEvidenceRefs: readonly RevisionRef[];
  replicationRefs: readonly RevisionRef[];
  applicabilityRef: RevisionRef;
  limitations: readonly string[];
  reEvaluationConditions: readonly string[];
  status: 'draft-candidate' | 'submitted-for-learning-review';
}

export interface ExperimentHandoff {
  id: ID;
  workspaceId: ID;
  experimentRef: RevisionRef;
  decisionReceiptId: ID;
  targetModule:
    | 'opportunities'
    | 'learning'
    | 'strategy'
    | 'channels'
    | 'studio'
    | 'script'
    | 'storyboard'
    | 'blueprint'
    | 'story-intelligence';
  requestedAction: string;
  supportingResultRefs: readonly RevisionRef[];
  applicabilityRef: RevisionRef | null;
  limitations: readonly string[];
  requiresApproval: true;
  status: 'draft' | 'reviewed' | 'approved-for-preview' | 'rejected' | 'stale';
}

export interface ExperimentCouncilSpecialist {
  id: ID;
  name: string;
  role:
    | 'experiment-coordinator'
    | 'experimental-methodologist'
    | 'evidence-critic'
    | 'hypothesis-architect'
    | 'statistical-analyst'
    | 'sample-integrity-analyst'
    | 'confounder-analyst'
    | 'replication-analyst'
    | 'guardrail-reviewer'
    | 'decision-advisor';
  mvpDefault: boolean;
  allowedActionsSummary: string;
  simulatedAssessment: string;
  prohibitedBoundary: string;
}

export const EXPERIMENT_TARGET_TO_ACTION_MODULE: Readonly<
  Record<
    ExperimentHandoff['targetModule'],
    { module: ActionProposal['destinationModule']; href: string }
  >
> = {
  opportunities: { module: 'strategy', href: '/analyze/opportunities' },
  learning: { module: 'series-studio', href: '/analyze/learning' },
  strategy: { module: 'strategy', href: '/strategy' },
  channels: { module: 'channels', href: '/channels' },
  studio: { module: 'studio', href: '/studio/execution-hub' },
  script: { module: 'script', href: '/pre-production/script' },
  storyboard: { module: 'storyboard', href: '/pre-production/storyboard' },
  blueprint: { module: 'creative-workflows', href: '/pre-production/production-plan/blueprint' },
  'story-intelligence': {
    module: 'story-intelligence',
    href: '/pre-production/story/narrative-structure',
  },
};

export const FUTURE_EXPERIMENTS_DATA_GATE = {
  gateId: 'EXP-DATA-00',
  status: 'deferred-by-frontend-boundary',
  deferredCapabilities: [
    'Live platform A/B execution, OAuth permissions, and real audience randomization',
    'Python / SciPy / statsmodels statistical worker execution (statistical_analysis.py, run_experiment.py)',
    'Bayesian, sequential alpha-spending, CUPED, factorial, and meta-analysis inference engines',
    'Real counterfactual estimation and cross-session database persistence',
  ],
} as const;
