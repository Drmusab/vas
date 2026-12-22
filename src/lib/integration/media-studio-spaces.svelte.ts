import type { ProjectRef, WorkspaceRef } from '$lib/types/production';
import type { ProductionSession } from './session';
import { projectKey, type Project, type Workspace } from '$lib/workspaces/catalog';
import { createSessionLibraryDataset } from '$lib/library/fixtures';
import { LibraryStore } from '$lib/library/workspace.svelte';
import { createSessionMediaIntelligenceDataset } from '$lib/media-intelligence/fixtures';
import { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';
import { createSessionTemplatesDataset } from '$lib/templates/fixtures';
import { TemplatesStore } from '$lib/templates/workspace.svelte';
import { createSessionCreativeWorkflowsDataset } from '$lib/creative-workflows/fixtures';
import { CreativeWorkflowsStore } from '$lib/creative-workflows/workspace.svelte';
import { createSessionStudioDataset } from '$lib/studio/fixtures';
import { StudioWorkspaceStore } from '$lib/studio/workspace.svelte';

class MediaStudioSpaces {
  private readonly session: ProductionSession;
  private readonly tokens = new Map<string, object>();
  private readonly libraries = new Map<string, LibraryStore>();
  private readonly mediaIntelligences = new Map<string, MediaIntelligenceStore>();
  private readonly templates = new Map<string, TemplatesStore>();
  private readonly creativeWorkflows = new Map<string, CreativeWorkflowsStore>();
  private readonly studios = new Map<string, StudioWorkspaceStore>();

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

  libraryFor(
    workspace: Workspace,
    projects: ReadonlyArray<{ projectId: string; title: string }> = [],
  ): LibraryStore {
    const key = workspace.workspaceId;
    const store = this.session.retain(
      () => {
        const dataset = createSessionLibraryDataset({
          workspaceId: workspace.workspaceId,
          workspaceName: workspace.name,
          workspaceDescription: workspace.niche,
          projects,
        });
        return new LibraryStore({
          dataset,
          workspaceId: workspace.workspaceId,
          scoped: true,
        });
      },
      this.retainKey('library', key),
    );
    this.libraries.set(key, store);
    return store;
  }

  mediaIntelligenceFor(workspace: Workspace): MediaIntelligenceStore {
    const key = workspace.workspaceId;
    const store = this.session.retain(
      () => {
        const dataset = createSessionMediaIntelligenceDataset({
          workspaceId: workspace.workspaceId,
          workspaceName: workspace.name,
          workspaceDescription: workspace.niche,
        });
        return new MediaIntelligenceStore({
          dataset,
          workspaceId: workspace.workspaceId,
          scoped: true,
        });
      },
      this.retainKey('media-intelligence', key),
    );
    this.mediaIntelligences.set(key, store);
    return store;
  }

  templatesFor(
    workspace: Workspace,
    projects: ReadonlyArray<{ projectId: string; title: string }> = [],
    preferredProjectId?: string,
  ): TemplatesStore {
    const key = workspace.workspaceId;
    const store = this.session.retain(
      () => {
        const dataset = createSessionTemplatesDataset({
          workspaceId: workspace.workspaceId,
          workspaceName: workspace.name,
          workspaceDescription: workspace.niche,
          projects,
        });
        return new TemplatesStore({
          dataset,
          workspaceId: workspace.workspaceId,
          projectId: preferredProjectId ?? projects[0]?.projectId,
          scoped: true,
        });
      },
      this.retainKey('templates', key),
    );
    this.templates.set(key, store);
    return store;
  }

  creativeWorkflowsFor(
    workspace: Workspace,
    project: Project,
    readOnly = false,
  ): CreativeWorkflowsStore {
    const key = projectKey(project);
    const store = this.session.retain(
      () => {
        const seed = createSessionCreativeWorkflowsDataset({
          workspaceId: workspace.workspaceId,
          workspaceName: workspace.name,
          projectId: project.projectId,
          projectTitle: project.title,
        });
        return new CreativeWorkflowsStore({
          workspace: seed.workspace,
          data: seed.data,
          scoped: true,
          readOnly,
        });
      },
      this.retainKey('creative-workflows', key),
    );
    this.creativeWorkflows.set(key, store);
    return store;
  }

  studioFor(workspace: Workspace, project: Project, readOnly = false): StudioWorkspaceStore {
    const key = projectKey(project);
    const store = this.session.retain(
      () => {
        const seed = createSessionStudioDataset({
          workspaceId: workspace.workspaceId,
          workspaceName: workspace.name,
          projectId: project.projectId,
          projectTitle: project.title,
        });
        return new StudioWorkspaceStore({
          workspace: seed.workspace,
          data: seed.data,
          scoped: true,
          readOnly,
        });
      },
      this.retainKey('studio', key),
    );
    this.studios.set(key, store);
    return store;
  }

  peekLibrary(ref: WorkspaceRef): LibraryStore | undefined {
    return this.libraries.get(ref.workspaceId);
  }

  peekMediaIntelligence(ref: WorkspaceRef): MediaIntelligenceStore | undefined {
    return this.mediaIntelligences.get(ref.workspaceId);
  }

  peekTemplates(ref: WorkspaceRef): TemplatesStore | undefined {
    return this.templates.get(ref.workspaceId);
  }

  peekCreativeWorkflows(ref: ProjectRef): CreativeWorkflowsStore | undefined {
    return this.creativeWorkflows.get(projectKey(ref));
  }

  peekStudio(ref: ProjectRef): StudioWorkspaceStore | undefined {
    return this.studios.get(projectKey(ref));
  }
}

const MEDIA_STUDIO_SPACES_KEY = {};

export function mediaStudioSpaces(session: ProductionSession): MediaStudioSpaces {
  return session.retain(() => new MediaStudioSpaces(session), MEDIA_STUDIO_SPACES_KEY);
}
