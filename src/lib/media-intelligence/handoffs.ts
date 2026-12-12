import type {
  DiscoveryHandoff,
  HandoffTarget,
  LibraryAssetFixture,
  MediaSearchHit,
  MediaTarget,
  MediaWorkspaceDataset,
} from './models.ts';
import { formatTimeRange } from './temporal.ts';
import { validateDiscoveryHandoff } from './validators.ts';

export interface TargetActionDescriptor {
  target: HandoffTarget;
  label: string;
  description: string;
  routeHref?: string;
  eligible: boolean;
  disabledReason?: string;
}

const TARGET_ROUTES: Record<HandoffTarget, string> = {
  library: '/library',
  research: '/pre-production/research/sources-evidence',
  ideas: '/pre-production/ideas',
  'story-intelligence': '/pre-production/story/scenes-topics',
  storyboard: '/pre-production/storyboard',
  'shot-list': '/pre-production/shot-list',
  blueprint: '/pre-production/production-plan/blueprint',
  runway: '/pre-production/production-plan/runway',
  studio: '/studio',
};

export function eligibleHandoffTargets(
  asset: LibraryAssetFixture | undefined,
  hit: MediaSearchHit | undefined,
): TargetActionDescriptor[] {
  if (!asset || !hit) return [];
  const hasTemporalSegment = hit.target.kind === 'segment';
  const isVisual = asset.mediaType === 'video' || asset.mediaType === 'image';

  return [
    {
      target: 'library',
      label: 'Open in Library',
      description: 'Inspect canonical asset metadata, file provenance and rights in Library.',
      routeHref: TARGET_ROUTES.library,
      eligible: true,
    },
    {
      target: 'research',
      label: 'Create Source Reference (Research Lab)',
      description: 'Prepare an unverified source-reference preview for Research Lab review.',
      routeHref: TARGET_ROUTES.research,
      eligible: true,
    },
    {
      target: 'ideas',
      label: 'Reference in Ideas Lab',
      description: 'Attach a non-duplicating media reference preview to an idea brief.',
      routeHref: TARGET_ROUTES.ideas,
      eligible: true,
    },
    {
      target: 'story-intelligence',
      label: 'Reference in Story Intelligence',
      description: 'Send a candidate time range preview (never auto-approved as a Key Moment).',
      routeHref: TARGET_ROUTES['story-intelligence'],
      eligible: hasTemporalSegment,
      disabledReason: hasTemporalSegment
        ? undefined
        : 'Requires a temporal segment target (still images are asset-level only).',
    },
    {
      target: 'storyboard',
      label: 'Link to Storyboard',
      description: 'Prepare a visual reference preview for an existing Storyboard panel.',
      routeHref: TARGET_ROUTES.storyboard,
      eligible: isVisual,
      disabledReason: isVisual
        ? undefined
        : 'Audio-only media cannot supply a visual frame reference.',
    },
    {
      target: 'shot-list',
      label: 'Link to Shot List',
      description: 'Prepare a source reference preview for a Shot List requirement.',
      routeHref: TARGET_ROUTES['shot-list'],
      eligible: isVisual,
      disabledReason: isVisual
        ? undefined
        : 'Audio-only media cannot supply a visual shot reference.',
    },
    {
      target: 'blueprint',
      label: 'Reference in Blueprint',
      description: 'Prepare an asset provenance reference for Production Plan / Blueprint.',
      routeHref: TARGET_ROUTES.blueprint,
      eligible: true,
    },
    {
      target: 'runway',
      label: 'Reference in Runway',
      description: 'Reference asset readiness context without modifying production schedules.',
      routeHref: TARGET_ROUTES.runway,
      eligible: true,
    },
    {
      target: 'studio',
      label: 'Handoff to Studio',
      description: 'Preview a non-destructive source segment reference for Studio.',
      routeHref: TARGET_ROUTES.studio,
      eligible: asset.mediaType !== 'other',
    },
  ];
}

