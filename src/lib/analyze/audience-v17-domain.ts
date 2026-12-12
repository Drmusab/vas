// Strict TypeScript Domain Contracts for VAS Analyze — Audience V17 (Section 23).
// Reuses shared Analyze V14 contracts (MetricDefinition, MetricObservation, MetricAvailability,
// PublicationRef, RevisionRef, EvidencePassport, AnalyticalFinding, ActionProposal) without duplication.
// Strictly aggregate, privacy-preserving, and frontend-only.

import type { ActionProposal, ID, MetricAvailability, RevisionRef } from './domain.ts';

export type CohortKind = 'platform-defined' | 'behavior-based' | 'evidence-derived';

export type AudienceFindingCategory =
  | 'composition'
  | 'relationship'
  | 'need'
  | 'affinity'
  | 'alignment'
  | 'drift'
  | 'contradiction'
  | 'data-limitation';

export type AudienceEvidenceType = 'measured' | 'expressed' | 'inferred' | 'mixed';

export type AudienceEvidenceStatus =
  'preliminary' | 'supported' | 'contradicted' | 'mixed' | 'insufficient' | 'not-assessed';

export type AudienceReviewStatus = 'draft' | 'under-review' | 'reviewed' | 'rejected' | 'stale';

export type AudienceObservationUnit =
  | 'unique-viewer'
  | 'estimated-unique-viewer'
  | 'view'
  | 'feedback-item'
  | 'distinct-commenter'
  | 'survey-respondent'
  | 'subscriber'
  | 'follower'
  | 'session';

export type AudienceWorkbenchMode =
  'composition' | 'voice-needs' | 'relationship' | 'affinity' | 'alignment' | 'findings-evidence';

export type AudienceCalculationResult<T> =
  | {
      status: 'ok' | 'limited';
      value: T;
      methodRef: string;
      evidenceRefs: readonly ID[];
      limitations: readonly string[];
    }
  | {
      status:
        'insufficient-data' | 'incompatible' | 'invalid-input' | 'not-computable' | 'suppressed';
      reasons: readonly string[];
    };

export interface AudiencePopulationScope {
  id: ID;
  workspaceId: ID;
  platform: string;
  accountRef?: string;
  projectId?: ID;
  seriesId?: ID;
  publicationIds: readonly ID[];
  publicationsRepresentedCount: number;
  periodStart: string;
  periodEnd: string;
  populationDefinition: string;
  observationUnit: AudienceObservationUnit;
  deduplicationMethod: string;
  filterDefinitionRefs: readonly string[];
  limitations: readonly string[];
}

export interface AudienceSegmentRef {
  segmentId: ID;
  definitionVersion: string;
  kind: CohortKind;
  workspaceId: ID;
}

export interface AudienceSegment {
  id: ID;
  workspaceId: ID;
  definitionVersion: string;
  previousDefinitionVersion?: string;
  kind: CohortKind;
  label: string;
  description: string;
  providerId?: string;
  inclusionCriteria: readonly string[];
  observationWindow: string;
  measurementUnit: AudienceObservationUnit;
  populationScopeRef: ID;
  definitionSourceRef: string;
  partitionGroupId?: ID;
  overlapState: 'exclusive-within-partition' | 'overlapping' | 'unknown';
  availability: MetricAvailability;
  bookmarked?: boolean;
  limitations: readonly string[];
}

export interface AudienceSnapshot {
  id: ID;
  revisionId: ID;
  label: string;
  workspaceId: ID;
  populationScopeRef: ID;
  metricObservationIds: readonly ID[];
  segmentRefs: readonly AudienceSegmentRef[];
  capturedAt: string;
  periodStart: string;
  periodEnd: string;
  origin: 'first-party' | 'manual-import' | 'survey-import' | 'synthetic-fixture';
  availability: MetricAvailability;
  provenanceRef: string;
  limitations: readonly string[];
}

export interface AudienceCountObservation {
  id: ID;
  workspaceId: ID;
  snapshotRef: RevisionRef;
  segmentRef?: AudienceSegmentRef;
  metricDefinitionRef: RevisionRef;
  populationScopeRef: ID;
  numerator: number | null;
  denominator: number | null;
  sampleSize: number | null;
  observationUnit: AudienceObservationUnit;
  availability: MetricAvailability;
  suppressionState: 'visible' | 'suppressed' | 'not-applicable';
  suppressionReason?: string;
  evidenceRefs: readonly ID[];
}

export type AudienceFeedbackKind =
  | 'question'
  | 'clarification-request'
  | 'practical-need'
  | 'correction'
  | 'continuation-request'
  | 'preference'
  | 'disagreement'
  | 'expectation-mismatch'
  | 'appreciation'
  | 'accessibility';

