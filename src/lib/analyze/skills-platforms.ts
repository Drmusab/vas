// Skills Map Registry Resolver (Section 20), Bounded AI Analyst Council Profiles (Section 19),
// and Cross-Platform Capability Descriptors (Section 21) for VAS Analyze V14.

import { registrySnapshot } from '../ai-system/registry.generated.ts';
import type {
  AnalyzeSkillPassport,
  AnalyzeSpecialistProfile,
  AudienceCouncilSpecialist,
  ExperimentCouncilSpecialist,
  ID,
  LearningAdvisorSpecialist,
  OpportunityCouncilSpecialist,
  PlatformCapabilityDescriptor,
  RetentionCouncilSpecialist,
} from './domain.ts';

const analyticsStage = registrySnapshot.stages.find((s) => s.name === 'Analytics Learning');

export const ANALYZE_SKILLS_SNAPSHOT_META = {
  generated: registrySnapshot.generated,
  totalSkills: registrySnapshot.totalSkills, // 306
  lifecycleStages: registrySnapshot.stages.length, // 12
  totalScripts: registrySnapshot.totalScripts, // 1,932
  supportingFilesCount: 6368,
  totalFindings: registrySnapshot.totalFindings, // 274
  reportedMeanQuality: 95.5,
  analyticsLearningSkills: analyticsStage?.skills ?? 17, // Verified: 17
  analyticsLearningScripts: analyticsStage?.scripts ?? 160, // Verified: 160
  analyticsLearningFindings: analyticsStage?.findings ?? 21, // Verified: 21
} as const;

export const ANALYZE_SKILL_CANDIDATES: readonly {
  requestedId: ID;
  responsibility: string;
}[] = [
  {
    requestedId: 'viewer-retention',
    responsibility: 'Retention investigations and drop-off bin diagnostics',
  },
  {
    requestedId: 'audience-retention-diagnosis',
    responsibility: 'Retention diagnosis and segment stability checks',
  },
  {
    requestedId: 'story-comment-mining',
    responsibility: 'Aggregate comment-theme intelligence and recurring questions',
  },
  {
    requestedId: 'ab-title-thumbnail-testing',
    responsibility: 'Packaging experiment design and variant guardrails',
  },
  {
    requestedId: 'creator-experimentation-learning-loop',
    responsibility: 'Matched baselines, experiment validity, and scoped learning contracts',
  },
  {
    requestedId: 'story-analytics-feedback',
    responsibility: 'Evidence-linked production feedback proposals for Script & Story',
  },
  {
    requestedId: 'weekly-creator-review',
    responsibility: 'Periodic performance signal inbox and cohort review packets',
  },
  {
    requestedId: 'channel-goal-scorecard',
    responsibility: 'Goal-oriented KPI variance and metric-definition validation',
  },
  {
    requestedId: 'post-publish-optimization',
    responsibility: 'Post-publish packaging and metadata investigation proposals',
  },
  {
    requestedId: 'retention-editing-execution',
    responsibility: 'Studio handoff preparation for pacing and visual density revisions',
  },
  {
    requestedId: 'cohort-dropoff-diagnoser-skill',
    responsibility: 'Available cohort retention divergence and configurable drop comparison',
  },
  {
    requestedId: 'audience-avatar',
    responsibility:
      'Intended audience assumptions, Jobs-to-be-Done framing, and target conflict checks (never fictional personas)',
  },
  {
    requestedId: 'channel-positioning-uvp-skill',
    responsibility: 'Channel positioning promise vs observed audience expectation alignment',
  },
  {
    requestedId: 'youtube-session-path-architect-skill',
    responsibility: 'Aggregate return-viewing session paths and series continuation design',
  },
  {
    requestedId: 'audience-sentiment-simulator-skill',
    responsibility:
      'Pre-publish expectation stress-testing (strictly separated from observed audience feedback)',
  },
  {
    requestedId: 'short-form-repurposing-manifest',
    responsibility: 'Cross-format transfer feasibility and caveat-preserving repurposing checks',
  },
  {
    requestedId: 'monetization-angle',
    responsibility: 'Hypothetical monetization scenario assumptions and RPM break-even context',
  },
  {
    requestedId: 'creator-monetization-breakdown',
    responsibility: 'Revenue dependency and multi-objective value concentration audit',
  },
  {
    requestedId: 'analytics-to-next-idea',
    responsibility: 'Reviewed opportunity-to-Idea-Lab handoff boundary (never auto-creating ideas)',
  },
  {
    requestedId: 'master-content-os',
    responsibility: 'Governed creative orchestration context consuming reviewed advisory knowledge',
  },
] as const;

export const EXPERIMENTATION_LOOP_SCRIPT_MAP: readonly {
  scriptName: string;
  frontendEngineCounterpart: string;
  roleSummary: string;
}[] = [
  {
    scriptName: 'baseline_builder.py',
    frontendEngineCounterpart: 'buildMatchedBaseline()',
    roleSummary: 'Constructs matched-cohort baselines without silently relaxing criteria.',
  },
  {
    scriptName: 'comparability_checker.py',
    frontendEngineCounterpart: 'validateAggregationCompatibility()',
    roleSummary: 'Verifies metric versions, units, currencies, and content-age comparability.',
  },
  {
    scriptName: 'confounder_detector.py',
    frontendEngineCounterpart: 'Confounder Inspector (observed vs plausible)',
    roleSummary: 'Flags paid boosts, seasonality, traffic shifts, and timing confounders.',
  },
  {
    scriptName: 'hypothesis_builder.py',
    frontendEngineCounterpart: 'AnalyticalHypothesis builder',
    roleSummary: 'Compiles structured testable hypotheses from reviewed findings.',
  },
  {
    scriptName: 'metric_selector.py',
    frontendEngineCounterpart: 'resolveMetricDefinition()',
    roleSummary: 'Selects versioned primary and secondary metrics with contextual direction.',
  },
  {
    scriptName: 'guardrail_checker.py',
    frontendEngineCounterpart: 'evaluateExperimentGuardrails()',
    roleSummary: 'Blocks adoption when factual accuracy, rights, or accessibility fail.',
  },
  {
    scriptName: 'sample_size_helper.py',
    frontendEngineCounterpart: 'validateExperimentDesign()',
    roleSummary: 'Checks minimum per-variant exposure thresholds before outcome review.',
  },
  {
    scriptName: 'statistical_analysis.py',
    frontendEngineCounterpart: 'calculateSupportedEffectEstimate()',
    roleSummary: 'Computes deterministic point differences without fabricating p-values.',
  },
  {
    scriptName: 'replication_manager.py',
    frontendEngineCounterpart: 'evaluateExperimentValidity() -> needs-replication',
    roleSummary: 'Tracks observational or single-episode findings awaiting replication.',
  },
  {
    scriptName: 'learning_registry.py',
    frontendEngineCounterpart: 'validateLearningRecord() & resolveLearningApplicability()',
    roleSummary: 'Maintains versioned, scoped, supersedable, and retractable lessons.',
  },
  {
    scriptName: 'validity_auditor.py',
    frontendEngineCounterpart: 'detectLearningDrift() & propagateEvidenceInvalidation()',
    roleSummary: 'Audits contradictory evidence, metric version changes, and stale references.',
  },
] as const;

export function resolveAnalyzeSkillPassports(): readonly AnalyzeSkillPassport[] {
  return ANALYZE_SKILL_CANDIDATES.map((cand) => {
    const match = registrySnapshot.skills.find(
      (s) =>
        s.id === cand.requestedId ||
        s.name === cand.requestedId ||
        s.id === `${cand.requestedId}-skill` ||
        s.id === cand.requestedId.replace(/-manifest$/, '-skill'),
    );

    return {
      requestedId: cand.requestedId,
      registryId: match?.id ?? cand.requestedId,
      name: match?.name ?? cand.requestedId,
      lifecycleStage: match?.lifecycleStage ?? 'Unknown',
      analyzeResponsibility: cand.responsibility,
      scriptCount: match?.scriptCount ?? 0,
      findingCount: match?.findingCount ?? 0,
      qualityScore: match?.quality ?? 0,
      registryStatus:
        match?.registryStatus === 'verified'
          ? 'verified'
          : match?.registryStatus === 'prototype'
            ? 'prototype'
            : match
              ? 'needs-repair'
              : 'unknown',
      verificationState: 'not-verified',
      sampleScripts: (match?.scriptReferences ?? []).slice(0, 6),
    };
  });
}

