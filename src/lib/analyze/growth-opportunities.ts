import type { OpportunityV16Record } from './opportunities-v16-domain.ts';
import type { RevisionRef } from './domain.ts';
import { freeze } from '../script/models.ts';

// A read-only V16 projection for the Channels demo. The standard V16 portfolios
// belong to different workspaces and cannot be re-keyed as this channel's evidence.
export type GrowthReference = Pick<
  OpportunityV16Record,
  | 'id'
  | 'revisionId'
  | 'workspaceId'
  | 'title'
  | 'description'
  | 'category'
  | 'sourceFindingRefs'
  | 'supportingEvidenceRefs'
  | 'counterEvidenceRefs'
  | 'evidenceStatus'
  | 'status'
  | 'freshness'
  | 'updatedAt'
  | 'limitations'
  | 'nextOwnerModule'
> & { channelRef: string };
const workspaceId = 'ws-ai-learning-demo',
  channelRef = 'CHN-YT-MAIN';
const receipt = (entityId: string): RevisionRef => ({
  workspaceId,
  module: 'Analyze / Opportunities',
  entityId,
  revisionId: 'r1',
});
function sample(
  id: string,
  title: string,
  category: GrowthReference['category'],
  description: string,
  evidenceStatus: GrowthReference['evidenceStatus'],
  source: string,
  limit: string,
): GrowthReference {
  const evidence = source ? [receipt(source)] : [];
  return {
    id,
    workspaceId,
    channelRef,
    revisionId: 'r1',
    title,
    category,
    description,
    sourceFindingRefs: evidence,
    supportingEvidenceRefs: evidence,
    counterEvidenceRefs: evidenceStatus === 'mixed' ? [receipt('AF-MIX')] : [],
    status: 'eligible',
    evidenceStatus,
    freshness: 'current',
    updatedAt: '2026-12-10T09:00:00Z',
    limitations: [limit],
    nextOwnerModule: 'strategy',
  };
}
const samples = freeze([
  sample(
    'OPP-021',
    'Recurring educational series',
    'expansion',
    'Follow-up clicks fell from 30 to 18 per 900 eligible impressions. A single next lesson could be easier to find.',
    'preliminary',
    'AF-YT-PATH',
    'Returning viewers unknown. Clicks cannot establish loyalty.',
  ),
  sample(
    'OPP-028',
    'Link the next lesson',
    'expansion',
    'A few viewers requested a clearer route through the lessons.',
    'preliminary',
    'AF-PATH',
    'Feedback is self-selected.',
  ),
  sample(
    'OPP-034',
    'Evergreen refresh program',
    'evergreen',
    'Two reviewed examples still reference the old workflow.',
    'supported',
    'AF-REFRESH',
    'Evidence supports an update. Audience response remains unknown.',
  ),
  sample(
    'OPP-036',
    'Worked examples',
    'expansion',
    'Reviewers found a missing intermediate step.',
    'supported',
    'AF-STEP',
    'Limited to the reviewed examples.',
  ),
  sample(
    'OPP-041',
    'Search intent expansion',
    'expansion',
    'Search snippets use different vocabulary from the introduction.',
    'preliminary',
    'AF-INTENT',
    'No private search volume.',
  ),
  sample(
    'OPP-045',
    'Metadata repair',
    'recovery',
    'One lesson has the wrong subject label.',
    'supported',
    'AF-TAGS',
    'Only a small correction is justified.',
  ),
  sample(
    'OPP-048',
    'Lower editing overhead',
    'efficiency',
    'One template saved setup time, but revision effort increased.',
    'mixed',
    'AF-TIME',
    'Creator time is an assumption.',
  ),
  sample(
    'OPP-050',
    'Increase publishing volume',
    'portfolio',
    'A higher cadence would take time from source review.',
    'insufficient',
    '',
    'No matched evidence of durable value.',
  ),
  sample(
    'OPP-052',
    'Source note review',
    'risk-reduction',
    'A source review identified missing citations.',
    'supported',
    'AF-TRUST',
    'The pilot covers two lessons.',
  ),
  sample(
    'OPP-054',
    'Test a new thumbnail promise',
    'recovery',
    'Review a more specific outcome in the title and opening.',
    'preliminary',
    'AF-INTRO',
    'Promise alignment requires editorial review.',
  ),
]);
export function growthReferences(scope: {
  workspaceId: string;
  channelRef: string;
}): readonly GrowthReference[] {
  return scope.workspaceId === workspaceId && scope.channelRef === channelRef ? samples : [];
}
export const opportunityPin = (o: GrowthReference) => o.id + '@' + o.revisionId;
export const sourceHref = (o: GrowthReference) =>
  '/analyze/opportunities?growth=' +
  encodeURIComponent(opportunityPin(o)) +
  '&workspace=' +
  encodeURIComponent(o.workspaceId) +
  '&channel=' +
  encodeURIComponent(o.channelRef);
