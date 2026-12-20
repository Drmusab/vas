import { canonical } from '../channels/publishing/contract.ts';
import {
  activeObjectives,
  addEvent,
  clone,
  deny,
  lock,
  ref,
  result,
  same,
  scoped,
  version,
  yes,
  type Context,
  type Desk,
} from './domain.ts';
import { registryVersion } from './assessment.ts';
import { recordDecision } from './decisions.ts';
import {
  cycleScope,
  inCycle,
  type AllocationDecision,
  type GrowthCommitmentProposal as Proposal,
} from './allocation.ts';
import {
  compareAllocationRevisions,
  currentPlan,
  duration,
  findChild,
  revision,
  sliceFor,
  validateAllocationPlan,
} from './capacity.ts';
import {
  applicable,
  authorized,
  evaluateCommitmentEligibility,
  latestProposals,
} from './allocation-rules.ts';
import { snapshot } from './allocation-draft.ts';

export const selectedProposal = (s: Desk) =>
  latestProposals(s).find((p) => ref(p) === s.allocation.selectedProposal);
export const proposalThesis = (s: Desk, p: Proposal) =>
  revision(s, p.plan)?.theses.find((t) => ref(t) === p.thesis);
export const scenarioFor = (s: Desk) => s.draft.scenarios.find((f) => f.label === s.focusScenario)!;
const live = (s: Desk, key: string) => authorized(s).find((p) => p.opportunity === key);
function append(s: Desk, p: Proposal) {
  s.allocation.proposals.push(lock(p));
  s.allocation.selectedProposal = ref(p);
  addEvent(
    s,
    'Commitment ' + p.status,
    ref(p),
    p.requested + ' · ' + duration(p.proposedTotalMinutes),
    [p.plan, p.thesis, p.opportunity, ...(p.decision ? [p.decision] : [])],
  );
}
export function displacement(s: Desk) {
  return compareAllocationRevisions(
    currentPlan(s) ?? s.allocation.revisions[0]?.plan,
    s.draft.allocation.plan,
  ).flatMap((row) => [
    ...(row.delta < 0 ? [row.id + ' −' + duration(-row.delta)] : []),
    ...row.children.filter((c) => c.to < c.from).map((c) => c.key + ' −' + duration(c.from - c.to)),
  ]);
}
export function createCommitmentProposal(q: Context, release = false) {
  const { s } = q,
    a = s.allocation,
    d = s.draft.allocation,
    t = applicable(s),
    key = a.opportunity,
    base = currentPlan(s),
    prior = live(s, key);
  if (
    !t ||
    !scoped(q) ||
    !same(s, t) ||
    !inCycle(d.plan, cycleScope) ||
    !t.opportunities.includes(key)
  )
    return deny('Select an assigned in-scope opportunity.');
  const row = sliceFor(d.plan, ref(t)),
    c = findChild(d.plan, key);
  if (!row || !c) return deny('Missing allocation slice.');
  const x = evaluateCommitmentEligibility(q, d, t, key);
  if (release && (!prior || c.minutes !== 0 || c.requested !== 'Defer'))
    return deny('Release needs a prior approval and a zero-hour Defer draft.');
  const receive =
    c.requested === 'Defer'
      ? 'Growth Command Center'
      : c.requested === 'Explore'
        ? 'Research Lab'
        : 'Growth Playbooks';
  const currentMinutes = findChild(base, key)?.minutes ?? 0;
  const pending = latestProposals(s).filter(
    (p) => p.opportunity === key && ['Draft', 'Ready for Review', 'Submitted'].includes(p.status),
  );
  if (pending.some((p) => p.status === 'Submitted'))
    return deny('Review the submitted proposal before replacing it.');
  for (const old of pending) append(s, { ...old, status: 'Superseded' });
  const p: Proposal = {
    ...cycleScope,
    ...version(s, 'GO-' + ++a.counter, s.now),
    plan: snapshot(s),
    thesis: ref(t),
    opportunity: key,
    opportunities: t.opportunities,
    slice: c.id,
    envelope: d.plan.envelope,
    requested: c.requested,
    currentMinutes,
    proposedTotalMinutes: c.minutes,
    netMinutes: c.minutes - currentMinutes,
    planChangeMinutes: compareAllocationRevisions(base, d.plan).reduce((n, z) => n + z.delta, 0),
    displaced: displacement(s),
    alternatives: d.theses.filter((z) => z.id !== t.id).map(ref),
    support: t.support,
    counter: t.counter,
    assumptions: t.assumptions,
    falsification: t.falsification,
    criteria: t.criteria,
    cost: t.cost,
    reviewDue: t.reviewDue,
    gateEvaluations: x.gates,
    required: x.skills.filter((k) => !k.optional).map((k) => k.id),
    optional: x.skills.filter((k) => k.optional).map((k) => k.id),
    skillRevision: registryVersion,
    receiving: receive,
    execution:
      receive === 'Research Lab'
        ? 'Research Lab'
        : receive === 'Growth Command Center'
          ? null
          : key === 'OPP-021@r1'
            ? 'Series Studio'
            : key === 'OPP-045@r1'
              ? 'Channels / Distribution'
              : 'Analyze / Experiments',
    release,
    status: 'Draft',
    decision: null,
    scenario: ref(scenarioFor(s)),
    supersedes: prior ? ref(prior) : null,
    isSimulated: true,
  };
  append(s, p);
  return yes('Draft created. Check mandatory gates before submission.');
}
export function evaluateProposalFreshness(s: Desk, p: Proposal) {
  const d = s.draft.allocation,
    r = revision(s, p.plan);
  return result([
    ...(!same(s, p) || !inCycle(p, d.plan) || !r || canonical(r) !== canonical(d)
      ? ['Allocation revision changed. Create a fresh proposal.']
      : []),
    ...(ref(scenarioFor(s)) !== p.scenario ||
    p.envelope !== d.plan.envelope ||
    p.skillRevision !== registryVersion
      ? ['Scenario, capacity or capability revision changed.']
      : []),
    ...((live(s, p.opportunity) ? ref(live(s, p.opportunity)!) : null) !== p.supersedes
      ? ['Approval baseline changed.']
      : []),
  ]);
}
export function validateCommitmentProposal(q: Context, p: Proposal) {
  const { s } = q,
    d = s.draft.allocation,
    t = proposalThesis(s, p),
    c = findChild(d.plan, p.opportunity),
    stored = latestProposals(s).find((z) => z.id === p.id);
  if (
    !stored ||
    canonical(stored) !== canonical(p) ||
    !t ||
    !c ||
    c.id !== p.slice ||
    c.minutes !== p.proposedTotalMinutes ||
    c.requested !== p.requested ||
    !scoped(q)
  )
    return deny('Invalid proposal or changed allocation. Prepare a new proposal.');
  const issues = evaluateProposalFreshness(s, p).issues;
  const check = evaluateCommitmentEligibility(q, d, t, p.opportunity);
  issues.push(...check.issues);
  if (p.release) {
    if (
      !authorized(s).some((x) => ref(x) === p.supersedes) ||
      p.proposedTotalMinutes ||
      !check.gates.filter((g) => g.name === 'Scope').every((g) => g.status === 'pass') ||
      s.allocation.governance !== 'Allowed' ||
      s.sharePermission !== 'Allowed'
    )
      issues.push('Release authority unavailable.');
    if (
      authorized(s).some(
        (x) =>
          x.opportunity !== p.opportunity &&
          (findChild(d.plan, x.opportunity)?.minutes !== x.proposedTotalMinutes ||
            findChild(d.plan, x.opportunity)?.requested !== x.requested ||
            !d.theses.some((t) => ref(t) === x.thesis)),
      )
    )
      issues.push('Release other commitments separately.');
  }
  if (p.requested !== 'Defer' || p.release) issues.push(...validateAllocationPlan(s, d).issues);
  return result([...new Set(issues)], 'All applicable pre-review checks passed.');
}
export function advanceProposal(q: Context, p: Proposal) {
  if (!['Draft', 'Ready for Review'].includes(p.status)) return deny('No pending transition.');
  const ok = validateCommitmentProposal(q, p);
  if (!ok.ok) return ok;
  const status = p.status === 'Draft' ? 'Ready for Review' : 'Submitted';
  append(q.s, { ...p, status });
  return yes(
    status === 'Submitted' ? 'Submitted to Growth Command Center for human review.' : status,
  );
}
export function reviewCommitment(
  q: Context,
  p: Proposal,
  status: 'Approved' | 'Returned' | 'Deferred' | 'Rejected',
  reason: string,
) {
  const { s } = q,
    a = s.allocation,
    d = s.draft.allocation,
    t = proposalThesis(s, p),
    r = revision(s, p.plan);
  if (
    !reason.trim() ||
    !scoped(q) ||
    !same(s, p) ||
    !inCycle(p, cycleScope) ||
    !t ||
    !r ||
    p.status !== 'Submitted' ||
    !latestProposals(s).some((z) => canonical(z) === canonical(p))
  )
    return deny('Select a submitted scoped proposal and record your reason.');
  if (status === 'Approved') {
    if (p.requested === 'Defer' && !p.release)
      return deny('Record a deferral without new commitments.');
    const check = validateCommitmentProposal(q, p);
    if (!check.ok) return check;
  }
  const goal = s.objectives.find((o) => t.objectives.includes(ref(o))) ?? activeObjectives(s)[0];
  const x = evaluateCommitmentEligibility(q, r, t, p.opportunity, status === 'Approved');
  const decision: AllocationDecision = {
    ...cycleScope,
    ...version(s, 'DEC-GO-' + ++a.counter, s.now),
    proposal: ref(p),
    doctrine: r.plan.doctrine,
    objective: goal,
    status: status === 'Returned' ? 'Proposed' : status,
    reason: status === 'Returned' ? 'Returned · ' + reason : reason,
    reviewer: 'Demo editor',
    approvedAt: status === 'Approved' ? s.now : null,
    scenario: scenarioFor(s),
    gates: x.gates,
  };
  recordDecision(s, decision, [ref(p), p.plan, p.thesis, p.envelope]);
  if (status === 'Approved') {
    const old = live(s, p.opportunity);
    if (old) append(s, { ...old, status: 'Superseded' });
    a.approved.push(lock({ ...d.plan, status: 'Approved', decision: ref(decision) }));
    s.draft.allocation = clone(d);
    Object.assign(s.draft.allocation.plan, {
      previous: p.plan,
      revision: ++a.revision,
      createdAt: s.now,
      summary: 'Draft from ' + p.plan,
    });
    snapshot(s);
  }
  append(s, {
    ...p,
    decision: ref(decision),
    status: p.release && status === 'Approved' ? 'Superseded' : status,
  });
  return yes(
    ref(decision) +
      ' · ' +
      (p.release && status === 'Approved' ? 'Strategic release approved' : status) +
      ' · Simulation only.',
  );
}