export const ANALYZE_SPECIALIST_PROFILES: readonly AnalyzeSpecialistProfile[] = [
  {
    id: 'an-spec-coordinator',
    name: 'Analytics Coordinator',
    role: 'coordinator',
    defaultActive: true,
    relevantViews: [
      'overview',
      'content-retention',
      'audience',
      'opportunities',
      'experiments',
      'learning',
    ],
    summary: 'Routes context to 1–2 relevant specialists; prevents multi-agent speculation loops.',
  },
  {
    id: 'an-spec-performance',
    name: 'Performance Analyst',
    role: 'performance-analyst',
    defaultActive: true,
    relevantViews: ['overview'],
    summary: 'Interprets matched-baseline KPI deltas, content-age curves, and goal variance.',
  },
  {
    id: 'an-spec-retention',
    name: 'Retention Analyst',
    role: 'retention-analyst',
    defaultActive: false,
    relevantViews: ['content-retention', 'overview'],
    summary: 'Aligns published retention bins with read-only Script, Story, and Shot structure.',
  },
  {
    id: 'an-spec-audience',
    name: 'Audience Analyst',
    role: 'audience-analyst',
    defaultActive: false,
    relevantViews: ['audience'],
    summary: 'Synthesizes aggregate viewer segments and anonymized comment themes.',
  },
  {
    id: 'an-spec-packaging',
    name: 'Packaging Analyst',
    role: 'packaging-analyst',
    defaultActive: false,
    relevantViews: ['overview', 'experiments'],
    summary: 'Evaluates title/thumbnail promise alignment against post-click retention.',
  },
  {
    id: 'an-spec-competitive',
    name: 'Competitive Analyst',
    role: 'competitive-analyst',
    defaultActive: false,
    relevantViews: ['opportunities'],
    summary: 'Compares public Channels competitor observations without inventing private metrics.',
  },
  {
    id: 'an-spec-opportunity',
    name: 'Opportunity Scout',
    role: 'opportunity-scout',
    defaultActive: false,
    relevantViews: ['opportunities'],
    summary: 'Identifies matched-cohort outliers and Content DNA patterns worth testing.',
  },
  {
    id: 'an-spec-experiment',
    name: 'Experiment Designer',
    role: 'experiment-designer',
    defaultActive: false,
    relevantViews: ['experiments'],
    summary: 'Designs controlled experiments with sample rules, confounders, and guardrails.',
  },
  {
    id: 'an-spec-critic',
    name: 'Evidence Critic',
    role: 'evidence-critic',
    defaultActive: true,
    relevantViews: [
      'overview',
      'content-retention',
      'audience',
      'opportunities',
      'experiments',
      'learning',
    ],
    summary: 'Challenges causal overreach, missing denominators, and confounded comparisons.',
  },
  {
    id: 'an-spec-curator',
    name: 'Learning Curator',
    role: 'learning-curator',
    defaultActive: false,
    relevantViews: ['learning'],
    summary: 'Scopes validated lessons by platform/format and monitors Learning Drift.',
  },
] as const;

export const PLATFORM_CAPABILITY_DESCRIPTORS: readonly PlatformCapabilityDescriptor[] = [
  {
    platform: 'YouTube',
    supportedFormats: ['long-form', 'short-video', 'live'],
    targetDomains: ['Views', 'Watch Time', 'Impressions CTR', 'Audience Retention', 'Packaging'],
    availableMetricsFixture: [
      'views',
      'watch-time-hours',
      'impressions-ctr',
      'avg-view-duration',
      'avg-pct-viewed',
      'completion-rate',
      'subscribers-gained',
      'estimated-revenue',
    ],
    unsupportedMetrics: ['cross-platform-unique-identity'],
    sourceType: 'first-party-import-sim',
    permissionRequirements: 'Channels OAuth read-only scope (simulated; ANALYZE-DATA-00 pending)',
    knownLimitations: ['Retention measured in coarse time bins, not frame-exact timestamps.'],
    verificationState: 'unverified-frontend-fixture',
    metricDefinitionVersion: 'yt-v2026.2',
  },
  {
    platform: 'Instagram',
    supportedFormats: ['short-video', 'carousel', 'story', 'image-post'],
    targetDomains: ['Reels plays', 'Carousels', 'Reach', 'Saves', 'Shares'],
    availableMetricsFixture: ['views', 'saves', 'shares', 'completion-rate'],
    unsupportedMetrics: ['per-slide-carousel-retention', 'impressions-ctr'],
    sourceType: 'first-party-import-sim',
    permissionRequirements: 'Business/Creator account Insights permission (simulated)',
    knownLimitations: [
      'Per-slide behavioral drop-off on carousels is unavailable and never fabricated.',
    ],
    verificationState: 'unverified-frontend-fixture',
    metricDefinitionVersion: 'ig-v2026.1',
  },
  {
    platform: 'TikTok',
    supportedFormats: ['short-video', 'live'],
    targetDomains: ['Video views', 'Watch time', '2s/6s hook hold', 'Completion'],
    availableMetricsFixture: [
      'views',
      'watch-time-hours',
      'avg-pct-viewed',
      'completion-rate',
      'shares',
    ],
    unsupportedMetrics: ['thumbnail-impressions-ctr'],
    sourceType: 'first-party-import-sim',
    permissionRequirements: 'Creator/Business analytics export (simulated)',
    knownLimitations: [
      'For-You feed impressions CTR differs semantically from YouTube browse CTR.',
    ],
    verificationState: 'unverified-frontend-fixture',
    metricDefinitionVersion: 'tt-v2026.1',
  },
  {
    platform: 'Facebook',
    supportedFormats: ['long-form', 'short-video', 'image-post'],
    targetDomains: ['Reach', '3-second views', '1-minute views', 'Shares'],
    availableMetricsFixture: ['views', 'watch-time-hours', 'shares'],
    unsupportedMetrics: ['impressions-ctr'],
    sourceType: 'manual-csv-sim',
    permissionRequirements: 'Page Insights export (simulated)',
    knownLimitations: [
      '3-second view threshold is incompatible with YouTube engaged-view definitions.',
    ],
    verificationState: 'unverified-frontend-fixture',
    metricDefinitionVersion: 'fb-v2026.1',
  },
  {
    platform: 'X',
    supportedFormats: ['text-post', 'thread', 'short-video'],
    targetDomains: ['Post impressions', 'Thread progression', 'Bookmarks', 'Reposts'],
    availableMetricsFixture: ['views', 'saves', 'shares'],
    unsupportedMetrics: ['video-retention-curve', 'watch-time-hours'],
    sourceType: 'manual-csv-sim',
    permissionRequirements: 'Account analytics CSV (simulated)',
    knownLimitations: ['Post impressions are not comparable to video views.'],
    verificationState: 'unverified-frontend-fixture',
    metricDefinitionVersion: 'x-v2026.1',
  },
  {
    platform: 'Snapchat',
    supportedFormats: ['story', 'short-video'],
    targetDomains: ['Story opens', 'Spotlight views', 'Story completion'],
    availableMetricsFixture: ['views', 'completion-rate'],
    unsupportedMetrics: ['impressions-ctr', 'video-retention-curve'],
    sourceType: 'manual-csv-sim',
    permissionRequirements: 'Public Profile export (simulated)',
    knownLimitations: ['Granular retention bins unavailable.'],
    verificationState: 'unverified-frontend-fixture',
    metricDefinitionVersion: 'snap-v2026.1',
  },
  {
    platform: 'Substack',
    supportedFormats: ['newsletter', 'article', 'audio'],
    targetDomains: ['Email opens', 'Link clicks', 'Read ratio', 'Paid/free subscriptions'],
    availableMetricsFixture: ['views', 'subscribers-gained', 'shares'],
    unsupportedMetrics: ['video-retention-curve', 'watch-time-hours', 'avg-view-duration'],
    sourceType: 'manual-csv-sim',
    permissionRequirements: 'Publication CSV import (simulated)',
    knownLimitations: [
      'Newsletter opens reflect email pixel/client behavior; video retention curves are unsupported.',
    ],
    verificationState: 'unverified-frontend-fixture',
    metricDefinitionVersion: 'sub-v2026.1',
  },
  {
    platform: 'Medium',
    supportedFormats: ['article'],
    targetDomains: ['Presentations', 'Views', 'Reads', 'Read ratio'],
    availableMetricsFixture: ['views', 'completion-rate'],
    unsupportedMetrics: ['video-retention-curve', 'watch-time-hours'],
    sourceType: 'manual-csv-sim',
    permissionRequirements: 'Partner/Stats export (simulated)',
    knownLimitations: ['30-second read threshold differs from video completion.'],
    verificationState: 'unverified-frontend-fixture',
    metricDefinitionVersion: 'med-v2026.1',
  },
  {
    platform: 'Twitch',
    supportedFormats: ['live', 'long-form'],
    targetDomains: ['Average concurrent viewers', 'Hours watched', 'Follows', 'VOD views'],
    availableMetricsFixture: ['watch-time-hours', 'views', 'subscribers-gained'],
    unsupportedMetrics: ['impressions-ctr'],
    sourceType: 'first-party-import-sim',
    permissionRequirements: 'Channel analytics export (simulated)',
    knownLimitations: ['Live concurrent viewership is non-comparable with VOD retention curves.'],
    verificationState: 'unverified-frontend-fixture',
    metricDefinitionVersion: 'tw-v2026.1',
  },
  {
    platform: 'Kick',
    supportedFormats: ['live'],
    targetDomains: ['Available livestream session observations', 'Peak concurrents'],
    availableMetricsFixture: ['views', 'watch-time-hours'],
    unsupportedMetrics: ['impressions-ctr', 'video-retention-curve', 'estimated-revenue'],
    sourceType: 'manual-csv-sim',
    permissionRequirements: 'Manual session summary import (simulated)',
    knownLimitations: ['Limited first-party historical retention telemetry.'],
    verificationState: 'unverified-frontend-fixture',
    metricDefinitionVersion: 'kick-v2026.1',
  },
] as const;

