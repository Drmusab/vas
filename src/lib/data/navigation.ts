import { aiSystemPages, aiSystemPageForPath } from '../ai-system/navigation.ts';
import { analyzePages, analyzePageForPath } from '../analyze/navigation.ts';
import { channelsPages, channelsPageForPath } from '../channels/navigation.ts';
import { creativeWorkflowPages } from '../creative-workflows/navigation.ts';
import { studioPages, studioPageForPath } from '../studio/navigation.ts';
import { seriesPages, seriesPageForPath } from './series-navigation.ts';
import { storyPages, storyPageForPath } from './story-navigation.ts';
export type { ProjectSeriesContext } from '../series/context.ts';

export type NavigationNodeKind = 'route' | 'group';
export type NavScope = 'global' | 'workspace' | 'project';

export const navScopes: readonly NavScope[] = ['global', 'workspace', 'project'] as const;

export interface NavItem {
  id?: string;
  label: string;
  kind: NavigationNodeKind;
  icon: string;
  href?: string;
  children?: NavItem[];
  defaultExpanded?: boolean;
  searchLabel?: string;
  scope?: NavScope;
  scopes?: readonly NavScope[];
  aliases?: readonly string[];
}

export interface BreadcrumbSegment {
  label: string;
  href?: string;
  current: boolean;
}

export interface CommandDestination {
  label: string;
  href: string;
  group?: string;
  scope?: NavScope;
  aliases?: readonly string[];
}

export interface ScopeWorkspaceOption {
  workspaceId: string;
  name: string;
  archived?: boolean;
}

export interface ScopeNavigationOptions {
  workspaceHref?: (workspaceId: string) => string;
  workspaces?: readonly ScopeWorkspaceOption[];
  archivedCount?: number;
  activeWorkspaceId?: string;
  activeProjectId?: string;
  activeProjectRevision?: number;
  currentPathname?: string;
}

interface RouteOptions {
  searchLabel?: string;
  scope?: NavScope;
  scopes?: readonly NavScope[];
  aliases?: readonly string[];
}

interface GroupOptions {
  defaultExpanded?: boolean;
  scope?: NavScope;
  scopes?: readonly NavScope[];
  aliases?: readonly string[];
}

const route = (
  label: string,
  href: string,
  icon = 'file',
  options?: string | RouteOptions,
): NavItem => {
  const opts: RouteOptions =
    typeof options === 'string' ? { searchLabel: options } : (options ?? {});
  return {
    label,
    kind: 'route',
    icon,
    href,
    ...(opts.searchLabel ? { searchLabel: opts.searchLabel } : {}),
    ...(opts.scope ? { scope: opts.scope } : {}),
    ...(opts.scopes ? { scopes: opts.scopes } : {}),
    ...(opts.aliases?.length ? { aliases: opts.aliases } : {}),
  };
};

const pre = (
  label: string,
  slug: string,
  icon = 'file',
  options?: string | RouteOptions,
): NavItem => route(label, `/pre-production/${slug}`, icon, options);

const group = (
  id: string,
  label: string,
  icon: string,
  children: NavItem[],
  options?: boolean | GroupOptions,
): NavItem => {
  const opts: GroupOptions =
    typeof options === 'boolean' ? { defaultExpanded: options } : (options ?? {});
  return {
    id,
    label,
    kind: 'group',
    icon,
    children,
    ...(opts.defaultExpanded ? { defaultExpanded: true } : {}),
    ...(opts.scope ? { scope: opts.scope } : {}),
    ...(opts.scopes ? { scopes: opts.scopes } : {}),
    ...(opts.aliases?.length ? { aliases: opts.aliases } : {}),
  };
};

