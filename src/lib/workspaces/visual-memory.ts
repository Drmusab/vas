import { createContext } from 'svelte';
import type { Writable } from 'svelte/store';
import { flattenNavigation, resolveCanonicalPathname } from '../data/navigation.ts';
import { findProject, findWorkspace, seedCatalog, type CatalogState } from './catalog.ts';
import { evaluateScopedModuleAccess, portalHref, resolvePortalLocation } from './navigation.ts';

const memoryKey = 'vas-workspace-visual-v1';
const localOrigin = 'https://vas.local';
const persistentCatalog = seedCatalog();
const routePaths = new Set(['/calendar']);
for (const item of flattenNavigation()) {
  if (item.kind === 'route' && item.href) {
    routePaths.add(resolveCanonicalPathname(new URL(item.href, localOrigin).pathname));
  }
}

type VisualMemory = ReadonlyMap<string, string>;
export const [getVisualMemory, setVisualMemory] = createContext<Writable<VisualMemory>>();

export function workspaceForAddress(catalog: CatalogState, params: URLSearchParams) {
  const ids = params.getAll('workspace');
  const workspace = ids.length === 1 ? findWorkspace(catalog, ids[0].trim()) : undefined;
  return workspace?.archived ? undefined : workspace;
}

export function resumableHref(
  catalog: CatalogState,
  workspaceId: string,
  href: string,
): string | null {
  if (!href.startsWith('/') || href.startsWith('//') || href.includes('\\')) return null;
  let url: URL;
  try {
    url = new URL(href, localOrigin);
  } catch {
    return null;
  }
  if (url.origin !== localOrigin) return null;

  const pathname = resolveCanonicalPathname(url.pathname);
  const params = url.searchParams;
  if (
    !routePaths.has(pathname) ||
    workspaceForAddress(catalog, params)?.workspaceId !== workspaceId
  ) {
    return null;
  }
  if (['project', 'view', 'revision'].some((key) => params.getAll(key).length > 1)) return null;
  if (params.has('project')) {
    const projectId = params.get('project')!.trim();
    const project = findProject(catalog, { workspaceId, projectId });
    if (!project || project.archived) return null;
  }

  for (const key of new Set(params.keys())) {
    if (!['workspace', 'project', 'view', 'day'].includes(key)) params.delete(key);
  }
  if (pathname === '/home' || pathname === '/calendar') {
    const location = resolvePortalLocation(
      catalog,
      url.search,
      pathname === '/calendar' ? 'agenda' : undefined,
    );
    if (location.kind === 'invalid') return null;
  } else if (evaluateScopedModuleAccess(catalog, pathname, url.search).kind !== 'pass') {
    return null;
  }
  return `${pathname}${url.search}`;
}

export function resumeHref(
  memory: VisualMemory,
  catalog: CatalogState,
  workspaceId: string,
): string {
  const href = memory.get(workspaceId);
  return (href && resumableHref(catalog, workspaceId, href)) || portalHref({ workspaceId });
}

export function loadMemory(): VisualMemory {
  const memory = new Map<string, string>();
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(memoryKey) ?? '{}');
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return memory;
    for (const workspace of persistentCatalog.workspaces) {
      const id = workspace.workspaceId;
      const entry = (stored as Record<string, { lastHref?: unknown } | null>)[id];
      if (typeof entry?.lastHref !== 'string') continue;
      const href = resumableHref(persistentCatalog, id, entry.lastHref);
      if (href) memory.set(id, href);
    }
  } catch {
    // Storage is optional. Navigation still works when it is unavailable.
  }
  return memory;
}

export function rememberHref(
  memory: Writable<VisualMemory>,
  catalog: CatalogState,
  workspaceId: string,
  href: string,
): void {
  const destination = resumableHref(catalog, workspaceId, href);
  if (!destination) return;
  memory.update((entries) => {
    if (entries.get(workspaceId) === destination) return entries;
    // Session-created workspace and project IDs may be reused after a reload.
    if (resumableHref(persistentCatalog, workspaceId, destination)) {
      try {
        const persistent = new Map(loadMemory());
        persistent.set(workspaceId, destination);
        localStorage.setItem(
          memoryKey,
          JSON.stringify(
            Object.fromEntries(Array.from(persistent, ([id, lastHref]) => [id, { lastHref }])),
          ),
        );
      } catch {
        // Keep the current tab's memory even if the browser rejects the write.
      }
    }
    return new Map(entries).set(workspaceId, destination);
  });
}
