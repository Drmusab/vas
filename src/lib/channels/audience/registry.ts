import { canonical, utc } from '../publishing/contract.ts';
import {
  audit,
  hour,
  stamp,
  category,
  type Category,
  type Community,
  type Editorial,
  type Interaction,
  type Observation,
  type Scope,
  type Target,
} from './domain.ts';

export const identity = (i: Observation) =>
  canonical([
    i.workspaceId,
    i.platformId,
    i.destinationChannelRef,
    i.objectNamespace,
    i.externalInteractionId,
  ]);
export const threadKey = (i: Observation) =>
  canonical([i.workspaceId, i.platformId, i.destinationChannelRef, i.visibility, i.conversation]);
export const recommended = (kind: Category): Target => {
  switch (kind) {
    case 'Accessibility':
      return 'Studio Hub';
    case 'Topic request':
      return 'Idea Lab';
    case 'Example request':
    case 'Question':
      return 'Story Intelligence';
    case 'Possible spam':
    case 'Privacy':
      return 'Channels → Operations';
    default:
      return 'Research Lab';
  }
};
function editorial(i: Interaction): Editorial {
  return {
    draft: {
      body: '',
      locale: 'en',
      mode: i.visibility === 'Private' ? 'Private' : 'Manual',
      recipient: i.actor,
      evidence: null,
      notes: '',
      classification: null,
      target: recommended(i.category),
      counter: null,
      reason: '',
      disposition: 'Retain',
      broad: false,
    },
    revision: 1,
    saved: 0,
    undo: [],
    redo: [],
    history: [],
    reviews: [],
    authorization: null,
    owner: 'Community editor',
    watch: false,
    alternative: null,
    moderation: null,
    occurrence: 'Response',
  };
}
export const available = (c: Community, i: Interaction) =>
  i.workspaceId === c.workspaceId &&
  i.availability === 'Available' &&
  utc(c.now) < utc(i.retainUntil);
