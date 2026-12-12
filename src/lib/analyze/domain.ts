// Strict TypeScript Domain Contracts for VAS Analyze V14 — Evidence-Aware Content Intelligence & Adaptive Learning Engine.
// Strictly Frontend-Only. Preserves canonical ownership across Channels, Strategy, Ideas Lab, Research Lab, Story Intelligence,
// Script, Storyboard, Shot List, Media Intelligence, Library, Series Studio, Creative Workflows, Studio, and AI System.

export type ID = string;

export interface RevisionRef {
  entityId: ID;
  revisionId: ID;
  workspaceId?: ID;
  projectId?: ID;
  module?: string;
  label?: string;
}

export type MetricAvailability =
  | 'available'
  | 'partial'
  | 'stale'
  | 'unavailable'
  | 'import-required'
  | 'permission-required'
  | 'unsupported';

export type DataOrigin =
  'first-party' | 'public' | 'manual-import' | 'derived' | 'synthetic-fixture';

export type ContentFormat =
  | 'long-form'
  | 'short-video'
  | 'live'
  | 'carousel'
  | 'story'
  | 'article'
  | 'newsletter'
  | 'text-post'
  | 'image-post'
  | 'thread'
  | 'audio';

export type ExperimentValidityStatus =
  'supported' | 'not-supported' | 'inconclusive' | 'invalid' | 'needs-replication';

export type LearningRecordStatus =
  | 'draft'
  | 'under-review'
  | 'pending-replication'
  | 'validated'
  | 'review-required'
  | 'superseded'
  | 'retracted';

export type CalculationResult<T> =
  | {
      status: 'ok';
      value: T;
      methodRef: string;
      evidenceRefs: readonly ID[];
      limitations: readonly string[];
    }
  | {
      status: 'insufficient-data' | 'incompatible' | 'invalid-input' | 'not-computable';
      reasons: readonly string[];
    };

export type AnalyzePreviewSource =
  | { kind: 'local-video'; src: string }
  | { kind: 'local-poster'; src: string }
  | { kind: 'illustrative-svg'; caption: string }
  | { kind: 'unavailable'; reason: string };

export interface PublicationRef {
  publicationId: ID;
  workspaceId: ID;
  projectId: ID;
  seriesId?: ID;
  episodeId?: ID;
  channelId: ID;
  channelName: string;
  title: string;
  platform: string;
  contentFormat: ContentFormat;
  topicTag: string;
  distributionMode: 'organic' | 'paid-assisted';
  publishedArtifactRef: RevisionRef;
  productionRevisionRef: RevisionRef;
  latestUnpublishedStudioRevisionRef?: RevisionRef;
  metadataRevisionRef?: RevisionRef;
  publishedAt: string;
  durationMs?: number;
  previewSource: AnalyzePreviewSource;
  dataOrigin: DataOrigin;
  freshnessState: 'fresh' | 'stale' | 'import-pending';
}

export type AggregationRule =
  | 'sum-compatible'
  | 'weighted-ratio'
  | 'weighted-mean'
  | 'latest-observation'
  | 'non-additive'
  | 'platform-defined';

export interface MetricDefinition {
  id: ID;
  version: string;
  platform: string;
  nativeMetricKey: string;
  name: string;
  description: string;
  unit: string;
  denominatorLabel: string;
  eligiblePopulation: string;
  aggregationRule: AggregationRule;
  direction: 'higher-preferred' | 'lower-preferred' | 'target-range' | 'context-dependent';
  numeratorDefinitionId?: ID;
  denominatorDefinitionId?: ID;
  comparabilityGroupId?: ID;
  effectiveFrom: string;
  effectiveTo?: string;
  comparabilityLimitations: readonly string[];
  definitionSourceRef: string;
}

export interface MetricObservation {
  id: ID;
  workspaceId: ID;
  publicationId: ID;
  metricDefinitionId: ID;
  metricDefinitionVersion: string;
  value: number | null;
  numerator?: number;
  denominator?: number;
  unit: string;
  currencyCode?: string;
  sourceId: ID;
  origin: DataOrigin;
  provenanceRef: string;
  periodStart: string;
  periodEnd: string;
  observedAt: string;
  contentAgeDays?: number;
  reportingTimezone: string;
  aggregationWindow: 'interval' | 'cumulative' | 'snapshot';
  availability: MetricAvailability;
  goalTarget?: number;
  dimensions: Readonly<Record<string, string>>;
}