export const RETENTION_V15_CANDIDATE_SKILL_IDS: readonly ID[] = [
  'viewer-retention',
  'audience-retention-diagnosis',
  'cohort-dropoff-diagnoser-skill',
  'story-analytics-feedback',
  'retention-editing-execution',
];

export const RETENTION_V15_SCRIPT_CONTRACT_MAP: readonly {
  skillId: ID;
  scriptOrResourceName: string;
  verifiedInRegistry: boolean;
  frontendEngineCounterpart: string;
  roleSummary: string;
}[] = (
  [
    // Section 21.2: Reported Viewer Retention Scripts
    [
      'viewer-retention-skill',
      'drop_off_diagnoser.py',
      'detectAbruptDrops() & detectGradualDrift()',
      'Deterministic multi-rule retention drop detection.',
    ],
    [
      'viewer-retention-skill',
      'open_loop_tracker.py',
      'resolveSemanticBindings() (open-loops layer)',
      'Projects read-only Story Intelligence open-loop references.',
    ],
    [
      'viewer-retention-skill',
      'payoff_cadence_checker.py',
      'CriticalMomentsExplorer (payoff vs baseline)',
      'Evaluates payoff interval comparative retention without editing story.',
    ],
    [
      'viewer-retention-skill',
      'retention_calibrator.py',
      'classifyCalibrationOutcome() & calculatePredictionError()',
      'Evaluates pre-publish predicted loss vs post-publish observed loss.',
    ],
    [
      'viewer-retention-skill',
      'retention_core.py',
      'validateRetentionSamples() & alignRetentionSeries()',
      'Validates sample bins, preserves missing gaps, and aligns time domains.',
    ],
    [
      'viewer-retention-skill',
      'retention_map_builder.py',
      'resolvePublishedTimeMapping()',
      'Maps published artifact intervals to Studio/Script revisions.',
    ],
    // Section 21.3: Reported Audience Retention Scripts
    [
      'audience-retention-diagnosis',
      'retention_analysis.py',
      'buildRetentionComparisonForRange()',
      'Separates pointwise deviation, observed change, and excess change.',
    ],
    [
      'audience-retention-diagnosis',
      'retention_common.py',
      'validateMetricCompatibility()',
      'Enforces percentage-vs-index unit and version compatibility.',
    ],
    [
      'audience-retention-diagnosis',
      'retention_core.py',
      'computeRetentionCurveFingerprint()',
      'Summarizes measured curve geometry without psychological claims.',
    ],
    [
      'audience-retention-diagnosis',
      'retention_csv.py',
      'monitorRetentionDataIntegrity()',
      'Audits duplicate/overlapping bins, stale snapshots, and missing intervals.',
    ],
    [
      'audience-retention-diagnosis',
      'retention_diagnosis.py',
      'buildFrictionFingerprint() & evaluateFrictionHypotheses()',
      'Organizes 9-dimension diagnostic hypotheses with non-causal guards.',
    ],
    [
      'audience-retention-diagnosis',
      'retention_service.py',
      'prepareRetentionActionProposal()',
      'Prepares approval-gated handoff envelopes for owning VAS modules.',
    ],
    // Section 21.4: Reported Cohort Analysis Resources
    [
      'cohort-dropoff-diagnoser-skill',
      'cohort_retention_overlay.py',
      'evaluateCohortDivergence()',
      'Compares filter-compatible aggregate audience cohorts.',
    ],
    [
      'cohort-dropoff-diagnoser-skill',
      'youtube_cohort_api_fetcher.py',
      'RET-DATA-00 (Deferred Backend Gate)',
      'Metadata reference only — zero live YouTube API calls in frontend.',
    ],
    [
      'cohort-dropoff-diagnoser-skill',
      'manual-data-export-guide',
      'PlatformCapabilityDescriptor (manual-csv-sim)',
      'Documents manual CSV import boundaries when API filters are unavailable.',
    ],
  ] as const
).map(([skillId, scriptOrResourceName, frontendEngineCounterpart, roleSummary]) => {
  const skill = registrySnapshot.skills.find((s) => s.id === skillId);
  const verifiedInRegistry = Boolean(
    skill?.scriptReferences.some((ref) => ref.includes(scriptOrResourceName)),
  );
  return {
    skillId,
    scriptOrResourceName,
    verifiedInRegistry,
    frontendEngineCounterpart,
    roleSummary,
  };
});

export const RETENTION_V15_COUNCIL_SPECIALISTS: readonly RetentionCouncilSpecialist[] = [
  {
    id: 'ret-c-coord',
    name: 'Retention Coordinator',
    role: 'retention-coordinator',
    mvpDefault: true,
    focusSummary:
      'Synthesizes deterministic event, baseline, and alignment checks into bounded next steps.',
    simulatedAssessmentForSelectedEvent:
      'Simulated Assessment: RET-018 [05:12–06:27] has strong measurement evidence (−12.8 pp at 06:00) on verified artifact V04, while explanatory causality remains unestablished across 4 competing hypotheses.',
  },
  {
    id: 'ret-c-metric',
    name: 'Metric Analyst',
    role: 'metric-analyst',
    mvpDefault: true,
    focusSummary:
      'Guards pointwise deviation vs interval change, missing-bin gaps, and >100% watch-ratio rules.',
    simulatedAssessmentForSelectedEvent:
      'Simulated Assessment: Pointwise deviation at 06:00 (−12.8 pp) is distinct from within-interval observed change (−18.0 pp) and excess interval change (−11.0 pp). Adjacent bin [06:27–07:30] is missing and left uninterpolated.',
  },
  {
    id: 'ret-c-critic',
    name: 'Evidence Critic',
    role: 'evidence-critic',
    mvpDefault: true,
    focusSummary:
      'Challenges causal overreach, missing playback telemetry, and retrospective predictions.',
    simulatedAssessmentForSelectedEvent:
      'Simulated Assessment: Causality not established. Subsequent +4.1 pp recovery at 07:32 challenges pure abandonment; client playback QoE telemetry is unmeasured.',
  },
  {
    id: 'ret-c-baseline',
    name: 'Baseline Specialist',
    role: 'baseline-specialist',
    mvpDefault: false,
    focusSummary:
      'Audits cohort sample size (n = 36), duration/age tolerances, and traffic-mix confounders.',
    simulatedAssessmentForSelectedEvent:
      'Simulated Assessment: Matched cohort (n = 36, 28d ±7d, 16:39 ±5%) is comparable, though Day 9 Suggested surface expansion remains an unadjusted observational confounder.',
  },
  {
    id: 'ret-c-narrative',
    name: 'Narrative Friction Analyst',
    role: 'narrative-friction-analyst',
    mvpDefault: false,
    focusSummary: 'Inspects read-only Teaching Flow & Story Intelligence prerequisite ordering.',
    simulatedAssessmentForSelectedEvent:
      'Simulated Assessment: Teaching Flow unit TF-VALLEY-03 stacks three abstract isotope terms before the concrete ice-core analog — testable candidate for an earlier-example switchback.',
  },
  {
    id: 'ret-c-hook',
    name: 'Hook & Payoff Analyst',
    role: 'hook-payoff-analyst',
    mvpDefault: false,
    focusSummary: 'Evaluates Hook (+3.8 pp), Open Loop PROMISE-04, and Payoff (+2.9 pp) alignment.',
    simulatedAssessmentForSelectedEvent:
      'Simulated Assessment: Opening hook (+3.8 pp) and closing payoff (+2.9 pp) outperform cohort; mid-act bridge between 02:30 setup and 10:40 reveal spans 8 minutes.',
  },
  {
    id: 'ret-c-packaging',
    name: 'Packaging Alignment Analyst',
    role: 'packaging-alignment-analyst',
    mvpDefault: false,
    focusSummary:
      'Checks Channels title/thumbnail promise against early & mid-act audience expectations.',
    simulatedAssessmentForSelectedEvent:
      'Simulated Assessment: Warm scenery packaging attracted broader adventure viewers who may expect field narrative rather than 75s laboratory isotope chemistry at 05:12.',
  },
  {
    id: 'ret-c-tech',
    name: 'Technical Friction Analyst',
    role: 'technical-friction-analyst',
    mvpDefault: false,
    focusSummary: 'Checks audio LUFS, visual cut density, and playback QoE telemetry availability.',
    simulatedAssessmentForSelectedEvent:
      'Simulated Assessment: Media Intelligence shows 0.8 cuts/min stationary framing in [05:12–06:27]; player rebuffering/CDN telemetry is NOT measured (never scored as 0).',
  },
  {
    id: 'ret-c-cal',
    name: 'Calibration Analyst',
    role: 'calibration-analyst',
    mvpDefault: false,
    focusSummary: 'Compares pre-publish risk forecasts against post-publish observed loss.',
    simulatedAssessmentForSelectedEvent:
      'Simulated Assessment: Pre-publish Teaching Flow forecast (15.2 pp loss) overestimated observed deficit (12.8 pp) by 2.4 pp (−2.4 pp signed error).',
  },
] as const;

