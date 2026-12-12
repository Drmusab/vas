import { previewOrigin } from '../types/production.ts';
import type {
  EditProposal,
  LanguageView,
  ProductionHandoffPreview,
  SearchHit,
  SearchKind,
  SourceRange,
  TranscriptBundle,
  TranscriptSegment,
} from './models.ts';

let sequence = 0;
export const newId = (kind: string) => `local-${kind}-${++sequence}`;
export const textOf = (s: TranscriptSegment) => s.correctedText ?? s.originalText;
export function timecode(ms: number) {
  const n = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':');
}
export function displayText(b: TranscriptBundle, s: TranscriptSegment, language: LanguageView) {
  return language === 'original' || language === s.language
    ? textOf(s)
    : (b.translations.find((t) => t.segmentId === s.id && t.language === language)?.text ??
        textOf(s));
}
export function highlightParts(text: string, query: string) {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return [{ text, match: false }];
  const parts: { text: string; match: boolean }[] = [];
  let start = 0,
    found = text.toLocaleLowerCase().indexOf(q);
  while (found >= 0) {
    if (found > start) parts.push({ text: text.slice(start, found), match: false });
    parts.push({ text: text.slice(found, found + q.length), match: true });
    start = found + q.length;
    found = text.toLocaleLowerCase().indexOf(q, start);
  }
  if (start < text.length) parts.push({ text: text.slice(start), match: false });
  return parts;
}
export function searchTranscript(
  b: TranscriptBundle,
  query: string,
  kind: SearchKind = 'all',
  speakerId = 'all',
  fromMs = 0,
  toMs = Infinity,
  language: LanguageView = 'original',
): SearchHit[] {
  const q = query.trim().toLocaleLowerCase(),
    hits: SearchHit[] = [];
  const contains = (s: string) => !q || s.toLocaleLowerCase().includes(q);
  for (const s of b.segments) {
    if (
      (speakerId !== 'all' && s.speakerId !== speakerId) ||
      s.endMs <= fromMs ||
      s.startMs >= toMs
    )
      continue;
    const push = (id: string, type: SearchKind, text: string, time = s.startMs, end = s.endMs) => {
      if ((kind === 'all' || kind === type) && contains(text) && time < toMs && end > fromMs)
        hits.push({
          id,
          kind: type,
          segmentId: s.id,
          startMs: time,
          endMs: end,
          text,
          wordIds: [],
          alignment: type === 'speech' || type === 'speakers' ? 'segment' : 'observation',
        });
    };
    const text = displayText(b, s, language);
    push(s.id, 'speech', text);
    const hit = hits.at(-1);
    // Find the shortest word span containing the phrase. Corrected/translated text has no new alignment.
    if (hit?.id === s.id && q && s.correctedText === null && text === s.originalText) {
      const words = b.words.filter((w) => w.segmentId === s.id);
      let best: typeof words = [];
      for (let i = 0; i < words.length; i++)
        for (let j = i; j < words.length; j++) {
          const span = words.slice(i, j + 1);
          if (
            span
              .map((w) => w.text)
              .join(' ')
              .toLocaleLowerCase()
              .includes(q)
          ) {
            if (!best.length || span.length < best.length) best = span;
            break;
          }
        }
      if (best.length) {
        hit.startMs = best[0].startMs;
        hit.endMs = best.at(-1)!.endMs;
        hit.wordIds = best.map((w) => w.id);
        hit.alignment = 'words';
      }
    }
    push(
      `speaker-${s.id}`,
      'speakers',
      b.speakers.find((p) => p.id === s.speakerId)?.name ?? 'Unknown',
    );
    b.ocr
      .filter((x) => x.segmentId === s.id)
      .forEach((x) => push(x.id, 'ocr', x.text, x.timeMs, x.timeMs + 1));
    b.observations
      .filter((x) => x.segmentId === s.id)
      .forEach((x) =>
        push(x.id, 'visual_event', `${x.label}: ${x.description}`, x.timeMs, x.timeMs + 1),
      );
    b.concepts
      .filter((x) => x.segmentIds.includes(s.id))
      .forEach((x) => push(`${x.id}-${s.id}`, 'concept', x.label));
    b.claims.filter((x) => x.segmentId === s.id).forEach((x) => push(x.id, 'claim', x.text));
    b.annotations
      .filter((x) => x.segmentId === s.id && x.reviewStatus !== 'rejected')
      .forEach((x) => push(x.id, x.type, x.text, x.startMs, x.endMs));
  }
  return hits.toSorted((a, c) => a.startMs - c.startMs);
}
export function sourceRange(
  b: TranscriptBundle,
  segmentId: string,
  wordIds: string[] = [],
): SourceRange {
  const s = b.segments.find((x) => x.id === segmentId);
  if (!s) throw new Error('Select a source segment.');
  const all = b.words.filter((w) => w.segmentId === s.id),
    words = all.filter((w) => wordIds.includes(w.id));
  if (wordIds.length && (s.correctedText !== null || words.length !== new Set(wordIds).size))
    throw new Error('Corrected text has no word alignment. Select the whole source segment.');
  if (words.length && all.indexOf(words.at(-1)!) - all.indexOf(words[0]) + 1 !== words.length)
    throw new Error('Select a contiguous word range.');
  return {
    id: newId('range'),
    segmentId,
    startMs: words[0]?.startMs ?? s.startMs,
    endMs: words.at(-1)?.endMs ?? s.endMs,
    wordIds: words.map((w) => w.id),
    text: words.length ? words.map((w) => w.text).join(' ') : textOf(s),
  };
}
export function validateRanges(b: TranscriptBundle, ranges: SourceRange[]) {
  if (!ranges.length) throw new Error('Select at least one excerpt.');
  for (const r of ranges) {
    const s = b.segments.find((s) => s.id === r.segmentId);
    if (
      !s ||
      !Number.isFinite(r.startMs) ||
      !Number.isFinite(r.endMs) ||
      r.startMs < s.startMs ||
      r.endMs > s.endMs ||
      r.endMs <= r.startMs ||
      r.endMs > b.asset.durationMs
    )
      throw new Error('An excerpt is outside its source media bounds.');
  }
}
export function correctSegment(
  input: TranscriptBundle,
  id: string,
  text: string,
  reason: string,
  baseRevision: number,
): TranscriptBundle {
  const b = structuredClone(input),
    s = b.segments.find((s) => s.id === id);
  if (b.document.revision !== baseRevision)
    throw new Error('Source revision changed. Reopen the correction.');
  if (!s || !text.trim() || reason.trim().length < 5)
    throw new Error('Enter corrected text and a reason (at least 5 characters).');
  const before = textOf(s);
  if (before === text.trim()) throw new Error('The text is unchanged.');
  s.correctedText = text.trim() === s.originalText ? null : text.trim();
  s.reviewStatus = 'unreviewed';
  b.document.revision++;
  b.document.status = 'draft';
  const affectedIds: string[] = [];
  for (const a of [...b.annotations, ...b.translations, ...b.claims])
    if (a.segmentId === s.id) {
      a.needsReview = true;
      affectedIds.push(a.id);
    }
  b.quotes
    .filter((q) => q.range.segmentId === s.id)
    .forEach((q) => {
      q.needsReview = true;
      affectedIds.push(q.id);
    });
  b.proposals
    .filter((p) => p.sourceRanges.some((r) => r.segmentId === s.id))
    .forEach((p) => affectedIds.push(p.id));
  b.handoffs
    .filter((h) => h.ranges.some((r) => r.segmentId === s.id))
    .forEach((h) => affectedIds.push(h.id));
  b.revisions.push({
    id: newId('revision'),
    revision: b.document.revision,
    segmentId: id,
    before,
    after: text.trim(),
    reason: reason.trim(),
    affectedIds,
  });
  return b;
}
export function makeEditProposal(
  b: TranscriptBundle,
  ranges: SourceRange[],
  title: string,
): EditProposal {
  validateRanges(b, ranges);
  return {
    id: newId('edit'),
    transcriptId: b.document.id,
    mediaAssetId: b.asset.id,
    sourceTranscriptRevision: b.document.revision,
    title: title.trim() || 'Selected excerpts',
    sourceRanges: structuredClone(ranges),
    status: 'draft',
    applied: false,
  };
}
export function reviewEdit(b: TranscriptBundle, id: string, status: 'approved' | 'rejected') {
  const p = b.proposals.find((p) => p.id === id);
  if (!p || p.status !== 'draft') throw new Error('Choose a draft proposal.');
  if (status === 'approved' && p.sourceTranscriptRevision !== b.document.revision)
    throw new Error('Source revision changed. Create a fresh proposal.');
  if (status === 'approved') validateRanges(b, p.sourceRanges);
  p.status = status;
}
export function excludedRanges(b: TranscriptBundle, p: EditProposal) {
  const intervals = p.sourceRanges.toSorted((a, c) => a.startMs - c.startMs),
    excluded: { startMs: number; endMs: number }[] = [];
  let cursor = 0;
  for (const r of intervals) {
    if (r.startMs > cursor) excluded.push({ startMs: cursor, endMs: r.startMs });
    cursor = Math.max(cursor, r.endMs);
  }
  if (cursor < b.asset.durationMs) excluded.push({ startMs: cursor, endMs: b.asset.durationMs });
  return excluded;
}
export function makeHandoff(
  b: TranscriptBundle,
  ranges: SourceRange[],
  destination: ProductionHandoffPreview['destination'],
  proposalId: string | null = null,
): ProductionHandoffPreview {
  validateRanges(b, ranges);
  const p = b.proposals.find((p) => p.id === proposalId);
  if (
    destination === 'Studio' &&
    (!p || p.status !== 'approved' || p.sourceTranscriptRevision !== b.document.revision)
  )
    throw new Error('Approve a current edit proposal first.');
  return {
    id: newId('handoff'),
    ...previewOrigin(b.document, 'transcript', b.document.id, b.document.revision),
    transcriptId: b.document.id,
    mediaAssetId: b.asset.id,
    sourceTranscriptRevision: b.document.revision,
    destination,
    proposalId,
    ranges: structuredClone(ranges),
    claimIds: b.claims
      .filter((c) => ranges.some((r) => r.segmentId === c.segmentId))
      .map((c) => c.id),
    status: 'preview',
    applied: false,
  };
}
export function approveHandoff(b: TranscriptBundle, id: string) {
  const h = b.handoffs.find((h) => h.id === id);
  if (!h || h.status !== 'preview') throw new Error('Choose a pending preview.');
  if (h.sourceTranscriptRevision !== b.document.revision)
    throw new Error('Source revision changed. Prepare a new preview.');
  h.status = 'approved';
}
