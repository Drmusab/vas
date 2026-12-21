import {
  canEdit,
  findProject,
  findWorkspace,
  projectKey,
  type CatalogState,
  type Project,
  type Workspace,
} from '../workspaces/catalog.ts';

export type ResolvedScopedProject =
  | { scoped: false }
  | {
      scoped: true;
      workspace: Workspace;
      project: Project;
      editable: boolean;
      key: string;
    };

/**
 * Resolves an active, non-archived (workspaceId, projectId) scope from URL search params.
 * Returns { scoped: false } when no workspace/project query params are present (standalone demo mode).
 */
export function resolveScopedProjectContext(
  catalog: CatalogState,
  search: string,
): ResolvedScopedProject {
  const params = new URLSearchParams(search);
  const workspaceId = params.get('workspace')?.trim() ?? '';
  const projectId = params.get('project')?.trim() ?? '';
  if (!workspaceId || !projectId) {
    return { scoped: false };
  }
  const workspace = findWorkspace(catalog, workspaceId);
  if (!workspace || workspace.archived) {
    return { scoped: false };
  }
  const project = findProject(catalog, { workspaceId: workspace.workspaceId, projectId });
  if (!project || project.archived) {
    return { scoped: false };
  }
  return {
    scoped: true,
    workspace,
    project,
    editable: canEdit(catalog, project),
    key: projectKey(project),
  };
}

export function scopedModuleHref(
  path: string,
  ref: { workspaceId: string; projectId: string; revision?: number },
): string {
  const params = new URLSearchParams({
    workspace: ref.workspaceId,
    project: ref.projectId,
  });
  if (ref.revision !== undefined) {
    params.set('revision', String(ref.revision));
  }
  return `${path}?${params.toString()}`;
}
