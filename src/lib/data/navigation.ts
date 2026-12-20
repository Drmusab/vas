import { aiSystemPages, aiSystemPageForPath } from '../ai-system/navigation.ts';
import { analyzePages, analyzePageForPath } from '../analyze/navigation.ts';
import { channelsPages, channelsPageForPath } from '../channels/navigation.ts';
import { creativeWorkflowPages } from '../creative-workflows/navigation.ts';
import { studioPages, studioPageForPath } from '../studio/navigation.ts';
import { seriesPages, seriesPageForPath } from './series-navigation.ts';
import { storyPages, storyPageForPath } from './story-navigation.ts';
export type { ProjectSeriesContext } from '../series/context.ts';

export type NavigationNodeKind = 'route' | 'group';

export interface NavItem {
  id?: string;
  label: string;
  kind: NavigationNodeKind;
  icon: string;
  href?: string;
  children?: NavItem[];
  defaultExpanded?: boolean;
  searchLabel?: string;
}

export interface NavigationContext {
  workspaceId: string;
  projectId?: string;
  seriesId?: string | null;
  seasonId?: string | null;
  episodeId?: string | null;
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
}

const route = (label: string, href: string, icon = 'file', searchLabel?: string): NavItem => ({
  label,
  kind: 'route',
  icon,
  href,
  ...(searchLabel ? { searchLabel } : {}),
});

const pre = (label: string, slug: string, icon = 'file', searchLabel?: string): NavItem =>
  route(label, `/pre-production/${slug}`, icon, searchLabel);

const group = (
  id: string,
  label: string,
  icon: string,
  children: NavItem[],
  defaultExpanded = false,
): NavItem => ({
  id,
  label,
  kind: 'group',
  icon,
  children,
  ...(defaultExpanded ? { defaultExpanded } : {}),
});

export const navigation: NavItem[] = [
  route('Home', '/home', 'home'),
  group(
    'series',
    'Series Studio',
    'layers',
    seriesPages.map(({ label, icon, href }) => route(label, href, icon)),
  ),
  group(
    'pre',
    'Pre-Production',
    'clapperboard',
    [
      group(
        'ideas',
        'Ideas Lab',
        'bulb',
        [
          route('Board', '/pre-production/ideas?view=board', 'board', 'Ideas board'),
          route('Timeline', '/pre-production/ideas?view=timeline', 'timeline', 'Idea timeline'),
          route('Clusters', '/pre-production/ideas?view=clusters', 'network', 'Idea clusters'),
          route(
            'Mutation Canvas',
            '/pre-production/ideas?view=mutation',
            'sparkles',
            'Mutation Canvas',
          ),
          route('Idea Vault', '/pre-production/ideas?view=vault', 'bookmark', 'Idea vault'),
        ],
        true,
      ),
      group('research', 'Research Lab', 'flask', [
        pre('Research Overview', 'research', 'flask'),
        pre('Discovery Research', 'research/discovery', 'search'),
        pre('Sources & Evidence', 'research/sources-evidence', 'folder'),
        pre('Research Skills', 'research/skills', 'sparkles'),
        pre('Research Runs', 'research/runs', 'workflow'),
        pre('Research Synthesis', 'research/synthesis', 'file'),
        pre('Research Vaults', 'research/vaults', 'bookmark'),
      ]),
      pre('Transcript', 'transcript', 'transcript'),
      group(
        'story',
        'Story Intelligence',
        'workflow',
        storyPages.map(({ label, icon, href }) => route(label, href, icon)),
      ),
      pre('Script', 'script', 'file'),
      pre('Storyboard', 'storyboard', 'board'),
      pre('Shot List', 'shot-list', 'camera'),
      group('production', 'Production Plan', 'clipboard', [
        pre('Blueprint', 'production-plan/blueprint'),
        pre('Runway', 'production-plan/runway'),
        pre('Readiness', 'production-plan/readiness'),
      ]),
      group(
        'creative-workflows',
        'Creative Workflows',
        'workflow',
        creativeWorkflowPages.map(({ label, icon, href, searchLabel }) =>
          route(label, href, icon, searchLabel),
        ),
      ),
    ],
    true,
  ),
  group('media', 'Media', 'image', [
    route('Library', '/library', 'folder'),
    group('media-intelligence', 'Media Intelligence', 'brain', [
      route('Semantic Search', '/media-intelligence/semantic-search', 'search'),
      route('Smart Collections', '/media-intelligence/smart-collections', 'folder'),
    ]),
    route('Templates', '/templates', 'layers'),
  ]),
  group(
    'studio',
    'Studio',
    'film',
    studioPages.map(({ label, icon, href, searchLabel }) => route(label, href, icon, searchLabel)),
  ),
  group(
    'analyze',
    'Analyze',
    'chart',
    analyzePages.map(({ label, icon, href, searchLabel }) => route(label, href, icon, searchLabel)),
  ),
  group(
    'ai-system',
    'AI System',
    'sparkles',
    aiSystemPages.map(({ label, icon, href, searchLabel }) =>
      route(label, href, icon, searchLabel),
    ),
  ),
  route('Calendar', '/calendar', 'calendar'),
  group(
    'channels',
    'Channels',
    'radio',
    channelsPages.map(({ label, icon, href, searchLabel }) =>
      route(label, href, icon, searchLabel),
    ),
  ),
  group('strategy', 'Strategy', 'target', [
    route('Doctrine & Positioning', '/strategy/doctrine-positioning', 'compass'),
    route('Growth & Monetization', '/strategy/growth-monetization', 'chart'),
  ]),
  route('Settings', '/settings', 'settings'),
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

export function isNavItemActive(item: NavItem, pathname: string, view = 'board'): boolean {
  if (item.kind !== 'route' || !item.href) return false;
  const [path, query] = item.href.split('?');
  const canonicalPath = resolveCanonicalPathname(pathname);
  if (path !== canonicalPath) return false;
  if (!query) return true;
  const expectedView = new URLSearchParams(query).get('view');
  return expectedView === (view || 'board');
}

export function isNavBranchActive(item: NavItem, pathname: string, view = 'board'): boolean {
  return (
    isNavItemActive(item, pathname, view) ||
    Boolean(item.children?.some((child) => isNavBranchActive(child, pathname, view)))
  );
}

export function findNavTrail(
  pathname: string,
  view = 'board',
  items: NavItem[] = navigation,
): NavItem[] {
  for (const item of items) {
    if (isNavItemActive(item, pathname, view)) return [item];
    if (item.children) {
      const childTrail = findNavTrail(pathname, view, item.children);
      if (childTrail.length) return [item, ...childTrail];
    }
  }
  return [];
}

export function findNavItemForPath(pathname: string, view = 'board'): NavItem | undefined {
  return findNavTrail(pathname, view).at(-1);
}

export function breadcrumbsForLocation(pathname: string, view = 'board'): BreadcrumbSegment[] {
  const trail = findNavTrail(pathname, view);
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
): CommandDestination[] {
  const out: CommandDestination[] = [];
  for (const item of items) {
    if (item.kind === 'route' && item.href) {
      out.push({
        label: item.searchLabel ?? item.label,
        href: item.href,
        ...(parents.length ? { group: parents.join(' → ') } : {}),
      });
    }
    if (item.children) {
      out.push(...collect(item.children, [...parents, item.label]));
    }
  }
  return out;
})(navigation);
