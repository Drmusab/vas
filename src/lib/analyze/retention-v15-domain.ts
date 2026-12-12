// Strict TypeScript Domain Contracts for VAS Analyze — Content & Retention V15 (Section 18).
// Reuses Analyze V14 shared contracts (PublicationRef, MetricDefinition, ComparisonBaseline,
// EvidencePassport, ActionProposal, RevisionRef, MetricAvailability) without incompatible duplication.

import type {
  ActionProposal,
  ID,
  MetricAvailability,
  RevisionRef,
  SemanticLayerKind,
} from './domain.ts';

export type RevisionBindingState =
  | 'verified'
  | 'partially-mapped'
  | 'approximate-alignment'
  | 'revision-mismatch'
  | 'unmapped'
  | 'stale';

export type RetentionDiagnosticEventKind =
  | 'hook-loss'
  | 'abrupt-drop'
  | 'gradual-drift'
  | 'local-recovery'
  | 'rewatch-candidate'
  | 'stable-plateau'
  | 'early-ending';

export type DiagnosticReviewStatus =
  'proposed' | 'needs-investigation' | 'under-review' | 'reviewed' | 'dismissed' | 'stale';

export interface ContentTimeRange {
  startMs: number;
  endMs: number;
}

export type RetentionMetricSemanticsKind =
  | 'audience-watch-ratio'
  | 'remaining-audience-pct'
  | 'relative-retention-index'
  | 'segment-impressions'
  | 'started-watching-events'
  | 'stopped-watching-events'
  | 'completion-rate'
  | 'platform-specific';

export type RetentionTemporalAlignmentMode =
  'absolute-time' | 'normalized-time' | 'semantic-segment';

export type RetentionBaselineMode =
  | 'matched-content-age'
  | 'same-publication-snapshot'
  | 'comparable-duration'
  | 'same-series'
  | 'comparable-topic-format'
  | 'audience-cohort'
  | 'experiment-control'
  | 'provider-native-benchmark';

export type RetentionWorkbenchMode =
  'workbench' | 'comparative' | 'event-review' | 'calibration' | 'snapshots';

export type RetentionMultiScaleLevel =
  'full-publication' | 'narrative-section' | 'scene' | 'shot-interval' | 'native-bin';

export type RetentionCalculationResult<T> =
  | {
      status: 'ok';
      value: T;
      methodRef: string;
      evidenceRefs: readonly ID[];
      limitations: readonly string[];
    }
  | {
      status:
        'insufficient-data' | 'incompatible' | 'unmapped' | 'invalid-input' | 'not-computable';
      reasons: readonly string[];
    };

export interface PublishedRevisionBinding {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  publicationId: ID;
  publishedArtifactRef: RevisionRef;
  productionRevisionRef: RevisionRef;
  studioCutRef?: RevisionRef;
  scriptRevisionRef?: RevisionRef;
  currentEditableScriptRevisionRef?: RevisionRef;
  storyboardRevisionRef?: RevisionRef;
  alignmentRef?: RevisionRef;
  durationMs: number;
  state: RevisionBindingState;
  mappedRanges: readonly ContentTimeRange[];
  limitations: readonly string[];
}

export interface RetentionSnapshot {
  id: ID;
  revisionId: ID;
  label: string;
  workspaceId: ID;
  publicationId: ID;
  publishedArtifactRef: RevisionRef;
  metricDefinitionRef: RevisionRef;
  metricKind: RetentionMetricSemanticsKind;
  valueUnit: 'percent' | 'ratio' | 'index' | 'count';
  retentionSeriesRef: RevisionRef;
  observationStart: string;
  observationEnd: string;
  capturedAt: string;
  contentAgeMs: number;
  nativeBinCount: number;
  nominalBinDurationMs: number;
  audienceFilterRef?: RevisionRef;
  trafficFilterRef?: RevisionRef;
  overlapsSnapshotIds?: readonly ID[];
  sourceId: ID;
  provenanceRef: string;
  origin: 'first-party' | 'manual-import' | 'synthetic-fixture';
  availability: MetricAvailability;
}

export interface RetentionSample {
  id: ID;
  snapshotId: ID;
  range: ContentTimeRange;
  elapsedRatioStart: number;
  elapsedRatioEnd: number;
  value: number | null;
  denominator?: number;
  startedWatchingCount?: number | null;
  stoppedWatchingCount?: number | null;
  availability: MetricAvailability;
  sourceObservationId?: ID;
}

