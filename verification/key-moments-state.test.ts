import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, scenarios, skills, addCandidate } from '../src/lib/key-moments/fixtures.ts';
import {
  validRange,
  filterMoments,
  inspect,
  transitions,
  recordDecision,
  preferred,
  saveCut,
  approvedCut,
  prepare,
  handoffIssues,
  handoffStale,
  copy,
  portfolio,
  delta,
  freshness,
  packTracks,
  historyStep,
  councilDecision,
  compareMoments,
  eligibleSource,
} from '../src/lib/key-moments/domain.ts';
import { destinations, span } from '../src/lib/key-moments/models.ts';
const fixture = () => createProject('doc');
const filters = { q: '', role: 'All', status: 'All', warnings: false, priority: false } as const;
test('half-open source ranges reject non-integer, empty, negative and unbounded intervals', () => {
  for (const [a, b, d] of [
    [-1, 7, 8],
    [1, 1, 3],
    [4, 3, 5],
    [0, 8, 7],
    [0, 4.5, 8],
    [0, 1, 0],
    [NaN, 5, 9],
  ])
    assert.equal(validRange({ startMs: a, endMs: b }, d), false);
  assert.ok(validRange({ startMs: 0, endMs: 7 }, 7));
});
test('documentary fixture has the five approved reference identities and exact original timings', () => {
  const p = fixture();
  assert.deepEqual(
    p.moments.map((m) => [m.id, span(m.range), m.status]),
    [
      ['KM-001', '04:18–04:42', 'candidate'],
      ['KM-024', '08:12–08:36', 'needs_context'],
      ['KM-031', '12:05–12:31', 'in_review'],
      ['KM-042', '18:40–19:04', 'candidate'],
      ['KM-053', '24:10–24:39', 'approved'],
    ],
  );
  assert.deepEqual(p, fixture());
});
test('project scenarios resolve bounded, project-owned anchors and independent stress records', () => {
  for (const [key] of scenarios) {
    const p = createProject(key);
    assert.equal(p.moments.length, key === '100' ? 100 : key === '500' ? 500 : 5);
    for (const m of p.moments) {
      assert.ok(validRange(m.range, p.asset.durationMs));
      assert.ok(Object.keys(m.refs).every((id) => eligibleSource(p, m, id)));
      assert.ok(m.cuts.every((c) => validRange(c, p.asset.durationMs)));
    }
  }
  assert.equal(skills.filter((s) => s.status === 'unavailable').length, 0);
});
test('search handles surrounding transcript text, editorial filters and stable priority ordering', () => {
  const p = fixture();
  assert.deepEqual(
    filterMoments(p, { ...filters, q: 'lower ridge' }).map((m) => m.id),
    ['KM-024'],
  );
  assert.equal(filterMoments(p, { ...filters, warnings: true }).length, 2);
  assert.equal(filterMoments(p, { ...filters, priority: true })[0].id, 'KM-024');
  assert.equal(filterMoments(p, { ...filters, role: 'Evidence', status: 'approved' }).length, 0);
});
test('source qualification is anchored and cannot be replaced by a high editorial rating', () => {
  const p = fixture(),
    m = p.moments[1];
  assert.ok(inspect(p, m).some((f) => f.code === 'omitted' && f.level === 'blocking'));
  assert.throws(() => recordDecision(p, m, 'approved', 'Test', 'Me', true));
  recordDecision(p, m, 'in_review', 'Inspect the caveat', 'Me', false);
  assert.throws(() => recordDecision(p, m, 'approved', 'Looks good', 'Me', true));
  assert.equal(p.decisions.length, 2);
});
test('qualified cut approval requires author, rationale and advisory acknowledgement and captures immutable lineage', () => {
  const p = fixture(),
    m = p.moments[1],
    original = copy(m.range),
    records = copy(p.records);
  saveCut(p, m, { ...m.cuts[2], notes: 'Preserve qualification' }, true);
  recordDecision(p, m, 'in_review', 'Context restored', 'Editor', false);
  for (const [reason, author, ack] of [
    ['', 'Editor', true],
    ['Ready', '', true],
    ['Ready', 'Editor', false],
  ] as const)
    assert.throws(() => recordDecision(p, m, 'approved', reason, author, ack));
  recordDecision(p, m, 'approved', 'Keep the research qualification', 'Editor', true);
  const d = p.decisions.at(-1)!;
  assert.equal(d.assetVersion, 1);
  assert.equal(d.cut.id, m.preferred);
  assert.equal(d.acknowledged.length, 1);
  assert.ok(approvedCut(p, m));
  assert.deepEqual(original, m.range);
  assert.deepEqual(records, p.records);
  assert.ok(transitions.approved.includes('in_review'));
});
test('variants remain independent and shortening alone cannot create an annotated-caveat finding', () => {
  const p = fixture(),
    m = p.moments[2],
    old = copy(m.cuts[1]);
  saveCut(p, m, { ...m.cuts[0], endMs: m.range.endMs - 1000 }, true);
  assert.deepEqual(old, m.cuts[1]);
  assert.ok(!inspect(p, m).some((i) => i.code === 'omitted'));
  assert.throws(() => saveCut(p, m, { ...m.cuts[0], endMs: NaN }, true));
  assert.equal(m.range.endMs, 751000);
});
test('unavailable, foreign and missing references block approval; source changes leave previous decisions intact', () => {
  const p = fixture(),
    m = p.moments[4],
    old = copy(p.decisions);
  const id = m.segments[1];
  p.records[id].revision++;
  assert.equal(freshness(p, m), 'Needs revalidation');
  assert.ok(handoffStale(p, p.handoffs[0]));
  p.records[id].available = false;
  assert.equal(freshness(p, m), 'Source unavailable');
  assert.throws(() => recordDecision(p, m, m.status, 'Review', 'Ed', true, 'revalidation'));
  p.records[id].available = true;
  recordDecision(p, m, m.status, 'Verified against new mock revision', 'Ed', true, 'revalidation');
  assert.equal(freshness(p, m), 'Current');
  assert.equal(m.status, 'approved');
  assert.deepEqual(old, p.decisions.slice(0, old.length));
  p.records[id].workspaceId = 'foreign';
  assert.equal(eligibleSource(p, m, id), undefined);
  delete m.refs[id];
  assert.ok(inspect(p, m).some((f) => f.code === 'anchor'));
});
test('source revalidation cannot transfer editorial approval to a different cut', () => {
  const p = fixture(),
    m = p.moments[4];
  saveCut(p, m, { ...m.cuts[2] }, true);
  p.records[m.assetId].revision++;
  recordDecision(p, m, m.status, 'Reviewed source update', 'Editor', false, 'revalidation');
  assert.equal(approvedCut(p, m), false);
  assert.throws(() => prepare(p, m, 'Studio', ''));
});
test('five typed draft destinations retain stable ranges, refs and review revisions', () => {
  const p = fixture(),
    m = p.moments[4];
  for (const dest of destinations) {
    const h = prepare(p, m, dest, 'Use cautiously');
    assert.equal(h.status, 'Handoff Draft — Not Sent');
    assert.deepEqual(h.refs, m.refs);
    assert.deepEqual(h.cut, preferred(m));
    assert.notEqual(h.cut, preferred(m));
    assert.deepEqual(h.original, m.range);
    assert.equal(h.reviewRevision, m.revision);
  }
  assert.ok(handoffIssues(p, p.moments[0], 'Script').length);
  assert.throws(() => prepare(p, m, 'Narrative Structure', '', 'other-workspace-beat'));
});
test('review state and checked subset drive portfolio totals and observations', () => {
  const p = fixture();
  assert.equal(portfolio(p, []).counts.approved, 1);
  recordDecision(p, p.moments[2], 'approved', 'Use the field record', 'Editor', true);
  assert.equal(portfolio(p, []).counts.approved, 2);
  assert.equal(portfolio(p, ['KM-024']).duration, 24000);
  assert.equal(
    portfolio(p, ['KM-024', 'KM-042']).observations.some(
      (s) => s.includes('same') || s.includes('claim'),
    ),
    true,
  );
});
test('manual marks require an owned, available and containing transcript passage', () => {
  const p = fixture(),
    m = p.moments[1],
    r = copy(p.records);
  assert.throws(() => addCandidate(p, 'Bad', 'Other', m.range, m.segments[0]));
  const n = addCandidate(p, 'Alternate reveal', 'Reveal', m.range, m.segments[1]);
  assert.equal(n.status, 'candidate');
  assert.equal(n.segments[1], m.segments[1]);
  assert.notEqual(n.id, m.id);
  assert.deepEqual(p.records, r);
});
test('council acceptance records only a local proposal, and a preference requires two alternatives', () => {
  const p = fixture(),
    r = p.recommendations[1];
  const source = copy(p.moments);
  councilDecision(p, r, 'accepted', 'Retain the annotation');
  assert.equal(p.proposals.length, 1);
  assert.throws(() => councilDecision(p, r, 'accepted', 'Duplicate'));
  assert.throws(() =>
    compareMoments(p, 'KM-001', 'KM-001', 'Intro', 'KM-001', 'Set up the reveal'),
  );
  compareMoments(p, 'KM-001', 'KM-024', 'Intro', 'KM-001', 'Set up the reveal');
  assert.deepEqual(p.moments, source);
  assert.ok(p.recommendations.some((r) => r.status === 'rejected'));
});
test('source atlas packs intersecting ranges onto separate tracks with accurate ratios', () => {
  const p = createProject('500');
  const cells = packTracks(p.moments, p.asset.durationMs);
  assert.equal(cells.length, 500);
  assert.ok(cells[1].track !== cells[0].track);
  for (const c of cells) {
    assert.equal(c.left, (c.moment.range.startMs / p.asset.durationMs) * 100);
    assert.ok(c.width > 0 && c.left + c.width <= 100);
  }
});
test('missing cuts and foreign asset references cannot be packaged as a usable handoff', () => {
  const p = fixture(),
    m = p.moments[4];
  m.preferred = 'missing-variant';
  assert.ok(inspect(p, m).some((f) => f.level === 'blocking'));
  for (const dest of destinations) assert.throws(() => prepare(p, m, dest, ''));
  m.preferred = m.cuts[0].id;
  m.assetId = 'foreign-media';
  assert.throws(() => prepare(p, m, 'Story Diagnostics', ''));
});

test('undo and redo restore the exact editorial snapshot and source captures', () => {
  const original = fixture(),
    changed = copy(original),
    past = [original],
    future: typeof past = [];
  changed.records[changed.asset.id].revision++;
  assert.equal(delta(changed, changed.moments[0]).length, 1);
  const restored = historyStep(changed, past, future, 'undo');
  assert.deepEqual(restored, original);
  assert.deepEqual(historyStep(restored, past, future, 'redo'), changed);
});
