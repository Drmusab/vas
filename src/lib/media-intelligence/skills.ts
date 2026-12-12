import { researchSkills, registrySnapshot } from '../ai-system/registry.generated.ts';
import type {
  AdvisorRecommendation,
  LibraryAssetFixture,
  MediaSearchHit,
  MediaSkillAdapter,
} from './models.ts';
import type { IndexHealthSummary } from './indexHealth.ts';

export const SKILLS_REGISTRY_STATS = {
  totalSkills: registrySnapshot.totalSkills,
  stageCount: registrySnapshot.stages.length,
  totalScripts: registrySnapshot.totalScripts,
  totalFindings: registrySnapshot.totalFindings,
  generated: registrySnapshot.generated,
} as const;

const REQUESTED_SKILLS: readonly {
  requestedId: string;
  capability: string;
  inputContract: string;
  outputContract: string;
  relevantModule: string;
  scopeLimitations: string;
}[] = [
  {
    requestedId: 'story-to-b-roll-finder-skill',
    capability: 'Provider-neutral B-roll discovery brief from timed story beats',
    inputContract: 'Timed beat list + workspace scope + rights filter',
    outputContract: 'Candidate media reference shortlist (preview only)',
    relevantModule: 'Media Intelligence → Storyboard',
    scopeLimitations: 'Does not fetch remote media or grant rights clearance.',
  },
  {
    requestedId: 'auto-b-roll-scraper-skill',
    capability: 'Visual production asset discovery planning and validation',
    inputContract: 'Scene visual brief + duration constraints',
    outputContract: 'Structured search criteria and candidate validation checklist',
    relevantModule: 'Media Intelligence → Library',
    scopeLimitations: 'Network scraping disabled; no files imported automatically.',
  },
  {
    requestedId: 'baoyu-youtube-transcript',
    capability: 'External transcript/subtitle acquisition specification',
    inputContract: 'Source URL or video ID reference',
    outputContract: 'Timestamped transcript snapshot proposal',
    relevantModule: 'Media Intelligence → Transcript',
    scopeLimitations: 'External download disconnected in frontend-only build.',
  },
  {
    requestedId: 'story-asset-manifest',
    capability: 'Per-scene asset requirement and provenance manifest audit',
    inputContract: 'Scene list + canonical Library asset IDs + rights references',
    outputContract: 'Non-duplicating asset manifest preview',
    relevantModule: 'Media Intelligence → Blueprint',
    scopeLimitations: 'Read-only preview; never mutates Library or Blueprint records.',
  },
  {
    requestedId: 'visual-evidence-planner',
    capability: 'Timestamped on-screen visual evidence cue planning',
    inputContract: 'Selected visual/OCR observations + source timecodes',
    outputContract: 'Visual cue plan draft for editorial review',
    relevantModule: 'Media Intelligence → Research Lab',
    scopeLimitations: 'Visual observations are not verified research claims.',
  },
  {
    requestedId: 'video-editor-handoff-skill',
    capability: 'Revision-pinned source segment handoff packaging',
    inputContract: 'MediaTarget + asset revision + index revision + rights state',
    outputContract: 'Non-destructive Studio handoff manifest preview',
    relevantModule: 'Media Intelligence → Studio',
    scopeLimitations: 'Preview only; never inserts clips onto a Studio timeline.',
  },
  {
    requestedId: 'rough-cut-cleanup-skill',
    capability: 'Non-destructive speech/pause observation review planning',
    inputContract: 'Audio/transcript observation intervals',
    outputContract: 'Reviewable cleanup candidate annotations',
    relevantModule: 'Media Intelligence → Transcript / Studio',
    scopeLimitations: 'No media transcoding or destructive editing performed.',
  },
];

export function resolveMediaSkillAdapters(): MediaSkillAdapter[] {
  return REQUESTED_SKILLS.map((spec) => {
    const match = researchSkills.find(
      (item) => item.id === spec.requestedId || item.name === spec.requestedId,
    );
    return {
      requestedId: spec.requestedId,
      skillId: match?.id ?? spec.requestedId,
      name: match?.name ?? spec.requestedId,
      capability: spec.capability,
      lifecycleStage: match?.lifecycleStage ?? 'Unmapped',
      registryStatus: match?.registryStatus ?? 'unavailable',
      auditStatus: match?.manifest.auditStatus ?? 'Historical metadata unavailable',
      findingCount: match?.findingCount ?? 0,
      scriptCount: match?.scriptCount ?? 0,
      connectionStatus: 'Skill Adapter — Not Connected',
      executable: false,
      inputContract: spec.inputContract,
      outputContract: spec.outputContract,
      relevantModule: spec.relevantModule,
      scopeLimitations: spec.scopeLimitations,
    };
  });
}

