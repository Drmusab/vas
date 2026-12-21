import type { ProjectRef } from '$lib/types/production';
import type { ProductionSession } from './session';
import { projectKey, type Workspace, type Project } from '$lib/workspaces/catalog';
import { createSessionStoryboard } from '$lib/storyboard/fixtures';
import { StoryboardWorkspace } from '$lib/storyboard/workspace.svelte';
import { createSessionShotList } from '$lib/shot-list/fixtures';
import { Workspace as ShotListWorkspace } from '$lib/shot-list/workspace.svelte';
import { createSessionBlueprint } from '$lib/blueprint/fixtures';
import { Workspace as BlueprintWorkspace } from '$lib/blueprint/workspace.svelte';
import { createSessionRunway } from '$lib/runway/fixtures';
import { Workspace as RunwayWorkspace } from '$lib/runway/workspace.svelte';
import { createSessionReadiness } from '$lib/readiness/repository';
import { Workspace as ReadinessWorkspace } from '$lib/readiness/workspace.svelte';

class ProductionSpaces {
  private readonly session: ProductionSession;
  private readonly tokens = new Map<string, object>();
  private readonly storyboards = new Map<string, StoryboardWorkspace>();
  private readonly shotLists = new Map<string, ShotListWorkspace>();
  private readonly blueprints = new Map<string, BlueprintWorkspace>();
  private readonly runways = new Map<string, RunwayWorkspace>();
  private readonly readinesses = new Map<string, ReadinessWorkspace>();

  constructor(session: ProductionSession) {
    this.session = session;
  }

  private retainKey(kind: string, key: string): object {
    const composite = `${kind}:${key}`;
    let token = this.tokens.get(composite);
    if (!token) {
      token = {};
      this.tokens.set(composite, token);
    }
    return token;
  }

  storyboardFor(workspace: Workspace, project: Project, readOnly = false): StoryboardWorkspace {
    const key = projectKey(project);
    const store = this.session.retain(
      () => {
        const seed = createSessionStoryboard({
          workspaceId: workspace.workspaceId,
          projectId: project.projectId,
          title: project.title,
        });
        return new StoryboardWorkspace({
          board: seed.board,
          sources: seed.sources,
          scoped: true,
          readOnly,
        });
      },
      this.retainKey('storyboard', key),
    );
    this.storyboards.set(key, store);
    return store;
  }

  shotListFor(workspace: Workspace, project: Project, readOnly = false): ShotListWorkspace {
    const key = projectKey(project);
    const store = this.session.retain(
      () => {
        const seed = createSessionShotList({
          workspaceId: workspace.workspaceId,
          projectId: project.projectId,
          title: project.title,
        });
        return new ShotListWorkspace({
          plan: seed.plan,
          sources: seed.sources,
          scoped: true,
          readOnly,
        });
      },
      this.retainKey('shot-list', key),
    );
    this.shotLists.set(key, store);
    return store;
  }

  blueprintFor(workspace: Workspace, project: Project, readOnly = false): BlueprintWorkspace {
    const key = projectKey(project);
    const store = this.session.retain(
      () => {
        const plan = createSessionBlueprint({
          workspaceId: workspace.workspaceId,
          projectId: project.projectId,
          title: project.title,
          seriesId: project.origin?.seriesId ?? null,
          episodeId: project.origin?.episodeId ?? null,
        });
        return new BlueprintWorkspace({ plan, scoped: true, readOnly });
      },
      this.retainKey('blueprint', key),
    );
    this.blueprints.set(key, store);
    return store;
  }

  runwayFor(workspace: Workspace, project: Project, readOnly = false): RunwayWorkspace {
    const key = projectKey(project);
    const store = this.session.retain(
      () => {
        const input = createSessionRunway({
          workspaceId: workspace.workspaceId,
          projectId: project.projectId,
          title: project.title,
        });
        return new RunwayWorkspace({ input, scoped: true, readOnly });
      },
      this.retainKey('runway', key),
    );
    this.runways.set(key, store);
    return store;
  }

  readinessFor(workspace: Workspace, project: Project, readOnly = false): ReadinessWorkspace {
    const key = projectKey(project);
    const store = this.session.retain(
      () => {
        const repo = createSessionReadiness({
          workspaceId: workspace.workspaceId,
          projectId: project.projectId,
          title: project.title,
        });
        return new ReadinessWorkspace({ repo, scoped: true, readOnly });
      },
      this.retainKey('readiness', key),
    );
    this.readinesses.set(key, store);
    return store;
  }

  peekStoryboard(ref: ProjectRef): StoryboardWorkspace | undefined {
    return this.storyboards.get(projectKey(ref));
  }

  peekShotList(ref: ProjectRef): ShotListWorkspace | undefined {
    return this.shotLists.get(projectKey(ref));
  }

  peekBlueprint(ref: ProjectRef): BlueprintWorkspace | undefined {
    return this.blueprints.get(projectKey(ref));
  }

  peekRunway(ref: ProjectRef): RunwayWorkspace | undefined {
    return this.runways.get(projectKey(ref));
  }

  peekReadiness(ref: ProjectRef): ReadinessWorkspace | undefined {
    return this.readinesses.get(projectKey(ref));
  }
}

const PRODUCTION_SPACES_KEY = {};

export function productionSpaces(session: ProductionSession): ProductionSpaces {
  return session.retain(() => new ProductionSpaces(session), PRODUCTION_SPACES_KEY);
}