export type AudienceJob =
  'understand' | 'learn' | 'apply' | 'explore' | 'evaluate' | 'connect' | 'experience' | 'verify';

export type AudienceJobCategory = AudienceJob;

export interface AudienceTranslationRecord {
  id: ID;
  revisionId: ID;
  feedbackId: ID;
  sourceLanguage: string;
  targetLanguage: 'en';
  translatedText: string;
  meaningPreservationStatus: 'verified' | 'needs-review' | 'ambiguous-idiom';
  reviewerNote?: string;
}

export interface AudienceFeedbackRef {
  id: ID;
  workspaceId: ID;
  publicationId: ID;
  sourceRef: RevisionRef;
  platform: string;
  observedAt: string;
  origin: 'synthetic-fixture';
  language: 'en' | 'ar-MSA' | 'ar-IQ' | 'ar-en-mixed';
  languageLabel: string;
  redactedExcerpt: string;
  translationRef?: RevisionRef;
  duplicateGroupId?: ID;
  ambiguityFlags: readonly string[];
  privacyState: 'redacted' | 'suppressed';
}

export interface FeedbackClassification {
  id: ID;
  revisionId: ID;
  feedbackRef: ID;
  classifications: readonly AudienceFeedbackKind[];
  jobRefs: readonly AudienceJob[];
  themeIds: readonly ID[];
  method: 'deterministic-rule' | 'synthetic-annotation' | 'human-review';
  rationale: string;
  reviewStatus: AudienceReviewStatus;
  limitations: readonly string[];
}

export interface AudienceVoiceThemeAggregate {
  id: ID;
  workspaceId: ID;
  label: string;
  feedbackKinds: readonly AudienceFeedbackKind[];
  primaryJob: AudienceJob;
  populationScopeRef: ID;
  matchingFeedbackCount: number;
  eligibleSampledComments: number;
  distinctCommenterCount: number | null;
  publicationsRepresentedCount: number;
  concentrationSummary: string;
  sampleFeedbackIds: readonly ID[];
  counterFeedbackIds: readonly ID[];
  limitations: readonly string[];
}

export interface RecurringQuestionRecord {
  id: ID;
  workspaceId: ID;
  questionText: string;
  category: 'conceptual' | 'practical-application' | 'factual-verification' | 'series-roadmap';
  evidenceFeedbackIds: readonly ID[];
  publicationIds: readonly ID[];
  recurrenceCount: number;
  languages: readonly string[];
  clarificationStatus: 'unanswered' | 'addressed-in-draft' | 'needs-research-verification';
  suggestedOwningModule: 'idea-lab' | 'research-lab' | 'series-studio' | 'story-intelligence';
}

export interface AudienceNeedSignal {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  title: string;
  description: string;
  jobs: readonly AudienceJob[];
  populationScopeRef: ID;
  matchingFeedbackCount: number;
  eligibleSampleDenominator: number;
  feedbackRefs: readonly ID[];
  publicationRefs: readonly ID[];
  publicationsRepresentedCount: number;
  observationPeriod: string;
  temporalPersistence:
    | 'recurring-across-periods'
    | 'emerging'
    | 'declining'
    | 'temporarily-concentrated'
    | 'insufficient-history';
  sourceDiversity: string;
  explicitness: 'explicitly-stated' | 'mixed-explicit-contextual';
  possibleCreativeResponse: string;
  suggestedDestination: AudienceHandoffProposal['targetModule'];
  segmentRefs: readonly AudienceSegmentRef[];
  segmentLinkageState: 'supported' | 'unavailable' | 'unknown';
  supportingEvidenceIds: readonly ID[];
  contradictingEvidenceIds: readonly ID[];
  evidenceStatus: AudienceEvidenceStatus;
  reviewStatus: AudienceReviewStatus;
  limitations: readonly string[];
}

export interface AudienceAffinityInput {
  id: ID;
  workspaceId: ID;
  topicRef: string;
  topicLabel: string;
  formatRef: string;
  formatLabel: string;
  segmentRef: AudienceSegmentRef;
  segmentPopulationRef: ID;
  referencePopulationRef: ID;
  interestMetricRef: RevisionRef;
  signalKind: 'interest-prevalence' | 'engagement-per-impression';
  observationUnit: AudienceObservationUnit;
  periodCompatible: boolean;
  minimumEligibleSample: number;
  suppressionState?: 'visible' | 'suppressed';
  segmentInterestedUnits: number | null;
  segmentEligibleUnits: number | null;
  referenceInterestedUnits: number | null;
  referenceEligibleUnits: number | null;
  measurementMethodRef: RevisionRef;
  evidenceRefs: readonly ID[];
  limitations: readonly string[];
}

