import type { ResearchState } from '../research/models';
import type {
  ChangeProposal,
  ChangeImpact,
  EpisodeWorkflowStatus,
  SeriesEntity,
  SeriesEntityKind,
  SeriesPatch,
  SeriesProductionHandoff,
  SeriesState,
} from './models';
import { entityTables, assessEpisode, validateDependencyCandidate } from './validators.ts';
import { createSeriesFixtures } from './fixtures.ts';

const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
export function entityFor(
  state: SeriesState,
  kind: SeriesEntityKind,
  id: string,
): SeriesEntity | undefined {
  return (state[entityTables[kind]] as SeriesEntity[]).find((item) => item.id === id);
}
function owner(entity: SeriesEntity) {
  return 'seriesId' in entity ? entity.seriesId : entity.id;
}
function record(
  state: SeriesState,
  kind: SeriesEntityKind,
  before: SeriesEntity,
  after: SeriesEntity,
  summary: string,
  actor = 'local-editor',
  restoredFromRevisionId?: string,
) {
  state.revisions.push({
    id: uid(),
    seriesId: owner(before),
    targetKind: kind,
    targetId: before.id,
    previousRevision: before.revision,
    revision: after.revision,
    actor,
    at: now(),
    summary,
    approval: 'approved',
    before: structuredClone(before),
    after: structuredClone(after),
    affectedEpisodeIds: previewChangeImpact(state, kind, before.id).episodeIds,
    ...(restoredFromRevisionId ? { restoredFromRevisionId } : {}),
  });
}
function log(
  state: SeriesState,
  seriesId: string,
  type: SeriesState['events'][number]['type'],
  entityId: string,
  message: string,
) {
  state.events.push({
    id: uid(),
    seriesId,
    type,
    entityId,
    message,
    sequence: Math.max(0, ...state.events.map((e) => e.sequence)) + 1,
    at: now(),
    simulated: true,
  });
}
export function previewChangeImpact(
  state: SeriesState,
  kind: SeriesEntityKind,
  id: string,
): ChangeImpact {
  const target = entityFor(state, kind, id);
  if (!target) throw new Error('Change target not found.');
  const seriesId = owner(target),
    episodes = new Set<string>(),
    threads = new Set<string>(),
    canon = new Set<string>(),
    refs = new Set<string>();
  if (kind === 'episode') episodes.add(id);
  else if (kind === 'canon') {
    canon.add(id);
    for (const e of state.episodes)
      if (
        e.seriesId === seriesId &&
        (e.canonEntryIds.includes(id) ||
          state.canon.find((c) => c.id === id)?.episodeIds.includes(e.id))
      )
        episodes.add(e.id);
  } else if (kind === 'beat' || kind === 'episode-beat') {
    if ('episodeId' in target) episodes.add(target.episodeId);
    if ('threadId' in target) threads.add(target.threadId);
  } else if (kind === 'thread') {
    threads.add(id);
    for (const beat of state.arcBeats.filter((b) => b.threadId === id))
      episodes.add(beat.episodeId);
  } else if (kind === 'dependency' && 'fromEpisodeId' in target) {
    episodes.add(target.fromEpisodeId);
    episodes.add(target.toEpisodeId);
  } else if (kind === 'setup' && 'setupBeatId' in target) {
    threads.add(target.threadId);
    for (const b of state.arcBeats.filter(
      (b) => b.id === target.setupBeatId || b.id === target.payoffBeatId,
    ))
      episodes.add(b.episodeId);
  } else
    for (const e of state.episodes)
      if (e.seriesId === seriesId && (kind !== 'season' || e.seasonId === id)) episodes.add(e.id);
  // Follow active directed relationships transitively; cycles in soft links remain bounded.
  let changed = true;
  while (changed) {
    changed = false;
    for (const d of state.dependencies.filter((d) => d.status === 'approved'))
      if (episodes.has(d.fromEpisodeId) && !episodes.has(d.toEpisodeId)) {
        episodes.add(d.toEpisodeId);
        changed = true;
      }
  }
  for (const e of state.episodes.filter((e) => episodes.has(e.id))) {
    e.canonEntryIds.forEach((v) => canon.add(v));
    e.narrativeThreadIds.forEach((v) => threads.add(v));
    e.researchReferenceIds.forEach((v) => refs.add(v));
  }
  for (const b of state.arcBeats.filter((b) => episodes.has(b.episodeId))) {
    threads.add(b.threadId);
    b.researchReferenceIds.forEach((v) => refs.add(v));
  }
  for (const c of state.canon.filter((c) => canon.has(c.id)))
    c.researchReferenceIds.forEach((v) => refs.add(v));
  return {
    id: uid(),
    seriesId,
    targetKind: kind,
    targetId: id,
    episodeIds: [...episodes],
    threadIds: [...threads],
    canonEntryIds: [...canon],
    researchReferenceIds: [...refs],
    lockedEpisodeIds: state.episodes
      .filter((e) => episodes.has(e.id) && e.status === 'locked')
      .map((e) => e.id),
    actions: [
      'Review the affected episodes and linked narrative threads.',
      'Recheck current Research versions and explicit readiness gates.',
      'Preserve locked content and downstream artifacts; flag them for editorial review.',
    ],
    approvalState: 'pending',
    simulated: true,
  };
}
function lockedTarget(state: SeriesState, kind: SeriesEntityKind, target: SeriesEntity) {
  if (kind === 'episode') return 'status' in target && target.status === 'locked';
  return (
    (kind === 'beat' || kind === 'episode-beat') &&
    'episodeId' in target &&
    state.episodes.some((e) => e.id === target.episodeId && e.status === 'locked')
  );
}
const immutableFields = new Set([
  'id',
  'seriesId',
  'seasonId',
  'workspaceId',
  'revision',
  'order',
  'audienceId',
  'promiseId',
]);
function validatePatch(
  state: SeriesState,
  kind: SeriesEntityKind,
  target: SeriesEntity,
  patch: SeriesPatch,
) {
  if (lockedTarget(state, kind, target))
    throw new Error('Locked episode content requires an explicit unlock with a reason.');
  if (!Object.keys(patch).length) throw new Error('No changes were proposed.');
  for (const [key, value] of Object.entries(patch)) {
    if (
      immutableFields.has(key) ||
      !(key in target) ||
      key === '__proto__' ||
      key === 'constructor' ||
      (kind === 'episode' && key === 'status')
    )
      throw new Error(`The ${key} field cannot be edited through a proposal.`);
    const original = Reflect.get(target, key);
    if (
      Array.isArray(original)
        ? !Array.isArray(value) || !value.every((v) => typeof v === 'string')
        : original === null
          ? value !== null && typeof value !== 'string'
          : typeof value !== typeof original
    )
      throw new Error(`Invalid value for ${key}.`);
  }
  const next = { ...target, ...structuredClone(patch) };
  if (
    (kind === 'beat' || kind === 'episode-beat') &&
    'episodeId' in next &&
    state.episodes.some((e) => e.id === next.episodeId && e.status === 'locked')
  )
    throw new Error('Unlock the destination episode before moving narrative content into it.');
  if ('title' in next && !next.title.trim()) throw new Error('A title is required.');
  const trial = structuredClone(state),
    table = trial[entityTables[kind]] as SeriesEntity[];
  table[table.findIndex((x) => x.id === target.id)] = next as SeriesEntity;
  if (!validEntities(trial))
    throw new Error('The change contains an invalid state or cross-series reference.');
  if (kind === 'dependency') {
    const edge = trial.dependencies.find((d) => d.id === target.id)!;
    if (edge.status === 'approved') {
      const errors = validateDependencyCandidate(trial, edge);
      if (errors.length) throw new Error(errors.join(' '));
    }
  }
  if (kind === 'setup') {
    const link = trial.setups.find((s) => s.id === target.id)!;
    const start = trial.arcBeats.find((b) => b.id === link.setupBeatId),
      end = trial.arcBeats.find((b) => b.id === link.payoffBeatId);
    if (
      !start ||
      start.type !== 'setup' ||
      start.threadId !== link.threadId ||
      (end && (end.threadId !== link.threadId || !['payoff', 'resolution'].includes(end.type))) ||
      (link.status === 'resolved' && !end)
    )
      throw new Error('Setup and payoff must be actual compatible beats in the same thread.');
    if (link.nonlinearReviewed && link.reviewRationale.trim().length < 12)
      throw new Error('A reviewed nonlinear exception requires an explicit rationale.');
  }
}
export function makeProposal(
  state: SeriesState,
  kind: SeriesEntityKind,
  id: string,
  changes: SeriesPatch,
  summary: string,
  actor = 'local-editor',
): ChangeProposal {
  const entity = entityFor(state, kind, id);
  if (!entity) throw new Error('Change target not found.');
  validatePatch(state, kind, entity, changes);
  return {
    id: uid(),
    seriesId: owner(entity),
    targetKind: kind,
    targetId: id,
    baseRevision: entity.revision,
    changes: structuredClone(changes),
    summary,
    rationale: 'Explicit local editorial proposal',
    actor,
    status: 'pending',
    impact: previewChangeImpact(state, kind, id),
    createdAt: now(),
    reviewedAt: null,
    simulated: true,
  };
}
function checkedProposal(state: SeriesState, id: string, status: ChangeProposal['status']) {
  const p = state.proposals.find((p) => p.id === id);
  if (!p || p.status !== status) throw new Error(`Proposal must be ${status}.`);
  const target = entityFor(state, p.targetKind, p.targetId);
  if (!target || target.revision !== p.baseRevision)
    throw new Error('Stale proposal: the target revision changed. Create a new proposal.');
  validatePatch(state, p.targetKind, target, p.changes);
  const currentImpact = previewChangeImpact(state, p.targetKind, p.targetId);
  for (const field of [
    'episodeIds',
    'threadIds',
    'canonEntryIds',
    'researchReferenceIds',
    'lockedEpisodeIds',
  ] as const)
    if (
      JSON.stringify([...currentImpact[field]].sort()) !==
      JSON.stringify([...p.impact[field]].sort())
    )
      throw new Error(
        'Change impact is stale. Review a new proposal against the current relationships.',
      );
  return { p, target };
}
export function approveProposal(input: SeriesState, id: string): SeriesState {
  const state = structuredClone(input),
    { p } = checkedProposal(state, id, 'pending');
  p.status = 'approved';
  p.reviewedAt = now();
  p.impact.approvalState = 'approved';
  const impact = state.impacts.find((i) => i.id === p.impact.id);
  if (impact) impact.approvalState = 'approved';
  log(state, p.seriesId, 'approved', id, p.summary);
  return state;
}
export function rejectProposal(input: SeriesState, id: string): SeriesState {
  const state = structuredClone(input),
    p = state.proposals.find((p) => p.id === id);
  if (!p || p.status !== 'pending') throw new Error('Only pending proposals can be rejected.');
  p.status = 'rejected';
  p.reviewedAt = now();
  p.impact.approvalState = 'rejected';
  const impact = state.impacts.find((i) => i.id === p.impact.id);
  if (impact) impact.approvalState = 'rejected';
  log(state, p.seriesId, 'rejected', id, p.summary);
  return state;
}
export function applyProposal(input: SeriesState, id: string): SeriesState {
  const state = structuredClone(input),
    { p, target } = checkedProposal(state, id, 'approved');
  const before = structuredClone(target);
  const after = {
    ...target,
    ...structuredClone(p.changes),
    revision: target.revision + 1,
  } as SeriesEntity;
  const table = state[entityTables[p.targetKind]] as SeriesEntity[];
  table[table.findIndex((x) => x.id === target.id)] = after;
  record(
    state,
    p.targetKind,
    before,
    after,
    p.summary,
    p.actor,
    p.rationale.startsWith('Restore revision ') ? p.rationale.slice(17) : undefined,
  );
  p.status = 'applied';
  for (const episode of state.episodes.filter(
    (e) =>
      p.impact.episodeIds.includes(e.id) && !(p.targetKind === 'episode' && e.id === p.targetId),
  )) {
    if (!episode.needsReview) {
      const old = structuredClone(episode);
      episode.needsReview = true;
      episode.revision++;
      record(
        state,
        'episode',
        old,
        episode,
        `Review required after ${p.targetKind} change`,
        p.actor,
      );
    }
  }
  log(state, p.seriesId, 'applied', p.targetId, p.summary);
  return state;
}
export function restoreAsProposal(state: SeriesState, id: string): ChangeProposal {
  const revision = state.revisions.find((r) => r.id === id);
  if (!revision) throw new Error('Historical revision not found.');
  const changes: SeriesPatch = {};
  for (const [key, value] of Object.entries(revision.before))
    if (!immutableFields.has(key) && !(revision.targetKind === 'episode' && key === 'status'))
      changes[key] = structuredClone(value);
  const proposal = makeProposal(
    state,
    revision.targetKind,
    revision.targetId,
    changes,
    `Restore content before revision ${revision.revision}`,
  );
  proposal.rationale = `Restore revision ${revision.id}`;
  return proposal;
}
export function reorderEpisodes(input: SeriesState, seasonId: string, ids: string[]): SeriesState {
  const state = structuredClone(input),
    episodes = state.episodes.filter((e) => e.seasonId === seasonId);
  if (
    ids.length !== episodes.length ||
    new Set(ids).size !== ids.length ||
    episodes.some((e) => !ids.includes(e.id))
  )
    throw new Error('Order must contain each season episode exactly once.');
  for (const episode of episodes) {
    const order = ids.indexOf(episode.id) + 1;
    if (order === episode.order) continue;
    const old = structuredClone(episode);
    episode.order = order;
    episode.revision++;
    record(
      state,
      'episode',
      old,
      episode,
      'Changed presentation order; content and stable links preserved.',
    );
  }
  const season = state.seasons.find((s) => s.id === seasonId);
  if (season)
    log(
      state,
      season.seriesId,
      'reordered',
      seasonId,
      'Episode order changed; chronology must be reviewed.',
    );
  return state;
}
const workflow: EpisodeWorkflowStatus[] = [
  'idea',
  'drafting',
  'evidence-review',
  'editorial-review',
  'ready-for-script',
  'locked',
];
export function transitionEpisode(
  input: SeriesState,
  id: string,
  status: EpisodeWorkflowStatus,
  research: ResearchState,
): SeriesState {
  const state = structuredClone(input),
    episode = state.episodes.find((e) => e.id === id);
  if (!episode) throw new Error('Episode not found.');
  if (episode.status === 'locked') throw new Error('An explicit unlock and reason are required.');
  if (workflow.indexOf(status) !== workflow.indexOf(episode.status) + 1)
    throw new Error('Advance one reviewed workflow stage at a time.');
  const readiness = assessEpisode(state, id, research);
  if (status === 'evidence-review' && readiness.planning.missing.length)
    throw new Error(`Complete the episode plan: ${readiness.planning.missing.join(', ')}.`);
  if (status === 'editorial-review' && !readiness.evidenceReady)
    throw new Error('Required evidence must be reviewed first.');
  if (['ready-for-script', 'locked'].includes(status) && !readiness.scriptEligible)
    throw new Error(readiness.blockers.join(' '));
  const before = structuredClone(episode);
  episode.status = status;
  episode.revision++;
  record(state, 'episode', before, episode, `Workflow advanced to ${status}`);
  log(state, episode.seriesId, 'workflow', id, `Advanced to ${status}`);
  return state;
}
export function unlockEpisode(input: SeriesState, id: string, reason: string): SeriesState {
  const state = structuredClone(input),
    episode = state.episodes.find((e) => e.id === id);
  if (!episode || episode.status !== 'locked')
    throw new Error('Only a locked episode can be unlocked.');
  if (reason.trim().length < 12)
    throw new Error('Give an unlock reason of at least 12 characters.');
  const before = structuredClone(episode);
  episode.status = 'editorial-review';
  episode.editorialApproval = 'pending';
  episode.needsReview = true;
  episode.revision++;
  record(state, 'episode', before, episode, `Explicit unlock: ${reason.trim()}`);
  log(state, episode.seriesId, 'unlocked', id, reason.trim());
  return state;
}
export function prepareSeriesHandoff(
  state: SeriesState,
  id: string,
  research: ResearchState,
  destination: SeriesProductionHandoff['destination'] = 'Script',
): SeriesProductionHandoff {
  const episode = state.episodes.find((e) => e.id === id);
  if (!episode) throw new Error('Episode not found.');
  const assessment = assessEpisode(state, id, research);
  const canon = state.canon.filter(
    (c) => episode.canonEntryIds.includes(c.id) && c.approval === 'approved',
  );
  return {
    id: uid(),
    seriesId: episode.seriesId,
    seasonId: episode.seasonId,
    episodeId: id,
    episodeRevision: episode.revision,
    destination,
    schemaVersion: 1,
    workspaceId: state.workspace.id,
    objective: episode.objective,
    viewerPromise: episode.viewerPromise,
    outline: [
      episode.opening,
      ...episode.topics,
      ...episode.examples,
      episode.resolution,
      episode.nextConnection,
    ].filter(Boolean),
    canonRevisions: canon.map((c) => ({ id: c.id, revision: c.revision })),
    researchReferenceIds: [...episode.researchReferenceIds],
    requiredClaimIds: [...episode.requiredClaimIds],
    narrativeBeats: state.arcBeats.filter((b) => b.episodeId === id).map((b) => b.id),
    openIssues: assessment.issues.map((i) => `${i.severity}: ${i.title}`),
    requestedAction: `Prepare a ${destination} draft using this reviewed editorial context.`,
    status: 'pending',
    createdAt: now(),
    simulated: true,
    applied: false,
  };
}
export function handoffIssues(
  state: SeriesState,
  handoff: SeriesProductionHandoff,
  research: ResearchState,
): string[] {
  const episode = state.episodes.find((e) => e.id === handoff.episodeId);
  if (
    (handoff.workspaceId ?? 'vas-workspace') !== state.workspace.id ||
    research.workspace.id !== state.workspace.id ||
    (handoff.schemaVersion !== undefined && handoff.schemaVersion !== 1)
  )
    return ['Series, research and preview must use the same workspace and supported schema.'];
  if (!episode) return ['Episode no longer exists.'];
  const issues = [...assessEpisode(state, episode.id, research).blockers];
  if (!['ready-for-script', 'locked'].includes(episode.status))
    issues.push('Episode must be ready for script or locked.');
  if (episode.revision !== handoff.episodeRevision)
    issues.push('Handoff captured an older episode revision.');
  for (const captured of handoff.canonRevisions)
    if (
      !state.canon.some(
        (c) =>
          c.id === captured.id && c.revision === captured.revision && c.approval === 'approved',
      )
    )
      issues.push('Captured canon is stale or no longer approved.');
  const currentBeats = state.arcBeats
    .filter((b) => b.episodeId === episode.id)
    .map((b) => b.id)
    .sort();
  if (JSON.stringify(currentBeats) !== JSON.stringify([...handoff.narrativeBeats].sort()))
    issues.push('Narrative beat requirements changed after this preview.');
  return [...new Set(issues)];
}

