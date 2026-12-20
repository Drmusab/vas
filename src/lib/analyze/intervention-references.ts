import type { CreativePlaybookRevision } from './learning-v19-domain.ts';
import type { LearningRecord, MetricDefinition, RevisionRef } from './domain.ts';
import { freeze } from '../script/models.ts';
import { lessonReferences } from './strategy-references.ts';

export type PilotFamily = 'PB-05' | 'PB-03';
type Scope = { workspaceId: string; channelRef: string };
const workspaceId = 'ws-ai-learning-demo',
  channelRef = 'CHN-YT-MAIN';
const pin = (entityId: string, revisionId: string): RevisionRef => ({
  workspaceId,
  entityId,
  revisionId,
  module: 'Analyze / Learning',
});
function sample(family: PilotFamily, n: number) {
  const loyalty = family === 'PB-05',
    rev = 'r' + n,
    id = loyalty ? 'CP-09' : 'CP-03';
  const learningRef = pin(loyalty ? 'LR-118' : 'LR-127', rev),
    applicabilityRef = pin('APP-' + id, rev);
  const purpose = loyalty
    ? 'Offer one relevant next lesson after a worked example.'
    : 'Check every packaging claim against what the lesson demonstrates.';
  const rule = loyalty
    ? 'Use a related lesson at a comparable level.'
    : 'Show the promised example in the opening.';
  const limitation = loyalty
    ? 'Navigation clicks cannot establish loyalty.'
    : 'A review rubric cannot predict click-through or retention.';
  const knowledge: CreativePlaybookRevision = {
    id: id + '@' + rev,
    playbookId: id,
    revisionNumber: n,
    category: loyalty ? 'series-continuity' : 'packaging-integrity',
    title: loyalty ? 'Connected lesson paths' : 'Promise Integrity',
    purpose,
    scope: { level: 'workspace', workspaceId },
    contextRequirements: [rule],
    exceptions: [
      loyalty
        ? 'Unrelated destinations or missing rights'
        : 'Unsupported claims or a different target audience',
    ],
    entries: [
      {
        id: id + '-1',
        sectionTitle: 'Reviewed guidance',
        learningRef,
        applicabilityRef,
        conditionalRule: rule,
        guidanceNote: purpose,
        order: 1,
      },
    ],
    applicabilityRef,
    status: 'approved',
    approvalReceiptId: 'LR-REVIEW-' + id + '-' + rev,
    authoredBy: 'Demo learning editor',
    authoredAt: '2026-12-10T00:00:00Z',
  };
  const record: LearningRecord = {
    id: learningRef.entityId,
    revisionId: rev,
    workspaceId,
    title: knowledge.title,
    findingSummary: loyalty
      ? 'Some viewers asked for a clearer continuation.'
      : 'A review found gaps between the title and the example.',
    conditionalGuidance: purpose,
    scope: {
      platforms: ['YouTube'],
      contentFormats: ['long-form'],
      topicTags: ['technical education'],
      appliesTo: [rule],
      excludes: knowledge.exceptions,
      prerequisites: ['Editorial review'],
    },
    supportingEvidenceIds: [loyalty ? 'AF-YT-PATH' : 'AF-INTRO'],
    supportingExperimentRefs: [],
    contradictoryEvidenceIds: [],
    limitations: [limitation],
    reassessmentRequirements:
      n === 1
        ? 'Review audience fit before reuse.'
        : 'Recheck the opening and require a second reviewer.',
    evidenceKind: 'observational',
    destinationModules: ['Strategy'],
    status: 'validated',
    reviewedByUserId: 'Demo editor',
    reviewedAt: knowledge.authoredAt,
  };
  return {
    family,
    knowledge,
    record,
    channelRef,
    language: 'English',
    market: 'Global',
    audience: loyalty ? 'Experienced builders' : 'The forward thinker',
    maturity: 'Established',
  };
}
const examples = freeze([
  sample('PB-05', 1),
  sample('PB-05', 2),
  sample('PB-03', 1),
  sample('PB-03', 2),
]);
export function learningSamples(s: Scope) {
  return s.workspaceId === workspaceId && s.channelRef === channelRef ? examples : [];
}
export const learningHref = (s: Scope, id: string) =>
  '/analyze/learning?playbook=' +
  encodeURIComponent(id) +
  '&workspace=' +
  encodeURIComponent(s.workspaceId) +
  '&channel=' +
  encodeURIComponent(s.channelRef);
export function pilotMetric(s: Scope, family: PilotFamily) {
  const lesson = lessonReferences(s.workspaceId, s.channelRef);
  if (!lesson) return null;
  const path = family === 'PB-05';
  const metric: MetricDefinition = {
    id: path ? 'M-PATH' : 'M-PROMISE',
    version: 'r1',
    platform: 'YouTube',
    nativeMetricKey: path ? 'end-screen-link' : 'editorial-audit',
    name: path ? 'Next-lesson click rate' : 'Promise match rate',
    description: path
      ? 'Eligible clicks to the linked lesson per eligible end-screen impression.'
      : 'Promises demonstrated in the opening per reviewed packaging promise.',
    unit: 'ratio',
    denominatorLabel: path ? 'Eligible end-screen impressions' : 'Reviewed promises',
    eligiblePopulation: path ? 'Comparable long-form lessons' : 'Long-form lesson openings',
    aggregationRule: 'weighted-ratio',
    direction: 'higher-preferred',
    numeratorDefinitionId: path ? 'Lesson link clicks' : 'Demonstrated promises',
    denominatorDefinitionId: path ? 'Eligible impressions' : 'Reviewed promises',
    effectiveFrom: '2026-11-01',
    comparabilityLimitations: [
      path
        ? 'Cannot identify returning viewers.'
        : 'Manual review only. No audience response inference.',
    ],
    definitionSourceRef: path ? 'AF-YT-PATH' : 'AF-INTRO',
  };
  return {
    metric,
    baseline: path ? lesson.opportunity.baselineRef : pin('BL-EDITORIAL', 'r1'),
    observation: path
      ? lesson.finding.observation
      : 'Prior reviewer recorded a missing example. Use the same checklist before exposure.',
    window: 28,
  };
}
