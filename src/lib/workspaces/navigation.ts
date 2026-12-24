import { findNavTrail, resolveCanonicalPathname } from '../data/navigation.ts';
import { legacySeriesPath } from '../data/series-navigation.ts';
import { legacyStoryPath } from '../data/story-navigation.ts';
import { parseScriptSeriesContext } from '../series/context.ts';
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

export type PortalViewParam = 'news' | 'agenda' | 'archive' | 'projects' | 'script';

export type PortalLocation =
  | { kind: 'home' }
  | { kind: 'news' }
  | { kind: 'agenda' }
  | { kind: 'archive' }
  | { kind: 'projects' }
  | { kind: 'workspace'; workspace: Workspace }
  | { kind: 'workspace-projects'; workspace: Workspace }
  | { kind: 'workspace-agenda'; workspace: Workspace }
  | { kind: 'project'; workspace: Workspace; project: Project }
  | { kind: 'script'; workspace: Workspace; project: Project; readOnly: boolean }
  | { kind: 'invalid'; title: string; reason: string; backHref: string; backLabel: string };

export type ScopedModuleAccess =
  | { kind: 'pass' }
  | { kind: 'invalid'; title: string; reason: string; backHref: string; backLabel: string }
  | {
      kind: 'unsupported';
      scope: 'workspace' | 'project';
      workspace: Workspace;
      project?: Project;
      requestedRevision?: number;
      revisionStale?: boolean;
      destinationLabel: string;
      moduleAreaLabel: string;
      standaloneHref: string;
      returnHref: string;
      returnLabel: string;
      scriptHref?: string;
      readOnlyScriptHref?: string;
    };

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
  if (view && !['news', 'agenda', 'archive', 'projects', 'script'].includes(view)) {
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
        return { kind: 'script', workspace, project, readOnly: !canEdit(state, project) };
      }
      return invalid(
        'Destination unavailable',
        `View "${view}" is not available on a project page.`,
        portalHref(project),
        'Return to project',
      );
    }

    if (!view) {
      return defaultView === 'agenda'
        ? { kind: 'workspace-agenda', workspace }
        : { kind: 'workspace', workspace };
    }
    if (view === 'projects') {
      return { kind: 'workspace-projects', workspace };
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
  if (view === 'projects') return { kind: 'projects' };
  return invalid(
    'Destination unavailable',
    'Opening Script requires a valid workspace and project identifier.',
  );
}

function stripScopeQuery(pathname: string, search: string): string {
  const params = new URLSearchParams(search);
  params.delete('workspace');
  params.delete('project');
  params.delete('revision');
  const next = params.toString();
  return next ? `${pathname}?${next}` : pathname;
}

/**
 * Prevents foreign demo fixtures from silently masquerading as live data when a user
 * navigates into a non-portal module with an explicit (workspace, project) scope binding.
 */