// ============================================================================
// AUDIENCE V17 — SKILLS MAP INTEGRATION, CAPABILITY GAPS & AI AUDIENCE COUNCIL
// ============================================================================

export const AUDIENCE_V17_CANDIDATE_SKILL_IDS: readonly ID[] = [
  'audience-avatar',
  'channel-positioning-uvp-skill',
  'story-comment-mining',
  'youtube-session-path-architect-skill',
  'audience-sentiment-simulator-skill',
  'creator-experimentation-learning-loop',
  'audience-retention-diagnosis',
];

export const AUDIENCE_V17_SCRIPT_CONTRACT_MAP: readonly {
  skillId: ID;
  scriptOrResourceName: string;
  verifiedInRegistry: boolean;
  frontendEngineCounterpart: string;
  roleSummary: string;
}[] = (
  [
    // Section 26.2: Comment Mining & Progression Resources
    [
      'story-comment-mining-skill',
      'comment_mining_core.py',
      'deduplicateFeedbackReferences() & calculateThemePrevalence()',
      'Deduplicates sampled feedback clusters and computes sample-denominator prevalence.',
    ],
    [
      'youtube-session-path-architect-skill',
      'viewer_intent_classifier.py',
      'groupFeedbackByTheme() & resolveReviewedClassification()',
      'Multi-label intent classification with human-review override priority.',
    ],
    [
      'youtube-session-path-architect-skill',
      'viewer_stage_classifier.py',
      'resolveSegmentDefinition() & validatePartitionIntegrity()',
      'Versioned New / Casual / Regular cohort definitions and partition guards.',
    ],
    [
      'youtube-session-path-architect-skill',
      'progression_mapper.py',
      'compareAudienceSnapshots() (composition dynamics only)',
      'Tracks aggregate cohort share shifts without claiming individual viewer migration.',
    ],
    [
      'youtube-session-path-architect-skill',
      'series_path_builder.py',
      'prepareAudienceHandoffProposal() -> series-studio',
      'Prepares approval-gated episodic continuation handoffs for Series Studio.',
    ],
    [
      'youtube-session-path-architect-skill',
      'analytics_handoff.py',
      'validateAudienceHandoff()',
      'Enforces read-only, workspace-scoped handoff envelope integrity.',
    ],
    [
      'youtube-session-path-architect-skill',
      'experiment_handoff.py',
      'prepareAudienceHandoffProposal() -> experiments',
      'Frames audience need and expectation hypotheses as controlled experiments.',
    ],
    // Section 26.3: Audience Definition & Jobs-to-be-Done Resources
    [
      'audience-avatar',
      'avatar_parser.py',
      'validateStrategyReference() & Needs DNA chain',
      'Replaces fictional demographic avatars with evidence-bound Needs DNA.',
    ],
    [
      'channel-positioning-uvp-skill',
      'jtbd_mapper.py',
      'buildNeedsEvidenceSummary()',
      'Maps 8 Jobs-to-be-Done categories to explicit sample counts and recurrence.',
    ],
    [
      'channel-positioning-uvp-skill',
      'audience_conflict_checker.py',
      'resolveContradictorySignals() & evaluateTargetAlignment()',
      'Preserves opposing audience desires without averaging away tension.',
    ],
  ] as const
).map(([skillId, scriptOrResourceName, frontendEngineCounterpart, roleSummary]) => {
  const skill = registrySnapshot.skills.find((s) => s.id === skillId || s.name === skillId);
  const verifiedInRegistry = Boolean(
    skill?.scriptReferences.some((ref) => ref.includes(scriptOrResourceName)),
  );
  return {
    skillId,
    scriptOrResourceName,
    verifiedInRegistry,
    frontendEngineCounterpart,
    roleSummary,
  };
});

export const AUDIENCE_V17_CAPABILITY_GAPS: readonly {
  id: string;
  capability: string;
  registryCoverage: 'partial-script-contract' | 'frontend-v17-native';
  resolutionSummary: string;
}[] = [
  {
    id: 'gap-partition-guard',
    capability: 'Population Partition Integrity Validation',
    registryCoverage: 'frontend-v17-native',
    resolutionSummary:
      'Implemented in validatePartitionIntegrity() to block overlapping or suppressed cohorts from 100% donuts/stacks.',
  },
  {
    id: 'gap-multilingual-review',
    capability: 'Multilingual & Dialectal Feedback Review (EN / MSA / Iraqi / Code-Switched)',
    registryCoverage: 'frontend-v17-native',
    resolutionSummary:
      'Preserves original RTL/LTR redacted text alongside reviewable translation status and sarcasm ambiguity flags.',
  },
  {
    id: 'gap-affinity-index',
    capability: 'Denominator-Safe Relative Topic × Format Affinity Index',
    registryCoverage: 'frontend-v17-native',
    resolutionSummary:
      'Implemented in calculateAffinityIndex() with zero-reference protection and engagement-ratio vs prevalence separation.',
  },
  {
    id: 'gap-target-alignment',
    capability: 'Qualitative Strategy Target vs Observed Audience Alignment',
    registryCoverage: 'partial-script-contract',
    resolutionSummary:
      'Extends audience_conflict_checker.py contract with revision-bound Strategy v2.3 vs stale v1.9 checks and zero fake alignment percentages.',
  },
  {
    id: 'gap-definition-drift',
    capability: 'Segment Definition Drift & Historical Trend Guard',
    registryCoverage: 'frontend-v17-native',
    resolutionSummary:
      'Implemented in compareSegmentDefinitions() & propagateAudienceDefinitionDrift() to block invalid v1→v2 trend lines.',
  },
  {
    id: 'gap-silent-audience',
    capability: 'Silent Audience & Comment Participation Coverage Audit',
    registryCoverage: 'frontend-v17-native',
    resolutionSummary:
      'Implemented in evaluateSampleCoverage() to disclose 99.63% non-commenting monthly viewers and prevent whole-audience overreach.',
  },
] as const;

