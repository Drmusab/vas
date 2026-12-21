import { browser } from '$app/environment';
import { SeriesStore } from '../series/series.state.svelte';
import { createSessionSeriesState } from '../series/fixtures';
import { isFixtureSeriesWorkspaceId } from '../series/context';
import { findWorkspace, type EpisodeOption } from '../workspaces/catalog';
import { workspaceRegistry } from '../workspaces/registry.svelte';
import { researchSpaces } from './research-spaces.svelte';
import type { ProductionSession } from './session';

class MedicalSeriesStore extends SeriesStore {
  constructor() {
    super('medical-media');
  }
}

class SeriesScope {
  active = $state<string>('vas-workspace');
  appliedQuery = '';
  sessionVersion = $state(0);
  readonly sessionTokens = new Map<string, object>();
}

export interface SeriesWorkspaceOption {
  workspaceId: string;
  name: string;
  sessionOnly: boolean;
}

export function seriesSpaces(session: ProductionSession) {
  const scope = session.owner(SeriesScope);
  const registry = workspaceRegistry(session);

  function tokenFor(workspaceId: string): object {
    let token = scope.sessionTokens.get(workspaceId);
    if (!token) {
      token = {};
      scope.sessionTokens.set(workspaceId, token);
    }
    return token;
  }

  function canOpen(id: string): boolean {
    if (isFixtureSeriesWorkspaceId(id)) {
      const ws = findWorkspace(registry.data, id);
      return !ws || !ws.archived;
    }
    const ws = findWorkspace(registry.data, id);
    return Boolean(ws && !ws.archived);
  }

  function find(id: string): SeriesStore {
    if (id === 'medical-media') return session.owner(MedicalSeriesStore);
    if (id === 'vas-workspace') return session.owner(SeriesStore);
    const workspace = findWorkspace(registry.data, id);
    if (!workspace || workspace.archived) {
      throw Error('Unknown Series workspace.');
    }
    return session.retain(
      () =>
        new SeriesStore({
          initialState: createSessionSeriesState({
            workspaceId: workspace.workspaceId,
            name: workspace.name,
          }),
          sessionOnly: true,
          researchProvider: () =>
            $state.snapshot(researchSpaces(session).find(workspace.workspaceId).data),
        }),
      tokenFor(workspace.workspaceId),
    );
  }

  function peekCounts(workspaceId: string): { series: number; episodes: number } {
    void scope.sessionVersion;
    const hasStore =
      isFixtureSeriesWorkspaceId(workspaceId) || scope.sessionTokens.has(workspaceId);
    if (!hasStore) return { series: 0, episodes: 0 };
    try {
      const store = find(workspaceId);
      return {
        series: store.data.series.length,
        episodes: store.data.episodes.length,
      };
    } catch {
      return { series: 0, episodes: 0 };
    }
  }

  return {
    get activeId(): string {
      return canOpen(scope.active) ? scope.active : 'vas-workspace';
    },
    get current(): SeriesStore {
      return find(canOpen(scope.active) ? scope.active : 'vas-workspace');
    },
    get workspaces(): SeriesWorkspaceOption[] {
      const base: SeriesWorkspaceOption[] = [
        { workspaceId: 'vas-workspace', name: 'VAS Creative Workspace', sessionOnly: false },
        { workspaceId: 'medical-media', name: 'Medical Media', sessionOnly: false },
      ];
      const seen = new Set(base.map((item) => item.workspaceId));
      for (const workspace of registry.data.workspaces) {
        if (workspace.archived || seen.has(workspace.workspaceId)) continue;
        seen.add(workspace.workspaceId);
        base.push({
          workspaceId: workspace.workspaceId,
          name: workspace.name,
          sessionOnly: true,
        });
      }
      return base;
    },
    get appliedQuery(): string {
      return scope.appliedQuery;
    },
    set appliedQuery(value: string) {
      scope.appliedQuery = value;
    },
    canOpen,
    find,
    peekCounts,
    open(id: string) {
      const store = find(id);
      scope.active = id;
      scope.sessionVersion += 1;
      store.hydrate();
      return store;
    },
  };
}

/**
 * Reads actual Series Studio episodes for any active non-archived workspace in this session.
 * Returns null only when the workspace is unavailable or archived so foreign episodes are never borrowed.
 */
export function loadWorkspaceEpisodes(
  session: ProductionSession,
  workspaceId: string,
): EpisodeOption[] | null {
  const spaces = seriesSpaces(session);
  if (!spaces.canOpen(workspaceId)) return null;
  const store = spaces.find(workspaceId);
  if (browser && !store.sessionOnly) {
    store.hydrate();
  }
  const seriesById = new Map(store.data.series.map((item) => [item.id, item]));
  const seasonById = new Map(store.data.seasons.map((item) => [item.id, item]));
  return store.data.episodes
    .map((episode): EpisodeOption | null => {
      const series = seriesById.get(episode.seriesId);
      const season = seasonById.get(episode.seasonId);
      if (!series || !season || series.workspaceId !== workspaceId) return null;
      return {
        workspaceId,
        seriesId: series.id,
        seasonId: season.id,
        episodeId: episode.id,
        seriesTitle: series.title,
        seasonTitle: season.title,
        episodeTitle: episode.title,
        order: episode.order,
      };
    })
    .filter((item): item is EpisodeOption => item !== null)
    .sort(
      (a, b) =>
        a.seriesTitle.localeCompare(b.seriesTitle) ||
        a.seasonTitle.localeCompare(b.seasonTitle) ||
        a.order - b.order,
    );
}
