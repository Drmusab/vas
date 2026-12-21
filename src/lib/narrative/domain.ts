import { previewOrigin } from '../types/production.ts';
import { resolveAnchor, sourceEditions } from './catalog.ts';
import { frameworks, roles, linkTypes } from './models.ts';
import type { ResearchState } from '../research/models.ts';
import type {
  NarrativeData,
  Beat,
  Command,
  Finding,
  Link,
  History,
  Proposal,
  Handoff,
} from './models.ts';
export const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
export const label = (value: string) => value.replaceAll('_', ' ');
export const orderedBeats = (d: NarrativeData) =>
  d.chapterOrder
    .flatMap((id) => d.chapters.find((c) => c.id === id)?.beatIds ?? [])
    .map((id) => d.beats.find((b) => b.id === id))
    .filter((b): b is Beat => !!b);
export const strict = (l: Link) => ['requires_context', 'concept_prerequisite'].includes(l.type);
export function hasCycle(links: Link[]) {
  const adjacency = new Map<string, string[]>();
  for (const l of links.filter(strict))
    adjacency.set(l.from, [...(adjacency.get(l.from) ?? []), l.to]);
  const seen = new Set<string>(),
    visiting = new Set<string>();
  const visit = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (seen.has(id)) return false;
    visiting.add(id);
    if ((adjacency.get(id) ?? []).some(visit)) return true;
    visiting.delete(id);
    seen.add(id);
    return false;
  };
  return [...adjacency.keys()].some(visit);
}
export function grounding(d: NarrativeData, b: Beat) {
  if (!b.anchorIds.length) return b.factual ? 'Source Required' : 'Editorial-Only';
  const resolved = b.anchorIds.map((id) =>
    resolveAnchor(
      d.anchors.find((a) => a.id === id),
      d,
    ),
  );
  if (
    resolved.some((r) => r.stale) ||
    b.anchorIds.some((id) => {
      const a = d.anchors.find((a) => a.id === id);
      return a?.type === 'claim' && !resolveAnchor(a, d).factualSupport;
    })
  )
    return 'Evidence Review Required';
  if (resolved.some((r) => !r.available)) return 'Partially Grounded';
  if (b.factual && !resolved.some((r) => r.factualSupport)) return 'Evidence Review Required';
  return 'Grounded';
}
export function validate(d: NarrativeData): Finding[] {
  const issues: Finding[] = clone(d.observations);
  const add = (
    id: string,
    message: string,
    beatIds: string[] = [],
    severity: Finding['severity'] = 'review',
    entityId?: string,
  ) => issues.push({ id, kind: 'mechanical', message, beatIds, severity, entityId });
  const order = orderedBeats(d).map((b) => b.id),
    ids = new Set(d.beats.map((b) => b.id));
  const chapterIds = new Set(d.chapters.map((c) => c.id));
  if (
    new Set(d.chapterOrder).size !== d.chapterOrder.length ||
    d.chapterOrder.length !== d.chapters.length ||
    d.chapterOrder.some((id) => !chapterIds.has(id))
  )
    add('chapter-order', 'Chapter order contains duplicates or missing chapters.', [], 'blocking');
  const membership = d.chapters.flatMap((c) => c.beatIds);
  if (
    new Set(membership).size !== membership.length ||
    membership.length !== d.beats.length ||
    membership.some((id) => !ids.has(id))
  )
    add('beat-order', 'Beat order contains duplicate or missing IDs.', [], 'blocking');
  if (ids.size !== d.beats.length || chapterIds.size !== d.chapters.length)
    add('duplicate-record', 'Duplicate canonical record IDs.', [], 'blocking');
  for (const c of d.chapters) {
    if (!c.beatIds.length) add(`empty-${c.id}`, `Empty chapter: ${c.title}.`, [], 'review', c.id);
    for (const id of c.beatIds)
      if (d.beats.find((b) => b.id === id)?.chapterId !== c.id)
        add(`membership-${id}`, 'Invalid chapter membership.', [id], 'blocking');
  }
  for (const b of d.beats) {
    if (
      !b.title.trim() ||
      !roles.includes(b.role) ||
      !Number.isFinite(b.durationMs) ||
      b.durationMs < 0
    )
      add(`fields-${b.id}`, 'Required beat fields are incomplete.', [b.id], 'blocking');
    if (!membership.includes(b.id) || !chapterIds.has(b.chapterId))
      add(`orphan-${b.id}`, 'Beat is not assigned to a valid chapter.', [b.id], 'blocking');
    if (b.threadIds.some((id) => !d.threads.some((t) => t.id === id)))
      add(`thread-${b.id}`, 'Thread reference is unavailable.', [b.id]);
    if (!b.anchorIds.length && b.factual)
      add(`source-${b.id}`, 'Factual beat requires a source.', [b.id]);
    const refs = b.anchorIds.map((id) => ({
      a: d.anchors.find((a) => a.id === id),
      r: resolveAnchor(
        d.anchors.find((a) => a.id === id),
        d,
      ),
    }));
    if (refs.some(({ r }) => !r.available))
      add(`missing-${b.id}`, 'Source anchor is unavailable or outside the project.', [b.id]);
    if (refs.some(({ r }) => r.stale))
      add(`stale-${b.id}`, 'Source revision changed; review captured reference.', [b.id]);
    if (
      refs.some(({ a, r }) => a?.type === 'claim' && r.available && !r.factualSupport) ||
      (b.factual && refs.length > 0 && !refs.some(({ r }) => r.factualSupport))
    )
      add(
        `evidence-${b.id}`,
        'Factual support needs review; source existence is not verification.',
        [b.id],
      );
    for (const { a } of refs) {
      if (!a || (a.startMs === undefined && a.endMs === undefined)) continue;
      const asset = sourceEditions.find((s) => s.asset.id === a.mediaAssetId)?.asset;
      if (
        !asset ||
        !Number.isFinite(a.startMs) ||
        !Number.isFinite(a.endMs) ||
        a.startMs! < 0 ||
        a.endMs! <= a.startMs! ||
        a.endMs! > asset.durationMs
      )
        add(
          `interval-${b.id}-${a.id}`,
          'Invalid source interval for the referenced media.',
          [b.id],
          'blocking',
        );
    }
  }
  for (const t of d.threads)
    if (!d.beats.some((b) => b.threadIds.includes(t.id)))
      add(`unlinked-${t.id}`, `Thread has no beats: ${t.title}.`);
  for (const l of d.links) {
    if (!ids.has(l.from) || !ids.has(l.to))
      add(`broken-${l.id}`, 'Relationship endpoint is missing.', [l.from, l.to], 'blocking', l.id);
    else if (l.from === l.to)
      add(`self-${l.id}`, 'Self-dependency is invalid.', [l.from], 'blocking', l.id);
    else if (strict(l) && order.indexOf(l.from) >= order.indexOf(l.to))
      add(
        `order-${l.id}`,
        `${label(l.type)} appears after its dependent beat. ${l.explanation}`,
        [l.from, l.to],
        'review',
        l.id,
      );
  }
  if (hasCycle(d.links)) add('cycle', 'Strict prerequisite cycle detected.', [], 'blocking');
  for (const p of d.promises) {
    const setup = d.beats.find((b) => b.id === p.setupId),
      payoff = d.beats.find((b) => b.id === p.payoffId);
    if (!setup || (p.payoffId && !payoff))
      add(
        `broken-${p.id}`,
        'Promise has a missing setup or payoff.',
        [p.setupId],
        'blocking',
        p.id,
      );
    else if (!payoff && p.status !== 'intentionally_open')
      add(`open-${p.id}`, 'Promise has no planned payoff.', [p.setupId], 'review', p.id);
    if (setup && setup.revision !== p.setupRevision)
      add(
        `changed-${p.id}`,
        'Promise source beat changed; reconfirm the premise.',
        [setup.id],
        'review',
        p.id,
      );
    if (
      payoff &&
      setup &&
      order.indexOf(payoff.id) <= order.indexOf(setup.id) &&
      !p.exception.trim()
    )
      add(
        `reverse-${p.id}`,
        'Payoff precedes setup; document a nonlinear review exception.',
        [setup.id, payoff.id],
        'review',
        p.id,
      );
    if (p.status === 'intentionally_open' && !p.notes.trim())
      add(
        `intent-${p.id}`,
        'An intentionally open promise needs a review note.',
        [p.setupId],
        'review',
        p.id,
      );
    if (payoff?.factual && grounding(d, payoff) !== 'Grounded')
      add(
        `payoff-evidence-${p.id}`,
        'Payoff rests on an unsupported factual premise.',
        [payoff.id],
        'review',
        p.id,
      );
    if (setup?.factual && grounding(d, setup) !== 'Grounded')
      add(`premise-${p.id}`, 'Promise premise needs evidence review.', [setup.id], 'review', p.id);
  }
  return issues;
}
export function readiness(d: NarrativeData, findings = validate(d)) {
  const checks = [
    {
      name: 'Required fields and chapter membership',
      pass: !findings.some((f) => f.severity === 'blocking') && d.beats.length > 0,
    },
    {
      name: 'Prerequisites and promises reviewed',
      pass: !findings.some((f) =>
        /order-|cycle|open-|reverse-|broken-|changed-|intent-/.test(f.id),
      ),
    },
    {
      name: 'Source and evidence gaps cleared',
      pass: d.beats.every((b) => ['Grounded', 'Editorial-Only'].includes(grounding(d, b))),
    },
    {
      name: 'Editorial approval complete',
      pass: d.review === 'approved' && d.beats.every((b) => b.review === 'approved'),
    },
  ];
  return { checks, complete: checks.filter((c) => c.pass).length, total: checks.length };
}
export function graphEdges(d: NarrativeData, filter = 'all') {
  const ids = new Set(d.beats.map((b) => b.id));
  return d.links.filter(
    (l) => ids.has(l.from) && ids.has(l.to) && (filter === 'all' || l.type === filter),
  );
}
export function progression(d: NarrativeData) {
  const findings = validate(d);
  return orderedBeats(d).map((b) => ({
    id: b.id,
    title: b.title,
    tension: b.tension,
    clarity: Math.max(0, b.clarity - findings.filter((f) => f.beatIds.includes(b.id)).length),
    reason:
      b.annotation + ' Clarity subtracts one planning unit per linked review finding (floor zero).',
  }));
}
export function proposalStale(d: NarrativeData, p: Proposal) {
  return p.baseRevision !== d.revision;
}
function applyProposal(d: NarrativeData, p: Proposal) {
  if (p.action.type === 'move_chapter') moveChapter(d, p.action.chapterId, p.action.index);
  else {
    const b = requiredBeat(d, p.action.beatId);
    b.review = 'in_review';
    b.revision++;
    if (p.action.type === 'edit') {
      b.title = p.action.title;
      b.purpose = p.action.purpose;
    }
  }
}
export function previewProposal(data: NarrativeData, id: string) {
  const d = clone(data),
    p = d.proposals.find((p) => p.id === id);
  if (!p) throw Error('Proposal unavailable.');
  applyProposal(d, p);
  return d;
}
function requiredBeat(d: NarrativeData, id: string) {
  const b = d.beats.find((b) => b.id === id);
  if (!b) throw Error('Beat unavailable.');
  return b;
}
function moveChapter(d: NarrativeData, id: string, index: number) {
  if (!d.chapterOrder.includes(id)) throw Error('Chapter unavailable.');
  d.chapterOrder = d.chapterOrder.filter((x) => x !== id);
  d.chapterOrder.splice(Math.max(0, Math.min(index, d.chapterOrder.length)), 0, id);
}
function nextId(d: NarrativeData, prefix: string) {
  const all = [...d.beats, ...d.links, ...d.proposals, ...d.promises].map((x) => x.id);
  let n = 1;
  while (all.includes(`${d.id}-${prefix}-${n}`)) n++;
  return `${d.id}-${prefix}-${n}`;
}
export function applyCommand(data: NarrativeData, cmd: Command): NarrativeData {
  const d = clone(data);
  if (cmd.type === 'chapter') moveChapter(d, cmd.id, cmd.index);
  if (cmd.type === 'move') {
    const b = requiredBeat(d, cmd.id),
      from = d.chapters.find((c) => c.id === b.chapterId),
      to = d.chapters.find((c) => c.id === cmd.chapterId);
    if (!from || !to) throw Error('Chapter unavailable.');
    from.beatIds = from.beatIds.filter((id) => id !== b.id);
    to.beatIds.splice(Math.max(0, Math.min(cmd.index, to.beatIds.length)), 0, b.id);
    b.chapterId = to.id;
    b.revision++;
    b.review = 'draft';
  }
  if (cmd.type === 'edit') {
    if (
      !cmd.title.trim() ||
      !roles.includes(cmd.role) ||
      !Number.isFinite(cmd.durationMs) ||
      cmd.durationMs < 0 ||
      cmd.threadIds.some((id) => !d.threads.some((t) => t.id === id))
    )
      throw Error('Enter a title, valid role, duration and known threads.');
    const b = requiredBeat(d, cmd.id);
    Object.assign(b, {
      title: cmd.title.trim(),
      role: cmd.role,
      description: cmd.description,
      purpose: cmd.purpose,
      durationMs: cmd.durationMs,
      threadIds: [...new Set(cmd.threadIds)],
      factual: cmd.factual,
      review: 'draft',
      revision: b.revision + 1,
    });
  }
  if (cmd.type === 'add' || cmd.type === 'duplicate') {
    const original = cmd.type === 'duplicate' ? requiredBeat(d, cmd.id) : undefined;
    const c = d.chapters.find(
      (c) => c.id === (original?.chapterId ?? (cmd.type === 'add' ? cmd.chapterId : '')),
    );
    if (!c) throw Error('Chapter unavailable.');
    const b: Beat = original
      ? {
          ...clone(original),
          id: nextId(d, 'draft'),
          title: original.title + ' — draft copy',
          revision: 1,
          review: 'draft',
          draft: true,
        }
      : {
          id: nextId(d, 'draft'),
          chapterId: c.id,
          title: 'Untitled draft beat',
          description: '',
          purpose: '',
          role: 'transition',
          anchorIds: [],
          threadIds: [],
          durationMs: 15000,
          review: 'draft',
          revision: 1,
          factual: false,
          draft: true,
          tension: 1,
          clarity: 2,
          annotation: 'Authored draft planning values, not measured outcomes.',
        };
    d.beats.push(b);
    c.beatIds.push(b.id);
  }
  if (cmd.type === 'remove') {
    const b = requiredBeat(d, cmd.id);
    if (!b.draft || !cmd.confirmed)
      throw Error('Only a draft beat can be removed after confirmation.');
    if (
      d.links.some((l) => l.from === b.id || l.to === b.id) ||
      d.promises.some((p) => p.setupId === b.id || p.payoffId === b.id) ||
      d.proposals.some((p) => p.review === 'proposed' && p.beatIds.includes(b.id))
    )
      throw Error('Review linked relationships and proposals before removing this draft.');
    d.beats = d.beats.filter((x) => x.id !== b.id);
    d.chapters.forEach((c) => (c.beatIds = c.beatIds.filter((x) => x !== b.id)));
  }
  if (cmd.type === 'anchor') {
    const b = requiredBeat(d, cmd.id),
      a = d.anchors.find((a) => a.id === cmd.anchorId);
    if (!a || a.workspaceId !== d.workspaceId || a.projectId !== d.projectId)
      throw Error('Reference must belong to this project and workspace.');
    if (!b.anchorIds.includes(a.id)) b.anchorIds.push(a.id);
    b.revision++;
    b.review = 'in_review';
  }
  if (cmd.type === 'review') {
    const b = requiredBeat(d, cmd.id);
    b.review = cmd.review;
  }
  if (cmd.type === 'link') {
    const l = clone(cmd.link);
    if (
      !d.beats.some((b) => b.id === l.from) ||
      !d.beats.some((b) => b.id === l.to) ||
      l.from === l.to ||
      !linkTypes.includes(l.type) ||
      !l.explanation.trim()
    )
      throw Error('Choose two different beats, a type and an explanation.');
    const old = d.links.find((e) => e.id === l.id);
    if (old && !old.draft)
      throw Error('Approved relationship is read-only; create a draft connection.');
    if (!l.id) l.id = nextId(d, 'link');
    d.links = [...d.links.filter((e) => e.id !== l.id), { ...l, draft: true, review: 'draft' }];
    if (hasCycle(d.links))
      throw Error(
        'This creates a strict prerequisite cycle. Contrast and reference links are non-blocking.',
      );
  }
  if (cmd.type === 'remove_link') {
    if (!d.links.find((l) => l.id === cmd.id)?.draft)
      throw Error('Only draft connections can be removed.');
    d.links = d.links.filter((l) => l.id !== cmd.id);
  }
  if (cmd.type === 'promise') {
    const p = clone(cmd.promise),
      setup = requiredBeat(d, p.setupId);
    if (p.payoffId) requiredBeat(d, p.payoffId);
    if (
      !p.description.trim() ||
      (p.status === 'intentionally_open' && !p.notes.trim()) ||
      (p.status === 'resolved' && (!p.payoffId || !p.planned.trim()))
    )
      throw Error(
        'Provide the promise, planned resolution, and review notes for intentionally open promises.',
      );
    if (!p.id) p.id = nextId(d, 'promise');
    p.setupRevision = setup.revision;
    d.promises = [...d.promises.filter((v) => v.id !== p.id), p];
  }
  if (cmd.type === 'framework') {
    if (!(frameworks as readonly string[]).includes(cmd.value)) throw Error('Unknown framework.');
    d.framework = cmd.value;
  }
  if (cmd.type === 'proposal') {
    const p = clone(cmd.proposal);
    p.beatIds.forEach((id) => requiredBeat(d, id));
    p.id = nextId(d, 'proposal');
    p.baseRevision = d.revision + 1;
    d.proposals.push(p);
  }
  if (cmd.type === 'refresh_proposal') {
    const p = d.proposals.find((p) => p.id === cmd.id);
    if (!p || p.review !== 'proposed') throw Error('Only pending proposals can be refreshed.');
    p.baseRevision = d.revision + 1;
    p.reviewNote = 'Explicitly rebased for a fresh review.';
  }
  if (cmd.type === 'decide') {
    const p = d.proposals.find((p) => p.id === cmd.id);
    if (!p || p.review !== 'proposed') throw Error('This proposal already has a decision.');
    if (!cmd.note.trim()) throw Error('Add a review rationale.');
    if (cmd.decision === 'approved') {
      if (proposalStale(d, p))
        throw Error('Proposal is stale. Refresh and inspect the preview before approval.');
      applyProposal(d, p);
    }
    p.review = cmd.decision;
    p.reviewNote = cmd.note;
  }
  if (cmd.type === 'structure_review') {
    if (validate(d).length || d.beats.some((b) => b.review !== 'approved'))
      throw Error('Resolve findings and approve all beats before approving the structure.');
    d.review = 'approved';
  } else d.review = 'draft';
  d.revision++;
  d.revisions.push({
    id: `${d.id}-r${d.revision}`,
    number: d.revision,
    action: cmd.type === 'decide' ? `${cmd.decision} proposal: ${cmd.note}` : label(cmd.type),
    affectedIds: 'id' in cmd ? [cmd.id] : [],
  });
  return d;
}
export function commit(data: NarrativeData, history: History, cmd: Command) {
  return {
    data: applyCommand(data, cmd),
    history: { past: [...history.past.slice(-29), clone(data)], future: [] },
  };
}
export function undo(data: NarrativeData, history: History) {
  const prior = history.past.at(-1);
  return prior
    ? {
        data: clone(prior),
        history: { past: history.past.slice(0, -1), future: [clone(data), ...history.future] },
      }
    : { data, history };
}
export function redo(data: NarrativeData, history: History) {
  const next = history.future[0];
  return next
    ? {
        data: clone(next),
        history: { past: [...history.past, clone(data)], future: history.future.slice(1) },
      }
    : { data, history };
}
export function makeHandoff(d: NarrativeData, destination: Handoff['destination']): Handoff {
  return {
    destination,
    status: 'preview',
    applied: false,
    workspaceId: d.workspaceId,
    projectId: d.projectId,
    structureId: d.id,
    narrativeRevision: d.revision,
    ...previewOrigin(d, 'structure', d.id, d.revision),
    framework: d.framework,
    beatIds: orderedBeats(d).map((b) => b.id),
    chapterOrder: [...d.chapterOrder],
    sourceAnchors: clone(d.anchors.filter((a) => d.beats.some((b) => b.anchorIds.includes(a.id)))),
    warnings: validate(d),
  };
}

