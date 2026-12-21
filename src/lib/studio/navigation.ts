export interface StudioNavPage {
  id: 'execution-hub' | 'creative-applications' | 'review-compare' | 'operations';
  label: string;
  searchLabel?: string;
  aliases?: readonly string[];
  icon: string;
  href: string;
  description: string;
}

export const STUDIO_ROOT = '/studio';
export const STUDIO_DEFAULT_HREF = '/studio/execution-hub';

export const studioPages: readonly StudioNavPage[] = [
  {
    id: 'execution-hub',
    label: 'Scene Execution',
    searchLabel: 'Studio Hub Scene Execution',
    aliases: ['Execution Hub', 'Studio Execution Hub', 'Execution Cockpit', 'Studio'],
    icon: 'film',
    href: '/studio/execution-hub',
    description:
      'Production-aware creative execution cockpit connecting scene context, capability routing, proposals, and review gates.',
  },
  {
    id: 'creative-applications',
    label: 'Creative Applications',
    searchLabel: 'Studio Hub Creative Applications',
    aliases: ['Studio Creative Applications', 'Studio'],
    icon: 'layers',
    href: '/studio/creative-applications',
    description:
      'Provider-agnostic application registry, capability coverage matrix, installation/session states, and CIB adapter passports.',
  },
  {
    id: 'review-compare',
    label: 'Review & Compare',
    searchLabel: 'Studio Hub Review and Compare',
    aliases: ['Studio Review and Compare', 'Studio Review', 'Review', 'Studio'],
    icon: 'clipboard',
    href: '/studio/review-compare',
    description:
      'Version comparison, 7-layer review findings, evidence-backed QC, Artifact Time Machine, Continuity Monitor, and delivery readiness.',
  },
  {
    id: 'operations',
    label: 'Operations',
    searchLabel: 'Studio Hub Operations Monitor',
    aliases: ['Studio Operations Monitor', 'Studio Operations', 'Studio'],
    icon: 'workflow',
    href: '/studio/operations',
    description:
      'Active sessions, render/processing jobs, CIB adapter events, command receipts, revision conflicts, reconciliation, and recovery.',
  },
] as const;

export function studioPageForPath(pathname: string): StudioNavPage | undefined {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (normalized === STUDIO_ROOT) {
    return studioPages[0];
  }
  return studioPages.find((p) => p.href === normalized);
}
