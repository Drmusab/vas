import { reviewedExperiment } from '../analyze/strategy-references.ts';
import { addEvent, deny, lock, ref, same, yes, type Desk } from './domain.ts';
import {
  isHead,
  status,
  evaluateKnowledgeApplicability,
  receiptsFor,
  lastEvent,
} from './intervention-rules.ts';
import { buildOutcomeReview } from './intervention-delivery.ts';
import { closeIntervention } from './intervention-review.ts';
import type { GrowthInterventionPlan as Plan, Evaluation, FollowUp } from './intervention.ts';

function editable(s: Desk, p: Plan) {
  return (
    same(s, p) &&
    isHead(s, p) &&
    status(s, p) !== 'Archived' &&
    !s.books.denied &&
    s.allocation.governance === 'Allowed'
  );
}
export function loadReviewedOutcome(
  s: Desk,
  p: Plan,
  validity: Parameters<typeof reviewedExperiment>[3],
  guard: Evaluation['guard'],
) {
  const view = buildOutcomeReview(s, p);
  if (
    !editable(s, p) ||
    view.execution !== 'Completed' ||
    view.e ||
    s.derivedPermission !== 'Allowed'
  )
    return deny('A completed in-scope pilot and permission to inspect evidence are required.');
  const result = reviewedExperiment(s.workspaceId, s.channelRef, ref(p), validity);
  if (!result || result.experimentDesignRef.entityId !== p.measurement.protocol)
    return deny('No reviewed result for this protocol.');
  const app = evaluateKnowledgeApplicability(s, p);
  s.books.evaluations.push(
    lock({
      plan: ref(p),
      result,
      guard,
      at: s.now,
      consumption: p.envelope + ' · actual effort unknown',
      context: [app.state, s.books.language, s.books.niche, p.adaptation, ...app.evidence].join(
        ' · ',
      ),
    }),
  );
  addEvent(s, 'Reviewed sample outcome', ref(p), validity + ' · ' + guard, [
    result.id,
    result.evidencePassportId,
  ]);
  return yes('Simulated result loaded. Tier and allocations unchanged.');
}
export type Proposal = Pick<
  FollowUp,
  'action' | 'notes' | 'worked' | 'failed' | 'confounders' | 'risks' | 'resources' | 'next'
>;
export function recordFollowUp(s: Desk, p: Plan, input: Proposal) {
  if (!editable(s, p) || Object.values(input).some((x) => !x.trim()))
    return deny('A current editable plan, permission and complete review notes are required.');
  const { execution, evaluation, guard, e } = buildOutcomeReview(s, p);
  if (
    ['Replicate', 'Propose escalation'].includes(input.action) &&
    (evaluation !== 'Supported' || guard !== 'Compliant')
  )
    return deny(
      'Further evidence and compliant guardrails are required before proposing expansion.',
    );
  const outstanding = receiptsFor(s, p)
    .filter((h) => !['Completed', 'Cancelled'].includes(lastEvent(s, h.id)?.action ?? ''))
    .map((h) => h.id + ' · ' + lastEvent(s, h.id)?.action);
  const followup = lock({
    ...input,
    plan: ref(p),
    at: s.now,
    execution,
    evaluation,
    guard,
    outstanding,
    result: e?.result.id ?? null,
  });
  s.books.followups.push(followup);
  addEvent(s, 'Follow-up · ' + input.action, ref(p), input.notes, [
    p.measurement.protocol,
    ...outstanding,
  ]);
  if (input.action === 'Close') closeIntervention(s, p);
  return yes(
    input.action === 'Close'
      ? 'Closed locally. Existing handoffs remain independent.'
      : 'Proposal logged. A new revision or authority requires separate review.',
  );
}
