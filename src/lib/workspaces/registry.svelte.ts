import { browser } from '$app/environment';
import { seriesSpaces } from '../integration/series-spaces.svelte';
import type { ProductionSession } from '../integration/session';
import { ScriptWorkspace } from '../script/workspace.svelte';
import { isSeriesWorkspaceId } from '../series/context';
import {
  applyCommand,
  projectKey,
  sameScope,
  seedCatalog,
  type CatalogState,
  type Command,
  type CommandResult,
  type EpisodeOption,
  type Project,
  type ProjectRef,
} from './catalog';

export class WorkspaceRegistry {
  data = $state.raw<CatalogState>(seedCatalog());
  recent = $state.raw<ProjectRef[]>([
    { workspaceId: 'vas-workspace', projectId: 'vsa-ep1-production' },
    { workspaceId: 'medical-media', projectId: 'ct-windowing-guide' },
  ]);
  changed = $state(false);
  private scriptKeys = new Map<string, object>();

  visit(ref: ProjectRef): void {
    if (this.recent[0] && sameScope(this.recent[0], ref)) return;
    const next = [ref, ...this.recent.filter((item) => !sameScope(item, ref))].slice(0, 8);
    this.recent = next;
  }

  markChanged(): void {
    if (!this.changed) this.changed = true;
  }

  scriptKey(ref: ProjectRef): object {
    const composite = projectKey(ref);
    let token = this.scriptKeys.get(composite);
    if (!token) {
      token = {};
      this.scriptKeys.set(composite, token);
    }
    return token;
  }

  scriptFor(session: ProductionSession, project: Project): ScriptWorkspace {
    return session.retain(
      () =>
        new ScriptWorkspace({
          workspaceId: project.workspaceId,
          projectId: project.projectId,
          title: project.title,
          brief: project.brief,
          seriesId: project.origin?.seriesId ?? null,
        }),
      this.scriptKey(project),
    );
  }

  dispatch(command: Command, episodes: readonly EpisodeOption[] = []): CommandResult {
    const result = applyCommand(this.data, command, episodes);
    this.data = result.state;
    this.changed = true;
    if (result.createdProject) {
      this.visit(result.createdProject);
    }
    return result;
  }
}

export function workspaceRegistry(session: ProductionSession): WorkspaceRegistry {
  return session.owner(WorkspaceRegistry);
}

/**
 * Reads actual Series Studio episodes for workspaces supported by Series Studio.
 * Returns null for workspaces that do not have Series Studio storage yet so foreign episodes are never borrowed.
 */
export function loadWorkspaceEpisodes(
  session: ProductionSession,
  workspaceId: string,
): EpisodeOption[] | null {
  if (!isSeriesWorkspaceId(workspaceId)) return null;
  const store = seriesSpaces(session).find(workspaceId);
  if (browser) {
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
