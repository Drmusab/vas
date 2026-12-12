// VAS Analyze — Learning V19 Domain Contracts (Sections 9–33)
// Architectural Identity: Frontend-Only Evidence-Governed Adaptive Creative Knowledge & Continuous Improvement Workbench
// Strictly Frontend-Only: Zero live RAG, zero vector DBs, zero Python/Tauri execution, zero autonomous prompt/agent mutation.

import type { ContentFormat, ID, LearningRecordStatus, RevisionRef } from './domain.ts';

export const FUTURE_LEARNING_DATA_GATE = {
  gateId: 'LRN-DATA-00',
  title:
    'Production Knowledge Persistence, Cryptographic Access Enforcement & Verified Retrieval Gate',
  scope:
    'Future local SQLite/FTS persistence, server-enforced cross-workspace authorization boundaries, verified upstream outcome telemetry sync, and sandboxed skill evaluation harnesses.',
  status: 'deferred-documentation-only',
} as const;

// ============================================================================
// 1. WORKBENCH MODES, DOCK TABS & TAXONOMY (Sections 7, 8 & 9)
// ============================================================================

export type LearningWorkbenchMode = 'registry' | 'graph' | 'evolution' | 'playbook' | 'impact';

export type LearningDockTabId =
  | 'contradictions'
  | 'health'
  | 'revision-diff'
  | 'applicability-sim'
  | 'dependencies'
  | 'transfer-sandbox'
  | 'applications'
  | 'ai-advisor';

export type LearningSavedFilterViewId =
  | 'all-authorized'
  | 'inbox-review-ready'
  | 'active-guidance'
  | 'provisional-only'
  | 'needs-revalidation'
  | 'negative-knowledge'
  | 'contradicted-or-mixed'
  | 'shared-and-global';

export type LearningDataOrigin =
  'synthetic-fixture' | 'local-human-draft' | 'simulated-extraction' | 'simulated-transfer';

export type LearningCategory =
  | 'creative-pattern'
  | 'narrative'
  | 'audience'
  | 'packaging'
  | 'production'
  | 'distribution'
  | 'failure'
  | 'strategic';

export type KnowledgeType =
  | 'reviewed-practice'
  | 'creative-pattern'
  | 'anti-pattern'
  | 'conditional-insight'
  | 'operational-lesson'
  | 'audience-preference'
  | 'experiment-learning'
  | 'methodological-lesson'
  | 'failure-lesson'
  | 'open-question'
  | 'rejected-belief';

export type EvidenceAssessment =
  'insufficient' | 'preliminary' | 'supported' | 'mixed' | 'contradicted';

export type LearningLifecycle =
  | 'provisional'
  | 'active'
  | 'needs-revalidation'
  | 'quarantined'
  | 'superseded'
  | 'retracted'
  | 'archived';

export type CandidateStatus = 'candidate' | 'under-review' | 'promoted' | 'linked' | 'rejected';

export type CandidateReviewReadiness =
  | 'review-ready'
  | 'scope-review-required'
  | 'evidence-incomplete'
  | 'hypothesis-requires-validation'
  | 'contradictory-evidence'
  | 'ai-unverified-draft';

export type RevisionStatus = 'draft' | 'reviewed' | 'approved' | 'superseded';

export type KnowledgeAuthority = 'advisory';

export type ReviewFreshnessState =
  'fresh' | 'review-due-soon' | 'overdue-revalidation' | 'not-scheduled' | 'suspended';

export type RetrievalEligibilityState =
  | 'eligible-standard'
  | 'exploratory-only'
  | 'restricted-contradiction'
  | 'blocked-quarantined'
  | 'blocked-retracted'
  | 'blocked-superseded'
  | 'blocked-archived'
  | 'blocked-evidence-invalid'
  | 'blocked-unauthorized';

// ============================================================================
// 2. KNOWLEDGE SCOPE & WORKSPACE ISOLATION (Sections 16 & 33.2)
// ============================================================================

export type KnowledgeScope =
  | {
      level: 'project';
      workspaceId: string;
      projectId: string;
    }
  | {
      level: 'series';
      workspaceId: string;
      seriesId: string;
    }
  | {
      level: 'workspace';
      workspaceId: string;
    }
  | {
      level: 'shared';
      originWorkspaceId: string;
      grantIds: readonly string[];
    }
  | {
      level: 'global';
      originWorkspaceId: string;
      approvalReceiptId: string;
    };

