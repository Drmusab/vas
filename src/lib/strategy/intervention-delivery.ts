import { buildLearningFeedbackProposal } from './intervention-insights.ts';
import { canonical } from '../channels/publishing/contract.ts';
import { addEvent, deny, lock, ref, result, same, yes, type Desk } from './domain.ts';
import {
  evaluateReadinessStage,
  isHead,
  lastEvent,
  lookup,
  receiptsFor,
  reviewOf,
  status,
} from './intervention-rules.ts';
import type {
  GrowthInterventionPlan as Plan,
  InterventionHandoff as Packet,
  Operation,
  Response,
} from './intervention.ts';

export function buildInterventionHandoff(
  s: Desk,
  p: Plan,
  operation: Operation,
  stepId: string,
): Packet | null {
  const deploy = operation === 'Deployment',
    step = p.steps.find((x) => x.id === stepId),
    r = reviewOf(s, p);
  if (deploy && (!step || step.owner === 'Strategy')) return null;
  const target = {
    Evidence: ['Research Lab', 'Evidence request', 'Request source notes and audience context.'],
    Capability: [
      'AI System',
      'Capability review',
      'Review the required output contracts and fallback authority.',
    ],
    'Protocol design': [
      'Analyze / Experiments',
      'Protocol',
      'Review ' + p.measurement.metric + ', baseline, sample and guardrail.',
    ],
    Learning: [
      'Analyze / Learning',
      'Learning candidate',
      buildLearningFeedbackProposal(s, p) ??
        'Review the evaluated pilot and record a follow-up first.',
    ],
  } as const;
  const [destination, output, spec] =
    operation === 'Deployment' && step
      ? ([step.owner, step.output, step.spec] as const)
      : target[operation === 'Deployment' ? 'Evidence' : operation];
  const stage = deploy ? 'Deployment' : 'Preparation',
    checks = evaluateReadinessStage(s, p, stage);
  const identity = deploy ? step!.id : operation;
  return {
    workspaceId: p.workspaceId,
    channelRef: p.channelRef,
    id: [p.workspaceId, p.channelRef, ref(p), destination, identity, operation]
      .map(encodeURIComponent)
      .join('|'),
    title: p.plan.Title,
    sourceEntityRef: ref(p),
    step: identity,
    decision: p.decision,
    commitment: p.commitment,
    destination,
    output,
    operation,
    payloadSummary: spec,
    context: [p.thesis, p.opportunity, p.knowledge, p.measurement.protocol, p.envelope],
    prerequisites: deploy ? step!.prerequisites : [],
    receipts: checks.checks,
    authority: deploy ? (r?.authorization ?? '') : 'LOCAL-PREPARATION · ' + p.decision,
    expected: deploy ? step!.receipt : destination + ' reviewed response',
    limit: 'Simulated request only · ' + p.scope + ' · no publishing or reservation',
    createdAt: s.now,
    requiresHumanReview: true,
    isSimulated: true,
  };
}
export const checkDuplicateHandoff = (s: Desk, h: Packet) =>
  s.books.packets.some((z) => z.id === h.id);
