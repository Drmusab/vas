import { canonical } from '../channels/publishing/contract.ts';
import { reviewedExperiment } from '../analyze/strategy-references.ts';
import { draftHypothesis } from './decisions.ts';
import { hours } from './capacity.ts';
import {
  addEvent,
  deny,
  edit,
  lock,
  ref,
  result,
  scoped,
  yes,
  type Context,
  type Desk,
} from './domain.ts';
import {
  cycleScope,
  type CommitmentHandoff,
  type GrowthCommitmentProposal as Proposal,
} from './allocation.ts';
import { authorized, evaluateSunsetConditions, reviewed } from './allocation-rules.ts';
import { proposalThesis } from './allocation-workflow.ts';
import { duration } from './capacity.ts';

export function buildCommitmentReviewHandoff(s: Desk, p: Proposal): CommitmentHandoff | null {
  const t = proposalThesis(s, p),
    r = reviewed(s, p.decision);
  if (
    !t ||
    !r ||
    !('proposal' in r) ||
    r.proposal !== ref(p) ||
    !authorized(s).some((x) => canonical(x) === canonical(p))
  )
    return null;
  return {
    ...cycleScope,
    id: 'PACK-' + r.id + '-' + p.id,
    proposal: ref(p),
    sourceEntityRef: ref(r),
    authority: r.reviewer + ' · ' + ref(r),
    title: t.title,
    createdAt: r.createdAt,
    plan: p.plan,
    thesis: p.thesis,
    opportunities: p.opportunities,
    minutes: p.proposedTotalMinutes,
    objective: r.objective.title,
    capabilities: p.required.map((id) => id + ' · ' + p.skillRevision),
    receiver: p.receiving,
    execution: p.execution,
    envelope: p.envelope,
    constraints: r.doctrine + ' · ' + t.assumptions + ' Stop if ' + t.falsification,
    criteria: t.criteria,
    requiresHumanReview: true,
    deliverables:
      p.requested === 'Explore'
        ? 'Evidence brief and review findings'
        : p.opportunity === 'OPP-021@r1'
          ? 'Series outline, pilot plan and evaluation protocol'
          : 'Intervention brief and evaluation protocol',
    payloadSummary:
      p.requested +
      ' · ' +
      p.opportunity +
      ' · ' +
      duration(p.proposedTotalMinutes) +
      ' · ' +
      t.mechanism,
  };
}
export function validateHandoffScope(q: Context, h: CommitmentHandoff) {
  const { s } = q,
    p = authorized(s).find((p) => ref(p) === h.proposal);
  if (!scoped(q) || !p || canonical(buildCommitmentReviewHandoff(s, p)) !== canonical(h))
    return deny('Authorization or packet scope mismatch.');
  const issues = evaluateSunsetConditions(s, p).issues;
  if (s.allocation.handoffs.some((x) => x.id === h.id)) issues.push('Already handed off.');
  return result(issues, 'Ready for simulated handoff.');
}
export function submitHandoff(q: Context, h: CommitmentHandoff) {
  const ok = validateHandoffScope(q, h);
  if (!ok.ok) return ok;
  q.s.allocation.handoffs.push(lock(h));
  addEvent(q.s, 'Simulated handoff', h.id, h.receiver, [
    h.sourceEntityRef,
    h.proposal,
    h.plan,
    h.thesis,
    h.envelope,
  ]);
  return yes('Packet recorded locally. No production capacity reserved.');
}
export function draftFromPacket(q: Context, h: CommitmentHandoff) {
  const { s } = q,
    p = authorized(s).find((p) => ref(p) === h.proposal),
    r = reviewed(s, h.sourceEntityRef);
  if (
    !p ||
    !r ||
    !s.allocation.handoffs.some((x) => canonical(x) === canonical(h)) ||
    h.receiver !== 'Growth Playbooks' ||
    s.draft.plan ||
    !evaluateSunsetConditions(s, p).ok
  )
    return deny('Resolve review issues or finish the current playbook first.');
  const t = proposalThesis(s, p)!;
  s.selected = r.objective.id;
  s.dimension = r.objective.dimension;
  const start = draftHypothesis(q);
  if (!start.ok) return start;
  edit(s, (d) => {
    const b = d.plan!;
    b.hypothesis.reasoning['Expected mechanism'] = t.mechanism;
    b.hypothesis.reasoning['Proposed intervention'] = t.rationale;
    b.hypothesis.reasoning['Evaluation criteria'] = h.criteria;
    b.playbook.hours = hours(h.minutes);
    b.playbook.required = p.required[0];
    Object.assign(b.playbook.plan, {
      Title: t.title,
      Intervention: t.rationale,
      Deliverables: h.deliverables,
      Evaluation: h.criteria,
      Owners: h.execution ?? h.receiver,
      'Stop conditions': p.falsification,
      'Budget reference': h.id + ' · ' + h.sourceEntityRef,
    });
    b.decision['Trade-offs'] = p.cost;
    b.reviewDate = p.reviewDue;
  });
  addEvent(s, 'Draft from packet', h.id, h.title, [h.proposal, h.sourceEntityRef]);
  return yes(
    'Playbook draft started. Review the suggested actions, evidence and costs independently.',
  );
}
export function attachOutcome(
  s: Desk,
  id: string,
  validity: 'supported' | 'not-supported' | 'inconclusive',
) {
  const h = s.allocation.handoffs.find((h) => h.id === id);
  if (!h || s.allocation.outcomes.some((x) => x.decision === h.sourceEntityRef))
    return deny('Select an unassessed packet.');
  const outcome = reviewedExperiment(s.workspaceId, s.channelRef, h.id, validity);
  if (!outcome) return deny('No scoped experiment receipt.');
  s.allocation.outcomes.push(lock({ decision: h.sourceEntityRef, result: outcome }));
  addEvent(s, 'Reviewed experiment', outcome.id, validity, [h.id, h.sourceEntityRef]);
  return yes('Reviewed sample linked. Reassess this commitment.');
}