export const navigation: NavItem[] = [
  route('Home', '/home', 'home', {
    scope: 'global',
    aliases: ['Workspaces', 'Portal', 'Home Portal'],
  }),
  group(
    'ideas',
    'Ideas Lab',
    'bulb',
    [
      route('Board', '/pre-production/ideas?view=board', 'board', {
        searchLabel: 'Ideas board',
        scope: 'workspace',
        aliases: ['Ideas', 'Ideation'],
      }),
      route('Timeline', '/pre-production/ideas?view=timeline', 'timeline', {
        searchLabel: 'Idea timeline',
        scope: 'workspace',
      }),
      route('Clusters', '/pre-production/ideas?view=clusters', 'network', {
        searchLabel: 'Idea clusters',
        scope: 'workspace',
      }),
      route('Mutation Canvas', '/pre-production/ideas?view=mutation', 'sparkles', {
        searchLabel: 'Mutation Canvas',
        scope: 'workspace',
      }),
      route('Idea Vault', '/pre-production/ideas?view=vault', 'bookmark', {
        searchLabel: 'Idea vault',
        scope: 'workspace',
      }),
    ],
    {
      defaultExpanded: true,
      scope: 'workspace',
      aliases: ['Ideas', 'Ideation'],
    },
  ),
  group(
    'series',
    'Series Studio',
    'layers',
    seriesPages.map(({ label, icon, href }) => route(label, href, icon, { scope: 'workspace' })),
    { scope: 'workspace', aliases: ['Series'] },
  ),
  group(
    'pre',
    'Pre-Production',
    'clapperboard',
    [
      group(
        'research',
        'Research Lab',
        'flask',
        [
          pre('Research Overview', 'research', 'flask', { scope: 'project' }),
          pre('Discovery Research', 'research/discovery', 'search', { scope: 'project' }),
          pre('Sources & Evidence', 'research/sources-evidence', 'folder', { scope: 'project' }),
          pre('Research Skills', 'research/skills', 'sparkles', { scope: 'project' }),
          pre('Research Runs', 'research/runs', 'workflow', { scope: 'project' }),
          pre('Research Synthesis', 'research/synthesis', 'file', { scope: 'project' }),
          pre('Research Vaults', 'research/vaults', 'bookmark', { scope: 'project' }),
        ],
        { scope: 'project', aliases: ['Research'] },
      ),
      pre('Transcript', 'transcript', 'transcript', { scope: 'project' }),
      group(
        'story',
        'Story Intelligence',
        'workflow',
        storyPages.map(({ label, icon, href }) => route(label, href, icon, { scope: 'project' })),
        { scope: 'project', aliases: ['Story'] },
      ),
      pre('Script', 'script', 'file', { scope: 'project' }),
      pre('Storyboard', 'storyboard', 'board', { scope: 'project' }),
      pre('Shot List', 'shot-list', 'camera', { scope: 'project' }),
      group(
        'production',
        'Production Plan',
        'clipboard',
        [
          pre('Blueprint', 'production-plan/blueprint', 'file', { scope: 'project' }),
          pre('Runway', 'production-plan/runway', 'file', { scope: 'project' }),
          pre('Readiness', 'production-plan/readiness', 'file', { scope: 'project' }),
        ],
        { scope: 'project' },
      ),
      group(
        'creative-workflows',
        'Creative Workflows',
        'workflow',
        creativeWorkflowPages.map(({ label, icon, href, searchLabel }) =>
          route(label, href, icon, { searchLabel, scope: 'project' }),
        ),
        { scope: 'project', scopes: ['project', 'workspace'], aliases: ['Workflows'] },
      ),
    ],
    { defaultExpanded: true, scope: 'project' },
  ),
  group(
    'media',
    'Media',
    'image',
    [
      route('Library', '/library', 'folder', { scope: 'workspace' }),
      group(
        'media-intelligence',
        'Media Intelligence',
        'brain',
        [
          route('Semantic Search', '/media-intelligence/semantic-search', 'search', {
            scope: 'workspace',
          }),
          route('Smart Collections', '/media-intelligence/smart-collections', 'folder', {
            scope: 'workspace',
          }),
        ],
        { scope: 'workspace' },
      ),
      route('Templates', '/templates', 'layers', { scope: 'workspace' }),
    ],
    { scope: 'workspace' },
  ),
  group(
    'studio',
    'Studio Hub',
    'film',
    studioPages.map(({ label, icon, href, searchLabel, aliases }) =>
      route(label, href, icon, { searchLabel, scope: 'project', aliases }),
    ),
    { scope: 'project', aliases: ['Studio', 'Execution Hub'] },
  ),
  group(
    'analyze',
    'Analytics',
    'chart',
    analyzePages.map(({ label, icon, href, searchLabel, aliases }) =>
      route(label, href, icon, { searchLabel, scope: 'workspace', aliases }),
    ),
    { scope: 'workspace', scopes: ['workspace', 'project'], aliases: ['Analyze', 'Performance'] },
  ),
  group(
    'ai-system',
    'AI System',
    'sparkles',
    aiSystemPages.map(({ label, icon, href, searchLabel }) =>
      route(label, href, icon, { searchLabel, scope: 'global' }),
    ),
    { scope: 'global', scopes: ['global', 'workspace'] },
  ),
  route('Calendar', '/calendar', 'calendar', {
    scope: 'global',
    scopes: ['global', 'workspace'],
    aliases: ['Agenda', 'Schedule'],
  }),
  group(
    'channels',
    'Channels',
    'radio',
    channelsPages.map(({ label, icon, href, searchLabel }) =>
      route(label, href, icon, { searchLabel, scope: 'workspace' }),
    ),
    {
      scope: 'workspace',
      scopes: ['workspace', 'project'],
      aliases: ['Publishing', 'Distribution'],
    },
  ),
  group(
    'strategy',
    'Strategy',
    'target',
    [
      route('Doctrine & Positioning', '/strategy/doctrine-positioning', 'compass', {
        scope: 'workspace',
      }),
      route('Growth & Monetization', '/strategy/growth-monetization', 'chart', {
        scope: 'workspace',
      }),
    ],
    { scope: 'workspace' },
  ),
  route('Settings', '/settings', 'settings', {
    scope: 'global',
    scopes: ['global', 'workspace'],
  }),
];

