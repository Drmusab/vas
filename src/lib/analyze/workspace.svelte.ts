// Svelte 5 Client-Side State & Derived Analytical Store for VAS Analyze V14.
// Keeps canonical observations immutable while supporting local Undo/Redo strictly on Analyze-owned drafts.

import {
  ANALYZE_WORKSPACES,
  FIXED_ANALYZE_CLOCK,
  METRIC_DEFINITIONS,
  createAnalyzeFixtures,
  type AnalyzeFixtureDataset,
  type AnalyzeWorkspaceInfo,
} from './fixtures.ts';
import type { ScopedReleaseEvidenceRef } from '../channels/scoped-bridge.ts';
import {
  buildScopedExperimentHypothesisDraft,
  buildScopedLearningCandidateDraft,
  projectScopedPublicationFromReleaseRef,
  summarizeScopedReleaseEvidence,
} from './scoped-release-evidence.ts';
import { AUDIENCE_AFFINITY_FORMATS, AUDIENCE_AFFINITY_TOPICS } from './audience-v17-fixtures.ts';
import {
  ANALYZE_SKILLS_SNAPSHOT_META,
  ANALYZE_SPECIALIST_PROFILES,
  AUDIENCE_V17_CANDIDATE_SKILL_IDS,
  AUDIENCE_V17_CAPABILITY_GAPS,
  AUDIENCE_V17_COUNCIL_SPECIALISTS,
  AUDIENCE_V17_SCRIPT_CONTRACT_MAP,
  EXPERIMENTS_V18_CANDIDATE_SKILL_IDS,
  EXPERIMENTS_V18_CAPABILITY_GAP_AUDIT,
  EXPERIMENTS_V18_COUNCIL_SPECIALISTS,
  EXPERIMENTS_V18_SCRIPT_CONTRACT_MAP,
  EXPERIMENTATION_LOOP_SCRIPT_MAP,
  LEARNING_V19_ADVISOR_SPECIALISTS,
  LEARNING_V19_CANDIDATE_SKILL_IDS,
  LEARNING_V19_CAPABILITY_GAP_AUDIT,
  LEARNING_V19_SCRIPT_CONTRACT_MAP,
  OPPORTUNITIES_V16_CANDIDATE_SKILL_IDS,
  OPPORTUNITIES_V16_COUNCIL_SPECIALISTS,
  OPPORTUNITIES_V16_SCRIPT_CONTRACT_MAP,
  PLATFORM_CAPABILITY_DESCRIPTORS,
  RETENTION_V15_COUNCIL_SPECIALISTS,
  RETENTION_V15_SCRIPT_CONTRACT_MAP,
  resolveAnalyzeSkillPassports,
} from './skills-platforms.ts';
import {
  aggregateMetricObservations,
  alignRetentionSeries,
  applySuppressionPolicy,
  buildAffinityMatrix,
  buildFrictionFingerprint,
  buildMatchedBaseline,
  buildNeedsEvidenceSummary,
  buildRetentionComparisonForRange,
  calculateContentAge,
  calculateMetricDelta,
  calculateNegativeGapArea,
  calculateOutlierRatio,
  calculatePopulationShare,
  calculateRetentionDifference,
  calculateSupportedEffectEstimate,
  calculateThemePrevalence,
  compareAffinityResults,
  compareAudienceSnapshots,
  compareDiagnosticRevisions,
  computeRetentionCurveFingerprint,
  deduplicateFeedbackReferences,
  detectAudienceBlindSpots,
  detectLearningDrift,
  evaluateCohortDivergence,
  evaluateEvidenceQualityDimensions,
  evaluateExperimentValidity,
  evaluateFrictionHypotheses,
  evaluateSampleCoverage,
  evaluateTargetAlignment,
  identifyDataQualityFindings,
  monitorRetentionDataIntegrity,
  prepareActionProposal,
  prepareAudienceHandoffProposal,
  prepareRetentionActionProposal,
  propagateAudienceDefinitionDrift,
  propagateEvidenceInvalidation,
  resolveContentTimeBindings,
  resolveContradictorySignals,
  resolveLearningApplicability,
  resolveMatchedBaseline,
  resolveMetricDefinition,
  resolvePublicationAlignment,
  resolveReviewedClassification,
  resolveSemanticBindings,
  validateActionHandoff,
  validateAudienceHandoff,
  validateDiagnosticEvidence,
  validateExperimentDesign,
  validateFeedbackReference,
  validatePartitionIntegrity,
  validatePublishedRevision,
  validateRetentionSeries,
  buildValidationProposal,
  calculateEconomicsScenario,
  calculateParetoFrontier,
  calculatePriorityScore,
  calculateSensitivityGrid,
  classifyRecoveryCandidate,
  createDecisionReceipt,
  detectBenefitOverlap,
  detectDuplicateCandidates,
  detectEvidenceContradictions,
  detectEvidenceDrift,
  evaluateActionEligibility,
  evaluateEvidenceAdequacy,
  evaluateKillCriteria,
  evaluatePortfolioCapacity,
  evaluateValidationReadiness,
  evaluateValueOfInformation,
  interpretValidationOutcomeRef,
  prepareOpportunityV16Handoff,
  rankEligibleOpportunities,
  resolveOpportunitySignals,
  validateLifecycleTransition,
  validateOpportunityV16Handoff,
  assessPracticalSignificance,
  assessProviderCapability,
  calculateCohensH,
  calculateRelativeLift,
  calculateSampleProgress,
  calculateSupportedConfidenceInterval,
  createExperimentDecisionReceipt,
  detectDuplicateHypothesis,
  detectExperimentCollision,
  detectStaleExperimentDecision,
  estimateProportionSampleSize,
  evaluateDecisionEligibility,
  evaluateGuardrails,
  evaluateSampleRatioMismatch,
  evaluateStatisticalResult,
  evaluateStoppingRule,
  evaluateValidityGates,
  interpretSupportedOutcome,
  lockExperimentProtocol,
  prepareExperimentBridgeProposal,
  validateExperimentHandoff,
  validateExperimentLifecycleTransition,
  validateHypothesis,
  validateOpportunityIntake,
  validateProtocol,
  validateProtocolAmendment,
  validateReplicationComparability,
  assessEvidenceIntegrity,
  assessMaintenanceDebt,
  assessTransferEligibility,
  buildAuthorizedKnowledgeGraph,
  buildKnowledgeContextPacket,
  calculateApplicationFunnel,
  calculateOutcomeCoverage,
  canAccessEvidence,
  canAccessLearning,
  compareLearningRevisions,
  compareTransferContexts,
  compileConditionalGuidance,
  createContradictionReceipt,
  createKnowledgeReviewReceipt,
  createRevisionDraft,
  detectDuplicateCandidate,
  detectRevalidationTriggers,
  detectSupersessionCycles,
  evaluateDependencyImpact,
  evaluateGrantRevocation,
  evaluateKnowledgeFreshness,
  evaluatePromotionGates,
  evaluateRetrievalEligibility,
  filterAuthorizedKnowledge,
  groupSharedEvidenceOrigins,
  inspectKnowledgeHealthDimensions,
  preparePlaybookUpgrade,
  projectLegacyLearningRecordsFromV19,
  resolveApplicability,
  resolveCompatibleEffectDisplay,
  revalidateContextPacket,
  sanitizeConsumerResult,
  validateApprovalRevisionBinding,
  validateEvidenceReferences,
  validateLearningCandidate,
  validateLearningRevision,
  validatePlaybookDependencies,
  validateResolutionProposal,
  validateSourceRevision,
  validateTransferApproval,
} from './engines.ts';
import type {
  ActionProposal,
  AnalyticalFinding,
  AnalyticalHypothesis,
  AudienceFeedbackKind,
  AudienceFinding,
  AudienceHandoffProposal,
  AudienceJobCategory,
  AudienceReviewStatus,
  AudienceSegment,
  AudienceTranslationRecord,
  AudienceWorkbenchMode,
  ContradictionResolutionAction,
  ContentFormat,
  ContentTimeRange,
  CreativePlaybookRevision,
  CreativeTaskContext,
  DiagnosticReviewStatus,
  EconomicsScenario,
  EconomicsScenarioInput,
  EvidenceAssessment,
  EvidenceBookmark,
  ExperimentDecisionKind,
  ExperimentDesign,
  ExperimentDockTabId,
  ExperimentDomain,
  ExperimentHandoff,
  ExperimentLifecycle,
  ExperimentOutcome,
  ExperimentProtocol,
  ExperimentRecord,
  ExperimentReplayEvent,
  ExperimentSavedViewId,
  ExperimentWorkbenchMode,
  ExperimentalUnitKind,
  FeedbackClassification,
  FrictionDimension,
  FrictionHypothesis,
  HardGateEvaluation,
  HypothesisRecord,
  ID,
  KnowledgeRelation,
  KnowledgeReviewDecision,
  KnowledgeSharingGrant,
  LearningApplicabilityEnvelope,
  LearningCandidate,
  LearningCandidatePreview,
  LearningCategory,
  LearningDockTabId,
  LearningIdentityRecord,
  LearningLifecycle,
  LearningRecord,
  LearningRevision,
  LearningSavedFilterViewId,
  LearningTransferRequest,
  LearningWorkbenchMode,
  OpportunityCategory,
  OpportunityDecisionReceipt,
  OpportunityDockPanelId,
  OpportunityHandoff,
  OpportunityStatus,
  OpportunityV16Record,
  OpportunityValidationProposal,
  OpportunityWorkbenchMode,
  PlaybookCategory,
  PriorityPolicy,
  PriorityResult,
  ProportionSamplePlan,
  ProportionSamplePlanInput,
  ProtocolDeviationRecord,
  RetentionEvent,
  RetentionFinding,
  RetentionMultiScaleLevel,
  RetentionTemporalAlignmentMode,
  RetentionWorkbenchMode,
  ReviewFreshnessState,
  SemanticLayerKind,
  StudyDesign,
} from './domain.ts';
import type { AnalyzeViewId } from './navigation.ts';

export type AnalyzeInspectorTab =
  | 'retention-evidence'
  | 'audience-evidence'
  | 'opportunity-decision'
  | 'experiment-methodology'
  | 'learning-knowledge'
  | 'metric-passport'
  | 'evidence-passport'
  | 'baseline-inspector'
  | 'data-quality'
  | 'confounders'
  | 'content-dna'
  | 'decision-lineage'
  | 'ai-council'
  | 'skills-platforms'
  | 'action-gateway';

interface AnalyzeDraftSnapshot {
  label: string;
  findings: AnalyticalFinding[];
  hypotheses: AnalyticalHypothesis[];
  experiments: ExperimentDesign[];
  learningRecords: LearningRecord[];
  actionProposals: ActionProposal[];
  v15Events: RetentionEvent[];
  v15Hypotheses: FrictionHypothesis[];
  v15Findings: RetentionFinding[];
  v15Bookmarks: EvidenceBookmark[];
  v17Classifications: FeedbackClassification[];
  v17Translations: AudienceTranslationRecord[];
  v17Findings: AudienceFinding[];
  v17Handoffs: AudienceHandoffProposal[];
  v17Segments: AudienceSegment[];
  v16Opportunities: OpportunityV16Record[];
  v16Scenarios: EconomicsScenario[];
  v16Policies: PriorityPolicy[];
  v16Proposals: OpportunityValidationProposal[];
  v16Handoffs: OpportunityHandoff[];
  v16Gates: HardGateEvaluation[];
  v18Hypotheses: HypothesisRecord[];
  v18DraftProtocols: ExperimentProtocol[];
  v18SamplePlans: ProportionSamplePlan[];
  v18Handoffs: ExperimentHandoff[];
  v18LearningCandidates: LearningCandidatePreview[];
  v19Candidates: LearningCandidate[];
  v19DraftRevisions: LearningRevision[];
  v19Envelopes: LearningApplicabilityEnvelope[];
  v19DraftPlaybooks: CreativePlaybookRevision[];
  v19DraftTransferRequests: LearningTransferRequest[];
}

const ALL_OVERLAY_LAYERS: readonly SemanticLayerKind[] = [
  'hook',
  'narrative-arc',
  'teaching-flow',
  'open-loops',
  'visual-density',
  'audio',
  'evidence',
  'shot',
  'performance-signals',
];

export class AnalyzeWorkspaceStore {
  workspaces = $state<AnalyzeWorkspaceInfo[]>([...ANALYZE_WORKSPACES]);
  readonly metricDefinitions = METRIC_DEFINITIONS;
  readonly specialists = ANALYZE_SPECIALIST_PROFILES;
  readonly platforms = PLATFORM_CAPABILITY_DESCRIPTORS;
  readonly skillPassports = resolveAnalyzeSkillPassports();
  readonly skillsMeta = ANALYZE_SKILLS_SNAPSHOT_META;
  readonly expLoopScripts = EXPERIMENTATION_LOOP_SCRIPT_MAP;
  readonly retentionScripts = RETENTION_V15_SCRIPT_CONTRACT_MAP;
  readonly retentionCouncilProfiles = RETENTION_V15_COUNCIL_SPECIALISTS;
  readonly audienceCandidateSkillIds = AUDIENCE_V17_CANDIDATE_SKILL_IDS;
  readonly audienceScripts = AUDIENCE_V17_SCRIPT_CONTRACT_MAP;
  readonly audienceCapabilityGaps = AUDIENCE_V17_CAPABILITY_GAPS;
  readonly audienceCouncilProfiles = AUDIENCE_V17_COUNCIL_SPECIALISTS;
  readonly affinityTopics = AUDIENCE_AFFINITY_TOPICS;
  readonly affinityFormats = AUDIENCE_AFFINITY_FORMATS;
  readonly opportunityCandidateSkillIds = OPPORTUNITIES_V16_CANDIDATE_SKILL_IDS;
  readonly opportunityScripts = OPPORTUNITIES_V16_SCRIPT_CONTRACT_MAP;
  readonly opportunityCouncilProfiles = OPPORTUNITIES_V16_COUNCIL_SPECIALISTS;
  readonly experimentCandidateSkillIds = EXPERIMENTS_V18_CANDIDATE_SKILL_IDS;
  readonly experimentScripts = EXPERIMENTS_V18_SCRIPT_CONTRACT_MAP;
  readonly experimentCapabilityGaps = EXPERIMENTS_V18_CAPABILITY_GAP_AUDIT;
  readonly experimentCouncilProfiles = EXPERIMENTS_V18_COUNCIL_SPECIALISTS;
  readonly learningCandidateSkillIds = LEARNING_V19_CANDIDATE_SKILL_IDS;
  readonly learningScripts = LEARNING_V19_SCRIPT_CONTRACT_MAP;
  readonly learningCapabilityGaps = LEARNING_V19_CAPABILITY_GAP_AUDIT;
  readonly learningAdvisorProfiles = LEARNING_V19_ADVISOR_SPECIALISTS;
  readonly referenceClock = FIXED_ANALYZE_CLOCK;

  // Mutable Dataset (Observations & Publications remain immutable; Analyze-owned records support local revisioning)
  data = $state<AnalyzeFixtureDataset>(createAnalyzeFixtures());

  // Global Analytical Context & Filter State ($state)
  activeWorkspaceId = $state<ID>('VAS');
  scopedSession = $state(false);
  scopedProjectId = $state<string | null>(null);
  scopedProjectTitle = $state<string | null>(null);
  readOnly = $state(false);
  scopedReleaseRefs = $state<ScopedReleaseEvidenceRef[]>([]);
  selectedPublicationId = $state<ID>('pub-dep-ep03-yt');
  platformFilter = $state<string>('all');
  formatFilter = $state<'all' | ContentFormat>('all');
  observationWindow = $state<'28d-content-age' | '28d-calendar' | 'lifetime'>('28d-content-age');
  comparisonMode = $state<'matched-cohort' | 'previous-period'>('matched-cohort');

  // Contextual Selection & Inspector State
  selectedMetricId = $state<ID>('views');
  selectedFindingId = $state<ID>('fnd-dep03-dropoff');
  selectedExperimentId = $state<ID>('exp-thumb-packaging');
  selectedLearningId = $state<ID>('lr-warm-doc-packaging');
  selectedProposalId = $state<ID>('ap-studio-pacing-01');
  selectedRetentionBinIndex = $state<number>(3); // V14 bin index compatibility

  // Content & Retention V15 Synchronized Workbench State ($state — Section 9.5 & 25)
  retentionWorkbenchMode = $state<RetentionWorkbenchMode>('workbench');
  selectedSnapshotId = $state<ID>('snap-ret-dep03-28d');
  selectedRetentionBaselineId = $state<ID>('rbc-dep03-matched-28d');
  selectedRetentionEventId = $state<ID>('RET-018');
  retentionCursorMs = $state<number>(360_000); // 06:00 exact!
  selectedRangeMs = $state<ContentTimeRange>({ startMs: 312_000, endMs: 387_000 }); // 05:12–06:27 (75s)
  zoomRangeMs = $state<ContentTimeRange | null>(null);
  multiScaleLevel = $state<RetentionMultiScaleLevel>('full-publication');
  temporalAlignmentMode = $state<RetentionTemporalAlignmentMode>('absolute-time');

  showObservedLayer = $state<boolean>(true);
  showBaselineLayer = $state<boolean>(true);
  showDeltaLayer = $state<boolean>(true);
  showEventsLayer = $state<boolean>(true);
  showSemanticLayer = $state<boolean>(true);
  showAnomalyBandLayer = $state<boolean>(false);
  showRetentionDataTable = $state<boolean>(false);
  focusWorkbenchMode = $state<boolean>(false);

  activeRetentionDockTab = $state<
    'events' | 'binding' | 'friction' | 'baseline' | 'calibration' | 'history'
  >('events');
  eventSearchQuery = $state<string>('');
  eventSeverityFilter = $state<'all' | 'high' | 'medium' | 'low'>('all');
  eventReviewFilter = $state<'all' | 'unreviewed' | 'reviewed'>('all');
  activeExtraRetentionCouncilIds = $state<ID[]>([]);

  // Audience V17 Synchronized Workbench State ($state — Sections 9.3, 23 & 25)
  audienceWorkbenchMode = $state<AudienceWorkbenchMode>('composition');
  selectedAudienceSnapshotId = $state<ID>('asnap-vas-curr-28d');
  comparisonAudienceSnapshotId = $state<ID>('asnap-vas-prev-28d');
  selectedAudienceSegmentId = $state<ID>('seg-beh-series-followers');
  comparisonAffinitySegmentId = $state<ID>('seg-yt-new');
  selectedVoiceThemeId = $state<ID>('vthm-practical-examples');
  selectedAudienceNeedId = $state<ID>('need-practical-examples');
  selectedAffinityTopicId = $state<string>('documentary');
  selectedAffinityFormatId = $state<string>('long-form');
  selectedAudienceFindingId = $state<ID>('afnd-practical-examples');
  selectedFeedbackItemId = $state<ID>('fb-01');
  voiceViewTab = $state<'themes' | 'excerpts' | 'questions'>('themes');
  voiceLanguageFilter = $state<'all' | 'en' | 'ar' | 'code-switched'>('all');
  voiceSearchQuery = $state<string>('');
  audienceFocusSurface = $state<'none' | 'cohort-atlas' | 'voice-workbench'>('none');
  activeExtraAudienceCouncilIds = $state<ID[]>([]);

  // Opportunities V16 Synchronized Decision Workbench State ($state — Sections 7, 8 & 35)
  opportunityWorkbenchMode = $state<OpportunityWorkbenchMode>('portfolio');
  activeOpportunityDockPanel = $state<OpportunityDockPanelId>('recovery-matrix');
  opportunityDockOpen = $state<boolean>(true);
  selectedOpportunityV16Id = $state<ID>('OPP-024');
  opportunityCategoryFilter = $state<'all' | OpportunityCategory>('all');
  opportunityStatusFilter = $state<'all' | OpportunityStatus>('all');
  opportunitySearchQuery = $state<string>('');
  opportunitySortBy = $state<'priority' | 'value' | 'effort'>('priority');
  selectedEconomicsMode = $state<'conservative' | 'base' | 'optimistic' | 'custom'>('base');
  customEconomicsInput = $state<EconomicsScenarioInput>({
    baselineViews: 100_000,
    hypotheticalLiftPct: 15,
    revenuePerThousandViews: 15,
    productionHours: 30,
    timeValuePerHour: 50,
    additionalCashExpenses: 80,
    currency: 'USD',
    horizonDays: 90,
  });
  frontierFocusMode = $state<boolean>(false);
  activeExtraOpportunityCouncilIds = $state<ID[]>([]);

  // Experiments V18 Synchronized Scientific Decision Workbench State ($state — Sections 7, 8 & 42)
  experimentWorkbenchMode = $state<ExperimentWorkbenchMode>('analysis');
  selectedExperimentV18Id = $state<ID>('EXP-018');
  selectedHypothesisV18Id = $state<ID>('HYP-024');
  experimentRegisterTab = $state<'experiments' | 'hypotheses'>('experiments');
  experimentSavedView = $state<ExperimentSavedViewId>('all');
  experimentLifecycleFilter = $state<'all' | ExperimentLifecycle>('all');
  experimentDesignFilter = $state<'all' | StudyDesign>('all');
  experimentOutcomeFilter = $state<'all' | ExperimentOutcome>('all');
  experimentSearchQuery = $state<string>('');
  experimentRegisterCollapsed = $state<boolean>(false);
  experimentFocusMode = $state<boolean>(false);
  experimentDockOpen = $state<boolean>(true);
  activeExperimentDockTab = $state<ExperimentDockTabId>('replication');
  samplePlannerInput = $state<ProportionSamplePlanInput>({
    baselineProbability: 0.054,
    mdeValue: 0.5,
    effectUnit: 'percentage-points',
    alpha: 0.05,
    plannedPower: 0.8,
    allocationRatio: 0.5,
  });
  showTimeSeriesTable = $state<boolean>(false);
  activeExtraExperimentCouncilIds = $state<ID[]>([]);

  // Learning V19 Synchronized Workbench State ($state — Sections 7, 8 & 35)
  learningWorkbenchMode = $state<LearningWorkbenchMode>('registry');
  selectedLearningV19Id = $state<ID>('lr-warm-doc-packaging');
  selectedLearningCandidateId = $state<ID>('LC-041');
  learningLeftRailTab = $state<'inbox' | 'explorer'>('inbox');
  learningInboxCollapsed = $state<boolean>(false);
  learningFocusMode = $state<boolean>(false);
  learningDockOpen = $state<boolean>(true);
  activeLearningDockTab = $state<LearningDockTabId>('contradictions');
  learningSavedFilterView = $state<LearningSavedFilterViewId>('all-authorized');
  learningCategoryFilter = $state<'all' | LearningCategory>('all');
  learningLifecycleFilter = $state<'all' | LearningLifecycle>('all');
  learningEvidenceFilter = $state<'all' | EvidenceAssessment>('all');
  learningFreshnessFilter = $state<'all' | ReviewFreshnessState>('all');
  learningSearchQuery = $state<string>('');
  selectedLearningIdsBatch = $state<ID[]>([]);
  selectedPlaybookRevisionId = $state<ID>('pb-003-v2');
  selectedContextPacketId = $state<ID>('KCP-024');
  selectedContradictionId = $state<ID>('CTR-LRN-02');
  selectedGraphRelationFilter = $state<'all' | KnowledgeRelation['kind']>('all');
  showKnowledgeGraphTable = $state<boolean>(false);
  transferTargetWorkspaceId = $state<string>('history-workspace');
  learningSimDomain = $state<string>('science-documentary');
  learningSimAudienceLevel = $state<string>('general-science');
  learningSimStage = $state<string>('script');
  learningSimObjective = $state<string>('explanation-clarity');
  learningSimConsumer = $state<string>('Script');
  retrievalQueryText = $state<string>('concrete example ratio explanation');
  retrievalExploratoryMode = $state<boolean>(false);
  retrievalMaxLessons = $state<number>(4);
  activeExtraLearningAdvisorIds = $state<ID[]>([]);

  inspectorTab = $state<AnalyzeInspectorTab>('ai-council');
  rightDrawerOpen = $state<boolean>(false);
  leftDrawerOpen = $state<boolean>(false);
  dockCollapsed = $state<boolean>(false);
  showIntelligenceLoopGuide = $state<boolean>(false);
  handoffModalOpen = $state<boolean>(false);

  enabledOverlays = $state<SemanticLayerKind[]>([...ALL_OVERLAY_LAYERS]);
  activeExtraSpecialistIds = $state<ID[]>([]);
  learningApplicabilityTestPlatform = $state<string>('YouTube');
  learningApplicabilityTestFormat = $state<ContentFormat>('long-form');

  notice = $state<{ tone: 'info' | 'success' | 'warning' | 'error'; text: string } | null>(null);
  undoStack = $state<AnalyzeDraftSnapshot[]>([]);
  redoStack = $state<AnalyzeDraftSnapshot[]>([]);
  private seq = 40;

  // Derived Scoped Publications & Active Publication
  activeWorkspace = $derived<AnalyzeWorkspaceInfo>(
    this.workspaces.find((w) => w.id === this.activeWorkspaceId) ?? this.workspaces[0],
  );

  scopedReleaseSummary = $derived(
    summarizeScopedReleaseEvidence({
      workspaceId: this.activeWorkspace.id,
      projectId: this.scopedProjectId,
      releaseRefs: this.scopedReleaseRefs,
    }),
  );

  workspacePublications = $derived(
    this.data.publications.filter((p) => {
      if (p.workspaceId !== this.activeWorkspace.id) return false;
      if (this.scopedSession && this.scopedProjectId && p.projectId !== this.scopedProjectId) {
        return false;
      }
      if (this.platformFilter !== 'all' && p.platform !== this.platformFilter) return false;
      if (this.formatFilter !== 'all' && p.contentFormat !== this.formatFilter) return false;
      return true;
    }),
  );

  activePublication = $derived(
    this.workspacePublications.find((p) => p.publicationId === this.selectedPublicationId) ??
      this.workspacePublications[0],
  );

  activePublicationAge = $derived(
    this.activePublication
      ? calculateContentAge(this.activePublication.publishedAt, this.referenceClock)
      : { valid: false, ageMs: 0, ageDays: 0 },
  );

  selectedMetricDefinition = $derived(
    resolveMetricDefinition(this.metricDefinitions, this.selectedMetricId) ??
      this.metricDefinitions[0],
  );

  // Derived KPI Cards for Active Publication (Overview Cockpit)
  kpiCards = $derived.by(() => {
    const pub = this.activePublication;
    if (!pub) return [];
    const kpiIds = [
      'views',
      'watch-time-hours',
      'impressions-ctr',
      'avg-view-duration',
      'avg-pct-viewed',
      'completion-rate',
      'subscribers-gained',
      'saves-shares',
      'estimated-revenue',
      'rights-strikes',
    ];

    const baselineValuesByMetric: Record<string, number | null> = {
      views: 4_290_000,
      'watch-time-hours': 1_144_000,
      'impressions-ctr': 5.8,
      'avg-view-duration': 432,
      'avg-pct-viewed': 40.6,
      'completion-rate': 41.5,
      'subscribers-gained': 34_500,
      'saves-shares': 259_400,
      'estimated-revenue': 18_400,
      'rights-strikes': 0,
    };

    return kpiIds.map((mId) => {
      const def = resolveMetricDefinition(this.metricDefinitions, mId)!;
      const pubObs = this.data.observations.filter(
        (o) =>
          o.workspaceId === pub.workspaceId &&
          o.publicationId === pub.publicationId &&
          o.metricDefinitionId === mId,
      );
      const agg = aggregateMetricObservations(pubObs, def);
      const primaryObs = pubObs[0];
      const currentVal = agg.status === 'ok' ? agg.value.value : null;
      const baseVal = pub.workspaceId === 'VAS' ? (baselineValuesByMetric[mId] ?? null) : null;
      const delta = calculateMetricDelta({
        currentValue: currentVal,
        baselineValue: baseVal,
        definition: def,
      });

      return {
        definition: def,
        observation: primaryObs,
        aggregation: agg,
        currentValue: currentVal,
        delta,
        goalTarget: primaryObs?.goalTarget,
        availability: primaryObs?.availability ?? 'unavailable',
      };
    });
  });

  activeMatchedBaseline = $derived.by(() => {
    const pub = this.activePublication;
    const viewsDef = resolveMetricDefinition(this.metricDefinitions, 'views')!;
    if (!pub) return undefined;
    return buildMatchedBaseline({
      id: `bl-live-${pub.publicationId}`,
      targetPublication: pub,
      candidatePublications: this.data.publications.filter(
        (p) => p.workspaceId === pub.workspaceId,
      ),
      observations: this.data.observations,
      metricDefinition: viewsDef,
      targetContentAgeDays: 28,
      referenceClockIso: this.referenceClock,
    });
  });

  activeTrendSeries = $derived(
    this.data.trendSeries.find((t) => t.publicationId === this.activePublication?.publicationId),
  );

  activeRetentionSeries = $derived(
    this.data.retentionSeries.find(
      (r) => r.publicationId === this.activePublication?.publicationId,
    ),
  );

  activeRetentionValidation = $derived(
    this.activeRetentionSeries && this.activePublication
      ? validateRetentionSeries(this.activeRetentionSeries, this.activePublication)
      : undefined,
  );

  activeRetentionDiffs = $derived(
    this.activeRetentionSeries
      ? calculateRetentionDifference(this.activeRetentionSeries)
      : undefined,
  );