export interface BuildHandoffParams {
  id: string;
  targetModule: HandoffTarget;
  hit: MediaSearchHit;
  asset: LibraryAssetFixture;
  contextNote: string;
  dataset: MediaWorkspaceDataset;
}

export function buildHandoffPreview(params: BuildHandoffParams): {
  handoff: DiscoveryHandoff;
  valid: boolean;
  errors: string[];
} {
  const { id, targetModule, hit, asset, contextNote, dataset } = params;
  const warnings: string[] = [];

  if (hit.rightsStatus === 'restricted') {
    warnings.push(
      `Rights restriction (${hit.rightsSummary}): separate rights clearance is required before production or editorial use.`,
    );
  } else if (hit.rightsStatus === 'permission-pending') {
    warnings.push(
      `Rights pending (${hit.rightsSummary}): do not treat discovery as usage authorization.`,
    );
  } else if (hit.rightsStatus === 'unknown') {
    warnings.push(
      'Rights status is Unknown: Library holds no clearance record; verify rights before downstream use.',
    );
  }

  if (hit.freshnessStatus === 'stale-revision') {
    warnings.push(
      `Index revision (${hit.indexRevisionId}) is stale relative to Library revision (${asset.assetRevisionId}).`,
    );
  } else if (hit.freshnessStatus === 'unindexed' || hit.freshnessStatus === 'error') {
    warnings.push(`Asset index state is "${hit.freshnessStatus}"; observations may be incomplete.`);
  }

  if (asset.requiresResearchVerification) {
    warnings.push(
      'Source content requires separate factual verification in Research Lab; search match is not verified evidence.',
    );
  }

  const obsById = new Map(dataset.observations.map((o) => [o.id, o]));
  const rejectedIds: string[] = [];
  const validObservationIds: string[] = [];

  for (const obsId of hit.matchedObservationIds) {
    const obs = obsById.get(obsId);
    if (!obs) {
      warnings.push(`Observation "${obsId}" could not be resolved in local fixtures.`);
      continue;
    }
    if (obs.reviewStatus === 'rejected') {
      rejectedIds.push(obsId);
    } else {
      validObservationIds.push(obsId);
    }
  }

  if (rejectedIds.length > 0) {
    warnings.push(
      `Excluded ${rejectedIds.length} rejected observation(s) (${rejectedIds.join(', ')}) so rejected observations are never forwarded as verified evidence.`,
    );
  }

  const defaultNote =
    hit.target.kind === 'segment'
      ? `Reference to ${asset.title} (${formatTimeRange(hit.target.segment.startMs, hit.target.segment.endMs)}). Handoff Preview — Not Dispatched.`
      : `Asset reference to ${asset.title} (${asset.assetRevisionId}). Handoff Preview — Not Dispatched.`;

  const source: MediaTarget =
    hit.target.kind === 'asset'
      ? {
          kind: 'asset',
          workspaceId: hit.target.workspaceId,
          assetId: hit.target.assetId,
          assetRevisionId: hit.target.assetRevisionId,
        }
      : {
          kind: 'segment',
          segment: {
            workspaceId: hit.target.segment.workspaceId,
            assetId: hit.target.segment.assetId,
            assetRevisionId: hit.target.segment.assetRevisionId,
            startMs: hit.target.segment.startMs,
            endMs: hit.target.segment.endMs,
          },
        };

  const handoff: DiscoveryHandoff = {
    id,
    workspaceId: asset.workspaceId,
    projectId: asset.projectId,
    targetModule,
    source,
    indexRevisionId: hit.indexRevisionId,
    observationIds: validObservationIds,
    contextNote: contextNote.trim() || defaultNote,
    rightsStateRef: hit.rightsStateRef,
    rightsStatus: hit.rightsStatus,
    warnings,
    status: 'draft',
    dispatched: false,
    navigationHref: TARGET_ROUTES[targetModule],
  };

  const validation = validateDiscoveryHandoff(handoff, dataset);
  return {
    handoff,
    valid: validation.valid,
    errors: validation.errors,
  };
}
