import {
  loadReviewedOutcome,
  recordFollowUp,
  type Proposal,
} from '../src/lib/strategy/intervention-outcome.ts';
import {
  buildLearningFeedbackProposal,
  calculateInterventionDelta,
  calculateInterventionRevisionDiff,
  evaluateStopConditions,
} from '../src/lib/strategy/intervention-insights.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createChannelsFixtureDataset } from '../src/lib/channels/fixtures.ts';
import { createDesk } from '../src/lib/strategy/fixtures.ts';
import * as f from '../src/lib/strategy/intervention-review.ts';
import * as r from '../src/lib/strategy/intervention-rules.ts';
import * as d from '../src/lib/strategy/intervention-delivery.ts';
import { clone, ref, type Desk } from '../src/lib/strategy/domain.ts';
import { mandates, skill } from '../src/lib/strategy/intervention-source.ts';
import {
  createCommitmentProposal,
  advanceProposal,
  reviewCommitment,
  selectedProposal,
} from '../src/lib/strategy/allocation-workflow.ts';
import {
  buildCommitmentReviewHandoff,
  submitHandoff,
} from '../src/lib/strategy/allocation-handoffs.ts';
function desk() {
  return createDesk(createChannelsFixtureDataset(), 'ws-ai-learning-demo', 'CHN-YT-MAIN');
}
function draft(index = 0) {
  const s = desk();
  assert.ok(f.startPlan(s, mandates(s)[index].proposal).ok);
  return s;
}
function ready(index = 0) {
  const s = draft(index),
    input = clone(r.current(s)!);
  input.adaptation = 'Review the language with a beginner.';
  input.human = [r.fallbackId(input)];
  assert.ok(f.savePlan(s, input, 'Local adaptation').ok);
  const p = r.current(s)!;
  assert.ok(f.loadProofs(s, p).ok);
  assert.ok(f.reviewPlan(s, p, 'Under review', 'Check').ok);
  assert.ok(f.reviewPlan(s, p, 'Approved', 'Scope reviewed').ok);
  return { s, p };
}
function send(s: Desk, id: string) {
  const h = d.buildInterventionHandoff(s, r.current(s)!, 'Deployment', id)!;
  assert.ok(d.submitInterventionHandoff(s, h).ok);
  return h;
}
test('An approved Growth Opportunities request is linked without changing its envelope', () => {
  const data = createChannelsFixtureDataset(),
    s = desk(),
    q = { s, d: data };
  s.loaded = true;
  assert.ok(createCommitmentProposal(q).ok);
  for (let i = 0; i < 2; i++) assert.ok(advanceProposal(q, selectedProposal(s)!).ok);
  assert.ok(reviewCommitment(q, selectedProposal(s)!, 'Approved', 'Pilot').ok);
  const h = buildCommitmentReviewHandoff(s, selectedProposal(s)!)!;
  assert.ok(submitHandoff(q, h).ok);
  assert.ok(f.startPlan(s, h.proposal).ok);
  assert.equal(r.current(s)!.decision, h.sourceEntityRef);
  assert.equal(r.current(s)!.minutes, 720);
});
for (const i of [0, 1])
  test('Reviewed pilot ' + i + ' is deterministic, immutable and scoped', () => {
    const { s, p } = ready(i);
    assert.deepEqual(p, ready(i).p);
    assert.ok(Object.isFrozen(p.steps[0]));
    assert.ok(r.evaluateReadinessStage(s, p, 'Deployment').ok);
    assert.equal(r.validateStrategicReferences(s, { ...p, workspaceId: 'outside' }).ok, false);
    s.books.withdrawn = true;
    assert.equal(r.evaluateReadinessStage(s, p, 'Deployment').ok, false);
  });