export interface StaleNarrativeAnchor {
  anchorId: string;
  targetId: string;
  type: 'research_source' | 'claim';
  beatIds: string[];
  kind: 'stale' | 'missing' | 'unverified';
  pinnedRevision: number;
  currentRevision: number | null;
  message: string;
}

/**
 * Pure deterministic freshness audit comparing Narrative Research anchors against the live canonical ResearchState.
 * Detects stale source snapshots, bumped claim revisions, missing records, and unverified claims.
 */
export function detectStaleNarrativeAnchors(
  data: NarrativeData,
  research: ResearchState | undefined,
): StaleNarrativeAnchor[] {
  const results: StaleNarrativeAnchor[] = [];
  for (const anchor of data.anchors) {
    if (anchor.type !== 'research_source' && anchor.type !== 'claim') continue;
    const beatIds = data.beats.filter((b) => b.anchorIds.includes(anchor.id)).map((b) => b.id);
    if (!beatIds.length) continue;
    if (
      !research ||
      research.workspace.id !== data.workspaceId ||
      anchor.workspaceId !== data.workspaceId ||
      anchor.projectId !== data.projectId
    ) {
      results.push({
        anchorId: anchor.id,
        targetId: anchor.targetId,
        type: anchor.type,
        beatIds,
        kind: 'missing',
        pinnedRevision: anchor.sourceRevision,
        currentRevision: null,
        message: `Research ${anchor.type === 'claim' ? 'claim' : 'source'} "${anchor.targetId}" could not be verified in ${data.workspaceId} / ${data.projectId}.`,
      });
      continue;
    }
    if (anchor.type === 'claim') {
      const claim = research.claims.find(
        (c) => c.id === anchor.targetId && c.projectId === data.projectId,
      );
      if (!claim) {
        results.push({
          anchorId: anchor.id,
          targetId: anchor.targetId,
          type: 'claim',
          beatIds,
          kind: 'missing',
          pinnedRevision: anchor.sourceRevision,
          currentRevision: null,
          message: `Linked Research claim "${anchor.targetId}" is missing from this project.`,
        });
      } else if (claim.revision !== anchor.sourceRevision) {
        results.push({
          anchorId: anchor.id,
          targetId: anchor.targetId,
          type: 'claim',
          beatIds,
          kind: 'stale',
          pinnedRevision: anchor.sourceRevision,
          currentRevision: claim.revision,
          message: `Stale revision: claim "${claim.id}" was pinned at r${anchor.sourceRevision}, but canonical Research is now r${claim.revision}. Review before handoff.`,
        });
      } else if (claim.status !== 'supported') {
        results.push({
          anchorId: anchor.id,
          targetId: anchor.targetId,
          type: 'claim',
          beatIds,
          kind: 'unverified',
          pinnedRevision: anchor.sourceRevision,
          currentRevision: claim.revision,
          message: `Claim "${claim.id}" is currently "${claim.status}" rather than supported.`,
        });
      }
    } else {
      const source = research.sources.find(
        (s) => s.id === anchor.targetId && s.projectId === data.projectId,
      );
      const currentSnapshot = source
        ? research.snapshots.find((snap) => snap.id === source.currentSnapshotId)
        : undefined;
      if (!source || !currentSnapshot) {
        results.push({
          anchorId: anchor.id,
          targetId: anchor.targetId,
          type: 'research_source',
          beatIds,
          kind: 'missing',
          pinnedRevision: anchor.sourceRevision,
          currentRevision: null,
          message: `Linked Research source "${anchor.targetId}" is missing from this project.`,
        });
      } else if (currentSnapshot.version !== anchor.sourceRevision) {
        results.push({
          anchorId: anchor.id,
          targetId: anchor.targetId,
          type: 'research_source',
          beatIds,
          kind: 'stale',
          pinnedRevision: anchor.sourceRevision,
          currentRevision: currentSnapshot.version,
          message: `Stale revision: source "${source.title}" was pinned at v${anchor.sourceRevision}, but canonical Research is now v${currentSnapshot.version} (${currentSnapshot.id}).`,
        });
      }
    }
  }
  return results;
}