export interface TrendSeriesPoint {
  dateLabel: string;
  isoDate: string;
  contentAgeDays: number;
  views: number | null;
  watchTimeHours: number | null;
  matchedBaselineViews: number | null;
  availability: MetricAvailability;
}

export interface PublicationTrendSeries {
  publicationId: ID;
  workspaceId: ID;
  points: readonly TrendSeriesPoint[];
}

export interface ComparisonBaseline {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  label: string;
  metricDefinitionRef: RevisionRef;
  comparisonType:
    'previous-period' | 'content-age' | 'matched-cohort' | 'channel-history' | 'experiment-control';
  includedPublicationIds: readonly ID[];
  excludedPublications: readonly {
    publicationId: ID;
    reason: string;
  }[];
  contentAgeMs?: number;
  sampleSize: number;
  minimumRequiredSample: number;
  statistic: 'median' | 'mean' | 'weighted-mean' | 'percentile';
  value: number | null;
  matchingCriteria: readonly string[];
  limitations: readonly string[];
  validity: 'comparable' | 'limited' | 'insufficient-data' | 'incompatible';
  dataSnapshotRef: RevisionRef;
}

export interface RetentionPoint {
  startMs: number;
  endMs: number;
  value: number | null;
  baselineValue?: number | null;
  denominator?: number;
  availability: MetricAvailability;
}

export interface RetentionSeries {
  id: ID;
  workspaceId: ID;
  publicationId: ID;
  publishedArtifactRef: RevisionRef;
  metricDefinitionRef: RevisionRef;
  metricKind:
    | 'audience-watch-ratio'
    | 'remaining-audience'
    | 'relative-retention-index'
    | 'platform-specific';
  valueUnit: 'ratio' | 'percent' | 'index';
  durationMs: number;
  points: readonly RetentionPoint[];
  observationStart: string;
  observationEnd: string;
  provenanceRef: string;
  dataSnapshotRef: RevisionRef;
}

export type RetentionEventKind =
  | 'opening-hook'
  | 'observed-decline'
  | 'recovery-candidate'
  | 'replay-seek-peak'
  | 'explanation-segment'
  | 'narrative-transition'
  | 'evidence-delivery'
  | 'cta'
  | 'missing-data'
  | 'unresolved-alignment';

export interface RetentionEventMarker {
  id: ID;
  publicationId: ID;
  kind: RetentionEventKind;
  label: string;
  startMs: number;
  endMs: number;
  observedPercent: number | null;
  summary: string;
  cautionNote: string;
}

export interface PublicationTimeAlignment {
  id: ID;
  revisionId: ID;
  publicationId: ID;
  publishedArtifactRef: RevisionRef;
  productionRevisionRef: RevisionRef;
  method: 'direct' | 'segment-map' | 'manual' | 'unresolved';
  status: 'aligned' | 'partial' | 'stale' | 'unresolved';
  mappings: readonly {
    publishedStartMs: number;
    publishedEndMs: number;
    productionStartMs: number;
    productionEndMs: number;
    sourceRef: RevisionRef;
  }[];
  limitations: readonly string[];
}

export type SemanticLayerKind =
  | 'narrative-arc'
  | 'hook'
  | 'attention'
  | 'teaching-flow'
  | 'visual-density'
  | 'audio'
  | 'open-loops'
  | 'evidence'
  | 'shot'
  | 'performance-signals';

export interface ContentTimeBinding {
  id: ID;
  publicationId: ID;
  publishedArtifactRef: RevisionRef;
  alignmentRef: RevisionRef;
  startMs: number;
  endMs: number;
  label: string;
  detail: string;
  layerKind: SemanticLayerKind;
  canonicalOwnerModule: string;
  sourceModuleHref: string;
  sourceModuleId: ID;
  sourceRef: RevisionRef;
  precision: 'exact-reference' | 'bin-level' | 'approximate' | 'unresolved';
}

export interface EvidencePassport {
  id: ID;
  workspaceId: ID;
  title: string;
  observationRefs: readonly ID[];
  publicationRefs: readonly ID[];
  metricDefinitionRefs: readonly RevisionRef[];
  baselineRef?: RevisionRef;
  calculationMethodRef?: RevisionRef;
  dataSnapshotRef: RevisionRef;
  evidenceKind: 'descriptive' | 'observational' | 'experimental';
  assumptions: readonly string[];
  limitations: readonly string[];
  simulation: boolean;
}