export interface TransferWorkspaceDescriptor {
  id: string;
  name: string;
  domainLabel: string;
  primaryFormat: ContentFormat;
  primaryPlatform: string;
  audienceSummary: string;
  privacyTier: 'standard-creative' | 'clinical-restricted' | 'embargoed-editorial';
}

// ============================================================================
// 3. EVIDENCE & PROVENANCE INTELLIGENCE (Sections 14 & 33.3)
// ============================================================================

export type LearningEvidenceRelation =
  'supports' | 'contradicts' | 'inconclusive' | 'contextual' | 'methodological';

export type LearningEvidenceKind =
  'experiment' | 'observational' | 'qualitative' | 'production-measurement' | 'human-observation';

export type PermittedInterpretation =
  | 'causal-within-assumptions'
  | 'associational'
  | 'descriptive'
  | 'qualitative'
  | 'methodological'
  | 'none';

export type EvidenceIntegrityState =
  'available' | 'stale' | 'invalidated' | 'inaccessible' | 'missing';

export interface CompatibleEffectSummary {
  metricDefinitionRef: RevisionRef;
  metricLabel: string;
  formattedEstimate: string;
  uncertaintySummary: string | null;
  comparisonContext: string;
  comparableGroupKey: string;
}

export interface LearningEvidenceRef {
  id: ID;
  workspaceId: string;
  title: string;
  sourceModule: string;
  sourceRef: RevisionRef;
  publishedOrProductionRef?: RevisionRef;
  /** Canonical underlying study/observation IDs so repeated summaries count once */
  originEvidenceIds: readonly string[];
  isAiGeneratedSummary?: boolean;
  relation: LearningEvidenceRelation;
  evidenceKind: LearningEvidenceKind;
  permittedInterpretation: PermittedInterpretation;
  integrity: EvidenceIntegrityState;
  studyContext: string;
  effectSummary: CompatibleEffectSummary | null;
  reviewState: 'reviewed' | 'preliminary' | 'withdrawn' | 'unverified';
  accessRestriction: 'workspace-authorized' | 'project-restricted' | 'sanitized-portable';
  limitations: readonly string[];
}

// ============================================================================
// 4. APPLICABILITY ENVELOPES & RULES (Sections 15 & 33.4)
// ============================================================================

export type ContextField =
  | 'content-domain'
  | 'content-format'
  | 'platform'
  | 'audience-segment'
  | 'audience-knowledge-level'
  | 'production-stage'
  | 'creative-objective'
  | 'project'
  | 'series';

export interface ApplicabilityCondition {
  id: ID;
  field: ContextField;
  operator: 'equals' | 'in' | 'not-in';
  values: readonly string[];
  rationale: string;
}

export interface LearningApplicabilityEnvelope {
  id: ID;
  revisionId: string;
  workspaceId: string;
  summaryLabel: string;
  eligibleProjectIds?: readonly string[];
  eligibleSeriesIds?: readonly string[];
  requiredConditions: readonly ApplicabilityCondition[];
  preferredConditions: readonly ApplicabilityCondition[];
  exclusionConditions: readonly ApplicabilityCondition[];
  requiredCapabilities: readonly string[];
  knownExceptions: readonly string[];
  limitations: readonly string[];
  replicationRequired: boolean;
}

export interface CreativeTaskContext {
  workspaceId: string;
  projectId?: string;
  seriesId?: string;
  task: string;
  consumerModule: string;
  contentDomain: string | null;
  contentFormat: string | null;
  platform: string | null;
  audienceSegmentRef: RevisionRef | null;
  audienceKnowledgeLevel: string | null;
  productionStage: string | null;
  creativeObjective: string | null;
}

export type ApplicabilityOutcome =
  | 'applicable'
  | 'conditionally-applicable'
  | 'not-applicable'
  | 'unknown-context'
  | 'review-required'
  | 'access-denied';

export interface ApplicabilityAssessment {
  learningRef: RevisionRef;
  outcome: ApplicabilityOutcome;
  matchedConditionIds: readonly string[];
  failedConditionIds: readonly string[];
  unknownConditionIds: readonly string[];
  preferredMatchedIds: readonly string[];
  preferredMissingIds: readonly string[];
  limitations: readonly string[];
  explanation: string;
}

/**
 * Sanitized public applicability boundary (Section 16.2 & 33.13):
 * Never leaks restricted learning IDs, titles, or evidence excerpts when access is denied.
 */
