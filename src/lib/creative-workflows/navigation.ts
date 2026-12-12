export interface CreativeWorkflowPage {
  id: 'library' | 'editor' | 'history';
  label: string;
  searchLabel?: string;
  icon: string;
  href: string;
  description: string;
}

export const CREATIVE_WORKFLOWS_ROOT = '/pre-production/creative-workflows';
export const CREATIVE_WORKFLOWS_DEFAULT_HREF = '/pre-production/creative-workflows/library';

export const creativeWorkflowPages: readonly CreativeWorkflowPage[] = [
  {
    id: 'library',
    label: 'Workflow Library',
    searchLabel: 'Workflow Catalog',
    icon: 'grid',
    href: '/pre-production/creative-workflows/library',
    description: 'Discovery, creation, revisions, reusable workflow recipes, and usage references.',
  },
  {
    id: 'editor',
    label: 'Graph Editor',
    icon: 'workflow',
    href: '/pre-production/creative-workflows/editor',
    description:
      'Visual graph authoring, typed ports, validation, Council proposals, reviews, temporal bindings, and simulated execution preparation.',
  },
  {
    id: 'history',
    label: 'Execution History',
    icon: 'clock',
    href: '/pre-production/creative-workflows/history',
    description:
      'Simulated run history, deterministic event playback, failure diagnosis, artifact results, cancellation states, and replay.',
  },
] as const;

export function creativeWorkflowPageForPath(pathname: string): CreativeWorkflowPage | undefined {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return creativeWorkflowPages.find((page) => page.href === normalized);
}
