import test from 'node:test';
import assert from 'node:assert/strict';
import { createTeachingFixture, skills } from '../src/lib/teaching-flow/fixtures.ts';
import {
  copy,
  timed,
  move,
  touch,
  cyclic,
  missing,
  debt,
  density,
  coverage,
  review,
  activeFindings,
  freshness,
  propose,
  decide,
  revalidate,
  applyProposal,
  handoff,
  handoffStale,
  variant,
  metrics,
  restoreDraft,
} from '../src/lib/teaching-flow/domain.ts';
const fresh = () => createTeachingFixture();
test('six configurable stages derive 08:36 independently of source intervals', () => {
  const data = fresh(),
    rows = timed(data.draft);
  assert.equal(rows.at(-1)?.endMs, 516000);
  assert.deepEqual(
    rows.map((r) => r.durationMs),
    [36000, 140000, 78000, 60000, 80000, 122000],
  );
  const before = copy(data.sources);
  move(data.draft.units, 'u3', -1);
  touch(data.draft);
  assert.equal(timed(data.draft)[1].id, 'u3');
  assert.equal(timed(data.draft)[2].startMs, 114000);
  assert.deepEqual(data.sources, before);
});
test('mapping, required checks, and visual coverage expose exact denominators', () => {
  const d = fresh().draft;
  assert.deepEqual(coverage(d).objectives, [3, 4]);
  assert.deepEqual(coverage(d).checks, [0, 1]);
  assert.deepEqual(coverage(d).visuals, [1, 3]);
  d.objectives[3].unitIds = ['missing'];
  assert.deepEqual(coverage(d).objectives, [3, 4]);
  d.objectives[3].unitIds = ['u6'];
  d.checks[1].reasoning = 'Explain changed inputs and keep a review boundary.';
  assert.deepEqual(coverage(d).objectives, [4, 4]);
  assert.deepEqual(coverage(d).checks, [1, 1]);
});
test('audience knowledge and explicit explanation satisfy prerequisites', () => {
  const d = fresh().draft,
    u = d.units[1];
  assert.ok(missing(d, u).includes('authority'));
  d.lens.known = ['authority'];
  assert.ok(!missing(d, u).includes('authority'));
  d.lens.known = [];
  d.units[0].explains.push('authority');
  assert.ok(!missing(d, u).includes('authority'));
});
test('directed cycles include self edges and disconnected cycles', () => {
  const d = fresh().draft;
  assert.equal(cyclic(d), false);
  d.dependencies.push({ from: 'mechanism', to: 'goal', rationale: 'fixture cycle' });
  assert.equal(cyclic(d), true);
  const data = fresh();
  data.draft.dependencies.push({
    from: 'exception',
    to: 'exception',
    rationale: 'self dependency',
  });
  assert.ok(review(data).some((f) => f.rule === 'TF04' && f.severity === 'Blocking'));
});
test('knowledge debt distinguishes deliberate, unexplained and unresolved references', () => {
  const d = fresh().draft,
    rows = debt(d);
  assert.equal(rows.find((r) => r.concept.id === 'transfer')?.status, 'Acceptable Delay');
  assert.equal(rows.find((r) => r.concept.id === 'limit')?.status, 'Needs Review');
  assert.equal(rows.find((r) => r.concept.id === 'exception')?.status, 'Unresolved');
  assert.equal(rows.find((r) => r.concept.id === 'transfer')?.distanceMs, 358000);
  move(d.units, 'u6', -4);
  assert.equal(debt(d).find((r) => r.concept.id === 'transfer')?.status, 'Resolved');
});
test('invalid deferral targets cannot suppress missing-prerequisite review', () => {
  const d = fresh().draft;
  d.deferrals.push({
    id: 'bad',
    conceptId: 'authority',
    from: 'absent',
    to: 'u6',
    rationale: 'invalid start',
    accepted: true,
  });
  d.units[5].explains.push('authority');
  assert.ok(missing(d, d.units[1]).includes('authority'));
});
test('density is a deterministic authored rubric, with unknown missing annotations', () => {
  const d = fresh().draft;
  assert.equal(density(d, d.units[1]).level, 'Elevated');
  assert.match(density(d, d.units[1]).reasons.join(' '), /Annotated terms/);
  d.units[1].terms = null;
  assert.equal(density(d, d.units[1]).level, 'Unknown');
  d.units[1].terms = 0;
  d.units[1].durationMs = NaN;
  assert.equal(density(d, d.units[1]).level, 'Unknown');
});
test('review findings have stable IDs and changed bases invalidate dismissals', () => {
  const data = fresh(),
    f = review(data).find((f) => f.rule === 'TF03')!;
  assert.deepEqual(review(data), review(data));
  data.findingReviews.push({
    findingId: f.id,
    fingerprint: f.fingerprint,
    status: 'Dismissed',
    reason: 'Accepted for this audience assumption.',
  });
  assert.ok(!activeFindings(data).some((x) => x.id === f.id));
  data.draft.lens.depth = 'More detail';
  assert.ok(activeFindings(data).some((x) => x.id === f.id));
});
test('source freshness is independent from authored review status', () => {
  const data = fresh(),
    u = data.draft.units[3];
  assert.equal(u.status, 'Draft');
  assert.equal(freshness(data, u), 'Source changed');
  const prior = copy(u.refs);
  revalidate(data, u);
  assert.equal(freshness(data, u), 'Current');
  assert.notDeepEqual(u.refs, prior);
  const id = Object.keys(u.refs)[0];
  data.sources[id].available = false;
  assert.equal(freshness(data, u), 'Broken reference');
  assert.throws(() => revalidate(data, u), /Resolve/);
});
test('scope isolation rejects foreign source IDs', () => {
  const data = fresh(),
    u = data.draft.units[0],
    id = Object.keys(u.refs)[0];
  data.sources[id].workspaceId = 'different';
  assert.equal(freshness(data, u), 'Broken reference');
  assert.throws(() => revalidate(data, u), /foreign/);
});
test('review transitions require a rationale and explicit reopening', () => {
  const data = fresh(),
    u = data.draft.units[0];
  assert.throws(() => decide(data, 'unit', u, 'Approved', 'reviewed'), /Reopen/);
  assert.throws(() => decide(data, 'unit', u, 'Needs Review', ''), /rationale/);
  decide(data, 'unit', u, 'Needs Review', 'Inspect references');
  decide(data, 'unit', u, 'Approved', 'Reviewed current source and sequence');
  assert.equal(u.status, 'Approved');
  const before = copy(data.decisions.at(-1));
  assert.throws(() => decide(data, 'unit', u, 'Rejected', 'changed mind'), /Reopen/);
  decide(data, 'unit', u, 'Needs Review', 'Reconsider the planned explanation');
  assert.deepEqual(data.decisions.at(-2), before);
});
test('blocking cycles and broken anchors prevent approval', () => {
  const data = fresh(),
    u = data.draft.units[0];
  decide(data, 'unit', u, 'Needs Review', 'Inspect');
  data.draft.dependencies.push({ from: 'mechanism', to: 'goal', rationale: 'cycle' });
  assert.throws(() => decide(data, 'unit', u, 'Approved', 'Review'), /Circular/);
});
test('proposal approval, local application and typed handoff preserve source ownership', () => {
  const data = fresh(),
    sources = copy(data.sources);
  const p = propose(
    data,
    'Define decision authority',
    ['u2'],
    { kind: 'define', unitId: 'u2', conceptId: 'authority' },
    'Explain the decision boundary before the mechanism.',
    'Fix the unmet prerequisite.',
  );
  assert.throws(() => handoff(data, p), /Approve/);
  decide(data, 'proposal', p, 'Needs Review', 'Inspect source');
  decide(data, 'proposal', p, 'Approved', 'Approve local definition planning.');
  applyProposal(data, p);
  assert.ok(!missing(data.draft, data.draft.units[1]).includes('authority'));
  const h = handoff(data, p);
  assert.equal(h.status, 'Preview Only — Not Sent');
  assert.equal(h.units[0].planned.startMs, 36000);
  assert.deepEqual(data.sources, sources);
  assert.throws(() => applyProposal(data, p), /unapplied/);
});
test('source changes stale proposals and immutable handoff snapshots', () => {
  const data = fresh(),
    h = data.handoffs[0],
    p = data.proposals[0],
    snapshot = copy(h),
    decision = copy(data.decisions[1]);
  assert.equal(handoffStale(data, h), false);
  data.sources[Object.keys(p.refs)[0]].revision++;
  assert.equal(handoffStale(data, h), true);
  assert.throws(() => handoff(data, p), /Approve/);
  revalidate(data, p);
  assert.equal(p.status, 'Needs Review');
  assert.deepEqual(data.handoffs[0], snapshot);
  assert.deepEqual(data.decisions[1], decision);
});
test('invalid and incomplete local plans produce actionable rules', () => {
  const data = fresh();
  data.draft.units[0].durationMs = -1;
  data.proposals[0].request = '';
  data.draft.units[2].refs = { missing: 1 };
  const rules = review(data).map((f) => f.rule);
  assert.ok(rules.includes('TF10'));
  assert.ok(rules.includes('TF11'));
  assert.ok(rules.includes('TF13'));
});
test('what-if alternatives are isolated, preserve total time and expose tradeoffs', () => {
  const data = fresh(),
    before = copy(data.draft),
    b = variant(data, 'Segmented explanation');
  assert.equal(b.draft.units.length, 7);
  assert.equal(metrics(b.draft).duration, metrics(data.draft).duration);
  const c = variant(data, 'Definition first');
  assert.ok(metrics(c.draft).unmet < metrics(data.draft).unmet);
  assert.deepEqual(data.draft, before);
});
test('undo restores only local planning data and invalidates old review freshness', () => {
  const data = fresh(),
    before = copy(data.draft),
    audit = copy(data.decisions),
    handoffs = copy(data.handoffs),
    sources = copy(data.sources);
  move(data.draft.units, 'u3', -1);
  touch(data.draft);
  const edited = copy(data.draft);
  restoreDraft(data, before);
  assert.deepEqual(data.draft.units, before.units);
  assert.equal(data.draft.revision, 3);
  assert.equal(handoffStale(data, data.handoffs[0]), true);
  restoreDraft(data, edited);
  assert.deepEqual(data.draft.units, edited.units);
  assert.equal(data.draft.revision, 4);
  assert.deepEqual(data.decisions, audit);
  assert.deepEqual(data.handoffs, handoffs);
  assert.deepEqual(data.sources, sources);
});
test('documentary clarity mode does not require formal learning outcomes', () => {
  const data = createTeachingFixture('doc');
  assert.equal(data.draft.mode, 'Explanation Clarity');
  assert.equal(data.draft.objectives.length, 0);
  assert.ok(!review(data).some((f) => f.rule === 'TF01'));
  data.draft.mode = 'Instructional Design';
  assert.ok(review(data).some((f) => f.rule === 'TF01'));
});
test('all ten descriptors resolve against the supplied skills catalog', () => {
  assert.equal(skills.length, 10);
  assert.ok(skills.every((s) => s.item));
  assert.ok(skills.every((s) => s.rule && s.output));
});
test('repeated segmentation keeps stable unique identities and valid durations', () => {
  const data = fresh();
  for (let i = 0; i < 12; i++) data.draft = variant(data, 'Segmented explanation').draft;
  assert.equal(new Set(data.draft.units.map((u) => u.id)).size, data.draft.units.length);
  assert.ok(data.draft.units.every((u) => u.durationMs >= 1000));
  assert.equal(metrics(data.draft).duration, 516000);
});
test('revalidation cannot apply the same accepted change twice', () => {
  const data = fresh(),
    p = data.proposals[0];
  applyProposal(data, p);
  touch(data.draft);
  revalidate(data, p);
  decide(data, 'proposal', p, 'Approved', 'Reviewed changes against the latest sequence.');
  assert.throws(() => applyProposal(data, p), /unapplied/);
  assert.equal(handoff(data, p).flowRevision, data.draft.revision);
});
test('reopening an approval marks its earlier handoff historical', () => {
  const data = fresh(),
    p = data.proposals[0],
    h = data.handoffs[0];
  decide(data, 'proposal', p, 'Needs Review', 'Reconsider the opening.');
  assert.equal(handoffStale(data, h), true);
  decide(data, 'proposal', p, 'Approved', 'Reviewed the opening again.');
  assert.equal(handoffStale(data, h), true);
  assert.notEqual(handoff(data, p).approvalDecisionId, h.approvalDecisionId);
});
test('visual coverage excludes unavailable source annotations', () => {
  const data = fresh(),
    u = data.draft.units[2];
  assert.deepEqual(coverage(data.draft, data.sources).visuals, [1, 3]);
  data.sources[u.visualRef].available = false;
  assert.deepEqual(coverage(data.draft, data.sources).visuals, [0, 3]);
});