export type AffinityResult =
  | {
      status: 'comparable' | 'limited';
      index: number;
      segmentRate: number;
      referenceRate: number;
      metricKindLabel: 'Relative Interest Affinity' | 'Relative Engagement Ratio';
      limitations: readonly string[];
    }
  | {
      status: 'insufficient-data' | 'incompatible' | 'undefined-reference-rate' | 'suppressed';
      reasons: readonly string[];
    };

export type RelationshipDimension =
  | 'acquisition'
  | 'return'
  | 'regularity'
  | 'series-continuity'
  | 'community-participation'
  | 'stability'
  | 'relationship-depth-synthesis';

export interface AudienceRelationshipObservation {
  id: ID;
  workspaceId: ID;
  segmentRef?: AudienceSegmentRef;
  dimension: RelationshipDimension;
  measuredLabel: string;
  metricObservationRefs: readonly ID[];
  populationScopeRef: ID;
  methodRef: RevisionRef;
  interpretation: string | null;
  evidenceStatus: AudienceEvidenceStatus;
  limitations: readonly string[];
}

export interface AudienceRelationshipMapPoint {
  id: ID;
  workspaceId: ID;
  segmentRef: AudienceSegmentRef;
  segmentLabel: string;
  xParticipationPer1kViews: number | null;
  yRepeatSessionSharePct: number | null;
  xMethod: string;
  yMethod: string;
  patternSummary: string;
  missingDimensionNote?: string;
}

export type AudienceAlignmentDimension =
  | 'audience-fit'
  | 'knowledge-level-fit'
  | 'promise-fit'
  | 'utility-fit'
  | 'format-fit'
  | 'language-fit'
  | 'continuity-fit';

export type AudienceAlignmentStatus =
  | 'aligned'
  | 'possible-mismatch'
  | 'supported-mismatch'
  | 'contradictory'
  | 'insufficient-evidence'
  | 'not-comparable'
  | 'not-assessed'
  | 'stale';

export interface StrategyAudienceAssumption {
  id: ID;
  workspaceId: ID;
  strategyRevisionRef: RevisionRef;
  currentCanonicalStrategyRevisionId: ID;
  dimension: AudienceAlignmentDimension;
  intendedStatement: string;
  uvpOrPromiseSummary: string;
}

export interface AudienceAlignmentAssessment {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  dimension: AudienceAlignmentDimension;
  strategyRevisionRef: RevisionRef;
  currentCanonicalStrategyRevisionId: ID;
  targetAssumptionRef: ID;
  intendedSummary: string;
  observedSignalSummary: string;
  alternativeInterpretation: string;
  observedSnapshotRefs: readonly RevisionRef[];
  evidenceRefs: readonly ID[];
  counterEvidenceRefs: readonly ID[];
  interpretation: string;
  status: AudienceAlignmentStatus;
  limitations: readonly string[];
  reviewStatus: AudienceReviewStatus;
}

export interface AudienceExpectationLedgerEntry {
  id: ID;
  workspaceId: ID;
  publicationId: ID;
  packagingPromise: string;
  packagingRef: RevisionRef;
  expressedExpectation: string;
  feedbackRefs: readonly ID[];
  possibleGapSummary: string;
  alternativeExplanations: readonly string[];
  reviewStatus: AudienceReviewStatus;
}

export interface AudienceDriftEvent {
  id: ID;
  workspaceId: ID;
  title: string;
  baselineSnapshotRef: RevisionRef;
  comparisonSnapshotRef: RevisionRef;
  segmentRef?: AudienceSegmentRef;
  metricDefinitionRef?: RevisionRef;
  category:
    | 'composition'
    | 'preference'
    | 'need'
    | 'relationship'
    | 'expectation'
    | 'source-mix'
    | 'definition-change';
  stabilityState:
    | 'recurring-across-periods'
    | 'emerging'
    | 'declining'
    | 'temporarily-concentrated'
    | 'inconsistent'
    | 'insufficient-history';
  observedChange: number | null;
  changeUnit: 'count' | 'percentage-point' | 'relative-ratio' | 'qualitative';
  isMethodologicalOrDefinitionShift: boolean;
  detectionPolicyRef: RevisionRef;
  alternativeExplanations: readonly string[];
  reviewStatus: AudienceReviewStatus;
  limitations: readonly string[];
}

export interface AudienceContradiction {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  needRefs: readonly ID[];
  sideALabel: string;
  sideAPrevalenceLabel: string;
  sideAExcerpts: readonly string[];
  sideBLabel: string;
  sideBPrevalenceLabel: string;
  sideBExcerpts: readonly string[];
  coOccurringFeedbackRefs: readonly ID[];
  coOccurringExcerpt: string;
  title: string;
  tensionDescription: string;
  supportingEvidenceRefs: readonly ID[];
  counterEvidenceRefs: readonly ID[];
  segmentLinkageState: 'supported' | 'unknown' | 'unavailable';
  relationship: 'opposing' | 'competing' | 'context-dependent' | 'unresolved';
  possibleResolutionPaths: readonly string[];
  reviewStatus: AudienceReviewStatus;
  limitations: readonly string[];
}

