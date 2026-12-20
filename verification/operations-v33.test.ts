import test from 'node:test';
import assert from 'node:assert/strict';
import { createChannelsFixtureDataset } from '../src/lib/channels/fixtures.ts';
import { initialize, importEscalations } from '../src/lib/channels/operations/fixtures.ts';
import {
  cases,
  events,
  min,
  book,
  open,
  type Decision,
  type Ctx,
  type Case,
} from '../src/lib/channels/operations/domain.ts';
import { focus, model } from '../src/lib/channels/operations/selectors.ts';
import {
  buildIncidentRegressionFixture,
  reviewDraft,
  stage,
  followUp,
} from '../src/lib/channels/operations/review.ts';
import * as action from '../src/lib/channels/operations/actions.ts';
import * as safety from '../src/lib/channels/operations/safety.ts';
import {
  dependencies,
  computeOperationalBlastRadius,
  evaluateContinuityEligibility,
  evaluateCapabilityHealth,
  calculateDeadlineSlack,
} from '../src/lib/channels/operations/impact.ts';
function fixture(key = '4517') {
  const d = createChannelsFixtureDataset(),
    s = initialize(d, 'ws-ai-learning-demo');
  const q = { d, s },
    get = (id: string) => cases(q).find((y) => y.id === 'INC-' + id)!;
  const x = get(key);
  assert.ok(x);
  return { q, x, d, s, get };
}
function pass(d: Decision) {
  assert.ok(d.ok, d.reason);
}
function run(q: Ctx, x: Case) {
  pass(action.startStep(q, x, action.nextEffect(q, x)));
  pass(action.finishStep(q, x));
}
function probe(key = '4517') {
  const env = fixture(key),
    { q, x } = env;
  if (x.phase === 'Investigating') pass(action.changePhase(q, x, 'Contained'));
  pass(action.approve(q, x));
  pass(action.changePhase(q, x, 'Remediating'));
  run(q, x);
  return env;
}
function restore(key = '4517') {
  const env = probe(key),
    { q, x } = env;
  if (x.op) pass(action.reconcile(q, x));
  run(q, x);
  pass(action.changePhase(q, x, 'Verifying'));
  return env;
}
test('Operations · filtered, evidence-derived counts distinguish missing coverage', () => {
  const { q, s, d } = fixture();
  const m = model(q);
  assert.equal(m.kpis[0].count, m.list.filter((x) => x.phase !== 'Closed').length);
  assert.equal(m.kpis[3].count, 2);
  assert.equal(m.insights[0][1], '0 / 2');
  s.filters.search = 'REL-ST024-IG-r1';
  assert.ok(model(q).list.every((y) => y.affectedReleaseRefs.includes('REL-ST024-IG-r1')));
  const empty = initialize(d, 'ws-empty-channels');
  assert.ok(model({ s: empty, d }).kpis.every((k) => k.count === null));
});
test('Operations · permission drift does not block independent reads or authorize publishing', () => {
  const { q, x } = fixture('4518');
  assert.equal(evaluateCapabilityHealth(q, x.channel, 'publish').state, 'Restricted');
  assert.equal(evaluateCapabilityHealth(q, x.channel, 'read-analytics').state, 'Operational');
  assert.equal(evaluateContinuityEligibility(q, x.affectedReleaseRefs[0]).disposition, 'Hold');
  assert.equal(evaluateContinuityEligibility(q, 'REL-ST024-YT-r1').disposition, 'Limited');
});
test('Operations · explicit policy denial survives attempted review', () => {
  const { q, x } = fixture('IG-RIGHTS-02');
  pass(action.changePhase(q, x, 'Contained'));
  assert.equal(action.approve(q, x).code, 'DENIED');
  assert.equal(action.changePhase(q, x, 'Remediating').ok, false);
});
test('Operations · missing edges remain unknown and traversal rejects cycles, duplicates and foreign edges', () => {
  const { q, x } = fixture('4527');
  const edges = dependencies(q, x);
  const first = edges[0];
  const graph = computeOperationalBlastRadius(q, x, [
    ...edges,
    first,
    { ...first, from: first.to, to: x.id },
    { ...first, to: 'private', ws: 'ws-medical-media' },
  ]);
  assert.equal(new Set(graph.map((r) => r.ref)).size, graph.length);
  assert.equal(graph.find((r) => r.ref === x.affectedReleaseRefs[0])?.level, 'Unknown');
  assert.equal(graph.find((r) => r.ref === 'Edit master')?.level, 'Unaffected');
  assert.ok(!graph.some((r) => r.ref === 'private' || r.ref === x.id));
  assert.equal(evaluateContinuityEligibility(q, x.affectedReleaseRefs[0]).disposition, 'Unknown');
});
test('Operations · deadlines need real estimates and a manual fallback requires matching package authority', () => {
  const { q, d } = fixture();
  assert.equal(calculateDeadlineSlack(null, 10, 2), null);
  assert.equal(calculateDeadlineSlack(80 * min, 40 * min, null), null);
  assert.equal(calculateDeadlineSlack(80 * min, 40 * min, 56), -16);
  const ref = 'REL-ST024-TT-r1';
  assert.equal(evaluateContinuityEligibility(q, ref).disposition, 'Manual fallback');
  d.manualPackages = [];
  assert.equal(evaluateContinuityEligibility(q, ref).disposition, 'Requires review');
});
test('Operations · provider correlation is distinct from an independently confirmed cause', () => {
  const { q, x, get } = fixture('4521'),
    y = get('4522');
  pass(action.correlateOperationalSignals(q, x, y));
  assert.equal(action.mergeIncidentCases(q, x, y).ok, false);
  pass(action.mergeIncidentCases(q, x, y, true));
  assert.equal(action.reviewCause(q, x, 0, 'Supported', y.signals[0].id).ok, false);
  pass(action.reviewCause(q, x, 0, 'Supported', x.signals[0].id));
  assert.equal(action.reviewCause(q, x, 0, 'Confirmed', x.signals[0].id).ok, false);
  assert.equal(x.causes[1].status, 'Proposed');
});
test('Operations · merge and split preserve both chronologies and signal ownership', () => {
  const { q, x, get } = fixture('4519'),
    y = get('4520');
  const original = events(q, y)[0];
  pass(action.mergeIncidentCases(q, x, y));
  assert.ok(focus(q, x).timeline.includes(original));
  assert.equal(action.changePhase(q, y, 'Triaged').ok, false);
  pass(action.splitIncidentCase(q, x, y));
  assert.equal(y.mergedInto, null);
  assert.equal(events(q, y)[0], original);
  assert.equal(events(q, y).filter((e) => e.kind === 'Correlation').length, 2);
});
test('Operations · workspace isolation for similar cases, evidence and proposals', () => {
  const { q, d, x } = fixture();
  const local = { d, s: initialize(d, 'ws-medical-media') },
    foreign = cases(local)[0];
  assert.ok(foreign);
  assert.equal(action.mergeIncidentCases(q, x, foreign, true).ok, false);
  assert.equal(action.severityReview(q, foreign, 'high', 'manual').ok, false);
  assert.equal(stage(local, x, 'AI System → Evolution Lab').ok, false);
  assert.equal(buildIncidentRegressionFixture(local, x), null);
  assert.deepEqual(computeOperationalBlastRadius(local, x), []);
  assert.deepEqual(events(local, x), []);
  assert.equal(evaluateCapabilityHealth(local, x.channel, 'publish').allowed, false);
  assert.equal(
    evaluateContinuityEligibility(local, x.affectedReleaseRefs[0]).disposition,
    'Unknown',
  );
  assert.ok(model(local).list.every((y) => y.workspaceId === local.s.ws));
});
test('Operations · legacy case, existing receipt and blind retry protection leave Publishing untouched', () => {
  const { q, x, d } = probe('FB-UNKNOWN-01');
  const before = JSON.stringify(d.publicationRecords);
  assert.equal(safety.evaluateReconciliationEvidence(q, x).outcome, 'Outcome unknown');
  assert.equal(action.startStep(q, x, 'retry').ok, false);
  pass(action.reconcile(q, x));
  assert.equal(safety.evaluateReconciliationEvidence(q, x).outcome, 'Verified success');
  assert.equal(safety.evaluateRetrySafety(q, x).ok, false);
  assert.equal(action.startStep(q, x, 'retry').ok, false);
  assert.equal(JSON.stringify(d.publicationRecords), before);
});
test('Operations · late escalation is imported once and unresolved receipts cannot prove failure', () => {
  const { q, x, d } = fixture();
  d.incidents.push({
    ...createChannelsFixtureDataset().incidents[0],
    id: 'INC-PUB-test',
    affectedDestinationRefs: [x.channel],
    evidenceRefs: ['SIGNAL-NEW'],
  });
  importEscalations(q);
  importEscalations(q);
  const list = cases(q).filter((y) => y.id === 'INC-PUB-test');
  assert.equal(list.length, 1);
  const y = list[0];
  pass(action.reconcile(q, y));
  assert.equal(safety.evaluateReconciliationEvidence(q, y).unknown, true);
  assert.equal(safety.evaluateRetrySafety(q, y).ok, false);
});
test('Operations · no manual override from missing, conflicting or stale observations', () => {
  const { q, x } = probe();
  assert.equal(action.startStep(q, x, 'retry').code, 'RECONCILE');
  pass(action.reconcile(q, x));
  pass(safety.evaluateRetrySafety(q, x));
  pass(action.advance(q, 60));
  assert.equal(safety.evaluateRetrySafety(q, x).code, 'RECONCILE');
  pass(action.reconcile(q, x, true));
  pass(action.reconcile(q, x));
  assert.equal(safety.evaluateReconciliationEvidence(q, x).outcome, 'Reconciliation required');
  assert.equal(safety.evaluateRetrySafety(q, x).ok, false);
});
test('Operations · a lost retry response is another unknown attempt and requires new proof', () => {
  const { q, x } = probe();
  pass(action.reconcile(q, x));
  pass(action.startStep(q, x, 'retry'));
  assert.equal(safety.evaluateReconciliationEvidence(q, x).outcome, 'In progress');
  assert.equal(action.finishStep(q, x, 'timeout').code, 'RECONCILE');
  pass(action.advance(q, 5));
  assert.equal(safety.evaluateRetrySafety(q, x).code, 'RECONCILE');
  pass(action.reconcile(q, x));
  pass(safety.evaluateRetrySafety(q, x));
  assert.equal(x.attempts.length, 1);
});
test('Operations · cooldown and hard retry budget survive a new grant', () => {
  const { q, x } = probe();
  pass(action.reconcile(q, x));
  for (let i = 0; i < 2; i++) {
    pass(action.startStep(q, x, 'retry'));
    assert.equal(action.finishStep(q, x, true).code, 'FAILED');
    assert.equal(safety.evaluateRetrySafety(q, x).code, i ? 'EXHAUSTED' : 'COOLDOWN');
    pass(action.advance(q, 5));
  }
  pass(action.approve(q, x));
  assert.equal(action.startStep(q, x, 'retry').code, 'EXHAUSTED');
  assert.equal(new Set(x.attempts).size, 2);
});
test('Operations · changed release or revoked Publishing authority blocks completing a retry', () => {
  const { q, x, d } = probe();
  pass(action.reconcile(q, x));
  pass(action.startStep(q, x, 'retry'));
  const release = x.affectedReleaseRefs[0];
  d.authorizations = d.authorizations.filter((g) => g.releaseRevisionRef !== release);
  assert.equal(action.finishStep(q, x).ok, false);
  assert.equal(x.attempts.length, 0);
  d.releasePackages = d.releasePackages.map((r) =>
    r.revisionId === release ? { ...r, releaseFingerprint: 'changed' } : r,
  );
  assert.equal(safety.evaluateRetrySafety(q, x).code, 'REVISION');
});
test('Operations · proposal edits invalidate grants and undo cannot rewrite history', () => {
  const { q, x, s } = probe();
  const prev = x.grant;
  const proof = events(q, x).at(-1)!;
  action.edit(q, x, { plan: 'Reassess pinned release' });
  action.edit(q, x, 'Undo');
  assert.equal(x.grant, null);
  assert.equal(x.phase, 'Contained');
  assert.ok(Object.isFrozen(proof) && Object.isFrozen(proof.refs));
  assert.throws(() => proof.refs.push('changed'));
  assert.ok(s.grants.includes(prev!));
  action.edit(q, x, 'Redo');
  assert.equal(x.draft.plan, 'Reassess pinned release');
  open(s, 'Reliability', x);
  assert.equal(x.draft.plan, 'Reassess pinned release');
});
test('Operations · pin stays until deliberate adoption and adoption clears prior scope', () => {
  const { q, x } = probe();
  const before = book(q, x);
  pass(action.reviseBook(q, x));
  assert.equal(book(q, x), before);
  pass(action.reviseBook(q, x, true));
  assert.notEqual(book(q, x), before);
  assert.equal(x.grant, null);
  assert.equal(x.probe, null);
});
test('Operations · expired approval cannot start or finish an operation', () => {
  const { q, x } = fixture('4526');
  assert.equal(action.changePhase(q, x, 'Remediating').code, 'EXPIRED');
  pass(action.approve(q, x));
  pass(action.changePhase(q, x, 'Remediating'));
  pass(action.startStep(q, x, action.nextEffect(q, x)));
  pass(action.advance(q, 90));
  assert.equal(action.finishStep(q, x).code, 'EXPIRED');
  assert.equal(x.probe, null);
});
test('Operations · a read passport expires, can be revoked, and cannot close or authorize retry', () => {
  const { q, x } = probe();
  pass(action.issuePassport(q, x));
  const old = x.passport!;
  pass(safety.validatePartialRecoveryPassport(q, x));
  assert.equal(action.changePhase(q, x, 'Closed').ok, false);
  assert.equal(safety.evaluateRetrySafety(q, x).ok, false);
  pass(action.revoke(q, x));
  x.passport = old;
  assert.equal(safety.validatePartialRecoveryPassport(q, x).ok, false);
  pass(action.issuePassport(q, x));
  pass(action.advance(q, 30));
  assert.equal(safety.validatePartialRecoveryPassport(q, x).code, 'EXPIRED');
});
test('Operations · mandatory failed downstream verification persists past reassessment', () => {
  const { q, x, s } = restore('4523');
  pass(action.advance(q, 15));
  assert.equal(action.reviewGate(q, x).ok, false);
  assert.equal(action.changePhase(q, x, 'Closed').ok, false);
  pass(action.changePhase(q, x, 'Investigating'));
  assert.equal(s.reviews.at(-1)?.checks.find((c) => c.code === 'DEPENDENCY')?.result, 'Fail');
});
test('Operations · backfill tracks known intervals, duplicates, explicit residual owners and unknown slots', () => {
  const { q, x } = restore('4524');
  pass(action.advance(q, 15));
  assert.equal(action.reviewGate(q, x).ok, false);
  assert.equal(action.backfill(q, x, 'GAP-1', true).ok, false);
  pass(action.backfill(q, x, 'GAP-1'));
  assert.equal(action.backfill(q, x, 'GAP-3').ok, false);
  for (const id of ['GAP-2', 'GAP-3', 'GAP-4', 'GAP-5']) pass(action.backfill(q, x, id, true));
  pass(action.reviewGate(q, x));
  pass(action.changePhase(q, x, 'Closed'));
  const data = safety.calculateDataRecoveryCoverage(x.gaps);
  assert.equal(data.missing.length, 4);
  assert.equal(data.covered, 17);
  assert.equal(x.gaps[3].covered, null);
  assert.equal(x.gaps[5].state, 'Unrecoverable');
});
test('Operations · fresh verification required independently from restoration, stale evidence blocks closure', () => {
  const { q, x } = restore();
  assert.equal(action.reviewGate(q, x).ok, false);
  pass(action.advance(q, 15));
  assert.equal(action.changePhase(q, x, 'Closed').ok, false);
  pass(action.reviewGate(q, x));
  pass(safety.evaluateClosureEligibility(q, x));
  pass(action.advance(q, 45));
  assert.equal(safety.evaluateClosureEligibility(q, x).ok, false);
});
test('Operations · contradictory evidence after a passing review invalidates closure', () => {
  const { q, x } = restore();
  pass(action.advance(q, 15));
  pass(action.reviewGate(q, x));
  pass(action.reconcile(q, x, true));
  assert.equal(action.changePhase(q, x, 'Closed').ok, false);
});
test('Operations · approved regression handoff is a preview with evidence, recurrence preserves the review', () => {
  const { q, x, s, d } = restore();
  pass(action.advance(q, 15));
  pass(action.reviewGate(q, x));
  pass(action.changePhase(q, x, 'Closed'));
  assert.ok(x.verified !== x.restored);
  assert.equal(focus(q, x).issues.length, 0);
  assert.ok(x.causes.every((h) => h.status !== 'Confirmed'));
  const target = 'AI System → Evolution Lab';
  assert.equal(stage(q, x, target).ok, false);
  action.edit(q, x, {
    worked: 'Scoped probe',
    failed: 'Lost response',
    prevention: 'Drop receipt in a test',
  });
  pass(reviewDraft(q, x));
  const before = d.handoffPreviews.length;
  pass(stage(q, x, target));
  assert.equal(d.handoffPreviews.length, before + 1);
  assert.ok(s.proposals[0].body.includes('forbidden'));
  pass(followUp(q, x, s.proposals[0]));
  const prior = x.review;
  pass(action.recurrence(q, x));
  assert.equal(x.phase, 'Reopened');
  assert.ok(prior && s.reviews.includes(prior));
  assert.equal(x.grant, null);
  assert.equal(stage(q, x, target).ok, false);
});
