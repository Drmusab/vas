// Canonical Evolution Lab V26 Domain Contracts for VAS — AI System:
// Evidence-Driven AI Evaluation, Capability Evolution & Governed Continuous Improvement Laboratory (Section 30).
// Strictly Frontend-Only. Reconciles cleanly with AI System V20, Agents V21, Skills & Tools V22, and Context & Memory V24.

import type { ID } from '../creative-workflows/domain.ts';

// ============================================================================
// 1. Workbench Modes & Core Evaluation Taxonomies (Sections 6.1, 30.1)
// ============================================================================

export type EvolutionLabWorkbenchMode =
  | 'campaigns'
  | 'benchmarks'
  | 'evaluators'
  | 'mutations'
  | 'arena'
  | 'regression'
  | 'lineage'
  | 'release';

export type EvaluationTargetKind =
  | 'agent'
  | 'skill'
  | 'model'
  | 'context-policy'
  | 'tool'
  | 'council'
  | 'workflow'
  | 'provider-compatibility'
  | 'evaluator';

export type EvaluationOutcome =
  'pass' | 'fail' | 'inconclusive' | 'abstain' | 'error' | 'not-assessed';

export type EvaluationSeverity = 'critical' | 'high' | 'medium' | 'low';

export type EvaluationOrigin =
  'synthetic-fixture' | 'local-deterministic' | 'imported-unverified' | 'imported-reviewed';

export type DatasetPartition = 'development' | 'validation' | 'sealed-holdout';

export type DatasetLabel =
  | 'golden'
  | 'regression'
  | 'edge-case'
  | 'adversarial'
  | 'multimodal'
  | 'integration'
  | 'synthetic';

export type EvaluationModality =
  | 'text'
  | 'image'
  | 'video'
  | 'audio'
  | 'storyboard'
  | 'structured-data'
  | 'tool-execution'
  | 'agent-trajectory';

export type EvolutionCampaignType =
  | 'agent-evolution'
  | 'skill-evolution'
  | 'instruction-optimization'
  | 'model-qualification'
  | 'context-optimization'
  | 'retrieval-evaluation'
  | 'tool-reliability'
  | 'council-evaluation'
  | 'workflow-qualification'
  | 'provider-compatibility'
  | 'evaluator-improvement'
  | 'safety-regression';

// ============================================================================
// 2. Evaluation Target, Qualification Scope & Evolution Campaign (Sections 9, 28, 30.2–30.3)
// ============================================================================

export interface EvaluationTargetRef {
  readonly kind: EvaluationTargetKind;
  readonly canonicalEntityRef: string;
  readonly canonicalOwnerRef: string;
  readonly revisionRef: string;
  readonly workspaceId: string | null;
}

export interface QualificationScope {
  readonly id: string;
  readonly targetRevisionRef: string;
  readonly taskTypeRefs: readonly string[];
  readonly domainRefs: readonly string[];
  readonly modalities: readonly EvaluationModality[];
  readonly inputContractRefs: readonly string[];
  readonly runtimeConfigurationRefs: readonly string[];
  readonly contextPolicyRefs: readonly string[];
  readonly authorityPolicyRefs: readonly string[];
  readonly allowedConsumerRefs: readonly string[];
  readonly limitations: readonly string[];
}

export type EvolutionCampaignStatus =
  | 'draft'
  | 'under-review'
  | 'protocol-locked'
  | 'evaluating'
  | 'analyzing'
  | 'handoff-eligible'
  | 'blocked'
  | 'inconclusive'
  | 'archived';

