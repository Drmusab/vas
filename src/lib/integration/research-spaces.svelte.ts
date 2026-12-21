import { ResearchStore } from '../research/research.state.svelte';
import {
  createSessionResearchState,
  ideasResearchScope,
  type SessionResearchProjectSeed,
} from '../research/fixtures';
import { findProject, findWorkspace } from '../workspaces/catalog';
import { workspaceRegistry } from '../workspaces/registry.svelte';
import type { ProductionSession } from './session';

class IdeasResearchStore extends ResearchStore {
  constructor() {
    super(ideasResearchScope.workspaceId);
  }
}

class ResearchScope {
  active = $state<string>('vas-workspace');
  sessionVersion = $state(0);
  readonly sessionTokens = new Map<string, object>();
}

export interface ResearchWorkspaceOption {
  workspaceId: string;
  name: string;
  sessionOnly: boolean;
}

export function researchSpaces(session: ProductionSession) {
  const scope = session.owner(ResearchScope);
  const registry = workspaceRegistry(session);

  function sessionTokenFor(workspaceId: string): object {
    let token = scope.sessionTokens.get(workspaceId);
    if (!token) {
      token = {};
      scope.sessionTokens.set(workspaceId, token);
      scope.sessionVersion += 1;
    }
    return token;
  }

  function find(id: string): ResearchStore {
    if (id === ideasResearchScope.workspaceId) return session.owner(IdeasResearchStore);
    if (id === 'vas-workspace') return session.owner(ResearchStore);
    const workspace = findWorkspace(registry.data, id);
    if (!workspace || workspace.archived) {
      throw Error('Unknown Research workspace.');
    }
    return session.retain(() => {
      const workspaceProjects = registry.data.projects
        .filter((project) => project.workspaceId === workspace.workspaceId && !project.archived)
        .map((project) => ({
          projectId: project.projectId,
          workspaceId: project.workspaceId,
          title: project.title,
          brief: project.brief,
        }));
      return new ResearchStore({
        initialState: createSessionResearchState(
          {
            workspaceId: workspace.workspaceId,
            name: workspace.name,
            niche: workspace.niche,
          },
          workspaceProjects,
        ),
        sessionOnly: true,
      });
    }, sessionTokenFor(workspace.workspaceId));
  }

  function ensureProject(workspaceId: string, project: SessionResearchProjectSeed): ResearchStore {
    const store = find(workspaceId);
    store.hydrate();
    const workspace = findWorkspace(registry.data, workspaceId);
    store.ensureProject(project, workspace?.niche ?? '');
    return store;
  }

  function open(id: string, projectId?: string) {
    const store = find(id);
    scope.active = id;
    store.hydrate();
    if (projectId) {
      const portalProject = findProject(registry.data, { workspaceId: id, projectId });
      if (portalProject && !portalProject.archived) {
        const workspace = findWorkspace(registry.data, id);
        store.ensureProject(
          {
            projectId: portalProject.projectId,
            workspaceId: portalProject.workspaceId,
            title: portalProject.title,
            brief: portalProject.brief,
          },
          workspace?.niche ?? '',
        );
      } else if (store.data.projects.some((project) => project.id === projectId)) {
        store.switchProject(projectId);
      }
    }
  }

  function peekReceivedQuestions(workspaceId: string, projectId: string): number {
    void scope.sessionVersion;
    const hasStore =
      workspaceId === 'vas-workspace' ||
      workspaceId === ideasResearchScope.workspaceId ||
      scope.sessionTokens.has(workspaceId);
    if (!hasStore) return 0;
    try {
      const store = find(workspaceId);
      return store.data.questions.filter((q) => q.projectId === projectId && Boolean(q.origin))
        .length;
    } catch {
      return 0;
    }
  }

  return {
    get current() {
      return find(scope.active);
    },
    get workspaces(): ResearchWorkspaceOption[] {
      const base: ResearchWorkspaceOption[] = [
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
    find,
    ensureProject,
    open,
    peekReceivedQuestions,
  };
}
