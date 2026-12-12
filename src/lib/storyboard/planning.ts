import {
  allPanels,
  clone,
  freeze,
  locate,
  sequence,
  treatment,
  uid,
  type Anchor,
  type Board,
  type Exception,
  type Panel,
  type Snapshot,
  type SourceBlock,
  type Variant,
  type Warning,
  type Review,
  type Treatment,
  type destinations,
  type triggers,
} from './models.ts';
export function timeline(b: Board) {
  let t = 0;
  return b.sequences.flatMap((seq) =>
    seq.panels.map((panel) => {
      const start = t;
      t += panel.duration;
      return { id: panel.id, seq: seq.id, start, end: t };
    }),
  );
}
export function atTime(rows: ReturnType<typeof timeline>, ms: number) {
  return rows.find((r) => ms < r.end) ?? rows.at(-1);
}
export function freshness(a: Anchor, sources: SourceBlock[]) {
  const s = sources.find((v) => v.id === a.source.id);
  return !s?.available ? 'Missing' : s.revision !== a.source.revision ? 'Stale' : 'Current';
}
export function status(p: Panel, sources: SourceBlock[]): Review {
  return p.anchors.some((a) => freshness(a, sources) !== 'Current') ? 'Stale' : p.review;
}
export function coverage(
  b: Board,
  sources: SourceBlock[],
  layer: 'Script' | 'Beat' | 'Moment' = 'Script',
) {
  const panels = allPanels(b);
  const ids =
    layer === 'Script'
      ? sources.map((s) => s.id)
      : layer === 'Beat'
        ? [...new Set([...sources.flatMap((s) => s.beats), ...panels.flatMap((p) => p.beats)])]
        : [
            ...new Set([
              ...panels.flatMap((p) => p.moments),
              ...(b.project === 'valley' ? ['KM-024'] : []),
            ]),
          ];
  return ids.map((id) => {
    const hit = panels.filter((p) =>
      layer === 'Script'
        ? p.anchors.some((a) => a.source.id === id)
        : layer === 'Beat'
          ? p.beats.includes(id)
          : p.moments.includes(id),
    );
    const stale = hit.some((p) =>
      p.anchors.some(
        (a) => (layer !== 'Script' || a.source.id === id) && freshness(a, sources) !== 'Current',
      ),
    );
    return {
      id,
      panels: hit.map((p) => p.id),
      state: stale
        ? 'Needs review'
        : hit.length
          ? hit.some((p) => !p.intent.trim() || !p.asset)
            ? 'Partially covered'
            : 'Covered'
          : layer === 'Script' && b.free.includes(id)
            ? 'Intentionally visual-free'
            : 'Needs visual planning',
    };
  });
}
function warning(
  panel: string,
  category: Warning['category'],
  message: string,
  detail: string,
): Warning {
  const key = JSON.stringify([panel, category, detail]);
  return { id: key, key, panel, category, message };
}
export function continuity(b: Board) {
  const out: Warning[] = [];
  for (const seq of b.sequences)
    for (let i = 1; i < seq.panels.length; i++) {
      const a = seq.panels[i - 1],
        p = seq.panels[i],
        left = a.continuity,
        right = p.continuity;
      const put = (msg: string, field: string, v1: string, v2: string) =>
        out.push(warning(p.id, 'Continuity', msg, a.id + '|' + field + '|' + v1 + '|' + v2));
      if (left.exit && left.exit === right.enter)
        put(
          'Subject exits and enters screen-' + right.enter.toLowerCase() + '.',
          'direction',
          left.exit,
          right.enter,
        );
      for (const field of [
        'style',
        'setting',
        'graphics',
        'geography',
        'time',
        'costume',
        'lighting',
        'subject',
        'prop',
        'position',
        'movement',
      ] as const) {
        if (
          (a.shot === p.shot || field === 'style') &&
          left[field] &&
          right[field] &&
          left[field] !== right[field]
        )
          put(
            'Check ' + field + ' change from ' + left[field] + ' to ' + right[field] + '.',
            field,
            left[field],
            right[field],
          );
      }
    }
  return out;
}
export const resolution = (b: Board, w: Warning) => b.exceptions.find((e) => e.key === w.key);
export function warningList(b: Board, sources: SourceBlock[]) {
  const out = continuity(b);
  for (const p of allPanels(b)) {
    const note = (category: Warning['category'], msg: string, id: string) =>
      out.push(warning(p.id, category, msg, id));
    for (const a of p.anchors) {
      const f = freshness(a, sources);
      if (f !== 'Current') {
        const cur = sources.find((s) => s.id === a.source.id);
        note(
          'Script',
          f + ' · ' + a.source.id + ' · ' + (cur?.change || 'Reference missing'),
          a.id + '|' + a.source.revision + '|' + (cur?.revision ?? 'missing'),
        );
      }
    }
    if (!p.anchors.length) note('Coverage', 'No script block linked', 'unlinked');
    if (!p.asset || !b.refs.find((r) => r.id === p.asset)?.available)
      note('Materials', 'Visual reference missing', 'missing-ref');
    if (!['Reference available', 'Asset ready', 'Sketch available'].includes(p.readiness))
      note('Materials', p.readiness, p.readiness);
    if (['Unknown', 'Needs review'].includes(p.truth.rights))
      note('Truth', 'Rights ' + p.truth.rights.toLowerCase(), 'rights');
    if (p.truth.evidence !== 'Reviewed' && p.anchors.some((a) => a.source.claims.length))
      note('Truth', 'Linked claim support needs editorial review', 'evidence');
    if (
      ['Reconstruction', 'Synthetic concept', 'Simulation'].includes(p.truth.representation) &&
      !p.truth.disclosure.trim()
    )
      note('Truth', 'Add an editorial disclosure', 'disclosure');
    if (p.truth.representation === 'Undeclared')
      note('Truth', 'Declare visual representation', 'undeclared');
  }
  return out;
}
export const unresolved = (b: Board, w: Warning) =>
  !['Intentional', 'Dismissed'].includes(resolution(b, w)?.state ?? '');