export function thread(c: Community, i: Interaction) {
  const members = [
    ...new Map(
      c.records.filter((x) => threadKey(x) === threadKey(i)).map((x) => [x.key, x]),
    ).values(),
  ].sort((a, b) => utc(a.observed) - utc(b.observed) || a.id.localeCompare(b.id));
  const byId = new Map(members.map((x) => [x.id, x]));
  const gaps = new Set<string>();
  if (!byId.has(i.id)) gaps.add('Outside scope');
  for (const x of members) {
    if (x.partial) gaps.add('Partial pagination');
    if (!available(c, x)) gaps.add('Content unavailable');
    let node = x;
    const path = new Set([node.id]);
    if (!node.parent && node.kind === 'Reply') gaps.add('Orphan reply');
    while (node.parent) {
      const parent = byId.get(node.parent);
      if (!parent) {
        gaps.add('Missing parent');
        break;
      }
      if (path.has(parent.id)) {
        gaps.add('Parent cycle');
        break;
      }
      path.add(parent.id);
      node = parent;
    }
  }
  const attempts = c.attempts.filter((a) => byId.has(a.interaction));
  const receipts = c.receipts.filter((r) => attempts.some((a) => a.id === r.attempt));
  const snapshot = canonical([
    threadKey(i),
    members.map(stamp),
    receipts.map((r) => r.id),
    [...gaps],
  ]);
  return {
    members,
    gaps: [...gaps],
    snapshot,
    receipts,
    outgoing: members.filter((x) => x.outgoing),
  };
}
function invalidate(scope: Scope, c: Community, i: Interaction) {
  const affected: string[] = [];
  for (const p of c.packets) {
    if (
      p.stage === 'Invalidated' ||
      (p.counter !== i.id &&
        !c.records.some((x) => x.id === p.interaction && threadKey(x) === threadKey(i)))
    )
      continue;
    p.stage = 'Invalidated';
    p.revision++;
    p.observation = '';
    p.interpretation = '';
    p.resolution = null;
    p.privacy = 'Withdrawn';
    affected.push(p.id);
  }
  scope.d.handoffPreviews = scope.d.handoffPreviews.filter(
    (h) => h.workspaceId !== c.workspaceId || !affected.includes(h.sourceEntityRef),
  );
  return affected;
}
// Leave an opaque native tombstone so late imports cannot resurrect purged bodies.
export function purge(
  scope: Scope,
  c: Community,
  i: Interaction,
  reason: 'Removed' | 'Restricted' | 'Expired',
) {
  if (scope.ws !== c.workspaceId || !c.records.includes(i) || i.workspaceId !== scope.ws) return;
  const affected = invalidate(scope, c, i);
  for (const x of c.records.filter((x) => threadKey(i) === threadKey(x))) {
    if (['Expired', 'Removed', 'Restricted'].includes(x.availability) && !x.actor) continue;
    if (x.objectNamespace === 'redacted') {
      scope.d.audienceInteractions = scope.d.audienceInteractions.filter(
        (y) => y.id !== x.id || y.workspaceId !== scope.ws,
      );
      scope.d.handoffPreviews = scope.d.handoffPreviews.filter(
        (y) => y.sourceEntityRef !== x.id || y.workspaceId !== scope.ws,
      );
      scope.dropLegacyHistory?.(x.id);
    }
    x.availability = reason;
    x.actor = '';
    x.body = '';
    x.prior = [];
    x.revision++;
    delete c.edits[x.id];
    c.purgeLog.unshift({ id: x.id, at: c.now, reason, affected });
  }
  audit(c, i.id, reason + ' · thread and draft history cleared');
}
export function advance(scope: Scope, c: Community, hours: number) {
  if (scope.ws !== c.workspaceId || !Number.isFinite(hours) || hours < 0) return;
  c.now = new Date(utc(c.now) + hours * hour).toISOString();
  for (const i of c.records)
    if (utc(c.now) >= utc(i.retainUntil) && i.actor) purge(scope, c, i, 'Expired');
}
export function ingest(scope: Scope, c: Community, o: Observation) {
  const dest = scope.d.destinations.find(
    (x) =>
      x.id === o.destinationChannelRef &&
      x.platformRef === o.platformId &&
      x.workspaceAccessRefs.includes(scope.ws),
  );
  if (
    !dest ||
    scope.ws !== c.workspaceId ||
    o.workspaceId !== scope.ws ||
    !o.objectNamespace.trim() ||
    !o.externalInteractionId.trim() ||
    !o.conversation.trim() ||
    !o.actor.trim() ||
    !/^(INT|CMT|REP)-[\w-]+$/.test(o.id) ||
    !(utc(o.observed) <= utc(c.now)) ||
    (o.created !== null && !(utc(o.created) <= utc(o.observed))) ||
    (o.kind === 'DM' && o.visibility !== 'Private')
  )
    return 'Rejected';
  const key = identity(o),
    prev = c.records.find((x) => x.key === key);
  const availability =
    o.availability === 'Available' && !o.body.trim() ? 'Missing' : o.availability;
  if (prev) {
    if (
      !prev.actor ||
      prev.visibility !== o.visibility ||
      prev.conversation !== o.conversation ||
      prev.actor !== o.actor ||
      prev.created !== o.created ||
      prev.kind !== o.kind ||
      prev.parent !== o.parent ||
      prev.outgoing !== o.outgoing
    )
      return 'Rejected';
    if (utc(o.observed) < utc(prev.observed)) return 'Older';
    if (
      availability === prev.availability &&
      o.body === prev.body &&
      o.partial === prev.partial &&
      o.publicationRef === prev.publicationRef &&
      o.externalPublicationId === prev.externalPublicationId &&
      o.expectedRevision === prev.expectedRevision
    ) {
      c.duplicates++;
      return 'Duplicate';
    }
    if (utc(o.observed) === utc(prev.observed)) return 'Conflicting observation';
    if (availability !== 'Available') {
      purge(scope, c, prev, availability === 'Missing' ? 'Restricted' : availability);
      return 'Withdrawn';
    }
    prev.prior.push({ revision: prev.revision, body: prev.body, observed: prev.observed });
    Object.assign(prev, {
      body: o.body,
      observed: o.observed,
      partial: o.partial,
      revision: prev.revision + 1,
      availability,
      publicationRef: o.publicationRef,
      externalPublicationId: o.externalPublicationId,
      expectedRevision: o.expectedRevision,
    });
    if (!c.edits[prev.id]) c.edits[prev.id] = editorial(prev);
    invalidate(scope, c, prev);
    audit(c, prev.id, 'Native revision updated');
    return 'Updated';
  }
  if (c.records.some((x) => x.id === o.id || (threadKey(o) === threadKey(x) && !x.actor)))
    return 'Rejected';
  const i: Interaction = {
    ...o,
    key,
    availability,
    revision: 1,
    prior: [],
    retainUntil: new Date(
      utc(o.observed) + (o.visibility === 'Private' ? 24 : 168) * hour,
    ).toISOString(),
  };
  if (availability !== 'Available') {
    i.body = '';
    if (availability !== 'Missing') i.actor = '';
  }
  c.records.push(i);
  if (utc(c.now) >= utc(i.retainUntil)) {
    purge(scope, c, c.records[c.records.length - 1], 'Expired');
    return 'Expired';
  }
  if (availability === 'Available' && !i.outgoing) c.edits[i.id] = editorial(i);
  invalidate(scope, c, i);
  return 'Imported';
}