export interface ConfounderRecord {
  id: ID;
  workspaceId: ID;
  label: string;
  category:
    | 'traffic-source'
    | 'paid-promotion'
    | 'seasonality'
    | 'audience-composition'
    | 'channel-growth'
    | 'topic-demand'
    | 'publication-timing'
    | 'packaging-change'
    | 'content-duration'
    | 'platform-distribution'
    | 'measurement-change'
    | 'selection-bias';
  status: 'observed' | 'plausible';
  affectedPublicationIds: readonly ID[];
  explanation: string;
  mitigation: string;
}

export interface DataQualityFinding {
  id: ID;
  workspaceId: ID;
  publicationId?: ID;
  category:
    | 'missing-value'
    | 'freshness-stale'
    | 'source-integrity'
    | 'duplicate-record'
    | 'overlapping-window'
    | 'missing-denominator'
    | 'insufficient-coverage'
    | 'definition-incompatibility'
    | 'revision-mismatch'
    | 'unsupported-metric'
    | 'currency-mismatch';
  severity: 'info' | 'warning' | 'blocking';
  summary: string;
  remediation: string;
}

export interface AnalyticalFinding {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  title: string;
  analystRef: ID;
  publicationIds: readonly ID[];
  timeRangeMs?: { startMs: number; endMs: number };
  observation: string;
  evidencePassportId: ID;
  interpretation?: string;
  hypothesis?: string;
  alternativeExplanations: readonly string[];
  confounderRefs: readonly ID[];
  attributionLevel:
    'descriptive' | 'association' | 'causal-hypothesis' | 'experiment-supported-within-scope';
  status: 'draft' | 'needs-investigation' | 'reviewed' | 'rejected' | 'stale';
  limitations: readonly string[];
  proposedInvestigation?: string;
  proposedActionSummary?: string;
  actionProposalId?: ID;
}

export interface PerformanceSignalItem {
  id: ID;
  workspaceId: ID;
  publicationId: ID;
  kind:
    | 'retention-deviation'
    | 'unexpected-change'
    | 'outlier'
    | 'packaging-investigation'
    | 'missing-metric'
    | 'freshness-warning'
    | 'definition-change'
    | 'experiment-review'
    | 'learning-drift';
  severity: 'info' | 'investigation' | 'positive' | 'critical';
  title: string;
  summary: string;
  targetView:
    'overview' | 'content-retention' | 'audience' | 'opportunities' | 'experiments' | 'learning';
  linkedRecordId?: ID;
}

export interface ContentDnaProfile {
  publicationId: ID;
  workspaceId: ID;
  hookType: string;
  narrativeApproach: string;
  visualStyle: string;
  examplePlacement: string;
  sceneDensity: string;
  narrationStyle: string;
  audioTreatment: string;
  evidencePlacement: string;
  packagingStyle: string;
  workflowRef?: RevisionRef;
  studioRevisionRef: RevisionRef;
  featureNote: string;
}

export interface CreativeDecisionLineageChain {
  publicationId: ID;
  workspaceId: ID;
  nonCausalDisclaimer: string;
  steps: readonly {
    stage:
      | 'Research Evidence'
      | 'Script Revision'
      | 'Storyboard & Shots'
      | 'Creative Workflow'
      | 'Studio Revision'
      | 'Published Artifact'
      | 'Performance Observation'
      | 'Experiment'
      | 'Reviewed Learning';
    ownerModule: string;
    href: string;
    ref: RevisionRef;
    summary: string;
  }[];
}

export interface AudienceSegmentAggregate {
  id: ID;
  workspaceId: ID;
  publicationId: ID;
  segmentLabel: string;
  populationScope: string;
  sharePercent: number | null;
  completionRatePercent: number | null;
  avgViewDurationSec: number | null;
  deltaLabel: string;
  mutuallyExclusiveGroup: 'viewer-recency' | 'overlapping-interest-cohort';
  suppressedReason?: string;
  limitations: string;
}

export interface AudienceCommentTheme {
  id: ID;
  workspaceId: ID;
  publicationId: ID;
  category:
    | 'practical-examples'
    | 'clarification'
    | 'technical-questions'
    | 'pacing-concerns'
    | 'positive-storytelling'
    | 'unmet-expectations'
    | 'topic-requests'
    | 'accessibility'
    | 'production-quality';
  themeLabel: string;
  sourceCommentRefs: readonly ID[];
  observationWindow: string;
  sampleSize: number;
  totalSampledComments: number;
  prevalenceAmongCommentersPct: number;
  populationScope: string;
  classificationStatus: 'human-reviewed' | 'simulated-clustered' | 'needs-review';
  anonymizedExcerpts: readonly string[];
  limitations: readonly string[];
  proposedInvestigation: string;
  destinationModule: ActionProposal['destinationModule'];
}

