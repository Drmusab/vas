import { ref, type Kind, type RevisionRef } from '../types/production.ts';
const root = '/pre-production/';
const routes: Partial<Record<Kind, string>> = {
  source: 'research/sources-evidence',
  claim: 'research/sources-evidence',
  beat: 'story/narrative-structure',
  block: 'script',
  section: 'script',
  panel: 'storyboard',
  shot: 'shot-list',
  requirement: 'production-plan/blueprint',
  package: 'production-plan/blueprint',
  deliverable: 'production-plan/blueprint',
  item: 'production-plan/runway',
  schedule: 'production-plan/runway',
};
export function ownerUrl(r: RevisionRef) {
  const path = routes[r.entityType];
  if (!path) return undefined;
  const params = new URLSearchParams();
  const isLegacyFixture =
    (r.workspaceId === 'vas-workspace' && (r.projectId === 'vsa' || r.projectId === 'ct')) ||
    (r.workspaceId === 'VAS' && ['valley', 'tutorial', 'blank'].includes(r.projectId));
  if (
    !isLegacyFixture &&
    (r.entityType === 'source' || r.entityType === 'claim' || r.entityType === 'beat')
  ) {
    params.set('workspace', r.workspaceId);
    params.set('project', r.projectId);
  }
  params.set('productionRef', JSON.stringify(r));
  return root + path + '?' + params.toString();
}
export function readLink(url: URL) {
  const raw = url.searchParams.get('productionRef');
  if (!raw) return;
  try {
    const v = JSON.parse(raw);
    const r = ref(v, v.entityType, v.entityId, v.revisionId);
    if (r.module === v.module && root + routes[r.entityType] === url.pathname) return r;
  } catch {
    /* Invalid deep link. */
  }
  throw Error('Invalid production reference for this destination.');
}
