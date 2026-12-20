import { canonical } from '../channels/publishing/contract.ts';
import {
  addEvent,
  clone,
  day,
  deny,
  doctrine,
  edit,
  lock,
  loyalty,
  objective,
  ref,
  result,
  same,
  scoped,
  seal,
  version,
  yes,
  type Context,
  type Desk,
  type GrowthHypothesis,
  type Plan,
  interventions,
  type InterventionDecision,
  type StrategicDecision,
} from './domain.ts';
import {
  evaluateCapabilityRequirements,
  evaluateGrowthConstraints,
  evidenceAllowed,
  registryVersion,
  skillIds,
} from './assessment.ts';
import { calculateFinancialScenario } from './economics.ts';
import { evaluateDoctrineAlignment, validateStrategicObjective } from './doctrine.ts';

export const decisionByRef = (s: Desk, id: string) =>
  interventions(s).find((r) => ref(r) === id && same(s, r));
export function draftHypothesis(q: Context, prior?: InterventionDecision) {
  const { s } = q;
  if (s.draft.plan) return deny('Finish or discard the open draft before starting another.');
  if (
    !scoped(q) ||
    (prior && (!same(s, prior) || prior.status !== 'Approved' || s.retired.includes(ref(prior))))
  )
    return deny('Select a current decision in this channel.');
  if (prior) {
    s.dimension = prior.plan.hypothesis.dimension;
    s.selected = prior.objective.id;
  }
  const o = objective(s),
    doc = ref(doctrine(s)),
    a = evaluateGrowthConstraints(q).find((a) => a.dimension === s.dimension)!;
  const continuity = a.dimension === loyalty,
    link = { objective: ref(o), doctrine: doc };
  const id = ++s.sequence;
  const intervention = continuity
    ? 'Develop a connected educational series with one next step per lesson.'
    : a.next;
  const hypothesis: GrowthHypothesis = {
    ...version(
      s,
      prior?.plan.hypothesis.id ?? 'H-' + id,
      s.now,
      prior
        ? 1 +
            Math.max(
              prior.plan.hypothesis.revision,
              ...interventions(s)
                .map((r) => r.plan.hypothesis)
                .concat(s.rejected)
                .filter((h) => h.id === prior.plan.hypothesis.id)
                .map((h) => h.revision),
            )
        : 1,
    ),
    ...link,
    dimension: s.dimension,
    observation: a.observation,
    evidence: clone(a.refs),
    status: 'Draft',
    reasoning: prior
      ? clone(prior.plan.hypothesis.reasoning)
      : {
          'Primary hypothesis': continuity
            ? 'A hard-to-find follow-up may interrupt learning between lessons.'
            : 'Testing a different approach may help us ' + o.outcome.toLowerCase() + '.',
          'Competing explanations': a.alternatives,
          'Missing information': a.limit,
          Confounders: 'Release interval, traffic source and topic mix',
          'Expected mechanism': continuity
            ? 'A single relevant link could reduce the effort to find the next lesson.'
            : 'A targeted change could address the observed gap.',
          'Proposed intervention': intervention,
          'Evaluation criteria': o.criterion,
        },
  };
  const plan: Plan = {
    hypothesis,
    playbook: {
      ...(prior
        ? clone(prior.plan.playbook)
        : {
            plan: {
              Title: continuity ? 'Connected lessons' : o.title,
              Intervention: intervention,
              Actions: continuity
                ? 'Outline three lessons, link the next example and review the transition.'
                : a.next,
              Owners: continuity ? 'Series Studio and Analyze' : 'Pre-Production and Analyze',
              Deliverables: continuity
                ? 'Three linked episode briefs and an experiment proposal'
                : 'A revised outline and comparison brief',
              Prerequisites: 'Source review and a comparable baseline',
              Risks: 'An extra step could distract from the current lesson.',
              'Stop conditions':
                'Stop if the promise becomes misleading or effort exceeds capacity.',
              Evaluation: o.criterion,
              'Budget reference': 'One episode within the approved cash limit',
            },
            required: skillIds[2],
            optional: skillIds[4],
            hours: 12,
            packaging: 'Accurate',
            sponsor: 'None',

            captions: true,
            original: true,
            sources: true,
          }),
      audience: o.audience,
      ...version(s, prior?.plan.playbook.id ?? 'PB-' + id, s.now, hypothesis.revision),
      ...link,
      hypothesis: ref(hypothesis),
      skillRevision: registryVersion,
      status: 'Proposed',
    },
    decision: prior
      ? clone(prior.plan.decision)
      : {
          Alternative: continuity
            ? 'Keep standalone lessons and improve the index.'
            : 'Keep the existing format and collect another sample.',
          'Accepted assumptions':
            'The baseline window and editor cost assumptions remain comparable.',
          'Trade-offs': 'Use one production slot for the pilot instead of a new topic.',
          Rationale: 'Test a limited change before committing to a wider series.',
          'Risk notes': 'A different cohort could produce a different result.',
          'Expected direction': continuity
            ? 'More follow-up clicks per eligible impression'
            : 'Progress toward the stated acceptance criterion',
        },
    scenario: prior?.plan.scenario ?? s.focusScenario,
    priority: prior?.plan.priority ?? 'Balanced sustainability',
    reviewDate: o.due,
    acknowledged: false,
    status: 'Proposed',
    supersedes: prior ? ref(prior) : null,
  };
  edit(s, (d) => {
    d.plan = plan;
  });
  s.books.brief = true;
  s.mode = 'Growth Playbooks';
  return yes('Draft prepared. Review the evidence and explanations.');
}
export function evaluateCompetingHypotheses(h: GrowthHypothesis) {
  const issues = Object.entries(h.reasoning)
    .filter(([, v]) => !v.trim())
    .map(([k]) => 'Describe ' + k.toLowerCase() + '.');
  if (
    h.reasoning['Primary hypothesis'].trim().toLowerCase() ===
    h.reasoning['Competing explanations'].trim().toLowerCase()
  )
    issues.push('Consider a distinct alternative explanation.');
  return result(issues);
}
export function validateHypothesisEvidence(q: Context, h: GrowthHypothesis) {
  const { s } = q,
    issues = [...evaluateCompetingHypotheses(h).issues];
  const a = evaluateGrowthConstraints(q).find((x) => x.dimension === h.dimension);
  if (
    !scoped(q) ||
    !same(s, h) ||
    !a ||
    !h.evidence.some((e) => e.relation === 'Supports' && evidenceAllowed(s, e)) ||
    h.evidence.some((e) => !same(s, e) || (e.relation !== 'Context' && !evidenceAllowed(s, e)))
  )
    issues.push('Load authorized, current evidence in this workspace, channel and window.');
  if (!a || canonical(h.evidence) !== canonical(a.refs) || a.observation !== h.observation)
    issues.push('Evidence changed. Refresh the proposal and review it again.');
  if (s.newConflict && h.dimension !== 'Monetization & Unit Economics')
    issues.push('Resolve contradictory observations with Analyze before approval.');
  return result(issues, 'Evidence suitable for a limited test');
}
export function validateGrowthPlaybook(q: Context, p: Plan) {
  const { s } = q,
    h = p.hypothesis,
    b = p.playbook,
    o = s.objectives.findLast((x) => x.id === h.objective.split(' ')[0]),
    f = s.draft.scenarios.find((f) => f.label === p.scenario);
  const issues = [
    ...evaluateDoctrineAlignment(s, b).issues,
    ...validateHypothesisEvidence(q, h).issues,
  ];
  if (
    !o ||
    ref(o) !== h.objective ||
    o.status !== 'Approved' ||
    o.audience !== b.audience ||
    b.objective !== h.objective ||
    b.hypothesis !== ref(h) ||
    h.doctrine !== b.doctrine
  )
    issues.push('Update the objective, audience and revision links.');
  else issues.push(...validateStrategicObjective(s, o).issues);
  if (h.status !== 'Ready to test') issues.push('Complete hypothesis review.');
  if (Object.values(b.plan).some((t) => !t.trim())) issues.push('Complete all playbook fields.');
  if (evaluateCapabilityRequirements(s, b).some((r) => r.block))
    issues.push('Required capability unavailable, incompatible, unauthorized or over budget.');
  if (!f || !same(s, f)) issues.push('Select a scenario for this channel.');
  else {
    const r = calculateFinancialScenario(f);
    issues.push(...r.issues);
    if (
      r.direct === null ||
      !Number.isFinite(s.budget) ||
      r.direct > s.budget ||
      f.currency !== 'USD'
    )
      issues.push('Direct costs must fit the USD cash budget.');
    if (f.hours !== b.hours) issues.push('Align production hours with the economic assumptions.');
  }
  return result(issues, 'Ready for editorial review');
}
export function evaluateDecisionEligibility(q: Context, p: Plan) {
  const issues = validateGrowthPlaybook(q, p).issues;
  if (Object.values(p.decision).some((t) => !t.trim()))
    issues.push('Record alternatives, trade-offs and rationale.');
  if (!p.acknowledged)
    issues.push('Acknowledge evidence limitations, risks and economic assumptions.');
  if (!Number.isFinite(Date.parse(p.reviewDate)) || p.reviewDate <= day(q.s))
    issues.push('Set a future review date.');
  if (
    p.status !== 'Approved' &&
    p.supersedes &&
    (!decisionByRef(q.s, p.supersedes) || q.s.retired.includes(p.supersedes))
  )
    issues.push('The decision being revised is no longer active.');
  return result(issues, 'Eligible for human approval');
}
export function reviewHypothesis(q: Context, reject = false) {
  const { s } = q,
    h = s.draft.plan?.hypothesis;
  if (!h) return deny('No draft.');
  if (reject) {
    s.rejected.push(lock({ ...h, status: 'Rejected' }));
    addEvent(s, 'Hypothesis rejected', ref(h), h.reasoning['Primary hypothesis'], [
      h.objective,
      ...h.evidence.map((e) => e.source.entityId),
    ]);
    s.draft.plan = null;
    seal(s);
    return yes('Rejected hypothesis retained in the log.');
  }
  const check = validateHypothesisEvidence(q, h);
  if (!check.ok) return check;
  h.status = h.status === 'Draft' ? 'Under Review' : 'Ready to test';
  return yes(h.status);
}
export function submitDecision(q: Context) {
  const p = q.s.draft.plan;
  if (!p) return deny('No draft.');
  const check = evaluateDecisionEligibility(q, p);
  if (!check.ok) return check;
  p.status = 'Under Review';
  p.playbook.status = 'Under Review';
  return yes('Under review. Approval pins this exact plan and scenario.');
}
export function decide(q: Context, status: 'Approved' | 'Deferred' | 'Rejected') {
  const { s } = q,
    p = s.draft.plan;
  if (!p || !same(s, p.hypothesis) || !scoped(q)) return deny('Select an active proposal.');
  const prior = p.supersedes ? decisionByRef(s, p.supersedes) : null;
  const o = s.objectives.find((x) => ref(x) === p.hypothesis.objective);
  const scenario = s.draft.scenarios.find((f) => f.label === p.scenario);
  if (!scenario || !o || !same(s, o) || !same(s, scenario) || !p.decision.Rationale.trim())
    return deny('Choose an objective and scenario and supply a rationale.');
  if (status === 'Approved') {
    if (p.status !== 'Under Review') return deny('Submit the decision for review first.');
    const check = evaluateDecisionEligibility(q, p);
    if (!check.ok) return check;
  }
  const id = prior?.id ?? 'DEC-' + ++s.sequence;
  const n = (s.decisions.findLast((r) => r.id === id)?.revision ?? 0) + 1;
  const r: InterventionDecision = lock({
    ...version(s, id, s.now, n),
    status,
    plan: { ...p, status, playbook: { ...p.playbook, status } },
    doctrine: p.hypothesis.doctrine,
    objective: o,
    scenario,
    evidence: p.hypothesis.evidence,
    reviewer: 'Demo editor',
    reason: p.decision.Rationale,
    approvedAt: status === 'Approved' ? s.now : null,
  });
  if (prior && status === 'Approved') {
    s.retired.push(ref(prior));
    addEvent(s, 'Strategic decision superseded', ref(prior), r.reason, [ref(r)]);
  }
  s.activeDecision = ref(r);
  s.activePacket = '';
  recordDecision(s, r, [
    r.doctrine,
    ref(o),
    ref(r.plan.hypothesis),
    ref(r.plan.playbook),
    ref(scenario),
    ...r.evidence.map((z) => z.source.entityId),
  ]);
  s.draft.plan = null;
  return yes(ref(r) + ' · ' + status);
}
export function recordDecision(s: Desk, r: StrategicDecision, refs: string[]) {
  if (!same(s, r) || s.decisions.some((d) => ref(d) === ref(r)))
    throw Error('Invalid decision revision');
  s.decisions.push(lock(r));
  addEvent(s, 'Decision ' + r.status.toLowerCase(), ref(r), r.reason, refs);
  seal(s);
}
export function decisionState(s: Desk, r: InterventionDecision) {
  if (s.retired.includes(ref(r)))
    return interventions(s).some((z) => z.plan.supersedes === ref(r) && z.status === 'Approved')
      ? 'Superseded'
      : 'Stopped';
  if (
    r.status === 'Approved' &&
    s.log.findLast(
      (e) => e.target === ref(r) && ['Continue', 'Await more evidence'].includes(e.kind),
    )?.kind === 'Await more evidence'
  )
    return 'Awaiting evidence';
  return r.status;
}
export function evaluateDecisionFreshness(q: Context, r: InterventionDecision) {
  const { s } = q;
  if (!same(s, r) || !scoped(q) || s.retired.includes(ref(r)) || r.status !== 'Approved')
    return deny('This decision is inactive or outside the current scope.');
  const issues = evaluateDecisionEligibility(q, r.plan).issues;
  if (
    canonical(r.scenario) !==
    canonical(s.draft.scenarios.find((f) => f.label === r.scenario.label) ?? null)
  )
    issues.push('Financial assumptions changed.');
  if (s.outcomes.some((z) => z.decision === ref(r) && z.result.validity === 'not-supported'))
    issues.push('A reviewed result did not support the hypothesis.');
  return result(issues, 'Current');
}