export function buildAdvisorRecommendations(
  asset: LibraryAssetFixture | undefined,
  hit: MediaSearchHit | undefined,
  health: IndexHealthSummary,
  query: string,
): AdvisorRecommendation[] {
  const recs: AdvisorRecommendation[] = [];

  if (!query.trim()) {
    recs.push({
      id: 'adv-query-refine',
      role: 'Query Refinement',
      title: 'Narrow discovery with a domain term or modality filter',
      explanation:
        'Filtering by Transcript, OCR, or Visual isolates timed observations instead of broad asset metadata.',
      assumptions: [
        'Demo Search — Local Fixtures uses deterministic substring/token matching.',
        'Simulated recommendations do not call an external LLM.',
      ],
      skillId: 'story-to-b-roll-finder-skill',
      actionLabel: 'Try query "glacier"',
      suggestedQuery: asset?.tags[0]?.toLowerCase() ?? 'glacier',
      simulated: true,
    });
  }

  if (asset && hit) {
    if (hit.rightsStatus !== 'use-allowed') {
      recs.push({
        id: `adv-rights-${asset.id}`,
        role: 'Rights Reminder',
        title: `Verify Library rights before using ${asset.title}`,
        explanation: `Current Library rights status is "${hit.rightsStatus}" (${hit.rightsSummary}). Searchability never grants usage permission.`,
        assumptions: [
          'Rights state is read from the Library reference fixture.',
          'Approval and clearance must occur outside Media Intelligence.',
        ],
        skillId: 'story-asset-manifest-skill',
        simulated: true,
      });
    }

    if (hit.freshnessStatus === 'stale-revision' || health.staleCount > 0) {
      recs.push({
        id: `adv-freshness-${asset.id}`,
        role: 'Source Context Review',
        title: 'Inspect stale or incomplete index coverage before drawing conclusions',
        explanation:
          hit.freshnessStatus === 'stale-revision'
            ? `This hit was indexed against an older asset revision than Library revision ${asset.assetRevisionId}.`
            : `${health.staleCount} stale and ${health.unindexedCount} unindexed asset(s) exist in the active workspace.`,
        assumptions: ['Simulated Index Status reflects deterministic local fixture revisions.'],
        skillId: 'visual-evidence-planner-skill',
        simulated: true,
      });
    }

    recs.push({
      id: `adv-broll-${asset.id}`,
      role: 'B-roll Discovery',
      title: 'Cross-check visual and OCR signals on the Search Spine',
      explanation:
        'Inspect overlapping Visual, OCR and Transcript markers to confirm whether cutaways align with spoken context.',
      assumptions: [
        'Observed visual labels are machine-generated fixture annotations until human-reviewed.',
      ],
      skillId: 'auto-b-roll-scraper-skill',
      simulated: true,
    });

    recs.push({
      id: `adv-manifest-${asset.id}`,
      role: 'Asset Reference Planning',
      title: 'Pin canonical asset ID and revision for production tracking',
      explanation: `Reference ${asset.id} @ ${asset.assetRevisionId} rather than copying media files across Pre-Production modules.`,
      assumptions: ['Library retains canonical ownership of the source media file.'],
      skillId: 'story-asset-manifest-skill',
      simulated: true,
    });

    recs.push({
      id: `adv-handoff-${asset.id}`,
      role: 'Handoff Preparation',
      title: 'Prepare a non-destructive Studio or Storyboard preview',
      explanation:
        'Generate a JSON handoff preview with exact millisecond timecodes and review warnings before manual downstream intake.',
      assumptions: [
        'Handoff Preview — Not Dispatched; no downstream timeline or board is mutated.',
      ],
      skillId: 'video-editor-handoff-skill',
      simulated: true,
    });
  }

  return recs;
}