export function flattenNavigation(items: NavItem[] = navigation): NavItem[] {
  return items.flatMap((item) => [item, ...flattenNavigation(item.children ?? [])]);
}

export function defaultExpandedGroups(items: NavItem[] = navigation): Record<string, boolean> {
  const state: Record<string, boolean> = {};
  for (const item of flattenNavigation(items)) {
    if (item.kind === 'group' && item.id && item.defaultExpanded) {
      state[item.id] = true;
    }
  }
  return state;
}

export function resolveCanonicalPathname(pathname: string): string {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (normalized === '/pre-production/research/news-desk') {
    return '/pre-production/research/discovery';
  }
  if (normalized === '/strategy') return '/strategy/doctrine-positioning';
  const story = storyPageForPath(normalized);
  if (story) return story.href;
  const series = seriesPageForPath(normalized);
  if (series) return series.href;
  const studio = studioPageForPath(normalized);
  if (studio) return studio.href;
  const analyze = analyzePageForPath(normalized);
  if (analyze) return analyze.href;
  const aiSystem = aiSystemPageForPath(normalized);
  if (aiSystem) return aiSystem.href;
  const channels = channelsPageForPath(normalized);
  if (channels) return channels.href;
  return normalized;
}

export function detectRouteScope(pathname: string, search = ''): NavScope {
  const normalized = resolveCanonicalPathname(pathname);
  const params = new URLSearchParams(search);
  const hasWorkspace = Boolean(params.get('workspace')?.trim());
  const hasProject = Boolean(params.get('project')?.trim());

  if (normalized === '/home') {
    if (hasWorkspace && hasProject) return 'project';
    if (hasWorkspace) return 'workspace';
    return 'global';
  }
  if (normalized === '/calendar' && hasWorkspace) {
    return hasProject ? 'project' : 'workspace';
  }
  if (
    normalized === '/calendar' ||
    normalized === '/settings' ||
    normalized === '/ai-system' ||
    normalized.startsWith('/ai-system/')
  ) {
    return 'global';
  }
  if (
    normalized === '/pre-production/ideas' ||
    normalized === '/library' ||
    normalized === '/templates' ||
    normalized.startsWith('/media-intelligence/') ||
    normalized.startsWith('/series-studio/') ||
    normalized.startsWith('/pre-production/series-studio') ||
    normalized.startsWith('/strategy/')
  ) {
    return 'workspace';
  }
  if (normalized.startsWith('/channels/') || normalized.startsWith('/analyze/')) {
    return hasWorkspace && hasProject ? 'project' : 'workspace';
  }
  if (normalized.startsWith('/pre-production/') || normalized.startsWith('/studio/')) {
    return 'project';
  }
  return 'global';
}

