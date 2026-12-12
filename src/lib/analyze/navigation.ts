export type AnalyzeViewId =
  'overview' | 'content-retention' | 'audience' | 'opportunities' | 'experiments' | 'learning';

export interface AnalyzeNavPage {
  id: AnalyzeViewId;
  label: string;
  searchLabel: string;
  icon: string;
  href: string;
  description: string;
}

export const ANALYZE_ROOT = '/analyze';
export const ANALYZE_DEFAULT_HREF = '/analyze/overview';

export const analyzePages: readonly AnalyzeNavPage[] = [
  {
    id: 'overview',
    label: 'Overview',
    searchLabel: 'Analyze Overview',
    icon: 'chart',
    href: '/analyze/overview',
    description:
      'Performance Intelligence Command Center with versioned KPIs, matched baselines, signal inbox, and retention preview.',
  },
  {
    id: 'content-retention',
    label: 'Content & Retention',
    searchLabel: 'Analyze Content and Retention',
    icon: 'film',
    href: '/analyze/content-retention',
    description:
      'Semantic Retention Analyzer aligning published artifact retention bins to read-only Story, Script, Media, and Shot overlays.',
  },
  {
    id: 'audience',
    label: 'Audience',
    searchLabel: 'Analyze Audience Intelligence',
    icon: 'users',
    href: '/analyze/audience',
    description:
      'Aggregate audience behavior, non-exclusive viewer segments, topic affinity, and anonymized comment-theme intelligence.',
  },
  {
    id: 'opportunities',
    label: 'Opportunities',
    searchLabel: 'Analyze Opportunities',
    icon: 'target',
    href: '/analyze/opportunities',
    description:
      'Matched-cohort Outlier Explorer, Content DNA pattern comparison, public competitor benchmarks, and cross-module opportunity proposals.',
  },
  {
    id: 'experiments',
    label: 'Experiments',
    searchLabel: 'Analyze Experiments Lab',
    icon: 'flask',
    href: '/analyze/experiments',
    description:
      'Creative Experimentation Lab with design classification, validity preflight, quality guardrails, and honest outcome evaluation.',
  },
  {
    id: 'learning',
    label: 'Learning',
    searchLabel: 'Analyze Adaptive Learning',
    icon: 'bookmark',
    href: '/analyze/learning',
    description:
      'Scoped, versioned, supersedable, and retractable Learning Registry with Drift Sentinel, conditional Playbooks, and application history.',
  },
] as const;

export function analyzePageForPath(pathname: string): AnalyzeNavPage | undefined {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (normalized === ANALYZE_ROOT) {
    return analyzePages[0];
  }
  return analyzePages.find((p) => p.href === normalized);
}
