import { reviewedExperiment } from '../analyze/strategy-references.ts';
import { evidenceAllowed } from './assessment.ts';
import {
  decisionByRef,
  decisionState,
  draftHypothesis,
  evaluateDecisionFreshness,
} from './decisions.ts';
import {
  addEvent,
  deny,
  destinations,
  handoffStates,
  lock,
  ref,
  same,
  yes,
  type Context,
  type Destination,
  type Handoff,
  type InterventionDecision,
  type Outcome,
  type responses,
} from './domain.ts';

const actions: Record<Destination, string> = {
  'Series Studio': 'Develop a series direction',
  'Analyze / Experiments': 'Review a proposed test',
  'Research Lab': 'Investigate the evidence gap',
  'Idea Lab': 'Consider a content brief',
  'Pre-Production': 'Review production requirements',
  'Channels / Distribution': 'Assess distribution options',
  Calendar: 'Review timing and capacity',
  'AI System': 'Review a bounded capability request',
};
export function buildProductionHandoff(
  r: InterventionDecision,
  target: Destination,
  id: string,
  now: string,
): Handoff {
  const b = r.plan.playbook.plan,
    h = r.plan.hypothesis;
  return {
    id,
    workspaceId: r.workspaceId,
    channelRef: r.channelRef,
    target,
    destinationHref: destinations[target],
    stage: 'Draft',
    createdAt: now,
    sourceEntityRef: ref(r),
    title: actions[target],
    requiresHumanReview: true,
    objective: ref(r.objective) + ' · ' + r.objective.outcome,
    payloadSummary:
      target === 'Research Lab'
        ? h.reasoning['Missing information']
        : target === 'AI System'
          ? r.plan.playbook.required + ' · ' + b.Actions
          : b.Intervention,
    deliverables: b.Deliverables,
    constraints: r.objective.constraint + ' · ' + b.Prerequisites + ' · ' + b['Stop conditions'],
    authority: 'Human review by ' + target + ' required. No execution permission.',
    criteria: b.Evaluation,
    evidence: r.evidence.filter((e) => e.relation !== 'Context').map((e) => e.source),
    experiment: null,
  };
}
export function buildExperimentHandoff(r: InterventionDecision, id: string, now: string): Handoff {
  const h = r.plan.hypothesis,
    b = r.plan.playbook.plan;
  return {
    ...buildProductionHandoff(r, 'Analyze / Experiments', id, now),
    experiment: {
      hypothesis: ref(h) + ' · ' + h.reasoning['Primary hypothesis'],
      intervention: b.Intervention,
      metric: r.evidence[0].metric,
      baseline: r.objective.baseline,
      population: r.evidence[0].population,
      direction: r.plan.decision['Expected direction'],
      confounders: h.reasoning.Confounders,
      stop: b['Stop conditions'],
      required: h.reasoning['Missing information'],
    },
  };
}
export function gate(q: Context, r: InterventionDecision, target?: Destination) {
  const check = evaluateDecisionFreshness(q, r);
  if (!check.ok) return check;
  if (
    !r.evidence.filter((e) => e.relation !== 'Context').every((e) => evidenceAllowed(q.s, e, true))
  )
    return deny('Sharing permission is missing. Keep this decision local.');
  if (
    decisionState(q.s, r) === 'Awaiting evidence' &&
    target !== 'Analyze / Experiments' &&
    target !== 'Research Lab'
  )
    return deny('Waiting for evidence. Only research and experiment requests are available.');
  return yes('Eligible for simulated handoff');
}
export function prepare(q: Context, target: Destination) {
  const { s } = q,
    r = decisionByRef(s, s.activeDecision);
  if (!r) return deny('Select a decision.');
  const check = gate(q, r, target);
  if (!check.ok) return check;
  const id = 'BRIEF-' + ++s.sequence;
  const packet =
    target === 'Analyze / Experiments'
      ? buildExperimentHandoff(r, id, s.now)
      : buildProductionHandoff(r, target, id, s.now);
  s.packets.push(lock(packet));
  s.activePacket = id;
  addEvent(s, 'Handoff drafted', id, target, [ref(r)]);
  return yes('Draft ready for local review.');
}
export function advance(q: Context, sendBack = false) {
  const { s } = q,
    i = s.packets.findIndex((z) => z.id === s.activePacket),
    p = s.packets[i],
    r = decisionByRef(s, s.activeDecision);
  if (
    !p ||
    !r ||
    !same(s, p) ||
    p.sourceEntityRef !== ref(r) ||
    ['Accepted', 'Returned'].includes(p.stage)
  )
    return deny('No pending handoff for this decision.');
  const check = gate(q, r, p.target);
  if (!sendBack && !check.ok) return check;
  const stage = sendBack ? 'Returned' : handoffStates[handoffStates.indexOf(p.stage) + 1];
  s.packets[i] = lock({ ...p, stage });
  addEvent(s, 'Handoff · ' + stage, p.id, p.target, [ref(r)]);
  return yes('Local simulation · ' + stage);
}
export function loadOutcome(q: Context, validity: 'supported' | 'not-supported' | 'inconclusive') {
  const { s } = q,
    p = s.packets.find((z) => z.id === s.activePacket),
    r = decisionByRef(s, s.activeDecision);
  if (
    !p ||
    !r ||
    !same(s, p) ||
    p.sourceEntityRef !== ref(r) ||
    p.stage !== 'Accepted' ||
    !p.experiment ||
    s.outcomes.some((z) => z.packet === p.id)
  )
    return deny('Select an accepted experiment without a result.');
  const check = gate(q, r, p.target);
  if (!check.ok) return check;
  const result = reviewedExperiment(s.workspaceId, s.channelRef, p.id, validity);
  if (!result) return deny('No reviewed outcome for this scope.');
  const row: Outcome = {
    workspaceId: s.workspaceId,
    channelRef: s.channelRef,
    decision: ref(r),
    packet: p.id,
    result,
    summary: result.validityFindings[0],
    learning:
      validity === 'inconclusive'
        ? null
        : {
            workspaceId: s.workspaceId,
            entityId: 'LEARN-' + p.id,
            revisionId: 'r1',
            module: 'Analyze / Learning',
          },
  };
  s.outcomes.push(lock(row));
  addEvent(s, 'Outcome reviewed', ref(r), row.summary, [result.id]);
  return yes(row.summary);
}
export function respond(q: Context, action: (typeof responses)[number]) {
  const { s } = q,
    r = decisionByRef(s, s.activeDecision);
  const outcome = s.outcomes.findLast((z) => same(s, z) && z.decision === s.activeDecision);
  if (!r || !outcome || s.retired.includes(ref(r)) || s.derivedPermission !== 'Allowed')
    return deny('Select an active decision with an authorized reviewed outcome.');
  if (
    action === 'Continue' &&
    (outcome.result.validity !== 'supported' || !evaluateDecisionFreshness(q, r).ok)
  )
    return deny('Continuing requires current supporting evidence.');
  if (action === 'Stop') s.retired.push(ref(r));
  if (action === 'Revise' || action === 'Supersede' || action === 'Request another experiment') {
    const check =
      action === 'Request another experiment'
        ? prepare(q, 'Analyze / Experiments')
        : draftHypothesis(q, r);
    if (!check.ok) return check;
  }
  addEvent(s, action, ref(r), outcome.summary, [outcome.result.id]);
  return yes(action + ' recorded against ' + outcome.result.id);
}