export function appendScopeQuery(
  href: string,
  scopeRef?: { workspaceId?: string; projectId?: string; revision?: number | string },
): string {
  const workspaceId = scopeRef?.workspaceId?.trim();
  const projectId = scopeRef?.projectId?.trim();
  const revision =
    scopeRef?.revision !== undefined && scopeRef?.revision !== null
      ? String(scopeRef.revision).trim()
      : '';
  if (!workspaceId && !projectId) return href;
  const [base, hash = ''] = href.split('#');
  const [path, query = ''] = base.split('?');
  const params = new URLSearchParams(query);
  if (workspaceId && !params.has('workspace')) {
    params.set('workspace', workspaceId);
  }
  if (projectId && workspaceId && !params.has('project')) {
    params.set('project', projectId);
  }
  if (revision && projectId && workspaceId && !params.has('revision')) {
    params.set('revision', revision);
  }
  const nextQuery = params.toString();
  return `${path}${nextQuery ? `?${nextQuery}` : ''}${hash ? `#${hash}` : ''}`;
}

function cloneWithScope(
  item: NavItem,
  scopeRef?: { workspaceId?: string; projectId?: string; revision?: number | string },
  rewriteHref?: (item: NavItem, href: string) => string,
): NavItem {
  const nextHref = item.href
    ? rewriteHref
      ? rewriteHref(item, item.href)
      : appendScopeQuery(item.href, scopeRef)
    : undefined;
  return {
    ...item,
    ...(nextHref ? { href: nextHref } : {}),
    ...(item.children
      ? { children: item.children.map((child) => cloneWithScope(child, scopeRef, rewriteHref)) }
      : {}),
  };
}

function canonicalGroup(id: string): NavItem {
  const found = navigation.find((item) => item.id === id);
  if (!found) throw new Error(`Missing canonical navigation group: ${id}`);
  return found;
}

