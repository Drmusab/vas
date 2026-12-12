import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capture, copy, validatePair, type Snapshot } from '../src/lib/compare-versions/models.ts';
import { revisions, skills } from '../src/lib/compare-versions/fixtures.ts';
import {
  align,
  compare,
  textDiff,
  semantic,
  promiseDelta,
} from '../src/lib/compare-versions/compare.ts';
import { ancestors, mergeReview } from '../src/lib/compare-versions/merge.ts';
import {
  start,
  decide,
  undo,
  resolveConflict,
  adoption,
  receipt,
  update,
} from '../src/lib/compare-versions/review.ts';
const all = revisions(),
  [root, a, b, branch, preview] = all;
const changes = compare(a, b, 'T').changes;
const select = (unit: string, field: string) => {
  const c = changes.find((c) => c.left.includes(unit) && c.field === field);
  assert.ok(c);
  return c;
};
const move = select('B-04', 'order'),
  text = select('B-04', 'text'),
  certainty = select('B-04', 'Certainty increased');
const fresh = () => start(a, b, 'T');
test('Snapshots recursively freeze detached copies and preserve approved inputs', () => {
  const draft = copy(a),
    immutable = capture(draft);
  draft.units[0].refs.push(b.units[1].refs[0]);
  assert.equal(immutable.units[0].refs.length, 0);
  assert.throws(() => immutable.units.reverse());
  assert.ok(Object.isFrozen(immutable.units[3].refs[0]));
  assert.throws(() => capture({ ...draft, units: [draft.units[0], draft.units[0]] }));
  assert.deepEqual(revisions(), all);
});
test('Pair validation rejects the same revision, schema mismatch, absent inputs and foreign projects', () => {
  for (const other of [
    a,
    { ...b, revision: a.revision },
    { ...b, schemaVersion: 2 } as unknown as Snapshot,
    undefined,
    revisions('vsa')[1],
  ])
    assert.throws(() => validatePair(a, other));
  validatePair(a, b);
});
test('Declared ancestry traverses both merge parents and rejects absent parents and cycles', () => {
  assert.deepEqual([...ancestors(all, preview)].sort(), [root.id, a.id, b.id, branch.id].sort());
  const bad = { ...root, parents: [b.id] };
  assert.throws(() => ancestors([bad, ...all.slice(1)], b), /cycle/);
  assert.throws(
    () =>
      ancestors(
        all.filter((s) => s.id !== a.id),
        b,
      ),
    /unavailable/,
  );
});
test('Stable movement, reversible splits and merges retain lineages', () => {
  assert.equal(move.before, '4');
  assert.equal(move.after, '3');
  assert.ok(!changes.some((c) => c.left.includes('B-04') && ['Added', 'Removed'].includes(c.kind)));
  for (const [left, right] of [
    [a, b],
    [b, a],
  ]) {
    const groups = align(left, right);
    assert.ok(groups.some((g) => g.left.length === 2 && g.right.length === 1));
    assert.ok(groups.some((g) => g.left.length === 1 && g.right.length === 2));
    assert.equal(new Set(groups.flatMap((g) => g.left)).size, left.units.length);
    assert.equal(new Set(groups.flatMap((g) => g.right)).size, right.units.length);
  }
  assert.ok(changes.some((c) => c.kind === 'Added' && c.right.includes('B-12')));
  assert.ok(changes.some((c) => c.kind === 'Removed' && c.left.includes('B-09')));
});
test('Insertions do not manufacture moves for aligned neighbors', () => {
  const draft = copy(a);
  draft.id = 'd';
  draft.revision = 'r-d';
  draft.units.unshift({ ...copy(draft.units[1]), id: 'NEW' });
  assert.deepEqual(
    compare(a, draft, 'T').changes.map((c) => c.kind),
    ['Added'],
  );
});
test('Ambiguous fixture and duplicate key matches remain unresolved until a reviewer maps them', () => {
  assert.ok(align(a, b).find((g) => g.left.includes('B-10'))?.unresolved);
  assert.equal(
    align(a, b, { 'B-10': 'B-11' }).find((g) => g.left.includes('B-10'))?.method,
    'Human confirmed',
  );
  assert.deepEqual(
    align(a, b, { 'B-10': 'unmatched' }).find((g) => g.left.includes('B-10'))?.right,
    [],
  );
  const l = copy(a),
    r = copy(b);
  l.units[9].key = 'shared';
  r.units.at(-2)!.key = 'shared';
  assert.equal(align(l, r).find((g) => g.left.includes('B-10'))?.method, 'Declared key');
  r.units.at(-1)!.key = 'shared';
  assert.ok(align(l, r).find((g) => g.left.includes('B-10'))?.unresolved);
});
test('All five layers and independent IDs are reproducible in each fixed session', () => {
  assert.equal(new Set(changes.map((c) => c.id)).size, changes.length);
  assert.ok(changes.length >= 12);
  assert.equal(new Set(changes.map((c) => c.layer)).size, 5);
  assert.deepEqual(compare(a, b, 'T').changes, changes);
  assert.ok(!changes.some((c) => c.left.includes('B-08')));
});
test('Word, sentence and paragraph diffs preserve original text including Arabic and whitespace', () => {
  const old = 'قد يحدث هذا.\n\nMaybe 3?',
    next = 'سيحدث هذا!\n\nExactly 30?';
  for (const mode of ['Words', 'Sentences', 'Paragraphs'] as const) {
    const diff = textDiff(old, next, mode);
    assert.equal(
      diff
        .filter((t) => t.type !== 'added')
        .map((t) => t.text)
        .join(''),
      old,
    );
    assert.equal(
      diff
        .filter((t) => t.type !== 'removed')
        .map((t) => t.text)
        .join(''),
      next,
    );
  }
  assert.equal(textDiff('a '.repeat(500), 'b '.repeat(500)).length, 2);
  assert.deepEqual(textDiff('', ''), []);
});
test('Lexical review candidates carry evidence, uncertainty and a suggested action', () => {
  const warnings = semantic(
    'According to J. there may be a possible relationship.',
    'It proves that this caused the outcome.',
  );
  assert.ok(warnings.some((w) => w.category === 'Certainty increased'));
  assert.ok(warnings.some((w) => w.category === 'Correlation → causation'));
  assert.ok(
    warnings.every(
      (w) => w.basis === 'Lexical rule' && w.before && w.after && w.uncertainty && w.action,
    ),
  );
  for (const [old, next, expected] of [
    ['not safe', 'safe', 'Negation'],
    ['3 days', '4 days', 'Quantity'],
    ['all cases', 'some cases', 'Scope'],
    ['currently covered', 'covered', 'Temporal'],
    ['if funded', 'funded', 'Conditional'],
    ['according to Lee', 'according to Ali', 'Attribution'],
  ])
    assert.ok(semantic(old, next).some((w) => w.category.startsWith(expected)));
  assert.equal(semantic('x', 'x', 'old annotation').length, 0);
  assert.ok(changes.some((c) => c.warning?.basis === 'Fixture annotation'));
});
test('Reference deltas preserve retained, changed, removed, missing and stale links', () => {
  for (const label of [
    'Retained reference',
    'Changed target',
    'Removed reference',
    'Broken reference',
    'Stale reference',
  ])
    assert.ok(
      changes.some((c) => c.summary.startsWith(label)),
      label,
    );
  assert.equal(select('B-04', 'claim').after, 'CL-014');
  assert.ok(select('B-04', 'decision').after.includes('review'));
  assert.equal(promiseDelta(a, b), 'Promise and payoff unchanged');
  assert.match(promiseDelta(a, { ...b, payoff: 'gone' }), /missing/);
});
test('Review validation enforces session, human alignment and rationale', () => {
  const s = fresh();
  assert.throws(() => decide(s, move, 'Accepted', ' '));
  assert.throws(() => decide(s, { ...move, session: 'old' }, 'Accepted', 'note'));
  assert.throws(() =>
    decide(
      s,
      changes.find((c) => c.kind === 'Unresolved')!,
      'Accepted',
      'note',
    ),
  );
  assert.throws(() => decide(s, move, 'Dismissed', 'note'));
  assert.equal(s.events.length, 0);
});
test('Independent acceptance and rejection produce the new position with baseline wording', () => {
  const s = fresh();
  decide(s, move, 'Accepted', 'Lead with the finding.');
  decide(s, text, 'Rejected', 'Preserve uncertainty.');
  const p = adoption(all, s);
  assert.deepEqual(p.issues, []);
  assert.deepEqual(
    p.accepted.map((c) => c.id),
    [move.id],
  );
  assert.equal(p.working.units[2].id, 'B-04');
  assert.equal(p.working.units[2].text, a.units[3].text);
  assert.equal(a.units[3].id, 'B-04');
  assert.notEqual(b.units[2].text, p.working.units[2].text);
});
test('Unsupported high-risk wording cannot be adopted while interpretation is pending or rejected', () => {
  const s = fresh();
  decide(s, text, 'Accepted', 'Attempt wording.');
  assert.match(adoption(all, s).issues.join(' '), /Certainty increased/);
  decide(s, certainty, 'Request verification', 'Check evidence.');
  assert.match(adoption(all, s).issues.join(' '), /conflicts with/);
  assert.throws(() => receipt(all, s, 'Script', 'Attempt'), /Review/);
  decide(s, text, 'Accepted', 'Use the original wording.', text.before);
  assert.deepEqual(adoption(all, s).issues, []);
});
test('Stale references, unavailable evidence and missing prerequisites block adoption', () => {
  for (const c of [select('B-02', 'map'), select('B-03', 'supplement')]) {
    const s = fresh();
    decide(s, c, 'Accepted', 'Review');
    assert.match(adoption(all, s).issues.join(' '), /Missing or stale/);
  }
  const other = copy(b);
  other.units[2].requires = ['X'];
  const c = compare(a, other, 'T').changes.find((c) => c.field === 'requires')!;
  const s = fresh();
  decide(s, c, 'Accepted', 'Inspect prerequisite');
  assert.match(adoption([a, other], s).issues.join(' '), /missing unit X/);
});
test('History restores prior verdicts and truncates redo after a new decision', () => {
  const s = fresh();
  decide(s, move, 'Needs review', 'Review order');
  decide(s, move, 'Accepted', 'New order approved');
  assert.equal(s.events[1].from, 'Needs review');
  undo(s);
  assert.equal(s.review.decisions[move.id].status, 'Needs review');
  undo(s, true);
  assert.equal(s.review.decisions[move.id].status, 'Accepted');
  undo(s);
  decide(s, move, 'Deferred', 'Wait');
  assert.throws(() => undo(s, true));
  assert.equal(s.events.at(-1)?.to, 'Deferred');
});
test('Three-way review validates the common ancestor, detects divergences and preserves compatible edits', () => {
  assert.throws(() => mergeReview(all, b, a, branch), /ancestor/);
  const m = mergeReview(all, a, b, branch);
  assert.ok(
    m.conflicts.some((c) => c.unit === 'B-04' && c.field === 'text' && c.type === 'edit-edit'),
  );
  assert.ok(m.conflicts.some((c) => c.unit === 'B-09' && c.type === 'delete-edit'));
  assert.ok(m.patches.some((p) => p.unit === 'B-01' && p.origin === 'Branch B'));
  assert.ok(
    m.patches.some((p) => p.unit === 'B-04' && p.field === 'order' && p.origin === 'Branch A'),
  );
});
test('Conflicting references, incompatible moves and removed dependency targets are identified', () => {
  const alt = copy(branch);
  alt.units[3].refs.find((r) => r.id === 'moment')!.target = 'KM-099';
  alt.units[1].requires = ['B-09'];
  const [u] = alt.units.splice(3, 1);
  alt.units.splice(1, 0, u);
  const { conflicts } = mergeReview([a, b, alt, root], a, b, alt);
  for (const type of ['reference-conflict', 'move-move', 'dependency-conflict'])
    assert.ok(
      conflicts.some((c) => c.type === type),
      type,
    );
});
test('Local resolutions support choosing either branch, base, manual text or deferral', () => {
  const s = fresh();
  s.mergeBase = a.id;
  s.alternate = branch.id;
  const c = mergeReview(all, a, b, branch).conflicts.find((c) => c.field === 'text')!;
  for (const [choice, val] of [
    ['Use A', c.a],
    ['Use B', c.b],
    ['Keep base', c.base],
    ['Manual draft', 'Local alternative'],
    ['Defer', ''],
  ] as const) {
    resolveConflict(s, c, choice, 'Local alternative', 'Reviewed both branches');
    assert.equal(
      mergeReview(all, a, b, branch, s.review.resolutions).patches.find(
        (p) => p.field === c.field && p.unit === c.unit,
      )?.value,
      val,
    );
  }
  assert.throws(() => resolveConflict(s, c, 'Manual draft', '', 'Need text'));
  assert.equal(a.units[3].text, c.base);
});
test('Merge conflicts block overlapping adoption and qualify unrelated safe moves', () => {
  const s = fresh();
  s.mergeBase = a.id;
  s.alternate = branch.id;
  decide(s, move, 'Accepted', 'Select new order');
  assert.equal(adoption(all, s).issues.length, 0);
  assert.match(adoption(all, s).warnings.join(' '), /Unresolved/);
  decide(s, text, 'Accepted', 'Preview qualified text', text.before);
  assert.match(adoption(all, s).issues.join(' '), /overlaps/);
});
test('Receipts capture exact source revisions and choices independently of subsequent decisions', () => {
  const s = fresh();
  assert.throws(() => receipt(all, s, 'Script', 'nothing selected'));
  decide(s, move, 'Accepted', 'Bring forward');
  assert.throws(() => receipt(all, s, 'Script', ''));
  const r = receipt(all, s, 'Script', 'Preview this move');
  assert.deepEqual(r.sourceRevisions, [a.revision, b.revision]);
  assert.deepEqual(r.accepted, [move.id]);
  assert.match(r.status, /Not Sent/);
  decide(s, move, 'Rejected', 'Hold');
  assert.equal(r.decisions[move.id].status, 'Accepted');
  assert.equal(r.units[2].id, 'B-04');
  assert.equal(r.units[2].text, text.before);
});
test('A blind preference is undoable and independent of change approvals', () => {
  const s = fresh();
  update(s, 'preference', 'Undecided', 'Version A', 'First pass', (r) => {
    r.preference = 'Version A';
  });
  assert.equal(s.review.preference, 'Version A');
  assert.deepEqual(s.review.decisions, {});
  undo(s);
  assert.equal(s.review.preference, '');
});
test('An exact snapshot copy has no changes even with pre-existing stale or missing links', () => {
  const clone = capture({ ...b, id: 'duplicate', revision: 'duplicate-r1' });
  assert.deepEqual(compare(b, clone, 'S').changes, []);
});
test('Incompatible decisions on reciprocal moves cannot enter a receipt', () => {
  const s = fresh();
  decide(s, move, 'Accepted', 'Bring it forward');
  decide(s, select('B-03', 'order'), 'Rejected', 'Evidence must stay third');
  assert.match(adoption(all, s).issues.join(' '), /rejected move/);
});
test('Unrelated insertions on both branches do not create spurious position conflicts', () => {
  const x = copy(a),
    y = copy(a);
  x.id = 'X';
  x.revision = 'rx';
  x.parents = [a.id];
  y.id = 'Y';
  y.revision = 'ry';
  y.parents = [a.id];
  x.units.unshift({ ...copy(a.units[0]), id: 'XA' });
  y.units.unshift({ ...copy(a.units[0]), id: 'YB' }, { ...copy(a.units[0]), id: 'YC' });
  assert.deepEqual(mergeReview([root, a, x, y], a, x, y).conflicts, []);
});
test('Human confirmation resolves a pair inside ambiguous explicit many-to-many lineage', () => {
  const x = copy(a),
    y = copy(b);
  x.units = x.units.slice(0, 2);
  y.units = [
    { ...copy(y.units[0]), id: 'C', from: ['B-01', 'B-02'] },
    { ...copy(y.units[0]), id: 'D', from: ['B-01', 'B-02'] },
  ];
  assert.ok(align(x, y)[0].unresolved);
  const groups = align(x, y, { 'B-01': 'C' });
  assert.ok(
    groups.find(
      (g) => g.left[0] === 'B-01' && g.right[0] === 'C' && g.method === 'Human confirmed',
    ),
  );
  assert.ok(groups.find((g) => g.left[0] === 'B-02' && g.unresolved));
});
test('VSA comparison has independent revision IDs, mixed-language content and registry descriptors', () => {
  const [, x, y] = revisions('vsa');
  assert.match(x.units[0].text, /تفويض/);
  assert.ok(compare(x, y, 'Q').changes.some((c) => c.ref?.target === 'vsa-c2'));
  assert.equal(skills.length, 9);
  assert.ok(skills.every((s) => s.id && s.role && s.status !== 'Unavailable'));
});