export interface RetentionBaselineCurve {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  publicationId: ID;
  label: string;
  mode: RetentionBaselineMode;
  isProviderNative: boolean;
  metricDefinitionRef: RevisionRef;
  metricKind: RetentionMetricSemanticsKind;
  valueUnit: 'percent' | 'ratio' | 'index';
  sampleSize: number;
  minimumRequiredSample: number;
  durationTolerancePct: number;
  contentAgeToleranceDays: number;
  targetContentAgeDays: number;
  includedPublicationIds: readonly ID[];
  excludedPublications: readonly { publicationId: ID; reason: string }[];
  requiredMatchingConditions: readonly string[];
  optionalMatchingConditions: readonly string[];
  availableAudienceDimensions: readonly string[];
  trafficSourceLimitations: string;
  calculationMethod:
    'median-curve' | 'weighted-mean-curve' | 'historical-snapshot' | 'provider-index';
  validity: 'comparable' | 'limited' | 'insufficient-data' | 'incompatible' | 'stale';
  samples: readonly {
    range: ContentTimeRange;
    elapsedRatioStart: number;
    elapsedRatioEnd: number;
    value: number | null;
    p25Band?: number | null;
    p75Band?: number | null;
  }[];
  limitations: readonly string[];
}

export interface RetentionAnalysisSession {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  publicationId: ID;
  snapshotRef: RevisionRef;
  bindingRef: RevisionRef;
  baselineRef?: RevisionRef;
  detectorPolicyRef: RevisionRef;
  eventIds: readonly ID[];
  findingIds: readonly ID[];
  createdAt: string;
  lifecycleStages: readonly {
    stage:
      | 'snapshot-captured'
      | 'metric-validated'
      | 'revision-bound'
      | 'events-detected'
      | 'evidence-investigated'
      | 'human-reviewed'
      | 'handoff-prepared'
      | 'archived';
    completed: boolean;
    timestamp?: string;
    detail: string;
  }[];
  status: 'draft' | 'under-review' | 'reviewed' | 'stale' | 'archived';
}

export interface RetentionDetectorRule {
  id: ID;
  version: string;
  eventKind: RetentionDiagnosticEventKind;
  compatibleMetricKinds: readonly RetentionMetricSemanticsKind[];
  threshold: number;
  thresholdUnit: 'percentage-point' | 'ratio' | 'index' | 'percentage-point-per-minute';
  windowMs: number;
  minimumValidBins: number;
  minimumPersistenceBins: number;
  requiresBaseline: boolean;
  missingDataPolicy: 'reject-window' | 'split-window';
  severityThresholds: { medium: number; high: number };
  description: string;
}

export interface RetentionEvent {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  publicationId: ID;
  analysisSessionId: ID;
  snapshotRef: RevisionRef;
  kind: RetentionDiagnosticEventKind;
  title: string;
  range: ContentTimeRange;
  defaultFocusMs: number;
  severity: 'low' | 'medium' | 'high';
  detectionRuleRef: RevisionRef;
  measurementEvidenceIds: readonly ID[];
  baselineRef?: RevisionRef;
  semanticBindingIds: readonly ID[];
  relatedSegmentLabel: string;
  reviewStatus: DiagnosticReviewStatus;
  dismissalRationale?: string;
  analystNote?: string;
  bookmarked?: boolean;
  limitations: readonly string[];
}

export interface RetentionComparison {
  id: ID;
  observedSnapshotRef: RevisionRef;
  baselineRef: RevisionRef;
  range: ContentTimeRange;
  focusMs?: number;
  alignmentMode: RetentionTemporalAlignmentMode;
  unit: 'percentage-point' | 'ratio-difference' | 'index-difference';
  observedAtFocus: number | null;
  baselineAtFocus: number | null;
  pointwiseDeviation: number | null;
  observedIntervalChange: number | null;
  baselineIntervalChange: number | null;
  excessIntervalChange: number | null;
  coverageRatio: number;
  status: 'comparable' | 'limited' | 'insufficient-data' | 'incompatible';
  methodRef: RevisionRef;
  limitations: readonly string[];
}