test('A stale or incompatible conditional source requires reassessment', () => {
  const { s, p } = ready();
  s.books.updated = true;
  assert.equal(r.evaluateKnowledgeApplicability(s, p).ok, false);
  s.books.updated = false;
  s.books.language = 'Arabic';
  assert.equal(r.evaluateKnowledgeApplicability(s, p).ok, false);
  s.books.niche = 'music';
  assert.equal(r.evaluateKnowledgeApplicability(s, p).state, 'Incompatible');
});
test('A scoped human substitution cannot override missing permissions or a different output', () => {
  const { s, p } = ready();
  s.optionalFailed = true;
  assert.ok(r.evaluateReadinessStage(s, p, 'Deployment').ok);
  s.books.missing = skill.goal;
  assert.equal(r.evaluateReadinessStage(s, p, 'Deployment').ok, false);
  const alt = clone(p);
  alt.steps[2].owner = 'Calendar';
  assert.equal(r.validateCapabilitySubstitution(s, alt, skill.series).ok, false);
  s.permission = 'Unknown';
  assert.equal(r.validateCapabilitySubstitution(s, p, skill.series).ok, false);
});
test('Capacity includes other plans and cannot silently add hours to a commitment', () => {
  const s = draft(),
    p = r.current(s)!;
  assert.equal(r.evaluateCapacityCompatibility(s, { ...p, minutes: 840 }).ok, false);
  assert.ok(f.startPlan(s, p.commitment).ok);
  assert.equal(r.evaluateCapacityCompatibility(s, p).remaining, -720);
  assert.equal(r.evaluateCapacityCompatibility(s, { ...p, minutes: 60 }).ok, false);
});
test('Unknown prerequisites and cycles cannot be saved', () => {
  const s = draft(),
    p = clone(r.current(s)!);
  for (const other of ['missing', 'S1', 'S6']) {
    p.steps[0].prerequisites = [other];
    assert.equal(f.savePlan(s, p, 'Invalid').ok, false);
  }
  assert.equal(s.books.plans.length, 1);
});
test('Preparatory authority can request a baseline while deployment stays blocked', () => {
  const s = draft(),
    p = r.current(s)!;
  assert.equal(r.validateMeasurementContract(s, p).ok, false);
  assert.equal(r.evaluateReadinessStage(s, p, 'Deployment').ok, false);
  for (const op of ['Evidence', 'Protocol design', 'Capability'] as const) {
    const h = d.buildInterventionHandoff(s, p, op, '')!;
    assert.ok(d.submitInterventionHandoff(s, h).ok);
    assert.ok(d.receive(s, h, 'Rejected').ok);
  }
  assert.equal(
    d.submitInterventionHandoff(s, d.buildInterventionHandoff(s, p, 'Deployment', 'S3')!).ok,
    false,
  );
});
test('Missing measurements, denial, stale receipts and editing each block approved dispatch', () => {
  const { s, p } = ready();
  for (const k of ['metricMissing', 'denied'] as const) {
    s.books[k] = true;
    assert.equal(r.evaluateReadinessStage(s, p, 'Deployment').ok, false);
    s.books[k] = false;
  }
  s.now = new Date(Date.parse(s.now) + 8 * 86400000).toISOString();
  assert.equal(r.evaluateReadinessStage(s, p, 'Deployment').ok, false);
  assert.ok(f.savePlan(s, { ...p, scope: 'New audience' }, 'Adapt').ok);
  assert.equal(r.evaluateApprovalFreshness(s, p).ok, false);
  assert.equal(r.status(s, r.current(s)!), 'Draft');
  assert.equal(r.proof(s, r.current(s)!, 'Baseline'), undefined);
});
test('Duplicate protection, distinct deliverables, partial cancellation and acceptance semantics', () => {
  const { s, p } = ready(),
    a = send(s, 'S1'),
    b = send(s, 'S4');
  assert.equal(a.destination, b.destination);
  assert.notEqual(a.id, b.id);
  assert.equal(d.submitInterventionHandoff(s, a).ok, false);
  assert.ok(d.receive(s, a, 'Accepted').ok);
  assert.notEqual(d.buildOutcomeReview(s, p).execution, 'Completed');
  assert.ok(d.receive(s, b, 'Cancellation requested').ok);
  assert.equal(d.projectHandoffStatus(s, b).state, 'Cancellation requested');
  assert.equal(d.receive(s, b, 'Cancelled').ok, false);
  assert.ok(d.receive(s, b, 'Cancellation accepted').ok);
  assert.ok(d.receive(s, b, 'Cancelled').ok);
  assert.notEqual(d.buildOutcomeReview(s, p).execution, 'Cancelled');
});
test('Promise integrity rejects exaggerated framing, edits are reversible before review', () => {
  const s = draft(1),
    p = r.current(s)!;
  assert.ok(f.savePlan(s, { ...p, packaging: 'Exaggerated' }, 'Test').ok);
  assert.equal(r.validateInterventionPlan(s, r.current(s)!).ok, false);
  f.undoPlan(s);
  assert.equal(ref(r.current(s)!), ref(p));
  f.undoPlan(s, true);
  assert.equal(r.current(s)!.packaging, 'Exaggerated');
});
const proposal: Proposal = {
  action: 'Request evidence',
  notes: 'Check again',
  worked: 'Known completion',
  failed: 'Window too short',
  confounders: 'Traffic',
  risks: 'Weak signal',
  resources: 'Verify actual hours',
  next: 'Review new observation',
};
function complete() {
  const { s, p } = ready();
  for (const step of p.steps.filter((z) => z.owner !== 'Strategy')) {
    const h = send(s, step.id);
    for (const state of ['Accepted', 'In progress', 'Completed'] as const)
      assert.ok(d.receive(s, h, state).ok);
  }
  return { s, p };
}
test('Completion alone cannot publish a lesson or imply a reviewed result', () => {
  const { s, p } = complete();
  assert.equal(d.buildOutcomeReview(s, p).evaluation, 'Awaiting evidence');
  assert.equal(buildLearningFeedbackProposal(s, p), null);
  assert.ok(loadReviewedOutcome(s, p, 'inconclusive', 'Unknown').ok);
  assert.equal(d.buildOutcomeReview(s, p).evaluation, 'Inconclusive');
  assert.equal(
    evaluateStopConditions(s, p).find((z) => z.category === 'Sample')?.state,
    'Insufficient evidence',
  );
  assert.equal(buildLearningFeedbackProposal(s, p), null);
  assert.equal(recordFollowUp(s, p, { ...proposal, action: 'Replicate' }).ok, false);
  assert.ok(recordFollowUp(s, p, proposal).ok);
  assert.match(buildLearningFeedbackProposal(s, p)!, /Traffic/);
  assert.ok(d.submitInterventionHandoff(s, d.buildInterventionHandoff(s, p, 'Learning', '')!).ok);
  assert.ok(recordFollowUp(s, p, { ...proposal, action: 'Close' }).ok);
  assert.equal(r.status(s, p), 'Archived');
  assert.equal(s.books.followups.at(-1)!.outstanding.length, 1);
  assert.equal(s.books.followups.at(-1)!.evaluation, 'Inconclusive');
});
test('Favorable results never scale or authorize a new tier', () => {
  const { s, p } = complete();
  assert.ok(loadReviewedOutcome(s, p, 'supported', 'Compliant').ok);
  assert.equal(r.current(s)!.tier, 'L2');
  assert.ok(recordFollowUp(s, p, { ...proposal, action: 'Propose escalation' }).ok);
  assert.ok(f.savePlan(s, { ...p, tier: 'L4' }, 'Scale request').ok);
  const next = r.current(s)!;
  assert.equal(r.validateEscalationProposal(s, next).ok, false);
  assert.ok(calculateInterventionRevisionDiff(p, next).some((row) => row.field === 'tier'));
  assert.equal(r.status(s, next), 'Draft');
  assert.equal(d.buildOutcomeReview(s, p).execution, 'Completed');
});
test('A positive assessment can coexist with a guardrail violation', () => {
  const { s, p } = complete();
  assert.ok(loadReviewedOutcome(s, p, 'supported', 'Violated').ok);
  assert.equal(recordFollowUp(s, p, { ...proposal, action: 'Replicate' }).ok, false);
  assert.equal(
    evaluateStopConditions(s, p).find((z) => z.category === 'Viewer value')!.state,
    'Triggered',
  );
  assert.equal(loadReviewedOutcome(s, p, 'supported', 'Compliant').ok, false);
});
test('Scoped path selection exposes the 10 changes and stays read only', () => {
  const s = draft(),
    p = r.current(s)!,
    snapshot = clone(s.books);
  const delta = calculateInterventionDelta(s, p);
  assert.equal(delta.rows.length, 10);
  assert.equal(delta.paths.find((x) => x.label === 'Prepare measurement')!.active, true);
  assert.deepEqual(snapshot, s.books);
});
test('Earlier requests remain outstanding and retain capacity on a revision', () => {
  const { s, p } = ready(),
    h = send(s, 'S3');
  assert.ok(d.receive(s, h, 'Accepted').ok);
  assert.ok(f.savePlan(s, { ...p, scope: 'Narrow example' }, 'Scope').ok);
  assert.equal(r.evaluateCapacityCompatibility(s, r.current(s)!).ok, false);
  assert.ok(d.receive(s, h, 'Cancellation requested').ok);
  assert.ok(d.receive(s, h, 'Cancellation rejected').ok);
  assert.equal(d.projectHandoffStatus(s, h).state, 'Accepted');
  assert.equal(r.evaluateCapacityCompatibility(s, r.current(s)!).ok, false);
});
test('Preparation and deployment reject tampering and unrelated scope', () => {
  const { s, p } = ready();
  const h = d.buildInterventionHandoff(s, p, 'Deployment', 'S3')!;
  for (const edit of [
    { workspaceId: 'elsewhere' },
    { payloadSummary: 'rewrite' },
    { authority: 'invented' },
    { receipts: [] },
  ]) {
    assert.equal(d.validateInterventionHandoff(s, { ...h, ...edit }).ok, false);
  }
  s.sharePermission = 'Unknown';
  assert.equal(r.evaluateReadinessStage(s, p, 'Preparation').ok, false);
});
test('Four of seven cannot bypass a failed mandatory receipt', () => {
  const s = draft(),
    p = r.current(s)!;
  const checks = r.evaluateReadinessStage(s, p, 'Deployment').checks.slice(0, 7);
  const summary = r.summarizeReadiness(checks, 'Deployment');
  assert.equal(summary.passed, 4);
  assert.equal(summary.total, 7);
  assert.equal(summary.ok, false);
});
test('Permission to submit a structural review gives no permission to share', () => {
  const s = draft(),
    p = r.current(s)!;
  s.sharePermission = 'Denied';
  assert.ok(r.evaluateReadinessStage(s, p, 'Composition').ok);
  assert.equal(r.evaluateReadinessStage(s, p, 'Preparation').ok, false);
  assert.equal(
    d.validateInterventionHandoff(s, d.buildInterventionHandoff(s, p, 'Evidence', '')!).ok,
    false,
  );
});
