import {
  blocks,
  clone,
  findBlock,
  newBlock,
  uid,
  type Draft,
  type Section,
  type Block,
  type Link,
  type Status,
  type Reviewed,
  type Source,
  type Proposal,
  type Intent,
  type Destination,
  destinations,
  statuses,
  type Handoff,
  type Anchor,
} from './models.ts';
import { editText, meaning, warnings } from './integrity.ts';
import { suggest } from './fixtures.ts';
export function sectionFor(d: Draft, id: string) {
  const s = d.sections.find((s) => s.blocks.some((b) => b.id === id));
  if (!s) throw Error('This block is unavailable.');
  return s;
}
export function reorder<T>(list: T[], index: number, delta: number) {
  const target = index + delta;
  if (index < 0 || target < 0 || target >= list.length)
    throw Error('This item is already at the boundary.');
  list.splice(target, 0, list.splice(index, 1)[0]);
}
export function duplicateBlock(b: Block) {
  const result = clone(b),
    ids = new Map<string, string>();
  result.id = uid('SB');
  result.status = 'Draft';
  result.links.forEach((r) => {
    const id = uid('L');
    ids.set(r.id, id);
    r.id = id;
  });
  result.anchors.forEach((a) => {
    a.id = uid('AN');
    a.link = ids.get(a.link) ?? '';
    a.status = 'Draft';
  });
  result.cues.forEach((c) => {
    c.id = uid('CUE');
    c.blockId = result.id;
    c.status = 'Draft';
  });
  return result;
}
export function duplicateSection(s: Section): Section {
  return {
    ...clone(s),
    id: uid('SEC'),
    title: s.title + ' (copy)',
    status: 'Draft',
    blocks: s.blocks.map(duplicateBlock),
  };
}
export function splitBlock(d: Draft, b: Block, at: number, rev: number) {
  if (!Number.isInteger(at) || at <= 0 || at >= b.text.length)
    throw Error('Place the cursor inside the block to split it.');
  if (/[\uD800-\uDBFF]/u.test(b.text.charAt(at - 1)) && /[\uDC00-\uDFFF]/u.test(b.text.charAt(at)))
    throw Error('Choose a position between complete characters.');
  const s = sectionFor(d, b.id),
    next = newBlock(uid('SB'), b.type, b.text.slice(at));
  next.speaker = b.speaker;
  next.speakNote = b.speakNote;
  next.textRevision = rev;
  next.flags = [...b.flags];
  next.status = 'Needs Review';
  const original = b.text;
  const carried = new Map<string, Link>();
  for (const l of b.links) {
    const duplicate = { ...l, id: uid('L') };
    carried.set(l.id, duplicate);
    next.links.push(duplicate);
  }
  const left: Anchor[] = [];
  for (const a of b.anchors) {
    const valid =
      a.state === 'valid' &&
      original.slice(a.start, a.end) === a.expected &&
      a.textRevision === b.textRevision;
    if (valid && a.start >= at)
      next.anchors.push({
        ...a,
        link: carried.get(a.link)?.id ?? '',
        start: a.start - at,
        end: a.end - at,
        textRevision: rev,
      });
    else if (valid && a.end <= at) left.push({ ...a, textRevision: rev });
    else {
      left.push({ ...a, state: 'needs-reanchor', status: 'Needs Review', textRevision: rev });
      next.anchors.push({
        ...a,
        id: uid('AN'),
        link: carried.get(a.link)?.id ?? '',
        state: 'needs-reanchor',
        status: 'Needs Review',
        textRevision: rev,
      });
    }
  }
  b.anchors = left;
  b.text = original.slice(0, at);
  b.textRevision = rev;
  b.status = 'Needs Review';
  s.status = 'Needs Review';
  s.blocks.splice(s.blocks.indexOf(b) + 1, 0, next);
  return next.id;
}
export function mergeNext(d: Draft, b: Block, rev: number) {
  const s = sectionFor(d, b.id),
    i = s.blocks.indexOf(b),
    next = s.blocks[i + 1];
  if (!next || next.type !== b.type || next.speaker !== b.speaker || next.speakNote !== b.speakNote)
    throw Error('Merge requires an adjacent block with the same type, delivery mode and speaker.');
  const separator =
      b.text && next.text && !/\s$/u.test(b.text) && !/^\s/u.test(next.text) ? ' ' : '',
    offset = b.text.length + separator.length;
  b.text += separator + next.text;
  b.textRevision = rev;
  b.pause += next.pause;
  b.links.push(...next.links);
  b.anchors.forEach((a) => (a.textRevision = rev));
  b.anchors.push(
    ...next.anchors.map((a) => ({
      ...a,
      start: a.start + offset,
      end: a.end + offset,
      textRevision: rev,
    })),
  );
  b.cues.push(...next.cues.map((c) => ({ ...c, blockId: b.id })));
  b.flags = [...new Set([...b.flags, ...next.flags])];
  b.status = 'Needs Review';
  s.status = 'Needs Review';
  s.blocks.splice(i + 1, 1);
  for (const c of d.comments) if (c.target === next.id) c.target = b.id;
}
export function review(
  d: Draft,
  target: Reviewed,
  status: Status,
  note: string,
  reviewedWarnings: string[] = [],
) {
  if (!note.trim()) throw Error('Enter a review rationale.');
  if (status === target.status) throw Error('Choose a new review state.');
  if (!statuses.includes(status)) throw Error('Choose a supported editorial decision.');
  if (status === 'Approved' && 'state' in target && target.state !== 'valid')
    throw Error('Reattach the passage before approving this anchor.');
  d.events.push({
    id: uid('EV'),
    target: target.id,
    draftId: d.id,
    revision: d.revision,
    before: target.status,
    after: status,
    rationale: note.trim(),
    reviewer: 'Local editor',
    at: new Date().toISOString(),
    ...(reviewedWarnings.length ? { warnings: [...reviewedWarnings] } : {}),
  });
  target.status = status;
}
export function proposal(d: Draft, b: Block, intent: Intent): Proposal {
  return {
    id: uid('RW'),
    draftId: d.id,
    blockId: b.id,
    textRevision: b.textRevision,
    before: b.text,
    after: suggest(b, intent),
    intention: intent,
    rationale:
      'Local sample for ' +
      intent.toLowerCase() +
      '. Compare the wording, source links and qualifications.',
    status: 'Draft',
    outcome: 'Proposed',
  };
}
export function stale(d: Draft, p: Proposal) {
  const b = blocks(d).find((b) => b.id === p.blockId);
  return d.id !== p.draftId || !b || b.textRevision !== p.textRevision || b.text !== p.before;
}
export function applyProposal(d: Draft, p: Proposal, ack: string) {
  if (stale(d, p))
    throw Error('The source passage changed. Generate a new proposal for this revision.');
  if (
    !['Proposed', 'Kept for review'].includes(p.outcome) ||
    !p.after.trim() ||
    p.after === p.before
  )
    throw Error('Enter a distinct replacement for this open proposal.');
  const b = findBlock(d, p.blockId),
    risk = meaning(p.before, p.after, d.terms, b.anchors);
  if (risk.length && !ack.trim())
    throw Error('Explain your review of the meaning warnings before accepting.');
  editText(d, b, p.after, d.revision);
  sectionFor(d, b.id).status = 'Needs Review';
  review(d, p, 'Approved', ack || 'Accepted the local wording patch.', risk);
  p.outcome = 'Accepted';
  p.appliedRevision = b.textRevision;
}
export function restoreOriginal(d: Draft, p: Proposal) {
  const b = findBlock(d, p.blockId);
  if (
    d.id !== p.draftId ||
    p.outcome !== 'Accepted' ||
    p.appliedRevision !== b.textRevision ||
    b.text !== p.after
  )
    throw Error('Later edits prevent restoring this patch directly.');
  editText(d, b, p.before, d.revision);
  p.outcome = 'Rejected';
  review(d, p, 'Rejected', 'Restored the original wording.');
}
export function linkSource(b: Block, source: Source, selection?: [number, number]) {
  const relation =
    source.module === 'Research Lab'
      ? 'supports'
      : source.module === 'Narrative Structure'
        ? 'narrative-link'
        : 'context';
  let link = b.links.find((l) => l.target === source.id);
  if (!link) {
    link = { id: uid('L'), target: source.id, revision: source.revision, relation };
    b.links.push(link);
  } else link.revision = source.revision;
  if (selection) {
    const [start, end] = selection;
    if (start < 0 || end <= start || end > b.text.length) throw Error('Choose a nonempty passage.');
    b.anchors.push({
      id: uid('AN'),
      link: link.id,
      start,
      end,
      textRevision: b.textRevision,
      expected: b.text.slice(start, end),
      kind: source.id.startsWith('CL-') ? 'claim' : 'review',
      status: 'Needs Review',
      state: 'valid',
    });
  }
  b.status = 'Needs Review';
}
export function makeHandoff(
  d: Draft,
  ids: string[],
  dest: Destination,
  sources: Source[],
): Handoff {
  if (!destinations.includes(dest) || !ids.length || new Set(ids).size !== ids.length)
    throw Error('Choose a destination and distinct script blocks.');
  ids.forEach((id) => findBlock(d, id));
  const selected = blocks(d).filter((b) => ids.includes(b.id));
  const issues = selected.flatMap((b) =>
    [
      ...(b.status === 'Approved' ? [] : ['Block requires approval']),
      ...warnings(b, d, sources),
      ...b.cues.filter((c) => c.blockId !== b.id).map((c) => 'Orphaned cue · ' + c.id),
      ...(['Rejected', 'Needs Review', 'In Review'].includes(sectionFor(d, b.id).status)
        ? ['Section review pending']
        : []),
      ...b.anchors
        .filter((a) => a.status !== 'Approved')
        .map((a) => 'Anchor requires review · ' + a.id),
      ...d.comments
        .filter((c) => (c.target === b.id || c.target === sectionFor(d, b.id).id) && !c.resolved)
        .map((c) => 'Open comment · ' + c.id),
      ...b.cues
        .filter((c) => c.destination === dest && c.status !== 'Approved')
        .map((c) => 'Cue requires approval · ' + c.id),
      ...b.cues
        .filter(
          (c) =>
            c.destination === dest &&
            c.scene &&
            !sources.some((s) => s.id === c.scene && s.available),
        )
        .map((c) => 'Review cue reference · ' + c.scene),
    ].map((msg) => b.id + ' · ' + msg),
  );
  return {
    id: uid('HAND'),
    schemaVersion: 1,
    workspace: d.workspace,
    project: d.project,
    references: selected.flatMap((b) => [
      ...(b.references ?? []),
      ...(sectionFor(d, b.id).references ?? []),
    ]),
    documentId: d.documentId,
    draftId: d.id,
    sourceRevision: d.revision,
    destination: dest,
    blockIds: selected.map((b) => b.id),
    cueIds: selected.flatMap((b) => b.cues.filter((c) => c.destination === dest).map((c) => c.id)),
    blocks: clone(
      selected.map((b) => ({ ...b, cues: b.cues.filter((c) => c.destination === dest) })),
    ),
    warnings: issues,
    readiness: issues.length ? 'Needs review' : 'Ready for production review',
    status: 'Preview · Not sent',
  };
}
export function scriptText(d: Draft, markdown: boolean) {
  return [
    markdown ? '# ' + d.title : d.title,
    ...d.sections.flatMap((s) => [
      markdown ? '## ' + s.title : s.title,
      ...s.blocks.map(
        (b) =>
          (markdown ? '**' : '') + (b.speaker || b.type) + (markdown ? '**' : '') + '\n' + b.text,
      ),
    ]),
  ].join('\n\n');
}
