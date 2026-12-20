import { buildCrossModuleHandoff } from '../engine.ts';
import {
  type Case,
  type Ctx,
  type ProposalTarget,
  type Proposal,
  lock,
  events,
  valid,
  deny,
  yes,
  log,
  stamp,
} from './domain.ts';
import { draftKey } from './actions.ts';
import { calculateDataRecoveryCoverage } from './safety.ts';
import { evaluateContinuityEligibility } from './impact.ts';
export const targets: ProposalTarget[] = [
  'AI System → Evolution Lab',
  'Channels → Connected Channels',
  'Channels → Publishing',
  'Channels → Distribution',
  'Calendar',
  'AI System → Governance',
  'AI System → Skills & Tools',
  'AI System → Agents',
];
export function buildIncidentRegressionFixture(q: Ctx, x: Case) {
  if (!valid(q, x)) return null;
  return {
    signature: x.category + ' · ' + x.dependency,
    workspace: q.s.ws,
    context: x.channel + ' / ' + x.cap,
    revision: x.id + ' r' + x.revision,
    runbook: x.book,
    releases: x.affectedReleaseRefs,
    attempt: x.op?.attempt ?? 'None',
    observed: x.signals[0].description,
    expected: x.op
      ? 'Reconcile a matched receipt or prove absence before a single permitted operation.'
      : 'Preserve independent work and require fresh scoped verification.',
    forbidden: x.op
      ? 'A second submission after timeout, partial delivery or confirmed success.'
      : 'Full recovery with an unresolved mandatory check.',
    evidence: [...x.evidenceRefs, ...events(q, x).map((e) => e.id)],
    limits: 'Synthetic timing and provider responses. No adapter qualification.',
    test: x.draft.prevention,
  };
}
export function buildPostmortemProposal(q: Ctx, x: Case) {
  const test = buildIncidentRegressionFixture(q, x);
  if (!test) return null;
  return {
    ...x.draft,
    impact: x.businessImpact,
    facts: x.signals.map((z) => z.description),
    hypotheses: x.causes.map((h) => h.label + ' · ' + h.status),
    chronology: events(q, x).map((e) => stamp(e.at) + ' · ' + e.body),
    verification: x.review?.checks ?? [],
    gaps: calculateDataRecoveryCoverage(x.gaps).missing.map(
      (g) => g.id + ' · ' + (g.followUp || 'Unassigned'),
    ),
    test,
  };
}
export function reviewDraft(q: Ctx, x: Case) {
  if (
    !valid(q, x) ||
    x.phase !== 'Closed' ||
    ![x.draft.summary, x.draft.worked, x.draft.failed, x.draft.prevention, x.draft.owner].every(
      (t) => t.trim(),
    )
  )
    return deny('REVIEW', 'Close through verification and complete every review field.');
  log(q, x, 'Postmortem', 'Reviewed by local incident lead.', [...x.evidenceRefs]);
  x.reviewedDraft = draftKey(x);
  return yes('Postmortem reviewed. Inspect the proposed handoff.');
}
export function stage(q: Ctx, x: Case, target: ProposalTarget, work = '') {
  if (!valid(q, x) || !targets.includes(target) || x.mergedInto)
    return deny('CONTEXT', 'Select an eligible incident and owner.');
  let body: string, title: string;
  if (work) {
    const row = evaluateContinuityEligibility(q, work);
    if (
      !row.channel ||
      !x.draft.continuity.trim() ||
      !x.draft.owner.trim() ||
      !['Channels → Publishing', 'Channels → Distribution', 'Calendar'].includes(target) ||
      x.phase === 'Closed'
    )
      return deny('PLAN', 'Select a current release, owner and recommendation.');
    body = [
      row.disposition,
      row.reason,
      x.draft.continuity,
      'Scheduling and dispatch require owner review.',
    ].join(' · ');
    title = 'Continuity review · ' + work;
  } else {
    if (x.phase !== 'Closed' || x.reviewedDraft !== draftKey(x))
      return deny('REVIEW', 'Review the current closed incident revision.');
    const p = buildPostmortemProposal(q, x)!;
    body = JSON.stringify(p);
    title =
      target === 'AI System → Evolution Lab'
        ? 'Regression-test candidate'
        : 'Preventive action review';
  }
  if (q.s.proposals.some((p) => p.incident === x.id && p.body === body && p.target === target))
    return deny('DUPLICATE', 'Proposal already staged.');
  const id = 'OPS-' + q.s.ws + '-' + (q.s.proposals.length + 1);
  const p: Proposal = {
    id,
    incident: x.id,
    revision: x.revision,
    target,
    title,
    body,
    owner: x.draft.owner,
    at: q.s.now,
    reviewer: 'Demo coordinator',
    refs: [...x.evidenceRefs, ...events(q, x).map((e) => e.id), ...(work ? [work] : [])],
    status: 'Proposed',
    ws: q.s.ws,
  };
  const h = buildCrossModuleHandoff({
    id: 'HND-' + id,
    workspaceId: q.s.ws,
    destinationModule: target,
    title,
    sourceEntityRef: id,
    payloadSummary: x.id + ' · ' + x.cap + ' · review only · ' + (work ? body : x.draft.prevention),
    createdAt: new Date(q.s.now).toISOString(),
  });
  q.s.proposals.push(lock(p));
  q.d.handoffPreviews.push(h);
  log(q, x, work ? 'Impact assessment' : 'Postmortem', title + ' proposed to ' + target, [p.id]);
  return yes('Local preview staged. No owner records changed.', [p.id]);
}
export function followUp(q: Ctx, x: Case, p: Proposal) {
  if (
    !valid(q, x) ||
    p.ws !== q.s.ws ||
    p.incident !== x.id ||
    q.s.proposals.findLast((z) => z.id === p.id) !== p ||
    p.status === 'Follow-up scheduled'
  )
    return deny('REFERENCE', 'Invalid proposal revision.');
  const status = p.status === 'Proposed' ? 'Reviewed' : 'Follow-up scheduled';
  q.s.proposals.push(lock({ ...p, status, at: q.s.now }));
  log(q, x, 'Postmortem', status + ' locally · ' + p.owner, [p.id]);
  return yes('Local follow-up recorded. No external calendar event created.');
}
