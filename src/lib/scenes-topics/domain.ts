import { previewOrigin } from '../types/production.ts';
import type {
  EditorialOpportunity,
  HandoffPreview,
  Interval,
  SceneBoundaryDraft,
  SceneTopicData,
  SceneTopicLink,
  SceneTopicMatrixCell,
  OpportunityType,
} from './models.ts';
let seq = 0;
export const id = (kind: string) => `local-${kind}-${++seq}`;
export const overlapMs = (a: Interval, b: Interval) =>
  Math.max(0, Math.min(a.endMs, b.endMs) - Math.max(a.startMs, b.startMs));
export const duration = (r: Interval) => r.endMs - r.startMs;
export function validateInterval(r: Interval, limit: number) {
  if (
    !Number.isFinite(r.startMs) ||
    !Number.isFinite(r.endMs) ||
    r.startMs < 0 ||
    r.endMs <= r.startMs ||
    r.endMs > limit
  )
    throw new Error('Use a positive interval inside the source media duration.');
}
export function unionDuration(ranges: Interval[]) {
  let end = -Infinity,
    total = 0;
  for (const r of ranges.toSorted((a, b) => a.startMs - b.startMs)) {
    if (r.endMs > Math.max(end, r.startMs)) total += r.endMs - Math.max(end, r.startMs);
    end = Math.max(end, r.endMs);
  }
  return total;
}
export function coverage(intervals: Interval[], spans: Interval[]) {
  const eligible = unionDuration(intervals);
  const covered = unionDuration(
    intervals.flatMap((a) =>
      spans
        .filter((b) => overlapMs(a, b) > 0)
        .map((b) => ({
          startMs: Math.max(a.startMs, b.startMs),
          endMs: Math.min(a.endMs, b.endMs),
        })),
    ),
  );
  return eligible ? (covered / eligible) * 100 : 0;
}
export function topicStats(d: SceneTopicData, topicId: string) {
  const occurrences = d.occurrences.filter((o) => o.topicId === topicId);
  return {
    occurrences: occurrences.length,
    sceneCount: d.scenes.filter((s) => occurrences.some((o) => overlapMs(s, o) > 0)).length,
    coverageMs: unionDuration(occurrences),
  };
}
export function matrix(d: SceneTopicData): SceneTopicMatrixCell[] {
  const byTopic = new Map(
      d.topics.map((t) => [t.id, d.occurrences.filter((o) => o.topicId === t.id)]),
    ),
    links = new Map(d.links.map((l) => [`${l.sceneId}|${l.topicId}`, l]));
  return d.topics.flatMap((t) =>
    d.scenes.map((s) => {
      const occurrences = (byTopic.get(t.id) ?? []).filter((o) => overlapMs(s, o) > 0),
        link = links.get(`${s.id}|${t.id}`);
      return {
        sceneId: s.id,
        topicId: t.id,
        occurrenceIds: occurrences.map((o) => o.id),
        overlapMs: unionDuration(
          occurrences.map((o) => ({
            startMs: Math.max(s.startMs, o.startMs),
            endMs: Math.min(s.endMs, o.endMs),
          })),
        ),
        linkId: link?.id ?? null,
        strength: link?.strength ?? (occurrences.length ? 'low' : 'none'),
        reviewStatus: link?.reviewStatus ?? 'unlinked',
        needsReview: link?.needsReview ?? false,
      };
    }),
  );
}
export function validateData(d: SceneTopicData) {
  for (const rows of [
    d.scenes,
    d.shots,
    d.topics,
    d.occurrences,
    d.links,
    d.concepts,
    d.references,
    d.opportunities,
    d.recommendations,
    d.revisions,
    d.handoffs,
  ])
    if (new Set(rows.map((x) => x.id)).size !== rows.length)
      throw new Error('Duplicate canonical IDs.');
  const scenes = new Set(d.scenes.map((s) => s.id)),
    topics = new Set(d.topics.map((t) => t.id));
  for (const s of d.scenes) {
    validateInterval(s, d.asset.durationMs);
    if (s.mediaAssetId !== d.asset.id || s.workspaceId !== d.asset.workspaceId)
      throw new Error('Scene identity mismatch.');
  }
  for (const s of d.shots) {
    validateInterval(s, d.asset.durationMs);
    if (s.mediaAssetId !== d.asset.id) throw new Error('Shot media mismatch.');
  }
  for (const t of d.topics)
    if (t.workspaceId !== d.asset.workspaceId || (t.parentTopicId && !topics.has(t.parentTopicId)))
      throw new Error('Topic identity mismatch.');
  for (const o of d.occurrences) {
    validateInterval(o, d.asset.durationMs);
    if (!topics.has(o.topicId) || o.mediaAssetId !== d.asset.id)
      throw new Error('Occurrence identity mismatch.');
  }
  const pairs = new Set<string>();
  for (const l of d.links) {
    const pair = `${l.sceneId}|${l.topicId}`;
    if (
      pairs.has(pair) ||
      !scenes.has(l.sceneId) ||
      !topics.has(l.topicId) ||
      l.occurrenceIds.some(
        (id) => !d.occurrences.some((o) => o.id === id && o.topicId === l.topicId),
      )
    )
      throw new Error('Invalid scene-topic relationship.');
    pairs.add(pair);
  }
  for (const c of d.concepts)
    if (c.sceneIds.some((id) => !scenes.has(id)) || c.topicIds.some((id) => !topics.has(id)))
      throw new Error('Invalid concept relationship.');
  for (const o of d.opportunities)
    if (
      !o.sourceSceneIds.length ||
      o.sourceSceneIds.some((id) => !scenes.has(id)) ||
      o.topicIds.some((id) => !topics.has(id))
    )
      throw new Error('Invalid opportunity references.');
  return true;
}
export function draftImpact(d: SceneTopicData, draft: SceneBoundaryDraft) {
  validateInterval(draft, d.asset.durationMs);
  const s = d.scenes.find((s) => s.id === draft.sceneId);
  if (!s || s.revision !== draft.basedOnRevision)
    throw new Error('Scene revision changed. Reopen the boundary draft.');
  const affected = d.occurrences.filter((o) => overlapMs(s, o) !== overlapMs(draft, o));
  return {
    scene: s,
    occurrenceIds: affected.map((o) => o.id),
    topicIds: [...new Set(affected.map((o) => o.topicId))],
    opportunityIds: d.opportunities.filter((o) => o.sourceSceneIds.includes(s.id)).map((o) => o.id),
  };
}
export function applyBoundary(input: SceneTopicData, draft: SceneBoundaryDraft) {
  const d = structuredClone(input),
    impact = draftImpact(d, draft),
    s = impact.scene;
  if (draft.reason.trim().length < 5)
    throw new Error('Explain this local draft change (at least 5 characters).');
  if (s.startMs === draft.startMs && s.endMs === draft.endMs && s.notes === draft.notes)
    throw new Error('The draft is unchanged.');
  const before = { startMs: s.startMs, endMs: s.endMs },
    previousNotes = s.notes;
  s.startMs = draft.startMs;
  s.endMs = draft.endMs;
  s.notes = draft.notes;
  s.revision++;
  s.reviewStatus = 'proposed';
  const affectedLinkIds: string[] = [];
  for (const t of d.topics) {
    const occurrences = d.occurrences.filter((o) => o.topicId === t.id && overlapMs(o, s) > 0);
    let l = d.links.find((l) => l.sceneId === s.id && l.topicId === t.id);
    if (!l && occurrences.length) {
      l = {
        id: id('link'),
        sceneId: s.id,
        topicId: t.id,
        occurrenceIds: occurrences.map((o) => o.id),
        evidenceReferenceIds: [...new Set(occurrences.flatMap((o) => o.referenceIds))],
        reviewStatus: 'proposed',
        explanation:
          'New temporal overlap after a local boundary draft. Semantic support requires review.',
        strength: 'low',
        strengthSource: 'fixture',
        needsReview: true,
        reviewedSceneRevision: null,
      };
      d.links.push(l);
    }
    if (l && (impact.topicIds.includes(t.id) || l.reviewStatus === 'approved')) {
      l.needsReview = true;
      affectedLinkIds.push(l.id);
    }
  }
  d.opportunities
    .filter((o) => impact.opportunityIds.includes(o.id))
    .forEach((o) => (o.needsReview = true));
  d.revisions.push({
    id: id('revision'),
    sceneId: s.id,
    revision: s.revision,
    before,
    after: { startMs: s.startMs, endMs: s.endMs },
    previousNotes,
    notes: draft.notes,
    reason: draft.reason,
    affectedLinkIds,
    affectedOpportunityIds: impact.opportunityIds,
  });
  d.events.push({
    id: id('event'),
    entityId: s.id,
    action: 'Boundary draft saved',
    rationale: draft.reason,
  });
  return d;
}
export function reviewLink(
  d: SceneTopicData,
  linkId: string,
  status: SceneTopicLink['reviewStatus'],
  rationale: string,
) {
  const l = d.links.find((l) => l.id === linkId);
  if (!l || rationale.trim().length < 5)
    throw new Error('Select a relationship and explain the review decision.');
  const scene = d.scenes.find((s) => s.id === l.sceneId)!;
  const current = d.occurrences.filter((o) => o.topicId === l.topicId && overlapMs(o, scene) > 0);
  if (status === 'approved' && !current.length)
    throw new Error(
      'No occurrence overlaps the current scene. Retain this link for review or reject it.',
    );
  l.reviewStatus = status;
  l.explanation = rationale.trim();
  l.needsReview = false;
  l.reviewedSceneRevision = scene.revision;
  if (status === 'approved') {
    l.occurrenceIds = current.map((o) => o.id);
    l.evidenceReferenceIds = [
      ...new Set([...l.evidenceReferenceIds, ...current.flatMap((o) => o.referenceIds)]),
    ];
  }
  d.events.push({ id: id('event'), entityId: l.id, action: `Relationship ${status}`, rationale });
}
function currentOpportunityLinks(d: SceneTopicData, sceneIds: string[]) {
  const scenes = new Map(d.scenes.filter((s) => sceneIds.includes(s.id)).map((s) => [s.id, s]));
  return d.links.filter((l) => {
    const scene = scenes.get(l.sceneId);
    return (
      scene &&
      l.reviewStatus !== 'rejected' &&
      d.occurrences.some((o) => o.topicId === l.topicId && overlapMs(o, scene) > 0)
    );
  });
}
export function newOpportunity(
  d: SceneTopicData,
  sceneIds: string[],
  type: OpportunityType = 'explainer',
): EditorialOpportunity {
  const scenes = sceneIds.map((id) => d.scenes.find((s) => s.id === id));
  if (!scenes.length || scenes.some((s) => !s)) throw new Error('Select source scenes.');
  const actual = scenes.filter((s) => !!s),
    links = currentOpportunityLinks(d, sceneIds);
  return {
    id: id('opportunity'),
    sourceSceneIds: [...sceneIds],
    topicIds: [...new Set(links.map((l) => l.topicId))],
    type,
    rationale: `Use the selected source context to develop ${type.replaceAll('_', ' ')} content. Keep the explanation and its limitations together; inspect the references before production.`,
    status: 'draft',
    title: `${actual[0].title} — ${type.replaceAll('_', ' ')}`,
    durationMs: Math.min(
      180000,
      actual.reduce((n, s) => n + duration(s), 0),
    ),
    referenceIds: [
      ...new Set([
        ...actual.flatMap((s) => s.referenceIds),
        ...links.flatMap((l) => l.evidenceReferenceIds),
      ]),
    ],
    destination:
      type === 'research_followup' ? 'Research Lab' : type === 'clip' ? 'Key Moments' : 'Script',
    sceneRevisions: Object.fromEntries(actual.map((s) => [s.id, s.revision])),
    revision: 1,
    needsReview: false,
  };
}
export function opportunityStale(d: SceneTopicData, o: EditorialOpportunity) {
  return (
    o.needsReview ||
    o.sourceSceneIds.some(
      (id) => d.scenes.find((s) => s.id === id)?.revision !== o.sceneRevisions[id],
    )
  );
}
export function transitionOpportunity(
  d: SceneTopicData,
  oid: string,
  next: EditorialOpportunity['status'],
) {
  const o = d.opportunities.find((o) => o.id === oid);
  if (!o) throw new Error('Opportunity not found.');
  const allowed = {
    draft: ['in_review'],
    in_review: ['approved', 'rejected', 'draft'],
    approved: ['draft'],
    rejected: ['draft'],
  }[o.status];
  if (!allowed.includes(next))
    throw new Error('Move the draft into review before approving or rejecting.');
  if (next === 'approved' && opportunityStale(d, o))
    throw new Error('Source scenes changed. Return to draft and review the current context.');
  o.status = next;
  o.revision++;
  if (next === 'draft') {
    const links = currentOpportunityLinks(d, o.sourceSceneIds);
    o.topicIds = [...new Set(links.map((l) => l.topicId))];
    o.referenceIds = [
      ...new Set([...o.referenceIds, ...links.flatMap((l) => l.evidenceReferenceIds)]),
    ];
    o.sceneRevisions = Object.fromEntries(
      o.sourceSceneIds.map((id) => [id, d.scenes.find((s) => s.id === id)!.revision]),
    );
    o.needsReview = false;
  }
  d.events.push({
    id: id('event'),
    entityId: o.id,
    action: `Opportunity ${next}`,
    rationale: 'Explicit local editorial review; no downstream content changed.',
  });
}
export function makeHandoff(d: SceneTopicData, oid: string): HandoffPreview {
  const o = d.opportunities.find((o) => o.id === oid);
  if (!o || o.status !== 'approved' || opportunityStale(d, o))
    throw new Error('Approve a current opportunity before preparing a handoff.');
  return {
    id: id('handoff'),
    ...previewOrigin(d.asset, 'opportunity', o.id, o.revision),
    opportunityId: o.id,
    opportunityRevision: o.revision,
    destination: o.destination,
    mediaAssetId: d.asset.id,
    sourceRevision: d.asset.sourceRevision,
    sceneRevisions: { ...o.sceneRevisions },
    ranges: o.sourceSceneIds.map((id) => {
      const s = d.scenes.find((s) => s.id === id)!;
      return { sceneId: id, startMs: s.startMs, endMs: s.endMs };
    }),
    topicIds: [...o.topicIds],
    referenceIds: [...o.referenceIds],
    status: 'preview',
    applied: false,
  };
}
export function approveHandoff(d: SceneTopicData, hid: string) {
  const h = d.handoffs.find((h) => h.id === hid),
    o = d.opportunities.find((o) => o.id === h?.opportunityId);
  if (
    !h ||
    !o ||
    o.status !== 'approved' ||
    o.revision !== h.opportunityRevision ||
    opportunityStale(d, o) ||
    Object.entries(h.sceneRevisions).some(
      ([id, v]) => d.scenes.find((s) => s.id === id)?.revision !== v,
    )
  )
    throw new Error('This handoff is stale. Prepare a new preview after reviewing its sources.');
  h.status = 'approved';
}
export function pushHistory(history: SceneTopicData[], before: SceneTopicData) {
  return [...history.slice(-24), structuredClone(before)];
}
export function undoHistory(history: SceneTopicData[]) {
  return {
    data: history.length ? structuredClone(history.at(-1)!) : undefined,
    history: history.slice(0, -1),
  };
}