export const AUDIENCE_V17_COUNCIL_SPECIALISTS: readonly AudienceCouncilSpecialist[] = [
  {
    id: 'aud-c-coord',
    name: 'Audience Coordinator',
    role: 'audience-coordinator',
    mvpDefault: true,
    focusSummary:
      'Synthesizes aggregate cohort composition, Voice of Audience themes, and Strategy fit into bounded investigations.',
    simulatedAssessment:
      'Simulated Assessment: Monthly YouTube partition (62% New / 24% Casual / 14% Regular across 100,000 viewers) coexists with recurring practical-example requests (20.5% of 420 sampled comments) and beginner-context requests (15.0%). Prioritize an Episode 04 Cold-Open Context Gloss experiment rather than lowering core technical depth.',
  },
  {
    id: 'aud-c-cohort',
    name: 'Cohort & Voice Analyst',
    role: 'cohort-analyst',
    mvpDefault: true,
    focusSummary:
      'Audits exclusive vs overlapping cohorts, pp vs % composition shifts, and multi-label comment themes.',
    simulatedAssessment:
      'Simulated Assessment: Regular viewers rose +4.0 pp (10,000 → 14,000, +40.0% count growth under identical yt-reg-v2 definition), while Returning viewers (38,000) and Series Followers (22,640) overlap the partition and are excluded from 100% composition charts.',
  },
  {
    id: 'aud-c-critic',
    name: 'Evidence Critic',
    role: 'evidence-critic',
    mvpDefault: true,
    focusSummary:
      'Enforces sample-denominator honesty, silent-majority limits, anti-migration rules, and privacy suppression.',
    simulatedAssessment:
      'Simulated Assessment: Caution — 86/420 (20.5%) reflects sampled comments from ~370 distinct commenters (0.37% of 100,000 monthly viewers). 99.63% of viewers remained silent, and public comments cannot be linked to Returning vs New viewer status.',
  },
  {
    id: 'aud-c-rel',
    name: 'Relationship Analyst',
    role: 'relationship-analyst',
    mvpDefault: false,
    focusSummary:
      'Evaluates measured session return frequency and high-intent saves/comments without claiming psychological loyalty.',
    simulatedAssessment:
      'Simulated Assessment: Series Followers record 78.4% ≥2-session return rate and 19.6 saves+comments per 1,000 views; Practical-Example Seekers remain unplotted because comment authors lack behavioral session linkage.',
  },
  {
    id: 'aud-c-voice',
    name: 'Voice & Questions Analyst',
    role: 'voice-analyst',
    mvpDefault: false,
    focusSummary:
      'Synthesizes redacted comment clusters, duplicate collapse, and recurring unanswered questions.',
    simulatedAssessment:
      'Simulated Assessment: Collapsing 2 duplicate cross-posted excerpts preserves clean sample counts; unanswered methodology questions (δ18O calibration uncertainty) recur across 9 publications and warrant a Research Lab citation glossary.',
  },
  {
    id: 'aud-c-needs',
    name: 'Needs & JTBD Analyst',
    role: 'needs-analyst',
    mvpDefault: false,
    focusSummary:
      'Maps 8 Jobs-to-be-Done categories and builds evidence-bound Needs DNA chains without fictional personas.',
    simulatedAssessment:
      'Simulated Assessment: Apply (20.5% sampled comments), Understand (15.0%), and Verify (8.3%) carry strong multi-publication recurrence; Connect/Community has only weak single-post evidence and requires creator survey validation.',
  },
  {
    id: 'aud-c-affinity',
    name: 'Affinity Analyst',
    role: 'affinity-analyst',
    mvpDefault: false,
    focusSummary:
      'Computes denominator-safe Topic × Format relative affinity indices and flags divergent cohort preferences.',
    simulatedAssessment:
      'Simulated Assessment: Series Followers over-index 1.50× on Documentary × Long-form (30.0% vs 20.0% channel baseline) while New Viewers index at 0.85× on Long-form and 1.32× on Shorts; Updates × Live is blocked due to 0% reference rate.',
  },
  {
    id: 'aud-c-align',
    name: 'Alignment & Contradiction Analyst',
    role: 'alignment-analyst',
    mvpDefault: false,
    focusSummary:
      'Checks Strategy v2.3 target assumptions, flags stale v1.9 findings, and preserves opposing audience needs.',
    simulatedAssessment:
      'Simulated Assessment: Strategy v2.3 assumes intermediate technical knowledge, creating a possible mismatch with 15.0% beginner-context comment requests; historical finding afnd-stale-v19 is marked stale because Strategy v1.9 was superseded.',
  },
  {
    id: 'aud-c-multi',
    name: 'Multilingual Feedback Analyst',
    role: 'multilingual-analyst',
    mvpDefault: false,
    focusSummary:
      'Reviews MSA Arabic, Iraqi Arabic, and AR–EN code-switched excerpts alongside sarcasm ambiguity flags.',
    simulatedAssessment:
      'Simulated Assessment: Iraqi dialectal request ("عاشت ايدك بس يا ريت مثال عملي…") and AR–EN code-switched feedback corroborate English practical-example demand, while 1 unreviewed Arabic excerpt and 1 ironic comment are held from automated sentiment scoring.',
  },
] as const;

// ============================================================================
// OPPORTUNITIES V16 — SKILLS MAP CONTRACTS & AI OPPORTUNITY COUNCIL (Sections 32 & 33)
// ============================================================================

export const OPPORTUNITIES_V16_CANDIDATE_SKILL_IDS: readonly ID[] = [
  'post-publish-optimization',
  'channel-goal-scorecard',
  'creator-experimentation-learning-loop',
  'short-form-repurposing-manifest',
  'monetization-angle',
  'creator-monetization-breakdown',
  'channel-positioning-uvp-skill',
  'analytics-to-next-idea',
];

export const OPPORTUNITIES_V16_SCRIPT_CONTRACT_MAP: readonly {
  skillId: ID;
  scriptOrResourceName: string;
  verifiedInRegistry: boolean;
  frontendEngineCounterpart: string;
  roleSummary: string;
}[] = (
  [
    [
      'post-publish-optimization-skill',
      'post_publish_optimizer.py',
      'classifyRecoveryCandidate() & HiddenGemsExplorer',
      'Evaluates underexposed high-retention publications without auto-editing packaging.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'baseline_builder.py',
      'buildMatchedBaseline() & calculateOutlierRatio()',
      'Enforces content-age, platform, and format comparability for outlier ratios.',
    ],
    [
      'channel-goal-scorecard-skill',
      'comparability_checker.py',
      'validateComparability() & compareScenarios()',
      'Blocks incompatible currencies, horizons, and mismatched baselines.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'confounder_detector.py',
      'detectEvidenceContradictions() & trafficMixNote',
      'Surfaces external academic embed traffic and seasonal tailwind confounders.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'experiment_prioritizer.py',
      'evaluateValidationReadiness() & evaluateValueOfInformation()',
      'Determines whether $180 limited validation precedes $2,400 full rollout.',
    ],
    [
      'channel-goal-scorecard-skill',
      'capacity_fit_checker.py',
      'evaluatePortfolioCapacity() (Runway read-only snapshot)',
      'Detects shortlisted effort exceeding Runway capacity without scheduling tasks.',
    ],
    [
      'channel-goal-scorecard-skill',
      'goal_conflict_detector.py',
      'calculatePriorityScore() & detectBenefitOverlap()',
      'Evaluates Strategy v2.3 multi-criteria alignment and shared publication overlap.',
    ],
    [
      'channel-goal-scorecard-skill',
      'handoff_router.py',
      'prepareOpportunityV16Handoff() & validateOpportunityV16Handoff()',
      'Routes approval-gated decision receipts to Experiments, Strategy, Research, or Studio.',
    ],
    [
      'short-form-repurposing-skill',
      'repurpose-analytics.py',
      'assessTransferability()',
      'Evaluates long-form to short-form/carousel caveat preservation and audience fit.',
    ],
    [
      'monetization-angle-skill',
      'revenue-calculator.py',
      'calculateEconomicsScenario() & calculateBreakEven()',
      'Computes deterministic net value, labor opportunity cost, and break-even lift.',
    ],
  ] as const
).map(([skillId, scriptOrResourceName, frontendEngineCounterpart, roleSummary]) => {
  const skill = registrySnapshot.skills.find((s) => s.id === skillId || s.name === skillId);
  const verifiedInRegistry = Boolean(
    skill?.scriptReferences.some((ref) => ref.includes(scriptOrResourceName)),
  );
  return {
    skillId,
    scriptOrResourceName,
    verifiedInRegistry,
    frontendEngineCounterpart,
    roleSummary,
  };
});