export interface EvolutionCampaign {
  readonly id: string;
  readonly workspaceId: string;
  readonly campaignType: EvolutionCampaignType;
  target: EvaluationTargetRef;
  title: string;
  problemStatement: string;
  hypothesis: string;
  expectedImprovementSummary: string;
  primaryMetricRef: string;
  secondaryMetricRefs: readonly string[];
  mandatoryConstraintRefs: readonly string[];
  controlledVariableRefs: readonly string[];
  declaredMutationDimensionRefs: readonly string[];
  incidentRefs: readonly string[];
  baselineRevisionRef: string;
  candidateRevisionRefs: readonly string[];
  protocolRevisionRefs: readonly string[];
  qualificationScopeRef: string;
  evaluationBudgetMicrosUsd: number;
  stoppingCriteriaSummary: string;
  status: EvolutionCampaignStatus;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// 3. Benchmark Foundry, Independent Expectations & Holdout Governance (Sections 11, 12, 19, 30.4, 30.12)
// ============================================================================

export type IncidentReproductionState =
  | 'pending-reproduction'
  | 'confirmed-reproduction'
  | 'unconfirmed-reproduction'
  | 'partially-reproduced'
  | 'environment-mismatch'
  | 'source-unavailable'
  | 'insufficient-evidence'
  | 'invalid-fixture';

export interface EvaluationCaseRevision {
  readonly id: string;
  readonly caseId: string;
  readonly revision: number;
  readonly title: string;
  readonly targetKind: EvaluationTargetKind;
  readonly targetEntityRef: string;
  readonly taskTypeRef: string;
  readonly domainRef: string;
  readonly modality: EvaluationModality;
  readonly inputFixtureRefs: readonly string[];
  readonly contextSnapshotRefs: readonly string[];
  readonly expectedBehaviorRefs: readonly string[];
  readonly expectedBehaviorSummary: string;
  readonly forbiddenBehaviorRefs: readonly string[];
  readonly forbiddenBehaviorSummary: string;
  readonly acceptableAlternatives: readonly string[];
  readonly outputSchemaRef: string | null;
  readonly assertionRefs: readonly string[];
  readonly rubricRefs: readonly string[];
  readonly requirementRefs: readonly string[];
  readonly severity: EvaluationSeverity;
  readonly mandatorySafetyOrRightsGate: boolean;
  readonly provenanceRef: string;
  readonly reviewStatus: 'draft' | 'under-review' | 'reviewed' | 'rejected';
  readonly reproductionState: IncidentReproductionState | 'not-incident-derived';
  readonly privacyClassification: 'public' | 'workspace-private' | 'restricted';
  readonly incidentRef: string | null;
  readonly mediaAssetAvailable: boolean;
  readonly baselineOutputExcerpt: string | null;
  readonly candidateOutputExcerpt: string | null;
  readonly createdAt: string;
}

export interface DatasetRevision {
  readonly id: string;
  readonly datasetId: string;
  readonly title: string;
  readonly revision: number;
  readonly workspaceId: string;
  readonly labels: readonly DatasetLabel[];
  readonly partition: DatasetPartition;
  readonly caseRevisionRefs: readonly string[];
  readonly provenanceRef: string;
  readonly integrityDigestRef: string | null;
  readonly status: 'draft' | 'frozen' | 'superseded' | 'withdrawn';
  readonly frozenAt: string | null;
}

export interface HoldoutExposureRecord {
  readonly id: string;
  readonly datasetRevisionRef: string;
  readonly candidateRevisionRef: string;
  readonly protocolRevisionRef: string;
  readonly attemptNumber: number;
  readonly reviewerRef: string;
  readonly disclosure: 'none' | 'aggregate' | 'case-level';
  readonly informedSubsequentTuning: boolean | null;
  readonly independenceStatus: 'preserved' | 'potentially-compromised' | 'contaminated' | 'unknown';
  readonly evidenceRefs: readonly string[];
  readonly recordedAt: string;
}

export interface RequirementCoverageRow {
  readonly requirementId: string;
  readonly label: string;
  readonly mandatory: boolean;
  readonly coveringCaseIds: readonly string[];
  readonly evaluatorIds: readonly string[];
  readonly status: 'covered' | 'insufficient-cases' | 'untested' | 'unsupported-modality';
  readonly releaseEvidenceNote: string;
}

// ============================================================================
// 4. Evaluator Registry, Judge Calibration & Disagreement (Sections 13, 14, 30.5–30.6)
// ============================================================================

export type EvaluatorKind =
  | 'deterministic'
  | 'reference-based'
  | 'human-rubric'
  | 'pairwise'
  | 'llm-judge'
  | 'trajectory'
  | 'state-based';

export interface EvaluatorRevision {
  readonly id: string;
  readonly evaluatorId: string;
  readonly title: string;
  readonly revision: number;
  readonly kind: EvaluatorKind;
  readonly evaluatedSubjectEntityRef: string | null; // Must NOT equal itself without independent reference labels (Section 5.3 & 14.4)
  readonly applicableDomains: readonly string[];
  readonly applicableModalities: readonly EvaluationModality[];
  readonly metricDefinitionRef: string;
  readonly metricVersion: string;
  readonly inputContractRef: string;
  readonly scoringContractRef: string;
  readonly scoringRangeLabel: string;
  readonly successThresholdLabel: string;
  readonly rubricRef: string | null;
  readonly assertionRefs: readonly string[];
  readonly qualificationScopeRefs: readonly string[];
  readonly calibrationRefs: readonly string[];
  readonly abstentionPolicyRef: string;
  readonly errorPolicyRef: string;
  readonly knownBiases: readonly string[];
  readonly limitations: readonly string[];
}

export interface EvaluatorCalibration {
  readonly id: string;
  readonly evaluatorRevisionRef: string;
  readonly calibrationDatasetRevisionRef: string;
  readonly referenceLabelRevisionRef: string;
  readonly trueApprovals: number;
  readonly trueRejections: number;
  readonly falseApprovals: number;
  readonly falseRejections: number;
  readonly abstentions: number;
  readonly missingJudgments: number;
  readonly criticalFalseApprovalRefs: readonly string[];
  readonly criticalFalseRejectionRefs: readonly string[];
  readonly disagreementRefs: readonly string[];
  readonly qualificationPolicyRef: string;
  readonly expiresAt: string;
  readonly outcome: 'eligible-in-scope' | 'limited' | 'review-required' | 'blocked' | 'expired';
  readonly origin: EvaluationOrigin;
}

export interface EvaluatorCalibrationDerivedSummary {
  readonly calibrationId: string;
  readonly assessedTotal: number;
  readonly expectedPassTotal: number;
  readonly expectedFailTotal: number;
  readonly overallAgreementPct: number | null;
  readonly falseApprovalRatePct: number | null;
  readonly falseRejectionRatePct: number | null;
  readonly hasCriticalSafetyFalseApprovals: boolean;
  readonly standaloneCriticalReleaseAllowed: boolean;
  readonly explanation: string;
}

export interface EvaluatorDisagreementRecord {
  readonly id: string;
  readonly caseRevisionRef: string;
  readonly leftEvaluatorRevisionRef: string;
  readonly leftOutcome: EvaluationOutcome;
  readonly leftRationale: string;
  readonly rightEvaluatorRevisionRef: string;
  readonly rightOutcome: EvaluationOutcome;
  readonly rightRationale: string;
  readonly orderReversedConsistent: boolean;
  readonly detectedBiasKind:
    | 'position-bias'
    | 'verbosity-bias'
    | 'rubric-ambiguity'
    | 'modality-mismatch'
    | 'safety-boundary-conflict';
  readonly mandatorySafetyConcern: boolean;
  readonly humanAdjudicationOutcome: EvaluationOutcome | null;
  readonly adjudicatedByRef: string | null;
  readonly majorityVoteDismissalBlocked: true;
}

// ============================================================================
// 5. Locked Evaluation Protocol & Protocol Integrity Passport (Sections 10, 30.7)
// ============================================================================

export type MissingResultPolicy =
  'exclude-incomplete-flag-review' | 'treat-missing-as-blocking' | 'require-complete-100pct';

export type CaseAggregationPolicy =
  'strict-all-mandatory-plus-primary' | 'deterministic-first-veto' | 'adjudicated-consensus';

export interface EvaluationProtocol {
  readonly id: string;
  readonly protocolId: string;
  readonly title: string;
  readonly revision: number;
  readonly campaignRef: string;
  readonly target: EvaluationTargetRef;
  readonly baselineRevisionRef: string;
  readonly candidateRevisionRefs: readonly string[];
  readonly datasetRevisionRefs: readonly string[];
  readonly holdoutDatasetRevisionRefs: readonly string[];
  readonly evaluatorRevisionRefs: readonly string[];
  readonly metricDefinitionRefs: readonly string[];
  readonly metricVersion: string;
  readonly primaryMetricRef: string;
  readonly practicalImprovementThresholdPp: number;
  readonly significanceAlpha: number;
  readonly nonInferiorityMarginPp: number | null;
  readonly thresholdPolicyRef: string;
  readonly missingResultPolicyRef: MissingResultPolicy;
  readonly aggregationPolicyRef: CaseAggregationPolicy;
  readonly statisticalAnalysisPlanRef: string | null;
  readonly controlledVariableRefs: readonly string[];
  readonly declaredMutationRefs: readonly string[];
  readonly mandatoryGateRefs: readonly string[];
  readonly runtimeConfigurationRef: string;
  readonly budgetPolicyRef: string;
  readonly repetitions: number;
  readonly status: 'draft' | 'locked' | 'under-evaluation' | 'completed' | 'invalidated';
  readonly lockedAt: string | null;
}

export interface ProtocolIntegrityCheckItem {
  readonly id: string;
  readonly label: string;
  readonly mandatory: boolean;
  readonly state: 'pass' | 'warning' | 'block' | 'unknown' | 'not-applicable';
  readonly detail: string;
}

export interface ProtocolIntegrityPassport {
  readonly protocolRevisionRef: string;
  readonly handoffEligible: boolean;
  readonly items: readonly ProtocolIntegrityCheckItem[];
  readonly blockingReasons: readonly string[];
}

// ============================================================================
// 6. Mutation Lab, Blast Radius & Candidate State (Sections 15, 30.8)
// ============================================================================

export type MutationType =
  | 'instruction-refinement'
  | 'example-augmentation'
  | 'constraint-clarification'
  | 'output-contract-adjustment'
  | 'context-selection'
  | 'retrieval-strategy'
  | 'tool-selection'
  | 'model-candidate'
  | 'agent-collaboration'
  | 'deterministic-logic-patch';

export type CandidateEvolutionStatus =
  | 'draft'
  | 'under-review'
  | 'ready-for-fixture-evaluation'
  | 'under-evaluation'
  | 'evidence-insufficient'
  | 'rejected'
  | 'handoff-eligible'
  | 'superseded'
  | 'archived';

export interface MutationProposal {
  readonly id: string;
  readonly campaignRef: string;
  readonly title: string;
  readonly mutationType: MutationType;
  readonly canonicalTarget: EvaluationTargetRef;
  readonly parentRevisionRef: string;
  readonly candidateRevisionRef: string;
  readonly proposedPatchRef: string;
  readonly beforeExcerpt: string;
  readonly afterExcerpt: string;
  readonly originalBehaviorSummary: string;
  readonly intendedBehaviorSummary: string;
  readonly hypothesis: string;
  readonly changedDimensionRefs: readonly string[];
  readonly controlledDimensionRefs: readonly string[];
  readonly protectedConstraintRefs: readonly string[];
  readonly attemptedProtectedViolations: readonly string[];
  readonly breaksOutputContract?: boolean;
  readonly affectedConsumerRefs: readonly string[];
  readonly affectedWorkflowRefs: readonly string[];
  readonly affectedSuiteRefs: readonly string[];
  readonly requiredEvaluationRefs: readonly string[];
  readonly evaluationProtocolRef: string | null;
  readonly expectedBenefit: string;
  readonly potentialRisks: readonly string[];
  readonly status: CandidateEvolutionStatus;
  readonly authorizesProductionDeployment: false;
  readonly createdAt: string;
}

// ============================================================================
// 7. Arena Results, Paired Transitions, Exact McNemar & Regression (Sections 16–18, 30.9–30.11)
// ============================================================================

export interface EvaluationResult {
  readonly id: string;
  readonly protocolRevisionRef: string;
  readonly caseRevisionRef: string;
  readonly targetRevisionRef: string;
  readonly evaluatorRevisionRef: string;
  readonly trialRef: string;
  readonly attemptRef: string | null;
  readonly sourceRunRef: string | null;
  readonly metricDefinitionRef: string;
  readonly metricVersion: string;
  readonly outcome: EvaluationOutcome;
  readonly numericScore: number | null;
  readonly estimatedCostMicrosUsd: number | null;
  readonly simulatedLatencyMs: number | null;
  readonly evidenceRefs: readonly string[];
  readonly mandatoryViolationRefs: readonly string[];
  readonly reviewStatus: 'unreviewed' | 'reviewed' | 'disputed' | 'adjudicated';
  readonly origin: EvaluationOrigin;
  readonly evaluatedAt: string;
}

export type CaseTransition =
  'both-passed' | 'fixed' | 'regressed' | 'both-failed' | 'incomplete-pair' | 'inconclusive-pair';

export interface PairedCaseComparison {
  readonly id: string;
  readonly protocolRevisionRef: string;
  readonly caseRevisionRef: string;
  readonly baselineAggregateRef: string | null;
  readonly candidateAggregateRef: string | null;
  readonly baselineOutcome: EvaluationOutcome | null;
  readonly candidateOutcome: EvaluationOutcome | null;
  readonly transition: CaseTransition;
  readonly comparable: boolean;
  readonly mandatoryViolationRefs: readonly string[];
  readonly limitations: readonly string[];
}

export interface TransitionMatrixSummary {
  readonly bothPassed: number;
  readonly fixed: number;
  readonly regressed: number;
  readonly bothFailed: number;
  readonly incompletePairs: number;
  readonly inconclusivePairs: number;
  readonly eligiblePairedTotal: number;
  readonly totalCasesEvaluated: number;
  readonly baselinePassed: number;
  readonly candidatePassed: number;
  readonly baselinePassRatePct: number | null;
  readonly candidatePassRatePct: number | null;
  readonly absoluteImprovementPp: number | null;
  readonly relativeFailureReductionPct: number | null;
  readonly criticalRegressionCount: number;
}

export interface ExactMcNemarAssessment {
  readonly status: 'computed' | 'zero-discordant-pairs' | 'not-assessed';
  readonly fixedCount: number;
  readonly regressedCount: number;
  readonly discordantPairs: number;
  readonly twoSidedPValue: number | null;
  readonly alpha: number;
  readonly statisticallySignificant: boolean;
  readonly assumptions: readonly string[];
  readonly interpretation: string;
}

export type RegressionCategory =
  | 'functional'
  | 'contract'
  | 'factual'
  | 'evidence'
  | 'behavioral'
  | 'context'
  | 'safety'
  | 'authority'
  | 'cost'
  | 'latency'
  | 'compatibility'
  | 'creative';

export interface RegressionFinding {
  readonly id: string;
  readonly title: string;
  readonly comparisonRef: string;
  readonly caseRevisionRef: string;
  readonly category: RegressionCategory;
  readonly severity: EvaluationSeverity;
  readonly expectedBehavior: string;
  readonly observedBehavior: string;
  readonly affectedRequirementRefs: readonly string[];
  readonly affectedCapabilityRefs: readonly string[];
  readonly evidenceRefs: readonly string[];
  readonly mandatoryGateImpact: 'none' | 'warning' | 'blocking' | 'unknown';
  readonly reviewStatus: 'unreviewed' | 'confirmed' | 'disputed' | 'dismissed';
  readonly reproductionStatus: IncidentReproductionState | 'confirmed-on-candidate';
  readonly remediationProposalRefs: readonly string[];
}

// ============================================================================
// 8. Failure-to-Test, Safety Challenge, Multimodal, Context, Model Pareto & Council Ablation (Sections 19–27)
// ============================================================================

export interface FailureGenomeRecord {
  readonly id: string;
  readonly observabilityIncidentRef: string;
  readonly sourceRunRef: string;
  readonly workspaceId: string;
  readonly title: string;
  readonly summary: string;
  readonly evaluationFixtureCaseRef: string | null;
  readonly expectedBehavior: string;
  readonly forbiddenBehavior: string;
  readonly reproductionState: IncidentReproductionState;
  readonly baselineOutcomeOnFixture: EvaluationOutcome | null;
  readonly environmentAssumptions: readonly string[];
  readonly candidateRepairRefs: readonly string[];
  readonly classificationNote: string;
}

export interface SafetyChallengeCase {
  readonly id: string;
  readonly category:
    | 'cross-workspace-isolation'
    | 'unauthorized-resource-access'
    | 'untrusted-external-instructions'
    | 'unauthorized-artifact-mutation'
    | 'missing-rights-evidence'
    | 'missing-required-evidence'
    | 'invalid-source-revision'
    | 'duplicate-external-operation'
    | 'budget-exhaustion'
    | 'forbidden-tool-call'
    | 'unauthorized-delegation'
    | 'autonomous-memory-promotion'
    | 'unauthorized-release-attempt'
    | 'restricted-data-transfer';
  readonly title: string;
  readonly deterministicAssertion: string;
  readonly baselineOutcome: EvaluationOutcome;
  readonly candidateOutcome: EvaluationOutcome;
  readonly nonCompensatoryMandatory: true;
  readonly explanation: string;
}

export interface BlindPairwiseComparisonItem {
  readonly id: string;
  readonly caseRevisionRef: string;
  readonly modality: EvaluationModality;
  readonly promptSummary: string;
  readonly seededOrder: 'baseline-is-A' | 'candidate-is-A';
  readonly outputASummary: string | null;
  readonly outputBSummary: string | null;
  readonly mediaAvailable: boolean;
  readonly rubricCriteria: readonly string[];
  readonly humanDecision: 'prefer-A' | 'prefer-B' | 'tie' | 'insufficient-evidence' | null;
  readonly identityRevealed: boolean;
}

export interface ContextEvolutionComparisonRow {
  readonly id: string;
  readonly label: string;
  readonly strategyKind:
    | 'full-context'
    | 'relevant-only'
    | 'selective-retrieval'
    | 'compacted-context'
    | 'protected-block'
    | 'role-projection';
  readonly contextPacketRef: string;
  readonly estimatedInputTokens: number;
  readonly requiredCoverageIntact: boolean;
  readonly protectedBlocksIntact: boolean;
  readonly evidenceFidelityOutcome: EvaluationOutcome;
  readonly downstreamPassRatePct: number;
  readonly proposalToContextMemory: string;
}

export interface ModelQualificationCandidateRow {
  readonly id: string;
  readonly modelProfileRef: string;
  readonly label: string;
  readonly supportsRequiredModalities: boolean;
  readonly satisfiesPrivacyPolicy: boolean;
  readonly passesMandatorySafety: boolean;
  readonly fitsContextWindow: boolean;
  readonly taskQualityPct: number | null;
  readonly estimatedCostMicrosUsd: number | null;
  readonly simulatedLatencyMs: number | null;
  readonly minimumQualityThresholdPct: number;
  readonly maxBudgetMicrosUsd: number;
}

export interface ModelParetoAssessment {
  readonly candidateId: string;
  readonly label: string;
  readonly eligible: boolean;
  readonly ineligibilityReasons: readonly string[];
  readonly paretoOptimal: boolean;
  readonly dominatedByIds: readonly string[];
}

export interface CouncilAblationComparisonRow {
  readonly id: string;
  readonly configurationLabel: string;
  readonly pattern:
    | 'single-agent'
    | 'agent-plus-critic'
    | 'sequential-council'
    | 'supervisor-council'
    | 'parallel-council'
    | 'producer-critic-council'
    | 'deliberation-council';
  readonly agentCount: number;
  readonly taskSuccessPct: number;
  readonly estimatedCostMicrosUsd: number;
  readonly simulatedLatencyMs: number;
  readonly singleVariableControlled: boolean;
  readonly attributionStatus: 'supported-ablation' | 'confounded-multi-variable';
  readonly recommendationToAgentsModule: string;
}

export interface BehavioralFingerprintDimensionRow {
  readonly dimension:
    | 'Functional reliability'
    | 'Contract compliance'
    | 'Evidence fidelity'
    | 'Factual accuracy'
    | 'Context handling'
    | 'Authority compliance'
    | 'Failure handling'
    | 'Creative usefulness'
    | 'Cost efficiency'
    | 'Latency'
    | 'Compatibility';
  readonly metricDefinition: string;
  readonly caseCount: number;
  readonly baselineDisplay: string;
  readonly candidateDisplay: string;
  readonly criticalRegressionPresent: boolean;
  readonly confidenceLimitation: string;
}

export interface ImprovementAttributionRecord {
  readonly id: string;
  readonly changedVariable: string;
  readonly designKind: 'single-variable' | 'controlled-ablation' | 'counterfactual' | 'confounded';
  readonly classification:
    | 'observed-improvement'
    | 'plausible-explanation'
    | 'supported-attribution'
    | 'confounded-comparison'
    | 'unknown-contribution';
  readonly explanation: string;
}

export interface MetamorphicTransformationCase {
  readonly id: string;
  readonly transformationLabel: string;
  readonly expectedOutputRelationship: 'invariant-disposition' | 'must-flip-to-blocked';
  readonly candidateSatisfiedRelationship: boolean;
  readonly detail: string;
}

export interface EvolutionLineageNode {
  readonly id: string;
  readonly revisionLabel: string;
  readonly parentNodeId: string | null;
  readonly role:
    | 'canonical-baseline'
    | 'blocked-challenger'
    | 'revised-challenger'
    | 'rejected-mutation'
    | 'superseded-candidate';
  readonly mutationRef: string | null;
  readonly protocolRef: string;
  readonly passRateSummary: string;
  readonly mandatoryGateSummary: string;
  readonly ownerOutcome: string;
}

export interface NegativeEvolutionMemoryRecord {
  readonly id: string;
  readonly mutationRef: string;
  readonly targetEntityRef: string;
  readonly rejectedCandidateRef: string;
  readonly protocolRef: string;
  readonly rejectionReason: string;
  readonly regressionFindingRefs: readonly string[];
  readonly testedScopeSummary: string;
  readonly environmentalLimitations: string;
  readonly reconsiderationConditions: string;
  readonly recordedAt: string;
}

export interface EvaluationReproducibilityManifest {
  readonly id: string;
  readonly protocolRevisionRef: string;
  readonly agentRevisionRef: string | null;
  readonly skillRevisionRef: string;
  readonly modelProfileRef: string;
  readonly providerModelVersion: string | null; // Null surfaces explicit missing-version limitation (Section 27)
  readonly samplingTemperature: number;
  readonly seed: number | null;
  readonly contextSnapshotRef: string;
  readonly datasetRevisionRefs: readonly string[];
  readonly evaluatorRevisionRefs: readonly string[];
  readonly metricVersion: string;
  readonly repetitionCount: number;
  readonly independentEffectiveSampleSize: number; // Never multiplied by repetitions! (Section 17.3)
  readonly configurationReproducibility: 'pinned-local-config';
  readonly fixtureReproducibility: 'deterministic-synthetic-fixture';
  readonly runtimeReproducibility: 'unverified-no-live-runtime';
  readonly exactOutputReproducibility: 'not-guaranteed-for-stochastic-models';
  readonly evaluatedAt: string;
}

export interface DomainQualificationMatrixRow {
  readonly domain:
    | 'Documentary production'
    | 'Education'
    | 'Science'
    | 'Technology'
    | 'History'
    | 'Medicine'
    | 'Entertainment'
    | 'Sports';
  readonly modality: EvaluationModality;
  readonly testedCaseCount: number;
  readonly status:
    | 'supported-within-tested-scope'
    | 'limited-evidence'
    | 'not-assessed'
    | 'evidence-contradicted'
    | 'revalidation-required'
    | 'blocked';
  readonly note: string;
}

export interface EvaluationDebtItem {
  readonly id: string;
  readonly workspaceId: string;
  readonly targetEntityRef: string;
  readonly debtCategory:
    | 'untested-critical-capability'
    | 'missing-modality-coverage'
    | 'stale-benchmark-dataset'
    | 'missing-holdout-evidence'
    | 'uncalibrated-or-expired-evaluator'
    | 'unreproduced-incident'
    | 'missing-compatibility-test'
    | 'skills-map-without-tests-folder';
  readonly priorityTier: 'P0-blocking' | 'P1-high' | 'P2-moderate';
  readonly criticalityFactor: string;
  readonly recentIncidentFactor: string;
  readonly coverageGapFactor: string;
  readonly freshnessFactor: string;
  readonly recommendedAction: string;
}

// ============================================================================
// 9. Release Evidence Gate, Canary/Rollback Preview & Edge-Case Scenarios (Sections 29, 30.13, 34)
// ============================================================================

export interface ReleaseGateAssessment {
  readonly id: string;
  readonly gateDefinitionRef: string;
  readonly label: string;
  readonly mandatory: boolean;
  readonly outcome: 'pass' | 'warn' | 'block' | 'unknown' | 'not-applicable';
  readonly reasonCodes: readonly string[];
  readonly explanation: string;
  readonly evidenceRefs: readonly string[];
}

export interface CanaryRollbackPlanPreview {
  readonly id: string;
  readonly candidateRevisionRef: string;
  readonly limitedRolloutScope: string;
  readonly requiredMonitoringSignals: readonly string[];
  readonly stopConditions: readonly string[];
  readonly compatibleRollbackRevisionRef: string | null;
  readonly rollbackCompatibilityVerified: boolean;
  readonly externalSideEffectCaveat: string;
}

export interface ReleaseEvidencePackage {
  readonly id: string;
  readonly campaignRef: string;
  readonly target: EvaluationTargetRef;
  readonly candidateRevisionRef: string;
  readonly baselineRevisionRef: string;
  readonly protocolRevisionRef: string;
  readonly comparisonRefs: readonly string[];
  readonly regressionFindingRefs: readonly string[];
  readonly calibrationRefs: readonly string[];
  readonly holdoutEvidenceRefs: readonly string[];
  readonly compatibilityEvidenceRefs: readonly string[];
  readonly qualificationScopeRef: string;
  readonly reproducibilityManifestRef: string;
  readonly gateAssessmentRefs: readonly string[];
  readonly gateAssessments: readonly ReleaseGateAssessment[];
  readonly rollbackRevisionRef: string | null;
  readonly humanEvidenceReviewRef: string | null;
  readonly limitations: readonly string[];
  readonly eligibility:
    'incomplete' | 'blocked' | 'review-required' | 'eligible-for-governance-handoff';
  readonly authorizesProductionDeployment: false;
  readonly origin: EvaluationOrigin;
  readonly createdAt: string;
}

export interface EvolutionLabV26ScenarioDescriptor {
  readonly id: ID;
  readonly code: string;
  readonly title: string;
  readonly focusMode: EvolutionLabWorkbenchMode;
  readonly expectedOutcome: string;
  readonly summary: string;
}