  activeAlignment = $derived(
    this.activePublication
      ? resolvePublicationAlignment({
          publication: this.activePublication,
          alignments: this.data.alignments,
          requestedPublishedTimeMs:
            this.activeRetentionSeries?.points[this.selectedRetentionBinIndex]?.startMs,
        })
      : undefined,
  );

  activeTimeBindings = $derived.by(() => {
    if (!this.activePublication) return [];
    const resolved = resolveContentTimeBindings({
      publication: this.activePublication,
      series: this.activeRetentionSeries,
      alignment: this.activeAlignment?.alignment,
      bindings: this.data.timeBindings,
    });
    return resolved.filter((b) => this.enabledOverlays.includes(b.layerKind));
  });

  selectedBinBindings = $derived.by(() => {
    const pt = this.activeRetentionSeries?.points[this.selectedRetentionBinIndex];
    if (!pt) return [];
    return this.activeTimeBindings.filter((b) => b.startMs < pt.endMs && b.endMs > pt.startMs);
  });

  activeRetentionEvents = $derived(
    this.data.retentionEvents.filter(
      (e) => e.publicationId === this.activePublication?.publicationId,
    ),
  );

  // ============================================================================
  // CONTENT & RETENTION V15 PURE DERIVED SELECTORS (Section 25)
  // ============================================================================

  publicationSnapshots = $derived(
    this.data.v15Retention.snapshots.filter(
      (s) =>
        s.workspaceId === this.activeWorkspace.id &&
        s.publicationId === this.activePublication?.publicationId,
    ),
  );

  activeRetentionSnapshot = $derived(
    this.publicationSnapshots.find((s) => s.id === this.selectedSnapshotId) ??
      this.publicationSnapshots[0],
  );

  activeSnapshotSamples = $derived(
    this.activeRetentionSnapshot
      ? this.data.v15Retention.samples.filter(
          (smp) => smp.snapshotId === this.activeRetentionSnapshot!.id,
        )
      : [],
  );

  effectiveZoomRange = $derived<ContentTimeRange>({
    startMs: this.zoomRangeMs?.startMs ?? 0,
    endMs: this.zoomRangeMs?.endMs ?? this.activePublication?.durationMs ?? 999_000,
  });

  visibleSnapshotSamples = $derived(
    this.activeSnapshotSamples.filter(
      (s) =>
        s.range.endMs > this.effectiveZoomRange.startMs &&
        s.range.startMs < this.effectiveZoomRange.endMs,
    ),
  );

  publicationBaselineCurves = $derived(
    this.data.v15Retention.baselineCurves.filter(
      (b) =>
        b.workspaceId === this.activeWorkspace.id &&
        b.publicationId === this.activePublication?.publicationId,
    ),
  );

  activeRetentionBaselineCurve = $derived(
    this.publicationBaselineCurves.find((b) => b.id === this.selectedRetentionBaselineId) ??
      this.publicationBaselineCurves[0],
  );

  activeRetentionBaselineCheck = $derived(
    this.activeRetentionSnapshot && this.activePublication
      ? resolveMatchedBaseline({
          snapshot: this.activeRetentionSnapshot,
          publication: this.activePublication,
          baselines: this.data.v15Retention.baselineCurves,
          requestedBaselineId: this.activeRetentionBaselineCurve?.id,
        })
      : undefined,
  );

  activeRevisionBinding = $derived(
    this.data.v15Retention.revisionBindings.find(
      (b) =>
        b.workspaceId === this.activeWorkspace.id &&
        b.publicationId === this.activePublication?.publicationId,
    ),
  );

  activeRevisionBindingValidation = $derived(
    this.activePublication
      ? validatePublishedRevision({
          binding: this.activeRevisionBinding,
          publication: this.activePublication,
          expectedWorkspaceId: this.activeWorkspace.id,
        })
      : undefined,
  );

  activeV15SemanticTracks = $derived.by(() => {
    if (!this.activePublication) return [];
    const all = resolveSemanticBindings({
      publication: this.activePublication,
      binding: this.activeRevisionBinding,
      timeBindings: this.data.timeBindings,
      nominalBinDurationMs: this.activeRetentionSnapshot?.nominalBinDurationMs ?? 25_000,
    });
    return all.filter((t) => this.enabledOverlays.includes(t.layerKind));
  });

  activeCriticalSegments = $derived.by(() => {
    if (!this.activePublication) return [];
    const segs = this.data.v15Retention.criticalSegments.filter(
      (s) => s.publicationId === this.activePublication!.publicationId,
    );
    const snap = this.activeRetentionSnapshot;
    const base =
      this.activeRetentionBaselineCheck?.status === 'ok'
        ? this.activeRetentionBaselineCheck.value
        : undefined;

    return segs.map((seg) => {
      if (!snap) {
        return { ...seg, observedPct: null, baselinePct: null, deltaPp: null };
      }
      const comp = buildRetentionComparisonForRange({
        id: `cms-comp-${seg.id}`,
        snapshot: snap,
        samples: this.activeSnapshotSamples,
        baseline: base,
        range: seg.range,
        focusMs: Math.round((seg.range.startMs + seg.range.endMs) / 2),
        alignmentMode: 'absolute-time',
      });
      return {
        ...seg,
        observedPct: comp.observedAtFocus,
        baselinePct: comp.baselineAtFocus,
        deltaPp: comp.pointwiseDeviation,
      };
    });
  });

  alignedRetentionSeries = $derived(
    this.activeRetentionSnapshot
      ? alignRetentionSeries({
          snapshot: this.activeRetentionSnapshot,
          samples: this.activeSnapshotSamples,
          baseline:
            this.activeRetentionBaselineCheck?.status === 'ok'
              ? this.activeRetentionBaselineCheck.value
              : this.activeRetentionBaselineCurve,
          mode: this.temporalAlignmentMode,
          segments: this.activeCriticalSegments,
        })
      : undefined,
  );

  publicationV15Events = $derived(
    this.data.v15Retention.events.filter(
      (ev) =>
        ev.workspaceId === this.activeWorkspace.id &&
        ev.publicationId === this.activePublication?.publicationId,
    ),
  );