export type FrictionDimension =
  | 'cognitive'
  | 'narrative'
  | 'expectation'
  | 'visual'
  | 'audio'
  | 'structural'
  | 'payoff'
  | 'playback'
  | 'external';

export type FrictionEvidenceStatus =
  | 'not-assessed'
  | 'not-measured'
  | 'plausible'
  | 'supporting-signals'
  | 'contradictory-signals'
  | 'insufficient-evidence';

export interface FrictionHypothesis {
  id: ID;
  revisionId: ID;
  eventId: ID;
  dimension: FrictionDimension;
  title: string;
  statement: string;
  supportingEvidenceIds: readonly ID[];
  contradictingEvidenceIds: readonly ID[];
  missingMeasurements: readonly string[];
  alternativeExplanations: readonly string[];
  whatCouldChallengeIt: string;
  evidenceStatus: FrictionEvidenceStatus;
  suggestedTest?: string;
  recommendedDestinationModule?:
    ActionProposal['destinationModule'] | 'experiments' | 'learning' | 'ai-system';
  assessmentMethodRef?: RevisionRef;
  reviewStatus: DiagnosticReviewStatus;
  causalityEstablished: false;
}

export interface FrictionFingerprint {
  id: ID;
  eventId: ID;
  dimensions: readonly {
    dimension: FrictionDimension;
    observedSignal: string;
    proposedExplanation: string;
    evidenceStatus: FrictionEvidenceStatus;
    hypothesisIds: readonly ID[];
    supportingRefs: readonly ID[];
    contradictoryRefs: readonly ID[];
    missingMeasurements: readonly string[];
    applicableRange: ContentTimeRange;
    diagnosticIndex?: number;
    calculationMethodRef?: RevisionRef;
    reviewStatus: DiagnosticReviewStatus;
    limitations: readonly string[];
  }[];
  diagnosticOnly: true;
  disclaimer: string;
}

export type CalibrationOutcome =
  | 'within-tolerance'
  | 'underestimated-risk'
  | 'overestimated-risk'
  | 'missed-event'
  | 'false-alarm'
  | 'not-comparable'
  | 'prediction-unavailable'
  | 'observation-unavailable';

export interface HistoricalPredictionRecord {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  publicationId: ID;
  publishedArtifactRef: RevisionRef;
  sourceModule:
    | 'Story Intelligence'
    | 'Teaching Flow'
    | 'Story Diagnostics'
    | 'Creative Workflows'
    | 'AI System';
  modelOrSkillRef: RevisionRef;
  segmentLabel: string;
  range: ContentTimeRange;
  metricDefinitionRef: RevisionRef;
  unit: 'percentage-point' | 'index';
  predictedLossPp: number | null;
  predictedAt: string;
  baselineRef?: RevisionRef;
  completeCoveragePolicyDeclared: boolean;
  rationale: string;
}

export interface PredictionAssessment {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  publicationId: ID;
  segmentLabel: string;
  publishedArtifactRef: RevisionRef;
  predictionRef?: RevisionRef;
  sourceModule?: string;
  modelOrSkillRef?: RevisionRef;
  observedSnapshotRef: RevisionRef;
  baselineRef?: RevisionRef;
  metricDefinitionRef: RevisionRef;
  range: ContentTimeRange;
  predictedLossPp: number | null;
  observedLossPp: number | null;
  predictionErrorPp: number | null;
  tolerancePp: number;
  assessmentPolicyRef: RevisionRef;
  outcome: CalibrationOutcome;
  evidenceRefs: readonly ID[];
  limitations: readonly string[];
}

export interface DiagnosticEvidence {
  id: ID;
  eventId: ID;
  kind:
    | 'measured-observation'
    | 'derived-comparison'
    | 'semantic-context'
    | 'media-feature'
    | 'playback-telemetry'
    | 'historical-prediction'
    | 'manual-review';
  sourceRef: RevisionRef;
  description: string;
  direction: 'supports' | 'challenges' | 'context-only';
  limitations: readonly string[];
}

