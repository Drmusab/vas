/** Navigation ownership only: source records and feature stores remain in their existing modules. */
export const storyPages = [
  { id: 'narrative-structure', label: 'Narrative Structure', icon: 'workflow' },
  { id: 'key-moments', label: 'Key Moments', icon: 'scan' },
  { id: 'scenes-topics', label: 'Scenes & Topics', icon: 'layers' },
  { id: 'teaching-flow', label: 'Teaching Flow', icon: 'network' },
  { id: 'story-diagnostics', label: 'Story Diagnostics', icon: 'shield' },
  { id: 'compare-versions', label: 'Compare Versions', icon: 'layers' },
].map((view) => ({
  ...view,
  href: `/pre-production/story/${view.id}`,
  legacyPaths: [
    `/media-intelligence/story/${view.id}`,
    ...(['narrative-structure', 'key-moments', 'scenes-topics'].includes(view.id)
      ? [`/pre-production/${view.id}`]
      : []),
  ],
}));

export function storyPageForPath(pathname: string) {
  const path = pathname.replace(/\/+$/, '');
  return storyPages.find((view) => view.href === path || view.legacyPaths.includes(path));
}

/** Safe during static prerendering, where query strings are not available. */
export function legacyStoryPath(pathname: string) {
  const path = pathname.replace(/\/+$/, '');
  const view = storyPageForPath(path);
  return view && view.href !== path ? view.href : undefined;
}

/** Fixed, same-origin destinations; preserve the entire deep link without interpreting its state. */
export function legacyStoryDestination(url: Pick<URL, 'pathname' | 'search' | 'hash'>) {
  const path = legacyStoryPath(url.pathname);
  return path ? `${path}${url.search}${url.hash}` : undefined;
}
