import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createChannelsFixtureDataset } from '../src/lib/channels/fixtures.ts';
import { createDesk } from '../src/lib/strategy/fixtures.ts';
import {
  clone,
  doctrine,
  edit,
  ref,
  undo,
  objective,
  destinations,
  type Context,
  type Destination,
} from '../src/lib/strategy/domain.ts';
import {
  approveObjective,
  draftObjective,
  draftDoctrine,
  reviewDoctrine,
  validateStrategicObjective,
  calculateStrategicRevisionDiff,
  detectDoctrineContradictions,
} from '../src/lib/strategy/doctrine.ts';
import {
  feedbackReferences,
  evaluateGrowthConstraints,
  validateTags,
  opportunity,
} from '../src/lib/strategy/assessment.ts';
import {
  draftHypothesis,
  reviewHypothesis,
  submitDecision,
  decide,
  evaluateDecisionEligibility,
  evaluateDecisionFreshness,
} from '../src/lib/strategy/decisions.ts';
import { prepare, advance, loadOutcome, respond } from '../src/lib/strategy/handoffs.ts';
import {
  calculateFinancialScenario as calculate,
  calculateBreakEvenViews as be,
  compareStrategicAlternatives,
  calculateScenarioSensitivity,
} from '../src/lib/strategy/economics.ts';