export function evaluateScopedModuleAccess(
  state: CatalogState,
  pathname: string,
  search: string,
): ScopedModuleAccess {
  if (pathname === '/home' || pathname === '/calendar') return { kind: 'pass' };
  if (legacySeriesPath(pathname) || legacyStoryPath(pathname)) return { kind: 'pass' };

  const params = new URLSearchParams(search);
  const hasWorkspaceParam = params.has('workspace');
  const hasProjectParam = params.has('project');
  if (!hasWorkspaceParam && !hasProjectParam) return { kind: 'pass' };

  const canonicalPath = resolveCanonicalPathname(pathname);

  // Preserve verified legacy Series -> Script fixture deep-links (e.g. workspace=vas-workspace&project=vsa).
  if (canonicalPath === '/pre-production/script') {
    const parsed = parseScriptSeriesContext(params);
    if (parsed.status === 'valid') return { kind: 'pass' };
  }

  // Preserve legacy standalone Story Intelligence fixture deep-links (e.g. ?project=valley#review, ?project=ct).
  if (
    canonicalPath.startsWith('/pre-production/story/') &&
    !hasWorkspaceParam &&
    !params.has('revision') &&
    ['valley', 'ct', 'vsa', 'ct-long', 'vsa-workshop'].includes(params.get('project')?.trim() ?? '')
  ) {
    return { kind: 'pass' };
  }

  // Preserve verified legacy Strategy V5 -> Analyze read-only sample deep-links
  // (e.g. /analyze/opportunities?growth=...&workspace=ws-ai-learning-demo&channel=CHN-YT-MAIN
  //  and /analyze/learning?playbook=...&workspace=ws-ai-learning-demo&channel=CHN-YT-MAIN).
  if (
    !hasProjectParam &&
    !params.has('revision') &&
    params.get('workspace')?.trim() === 'ws-ai-learning-demo' &&
    Boolean(params.get('channel')?.trim()) &&
    ((canonicalPath === '/analyze/opportunities' && Boolean(params.get('growth')?.trim())) ||
      (canonicalPath === '/analyze/learning' && Boolean(params.get('playbook')?.trim())))
  ) {
    return { kind: 'pass' };
  }

  for (const key of ['workspace', 'project', 'revision'] as const) {
    if (params.getAll(key).length > 1) {
      return {
        kind: 'invalid',
        title: 'Destination unavailable',
        reason: `The address repeats the "${key}" parameter and cannot be resolved safely.`,
        backHref: '/home',
        backLabel: 'Return to Home',
      };
    }
  }

  const workspaceId = params.get('workspace')?.trim() ?? '';
  const projectId = params.get('project')?.trim() ?? '';
  const hasRevisionParam = params.has('revision');
  const rawRevision = params.get('revision')?.trim() ?? '';
  let requestedRevision: number | undefined;
  if (hasRevisionParam) {
    if (!/^[1-9]\d*$/.test(rawRevision)) {
      return {
        kind: 'invalid',
        title: 'Invalid project revision',
        reason: `The revision parameter "${rawRevision || '(empty)'}" must be a positive integer.`,
        backHref:
          workspaceId && projectId
            ? portalHref({ workspaceId, projectId })
            : workspaceId
              ? portalHref({ workspaceId })
              : '/home',
        backLabel: workspaceId && projectId ? 'Return to Project Overview' : 'Return to Home',
      };
    }
    requestedRevision = Number(rawRevision);
  }

  if (hasWorkspaceParam && !workspaceId) {
    return {
      kind: 'invalid',
      title: 'Workspace unavailable',
      reason: 'The workspace identifier in this URL is empty.',
      backHref: '/home',
      backLabel: 'Return to Home',
    };
  }
  if (hasProjectParam && !projectId) {
    return {
      kind: 'invalid',
      title: 'Project unavailable',
      reason: 'The project identifier in this URL is empty.',
      backHref: workspaceId ? portalHref({ workspaceId }) : '/home',
      backLabel: workspaceId ? 'Return to workspace' : 'Return to Home',
    };
  }
  if (projectId && !workspaceId) {
    return {
      kind: 'invalid',
      title: 'Destination unavailable',
      reason: 'A project-scoped URL must include its owning workspace identifier.',
      backHref: '/home',
      backLabel: 'Return to Home',
    };
  }

  const workspace = findWorkspace(state, workspaceId);
  if (!workspace) {
    return {
      kind: 'invalid',
      title: 'Workspace unavailable',
      reason: `Workspace "${workspaceId}" does not exist in this session. New workspaces stay in memory for the current session only.`,
      backHref: '/home',
      backLabel: 'Return to Home',
    };
  }
  if (workspace.archived) {
    return {
      kind: 'invalid',
      title: 'Workspace archived',
      reason: `Workspace "${workspace.name}" is archived. Restore it from Archive before opening scoped tools.`,
      backHref: portalHref(undefined, 'archive'),
      backLabel: 'Open Archive',
    };
  }

  // Series Studio natively supports any active session workspace (built-in fixtures or empty session-only workspaces).
  if (canonicalPath.startsWith('/series-studio/') && !projectId) {
    return { kind: 'pass' };
  }

  // Ideas Lab natively supports active session workspaces (and optional same-workspace project context).
  if (canonicalPath === '/pre-production/ideas') {
    if (!projectId) {
      return { kind: 'pass' };
    }
    const ideasProject = findProject(state, { workspaceId: workspace.workspaceId, projectId });
    if (!ideasProject) {
      return {
        kind: 'invalid',
        title: 'Project unavailable',
        reason: `Project "${projectId}" does not belong to workspace "${workspace.name}" in this session.`,
        backHref: portalHref(workspace),
        backLabel: `Back to ${workspace.name}`,
      };
    }
    if (ideasProject.archived) {
      return {
        kind: 'invalid',
        title: 'Project archived',
        reason: `Project "${ideasProject.title}" is archived. Restore it from Archive before opening Ideas Lab.`,
        backHref: portalHref(undefined, 'archive'),
        backLabel: 'Open Archive',
      };
    }
    return { kind: 'pass' };
  }

  // Research Lab natively supports active session workspaces and scoped portal projects.
  if (
    canonicalPath === '/pre-production/research' ||
    canonicalPath.startsWith('/pre-production/research/')
  ) {
    if (!projectId) {
      return { kind: 'pass' };
    }
    const researchProject = findProject(state, { workspaceId: workspace.workspaceId, projectId });
    if (!researchProject) {
      return {
        kind: 'invalid',
        title: 'Project unavailable',
        reason: `Project "${projectId}" does not belong to workspace "${workspace.name}" in this session.`,
        backHref: portalHref(workspace),
        backLabel: `Back to ${workspace.name}`,
      };
    }
    if (researchProject.archived) {
      return {
        kind: 'invalid',
        title: 'Project archived',
        reason: `Project "${researchProject.title}" is archived. Restore it from Archive before opening Research Lab.`,
        backHref: portalHref(undefined, 'archive'),
        backLabel: 'Open Archive',
      };
    }
    return { kind: 'pass' };
  }

  // Media Library, Media Intelligence, Templates (Slice 5), Channels (Slice 6A),
  // Analytics & Strategy (Slice 6B), and AI System (Slice 6C) natively support active
  // session workspaces (and optional same-workspace project context).
  if (
    canonicalPath === '/library' ||
    canonicalPath === '/media-intelligence/semantic-search' ||
    canonicalPath === '/media-intelligence/smart-collections' ||
    canonicalPath === '/templates' ||
    canonicalPath === '/channels' ||
    canonicalPath.startsWith('/channels/') ||
    canonicalPath === '/analyze' ||
    canonicalPath.startsWith('/analyze/') ||
    canonicalPath === '/strategy' ||
    canonicalPath.startsWith('/strategy/') ||
    canonicalPath === '/ai-system' ||
    canonicalPath.startsWith('/ai-system/')
  ) {
    if (!projectId) {
      return { kind: 'pass' };
    }
    const mediaProject = findProject(state, { workspaceId: workspace.workspaceId, projectId });
    if (!mediaProject) {
      return {
        kind: 'invalid',
        title: 'Project unavailable',
        reason: `Project "${projectId}" does not belong to workspace "${workspace.name}" in this session.`,
        backHref: portalHref(workspace),
        backLabel: `Back to ${workspace.name}`,
      };
    }
    if (mediaProject.archived) {
      return {
        kind: 'invalid',
        title: 'Project archived',
        reason: `Project "${mediaProject.title}" is archived. Restore it from Archive before opening this media workbench.`,
        backHref: portalHref(undefined, 'archive'),
        backLabel: 'Open Archive',
      };
    }
    return { kind: 'pass' };
  }

  // Transcript, Story Intelligence (Slice 3), Pre-Production to Readiness (Slice 4),
  // Creative Workflows and Studio Hub (Slice 5) natively support active scoped portal projects.
  if (
    canonicalPath === '/pre-production/transcript' ||
    canonicalPath.startsWith('/pre-production/story/') ||
    canonicalPath === '/pre-production/storyboard' ||
    canonicalPath === '/pre-production/shot-list' ||
    canonicalPath === '/pre-production/production-plan/blueprint' ||
    canonicalPath === '/pre-production/production-plan/runway' ||
    canonicalPath === '/pre-production/production-plan/readiness' ||
    canonicalPath.startsWith('/pre-production/creative-workflows/') ||
    canonicalPath.startsWith('/studio/')
  ) {
    if (projectId) {
      const scopedProject = findProject(state, { workspaceId: workspace.workspaceId, projectId });
      if (!scopedProject) {
        return {
          kind: 'invalid',
          title: 'Project unavailable',
          reason: `Project "${projectId}" does not belong to workspace "${workspace.name}" in this session.`,
          backHref: portalHref(workspace),
          backLabel: `Back to ${workspace.name}`,
        };
      }
      if (scopedProject.archived) {
        return {
          kind: 'invalid',
          title: 'Project archived',
          reason: `Project "${scopedProject.title}" is archived. Restore it from Archive before opening this production module.`,
          backHref: portalHref(undefined, 'archive'),
          backLabel: 'Open Archive',
        };
      }
      return { kind: 'pass' };
    }
  }

  const activeView = params.get('view') ?? 'board';
  const trail = findNavTrail(canonicalPath, activeView);
  const destinationLabel = trail.at(-1)?.label ?? 'Module view';
  const moduleAreaLabel = trail[0]?.label ?? 'Workspace module';
  const standaloneHref = stripScopeQuery(canonicalPath, search);

  if (projectId) {
    const project = findProject(state, { workspaceId: workspace.workspaceId, projectId });
    if (!project) {
      return {
        kind: 'invalid',
        title: 'Project unavailable',
        reason: `Project "${projectId}" does not belong to workspace "${workspace.name}" in this session.`,
        backHref: portalHref(workspace),
        backLabel: `Back to ${workspace.name}`,
      };
    }
    if (project.archived) {
      return {
        kind: 'invalid',
        title: 'Project archived',
        reason: `Project "${project.title}" is archived. Restore it from Archive before opening scoped tools.`,
        backHref: portalHref(undefined, 'archive'),
        backLabel: 'Open Archive',
      };
    }
    const editable = canEdit(state, project);
    return {
      kind: 'unsupported',
      scope: 'project',
      workspace,
      project,
      ...(requestedRevision !== undefined
        ? { requestedRevision, revisionStale: requestedRevision !== project.revision }
        : {}),
      destinationLabel,
      moduleAreaLabel,
      standaloneHref,
      returnHref: portalHref(project),
      returnLabel: 'Return to Project Overview',
      ...(editable
        ? { scriptHref: portalHref(project, 'script') }
        : { readOnlyScriptHref: portalHref(project, 'script') }),
    };
  }

  return {
    kind: 'unsupported',
    scope: 'workspace',
    workspace,
    destinationLabel,
    moduleAreaLabel,
    standaloneHref,
    returnHref: portalHref(workspace),
    returnLabel: `Return to ${workspace.name}`,
  };
}