export function navigationForScope(
  scope: NavScope,
  options: ScopeNavigationOptions = {},
): NavItem[] {
  const activeWorkspaceId = options.activeWorkspaceId?.trim() || undefined;
  const activeProjectId = activeWorkspaceId
    ? options.activeProjectId?.trim() || undefined
    : undefined;
  const currentPathname = options.currentPathname
    ? resolveCanonicalPathname(options.currentPathname)
    : '';

  if (scope === 'global') {
    const activeWorkspaces = (options.workspaces ?? []).filter((ws) => !ws.archived);
    const archivedLabel =
      options.archivedCount && options.archivedCount > 0
        ? `Archive (${options.archivedCount})`
        : 'Archive';
    return [
      route('Home', '/home', 'home', {
        scope: 'global',
        aliases: ['Portal', 'Workspaces'],
      }),
      group(
        'workspaces',
        'Workspaces',
        'folder',
        [
          ...activeWorkspaces.map((ws) =>
            route(
              ws.name,
              options.workspaceHref?.(ws.workspaceId) ??
                `/home?workspace=${encodeURIComponent(ws.workspaceId)}`,
              'folder',
              {
                scope: 'workspace',
              },
            ),
          ),
          route(archivedLabel, '/home?view=archive', 'bookmark', {
            scope: 'global',
            aliases: ['Archived workspaces', 'Archive'],
          }),
          route('New workspace', '/home?new=workspace', 'plus', {
            scope: 'global',
          }),
        ],
        { defaultExpanded: true, scope: 'global' },
      ),
      route('News', '/home?view=news', 'web', { scope: 'global' }),
      route('Calendar', '/calendar', 'calendar', { scope: 'global' }),
      cloneWithScope(canonicalGroup('ai-system')),
      route('Settings', '/settings', 'settings', { scope: 'global' }),
    ];
  }

  if (scope === 'workspace') {
    const wsRef = activeWorkspaceId ? { workspaceId: activeWorkspaceId } : undefined;
    const overviewHref = activeWorkspaceId
      ? `/home?workspace=${encodeURIComponent(activeWorkspaceId)}`
      : '/home';
    const projectsHref = activeWorkspaceId
      ? `/home?workspace=${encodeURIComponent(activeWorkspaceId)}&view=projects`
      : '/home?view=projects';
    const calendarHref = activeWorkspaceId
      ? `/home?workspace=${encodeURIComponent(activeWorkspaceId)}&view=agenda`
      : '/calendar';
    return [
      route('Overview', overviewHref, 'home', { scope: 'workspace' }),
      route('Projects', projectsHref, 'grid', { scope: 'workspace' }),
      cloneWithScope(canonicalGroup('ideas'), wsRef),
      cloneWithScope(canonicalGroup('series'), wsRef),
      cloneWithScope(canonicalGroup('media'), wsRef),
      route('Calendar', calendarHref, 'calendar', { scope: 'workspace' }),
      cloneWithScope(canonicalGroup('channels'), wsRef),
      cloneWithScope(canonicalGroup('analyze'), wsRef),
      cloneWithScope(canonicalGroup('strategy'), wsRef),
      cloneWithScope(canonicalGroup('ai-system')),
      route('Settings', '/settings', 'settings', { scope: 'workspace' }),
    ];
  }

  const projectRef =
    activeWorkspaceId && activeProjectId
      ? {
          workspaceId: activeWorkspaceId,
          projectId: activeProjectId,
          ...(options.activeProjectRevision !== undefined
            ? { revision: options.activeProjectRevision }
            : {}),
        }
      : undefined;
  const projectOverviewHref = projectRef
    ? `/home?workspace=${encodeURIComponent(projectRef.workspaceId)}&project=${encodeURIComponent(projectRef.projectId)}`
    : activeWorkspaceId
      ? `/home?workspace=${encodeURIComponent(activeWorkspaceId)}`
      : '/home';
  const scriptPortalHref = projectRef
    ? `/home?workspace=${encodeURIComponent(projectRef.workspaceId)}&project=${encodeURIComponent(projectRef.projectId)}&view=script`
    : undefined;

  const preProduction = cloneWithScope(canonicalGroup('pre'), projectRef, (_item, href) => {
    if (href === '/pre-production/script' && scriptPortalHref) {
      return scriptPortalHref;
    }
    return appendScopeQuery(href, projectRef);
  });

  const studioBase = cloneWithScope(canonicalGroup('studio'), projectRef);
  const studioHub: NavItem = {
    ...studioBase,
    children: [
      ...(studioBase.children ?? []),
      route(
        'Creative Workflows',
        appendScopeQuery('/pre-production/creative-workflows/library', projectRef),
        'workflow',
        { scope: 'project' },
      ),
    ],
  };

  const includeSeparateReviewShortcut =
    Boolean(projectRef) || !currentPathname.startsWith('/studio/');

  return [
    route('Project Overview', projectOverviewHref, 'home', { scope: 'project' }),
    preProduction,
    studioHub,
    ...(includeSeparateReviewShortcut
      ? [
          route('Review', appendScopeQuery('/studio/review-compare', projectRef), 'clipboard', {
            scope: 'project',
            aliases: ['Review & Compare', 'Studio Review'],
          }),
        ]
      : []),
    route('Publishing', appendScopeQuery('/channels/publishing', projectRef), 'radio', {
      scope: 'project',
      aliases: ['Channels Publishing', 'Release'],
    }),
    route('Performance', appendScopeQuery('/analyze/overview', projectRef), 'chart', {
      scope: 'project',
      aliases: ['Analytics', 'Analyze'],
    }),
  ];
}

