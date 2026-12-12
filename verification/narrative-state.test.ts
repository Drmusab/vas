import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNarrativeFixture, createNarrativeFixtures } from '../src/lib/narrative/fixtures.ts';
import { sourceEditions, resolveAnchor, narrativeSkills } from '../src/lib/narrative/catalog.ts';
import {
  applyCommand,
  clone,
  commit,
  undo,
  redo,
  validate,
  orderedBeats,
  grounding,
  hasCycle,
  graphEdges,
  readiness,
  proposalStale,
  previewProposal,
  makeHandoff,
  progression,
} from '../src/lib/narrative/domain.ts';
import type { Link, Command } from '../src/lib/narrative/models.ts';
const fixture = () => createNarrativeFixture();
const edit = (d = fixture(), id = d.beats[0].id): Extract<Command, { type: 'edit' }> => {
  const b = d.beats.find((b) => b.id === id)!;
  return {
    type: 'edit',
    id,
    title: b.title + ' updated',
    role: b.role,
    description: b.description,
    purpose: b.purpose,
    durationMs: b.durationMs,
    threadIds: b.threadIds,
    factual: b.factual,
  };
};
const connection = (
  d = fixture(),
  from = 0,
  to = 1,
  type: Link['type'] = 'requires_context',
): Link => ({
  id: '',
  from: d.beats[from].id,
  to: d.beats[to].id,
  type,
  explanation: 'A specific context dependency.',
  draft: true,
  review: 'draft',
});
test('deterministic fixtures include 8/24, 20/100 and 50/300 canonical records', () => {
  const ds = createNarrativeFixtures();
  assert.deepEqual(ds, createNarrativeFixtures());
  assert.deepEqual(
    ds.map((d) => [d.chapters.length, d.beats.length]),
    [
      [8, 24],
      [8, 24],
      [20, 100],
      [50, 300],
    ],
  );
  for (const d of ds) {
    assert.equal(new Set(d.beats.map((b) => b.id)).size, d.beats.length);
    assert.equal(orderedBeats(d).length, d.beats.length);
    assert.equal(validate(d).filter((f) => f.severity === 'blocking').length, 0);
  }
});
test('CT overview derives six findings and twelve references to four canonical claims', () => {
  const d = fixture();
  assert.equal(validate(d).length, 6);
  const refs = d.anchors.filter((a) => a.type === 'claim');
  assert.equal(refs.length, 12);
  assert.equal(new Set(refs.map((a) => a.targetId)).size, 4);
  assert.equal(d.threads.length, 5);
});
test('chapter reorder preserves original source units, locators, identities and owners', () => {
  const d = fixture(),
    sources = clone(sourceEditions);
  const next = applyCommand(d, { type: 'chapter', id: d.chapters[3].id, index: 0 });
  assert.deepEqual(next.sourceOrder, d.sourceOrder);
  assert.deepEqual(next.anchors, d.anchors);
  assert.deepEqual(next.beats, d.beats);
  assert.equal(next.revision, 2);
  assert.deepEqual(sourceEditions, sources);
  assert.ok(validate(next).some((f) => f.id.startsWith('order-')));
});
test('moving a beat across chapters preserves anchors and threads with exactly one membership', () => {
  const d = fixture(),
    b = d.beats[9],
    next = applyCommand(d, { type: 'move', id: b.id, chapterId: d.chapters[7].id, index: 0 });
  const moved = next.beats.find((x) => x.id === b.id)!;
  assert.deepEqual(moved.anchorIds, b.anchorIds);
  assert.deepEqual(moved.threadIds, b.threadIds);
  assert.equal(next.chapters.flatMap((c) => c.beatIds).filter((id) => id === b.id).length, 1);
  assert.equal(moved.chapterId, d.chapters[7].id);
  assert.deepEqual(next.sourceOrder, d.sourceOrder);
});
test('within-chapter reordering uses canonical beat IDs', () => {
  const d = fixture(),
    next = applyCommand(d, {
      type: 'move',
      id: d.beats[0].id,
      chapterId: d.chapters[0].id,
      index: 2,
    });
  assert.equal(next.chapters[0].beatIds[2], d.beats[0].id);
  assert.deepEqual(next.anchors, d.anchors);
});
test('strict prerequisite candidate cannot introduce a cycle; failed transaction is atomic', () => {
  const d = fixture(),
    before = clone(d);
  assert.throws(() => applyCommand(d, { type: 'link', link: connection(d, 9, 3) }), /cycle/);
  assert.deepEqual(d, before);
  assert.equal(hasCycle(d.links), false);
});
test('contrast and reference cycles remain valid non-prerequisites', () => {
  let d = fixture();
  d = applyCommand(d, { type: 'link', link: connection(d, 9, 3, 'contrast') });
  assert.equal(hasCycle(d.links), false);
  assert.equal(validate(d).filter((f) => f.id === 'cycle').length, 0);
});
test('dependency validation distinguishes self links, broken nodes and incorrect order', () => {
  const d = fixture();
  assert.throws(() => applyCommand(d, { type: 'link', link: connection(d, 0, 0) }), /different/);
  d.links.push({ ...connection(d), id: 'broken', to: 'missing' });
  assert.ok(validate(d).some((f) => f.id === 'broken-broken'));
  d.links.push({
    ...connection(d, 3, 9),
    id: 'cycle-back',
    from: d.beats[9].id,
    to: d.beats[3].id,
  });
  assert.ok(validate(d).some((f) => f.id === 'cycle'));
});
test('source resolution exposes actual revision, unverified transcript and unavailable moment', () => {
  const d = fixture(),
    a = d.anchors[0];
  assert.equal(resolveAnchor(a, d).factualSupport, false);
  assert.equal(resolveAnchor(a, d).available, true);
  assert.equal(resolveAnchor({ ...a, sourceRevision: 99 }, d).stale, true);
  assert.equal(
    resolveAnchor(
      d.anchors.find((a) => a.type === 'key_moment'),
      d,
    ).available,
    false,
  );
});
test('source locators enforce workspace and project boundaries', () => {
  const d = fixture();
  for (const mismatch of [{ workspaceId: 'foreign' }, { projectId: 'apollo' }]) {
    const a = { ...d.anchors[0], ...mismatch };
    assert.equal(resolveAnchor(a, d).status, 'Scope mismatch');
    d.anchors.push({ ...a, id: 'foreign' });
    assert.throws(
      () => applyCommand(d, { type: 'anchor', id: d.beats[0].id, anchorId: 'foreign' }),
      /project and workspace/,
    );
    d.anchors.pop();
  }
});
test('source interval validator rejects NaN, reversed and out-of-media ranges', () => {
  for (const interval of [
    { startMs: -1, endMs: 2 },
    { startMs: 20, endMs: 10 },
    { startMs: 0, endMs: 900000 },
    { startMs: Number.NaN, endMs: 4 },
  ]) {
    const d = fixture();
    Object.assign(d.anchors[0], interval);
    assert.ok(validate(d).some((f) => f.id.startsWith('interval-')));
  }
});
test('grounding separates editorial only, missing sources and factual support review', () => {
  const d = fixture();
  assert.equal(grounding(d, d.beats[5]), 'Source Required');
  assert.equal(grounding(d, { ...d.beats[5], factual: false }), 'Editorial-Only');
  assert.equal(grounding(d, d.beats[8]), 'Partially Grounded');
  assert.equal(grounding(d, d.beats[18]), 'Evidence Review Required');
});
test('promise validation allows intentionally open questions but detects missing payoff', () => {
  const d = fixture();
  assert.ok(validate(d).some((f) => f.id === `open-${d.promises[1].id}`));
  assert.ok(!validate(d).some((f) => f.entityId === d.promises[2].id));
});
test('nonlinear payoff requires a documented exception', () => {
  let d = fixture();
  d = applyCommand(d, { type: 'chapter', id: d.chapters[7].id, index: 0 });
  assert.ok(validate(d).some((f) => f.id.startsWith('reverse-')));
  const p = {
    ...d.promises[0],
    exception: 'Preview the conclusion, then reconstruct the explanation.',
  };
  d = applyCommand(d, { type: 'promise', promise: p });
  assert.ok(!validate(d).some((f) => f.id === `reverse-${p.id}`));
});
test('changing the setup independently flags a captured promise revision', () => {
  const d = applyCommand(fixture(), edit());
  assert.ok(validate(d).some((f) => f.id.startsWith('changed-')));
  const next = applyCommand(d, { type: 'promise', promise: d.promises[0] });
  assert.ok(!validate(next).some((f) => f.id === `changed-${d.promises[0].id}`));
});
test('missing setup and unsupported factual payoff are explicit', () => {
  const d = fixture();
  d.promises[0].setupId = 'missing';
  assert.ok(validate(d).some((f) => f.id.startsWith('broken-')));
  d.promises[0].setupId = d.beats[0].id;
  d.promises[0].payoffId = d.beats[5].id;
  assert.ok(validate(d).some((f) => f.id.startsWith('payoff-evidence-')));
});
test('invalid chapter and beat membership never passes mechanical validation', () => {
  const d = fixture();
  d.chapters[1].beatIds.push(d.beats[0].id);
  d.chapterOrder.push(d.chapterOrder[0]);
  assert.ok(validate(d).some((f) => f.id === 'beat-order'));
  assert.ok(validate(d).some((f) => f.id === 'chapter-order'));
  assert.ok(validate(d).some((f) => f.id.startsWith('membership-')));
});
test('readiness exposes named boolean gates and never claims clinical or audience confidence', () => {
  const d = fixture(),
    r = readiness(d);
  assert.equal(r.total, 4);
  assert.equal(r.complete, 1);
  assert.equal(r.checks[2].pass, false);
  assert.throws(() => applyCommand(d, { type: 'structure_review' }), /Resolve findings/);
});
test('preview does not mutate the narrative and approving alters only the intended order', () => {
  const d = fixture(),
    before = clone(d),
    p = d.proposals[0],
    preview = previewProposal(d, p.id);
  assert.deepEqual(d, before);
  assert.notDeepEqual(preview.chapterOrder, d.chapterOrder);
  const next = applyCommand(d, {
    type: 'decide',
    id: p.id,
    decision: 'approved',
    note: 'Reviewed source context.',
  });
  assert.deepEqual(next.chapterOrder, preview.chapterOrder);
  assert.deepEqual(next.anchors, d.anchors);
  assert.deepEqual(next.sourceOrder, d.sourceOrder);
  assert.equal(next.proposals[0].review, 'approved');
  assert.equal(next.revisions.at(-1)?.number, 2);
});
test('stale proposal cannot apply until explicitly refreshed and re-reviewed', () => {
  let d = applyCommand(fixture(), edit());
  const p = d.proposals[0];
  assert.equal(proposalStale(d, p), true);
  assert.throws(
    () => applyCommand(d, { type: 'decide', id: p.id, decision: 'approved', note: 'checked' }),
    /stale/,
  );
  d = applyCommand(d, { type: 'refresh_proposal', id: p.id });
  assert.equal(proposalStale(d, d.proposals[0]), false);
  d = applyCommand(d, {
    type: 'decide',
    id: p.id,
    decision: 'approved',
    note: 'Reviewed fresh preview.',
  });
  assert.equal(d.proposals[0].review, 'approved');
});
test('rejection changes no beats or order and decisions cannot be applied twice', () => {
  const d = fixture(),
    next = applyCommand(d, {
      type: 'decide',
      id: d.proposals[0].id,
      decision: 'rejected',
      note: 'Keep current sequence.',
    });
  assert.deepEqual(next.beats, d.beats);
  assert.deepEqual(next.chapterOrder, d.chapterOrder);
  assert.throws(
    () =>
      applyCommand(next, {
        type: 'decide',
        id: next.proposals[0].id,
        decision: 'approved',
        note: 'again',
      }),
    /already/,
  );
});
test('undo and redo restore edits, decisions, links and source provenance exactly', () => {
  const original = fixture();
  let state = { data: original, history: { past: [], future: [] } as Parameters<typeof commit>[1] };
  state = commit(state.data, state.history, { type: 'link', link: connection() });
  state = commit(state.data, state.history, edit(state.data));
  const final = clone(state.data);
  state = undo(state.data, state.history);
  state = undo(state.data, state.history);
  assert.deepEqual(state.data, original);
  state = redo(state.data, state.history);
  state = redo(state.data, state.history);
  assert.deepEqual(state.data, final);
  state = undo(state.data, state.history);
  state = commit(state.data, state.history, { type: 'framework', value: 'Documentary' });
  assert.equal(state.history.future.length, 0);
});
test('duplicate is a new draft identity retaining provenance; removal requires confirmation', () => {
  let d = fixture();
  const original = d.beats[9];
  d = applyCommand(d, { type: 'duplicate', id: original.id });
  const copy = d.beats.at(-1)!;
  assert.notEqual(copy.id, original.id);
  assert.deepEqual(copy.anchorIds, original.anchorIds);
  assert.equal(copy.draft, true);
  assert.throws(
    () => applyCommand(d, { type: 'remove', id: copy.id, confirmed: false }),
    /confirmation/,
  );
  d = applyCommand(d, { type: 'remove', id: copy.id, confirmed: true });
  assert.equal(d.beats.length, 24);
  assert.throws(
    () => applyCommand(d, { type: 'remove', id: original.id, confirmed: true }),
    /Only a draft/,
  );
});
test('draft editing rejects bad fields and preserves Arabic text', () => {
  const d = createNarrativeFixture('vsa');
  assert.throws(() => applyCommand(d, { ...edit(d), title: '' }), /title/);
  const next = applyCommand(d, { ...edit(d), title: 'المهمة والمراجعة' });
  assert.equal(next.beats[0].title, 'المهمة والمراجعة');
});
test('graph filters reference only actual stable canonical endpoints', () => {
  const d = fixture();
  assert.equal(graphEdges(d, 'contrast').length, 1);
  d.links.push({ ...connection(d), id: 'unavailable', to: 'ghost' });
  assert.equal(
    graphEdges(d).some((l) => l.to === 'ghost'),
    false,
  );
});
test('handoff is an isolated unapplied snapshot with narrative and source revisions', () => {
  const d = fixture(),
    h = makeHandoff(d, 'Script');
  assert.equal(h.applied, false);
  assert.equal(h.status, 'preview');
  assert.equal(h.warnings.length, 6);
  assert.equal(h.sourceAnchors[0].sourceRevision, 1);
  h.sourceAnchors[0].targetId = 'edited';
  assert.notEqual(h.sourceAnchors[0].targetId, d.anchors[0].targetId);
});
test('curves use authored annotations and linked findings; all skills map to actual registry IDs', () => {
  const d = fixture();
  assert.ok(progression(d).every((p) => p.reason.includes('planning unit')));
  assert.ok(
    narrativeSkills.every((s) => s.status !== 'unavailable' && s.execution.includes('Unavailable')),
  );
  assert.equal(narrativeSkills.find((s) => s.name === 'story-beats')?.id, 'story-beats-skill');
});
test('300-beat validation and local reorder finish within a practical local budget', () => {
  const d = createNarrativeFixture('vsa-load', 50, 6);
  const start = performance.now();
  for (let i = 0; i < 5; i++) {
    const n = applyCommand(d, { type: 'chapter', id: d.chapters[49].id, index: 0 });
    validate(n);
    graphEdges(n);
    progression(n);
  }
  assert.ok(performance.now() - start < 5000);
});
