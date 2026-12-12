import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTranscriptFixtures } from '../src/lib/transcript/fixtures.ts';
import {
  approveHandoff,
  correctSegment,
  displayText,
  excludedRanges,
  highlightParts,
  makeEditProposal,
  makeHandoff,
  reviewEdit,
  searchTranscript,
  sourceRange,
  timecode,
  validateRanges,
} from '../src/lib/transcript/domain.ts';

const fixture = () => createTranscriptFixtures()[0];
test('fixture graphs are deterministic, domain-neutral, and internally linked', () => {
  const fixtures = createTranscriptFixtures();
  assert.deepEqual(fixtures, createTranscriptFixtures());
  assert.equal(fixtures.length, 2);
  for (const b of fixtures) {
    assert.equal(b.document.mediaAssetId, b.asset.id);
    assert.equal(b.asset.playableUrl, null);
    assert.equal(b.document.simulated, true);
    const ids = new Set(b.segments.map((s) => s.id));
    for (const s of b.segments) {
      assert.equal(s.transcriptId, b.document.id);
      assert.ok(b.speakers.some((p) => p.id === s.speakerId));
    }
    for (const x of [
      ...b.words,
      ...b.observations,
      ...b.ocr,
      ...b.translations,
      ...b.claims,
      ...b.recommendations,
    ])
      assert.ok(ids.has(x.segmentId));
    for (const c of [...b.claims, ...b.recommendations])
      for (const id of c.sourceIds) assert.ok(b.references.some((r) => r.id === id));
    for (const c of b.concepts) for (const id of c.segmentIds) assert.ok(ids.has(id));
    for (const w of b.words) {
      const s = b.segments.find((s) => s.id === w.segmentId)!;
      assert.ok(w.startMs >= s.startMs && w.endMs <= s.endMs);
    }
  }
});
test('phrase retrieval uses the shortest aligned span rather than preceding unrelated words', () => {
  const b = fixture(),
    hit = searchTranscript(b, 'midline shift', 'speech')[0];
  assert.equal(hit.segmentId, 'ct-s3');
  assert.equal(hit.wordIds.length, 2);
  assert.equal(hit.alignment, 'words');
  assert.ok(hit.startMs > 28000);
  assert.equal(b.words.find((w) => w.id === hit.wordIds[0])!.text, 'midline');
});
test('all seven search categories and source time/speaker filters work', () => {
  const b = fixture();
  assert.equal(searchTranscript(b, '6.0', 'ocr').length, 1);
  assert.equal(searchTranscript(b, 'measurement', 'visual_event').length, 1);
  assert.equal(searchTranscript(b, 'midline', 'concept').length, 2);
  assert.equal(searchTranscript(b, '6 mm', 'claim').length, 1);
  assert.equal(searchTranscript(b, 'Expert', 'speakers').length, 2);
  assert.equal(searchTranscript(b, '', 'speech', 'ct-expert').length, 2);
  assert.equal(searchTranscript(b, '', 'speech', 'all', 28000, 46000).length, 1);
  b.annotations.push({
    id: 'moment-note',
    segmentId: 'ct-s3',
    type: 'key_moment',
    text: 'Important explanation',
    startMs: 28000,
    endMs: 46000,
    sourceRevision: 1,
    needsReview: false,
    reviewStatus: 'proposed',
  });
  assert.equal(searchTranscript(b, 'explanation', 'key_moment').length, 1);
});
test('empty and invalid time windows return no matching material', () => {
  const b = fixture();
  assert.equal(searchTranscript(b, 'not found').length, 0);
  assert.equal(searchTranscript(b, '', 'speech', 'all', 99000, 10000).length, 0);
});
test('literal highlighting handles repeated terms, punctuation, and markup without HTML injection', () => {
  const parts = highlightParts('a+b A+B <script>', 'a+b');
  assert.equal(parts.filter((p) => p.match).length, 2);
  assert.equal(parts.map((p) => p.text).join(''), 'a+b A+B <script>');
});
test('Arabic and mixed source views preserve independent English/Arabic translation text', () => {
  const b = createTranscriptFixtures()[1],
    s = b.segments[2];
  assert.equal(s.language, 'mixed');
  assert.match(displayText(b, s, 'original'), /Before the handoff،/);
  assert.match(displayText(b, s, 'ar'), /قبل التسليم/);
  assert.match(displayText(b, s, 'en'), /Before the handoff,/);
  assert.ok(searchTranscript(b, 'المراجعة', 'speech', 'all', 0, Infinity, 'ar').length > 0);
});
test('word ranges are contiguous and reject foreign or gapped word selections', () => {
  const b = fixture(),
    w = b.words.filter((w) => w.segmentId === 'ct-s3');
  const range = sourceRange(
    b,
    'ct-s3',
    w.slice(2, 5).map((w) => w.id),
  );
  assert.equal(range.startMs, w[2].startMs);
  assert.equal(range.endMs, w[4].endMs);
  assert.throws(() => sourceRange(b, 'ct-s3', [w[0].id, w[2].id]), /contiguous/);
  assert.throws(() => sourceRange(b, 'ct-s3', ['missing']), /alignment/);
});
test('correction changes editorial text while preserving original media, words, and timecodes', () => {
  const b = fixture(),
    s = b.segments[2],
    next = correctSegment(b, s.id, 'A corrected teaching statement.', 'Clarify source wording', 1);
  assert.equal(next.document.revision, 2);
  assert.equal(b.document.revision, 1);
  assert.equal(next.segments[2].originalText, s.originalText);
  assert.deepEqual(next.asset, b.asset);
  assert.deepEqual(next.words, b.words);
  assert.equal(next.segments[2].startMs, s.startMs);
  assert.equal(next.segments[2].endMs, s.endMs);
  assert.equal(next.revisions[0].before, s.originalText);
});
test('corrected text never inherits unsupported word alignment', () => {
  const b = correctSegment(
    fixture(),
    'ct-s3',
    'A corrected midline shift statement.',
    'Clarify teaching text',
    1,
  );
  const hit = searchTranscript(b, 'midline shift', 'speech')[0];
  assert.equal(hit.alignment, 'segment');
  assert.equal(hit.startMs, 28000);
  assert.deepEqual(hit.wordIds, []);
  assert.throws(() => sourceRange(b, 'ct-s3', ['ct-s3-w1']), /alignment/);
});
test('correction flags linked uses and preserves captured quote/proposal wording', () => {
  const b = fixture(),
    r = sourceRange(b, 'ct-s3');
  b.quotes.push({
    id: 'quote',
    transcriptId: b.document.id,
    mediaAssetId: b.asset.id,
    sourceRevision: 1,
    range: r,
    speakerId: 'ct-expert',
    needsReview: false,
  });
  const p = makeEditProposal(b, [r], 'Assembly');
  b.proposals.push(p);
  b.handoffs.push(makeHandoff(b, [r], 'Script'));
  const n = correctSegment(b, 'ct-s3', 'Revised explanation.', 'Correct wording', 1);
  assert.ok(n.quotes[0].needsReview);
  assert.ok(n.claims[0].needsReview);
  assert.ok(n.translations.find((t) => t.segmentId === 'ct-s3')!.needsReview);
  assert.ok(n.revisions[0].affectedIds.includes(p.id));
  assert.equal(n.quotes[0].range.text, r.text);
  assert.deepEqual(n.proposals[0], p);
});
test('stale, empty, unexplained, and unchanged corrections are rejected', () => {
  const b = fixture();
  assert.throws(() => correctSegment(b, 'ct-s3', 'New', 'reason', 0), /revision/);
  assert.throws(() => correctSegment(b, 'ct-s3', '', 'reason', 1), /corrected/);
  assert.throws(() => correctSegment(b, 'ct-s3', 'New', 'why', 1), /reason/);
  assert.throws(
    () => correctSegment(b, 'ct-s3', b.segments[2].originalText, 'reason', 1),
    /unchanged/,
  );
});
test('invalid ranges cannot enter a proposal or handoff', () => {
  const b = fixture(),
    r = sourceRange(b, 'ct-s3');
  assert.throws(() => makeEditProposal(b, [], 'Empty'), /excerpt/);
  assert.throws(() => validateRanges(b, [{ ...r, endMs: 999999 }]), /bounds/);
  assert.throws(() => makeHandoff(b, [{ ...r, startMs: NaN }], 'Script'), /bounds/);
});
test('included order and excluded source ranges are distinct, including overlaps', () => {
  const b = fixture(),
    p = makeEditProposal(b, [sourceRange(b, 'ct-s5'), sourceRange(b, 'ct-s3')], 'Reordered');
  assert.equal(p.sourceRanges[0].segmentId, 'ct-s5');
  assert.deepEqual(excludedRanges(b, p), [
    { startMs: 0, endMs: 28000 },
    { startMs: 46000, endMs: 70000 },
    { startMs: 92000, endMs: 110000 },
  ]);
  const q = makeEditProposal(b, [sourceRange(b, 'ct-s3'), sourceRange(b, 'ct-s3')], 'Overlap');
  assert.deepEqual(excludedRanges(b, q), [
    { startMs: 0, endMs: 28000 },
    { startMs: 46000, endMs: 110000 },
  ]);
});
test('Studio preview requires current approval and never applies to media or timeline', () => {
  const b = fixture(),
    r = sourceRange(b, 'ct-s3'),
    p = makeEditProposal(b, [r], 'Assembly');
  b.proposals.push(p);
  assert.throws(() => makeHandoff(b, [r], 'Studio', p.id), /Approve/);
  reviewEdit(b, p.id, 'approved');
  const h = makeHandoff(b, p.sourceRanges, 'Studio', p.id);
  b.handoffs.push(h);
  approveHandoff(b, h.id);
  assert.equal(h.status, 'approved');
  assert.equal(h.applied, false);
  assert.equal(p.applied, false);
  assert.equal(h.mediaAssetId, b.asset.id);
  assert.deepEqual(h.ranges, p.sourceRanges);
});
test('correction blocks approval of an older proposal and handoff', () => {
  const b = fixture(),
    r = sourceRange(b, 'ct-s3'),
    p = makeEditProposal(b, [r], 'Assembly');
  b.proposals.push(p);
  const h = makeHandoff(b, [r], 'Storyboard');
  b.handoffs.push(h);
  const n = correctSegment(b, 'ct-s3', 'Updated statement', 'Editorial correction', 1);
  assert.throws(() => reviewEdit(n, p.id, 'approved'), /revision/);
  assert.throws(() => approveHandoff(n, h.id), /revision/);
  assert.equal(n.handoffs[0].applied, false);
});
test('rejecting an edit never changes source content', () => {
  const b = fixture(),
    source = structuredClone(b.segments),
    p = makeEditProposal(b, [sourceRange(b, 'ct-s3')], 'Assembly');
  b.proposals.push(p);
  reviewEdit(b, p.id, 'rejected');
  assert.equal(p.status, 'rejected');
  assert.deepEqual(b.segments, source);
  assert.throws(() => reviewEdit(b, p.id, 'approved'), /draft/);
});
test('source clocks remain correct beyond one hour', () => {
  assert.equal(timecode(3661000), '01:01:01');
  assert.equal(timecode(-100), '00:00:00');
});
