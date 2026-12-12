import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, sampleSpec } from '../src/lib/shot-list/fixtures.ts';
import {
  byId,
  clone,
  saveSnapshot,
  fields,
  methods,
  readField,
  writeField,
  destinations,
} from '../src/lib/shot-list/models.ts';
import {
  Repository,
  create,
  duplicate,
  remove,
  nudge,
  switchMethod,
  bulk,
  validateShot,
} from '../src/lib/shot-list/commands.ts';
import {
  assess,
  coverageResult,
  setupGroups,
  proposeOrder,
  sourceStatus,
  validateDependencies,
} from '../src/lib/shot-list/validation.ts';
import {
  acknowledge,
  reviseSource,
  decide,
  adopt,
  handoff,
  serialize,
  logOutcome,
  compare,
} from '../src/lib/shot-list/production.ts';
import { adapters, skillProposal, importIntents } from '../src/lib/shot-list/adapters.ts';
import { fixture as boardFixture } from '../src/lib/storyboard/fixtures.ts';
import { handoff as boardExport } from '../src/lib/storyboard/planning.ts';
const doc = () => fixture();
const repo = () => {
  const f = doc();
  return new Repository(f.plan, f.sources);
};
test('Documentary fixture reconciles six scenes, 58 unique shots, 12 selected scene shots and 150 screen seconds', () => {
  const { plan } = doc(),
    demo = plan.shots.filter((s) => s.scene === 'S04');
  assert.equal(plan.scenes.length, 6);
  assert.equal(new Set(plan.shots.map((s) => s.id)).size, 58);
  assert.equal(demo.length, 12);
  assert.equal(
    demo.reduce((n, s) => n + s.ms, 0),
    150000,
  );
  assert.equal(demo[2].id, 'SH-043');
  assert.ok(demo[2].critical);
  assert.ok(demo[2].anchors.some((a) => a.id === 'CL-014'));
  assert.ok(demo[2].anchors.filter((a) => a.kind === 'Storyboard').length > 1);
  assert.deepEqual(doc(), doc());
});
test('CRUD preserves external source identities and independent records', () => {
  const r = repo();
  let id = '';
  r.commit((p) => {
    id = create(p, 'S04', 'Instrument insert', 'Diagram').id;
  });
  r.commit((p) => {
    const s = byId(p, id);
    s.description = 'Detail insert';
    validateShot(p, s);
  });
  let copied = '';
  r.commit((p) => {
    copied = duplicate(p, 'SH-043').id;
  });
  assert.deepEqual(byId(r.plan, copied).anchors, byId(r.plan, 'SH-043').anchors);
  assert.notEqual(byId(r.plan, copied).number, byId(r.plan, 'SH-043').number);
  r.commit((p) => remove(p, copied));
  assert.throws(() => byId(r.plan, copied));
  assert.ok(byId(r.plan, id));
});
test('Presentation sort, story moves and dependency-aware execution order are independent', () => {
  const r = repo(),
    orig = clone(r.plan),
    display = [...r.plan.shots].sort((a, b) => b.ms - a.ms);
  assert.notDeepEqual(display, r.plan.shots);
  assert.deepEqual(r.plan, orig);
  r.commit((p) => nudge(p, 'SH-043', -1));
  assert.deepEqual(r.plan.order, orig.order);
  const story = r.plan.shots.map((s) => s.id);
  r.commit((p) => (p.order = proposeOrder(p)));
  assert.deepEqual(
    r.plan.shots.map((s) => s.id),
    story,
  );
  for (const s of r.plan.shots)
    for (const id of s.depends) assert.ok(r.plan.order.indexOf(id) < r.plan.order.indexOf(s.id));
  r.undo();
  assert.deepEqual(r.plan.order, orig.order);
});
test('Compatible setup grouping accounts for lens, resources, pipeline and unresolved setup', () => {
  const { plan } = doc(),
    s = byId(plan, 'SH-041'),
    other = byId(plan, 'SH-044');
  const group = () => setupGroups(plan).find((g) => g.shots.includes(s))!;
  assert.ok(group().shots.includes(other));
  writeField(other.spec, 'Lens', '85 mm');
  assert.ok(!group().shots.includes(other));
  other.setup = '';
  assert.equal(setupGroups(plan).find((g) => g.shots.includes(other))?.shots.length, 1);
});
test('Each method validates its own specification with independent review, execution and readiness gates', () => {
  const { plan, sources } = doc(),
    s = byId(plan, 'SH-043');
  s.review = 'Approved';
  s.critical = false;
  for (const kind of methods) {
    s.spec = sampleSpec(kind);
    assert.ok(!assess(plan, s, sources).issues.some((f) => f.rule.startsWith('spec.')));
    const field = fields[kind][0];
    writeField(s.spec, field, '');
    assert.ok(assess(plan, s, sources).issues.some((f) => f.ref === field));
  }
  s.spec = sampleSpec('Motion graphics');
  assert.throws(() => writeField(s.spec, 'Lens', '35'));
  assert.equal(assess(plan, s, sources).state, 'Ready');
  s.requirements[1].state = 'Unknown';
  assert.notEqual(assess(plan, s, sources).state, 'Ready');
  s.requirements[1].state = 'Missing';
  assert.equal(assess(plan, s, sources).state, 'Blocked');
  assert.equal(s.review, 'Approved');
});
test('Coverage counts requirement fulfillment once and rejects blocked, cancelled and ineligible substitutes', () => {
  const { plan, sources } = doc(),
    s = byId(plan, 'SH-043'),
    c = plan.coverage.find((c) => c.scene === s.scene)!;
  c.eligible = [s.id, s.id];
  const state = () =>
    coverageResult(c, plan, new Map(plan.shots.map((s) => [s.id, assess(plan, s, sources)])));
  s.requirements[0].state = 'Missing';
  assert.equal(state(), 'Blocked');
  s.requirements[0].state = 'Available';
  s.review = 'Approved';
  assert.equal(state(), 'Covered');
  c.method = 'Archive / stock';
  assert.equal(state(), 'Missing');
  c.state = 'Intentionally omitted';
  c.reason = 'The investigation uses narration here.';
  assert.equal(state(), 'Not applicable');
});
test('Critical removal, cancellation and priority reduction require explicit impact review; failed bulk edits roll back', () => {
  const r = repo(),
    before = clone(r.plan);
  assert.throws(() => r.commit((p) => remove(p, 'SH-043')));
  assert.throws(() => r.commit((p) => bulk(p, ['SH-042', 'SH-043'], { priority: 'Optional' })));
  assert.deepEqual(r.plan, before);
  assert.throws(() =>
    r.commit((p) =>
      logOutcome(p, byId(p, 'SH-043'), 'Cancelled', 'Coverage retained elsewhere', r.sources),
    ),
  );
  r.commit((p) =>
    remove(p, 'SH-043', { confirmed: true, reason: 'Use the simplified comparison shot.' }),
  );
  assert.ok(!r.plan.coverage.some((c) => c.eligible.includes('SH-043')));
  assert.ok(r.plan.decisions.some((d) => d.after === 'Removed critical shot'));
  r.undo();
  assert.deepEqual(r.plan, before);
});
test('Method changes preserve identity, archive incompatible fields and restore them through undo and redo', () => {
  const r = repo(),
    prior = clone(byId(r.plan, 'SH-043'));
  r.commit((p) => switchMethod(p, byId(p, prior.id), 'Live action'));
  let s = byId(r.plan, prior.id);
  assert.equal(s.intent, prior.intent);
  assert.deepEqual(s.anchors, prior.anchors);
  assert.deepEqual(s.options.at(-1)?.spec, prior.spec);
  assert.equal(s.spec.kind, 'Live action');
  assert.deepEqual(s.spec.values, {});
  r.undo();
  assert.deepEqual(byId(r.plan, prior.id), prior);
  r.undo(true);
  s = byId(r.plan, prior.id);
  const archived = s.options.at(-1)!;
  r.commit((p) => adopt(p, byId(p, s.id), archived, 'Restore the motion design brief'));
  assert.deepEqual(byId(r.plan, s.id).spec, prior.spec);
});
test('Selective ripple compares captured revisions and leaves unrelated shots and approved snapshots intact', () => {
  const { plan, sources } = doc(),
    s = byId(plan, 'SH-043');
  s.review = 'Approved';
  const snapshot = saveSnapshot(plan, sources, 'Approved design');
  const a = s.anchors.find((a) => a.kind === 'Storyboard')!;
  const revised = reviseSource(
    sources,
    a.id,
    'Visual intent changed',
    'Show both qualifications before revealing the result.',
  );
  const unrelated = plan.shots.filter((x) => !x.anchors.some((r) => r.id === a.id));
  for (const x of unrelated) assert.deepEqual(assess(plan, x, revised), assess(plan, x, sources));
  assert.equal(sourceStatus(a, revised), 'Stale');
  assert.throws(() => acknowledge(plan, s, a.id, revised, ''));
  acknowledge(plan, s, a.id, revised, 'Reassessed the visual qualification.');
  assert.equal(
    sourceStatus(
      s.anchors.find((x) => x.id === a.id)!,
      revised,
    ),
    'Current',
  );
  assert.equal(s.review, 'Needs review');
  assert.equal(byId(snapshot.plan, s.id).review, 'Approved');
  assert.equal(
    sourceStatus(
      byId(snapshot.plan, s.id).anchors.find((x) => x.id === a.id)!,
      revised,
    ),
    'Stale',
  );
  assert.throws(() => snapshot.plan.shots.pop());
});
test('Review decisions, source removal and demonstration completion receipts retain a reason and version', () => {
  const { plan, sources } = doc(),
    s = byId(plan, 'SH-043');
  assert.throws(() => decide(plan, s, 'Approved', '', sources));
  decide(plan, s, 'Approved', 'Verified planned layers and source labels.', sources);
  assert.equal(assess(plan, s, sources).state, 'Ready');
  logOutcome(plan, s, 'Asset produced', 'Local rehearsal outcome.', sources);
  assert.equal(s.execution, 'Completed');
  const a = s.anchors.find((a) => a.kind === 'Storyboard')!,
    changed = reviseSource(sources, a.id, 'Panel removed', 'Scene condensed.');
  assert.equal(assess(plan, s, changed).state, 'Blocked');
  acknowledge(plan, s, a.id, changed, 'Remove missing visual.');
  assert.ok(!s.anchors.some((x) => x.id === a.id));
  assert.equal(plan.decisions.at(-1)?.shotRevision, s.revision);
});
test('Seven destination previews retain source versions, routes, shot order, dependencies, findings and distinct timing units', () => {
  const { plan, sources } = doc();
  for (const d of destinations) {
    const h = handoff(plan, sources, ['SH-045', 'SH-043'], d);
    assert.deepEqual(
      h.rows.map((r) => r.shotId),
      ['SH-043', 'SH-045'],
    );
    assert.equal(h.rows[0].route.kind, 'motion-design-brief');
    assert.equal(h.rows[0].screenMs, 18000);
    assert.equal(h.rows[0].executionMinutes, null);
    assert.ok(h.rows[0].sourceReferences.every((a) => a.version));
    assert.ok(h.rows[1].findings.length);
    assert.ok(Object.isFrozen(h.rows));
    assert.equal(JSON.parse(serialize(h, 'JSON')).shotListRevision, plan.revision);
    assert.match(serialize(h, 'CSV'), /sourceReferences/);
    assert.match(serialize(h, 'Markdown'), /SH-043/);
  }
  assert.throws(() => handoff(plan, sources, [], 'Studio'));
});
test('Empty and exception fixtures surface invalid duration, numbering, stale sources, unresolved assets and missing method inputs', () => {
  const empty = fixture('empty');
  assert.equal(empty.plan.shots.length, 0);
  assert.deepEqual(proposeOrder(empty.plan), []);
  const { plan, sources } = fixture('exceptions');
  const all = plan.shots.flatMap((s) => assess(plan, s, sources).issues).map((f) => f.rule);
  for (const rule of [
    'identity.number',
    'timing.screen',
    'anchor.Storyboard',
    'source.Missing',
    'source.Stale',
    'spec.Animation brief',
    'spec.Reference IDs',
    'critical.fallback',
    'requirement.Resource',
  ])
    assert.ok(all.includes(rule), rule);
  assert.throws(() => validateShot(plan, plan.shots[0]));
});
test('An invalid dependency graph cannot be committed or offered as an execution plan', () => {
  const r = repo(),
    before = r.plan;
  assert.throws(() => r.commit((p) => (byId(p, 'SH-041').depends = ['SH-044'])));
  assert.equal(r.plan, before);
  const p = clone(r.plan);
  p.shots[0].depends = ['missing'];
  assert.throws(() => validateDependencies(p));
});
test('Approved storyboard manifest imports use the actual upstream contract and reject malformed rows', () => {
  const { board, sources } = boardFixture('valley'),
    p = doc().plan;
  const h = boardExport(board, ['PN-007'], 'Shot List', sources);
  const [intent] = importIntents(h, p.scenes, board.id, doc().sources);
  assert.equal(intent.id, 'PN-007');
  assert.equal(intent.scene, 'S04');
  assert.ok(intent.anchors.some((a) => a.kind === 'Claim'));
  assert.ok(intent.anchors.some((a) => a.kind === 'Beat'));
  assert.equal(intent.origin?.revision, board.revision);
  assert.throws(() =>
    importIntents({ ...h, documentId: 'other' }, p.scenes, board.id, doc().sources),
  );
  assert.equal(intent.anchors[0].version, h.rows[0].anchors[0].source.revision);
  assert.throws(() =>
    importIntents({ ...h, destination: 'Studio' }, p.scenes, board.id, doc().sources),
  );
  assert.throws(() =>
    importIntents({ ...h, rows: [...h.rows, ...h.rows] }, p.scenes, board.id, doc().sources),
  );
});
test('Twelve assistants resolve to actual registry descriptors and proposals target one shot revision', () => {
  const { plan } = doc();
  assert.equal(adapters.length, 12);
  assert.ok(adapters.every((d) => d.registered));
  const s = byId(plan, 'SH-043'),
    p = skillProposal(s, adapters[0].id);
  assert.equal(p.revision, s.revision);
  assert.equal(p.shot, s.id);
  assert.ok(readField(s.spec, p.field));
  assert.throws(() => skillProposal(s, 'absent'));
});
test('Snapshot comparison reports execution order and content changes separately', () => {
  const r = repo(),
    before = clone(r.plan);
  r.commit((p) => (p.order = proposeOrder(p)));
  assert.deepEqual(compare(r.plan, before), ['Execution order changed']);
});
test('Human approval captures a frozen revision with its source evidence', () => {
  const r = repo();
  r.commit((p) =>
    decide(p, byId(p, 'SH-043'), 'Approved', 'Checked both panel references.', r.sources),
  );
  const approved = r.snapshots[0];
  assert.equal(byId(approved.plan, 'SH-043').review, 'Approved');
  assert.equal(approved.plan.revision, r.plan.revision);
  r.undo();
  assert.equal(byId(r.plan, 'SH-043').review, 'In review');
  assert.equal(byId(approved.plan, 'SH-043').review, 'Approved');
});
test('A missing or unknown prerequisite propagates through the production chain', () => {
  const { plan, sources } = doc(),
    first = byId(plan, 'SH-041'),
    second = byId(plan, 'SH-044'),
    last = byId(plan, 'SH-052');
  last.depends = [second.id];
  first.requirements[0].state = 'Unknown';
  assert.notEqual(assess(plan, last, sources).state, 'Ready');
  first.requirements[0].state = 'Missing';
  assert.equal(assess(plan, last, sources).state, 'Blocked');
  assert.ok(
    assess(plan, second, sources).issues.some(
      (f) => f.rule === 'prerequisite.readiness' && f.ref === first.id,
    ),
  );
});
test('Switching routes replaces execution effort without changing screen timing', () => {
  const { plan } = doc(),
    s = byId(plan, 'SH-043'),
    ms = s.ms;
  s.effortMinutes = 45;
  s.options[0].effortMinutes = 12;
  adopt(plan, s, s.options[0], 'Use the simpler graphic.');
  assert.equal(s.effortMinutes, 12);
  assert.equal(s.options.at(-1)?.effortMinutes, 45);
  assert.equal(s.ms, ms);
  switchMethod(plan, s, 'Live action');
  assert.equal(s.effortMinutes, null);
});
