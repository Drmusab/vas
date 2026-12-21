import {
  canEdit,
  findProject,
  findWorkspace,
  type CatalogState,
  type EpisodeOrigin,
  type Project,
  type ProjectRef,
  type Workspace,
  type WorkspaceRef,
} from './catalog.ts';

export type PortalViewParam = 'news' | 'agenda' | 'archive' | 'script';

export type PortalLocation =
  | { kind: 'home' }
  | { kind: 'news' }
  | { kind: 'agenda' }
  | { kind: 'archive' }
  | { kind: 'workspace'; workspace: Workspace }
  | { kind: 'workspace-agenda'; workspace: Workspace }
  | { kind: 'project'; workspace: Workspace; project: Project }
  | { kind: 'script'; workspace: Workspace; project: Project }
  | { kind: 'invalid'; title: string; reason: string; backHref: string; backLabel: string };

function isProjectRef(ref: WorkspaceRef | ProjectRef): ref is ProjectRef {
  return 'projectId' in ref && typeof ref.projectId === 'string';
}

export function portalHref(ref?: WorkspaceRef | ProjectRef, view?: PortalViewParam): string {
  const params = new URLSearchParams();
  if (ref) {
    params.set('workspace', ref.workspaceId);
    if (isProjectRef(ref)) {
      params.set('project', ref.projectId);
    }
  }
  if (view) {
    params.set('view', view);
  }
  const query = params.toString();
  return query ? `/home?${query}` : '/home';
}

export function episodeHref(workspaceId: string, origin: EpisodeOrigin): string {
  const params = new URLSearchParams({
    workspace: workspaceId,
    series: origin.seriesId,
    season: origin.seasonId,
    episode: origin.episodeId,
  });
  return `/series-studio/episodes?${params.toString()}`;
}

export function seriesWorkspaceHref(workspaceId: string): string {
  const params = new URLSearchParams({ workspace: workspaceId });
  return `/series-studio/builder?${params.toString()}`;
}

function invalid(
  title: string,
  reason: string,
  backHref = '/home',
  backLabel = 'Return to Home',
): PortalLocation {
  return { kind: 'invalid', title, reason, backHref, backLabel };
}

export function resolvePortalLocation(
  state: CatalogState,
  search: string,
  defaultView?: 'agenda',
): PortalLocation {
  const params = new URLSearchParams(search);
  for (const key of ['workspace', 'project', 'view'] as const) {
    if (params.getAll(key).length > 1) {
      return invalid(
        'Destination unavailable',
        `The address repeats the "${key}" parameter and cannot be resolved safely.`,
      );
    }
  }
  const rawWorkspace = params.get('workspace');
  const rawProject = params.get('project');
  const rawView = params.get('view');
  const workspaceId = rawWorkspace?.trim() ?? '';
  const projectId = rawProject?.trim() ?? '';
  const view = rawView?.trim() ?? '';

  if (rawWorkspace !== null && !workspaceId) {
    return invalid('Destination unavailable', 'The workspace identifier in this URL is empty.');
  }
  if (rawProject !== null && !projectId) {
    return invalid('Destination unavailable', 'The project identifier in this URL is empty.');
  }
  if (rawView !== null && !view) {
    return invalid('Destination unavailable', 'The view parameter in this URL is empty.');
  }
  if (view && !['news', 'agenda', 'archive', 'script'].includes(view)) {
    return invalid(
      'Destination unavailable',
      `Unknown workspace view "${view}". Open Home to choose an available destination.`,
    );
  }

  if (projectId && !workspaceId) {
    return invalid(
      'Destination unavailable',
      'A project URL must include its owning workspace identifier.',
    );
  }

  if (workspaceId) {
    const workspace = findWorkspace(state, workspaceId);
    if (!workspace) {
      return invalid(
        'Workspace unavailable',
        `Workspace "${workspaceId}" does not exist in this session. New workspaces stay in memory for the current session only.`,
      );
    }
    if (workspace.archived) {
      return invalid(
        'Workspace archived',
        `Workspace "${workspace.name}" is archived. Restore it from Archive before opening its projects or calendar.`,
        portalHref(undefined, 'archive'),
        'Open Archive',
      );
    }

    if (projectId) {
      const project = findProject(state, { workspaceId: workspace.workspaceId, projectId });
      if (!project) {
        return invalid(
          'Project unavailable',
          `Project "${projectId}" does not belong to workspace "${workspace.name}" in this session.`,
          portalHref(workspace),
          `Back to ${workspace.name}`,
        );
      }
      if (project.archived) {
        return invalid(
          'Project archived',
          `Project "${project.title}" is archived. Restore it from Archive before opening or editing it.`,
          portalHref(undefined, 'archive'),
          'Open Archive',
        );
      }
      if (!view) {
        return { kind: 'project', workspace, project };
      }
      if (view === 'script') {
        if (!canEdit(state, project)) {
          return invalid(
            'Script editor locked',
            `Script editing is only available while "${project.title}" is Draft or Active (current status: ${project.status}). Resume, reopen, or restore the project first.`,
            portalHref(project),
            'Return to project',
          );
        }
        return { kind: 'script', workspace, project };
      }
      return invalid(
        'Destination unavailable',
        `View "${view}" is not available on a project page.`,
        portalHref(project),
        'Return to project',
      );
    }

    if (!view) {
      return { kind: 'workspace', workspace };
    }
    if (view === 'agenda') {
      return { kind: 'workspace-agenda', workspace };
    }
    return invalid(
      'Destination unavailable',
      `View "${view}" is a global portal destination and cannot be scoped to a single workspace.`,
      portalHref(workspace),
      `Back to ${workspace.name}`,
    );
  }

  if (!view) {
    return defaultView === 'agenda' ? { kind: 'agenda' } : { kind: 'home' };
  }
  if (view === 'news') return { kind: 'news' };
  if (view === 'agenda') return { kind: 'agenda' };
  if (view === 'archive') return { kind: 'archive' };
  return invalid(
    'Destination unavailable',
    'Opening Script requires a valid workspace and project identifier.',
  );
}
