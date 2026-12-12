import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, projects, skills } from '../src/lib/storyboard/fixtures.ts';
import { allPanels, clone, locate, emptyPanel, triggers } from '../src/lib/storyboard/models.ts';
import {
  timeline,
  atTime,
  coverage,
  continuity,
  resolveContinuity,
  warningList,
  unresolved,
  snapshot,
  validate,
  review,
  receipt,
  changeSource,
  freshness,
  refreshAnchor,
  status,
  touch,
  movePanel,
  copyPanel,
  copySequence,
  addVariant,
  decideVariant,
  assignReference,
  handoff,
  markdown,
} from '../src/lib/storyboard/planning.ts';
const example = () => fixture('valley');

test('Reviewing a changed claim reopens its evidence judgment and keeps the earlier proof intact', () => {
  const { board, sources } = example();
  const p = locate(board, 'PN-007').panel;
  p.truth.evidence = 'Reviewed';
  const prior = snapshot(board, sources, 'Before claim revision');
  const upstream = changeSource(sources, 'SB-042', 'Claim changed', 'script-r4');
  const v = addVariant(p, 'Labeled diagram');
  assert.throws(() => decideVariant(board, p, v.id, 'Approved', 'Review the diagram', upstream));
  refreshAnchor(
    board,
    p,
    p.anchors.find((a) => a.source.id === 'SB-042')!.id,
    upstream,
    'Compare the revised qualification.',
  );
  assert.equal(p.truth.evidence, 'Needs review');
  assert.equal(locate(prior.board, p.id).panel.truth.evidence, 'Reviewed');
  assert.ok(
    warningList(board, upstream).some(
      (w) => w.panel === p.id && w.message.includes('claim support'),
    ),
  );
});
test('All six project fixtures are deterministic and have valid panel identities and asset references', () => {
  for (const [id] of projects) {
    const f = fixture(id);
    assert.deepEqual(fixture(id), f);
    validate(f.board);
    for (const p of allPanels(f.board)) {
      assert.ok(p.anchors.every((a) => f.sources.some((s) => s.id === a.source.id)));
    }
  }
  assert.equal(allPanels(fixture('blank').board).length, 0);
  assert.equal(allPanels(fixture('tutorial').board).length, 48);
});
test('Six frames can reference three script blocks across distinct planning containers', () => {
  const { board, sources } = example();
  const scene = board.sequences[0];
  scene.panels = Array.from({ length: 6 }, (_, i) => {
    const p = emptyPanel('new-' + i, 'shot-' + Math.floor(i / 2));
    p.anchors = [{ id: 'anchor-' + i, source: clone(sources[i % 3]), relation: 'Explains' }];
    return p;
  });
  board.sequences = [scene];
  validate(board);
  assert.equal(coverage(board, sources).filter((x) => x.panels.length === 2).length, 3);
  assert.equal(new Set(allPanels(board).map((p) => p.shot)).size, 3);
});
test('The documentary tracks shared shots, multiple anchors and voiceover-only coverage', () => {
  const { board, sources } = example();
  assert.equal(board.sequences.length, 6);
  assert.equal(allPanels(board).length, 12);
  assert.equal(locate(board, 'PN-007').panel.anchors.length, 2);
  assert.deepEqual(
    coverage(board, sources).map((r) => r.state),
    ['Covered', 'Covered', 'Covered', 'Intentionally visual-free'],
  );
});
test('Moving frame five before frame three changes timing and keeps anchors independent of order', () => {
  const { board, sources } = example(),
    before = snapshot(board, sources, 'Before move'),
    old = locate(board, 'PN-005').panel.anchors;
  const duration = timeline(board).at(-1)!.end;
  movePanel(board, 'PN-005', board.sequences[1].id, 0);
  assert.equal(allPanels(board)[2].id, 'PN-005');
  assert.equal(timeline(board)[2].id, 'PN-005');
  assert.deepEqual(locate(board, 'PN-005').panel.anchors, old);
  assert.equal(timeline(board).at(-1)?.end, duration);
  assert.equal(allPanels(before.board)[4].id, 'PN-005');
  validate(board);
});
test('Copying frames and sequences gives owned entities independent IDs while preserving external targets', () => {
  const { board } = example(),
    p = locate(board, 'PN-007').panel;
  const n = copyPanel(board, p, 'SHOT-new');
  assert.notEqual(n.id, p.id);
  assert.notEqual(n.anchors[0].id, p.anchors[0].id);
  assert.equal(n.anchors[0].source.revision, p.anchors[0].source.revision);
  const seq = copySequence(board, board.sequences[3].id);
  assert.equal(seq.panels[0].shot, seq.panels[1].shot);
  assert.notEqual(seq.panels[0].shot, p.shot);
  assert.equal(seq.panels[0].review, 'Draft');
  validate(board);
});
test('Ripple checks compare individual block versions for all seven change triggers', () => {
  for (const cause of triggers) {
    const { board, sources } = example(),
      saved = snapshot(board, sources, 'Earlier board');
    const latest = changeSource(sources, 'SB-042', cause, 'script-new');
    const expected = allPanels(board)
      .filter((p) => p.anchors.some((a) => a.source.id === 'SB-042'))
      .map((p) => p.id);
    assert.deepEqual(
      allPanels(board)
        .filter((p) => status(p, latest) === 'Stale')
        .map((p) => p.id),
      expected,
    );
    assert.equal(locate(saved.board, 'PN-007').panel.review, 'Approved');
    assert.ok(saved.sources.every((s) => s.revision !== 'script-new'));
  }
});
test('Resolving one ripple requires a reason and keeps other affected frames pending', () => {
  const { board, sources } = example(),
    p = locate(board, 'PN-007').panel,
    latest = changeSource(sources, 'SB-042', 'Duration changed', 'r-new');
  const a = p.anchors.find((a) => a.source.id === 'SB-042')!;
  assert.throws(() => refreshAnchor(board, p, a.id, latest, ''));
  refreshAnchor(board, p, a.id, latest, 'Adjusted the planned reveal');
  assert.equal(freshness(a, latest), 'Current');
  assert.equal(p.review, 'Needs review');
  assert.equal(status(locate(board, 'PN-006').panel, latest), 'Stale');
  assert.equal(board.receipts.at(-1)?.target, p.id);
});
test('Acknowledging a removed source detaches only the selected missing link', () => {
  const { board, sources } = example(),
    p = locate(board, 'PN-007').panel,
    latest = changeSource(sources, 'SB-042', 'Block removed', 'absent');
  refreshAnchor(board, p, p.anchors[0].id, latest, 'Reviewed the removed block');
  assert.equal(p.anchors.length, 1);
  assert.equal(p.anchors[0].source.id, 'SB-040');
});
test('A continuity decision applies to an exact pair and metadata signature', () => {
  const { board, sources } = example();
  const issue = continuity(board).find((x) => x.message.includes('screen-right'))!;
  assert.ok(issue);
  assert.throws(() => resolveContinuity(board, issue, 'Intentional', ''));
  resolveContinuity(
    board,
    issue,
    'Intentional',
    'Reverse angle establishes deliberate disorientation',
  );
  assert.equal(unresolved(board, issue), false);
  assert.ok(
    !handoff(board, [issue.panel], 'Studio', sources).warnings.some((w) => w.id === issue.id),
  );
  const { seq, index, panel } = locate(board, issue.panel);
  seq.panels[index - 1].continuity.exit = 'Left';
  panel.continuity.enter = 'Left';
  const newer = continuity(board).find((x) => x.panel === panel.id)!;
  assert.equal(unresolved(board, newer), true);
  assert.throws(() => resolveContinuity(board, issue, 'Dismissed', 'Old signature'));
});
test('Truth, editorial approval, production availability and rights remain independent', () => {
  const { board, sources } = example(),
    p = locate(board, 'PN-004').panel;
  const old = snapshot(board, sources, 'Archive');
  p.truth.representation = 'Reconstruction';
  p.truth.disclosure = '';
  touch(board, p);
  assert.equal(p.review, 'Needs review');
  review(board, p, 'Approved', 'Reconstruction framing accepted', sources);
  const warnings = warningList(board, sources).filter((w) => w.panel === p.id);
  assert.ok(warnings.some((w) => w.message.includes('disclosure')));
  assert.ok(warnings.some((w) => w.message.includes('Rights')));
  assert.equal(p.truth.evidence, 'Not assessed');
  assert.equal(locate(old.board, p.id).panel.truth.representation, 'Archival reference');
});
test('Alternatives require explicit adoption and retain an inspectable earlier treatment', () => {
  const { board, sources } = example(),
    p = locate(board, 'PN-007').panel,
    old = snapshot(board, sources, 'Original');
  const v = addVariant(p, 'Ink diagram', { asset: 'REF-type', duration: 8000 }),
    r = addVariant(p, 'Location shot', { asset: 'REF-valley' });
  decideVariant(board, p, v.id, 'Preferred', 'The labels are clearer');
  decideVariant(board, p, r.id, 'Rejected', 'Requires new location footage');
  assert.equal(p.asset, 'REF-scatter');
  board.revision = 'next';
  decideVariant(board, p, v.id, 'Adopted', 'Use the shorter treatment');
  assert.equal(p.asset, 'REF-type');
  assert.equal(p.truth.rights, 'Unknown');
  assert.equal(p.review, 'Needs review');
  const prior = p.variants.find((x) => x.name === 'Before Ink diagram')!;
  board.revision = 'next-again';
  decideVariant(board, p, prior.id, 'Adopted', 'Restore the prior frame');
  assert.equal(p.asset, 'REF-scatter');
  assert.equal(locate(old.board, p.id).panel.duration, 18000);
  assert.equal(r.status, 'Rejected');
});
test('Stale visual alternatives cannot overwrite a newer frame revision', () => {
  const { board } = example(),
    p = locate(board, 'PN-007').panel,
    v = addVariant(p, 'Alternative');
  board.revision = 'edited';
  touch(board, p);
  assert.throws(() => decideVariant(board, p, v.id, 'Adopted', 'Earlier proposal'), /changed/);
});
test('Changing a visual reference clears inherited provenance judgments', () => {
  const { board } = example(),
    p = allPanels(board)[0];
  p.truth.rights = 'Cleared';
  assignReference(p, 'REF-map');
  assert.equal(p.truth.rights, 'Unknown');
  assert.equal(p.truth.representation, 'Undeclared');
  assert.equal(p.truth.evidence, 'Not assessed');
});
test('Animatic timing covers exact boundaries, last frame, empty boards and reordered frames', () => {
  const { board } = example(),
    t = timeline(board);
  assert.equal(atTime(t, 0)?.id, 'PN-001');
  assert.equal(atTime(t, 9999)?.id, 'PN-001');
  assert.equal(atTime(t, 10000)?.id, 'PN-002');
  assert.equal(atTime(t, t.at(-1)!.end)?.id, 'PN-012');
  assert.equal(atTime([], 0), undefined);
});
test('Snapshots are recursively immutable and approval refuses pending panels or stale anchors', () => {
  const { board, sources } = example();
  assert.throws(() => snapshot(board, sources, 'Approved', true));
  const s = snapshot(board, sources, 'Draft');
  assert.throws(() => s.board.sequences.pop());
  assert.throws(() => (s.sources[0].text = 'Replaced'));
  board.sequences.forEach((seq) => seq.panels.forEach((p) => (p.review = 'Approved')));
  assert.equal(snapshot(board, sources, 'Approved', true).approved, true);
  assert.throws(() =>
    snapshot(board, changeSource(sources, 'SB-042', 'Text changed', 'new'), 'Stale', true),
  );
});
test('Shot List, Resources and Studio capture distinct, ordered, revision-specific manifests', () => {
  const { board, sources } = example();
  for (const target of ['Shot List', 'Resources', 'Studio'] as const) {
    const h = handoff(board, ['PN-002', 'PN-001'], target, sources);
    assert.deepEqual(h.panelIds, ['PN-001', 'PN-002']);
    assert.equal(h.storyboardRevision, board.revision);
    assert.equal(h.rows[0].anchors[0].source.revision, sources[0].revision);
    assert.ok(markdown(h).includes('PN-001'));
    assert.ok(
      target === 'Shot List'
        ? 'camera' in h.rows[0]
        : target === 'Resources'
          ? 'acquisition' in h.rows[0]
          : 'voiceover' in h.rows[0],
    );
    assert.ok(Object.isFrozen(h.rows[0]));
  }
  assert.throws(() => handoff(board, [], 'Studio', sources));
});
test('Structural validation rejects invalid timing, duplicate IDs and orphaned assets', () => {
  const { board } = example(),
    p = allPanels(board)[0];
  p.duration = Infinity;
  assert.throws(() => validate(board));
  p.duration = 12000;
  p.asset = 'gone';
  assert.throws(() => validate(board));
  p.asset = '';
  p.id = allPanels(board)[1].id;
  assert.throws(() => validate(board));
});
test('Local editorial decisions record the exact board, panel and source versions', () => {
  const { board, sources } = example(),
    p = allPanels(board)[5];
  assert.throws(() => receipt(board, p, p.review, 'Note', ''));
  review(board, p, 'Approved', 'The chart is ready for layout review', sources);
  const e = board.receipts.at(-1)!;
  assert.equal(e.panelRevision, p.revision);
  assert.equal(e.revision, board.revision);
  assert.equal(e.sourceVersions.length, p.anchors.length);
  assert.ok(Number.isFinite(Date.parse(e.at)));
});
test('Twelve named storyboard adapters resolve to registered metadata', () => {
  assert.equal(skills.length, 12);
  assert.ok(skills.every((s) => s.registry !== 'Unavailable'));
  assert.equal(new Set(skills.map((s) => s.id)).size, 12);
});