export const OPPORTUNITIES_V16_COUNCIL_SPECIALISTS: readonly OpportunityCouncilSpecialist[] = [
  {
    id: 'opp-c-coord',
    name: 'Opportunity Coordinator',
    role: 'opportunity-coordinator',
    mvpDefault: true,
    focusSummary:
      'Synthesizes evidence adequacy, Hard Gate eligibility, Value of Information, and next-step routing.',
    simulatedAssessment:
      'Simulated Assessment: OPP-024 (Episode 02 Packaging Recovery) shows +12.0 pp APV above baseline alongside -1.7 pp CTR, but 18-video rollout ($2,400 / 48h) is blocked by Evidence Gate. Recommend $180 (7.5%) single-episode validation (VAL-024) after checking Browse-only traffic.',
  },
  {
    id: 'opp-c-analyst',
    name: 'Opportunity Analyst',
    role: 'opportunity-analyst',
    mvpDefault: true,
    focusSummary:
      'Evaluates Pareto dominance, lower-cost substitutions, Runway displacement, and evergreen recovery.',
    simulatedAssessment:
      'Simulated Assessment: OPP-017 (8h Evergreen Refresh, +$255.20 net) and OPP-024 Alt-A (6h Validation, +$645.60 base) dominate OPP-031 (30h 3D Re-Render, -$1,355 net value). Shortlisting OPP-031 exceeds the 28h Runway capacity snapshot.',
  },
  {
    id: 'opp-c-critic',
    name: 'Evidence Critic',
    role: 'evidence-critic',
    mvpDefault: true,
    focusSummary:
      'Surfaces counter-evidence, Failure Memory (FM-OPP-006), Hard Gate blocks, and non-probability score limits.',
    simulatedAssessment:
      'Simulated Assessment: Caution — Q3 clickbait remix (FM-OPP-006) cut qualified views by -3.2%, and 28% university embed traffic may explain Episode 02 low CTR. Also note OPP-019 remains strictly BLOCKED by uncleared 1998 archive rights despite high raw impact scores.',
  },
  {
    id: 'opp-c-perf',
    name: 'Performance Analyst',
    role: 'performance-analyst',
    mvpDefault: false,
    focusSummary: 'Audits matched-cohort Outlier Ratios (1.69×) and survivorship bias.',
    simulatedAssessment:
      'Simulated Assessment: Pilot Episode 1.69× outlier persisted across 4 weeks, but 2 earlier field-demo openings scored 1.08× when paired with abstract titles — packaging and cold-open interact.',
  },
  {
    id: 'opp-c-econ',
    name: 'Economics Analyst',
    role: 'economics-analyst',
    mvpDefault: false,
    focusSummary:
      'Checks labor opportunity cost, break-even lift, and currency/horizon compatibility.',
    simulatedAssessment:
      'Simulated Assessment: OPP-031 requires +105.33% view lift (+105,333 views at $15 RPM) just to break even on $1,580 economic cost ($1,500 labor + $80 cash); 4h footage insert substitute avoids -$1,355 loss.',
  },
  {
    id: 'opp-c-port',
    name: 'Portfolio Analyst',
    role: 'portfolio-analyst',
    mvpDefault: false,
    focusSummary:
      'Audits Benefit Overlap on shared publications/assets and platform concentration.',
    simulatedAssessment:
      'Simulated Assessment: OPP-024 and OPP-031 both target pub-dep-ep03-yt and AST-ICE-CORE-01 — their hypothetical lifts interact and are blocked from naive additive summation.',
  },
  {
    id: 'opp-c-feas',
    name: 'Feasibility Analyst',
    role: 'feasibility-analyst',
    mvpDefault: false,
    focusSummary:
      'Inspects read-only Library asset rights, Research dependencies, and Runway snapshots.',
    simulatedAssessment:
      'Simulated Assessment: OPP-017 is feasible within 8h once Research Lab signs off on 2026 EPICA calibration Claim CLM-04; Readiness retains final production GO/NO-GO.',
  },
  {
    id: 'opp-c-risk',
    name: 'Risk Analyst',
    role: 'risk-analyst',
    mvpDefault: false,
    focusSummary: 'Monitors Kill Criteria triggers and scientific accuracy guardrails.',
    simulatedAssessment:
      'Simulated Assessment: Two Kill Criteria are actively triggered (kill-019-rights-cost on external archive quote EUR 2,800; kill-031-econ-limit on >$750 uncompensated 3D cost).',
  },
  {
    id: 'opp-c-val',
    name: 'Validation Advisor',
    role: 'validation-advisor',
    mvpDefault: false,
    focusSummary: 'Shapes Minimum Viable Validation and interprets read-only Experiment results.',
    simulatedAssessment:
      'Simulated Assessment: Supported Episode 03 thumbnail experiment (vres-supported-01, +14.2%) enables scoped re-evaluation on Episode 02 without auto-approving catalog-wide execution.',
  },
] as const;

// ============================================================================
// EXPERIMENTS V18 — CANDIDATE SKILLS, 25 VERIFIED SCRIPTS, CAPABILITY GAPS & COUNCIL (Sections 39 & 40)
// ============================================================================

export const EXPERIMENTS_V18_CANDIDATE_SKILL_IDS: readonly ID[] = [
  'creator-experimentation-learning-loop',
  'ab-title-thumbnail-testing',
  'story-analytics-feedback',
  'weekly-creator-review',
  'channel-goal-scorecard',
  'post-publish-optimization',
] as const;

export const EXPERIMENTS_V18_SCRIPT_CONTRACT_MAP: readonly {
  skillId: ID;
  scriptName: string;
  verifiedInRegistry: boolean;
  frontendEngineCounterpart: string;
  roleSummary: string;
}[] = (
  [
    [
      'creator-experimentation-learning-loop-skill',
      'question_builder.py',
      'validateOpportunityIntake()',
      'Structures falsifiable intervention questions from upstream observations and opportunities.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'hypothesis_builder.py',
      'validateHypothesis() & detectDuplicateHypothesis()',
      'Validates measurable outcomes, control comparisons, MUE thresholds, and non-causal alternatives.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'variable_mapper.py',
      'VariableComparison & detectProtocolDeviation()',
      'Separates intended intervention changes from controlled, required, and contaminated variables.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'experiment_classifier.py',
      'validateMethodologyCompatibility()',
      'Classifies study design independently from provider execution source.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'metric_selector.py',
      'validateMetricAvailability() & resolveMetricDefinition()',
      'Pins primary, secondary, and guardrail metrics to versioned definitions.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'baseline_builder.py',
      'buildMatchedBaseline() (shared Analyze baseline engine)',
      'Reuses shared matched-cohort baseline utilities without creating a duplicate engine.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'comparability_checker.py',
      'validateReplicationComparability()',
      'Prevents incompatible units, metrics, or designs from sharing a quantitative Forest Plot axis.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'confounder_detector.py',
      'ExperimentConfounderFinding (ordinal states)',
      'Reports ordinal confounder findings without inventing arbitrary numeric risk scores.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'guardrail_checker.py',
      'evaluateGuardrails()',
      'Enforces quantitative and policy guardrails; blocks adoption on mandatory breaches.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'quality_gates.py',
      'validateHypothesis() & validateProtocol()',
      'Gates protocol locking on completeness and scientific compatibility.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'validity_auditor.py',
      'evaluateValidityGates() & evaluateSampleRatioMismatch()',
      'Evaluates 11 method-specific validity dimensions and Chi-square assigned-unit SRM.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'sample_size_helper.py',
      'estimateProportionSampleSize() & calculateSampleProgress()',
      'Computes fixed-horizon two-proportion sample targets without post-hoc observed power.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'statistical_analysis.py',
      'evaluateStatisticalResult() & calculateSupportedConfidenceInterval()',
      'Computes exact absolute pp, relative lift %, Cohen’s h, unpooled 95% CI, and pooled z-test.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'practical_significance.py',
      'assessPracticalSignificance()',
      'Separates statistical detectability from practical usefulness against pre-specified MUE.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'result_interpreter.py',
      'interpretSupportedOutcome()',
      'Maps statistical, practical, and validity evidence to supported/inconclusive/not-interpretable.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'experiment_prioritizer.py',
      'Opportunities V16 rankEligibleOpportunities() (referenced)',
      'Delegates investment prioritization to Opportunities V16 rather than duplicating ranking.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'replication_manager.py',
      'compareReplicationContexts() & detectContradictoryResults()',
      'Tracks direct/conceptual replications and context-dependent contradictions without auto-pooling.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'contradiction_manager.py',
      'ExperimentContradictionFinding',
      'Preserves supporting and opposing experiments side-by-side without averaging.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'learning_extractor.py',
      'LearningCandidatePreview builder',
      'Packages scoped intervention or methodological lessons as reviewable Learning Candidates.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'learning_registry.py',
      'Delegated to Analyze → Learning (non-duplication boundary)',
      'Canonical Learning Record promotion, versioning, and retraction remain owned by Learning.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'digest_builder.py',
      'ExperimentReplayEvent & Decision History summary',
      'Compiles chronological protocol, run, deviation, and decision audit trails.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'experiment_core.py',
      'ExperimentRecord & ExperimentRun multi-dimensional state',
      'Maintains independent protocol, lifecycle, validity, outcome, and decision dimensions.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'experiment_lint.py',
      'validateProtocolCompleteness() & validateApplicabilityScope()',
      'Checks pre-registration completeness, anti-HARKing locks, and applicability exclusions.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'run_experiment.py',
      'Simulated Run Operations (EXP-DATA-00 deferred)',
      'Simulated deterministically on client; live Python/platform execution is strictly prohibited.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'types.py',
      'experiments-v18-domain.ts',
      'Strict TypeScript domain contracts with explicit unavailable/unsupported result unions.',
    ],
  ] as const
).map(([skillId, scriptName, frontendEngineCounterpart, roleSummary]) => {
  const skill = registrySnapshot.skills.find((s) => s.id === skillId || s.name === skillId);
  const verifiedInRegistry = Boolean(
    skill?.scriptReferences.some((ref) => ref.endsWith(scriptName)),
  );
  return {
    skillId,
    scriptName,
    verifiedInRegistry,
    frontendEngineCounterpart,
    roleSummary,
  };
});

