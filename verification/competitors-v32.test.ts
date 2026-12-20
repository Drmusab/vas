import test from 'node:test';
import assert from 'node:assert/strict';
import { createChannelsFixtureDataset } from '../src/lib/channels/fixtures.ts';
import { createDesk } from '../src/lib/channels/competitors/fixtures.ts';
import {
  byId,
  defaults,
  originality,
  profiles,
  selectedPacket,
  type Observation,
  type Method,
} from '../src/lib/channels/competitors/domain.ts';
import {
  evaluateBenchmarkComparability,
  freezeCohort,
  calculateRelativePerformance,
  resetRun,
} from '../src/lib/channels/competitors/benchmark.ts';
import {
  fields,
  storeProfile,
  calculateCompetitorRevisionDiff,
  evaluateSourcePolicy,
  validateObservationScope,
} from '../src/lib/channels/competitors/registry.ts';
import {
  adapt,
  buildCompetitiveIntelligencePacket,
  stagePacket,
  editDraft,
  packetIssues,
  revisePattern,
  transition,
} from '../src/lib/channels/competitors/transfer.ts';
import { summary } from '../src/lib/channels/competitors/selectors.ts';
function setup() {
  const d = createChannelsFixtureDataset(),
    ws = d.workspaces[0].id,
    c = createDesk(d, ws),
    run = c.runs[0];
  const o = byId(c, 'OBS-01')!;
  function compare(id = 'OBS-01', patch: Partial<Observation> = {}, method: Partial<Method> = {}) {
    const row = byId(c, id)!;
    const candidate = { ...row, ...patch };
    const copy = { ...c, observations: c.observations.map((x) => (x === row ? candidate : x)) };
    return evaluateBenchmarkComparability(
      copy,
      { ...run.cohort, method: { ...defaults(), ...method } },
      candidate,
    );
  }
  function proposal() {
    adapt(c, summary(d, c));
    editDraft(c, { checks: [...originality] });
    stagePacket(c);
  }
  return { d, ws, c, o, run, compare, proposal };
}
test('V32 repeatability and deep snapshots', () => {
  const { run, c } = setup();
  assert.deepEqual(run, setup().run);
  assert.ok(Object.isFrozen(run.cohort.method));
  assert.ok(Object.isFrozen(run.results[0].refs));
  assert.ok(Object.isFrozen(c.observations[0].mechanisms));
});
test('Identity uses normalized channel namespace within workspace and keeps owned destinations unchanged', () => {
  const { d, ws, c } = setup(),
    p = profiles(d, ws)[0],
    f = fields(p),
    before = JSON.stringify(d.destinations);
  assert.match(
    storeProfile(d, c, { ...f, channel: 'YOUTUBE:frametheory-demo' }),
    /already registered/,
  );
  assert.match(
    storeProfile(d, c, { ...f, channel: 'youtube:' + d.destinations[0].handleLabel }),
    /Owned destination/,
  );
  assert.equal(storeProfile(d, c, { ...f, channel: 'tiktok:frametheory-demo' }), '');
  assert.equal(JSON.stringify(d.destinations), before);
});
test('Profiles retain revisions and overlapping relationships count one creator', () => {
  const { c, d, ws } = setup(),
    p = profiles(d, ws)[0],
    f = fields(p);
  assert.equal(
    storeProfile(d, c, { ...f, name: 'New name', roles: ['Adjacent', 'Direct'] }, p.id, {
      lists: ['Watch'],
    }),
    '',
  );
  const revised = profiles(d, ws).find((x) => x.id === p.id)!;
  assert.equal(revised.tracking.revision, 2);
  assert.ok(calculateCompetitorRevisionDiff(p, revised).length);
  c.filters.list = 'Watch';
  assert.equal(summary(d, c).tracked.length, 1);
  storeProfile(d, c, fields(revised), revised.id, { state: 'Paused' });
  assert.equal(summary(d, c).tracked.length, 0);
});
test('Medical and empty datasets do not share observations, packets or selections', () => {
  const { d, o, proposal } = setup();
  proposal();
  const other = createDesk(d, d.workspaces[1].id),
    empty = createDesk(d, d.workspaces[2].id);
  assert.equal(validateObservationScope(other, o), false);
  assert.equal(other.packets.length, 0);
  assert.equal(summary(d, empty).subjects.length, 0);
  assert.equal(summary(d, other).eligible.length, 3);
});
test('Age-matched median, range and threshold settings', () => {
  const { compare } = setup(),
    r = compare();
  assert.deepEqual(
    [r.status, r.ratio, r.median, r.range, r.refs.length],
    ['eligible', 3.1, 10000, [8400, 11600], 5],
  );
  assert.equal(compare('OBS-01', {}, { high: 4 }).classification, 'Baseline range');
  assert.equal(compare('OBS-02').classification, 'Negative');
  assert.equal(compare('OBS-01', { views: 0 }).ratio, 0);
  assert.equal(calculateRelativePerformance(12, [4, 8])?.ratio, 2);
  for (const xs of [[], [0, 0], [-1, 4], [Infinity]])
    assert.equal(calculateRelativePerformance(12, xs), null);
});
test('Incompatible observations produce named gates and never rank', () => {
  const { compare } = setup();
  for (const [id, reason] of [
    ['AGE-12', 'AGE'],
    ['STALE', 'STALE'],
    ['POLICY', 'POLICY'],
    ['EXPIRED', 'POLICY'],
    ['NO-COUNT', 'MISSING'],
    ['TT-01', 'PLATFORM'],
    ['ALT-METRIC', 'METRIC'],
    ['PAID-UNKNOWN', 'PROMOTION_UNKNOWN'],
    ['OBS-08', 'MARKET'],
  ]) {
    const r = compare(id);
    assert.equal(r.ratio, null);
    assert.equal(r.median, null);
    assert.ok(
      r.reasons.some((x) => x.code === reason),
      id,
    );
  }
  assert.equal(compare('OBS-01', { promotion: 'Paid' }).ratio, null);
  assert.equal(compare('OBS-01', { window: 'Daily' }).ratio, null);
  assert.equal(compare('OBS-01', { ws: 'untrusted' }).ratio, null);
  assert.equal(compare('OBS-01', { views: -2 }).ratio, null);
});
test('Insufficient and zero-median cohorts are distinct', () => {
  const { compare } = setup();
  const thin = compare('THIN', {}, { format: 'Case study', topic: 'Workflows' });
  assert.equal(thin.status, 'limited');
  assert.equal(thin.refs.length, 1);
  assert.equal(thin.ratio, null);
  const zero = compare('ZERO', {}, { format: 'Series', topic: 'Memory' });
  assert.equal(zero.reasons[0].code, 'MEDIAN');
  assert.equal(zero.ratio, null);
});
test('Duplicate baseline references are counted once, target is excluded, conflicts block', () => {
  const { c, o, compare } = setup();
  const b = c.observations.find((x) => x.purpose === 'Baseline')!;
  c.observations.push({ ...b, id: 'duplicate' }, { ...o, purpose: 'Baseline', id: 'self' });
  assert.equal(compare().refs.length, 5);
  assert.equal(compare().ratio, 3.1);
  c.observations.push({ ...b, id: 'conflict', views: 17 });
  assert.equal(compare().ratio, null);
});
test('Permission checks default to unknown and respect expiration', () => {
  const { c, o, compare } = setup();
  assert.equal(evaluateSourcePolicy(c, { ...o, policy: 'unknown' }, 'share'), 'unknown');
  assert.equal(evaluateSourcePolicy(c, byId(c, 'EXPIRED')!, 'display'), 'restricted');
  assert.equal(evaluateSourcePolicy(c, byId(c, 'LOCAL')!, 'compute'), 'permitted');
  assert.equal(evaluateSourcePolicy(c, byId(c, 'LOCAL')!, 'share'), 'restricted');
  assert.equal(compare('OBS-01', { policy: 'unknown' }).ratio, null);
});
test('Frozen benchmark identity survives later cohort and filter changes', () => {
  const { d, c, run } = setup();
  assert.match(freezeCohort(d, c, { ...defaults(), minimum: 0 }), /positive age/);
  const method = { ...defaults(), minimum: 8 };
  assert.equal(freezeCohort(d, c, method), '');
  method.minimum = 1;
  assert.equal(c.runs[1].results[0].ratio, null);
  assert.equal(run.results[0].ratio, 3.1);
  resetRun(d, c, run.cohort.id);
  c.filters.platform = 'tiktok';
  assert.deepEqual(
    summary(d, c).subjects.map((x) => x.id),
    ['TT-01'],
  );
  assert.equal(run.cohort.filters.platform, '');
});
test('Distinct observed low, empty, uncollected and thin cells', () => {
  const { c, d } = setup();
  const m = summary(d, c);
  assert.ok(m.cells.some((x) => x.status === 'Low' && x.count === 1));
  assert.ok(m.cells.some((x) => x.status === 'Zero observed' && x.count === 0));
  assert.ok(m.cells.some((x) => x.status === 'Unknown' && x.count === null));
  c.filters.platform = 'tiktok';
  assert.ok(summary(d, c).cells.some((x) => x.status === 'Insufficient'));
});
test('Packaging changes have distinct detection intervals, invalid cross-publication pairs excluded', () => {
  const { c, d } = setup();
  assert.equal(summary(d, c).changes.length, 15);
  c.changes[0].before = 'OBS-02-PRE';
  assert.equal(summary(d, c).changes.length, 14);
});
test('Mechanism evidence includes failures and success without the hook', () => {
  const { d, c } = setup(),
    row = summary(d, c).pattern;
  assert.equal(row.counter[0].subject, 'OBS-02');
  assert.equal(row.support[0].subject, 'OBS-01');
  assert.equal(row.alternatives[0].subject, 'OBS-04');
});
test('Local edits clear review checks and preserve immutable evidence', () => {
  const { c, proposal, run } = setup();
  proposal();
  const old = c.draft!.adaptation;
  editDraft(c, { adaptation: 'New outline' });
  assert.equal(c.draft?.checks.length, 0);
  assert.equal(packetIssues(c, selectedPacket(c)!).length, 1);
  editDraft(c, 'Undo');
  assert.equal(c.draft?.adaptation, old);
  editDraft(c, 'Redo');
  assert.equal(c.draft?.adaptation, 'New outline');
  assert.equal(c.runs[0], run);
});
test('Unreviewed, local-only and stale pattern revisions cannot be handed off', () => {
  const { d, c, proposal } = setup();
  proposal();
  editDraft(c, { extra: ['LOCAL'] });
  editDraft(c, { checks: [...originality] });
  stagePacket(c);
  assert.equal(transition(d, c, 'Under review'), false);
  proposal();
  revisePattern(c, 'PAT-014', 'Contradicted');
  assert.equal(transition(d, c, 'Under review'), false);
});
test('Approval rechecks every baseline permission and rejects revoked sharing', () => {
  const { d, c, proposal } = setup();
  proposal();
  assert.ok(transition(d, c, 'Under review'));
  assert.ok(transition(d, c, 'Ready'));
  c.policies[0].permissions.share = 'restricted';
  assert.equal(transition(d, c, 'Simulated handoff'), false);
});
test('Frozen results cannot expose a derived ratio after permission or freshness changes', () => {
  const { d, c, run } = setup();
  c.policies[0].permissions.compute = 'restricted';
  assert.equal(summary(d, c).outliers.length, 0);
  assert.equal(summary(d, c).row.ratio, null);
  assert.equal(run.results[0].ratio, 3.1);
  c.policies[0].permissions.compute = 'permitted';
  c.now = new Date(Date.parse(c.now) + 22 * 86400000).toISOString();
  assert.equal(summary(d, c).eligible.length, 0);
});
test('Repeated target references are never ranked twice', () => {
  const { c, o, compare } = setup();
  c.observations.push({ ...o, id: 'REPEATED' });
  assert.equal(compare().ratio, null);
  assert.ok(compare().reasons.some((r) => r.code === 'DUPLICATE'));
});
test('Zero-observation proposals retain the denominator and require a shareable source set', () => {
  const { c, d } = setup();
  const m = summary(d, c);
  assert.equal(m.cell.count, 0);
  adapt(c, m, 'Analyze → Opportunities', true);
  editDraft(c, { checks: [...originality] });
  stagePacket(c);
  assert.equal(c.draft?.sample.length, m.cell.sample);
  assert.ok(selectedPacket(c)?.observations.includes('LOCAL'));
  assert.equal(transition(d, c, 'Under review'), false);
  c.shareableOnly = true;
  adapt(c, summary(d, c), 'Analyze → Opportunities', true);
  editDraft(c, { checks: [...originality] });
  stagePacket(c);
  assert.equal(c.draft?.sample.length, m.cell.sample - 1);
  assert.equal(transition(d, c, 'Under review'), true);
});
test('Packet preview is pure and a returned proposal requires fresh review', () => {
  const { d, c } = setup();
  adapt(c, summary(d, c));
  editDraft(c, { checks: [...originality] });
  const preview = buildCompetitiveIntelligencePacket(c);
  assert.ok(preview && Object.isFrozen(preview.draft));
  assert.equal(c.packets.length, 0);
  stagePacket(c);
  assert.ok(transition(d, c, 'Under review'));
  assert.ok(transition(d, c, 'Returned'));
  stagePacket(c);
  assert.equal(selectedPacket(c)?.id, preview.id);
  assert.equal(selectedPacket(c)?.status, 'Draft');
  assert.equal(transition(d, c, 'Ready'), false);
});
test('Handoff creates exactly one scoped preview without a canonical experiment', () => {
  const { d, c, proposal } = setup(),
    before = d.handoffPreviews.length;
  proposal();
  assert.equal(transition(d, c, 'Simulated handoff'), false);
  assert.ok(transition(d, c, 'Under review'));
  assert.ok(transition(d, c, 'Ready'));
  assert.ok(transition(d, c, 'Simulated handoff'));
  assert.equal(transition(d, c, 'Simulated handoff'), false);
  assert.equal(d.handoffPreviews.length, before + 1);
  assert.equal(d.handoffPreviews[0].destinationHref, '/analyze/experiments');
  assert.ok(transition(d, c, 'Accepted'));
  proposal();
  editDraft(c, { checks: [...originality].reverse() });
  stagePacket(c);
  assert.equal(transition(d, c, 'Under review'), false);
});
