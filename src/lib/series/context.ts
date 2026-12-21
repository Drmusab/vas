import type { SeriesState } from './models.ts';

export type SeriesWorkspaceId = 'vas-workspace' | 'medical-media';

/** Explicit alias indicating the two historical fixture-seeded Series workspaces. */
export const isFixtureSeriesWorkspaceId = isSeriesWorkspaceId;

/** Optional Series membership: standalone projects use null for series/season/episode. */
export interface ProjectSeriesContext {
  projectId: string;
  workspaceId: string;
  seriesId: string | null;
  seasonId: string | null;
  episodeId: string | null;
}

export interface ProjectCatalogEntry {
  projectId: string;
  workspaceId: string;
  title: string;
  seriesId: string | null;
}

/**
 * Deterministic frontend mapping between existing Script project fixtures and optional Series membership.
 * Standalone projects (valley, tutorial, blank) retain null seriesId and require no Series.
 */
export const projectCatalog: readonly ProjectCatalogEntry[] = [
  {
    projectId: 'vsa',
    workspaceId: 'vas-workspace',
    title: 'Virtual Assistant Systems',
    seriesId: 'vsa',
  },
  {
    projectId: 'ct',
    workspaceId: 'vas-workspace',
    title: 'CT Interpretation · Episode 2',
    seriesId: null,
  },
  {
    projectId: 'valley',
    workspaceId: 'VAS',
    title: 'Restoring the Valley',
    seriesId: null,
  },
  {
    projectId: 'tutorial',
    workspaceId: 'VAS',
    title: 'Inside a Caption Workflow',
    seriesId: null,
  },
  {
    projectId: 'blank',
    workspaceId: 'VAS',
    title: 'Untitled script',
    seriesId: null,
  },
];

export function isSeriesWorkspaceId(value: string | null | undefined): value is SeriesWorkspaceId {
  return value === 'vas-workspace' || value === 'medical-media';
}

export function standaloneProjectContext(projectId: string): ProjectSeriesContext | undefined {
  const entry = projectCatalog.find((item) => item.projectId === projectId);
  if (!entry) return undefined;
  return {
    projectId: entry.projectId,
    workspaceId: entry.workspaceId,
    seriesId: null,
    seasonId: null,
    episodeId: null,
  };
}

/**
 * Resolve an episode to its linked Script project context within the active Workspace.
 * Returns undefined when the episode has no linked project fixture in that Workspace so
 * navigation never silently switches to an unrelated project.
 */
export function resolveEpisodeProjectContext(
  state: Pick<SeriesState, 'workspace' | 'series' | 'seasons' | 'episodes'>,
  episodeId: string,
): ProjectSeriesContext | undefined {
  const episode = state.episodes.find((item) => item.id === episodeId);
  if (!episode) return undefined;
  const series = state.series.find(
    (item) => item.id === episode.seriesId && item.workspaceId === state.workspace.id,
  );
  if (!series) return undefined;
  const season = state.seasons.find(
    (item) => item.id === episode.seasonId && item.seriesId === series.id,
  );
  if (!season) return undefined;
  const project = projectCatalog.find(
    (item) => item.workspaceId === state.workspace.id && item.seriesId === series.id,
  );
  if (!project) return undefined;
  return {
    projectId: project.projectId,
    workspaceId: state.workspace.id,
    seriesId: series.id,
    seasonId: season.id,
    episodeId: episode.id,
  };
}

export function buildEpisodeScriptHref(context: ProjectSeriesContext): string {
  const params = new URLSearchParams({
    workspace: context.workspaceId,
    project: context.projectId,
  });
  if (context.seriesId) params.set('series', context.seriesId);
  if (context.seasonId) params.set('season', context.seasonId);
  if (context.episodeId) params.set('episode', context.episodeId);
  return `/pre-production/script?${params.toString()}`;
}

export function buildSeriesReturnHref(context: ProjectSeriesContext): string {
  const params = new URLSearchParams({ workspace: context.workspaceId });
  if (context.seriesId) params.set('series', context.seriesId);
  if (context.seasonId) params.set('season', context.seasonId);
  if (context.episodeId) params.set('episode', context.episodeId);
  return `/series-studio/episodes?${params.toString()}`;
}

export interface ParsedScriptSeriesContext {
  status: 'none' | 'valid' | 'invalid';
  context?: ProjectSeriesContext;
  reason?: string;
}

/**
 * Validate URL-supplied workspace/project/series parameters before switching Script context.
 * Rejects missing workspace IDs, unknown projects, or cross-workspace mismatches safely.
 */
export function parseScriptSeriesContext(params: URLSearchParams): ParsedScriptSeriesContext {
  const workspace = params.get('workspace')?.trim() ?? '';
  const project = params.get('project')?.trim() ?? '';
  const series = params.get('series')?.trim() || null;
  const season = params.get('season')?.trim() || null;
  const episode = params.get('episode')?.trim() || null;

  if (!workspace && !project && !series && !season && !episode) {
    return { status: 'none' };
  }
  if (!workspace) {
    return {
      status: 'invalid',
      reason: 'Missing workspace context; active Script project was not changed.',
    };
  }
  if (!project) {
    return {
      status: 'invalid',
      reason: 'Missing project context; active Script project was not changed.',
    };
  }
  const entry = projectCatalog.find((item) => item.projectId === project);
  if (!entry) {
    return {
      status: 'invalid',
      reason: `Unknown Script project "${project}"; active Script project was not changed.`,
    };
  }
  if (entry.workspaceId !== workspace) {
    return {
      status: 'invalid',
      reason: `Project "${project}" does not belong to workspace "${workspace}"; active Script project was not changed.`,
    };
  }
  if (series && entry.seriesId !== series) {
    return {
      status: 'invalid',
      reason: `Series "${series}" does not match project "${project}"; active Script project was not changed.`,
    };
  }
  return {
    status: 'valid',
    context: {
      projectId: entry.projectId,
      workspaceId: entry.workspaceId,
      seriesId: series,
      seasonId: season,
      episodeId: episode,
    },
  };
}