export interface AggregateContentJourney {
  id: ID;
  workspaceId: ID;
  entryFormat: ContentFormat;
  entryLabel: string;
  nextContentLabel: string;
  aggregateTransitionSharePct: number | null;
  availability: MetricAvailability;
  note: string;
}

export interface CompetitorPublicBenchmark {
  id: ID;
  workspaceId: ID;
  channelsCompetitorRef: RevisionRef;
  channelTitle: string;
  platform: string;
  topicCluster: string;
  publicViewsAt28d: number;
  publicPublishCadencePerMonth: number;
  publicDurationSec: number;
  privateCtrAvailability: 'unavailable';
  privateRetentionAvailability: 'unavailable';
  privateAvdAvailability: 'unavailable';
  privateRevenueAvailability: 'unavailable';
  packagingObservation: string;
}

export interface OpportunityRecord {
  id: ID;
  workspaceId: ID;
  title: string;
  supportingPublicationIds: readonly ID[];
  observedPattern: string;
  baselineRef: RevisionRef;
  outlierPublicationId?: ID;
  estimatedRelevance: 'high-strategic-fit' | 'moderate-fit' | 'exploratory';
  knownLimitations: readonly string[];
  alternativeExplanations: readonly string[];
  suggestedExperimentTitle: string;
  destinationModule: ActionProposal['destinationModule'];
}

export type ExperimentDesignKind =
  | 'randomized-parallel'
  | 'platform-managed'
  | 'sequential-switchback'
  | 'matched-observational'
  | 'pre-post'
  | 'descriptive-pilot';

export type ExperimentCategory =
  | 'title-variants'
  | 'thumbnail-variants'
  | 'hook-structure'
  | 'narrative-pacing'
  | 'example-placement'
  | 'visual-style'
  | 'audio-treatment'
  | 'caption-presentation'
  | 'content-duration'
  | 'publication-window'
  | 'content-format'
  | 'audience-promise';

export interface ExperimentVariant {
  id: ID;
  label: string;
  role: 'control' | 'treatment';
  artifactRefs: readonly RevisionRef[];
  description: string;
  simulatedExposureCount?: number;
  primaryMetricValue?: number | null;
  secondaryCtrPct?: number | null;
  guardrailPassed?: boolean;
}

export interface ExperimentGuardrail {
  id: ID;
  metricRef?: RevisionRef;
  policyRef?: RevisionRef;
  ruleDescription: string;
  blocking: boolean;
  violatedInSimulation?: boolean;
  violationDetail?: string;
}

export interface AnalyticalHypothesis {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  findingId?: ID;
  statement: string;
  rationale: string;
  targetPublicationId: ID;
  createdAt: string;
}

export interface ExperimentDesign {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  title: string;
  category: ExperimentCategory;
  hypothesisRef: RevisionRef;
  hypothesisStatement: string;
  designKind: ExperimentDesignKind;
  lifecycleState:
    'draft' | 'validity-checked' | 'approved' | 'running-simulated' | 'completed-simulated';
  responsibleExecutionModule: 'Channels' | 'Studio' | 'Script' | 'Storyboard';
  populationScope: string;
  experimentalUnit: string;
  assignmentMethod: string;
  variants: readonly ExperimentVariant[];
  primaryMetricRef: RevisionRef;
  primaryMetricUnit: string;
  secondaryMetricRefs: readonly RevisionRef[];
  guardrails: readonly ExperimentGuardrail[];
  sampleRequirement: string;
  minimumPerVariantSample: number;
  stoppingRule: string;
  stoppingRuleSatisfied: boolean;
  contaminationDetected: boolean;
  postHocMetricSwitched: boolean;
  expectedPracticalRelevance: string;
  analysisMethodRef?: RevisionRef;
  confounderRefs: readonly ID[];
  preregisteredAt?: string;
  approvalRef?: ID;
}

export interface ExperimentResult {
  id: ID;
  revisionId: ID;
  experimentDesignRef: RevisionRef;
  evidencePassportId: ID;
  observationRefs: readonly ID[];
  effectEstimate?: {
    absoluteDifference?: number;
    relativeDifference?: number;
    unit: string;
    uncertaintyInterval?: {
      lower: number;
      upper: number;
      level: number;
      methodRef: RevisionRef;
    };
  };
  calculationStatus: 'computed' | 'descriptive-only' | 'not-computable';
  validity: ExperimentValidityStatus;
  winnerVariantId?: ID;
  validityFindings: readonly string[];
  guardrailFindings: readonly string[];
  limitations: readonly string[];
  reviewedByUserId?: ID;
}