export interface AudienceBlindSpot {
  id: ID;
  workspaceId: ID;
  category:
    | 'missing-platform-coverage'
    | 'small-or-unknown-sample'
    | 'non-representative-feedback'
    | 'missing-audience-linkage'
    | 'missing-denominator'
    | 'unknown-population-overlap'
    | 'incompatible-cohort-definitions'
    | 'language-ambiguity'
    | 'duplicate-feedback-concentration'
    | 'unmeasured-satisfaction'
    | 'silent-audience-unknown'
    | 'stale-data';
  severity: 'info' | 'warning' | 'blocking';
  title: string;
  summary: string;
  affectedScope: string;
  remediation: string;
}

export interface TrustEvidenceItem {
  id: ID;
  workspaceId: ID;
  kind:
    | 'citation-request'
    | 'factual-correction-candidate'
    | 'source-transparency-request'
    | 'credibility-feedback'
    | 'reported-inconsistency'
    | 'positive-evidence-feedback'
    | 'topic-saturation-signal';
  summary: string;
  feedbackRefs: readonly ID[];
  publicationId: ID;
  routedModule: 'research-lab' | 'story-intelligence' | 'series-studio';
}

export interface AudienceFinding {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  category: AudienceFindingCategory;
  title: string;
  populationScopeRef: ID;
  snapshotRefs: readonly RevisionRef[];
  segmentRefs: readonly AudienceSegmentRef[];
  publicationRefs: readonly ID[];
  evidencePassportId: ID;
  evidenceRefs: readonly ID[];
  counterEvidenceRefs: readonly ID[];
  observation: string;
  interpretation: string | null;
  alternativeExplanations: readonly string[];
  populationLimitations: readonly string[];
  missingInformation: readonly string[];
  limitations: readonly string[];
  recommendedInvestigation: string;
  proposedDestination: AudienceHandoffProposal['targetModule'];
  evidenceType: AudienceEvidenceType;
  evidenceStatus: AudienceEvidenceStatus;
  sampleSize: number | null;
  numerator?: number | null;
  denominator?: number | null;
  reviewStatus: AudienceReviewStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AudienceHandoffProposal {
  id: ID;
  workspaceId: ID;
  findingRef: RevisionRef;
  targetModule:
    | 'experiments'
    | 'strategy'
    | 'idea-lab'
    | 'series-studio'
    | 'channels'
    | 'opportunities'
    | 'learning'
    | 'research-lab'
    | 'studio';
  targetEntityRef?: RevisionRef;
  linkedActionProposalId?: ID;
  summary: string;
  rationale: string;
  evidenceRefs: readonly ID[];
  limitations: readonly string[];
  requiresApproval: true;
  status: 'draft' | 'approved-for-preview' | 'rejected' | 'stale';
}

export interface AudienceCouncilSpecialist {
  id: ID;
  name: string;
  role:
    | 'audience-coordinator'
    | 'cohort-analyst'
    | 'relationship-analyst'
    | 'voice-analyst'
    | 'needs-analyst'
    | 'affinity-analyst'
    | 'alignment-analyst'
    | 'multilingual-analyst'
    | 'evidence-critic';
  mvpDefault: boolean;
  focusSummary: string;
  simulatedAssessment: string;
}

export const AUDIENCE_DESTINATION_TO_ACTION_MODULE: Readonly<
  Record<
    AudienceHandoffProposal['targetModule'],
    { module: ActionProposal['destinationModule']; href: string }
  >
> = {
  strategy: { module: 'strategy', href: '/strategy' },
  experiments: { module: 'strategy', href: '/analyze/experiments' },
  'idea-lab': { module: 'idea', href: '/pre-production/ideas' },
  'series-studio': { module: 'series-studio', href: '/series-studio/episodes' },
  channels: { module: 'channels', href: '/channels' },
  opportunities: { module: 'strategy', href: '/analyze/opportunities' },
  learning: { module: 'strategy', href: '/analyze/learning' },
  'research-lab': { module: 'research', href: '/pre-production/research/sources-evidence' },
  studio: { module: 'studio', href: '/studio/execution-hub' },
};

export const FUTURE_AUDIENCE_DATA_GATE = {
  gateId: 'AUD-DATA-00',
  title: 'Future Audience Report Availability, Privacy & Survey Integration Gate',
  scope:
    'Verify platform audience composition report APIs, comment export permissions, survey ingestion schemas, and production sample-suppression policies.',
  status: 'documentation-only-deferred',
} as const;
