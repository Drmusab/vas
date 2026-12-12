import { previewOrigin } from '../types/production.ts';
import {
  destinations,
  display,
  roles,
  statuses,
  type Project,
  type Moment,
  type Range,
  type Cut,
  type Status,
  type Role,
  type Issue,
  type Decision,
  type Destination,
  type Handoff,
  type Comparison,
  type Recommendation,
} from './models.ts';
export const copy = <T>(x: T): T => structuredClone(x);
export const preferred = (m: Moment) => m.cuts.find((c) => c.id === m.preferred)!;
export function validRange(r: Range, duration: number) {
  return (
    Number.isSafeInteger(duration) &&
    duration > 0 &&
    Number.isSafeInteger(r.startMs) &&
    Number.isSafeInteger(r.endMs) &&
    r.startMs >= 0 &&
    r.startMs < r.endMs &&
    r.endMs <= duration
  );
}
export const contains = (r: Range, part: Range) =>
  r.startMs <= part.startMs && r.endMs >= part.endMs;
export function eligibleSource(p: Project, m: Moment, id: string) {
  const s = p.records[id];
  return s?.available &&
    s.assetId === m.assetId &&
    s.workspaceId === m.workspaceId &&
    m.assetId === p.asset.id &&
    m.workspaceId === p.workspaceId
    ? s
    : undefined;
}
export function delta(p: Project, m: Moment) {
  return Object.entries(m.refs).flatMap(([id, rev]) => {
    const current = eligibleSource(p, m, id)?.revision;
    return current === rev ? [] : [{ id, old: rev, current }];
  });
}
export function freshness(p: Project, m: Moment) {
  const changes = delta(p, m);
  return changes.some((c) => c.current === undefined)
    ? 'Source unavailable'
    : changes.length
      ? 'Needs revalidation'
      : 'Current';
}
export function inspect(p: Project, m: Moment, cut: Range | undefined = preferred(m)): Issue[] {
  const flags: Issue[] = [];
  const flag = (code: string, level: Issue['level'], text: string, refId = '') =>
    flags.push({ code, level, text, refId });
  if (
    !validRange(m.range, p.asset.durationMs) ||
    !cut ||
    !validRange(cut, p.asset.durationMs) ||
    cut.endMs <= m.range.startMs ||
    cut.startMs >= m.range.endMs
  )
    flag('bounds', 'blocking', 'Choose a valid source range that overlaps the original moment.');
  if (!m.refs[m.assetId] || !m.segments[1] || !m.refs[m.segments[1]])
    flag('anchor', 'blocking', 'Required media or transcript anchor is missing.');
  for (const change of delta(p, m))
    flag(
      'freshness',
      'blocking',
      change.current === undefined
        ? 'Referenced source unavailable.'
        : 'Source revision changed. Inspect Trust Delta.',
      change.id,
    );
  for (const r of m.requirements) {
    if (!m.refs[r.refId] || !eligibleSource(p, m, r.refId))
      flag('reference', 'blocking', 'Required context reference unavailable. ' + r.text, r.refId);
    if (r.requiredRange && (!cut || !contains(cut, r.requiredRange)))
      flag('omitted', r.severity, 'Potential Context Loss — ' + r.text, r.refId);
  }
  for (const id of Object.keys(m.refs))
    if (p.records[id]?.review === 'awaiting review')
      flag('evidence', 'warning', 'Claim awaits Research review. Qualify any proposed use.', id);
  return flags;
}
export const transitions: Record<Status, Status[]> = {
  candidate: ['in_review', 'needs_context'],
  needs_context: ['in_review'],
  in_review: ['approved', 'rejected', 'needs_context'],
  approved: ['in_review'],
  rejected: ['in_review'],
};
function requireReason(s: string) {
  if (!s.trim()) throw Error('Enter a decision rationale.');
}
export function recordDecision(
  p: Project,
  m: Moment,
  to: Status,
  reason: string,
  reviewer: string,
  ack: boolean,
  kind: Decision['kind'] = 'review',
) {
  requireReason(reason);
  if (!reviewer.trim()) throw Error('Enter a reviewer name.');
  if (kind === 'revalidation') {
    const changes = delta(p, m);
    if (!changes.length) throw Error('All references are current.');
    if (changes.some((c) => c.current === undefined))
      throw Error('Unavailable references cannot be revalidated.');
  } else if (!transitions[m.status].includes(to)) throw Error('Invalid review transition.');
  const issues = inspect(p, m);
  if (kind === 'review' && to === 'approved') {
    const block = issues.find((f) => f.level === 'blocking');
    if (block) throw Error(block.text);
    if (issues.length && !ack) throw Error('Acknowledge the advisory findings before approval.');
  }
  if (kind === 'revalidation') {
    for (const c of delta(p, m)) m.refs[c.id] = c.current!;
    to = m.status;
  }
  const from = m.status;
  m.status = to;
  m.revision++;
  p.decisions.push({
    id: 'decision-' + ++p.serial,
    kind,
    momentId: m.id,
    from,
    to,
    reason: reason.trim(),
    reviewer: reviewer.trim(),
    createdAt: new Date().toISOString(),
    assetVersion: m.refs[m.assetId],
    refs: { ...m.refs },
    cut: { ...preferred(m) },
    revision: m.revision,
    acknowledged: ack ? issues.map((i) => i.code + ' ' + i.refId) : [],
  });
}
export function saveCut(p: Project, m: Moment, cut: Cut, choose: boolean) {
  const original = m.cuts.find((c) => c.id === cut.id);
  if (
    !original ||
    !validRange(cut, p.asset.durationMs) ||
    cut.endMs <= m.range.startMs ||
    cut.startMs >= m.range.endMs
  )
    throw Error('Use whole milliseconds within the source and overlap the selected moment.');
  const changed =
    cut.startMs !== original.startMs ||
    cut.endMs !== original.endMs ||
    cut.notes !== original.notes;
  if (changed)
    Object.assign(original, {
      startMs: cut.startMs,
      endMs: cut.endMs,
      notes: cut.notes,
      revision: original.revision + 1,
    });
  if (choose) m.preferred = cut.id;
}
export function approvedCut(p: Project, m: Moment) {
  const reviewed = p.decisions
    .filter((d) => d.momentId === m.id && d.kind === 'review' && d.to === 'approved')
    .at(-1);
  const c = preferred(m);
  return (
    !!c &&
    !!reviewed &&
    reviewed.cut.id === c.id &&
    reviewed.cut.revision === c.revision &&
    reviewed.cut.startMs === c.startMs &&
    reviewed.cut.endMs === c.endMs
  );
}
export function handoffIssues(p: Project, m: Moment, destination: Destination): Issue[] {
  if (!preferred(m))
    return [
      {
        code: 'cut',
        level: 'blocking',
        text: 'The preferred cut is unavailable.',
        refId: m.preferred,
      },
    ];
  if (destination === 'Story Diagnostics') return [];
  const flags = inspect(p, m).filter((f) => f.level === 'blocking');
  if (m.status !== 'approved' || !approvedCut(p, m))
    flags.push({
      code: 'approval',
      level: 'blocking',
      text: 'Approve the preferred cut in editorial review first.',
      refId: m.id,
    });
  return flags;
}
export function prepare(
  p: Project,
  m: Moment,
  destination: Destination,
  notes: string,
  targetId = '',
) {
  if (
    !destinations.includes(destination) ||
    !p.moments.includes(m) ||
    m.workspaceId !== p.workspaceId ||
    m.assetId !== p.asset.id
  )
    throw Error('Invalid handoff scope.');
  const block = handoffIssues(p, m, destination)[0];
  if (block) throw Error(block.text);
  if (
    destination === 'Narrative Structure' &&
    targetId &&
    !Object.keys(m.refs).some((id) => id === targetId && p.records[id]?.kind === 'beat')
  )
    throw Error('Select a linked beat from this project.');
  const draft: Handoff = {
    id: 'draft-' + ++p.serial,
    ...previewOrigin({ workspaceId: p.workspaceId, projectId: p.id }, 'moment', m.id, m.revision),
    workspaceId: p.workspaceId,
    momentId: m.id,
    destination,
    assetId: m.assetId,
    assetVersion: m.refs[m.assetId],
    original: { ...m.range },
    cut: { ...preferred(m) },
    refs: { ...m.refs },
    requirements: copy(m.requirements),
    review: m.status,
    reviewRevision: m.revision,
    notes,
    targetId,
    status: 'Handoff Draft — Not Sent',
  };
  p.handoffs.push(draft);
  return draft;
}
export function handoffStale(p: Project, h: Handoff) {
  const m = p.moments.find((m) => m.id === h.momentId);
  return (
    !m ||
    m.revision !== h.reviewRevision ||
    m.preferred !== h.cut.id ||
    preferred(m).revision !== h.cut.revision ||
    Object.entries(h.refs).some(([id, v]) => eligibleSource(p, m, id)?.revision !== v)
  );
}
export function compareMoments(
  p: Project,
  a: string,
  b: string,
  purpose: string,
  winner: string,
  reason: string,
) {
  if (
    a === b ||
    !p.moments.some((m) => m.id === a) ||
    !p.moments.some((m) => m.id === b) ||
    ![a, b].includes(winner) ||
    !purpose.trim()
  )
    throw Error('Choose two distinct candidates, a purpose, and a preferred moment.');
  requireReason(reason);
  const c: Comparison = {
    id: 'comparison-' + ++p.serial,
    pair: [a, b],
    purpose,
    preferred: winner,
    reason,
  };
  p.comparisons.push(c);
}
export function councilDecision(
  p: Project,
  r: Recommendation,
  status: 'accepted' | 'rejected' | 'dismissed',
  note: string,
) {
  if (r.status !== 'pending') throw Error('Recommendation already reviewed.');
  requireReason(note);
  r.status = status;
  r.reviewNote = note;
  if (status === 'accepted')
    p.proposals.push({
      id: 'proposal-' + ++p.serial,
      momentId: r.momentId,
      recommendationId: r.id,
      text: r.action,
      status: 'draft',
    });
}
type Assessment = [
  dimension: string,
  rating: 'Strong' | 'Moderate' | 'Weak' | 'Unknown' | 'Needs review',
  rationale: string,
  referenceIds: string[],
];
export function evaluations(p: Project, m: Moment): Assessment[] {
  const evidenceRefs = Object.keys(m.refs).filter((id) =>
    ['claim', 'evidence'].includes(p.records[id]?.kind),
  );
  const flags = inspect(p, m);
  const shared = p.moments.some(
    (other) =>
      other.id !== m.id &&
      Object.keys(other.refs).some((id) => p.records[id]?.kind === 'claim' && id in m.refs),
  );
  return [
    [
      'Editorial relevance',
      m.origin === 'Imported candidate' || (m.origin === 'Manual mark' && m.still < 0)
        ? 'Unknown'
        : 'Strong',
      m.meaning,
      [m.segments[1]],
    ],
    [
      'Context independence',
      flags.some((f) => f.code === 'omitted') ? 'Needs review' : 'Moderate',
      m.requirements[0]?.text ?? 'The surrounding source passage supplies context.',
      m.segments.filter(Boolean),
    ],
    [
      'Evidence readiness',
      flags.some((f) => ['anchor', 'reference', 'evidence', 'freshness'].includes(f.code))
        ? 'Needs review'
        : 'Moderate',
      evidenceRefs.length
        ? 'Based on availability, captured revisions, and recorded claim review.'
        : 'No research evidence is linked to this passage.',
      evidenceRefs,
    ],
    [
      'Distinctiveness',
      shared ? 'Moderate' : 'Strong',
      shared ? 'Another moment references the same claim.' : m.contribution,
      shared ? evidenceRefs : [m.segments[1]],
    ],
    [
      'Production feasibility',
      'Unknown',
      'Source timing is available. Playback and final media quality are unverified.',
      [m.assetId],
    ],
  ];
}
export interface Filters {
  q: string;
  role: Role | 'All';
  status: Status | 'All';
  warnings: boolean;
  priority: boolean;
}
const priority: Record<Status, number> = {
  needs_context: 0,
  in_review: 1,
  candidate: 2,
  approved: 3,
  rejected: 4,
};
export function filterMoments(p: Project, f: Filters) {
  const query = f.q.trim().toLowerCase();
  return p.moments
    .filter(
      (m) =>
        (f.role === 'All' || m.role === f.role) &&
        (f.status === 'All' || m.status === f.status) &&
        (!f.warnings || inspect(p, m).length > 0) &&
        (!query ||
          [
            m.title,
            m.id,
            m.role,
            m.meaning,
            m.purpose,
            ...m.segments.map((id) => p.records[id]?.summary ?? ''),
          ]
            .join(' ')
            .toLowerCase()
            .includes(query)),
    )
    .sort(
      (a, b) =>
        (f.priority ? priority[a.status] - priority[b.status] : 0) ||
        a.range.startMs - b.range.startMs ||
        a.id.localeCompare(b.id),
    );
}
export function portfolio(p: Project, ids: string[]) {
  const chosen = ids.length ? p.moments.filter((m) => ids.includes(m.id)) : p.moments;
  const distribution = roles.map((role) => ({
    role,
    count: chosen.filter((m) => m.role === role).length,
  }));
  const counts = Object.fromEntries(
    statuses.map((status) => [status, chosen.filter((m) => m.status === status).length]),
  );
  const claims = chosen.flatMap((m) =>
    Object.keys(m.refs).filter((id) => p.records[id]?.kind === 'claim'),
  );
  return {
    count: chosen.length,
    distribution,
    counts,
    duration: chosen.reduce((sum, m) => sum + preferred(m).endMs - preferred(m).startMs, 0),
    flags: chosen.reduce((sum, m) => sum + inspect(p, m).length, 0),
    observations: [
      ...distribution
        .filter((v) => v.count >= 3)
        .map((v) => String(v.count) + ' moments serve as ' + v.role.toLowerCase() + '.'),
      ...new Set(
        claims
          .filter((id, i) => claims.indexOf(id) < i)
          .map((id) => 'Multiple candidates reference ' + id + '.'),
      ),
      ...(!chosen.some((m) => m.role === 'Explanation')
        ? ['No explanatory transition in this selection.']
        : []),
      ...(!chosen.some((m) => m.role === 'Resolution' && m.status === 'approved')
        ? ['No approved resolution in this selection.']
        : []),
    ],
  };
}
export function packTracks(
  moments: Moment[],
  duration: number,
  intervalFor: (m: Moment) => Range | undefined = (m) => m.range,
) {
  const ends: number[] = [];
  return moments
    .flatMap((moment) => {
      const interval = intervalFor(moment);
      return interval && validRange(interval, duration) ? [{ moment, interval }] : [];
    })
    .sort((a, b) => a.interval.startMs - b.interval.startMs)
    .map(({ moment, interval }) => {
      let track = ends.findIndex((end) => end <= interval.startMs);
      if (track < 0) track = ends.length;
      ends[track] = interval.endMs;
      return {
        moment,
        interval,
        track,
        left: (interval.startMs / duration) * 100,
        width: ((interval.endMs - interval.startMs) / duration) * 100,
      };
    });
}
export function historyStep<T>(current: T, past: T[], future: T[], direction: 'undo' | 'redo') {
  const source = direction === 'undo' ? past : future,
    target = direction === 'undo' ? future : past;
  if (!source.length) return current;
  target.push(current);
  return source.pop()!;
}
export const transitionLabel = (s: Status) =>
  ({
    in_review: 'Start review',
    needs_context: 'Request context',
    approved: 'Approve',
    rejected: 'Reject',
    candidate: display(s),
  })[s];