export function validateInterventionHandoff(s: Desk, h: Packet) {
  const p = lookup(s, h.sourceEntityRef);
  if (
    !p ||
    !same(s, h) ||
    !isHead(s, p) ||
    !same(s, p) ||
    ['Archived', 'Rejected', 'Superseded'].includes(status(s, p))
  )
    return deny('Select a current in-scope revision.');
  if (checkDuplicateHandoff(s, h)) return deny('Identical request already submitted.');
  const expected = buildInterventionHandoff(s, p, h.operation, h.step);
  if (!expected || canonical(expected) !== canonical(h) || !h.authority)
    return deny('Packet or permission changed. Review a fresh preview.');
  const checks = evaluateReadinessStage(
    s,
    p,
    h.operation === 'Deployment' ? 'Deployment' : 'Preparation',
  );
  if (!checks.ok) return checks;
  if (h.operation === 'Learning' && !buildLearningFeedbackProposal(s, p))
    return deny('A reviewed result and human follow-up are required.');
  return yes('Eligible for local submission');
}
export function submitInterventionHandoff(s: Desk, h: Packet) {
  const valid = validateInterventionHandoff(s, h);
  if (!valid.ok) return valid;
  s.books.packets.push(lock(h));
  logEvent(s, h, 'Proposed');
  return yes('Simulated request proposed to ' + h.destination);
}
function logEvent(s: Desk, h: Packet, action: Response) {
  const i = s.books.events.length + 1;
  const issuer =
    action === 'Cancellation requested' || action === 'Proposed' ? 'Strategy' : h.destination;
  const evidence =
    action === 'Completed'
      ? h.expected + ' · ' + h.payloadSummary
      : action === 'Outcome unknown'
        ? 'No conclusive owner response'
        : issuer + ' · ' + action;
  s.books.events.push(lock({ id: 'ACK-' + i, packet: h.id, action, issuer, at: s.now, evidence }));
  addEvent(s, 'Handoff ' + action, h.sourceEntityRef, evidence, [h.id, 'ACK-' + i]);
}
export function projectHandoffStatus(s: Desk, h: Packet) {
  const events = s.books.events.filter((e) => e.packet === h.id);
  const action = events.at(-1)?.action;
  const prior = events.findLast(
    (e) => e.action === 'In progress' || e.action === 'Accepted' || e.action === 'Proposed',
  );
  return {
    state:
      action === 'Cancellation rejected'
        ? (prior?.action ?? 'Outcome unknown')
        : (action ?? ('Draft' as const)),
    events,
  };
}
const transitions: Record<Response, Response[]> = {
  Proposed: ['Accepted', 'Returned', 'Rejected', 'Cancellation requested', 'Outcome unknown'],
  Accepted: ['In progress', 'Cancellation requested', 'Outcome unknown'],
  'In progress': ['Completed', 'Failed', 'Cancellation requested', 'Outcome unknown'],
  'Cancellation requested': ['Cancellation accepted', 'Cancellation rejected', 'Outcome unknown'],
  'Cancellation accepted': ['Cancelled', 'Outcome unknown'],
  'Outcome unknown': ['Accepted', 'Failed', 'Cancellation requested'],
  'Cancellation rejected': [],
  Completed: [],
  Rejected: [],
  Returned: [],
  Failed: [],
  Cancelled: [],
};
export function allowedResponses(s: Desk, h: Packet) {
  const state = projectHandoffStatus(s, h).state;
  return state === 'Draft' ? [] : transitions[state];
}
export function validateCancellationState(s: Desk, h: Packet, action: Response) {
  return result(
    allowedResponses(s, h).includes(action) ? [] : ['A matching owner receipt is required.'],
  );
}
export function receive(s: Desk, h: Packet, action: Response) {
  if (
    !same(s, h) ||
    !s.books.packets.some((x) => canonical(x) === canonical(h)) ||
    !validateCancellationState(s, h, action).ok
  )
    return deny('Invalid receiving-module transition.');
  logEvent(s, h, action);
  return yes('Simulation · ' + h.destination + ' · ' + action);
}
export function buildOutcomeReview(s: Desk, p: Plan) {
  const items = receiptsFor(s, p).filter((x) => x.operation === 'Deployment'),
    events = items.map((x) => lastEvent(s, x.id)),
    states = items.map((h) => projectHandoffStatus(s, h).state);
  const target = p.steps.filter((x) => x.owner !== 'Strategy');
  const execution = states.includes('Outcome unknown')
    ? 'Unknown'
    : !states.length
      ? 'Not started'
      : states.every((z) => z === 'Cancelled')
        ? 'Cancelled'
        : states.includes('Failed')
          ? 'Failed'
          : states.includes('Completed')
            ? target.every((x) =>
                items.some((h) => h.step === x.id && lastEvent(s, h.id)?.action === 'Completed'),
              )
              ? 'Completed'
              : 'Partially completed'
            : states.some((x) =>
                  ['In progress', 'Cancellation requested', 'Cancellation accepted'].includes(x),
                )
              ? 'In progress'
              : 'Not started';
  const e = s.books.evaluations.findLast((z) => z.plan === ref(p));
  const evaluation = e
    ? (
        {
          supported: 'Supported',
          'not-supported': 'Contradicted',
          inconclusive: 'Inconclusive',
          invalid: 'Inconclusive',
          'needs-replication': 'Inconclusive',
        } as const
      )[e.result.validity]
    : execution === 'Completed'
      ? 'Awaiting evidence'
      : items.some((x, i) => x.output === 'Evaluation' && states[i] === 'In progress')
        ? 'Under evaluation'
        : 'Not evaluated';
  return { execution, evaluation, guard: e?.guard ?? 'Unknown', e, items, events };
}