export const EXPERIMENTS_V18_CAPABILITY_GAP_AUDIT: readonly {
  capability: string;
  resolution: string;
  availability: 'simulated' | 'referenced' | 'not-verified';
}[] = [
  {
    capability: 'Protocol Versioning & Pre-Registration Lock',
    resolution:
      'Implemented in lockExperimentProtocol() & validateProtocolAmendment() extending experiment_lint.py.',
    availability: 'simulated',
  },
  {
    capability: 'Assigned-Unit Sample Ratio Mismatch (SRM)',
    resolution: 'Implemented in evaluateSampleRatioMismatch() extending validity_auditor.py.',
    availability: 'simulated',
  },
  {
    capability: 'Concurrent Experiment Collision Detection',
    resolution:
      'Implemented in detectExperimentCollision() over shared publication & window scopes.',
    availability: 'simulated',
  },
  {
    capability: 'Study Design vs Engine Compatibility Guard',
    resolution:
      'Implemented in validateMethodologyCompatibility() extending experiment_classifier.py.',
    availability: 'simulated',
  },
  {
    capability: 'Protocol Deviation & Anti-HARKing Ledger',
    resolution: 'Implemented in ProtocolDeviationRecord & detectProtocolDrift().',
    availability: 'simulated',
  },
  {
    capability: 'Provider-Native Result Preservation (Level 1)',
    resolution:
      'Implemented in ExperimentResultSnapshot ("provider-native-verdict") extending results_parser.py.',
    availability: 'referenced',
  },
] as const;

export const EXPERIMENTS_V18_COUNCIL_SPECIALISTS: readonly ExperimentCouncilSpecialist[] = [
  {
    id: 'exp-c-coord',
    name: 'Experiment Coordinator',
    role: 'experiment-coordinator',
    mvpDefault: true,
    allowedActionsSummary:
      'Synthesizes protocol lock state, sample accrual, validity gates, and decision routing.',
    simulatedAssessment:
      'Simulated Advisory: EXP-018 (25,000 units) cleared all 11 validity gates and +0.25 pp MUE within 16:9 long-form scope, whereas EXP-024 (4,000 pilot units) remains inconclusive (-0.74 to +2.14 pp) and requires expanded Browse sample rather than adoption.',
    prohibitedBoundary:
      'Cannot execute live tests, approve protocols, or promote Learning Records.',
  },
  {
    id: 'exp-c-method',
    name: 'Experimental Methodologist',
    role: 'experimental-methodologist',
    mvpDefault: true,
    allowedActionsSummary:
      'Audits study design vs analysis method compatibility, variable isolation, and stopping rules.',
    simulatedAssessment:
      'Simulated Advisory: Independent-proportion z-tests are enabled strictly for two-arm randomized binary runs (EXP-018, EXP-024, EXP-VSA-01) and blocked on continuous APV% (EXP-025), before/after slots (EXP-034), and switchback blocks (EXP-VSA-02).',
    prohibitedBoundary: 'Cannot override locked protocols or switch engines post-hoc.',
  },
  {
    id: 'exp-c-critic',
    name: 'Evidence Critic',
    role: 'evidence-critic',
    mvpDefault: true,
    allowedActionsSummary:
      'Challenges causal overreach, flags guardrail vetoes, and surfaces contradictory replications.',
    simulatedAssessment:
      'Simulated Advisory: EXP-026 (+2.40 pp CTR) is invalidated by Research Claim CLM-04 accuracy breach, and EXP-038 (-1.40 pp on 9:16 Shorts) proves EXP-018 cannot be generalized outside 16:9 documentaries.',
    prohibitedBoundary: 'Cannot delete negative/invalid runs or invent p-values.',
  },
  {
    id: 'exp-c-hyp',
    name: 'Hypothesis Architect',
    role: 'hypothesis-architect',
    mvpDefault: false,
    allowedActionsSummary:
      'Improves hypothesis specificity, MUE framing, and alternative explanation coverage.',
    simulatedAssessment:
      'Simulated Advisory: HYP-024 properly separates external academic embed dilution from browse thumbnail performance.',
    prohibitedBoundary: 'Cannot auto-approve vague AI suggestions as hypotheses.',
  },
  {
    id: 'exp-c-stat',
    name: 'Statistical Analyst',
    role: 'statistical-analyst',
    mvpDefault: false,
    allowedActionsSummary:
      'Explains deterministic unpooled CIs, pooled null z-tests, and Cohen’s h outputs.',
    simulatedAssessment:
      'Simulated Advisory: On EXP-018 (5.92% vs 6.84%), true Cohen’s h is 0.0377 (small standardized effect, yet +0.92 pp exceeds the +0.25 pp practical threshold).',
    prohibitedBoundary: 'Never performs LLM arithmetic or fabricates native-verdict CIs.',
  },
  {
    id: 'exp-c-srm',
    name: 'Sample Integrity Analyst',
    role: 'sample-integrity-analyst',
    mvpDefault: false,
    allowedActionsSummary:
      'Inspects assigned-unit SRM, missing outcomes, and post-assignment exclusions.',
    simulatedAssessment:
      'Simulated Advisory: EXP-031 exhibits Chi-Sq = 144.4 SRM (40.5% vs 59.5% assigned) traced to an unisolated newsletter link.',
    prohibitedBoundary: 'Never deletes inconvenient observations to mask SRM.',
  },
  {
    id: 'exp-c-conf',
    name: 'Confounder Analyst',
    role: 'confounder-analyst',
    mvpDefault: false,
    allowedActionsSummary:
      'Flags seasonality, holiday windows, traffic shifts, and contamination using ordinal states.',
    simulatedAssessment:
      'Simulated Advisory: EXP-034 morning slot gain coincided with a 4-day holiday weekend (material-concern).',
    prohibitedBoundary: 'Never invents arbitrary numeric confounder probabilities.',
  },
  {
    id: 'exp-c-rep',
    name: 'Replication Analyst',
    role: 'replication-analyst',
    mvpDefault: false,
    allowedActionsSummary:
      'Compares replication comparability and guards against automatic meta-analytic pooling.',
    simulatedAssessment:
      'Simulated Advisory: EXP-VSA-01 (session completion pp) and EXP-VSA-02 (block APV%) use different units and are excluded from a shared Forest Plot axis.',
    prohibitedBoundary: 'Never pools incompatible studies.',
  },
  {
    id: 'exp-c-grd',
    name: 'Quality & Guardrail Reviewer',
    role: 'guardrail-reviewer',
    mvpDefault: false,
    allowedActionsSummary:
      'Checks Research Lab, Library rights, Story continuity, and retention guardrails.',
    simulatedAssessment:
      'Simulated Advisory: Mandatory guardrails act as non-compensatory vetoes over primary lift.',
    prohibitedBoundary: 'Never treats unmeasured guardrails as passed.',
  },
  {
    id: 'exp-c-dec',
    name: 'Decision Advisor',
    role: 'decision-advisor',
    mvpDefault: false,
    allowedActionsSummary:
      'Prepares Applicability Envelopes and scoped Learning/Opportunities handoff previews.',
    simulatedAssessment:
      'Simulated Advisory: Route EXP-024 inconclusive pilot receipt back to Opportunities V16 to keep the $2,400 rollout gated.',
    prohibitedBoundary: 'Never authorizes production or publishing.',
  },
] as const;

// ============================================================================
// LEARNING V19 SKILLS MAP, SCRIPT CONTRACTS, GAPS & CONTEXTUAL ADVISOR (Sections 30–32)
// ============================================================================

export const LEARNING_V19_CANDIDATE_SKILL_IDS: readonly ID[] = [
  'creator-experimentation-learning-loop-skill',
  'weekly-creator-review-skill',
  'story-analytics-feedback-skill',
  'viewer-retention-skill',
  'channel-goal-scorecard-skill',
  'master-content-os-skill',
] as const;