export interface RetentionFinding {
  id: ID;
  revisionId: ID;
  previousRevisionId?: ID;
  workspaceId: ID;
  publicationId: ID;
  title: string;
  eventIds: readonly ID[];
  evidencePassportId: ID;
  baselineRef?: RevisionRef;
  mappingState: RevisionBindingState;
  observation: string;
  interpretation?: string;
  hypothesisIds: readonly ID[];
  diagnosticEvidenceIds: readonly ID[];
  alternativeExplanations: readonly string[];
  unmeasuredConfounders: readonly string[];
  limitations: readonly string[];
  status: DiagnosticReviewStatus;
  proposedInvestigation?: string;
  recommendedDestination?: string;
  actionProposalId?: ID;
  updatedAt: string;
}

export interface EvidenceBookmark {
  id: ID;
  workspaceId: ID;
  publicationId: ID;
  publishedArtifactRef: RevisionRef;
  snapshotRef: RevisionRef;
  range: ContentTimeRange;
  metricRef: RevisionRef;
  eventId?: ID;
  baselineRef?: RevisionRef;
  note: string;
  createdAt: string;
}

export interface CriticalMomentSegment {
  id: ID;
  publicationId: ID;
  functionKind:
    | 'hook'
    | 'context'
    | 'core-explanation'
    | 'worked-example'
    | 'evidence'
    | 'payoff'
    | 'resolution'
    | 'ending';
  label: string;
  range: ContentTimeRange;
  canonicalSourceRef: RevisionRef;
  ownerModule: string;
  ownerHref: string;
  precision: 'reviewed-label' | 'approximate' | 'missing';
  linkedEventId?: ID;
}

export interface CohortRetentionCurve {
  id: ID;
  workspaceId: ID;
  publicationId: ID;
  snapshotRef: RevisionRef;
  cohortDimension: 'viewer-recency' | 'traffic-source' | 'distribution-mode' | 'device-group';
  cohortLabel: string;
  metricDefinitionRef: RevisionRef;
  filterCompatible: boolean;
  availability: MetricAvailability;
  samples: readonly { range: ContentTimeRange; value: number | null }[];
  limitations: string;
}

export interface RetentionCurveFingerprint {
  snapshotId: ID;
  initialLevelPct: number | null;
  openingDeclinePp: number | null;
  steepestSegmentSlopePpPerMin: number | null;
  localPeakCount: number;
  maxReplayPeakPct: number | null;
  plateauDurationSec: number;
  recoveryCount: number;
  endingRetentionPct: number | null;
  summary: string;
}

export interface RetentionIntegrityIssue {
  id: ID;
  workspaceId: ID;
  publicationId?: ID;
  snapshotId?: ID;
  kind:
    | 'invalid-duration'
    | 'duplicate-bins'
    | 'overlapping-bins'
    | 'missing-intervals'
    | 'invalid-metric-value'
    | 'revision-mismatch'
    | 'missing-reference'
    | 'baseline-incompatibility'
    | 'stale-observation'
    | 'unsupported-cohort'
    | 'cross-workspace-violation';
  severity: 'info' | 'warning' | 'blocking';
  summary: string;
  impact: string;
}

export interface RetentionCouncilSpecialist {
  id: ID;
  name: string;
  role:
    | 'retention-coordinator'
    | 'metric-analyst'
    | 'baseline-specialist'
    | 'narrative-friction-analyst'
    | 'hook-payoff-analyst'
    | 'packaging-alignment-analyst'
    | 'technical-friction-analyst'
    | 'evidence-critic'
    | 'calibration-analyst';
  mvpDefault: boolean;
  focusSummary: string;
  simulatedAssessmentForSelectedEvent: string;
}

export type RetentionSemanticTrackItem = {
  id: ID;
  layerKind: SemanticLayerKind;
  label: string;
  range: ContentTimeRange;
  sourceRef: RevisionRef;
  ownerModule: string;
  ownerHref: string;
  precision: 'bin-level' | 'approximate' | 'unresolved';
  disabledByRevisionBinding: boolean;
  detail: string;
};

export const FUTURE_RETENTION_DATA_GATE = {
  gateId: 'RET-DATA-00',
  title: 'Future Platform Retention Telemetry & API Verification Gate',
  scope:
    'Investigate provider retention report resolution, elapsedVideoTimeRatio / audienceWatchRatio / relativeRetentionPerformance contracts, cohort filter permissions, and historical snapshot access.',
  status: 'documentation-only-deferred',
} as const;
