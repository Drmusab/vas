import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from '../src/lib/blueprint/fixtures.ts';
import {
  clone,
  connected,
  destinations,
  node,
  type Requirement,
  type WorkPackage,
  type Deliverable,
} from '../src/lib/blueprint/models.ts';
import {
  analyze,
  cycles,
  impact,
  suggestions,
  disposition,
} from '../src/lib/blueprint/analysis.ts';
import {
  create,
  duplicate,
  link,
  unlink,
  removeDraft,
  review,
  saveCriterion,
  saveAssumption,
  adopt,
  decide,
  origin,
  compare,
  reassess,
  Repository,
  requireScope,
  registerSource,
} from '../src/lib/blueprint/repository.ts';
import { compile, serialize } from '../src/lib/blueprint/compiler.ts';
import { descriptors, sample } from '../src/lib/blueprint/skills.ts';
import { readShotHandoff } from '../src/lib/blueprint/handoff.ts';
import { handoff } from '../src/lib/shot-list/production.ts';
import { fixture as shots } from '../src/lib/shot-list/fixtures.ts';
test('Requirement CRUD retains identity and never deletes upstream records', () => {
  const r = new Repository(fixture('empty')),
    sources = clone(r.plan.sources);
  let id = '',
    copy = '';
  r.commit('Create a draft', (p) => {
    const n = create(p, 'Requirement', 'Color key') as Requirement;
    id = n.id;
    n.purpose = 'Distinguish the two samples';
    origin(p, n, '', 'Editorial request.');
  });
  r.commit('Rename', (p) => (node(p, id).title = 'Color and shape key'));
  r.commit('Duplicate', (p) => (copy = duplicate(p, id).id));
  r.commit('Archive', (p) => ((node(p, id) as Requirement).life = 'Archived'));
  r.commit('Restore', (p) => ((node(p, id) as Requirement).life = 'Proposed'));
  assert.notEqual(id, copy);
  assert.equal(node(r.plan, id).title, 'Color and shape key');
  r.commit('Delete draft copy', (p) => removeDraft(p, copy));
  assert.deepEqual(sources, r.plan.sources);
  assert.throws(() => node(r.plan, copy));
  r.undo();
  assert.equal(node(r.plan, copy).review, 'Draft');
});
test('Many-to-many relationships are canonical, justified and atomically reversible', () => {
  const r = new Repository(fixture()),
    original = clone(r.plan),
    old = r.plan.links.find((l) => l.kind === 'Assignment' && l.from === 'REQ-002')!;
  r.commit('Move responsibility', (p) => {
    unlink(p, old);
    link(p, 'Assignment', 'REQ-002', 'WP-008', 'Owns accessible presentation.');
  });
  assert.deepEqual(connected(r.plan, 'REQ-002', 'Assignment'), ['WP-008']);
  r.undo();
  assert.deepEqual(r.plan, original);
  r.undo(true);
  const valid = clone(r.plan);
  assert.throws(() =>
    r.commit('Invalid batch', (p) => {
      link(p, 'Assignment', 'REQ-006', 'WP-008', 'Accessibility');
      link(p, 'Assignment', 'REQ-002', 'WP-008', 'Duplicate');
    }),
  );
  assert.deepEqual(r.plan, valid);
  assert.throws(() => link(r.plan, 'Ownership', 'REQ-002', 'DEL-001', 'Wrong types'));
  assert.throws(() => link(r.plan, 'Assignment', 'REQ-002', 'WP-005', ' '));
});
test('Coverage derives valid outputs and excludes justified omissions', () => {
  const p = fixture(),
    report = analyze(p);
  assert.deepEqual(report.counts, {
    eligible: 11,
    covered: 5,
    deliverables: 9,
    complete: 5,
    withCriteria: 6,
  });
  assert.equal(report.coverage(node(p, 'REQ-031') as Requirement), 'Excluded with justification');
  assert.equal(report.coverage(node(p, 'REQ-006') as Requirement), 'Partially covered');
  assert.equal(report.coverage(node(p, 'REQ-023') as Requirement), 'Uncovered');
  assert.equal(report.coverage(node(p, 'REQ-017') as Requirement), 'Unverifiable');
  p.criteria = p.criteria.filter((c) => c.deliverable !== 'DEL-010');
  assert.equal(analyze(p).counts.covered, 4);
  assert.equal(compile(p, 'WP-007').state, 'Blocked');
  assert.ok(report.issues('DEL-023').some((f) => f.rule === 'deliverable.orphan'));
});
test('Contract compiler preserves scope, inputs, criteria, constraints, revisions and four destination views', () => {
  const p = fixture(),
    r = node(p, 'REQ-009') as Requirement;
  r.constraints.push({
    id: 'LANG',
    kind: 'Technical',
    text: 'English narration with approved pronunciations.',
  });
  origin(p, r, 'Script|SB-042', '');
  const m = compile(p, 'WP-007', true);
  assert.equal(m.state, 'Compiled locally');
  assert.equal(m.origins.length, 2);
  assert.equal(m.sources[0].entity, 'SB-042');
  assert.equal(m.constraints[0].id, 'LANG');
  assert.equal(m.criteria[0].status, 'Not tested');
  assert.equal(m.blueprintRevision, p.revision);
  assert.deepEqual(compile(p, 'WP-007', true), m);
  for (const d of destinations) {
    const json = JSON.parse(serialize(m, d, 'JSON'));
    assert.equal(json.destination, d);
    assert.deepEqual(json.preview, m.views[d]);
    const markdown = serialize(m, d, 'Markdown');
    assert.ok(markdown.includes('DEL-010'));
    assert.ok(markdown.includes(m.scope.project));
    assert.ok(markdown.includes(m.workPackage.revision));
    assert.ok(serialize(m, d, 'CSV').includes('DEL-010'));
  }
  assert.throws(() => m.requirements.pop());
  r.title = 'Another wording';
  assert.notEqual(m.requirements[0].title, r.title);
  assert.equal(compile(p, 'WP-011').state, 'Blocked');
  assert.ok(compile(p, 'WP-011').assumptions.length);
  assert.throws(() => compile(p, 'WP-011', true));
});
test('Build an eligible package from an empty blueprint and reviewed records', () => {
  const r = new Repository(fixture('empty'));
  let req = '',
    wp = '',
    del = '';
  r.commit('Define production scope', (p) => {
    const a = create(p, 'Requirement', 'Identify the comparison') as Requirement,
      b = create(p, 'Work package', 'Graphic design') as WorkPackage,
      d = create(p, 'Deliverable', 'Comparison plate') as Deliverable;
    req = a.id;
    wp = b.id;
    del = d.id;
    a.purpose = 'A readable evidence demonstration';
    origin(p, a, 'Storyboard|PN-007', '');
    b.purpose = 'Produce the graphic';
    b.scope = 'Labeled comparison plate';
    d.purpose = 'Reusable comparison';
    d.format = 'SVG';
    d.spec = 'Two labeled axes';
    link(p, 'Assignment', a.id, b.id, 'Owns design');
    link(p, 'Ownership', b.id, d.id, 'Accountable');
    link(p, 'Satisfaction', a.id, d.id, 'Diagram explains the distinction');
    saveCriterion(p, {
      id: 'AC-1',
      deliverable: d.id,
      description: 'Both axes and sample groups are labeled.',
      required: true,
      method: 'Manual review',
      status: 'Not tested',
      note: '',
      evidence: '',
    });
  });
  assert.equal(compile(r.plan, wp).state, 'Blocked');
  for (const id of [req, wp, del]) {
    r.commit('Submit specification', (p) => review(p, id, 'In review'));
    r.commit('Approve specification', (p) => review(p, id, 'Approved'));
  }
  assert.equal(compile(r.plan, wp, true).state, 'Compiled locally');
  assert.equal(r.plan.criteria[0].status, 'Not tested');
});
test('Missing scientific provenance yields a reviewable, scoped draft proposal', () => {
  const r = new Repository(fixture()),
    s = suggestions(r.plan).find((s) => s.rule === 'science.provenance')!;
  assert.ok(s.sources.includes('Storyboard|PN-007'));
  const count = r.plan.nodes.length;
  r.commit('Defer until source meeting', (p) =>
    decide(p, s.id, s.basis, 'Deferred', 'Await source meeting.', s.target),
  );
  assert.equal(r.plan.nodes.length, count);
  let id = '';
  r.commit(
    'Request a provenance obligation',
    (p) => (id = adopt(p, s, 'Require explicit data sources.')),
  );
  const n = node(r.plan, id) as Requirement;
  assert.equal(n.life, 'Proposed');
  assert.equal(n.review, 'Draft');
  assert.equal(n.policy, 'Data provenance');
  assert.deepEqual(connected(r.plan, id, 'Satisfaction'), ['DEL-001']);
  assert.ok(!suggestions(r.plan).some((v) => v.id === s.id));
});
test('Conflict dispositions are tied to the compared specifications', () => {
  const p = fixture(),
    c = analyze(p).conflicts[0];
  assert.deepEqual(c.records, ['REQ-012', 'REQ-021']);
  decide(
    p,
    c.key,
    c.basis,
    'Intentional variation',
    'Use authentic archive and labeled illustrative inserts as distinct variants.',
    c.deliverable,
  );
  assert.ok(
    !analyze(p)
      .issues('DEL-021')
      .some((f) => f.rule === 'conflict'),
  );
  (node(p, 'REQ-021') as Requirement).purpose = 'Replace evidence with synthetic material.';
  assert.ok(
    analyze(p)
      .issues('DEL-021')
      .some((f) => f.rule === 'conflict'),
  );
  const a = node(p, 'REQ-002') as Requirement;
  a.constraints.push({ id: 'time', kind: 'Required seconds', text: '30' });
  assert.ok(analyze(p).conflicts.some((c) => c.classification === 'Confirmed structural conflict'));
});
test('Cycle and scope checks reject invalid mutations and diagnose a malformed input fixture', () => {
  const r = new Repository(fixture());
  assert.throws(() =>
    r.commit('Self dependency', (p) => link(p, 'Dependency', 'WP-004', 'WP-004', 'Invalid')),
  );
  assert.throws(() =>
    r.commit('Cyclic dependency', (p) => link(p, 'Dependency', 'WP-008', 'WP-004', 'Loop')),
  );
  assert.deepEqual([...cycles(fixture('cycle'))].sort(), ['WP-004', 'WP-008']);
  assert.equal(compile(fixture('cycle'), 'WP-008').state, 'Blocked');
  assert.ok(
    analyze(r.plan)
      .issues('REQ-028')
      .some((f) => f.rule === 'scope.entity'),
  );
  assert.throws(() => link(r.plan, 'Assignment', 'REQ-028', 'WP-004', 'Foreign scope'));
  const n = node(r.plan, 'REQ-028');
  requireScope(r.plan, n);
  assert.equal(n.review, 'Needs review');
  assert.ok(
    !analyze(r.plan)
      .issues(n.id)
      .some((f) => f.rule === 'scope.entity'),
  );
});
test('Source ripple isolates the actual trace, records selective review and preserves approved history', () => {
  const r = new Repository(fixture()),
    src = 'Script|SB-042',
    snap = r.snapshot('Before source update'),
    unrelated = clone(node(r.plan, 'REQ-009'));
  r.commit(
    'Observe supplied revision',
    (p) => (p.sources.find((s) => s.id === src)!.revision = 'script-observation-2'),
  );
  const changed = impact(r.plan, src);
  assert.ok(changed.requirements.includes('REQ-002'));
  assert.ok(!changed.requirements.includes('REQ-009'));
  assert.ok(changed.criteria.length);
  assert.deepEqual(unrelated, node(r.plan, unrelated.id));
  assert.equal(analyze(r.plan).specification(node(r.plan, 'REQ-002')), 'Stale');
  r.commit('Checked qualification', (p) => reassess(p, 'REQ-002', src));
  assert.equal(node(r.plan, 'REQ-002').review, 'Needs review');
  assert.ok(analyze(r.plan).specification(node(r.plan, 'REQ-014')) === 'Stale');
  assert.equal(
    snap.plan.sources.find((s) => s.id === src)?.revision ===
      r.plan.sources.find((s) => s.id === src)?.revision,
    false,
  );
});
test('Output acceptance requires evidence and assumptions require local impact review', () => {
  const p = fixture(),
    c = clone(p.criteria[0]);
  c.status = 'Passed';
  assert.throws(() => saveCriterion(p, c));
  c.evidence = 'Review memo 4';
  c.note = 'Checked labels in the supplied review copy.';
  saveCriterion(p, c);
  assert.equal(p.criteria.at(-1)?.status, 'Passed');
  const a = clone(p.assumptions[0]);
  a.state = 'Confirmed';
  assert.throws(() => saveAssumption(p, a));
  a.state = 'Refuted';
  a.evidence = 'Rights holder response';
  saveAssumption(p, a);
  assert.equal(node(p, 'REQ-012').review, 'Needs review');
  assert.equal(node(p, 'WP-011').review, 'Needs review');
});
test('Snapshots and approved revisions survive edits and restoration', () => {
  const r = new Repository(fixture()),
    s = r.snapshot('Editorial baseline'),
    prev = node(r.plan, 'REQ-009').revision;
  r.commit('Revise narration purpose', (p) => (node(p, 'REQ-009').purpose = 'New wording'));
  assert.notEqual(node(r.plan, 'REQ-009').revision, prev);
  assert.equal(node(r.plan, 'REQ-009').review, 'Draft');
  assert.equal(node(s.plan, 'REQ-009').review, 'Approved');
  assert.ok(compare(s.plan, r.plan).includes('REQ-009 revised'));
  r.restore(s);
  assert.equal(node(r.plan, 'REQ-009').title, node(s.plan, 'REQ-009').title);
  assert.notEqual(r.plan.revision, s.plan.revision);
  assert.throws(() => s.plan.nodes.pop());
  assert.throws(() => review(r.plan, 'REQ-009', 'Approved'));
});
test('Registered skill samples and real Shot List exports are inspectable and scoped', () => {
  const p = fixture();
  assert.equal(descriptors.filter((s) => s.registered).length, 10);
  const s = sample(p, node(p, 'DEL-001') as Deliverable, descriptors[0].registered!);
  assert.ok(s.skill);
  assert.equal(disposition(p, s.id, s.basis), undefined);
  const upstream = shots(),
    pack = handoff(upstream.plan, upstream.sources, ['SH-043'], 'Production Plan'),
    rows = readShotHandoff(p, pack);
  assert.equal(rows[0].revision, pack.rows[0].shotRevision);
  assert.equal(rows[0].entity, 'SH-043');
  assert.throws(() => readShotHandoff(p, { ...pack, project: 'Another project' }));
  assert.throws(() => readShotHandoff(p, { ...pack, rows: [...pack.rows, ...pack.rows] }));
});
test('External references preserve scope and cannot be silently remapped to another episode', () => {
  const p = fixture('empty'),
    s = {
      ...p.sources[0],
      module: 'Teaching Flow' as const,
      entity: 'UNIT-42',
      revision: 'tf-7',
      label: 'Introduce the comparison',
    };
  assert.equal(registerSource(p, s), 'Teaching Flow|UNIT-42');
  assert.throws(() => registerSource(p, s));
  assert.throws(() => registerSource(p, { ...s, episode: 'Another episode' }));
  const upstream = shots(),
    pack = handoff(upstream.plan, upstream.sources, ['SH-043'], 'Production Plan');
  assert.throws(() => readShotHandoff({ ...p, project: 'Another project' }, pack));
});
test('Compiler diagnoses a missing predecessor and follows upstream package specifications', () => {
  const p = fixture();
  p.links.push({
    kind: 'Dependency',
    from: 'MISSING',
    to: 'WP-007',
    reason: 'Fixture with a broken predecessor',
  });
  const broken = compile(p, 'WP-007');
  assert.equal(broken.state, 'Blocked');
  assert.ok(broken.findings.some((f) => f.rule === 'dependency' && f.related.includes('MISSING')));
  p.links.pop();
  link(p, 'Dependency', 'WP-011', 'WP-007', 'Needs a reviewed archive specification');
  assert.ok(
    compile(p, 'WP-007').findings.some(
      (f) => f.rule === 'dependency' && f.related.includes('WP-011'),
    ),
  );
});
test('Restoring an unchanged snapshot still produces a distinct draft with the latest observed catalogue', () => {
  const r = new Repository(fixture('empty')),
    s = r.snapshot('Empty baseline');
  r.restore(s);
  assert.notEqual(r.plan.revision, s.plan.revision);
  r.commit('Register current teaching observation', (p) =>
    registerSource(p, {
      ...p.sources[0],
      module: 'Teaching Flow',
      entity: 'TF-8',
      label: 'Explanation',
      revision: 'tf-rev-3',
    }),
  );
  r.restore(s);
  assert.ok(r.plan.sources.some((v) => v.id === 'Teaching Flow|TF-8'));
  assert.ok(!s.plan.sources.some((v) => v.id === 'Teaching Flow|TF-8'));
  const foreign = clone(s);
  foreign.plan.episode = 'Different episode';
  const before = r.plan;
  assert.throws(() => r.restore(foreign));
  assert.equal(r.plan, before);
});
test('Intersecting dependency cycles flag exactly the participating packages', () => {
  const p = fixture('cycle');
  p.links.push(
    { kind: 'Dependency', from: 'WP-004', to: 'WP-005', reason: 'Shares a setup' },
    { kind: 'Dependency', from: 'WP-005', to: 'WP-008', reason: 'Returns to the loop' },
  );
  link(p, 'Dependency', 'WP-008', 'WP-007', 'Voice follows graphics');
  assert.deepEqual([...cycles(p)].sort(), ['WP-004', 'WP-005', 'WP-008']);
});