export const LEARNING_V19_SCRIPT_CONTRACT_MAP: readonly {
  skillId: ID;
  scriptName: string;
  verifiedInRegistry: boolean;
  frontendEngineCounterpart: string;
  roleSummary: string;
}[] = (
  [
    [
      'creator-experimentation-learning-loop-skill',
      'learning_extractor.py',
      'normalizeCandidate() & validateLearningCandidate()',
      'Extracts candidate lessons into Learning Inbox without auto-promoting AI suggestions.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'learning_registry.py',
      'Canonical LearningIdentityRecord & LearningRevision repository',
      'Consolidated into Analyze -> Learning V19; never creates a second competing skill store.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'contradiction_manager.py',
      'detectPotentialContradictions() & createContradictionReceipt()',
      'Separates context-dependent coexistence from unresolved material opposing effects.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'replication_manager.py',
      'groupSharedEvidenceOrigins() & replicationRequired checks',
      'Prevents repeated summaries of one experiment from counting as independent replications.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'digest_builder.py',
      'buildKnowledgeContextPacket() & KnowledgeMaintenanceDebtSummary',
      'Compiles advisory version-pinned Knowledge Context Packets with mandatory caveats.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'validity_auditor.py',
      'assessEvidenceIntegrity() & validatePermittedInterpretation()',
      'Rejects unsupported causal claims and triggers revalidation when sources are invalidated.',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'practical_significance.py',
      'resolveCompatibleEffectDisplay()',
      'Preserves metric definitions and prevents pooling incompatible units (pp vs % vs hours).',
    ],
    [
      'creator-experimentation-learning-loop-skill',
      'comparability_checker.py',
      'compareApplicabilityScopes() & compareTransferContexts()',
      'Evaluates cross-format and cross-workspace applicability and transfer compatibility.',
    ],
  ] as const
).map(([skillId, scriptName, frontendEngineCounterpart, roleSummary]) => {
  const skill = registrySnapshot.skills.find((s) => s.id === skillId || s.name === skillId);
  const verifiedInRegistry = Boolean(
    skill?.scriptReferences.some((ref) => ref.endsWith(scriptName)),
  );
  return {
    skillId,
    scriptName,
    verifiedInRegistry,
    frontendEngineCounterpart,
    roleSummary,
  };
});

export const LEARNING_V19_CAPABILITY_GAP_AUDIT: readonly {
  capability: string;
  resolution: string;
  availability: 'simulated' | 'referenced' | 'not-verified';
}[] = [
  {
    capability: 'Deterministic Knowledge Applicability Validation',
    resolution: 'Implemented in resolveApplicability() with 9-step ordered evaluation.',
    availability: 'simulated',
  },
  {
    capability: 'Lexical & Shared-Origin Learning Deduplication',
    resolution: 'Implemented in detectDuplicateCandidate() & groupSharedEvidenceOrigins().',
    availability: 'simulated',
  },
  {
    capability: 'Immutable Knowledge Revision & Approval Binding',
    resolution: 'Implemented in createRevisionDraft() & validateApprovalRevisionBinding().',
    availability: 'simulated',
  },
  {
    capability: 'Knowledge Freshness & Revalidation Trigger Evaluation',
    resolution: 'Implemented in evaluateKnowledgeFreshness() & detectRevalidationTriggers().',
    availability: 'simulated',
  },
  {
    capability: 'Downstream Playbook & Packet Dependency Analysis',
    resolution: 'Implemented in evaluateDependencyImpact() & validatePlaybookDependencies().',
    availability: 'simulated',
  },
  {
    capability: 'Version-Scoped Cross-Workspace Transfer & Revocation',
    resolution:
      'Implemented in validateSharingGrant(), compareTransferContexts() & evaluateGrantRevocation().',
    availability: 'simulated',
  },
  {
    capability: 'Consistent-Cohort Application & Outcome Tracking',
    resolution: 'Implemented in calculateApplicationFunnel() & validateAttributionClaims().',
    availability: 'simulated',
  },
  {
    capability: 'Conditional Playbook Compilation',
    resolution:
      'Implemented in compileConditionalGuidance() without auto-upgrading pinned lessons.',
    availability: 'simulated',
  },
] as const;

export const LEARNING_V19_ADVISOR_SPECIALISTS: readonly LearningAdvisorSpecialist[] = [
  {
    id: 'lrn-adv-coord',
    name: 'Learning Coordinator',
    role: 'learning-coordinator',
    mvpDefault: true,
    allowedActionsSummary:
      'Triages Learning Inbox candidates, overdue revalidations, and stale playbook dependencies.',
    simulatedAssessment:
      'Simulated Advisory: Prioritize resolving material packaging conflict CTR-LRN-02 and updating stale playbook PB-007 before compiling Documentary packaging packets.',
    prohibitedBoundary:
      'Cannot approve candidates, modify system prompts, or mutate SKILL.md files.',
  },
  {
    id: 'lrn-adv-curator',
    name: 'Knowledge Curator',
    role: 'knowledge-curator',
    mvpDefault: true,
    allowedActionsSummary:
      'Proposes atomic statement splits, applicability exclusions, and duplicate lineage links.',
    simulatedAssessment:
      'Simulated Advisory: Keep LR-021 (short tutorial openings) and LR-035 (extended documentary openings) as coexisting context-scoped lessons rather than merging.',
    prohibitedBoundary: 'Cannot silently overwrite approved revisions or elevate workspace scope.',
  },
  {
    id: 'lrn-adv-critic',
    name: 'Evidence Critic',
    role: 'evidence-critic',
    mvpDefault: true,
    allowedActionsSummary:
      'Audits common evidence origins, flags invalidated sources, and blocks causal overreach.',
    simulatedAssessment:
      'Simulated Advisory: LR-014 links 3 references to EXP-VSA-01 (experiment + retrospective + AI summary) which count as 1 independent study origin alongside EXP-VSA-04.',
    prohibitedBoundary:
      'Never counts AI-generated summaries as empirical proof or suppresses counter-evidence.',
  },
  {
    id: 'lrn-adv-extractor',
    name: 'Learning Extractor',
    role: 'learning-extractor',
    mvpDefault: false,
    allowedActionsSummary:
      'Drafts reviewable Inbox candidates from upstream findings and experiments.',
    simulatedAssessment:
      'Simulated Advisory: LC-044 (long intro drop-off) reflects observational correlation on RET-018; route to validation rather than active promotion.',
    prohibitedBoundary: 'Cannot self-promote extracted candidates.',
  },
  {
    id: 'lrn-adv-app',
    name: 'Applicability Analyst',
    role: 'applicability-analyst',
    mvpDefault: false,
    allowedActionsSummary:
      'Tests required/exclusion conditions and highlights unknown task fields.',
    simulatedAssessment:
      'Simulated Advisory: Substack newsletter and 9:16 short-video tasks explicitly trigger exclusions on long-form YouTube lessons.',
    prohibitedBoundary: 'Never treats unknown audience/format fields as satisfied.',
  },
  {
    id: 'lrn-adv-contra',
    name: 'Contradiction Analyst',
    role: 'contradiction-analyst',
    mvpDefault: false,
    allowedActionsSummary: 'Distinguishes context differences from material opposing effects.',
    simulatedAssessment:
      'Simulated Advisory: CTR-LRN-02 represents a genuine comparable conflict on YouTube long-form titles requiring scope restriction or replication.',
    prohibitedBoundary: 'Never resolves conflicts via majority evidence voting.',
  },
  {
    id: 'lrn-adv-health',
    name: 'Knowledge Health Analyst',
    role: 'knowledge-health-analyst',
    mvpDefault: false,
    allowedActionsSummary: 'Monitors overdue reviews, quarantined sources, and maintenance debt.',
    simulatedAssessment:
      'Simulated Advisory: LR-052 remains quarantined following EXP-031 SRM invalidation; historical v1 stays auditable.',
    prohibitedBoundary: 'Never computes opaque single-number confidence percentages.',
  },
  {
    id: 'lrn-adv-pb',
    name: 'Playbook Architect',
    role: 'playbook-architect',
    mvpDefault: false,
    allowedActionsSummary:
      'Suggests ordered playbook sections and flags superseded pinned revisions.',
    simulatedAssessment:
      'Simulated Advisory: PB-003 v2 cleanly pins approved technical-education revisions; PB-007 requires draft upgrade to remove retracted entry.',
    prohibitedBoundary: 'Never auto-upgrades pinned playbook revisions.',
  },
  {
    id: 'lrn-adv-transfer',
    name: 'Transfer Analyst',
    role: 'transfer-analyst',
    mvpDefault: false,
    allowedActionsSummary:
      'Compares source vs destination workspace conditions and redaction needs.',
    simulatedAssessment:
      'Simulated Advisory: LR-014 v2 transfers conditionally from Technical Education to Documentary exposition via GRANT-LR014-V2, whereas LR-068 has no grant.',
    prohibitedBoundary: 'Cannot grant cross-workspace permissions autonomously.',
  },
  {
    id: 'lrn-adv-impact',
    name: 'Learning Impact Analyst',
    role: 'learning-impact-analyst',
    mvpDefault: false,
    allowedActionsSummary:
      'Tracks utilization funnel stages, outcome gaps, and AI evolution findings.',
    simulatedAssessment:
      'Simulated Advisory: LR-071 has 4 applied episodes with 0 outcome records (0% coverage) — high reuse does not establish effectiveness.',
    prohibitedBoundary: 'Never claims causal lift from retrieval or application counts.',
  },
] as const;
