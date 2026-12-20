import { addEvent, clone, deny, lock, ref, same, yes, type Desk } from './domain.ts';
import { pilotMetric, learningSamples } from '../analyze/intervention-references.ts';
import { compose, mandates } from './intervention-source.ts';
import {
  current,
  isHead,
  lookup,
  status,
  evaluateKnowledgeApplicability,
  evaluateReadinessStage,
  validateInterventionPrerequisites,
  validatePlanApproval,
  validateCapabilitySubstitution,
  validateStrategicReferences,
} from './intervention-rules.ts';
import type { GrowthInterventionPlan as Plan, Proof, ReviewStatus } from './intervention.ts';

export function selectPlan(s: Desk, id: string) {
  const b = s.books;
  b.selected = id;
  b.undo = [];
  b.redo = [];
  b.brief = false;
  s.notice = '';
}
export function startPlan(s: Desk, commitment: string, knowledge?: string) {
  const m = mandates(s).find((x) => x.proposal === commitment),
    b = s.books;
  if (
    !m ||
    m.issue ||
    b.withdrawn ||
    !same(s, m) ||
    !s.objectives.some((o) => ref(o) === m.objective)
  )
    return deny('Choose a current approved commitment in this channel.');
  const n = m.family === 'PB-05' ? 14 : 15;
  const code = 'GP-0' + n;
  const p = compose(
    s,
    m,
    b.heads[code] ? 'GP-' + String(Object.keys(b.heads).length + 16).padStart(3, '0') : code,
  );
  if (knowledge) {
    if (!learningSamples(s).some((x) => x.family === p.family && x.knowledge.id === knowledge))
      return deny('Incompatible knowledge reference.');
    p.knowledge = knowledge;
    p.steps.forEach((t) => (t.knowledge = knowledge));
  }
  const valid = validateStrategicReferences(s, p);
  if (!valid.ok) return valid;
  b.plans.push(lock(p));
  b.heads[p.id] = ref(p);
  selectPlan(s, p.id);
  addEvent(s, 'Intervention draft', ref(p), p.plan.Title, [p.decision, p.commitment, p.knowledge]);
  return yes('Playbook draft started · ' + ref(p));
}
function record(s: Desk, p: Plan, state: ReviewStatus, reason: string, receipts: string[] = []) {
  const id = 'REV-' + ref(p) + '-' + (s.books.history.length + 1);
  s.books.history.push(
    lock({
      workspaceId: s.workspaceId,
      channelRef: s.channelRef,
      id,
      plan: ref(p),
      decision: p.decision,
      commitment: p.commitment,
      scope: p.scope,
      status: state,
      reviewer: 'Demo strategy editor',
      reason,
      at: s.now,
      expires: p.due,
      authorization: 'LOCAL-' + id,
      receipts,
    }),
  );
  addEvent(s, 'Intervention ' + state, ref(p), reason, [id, p.decision, p.commitment]);
}
export function closeIntervention(s: Desk, p: Plan) {
  const followup = s.books.followups.at(-1);
  if (
    followup?.plan === ref(p) &&
    followup.action === 'Close' &&
    isHead(s, p) &&
    status(s, p) !== 'Archived'
  ) {
    record(s, p, 'Archived', followup.notes, followup.outstanding);
  }
}
export function savePlan(s: Desk, input: Plan, reason: string) {
  const b = s.books,
    prior = current(s);
  if (
    !prior ||
    !isHead(s, prior) ||
    ref(input) !== ref(prior) ||
    !same(s, input) ||
    status(s, prior) === 'Archived' ||
    input.commitment !== prior.commitment
  )
    return deny('Select an editable current revision.');
  const p = clone(input),
    order = validateInterventionPrerequisites(p.steps);
  if (!order.ok) return order;
  if (
    !Number.isSafeInteger(p.minutes) ||
    p.minutes <= 0 ||
    !Number.isSafeInteger(p.measurement.window) ||
    p.measurement.window <= 0
  )
    return deny('Use positive whole minutes and observation days.');
  if (!reason.trim()) return deny('Describe this revision.');
  const state = status(s, prior);
  p.previous = ref(prior);
  p.revision = Math.max(...b.plans.filter((z) => z.id === p.id).map((z) => z.revision)) + 1;
  p.createdAt = s.now;
  p.summary = reason;
  if (p.mechanism !== prior.mechanism) p.hypothesis = 'H-' + p.id + ' v' + p.revision;
  p.measurement.revision = p.revision;
  p.measurement.createdAt = s.now;
  p.measurement.hypothesis = p.hypothesis;
  p.measurement.protocol = 'EXP-' + ref(p);
  p.plan.Intervention = p.scope;
  p.plan.Actions = p.steps.map((z) => z.intent).join(' · ');
  p.plan.Evaluation = p.measurement.criterion;
  p.plan.Owners = [...new Set(p.steps.map((z) => z.owner))].join(', ');
  p.plan.Deliverables = p.steps.map((z) => z.output).join(', ');
  for (const step of p.steps) {
    step.knowledge = p.knowledge;
    step.limit = p.scope;
    step.rationale = p.mechanism;
    step.receipt = step.owner + ' · reviewed ' + step.output.toLowerCase();
  }
  if (state === 'Draft') b.undo.push(ref(prior));
  else {
    b.undo = [];
    if (state === 'Approved' || state === 'Under review')
      record(s, prior, 'Superseded', 'Revised as ' + ref(p));
  }
  b.redo = [];
  b.plans.push(lock(p));
  b.heads[p.id] = ref(p);
  addEvent(s, 'Intervention revision', ref(p), reason, [ref(prior)]);
  return yes('Saved ' + ref(p) + ' · review required');
}
export function undoPlan(s: Desk, redo = false) {
  const b = s.books,
    p = current(s),
    from = redo ? b.redo : b.undo,
    other = redo ? b.undo : b.redo;
  const prev = lookup(s, from.at(-1) ?? '');
  if (!p || !prev || p.id !== prev.id || status(s, p) !== 'Draft' || status(s, prev) !== 'Draft')
    return;
  from.pop();
  other.push(ref(p));
  b.heads[p.id] = ref(prev);
  s.notice = '';
}
export function loadProofs(s: Desk, p: Plan, baselineOnly = false) {
  if (
    !isHead(s, p) ||
    status(s, p) === 'Archived' ||
    s.books.denied ||
    s.permission !== 'Allowed' ||
    s.sharePermission !== 'Allowed' ||
    s.derivedPermission !== 'Allowed'
  )
    return deny('Review permission or current revision required.');
  const metric = pilotMetric(s, p.family),
    b = s.books;
  const add = (type: Proof['type'], issuer: Proof['issuer'], evidence: string) => {
    const id = 'R-' + type + '-' + ref(p) + '-' + (b.proofs.length + 1);
    b.proofs.push(
      lock({
        workspaceId: s.workspaceId,
        channelRef: s.channelRef,
        id,
        plan: ref(p),
        type,
        issuer,
        evidence,
        at: s.now,
        expires: new Date(
          Math.min(Date.parse(p.due), Date.parse(s.now) + 7 * 86400000),
        ).toISOString(),
      }),
    );
  };
  const count = b.proofs.length;
  if (
    metric &&
    !b.metricMissing &&
    s.signal === 'Available' &&
    !s.newConflict &&
    s.window === 28 &&
    p.measurement.window === 28 &&
    p.measurement.population === metric.metric.eligiblePopulation
  ) {
    add(
      'Baseline',
      'Analyze / Experiments',
      metric.baseline.entityId + '@' + metric.baseline.revisionId,
    );
    if (!baselineOnly) add('Protocol', 'Analyze / Experiments', p.measurement.protocol);
  }
  if (!baselineOnly) {
    if (evaluateKnowledgeApplicability(s, p).canReview)
      add('Applicability', 'Analyze / Learning', p.knowledge + ' · ' + b.language);
    if (s.allocation.production === 'Allowed') add('Feasibility', 'Production Plan', p.envelope);
    if (s.skillState === 'Ready') add('Capabilities', 'AI System', p.skillRevision);
    for (const id of p.human)
      if (validateCapabilitySubstitution(s, p, id).ok) add('Substitute', 'Strategy', id);
  }
  if (count === b.proofs.length) return deny('No compatible reviewed sample.');
  addEvent(
    s,
    'Simulated review receipts',
    ref(p),
    'Local scope only',
    b.proofs.slice(count).map((z) => z.id),
  );
  return yes('Loaded ' + (b.proofs.length - count) + ' simulated receipts for ' + ref(p));
}
export function reviewPlan(
  s: Desk,
  p: Plan,
  next: 'Approved' | 'Rejected' | 'Deferred' | 'Under review' | 'Needs context' | 'Archived',
  note: string,
) {
  const prev = status(s, p);
  if (!isHead(s, p) || prev === 'Archived' || !note.trim())
    return deny('A current revision and review note are required.');
  if (
    next === 'Approved' ||
    next === 'Rejected' ||
    next === 'Deferred' ||
    next === 'Needs context'
  ) {
    if (prev !== 'Under review') return deny('Submit this revision for review first.');
  } else if (next === 'Under review' && prev !== 'Draft')
    return deny('Revise the plan before resubmitting.');
  if (next === 'Archived' && s.books.packets.some((h) => h.sourceEntityRef === ref(p)))
    return deny('Record the disposition of prior requests in Outcomes.');
  if (
    next === 'Archived' &&
    prev !== 'Draft' &&
    prev !== 'Rejected' &&
    prev !== 'Deferred' &&
    prev !== 'Needs context'
  )
    return deny('Use outcome review to close approved plans.');
  const r =
    next === 'Approved' ? validatePlanApproval(s, p) : evaluateReadinessStage(s, p, 'Composition');
  if ((next === 'Approved' || next === 'Under review') && !r.ok) return r;
  if (
    next === 'Approved' &&
    s.books.packets.some((x) => x.sourceEntityRef === ref(p) && x.operation === 'Deployment')
  )
    return deny('Prepare a new revision.');
  s.books.checks.push(...r.checks.map(lock));
  record(
    s,
    p,
    next,
    note,
    r.checks.map((z) => z.id),
  );
  s.books.undo = [];
  s.books.redo = [];
  return yes(ref(p) + ' · ' + next + ' · local review');
}