export function receipt(b: Board, p: Panel | undefined, from: string, to: string, reason: string) {
  if (!reason.trim()) throw Error('Enter an editorial reason.');
  b.receipts.push({
    id: uid('DR'),
    target: p?.id ?? b.id,
    revision: b.revision,
    panelRevision: p?.revision ?? b.revision,
    sourceVersions: [
      ...new Set(
        (p ? p.anchors : allPanels(b).flatMap((panel) => panel.anchors)).map(
          (a) => a.source.id + '@' + a.source.revision,
        ),
      ),
    ],
    before: from,
    after: to,
    reason: reason.trim(),
    reviewer: 'Local editor',
    at: new Date().toISOString(),
  });
}
export function touch(b: Board, p: Panel) {
  p.revision = b.revision;
  if (p.review !== 'Draft') p.review = 'Needs review';
}
export function assignReference(p: Panel, id: string) {
  if (p.asset === id) return;
  p.asset = id;
  p.truth = {
    rights: 'Unknown',
    evidence: 'Not assessed',
    sourceNote: '',
    disclosure: '',
    representation: 'Undeclared',
  };
  p.readiness = id ? 'Reference available' : 'Concept only';
}
export function review(b: Board, p: Panel, to: Review, reason: string, sources: SourceBlock[]) {
  if (to === 'Stale' || p.review === to) throw Error('Choose a different editorial state.');
  if (
    to === 'Approved' &&
    (!p.intent.trim() || p.anchors.some((a) => freshness(a, sources) !== 'Current'))
  )
    throw Error('Describe the visual intent and review stale script references first.');
  receipt(b, p, p.review, to, reason);
  p.review = to;
}
export function movePanel(b: Board, id: string, to: string, index: number) {
  const { seq, panel, index: from } = locate(b, id),
    target = sequence(b, to);
  if (!Number.isInteger(index) || index < 0 || index > target.panels.length)
    throw Error('Choose a valid position.');
  seq.panels.splice(from, 1);
  target.panels.splice(Math.min(index, target.panels.length), 0, panel);
  if (seq !== target) panel.shot = uid('SHOT');
  touch(b, panel);
}
export function copyPanel(b: Board, p: Panel, shot: string) {
  const n = clone(p);
  n.id = uid('PN');
  n.shot = shot;
  n.title += ' (copy)';
  n.review = 'Draft';
  n.revision = b.revision;
  n.anchors.forEach((a) => (a.id = uid('AN')));
  n.marks.forEach((m) => (m.id = uid('M')));
  n.variants = n.variants.map((v) => ({
    ...v,
    id: uid('ALT'),
    panelRevision: v.panelRevision === p.revision ? n.revision : v.panelRevision,
    status: 'Candidate',
  }));
  return n;
}
export function copySequence(b: Board, id: string) {
  const s = sequence(b, id),
    groups = new Map<string, string>();
  const result = {
    ...clone(s),
    id: uid('SQ'),
    title: s.title + ' (copy)',
    panels: s.panels.map((p) => {
      if (!groups.has(p.shot)) groups.set(p.shot, uid('SHOT'));
      return copyPanel(b, p, groups.get(p.shot)!);
    }),
  };
  b.sequences.splice(b.sequences.indexOf(s) + 1, 0, result);
  return result;
}
export function changeSource(
  list: SourceBlock[],
  id: string,
  why: (typeof triggers)[number],
  rev: string,
) {
  return list.map((s) => {
    if (s.id !== id) return s;
    const n = { ...clone(s), revision: rev, change: why };
    switch (why) {
      case 'Text changed':
        n.text += ' The revised line asks for a closer comparison.';
        break;
      case 'Duration changed':
        n.seconds += 8;
        break;
      case 'Claim changed':
        n.claims = [...n.claims, 'CL-' + rev];
        break;
      case 'Block moved':
        n.position += 1;
        break;
      case 'Beat changed':
        n.beats = ['B-' + rev];
        break;
      case 'Block removed':
        n.available = false;
        break;
    }
    return n;
  });
}
export function refreshAnchor(
  b: Board,
  p: Panel,
  anchorId: string,
  sources: SourceBlock[],
  reason: string,
) {
  const a = p.anchors.find((a) => a.id === anchorId);
  if (!a || freshness(a, sources) === 'Current') throw Error('Choose a changed reference.');
  const src = sources.find((s) => s.id === a.source.id);
  receipt(
    b,
    p,
    a.source.revision,
    src?.available ? src.revision : 'Detached missing block',
    reason,
  );
  if (src?.available) a.source = clone(src);
  else p.anchors = p.anchors.filter((x) => x !== a);
  if (!src?.available || ['Claim changed', 'Source stale', 'Text changed'].includes(src.change))
    p.truth.evidence = 'Needs review';
  touch(b, p);
}
export function resolveContinuity(
  b: Board,
  w: Warning,
  state: Exception['state'] | 'Reopened',
  reason: string,
) {
  if (!continuity(b).some((x) => x.key === w.key))
    throw Error('The transition changed. Inspect the current warning.');
  receipt(b, locate(b, w.panel).panel, resolution(b, w)?.state ?? 'Open', state, reason);
  b.exceptions = b.exceptions.filter((e) => e.key !== w.key);
  if (state !== 'Reopened') b.exceptions.push({ key: w.key, state, reason });
}
export function addVariant(p: Panel, name: string, custom: Partial<Treatment> = {}) {
  if (!name.trim()) throw Error('Name the alternative.');
  const v: Variant = {
    id: uid('ALT'),
    name: name.trim(),
    panelRevision: p.revision,
    treatment: { ...treatment(p), ...custom },
    status: 'Candidate',
  };
  p.variants.push(v);
  return v;
}
export function decideVariant(
  b: Board,
  p: Panel,
  id: string,
  action: Variant['status'],
  reason: string,
  sources?: SourceBlock[],
) {
  const v = p.variants.find((v) => v.id === id);
  if (!v) throw Error('Choose an alternative.');
  if (action === 'Adopted' || action === 'Approved') {
    if (p.revision !== v.panelRevision)
      throw Error('The frame changed. Create a fresh alternative before adoption.');
    if (sources && p.anchors.some((a) => freshness(a, sources) !== 'Current'))
      throw Error('Review changed script references before approving this treatment.');
  }
  receipt(b, p, v.status, action + ' · ' + v.name, reason);
  if (action === 'Preferred')
    p.variants.forEach((x) => {
      if (x.status === 'Preferred') x.status = 'Candidate';
    });
  if (action === 'Adopted') {
    const original = addVariant(p, 'Before ' + v.name);
    assignReference(p, v.treatment.asset);
    Object.assign(p, clone(v.treatment));
    touch(b, p);
    original.panelRevision = p.revision;
  }
  v.status = action;
}
export function snapshot(
  board: Board,
  sources: SourceBlock[],
  note: string,
  approved = false,
): Snapshot {
  if (!note.trim()) throw Error('Enter a snapshot name.');
  if (
    approved &&
    (!allPanels(board).length ||
      allPanels(board).some((p) => status(p, sources) !== 'Approved') ||
      board.sequences.some((s) => !s.panels.length))
  )
    throw Error('Approve each frame and complete the empty sequences first.');
  return freeze({
    id: uid('SNAP'),
    board: clone(board),
    sources: clone(sources),
    note: note.trim(),
    at: new Date().toISOString(),
    approved,
  });
}
export function validate(b: Board) {
  const ids = new Set<string>();
  function unique(id: string) {
    if (!id || ids.has(id)) throw Error('Duplicate or missing identity: ' + id);
    ids.add(id);
  }
  b.refs.forEach((r) => unique(r.id));
  for (const seq of b.sequences) {
    unique(seq.id);
    for (const p of seq.panels) {
      unique(p.id);
      if (
        !p.title.trim() ||
        !Number.isFinite(p.duration) ||
        p.duration < 250 ||
        p.duration > 3600000 ||
        !p.shot.trim()
      )
        throw Error('Enter a title, shot group and duration between 0.25 and 3,600 seconds.');
      if (p.asset && !b.refs.some((r) => r.id === p.asset))
        throw Error('Unknown visual reference.');
      p.anchors.forEach((a) => unique(a.id));
      if (new Set(p.anchors.map((a) => a.source.id)).size !== p.anchors.length)
        throw Error('A script block is already linked to this frame.');
      p.variants.forEach((v) => {
        unique(v.id);
        if (v.treatment.asset && !b.refs.some((r) => r.id === v.treatment.asset))
          throw Error('Unknown alternative reference.');
        if (
          !Number.isFinite(v.treatment.duration) ||
          v.treatment.duration < 250 ||
          v.treatment.duration > 3600000
        )
          throw Error('Set an alternative duration between 0.25 and 3,600 seconds.');
      });
      p.marks.forEach((m) => unique(m.id));
    }
  }
}
export function handoff(
  b: Board,
  ids: string[],
  destination: (typeof destinations)[number],
  sources: SourceBlock[],
) {
  if (!ids.length || new Set(ids).size !== ids.length)
    throw Error('Select at least one distinct frame.');
  ids.forEach((id) => locate(b, id));
  const selected = allPanels(b).filter((p) => ids.includes(p.id)),
    warnings = warningList(b, sources)
      .filter((w) => ids.includes(w.panel) && unresolved(b, w))
      .map((w) => ({ id: w.id, panel: w.panel, message: w.message }));
  for (const p of selected)
    if (status(p, sources) !== 'Approved')
      warnings.push({ id: 'review-' + p.id, panel: p.id, message: 'Editorial approval pending' });
  const rows = selected.map((p) => {
    const seq = locate(b, p.id).seq;
    const base = {
      panelId: p.id,
      panelRevision: p.revision,
      sequenceId: seq.id,
      title: p.title,
      modality: p.modality,
      beats: p.beats,
      keyMoments: p.moments,
      shotGroup: p.shot,
      intent: p.intent,
      anchors: p.anchors,
      truth: p.truth,
      reference: b.refs.find((r) => r.id === p.asset) ?? null,
    };
    return destination === 'Shot List'
      ? {
          ...base,
          sceneIds: seq.sceneIds,
          composition: p.composition,
          camera: p.camera,
          motion: p.motion,
          plannedMs: p.duration,
          requirement: p.need,
        }
      : destination === 'Resources'
        ? {
            ...base,
            material: p.need,
            readiness: p.readiness,
            acquisition: p.acquisition,
            rights: p.truth.rights,
          }
        : {
            ...base,
            plannedMs: p.duration,
            transition: p.transition,
            approved: status(p, sources) === 'Approved',
            voiceover: p.anchors.map((a) => [a.source.id, a.source.seconds]),
            receipts: b.receipts.filter((e) => e.target === p.id),
          };
  });
  return freeze(
    clone({
      schemaVersion: 1,
      workspace: 'VAS',
      project: b.project,
      id: uid('HAND'),
      documentId: b.id,
      storyboardRevision: b.revision,
      parentSnapshotId: b.parent,
      destination,
      panelIds: selected.map((p) => p.id),
      warnings,
      status: 'Preview only',
      readiness: warnings.length ? 'Needs review' : 'Ready for destination review',
      rows,
    }),
  );
}
export function markdown(data: ReturnType<typeof handoff>) {
  return [
    '# ' + data.destination + ' handoff preview',
    data.documentId + ' · ' + data.storyboardRevision,
    data.readiness,
    ...data.rows.flatMap((r) => [
      '## ' + r.panelId + ' · ' + r.intent,
      ...Object.entries(r)
        .filter(([k]) => !['panelId', 'intent'].includes(k))
        .map(
          ([k, v]) => '- ' + k + ' — ' + (typeof v === 'object' ? JSON.stringify(v) : String(v)),
        ),
    ]),
    '## Review warnings',
    ...data.warnings.map((w) => '- ' + w.panel + ' · ' + w.message),
  ].join('\n\n');
}
