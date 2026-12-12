import { semantic } from '../compare-versions/compare.ts';
import {
  blocks,
  owners,
  type Anchor,
  type Block,
  type Draft,
  type Link,
  type Source,
  type Term,
  type Snapshot,
} from './models.ts';
export const wordCount = (text: string) =>
  (text.match(/[\p{L}\p{N}\p{M}]+(?:['’-][\p{L}\p{N}\p{M}]+)*/gu) ?? []).length;
export function seconds(b: Block, d: Draft) {
  if (!['Narration', 'Dialogue'].includes(b.type) && !b.speakNote) return 0;
  const rate = d.context.rates[b.speaker] ?? d.context.wpm;
  return (wordCount(b.text) * 60) / Math.max(1, rate) + b.pause;
}
export const time = (n: number) =>
  Math.floor(Math.round(n) / 60) + ':' + String(Math.round(n) % 60).padStart(2, '0');
export function fresh(r: Link, sources: Source[]) {
  const target = sources.find((s) => s.id === r.target);
  return !target?.available ? 'Unavailable' : r.revision !== target.revision ? 'Stale' : 'Current';
}
export function meaning(before: string, after: string, terms: Term[], anchors: Anchor[]) {
  const warnings = semantic(before, after).map((w) => w.category);
  if (
    /\b(possible|may|might|suggests?|association)\b/i.test(before) &&
    !/\b(possible|may|might|suggests?|association|associated)\b/i.test(after)
  )
    warnings.push('Qualification removed');
  for (const t of terms.filter((t) => t.protected))
    if (before.split(t.text).length > after.split(t.text).length)
      warnings.push('Protected term changed · ' + t.text);
  for (const a of anchors)
    if (a.kind === 'quote' && before.includes(a.expected) && !after.includes(a.expected))
      warnings.push('Quotation changed · ' + a.expected);
  return [...new Set(warnings)];
}
// Offsets use UTF-16, the same coordinate system as textarea.selectionStart.
// Only transport spans through a demonstrably untouched prefix or suffix.
export function remap(
  anchor: Anchor,
  before: string,
  after: string,
  oldVersion: number,
  nextVersion: number,
): Anchor {
  const a = { ...anchor, textRevision: nextVersion };
  if (
    anchor.state !== 'valid' ||
    anchor.textRevision !== oldVersion ||
    before.slice(anchor.start, anchor.end) !== anchor.expected
  ) {
    a.state = after.includes(a.expected) ? 'needs-reanchor' : 'unresolved';
    a.status = 'Needs Review';
    return a;
  }
  let prefix = 0,
    suffix = 0;
  while (prefix < Math.min(before.length, after.length) && before[prefix] === after[prefix])
    prefix++;
  while (
    suffix < Math.min(before.length, after.length) - prefix &&
    before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
  )
    suffix++;
  const delta = after.length - before.length;
  if (anchor.end <= prefix) {
    a.start = anchor.start;
    a.end = anchor.end;
  } else if (anchor.start >= before.length - suffix) {
    a.start += delta;
    a.end += delta;
  } else {
    a.state = after.includes(a.expected) ? 'needs-reanchor' : 'unresolved';
  }
  if (
    a.state === 'valid' &&
    (after.slice(a.start, a.end) !== a.expected ||
      (before.split(a.expected).length !== after.split(a.expected).length &&
        Math.max(before.split(a.expected).length, after.split(a.expected).length) > 2))
  )
    a.state = 'needs-reanchor';
  if (a.state !== 'valid') a.status = 'Needs Review';
  return a;
}
export function editText(d: Draft, b: Block, text: string, revision: number) {
  if (b.text === text) return;
  const old = b.text;
  b.anchors = b.anchors.map((a) => remap(a, old, text, b.textRevision, revision));
  b.flags = [...new Set([...b.flags, ...meaning(old, text, d.terms, b.anchors)])];
  b.text = text;
  b.textRevision = revision;
  if (b.status !== 'Draft' || b.flags.length || b.anchors.some((a) => a.state !== 'valid'))
    b.status = 'Needs Review';
  for (const cue of b.cues) if (cue.status === 'Approved') cue.status = 'Needs Review';
}
export function reattach(b: Block, a: Anchor, start: number, end: number) {
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end > b.text.length ||
    start >= end
  )
    throw Error('Select the exact words to attach.');
  Object.assign(a, {
    start,
    end,
    expected: b.text.slice(start, end),
    textRevision: b.textRevision,
    state: 'valid',
    status: 'Needs Review',
  });
  b.status = 'Needs Review';
}
export function warnings(b: Block, d: Draft, sources: Source[]) {
  const result = [...b.flags];
  if (!b.text.trim() && ['Narration', 'Dialogue'].includes(b.type))
    result.push('Empty spoken block');
  if (wordCount(b.text) > 150) result.push('Long spoken passage');
  if (b.text.trim() && blocks(d).some((x) => x.id !== b.id && x.text.trim() === b.text.trim()))
    result.push('Repeated passage');
  for (const r of b.links) {
    const state = fresh(r, sources);
    if (state !== 'Current') result.push(state + ' reference · ' + r.target);
  }
  for (const a of b.anchors) {
    if (
      a.state !== 'valid' ||
      a.textRevision !== b.textRevision ||
      b.text.slice(a.start, a.end) !== a.expected
    )
      result.push('Review anchor · ' + a.expected);
    if ((a.link && !b.links.some((l) => l.id === a.link)) || (a.kind === 'claim' && !a.link))
      result.push('Missing claim reference');
    if (a.kind === 'quote') {
      const target = b.links.find((l) => l.id === a.link);
      const source = sources.find((s) => s.id === target?.target);
      if (!source?.excerpt.includes(a.expected)) result.push('Check quotation against source');
    }
  }
  for (const term of d.terms.filter((t) => t.protected)) {
    if (b.text.toLowerCase().includes(term.text.toLowerCase()) && !b.text.includes(term.text))
      result.push('Check spelling · ' + term.text);
  }
  return [...new Set(result)];
}
export function validate(d: Draft, sources: Source[], history: Snapshot[] = []) {
  const issues: string[] = [],
    ids = new Set<string>();
  const add = (id: string) => {
    if (!id || ids.has(id)) issues.push('Duplicate or empty ID · ' + id);
    ids.add(id);
  };
  for (const section of d.sections) {
    add(section.id);
    for (const b of section.blocks) {
      add(b.id);
      b.links.forEach((l) => {
        add(l.id);
        const source = sources.find((s) => s.id === l.target);
        if (source && !owners.includes(source.module)) issues.push('Unsupported reference owner');
      });
      b.anchors.forEach((a) => add(a.id));
      b.cues.forEach((c) => {
        add(c.id);
        if (c.blockId !== b.id) issues.push('Orphaned cue · ' + c.id);
      });
    }
  }
  const visited = new Set<string>();
  let parent = d.parent;
  while (parent) {
    const s = history.find((s) => s.id === parent);
    if (!s || visited.has(parent) || s.draft.documentId !== d.documentId) {
      issues.push('Invalid revision ancestry');
      break;
    }
    visited.add(parent);
    parent = s.parent;
  }
  return issues;
}
