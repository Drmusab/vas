import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, descriptors } from '../src/lib/script/fixtures.ts';
import {
  blocks,
  clone,
  findBlock,
  snapshot,
  newBlock,
  type Anchor,
  type Status,
} from '../src/lib/script/models.ts';
import {
  remap,
  editText,
  reattach,
  warnings,
  meaning,
  seconds,
  wordCount,
  fresh,
  validate,
} from '../src/lib/script/integrity.ts';
import {
  reorder,
  splitBlock,
  mergeNext,
  duplicateSection,
  duplicateBlock,
  proposal,
  applyProposal,
  restoreOriginal,
  review,
  stale,
  makeHandoff,
  scriptText,
  linkSource,
} from '../src/lib/script/editing.ts';
const example = () => {
  const { draft: d, history, sources } = fixture('valley');
  return { d, history, sources, b: findBlock(d, 'SB-042') };
};
test('Three documents include the bilingual tutorial, a long passage and an editable empty script', () => {
  for (const project of ['valley', 'tutorial', 'blank']) {
    const { draft, history, sources } = fixture(project);
    assert.deepEqual(validate(draft, sources, history), []);
    assert.deepEqual(fixture(project), { draft, history, sources });
  }
  const { draft } = fixture('tutorial');
  assert.ok(blocks(draft).some((b) => wordCount(b.text) > 150));
  assert.match(scriptText(draft, false), /راجع/);
  assert.equal(fixture('blank').draft.sections.length, 0);
});
test('Frozen revisions retain independent content and ancestry', () => {
  const { d, b, history } = example();
  const r = snapshot(d, 'saved', 'Checkpoint');
  const first = b.text;
  editText(d, b, 'Updated text', 5);
  assert.equal(findBlock(r.draft, b.id).text, first);
  assert.throws(() => r.draft.sections.pop());
  assert.equal(r.parent, history[1].id);
  assert.match(validate({ ...d, parent: 'unknown' }, [], history).join(), /ancestry/);
});
test('Explicit ordered sections and blocks retain IDs, links and overall duration after move', () => {
  const { d, b } = example();
  const duration = blocks(d).reduce((t, v) => t + seconds(v, d), 0);
  reorder(d.sections, 2, -1);
  assert.equal(d.sections[1].blocks[0], b);
  reorder(d.sections[1].blocks, 0, 1);
  assert.equal(d.sections[1].blocks[1].links[0].target, 'CL-014');
  assert.equal(
    duration,
    blocks(d).reduce((t, v) => t + seconds(v, d), 0),
  );
  assert.throws(() => reorder(d.sections, 0, -1));
});
test('Duplicating a section regenerates each owned identity and preserves external target revisions', () => {
  const { d, b, sources, history } = example();
  const copy = duplicateSection(d.sections[2]);
  d.sections.push(copy);
  const c = copy.blocks[0];
  assert.notEqual(b.id, c.id);
  assert.equal(c.cues[0].blockId, c.id);
  assert.equal(c.anchors[0].link, c.links[0].id);
  assert.notEqual(c.links[0].id, b.links[0].id);
  assert.equal(c.links[0].revision, b.links[0].revision);
  assert.deepEqual(validate(d, sources, history), []);
  assert.equal(duplicateBlock(b).status, 'Draft');
});
test('Exact anchor survives an insertion before the passage with the correct UTF-16 offset', () => {
  const { d, b } = example(),
    a = clone(b.anchors[0]);
  const pre = '🌿 حقل · ';
  editText(d, b, pre + b.text, 4);
  assert.equal(b.anchors[0].start, a.start + pre.length);
  assert.equal(b.text.slice(b.anchors[0].start, b.anchors[0].end), a.expected);
  assert.equal(b.anchors[0].state, 'valid');
});
test('Rewriting or deleting anchored text retains the source link and requires manual reattachment', () => {
  const { d, b } = example();
  const original = b.anchors[0].expected;
  editText(d, b, b.text.replace(original, 'an association'), 4);
  assert.equal(b.anchors[0].state, 'unresolved');
  assert.equal(b.links[0].target, 'CL-014');
  const idx = b.text.indexOf('an association');
  reattach(b, b.anchors[0], idx, idx + 14);
  assert.equal(b.anchors[0].expected, 'an association');
  assert.equal(b.anchors[0].state, 'valid');
  assert.equal(b.anchors[0].status, 'Needs Review');
  assert.throws(() => reattach(b, b.anchors[0], -1, 5));
});
test('Multiple surviving occurrences and stale offsets never get silent approval', () => {
  const a: Anchor = { ...example().b.anchors[0], start: 0, end: 3, expected: 'log' };
  assert.equal(remap(a, 'log log', 'log', 1, 2).state, 'needs-reanchor');
  assert.notEqual(remap({ ...a, textRevision: 0 }, 'log', 'new log', 1, 2).state, 'valid');
});
test('Splitting transfers a right-side anchor and retains the cue on the original block', () => {
  const { d, b, sources, history } = example();
  const old = b.text,
    id = splitBlock(d, b, 5, 4),
    right = findBlock(d, id);
  assert.equal(b.text + right.text, old);
  assert.equal(b.anchors.length, 0);
  assert.equal(right.anchors[0].state, 'valid');
  assert.equal(right.anchors[0].start, old.indexOf('possible relationship') - 5);
  assert.ok(right.links.some((l) => l.id === right.anchors[0].link));
  assert.equal(b.cues[0].blockId, b.id);
  assert.deepEqual(validate(d, sources, history), []);
});
test('Splitting across a claim flags both fragments and never splits a surrogate pair', () => {
  const { d, b } = example();
  const id = splitBlock(d, b, b.anchors[0].start + 3, 4);
  assert.equal(b.anchors[0].state, 'needs-reanchor');
  assert.equal(findBlock(d, id).anchors[0].state, 'needs-reanchor');
  b.text = '🌿 test';
  assert.throws(() => splitBlock(d, b, 1, 5));
});
test('Merging compatible neighbors preserves cue ownership, text anchors and comments', () => {
  const { d, b } = example();
  const id = splitBlock(d, b, b.text.indexOf(' possible') + 1, 4);
  const right = findBlock(d, id);
  right.cues.push({ ...b.cues[0], id: 'right-cue', blockId: id });
  d.comments.push({ id: 'c', target: id, text: 'Check the join', resolved: false });
  mergeNext(d, b, 5);
  assert.equal(b.text.slice(b.anchors[0].start, b.anchors[0].end), b.anchors[0].expected);
  assert.equal(b.cues.at(-1)?.blockId, b.id);
  assert.equal(d.comments[0].target, b.id);
  assert.throws(() => mergeNext(d, b, 6));
});
test('Timing counts English and Arabic tokens, speaker overrides, notes and planned pauses separately', () => {
  const { d } = example();
  const b = newBlock('b', 'Dialogue', 'Hello مرحبا');
  b.speaker = 'A';
  d.context.rates.A = 120;
  b.pause = 2;
  assert.equal(wordCount(b.text), 2);
  assert.equal(seconds(b, d), 3);
  b.type = 'On-screen Text';
  assert.equal(seconds(b, d), 0);
  b.speakNote = true;
  assert.equal(seconds(b, d), 3);
});
test('Rewrite application checks its captured revision and preserves original source anchors', () => {
  const { d, b } = example(),
    p = proposal(d, b, 'Improve clarity');
  const original = b.text;
  assert.equal(b.text, p.before);
  d.revision++;
  applyProposal(d, p, 'Reviewed the field claim');
  assert.notEqual(b.text, original);
  assert.equal(b.anchors[0].state, 'unresolved');
  assert.equal(p.outcome, 'Accepted');
  assert.equal(d.events.at(-1)?.target, p.id);
  assert.equal(b.links[0].target, 'CL-014');
  d.revision++;
  restoreOriginal(d, p);
  assert.equal(b.text, original);
});
test('An obsolete proposal or late restore cannot overwrite newer words', () => {
  const { d, b } = example(),
    p = proposal(d, b, 'Improve clarity');
  editText(d, b, b.text + ' New observation.', 5);
  assert.ok(stale(d, p));
  assert.throws(() => applyProposal(d, p, 'Reviewed'));
  const next = proposal(d, b, 'Improve clarity');
  d.revision = 6;
  applyProposal(d, next, 'Reviewed');
  editText(d, b, b.text + ' Keep this.', 7);
  assert.throws(() => restoreOriginal(d, next));
});
test('A more certain causal rewrite requires explicit rationale', () => {
  const { d, b } = example(),
    p = proposal(d, b, 'Improve clarity');
  p.after = 'The experiment proves the intervention caused the result.';
  assert.throws(() => applyProposal(d, p, ''), /meaning warnings/);
  assert.equal(p.outcome, 'Proposed');
  applyProposal(d, p, 'Record the concern for Research');
  assert.ok(b.flags.some((w) => w.includes('causation')));
  assert.ok(d.events.at(-1)?.warnings?.some((w) => w.includes('causation')));
});
test('Modified approved quotes, altered quantities, negation and protected terms are visible', () => {
  const { d, sources } = example();
  const b = findBlock(d, 'SB-045');
  editText(d, b, 'A different interview statement.', 5);
  assert.equal(b.status, 'Needs Review');
  assert.ok(warnings(b, d, sources).some((w) => w.includes('Quotation changed')));
  assert.ok(
    meaning('Baqubah was not covered for 3 days', 'Covered for 5 days', d.terms, []).length >= 3,
  );
});
test('Missing and superseded evidence have independent source freshness', () => {
  const { d, sources } = example();
  const b = findBlock(d, 'SB-046');
  assert.deepEqual(
    b.links.map((l) => fresh(l, sources)),
    ['Stale', 'Unavailable'],
  );
  const claim = sources[0];
  linkSource(b, claim, [0, 8]);
  assert.equal(b.text.slice(b.anchors[0].start, b.anchors[0].end), b.anchors[0].expected);
  assert.equal(b.links.at(-1)?.revision, claim.revision);
});
test('An editorial decision records identity, revision, timestamp and reason', () => {
  const { d, b } = example();
  review(d, b, 'In Review', 'Review the wording');
  assert.equal(d.events[0].before, 'Needs Review');
  assert.equal(d.events[0].revision, 3);
  assert.ok(Number.isFinite(Date.parse(d.events[0].at)));
  assert.throws(() => review(d, b, 'In Review', 'Again'));
  assert.throws(() => review(d, b, 'Rejected', ''));
  assert.throws(() => review(d, b, 'Unknown' as Status, 'Bad'));
  b.anchors[0].state = 'unresolved';
  assert.throws(() => review(d, b.anchors[0], 'Approved', 'Unchecked'));
});
test('Approved scoped handoff has exact IDs and revision and later edits cannot change it', () => {
  const { d, sources } = example();
  const h = makeHandoff(d, ['SB-045'], 'Studio', sources);
  assert.equal(h.readiness, 'Ready for production review');
  assert.equal(h.sourceRevision, d.revision);
  assert.equal(h.status, 'Preview · Not sent');
  const text = h.blocks[0].text;
  findBlock(d, 'SB-045').text = 'Another line';
  assert.equal(h.blocks[0].text, text);
});
test('Handoff reports unresolved approvals, unavailable sources, open comments and cue status', () => {
  const { d, b, sources } = example();
  d.comments.push({ id: 'new', target: b.id, text: 'Needs a source check', resolved: false });
  const h = makeHandoff(d, ['SB-046', b.id], 'Storyboard', sources);
  assert.deepEqual(h.blockIds, [b.id, 'SB-046']);
  assert.equal(h.readiness, 'Needs review');
  assert.deepEqual(h.cueIds, ['CUE-01']);
  for (const value of [
    'Cue requires approval',
    'Anchor requires review',
    'Unavailable',
    'Open comment',
  ])
    assert.ok(h.warnings.some((w) => w.includes(value)));
  assert.deepEqual(makeHandoff(d, [b.id], 'Studio', sources).cueIds, []);
  assert.throws(() => makeHandoff(d, ['missing'], 'Studio', sources));
});
test('Validation reports duplicate identity, orphaned cues and bad snapshot ancestry', () => {
  const { d, b, sources, history } = example();
  b.cues[0].blockId = 'gone';
  d.parent = 'missing-history';
  d.sections[3].id = d.sections[1].id;
  const result = validate(d, sources, history);
  assert.ok(result.some((i) => i.includes('Duplicate')));
  assert.ok(result.some((i) => i.includes('Orphaned')));
  assert.ok(result.some((i) => i.includes('ancestry')));
});
test('Export follows actual section and block order and includes current edited wording', () => {
  const { d, b } = example();
  b.text = 'تحديث المحرر';
  const md = scriptText(d, true);
  assert.match(md, /## Core Claim/);
  assert.ok(md.includes(b.text));
  assert.ok(scriptText(d, false).includes('Observation ≠ Causation'));
});
test('The fourteen writing descriptors resolve to mapped registry records', () => {
  assert.equal(descriptors.length, 14);
  assert.ok(
    descriptors.every((s) => s.registry !== 'Unavailable' && s.limit.includes('not executed')),
  );
});
