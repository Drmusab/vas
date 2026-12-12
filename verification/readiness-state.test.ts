import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Repository } from '../src/lib/readiness/repository.ts';
import { evaluate, restrict, probe, orderedActions, handoff } from '../src/lib/readiness/engine.ts';
import {
  fixtures,
  targets,
  basePolicy,
  studioSpec,
  templateRevision,
} from '../src/lib/readiness/catalog.ts';
import { clone, later, startClock, templates } from '../src/lib/readiness/models.ts';
import { importPackage } from '../src/lib/readiness/intake.ts';
import { compile, serialize } from '../src/lib/blueprint/compiler.ts';
import { fixture as blueprint } from '../src/lib/blueprint/fixtures.ts';
import { intake } from '../src/lib/runway/contracts.ts';
import { imported, manifest } from '../src/lib/runway/repository.ts';
const edit = targets.find((t) => t.id === 'EDIT')!,
  p = basePolicy(edit);
function request(r: Repository, id = 'EDIT') {
  const t = r.target(id);
  r.request(t, r.live(t).scope.allowed, 'Review the selected scope.', true);
  return t;
}
test('Deterministic technical eligibility is separate from the local decision', () => {
  const i = fixtures();
  assert.deepEqual(evaluate(edit, p, i, startClock), evaluate(edit, p, clone(i), startClock));
  const r = new Repository('All checks passed'),
    v = r.view(edit);
  assert.equal(v.live.outcome, 'Eligible');
  assert.equal(v.status, 'Awaiting authorization');
  assert.throws(() => r.preview(edit));
  assert.equal(r.passport(edit).scope, null);
  r.sign(request(r), 'mara', true);
  assert.equal(r.view(edit).status, 'GO');
  assert.equal(r.view(r.target('FINAL')).current, false);
});
test('Restricted editing omits archive use, dependent captioned cut and external release', () => {
  const r = new Repository(),
    e = r.live(edit);
  assert.deepEqual(e.scope.allowed, ['edit', 'open', 'organize', 'rough']);
  assert.ok(e.scope.excluded.includes('Scene 04 archive'));
  assert.throws(() => r.request(edit, ['archive'], 'Try archive', true));
  assert.throws(() => r.request(edit, ['rough'], 'No prerequisites', true));
  assert.throws(() => r.request(edit, e.scope.allowed, '', true));
  assert.throws(() => r.request(edit, e.scope.allowed, 'Review', false));
  request(r);
  assert.throws(() => r.sign(edit, 'jo', true));
  assert.throws(() => r.sign(edit, 'mara', false));
  r.sign(edit, 'mara', true);
  const a = r.view(edit).a!;
  assert.equal(a.decision, 'CONDITIONAL GO');
  assert.ok(a.scope.prohibited.includes('External release'));
  assert.deepEqual(r.preview(edit).excluded, a.scope.excluded);
  assert.throws(() => handoff(r.target('FINAL'), e, a, true));
  const bad = clone(a);
  bad.scope.allowed.push('archive');
  assert.throws(() => handoff(edit, e, bad, true));
});
test('Unknown prerequisites, shared restricted assets and cycles fail closed', () => {
  const t = clone(edit);
  t.operations.push(
    { id: 'alias', label: 'New scene', requires: [], depends: [], scopes: ['Scene 04 archive'] },
    { id: 'unknown', label: 'Other scene', scopes: ['Other'], requires: [], depends: ['missing'] },
  );
  t.operations[0].depends = ['rough'];
  const e = evaluate(t, p, fixtures(), startClock);
  assert.deepEqual(e.scope.allowed, []);
  assert.throws(() => restrict(t, e, ['unknown']));
});
test('Mandatory evidence resolves against source, project, type, revision, scope, result and time', () => {
  for (const patch of [
    { provenance: 'Local attestation' },
    { category: 'Clearance' },
    { project: 'other' },
    { type: 'unknown' },
    { module: 'Other' },
    { entity: 'wrong' },
    { scope: 'other' },
    { revision: 'old' },
    { fingerprint: 'different' },
    { expires: startClock },
    { verified: later(startClock, 1) },
    { verified: later(startClock, -169) },
    { result: 'Not applicable' },
  ]) {
    const i = fixtures(),
      rec = i.receipts.find((r) => r.type === 'script')!;
    Object.assign(rec, patch);
    const e = evaluate(edit, p, i, startClock);
    assert.equal(e.scope.allowed.length, 0);
    assert.ok(e.rows.find((r) => r.rule.id === 'script')!.blocks);
  }
  const i = fixtures();
  i.receipts = i.receipts.filter((r) => r.type !== 'audio');
  const e = evaluate(edit, p, i, startClock);
  assert.equal(e.outcome, 'Eligible with constraints');
  assert.equal(e.rows.find((r) => r.rule.id === 'audio')?.blocks, false);
});
test('Unknown policies, version mismatches, unsupported actions and empty gates cannot authorize', () => {
  const i = fixtures();
  for (const e of [
    evaluate(edit, undefined, i, startClock),
    evaluate(edit, p, i, startClock, 'other'),
    evaluate({ ...edit, action: 'new' }, p, i, startClock),
    evaluate(edit, { ...p, rules: [] }, i, startClock),
  ])
    assert.deepEqual(e.scope.allowed, []);
  assert.throws(() => new Repository().target('unregistered'));
  const unknown = new Repository('Unsupported template');
  assert.equal(unknown.live(edit).outcome, 'Incomplete');
  assert.throws(() => request(unknown));
  assert.equal(new Repository('Failed hard stop').view(edit).status, 'NO-GO');
});
test('Waiver preserves original evidence and binds reviewer, scope, revision and expiry', () => {
  const r = new Repository(),
    before = clone(r.inputs.receipts);
  r.edit(edit, { waiverRule: 'rights', waiverReason: 'Exception', waiverHours: 10 });
  assert.throws(() => r.waive(edit, 'mara', true));
  r.edit(edit, { waiverRule: 'access' });
  assert.throws(() => r.waive(edit, 'aya', true));
  assert.throws(() => r.waive(edit, 'mara', false));
  r.waive(edit, 'mara', true);
  assert.deepEqual(r.inputs.receipts, before);
  assert.equal(r.live(edit).rows.find((x) => x.rule.id === 'access')?.status, 'Waived');
  assert.ok(!r.live(edit).scope.allowed.includes('caption'));
  r.run(edit);
  r.sign(request(r), 'mara', true);
  assert.equal(r.view(edit).a?.expires, later(startClock, 10));
  r.advance(11);
  assert.throws(() => r.preview(edit));
});
test('Independent sign-offs, rejection, and supersession leave immutable approval history', () => {
  const r = new Repository(),
    t = r.target('SHOOT');
  r.observe('safety', 'Passed');
  r.run(t);
  request(r, 'SHOOT');
  r.sign(t, 'lee', true);
  assert.equal(r.view(t).current, false);
  assert.throws(() => r.sign(t, 'lee', true));
  r.sign(t, 'jo', true);
  const original = r.view(t).a!;
  assert.equal(original.approvals.length, 2);
  assert.throws(() => original.scope.allowed.push('publish'));
  request(r, 'SHOOT');
  assert.throws(() => r.sign(t, 'lee', true, true, ''));
  r.sign(t, 'lee', true, true, 'Pause location work');
  assert.equal(r.view(t).status, 'Rejected');
  assert.throws(() => r.preview(t));
  assert.equal(r.passport(t, original.id).validity, 'Superseded');
});
test('Cosmetic drift preserves approval while material script, schedule, contract and rights revisions invalidate it', () => {
  for (const change of [
    'Revise approved script',
    'Revise Blueprint contract',
    'Revise Runway schedule',
    'Revoke archive clearance',
  ]) {
    const r = new Repository('Approved conditional'),
      before = clone(r.view(edit).a);
    r.simulate('Rename script description');
    assert.equal(r.view(edit).current, true);
    assert.deepEqual(r.view(edit).a, before);
    r.simulate(change);
    assert.equal(r.view(edit).status, 'STALE');
    assert.deepEqual(r.view(edit).a, before);
    assert.ok(r.view(edit).changes.length);
    assert.throws(() => r.preview(edit));
    assert.equal(r.passport(edit).validity, 'Stale');
    assert.ok(r.audit.some((e) => e.event === 'Authorization became stale' && e.target === 'EDIT'));
    r.run(edit);
    assert.equal(r.view(edit).current, false);
  }
});
test('Material changes invalidate outstanding requests, expired receipts stay historical', () => {
  const r = new Repository();
  request(r);
  r.simulate('Revise approved script');
  assert.equal(r.view(edit).session.request, null);
  assert.throws(() => r.sign(edit, 'mara', true));
  const expired = new Repository('Expired authorization');
  assert.equal(expired.view(edit).status, 'Expired');
  assert.ok(expired.view(edit).session.decisions.length);
  assert.throws(() => expired.preview(edit));
  assert.throws(() => request(expired));
});
test('Conflicting authoritative receipts cannot be resolved by choosing the newest', () => {
  const r = new Repository('Conflicting receipts');
  assert.equal(r.live(edit).rows.find((x) => x.rule.id === 'rights')?.status, 'Contradiction');
  assert.equal(r.live(edit).contradictions.find((f) => f.id === 'CON-rights')?.receipts.length, 2);
  assert.ok(!r.live(edit).scope.allowed.includes('archive'));
});
test('Policy dry runs preserve data and compare template revision, roles and eligibility', () => {
  const r = new Repository('Approved conditional'),
    n = r.audit.length,
    dec = clone(r.view(edit).a);
  r.edit(edit, { template: 'Live Action', extraReview: true });
  const preview = r.previewPolicy(edit);
  assert.ok(preview.diff.some((s) => s.includes('Location safety')));
  assert.ok(preview.diff.some((s) => s.includes('Approvers')));
  assert.equal(preview.evaluation.scope.allowed.length, 0);
  assert.equal(r.audit.length, n);
  assert.deepEqual(r.view(edit).a, dec);
  assert.throws(() => r.applyPolicy(edit, false));
  r.applyPolicy(edit, true);
  assert.equal(r.view(edit).status, 'STALE');
  assert.equal(r.view(edit).session.policies[0].version, '2.4');
  for (const name of templates)
    assert.equal(templateRevision(p, name, true, false, 'demo').template, name);
});
test('Undo/redo applies to draft scope, notes, policy and waiver proposals, never to records', () => {
  const r = new Repository('Approved conditional'),
    a = r.view(edit).a,
    n = r.audit.length,
    d = clone(r.view(edit).session.draft);
  r.edit(edit, {
    allowed: ['open'],
    note: 'New note',
    template: 'Podcast',
    waiverReason: 'Review',
  });
  r.undo(edit);
  assert.deepEqual(r.view(edit).session.draft, d);
  r.undo(edit, true);
  assert.equal(r.view(edit).session.draft.note, 'New note');
  assert.equal(r.view(edit).a, a);
  assert.equal(r.audit.length, n);
});
test('Capability probe validates every declared media, asset and receiving specification', () => {
  assert.deepEqual(probe(studioSpec, 'DEL-001').findings, []);
  for (const field of [
    'media',
    'assets',
    'schema',
    'deliverables',
    'tracks',
    'audio',
    'fps',
    'height',
    'features',
  ] as const) {
    const c = clone(studioSpec);
    Object.assign(c, { [field]: Array.isArray(c[field]) ? [] : 0 });
    assert.ok(probe(c, 'DEL-001').findings.length);
  }
  const r = new Repository('Missing capability');
  assert.throws(() => r.preview(edit));
  assert.ok(r.live(edit).rows.find((r) => r.rule.id === 'setup')?.blocks);
});
test('Unblock actions group duplicates, order shared prerequisites and surface missing owners and cycles', () => {
  const rows = clone(evaluate(edit, p, fixtures(), startClock).rows.slice(0, 4));
  for (const r of rows) {
    r.status = 'Failed';
    r.blocks = true;
  }
  rows[0].rule.prerequisites = [rows[2].rule.id];
  rows[1].rule.prerequisites = [rows[2].rule.id];
  rows[3].rule.owner = '';
  rows[3].rule.prerequisites = ['unknown'];
  const dup = clone(rows[1]);
  dup.rule.id = 'copy';
  const ordered = orderedActions([...rows, dup]);
  assert.equal(ordered[0].rules[0], rows[2].rule.id);
  assert.equal(ordered.filter((b) => b.rules.includes('copy')).length, 1);
  assert.ok(ordered.find((b) => b.rules.includes('copy'))!.rules.length === 2);
  assert.equal(ordered.at(-1)?.status, 'Manual routing');
  rows[2].rule.prerequisites = [rows[0].rule.id];
  assert.ok(orderedActions(rows).some((b) => b.status === 'Manual routing'));
});
test('Readiness consumes real compiled Blueprint and approved Runway exports in an isolated package scope', () => {
  const m = compile(blueprint(), 'WP-007', true),
    b = JSON.parse(serialize(m, 'Readiness', 'JSON')),
    contract = intake(JSON.parse(serialize(m, 'Runway', 'JSON'))),
    sched = imported([contract]);
  sched.ctx.resources = {
    revision: 'CAP1',
    stale: false,
    rows: [
      {
        id: 'Editorial',
        title: 'Edit',
        calendar: 'Office',
        capabilities: ['Editorial'],
        capacity: 1,
        bookings: [],
      },
    ],
  };
  sched.commit('Review capacity', (p) => (p.capacityPin = 'CAP1'));
  const base = sched.approve('Producer', true),
    rw = manifest(base, 'Readiness');
  const r = importPackage(b, rw, base.at),
    t = r.targets[0];
  assert.equal(r.view(t).status, 'Awaiting authorization');
  assert.ok(t.deliverables.includes('DEL-010'));
  r.sign(request(r, t.id), 'jo', true);
  assert.equal(r.preview(t).allowed.length, 1);
  assert.equal(r.passport(t).project, m.scope.project);
  assert.throws(() => importPackage(b, { ...rw, project: 'other' }, base.at));
  assert.throws(() => importPackage(b, { ...rw, contractIds: {} }, base.at));
  assert.throws(() => importPackage({ ...b, state: 'Eligible' }, rw, base.at));
});