export type SanitizedConsumerApplicabilityResult =
  | {
      accessible: true;
      assessment: ApplicabilityAssessment;
    }
  | {
      accessible: false;
      outcome: 'access-denied';
      genericExplanation: 'Requested knowledge reference is unavailable or outside authorized workspace scope.';
    };

// ============================================================================
// 5. LEARNING INBOX CANDIDATES, PROMOTION GATES & CANONICAL RECORDS (Sections 10–13, 33.5–33.8)
// ============================================================================

export type CandidateRequestedAction =
  | 'review-for-promotion'
  | 'restrict-scope'
  | 'request-empirical-evidence'
  | 'request-experiment-validation'
  | 'resolve-contradiction'
  | 'split-compound-statement'
  | 'review-duplicate';

export interface LearningCandidate {
  id: ID;
  revisionId: string;
  workspaceId: string;
  sourceRef: RevisionRef;
  currentCanonicalSourceRevisionId: string;
  sourceWithdrawn?: boolean;
  sourceModule: string;
  title: string;
  proposedStatement: string;
  proposedGuidance: string;
  originalObservation: string;
  category: LearningCategory;
  knowledgeType: KnowledgeType;
  evidenceRefs: readonly string[];
  counterEvidenceRefs: readonly string[];
  proposedApplicabilityRef: RevisionRef | null;
  proposedScope: KnowledgeScope;
  knownLimitations: readonly string[];
  proposedExclusions: readonly string[];
  claimsCausalEffect: boolean;
  isCompoundStatement?: boolean;
  extractionOrigin: 'human' | 'simulated-advisor' | 'fixture-import';
  readinessLabel: CandidateReviewReadiness;
  requestedAction: CandidateRequestedAction;
  duplicateOfLearningIds: readonly string[];
  retestsRejectedLearningId?: string;
  changedContextJustification?: string;
  status: CandidateStatus;
  promotedLearningRef?: RevisionRef;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeFamily {
  id: ID;
  workspaceId: string;
  title: string;
  domainSummary: string;
  memberLearningIds: readonly string[];
  nonUniformityNote: string;
}

/**
 * Stable Canonical Learning Identity (Section 33.6).
 * Named LearningIdentityRecord so it coexists cleanly with V14 legacy projection LearningRecord.
 */
export interface LearningIdentityRecord {
  id: ID;
  originWorkspaceId: string;
  familyId?: ID;
  currentRevisionId: string;
  lifecycle: LearningLifecycle;
  sourceCandidateIds: readonly string[];
  replacementRecordId?: string;
  quarantineInfo?: {
    trigger: string;
    affectedRevisionId: string;
    evidenceRefs: readonly string[];
    reviewerId: string;
    reason: string;
    requiredResolution: string;
    quarantinedAt: string;
  };
  retractionInfo?: {
    reason: string;
    retractedBy: string;
    retractedAt: string;
    affectedRevisionId: string;
  };
  reviewDueAt: string | null;
  /** Optional mapping metadata to keep V14 Overview / legacy smoke projections 100% deterministic */
  legacyCompatibility?: {
    includeInV14LegacyList: boolean;
    legacyStatusOverride?: LearningRecordStatus;
    topicTags: readonly string[];
    supportingExperimentRefs: readonly RevisionRef[];
    supportingMetricVersion?: string;
    legacyEvidenceIds: readonly string[];
    legacyContradictoryIds: readonly string[];
    destinationModules: readonly string[];
    reassessmentRequirements: string;
  };
  createdAt: string;
  updatedAt: string;
}

export type CanonicalLearningRecord = LearningIdentityRecord;

export interface LearningRevision {
  id: ID;
  learningId: ID;
  parentRevisionId: string | null;
  revisionNumber: number;
  title: string;
  statement: string;
  guidance: string;
  category: LearningCategory;
  knowledgeType: KnowledgeType;
  evidenceRefs: readonly string[];
  evidenceAssessment: EvidenceAssessment;
  applicabilityRef: RevisionRef;
  scope: KnowledgeScope;
  limitations: readonly string[];
  exclusions: readonly string[];
  authority: KnowledgeAuthority;
  status: RevisionStatus;
  dataOrigin: LearningDataOrigin;
  changeReason: string;
  authoredBy: string;
  authoredAt: string;
}

export type PromotionGateKind =
  | 'atomicity'
  | 'evidence'
  | 'provenance'
  | 'validity'
  | 'applicability'
  | 'contradiction'
  | 'duplication'
  | 'actionability'
  | 'rights-privacy';

export type PromotionGateOutcome =
  'passed' | 'warning' | 'blocked' | 'unknown' | 'not-evaluated' | 'not-applicable';

export interface PromotionGateEvaluation {
  id: ID;
  kind: PromotionGateKind;
  mandatory: boolean;
  outcome: PromotionGateOutcome;
  evidenceRefs: readonly string[];
  explanation: string;
  remediation?: string;
}

export type KnowledgeReviewDecision =
  | 'approve-active'
  | 'approve-provisional'
  | 'request-revision'
  | 'request-validation'
  | 'reject'
  | 'reaffirm'
  | 'quarantine'
  | 'retract'
  | 'archive';

export interface KnowledgeReviewReceipt {
  id: ID;
  learningRef: RevisionRef;
  candidateRef?: RevisionRef;
  gateEvaluations: readonly PromotionGateEvaluation[];
  decision: KnowledgeReviewDecision;
  reviewerId: string;
  rationale: string;
  reviewedAt: string;
  reviewDueAt: string | null;
  policyRevisionRef: RevisionRef;
}

export interface KnowledgeGovernanceEvent {
  id: ID;
  learningRef: RevisionRef;
  eventType:
    | 'promoted'
    | 'revalidated'
    | 'revision-approved'
    | 'superseded'
    | 'quarantined'
    | 'retracted'
    | 'archived'
    | 'scope-changed'
    | 'transfer-revoked';
  receiptRef: string | null;
  actorId: string;
  rationale: string;
  recordedAt: string;
  effectiveAt: string;
}

// ============================================================================
// 6. CONTRADICTIONS, DRIFT, REVALIDATION & GRAPH RELATIONS (Sections 18–21, 33.9–33.10, 33.17)
// ============================================================================

export type ContradictionKind =
  | 'opposing-effect'
  | 'conflicting-creative-guidance'
  | 'methodological-inconsistency'
  | 'context-dependent-result'
  | 'scope-overlap-conflict'
  | 'metric-incompatibility'
  | 'source-correction'
  | 'incomplete-comparability'
  | 'contradictory-application-outcome';

export type ContradictionResolutionAction =
  | 'coexist'
  | 'restrict'
  | 'refine'
  | 'merge'
  | 'suspend'
  | 'retract'
  | 'request-replication'
  | 'request-upstream-review';

export interface LearningContradiction {
  id: ID;
  workspaceId: string;
  title: string;
  contradictionKind: ContradictionKind;
  leftLearningRef: RevisionRef;
  rightLearningRef: RevisionRef;
  evidenceRefs: readonly string[];
  comparability:
    'comparable' | 'partially-comparable' | 'different-context' | 'incompatible' | 'unknown';
  materiality: 'informational' | 'potential' | 'material';
  status: 'open' | 'under-review' | 'resolved';
  proposedResolution?: ContradictionResolutionAction;
  resolutionReceiptId?: string;
  explanation: string;
}

export interface ContradictionResolutionReceipt {
  id: ID;
  contradictionId: ID;
  leftLearningRef: RevisionRef;
  rightLearningRef: RevisionRef;
  evidenceRefs: readonly string[];
  comparability: LearningContradiction['comparability'];
  selectedResolution: ContradictionResolutionAction;
  alternativeResolutions: readonly ContradictionResolutionAction[];
  rationale: string;
  reviewerId: string;
  effectiveAt: string;
  impactedDependencyIds: readonly string[];
}

export type KnowledgeDriftKind =
  | 'evidence-drift'
  | 'context-drift'
  | 'metric-drift'
  | 'permission-drift'
  | 'production-capability-drift'
  | 'strategy-drift';

export interface KnowledgeDriftSignal {
  id: ID;
  workspaceId: string;
  learningRef: RevisionRef;
  driftKind: KnowledgeDriftKind;
  summary: string;
  triggerRef: RevisionRef;
  detectedAt: string;
  recommendedAction: string;
}

export interface RevalidationRequest {
  id: ID;
  workspaceId: string;
  learningRef: RevisionRef;
  trigger:
    | 'review-due'
    | 'new-evidence'
    | 'contradiction'
    | 'source-invalidated'
    | 'context-drift'
    | 'metric-drift'
    | 'permission-change'
    | 'application-feedback';
  evidenceRefs: readonly string[];
  materiality: 'low' | 'medium' | 'high';
  recommendedAction:
    'review' | 'restrict' | 'quarantine' | 'request-experiment' | 'request-source-review';
  status: 'open' | 'under-review' | 'resolved';
  rationale: string;
  createdAt: string;
}

export type KnowledgeRelationKind =
  | 'supports'
  | 'contradicts'
  | 'derived-from'
  | 'refines'
  | 'supersedes'
  | 'applies-to'
  | 'excludes'
  | 'consumed-by'
  | 'included-in'
  | 'requires-validation';

export type KnowledgeGraphNodeKind =
  | 'learning'
  | 'revision'
  | 'candidate'
  | 'evidence'
  | 'experiment'
  | 'finding'
  | 'applicability'
  | 'playbook'
  | 'application'
  | 'context'
  | 'consumer';

export interface KnowledgeNodeRef {
  kind: KnowledgeGraphNodeKind;
  ref: RevisionRef;
  label: string;
  workspaceId: string;
  owningModuleHref?: string;
}

export interface KnowledgeRelation {
  id: ID;
  workspaceId: string;
  from: KnowledgeNodeRef;
  to: KnowledgeNodeRef;
  kind: KnowledgeRelationKind;
  rationale: string;
  createdAt: string;
}

// ============================================================================
// 7. CREATIVE PLAYBOOKS, RETRIEVAL, PACKETS, TRANSFER & APPLICATIONS (Sections 22–31, 33.11–33.16)
// ============================================================================

export type PlaybookCategory =
  | 'technical-education'
  | 'documentary-storytelling'
  | 'narrative-pacing'
  | 'series-continuity'
  | 'packaging-integrity'
  | 'audience-utility'
  | 'production-efficiency'
  | 'failure-prevention';

export interface PlaybookEntry {
  id: ID;
  sectionTitle: string;
  learningRef: RevisionRef;
  applicabilityRef: RevisionRef | null;
  conditionalRule: string;
  guidanceNote: string;
  order: number;
}

export interface CreativePlaybookRevision {
  id: ID;
  playbookId: ID;
  revisionNumber: number;
  category: PlaybookCategory;
  title: string;
  purpose: string;
  contextRequirements: readonly string[];
  exceptions: readonly string[];
  scope: KnowledgeScope;
  entries: readonly PlaybookEntry[];
  applicabilityRef: RevisionRef;
  status: 'draft' | 'approved' | 'needs-review' | 'superseded';
  approvalReceiptId: string | null;
  authoredBy: string;
  authoredAt: string;
}

export interface KnowledgeRetrievalRequest {
  requestingActor: string;
  requestingModule: string;
  context: CreativeTaskContext;
  queryText: string;
  requestedCategories: readonly LearningCategory[];
  budget: {
    maxLessons: number;
    maxPlaybooks: number;
    maxExcerptChars: number;
  };
  allowExploratoryProvisional: boolean;
}

export interface ContextPacketLesson {
  learningRef: RevisionRef;
  title: string;
  statement: string;
  guidance: string;
  applicability: 'applicable' | 'conditional';
  isProvisionalExploratory?: boolean;
  retrievalReasons: readonly string[];
  evidenceRefs: readonly string[];
  counterEvidenceSummary: string | null;
  limitations: readonly string[];
}

export interface ExcludedAccessibleLessonNote {
  learningRef: RevisionRef;
  reason: string;
}

export interface KnowledgeContextPacket {
  id: ID;
  workspaceId: string;
  consumerModule: string;
  context: CreativeTaskContext;
  lessons: readonly ContextPacketLesson[];
  playbookRefs: readonly RevisionRef[];
  excludedAccessibleLessons: readonly ExcludedAccessibleLessonNote[];
  evidenceLimitations: readonly string[];
  partialContextWarning: string | null;
  revalidationNotes: readonly string[];
  policyRevisionRef: RevisionRef;
  authority: 'advisory';
  executionAuthorized: false;
  mode: 'standard' | 'exploratory';
  createdAt: string;
}

export interface KnowledgeSharingGrant {
  id: ID;
  sourceLearningRef: RevisionRef;
  sourceWorkspaceId: string;
  destinationWorkspaceIds: readonly string[];
  allowedConsumerModules: readonly string[];
  sanitizedSummary: string;
  redactedFields: readonly string[];
  approvedBy: string;
  approvedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  transferReceiptId: string;
  limitations: readonly string[];
}

export interface LearningTransferRequest {
  id: ID;
  sourceLearningRef: RevisionRef;
  sourceWorkspaceId: string;
  destinationWorkspaceId: string;
  requestedScopeLevel: 'shared' | 'global';
  purpose: string;
  destinationContext: CreativeTaskContext;
  privacyRightsStatus: 'cleared-portable' | 'requires-redaction' | 'restricted-blocked';
  evidencePortability: 'portable-references' | 'summary-only-redacted' | 'non-portable';
  requiredRedactions: readonly string[];
  sanitizedGuidancePreview: string;
  status: 'draft' | 'under-review' | 'approved' | 'rejected' | 'revoked';
  grantId?: ID;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export type ApplicationAttributionKind =
  | 'not-assessed'
  | 'descriptive'
  | 'positive-association'
  | 'negative-association'
  | 'inconclusive'
  | 'causal-within-assumptions'
  | 'not-attributable';

export interface LearningApplication {
  id: ID;
  workspaceId: string;
  projectId: string;
  contextPacketId: string;
  learningRef: RevisionRef;
  consumerModule: string;
  destinationLabel: string;
  targetArtifactRef: RevisionRef | null;
  proposedUsage: string;
  actualUsageSummary: string | null;
  exceptionsNoted: readonly string[];
  lifecycle:
    | 'retrieved'
    | 'proposed'
    | 'reviewed'
    | 'approved'
    | 'declined'
    | 'applied'
    | 'outcome-observed';
  outcomeRefs: readonly RevisionRef[];
  outcomeSummary: string;
  documentedErrorDetected?: boolean;
  attribution: ApplicationAttributionKind;
  limitations: readonly string[];
  recordedAt: string;
  updatedAt: string;
}

export interface LearningAdvisorSpecialist {
  id: ID;
  name: string;
  role:
    | 'learning-coordinator'
    | 'knowledge-curator'
    | 'evidence-critic'
    | 'learning-extractor'
    | 'applicability-analyst'
    | 'contradiction-analyst'
    | 'knowledge-health-analyst'
    | 'playbook-architect'
    | 'transfer-analyst'
    | 'learning-impact-analyst';
  mvpDefault: boolean;
  allowedActionsSummary: string;
  simulatedAssessment: string;
  prohibitedBoundary: string;
}

export interface AiSystemEvolutionFinding {
  id: ID;
  workspaceId: string;
  affectedCapabilityRef: RevisionRef;
  relevantApplicationIds: readonly string[];
  observedIssue: string;
  expectedBehavior: string;
  supportingEvidenceRefs: readonly string[];
  limitations: readonly string[];
  proposedEvaluationTask: string;
  status: 'advisory-preview-only';
  autonomousModificationAllowed: false;
  createdAt: string;
}

export interface KnowledgeHealthInspection {
  learningRef: RevisionRef;
  evidenceIntegrity:
    'sources-available' | 'stale-reference' | 'source-invalidated' | 'missing-sources';
  evidenceStrength: EvidenceAssessment;
  independentOriginCount: number;
  totalReferenceCount: number;
  evidenceConsistency: 'consistent' | 'mixed' | 'contradicted' | 'single-source';
  reviewStatus: 'human-reviewed' | 'provisional-review' | 'unreviewed-draft' | 'retracted';
  contextFreshness: ReviewFreshnessState;
  applicabilityClarity: 'explicit' | 'partial' | 'missing-exclusions';
  dependencyIntegrity:
    'healthy' | 'stale-playbook-reference' | 'packet-drift' | 'blocked-dependency';
  transferEligibility:
    | 'workspace-only'
    | 'project-or-series-restricted'
    | 'active-sharing-grant'
    | 'global-governed'
    | 'revoked-or-blocked';
  generalizability: 'scoped-only-not-universal' | 'requires-replication';
}

export interface KnowledgeMaintenanceDebtSummary {
  overdueReviewsCount: number;
  unresolvedContradictionsCount: number;
  invalidatedSourceRefsCount: number;
  quarantinedRecordsCount: number;
  missingApplicabilityCount: number;
  stalePlaybooksCount: number;
  unreviewedTransfersCount: number;
}

export interface RatioMetricWithDenominator {
  metricId: string;
  label: string;
  numerator: number;
  denominator: number;
  ratePct: number | null;
  availability: 'available' | 'unavailable-zero-denominator';
  reportingPeriod: string;
  countingUnit: string;
  applicablePopulation: string;
  missingnessLimitations: string;
}