export function attention(c: Community, i: Interaction) {
  const e = c.edits[i.id],
    kind = category(c, i),
    t = thread(c, i);
  const answered = t.outgoing.length > 0 || t.receipts.some((r) => r.outcome === 'Confirmed');
  const unknown = t.receipts.some(
    (r) =>
      r.outcome === 'Unknown' &&
      !t.receipts.some((s) => s.attempt === r.attempt && s.outcome !== 'Unknown'),
  );
  const needs =
    available(c, i) &&
    !answered &&
    ['Question', 'Source request', 'Example request', 'Correction report'].includes(kind);
  const watch = !!e?.watch || answered || kind === 'Disagreement';
  const review =
    unknown ||
    !!t.gaps.length ||
    i.visibility === 'Private' ||
    ['Possible spam', 'Privacy', 'Correction report', 'Unclear', 'Accessibility'].includes(kind) ||
    e?.moderation?.state === 'Proposed' ||
    (!!e?.reviews.length && !answered);
  const route =
    available(c, i) &&
    i.category !== 'Possible spam' &&
    i.category !== 'Privacy' &&
    kind !== 'Possible spam' &&
    kind !== 'Privacy';
  const high =
    unknown ||
    kind === 'Correction report' ||
    kind === 'Privacy' ||
    kind === 'Possible spam' ||
    (needs && i.publicationRef !== null);
  const state = unknown
    ? 'Reconcile'
    : !available(c, i)
      ? i.availability
      : answered
        ? 'Answered'
        : review
          ? 'Review'
          : needs
            ? 'Needs Reply'
            : watch
              ? 'Watch'
              : 'Route';
  return {
    state,
    priority: high ? 'High' : watch ? 'Low' : 'Medium',
    review,
    needs,
    watch,
    route,
    answered,
    unknown,
    reason: unknown ? 'Uncertain attempt' : t.gaps.join(' · ') || kind,
    rank: unknown ? 0 : high ? 1 : watch ? 3 : 2,
  };
}
export function coverage(
  imported: number,
  expected: number | null,
  sameScope = false,
  complete = false,
) {
  if (expected === null || !sameScope) return { ratio: null, reason: 'No comparable denominator' };
  if (
    !Number.isSafeInteger(expected) ||
    !Number.isSafeInteger(imported) ||
    imported < 0 ||
    expected < imported ||
    expected < 0
  )
    return { ratio: null, reason: 'Conflicting counts' };
  if (expected === 0) return { ratio: null, reason: 'Empty denominator' };
  if (!complete) return { ratio: null, reason: 'Incomplete pagination' };
  return { ratio: imported / expected, reason: 'Same scope and definition' };
}
