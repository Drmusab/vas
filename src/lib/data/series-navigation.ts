/** Navigation ownership only: Series Studio records and stores remain in src/lib/series. */
const seriesDefinitions = [
  { id: 'builder', label: 'Series Builder', icon: 'layers' },
  { id: 'bible', label: 'Series Bible', icon: 'bookmark' },
  { id: 'episodes', label: 'Episode Planner', icon: 'calendar' },
  { id: 'arc-timeline', label: 'Arc Timeline', icon: 'timeline' },
] as const;

export type SeriesViewId = (typeof seriesDefinitions)[number]['id'];

export const seriesPages = seriesDefinitions.map((view) => ({
  ...view,
  href: `/series-studio/${view.id}`,
  legacyPaths: [`/pre-production/series-studio/${view.id}`],
}));

export const SERIES_CANONICAL_ROOT = '/series-studio';
export const SERIES_LEGACY_ROOT = '/pre-production/series-studio';
export const SERIES_DEFAULT_HREF = '/series-studio/builder';

function normalizePathname(pathname: string) {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

export function seriesPageForPath(pathname: string) {
  const path = normalizePathname(pathname);
  if (path === SERIES_CANONICAL_ROOT || path === SERIES_LEGACY_ROOT) {
    return seriesPages[0];
  }
  return seriesPages.find((view) => view.href === path || view.legacyPaths.includes(path));
}

/** Safe during static prerendering, where query strings are not available. */
export function legacySeriesPath(pathname: string) {
  const path = normalizePathname(pathname);
  if (path === SERIES_LEGACY_ROOT) return SERIES_DEFAULT_HREF;
  const view = seriesPages.find((candidate) => candidate.legacyPaths.includes(path));
  return view ? view.href : undefined;
}

/** Fixed, same-origin destinations; preserve the entire deep link without interpreting its state. */
export function legacySeriesDestination(url: Pick<URL, 'pathname' | 'search' | 'hash'>) {
  const path = legacySeriesPath(url.pathname);
  return path ? `${path}${url.search}${url.hash}` : undefined;
}