const enums: Record<string, Record<string, string[]>> = {
  series: { status: ['draft', 'in-progress', 'needs-review', 'approved'] },
  seasons: { status: ['draft', 'in-progress', 'needs-review', 'approved'] },
  promises: { status: ['draft', 'proposed', 'approved', 'deprecated'] },
  canon: {
    type: [
      'definition',
      'term',
      'concept',
      'framework',
      'example',
      'editorial-rule',
      'prohibited-framing',
      'visual-motif',
      'narrative-convention',
      'reusable-explanation',
    ],
    approval: ['draft', 'proposed', 'approved', 'deprecated'],
    normative: ['required', 'recommended', 'allowed', 'avoid', 'forbidden'],
  },
  editorialRules: {
    category: ['audience', 'format', 'evidence', 'editorial'],
    normative: ['required', 'recommended', 'allowed', 'avoid', 'forbidden'],
    approval: ['draft', 'proposed', 'approved', 'deprecated'],
  },
  visualRules: { approval: ['draft', 'proposed', 'approved', 'deprecated'] },
  episodes: {
    status: workflow,
    evidenceReview: ['pending', 'approved'],
    editorialApproval: ['pending', 'approved'],
  },
  dependencies: {
    type: ['prerequisite', 'reference', 'follow-up', 'shared-concept', 'editorial-recommendation'],
    status: ['proposed', 'approved', 'withdrawn'],
  },
  threads: { status: ['draft', 'active', 'resolved'] },
  arcBeats: {
    type: [
      'setup',
      'development',
      'turning-point',
      'callback',
      'payoff',
      'resolution',
      'open-question',
      'supporting',
    ],
    approval: ['draft', 'proposed', 'approved', 'deprecated'],
  },
  episodeBeats: {
    type: [
      'setup',
      'development',
      'turning-point',
      'callback',
      'payoff',
      'resolution',
      'open-question',
      'supporting',
    ],
  },
  setups: { status: ['open', 'resolved'], reviewStatus: ['pending', 'approved'] },
};
function validEntities(state: SeriesState): boolean {
  const series = (id: string) => state.series.some((s) => s.id === id),
    same = (table: { id: string; seriesId: string }[], id: string, ownerId: string) =>
      table.some((e) => e.id === id && e.seriesId === ownerId);
  for (const table of Object.values(entityTables))
    for (const entity of state[table] as SeriesEntity[]) {
      if (
        !Number.isInteger(entity.revision) ||
        entity.revision < 1 ||
        ('seriesId' in entity && !series(entity.seriesId))
      )
        return false;
      for (const [key, allowed] of Object.entries(enums[table] ?? {}))
        if (!allowed.includes(Reflect.get(entity, key))) return false;
    }
  for (const s of state.series)
    if (
      s.workspaceId !== state.workspace.id ||
      !state.seasons.some((e) => e.seriesId === s.id) ||
      !state.bibles.some((e) => e.seriesId === s.id) ||
      !state.promises.some((e) => e.seriesId === s.id) ||
      !state.audiences.some((e) => e.seriesId === s.id) ||
      !state.blueprints.some((e) => e.seriesId === s.id)
    )
      return false;
  for (const b of state.blueprints)
    if (
      !same(state.audiences, b.audienceId, b.seriesId) ||
      !same(state.promises, b.promiseId, b.seriesId)
    )
      return false;
  for (const e of state.episodes)
    if (
      !same(state.seasons, e.seasonId, e.seriesId) ||
      !Number.isInteger(e.order) ||
      e.order < 1 ||
      e.estimatedDurationMinutes <= 0 ||
      e.canonEntryIds.some((id) => !same(state.canon, id, e.seriesId)) ||
      e.researchReferenceIds.some((id) => !same(state.researchReferences, id, e.seriesId)) ||
      e.narrativeThreadIds.some((id) => !same(state.threads, id, e.seriesId))
    )
      return false;
  for (const s of state.seasons) {
    const orders = state.episodes.filter((e) => e.seasonId === s.id).map((e) => e.order);
    if (new Set(orders).size !== orders.length) return false;
  }
  for (const c of state.canon)
    if (
      c.episodeIds.some((id) => !same(state.episodes, id, c.seriesId)) ||
      c.linkedConceptIds.some((id) => !same(state.canon, id, c.seriesId)) ||
      c.researchReferenceIds.some((id) => !same(state.researchReferences, id, c.seriesId))
    )
      return false;
  for (const t of state.threads) if (!same(state.seasons, t.seasonId, t.seriesId)) return false;
  for (const b of state.arcBeats)
    if (
      !same(state.episodes, b.episodeId, b.seriesId) ||
      !same(state.threads, b.threadId, b.seriesId) ||
      state.episodes.find((e) => e.id === b.episodeId)?.seasonId !==
        state.threads.find((t) => t.id === b.threadId)?.seasonId ||
      b.researchReferenceIds.some((id) => !same(state.researchReferences, id, b.seriesId))
    )
      return false;
  for (const b of state.episodeBeats)
    if (
      !same(state.episodes, b.episodeId, b.seriesId) ||
      b.researchReferenceIds.some((id) => !same(state.researchReferences, id, b.seriesId))
    )
      return false;
  for (const d of state.dependencies)
    if (
      !same(state.episodes, d.fromEpisodeId, d.seriesId) ||
      !same(state.episodes, d.toEpisodeId, d.seriesId) ||
      !same(state.seasons, d.seasonId, d.seriesId) ||
      state.episodes.find((e) => e.id === d.toEpisodeId)?.seasonId !== d.seasonId
    )
      return false;
  for (const link of state.setups)
    if (
      !same(state.seasons, link.seasonId, link.seriesId) ||
      !same(state.threads, link.threadId, link.seriesId) ||
      !same(state.arcBeats, link.setupBeatId, link.seriesId) ||
      (link.payoffBeatId && !same(state.arcBeats, link.payoffBeatId, link.seriesId))
    )
      return false;
  for (const ref of state.researchReferences)
    if (
      !series(ref.seriesId) ||
      (ref.episodeId && !same(state.episodes, ref.episodeId, ref.seriesId)) ||
      (ref.canonEntryId && !same(state.canon, ref.canonEntryId, ref.seriesId)) ||
      (ref.arcBeatId && !same(state.arcBeats, ref.arcBeatId, ref.seriesId)) ||
      !['pending', 'reviewed'].includes(ref.reviewState)
    )
      return false;
  return true;
}
function shape(value: unknown, template: unknown): boolean {
  if (template === null) return value === null || typeof value === 'string';
  if (Array.isArray(template))
    return (
      Array.isArray(value) &&
      (template.length
        ? value.every((v) => shape(v, template[0]))
        : value.every((v) => typeof v === 'string'))
    );
  if (typeof template === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    return Object.entries(template).every(([key, v]) => shape(Reflect.get(value, key), v));
  }
  return typeof value === typeof template && (typeof value !== 'number' || Number.isFinite(value));
}
export function isStoredSeriesState(value: unknown): value is SeriesState {
  try {
    if (!value || typeof value !== 'object' || Reflect.get(value, 'schemaVersion') !== 1)
      return false;
    const state = value as SeriesState,
      template = createSeriesFixtures();
    if (!shape(state.workspace, template.workspace)) return false;
    for (const key of Object.keys(template).filter((k) =>
      Array.isArray(Reflect.get(template, k)),
    )) {
      const rows: unknown = Reflect.get(state, key),
        examples = Reflect.get(template, key) as unknown[];
      if (!Array.isArray(rows)) return false;
      const ids = new Set<string>();
      for (const row of rows) {
        if (
          !row ||
          typeof row !== 'object' ||
          typeof Reflect.get(row, 'id') !== 'string' ||
          !Reflect.get(row, 'id') ||
          ids.has(Reflect.get(row, 'id'))
        )
          return false;
        ids.add(Reflect.get(row, 'id'));
        if (examples.length) {
          const exemplar = { ...(examples[0] as Record<string, unknown>) };
          if (key === 'researchReferences') {
            for (const field of [
              'episodeId',
              'canonEntryId',
              'arcBeatId',
              'claimId',
              'claimRevision',
              'evidenceId',
              'findingId',
              'findingRevision',
            ])
              delete exemplar[field];
            exemplar.reviewedAt = null;
          }
          if (key === 'revisions') {
            delete exemplar.before;
            delete exemplar.after;
          }
          if (key === 'proposals') {
            delete exemplar.changes;
            exemplar.reviewedAt = null;
          }
          if (key === 'agentProposals') exemplar.changeProposalId = null;
          if (key === 'agentRuns') exemplar.episodeId = null;
          if (key === 'skillAssignments') exemplar.skillId = null;
          if (key === 'setups') exemplar.payoffBeatId = null;
          if (!shape(row, exemplar)) return false;
        }
      }
    }
    if (
      !validEntities(state) ||
      state.dependencies.some(
        (d) => d.status === 'approved' && validateDependencyCandidate(state, d).length,
      )
    )
      return false;
    for (const p of state.proposals) {
      const entity = entityFor(state, p.targetKind, p.targetId);
      if (
        !entity ||
        owner(entity) !== p.seriesId ||
        !['pending', 'approved', 'rejected', 'applied'].includes(p.status) ||
        !p.changes ||
        typeof p.changes !== 'object' ||
        p.simulated !== true
      )
        return false;
      for (const [key, change] of Object.entries(p.changes)) {
        if (
          immutableFields.has(key) ||
          !(key in entity) ||
          key === '__proto__' ||
          key === 'constructor'
        )
          return false;
        if (
          Array.isArray(change)
            ? !change.every((v) => typeof v === 'string')
            : change !== null && !['string', 'number', 'boolean'].includes(typeof change)
        )
          return false;
      }
    }
    for (const r of state.revisions) {
      const example = template[entityTables[r.targetKind]]?.[0];
      if (
        !entityFor(state, r.targetKind, r.targetId) ||
        r.before.id !== r.targetId ||
        r.after.id !== r.targetId ||
        r.after.revision !== r.revision ||
        r.before.revision !== r.previousRevision ||
        !example ||
        !shape(r.before, example) ||
        !shape(r.after, example)
      )
        return false;
    }
    for (const h of state.handoffs)
      if (
        h.applied !== false ||
        h.simulated !== true ||
        !state.episodes.some(
          (e) => e.id === h.episodeId && e.seriesId === h.seriesId && e.seasonId === h.seasonId,
        ) ||
        !Array.isArray(h.canonRevisions) ||
        !Array.isArray(h.researchReferenceIds) ||
        !Array.isArray(h.openIssues) ||
        !Array.isArray(h.outline) ||
        !Array.isArray(h.narrativeBeats) ||
        !Array.isArray(h.requiredClaimIds) ||
        typeof h.objective !== 'string' ||
        typeof h.viewerPromise !== 'string' ||
        typeof h.createdAt !== 'string' ||
        typeof h.requestedAction !== 'string' ||
        !Number.isInteger(h.episodeRevision) ||
        !['pending', 'approved', 'rejected'].includes(h.status)
      )
        return false;
    return true;
  } catch {
    return false;
  }
}