export interface LearningRecord {
  id: ID;
  revisionId: ID;
  previousRevisionId?: ID;
  workspaceId: ID;
  title: string;
  findingSummary: string;
  conditionalGuidance: string;
  scope: {
    platforms: readonly string[];
    contentFormats: readonly ContentFormat[];
    topicTags: readonly string[];
    appliesTo: readonly string[];
    excludes: readonly string[];
    prerequisites: readonly string[];
  };
  supportingEvidenceIds: readonly ID[];
  supportingExperimentRefs: readonly RevisionRef[];
  supportingMetricVersion?: string;
  contradictoryEvidenceIds: readonly ID[];
  limitations: readonly string[];
  reassessmentRequirements: string;
  evidenceKind: 'descriptive' | 'observational' | 'experimental' | 'replicated-experimental';
  destinationModules: readonly string[];
  status: LearningRecordStatus;
  reviewedByUserId?: ID;
  reviewedAt?: string;
  reviewDueAt?: string;
  supersededByRevisionId?: ID;
  retractionReason?: string;
}

export interface CreativePlaybook {
  id: ID;
  workspaceId: ID;
  title: string;
  domain: string;
  applicableWhen: string;
  learningRecordRefs: readonly RevisionRef[];
  summary: string;
}

export interface LearningApplicationRecord {
  id: ID;
  workspaceId: ID;
  learningRecordRef: RevisionRef;
  targetProjectRef: RevisionRef;
  decision: 'proposed' | 'accepted' | 'adapted' | 'rejected' | 'not-applicable';
  rationale: string;
  subsequentOutcomeNote: string;
  recordedAt: string;
}

export interface ActionProposal {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  title: string;
  destinationModule:
    | 'idea'
    | 'research'
    | 'script'
    | 'storyboard'
    | 'story-intelligence'
    | 'creative-workflows'
    | 'studio'
    | 'channels'
    | 'series-studio'
    | 'strategy';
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
  requiresApproval: true;
  status:
    | 'draft'
    | 'reviewed'
    | 'approved-for-handoff'
    | 'handoff-prepared'
    | 'acknowledged-by-owner'
    | 'accepted-by-owner'
    | 'rejected'
    | 'stale';
}

export interface AnalyzeSpecialistProfile {
  id: ID;
  name: string;
  role:
    | 'coordinator'
    | 'performance-analyst'
    | 'retention-analyst'
    | 'audience-analyst'
    | 'packaging-analyst'
    | 'competitive-analyst'
    | 'opportunity-scout'
    | 'experiment-designer'
    | 'evidence-critic'
    | 'learning-curator';
  defaultActive: boolean;
  relevantViews: readonly (
    'overview' | 'content-retention' | 'audience' | 'opportunities' | 'experiments' | 'learning'
  )[];
  summary: string;
}

export interface PlatformCapabilityDescriptor {
  platform: string;
  supportedFormats: readonly ContentFormat[];
  targetDomains: readonly string[];
  availableMetricsFixture: readonly string[];
  unsupportedMetrics: readonly string[];
  sourceType: 'first-party-import-sim' | 'public-observation-sim' | 'manual-csv-sim';
  permissionRequirements: string;
  knownLimitations: readonly string[];
  verificationState: 'unverified-frontend-fixture';
  metricDefinitionVersion: string;
}

export interface AnalyzeSkillPassport {
  requestedId: ID;
  registryId: ID;
  name: string;
  lifecycleStage: string;
  analyzeResponsibility: string;
  scriptCount: number;
  findingCount: number;
  qualityScore: number;
  registryStatus: 'prototype' | 'verified' | 'needs-repair' | 'unknown';
  verificationState: 'not-verified';
  sampleScripts: readonly string[];
}

export const FUTURE_ANALYZE_DATA_GATE = {
  gateId: 'ANALYZE-DATA-00',
  title: 'Real Platform Data Feasibility',
  scope:
    'Investigate platform OAuth/API access, metric availability, retention bin resolution, experiment metadata, and Channels import compatibility.',
  status: 'deferred-documentation-only',
} as const;

export * from './retention-v15-domain.ts';
export * from './audience-v17-domain.ts';
export * from './opportunities-v16-domain.ts';
export * from './experiments-v18-domain.ts';
export * from './learning-v19-domain.ts';
