import type { ResearchView } from './models';
export const researchViews: { id: ResearchView; label: string; path: string; icon: string }[] = [
  { id: 'overview', label: 'Research Overview', path: '/pre-production/research', icon: 'home' },
  {
    id: 'discovery',
    label: 'Discovery Research',
    path: '/pre-production/research/discovery',
    icon: 'search',
  },
  {
    id: 'evidence',
    label: 'Sources & Evidence',
    path: '/pre-production/research/sources-evidence',
    icon: 'layers',
  },
  {
    id: 'skills',
    label: 'Research Skills',
    path: '/pre-production/research/skills',
    icon: 'sparkles',
  },
  { id: 'runs', label: 'Research Runs', path: '/pre-production/research/runs', icon: 'workflow' },
  {
    id: 'synthesis',
    label: 'Research Synthesis',
    path: '/pre-production/research/synthesis',
    icon: 'brain',
  },
  {
    id: 'vaults',
    label: 'Research Vaults',
    path: '/pre-production/research/vaults',
    icon: 'folder',
  },
];
export function viewForResearchPath(path: string): ResearchView | undefined {
  return path === '/pre-production/research/news-desk'
    ? 'discovery'
    : researchViews.find((view) => view.path === path)?.id;
}