export function isNavItemActive(
  item: NavItem,
  pathname: string,
  view = 'board',
  search = '',
): boolean {
  if (item.kind !== 'route' || !item.href) return false;
  const [path, query] = item.href.split('?');
  const canonicalPath = resolveCanonicalPathname(pathname);
  const currentParams = new URLSearchParams(search);
  const currentView = currentParams.get('view') ?? '';
  const currentWorkspace = currentParams.get('workspace') ?? '';
  const currentProject = currentParams.get('project') ?? '';
  const currentNew = currentParams.get('new') ?? '';

  if (path === '/calendar') {
    if (canonicalPath === '/calendar') return !currentWorkspace;
    return canonicalPath === '/home' && currentView === 'agenda' && !currentWorkspace;
  }

  if (path === '/home') {
    const itemParams = new URLSearchParams(query ?? '');
    const itemView = itemParams.get('view') ?? '';
    const itemWorkspace = itemParams.get('workspace') ?? '';
    const itemProject = itemParams.get('project') ?? '';
    const itemNew = itemParams.get('new') ?? '';
    if (canonicalPath === '/calendar') {
      return (
        itemView === 'agenda' &&
        itemWorkspace === currentWorkspace &&
        !itemProject &&
        !currentProject
      );
    }
    if (canonicalPath !== '/home') return false;
    return (
      itemView === currentView &&
      itemWorkspace === currentWorkspace &&
      itemProject === currentProject &&
      itemNew === currentNew
    );
  }

  if (path !== canonicalPath) return false;
  if (!query) return true;
  const itemParams = new URLSearchParams(query);
  const expectedView = itemParams.get('view');
  if (!expectedView) return true;
  return expectedView === (view || 'board');
}

export function isNavBranchActive(
  item: NavItem,
  pathname: string,
  view = 'board',
  search = '',
): boolean {
  return (
    isNavItemActive(item, pathname, view, search) ||
    Boolean(item.children?.some((child) => isNavBranchActive(child, pathname, view, search)))
  );
}

export function findNavTrail(
  pathname: string,
  view = 'board',
  items: NavItem[] = navigation,
  search = '',
): NavItem[] {
  for (const item of items) {
    if (isNavItemActive(item, pathname, view, search)) return [item];
    if (item.children) {
      const childTrail = findNavTrail(pathname, view, item.children, search);
      if (childTrail.length) return [item, ...childTrail];
    }
  }
  return [];
}

export function findNavItemForPath(
  pathname: string,
  view = 'board',
  search = '',
): NavItem | undefined {
  return findNavTrail(pathname, view, navigation, search).at(-1);
}

export function breadcrumbsForLocation(
  pathname: string,
  view = 'board',
  search = '',
): BreadcrumbSegment[] {
  const trail = findNavTrail(pathname, view, navigation, search);
  if (trail.length) {
    return [
      { label: 'Workspace', current: false },
      ...trail.map((item, index) => ({
        label: item.label,
        href: item.href,
        current: index === trail.length - 1,
      })),
    ];
  }
  const fallback =
    pathname
      .split('/')
      .filter(Boolean)
      .at(-1)
      ?.split('-')
      .map((part) => part[0].toUpperCase() + part.slice(1))
      .join(' ') || 'Workspace';
  return [
    { label: 'Workspace', current: false },
    { label: fallback, current: true },
  ];
}

export const commandPaletteLinks: CommandDestination[] = (function collect(
  items: NavItem[],
  parents: string[] = [],
  inheritedAliases: string[] = [],
  inheritedScope?: NavScope,
): CommandDestination[] {
  const out: CommandDestination[] = [];
  for (const item of items) {
    const scope = item.scope ?? inheritedScope;
    const aliases = Array.from(new Set([...inheritedAliases, ...(item.aliases ?? [])]));
    if (item.kind === 'route' && item.href) {
      out.push({
        label: item.searchLabel ?? item.label,
        href: item.href,
        ...(parents.length ? { group: parents.join(' → ') } : {}),
        ...(scope ? { scope } : {}),
        ...(aliases.length ? { aliases } : {}),
      });
    }
    if (item.children) {
      out.push(...collect(item.children, [...parents, item.label], aliases, scope));
    }
  }
  return out;
})(navigation);

export function searchCommandDestinations(
  query: string,
  destinations: readonly CommandDestination[] = commandPaletteLinks,
): CommandDestination[] {
  const term = query.trim().toLowerCase();
  if (!term) return [...destinations];
  return destinations.filter((link) => {
    const haystack = [link.label, link.group ?? '', ...(link.aliases ?? [])]
      .join(' ')
      .toLowerCase();
    return haystack.includes(term);
  });
}