  filteredV15Events = $derived.by(() => {
    const q = this.eventSearchQuery.trim().toLowerCase();
    return this.publicationV15Events.filter((ev) => {
      if (this.eventSeverityFilter !== 'all' && ev.severity !== this.eventSeverityFilter) {
        return false;
      }
      if (this.eventReviewFilter === 'reviewed' && ev.reviewStatus !== 'reviewed') {
        return false;
      }
      if (
        this.eventReviewFilter === 'unreviewed' &&
        (ev.reviewStatus === 'reviewed' || ev.reviewStatus === 'dismissed')
      ) {
        return false;
      }
      if (
        q &&
        !ev.id.toLowerCase().includes(q) &&
        !ev.title.toLowerCase().includes(q) &&
        !ev.kind.toLowerCase().includes(q) &&
        !ev.relatedSegmentLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  });

  selectedV15Event = $derived(
    this.publicationV15Events.find((ev) => ev.id === this.selectedRetentionEventId) ??
      this.publicationV15Events[0],
  );

  selectedRangeComparison = $derived(
    this.activeRetentionSnapshot
      ? buildRetentionComparisonForRange({
          id: `comp-${this.activeRetentionSnapshot.id}-${this.retentionCursorMs}`,
          snapshot: this.activeRetentionSnapshot,
          samples: this.activeSnapshotSamples,
          baseline: this.activeRetentionBaselineCurve,
          range: this.selectedRangeMs,
          focusMs: this.retentionCursorMs,
          alignmentMode: this.temporalAlignmentMode,
        })
      : undefined,
  );

  activeEventDiagnosticEvidence = $derived(
    this.selectedV15Event
      ? validateDiagnosticEvidence(
          this.data.v15Retention.diagnosticEvidence,
          this.selectedV15Event.id,
        )
      : { supporting: [], challenging: [], contextual: [] },
  );

  activeEventHypothesesEval = $derived(
    this.selectedV15Event
      ? evaluateFrictionHypotheses(
          this.data.v15Retention.frictionHypotheses,
          this.selectedV15Event.id,
        )
      : {
          scopedHypotheses: [],
          hasCompetingExplanations: false,
          hasContradictorySignals: false,
          anyClaimsCausalityError: false,
        },
  );

  activeFrictionFingerprint = $derived(
    this.selectedV15Event
      ? buildFrictionFingerprint({
          id: `ff-${this.selectedV15Event.id}`,
          event: this.selectedV15Event,
          hypotheses: this.data.v15Retention.frictionHypotheses,
          evidence: this.data.v15Retention.diagnosticEvidence,
          unmeasuredDimensions: {
            cognitive: '',
            narrative: '',
            expectation: '',
            visual: '',
            audio: '',
            structural: '',
            payoff: '',
            playback: 'Client player rebuffering, CDN stall, and bitrate QoE telemetry unavailable',
            external: '',
          },
          heuristicIndexByDimension:
            this.selectedV15Event.id === 'RET-018'
              ? {
                  cognitive: 0.78,
                  structural: 0.64,
                  visual: 0.42,
                  external: 0.56,
                }
              : undefined,
        })
      : undefined,
  );

  activeEvidenceQuality = $derived(
    evaluateEvidenceQualityDimensions({
      snapshot: this.activeRetentionSnapshot,
      comparison: this.selectedRangeComparison,
      bindingState: this.activeRevisionBindingValidation?.effectiveState ?? 'unmapped',
      evidence: this.selectedV15Event
        ? this.data.v15Retention.diagnosticEvidence.filter(
            (e) => e.eventId === this.selectedV15Event!.id,
          )
        : [],
      hypotheses: this.activeEventHypothesesEval.scopedHypotheses,
      event: this.selectedV15Event,
    }),
  );

  activeV15RetentionFinding = $derived(
    this.data.v15Retention.retentionFindings.find(
      (f) =>
        f.workspaceId === this.activeWorkspace.id &&
        f.publicationId === this.activePublication?.publicationId,
    ),
  );

  activeDiagnosticDiff = $derived.by(() => {
    const curr = this.activeV15RetentionFinding;
    if (!curr || !curr.previousRevisionId) return undefined;
    const prev = this.data.v15Retention.historicalFindingRevisions.find(
      (h) => h.id === curr.id && h.revisionId === curr.previousRevisionId,
    );
    if (!prev) return undefined;
    return {
      older: prev,
      newer: curr,
      diff: compareDiagnosticRevisions(prev, curr),
    };
  });

  activePredictionAssessments = $derived(
    this.data.v15Retention.predictionAssessments.filter(
      (p) =>
        p.workspaceId === this.activeWorkspace.id &&
        p.publicationId === this.activePublication?.publicationId,
    ),
  );

  activeLossBudget = $derived(
    this.activeRetentionSnapshot
      ? calculateNegativeGapArea({
          snapshot: this.activeRetentionSnapshot,
          samples: this.activeSnapshotSamples,
          baseline: this.activeRetentionBaselineCurve,
          candidateRanges: this.publicationV15Events.map((e) => e.range),
        })
      : undefined,
  );

  activeCurveFingerprint = $derived(
    this.activeRetentionSnapshot
      ? computeRetentionCurveFingerprint(this.activeRetentionSnapshot, this.activeSnapshotSamples)
      : undefined,
  );

  activeCohortCurves = $derived(
    this.data.v15Retention.cohortCurves.filter(
      (c) =>
        c.workspaceId === this.activeWorkspace.id &&
        c.publicationId === this.activePublication?.publicationId,
    ),
  );

  activeCohortDivergence = $derived(
    this.activeRetentionSnapshot
      ? evaluateCohortDivergence(this.activeCohortCurves, this.activeRetentionSnapshot)
      : undefined,
  );

  activeRetentionIntegrityIssues = $derived(
    monitorRetentionDataIntegrity({
      workspaceId: this.activeWorkspace.id,
      publication: this.activePublication,
      snapshot: this.activeRetentionSnapshot,
      samples: this.activeSnapshotSamples,
      binding: this.activeRevisionBinding,
      baseline: this.activeRetentionBaselineCurve,
      cohorts: this.activeCohortCurves,
    }),
  );

  activeRetentionBookmarks = $derived(
    this.data.v15Retention.bookmarks.filter(
      (b) =>
        b.workspaceId === this.activeWorkspace.id &&
        b.publicationId === this.activePublication?.publicationId,
    ),
  );

  activeRetentionSession = $derived(
    this.data.v15Retention.sessions.find(
      (s) =>
        s.workspaceId === this.activeWorkspace.id &&
        s.publicationId === this.activePublication?.publicationId,
    ),
  );

  activeRetentionCouncil = $derived(
    this.retentionCouncilProfiles.filter(
      (c) => c.mvpDefault || this.activeExtraRetentionCouncilIds.includes(c.id),
    ),
  );

  workspaceDataQualityFindings = $derived(
    identifyDataQualityFindings({
      workspaceId: this.activeWorkspace.id,
      publications: this.data.publications,
      observations: this.data.observations,
      definitions: this.metricDefinitions,
      alignments: this.data.alignments,
    }),
  );

  workspaceSignals = $derived(
    this.data.signals.filter((s) => s.workspaceId === this.activeWorkspace.id),
  );

  workspaceFindings = $derived(
    this.data.findings.filter((f) => f.workspaceId === this.activeWorkspace.id),
  );

  selectedFinding = $derived(
    this.workspaceFindings.find((f) => f.id === this.selectedFindingId) ??
      this.workspaceFindings[0],
  );

  selectedPassport = $derived(
    this.data.passports.find(
      (p) =>
        p.id === (this.selectedFinding?.evidencePassportId ?? '') ||
        p.workspaceId === this.activeWorkspace.id,
    ),
  );

  workspaceConfounders = $derived(
    this.data.confounders.filter((c) => c.workspaceId === this.activeWorkspace.id),
  );

  activeContentDna = $derived(
    this.data.contentDna.find((d) => d.publicationId === this.activePublication?.publicationId),
  );

  activeLineage = $derived(
    this.data.lineageChains.find((l) => l.publicationId === this.activePublication?.publicationId),
  );

  // Audience View Derivations
  activeAudienceSegments = $derived(
    this.data.audienceSegments.filter((s) => s.workspaceId === this.activeWorkspace.id),
  );

  activeCommentThemes = $derived(
    this.data.commentThemes.filter((t) => t.workspaceId === this.activeWorkspace.id),
  );

  activeJourneys = $derived(
    this.data.journeys.filter((j) => j.workspaceId === this.activeWorkspace.id),
  );

  // Opportunities & Outlier Derivations
  publicationOutlierEvaluations = $derived.by(() => {
    const baseline = this.data.baselines.find((b) => b.workspaceId === this.activeWorkspace.id);
    const pubs = this.data.publications.filter((p) => p.workspaceId === this.activeWorkspace.id);
    if (!baseline) return [];

    return pubs.map((pub) => {
      const age = calculateContentAge(pub.publishedAt, this.referenceClock);
      const viewsObs = this.data.observations.find(
        (o) =>
          o.publicationId === pub.publicationId &&
          o.metricDefinitionId === 'views' &&
          o.availability === 'available',
      );
      const outlier = calculateOutlierRatio({
        targetObservation: viewsObs,
        baseline,
        targetPublicationAgeDays: age.ageDays,
      });
      return { publication: pub, ageDays: age.ageDays, observation: viewsObs, outlier };
    });
  });

  workspaceOpportunities = $derived(
    this.data.opportunities.filter((o) => o.workspaceId === this.activeWorkspace.id),
  );

  workspaceCompetitors = $derived(
    this.data.competitors.filter((c) => c.workspaceId === this.activeWorkspace.id),
  );

  // Experiments View Derivations
  workspaceExperiments = $derived(
    this.data.experiments.filter((e) => e.workspaceId === this.activeWorkspace.id),
  );

  selectedExperiment = $derived(
    this.workspaceExperiments.find((e) => e.id === this.selectedExperimentId) ??
      this.workspaceExperiments[0],
  );

  selectedExperimentPreflight = $derived(
    this.selectedExperiment ? validateExperimentDesign(this.selectedExperiment) : undefined,
  );

  selectedExperimentEffect = $derived(
    this.selectedExperiment ? calculateSupportedEffectEstimate(this.selectedExperiment) : undefined,
  );

  selectedExperimentValidity = $derived(
    this.selectedExperiment ? evaluateExperimentValidity(this.selectedExperiment) : undefined,
  );

  // Learning View Derivations
  workspaceLearningRecords = $derived(
    this.data.learningRecords.filter((l) => l.workspaceId === this.activeWorkspace.id),
  );

  selectedLearningRecord = $derived(
    this.workspaceLearningRecords.find((l) => l.id === this.selectedLearningId) ??
      this.workspaceLearningRecords[0],
  );

  selectedLearningDrift = $derived.by(() => {
    if (!this.selectedLearningRecord) return undefined;
    const activeVersions: Record<ID, string> = {};
    for (const m of this.metricDefinitions) activeVersions[m.id] = m.version;
    return detectLearningDrift({
      record: this.selectedLearningRecord,
      activeMetricVersionById: activeVersions,
      staleEvidenceIds: [],
      referenceClockIso: this.referenceClock,
    });
  });

  selectedLearningApplicability = $derived(
    this.selectedLearningRecord
      ? resolveLearningApplicability(this.selectedLearningRecord, {
          workspaceId: this.activeWorkspace.id,
          platform: this.learningApplicabilityTestPlatform,
          contentFormat: this.learningApplicabilityTestFormat,
        })
      : undefined,
  );

  workspacePlaybooks = $derived(
    this.data.playbooks.filter((p) => p.workspaceId === this.activeWorkspace.id),
  );

  workspaceApplications = $derived(
    this.data.learningApplications.filter((a) => a.workspaceId === this.activeWorkspace.id),
  );

  workspaceProposals = $derived(
    this.data.actionProposals.filter((ap) => ap.workspaceId === this.activeWorkspace.id),
  );

  selectedProposal = $derived(
    this.workspaceProposals.find((ap) => ap.id === this.selectedProposalId) ??
      this.workspaceProposals[0],
  );

  selectedProposalValidation = $derived(
    this.selectedProposal
      ? validateActionHandoff(this.selectedProposal, this.activeWorkspace.id)
      : undefined,
  );

  // ============================================================================
  // AUDIENCE V17 DERIVED INTELLIGENCE SELECTORS (Sections 10–21 & 24)
  // ============================================================================

  workspaceAudienceScopes = $derived(
    this.data.v17Audience.populationScopes.filter((s) => s.workspaceId === this.activeWorkspace.id),
  );

  workspaceAudienceSnapshots = $derived(
    this.data.v17Audience.snapshots.filter((s) => s.workspaceId === this.activeWorkspace.id),
  );

  activeAudienceSnapshot = $derived(
    this.workspaceAudienceSnapshots.find((s) => s.id === this.selectedAudienceSnapshotId) ??
      this.workspaceAudienceSnapshots[0],
  );

  comparisonAudienceSnapshot = $derived(
    this.workspaceAudienceSnapshots.find((s) => s.id === this.comparisonAudienceSnapshotId) ??
      this.workspaceAudienceSnapshots[1] ??
      this.workspaceAudienceSnapshots[0],
  );

  activePopulationScope = $derived(
    this.workspaceAudienceScopes.find(
      (s) => s.id === this.activeAudienceSnapshot?.populationScopeRef,
    ) ?? this.workspaceAudienceScopes[0],
  );

  workspaceV17Segments = $derived(
    this.data.v17Audience.segments.filter((s) => {
      if (s.workspaceId !== this.activeWorkspace.id) return false;
      // Hide deprecated historical v1 definition row from active cohort pickers unless inspecting legacy snapshot
      if (
        s.definitionVersion === 'yt-reg-v1' &&
        this.activeAudienceSnapshot?.id !== 'asnap-vas-legacy-v1'
      ) {
        return false;
      }
      return true;
    }),
  );

  selectedV17Segment = $derived(
    this.workspaceV17Segments.find((s) => s.id === this.selectedAudienceSegmentId) ??
      this.workspaceV17Segments[0],
  );

  activeSnapshotCountObservations = $derived(
    this.data.v17Audience.countObservations.filter(
      (o) =>
        o.workspaceId === this.activeWorkspace.id &&
        o.snapshotRef.entityId === this.activeAudienceSnapshot?.id,
    ),
  );

  comparisonSnapshotCountObservations = $derived(
    this.data.v17Audience.countObservations.filter(
      (o) =>
        o.workspaceId === this.activeWorkspace.id &&
        o.snapshotRef.entityId === this.comparisonAudienceSnapshot?.id,
    ),
  );

  exclusivePartitionSegments = $derived(
    this.workspaceV17Segments.filter(
      (s) =>
        s.overlapState === 'exclusive-within-partition' &&
        s.partitionGroupId === 'part-yt-regularity-100k',
    ),
  );

  exclusivePartitionEvaluation = $derived(
    validatePartitionIntegrity({
      segments: this.exclusivePartitionSegments,
      observations: this.activeSnapshotCountObservations,
      expectedPartitionGroupId: 'part-yt-regularity-100k',
    }),
  );

  partitionSegmentCards = $derived(
    this.exclusivePartitionSegments.map((segment) => {
      const obs = this.activeSnapshotCountObservations.find(
        (o) => o.segmentRef?.segmentId === segment.id,
      );
      const share = obs ? calculatePopulationShare(obs) : undefined;
      return {
        segment,
        observation: obs,
        share,
      };
    }),
  );

  overlappingSegmentCards = $derived(
    this.workspaceV17Segments
      .filter((s) => s.partitionGroupId !== 'part-yt-regularity-100k')
      .map((segment) => {
        const obs = this.data.v17Audience.countObservations.find(
          (o) =>
            o.workspaceId === this.activeWorkspace.id &&
            o.segmentRef?.segmentId === segment.id &&
            (o.snapshotRef.entityId === this.activeAudienceSnapshot?.id ||
              segment.kind === 'evidence-derived' ||
              segment.id === 'seg-priv-micro-arctic'),
        );
        const suppression = obs
          ? applySuppressionPolicy(obs)
          : { suppressed: false, displayCount: null };
        const share = obs ? calculatePopulationShare(obs) : undefined;
        return {
          segment,
          observation: obs,
          suppression,
          share,
        };
      }),
  );

  compositionDynamicsComparison = $derived(
    this.activeAudienceSnapshot && this.comparisonAudienceSnapshot
      ? compareAudienceSnapshots({
          baselineSnapshot: this.comparisonAudienceSnapshot,
          comparisonSnapshot: this.activeAudienceSnapshot,
          baselineObservations: this.comparisonSnapshotCountObservations,
          comparisonObservations: this.activeSnapshotCountObservations,
          segments: this.data.v17Audience.segments.filter(
            (s) => s.workspaceId === this.activeWorkspace.id,
          ),
        })
      : undefined,
  );

  workspaceV17FeedbackAll = $derived(
    this.data.v17Audience.feedbackItems.filter(
      (fb) => validateFeedbackReference(fb, this.activeWorkspace.id).visibleInUi,
    ),
  );

  deduplicatedV17FeedbackMeta = $derived(
    deduplicateFeedbackReferences(this.workspaceV17FeedbackAll),
  );

  filteredV17Feedback = $derived.by(() => {
    const q = this.voiceSearchQuery.trim().toLowerCase();
    return this.deduplicatedV17FeedbackMeta.deduplicated
      .filter((fb) => {
        if (this.voiceLanguageFilter === 'en' && fb.language !== 'en') return false;
        if (
          this.voiceLanguageFilter === 'ar' &&
          fb.language !== 'ar-MSA' &&
          fb.language !== 'ar-IQ'
        ) {
          return false;
        }
        if (this.voiceLanguageFilter === 'code-switched' && fb.language !== 'ar-en-mixed') {
          return false;
        }
        if (
          q &&
          !fb.redactedExcerpt.toLowerCase().includes(q) &&
          !fb.languageLabel.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .map((fb) => {
        const classification = resolveReviewedClassification(
          this.data.v17Audience.classifications,
          fb.id,
        );
        const translation = this.data.v17Audience.translations.find((t) => t.feedbackId === fb.id);
        return {
          feedback: fb,
          classification,
          translation,
        };
      });
  });

  activeVoiceThemesWithPrevalence = $derived(
    this.data.v17Audience.voiceThemes
      .filter((vt) => vt.workspaceId === this.activeWorkspace.id)
      .map((theme) => ({
        theme,
        prevalence: calculateThemePrevalence({
          matchingFeedbackCount: theme.matchingFeedbackCount,
          eligibleSampledComments: theme.eligibleSampledComments,
        }),
      })),
  );

  selectedVoiceThemeEntry = $derived(
    this.activeVoiceThemesWithPrevalence.find((e) => e.theme.id === this.selectedVoiceThemeId) ??
      this.activeVoiceThemesWithPrevalence[0],
  );

  workspaceRecurringQuestions = $derived(
    this.data.v17Audience.recurringQuestions.filter(
      (rq) => rq.workspaceId === this.activeWorkspace.id,
    ),
  );

  activeNeedSignalsWithSummary = $derived(
    this.data.v17Audience.needSignals
      .filter((n) => n.workspaceId === this.activeWorkspace.id)
      .map((need) => ({
        need,
        summary: buildNeedsEvidenceSummary(need),
      })),
  );

  selectedAudienceNeedEntry = $derived(
    this.activeNeedSignalsWithSummary.find((e) => e.need.id === this.selectedAudienceNeedId) ??
      this.activeNeedSignalsWithSummary[0],
  );

  activeRelationshipPoints = $derived(
    this.data.v17Audience.relationshipMapPoints.filter(
      (p) => p.workspaceId === this.activeWorkspace.id,
    ),
  );

  activeRelationshipObservations = $derived(
    this.data.v17Audience.relationshipObservations.filter(
      (o) => o.workspaceId === this.activeWorkspace.id,
    ),
  );

  activeAffinityMatrix = $derived(
    buildAffinityMatrix({
      topics: this.affinityTopics,
      formats: this.affinityFormats,
      measurements: this.data.v17Audience.affinityInputs.filter(
        (m) => m.workspaceId === this.activeWorkspace.id,
      ),
      segmentId: this.selectedAudienceSegmentId,
    }),
  );

  comparisonAffinityMatrix = $derived(
    buildAffinityMatrix({
      topics: this.affinityTopics,
      formats: this.affinityFormats,
      measurements: this.data.v17Audience.affinityInputs.filter(
        (m) => m.workspaceId === this.activeWorkspace.id,
      ),
      segmentId: this.comparisonAffinitySegmentId,
    }),
  );

  selectedAffinityCell = $derived.by(() => {
    const row =
      this.activeAffinityMatrix.find((r) => r.topicId === this.selectedAffinityTopicId) ??
      this.activeAffinityMatrix[0];
    const cell =
      row?.cells.find((c) => c.formatId === this.selectedAffinityFormatId) ?? row?.cells[0];
    return row && cell ? { topicLabel: row.topicLabel, topicId: row.topicId, ...cell } : undefined;
  });

  selectedAffinityDivergence = $derived.by(() => {
    const currCell = this.selectedAffinityCell;
    const compRow = this.comparisonAffinityMatrix.find(
      (r) => r.topicId === this.selectedAffinityTopicId,
    );
    const compCell = compRow?.cells.find((c) => c.formatId === this.selectedAffinityFormatId);
    if (!currCell || !compCell) return undefined;
    return {
      comparisonCell: compCell,
      divergence: compareAffinityResults(currCell.result, compCell.result),
    };
  });

  activeAlignmentEvaluations = $derived(
    evaluateTargetAlignment(
      this.data.v17Audience.alignmentAssessments.filter(
        (a) => a.workspaceId === this.activeWorkspace.id,
      ),
    ),
  );

  activeExpectationLedger = $derived(
    this.data.v17Audience.expectationLedger.filter(
      (e) => e.workspaceId === this.activeWorkspace.id,
    ),
  );

  activeContradictionsWithChecks = $derived(
    this.data.v17Audience.contradictions
      .filter((c) => c.workspaceId === this.activeWorkspace.id)
      .map((contradiction) => ({
        contradiction,
        check: resolveContradictorySignals(contradiction),
      })),
  );

  activeAudienceDriftEvents = $derived(
    this.data.v17Audience.driftEvents.filter((d) => d.workspaceId === this.activeWorkspace.id),
  );

  activeAudienceBlindSpots = $derived(
    detectAudienceBlindSpots(this.data.v17Audience.blindSpots, this.activeWorkspace.id),
  );

  silentAudienceCoverage = $derived(
    this.activeWorkspace.id === 'VAS'
      ? evaluateSampleCoverage({
          sampledFeedbackCount: 420,
          distinctCommentersCount: 368,
          totalViewerPopulation: 100_000,
          sameScopeAndWindow: true,
        })
      : evaluateSampleCoverage({
          sampledFeedbackCount: null,
          distinctCommentersCount: null,
          totalViewerPopulation: null,
          sameScopeAndWindow: false,
        }),
  );

  activeTrustItems = $derived(
    this.data.v17Audience.trustItems.filter((t) => t.workspaceId === this.activeWorkspace.id),
  );

  workspaceAudienceFindings = $derived(
    this.data.v17Audience.findings.filter((f) => f.workspaceId === this.activeWorkspace.id),
  );

  selectedAudienceFinding = $derived(
    this.workspaceAudienceFindings.find((f) => f.id === this.selectedAudienceFindingId) ??
      this.workspaceAudienceFindings[0],
  );

  workspaceAudienceHandoffs = $derived(
    this.data.v17Audience.handoffProposals.filter(
      (hp) => hp.workspaceId === this.activeWorkspace.id,
    ),
  );

  audienceCandidateSkills = $derived(
    this.skillPassports.filter(
      (sp) =>
        this.audienceCandidateSkillIds.includes(sp.requestedId) ||
        this.audienceCandidateSkillIds.includes(sp.registryId),
    ),
  );

  activeAudienceCouncil = $derived(
    this.audienceCouncilProfiles.filter(
      (sp) => sp.mvpDefault || this.activeExtraAudienceCouncilIds.includes(sp.id),
    ),
  );

  // ============================================================================
  // OPPORTUNITIES V16 DERIVED INTELLIGENCE SELECTORS (Sections 10–35)
  // ============================================================================

  workspaceV16Opportunities = $derived(
    this.data.v16Opportunities.opportunities.filter(
      (o) => o.workspaceId === this.activeWorkspace.id,
    ),
  );

  activeV16Policy = $derived(
    this.data.v16Opportunities.priorityPolicies.find(
      (p) => p.workspaceId === this.activeWorkspace.id,
    ) ?? this.data.v16Opportunities.priorityPolicies[0],
  );

  evaluatedV16Portfolio = $derived.by(() => {
    const policy = this.activeV16Policy;
    const gates = this.data.v16Opportunities.hardGates.filter(
      (g) => g.workspaceId === this.activeWorkspace.id,
    );
    const evAssessments = this.data.v16Opportunities.evidenceAssessments.filter(
      (ea) => ea.workspaceId === this.activeWorkspace.id,
    );

    return this.workspaceV16Opportunities.map((opportunity) => {
      const valueEstimate =
        this.data.v16Opportunities.valueEstimates.find(
          (v) => v.opportunityRef.entityId === opportunity.id,
        ) ?? null;
      const feasibility =
        this.data.v16Opportunities.feasibilityAssessments.find(
          (f) => f.opportunityRef.entityId === opportunity.id,
        ) ?? null;
      const priorityAssessment =
        this.data.v16Opportunities.priorityAssessments.find(
          (pa) => pa.opportunityRef.entityId === opportunity.id,
        ) ?? null;
      const readinessRaw =
        this.data.v16Opportunities.validationReadiness.find(
          (vr) => vr.opportunityRef.entityId === opportunity.id,
        ) ?? null;

      const evidenceSummary = evaluateEvidenceAdequacy(opportunity.id, evAssessments);

      const eligibilityByAction = {
        investigate: evaluateActionEligibility({ opportunity, gates, action: 'investigate' }),
        prioritize: evaluateActionEligibility({ opportunity, gates, action: 'prioritize' }),
        'approve-for-validation': evaluateActionEligibility({
          opportunity,
          gates,
          action: 'approve-for-validation',
        }),
        'approve-for-development': evaluateActionEligibility({
          opportunity,
          gates,
          action: 'approve-for-development',
        }),
      };

      const priority: PriorityResult =
        policy && priorityAssessment
          ? calculatePriorityScore({
              policy,
              assessments: priorityAssessment.assessments,
              isActionBlocked: !eligibilityByAction.prioritize.eligible,
              blockingReasons: eligibilityByAction.prioritize.blockingReasons,
            })
          : { status: 'incomplete', reasons: ['No priority assessment recorded.'] };

      const readinessEval = readinessRaw ? evaluateValidationReadiness(readinessRaw) : null;

      return {
        opportunity,
        valueEstimate,
        feasibility,
        evidenceSummary,
        eligibilityByAction,
        priority,
        readinessRaw,
        readinessEval,
      };
    });
  });

  filteredSortedV16Portfolio = $derived.by(() => {
    const q = this.opportunitySearchQuery.trim().toLowerCase();
    const filtered = this.evaluatedV16Portfolio.filter((row) => {
      if (
        this.opportunityCategoryFilter !== 'all' &&
        row.opportunity.category !== this.opportunityCategoryFilter
      ) {
        return false;
      }
      if (
        this.opportunityStatusFilter !== 'all' &&
        row.opportunity.status !== this.opportunityStatusFilter
      ) {
        return false;
      }
      if (
        q &&
        !row.opportunity.id.toLowerCase().includes(q) &&
        !row.opportunity.title.toLowerCase().includes(q) &&
        !row.opportunity.strategicObjectiveLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (this.opportunitySortBy === 'effort') {
        return (
          (a.feasibility?.estimatedEffortHours ?? 9999) -
          (b.feasibility?.estimatedEffortHours ?? 9999)
        );
      }
      if (this.opportunitySortBy === 'value') {
        return (
          (b.valueEstimate?.baseScenarioValue ?? -999999) -
          (a.valueEstimate?.baseScenarioValue ?? -999999)
        );
      }
      const scoreA = a.priority.status === 'rankable' ? a.priority.score : -1;
      const scoreB = b.priority.status === 'rankable' ? b.priority.score : -1;
      return scoreB - scoreA;
    });
  });

  selectedV16Row = $derived(
    this.evaluatedV16Portfolio.find((r) => r.opportunity.id === this.selectedOpportunityV16Id) ??
      this.evaluatedV16Portfolio[0],
  );

  v16RankingSummary = $derived(
    rankEligibleOpportunities(
      this.evaluatedV16Portfolio.map((r) => ({
        opportunityId: r.opportunity.id,
        priority: r.priority,
      })),
    ),
  );

  shortlistedV16Rows = $derived(
    this.evaluatedV16Portfolio.filter((r) => Boolean(r.opportunity.shortlisted)),
  );

  portfolioCapacityEval = $derived(
    evaluatePortfolioCapacity({
      shortlistedIds: this.shortlistedV16Rows.map((r) => r.opportunity.id),
      feasibilityAssessments: this.data.v16Opportunities.feasibilityAssessments.filter(
        (f) => f.workspaceId === this.activeWorkspace.id,
      ),
      availableRunwayHours: this.activeWorkspace.id === 'VAS' ? 28 : 20,
    }),
  );

  portfolioOverlapEval = $derived(
    detectBenefitOverlap({
      shortlistedOpportunities: this.shortlistedV16Rows.map((r) => r.opportunity),
      feasibilityAssessments: this.data.v16Opportunities.feasibilityAssessments.filter(
        (f) => f.workspaceId === this.activeWorkspace.id,
      ),
      valueEstimates: this.data.v16Opportunities.valueEstimates.filter(
        (v) => v.workspaceId === this.activeWorkspace.id,
      ),
    }),
  );

  duplicateV16Findings = $derived(detectDuplicateCandidates(this.workspaceV16Opportunities));

  paretoFrontierEval = $derived.by(() => {
    const expectedUnitKey = this.activeWorkspace.id === 'VAS' ? 'USD::90d' : 'watch-hours::90d';
    const points = this.evaluatedV16Portfolio.map((r) => ({
      opportunityId: r.opportunity.id,
      effortOrCost: r.feasibility?.estimatedEffortHours ?? null,
      valueMetric: r.valueEstimate?.baseScenarioValue ?? null,
      unitKey: r.valueEstimate
        ? `${r.valueEstimate.unit}::${r.valueEstimate.horizonDays}d`
        : 'missing',
      eligible: r.eligibilityByAction.prioritize.eligible,
    }));
    return calculateParetoFrontier(points, expectedUnitKey);
  });

  classifiedRecoveryCandidates = $derived(
    this.data.v16Opportunities.recoveryCandidates
      .filter((rc) => rc.workspaceId === this.activeWorkspace.id)
      .map((candidate) => ({
        candidate,
        classification: classifyRecoveryCandidate(candidate),
      })),
  );

  selectedOpportunitySignals = $derived(
    this.selectedV16Row
      ? resolveOpportunitySignals(
          this.selectedV16Row.opportunity,
          this.data.v16Opportunities.signals,
        )
      : [],
  );

  selectedOpportunityEvidenceItems = $derived(
    this.data.v16Opportunities.evidenceAssessments.filter(
      (ea) => ea.opportunityRef.entityId === this.selectedV16Row?.opportunity.id,
    ),
  );

  selectedOpportunityContradiction = $derived(
    this.selectedV16Row
      ? detectEvidenceContradictions(
          this.selectedV16Row.opportunity.id,
          this.data.v16Opportunities.evidenceAssessments,
        )
      : null,
  );

  selectedOpportunityGates = $derived(
    this.data.v16Opportunities.hardGates.filter(
      (g) => g.opportunityRef.entityId === this.selectedV16Row?.opportunity.id,
    ),
  );

  selectedOpportunityActiveScenarioInput = $derived.by(() => {
    if (this.selectedEconomicsMode === 'custom') {
      return this.customEconomicsInput;
    }
    const oppId = this.selectedV16Row?.opportunity.id;
    const match =
      this.data.v16Opportunities.economicsScenarios.find(
        (s) => s.opportunityRef.entityId === oppId && s.mode === this.selectedEconomicsMode,
      ) ??
      this.data.v16Opportunities.economicsScenarios.find(
        (s) => s.opportunityRef.entityId === oppId,
      );
    return match?.input ?? this.customEconomicsInput;
  });

  selectedOpportunityEconomicsResult = $derived(
    calculateEconomicsScenario(this.selectedOpportunityActiveScenarioInput),
  );

  selectedOpportunitySensitivityGrid = $derived(
    calculateSensitivityGrid(
      this.selectedOpportunityActiveScenarioInput,
      [5, 15, 25, 35],
      [0.5, 1.0, 1.5],
    ),
  );

  selectedOpportunityVoI = $derived.by(() => {
    const raw =
      this.data.v16Opportunities.voiInputs.find(
        (v) => v.opportunityId === this.selectedV16Row?.opportunity.id,
      ) ?? this.data.v16Opportunities.voiInputs[0];
    return raw ? { input: raw, eval: evaluateValueOfInformation(raw) } : null;
  });

  selectedOpportunityValidationProposal = $derived(
    this.data.v16Opportunities.validationProposals.find(
      (vp) => vp.opportunityRef.entityId === this.selectedV16Row?.opportunity.id,
    ) ?? null,
  );

  selectedOpportunityValidationResultEval = $derived.by(() => {
    const opp = this.selectedV16Row?.opportunity;
    if (!opp?.validationResultRef) return null;
    const res = this.data.v16Opportunities.validationResults.find(
      (vr) => vr.id === opp.validationResultRef?.entityId,
    );
    if (!res) return null;
    return {
      result: res,
      interpretation: interpretValidationOutcomeRef(res, 'YouTube', 'long-form'),
    };
  });

  selectedOpportunitySubstitutions = $derived(
    this.data.v16Opportunities.substitutions.filter(
      (s) => s.primaryOpportunityId === (this.selectedV16Row?.opportunity.id ?? 'OPP-024'),
    ),
  );

  selectedOpportunityDecay = $derived(
    this.data.v16Opportunities.decayProfiles.find(
      (d) => d.opportunityId === this.selectedV16Row?.opportunity.id,
    ) ?? this.data.v16Opportunities.decayProfiles[0],
  );

  selectedOpportunityFailureMemories = $derived(
    this.data.v16Opportunities.failureMemories.filter(
      (fm) => fm.workspaceId === this.activeWorkspace.id,
    ),
  );

  selectedOpportunityKillEval = $derived(
    this.selectedV16Row
      ? evaluateKillCriteria(
          this.data.v16Opportunities.killCriteria,
          this.selectedV16Row.opportunity.id,
        )
      : { anyTriggered: false, triggeredCriteria: [] },
  );

  selectedOpportunityEvidenceGraph = $derived(
    this.data.v16Opportunities.evidenceGraphs.find(
      (eg) => eg.opportunityId === this.selectedV16Row?.opportunity.id,
    ) ?? this.data.v16Opportunities.evidenceGraphs[0],
  );

  workspaceDecisionReceipts = $derived(
    this.data.v16Opportunities.decisionReceipts.filter(
      (dr) => dr.workspaceId === this.activeWorkspace.id,
    ),
  );

  workspaceV16Handoffs = $derived(
    this.data.v16Opportunities.handoffs.filter((h) => h.workspaceId === this.activeWorkspace.id),
  );

  opportunityCandidateSkills = $derived(
    this.skillPassports.filter(
      (sp) =>
        this.opportunityCandidateSkillIds.includes(sp.requestedId) ||
        this.opportunityCandidateSkillIds.includes(sp.registryId),
    ),
  );

  activeOpportunityCouncil = $derived(
    this.opportunityCouncilProfiles.filter(
      (sp) => sp.mvpDefault || this.activeExtraOpportunityCouncilIds.includes(sp.id),
    ),
  );

  // ============================================================================
  // EXPERIMENTS V18 — DERIVED SCIENTIFIC SELECTORS (Sections 36, 38 & 42)
  // ============================================================================

  workspaceV18Hypotheses = $derived(
    this.data.v18Experiments.hypotheses.filter((h) => h.workspaceId === this.activeWorkspace.id),
  );

  workspaceV18Families = $derived(
    this.data.v18Experiments.hypothesisFamilies.filter(
      (f) => f.workspaceId === this.activeWorkspace.id,
    ),
  );

  workspaceV18Intakes = $derived(
    this.data.v18Experiments.opportunityIntakes.filter(
      (i) => i.workspaceId === this.activeWorkspace.id,
    ),
  );

  selectedV18Hypothesis = $derived(
    this.workspaceV18Hypotheses.find((h) => h.id === this.selectedHypothesisV18Id) ??
      this.workspaceV18Hypotheses[0] ??
      null,
  );

  selectedV18HypothesisQuality = $derived(
    this.selectedV18Hypothesis ? validateHypothesis(this.selectedV18Hypothesis) : null,
  );

  samplePlannerResult = $derived(estimateProportionSampleSize(this.samplePlannerInput));

  evaluatedV18Experiments = $derived.by(() => {
    const wsId = this.activeWorkspace.id;
    const records = this.data.v18Experiments.experiments.filter((e) => e.workspaceId === wsId);

    return records.map((record) => {
      const hypothesis =
        this.data.v18Experiments.hypotheses.find((h) => h.id === record.hypothesisRef.entityId) ??
        null;
      const protocol =
        this.data.v18Experiments.protocols.find(
          (p) =>
            p.id === record.currentProtocolRef.entityId &&
            p.revisionId === record.currentProtocolRef.revisionId,
        ) ??
        this.data.v18Experiments.protocols.find(
          (p) => p.id === record.currentProtocolRef.entityId,
        )!;
      const runRef = record.latestReviewedRunRef ?? record.runRefs.at(-1) ?? null;
      const run = runRef
        ? (this.data.v18Experiments.runs.find((r) => r.id === runRef.entityId) ?? null)
        : null;
      const snapshotRef = run?.resultRefs.at(-1) ?? null;
      const snapshot = snapshotRef
        ? this.data.v18Experiments.resultSnapshots.find((s) => s.id === snapshotRef.entityId)
        : undefined;
      const capability = protocol.providerCapabilityRef
        ? this.data.v18Experiments.providerCapabilities.find(
            (c) => c.id === protocol.providerCapabilityRef?.entityId,
          )
        : undefined;
      const samplePlan = protocol.samplePlanRef
        ? this.data.v18Experiments.samplePlans.find(
            (sp) => sp.id === protocol.samplePlanRef?.entityId,
          )
        : undefined;
      const variants = this.data.v18Experiments.variants.filter(
        (v) => v.experimentId === record.id,
      );
      const variables = this.data.v18Experiments.variableComparisons.filter(
        (vc) => vc.protocolId === protocol.id,
      );
      const validityAssessment =
        this.data.v18Experiments.validityAssessments.find(
          (va) => va.protocolRef.entityId === protocol.id,
        ) ?? null;
      const guardrails = this.data.v18Experiments.guardrails.filter(
        (g) => g.experimentId === record.id,
      );
      const confounders = this.data.v18Experiments.confounders.filter(
        (c) => c.experimentId === record.id,
      );
      const deviations = this.data.v18Experiments.deviations.filter(
        (d) => d.experimentId === record.id,
      );
      const applicability =
        this.data.v18Experiments.applicabilityEnvelopes.find((a) => a.experimentId === record.id) ??
        null;
      const replications = this.data.v18Experiments.replications.filter(
        (r) =>
          r.originalExperimentRef.entityId === record.id ||
          r.relatedExperimentRef.entityId === record.id,
      );
      const latestDecisionReceipt = record.latestDecisionRef
        ? (this.data.v18Experiments.decisionReceipts.find(
            (dr) => dr.id === record.latestDecisionRef?.entityId,
          ) ?? null)
        : (this.data.v18Experiments.decisionReceipts.find(
            (dr) => dr.experimentRef.entityId === record.id,
          ) ?? null);

      const protocolValidation = validateProtocol(protocol);
      const feasibility = assessProviderCapability({ protocol, capability });
      const statResult = evaluateStatisticalResult({ protocol, snapshot });
      const controlVariant = variants.find((v) => v.role === 'control');
      const srm = evaluateSampleRatioMismatch({
        plannedControlRatio: controlVariant?.plannedAllocationRatio ?? 0.5,
        snapshot,
      });
      const stoppingEval = evaluateStoppingRule({ protocol, snapshot, deviations });
      const guardrailEval = evaluateGuardrails(guardrails);
      const validityEval = validityAssessment
        ? evaluateValidityGates(validityAssessment.gates, protocol.design)
        : {
            overallValidity: 'pending' as const,
            permittedInterpretation: 'none' as const,
            blockingGateIds: [],
            unknownMandatoryGateIds: ['unassessed'],
          };
      const muePp =
        hypothesis?.minimumUsefulEffect?.unit === 'percentage-points'
          ? hypothesis.minimumUsefulEffect.value
          : null;
      const practical = assessPracticalSignificance({
        statResult,
        validity: validityEval.overallValidity,
        minimumUsefulEffectPp: muePp,
        equivalenceMarginPp: protocol.equivalenceMarginPp,
        acceptableHarmThresholdPp: protocol.acceptableHarmThresholdPp,
        guardrails,
      });
      const outcome = interpretSupportedOutcome({
        statResult,
        validityEval,
        practical,
      });
      const decisionEligibility = evaluateDecisionEligibility({
        protocol,
        validityEval,
        outcome,
        practical,
        guardrails,
        applicability,
        replications,
      });
      const sampleProgress = calculateSampleProgress(samplePlan, snapshot);
      const staleDecisionCheck = latestDecisionReceipt
        ? detectStaleExperimentDecision({
            receipt: latestDecisionReceipt,
            currentProtocolRevisionId: protocol.revisionId,
            currentResultRevisionId: snapshot?.revisionId ?? 'res-rev-1',
            hasNewContradictoryReplication:
              replications.some((r) => r.assessment === 'contradicted') &&
              latestDecisionReceipt.decision === 'adopt',
            driftTriggerNote: record.driftTriggerNote,
          })
        : { stale: false, reasons: [] };

      const lifecycle: ExperimentLifecycle = run?.lifecycle ?? 'draft';
      const legacyValidityBadge =
        record.legacyV14ValidityAlias ??
        (validityEval.overallValidity === 'invalid' || !guardrailEval.allMandatorySatisfied
          ? 'invalid'
          : outcome === 'supported'
            ? 'supported'
            : 'inconclusive');

      return {
        record,
        hypothesis,
        protocol,
        run,
        lifecycle,
        snapshot,
        capability,
        samplePlan,
        variants,
        variables,
        validityAssessment,
        guardrails,
        guardrailEval,
        confounders,
        deviations,
        applicability,
        replications,
        latestDecisionReceipt,
        protocolValidation,
        feasibility,
        statResult,
        srm,
        stoppingEval,
        validityEval,
        practical,
        outcome,
        decisionEligibility,
        sampleProgress,
        staleDecisionCheck,
        legacyValidityBadge,
      };
    });
  });

  workspaceCollisions = $derived(
    detectExperimentCollision(
      this.evaluatedV18Experiments
        .filter((e) => e.lifecycle !== 'archived' && e.lifecycle !== 'cancelled')
        .map((e) => ({
          record: e.record,
          protocol: e.protocol,
          activeWindowStart: e.snapshot?.periodStart?.slice(0, 10) ?? '2026-11-10',
          activeWindowEnd: e.snapshot?.periodEnd?.slice(0, 10) ?? '2026-11-24',
        })),
    ),
  );

  filteredV18Experiments = $derived.by(() => {
    const q = this.experimentSearchQuery.trim().toLowerCase();
    const collidingIds = new Set(
      this.workspaceCollisions.flatMap((c) => [c.experimentAId, c.experimentBId]),
    );

    return this.evaluatedV18Experiments.filter((row) => {
      if (this.experimentSavedView === 'active-review') {
        if (row.lifecycle === 'archived') return false;
      } else if (this.experimentSavedView === 'null-negative-inconclusive') {
        const isNullNeg =
          row.outcome === 'inconclusive' ||
          row.outcome === 'not-supported' ||
          row.outcome === 'not-interpretable' ||
          row.validityEval.overallValidity === 'invalid';
        if (!isNullNeg) return false;
      } else if (this.experimentSavedView === 'replications') {
        if (row.replications.length === 0) return false;
      } else if (this.experimentSavedView === 'collisions') {
        if (!collidingIds.has(row.record.id)) return false;
      }

      if (
        this.experimentLifecycleFilter !== 'all' &&
        row.lifecycle !== this.experimentLifecycleFilter
      ) {
        return false;
      }
      if (
        this.experimentDesignFilter !== 'all' &&
        row.protocol.design !== this.experimentDesignFilter
      ) {
        return false;
      }
      if (this.experimentOutcomeFilter !== 'all' && row.outcome !== this.experimentOutcomeFilter) {
        return false;
      }
      if (
        q &&
        !row.record.id.toLowerCase().includes(q) &&
        !row.record.title.toLowerCase().includes(q) &&
        !(row.hypothesis?.id.toLowerCase().includes(q) ?? false) &&
        !(row.hypothesis?.title.toLowerCase().includes(q) ?? false)
      ) {
        return false;
      }
      return true;
    });
  });

  selectedV18Row = $derived(
    this.evaluatedV18Experiments.find((r) => r.record.id === this.selectedExperimentV18Id) ??
      this.evaluatedV18Experiments[0] ??
      null,
  );

  selectedV18ReplayEvents = $derived(
    this.data.v18Experiments.replayEvents.filter(
      (ev) => ev.experimentId === this.selectedV18Row?.record.id,
    ),
  );

  selectedV18SensitivityEval = $derived(
    this.data.v18Experiments.sensitivityScenarios
      .filter((s) => s.experimentId === this.selectedV18Row?.record.id)
      .map((scen) => {
        const pA = scen.controlSuccesses / scen.controlSample;
        const pB = scen.treatmentSuccesses / scen.treatmentSample;
        const ci = calculateSupportedConfidenceInterval({
          controlSuccesses: scen.controlSuccesses,
          controlSample: scen.controlSample,
          treatmentSuccesses: scen.treatmentSuccesses,
          treatmentSample: scen.treatmentSample,
        });
        return {
          scenario: scen,
          controlRatePct: Number((pA * 100).toFixed(2)),
          treatmentRatePct: Number((pB * 100).toFixed(2)),
          absDiffPp: Number(((pB - pA) * 100).toFixed(2)),
          relLiftPct: calculateRelativeLift(pA, pB),
          cohensH: calculateCohensH(pA, pB),
          ci: ci.status === 'ok' ? ci.value.interval : null,
        };
      }),
  );

  forestPlotEvaluation = $derived.by(() => {
    const anchorMetric =
      this.selectedV18Row?.protocol.primaryMetricRef.entityId ?? 'impressions-ctr';
    const compatibleRows: {
      experimentId: ID;
      title: string;
      effectPp: number;
      lowerPp: number;
      upperPp: number;
      outcome: ExperimentOutcome;
      validity: string;
    }[] = [];
    const excludedRows: { experimentId: ID; reason: string }[] = [];

    for (const row of this.evaluatedV18Experiments) {
      if (
        row.statResult.status === 'calculated' &&
        row.statResult.absoluteEffectInterval &&
        row.protocol.primaryMetricRef.entityId === anchorMetric &&
        row.validityEval.overallValidity !== 'invalid'
      ) {
        const repLink = row.replications[0];
        if (repLink) {
          const check = validateReplicationComparability({
            link: repLink,
            originalMetricId: anchorMetric,
            relatedMetricId: row.protocol.primaryMetricRef.entityId,
            originalUnit: 'percentage-points',
            relatedUnit: row.statResult.absoluteEffectInterval.unit,
          });
          if (!check.canShareForestAxis) {
            excludedRows.push({ experimentId: row.record.id, reason: check.reason });
            continue;
          }
        }
        compatibleRows.push({
          experimentId: row.record.id,
          title: row.record.title,
          effectPp: row.statResult.absoluteEffectPp,
          lowerPp: row.statResult.absoluteEffectInterval.lower,
          upperPp: row.statResult.absoluteEffectInterval.upper,
          outcome: row.outcome,
          validity: row.validityEval.overallValidity,
        });
      } else {
        excludedRows.push({
          experimentId: row.record.id,
          reason:
            row.validityEval.overallValidity === 'invalid'
              ? 'Excluded from Forest Plot: experiment is methodologically INVALID.'
              : row.protocol.primaryMetricRef.entityId !== anchorMetric
                ? `Excluded from shared axis: measures "${row.protocol.primaryMetricRef.entityId}" rather than "${anchorMetric}".`
                : 'Excluded from shared axis: lacks compatible two-proportion percentage-point interval.',
        });
      }
    }

    return { anchorMetric, compatibleRows, excludedRows };
  });

  workspaceFailureAtlas = $derived(
    this.data.v18Experiments.failureAtlas.filter((f) => f.workspaceId === this.activeWorkspace.id),
  );

  workspaceContradictions = $derived(
    this.data.v18Experiments.contradictions.filter(
      (c) => c.workspaceId === this.activeWorkspace.id,
    ),
  );

  workspaceV18Receipts = $derived(
    this.data.v18Experiments.decisionReceipts.filter(
      (r) => r.workspaceId === this.activeWorkspace.id,
    ),
  );

  workspaceLearningCandidates = $derived(
    this.data.v18Experiments.learningCandidates.filter(
      (lc) => lc.workspaceId === this.activeWorkspace.id,
    ),
  );

  workspaceV18Handoffs = $derived(
    this.data.v18Experiments.handoffs.filter((h) => h.workspaceId === this.activeWorkspace.id),
  );

  experimentCandidateSkills = $derived(
    this.skillPassports.filter(
      (sp) =>
        this.experimentCandidateSkillIds.includes(sp.requestedId) ||
        this.experimentCandidateSkillIds.includes(sp.registryId),
    ),
  );

  activeExperimentCouncil = $derived(
    this.experimentCouncilProfiles.filter(
      (sp) => sp.mvpDefault || this.activeExtraExperimentCouncilIds.includes(sp.id),
    ),
  );

  // ============================================================================
  // LEARNING V19 PURE DERIVED SELECTORS (Sections 10–32 & 35)
  // ============================================================================

  learningSimTaskContext = $derived<CreativeTaskContext>({
    workspaceId: this.activeWorkspace.id,
    projectId: this.activeWorkspace.projectId,
    seriesId: this.activePublication?.seriesId,
    task: `${this.learningSimConsumer} task (${this.retrievalQueryText || 'creative guidance'})`,
    consumerModule: this.learningSimConsumer,
    contentDomain: this.learningSimDomain || null,
    contentFormat: this.learningApplicabilityTestFormat || null,
    platform: this.learningApplicabilityTestPlatform || null,
    audienceSegmentRef: null,
    audienceKnowledgeLevel: this.learningSimAudienceLevel || null,
    productionStage: this.learningSimStage || null,
    creativeObjective: this.learningSimObjective || null,
  });

  authorizedV19Knowledge = $derived(
    filterAuthorizedKnowledge({
      viewerWorkspaceId: this.activeWorkspace.id,
      viewerProjectId: this.activeWorkspace.projectId,
      viewerSeriesId: this.activePublication?.seriesId,
      identities: this.data.v19Learning.identities,
      revisions: this.data.v19Learning.revisions,
      grants: this.data.v19Learning.sharingGrants,
      approvedGlobalReceiptIds: this.data.v19Learning.approvedGlobalReceiptIds,
      referenceClockIso: this.referenceClock,
    }),
  );

  evaluatedV19KnowledgeRows = $derived.by(() => {
    const simCtx = this.learningSimTaskContext;
    return this.authorizedV19Knowledge.map((auth) => {
      const env = this.data.v19Learning.envelopes.find(
        (e) => e.id === auth.currentRevision.applicabilityRef.entityId,
      );
      const evVal = validateEvidenceReferences({
        evidenceIds: auth.currentRevision.evidenceRefs,
        evidencePool: this.data.v19Learning.evidencePool,
      });
      const authorizedEvidence = evVal.resolved.filter((ev) =>
        canAccessEvidence({
          evidence: ev,
          viewerWorkspaceId: this.activeWorkspace.id,
          hasActiveSharingGrantForParentLearning: Boolean(auth.viaGrantId),
        }),
      );
      const origins = groupSharedEvidenceOrigins(authorizedEvidence);
      const integrity = assessEvidenceIntegrity(authorizedEvidence, evVal.missingIds);
      const effectDisplay = resolveCompatibleEffectDisplay(authorizedEvidence);
      const freshness = evaluateKnowledgeFreshness(auth.identity, this.referenceClock);
      const retrEligibility = evaluateRetrievalEligibility({
        identity: auth.identity,
        revision: auth.currentRevision,
        evidencePool: this.data.v19Learning.evidencePool,
        contradictions: this.data.v19Learning.contradictions,
        allowExploratoryProvisional: this.retrievalExploratoryMode,
        accessAllowed: true,
      });
      const applicabilityInSim = resolveApplicability({
        identity: auth.identity,
        revision: auth.currentRevision,
        envelope: env,
        context: simCtx,
        evidencePool: this.data.v19Learning.evidencePool,
        contradictions: this.data.v19Learning.contradictions,
        grants: this.data.v19Learning.sharingGrants,
        approvedGlobalReceiptIds: this.data.v19Learning.approvedGlobalReceiptIds,
        referenceClockIso: this.referenceClock,
      });
      const health = inspectKnowledgeHealthDimensions({
        identity: auth.identity,
        revision: auth.currentRevision,
        envelope: env,
        evidencePool: this.data.v19Learning.evidencePool,
        playbooks: this.data.v19Learning.playbooks,
        packets: this.data.v19Learning.contextPackets,
        grants: this.data.v19Learning.sharingGrants,
        approvedGlobalReceiptIds: this.data.v19Learning.approvedGlobalReceiptIds,
        referenceClockIso: this.referenceClock,
      });
      const driftTriggers = detectRevalidationTriggers({
        identity: auth.identity,
        revision: auth.currentRevision,
        evidencePool: this.data.v19Learning.evidencePool,
        contradictions: this.data.v19Learning.contradictions,
        referenceClockIso: this.referenceClock,
      });
      const dependencyImpacts = evaluateDependencyImpact({
        learningId: auth.identity.id,
        currentRevisionId: auth.currentRevision.id,
        lifecycle: auth.identity.lifecycle,
        playbooks: this.data.v19Learning.playbooks,
        packets: this.data.v19Learning.contextPackets,
        grants: this.data.v19Learning.sharingGrants,
        applications: this.data.v19Learning.applications,
      });
      const outcomeCoverage = calculateOutcomeCoverage(
        auth.identity.id,
        this.data.v19Learning.applications,
      );
      const receipts = this.data.v19Learning.reviewReceipts.filter(
        (r) => r.learningRef.entityId === auth.identity.id,
      );
      const latestReceipt = receipts[0];
      const receiptBinding = validateApprovalRevisionBinding({
        receipt: latestReceipt,
        revision: auth.currentRevision,
      });

      return {
        identity: auth.identity,
        revision: auth.currentRevision,
        viaGrantId: auth.viaGrantId,
        envelope: env,
        authorizedEvidence,
        origins,
        integrity,
        effectDisplay,
        freshness,
        retrEligibility,
        applicabilityInSim,
        health,
        driftTriggers,
        dependencyImpacts,
        outcomeCoverage,
        receipts,
        receiptBinding,
      };
    });
  });

  filteredV19KnowledgeRows = $derived.by(() => {
    const q = this.learningSearchQuery.trim().toLowerCase();
    return this.evaluatedV19KnowledgeRows.filter((row) => {
      if (this.learningSavedFilterView === 'active-guidance') {
        if (row.identity.lifecycle !== 'active') return false;
      } else if (this.learningSavedFilterView === 'provisional-only') {
        if (row.identity.lifecycle !== 'provisional') return false;
      } else if (this.learningSavedFilterView === 'needs-revalidation') {
        if (
          row.identity.lifecycle !== 'needs-revalidation' &&
          row.identity.lifecycle !== 'quarantined' &&
          row.freshness !== 'overdue-revalidation'
        ) {
          return false;
        }
      } else if (this.learningSavedFilterView === 'negative-knowledge') {
        const isNeg =
          row.revision.category === 'failure' ||
          row.revision.knowledgeType === 'anti-pattern' ||
          row.revision.knowledgeType === 'failure-lesson' ||
          row.revision.knowledgeType === 'rejected-belief' ||
          row.revision.knowledgeType === 'methodological-lesson' ||
          row.identity.lifecycle === 'retracted' ||
          row.identity.lifecycle === 'quarantined';
        if (!isNeg) return false;
      } else if (this.learningSavedFilterView === 'contradicted-or-mixed') {
        if (
          row.revision.evidenceAssessment !== 'mixed' &&
          row.revision.evidenceAssessment !== 'contradicted'
        ) {
          return false;
        }
      } else if (this.learningSavedFilterView === 'shared-and-global') {
        if (row.revision.scope.level !== 'shared' && row.revision.scope.level !== 'global') {
          return false;
        }
      }

      if (
        this.learningCategoryFilter !== 'all' &&
        row.revision.category !== this.learningCategoryFilter
      ) {
        return false;
      }
      if (
        this.learningLifecycleFilter !== 'all' &&
        row.identity.lifecycle !== this.learningLifecycleFilter
      ) {
        return false;
      }
      if (
        this.learningEvidenceFilter !== 'all' &&
        row.revision.evidenceAssessment !== this.learningEvidenceFilter
      ) {
        return false;
      }
      if (
        this.learningFreshnessFilter !== 'all' &&
        row.freshness !== this.learningFreshnessFilter
      ) {
        return false;
      }
      if (
        q &&
        !row.identity.id.toLowerCase().includes(q) &&
        !row.revision.title.toLowerCase().includes(q) &&
        !row.revision.statement.toLowerCase().includes(q) &&
        !row.revision.guidance.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  });

  selectedV19Row = $derived(
    this.evaluatedV19KnowledgeRows.find((r) => r.identity.id === this.selectedLearningV19Id) ??
      this.evaluatedV19KnowledgeRows[0] ??
      null,
  );

  selectedV19RevisionHistory = $derived(
    this.selectedV19Row
      ? this.data.v19Learning.revisions
          .filter((r) => r.learningId === this.selectedV19Row!.identity.id)
          .sort((a, b) => b.revisionNumber - a.revisionNumber)
      : [],
  );

  selectedV19RevisionComparison = $derived.by(() => {
    const hist = this.selectedV19RevisionHistory;
    if (hist.length < 2) return null;
    return {
      newer: hist[0],
      older: hist[1],
      diffs: compareLearningRevisions(hist[1], hist[0]),
      cycleCheck: detectSupersessionCycles(hist),
    };
  });

  selectedV19GovernanceEvents = $derived(
    this.selectedV19Row
      ? this.data.v19Learning.governanceEvents.filter(
          (ev) => ev.learningRef.entityId === this.selectedV19Row!.identity.id,
        )
      : [],
  );

  workspaceV19Candidates = $derived(
    this.data.v19Learning.candidates
      .filter((c) => c.workspaceId === this.activeWorkspace.id)
      .map((cand) => ({
        candidate: cand,
        validation: validateLearningCandidate({
          candidate: cand,
          evidencePool: this.data.v19Learning.evidencePool,
          identities: this.data.v19Learning.identities,
        }),
        sourceCheck: validateSourceRevision(cand),
        gateEval: evaluatePromotionGates({
          candidate: cand,
          evidencePool: this.data.v19Learning.evidencePool,
          envelopes: this.data.v19Learning.envelopes,
          revisions: this.data.v19Learning.revisions,
          identities: this.data.v19Learning.identities,
        }),
        duplicates: detectDuplicateCandidate({
          candidate: cand,
          revisions: this.data.v19Learning.revisions,
          identities: this.data.v19Learning.identities,
          evidencePool: this.data.v19Learning.evidencePool,
        }),
      })),
  );

  selectedV19CandidateRow = $derived(
    this.workspaceV19Candidates.find((c) => c.candidate.id === this.selectedLearningCandidateId) ??
      this.workspaceV19Candidates[0] ??
      null,
  );

  workspaceV19Families = $derived(
    this.data.v19Learning.families.filter((f) => f.workspaceId === this.activeWorkspace.id),
  );

  workspaceV19Contradictions = $derived(
    this.data.v19Learning.contradictions.filter((c) => c.workspaceId === this.activeWorkspace.id),
  );

  workspaceV19RevalidationQueue = $derived(
    this.data.v19Learning.revalidationRequests.filter(
      (r) => r.workspaceId === this.activeWorkspace.id,
    ),
  );

  workspaceV19DriftSignals = $derived(
    this.data.v19Learning.driftSignals.filter((d) => d.workspaceId === this.activeWorkspace.id),
  );

  workspaceV19MaintenanceDebt = $derived(
    assessMaintenanceDebt({
      authorizedRecords: this.authorizedV19Knowledge,
      envelopes: this.data.v19Learning.envelopes,
      evidencePool: this.data.v19Learning.evidencePool,
      contradictions: this.data.v19Learning.contradictions,
      playbooks: this.data.v19Learning.playbooks,
      transferRequests: this.data.v19Learning.transferRequests,
      identities: this.data.v19Learning.identities,
      revisions: this.data.v19Learning.revisions,
      grants: this.data.v19Learning.sharingGrants,
      approvedGlobalReceiptIds: this.data.v19Learning.approvedGlobalReceiptIds,
      viewerWorkspaceId: this.activeWorkspace.id,
      referenceClockIso: this.referenceClock,
    }),
  );

  authorizedV19GraphRelations = $derived(
    this.selectedV19Row
      ? buildAuthorizedKnowledgeGraph({
          focusLearningId: this.selectedV19Row.identity.id,
          viewerWorkspaceId: this.activeWorkspace.id,
          viewerProjectId: this.activeWorkspace.projectId,
          viewerSeriesId: this.activePublication?.seriesId,
          relationFilter: this.selectedGraphRelationFilter,
          relations: this.data.v19Learning.relations,
          identities: this.data.v19Learning.identities,
          revisions: this.data.v19Learning.revisions,
          grants: this.data.v19Learning.sharingGrants,
          approvedGlobalReceiptIds: this.data.v19Learning.approvedGlobalReceiptIds,
          referenceClockIso: this.referenceClock,
        })
      : [],
  );

  authorizedV19Playbooks = $derived(
    this.data.v19Learning.playbooks
      .filter((pb) => {
        const wsId =
          pb.scope.level === 'shared' || pb.scope.level === 'global'
            ? pb.scope.originWorkspaceId
            : pb.scope.workspaceId;
        return wsId === this.activeWorkspace.id;
      })
      .map((pb) => ({
        playbook: pb,
        dependencyEval: validatePlaybookDependencies({
          playbook: pb,
          identities: this.data.v19Learning.identities,
          revisions: this.data.v19Learning.revisions,
          viewerWorkspaceId: this.activeWorkspace.id,
          grants: this.data.v19Learning.sharingGrants,
          approvedGlobalReceiptIds: this.data.v19Learning.approvedGlobalReceiptIds,
          referenceClockIso: this.referenceClock,
        }),
        compiledPreview: compileConditionalGuidance({
          playbook: pb,
          context: this.learningSimTaskContext,
          identities: this.data.v19Learning.identities,
          revisions: this.data.v19Learning.revisions,
          envelopes: this.data.v19Learning.envelopes,
          evidencePool: this.data.v19Learning.evidencePool,
          contradictions: this.data.v19Learning.contradictions,
          grants: this.data.v19Learning.sharingGrants,
          approvedGlobalReceiptIds: this.data.v19Learning.approvedGlobalReceiptIds,
          referenceClockIso: this.referenceClock,
        }),
      })),
  );

  selectedV19PlaybookRow = $derived(
    this.authorizedV19Playbooks.find((p) => p.playbook.id === this.selectedPlaybookRevisionId) ??
      this.authorizedV19Playbooks[0] ??
      null,
  );

  workspaceV19ContextPackets = $derived(
    this.data.v19Learning.contextPackets
      .filter((pkt) => pkt.workspaceId === this.activeWorkspace.id)
      .map((pkt) => ({
        packet: pkt,
        revalidation: revalidateContextPacket({
          packet: pkt,
          identities: this.data.v19Learning.identities,
          revisions: this.data.v19Learning.revisions,
          evidencePool: this.data.v19Learning.evidencePool,
          contradictions: this.data.v19Learning.contradictions,
          grants: this.data.v19Learning.sharingGrants,
          approvedGlobalReceiptIds: this.data.v19Learning.approvedGlobalReceiptIds,
          referenceClockIso: this.referenceClock,
        }),
      })),
  );

  selectedV19PacketRow = $derived(
    this.workspaceV19ContextPackets.find((p) => p.packet.id === this.selectedContextPacketId) ??
      this.workspaceV19ContextPackets[0] ??
      null,
  );

  workspaceV19Applications = $derived(
    this.data.v19Learning.applications.filter((a) => a.workspaceId === this.activeWorkspace.id),
  );

  workspaceV19Funnel = $derived(calculateApplicationFunnel(this.workspaceV19Applications));

  workspaceV19TransferRequests = $derived(
    this.data.v19Learning.transferRequests.filter(
      (tr) =>
        tr.sourceWorkspaceId === this.activeWorkspace.id ||
        tr.destinationWorkspaceId === this.activeWorkspace.id,
    ),
  );

  workspaceV19SharingGrants = $derived(
    this.data.v19Learning.sharingGrants.filter(
      (g) =>
        g.sourceWorkspaceId === this.activeWorkspace.id ||
        g.destinationWorkspaceIds.includes(this.activeWorkspace.id),
    ),
  );

  transferSandboxEval = $derived.by(() => {
    const row = this.selectedV19Row;
    const srcWs =
      this.data.v19Learning.transferWorkspaces.find(
        (w) => w.id === (row?.identity.originWorkspaceId ?? this.activeWorkspace.id),
      ) ?? this.data.v19Learning.transferWorkspaces[0];
    const dstWs =
      this.data.v19Learning.transferWorkspaces.find(
        (w) => w.id === this.transferTargetWorkspaceId,
      ) ?? this.data.v19Learning.transferWorkspaces[2];

    if (!row || !row.envelope) return null;

    const dstCtx: CreativeTaskContext = {
      workspaceId: dstWs.id,
      task: `Evaluate transfer of ${row.identity.id} into ${dstWs.name}`,
      consumerModule: 'Script',
      contentDomain: dstWs.domainLabel,
      contentFormat: dstWs.primaryFormat,
      platform: dstWs.primaryPlatform,
      audienceSegmentRef: null,
      audienceKnowledgeLevel: 'general-science',
      productionStage: 'script',
      creativeObjective: 'transfer-evaluation',
    };

    const dstAccess = canAccessLearning({
      identity: row.identity,
      revision: row.revision,
      viewerWorkspaceId: dstWs.id,
      grants: this.data.v19Learning.sharingGrants,
      approvedGlobalReceiptIds: this.data.v19Learning.approvedGlobalReceiptIds,
      referenceClockIso: this.referenceClock,
    });

    const sanitizedPublicCheck = sanitizeConsumerResult(
      dstAccess.allowed,
      resolveApplicability({
        identity: row.identity,
        revision: row.revision,
        envelope: row.envelope,
        context: dstCtx,
        evidencePool: this.data.v19Learning.evidencePool,
        contradictions: this.data.v19Learning.contradictions,
        grants: this.data.v19Learning.sharingGrants,
        approvedGlobalReceiptIds: this.data.v19Learning.approvedGlobalReceiptIds,
        referenceClockIso: this.referenceClock,
      }),
    );

    return {
      sourceWorkspace: srcWs,
      destinationWorkspace: dstWs,
      eligibility: assessTransferEligibility({
        identity: row.identity,
        revision: row.revision,
        viewerWorkspaceId: this.activeWorkspace.id,
        privacyRightsStatus:
          srcWs.privacyTier === 'clinical-restricted' ? 'restricted-blocked' : 'cleared-portable',
      }),
      comparison: compareTransferContexts({
        envelope: row.envelope,
        sourceWorkspace: srcWs,
        destinationWorkspace: dstWs,
        destinationContext: dstCtx,
      }),
      destinationAccessCurrentlyAllowed: dstAccess.allowed,
      sanitizedPublicCheck,
    };
  });

  workspaceV19AiEvolutionFindings = $derived(
    this.data.v19Learning.aiEvolutionFindings.filter(
      (f) => f.workspaceId === this.activeWorkspace.id,
    ),
  );

  learningCandidateSkills = $derived(
    this.skillPassports.filter(
      (sp) =>
        this.learningCandidateSkillIds.includes(sp.requestedId) ||
        this.learningCandidateSkillIds.includes(sp.registryId),
    ),
  );

  activeLearningAdvisors = $derived(
    this.learningAdvisorProfiles.filter(
      (adv) => adv.mvpDefault || this.activeExtraLearningAdvisorIds.includes(adv.id),
    ),
  );

  // Bounded Active Analyst Council (Coordinator + 1 View-Relevant Analyst + Evidence Critic + Optional User-Activated)
  activeCouncilForView(viewId: AnalyzeViewId) {
    const coordinator = this.specialists.find((s) => s.role === 'coordinator')!;
    const critic = this.specialists.find((s) => s.role === 'evidence-critic')!;
    const primaryForView =
      this.specialists.find(
        (s) =>
          s.role !== 'coordinator' &&
          s.role !== 'evidence-critic' &&
          s.relevantViews.includes(viewId),
      ) ?? this.specialists[1];
    const extras = this.specialists.filter((s) => this.activeExtraSpecialistIds.includes(s.id));
    const unique = new Map([coordinator, primaryForView, critic, ...extras].map((s) => [s.id, s]));
    return [...unique.values()];
  }

  // Mutations & Local Undo/Redo (Strictly Analyze-Owned Records Only!)
  notify(tone: 'info' | 'success' | 'warning' | 'error', text: string) {
    this.notice = { tone, text };
  }

  private pushUndo(label: string) {
    this.undoStack = [
      ...this.undoStack,
      {
        label,
        findings: this.data.findings.map((f) => ({ ...f })),
        hypotheses: this.data.hypotheses.map((h) => ({ ...h })),
        experiments: this.data.experiments.map((e) => ({
          ...e,
          variants: [...e.variants],
          guardrails: [...e.guardrails],
        })),
        learningRecords: this.data.learningRecords.map((l) => ({ ...l, scope: { ...l.scope } })),
        actionProposals: this.data.actionProposals.map((a) => ({ ...a })),
        v15Events: this.data.v15Retention.events.map((ev) => ({ ...ev })),
        v15Hypotheses: this.data.v15Retention.frictionHypotheses.map((fh) => ({ ...fh })),
        v15Findings: this.data.v15Retention.retentionFindings.map((rf) => ({ ...rf })),
        v15Bookmarks: this.data.v15Retention.bookmarks.map((bm) => ({ ...bm })),
        v17Classifications: this.data.v17Audience.classifications.map((c) => ({
          ...c,
          classifications: [...c.classifications],
          jobRefs: [...c.jobRefs],
          themeIds: [...c.themeIds],
        })),
        v17Translations: this.data.v17Audience.translations.map((t) => ({ ...t })),
        v17Findings: this.data.v17Audience.findings.map((f) => ({ ...f })),
        v17Handoffs: this.data.v17Audience.handoffProposals.map((hp) => ({ ...hp })),
        v17Segments: this.data.v17Audience.segments.map((s) => ({ ...s })),
        v16Opportunities: this.data.v16Opportunities.opportunities.map((o) => ({
          ...o,
          interventionTags: [...o.interventionTags],
          limitations: [...o.limitations],
        })),
        v16Scenarios: this.data.v16Opportunities.economicsScenarios.map((sc) => ({
          ...sc,
          input: { ...sc.input },
        })),
        v16Policies: this.data.v16Opportunities.priorityPolicies.map((p) => ({
          ...p,
          criteria: p.criteria.map((c) => ({ ...c })),
        })),
        v16Proposals: this.data.v16Opportunities.validationProposals.map((vp) => ({ ...vp })),
        v16Handoffs: this.data.v16Opportunities.handoffs.map((h) => ({ ...h })),
        v16Gates: this.data.v16Opportunities.hardGates.map((g) => ({ ...g })),
        v18Hypotheses: this.data.v18Experiments.hypotheses.map((h) => ({
          ...h,
          alternativeExplanations: [...h.alternativeExplanations],
          limitations: [...h.limitations],
        })),
        v18DraftProtocols: this.data.v18Experiments.protocols
          .filter((p) => p.status !== 'locked')
          .map((p) => ({ ...p })),
        v18SamplePlans: this.data.v18Experiments.samplePlans.map((sp) => ({ ...sp })),
        v18Handoffs: this.data.v18Experiments.handoffs.map((h) => ({ ...h })),
        v18LearningCandidates: this.data.v18Experiments.learningCandidates.map((lc) => ({
          ...lc,
        })),
        v19Candidates: this.data.v19Learning.candidates
          .filter((c) => c.status !== 'promoted')
          .map((c) => ({ ...c })),
        v19DraftRevisions: this.data.v19Learning.revisions
          .filter((r) => r.status === 'draft')
          .map((r) => ({ ...r })),
        v19Envelopes: this.data.v19Learning.envelopes.map((e) => ({ ...e })),
        v19DraftPlaybooks: this.data.v19Learning.playbooks
          .filter((pb) => pb.status === 'draft')
          .map((pb) => ({ ...pb })),
        v19DraftTransferRequests: this.data.v19Learning.transferRequests
          .filter((tr) => tr.status === 'draft' || tr.status === 'under-review')
          .map((tr) => ({ ...tr })),
      },
    ].slice(-25);
    this.redoStack = [];
  }

  undoAnalyzeDraft() {
    if (!this.guardWritable('undoing Analyze drafts')) return;
    const snap = this.undoStack.at(-1);
    if (!snap) return;
    this.undoStack = this.undoStack.slice(0, -1);
    this.redoStack = [
      ...this.redoStack,
      {
        label: snap.label,
        findings: this.data.findings.map((f) => ({ ...f })),
        hypotheses: this.data.hypotheses.map((h) => ({ ...h })),
        experiments: this.data.experiments.map((e) => ({ ...e })),
        learningRecords: this.data.learningRecords.map((l) => ({ ...l })),
        actionProposals: this.data.actionProposals.map((a) => ({ ...a })),
        v15Events: this.data.v15Retention.events.map((ev) => ({ ...ev })),
        v15Hypotheses: this.data.v15Retention.frictionHypotheses.map((fh) => ({ ...fh })),
        v15Findings: this.data.v15Retention.retentionFindings.map((rf) => ({ ...rf })),
        v15Bookmarks: this.data.v15Retention.bookmarks.map((bm) => ({ ...bm })),
        v17Classifications: this.data.v17Audience.classifications.map((c) => ({ ...c })),
        v17Translations: this.data.v17Audience.translations.map((t) => ({ ...t })),
        v17Findings: this.data.v17Audience.findings.map((f) => ({ ...f })),
        v17Handoffs: this.data.v17Audience.handoffProposals.map((hp) => ({ ...hp })),
        v17Segments: this.data.v17Audience.segments.map((s) => ({ ...s })),
        v16Opportunities: this.data.v16Opportunities.opportunities.map((o) => ({ ...o })),
        v16Scenarios: this.data.v16Opportunities.economicsScenarios.map((sc) => ({
          ...sc,
          input: { ...sc.input },
        })),
        v16Policies: this.data.v16Opportunities.priorityPolicies.map((p) => ({
          ...p,
          criteria: p.criteria.map((c) => ({ ...c })),
        })),
        v16Proposals: this.data.v16Opportunities.validationProposals.map((vp) => ({ ...vp })),
        v16Handoffs: this.data.v16Opportunities.handoffs.map((h) => ({ ...h })),
        v16Gates: this.data.v16Opportunities.hardGates.map((g) => ({ ...g })),
        v18Hypotheses: this.data.v18Experiments.hypotheses.map((h) => ({ ...h })),
        v18DraftProtocols: this.data.v18Experiments.protocols
          .filter((p) => p.status !== 'locked')
          .map((p) => ({ ...p })),
        v18SamplePlans: this.data.v18Experiments.samplePlans.map((sp) => ({ ...sp })),
        v18Handoffs: this.data.v18Experiments.handoffs.map((h) => ({ ...h })),
        v18LearningCandidates: this.data.v18Experiments.learningCandidates.map((lc) => ({
          ...lc,
        })),
        v19Candidates: this.data.v19Learning.candidates
          .filter((c) => c.status !== 'promoted')
          .map((c) => ({ ...c })),
        v19DraftRevisions: this.data.v19Learning.revisions
          .filter((r) => r.status === 'draft')
          .map((r) => ({ ...r })),
        v19Envelopes: this.data.v19Learning.envelopes.map((e) => ({ ...e })),
        v19DraftPlaybooks: this.data.v19Learning.playbooks
          .filter((pb) => pb.status === 'draft')
          .map((pb) => ({ ...pb })),
        v19DraftTransferRequests: this.data.v19Learning.transferRequests
          .filter((tr) => tr.status === 'draft' || tr.status === 'under-review')
          .map((tr) => ({ ...tr })),
      },
    ];
    this.data.findings = snap.findings;
    this.data.hypotheses = snap.hypotheses;
    this.data.experiments = snap.experiments;
    this.data.learningRecords = snap.learningRecords;
    this.data.actionProposals = snap.actionProposals;
    this.data.v15Retention.events = snap.v15Events;
    this.data.v15Retention.frictionHypotheses = snap.v15Hypotheses;
    this.data.v15Retention.retentionFindings = snap.v15Findings;
    this.data.v15Retention.bookmarks = snap.v15Bookmarks;
    this.data.v17Audience.classifications = snap.v17Classifications;
    this.data.v17Audience.translations = snap.v17Translations;
    this.data.v17Audience.findings = snap.v17Findings;
    this.data.v17Audience.handoffProposals = snap.v17Handoffs;
    this.data.v17Audience.segments = snap.v17Segments;
    this.data.v16Opportunities.opportunities = snap.v16Opportunities;
    this.data.v16Opportunities.economicsScenarios = snap.v16Scenarios;
    this.data.v16Opportunities.priorityPolicies = snap.v16Policies;
    this.data.v16Opportunities.validationProposals = snap.v16Proposals;
    this.data.v16Opportunities.handoffs = snap.v16Handoffs;
    this.data.v16Opportunities.hardGates = snap.v16Gates;
    this.data.v18Experiments.hypotheses = snap.v18Hypotheses;
    const lockedProtocols = this.data.v18Experiments.protocols.filter((p) => p.status === 'locked');
    const lockedKeys = new Set(lockedProtocols.map((p) => `${p.id}@${p.revisionId}`));
    this.data.v18Experiments.protocols = [
      ...lockedProtocols,
      ...snap.v18DraftProtocols.filter((p) => !lockedKeys.has(`${p.id}@${p.revisionId}`)),
    ];
    this.data.v18Experiments.samplePlans = snap.v18SamplePlans;
    this.data.v18Experiments.handoffs = snap.v18Handoffs;
    this.data.v18Experiments.learningCandidates = snap.v18LearningCandidates;
    const promotedCands = this.data.v19Learning.candidates.filter((c) => c.status === 'promoted');
    const promotedCandIds = new Set(promotedCands.map((c) => c.id));
    this.data.v19Learning.candidates = [
      ...promotedCands,
      ...snap.v19Candidates.filter((c) => !promotedCandIds.has(c.id)),
    ];
    const nonDraftRevisions = this.data.v19Learning.revisions.filter((r) => r.status !== 'draft');
    const nonDraftRevIds = new Set(nonDraftRevisions.map((r) => r.id));
    this.data.v19Learning.revisions = [
      ...nonDraftRevisions,
      ...snap.v19DraftRevisions.filter((r) => !nonDraftRevIds.has(r.id)),
    ];
    this.data.v19Learning.envelopes = snap.v19Envelopes;
    const nonDraftPlaybooks = this.data.v19Learning.playbooks.filter((pb) => pb.status !== 'draft');
    const nonDraftPbIds = new Set(nonDraftPlaybooks.map((pb) => pb.id));
    this.data.v19Learning.playbooks = [
      ...nonDraftPlaybooks,
      ...snap.v19DraftPlaybooks.filter((pb) => !nonDraftPbIds.has(pb.id)),
    ];
    const finalizedTransfers = this.data.v19Learning.transferRequests.filter(
      (tr) => tr.status !== 'draft' && tr.status !== 'under-review',
    );
    const finalizedTrIds = new Set(finalizedTransfers.map((tr) => tr.id));
    this.data.v19Learning.transferRequests = [
      ...finalizedTransfers,
      ...snap.v19DraftTransferRequests.filter((tr) => !finalizedTrIds.has(tr.id)),
    ];
    // Note (Sections 35 & 42): Approved knowledge revisions, review receipts, retractions, revocations, and application records are NEVER erased by Undo!
    this.notify(
      'info',
      `Undid local Analyze draft (${snap.label}). Locked protocols, completed observations, and append-only decision receipts remain immutable.`,
    );
  }

  redoAnalyzeDraft() {
    if (!this.guardWritable('redoing Analyze drafts')) return;
    const snap = this.redoStack.at(-1);
    if (!snap) return;
    this.redoStack = this.redoStack.slice(0, -1);
    this.undoStack = [
      ...this.undoStack,
      {
        label: snap.label,
        findings: this.data.findings.map((f) => ({ ...f })),
        hypotheses: this.data.hypotheses.map((h) => ({ ...h })),
        experiments: this.data.experiments.map((e) => ({ ...e })),
        learningRecords: this.data.learningRecords.map((l) => ({ ...l })),
        actionProposals: this.data.actionProposals.map((a) => ({ ...a })),
        v15Events: this.data.v15Retention.events.map((ev) => ({ ...ev })),
        v15Hypotheses: this.data.v15Retention.frictionHypotheses.map((fh) => ({ ...fh })),
        v15Findings: this.data.v15Retention.retentionFindings.map((rf) => ({ ...rf })),
        v15Bookmarks: this.data.v15Retention.bookmarks.map((bm) => ({ ...bm })),
        v17Classifications: this.data.v17Audience.classifications.map((c) => ({ ...c })),
        v17Translations: this.data.v17Audience.translations.map((t) => ({ ...t })),
        v17Findings: this.data.v17Audience.findings.map((f) => ({ ...f })),
        v17Handoffs: this.data.v17Audience.handoffProposals.map((hp) => ({ ...hp })),
        v17Segments: this.data.v17Audience.segments.map((s) => ({ ...s })),
        v16Opportunities: this.data.v16Opportunities.opportunities.map((o) => ({ ...o })),
        v16Scenarios: this.data.v16Opportunities.economicsScenarios.map((sc) => ({
          ...sc,
          input: { ...sc.input },
        })),
        v16Policies: this.data.v16Opportunities.priorityPolicies.map((p) => ({
          ...p,
          criteria: p.criteria.map((c) => ({ ...c })),
        })),
        v16Proposals: this.data.v16Opportunities.validationProposals.map((vp) => ({ ...vp })),
        v16Handoffs: this.data.v16Opportunities.handoffs.map((h) => ({ ...h })),
        v16Gates: this.data.v16Opportunities.hardGates.map((g) => ({ ...g })),
        v18Hypotheses: this.data.v18Experiments.hypotheses.map((h) => ({ ...h })),
        v18DraftProtocols: this.data.v18Experiments.protocols
          .filter((p) => p.status !== 'locked')
          .map((p) => ({ ...p })),
        v18SamplePlans: this.data.v18Experiments.samplePlans.map((sp) => ({ ...sp })),
        v18Handoffs: this.data.v18Experiments.handoffs.map((h) => ({ ...h })),
        v18LearningCandidates: this.data.v18Experiments.learningCandidates.map((lc) => ({
          ...lc,
        })),
        v19Candidates: this.data.v19Learning.candidates
          .filter((c) => c.status !== 'promoted')
          .map((c) => ({ ...c })),
        v19DraftRevisions: this.data.v19Learning.revisions
          .filter((r) => r.status === 'draft')
          .map((r) => ({ ...r })),
        v19Envelopes: this.data.v19Learning.envelopes.map((e) => ({ ...e })),
        v19DraftPlaybooks: this.data.v19Learning.playbooks
          .filter((pb) => pb.status === 'draft')
          .map((pb) => ({ ...pb })),
        v19DraftTransferRequests: this.data.v19Learning.transferRequests
          .filter((tr) => tr.status === 'draft' || tr.status === 'under-review')
          .map((tr) => ({ ...tr })),
      },
    ];
    this.data.findings = snap.findings;
    this.data.hypotheses = snap.hypotheses;
    this.data.experiments = snap.experiments;
    this.data.learningRecords = snap.learningRecords;
    this.data.actionProposals = snap.actionProposals;
    this.data.v15Retention.events = snap.v15Events;
    this.data.v15Retention.frictionHypotheses = snap.v15Hypotheses;
    this.data.v15Retention.retentionFindings = snap.v15Findings;
    this.data.v15Retention.bookmarks = snap.v15Bookmarks;
    this.data.v17Audience.classifications = snap.v17Classifications;
    this.data.v17Audience.translations = snap.v17Translations;
    this.data.v17Audience.findings = snap.v17Findings;
    this.data.v17Audience.handoffProposals = snap.v17Handoffs;
    this.data.v17Audience.segments = snap.v17Segments;
    this.data.v16Opportunities.opportunities = snap.v16Opportunities;
    this.data.v16Opportunities.economicsScenarios = snap.v16Scenarios;
    this.data.v16Opportunities.priorityPolicies = snap.v16Policies;
    this.data.v16Opportunities.validationProposals = snap.v16Proposals;
    this.data.v16Opportunities.handoffs = snap.v16Handoffs;
    this.data.v16Opportunities.hardGates = snap.v16Gates;
    this.data.v18Experiments.hypotheses = snap.v18Hypotheses;
    const lockedProtocols = this.data.v18Experiments.protocols.filter((p) => p.status === 'locked');
    const lockedKeys = new Set(lockedProtocols.map((p) => `${p.id}@${p.revisionId}`));
    this.data.v18Experiments.protocols = [
      ...lockedProtocols,
      ...snap.v18DraftProtocols.filter((p) => !lockedKeys.has(`${p.id}@${p.revisionId}`)),
    ];
    this.data.v18Experiments.samplePlans = snap.v18SamplePlans;
    this.data.v18Experiments.handoffs = snap.v18Handoffs;
    this.data.v18Experiments.learningCandidates = snap.v18LearningCandidates;
    const promotedCands = this.data.v19Learning.candidates.filter((c) => c.status === 'promoted');
    const promotedCandIds = new Set(promotedCands.map((c) => c.id));
    this.data.v19Learning.candidates = [
      ...promotedCands,
      ...snap.v19Candidates.filter((c) => !promotedCandIds.has(c.id)),
    ];
    const nonDraftRevisions = this.data.v19Learning.revisions.filter((r) => r.status !== 'draft');
    const nonDraftRevIds = new Set(nonDraftRevisions.map((r) => r.id));
    this.data.v19Learning.revisions = [
      ...nonDraftRevisions,
      ...snap.v19DraftRevisions.filter((r) => !nonDraftRevIds.has(r.id)),
    ];
    this.data.v19Learning.envelopes = snap.v19Envelopes;
    const nonDraftPlaybooks = this.data.v19Learning.playbooks.filter((pb) => pb.status !== 'draft');
    const nonDraftPbIds = new Set(nonDraftPlaybooks.map((pb) => pb.id));
    this.data.v19Learning.playbooks = [
      ...nonDraftPlaybooks,
      ...snap.v19DraftPlaybooks.filter((pb) => !nonDraftPbIds.has(pb.id)),
    ];
    const finalizedTransfers = this.data.v19Learning.transferRequests.filter(
      (tr) => tr.status !== 'draft' && tr.status !== 'under-review',
    );
    const finalizedTrIds = new Set(finalizedTransfers.map((tr) => tr.id));
    this.data.v19Learning.transferRequests = [
      ...finalizedTransfers,
      ...snap.v19DraftTransferRequests.filter((tr) => !finalizedTrIds.has(tr.id)),
    ];
    this.notify('info', `Redid local Analyze draft (${snap.label}).`);
  }

  private guardWritable(action: string): boolean {
    if (!this.scopedSession || !this.readOnly) return true;
    this.notify(
      'warning',
      `Project is read-only (Paused, Completed, or Cancelled). Resume the project before ${action}.`,
    );
    return false;
  }

  enterScopedWorkspace(params: {
    workspaceId: string;
    workspaceName: string;
    niche?: string;
    projectId?: string | null;
    projectTitle?: string | null;
    readOnly?: boolean;
  }) {
    const existing = this.workspaces.find((w) => w.id === params.workspaceId);
    const nextProjectId = params.projectId ?? null;
    const nextProjectTitle = params.projectTitle ?? null;
    const nextReadOnly = Boolean(params.readOnly);
    if (!existing) {
      this.workspaces = [
        ...this.workspaces,
        {
          id: params.workspaceId,
          name: params.workspaceName,
          projectId: nextProjectId ?? params.workspaceId,
          projectTitle: nextProjectTitle ?? params.workspaceName,
          seriesLabel: params.niche?.trim() || 'Session workspace · zero fabricated telemetry',
        },
      ];
    }
    if (this.activeWorkspaceId !== params.workspaceId) {
      this.switchWorkspace(params.workspaceId);
    }
    if (!this.scopedSession) this.scopedSession = true;
    if (this.scopedProjectId !== nextProjectId) this.scopedProjectId = nextProjectId;
    if (this.scopedProjectTitle !== nextProjectTitle) this.scopedProjectTitle = nextProjectTitle;
    if (this.readOnly !== nextReadOnly) this.readOnly = nextReadOnly;
  }

  leaveScopedWorkspace() {
    if (!this.scopedSession) return;
    this.scopedSession = false;
    this.scopedProjectId = null;
    this.scopedProjectTitle = null;
    this.readOnly = false;
    this.scopedReleaseRefs = [];
    if (!ANALYZE_WORKSPACES.some((w) => w.id === this.activeWorkspaceId)) {
      this.switchWorkspace('VAS');
    }
  }

  syncScopedReleaseEvidence(refs: readonly ScopedReleaseEvidenceRef[]) {
    if (!this.scopedSession) return;
    const wsId = this.activeWorkspaceId;
    const filtered = refs.filter(
      (r) =>
        r.workspaceId === wsId && (!this.scopedProjectId || r.projectId === this.scopedProjectId),
    );
    const currentSig = this.scopedReleaseRefs
      .map((r) => `${r.releaseRevisionId}:${r.publicationOutcome}:${r.verificationState}`)
      .join('|');
    const nextSig = filtered
      .map((r) => `${r.releaseRevisionId}:${r.publicationOutcome}:${r.verificationState}`)
      .join('|');
    if (currentSig === nextSig) return;

    this.scopedReleaseRefs = [...filtered];
    const projected = filtered.map(projectScopedPublicationFromReleaseRef);
    const nonProjected = this.data.publications.filter(
      (p) => !(p.workspaceId === wsId && p.publicationId.startsWith('pub-rel-')),
    );
    this.data.publications = [...nonProjected, ...projected];
    if (
      projected.length > 0 &&
      !this.workspacePublications.some((p) => p.publicationId === this.selectedPublicationId)
    ) {
      this.selectedPublicationId = projected[0].publicationId;
    }
  }

  draftScopedReleaseHypothesis(params: {
    releaseRevisionId: string;
    title?: string;
    statement?: string;
  }): { ok: boolean; hypothesisId?: string; reason?: string } {
    if (!this.guardWritable('drafting an experiment hypothesis')) {
      return { ok: false, reason: 'Project is read-only.' };
    }
    const ref = this.scopedReleaseRefs.find(
      (r) => r.releaseRevisionId === params.releaseRevisionId,
    );
    if (!ref) {
      const msg = 'No canonical Channels release reference found for this workspace/project.';
      this.notify('warning', msg);
      return { ok: false, reason: msg };
    }
    const dup = this.data.v18Experiments.hypotheses.find(
      (h) =>
        h.workspaceId === this.activeWorkspace.id &&
        h.sourceFindingRefs.some((f) => f.entityId === ref.releaseRevisionId),
    );
    if (dup) {
      const msg = `Hypothesis ${dup.id} is already drafted for release ${ref.releaseRevisionId}.`;
      this.notify('warning', msg);
      return { ok: false, reason: msg };
    }
    this.pushUndo(`Draft scoped hypothesis for ${ref.releaseRevisionId}`);
    const hyp = buildScopedExperimentHypothesisDraft({
      workspaceId: this.activeWorkspace.id,
      projectId: this.scopedProjectId,
      releaseRef: ref,
      title: params.title ?? `Packaging clarity test for ${ref.title}`,
      statement:
        params.statement ??
        `Testing whether an outcome-focused packaging variant improves viewer click-through over baseline release ${ref.releaseRevisionId} once external telemetry is imported.`,
      idSuffix: String(++this.seq),
    });
    this.data.v18Experiments.hypotheses = [...this.data.v18Experiments.hypotheses, hyp];
    this.selectedHypothesisV18Id = hyp.id;
    this.notify(
      'success',
      `Drafted hypothesis ${hyp.id} pinned to canonical release ${ref.releaseRevisionId} (zero fabricated metrics).`,
    );
    return { ok: true, hypothesisId: hyp.id };
  }

  logScopedReleaseLearningCandidate(params: {
    releaseRevisionId: string;
    title?: string;
    statement?: string;
  }): { ok: boolean; candidateId?: string; reason?: string } {
    if (!this.guardWritable('logging a learning candidate')) {
      return { ok: false, reason: 'Project is read-only.' };
    }
    const ref = this.scopedReleaseRefs.find(
      (r) => r.releaseRevisionId === params.releaseRevisionId,
    );
    if (!ref) {
      const msg = 'No canonical Channels release reference found for this workspace/project.';
      this.notify('warning', msg);
      return { ok: false, reason: msg };
    }
    const dup = this.data.v19Learning.candidates.find(
      (c) =>
        c.workspaceId === this.activeWorkspace.id && c.sourceRef.entityId === ref.releaseRevisionId,
    );
    if (dup) {
      const msg = `Learning candidate ${dup.id} is already logged for release ${ref.releaseRevisionId}.`;
      this.notify('warning', msg);
      return { ok: false, reason: msg };
    }
    this.pushUndo(`Log learning candidate for ${ref.releaseRevisionId}`);
    const cand = buildScopedLearningCandidateDraft({
      workspaceId: this.activeWorkspace.id,
      projectId: this.scopedProjectId,
      releaseRef: ref,
      title: params.title ?? `Release workflow observation · ${ref.title}`,
      statement:
        params.statement ??
        `Release ${ref.releaseRevisionId} completed governed staging and simulated receipt on ${ref.targetChannelRef}; empirical audience outcome awaits real telemetry import.`,
      idSuffix: String(++this.seq),
    });
    this.data.v19Learning.candidates = [...this.data.v19Learning.candidates, cand];
    this.selectedLearningCandidateId = cand.id;
    this.notify(
      'success',
      `Logged candidate learning ${cand.id} (awaiting human review; never auto-promoted, zero fabricated telemetry).`,
    );
    return { ok: true, candidateId: cand.id };
  }

  switchWorkspace(workspaceId: ID) {
    const ws = this.workspaces.find((w) => w.id === workspaceId);
    if (!ws) return;
    this.activeWorkspaceId = ws.id;
    this.platformFilter = 'all';
    this.formatFilter = 'all';
    const firstPub = this.data.publications.find((p) => p.workspaceId === ws.id);
    this.selectPublication(firstPub?.publicationId ?? '');
    const firstAudSnap = this.data.v17Audience.snapshots.find((s) => s.workspaceId === ws.id);
    const secondAudSnap = this.data.v17Audience.snapshots.filter((s) => s.workspaceId === ws.id)[1];
    this.selectedAudienceSnapshotId = firstAudSnap?.id ?? '';
    this.comparisonAudienceSnapshotId = secondAudSnap?.id ?? firstAudSnap?.id ?? '';
    const firstSeg = this.data.v17Audience.segments.find((s) => s.workspaceId === ws.id);
    this.selectedAudienceSegmentId =
      ws.id === 'VAS' ? 'seg-beh-series-followers' : (firstSeg?.id ?? '');
    const firstFnd = this.data.v17Audience.findings.find((f) => f.workspaceId === ws.id);
    this.selectedAudienceFindingId = firstFnd?.id ?? '';
    const firstOppV16 = this.data.v16Opportunities.opportunities.find(
      (o) => o.workspaceId === ws.id,
    );
    this.selectedOpportunityV16Id = firstOppV16?.id ?? '';
    const firstExpV18 = this.data.v18Experiments.experiments.find((e) => e.workspaceId === ws.id);
    this.selectedExperimentV18Id = firstExpV18?.id ?? '';
    const firstHypV18 = this.data.v18Experiments.hypotheses.find((h) => h.workspaceId === ws.id);
    this.selectedHypothesisV18Id = firstHypV18?.id ?? '';
    // Section 16.3 Workspace Switching Isolation: clear inaccessible selections, batches, packets, and playbooks!
    const authAfterSwitch = filterAuthorizedKnowledge({
      viewerWorkspaceId: ws.id,
      viewerProjectId: ws.projectId,
      identities: this.data.v19Learning.identities,
      revisions: this.data.v19Learning.revisions,
      grants: this.data.v19Learning.sharingGrants,
      approvedGlobalReceiptIds: this.data.v19Learning.approvedGlobalReceiptIds,
      referenceClockIso: this.referenceClock,
    });
    const firstAuthLearning = authAfterSwitch[0]?.identity.id ?? '';
    this.selectedLearningV19Id = firstAuthLearning;
    this.selectedLearningId = firstAuthLearning;
    this.selectedLearningIdsBatch = [];
    const firstCand = this.data.v19Learning.candidates.find((c) => c.workspaceId === ws.id);
    this.selectedLearningCandidateId = firstCand?.id ?? '';
    const firstPb = this.data.v19Learning.playbooks.find((pb) => {
      const pbWs =
        pb.scope.level === 'shared' || pb.scope.level === 'global'
          ? pb.scope.originWorkspaceId
          : pb.scope.workspaceId;
      return pbWs === ws.id;
    });
    this.selectedPlaybookRevisionId = firstPb?.id ?? '';
    const firstPkt = this.data.v19Learning.contextPackets.find((p) => p.workspaceId === ws.id);
    this.selectedContextPacketId = firstPkt?.id ?? '';
    this.learningSimDomain =
      ws.id === 'vas-workspace' ? 'technical-education' : 'science-documentary';
    this.learningSimAudienceLevel = ws.id === 'vas-workspace' ? 'intermediate' : 'general-science';
    this.notify('info', `Switched Analyze to isolated workspace "${ws.name}".`);
  }

  selectPublication(publicationId: ID) {
    this.selectedPublicationId = publicationId;
    this.selectedRetentionBinIndex = 0;
    this.zoomRangeMs = null;
    const snap = this.data.v15Retention.snapshots.find((s) => s.publicationId === publicationId);
    this.selectedSnapshotId = snap?.id ?? '';
    const base = this.data.v15Retention.baselineCurves.find(
      (b) => b.publicationId === publicationId,
    );
    this.selectedRetentionBaselineId = base?.id ?? '';
    const ev = this.data.v15Retention.events.find((e) => e.publicationId === publicationId);
    if (ev) {
      this.selectedRetentionEventId = ev.id;
      this.selectedRangeMs = { ...ev.range };
      this.retentionCursorMs = ev.defaultFocusMs;
    } else {
      this.selectedRetentionEventId = '';
      this.selectedRangeMs = { startMs: 0, endMs: 60_000 };
      this.retentionCursorMs = 0;
    }
  }

  selectRetentionEvent(eventId: ID) {
    const ev = this.publicationV15Events.find((e) => e.id === eventId);
    if (!ev) return;
    this.selectedRetentionEventId = ev.id;
    this.selectedRangeMs = { ...ev.range };
    this.retentionCursorMs = ev.defaultFocusMs;
    this.inspectorTab = 'retention-evidence';
  }

  seekRetentionCursor(ms: number) {
    const dur = this.activePublication?.durationMs ?? 999_000;
    const clamped = Math.max(0, Math.min(dur - 1, Math.round(ms)));
    this.retentionCursorMs = clamped;
    const smp = this.activeSnapshotSamples.find(
      (s) => clamped >= s.range.startMs && clamped < s.range.endMs,
    );
    if (smp) {
      this.selectedRangeMs = { ...smp.range };
    }
    const matchingEv = this.publicationV15Events.find(
      (e) => clamped >= e.range.startMs && clamped <= e.range.endMs,
    );
    if (matchingEv) {
      this.selectedRetentionEventId = matchingEv.id;
    }
    const v14Idx = this.activeRetentionSeries?.points.findIndex(
      (p) => clamped >= p.startMs && clamped < p.endMs,
    );
    if (v14Idx !== undefined && v14Idx >= 0) {
      this.selectedRetentionBinIndex = v14Idx;
    }
  }

  selectCriticalSegment(segmentId: ID) {
    const seg = this.activeCriticalSegments.find((s) => s.id === segmentId);
    if (!seg) return;
    this.selectedRangeMs = { ...seg.range };
    this.retentionCursorMs =
      seg.linkedEventId === 'RET-018'
        ? 360_000
        : Math.round((seg.range.startMs + seg.range.endMs) / 2);
    if (seg.linkedEventId) {
      this.selectedRetentionEventId = seg.linkedEventId;
    }
    this.inspectorTab = 'retention-evidence';
  }

  zoomToSelectedRange() {
    const dur = this.activePublication?.durationMs ?? 999_000;
    const pad = 60_000;
    const startMs = Math.max(0, this.selectedRangeMs.startMs - pad);
    const endMs = Math.min(dur, this.selectedRangeMs.endMs + pad);
    if (endMs - startMs >= 30_000) {
      this.zoomRangeMs = { startMs, endMs };
    }
  }

  panRetentionZoom(direction: -1 | 1) {
    if (!this.zoomRangeMs) return;
    const dur = this.activePublication?.durationMs ?? 999_000;
    const span = this.zoomRangeMs.endMs - this.zoomRangeMs.startMs;
    const shift = Math.round(span * 0.25) * direction;
    let startMs = this.zoomRangeMs.startMs + shift;
    let endMs = this.zoomRangeMs.endMs + shift;
    if (startMs < 0) {
      startMs = 0;
      endMs = span;
    }
    if (endMs > dur) {
      endMs = dur;
      startMs = Math.max(0, dur - span);
    }
    this.zoomRangeMs = { startMs, endMs };
  }

  resetRetentionZoom() {
    this.zoomRangeMs = null;
  }

  updateRetentionEventReview(eventId: ID, nextStatus: DiagnosticReviewStatus, rationale?: string) {
    const ev = this.data.v15Retention.events.find((e) => e.id === eventId);
    if (!ev) return false;
    if (nextStatus === 'dismissed' && (!rationale || !rationale.trim())) {
      this.notify(
        'error',
        'Dismissing a retention event requires an explicit analytical rationale.',
      );
      return false;
    }
    this.pushUndo(`Update ${eventId} review → ${nextStatus}`);
    this.data.v15Retention.events = this.data.v15Retention.events.map((e) =>
      e.id === eventId
        ? {
            ...e,
            revisionId: `ev-rev-${++this.seq}`,
            reviewStatus: nextStatus,
            dismissalRationale:
              nextStatus === 'dismissed' ? rationale?.trim() : e.dismissalRationale,
          }
        : e,
    );
    this.notify('success', `Updated event ${eventId} review status to "${nextStatus}".`);
    return true;
  }

  saveRetentionBookmark(note: string) {
    const pub = this.activePublication;
    const snap = this.activeRetentionSnapshot;
    if (!pub || !snap) return;
    this.pushUndo(`Bookmark interval on ${pub.title}`);
    const bm: EvidenceBookmark = {
      id: `bmk-${++this.seq}`,
      workspaceId: pub.workspaceId,
      publicationId: pub.publicationId,
      publishedArtifactRef: pub.publishedArtifactRef,
      snapshotRef: { entityId: snap.id, revisionId: snap.revisionId },
      range: { ...this.selectedRangeMs },
      metricRef: snap.metricDefinitionRef,
      eventId: this.selectedV15Event?.id,
      baselineRef: this.activeRetentionBaselineCurve
        ? {
            entityId: this.activeRetentionBaselineCurve.id,
            revisionId: this.activeRetentionBaselineCurve.revisionId,
          }
        : undefined,
      note:
        note.trim() ||
        `Saved analytical interval around ${Math.round(this.retentionCursorMs / 1000)}s.`,
      createdAt: this.referenceClock,
    };
    this.data.v15Retention.bookmarks = [bm, ...this.data.v15Retention.bookmarks];
    this.notify(
      'success',
      `Bookmarked interval [${Math.round(bm.range.startMs / 1000)}s–${Math.round(bm.range.endMs / 1000)}s] (context reference only — source media never duplicated).`,
    );
  }

  addCompetingFrictionHypothesis(input: {
    dimension: FrictionDimension;
    title: string;
    statement: string;
    suggestedTest: string;
  }) {
    const ev = this.selectedV15Event;
    if (!ev || !input.statement.trim()) return;
    this.pushUndo(`Add competing hypothesis on ${ev.id}`);
    const hyp: FrictionHypothesis = {
      id: `hyp-custom-${++this.seq}`,
      revisionId: 'fh-rev-1',
      eventId: ev.id,
      dimension: input.dimension,
      title: input.title.trim() || `${input.dimension} hypothesis`,
      statement: input.statement.trim(),
      supportingEvidenceIds: [],
      contradictingEvidenceIds: [],
      missingMeasurements: ['Controlled replication or additional telemetry required'],
      alternativeExplanations: ['Unadjusted traffic-source or topic complexity variation'],
      whatCouldChallengeIt: 'Controlled switchback or A/B experiment showing null retention delta.',
      evidenceStatus: 'plausible',
      suggestedTest:
        input.suggestedTest.trim() || 'Design controlled experiment in Experiments Lab.',
      recommendedDestinationModule: 'experiments',
      reviewStatus: 'proposed',
      causalityEstablished: false,
    };
    this.data.v15Retention.frictionHypotheses = [hyp, ...this.data.v15Retention.frictionHypotheses];
    this.notify(
      'success',
      `Added competing "${input.dimension}" hypothesis to ${ev.id} (causalityEstablished = false).`,
    );
  }

  createRetentionBridgeProposal(
    destinationKey:
      | 'story-intelligence'
      | 'teaching-flow'
      | 'script'
      | 'storyboard'
      | 'studio'
      | 'channels'
      | 'experiments'
      | 'learning'
      | 'ai-system'
      | 'series-studio',
    suggestedAction?: string,
  ) {
    const pub = this.activePublication;
    const snap = this.activeRetentionSnapshot;
    const ev = this.selectedV15Event;
    if (!pub || !snap || !ev) return false;

    const passport =
      this.data.passports.find((p) => p.workspaceId === pub.workspaceId) ?? this.data.passports[0];
    const primaryHyp = this.activeEventHypothesesEval.scopedHypotheses[0];

    const prep = prepareRetentionActionProposal({
      id: `ap-ret-${++this.seq}`,
      publication: pub,
      binding: this.activeRevisionBinding,
      snapshot: snap,
      event: ev,
      hypothesis: primaryHyp,
      evidencePassportId: passport.id,
      baselineRef: this.activeRetentionBaselineCurve
        ? {
            entityId: this.activeRetentionBaselineCurve.id,
            revisionId: this.activeRetentionBaselineCurve.revisionId,
          }
        : undefined,
      destinationKey,
      targetRef: pub.productionRevisionRef,
      currentCanonicalTargetRevisionId: pub.productionRevisionRef.revisionId,
      suggestedAction,
    });

    if (prep.status !== 'ok') {
      this.notify('error', prep.reasons[0]);
      return false;
    }

    this.pushUndo(`Prepare ${destinationKey} bridge proposal for ${ev.id}`);
    this.data.actionProposals = [prep.value, ...this.data.actionProposals];
    this.selectedProposalId = prep.value.id;
    this.inspectorTab = 'action-gateway';
    this.rightDrawerOpen = true;
    this.notify(
      'success',
      `Prepared approval-gated Evidence-to-Action proposal for "${destinationKey}" (upstream artifacts remain untouched).`,
    );
    return true;
  }

  toggleRetentionCouncilSpecialist(specialistId: ID) {
    if (this.activeExtraRetentionCouncilIds.includes(specialistId)) {
      this.activeExtraRetentionCouncilIds = this.activeExtraRetentionCouncilIds.filter(
        (id) => id !== specialistId,
      );
    } else {
      this.activeExtraRetentionCouncilIds = [...this.activeExtraRetentionCouncilIds, specialistId];
    }
  }

  toggleOverlayLayer(layer: SemanticLayerKind) {
    if (this.enabledOverlays.includes(layer)) {
      this.enabledOverlays = this.enabledOverlays.filter((l) => l !== layer);
    } else {
      this.enabledOverlays = [...this.enabledOverlays, layer];
    }
  }

  createFindingFromSelectedRetentionBin(customHypothesis: string) {
    const pub = this.activePublication;
    const pt = this.activeRetentionSeries?.points[this.selectedRetentionBinIndex];
    if (!pub || !pt) return;
    this.pushUndo('Create evidence-linked retention finding');
    const id = `fnd-bin-${++this.seq}`;
    const startSec = Math.round(pt.startMs / 1000);
    const endSec = Math.round(pt.endMs / 1000);
    const passport =
      this.data.passports.find((p) => p.workspaceId === pub.workspaceId) ?? this.data.passports[0];

    const finding: AnalyticalFinding = {
      id,
      revisionId: 'fnd-rev-1',
      workspaceId: pub.workspaceId,
      title: `Retention Observation [${startSec}s–${endSec}s] on ${pub.title}`,
      analystRef: 'an-spec-retention',
      publicationIds: [pub.publicationId],
      timeRangeMs: { startMs: pt.startMs, endMs: pt.endMs },
      observation:
        pt.value === null
          ? `Bin [${startSec}s–${endSec}s] is missing in platform telemetry (preserved as gap).`
          : `Observed ${pt.value}% in bin [${startSec}s–${endSec}s] on published artifact ${pub.publishedArtifactRef.entityId}@${pub.publishedArtifactRef.revisionId}.`,
      evidencePassportId: passport.id,
      hypothesis:
        customHypothesis.trim() ||
        'Test pacing or concrete visual anchoring in subsequent episode without altering verified claims.',
      alternativeExplanations: ['Traffic-source mix or chapter-marker navigation shift.'],
      confounderRefs: [],
      attributionLevel: 'causal-hypothesis',
      status: 'needs-investigation',
      limitations: ['Coarse platform measurement bin; requires controlled experiment to confirm.'],
      proposedInvestigation: 'Promote to Creative Experimentation Lab for controlled test design.',
    };

    this.data.findings = [finding, ...this.data.findings];
    this.selectedFindingId = id;
    this.inspectorTab = 'evidence-passport';
    this.notify('success', `Created evidence-linked AnalyticalFinding "${finding.title}".`);
  }

  createExperimentDraftFromFinding(findingId: ID) {
    const fnd = this.data.findings.find((f) => f.id === findingId);
    if (!fnd) return;
    this.pushUndo(`Draft experiment from finding "${fnd.title}"`);
    const expId = `exp-draft-${++this.seq}`;
    const hypId = `hyp-${this.seq}`;
    const hyp: AnalyticalHypothesis = {
      id: hypId,
      revisionId: 'hyp-rev-1',
      workspaceId: fnd.workspaceId,
      findingId: fnd.id,
      statement: fnd.hypothesis ?? fnd.observation,
      rationale: fnd.interpretation ?? 'Derived from reviewed retention observation.',
      targetPublicationId: fnd.publicationIds[0] ?? this.selectedPublicationId,
      createdAt: this.referenceClock,
    };
    const design: ExperimentDesign = {
      id: expId,
      revisionId: 'exp-rev-1',
      workspaceId: fnd.workspaceId,
      title: `Experiment Draft — ${fnd.title.slice(0, 56)}`,
      category: 'example-placement',
      hypothesisRef: { entityId: hypId, revisionId: 'hyp-rev-1' },
      hypothesisStatement: hyp.statement,
      designKind: 'sequential-switchback',
      lifecycleState: 'draft',
      responsibleExecutionModule: 'Studio',
      populationScope: 'Matched long-form episode segments',
      experimentalUnit: 'Episode explanation block',
      assignmentMethod: 'Balanced switchback across upcoming episodes',
      variants: [
        {
          id: `${expId}-ctrl`,
          label: 'Control: Current Exposition Order',
          role: 'control',
          artifactRefs: [{ entityId: 'BLK-03-01', revisionId: 'rev-4' }],
          description: 'Baseline production sequence.',
          simulatedExposureCount: 0,
          primaryMetricValue: null,
          guardrailPassed: true,
        },
        {
          id: `${expId}-treat`,
          label: 'Treatment: Concrete Visual Analog Before Definition',
          role: 'treatment',
          artifactRefs: [{ entityId: 'BLK-03-01', revisionId: 'rev-4' }],
          description: 'Inserts concrete visual cue first while preserving claim caveats.',
          simulatedExposureCount: 0,
          primaryMetricValue: null,
          guardrailPassed: true,
        },
      ],
      primaryMetricRef: { entityId: 'avg-pct-viewed', revisionId: 'yt-v2026.2' },
      primaryMetricUnit: '%',
      secondaryMetricRefs: [{ entityId: 'completion-rate', revisionId: 'yt-v2026.2' }],
      guardrails: [
        {
          id: `grd-${this.seq}`,
          ruleDescription: 'Preserve full Research Lab claim accuracy and accessibility captions.',
          blocking: true,
          violatedInSimulation: false,
        },
      ],
      sampleRequirement: '>= 4 episode blocks per arm',
      minimumPerVariantSample: 4,
      stoppingRule: 'Complete 8-block switchback schedule',
      stoppingRuleSatisfied: false,
      contaminationDetected: false,
      postHocMetricSwitched: false,
      expectedPracticalRelevance: '+4.0 pp segment retention',
      confounderRefs: fnd.confounderRefs,
    };

    this.data.hypotheses = [hyp, ...this.data.hypotheses];
    this.data.experiments = [design, ...this.data.experiments];
    this.selectedExperimentId = expId;
    this.notify(
      'success',
      `Drafted structured ExperimentDesign "${design.title}" (awaiting validity check & human approval).`,
    );
  }

  approveAndSimulateExperiment(experimentId: ID) {
    const exp = this.data.experiments.find((e) => e.id === experimentId);
    if (!exp) return false;
    const preflight = validateExperimentDesign(exp);
    if (!preflight.valid) {
      this.notify('error', `Validity Preflight Blocked: ${preflight.errors[0]}`);
      return false;
    }
    this.pushUndo(`Approve & simulate experiment "${exp.title}"`);
    this.data.experiments = this.data.experiments.map((e) =>
      e.id === experimentId
        ? {
            ...e,
            lifecycleState: 'completed-simulated',
            approvalRef: `auth-an-${++this.seq}`,
            stoppingRuleSatisfied: true,
            variants: e.variants.map((v) =>
              v.role === 'control'
                ? {
                    ...v,
                    simulatedExposureCount: e.minimumPerVariantSample,
                    primaryMetricValue: 46.8,
                  }
                : {
                    ...v,
                    simulatedExposureCount: e.minimumPerVariantSample,
                    primaryMetricValue: 52.1,
                  },
            ),
          }
        : e,
    );
    this.notify(
      'success',
      `Approved "${exp.title}" and evaluated fixture-based simulation results (no live platform deployment).`,
    );
    return true;
  }

  validateLearningRecordStatus(recordId: ID) {
    this.pushUndo('Validate scoped LearningRecord');
    this.data.learningRecords = this.data.learningRecords.map((r) =>
      r.id === recordId && r.status !== 'retracted'
        ? {
            ...r,
            status: 'validated',
            reviewedByUserId: 'Dr. Musab',
            reviewedAt: this.referenceClock,
          }
        : r,
    );
    this.notify('success', `Validated scoped LearningRecord "${recordId}".`);
  }

  supersedeDriftedLearningRecord(recordId: ID) {
    const oldRec = this.data.learningRecords.find((r) => r.id === recordId);
    if (!oldRec) return;
    this.pushUndo(`Supersede drifted LearningRecord "${oldRec.title}"`);
    const newRevId = `lr-rev-${++this.seq}`;
    const newId = `${oldRec.id}-v2`;

    const replacement: LearningRecord = {
      ...oldRec,
      id: newId,
      revisionId: newRevId,
      previousRevisionId: oldRec.revisionId,
      title:
        'Match Cold-Open Duration (15–45s) to Visual Stakes Clarity Rather Than Rigid Time Cap',
      conditionalGuidance:
        'Allow 30–45s atmospheric documentary cold opens when visual stakes progress clearly; reserve <15s hooks for fast topical updates.',
      contradictoryEvidenceIds: [],
      status: 'validated',
      reviewedByUserId: 'Dr. Musab',
      reviewedAt: this.referenceClock,
      reviewDueAt: '2027-06-01T12:00:00Z',
    };

    this.data.learningRecords = [
      replacement,
      ...this.data.learningRecords.map((r) =>
        r.id === recordId
          ? { ...r, status: 'superseded' as const, supersededByRevisionId: newRevId }
          : r,
      ),
    ];
    this.selectedLearningId = newId;
    this.notify(
      'success',
      `Superseded "${oldRec.id}" (preserved in history) with conditional revision "${newId}@${newRevId}".`,
    );
  }

  simulateEvidenceInvalidation(evidenceId: ID) {
    this.pushUndo(`Invalidate evidence ${evidenceId}`);
    const res = propagateEvidenceInvalidation({
      invalidatedEvidenceId: evidenceId,
      records: this.data.learningRecords,
      results: this.data.experimentResults,
    });
    this.data.learningRecords = [...res.updatedRecords];
    this.notify(
      'warning',
      `Evidence "${evidenceId}" marked stale: Learning Drift Sentinel flagged ${res.affectedLearningIds.length} dependent LearningRecord(s) as review-required.`,
    );
  }

  refreshStaleProposalTarget(proposalId: ID) {
    const prop = this.data.actionProposals.find((p) => p.id === proposalId);
    if (!prop || !prop.targetRef || !prop.currentCanonicalTargetRevisionId) return;
    this.pushUndo(`Re-align stale ActionProposal "${prop.title}"`);
    this.data.actionProposals = this.data.actionProposals.map((p) =>
      p.id === proposalId
        ? {
            ...p,
            revisionId: `ap-rev-${++this.seq}`,
            targetRef: { ...p.targetRef!, revisionId: p.currentCanonicalTargetRevisionId! },
            status: 'reviewed',
          }
        : p,
    );
    this.notify(
      'info',
      `Renewed review of "${prop.title}" against canonical target revision ${prop.currentCanonicalTargetRevisionId}.`,
    );
  }

  approveActionProposalForHandoff(proposalId: ID) {
    const prop = this.data.actionProposals.find((p) => p.id === proposalId);
    if (!prop) return false;
    const check = validateActionHandoff(prop, this.activeWorkspace.id);
    if (!check.valid) {
      this.notify('error', `Handoff Blocked: ${check.blockingReasons[0]}`);
      return false;
    }
    this.pushUndo(`Approve handoff preview "${prop.title}"`);
    this.data.actionProposals = this.data.actionProposals.map((p) =>
      p.id === proposalId ? { ...p, status: 'handoff-prepared' } : p,
    );
    this.selectedProposalId = proposalId;
    this.handoffModalOpen = true;
    this.notify(
      'success',
      `Prepared non-destructive cross-module handoff preview for "${prop.destinationModule}" (upstream records remain untouched until owner module accepts).`,
    );
    return true;
  }

  createOpportunityProposal(opportunityId: ID) {
    const opp = this.data.opportunities.find((o) => o.id === opportunityId);
    if (!opp) return;
    this.pushUndo(`Prepare opportunity proposal "${opp.title}"`);
    const id = `ap-opp-${++this.seq}`;
    const hrefMap: Record<ActionProposal['destinationModule'], string> = {
      idea: '/pre-production/ideas',
      research: '/pre-production/research/discovery',
      script: '/pre-production/script',
      storyboard: '/pre-production/storyboard',
      'story-intelligence': '/pre-production/story/narrative-structure',
      'creative-workflows': '/pre-production/creative-workflows/editor',
      studio: '/studio/execution-hub',
      channels: '/channels',
      'series-studio': '/series-studio/builder',
      strategy: '/strategy',
    };
    const prop = prepareActionProposal({
      id,
      workspaceId: opp.workspaceId,
      title: `Opportunity Handoff — ${opp.title}`,
      destinationModule: opp.destinationModule,
      destinationHref: hrefMap[opp.destinationModule],
      evidenceIds: [this.data.passports[0].id],
      findingRefs: [],
      learningRecordRefs: [],
      summary: opp.suggestedExperimentTitle,
      rationale: opp.observedPattern,
      expectedBenefit: 'Test high-fit pattern under controlled production conditions.',
      uncertainties: opp.alternativeExplanations,
      qualityGuardrails: [
        'Preserve factual verification and original creative voice; never clone competitors blindly.',
      ],
    });
    this.data.actionProposals = [prop, ...this.data.actionProposals];
    this.selectedProposalId = id;
    this.inspectorTab = 'action-gateway';
    this.rightDrawerOpen = true;
    this.notify(
      'success',
      `Prepared reviewable Opportunity Proposal for "${opp.destinationModule}".`,
    );
  }

  // ============================================================================
  // AUDIENCE V17 LOCAL DRAFT & REVIEW ACTIONS (Sections 13.7, 25, 28 & 29)
  // ============================================================================

  selectAudienceSegment(segmentId: ID) {
    this.selectedAudienceSegmentId = segmentId;
    const relatedFinding = this.workspaceAudienceFindings.find((f) =>
      f.segmentRefs.some((sr) => sr.segmentId === segmentId),
    );
    if (relatedFinding) {
      this.selectedAudienceFindingId = relatedFinding.id;
    }
    this.inspectorTab = 'audience-evidence';
  }

  selectAudienceFinding(findingId: ID) {
    this.selectedAudienceFindingId = findingId;
    this.inspectorTab = 'audience-evidence';
  }

  toggleAudienceCohortBookmark(segmentId: ID) {
    const seg = this.data.v17Audience.segments.find(
      (s) =>
        s.id === segmentId &&
        s.workspaceId === this.activeWorkspace.id &&
        s.definitionVersion !== 'yt-reg-v1',
    );
    if (!seg) return;
    this.pushUndo(`Toggle bookmark on cohort "${seg.label}"`);
    this.data.v17Audience.segments = this.data.v17Audience.segments.map((s) =>
      s.id === segmentId &&
      s.workspaceId === this.activeWorkspace.id &&
      s.definitionVersion === seg.definitionVersion
        ? { ...s, bookmarked: !s.bookmarked }
        : s,
    );
    this.notify(
      'info',
      `${seg.bookmarked ? 'Removed bookmark from' : 'Bookmarked'} cohort "${seg.label}" (${seg.definitionVersion}).`,
    );
  }

  correctFeedbackClassification(input: {
    feedbackId: ID;
    classifications: AudienceFeedbackKind[];
    jobRefs: AudienceJobCategory[];
    rationale: string;
  }) {
    const fb = this.workspaceV17FeedbackAll.find((f) => f.id === input.feedbackId);
    if (!fb || input.classifications.length === 0) return false;
    this.pushUndo(`Human review classification on ${fb.id}`);
    const existing = resolveReviewedClassification(
      this.data.v17Audience.classifications,
      input.feedbackId,
    );
    const updated: FeedbackClassification = {
      id: `fcls-human-${++this.seq}`,
      revisionId: `cls-rev-${this.seq}`,
      feedbackRef: fb.id,
      classifications: input.classifications,
      jobRefs: input.jobRefs.length > 0 ? input.jobRefs : (existing?.jobRefs ?? ['understand']),
      themeIds: existing?.themeIds ?? [],
      method: 'human-review',
      rationale:
        input.rationale.trim() ||
        'Human reviewer verified multi-label classification without mutating original redacted excerpt.',
      reviewStatus: 'reviewed',
      limitations: existing?.limitations ?? [],
    };
    this.data.v17Audience.classifications = [updated, ...this.data.v17Audience.classifications];
    this.notify(
      'success',
      `Saved non-destructive human-review classification for ${fb.id} (original redacted comment text preserved).`,
    );
    return true;
  }

  verifyFeedbackTranslation(feedbackId: ID, translatedText: string) {
    const fb = this.workspaceV17FeedbackAll.find((f) => f.id === feedbackId);
    if (!fb || !translatedText.trim()) return false;
    this.pushUndo(`Verify translation on ${fb.id}`);
    const existing = this.data.v17Audience.translations.find((t) => t.feedbackId === feedbackId);
    if (existing) {
      this.data.v17Audience.translations = this.data.v17Audience.translations.map((t) =>
        t.feedbackId === feedbackId
          ? {
              ...t,
              revisionId: `tr-rev-${++this.seq}`,
              translatedText: translatedText.trim(),
              meaningPreservationStatus: 'verified',
              reviewerNote: 'Verified against original dialectal/technical phrasing.',
            }
          : t,
      );
    } else {
      this.data.v17Audience.translations = [
        ...this.data.v17Audience.translations,
        {
          id: `atr-human-${++this.seq}`,
          revisionId: `tr-rev-${this.seq}`,
          feedbackId: fb.id,
          sourceLanguage: fb.language,
          targetLanguage: 'en',
          translatedText: translatedText.trim(),
          meaningPreservationStatus: 'verified',
          reviewerNote: 'Human-verified translation added alongside preserved original text.',
        },
      ];
    }
    this.notify(
      'success',
      `Verified translation for ${fb.id} while keeping original "${fb.language}" excerpt intact.`,
    );
    return true;
  }

  updateAudienceFindingReview(findingId: ID, nextStatus: AudienceReviewStatus) {
    const fnd = this.data.v17Audience.findings.find((f) => f.id === findingId);
    if (!fnd) return false;
    this.pushUndo(`Update AudienceFinding "${fnd.id}" → ${nextStatus}`);
    this.data.v17Audience.findings = this.data.v17Audience.findings.map((f) =>
      f.id === findingId
        ? {
            ...f,
            revisionId: `afnd-rev-${++this.seq}`,
            reviewStatus: nextStatus,
            updatedAt: this.referenceClock,
          }
        : f,
    );
    this.notify('success', `Updated AudienceFinding "${fnd.title}" status to "${nextStatus}".`);
    return true;
  }

  simulateAudienceDefinitionChange(segmentId: ID) {
    this.pushUndo(`Propagate definition drift on ${segmentId}`);
    this.data.v17Audience.findings = [
      ...propagateAudienceDefinitionDrift({
        changedSegmentId: segmentId,
        findings: this.data.v17Audience.findings,
      }),
    ];
    this.notify(
      'warning',
      `Segment "${segmentId}" definition version updated: dependent AudienceFinding(s) marked stale until re-evaluated.`,
    );
  }

  createAudienceBridgeProposal(
    targetModule: AudienceHandoffProposal['targetModule'],
    customSummary?: string,
  ) {
    const finding = this.selectedAudienceFinding;
    if (!finding) return false;

    const audId = `ahp-${++this.seq}`;
    const actId = `ap-aud-${this.seq}`;
    const prep = prepareAudienceHandoffProposal({
      id: audId,
      actionProposalId: actId,
      finding,
      targetModule,
      customSummary,
    });

    if ('reasons' in prep) {
      this.notify('error', `Handoff Blocked: ${prep.reasons[0]}`);
      return false;
    }

    this.pushUndo(`Prepare Audience V17 handoff → ${targetModule}`);
    this.data.v17Audience.handoffProposals = [
      prep.value.audienceProposal,
      ...this.data.v17Audience.handoffProposals,
    ];
    this.data.actionProposals = [prep.value.sharedActionProposal, ...this.data.actionProposals];
    this.selectedProposalId = actId;
    this.inspectorTab = 'action-gateway';
    this.rightDrawerOpen = true;
    this.notify(
      'success',
      `Prepared approval-gated Audience V17 handoff draft to "${targetModule}" (upstream ${targetModule} records remain untouched).`,
    );
    return true;
  }

  approveAudienceHandoffPreview(proposalId: ID) {
    const prop = this.data.v17Audience.handoffProposals.find((hp) => hp.id === proposalId);
    if (!prop) return false;
    const check = validateAudienceHandoff({
      proposal: { ...prop, status: 'approved-for-preview' },
      activeWorkspaceId: this.activeWorkspace.id,
    });
    if (!check.valid) {
      this.notify('error', `Audience Handoff Blocked: ${check.errors[0]}`);
      return false;
    }
    this.pushUndo(`Approve Audience V17 preview "${prop.id}"`);
    this.data.v17Audience.handoffProposals = this.data.v17Audience.handoffProposals.map((hp) =>
      hp.id === proposalId ? { ...hp, status: 'approved-for-preview' } : hp,
    );
    if (prop.linkedActionProposalId) {
      this.approveActionProposalForHandoff(prop.linkedActionProposalId);
    }
    return true;
  }

  // ============================================================================
  // OPPORTUNITIES V16 DECISION, SCENARIO, PRIORITY & HANDOFF ACTIONS (Sections 28–35)
  // ============================================================================

  selectOpportunityV16(opportunityId: ID) {
    this.selectedOpportunityV16Id = opportunityId;
    this.inspectorTab = 'opportunity-decision';
  }

  toggleOpportunityShortlist(opportunityId: ID) {
    const opp = this.data.v16Opportunities.opportunities.find((o) => o.id === opportunityId);
    if (!opp) return;
    this.pushUndo(`Toggle shortlist on ${opp.id}`);
    this.data.v16Opportunities.opportunities = this.data.v16Opportunities.opportunities.map((o) =>
      o.id === opportunityId ? { ...o, shortlisted: !o.shortlisted } : o,
    );
    this.notify(
      'info',
      `${opp.shortlisted ? 'Removed' : 'Added'} "${opp.id}" ${opp.shortlisted ? 'from' : 'to'} local Investment Shortlist (does not reserve Runway resources or authorize spending).`,
    );
  }

  resolveDuplicateCandidateFlag(opportunityId: ID, disposition: 'preserved-distinct' | 'linked') {
    this.pushUndo(`Resolve duplicate check on ${opportunityId}`);
    this.data.v16Opportunities.opportunities = this.data.v16Opportunities.opportunities.map((o) =>
      o.id === opportunityId ? { ...o, duplicateResolution: disposition } : o,
    );
    this.notify(
      'info',
      `Marked duplicate candidate "${opportunityId}" as "${disposition}" without silently merging records.`,
    );
  }

  updateOpportunityHypothesisDraft(opportunityId: ID, hypothesis: string, annotation?: string) {
    const opp = this.data.v16Opportunities.opportunities.find((o) => o.id === opportunityId);
    if (!opp || !hypothesis.trim()) return false;
    this.pushUndo(`Edit draft hypothesis on ${opp.id}`);
    this.data.v16Opportunities.opportunities = this.data.v16Opportunities.opportunities.map((o) =>
      o.id === opportunityId
        ? {
            ...o,
            revisionId: `opp-rev-${++this.seq}`,
            hypothesis: hypothesis.trim(),
            draftAnnotation: annotation !== undefined ? annotation : o.draftAnnotation,
            updatedAt: this.referenceClock,
          }
        : o,
    );
    this.notify('success', `Saved new draft revision for "${opp.id}" hypothesis.`);
    return true;
  }

  updatePriorityCriterionWeight(criterionId: ID, nextWeight: number) {
    const policy = this.activeV16Policy;
    if (!policy || !Number.isFinite(nextWeight) || nextWeight < 0) return false;
    this.pushUndo(`Adjust priority weight "${criterionId}" → ${nextWeight}`);
    const newRevId = `pol-rev-${++this.seq}`;
    this.data.v16Opportunities.priorityPolicies = this.data.v16Opportunities.priorityPolicies.map(
      (p) =>
        p.id === policy.id
          ? {
              ...p,
              revisionId: newRevId,
              criteria: p.criteria.map((c) =>
                c.id === criterionId ? { ...c, weight: nextWeight } : c,
              ),
            }
          : p,
    );
    this.notify(
      'info',
      `Updated "${criterionId}" weight to ${nextWeight} under policy revision ${newRevId}.`,
    );
    return true;
  }

  acknowledgeOpportunityGateWarning(gateId: ID) {
    this.pushUndo(`Acknowledge Hard Gate warning ${gateId}`);
    this.data.v16Opportunities.hardGates = this.data.v16Opportunities.hardGates.map((g) =>
      g.id === gateId ? { ...g, acknowledgedByUser: true } : g,
    );
    this.notify('info', `Acknowledged waivable warning on gate "${gateId}".`);
  }

  recordOpportunityDecision(decision: OpportunityDecisionReceipt['decision'], rationale: string) {
    const row = this.selectedV16Row;
    const policy = this.activeV16Policy;
    if (!row || !policy) return false;

    const statusMap: Record<OpportunityDecisionReceipt['decision'], OpportunityStatus> = {
      investigate: 'investigating',
      prioritize: 'prioritized',
      'approve-for-validation': 'approved-for-validation',
      'approve-for-development': 'approved-for-development',
      substitute: 'deferred',
      defer: 'deferred',
      reject: 'rejected',
      reopen: 'investigating',
    };

    const nextStatus = statusMap[decision];
    const hasSimilarFailure = this.data.v16Opportunities.failureMemories.some(
      (fm) => fm.relatedOpportunityId === row.opportunity.id,
    );

    const check = validateLifecycleTransition({
      opportunity: row.opportunity,
      nextStatus,
      gates: this.data.v16Opportunities.hardGates,
      rationale,
      hasUnaddressedSimilarFailure: hasSimilarFailure && decision === 'reopen',
    });

    if (!check.allowed) {
      this.notify('error', `Decision Blocked: ${check.reason}`);
      return false;
    }

    this.pushUndo(`Decision "${decision}" on ${row.opportunity.id}`);
    const nextRev = `opp-rev-${++this.seq}`;
    const updatedOpp: OpportunityV16Record = {
      ...row.opportunity,
      revisionId: nextRev,
      status: nextStatus,
      updatedAt: this.referenceClock,
    };

    this.data.v16Opportunities.opportunities = this.data.v16Opportunities.opportunities.map((o) =>
      o.id === updatedOpp.id ? updatedOpp : o,
    );

    // Append-only historical decision receipt (never erased by Undo!)
    const receipt = createDecisionReceipt({
      id: `drec-${++this.seq}`,
      opportunity: updatedOpp,
      policyRef: { entityId: policy.id, revisionId: policy.revisionId },
      decision,
      rationale,
      decidedBy: 'Dr. Musab',
      decidedAt: this.referenceClock,
    });
    this.data.v16Opportunities.decisionReceipts = [
      receipt,
      ...this.data.v16Opportunities.decisionReceipts,
    ];

    this.notify(
      'success',
      `Recorded decision "${decision}" (${receipt.id}) on ${updatedOpp.id}@${nextRev} (Readiness retains production GO/NO-GO).`,
    );
    return true;
  }

  buildOrRefreshValidationProposal(comparisonConcept: string, decisionToInform: string) {
    const row = this.selectedV16Row;
    if (!row || !row.readinessRaw) {
      this.notify('error', 'Selected opportunity lacks a Validation Readiness assessment.');
      return false;
    }

    const res = buildValidationProposal({
      id: `VAL-${row.opportunity.id.replace('OPP-', '')}-${++this.seq}`,
      opportunity: row.opportunity,
      readiness: row.readinessRaw,
      primaryMetricRef: { entityId: 'impressions-ctr', revisionId: 'yt-v2026.2' },
      guardrailMetricRefs: [{ entityId: 'avg-pct-viewed', revisionId: 'yt-v2026.2' }],
      populationScope: 'Scoped YouTube Browse impressions',
      comparisonConcept: comparisonConcept.trim() || 'Existing published packaging control',
      decisionToInform:
        decisionToInform.trim() ||
        `Whether to commit full production resources to ${row.opportunity.id}.`,
    });

    if ('reasons' in res) {
      this.notify('error', `Validation Proposal Blocked: ${res.reasons[0]}`);
      return false;
    }

    this.pushUndo(`Create validation proposal ${res.value.id}`);
    this.data.v16Opportunities.validationProposals = [
      res.value,
      ...this.data.v16Opportunities.validationProposals,
    ];
    this.notify(
      'success',
      `Created scoped Validation Proposal "${res.value.id}" (Experiments retains final protocol & execution authority).`,
    );
    return true;
  }

  simulateOpportunityEvidenceDrift(sourceEntityId: ID) {
    this.pushUndo(`Simulate upstream drift (${sourceEntityId})`);
    this.data.v16Opportunities.opportunities = this.data.v16Opportunities.opportunities.map((o) =>
      detectEvidenceDrift({ opportunity: o, invalidatedSourceEntityId: sourceEntityId }),
    );
    this.notify(
      'warning',
      `Upstream reference "${sourceEntityId}" changed: dependent Opportunity assessment(s) marked stale until re-evaluated.`,
    );
  }

  prepareOpportunityBridgeHandoff(
    targetModule: OpportunityHandoff['targetModule'],
    customRequestedAction?: string,
  ) {
    const row = this.selectedV16Row;
    const policy = this.activeV16Policy;
    if (!row || !policy) return false;

    const latestReceipt =
      this.workspaceDecisionReceipts.find(
        (dr) => dr.opportunityRef.entityId === row.opportunity.id,
      ) ??
      createDecisionReceipt({
        id: `drec-auto-${++this.seq}`,
        opportunity: row.opportunity,
        policyRef: { entityId: policy.id, revisionId: policy.revisionId },
        decision: 'investigate',
        rationale: 'Prepared structured cross-module handoff preview.',
        decidedBy: 'Dr. Musab',
        decidedAt: this.referenceClock,
      });

    const hndId = `ohnd-${++this.seq}`;
    const actId = `ap-opp-v16-${this.seq}`;
    const prep = prepareOpportunityV16Handoff({
      id: hndId,
      actionProposalId: actId,
      opportunity: row.opportunity,
      receipt: latestReceipt,
      targetModule,
      validationProposal: this.selectedOpportunityValidationProposal ?? undefined,
      customRequestedAction,
    });

    if ('reasons' in prep) {
      this.notify('error', `Handoff Blocked: ${prep.reasons[0]}`);
      return false;
    }

    this.pushUndo(`Prepare Opportunities V16 handoff → ${targetModule}`);
    this.data.v16Opportunities.handoffs = [
      prep.value.opportunityHandoff,
      ...this.data.v16Opportunities.handoffs,
    ];
    this.data.actionProposals = [prep.value.sharedActionProposal, ...this.data.actionProposals];
    this.selectedProposalId = actId;
    this.inspectorTab = 'action-gateway';
    this.rightDrawerOpen = true;
    this.notify(
      'success',
      `Prepared approval-gated Opportunities V16 handoff to "${targetModule}" (destination remains untouched until explicitly accepted).`,
    );
    return true;
  }

  approveOpportunityV16HandoffPreview(handoffId: ID) {
    const hnd = this.data.v16Opportunities.handoffs.find((h) => h.id === handoffId);
    if (!hnd) return false;
    const check = validateOpportunityV16Handoff({
      handoff: { ...hnd, status: 'approved-for-preview' },
      activeWorkspaceId: this.activeWorkspace.id,
    });
    if (!check.valid) {
      this.notify('error', `Opportunity Handoff Blocked: ${check.errors[0]}`);
      return false;
    }
    this.pushUndo(`Approve Opportunity handoff preview ${hnd.id}`);
    this.data.v16Opportunities.handoffs = this.data.v16Opportunities.handoffs.map((h) =>
      h.id === handoffId ? { ...h, status: 'approved-for-preview' } : h,
    );
    if (hnd.linkedActionProposalId) {
      this.approveActionProposalForHandoff(hnd.linkedActionProposalId);
    }
    return true;
  }

  // ============================================================================
  // EXPERIMENTS V18 — INTERACTIVE SCIENTIFIC WORKBENCH ACTIONS (Sections 10–42)
  // ============================================================================

  selectExperimentV18(experimentId: ID) {
    const exp = this.data.v18Experiments.experiments.find(
      (e) => e.id === experimentId && e.workspaceId === this.activeWorkspace.id,
    );
    if (!exp) return;
    this.selectedExperimentV18Id = exp.id;
    this.selectedHypothesisV18Id = exp.hypothesisRef.entityId;
    if (this.inspectorTab === 'ai-council') {
      this.inspectorTab = 'experiment-methodology';
    }
  }

  createHypothesisV18Draft(input: {
    title: string;
    domain: ExperimentDomain;
    statement: string;
    intervention: string;
    comparisonConcept: string;
    populationScope: string;
    metricId: ID;
    muePp: number;
    alternativeExplanation: string;
  }) {
    if (!input.title.trim() || !input.statement.trim() || !input.intervention.trim()) {
      this.notify(
        'error',
        'Hypothesis Quality Gate: Title, falsifiable statement, and identifiable intervention are required.',
      );
      return false;
    }

    const candidateId = `HYP-${++this.seq}`;
    const dups = detectDuplicateHypothesis(
      {
        id: candidateId,
        workspaceId: this.activeWorkspace.id,
        domain: input.domain,
        intervention: input.intervention,
        populationScope: input.populationScope,
        candidateMetricRef: { entityId: input.metricId, revisionId: 'yt-v2026.2' },
      },
      this.workspaceV18Hypotheses,
    );

    this.pushUndo(`Create Hypothesis Draft ${candidateId}`);
    const newHyp: HypothesisRecord = {
      id: candidateId,
      revisionId: 'hyp-rev-1',
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      domain: input.domain,
      title: `${candidateId} — ${input.title.trim()}`,
      originalObservation: 'User-defined analytical observation from VAS Analyze.',
      statement: input.statement.trim(),
      sourceFindingRefs: [],
      intervention: input.intervention.trim(),
      comparisonConcept: input.comparisonConcept.trim() || 'Existing baseline revision',
      populationScope: input.populationScope.trim() || 'Eligible organic publication impressions',
      expectedDirection: 'increase',
      candidateMetricRef: { entityId: input.metricId, revisionId: 'yt-v2026.2' },
      minimumUsefulEffect: {
        value: Math.max(0.1, Number(input.muePp) || 0.5),
        unit: 'percentage-points',
      },
      supportingEvidenceRefs: [],
      counterEvidenceRefs: [],
      alternativeExplanations: [
        input.alternativeExplanation.trim() ||
          'Traffic-source composition or seasonal viewer demand.',
      ],
      limitations: ['Draft hypothesis — requires human review and protocol lock before testing.'],
      status: 'draft',
      createdAt: this.referenceClock,
      updatedAt: this.referenceClock,
    };

    this.data.v18Experiments.hypotheses = [newHyp, ...this.data.v18Experiments.hypotheses];
    this.selectedHypothesisV18Id = candidateId;
    this.experimentRegisterTab = 'hypotheses';
    this.notify(
      dups.length > 0 ? 'warning' : 'success',
      dups.length > 0
        ? `Created draft ${candidateId} with duplicate warning (${dups[0].reason}).`
        : `Created falsifiable hypothesis draft "${candidateId}" (supports Draft Undo).`,
    );
    return true;
  }

  intakeOpportunityProposalToProtocol(proposalId: ID) {
    const proposal = this.data.v16Opportunities.validationProposals.find(
      (vp) => vp.id === proposalId && vp.workspaceId === this.activeWorkspace.id,
    );
    const opp = this.data.v16Opportunities.opportunities.find(
      (o) => o.id === proposal?.opportunityRef.entityId,
    );
    if (!proposal || !opp) {
      this.notify('error', 'Source validation proposal not found in active workspace.');
      return false;
    }

    const intakeCheck = validateOpportunityIntake({
      proposal,
      currentOpportunityRevisionId: opp.revisionId,
      existingHypotheses: this.workspaceV18Hypotheses,
    });
    if (intakeCheck.staleSourceReference) {
      this.notify('error', intakeCheck.findings[0]);
      return false;
    }

    const expId = `EXP-${++this.seq}`;
    const protId = `PROT-${this.seq}`;
    const hypId = intakeCheck.duplicateIds[0] ?? `HYP-${this.seq}`;

    this.pushUndo(`Intake ${proposal.id} → ${expId}`);

    if (!intakeCheck.duplicateIds[0]) {
      const hyp: HypothesisRecord = {
        id: hypId,
        revisionId: 'hyp-rev-1',
        workspaceId: this.activeWorkspace.id,
        projectId: this.activeWorkspace.projectId,
        domain: 'packaging',
        title: `${hypId} — Intake from ${proposal.id} (${opp.id})`,
        originalObservation: proposal.hypothesis,
        statement: proposal.hypothesis,
        sourceOpportunityRef: { entityId: opp.id, revisionId: opp.revisionId },
        sourceValidationProposalRef: { entityId: proposal.id, revisionId: proposal.revisionId },
        sourceFindingRefs: opp.sourceFindingRefs,
        intervention: proposal.proposedIntervention,
        comparisonConcept: proposal.comparisonConcept ?? 'Existing baseline revision',
        populationScope: proposal.populationScope,
        expectedDirection: 'increase',
        candidateMetricRef: proposal.candidatePrimaryMetricRef,
        minimumUsefulEffect: { value: 0.5, unit: 'percentage-points' },
        supportingEvidenceRefs: opp.supportingEvidenceRefs,
        counterEvidenceRefs: opp.counterEvidenceRefs,
        alternativeExplanations: opp.alternativeExplanations,
        limitations: [...proposal.limitations],
        status: 'under-review',
        createdAt: this.referenceClock,
        updatedAt: this.referenceClock,
      };
      this.data.v18Experiments.hypotheses = [hyp, ...this.data.v18Experiments.hypotheses];
    }

    const draftProtocol: ExperimentProtocol = {
      id: protId,
      revisionId: 'prot-rev-1',
      workspaceId: this.activeWorkspace.id,
      hypothesisRef: { entityId: hypId, revisionId: 'hyp-rev-1' },
      design: 'randomized-ab',
      analysisMethod: 'independent-proportions',
      analysisRole: 'confirmatory',
      bundledIntervention: false,
      experimentalUnit: 'impression',
      targetPopulation: proposal.populationScope,
      eligibilityRules: ['Organic Browse impressions', '50/50 concurrent split'],
      assignmentMechanismRef: { entityId: 'assign-50-50-sim', revisionId: 'v1' },
      assignmentSummary: '50% Control / 50% Variant (Draft — requires explicit human lock)',
      variantRefs: [
        { entityId: 'VAR-024-A', revisionId: 'v1' },
        { entityId: 'VAR-024-B', revisionId: 'v1' },
      ],
      variableComparisonRefs: [],
      primaryMetricRef: proposal.candidatePrimaryMetricRef ?? {
        entityId: 'impressions-ctr',
        revisionId: 'yt-v2026.2',
      },
      secondaryMetricRefs: [],
      guardrailRefs: [{ entityId: 'grd-024-clm', revisionId: 'v1' }],
      samplePlanRef: { entityId: 'SPLAN-024', revisionId: 'sp-rev-1' },
      exposureAndMeasurementWindow: '14-day Browse validation window',
      stoppingRule: {
        kind: 'fixed-horizon',
        targetSample: 10000,
        maximumDurationDays: 14,
        earlyTerminationPolicy: 'No interim winner peeking.',
      },
      exclusionCriteria: ['External LMS embeds'],
      missingDataPolicy: 'Preserve missing outcomes explicitly.',
      multiplicityPolicy: 'Single primary binary metric.',
      decisionCriteria: ['Require lower 95% CI >= +0.50 pp MUE and passed guardrails.'],
      providerCapabilityRef: { entityId: 'cap-sim-level3-ab', revisionId: 'cap-rev-1' },
      limitations: [
        `Intaken from ${proposal.id}@${proposal.revisionId} — protocol is NOT auto-approved by opportunity validation.`,
      ],
      status: 'draft',
      createdAt: this.referenceClock,
    };

    const runId = `RUN-${this.seq}-1`;
    const newExp: ExperimentRecord = {
      id: expId,
      revisionId: 'exp-rev-1',
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      publicationIds: opp.publicationRefs.map((p) => p.entityId),
      title: `${expId} — Protocol Draft from ${proposal.id} (${opp.id})`,
      domain: 'packaging',
      hypothesisRef: { entityId: hypId, revisionId: 'hyp-rev-1' },
      currentProtocolRef: { entityId: protId, revisionId: 'prot-rev-1' },
      runRefs: [{ entityId: runId, revisionId: 'run-rev-1' }],
      replicationRefs: [],
      latestReviewedRunRef: null,
      latestDecisionRef: null,
      freshness: 'current',
      createdAt: this.referenceClock,
      updatedAt: this.referenceClock,
    };

    this.data.v18Experiments.protocols = [draftProtocol, ...this.data.v18Experiments.protocols];
    this.data.v18Experiments.runs = [
      {
        id: runId,
        revisionId: 'run-rev-1',
        workspaceId: this.activeWorkspace.id,
        experimentId: expId,
        protocolRef: { entityId: protId, revisionId: 'prot-rev-1' },
        lifecycle: 'draft',
        executionMode: 'simulation-only',
        resultRefs: [],
        deviationRefs: [],
      },
      ...this.data.v18Experiments.runs,
    ];
    this.data.v18Experiments.experiments = [newExp, ...this.data.v18Experiments.experiments];
    this.selectedExperimentV18Id = expId;
    this.experimentWorkbenchMode = 'design';
    this.notify(
      'success',
      `Created unlocked protocol draft "${protId}" (${expId}) from ${proposal.id}. Human review and Protocol Lock required.`,
    );
    return true;
  }

  updateDraftProtocol(
    protocolId: ID,
    patch: {
      design?: StudyDesign;
      analysisMethod?: ExperimentProtocol['analysisMethod'];
      experimentalUnit?: ExperimentalUnitKind;
      targetPopulation?: string;
      targetSample?: number;
    },
  ) {
    const prot = this.data.v18Experiments.protocols.find((p) => p.id === protocolId);
    if (!prot) return false;
    if (prot.status === 'locked') {
      this.notify(
        'error',
        `Protocol "${prot.id}@${prot.revisionId}" is LOCKED and cannot be silently edited. Use "Create Protocol Amendment" instead.`,
      );
      return false;
    }

    this.pushUndo(`Edit draft protocol ${prot.id}`);
    this.data.v18Experiments.protocols = this.data.v18Experiments.protocols.map((p) =>
      p.id === protocolId && p.revisionId === prot.revisionId
        ? {
            ...p,
            design: patch.design ?? p.design,
            analysisMethod: patch.analysisMethod ?? p.analysisMethod,
            experimentalUnit: patch.experimentalUnit ?? p.experimentalUnit,
            targetPopulation: patch.targetPopulation ?? p.targetPopulation,
            stoppingRule:
              patch.targetSample !== undefined && p.stoppingRule.kind === 'fixed-horizon'
                ? { ...p.stoppingRule, targetSample: patch.targetSample }
                : p.stoppingRule,
          }
        : p,
    );
    this.notify('info', `Updated draft protocol "${prot.id}@${prot.revisionId}".`);
    return true;
  }

  lockSelectedExperimentProtocol(reviewerName = 'Dr. Musab') {
    const row = this.selectedV18Row;
    if (!row) return false;
    const res = lockExperimentProtocol({
      protocol: row.protocol,
      lockedBy: reviewerName,
      lockedAtIso: this.referenceClock,
    });
    if ('reasons' in res) {
      this.notify('error', `Protocol Lock Blocked: ${res.reasons[0]}`);
      return false;
    }

    this.data.v18Experiments.protocols = this.data.v18Experiments.protocols.map((p) =>
      p.id === row.protocol.id && p.revisionId === row.protocol.revisionId ? res.value : p,
    );
    this.data.v18Experiments.runs = this.data.v18Experiments.runs.map((r) =>
      r.id === row.run?.id && r.lifecycle === 'draft' ? { ...r, lifecycle: 'approved' } : r,
    );
    const ev: ExperimentReplayEvent = {
      id: `rep-ev-lock-${++this.seq}`,
      workspaceId: this.activeWorkspace.id,
      experimentId: row.record.id,
      category: 'protocol-locked',
      timestamp: this.referenceClock,
      actor: reviewerName,
      refLabel: `${res.value.id}@${res.value.revisionId} (${res.value.localProtocolFingerprint})`,
      summary: 'Locked immutable pre-registered protocol revision.',
      knownStateSummary: 'Locked prior to simulated run execution.',
    };
    this.data.v18Experiments.replayEvents = [ev, ...this.data.v18Experiments.replayEvents];
    this.notify(
      'success',
      `Locked protocol "${res.value.id}@${res.value.revisionId}" (${res.value.localProtocolFingerprint}). Locked protocols are immutable.`,
    );
    return true;
  }

  createSelectedProtocolAmendment(rationale: string) {
    const row = this.selectedV18Row;
    if (!row) return false;
    const res = validateProtocolAmendment({
      lockedProtocol: row.protocol,
      proposedChanges: {
        exposureAndMeasurementWindow: `${row.protocol.exposureAndMeasurementWindow} (Amended Follow-Up)`,
      },
      hasActiveOrCompletedRuns: Boolean(row.run && row.run.lifecycle !== 'draft'),
      rationale,
      createdAtIso: this.referenceClock,
    });

    if ('reasons' in res) {
      this.notify('error', `Amendment Blocked: ${res.reasons[0]}`);
      return false;
    }

    this.pushUndo(`Create amendment ${res.value.amendmentDraft.revisionId} on ${row.protocol.id}`);
    this.data.v18Experiments.protocols = [
      res.value.amendmentDraft,
      ...this.data.v18Experiments.protocols,
    ];
    this.data.v18Experiments.experiments = this.data.v18Experiments.experiments.map((e) =>
      e.id === row.record.id
        ? {
            ...e,
            revisionId: `exp-rev-${++this.seq}`,
            currentProtocolRef: {
              entityId: res.value.amendmentDraft.id,
              revisionId: res.value.amendmentDraft.revisionId,
            },
            updatedAt: this.referenceClock,
          }
        : e,
    );
    this.notify(
      'warning',
      `Preserved locked "${row.protocol.revisionId}" and created amendment draft "${res.value.amendmentDraft.revisionId}" (requires reapproval${res.value.requiresNewRunAndReapproval ? ' and new simulated run' : ''}).`,
    );
    return true;
  }

  controlSimulatedRun(action: 'start' | 'pause' | 'resume' | 'complete' | 'load-demo-result') {
    const row = this.selectedV18Row;
    if (!row || !row.run) return false;

    if (action === 'load-demo-result') {
      if (row.protocol.status !== 'locked') {
        this.notify('error', 'Lock the protocol before loading a simulated result snapshot.');
        return false;
      }
      const demoSnapId = `RES-SIM-${++this.seq}`;
      this.data.v18Experiments.resultSnapshots = [
        {
          id: demoSnapId,
          revisionId: 'res-rev-1',
          workspaceId: this.activeWorkspace.id,
          experimentRunId: row.run.id,
          protocolRef: { entityId: row.protocol.id, revisionId: row.protocol.revisionId },
          datasetRevision: `ds-demo-${this.seq}`,
          metricDefinitionRef: row.protocol.primaryMetricRef,
          experimentalUnit: row.protocol.experimentalUnit,
          origin: 'synthetic',
          observedAt: this.referenceClock,
          periodStart: '2026-11-20T12:00:00Z',
          periodEnd: '2026-11-29T12:00:00Z',
          provenanceRefs: [],
          kind: 'binary-aggregate',
          groups: [
            {
              variantId: `${row.record.id}-A`,
              variantLabel: 'Control A (Demo)',
              role: 'control',
              assignedUnits: 5000,
              analyzableUnits: 5000,
              successes: 270,
              excludedUnits: 0,
              missingOutcomeUnits: 0,
            },
            {
              variantId: `${row.record.id}-B`,
              variantLabel: 'Variant B (Demo)',
              role: 'treatment',
              assignedUnits: 5000,
              analyzableUnits: 5000,
              successes: 318,
              excludedUnits: 0,
              missingOutcomeUnits: 0,
            },
          ],
          limitations: ['Deterministic synthetic demonstration snapshot — not live audience data.'],
        },
        ...this.data.v18Experiments.resultSnapshots,
      ];
      this.data.v18Experiments.runs = this.data.v18Experiments.runs.map((r) =>
        r.id === row.run?.id
          ? {
              ...r,
              lifecycle: 'completed',
              resultRefs: [...r.resultRefs, { entityId: demoSnapId, revisionId: 'res-rev-1' }],
              completedAt: this.referenceClock,
            }
          : r,
      );
      this.notify(
        'success',
        `Loaded deterministic synthetic result fixture "${demoSnapId}" onto ${row.record.id} (simulation-only).`,
      );
      return true;
    }

    const nextMap: Record<'start' | 'pause' | 'resume' | 'complete', ExperimentLifecycle> = {
      start: 'running',
      pause: 'paused',
      resume: 'running',
      complete: 'completed',
    };
    const next = nextMap[action];
    const check = validateExperimentLifecycleTransition({
      current: row.lifecycle,
      next,
      protocolLocked: row.protocol.status === 'locked',
    });
    if (!check.allowed) {
      this.notify('error', `Simulation Transition Blocked: ${check.reason}`);
      return false;
    }

    this.data.v18Experiments.runs = this.data.v18Experiments.runs.map((r) =>
      r.id === row.run?.id
        ? {
            ...r,
            lifecycle: next,
            startedAt: r.startedAt ?? this.referenceClock,
            completedAt: next === 'completed' ? this.referenceClock : r.completedAt,
          }
        : r,
    );
    this.data.v18Experiments.replayEvents = [
      {
        id: `rep-ev-sim-${++this.seq}`,
        workspaceId: this.activeWorkspace.id,
        experimentId: row.record.id,
        category: next === 'completed' ? 'run-completed' : 'simulated-run-started',
        timestamp: this.referenceClock,
        actor: 'Local Simulation Controller',
        refLabel: `${row.run.id} → ${next}`,
        summary: `Transitioned simulated run "${row.run.id}" to "${next}" (zero live platform calls).`,
        knownStateSummary: `Protocol ${row.protocol.id}@${row.protocol.revisionId}`,
      },
      ...this.data.v18Experiments.replayEvents,
    ];
    this.notify('info', `Simulated run "${row.run.id}" is now "${next}" (frontend demonstration).`);
    return true;
  }

  recordProtocolDeviationOnSelected(
    affectedComponent: string,
    observedDifference: string,
    materiality: ProtocolDeviationRecord['materiality'] = 'requires-scope-restriction',
  ) {
    const row = this.selectedV18Row;
    if (!row || !row.run || !observedDifference.trim()) return false;
    const devId = `dev-${++this.seq}`;
    const rec: ProtocolDeviationRecord = {
      id: devId,
      workspaceId: this.activeWorkspace.id,
      experimentId: row.record.id,
      runId: row.run.id,
      originalProtocolRef: { entityId: row.protocol.id, revisionId: row.protocol.revisionId },
      affectedComponent: affectedComponent.trim() || 'Execution Window',
      expectedBehavior: 'Strict adherence to locked protocol.',
      observedDifference: observedDifference.trim(),
      detectedAt: this.referenceClock,
      evidenceRef: { entityId: row.run.id, revisionId: row.run.revisionId },
      materiality,
      interpretationImpact:
        materiality === 'material-invalidating'
          ? 'Invalidates confirmatory claim.'
          : 'Requires explicit scope restriction in Decision Gate.',
      reviewerDecision: 'Logged in immutable Protocol Deviation Ledger.',
      resolution: 'Retained permanently for audit.',
    };
    this.data.v18Experiments.deviations = [rec, ...this.data.v18Experiments.deviations];
    this.notify('warning', `Recorded protocol deviation "${devId}" on ${row.record.id}.`);
    return true;
  }

  simulateExperimentEvidenceDrift() {
    const row = this.selectedV18Row;
    if (!row) return false;
    this.data.v18Experiments.experiments = this.data.v18Experiments.experiments.map((e) =>
      e.id === row.record.id
        ? {
            ...e,
            freshness: 'stale',
            driftTriggerNote:
              'New contradictory cross-format observation flagged current Applicability Envelope for re-evaluation.',
          }
        : e,
    );
    this.data.v18Experiments.decisionReceipts = this.data.v18Experiments.decisionReceipts.map(
      (dr) =>
        dr.experimentRef.entityId === row.record.id && dr.historicalStatus === 'current-active'
          ? {
              ...dr,
              historicalStatus: 'flagged-for-re-evaluation',
              driftTriggerSummary:
                'Flagged by Evidence Drift monitor — historical receipt preserved verbatim while current applicability requires review.',
            }
          : dr,
    );
    this.notify(
      'warning',
      `Flagged "${row.record.id}" for Evidence Drift re-evaluation while preserving historical decision receipt verbatim.`,
    );
    return true;
  }

  recordExperimentScientificDecision(
    decision: ExperimentDecisionKind,
    rationale: string,
    decidedBy = 'Dr. Musab',
  ) {
    const row = this.selectedV18Row;
    if (!row) return false;

    const receiptId = `DEC-EXP-${++this.seq}`;
    const res = createExperimentDecisionReceipt({
      id: receiptId,
      workspaceId: this.activeWorkspace.id,
      experimentRef: { entityId: row.record.id, revisionId: row.record.revisionId },
      protocolRef: { entityId: row.protocol.id, revisionId: row.protocol.revisionId },
      resultRef: {
        entityId: row.snapshot?.id ?? 'RES-PENDING',
        revisionId: row.snapshot?.revisionId ?? 'res-rev-1',
      },
      validityAssessmentRef: {
        entityId: row.validityAssessment?.id ?? 'VALA-PENDING',
        revisionId: row.validityAssessment?.revisionId ?? 'va-rev-1',
      },
      outcome: row.outcome,
      decision,
      eligibility: row.decisionEligibility,
      applicabilityRef: row.applicability
        ? { entityId: row.applicability.id, revisionId: row.applicability.revisionId }
        : null,
      evidenceRefs: row.snapshot
        ? [{ entityId: row.snapshot.id, revisionId: row.snapshot.revisionId }]
        : [],
      guardrailRefs: row.guardrails.map((g) => ({ entityId: g.id, revisionId: 'v1' })),
      rationale,
      limitations: [
        `Decision "${decision}" does not authorize production or publishing; downstream modules retain execution authority.`,
      ],
      decidedBy,
      decidedAtIso: this.referenceClock,
      supersedesDecisionId: row.latestDecisionReceipt?.id,
    });

    if ('reasons' in res) {
      this.notify('error', `Scientific Decision Gate Blocked: ${res.reasons[0]}`);
      return false;
    }

    // Append-only receipt (NEVER overwritten by Draft Undo!)
    this.data.v18Experiments.decisionReceipts = [
      res.value,
      ...this.data.v18Experiments.decisionReceipts.map((dr) =>
        dr.id === row.latestDecisionReceipt?.id
          ? { ...dr, historicalStatus: 'superseded' as const }
          : dr,
      ),
    ];
    this.data.v18Experiments.experiments = this.data.v18Experiments.experiments.map((e) =>
      e.id === row.record.id
        ? {
            ...e,
            latestDecisionRef: { entityId: receiptId, revisionId: 'rev-1' },
            freshness: 'current',
            driftTriggerNote: undefined,
            updatedAt: this.referenceClock,
          }
        : e,
    );
    this.data.v18Experiments.replayEvents = [
      {
        id: `rep-ev-dec-${this.seq}`,
        workspaceId: this.activeWorkspace.id,
        experimentId: row.record.id,
        category: 'decision-reviewed',
        timestamp: this.referenceClock,
        actor: decidedBy,
        refLabel: `${receiptId} (${decision})`,
        summary: rationale,
        knownStateSummary: `Outcome: ${row.outcome} · Validity: ${row.validityEval.overallValidity}`,
      },
      ...this.data.v18Experiments.replayEvents,
    ];

    this.notify(
      'success',
      `Appended immutable Scientific Decision Receipt "${receiptId}" (${decision}) on ${row.record.id}.`,
    );
    return true;
  }

  prepareExperimentCrossModuleHandoff(
    targetModule: ExperimentHandoff['targetModule'],
    customAction?: string,
  ) {
    const row = this.selectedV18Row;
    if (!row) return false;
    const receipt = row.latestDecisionReceipt;
    if (!receipt) {
      this.notify(
        'error',
        'Record a human Scientific Decision Receipt before preparing a cross-module handoff.',
      );
      return false;
    }

    const hndId = `ehnd-${++this.seq}`;
    const handoff: ExperimentHandoff = {
      id: hndId,
      workspaceId: this.activeWorkspace.id,
      experimentRef: { entityId: row.record.id, revisionId: row.record.revisionId },
      decisionReceiptId: receipt.id,
      targetModule,
      requestedAction:
        customAction?.trim() ||
        (targetModule === 'learning'
          ? `Submit Learning Candidate for ${row.record.id} (${receipt.decision}) to Learning for review.`
          : targetModule === 'opportunities'
            ? `Return ${row.record.id} outcome (${row.outcome}) to Opportunities V16 for investment re-evaluation.`
            : `Route reviewed ${row.record.id} proposal (${receipt.decision}) to ${targetModule}.`),
      supportingResultRefs: row.snapshot
        ? [{ entityId: row.snapshot.id, revisionId: row.snapshot.revisionId }]
        : [],
      applicabilityRef: row.applicability
        ? { entityId: row.applicability.id, revisionId: row.applicability.revisionId }
        : null,
      limitations: [
        'Structured local preview only — zero automatic Learning promotion, publishing, or production execution.',
      ],
      requiresApproval: true,
      status: 'approved-for-preview',
    };

    const check = validateExperimentHandoff({
      handoff,
      receipt,
      currentExperimentRevisionId: row.record.revisionId,
    });
    if (!check.valid) {
      this.notify('error', `Handoff Blocked: ${check.reasons[0]}`);
      return false;
    }

    this.pushUndo(`Prepare Experiment handoff ${hndId} → ${targetModule}`);
    const sharedProposal = prepareExperimentBridgeProposal({
      id: `ap-exp-v18-${this.seq}`,
      experiment: row.record,
      handoff,
      evidencePassportId: 'evp-exp-thumb-01',
    });
    this.data.v18Experiments.handoffs = [handoff, ...this.data.v18Experiments.handoffs];
    this.data.actionProposals = [sharedProposal, ...this.data.actionProposals];
    this.selectedProposalId = sharedProposal.id;
    this.notify(
      'success',
      `Prepared approval-gated Experiment V18 handoff "${hndId}" → ${targetModule} (preview only).`,
    );
    return true;
  }

  // ============================================================================
  // LEARNING V19 GOVERNED WORKBENCH ACTIONS (Sections 10–31 & 35)
  // ============================================================================

  private syncLegacyV14LearningProjection() {
    const projected = projectLegacyLearningRecordsFromV19({
      identities: this.data.v19Learning.identities,
      revisions: this.data.v19Learning.revisions,
      envelopes: this.data.v19Learning.envelopes,
    });
    if (projected.length > 0) {
      this.data.learningRecords = projected;
    }
  }

  selectLearningV19Record(learningId: ID) {
    const allowed = this.authorizedV19Knowledge.some((x) => x.identity.id === learningId);
    if (!allowed) {
      this.notify(
        'error',
        'Access denied: requested knowledge reference is outside authorized workspace scope.',
      );
      return false;
    }
    this.selectedLearningV19Id = learningId;
    this.selectedLearningId = learningId;
    return true;
  }

  toggleLearningAdvisorSpecialist(advisorId: ID) {
    if (this.activeExtraLearningAdvisorIds.includes(advisorId)) {
      this.activeExtraLearningAdvisorIds = this.activeExtraLearningAdvisorIds.filter(
        (id) => id !== advisorId,
      );
    } else {
      this.activeExtraLearningAdvisorIds = [...this.activeExtraLearningAdvisorIds, advisorId];
    }
  }

  createLearningCandidateDraft(input: {
    title: string;
    proposedStatement: string;
    proposedGuidance: string;
    originalObservation: string;
    category: LearningCategory;
  }) {
    if (!input.title.trim() || !input.proposedStatement.trim()) {
      this.notify('error', 'Learning Candidate requires title and atomic proposedStatement.');
      return false;
    }
    const candId = `LC-NEW-${++this.seq}`;
    const defaultEnv = this.data.v19Learning.envelopes.find(
      (e) => e.workspaceId === this.activeWorkspace.id,
    );
    const defaultEv = this.data.v19Learning.evidencePool.find(
      (ev) =>
        ev.workspaceId === this.activeWorkspace.id &&
        ev.integrity === 'available' &&
        !ev.isAiGeneratedSummary,
    );

    const candidate: LearningCandidate = {
      id: candId,
      revisionId: 'lc-rev-1',
      workspaceId: this.activeWorkspace.id,
      sourceRef: {
        entityId: defaultEv?.sourceRef.entityId ?? 'HUMAN-RETRO-01',
        revisionId: defaultEv?.sourceRef.revisionId ?? 'rev-1',
        module: defaultEv?.sourceModule ?? 'Learning',
      },
      currentCanonicalSourceRevisionId: defaultEv?.sourceRef.revisionId ?? 'rev-1',
      sourceModule: defaultEv?.sourceModule ?? 'Studio',
      title: input.title.trim(),
      proposedStatement: input.proposedStatement.trim(),
      proposedGuidance:
        input.proposedGuidance.trim() ||
        'Consider applying conditionally within matching long-form scope.',
      originalObservation:
        input.originalObservation.trim() ||
        'Human-authored production observation logged for review.',
      category: input.category,
      knowledgeType: 'conditional-insight',
      evidenceRefs: defaultEv ? [defaultEv.id] : [],
      counterEvidenceRefs: [],
      proposedApplicabilityRef: defaultEnv
        ? { entityId: defaultEnv.id, revisionId: defaultEnv.revisionId }
        : null,
      proposedScope: { level: 'workspace', workspaceId: this.activeWorkspace.id },
      knownLimitations: ['Human-authored draft awaiting Promotion Gate verification.'],
      proposedExclusions: ['Short-form vertical clips without comparable evidence'],
      claimsCausalEffect: false,
      extractionOrigin: 'human',
      readinessLabel: defaultEv && defaultEnv ? 'review-ready' : 'evidence-incomplete',
      requestedAction: 'review-for-promotion',
      duplicateOfLearningIds: [],
      status: 'candidate',
      createdAt: this.referenceClock,
      updatedAt: this.referenceClock,
    };

    this.pushUndo(`Create Learning Candidate draft ${candId}`);
    this.data.v19Learning.candidates = [candidate, ...this.data.v19Learning.candidates];
    this.selectedLearningCandidateId = candId;
    this.learningLeftRailTab = 'inbox';
    this.notify('success', `Added Learning Candidate "${candId}" to Learning Inbox (Undo-able).`);
    return true;
  }

  attachDefaultApplicabilityToCandidate(candidateId: ID) {
    const cand = this.data.v19Learning.candidates.find((c) => c.id === candidateId);
    const defaultEnv = this.data.v19Learning.envelopes.find(
      (e) => e.workspaceId === this.activeWorkspace.id,
    );
    if (!cand || !defaultEnv) return false;
    this.pushUndo(`Attach Applicability Envelope to ${candidateId}`);
    this.data.v19Learning.candidates = this.data.v19Learning.candidates.map((c) =>
      c.id === candidateId
        ? {
            ...c,
            proposedApplicabilityRef: {
              entityId: defaultEnv.id,
              revisionId: defaultEnv.revisionId,
            },
            readinessLabel: 'review-ready',
            status: 'under-review',
            updatedAt: this.referenceClock,
          }
        : c,
    );
    this.notify(
      'success',
      `Bound Applicability Envelope "${defaultEnv.id}" to candidate ${candidateId}.`,
    );
    return true;
  }

  reviewAndDecideCandidate(input: {
    candidateId: ID;
    decision: 'approve-active' | 'approve-provisional' | 'request-validation' | 'reject';
    reviewerId: string;
    rationale: string;
  }) {
    const candRow = this.workspaceV19Candidates.find((c) => c.candidate.id === input.candidateId);
    if (!candRow) return false;

    if (input.decision === 'approve-active' && !candRow.gateEval.activePromotionEligible) {
      this.notify(
        'error',
        `Active Promotion Blocked: ${candRow.gateEval.blockingReasons[0] ?? 'Mandatory Promotion Gates unresolved.'}`,
      );
      return false;
    }
    if (
      input.decision === 'approve-provisional' &&
      !candRow.gateEval.provisionalPromotionEligible
    ) {
      this.notify(
        'error',
        `Provisional Promotion Blocked: ${candRow.gateEval.blockingReasons[0] ?? 'Requires preliminary empirical evidence and explicit scope.'}`,
      );
      return false;
    }

    const newLearningId =
      input.decision === 'approve-active' || input.decision === 'approve-provisional'
        ? `LR-PROM-${++this.seq}`
        : candRow.candidate.id;
    const newRevId = `${newLearningId.toLowerCase()}-v1`;
    const rcpId = `KRR-${++this.seq}`;

    const rcpRes = createKnowledgeReviewReceipt({
      id: rcpId,
      learningRef: { entityId: newLearningId, revisionId: newRevId },
      candidateRef: { entityId: candRow.candidate.id, revisionId: candRow.candidate.revisionId },
      gateEvaluations: candRow.gateEval.gates,
      decision: input.decision,
      reviewerId: input.reviewerId,
      rationale: input.rationale,
      reviewedAt: this.referenceClock,
      reviewDueAt: '2027-05-29T12:00:00Z',
    });

    if (rcpRes.status !== 'ok' || !rcpRes.receipt || !rcpRes.governanceEvent) {
      this.notify('error', rcpRes.reason ?? 'Promotion receipt validation failed.');
      return false;
    }

    if (input.decision === 'approve-active' || input.decision === 'approve-provisional') {
      const envRef = candRow.candidate.proposedApplicabilityRef ?? {
        entityId: 'LENV-DOC-GEN',
        revisionId: 'env-rev-1',
      };
      const newIdentity: LearningIdentityRecord = {
        id: newLearningId,
        originWorkspaceId: candRow.candidate.workspaceId,
        currentRevisionId: newRevId,
        lifecycle: input.decision === 'approve-active' ? 'active' : 'provisional',
        sourceCandidateIds: [candRow.candidate.id],
        reviewDueAt: '2027-05-29T12:00:00Z',
        createdAt: this.referenceClock,
        updatedAt: this.referenceClock,
      };
      const newRevision: LearningRevision = {
        id: newRevId,
        learningId: newLearningId,
        parentRevisionId: null,
        revisionNumber: 1,
        title: candRow.candidate.title.replace(/^LC-\w+\s—\s/, `${newLearningId} — `),
        statement: candRow.candidate.proposedStatement,
        guidance: candRow.candidate.proposedGuidance,
        category: candRow.candidate.category,
        knowledgeType: candRow.candidate.knowledgeType,
        evidenceRefs: [...candRow.candidate.evidenceRefs, ...candRow.candidate.counterEvidenceRefs],
        evidenceAssessment: input.decision === 'approve-active' ? 'supported' : 'preliminary',
        applicabilityRef: envRef,
        scope: candRow.candidate.proposedScope,
        limitations: candRow.candidate.knownLimitations,
        exclusions:
          candRow.candidate.proposedExclusions.length > 0
            ? candRow.candidate.proposedExclusions
            : ['Contexts outside declared Applicability Envelope'],
        authority: 'advisory',
        status: 'approved',
        dataOrigin: 'local-human-draft',
        changeReason: `Promoted (${input.decision}) from Inbox candidate ${candRow.candidate.id}`,
        authoredBy: input.reviewerId.trim(),
        authoredAt: this.referenceClock,
      };

      this.data.v19Learning.identities = [newIdentity, ...this.data.v19Learning.identities];
      this.data.v19Learning.revisions = [newRevision, ...this.data.v19Learning.revisions];
      this.data.v19Learning.candidates = this.data.v19Learning.candidates.map((c) =>
        c.id === candRow.candidate.id
          ? {
              ...c,
              status: 'promoted',
              promotedLearningRef: { entityId: newLearningId, revisionId: newRevId },
              updatedAt: this.referenceClock,
            }
          : c,
      );
      this.data.v19Learning.reviewReceipts = [
        rcpRes.receipt,
        ...this.data.v19Learning.reviewReceipts,
      ];
      this.data.v19Learning.governanceEvents = [
        rcpRes.governanceEvent,
        ...this.data.v19Learning.governanceEvents,
      ];
      this.selectedLearningV19Id = newLearningId;
      this.notify(
        'success',
        `Promoted ${candRow.candidate.id} -> ${newLearningId}@${newRevId} (${newIdentity.lifecycle}) with immutable receipt ${rcpId}.`,
      );
      return true;
    }

    this.pushUndo(`Update candidate ${candRow.candidate.id} (${input.decision})`);
    this.data.v19Learning.candidates = this.data.v19Learning.candidates.map((c) =>
      c.id === candRow.candidate.id
        ? {
            ...c,
            status: input.decision === 'reject' ? 'rejected' : 'under-review',
            requestedAction:
              input.decision === 'request-validation'
                ? 'request-experiment-validation'
                : c.requestedAction,
            updatedAt: this.referenceClock,
          }
        : c,
    );
    this.data.v19Learning.reviewReceipts = [
      rcpRes.receipt,
      ...this.data.v19Learning.reviewReceipts,
    ];
    this.notify('info', `Recorded candidate review decision "${input.decision}" (${rcpId}).`);
    return true;
  }

  createNewLearningRevisionDraft(input: {
    learningId: ID;
    statement: string;
    guidance: string;
    changeReason: string;
    authoredBy: string;
  }) {
    const row = this.evaluatedV19KnowledgeRows.find((r) => r.identity.id === input.learningId);
    if (!row) return false;
    const newRevNum = row.revision.revisionNumber + 1;
    const newRevId = `${row.identity.id.toLowerCase()}-v${newRevNum}-draft-${++this.seq}`;
    const draft = createRevisionDraft({
      baseRevision: row.revision,
      newRevisionId: newRevId,
      updates: {
        statement: input.statement.trim() || row.revision.statement,
        guidance: input.guidance.trim() || row.revision.guidance,
      },
      changeReason: input.changeReason,
      authoredBy: input.authoredBy,
      authoredAt: this.referenceClock,
    });
    const val = validateLearningRevision(draft, row.envelope);
    if (!val.valid) {
      this.notify('error', val.errors[0]);
      return false;
    }

    this.pushUndo(`Create draft revision ${newRevId} on ${row.identity.id}`);
    this.data.v19Learning.revisions = [draft, ...this.data.v19Learning.revisions];
    this.notify(
      'success',
      `Created immutable-preserving draft revision "${newRevId}" (approved ${row.revision.id} remains untouched; requires new approval receipt).`,
    );
    return true;
  }

  approveLearningRevisionDraft(revisionId: ID, reviewerId: string, rationale: string) {
    const draft = this.data.v19Learning.revisions.find(
      (r) => r.id === revisionId && r.status === 'draft',
    );
    if (!draft) return false;
    const ident = this.data.v19Learning.identities.find((i) => i.id === draft.learningId);
    if (!ident) return false;

    const rcpId = `KRR-REV-${++this.seq}`;
    const rcpRes = createKnowledgeReviewReceipt({
      id: rcpId,
      learningRef: { entityId: ident.id, revisionId: draft.id },
      gateEvaluations: [],
      decision: 'reaffirm',
      reviewerId,
      rationale,
      reviewedAt: this.referenceClock,
      reviewDueAt: '2027-06-01T12:00:00Z',
    });
    if (rcpRes.status !== 'ok' || !rcpRes.receipt || !rcpRes.governanceEvent) {
      this.notify('error', rcpRes.reason ?? 'Revision approval failed.');
      return false;
    }

    const prevRevId = ident.currentRevisionId;
    this.data.v19Learning.revisions = this.data.v19Learning.revisions.map((r) => {
      if (r.id === draft.id) return { ...r, status: 'approved' as const };
      if (r.id === prevRevId) return { ...r, status: 'superseded' as const };
      return r;
    });
    this.data.v19Learning.identities = this.data.v19Learning.identities.map((i) =>
      i.id === ident.id
        ? {
            ...i,
            currentRevisionId: draft.id,
            lifecycle: i.lifecycle === 'needs-revalidation' ? 'active' : i.lifecycle,
            reviewDueAt: '2027-06-01T12:00:00Z',
            updatedAt: this.referenceClock,
          }
        : i,
    );
    this.data.v19Learning.reviewReceipts = [
      rcpRes.receipt,
      ...this.data.v19Learning.reviewReceipts,
    ];
    this.data.v19Learning.governanceEvents = [
      {
        ...rcpRes.governanceEvent,
        eventType: 'revision-approved',
      },
      ...this.data.v19Learning.governanceEvents,
    ];
    this.syncLegacyV14LearningProjection();
    this.notify(
      'success',
      `Approved ${ident.id}@${draft.id} (${prevRevId} marked superseded; pinned Playbooks/Grants remain on ${prevRevId} until reviewed).`,
    );
    return true;
  }

  governLearningRecordLifecycle(input: {
    learningId: ID;
    decision: Extract<KnowledgeReviewDecision, 'reaffirm' | 'quarantine' | 'retract' | 'archive'>;
    reviewerId: string;
    rationale: string;
  }) {
    const row = this.evaluatedV19KnowledgeRows.find((r) => r.identity.id === input.learningId);
    if (!row) return false;
    const rcpId = `KRR-GOV-${++this.seq}`;
    const rcpRes = createKnowledgeReviewReceipt({
      id: rcpId,
      learningRef: { entityId: row.identity.id, revisionId: row.revision.id },
      gateEvaluations: [],
      decision: input.decision,
      reviewerId: input.reviewerId,
      rationale: input.rationale,
      reviewedAt: this.referenceClock,
      reviewDueAt: input.decision === 'reaffirm' ? '2027-06-01T12:00:00Z' : null,
    });
    if (rcpRes.status !== 'ok' || !rcpRes.receipt || !rcpRes.governanceEvent) {
      this.notify('error', rcpRes.reason ?? 'Governance action blocked.');
      return false;
    }

    const nextLifecycle: LearningLifecycle =
      input.decision === 'reaffirm'
        ? 'active'
        : input.decision === 'quarantine'
          ? 'quarantined'
          : input.decision === 'retract'
            ? 'retracted'
            : 'archived';

    this.data.v19Learning.identities = this.data.v19Learning.identities.map((i) =>
      i.id === row.identity.id
        ? {
            ...i,
            lifecycle: nextLifecycle,
            reviewDueAt: input.decision === 'reaffirm' ? '2027-06-01T12:00:00Z' : null,
            quarantineInfo:
              input.decision === 'quarantine'
                ? {
                    trigger: 'Manual reviewer quarantine',
                    affectedRevisionId: row.revision.id,
                    evidenceRefs: row.revision.evidenceRefs,
                    reviewerId: input.reviewerId,
                    reason: input.rationale,
                    requiredResolution: 'Revalidate upstream evidence before restoring.',
                    quarantinedAt: this.referenceClock,
                  }
                : i.quarantineInfo,
            retractionInfo:
              input.decision === 'retract'
                ? {
                    reason: input.rationale,
                    retractedBy: input.reviewerId,
                    retractedAt: this.referenceClock,
                    affectedRevisionId: row.revision.id,
                  }
                : i.retractionInfo,
            updatedAt: this.referenceClock,
          }
        : i,
    );
    this.data.v19Learning.reviewReceipts = [
      rcpRes.receipt,
      ...this.data.v19Learning.reviewReceipts,
    ];
    this.data.v19Learning.governanceEvents = [
      rcpRes.governanceEvent,
      ...this.data.v19Learning.governanceEvents,
    ];
    this.data.v19Learning.revalidationRequests = this.data.v19Learning.revalidationRequests.map(
      (req) =>
        req.learningRef.entityId === row.identity.id
          ? { ...req, status: 'resolved' as const }
          : req,
    );
    this.syncLegacyV14LearningProjection();
    this.notify(
      'success',
      `Recorded append-only governance event "${input.decision}" (${rcpId}) on ${row.identity.id}.`,
    );
    return true;
  }

  resolveLearningContradiction(input: {
    contradictionId: ID;
    action: ContradictionResolutionAction;
    reviewerId: string;
    rationale: string;
  }) {
    const ctr = this.workspaceV19Contradictions.find((c) => c.id === input.contradictionId);
    if (!ctr) return false;
    const val = validateResolutionProposal({
      contradiction: ctr,
      proposedAction: input.action,
      rationale: input.rationale,
      reviewerId: input.reviewerId,
    });
    if (!val.valid) {
      this.notify('error', val.reason);
      return false;
    }

    const rcpId = `CTR-RCP-${++this.seq}`;
    const receipt = createContradictionReceipt({
      id: rcpId,
      contradiction: ctr,
      selectedResolution: input.action,
      rationale: input.rationale,
      reviewerId: input.reviewerId,
      effectiveAt: this.referenceClock,
      impactedDependencyIds: [ctr.leftLearningRef.entityId, ctr.rightLearningRef.entityId],
    });
    this.data.v19Learning.contradictionReceipts = [
      receipt,
      ...this.data.v19Learning.contradictionReceipts,
    ];
    this.data.v19Learning.contradictions = this.data.v19Learning.contradictions.map((c) =>
      c.id === ctr.id ? { ...c, status: 'resolved' as const, resolutionReceiptId: rcpId } : c,
    );
    this.notify(
      'success',
      `Resolved contradiction ${ctr.id} via "${input.action}" (Receipt ${rcpId}).`,
    );
    return true;
  }

  createPlaybookUpgradeDraft(playbookRevisionId: ID) {
    const pbRow = this.authorizedV19Playbooks.find((p) => p.playbook.id === playbookRevisionId);
    if (!pbRow) return false;
    const newPbRevId = `${pbRow.playbook.playbookId.toLowerCase()}-v${pbRow.playbook.revisionNumber + 1}-draft-${++this.seq}`;
    const upgraded = preparePlaybookUpgrade({
      playbook: pbRow.playbook,
      identities: this.data.v19Learning.identities,
      newRevisionId: newPbRevId,
      authoredBy: 'Dr. Musab',
      authoredAt: this.referenceClock,
    });
    this.pushUndo(`Prepare Playbook upgrade draft ${newPbRevId}`);
    this.data.v19Learning.playbooks = [upgraded, ...this.data.v19Learning.playbooks];
    this.selectedPlaybookRevisionId = newPbRevId;
    this.notify(
      'success',
      `Prepared Playbook draft "${newPbRevId}" removing retracted/quarantined lessons and updating pinned revisions (historical ${pbRow.playbook.id} preserved).`,
    );
    return true;
  }

  createNewPlaybookDraft(input: { title: string; category: PlaybookCategory; purpose: string }) {
    if (!input.title.trim()) {
      this.notify('error', 'Playbook draft requires a title.');
      return false;
    }
    const pbId = `PB-NEW-${++this.seq}`;
    const revId = `${pbId.toLowerCase()}-v1-draft`;
    const activeRows = this.evaluatedV19KnowledgeRows
      .filter((r) => r.identity.lifecycle === 'active')
      .slice(0, 3);
    const defaultEnv =
      this.data.v19Learning.envelopes.find((e) => e.workspaceId === this.activeWorkspace.id) ??
      this.data.v19Learning.envelopes[0];

    const draft: CreativePlaybookRevision = {
      id: revId,
      playbookId: pbId,
      revisionNumber: 1,
      category: input.category,
      title: input.title.trim(),
      purpose: input.purpose.trim() || 'Conditional version-pinned guidance.',
      contextRequirements: [`Workspace = ${this.activeWorkspace.id}`],
      exceptions: ['Verify individual lesson exclusions before application'],
      scope: { level: 'workspace', workspaceId: this.activeWorkspace.id },
      entries: activeRows.map((r, idx) => ({
        id: `${revId}-e-${idx + 1}`,
        sectionTitle: `${idx + 1}. ${r.revision.title.slice(0, 42)}`,
        learningRef: { entityId: r.identity.id, revisionId: r.revision.id },
        applicabilityRef: r.revision.applicabilityRef,
        conditionalRule: 'Apply when task context matches Applicability Envelope',
        guidanceNote: r.revision.guidance,
        order: idx + 1,
      })),
      applicabilityRef: { entityId: defaultEnv.id, revisionId: defaultEnv.revisionId },
      status: 'draft',
      approvalReceiptId: null,
      authoredBy: 'Dr. Musab',
      authoredAt: this.referenceClock,
    };

    this.pushUndo(`Create Playbook draft ${pbId}`);
    this.data.v19Learning.playbooks = [draft, ...this.data.v19Learning.playbooks];
    this.selectedPlaybookRevisionId = revId;
    this.learningWorkbenchMode = 'playbook';
    this.notify('success', `Created conditional Playbook draft "${pbId}" (${revId}).`);
    return true;
  }

  simulateContextualRetrieval() {
    const pktId = `KCP-${++this.seq}`;
    const packet = buildKnowledgeContextPacket({
      packetId: pktId,
      request: {
        requestingActor: 'Dr. Musab (Simulated Preview)',
        requestingModule: this.learningSimConsumer,
        context: this.learningSimTaskContext,
        queryText: this.retrievalQueryText,
        requestedCategories:
          this.learningCategoryFilter === 'all' ? [] : [this.learningCategoryFilter],
        budget: {
          maxLessons: this.retrievalMaxLessons,
          maxPlaybooks: 2,
          maxExcerptChars: 2400,
        },
        allowExploratoryProvisional: this.retrievalExploratoryMode,
      },
      identities: this.data.v19Learning.identities,
      revisions: this.data.v19Learning.revisions,
      envelopes: this.data.v19Learning.envelopes,
      evidencePool: this.data.v19Learning.evidencePool,
      contradictions: this.data.v19Learning.contradictions,
      playbooks: this.data.v19Learning.playbooks,
      grants: this.data.v19Learning.sharingGrants,
      approvedGlobalReceiptIds: this.data.v19Learning.approvedGlobalReceiptIds,
      referenceClockIso: this.referenceClock,
    });

    this.data.v19Learning.contextPackets = [packet, ...this.data.v19Learning.contextPackets];
    this.selectedContextPacketId = pktId;
    if (packet.lessons.length === 0) {
      this.notify(
        'warning',
        `Generated ${pktId}: No suitable reviewed knowledge is available for this context.`,
      );
    } else {
      this.notify(
        'success',
        `Generated advisory Knowledge Context Packet "${pktId}" (${packet.lessons.length} version-pinned lesson(s); executionAuthorized: false).`,
      );
    }
    return packet;
  }

  approveTransferRequest(requestId: ID, reviewerId: string) {
    const req = this.data.v19Learning.transferRequests.find((tr) => tr.id === requestId);
    if (!req) return false;
    const val = validateTransferApproval({ request: req, reviewerId });
    if (!val.valid) {
      this.notify('error', val.reason);
      return false;
    }

    const grantId = `GRANT-${++this.seq}`;
    const grant: KnowledgeSharingGrant = {
      id: grantId,
      sourceLearningRef: req.sourceLearningRef,
      sourceWorkspaceId: req.sourceWorkspaceId,
      destinationWorkspaceIds: [req.destinationWorkspaceId],
      allowedConsumerModules: [req.destinationContext.consumerModule, 'Learning'],
      sanitizedSummary: req.sanitizedGuidancePreview,
      redactedFields: req.requiredRedactions,
      approvedBy: reviewerId.trim(),
      approvedAt: this.referenceClock,
      expiresAt: '2027-06-01T00:00:00Z',
      revokedAt: null,
      transferReceiptId: `TR-RCP-${this.seq}`,
      limitations: [
        'Version-pinned transfer grant; does not automatically prove destination effectiveness.',
      ],
    };

    this.data.v19Learning.sharingGrants = [grant, ...this.data.v19Learning.sharingGrants];
    this.data.v19Learning.transferRequests = this.data.v19Learning.transferRequests.map((tr) =>
      tr.id === requestId
        ? {
            ...tr,
            status: 'approved' as const,
            grantId,
            reviewedBy: reviewerId.trim(),
            reviewedAt: this.referenceClock,
          }
        : tr,
    );
    this.notify(
      'success',
      `Approved version-scoped Sharing Grant "${grantId}" for ${req.sourceLearningRef.entityId}@${req.sourceLearningRef.revisionId} -> ${req.destinationWorkspaceId}.`,
    );
    return true;
  }

  revokeSharingGrant(grantId: ID, actorId = 'Dr. Musab') {
    const target = this.data.v19Learning.sharingGrants.find((g) => g.id === grantId);
    if (!target || target.revokedAt) return false;
    const revoked = evaluateGrantRevocation(target, this.referenceClock);
    this.data.v19Learning.sharingGrants = this.data.v19Learning.sharingGrants.map((g) =>
      g.id === grantId ? revoked : g,
    );
    this.data.v19Learning.governanceEvents = [
      {
        id: `GEV-REV-${++this.seq}`,
        learningRef: target.sourceLearningRef,
        eventType: 'transfer-revoked',
        receiptRef: null,
        actorId,
        rationale: `Revoked cross-workspace sharing grant ${grantId}; destination retrieval immediately invalidated.`,
        recordedAt: this.referenceClock,
        effectiveAt: this.referenceClock,
      },
      ...this.data.v19Learning.governanceEvents,
    ];
    // Re-check current selection if viewer was relying on this grant!
    const stillAllowed = this.authorizedV19Knowledge.some(
      (x) => x.identity.id === this.selectedLearningV19Id,
    );
    if (!stillAllowed) {
      this.selectedLearningV19Id = this.authorizedV19Knowledge[0]?.identity.id ?? '';
    }
    this.notify(
      'warning',
      `Revoked sharing grant "${grantId}" (immutable revocation event recorded; destination retrieval invalidated).`,
    );
    return true;
  }

  resetDemoState() {
    this.data = createAnalyzeFixtures();
    this.activeWorkspaceId = 'VAS';
    this.selectedPublicationId = 'pub-dep-ep03-yt';
    this.platformFilter = 'all';
    this.formatFilter = 'all';
    this.selectedMetricId = 'views';
    this.selectedFindingId = 'fnd-dep03-dropoff';
    this.selectedExperimentId = 'exp-thumb-packaging';
    this.selectedLearningId = 'lr-warm-doc-packaging';
    this.selectedProposalId = 'ap-studio-pacing-01';
    this.selectedRetentionBinIndex = 3;
    this.retentionWorkbenchMode = 'workbench';
    this.selectedSnapshotId = 'snap-ret-dep03-28d';
    this.selectedRetentionBaselineId = 'rbc-dep03-matched-28d';
    this.selectedRetentionEventId = 'RET-018';
    this.retentionCursorMs = 360_000;
    this.selectedRangeMs = { startMs: 312_000, endMs: 387_000 };
    this.zoomRangeMs = null;
    this.temporalAlignmentMode = 'absolute-time';
    this.focusWorkbenchMode = false;
    this.audienceWorkbenchMode = 'composition';
    this.selectedAudienceSnapshotId = 'asnap-vas-curr-28d';
    this.comparisonAudienceSnapshotId = 'asnap-vas-prev-28d';
    this.selectedAudienceSegmentId = 'seg-beh-series-followers';
    this.comparisonAffinitySegmentId = 'seg-yt-new';
    this.selectedVoiceThemeId = 'vthm-practical-examples';
    this.selectedAudienceNeedId = 'need-practical-examples';
    this.selectedAffinityTopicId = 'documentary';
    this.selectedAffinityFormatId = 'long-form';
    this.selectedAudienceFindingId = 'afnd-practical-examples';
    this.selectedFeedbackItemId = 'fb-01';
    this.voiceViewTab = 'themes';
    this.voiceLanguageFilter = 'all';
    this.voiceSearchQuery = '';
    this.audienceFocusSurface = 'none';
    this.activeExtraAudienceCouncilIds = [];
    this.opportunityWorkbenchMode = 'portfolio';
    this.activeOpportunityDockPanel = 'recovery-matrix';
    this.opportunityDockOpen = true;
    this.selectedOpportunityV16Id = 'OPP-024';
    this.opportunityCategoryFilter = 'all';
    this.opportunityStatusFilter = 'all';
    this.opportunitySearchQuery = '';
    this.opportunitySortBy = 'priority';
    this.selectedEconomicsMode = 'base';
    this.frontierFocusMode = false;
    this.activeExtraOpportunityCouncilIds = [];
    this.experimentWorkbenchMode = 'analysis';
    this.selectedExperimentV18Id = 'EXP-018';
    this.selectedHypothesisV18Id = 'HYP-024';
    this.experimentRegisterTab = 'experiments';
    this.experimentSavedView = 'all';
    this.experimentLifecycleFilter = 'all';
    this.experimentDesignFilter = 'all';
    this.experimentOutcomeFilter = 'all';
    this.experimentSearchQuery = '';
    this.experimentRegisterCollapsed = false;
    this.experimentFocusMode = false;
    this.experimentDockOpen = true;
    this.activeExperimentDockTab = 'replication';
    this.activeExtraExperimentCouncilIds = [];
    this.learningWorkbenchMode = 'registry';
    this.selectedLearningV19Id = 'lr-warm-doc-packaging';
    this.selectedLearningCandidateId = 'LC-041';
    this.learningLeftRailTab = 'inbox';
    this.learningInboxCollapsed = false;
    this.learningFocusMode = false;
    this.learningDockOpen = true;
    this.activeLearningDockTab = 'contradictions';
    this.learningSavedFilterView = 'all-authorized';
    this.learningCategoryFilter = 'all';
    this.learningLifecycleFilter = 'all';
    this.learningEvidenceFilter = 'all';
    this.learningFreshnessFilter = 'all';
    this.learningSearchQuery = '';
    this.selectedLearningIdsBatch = [];
    this.selectedPlaybookRevisionId = 'pb-003-v2';
    this.selectedContextPacketId = 'KCP-024';
    this.selectedContradictionId = 'CTR-LRN-02';
    this.selectedGraphRelationFilter = 'all';
    this.showKnowledgeGraphTable = false;
    this.transferTargetWorkspaceId = 'history-workspace';
    this.learningSimDomain = 'science-documentary';
    this.learningSimAudienceLevel = 'general-science';
    this.learningSimStage = 'script';
    this.learningSimObjective = 'explanation-clarity';
    this.learningSimConsumer = 'Script';
    this.retrievalQueryText = 'concrete example ratio explanation';
    this.retrievalExploratoryMode = false;
    this.retrievalMaxLessons = 4;
    this.activeExtraLearningAdvisorIds = [];
    this.enabledOverlays = [...ALL_OVERLAY_LAYERS];
    this.undoStack = [];
    this.redoStack = [];
    this.notify('info', 'Reset VAS Analyze demo dataset to baseline.');
  }
}
