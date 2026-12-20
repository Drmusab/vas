import { registrySnapshot } from '../ai-system/registry.generated.ts';
import { lessonReferences } from '../analyze/strategy-references.ts';
import {
  dimensions,
  objective,
  scoped,
  ref,
  day,
  same,
  activeObjectives,
  interventions,
  doctrine,
  type Assessment,
  type Desk,
  type Context,
  type Evidence,
  type Availability,
  type GrowthPlaybook,
} from './domain.ts';
import { calculateFinancialScenario } from './economics.ts';

export const skillIds = [
  'channel-positioning-uvp-skill',
  'audience-avatar',
  'content-pillars-skill',
  'content-decision-skill',
  'analytics-review',
] as const;
export const registryVersion = registrySnapshot.generated;
export function evaluateCapabilityRequirements(
  s: Desk,
  p?: Pick<GrowthPlaybook, 'required' | 'optional' | 'skillRevision'>,
) {
  const rows = p ? [p.required, p.optional] : [...skillIds];
  return rows.map((id, i) => {
    const k = registrySnapshot.skills.find((k) => k.id === id);
    const optional = p ? i === 1 : id === skillIds[4];
    const available = !!k && (optional || s.skillState !== 'Missing');
    const compatible =
      !!k &&
      (!p || p.skillRevision === registryVersion) &&
      (optional || s.skillState !== 'Outdated');
    const budget = s.skillState !== 'No budget' && s.budget > 0;
    const simulated = optional && s.optionalFailed ? 'Failed' : 'Idle';
    const ready =
      available && compatible && budget && s.permission === 'Allowed' && simulated !== 'Failed';
    return {
      id,
      available,
      optional,
      compatible,
      budget,
      authorization: s.permission,
      lifecycle: k?.registryStatus ?? 'Unknown',
      simulated,
      ready,
      block: !optional && !ready,
    };
  });
}
export function validateTags(m: Desk['draft']['metadata']) {
  const tags = m.tags
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  const words = (v: string): string[] => v.toLowerCase().match(/[\p{L}\d]{3,}/gu) ?? [];
  const relevant = (v: string, context: string) => words(v).some((w) => words(context).includes(w));
  return {
    issues: [
      ...(!m.intent.trim() ? ['Missing search intent'] : []),
      ...(!m.title.trim() || !relevant(m.title, m.intent)
        ? ['Clarify the title against the intended topic']
        : []),
      ...(!relevant(m.description, m.title)
        ? ['Description needs a closer match to the title']
        : []),
    ],
    tags: tags.map((tag, i) => ({
      tag,
      issue:
        tags.indexOf(tag) !== i
          ? 'Duplicate'
          : /viral|guaranteed|clickbait|instant riches/i.test(tag)
            ? 'Potentially misleading'
            : !relevant(tag, m.intent)
              ? 'Unrelated to intent'
              : !relevant(tag, m.title + ' ' + m.description)
                ? 'Check content promise'
                : 'Topic overlap',
    })),
  };
}
const descriptions: [string, string, string, string, string, string][] = [
  [
    'Feedback themes in reviewed comments',
    'Two comments request a slower worked example.',
    'Comments are self-selected.',
    'A different topic could explain the request.',
    'Check intended knowledge against sample feedback.',
    'Analyze / Audience',
  ],
  [
    'Requests for a worked example',
    'One lesson topic recurs in the sample.',
    'A coverage gap cannot prove demand.',
    'Novelty could explain the mentions.',
    'Ask Research Lab for sources and test one example.',
    'Analyze / Opportunities',
  ],
  [
    'Promise compared with the opening',
    'The opening demonstrates the method named in the title.',
    'No private competitor metrics.',
    'The promise may still be ambiguous to beginners.',
    'Review a more precise title with Idea Lab.',
    'Analyze / Content & Retention',
  ],
  [
    'Audience retained through the opening',
    'The reviewed sample loses viewers before the demonstration.',
    'Watch behavior cannot establish satisfaction.',
    'Pacing and source mix may both contribute.',
    'Test an earlier demonstration with the same promise.',
    'Analyze / Content & Retention',
  ],
  [
    'Follow-up clicks per eligible end-screen impression',
    '',
    '',
    'Topic mix or a longer interval could explain the change.',
    'Test a linked lesson against a standalone lesson.',
    'Analyze / Audience',
  ],
  [
    'Topic alignment with stated intent',
    'Title and description can be reviewed against the proposed topic.',
    'No search volume or proprietary ranking evidence.',
    'Language, format or distribution may affect discovery.',
    'Review relevance and remove unrelated terms.',
    'Analyze / Opportunities',
  ],
  [
    'Economic contribution per episode',
    'Review the base assumptions.',
    'Inputs are hypothetical.',
    'Time allocation may matter more than reach.',
    'Compare time and cash costs independently.',
    'Strategy',
  ],
];
export function evidenceAllowed(s: Desk, e: Evidence, share = false) {
  return (
    same(s, e) &&
    e.source.workspaceId === s.workspaceId &&
    e.window === s.window &&
    e.derive === 'Allowed' &&
    s.derivedPermission === 'Allowed' &&
    (!share || (e.share === 'Allowed' && s.sharePermission === 'Allowed')) &&
    ['Available', 'Partial'].includes(e.status) &&
    Date.parse(e.retainUntil) > Date.parse(s.now) &&
    Date.parse(e.observed) <= Date.parse(s.now)
  );
}
export function evaluateGrowthConstraints(q: Context): Assessment[] {
  const { s } = q,
    up = lessonReferences(s.workspaceId, s.channelRef);
  return dimensions.map((dimension, i) => {
    const [definition, example, limitation, alternatives, next, owner] = descriptions[i];
    const o = activeObjectives(s).find((x) => x.dimension === dimension) ?? objective(s);
    const local = i === 6,
      origin = local ? s.draft.scenarios[1] : null;
    const a = origin ? calculateFinancialScenario(origin) : null;
    const observed = origin ? origin.createdAt : '2026-12-10T09:00:00Z';
    const available = local || (!!up && s.loaded && s.window === 28);
    let status: Availability =
      !scoped(q) || !available
        ? 'Missing'
        : s.derivedPermission !== 'Allowed'
          ? 'Restricted'
          : !local && s.signal !== 'Available' && s.signal !== 'Partial'
            ? s.signal
            : !local && Date.parse(s.now) - Date.parse(observed) > 30 * 86400000
              ? 'Stale'
              : i === 1 || i === 0 || i === 5 || (!local && s.signal === 'Partial')
                ? 'Partial'
                : 'Available';
    if (a?.economicContribution === null) status = 'Missing';
    const text =
      i === 4
        ? (up?.finding.observation ?? '')
        : a
          ? 'Conditional base contribution · ' +
            (a.economicContribution ?? 'Unknown') +
            ' ' +
            origin?.currency
          : example;
    const limit =
      i === 4
        ? (up?.finding.limitations[0] ?? 'No reviewed observations for this scope.')
        : limitation;
    const id = origin
      ? ref(origin)
      : i === 4
        ? up?.finding.id
        : i === 1
          ? up?.opportunity.id
          : 'AF-LESSON-' + i;
    function receipt(
      code: string,
      observation: string,
      relation: Evidence['relation'],
      quality: Availability,
    ): Evidence {
      return {
        workspaceId: s.workspaceId,
        channelRef: s.channelRef,
        source: {
          workspaceId: s.workspaceId,
          module: owner,
          entityId: code,
          revisionId: origin ? 'r' + origin.revision : 'r1',
        },
        owner,
        kind: local ? 'Scenario assumption' : 'Reviewed sample',
        dimension,
        window: local ? s.window : 28,
        observed,
        observation,
        metric: definition,
        platform: 'YouTube',
        unit:
          i === 4
            ? 'clicks / impressions'
            : local
              ? (origin?.currency ?? 'Unknown')
              : 'qualitative review',
        population: local
          ? 'One episode'
          : i === 4
            ? 'Eligible lesson end screens'
            : 'Sampled long-form lessons',
        status: quality,
        relation,
        policy: local ? 'DEMO-EDITOR' : 'DEMO-ANALYZE-28',
        derive: s.derivedPermission,
        // The sample license permits references. The editor's sharing grant is checked separately.
        share: 'Allowed',
        retainUntil: local ? '2099-01-01T00:00:00Z' : '2027-02-01T00:00:00Z',
        limit,
      };
    }
    const refs: Evidence[] =
      available && id && scoped(q) ? [receipt(id, text, 'Supports', status)] : [];
    if (refs.length && i === 4)
      refs.push(
        receipt('RETURNING-YT', 'No authorized returning-viewer count.', 'Context', 'Missing'),
      );
    if (s.newConflict && refs.length && !local)
      refs.push(
        receipt(
          'AF-COUNTER-' + i,
          'A second sample did not repeat the pattern.',
          'Contradicts',
          status,
        ),
      );
    const allowed = refs.length && evidenceAllowed(s, refs[0]);
    const condition: Assessment['condition'] =
      !allowed || (s.newConflict && !local)
        ? 'Unknown'
        : a
          ? (a.economicContribution ?? 0) < 0
            ? 'Constrained'
            : 'Adequate'
          : i === 2
            ? 'Adequate'
            : i === 3 || i === 4
              ? 'Constrained'
              : 'Unknown';
    return {
      dimension,
      objective: ref(o),
      condition,
      status,
      definition,
      observation: allowed
        ? text
        : status === 'Missing'
          ? 'No observation in this scope and window.'
          : 'Observation unavailable for interpretation.',
      baseline: o.baseline,
      alternatives,
      next,
      limit,
      refs: refs.map((e) =>
        evidenceAllowed(s, e)
          ? e
          : { ...e, observation: e.status === 'Missing' ? 'Unavailable' : 'Withheld' },
      ),
      at: s.now,
    };
  });
}
export function queue(s: Desk, profile: Assessment[]) {
  return activeObjectives(s)
    .map((o) => {
      const assessment = profile.find((z) => z.dimension === o.dimension)!;
      const last = interventions(s).findLast(
        (r) => r.objective.id === o.id && !s.retired.includes(ref(r)),
      );
      const pending = s.draft.plan?.hypothesis.objective === ref(o) ? s.draft.plan : null;
      const aligned = o.doctrine === ref(doctrine(s));
      const reason = !aligned
        ? 'Doctrine revision changed'
        : o.due <= day(s)
          ? 'Review due'
          : assessment.status !== 'Available'
            ? 'Evidence needs review'
            : assessment.condition === 'Constrained'
              ? 'Constraint observed'
              : last?.status === 'Approved'
                ? 'Review experiment status'
                : 'Consider alternatives';
      return {
        o,
        assessment,
        last,
        aligned,
        reason,
        status: pending?.status ?? last?.status ?? 'Open',
        intervention:
          pending?.playbook.plan.Intervention ??
          last?.plan.playbook.plan.Intervention ??
          assessment.next,
      };
    })
    .sort((a, b) =>
      a.o.priority.localeCompare(b.o.priority) == 0
        ? a.o.due.localeCompare(b.o.due)
        : ['High', 'Medium', 'Low'].indexOf(a.o.priority) -
          ['High', 'Medium', 'Low'].indexOf(b.o.priority),
    );
}
export function opportunity(s: Desk) {
  return s.loaded &&
    s.window === 28 &&
    s.derivedPermission === 'Allowed' &&
    ['Available', 'Partial'].includes(s.signal) &&
    day(s) <= '2027-01-09'
    ? (lessonReferences(s.workspaceId, s.channelRef)?.opportunity ?? null)
    : null;
}
// Pending redacted interactions add context only. They cannot satisfy the evidence gate.
export function feedbackReferences(q: Context) {
  const { s, d } = q;
  if (!scoped(q) || !opportunity(s)) return [];
  return d.audienceInteractions
    .filter((e) => {
      const age = Date.parse(s.now) - Date.parse(e.observedAt);
      return (
        e.workspaceId === s.workspaceId &&
        e.destinationChannelRef === s.channelRef &&
        age >= 0 &&
        age <= s.window * 86400000
      );
    })
    .map(({ id, redactedExcerpt, reviewStatus, observedAt, publicationRef }) => ({
      id,
      redactedExcerpt,
      reviewStatus,
      observedAt,
      publicationRef,
    }));
}
export function reviewedFinding(s: Desk) {
  return opportunity(s) && !s.newConflict && s.signal === 'Available'
    ? (lessonReferences(s.workspaceId, s.channelRef)?.finding ?? null)
    : null;
}