const d = createChannelsFixtureDataset();
function sample(channel = 'CHN-YT-MAIN', ws = 'ws-ai-learning-demo'): Context {
  const s = createDesk(d, ws, channel);
  s.loaded = true;
  return { s, d };
}
function start(q = sample()) {
  assert.ok(draftHypothesis(q).ok);
  assert.ok(reviewHypothesis(q).ok);
  assert.ok(reviewHypothesis(q).ok);
  edit(q.s, (d) => (d.plan!.acknowledged = true));
  return q;
}
function approved(q = start()) {
  assert.ok(submitDecision(q).ok);
  assert.ok(decide(q, 'Approved').ok);
  return q;
}
function accepted() {
  const q = approved();
  assert.ok(prepare(q, 'Analyze / Experiments').ok);
  for (let i = 0; i < 4; i++) assert.ok(advance(q).ok);
  assert.equal(q.s.packets[0].stage, 'Accepted');
  return q;
}
test('Workspace/channel access and independent observations', () => {
  assert.throws(() => sample('CHN-MED-YT'));
  for (const q of [
    sample('CHN-YT-SHORTS'),
    sample('CHN-YT-MAIN', 'ws-shared-edu'),
    sample('CHN-MED-YT', 'ws-medical-media'),
  ]) {
    assert.equal(evaluateGrowthConstraints(q)[4].status, 'Missing');
    assert.equal(opportunity(q.s), null);
    draftHypothesis(q);
    assert.equal(reviewHypothesis(q).ok, false);
  }
});
test('Draft undo/redo keeps approved doctrine immutable and requires fresh review', () => {
  const { s } = sample(),
    prior = doctrine(s);
  draftDoctrine(s);
  edit(s, (d) => (d.doc!.identity.Mission = 'Example'));
  undo(s);
  assert.equal(s.draft.doc!.identity.Mission, prior.identity.Mission);
  undo(s, true);
  assert.ok(reviewDoctrine(s).ok);
  edit(s, (d) => (d.doc!.identity.Mission = 'Example 2'));
  assert.ok(!reviewDoctrine(s, true).ok);
  reviewDoctrine(s);
  assert.ok(reviewDoctrine(s, true).ok);
  undo(s);
  assert.equal(doctrine(s).revision, 2);
  assert.ok(Object.isFrozen(prior.identity));
  assert.ok(
    calculateStrategicRevisionDiff(prior, doctrine(s)).some((v) => v.field.includes('Mission')),
  );
});
test('Stress test flags duplicate pillars, audience conflicts, expansion and unsupported promises', () => {
  const { s } = sample(),
    doc = clone(doctrine(s));
  doc.value['Intended audience'] = 'No match';
  doc.identity['Core promise'] = 'Guaranteed results';
  doc.pillars.push(doc.pillars[0]);
  assert.equal(detectDoctrineContradictions(s, doc).length, 4);
});
test('Objectives preserve qualitative criteria and require units with targets', () => {
  const { s } = sample();
  draftObjective(s, s.selected);
  const o = s.draft.objective!;
  assert.ok(validateStrategicObjective(s, o).ok);
  o.target = 10;
  assert.ok(!approveObjective(s).ok);
  o.unit = 'clicks';
  assert.ok(approveObjective(s).ok);
  assert.equal(objective(s).revision, 2);
});
test('Unknown observation is independent of constraints and availability', () => {
  const q = sample();
  assert.equal(evaluateGrowthConstraints(q).length, 7);
  const a = evaluateGrowthConstraints(q)[4];
  assert.equal(a.refs[1].status, 'Missing');
  assert.equal(a.condition, 'Constrained');
  for (const status of ['Restricted', 'Missing', 'Stale', 'Unverified'] as const) {
    q.s.signal = status;
    assert.equal(evaluateGrowthConstraints(q)[3].condition, 'Unknown');
  }
  q.s.signal = 'Available';
  q.s.window = 90;
  assert.equal(evaluateGrowthConstraints(q)[4].status, 'Missing');
});
test('Pending redacted comments stay scoped and out of approval evidence', () => {
  const q = approved();
  const notes = feedbackReferences(q);
  assert.equal(notes.length, 2);
  assert.ok(notes.every((n) => n.reviewStatus === 'pending' && !('authorAnonHandle' in n)));
  assert.ok(!q.s.decisions[0].evidence.some((e) => notes.some((n) => n.id === e.source.entityId)));
  q.s.derivedPermission = 'Unknown';
  assert.deepEqual(feedbackReferences(q), []);
  assert.deepEqual(feedbackReferences(sample('CHN-YT-SHORTS')), []);
});
test('Awaiting evidence holds production and allows new research', () => {
  const q = accepted();
  assert.ok(loadOutcome(q, 'inconclusive').ok);
  assert.ok(respond(q, 'Await more evidence').ok);
  assert.ok(!prepare(q, 'Series Studio').ok);
  assert.ok(prepare(q, 'Research Lab').ok);
  assert.ok(respond(q, 'Request another experiment').ok);
  assert.ok(!respond(q, 'Continue').ok);
});
test('Tags flag duplicates, irrelevant terms and misleading words', () => {
  const z = validateTags(sample().s.draft.metadata);
  assert.deepEqual(
    z.tags.map((t) => t.issue),
    ['Topic overlap', 'Unrelated to intent', 'Duplicate', 'Potentially misleading'],
  );
});
test('Rejection keeps the observation, reason and immutable hypothesis', () => {
  const q = start();
  assert.ok(reviewHypothesis(q, true).ok);
  undo(q.s);
  assert.equal(q.s.draft.plan, null);
  assert.equal(q.s.rejected[0].status, 'Rejected');
  assert.ok(Object.isFrozen(q.s.rejected[0].evidence));
});
test('Optional failure permits a test while a missing required capability blocks it', () => {
  const q = start();
  q.s.optionalFailed = true;
  assert.ok(submitDecision(q).ok);
  q.s.skillState = 'Missing';
  assert.ok(!decide(q, 'Approved').ok);
});
test('Editorial limits, budget, effort and alternatives are enforced', () => {
  const q = start(),
    p = q.s.draft.plan!;
  p.playbook.packaging = 'Exaggerated';
  p.playbook.sponsor = 'Hidden';
  p.playbook.captions = false;
  p.decision.Alternative = '';
  q.s.capacity = 4;
  q.s.budget = 100;
  assert.ok(evaluateDecisionEligibility(q, p).issues.length >= 6);
});
test('Human review is mandatory and changed reasoning invalidates acceptance', () => {
  const q = start();
  assert.ok(!decide(q, 'Approved').ok);
  assert.ok(submitDecision(q).ok);
  edit(q.s, (d) => (d.plan!.hypothesis.reasoning['Primary hypothesis'] = 'Different mechanism'));
  assert.equal(q.s.draft.plan!.hypothesis.status, 'Draft');
  assert.ok(!decide(q, 'Approved').ok);
});
test('Rejection and deferral have no handoff authority', () => {
  for (const status of ['Rejected', 'Deferred'] as const) {
    const q = start();
    assert.ok(decide(q, status).ok);
    assert.ok(!prepare(q, 'Series Studio').ok);
  }
});
test('Each module receives only a local, reviewed proposal with a decision pin', () => {
  const q = approved(),
    before = JSON.stringify(d);
  for (const target of Object.keys(destinations) as Destination[]) {
    assert.ok(prepare(q, target).ok);
    const packet = q.s.packets.at(-1)!;
    assert.equal(packet.sourceEntityRef, q.s.activeDecision);
    assert.ok(packet.requiresHumanReview);
    assert.equal(!!packet.experiment, target === 'Analyze / Experiments');
    assert.ok(advance(q, true).ok);
    assert.ok(!advance(q).ok);
  }
  assert.equal(JSON.stringify(d), before);
});
test('Sharing and derivation permissions are independent and rechecked at each step', () => {
  const q = approved();
  prepare(q, 'Series Studio');
  q.s.sharePermission = 'Unknown';
  assert.ok(!advance(q).ok);
  assert.ok(evaluateDecisionFreshness(q, q.s.decisions[0]).ok);
  q.s.sharePermission = 'Allowed';
  q.s.derivedPermission = 'Denied';
  assert.ok(!advance(q).ok);
});
test('Changed doctrine leaves decision evidence untouched and invalidates a pending handoff', () => {
  const q = approved(),
    s = q.s,
    r = s.decisions[0];
  prepare(q, 'Series Studio');
  draftDoctrine(s);
  s.draft.doc!.identity.Mission = 'New direction';
  reviewDoctrine(s);
  reviewDoctrine(s, true);
  assert.equal(r.doctrine, 'DOC v1');
  assert.ok(Object.isFrozen(r.plan.playbook.plan));
  assert.ok(!advance(q).ok);
  draftObjective(s, s.selected);
  approveObjective(s);
  assert.ok(draftHypothesis(q, r).ok);
  assert.equal(s.draft.plan!.hypothesis.doctrine, 'DOC v2');
});
test('Conflicting observations, time, restrictions, stale revision and different channel trigger reassessment', () => {
  for (const change of [
    { newConflict: true },
    { skillState: 'Outdated' as const },
    { signal: 'Restricted' as const },
    { now: '2027-02-02T00:00:00Z' },
    { channelRef: 'CHN-YT-SHORTS' },
  ]) {
    const q = approved();
    Object.assign(q.s, change);
    assert.ok(!evaluateDecisionFreshness(q, q.s.decisions[0]).ok);
  }
});
test('Scenario edit triggers review without rewriting history', () => {
  const q = approved(),
    s = q.s;
  edit(s, (d) => (d.scenarios[1].rpm = 11));
  assert.equal(s.decisions[0].scenario.rpm, 6);
  assert.ok(!evaluateDecisionFreshness(q, s.decisions[0]).ok);
});
test('Analyze outcome requires an accepted proposal and can be reviewed only once', () => {
  const q = accepted();
  assert.ok(loadOutcome(q, 'supported').ok);
  assert.ok(!loadOutcome(q, 'not-supported').ok);
  assert.ok(respond(q, 'Continue').ok);
  assert.ok(respond(q, 'Request another experiment').ok);
  assert.ok(!loadOutcome(q, 'supported').ok);
});
test('Invalidated intervention can be revised and superseded after new review', () => {
  const q = accepted();
  loadOutcome(q, 'not-supported');
  assert.ok(!respond(q, 'Continue').ok);
  assert.ok(respond(q, 'Revise').ok);
  edit(q.s, (d) => (d.plan!.playbook.plan.Actions = 'Review timing and pace.'));
  reviewHypothesis(q);
  reviewHypothesis(q);
  edit(q.s, (d) => (d.plan!.acknowledged = true));
  approved(q);
  assert.equal(q.s.activeDecision, ref(q.s.decisions[0]).replace('v1', 'v2'));
  assert.ok(evaluateDecisionFreshness(q, q.s.decisions[1]).ok);
  assert.deepEqual(q.s.retired, [ref(q.s.decisions[0])]);
});
test('Cash and economic contributions use distinct cost bases', () => {
  const [low, f] = sample().s.draft.scenarios,
    r = calculate(f);
  assert.equal(calculate(low).economicContribution, -353);
  assert.equal(r.cashContribution, 350);
  assert.equal(r.economicContribution, 85);
  assert.equal(r.cashBreakEvenViews, 26667);
  assert.equal(r.economicBreakEvenViews, 70834);
});
test('A citation cannot turn unrelated wording into a supported claim', () => {
  const { s } = sample();
  draftDoctrine(s);
  const c = s.draft.doc!.claims[0];
  c.source = 'AF-YT-PATH r1';
  c.basis = 'Evidence-supported';
  assert.equal(reviewDoctrine(s).ok, false);
  c.text = opportunity(s)!.observedPattern;
  assert.ok(reviewDoctrine(s).ok);
  s.newConflict = true;
  assert.equal(reviewDoctrine(s, true).ok, false);
});
test('Partial coverage cannot mask expired evidence', () => {
  const q = sample();
  q.s.signal = 'Partial';
  q.s.now = '2027-01-14T09:00:00Z';
  const a = evaluateGrowthConstraints(q)[4];
  assert.equal(a.status, 'Stale');
  assert.equal(a.condition, 'Unknown');
});
test('Break-even handles invalid and zero denominators, coverage and variable costs', () => {
  for (const rpm of [null, 0, -1, Infinity, NaN]) assert.equal(be(10, 0, rpm), null);
  assert.equal(be(10, 20, 5), 0);
  assert.equal(be(10, 0, 5, false), null);
});
test('Incomplete or incompatible inputs cannot yield fabricated totals', () => {
  const f = sample().s.draft.scenarios[1];
  f.hours = 0;
  f.views = 0;
  assert.equal(calculate(f).revenuePerProductionHour, null);
  assert.equal(calculate(f).cashMargin, null);
  f.rpmBasis = 'Ad plays';
  assert.equal(calculate(f).estimatedRevenue, null);
  f.rpmBasis = 'Eligible views';
  f.rpm = null;
  assert.equal(calculate(f).economicContribution, null);
});
test('Included streams and overlapping expenses never counted twice', () => {
  const f = sample().s.draft.scenarios[1];
  f.income.Sponsorship = 100;
  assert.equal(calculate(f).estimatedRevenue, 610);
  f.included = ['Sponsorship'];
  assert.equal(calculate(f).estimatedRevenue, 510);
  f.overlap = true;
  assert.equal(calculate(f).economicContribution, null);
});
test('Sensitivity isolates one input and comparison rejects different currencies', () => {
  const rows = sample().s.draft.scenarios;
  assert.equal(calculateScenarioSensitivity(rows[1], 'Production hours', 50).delta, -120);
  assert.equal(rows[1].hours, 12);
  rows[0].currency = 'EUR';
  assert.ok(!compareStrategicAlternatives(rows).comparable);
});
