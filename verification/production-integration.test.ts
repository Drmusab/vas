import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ref,
  identity,
  type Descriptor,
  type HandoffManifest,
} from '../src/lib/types/production.ts';
import { createResearchFixtures } from '../src/lib/research/fixtures.ts';
import { initialIdeas } from '../src/lib/data/ideas.mock.ts';
import { prepareResearchBrief } from '../src/lib/data/ideas.handoff.ts';
import { acceptIdeaQuestions } from '../src/lib/research/idea-intake.ts';
import { isStoredResearchState } from '../src/lib/research/domain.ts';
import { researchSkills } from '../src/lib/ai-system/registry.generated.ts';
import { createNarrativeFixture } from '../src/lib/narrative/fixtures.ts';
import { fixture as script } from '../src/lib/script/fixtures.ts';
import { fixture as storyboard } from '../src/lib/storyboard/fixtures.ts';
import { fixture as shots } from '../src/lib/shot-list/fixtures.ts';
import { fixture as blueprint } from '../src/lib/blueprint/fixtures.ts';
import { compile, serialize } from '../src/lib/blueprint/compiler.ts';
import { intake } from '../src/lib/runway/contracts.ts';
import { imported, manifest, readCapacity } from '../src/lib/runway/repository.ts';
import { importPackage } from '../src/lib/readiness/intake.ts';
import { Repository } from '../src/lib/readiness/repository.ts';
import { ReviewQueue, resolve, impact } from '../src/lib/integration/review.ts';
import { projectRows, valley } from '../src/lib/integration/graph.ts';
import { ownerUrl, readLink } from '../src/lib/integration/links.ts';
import { packageIssues } from '../src/lib/integration/packages.ts';
const scope = { workspaceId: 'vas-workspace', projectId: 'vsa' };
function researchRows() {
  return projectRows(scope, {
    research: createResearchFixtures(),
    narratives: [createNarrativeFixture('vsa')],
    draft: script('vsa').draft,
  });
}
function valleyRows() {
  return projectRows(valley, {
    draft: script('valley').draft,
    board: storyboard('valley').board,
    shots: shots().plan,
    blueprint: blueprint(),
  });
}
const noApply = () => {
  throw Error('Unexpected owner write');
};
test('Ideas intake accepts reviewed questions in the originating workspace and keeps evidence unverified', () => {
  const brief = prepareResearchBrief({ ...initialIdeas[0], editorialApproval: 'approved' }),
    scoped = createResearchFixtures('medical-media');
  assert.throws(
    () => acceptIdeaQuestions(createResearchFixtures(), brief, 'Reviewer'),
    /workspace/,
  );
  assert.throws(() => acceptIdeaQuestions(scoped, brief, ''), /review/);
  const received = acceptIdeaQuestions(scoped, brief, 'Reviewer');
  assert.equal(scoped.questions.length, 0);
  assert.equal(received.claims.length, 0);
  assert.deepEqual(received.questions[0].origin, brief.source);
  assert.equal(
    isStoredResearchState(
      received,
      researchSkills.map((s) => s.id),
    ),
    true,
  );
  assert.throws(() => acceptIdeaQuestions(received, brief, 'Reviewer'), /already/);
});
test('1 · validated evidence snapshot resolves to its Research owner and rejects unreviewed or missing sources', () => {
  const rows = researchRows(),
    source = rows.find((x) => x.ref.entityType === 'source' && x.eligible)!,
    target = rows.find((x) => x.ref.entityType === 'block')!;
  assert.equal(source.ref.revisionId, 'vsa-s1-v1');
  assert.deepEqual(readLink(new URL(ownerUrl(source.ref)!, 'http://localhost')), source.ref);
  assert.equal(
    resolve(
      rows.filter((x) => x !== source),
      source.ref,
    ),
    'Missing reference',
  );
  assert.throws(
    () =>
      new ReviewQueue().prepare(
        rows,
        rows.find((x) => x.ref.entityType === 'source' && !x.eligible)!.ref,
        target.ref,
        'Pin',
      ),
    /review/,
  );
  const q = new ReviewQueue(),
    m = q.prepare(rows, source.ref, target.ref, 'Pin');
  assert.equal(m.schemaVersion, 1);
  assert.equal(m.status, 'Preview');
  assert.ok(Object.isFrozen(m.references));
  assert.equal(target.inputs.length, 0);
  const stale = rows.map((x) =>
    x === source ? { ...x, ref: { ...x.ref, revisionId: 'new' } } : x,
  );
  assert.throws(() => q.decide(m.id, 'Approve', 'Editor', stale, noApply), /Stale/);
  assert.equal(q.decide(m.id, 'Reject', 'Editor', rows, noApply).status, 'Rejected');
  assert.throws(() => q.decide(m.id, 'Approve', 'Editor', rows, noApply), /pending/);
});
test('2 · narrative beat proposals target a Script section and preserve the owner', () => {
  const rows = researchRows(),
    beat = rows.find((x) => x.ref.entityType === 'beat')!,
    s = rows.find((x) => x.ref.entityType === 'section')!;
  const frozen = JSON.stringify(rows),
    q = new ReviewQueue(),
    m = q.prepare(rows, beat.ref, s.ref, 'Pin narrative context');
  assert.throws(() => q.decide(m.id, 'Approve', '', rows, noApply), /reviewer/);
  let applied: HandoffManifest | undefined;
  q.decide(m.id, 'Approve', 'Editor', rows, (p) => {
    applied = p;
    return 'draft2';
  });
  assert.equal(applied?.source.entityId, beat.ref.entityId);
  assert.equal(JSON.stringify(rows), frozen);
});
test('3–5 · actual documentary fixtures preserve block, many-to-many panel, shot and requirement relationships', () => {
  const rows = valleyRows(),
    b = rows.find((x) => x.ref.entityType === 'block' && x.ref.entityId === 'SB-042')!,
    panel = rows.find((x) => x.ref.entityId === 'PN-007')!,
    shot = rows.find((x) => x.ref.entityId === 'SH-043')!,
    req = rows.find((x) => x.ref.entityId === 'REQ-002')!;
  for (const [target, source] of [
    [panel, b],
    [shot, panel],
    [req, shot],
  ])
    assert.ok(target.inputs.some((r) => identity(r) === identity(source.ref)));
  assert.ok(
    rows.some(
      (x) =>
        x.ref.entityType === 'shot' && x.inputs.filter((i) => i.entityType === 'panel').length > 1,
    ),
  );
  const approved = rows.find((x) => x.ref.entityType === 'block' && x.eligible)!;
  const q = new ReviewQueue(),
    m = q.prepare(rows, approved.ref, panel.ref, 'Associate block');
  assert.equal(q.decide(m.id, 'Cancel', '', rows, noApply).status, 'Cancelled');
  assert.throws(() => q.prepare(rows, b.ref, panel.ref, 'Pending script'), /review/);
});
function schedulePair() {
  const p = blueprint(),
    m = compile(p, 'WP-007', true),
    c = intake(JSON.parse(serialize(m, 'Runway', 'JSON'))),
    sched = imported([c]);
  sched.ctx.resources = {
    revision: 'CAP-a',
    stale: false,
    rows: [
      {
        id: 'Editorial',
        title: 'Editorial',
        calendar: 'Office',
        capabilities: ['Editorial'],
        capacity: 1,
        bookings: [],
      },
    ],
  };
  sched.commit('Review capacity', (p) => (p.capacityPin = 'CAP-a'));
  const base = sched.approve('Local producer', true);
  return {
    p,
    m,
    c,
    sched,
    base,
    bp: JSON.parse(serialize(m, 'Readiness', 'JSON')),
    rw: manifest(base, 'Readiness'),
  };
}
test('6 · package intake pins Blueprint obligations and isolates the approved Runway baseline when branching', () => {
  const { p, m, c, sched, base } = schedulePair();
  assert.deepEqual(packageIssues(p, m, valleyRows()), []);
  const original = JSON.stringify(base);
  sched.switch('Fast Delivery');
  assert.equal(JSON.stringify(base), original);
  assert.equal(base.plan.pins[c.package.id], m.id);
  p.nodes.find((n) => n.id === 'REQ-002')!.title += ' unrelated';
  assert.deepEqual(packageIssues(p, m, valleyRows()), []);
  p.nodes.find((n) => n.id === 'REQ-009')!.revision = 'changed';
  assert.ok(packageIssues(p, m, valleyRows()).length);
});
test('7 · approve only matching workspace, episode, schema and validated baseline at gate intake', () => {
  const { bp, rw, base, sched } = schedulePair();
  const capacity = {
    project: sched.ctx.project,
    workspace: 'Another workspace',
    revision: 'R1',
    stale: false,
    rows: [],
  };
  assert.throws(() => readCapacity(capacity, sched.ctx, true), /workspace/);
  assert.throws(() => readCapacity({ ...capacity, workspace: undefined }, sched.ctx), /workspace/);
  for (const patch of [
    { workspace: 'Other' },
    { series: 'Other' },
    { episode: 'Other' },
    { workspace: undefined },
    { schemaVersion: 9 },
    { findings: [{ blocking: true }] },
  ])
    assert.throws(() => importPackage(bp, { ...rw, ...patch }, base.at));
  assert.throws(() => intake({ ...bp, destination: 'Runway', schemaVersion: 999 }));
  const gate = importPackage(bp, rw, base.at),
    t = gate.targets[0];
  assert.throws(() => gate.preview(t));
  gate.request(t, gate.live(t).scope.allowed, 'Review only the approved package.', true);
  gate.sign(t, 'jo', true);
  assert.equal(gate.preview(t).state, 'Local handoff preview');
  assert.ok(gate.invalidatePackage('WP-007', 'Accepted specification revised'));
  assert.equal(gate.view(t).status, 'STALE');
  assert.throws(() => gate.preview(t));
  assert.equal(gate.invalidatePackage('WP-007', 'Repeat observation'), false);
});
test('8 · Studio preview uses scoped signed decisions, mandatory failures cannot grant permission', () => {
  const r = new Repository('Approved conditional'),
    t = r.target('EDIT'),
    out = r.preview(t);
  assert.ok(out.allowed.length && out.prohibited.length && out.excluded.length);
  assert.equal(out.state, 'Local handoff preview');
  assert.equal(out.destination, 'Studio');
  assert.equal(out.schemaVersion, 1);
  assert.equal(out.source.entityId, t.id);
  assert.equal(out.source.revisionId, out.evaluation);
  assert.equal(out.source.workspaceId, t.workspace);
  assert.ok(out.approvals.length);
  const failed = new Repository('Failed hard stop');
  assert.throws(() => failed.preview(failed.target('EDIT')));
});
test('9 · transitive change impact is scoped, rename and reorder retain identities and unrelated records', () => {
  const rows = valleyRows(),
    block = rows.find((x) => x.ref.entityId === 'SB-042')!,
    affected = impact(rows, block.ref);
  for (const id of ['PN-007', 'SH-043', 'REQ-002', 'WP-004', 'DEL-001', 'WP-008'])
    assert.ok(
      affected.some((n) => n.ref.entityId === id),
      id,
    );
  assert.ok(!affected.some((n) => n.ref.entityId === 'WP-007'));
  const changed = rows.map((n) =>
    n === block ? { ...n, ref: { ...n.ref, revisionId: 'changed' } } : n,
  );
  assert.equal(resolve(changed, block.ref), 'Stale revision');
  assert.equal(
    resolve(
      [...rows].reverse().map((n) => ({ ...n, label: 'Renamed' })),
      block.ref,
    ),
    'Current',
  );
});
test('10 · identical local IDs in different workspaces and projects resolve independently', () => {
  const target = ref(valley, 'block', 'SB-042', 'r1'),
    source = ref({ ...valley, workspaceId: 'other' }, 'source', 's', 'r1');
  const rows: Descriptor[] = [target, source].map((ref) => ({
    ref,
    label: 'Same name',
    eligible: true,
    inputs: [],
  }));
  assert.throws(() => new ReviewQueue().prepare(rows, source, target, 'Pin'), /workspace/i);
  assert.notEqual(identity(target), identity({ ...target, projectId: 'other' }));
  assert.equal(resolve(rows, { ...target, workspaceId: 'other' }), 'Missing reference');
  assert.throws(() => ref(scope, 'source', 'id', ''));
  assert.throws(() =>
    readLink(new URL('http://localhost/pre-production/script?productionRef=%7B%7D')),
  );
});
