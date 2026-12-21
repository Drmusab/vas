import type { Cluster, Idea, IdeaMutation, SkillProposal, SkillRun } from '../types/ideas';

const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');
const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const positiveRevision = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0;
const nonempty = (value: unknown): value is string =>
  typeof value === 'string' && Boolean(value.trim());
export function isStoredIdea(value: unknown): value is Idea {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    [
      'id',
      'title',
      'description',
      'cluster',
      'audience',
      'hook',
      'outcome',
      'duration',
      'notes',
    ].every((key) => typeof item[key] === 'string') &&
    strings(item.tags) &&
    ['signal', 'candidate', 'selected', 'ready'].includes(String(item.status)) &&
    ['inspiration', 'research', 'development', 'refinement', 'approval', 'ready'].includes(
      String(item.phase),
    ) &&
    ['High', 'Medium', 'Low'].includes(String(item.priority)) &&
    typeof item.image === 'number' &&
    Number.isInteger(item.image) &&
    item.image >= 0 &&
    item.image < 18 &&
    typeof item.impact === 'number' &&
    Number.isFinite(item.impact) &&
    typeof item.shots === 'number' &&
    Number.isFinite(item.shots) &&
    typeof item.saved === 'boolean'
  );
}

/** Migrate V1 records without losing user-authored fields or inventing evidence. */
export function normalizeIdeas(
  records: Idea[],
  clusters: Cluster[],
  defaults: { workspaceId?: string; projectId?: string } = {
    workspaceId: 'medical-media',
    projectId: 'ct-interpretation-ep2',
  },
): Idea[] {
  const knownClusters = new Set(clusters.map((cluster) => cluster.id));
  return records.map((idea) => {
    const memberships = strings(idea.clusterIds)
      ? [...new Set(idea.clusterIds.filter((id) => knownClusters.has(id)))]
      : [];
    const result: Idea = {
      ...idea,
      workspaceId: nonempty(idea.workspaceId) ? idea.workspaceId : (defaults.workspaceId ?? ''),
      projectId: nonempty(idea.projectId) ? idea.projectId : (defaults.projectId ?? ''),
      revision: positiveRevision(idea.revision) ? idea.revision : 1,
      sourceId: nonempty(idea.sourceId) ? idea.sourceId : undefined,
      parentIdeaId: nonempty(idea.parentIdeaId) ? idea.parentIdeaId : undefined,
      sourceRefs: strings(idea.sourceRefs)
        ? [...idea.sourceRefs]
        : nonempty(idea.sourceId)
          ? [idea.sourceId]
          : [],
      clusterIds: memberships.length
        ? memberships
        : clusters.filter((cluster) => cluster.name === idea.cluster).map((cluster) => cluster.id),
      constraints: strings(idea.constraints)
        ? [...idea.constraints]
        : ['Verify evidence and image rights before publication.'],
      editorialApproval: idea.editorialApproval === 'approved' ? 'approved' : 'pending',
      history:
        Array.isArray(idea.history) &&
        idea.history.length &&
        idea.history.every(
          (item) =>
            item &&
            positiveRevision(item.revision) &&
            typeof item.summary === 'string' &&
            typeof item.at === 'string',
        )
          ? idea.history.map((item) => ({ ...item }))
          : [
              {
                revision: 1,
                summary: 'Migrated existing local idea',
                at: new Date().toISOString(),
              },
            ],
    };
    // Legacy readiness was not approved; incomplete saved records also need review.
    if (readinessIssues(result).length) {
      if (result.status === 'ready') result.status = 'selected';
      if (result.phase === 'ready') result.phase = 'approval';
    }
    return result;
  });
}

export function isStoredCluster(value: unknown): value is Cluster {
  return (
    record(value) &&
    [
      'id',
      'name',
      'description',
      'category',
      'color',
      'icon',
      'rationale',
      'editorialOpportunity',
    ].every((key) => typeof value[key] === 'string') &&
    positiveRevision(value.revision) &&
    strings(value.memberIdeaIds) &&
    ['draft', 'reviewed'].includes(String(value.status)) &&
    typeof value.demand === 'number' &&
    Number.isFinite(value.demand) &&
    typeof value.fit === 'number' &&
    Number.isFinite(value.fit)
  );
}

export function isStoredMutation(value: unknown): value is IdeaMutation {
  return (
    record(value) &&
    ['id', 'originalIdeaId', 'title', 'proposedChange', 'audience', 'format'].every(
      (key) => typeof value[key] === 'string',
    ) &&
    positiveRevision(value.inputRevision) &&
    ['angle', 'format', 'audience', 'depth', 'style', 'series'].includes(String(value.dimension)) &&
    strings(value.constraints) &&
    strings(value.sourceRefs) &&
    ['pending', 'accepted', 'rejected'].includes(String(value.approvalStatus)) &&
    (value.savedIdeaId === undefined || typeof value.savedIdeaId === 'string') &&
    value.simulated === true
  );
}

export function isStoredRun(value: unknown): value is SkillRun {
  return (
    record(value) &&
    ['id', 'skillId', 'version', 'targetId'].every((key) => typeof value[key] === 'string') &&
    positiveRevision(value.inputRevision) &&
    ['running', 'completed', 'failed', 'cancelled'].includes(String(value.status)) &&
    typeof value.progress === 'number' &&
    Number.isFinite(value.progress) &&
    value.progress >= 0 &&
    value.progress <= 100 &&
    (value.resultId === undefined || typeof value.resultId === 'string') &&
    strings(value.errors) &&
    strings(value.warnings) &&
    value.simulated === true
  );
}

export function isStoredProposal(value: unknown): value is SkillProposal {
  if (!record(value) || !record(value.changes)) return false;
  return (
    ['id', 'runId', 'targetId', 'rationale'].every((key) => typeof value[key] === 'string') &&
    positiveRevision(value.inputRevision) &&
    strings(value.evidenceRefs) &&
    ['pending', 'accepted', 'rejected'].includes(String(value.reviewStatus)) &&
    Object.entries(value.changes).every(
      ([key, change]) =>
        ['title', 'description', 'hook', 'outcome', 'notes'].includes(key) &&
        typeof change === 'string',
    )
  );
}

export function syncClusters(clusters: Cluster[], ideas: Idea[]): Cluster[] {
  return clusters.map((cluster) => ({
    ...cluster,
    memberIdeaIds: ideas
      .filter((idea) => idea.clusterIds.includes(cluster.id))
      .map((idea) => idea.id),
  }));
}

export function readinessIssues(idea: Idea): string[] {
  return [
    !idea.description.trim() && 'Add a premise.',
    !idea.audience.trim() && 'Define the audience.',
    idea.editorialApproval !== 'approved' && 'Approve the editorial premise in the inspector.',
  ].filter((item): item is string => Boolean(item));
}

/** All edits advance revision; content changes invalidate editorial approval. */
export function reviseIdea(current: Idea, changes: Partial<Idea>, summary: string): Idea {
  const contentChanged = (['title', 'description', 'audience', 'hook', 'outcome'] as const).some(
    (key) => changes[key] !== undefined && changes[key] !== current[key],
  );
  const result = { ...current, ...changes, id: current.id, revision: current.revision + 1 };
  if (contentChanged) {
    result.editorialApproval = 'pending';
    if (current.status === 'ready' && result.status === 'ready') {
      result.status = 'selected';
      result.phase = 'refinement';
    }
  }
  if (
    changes.status &&
    changes.status !== 'ready' &&
    current.status === 'ready' &&
    result.phase === 'ready'
  )
    result.phase = 'refinement';
  if (
    changes.phase &&
    changes.phase !== 'ready' &&
    current.status === 'ready' &&
    result.status === 'ready'
  )
    result.status = 'selected';
  if (changes.phase === 'ready' && current.phase !== 'ready') result.status = 'ready';
  if ((result.status === 'ready' || result.phase === 'ready') && readinessIssues(result).length)
    throw new Error(readinessIssues(result).join(' '));
  if (result.status === 'ready') result.phase = 'ready';
  result.history = [
    ...current.history,
    { revision: result.revision, summary, at: new Date().toISOString() },
  ].slice(-100);
  return result;
}

export function acceptSkillProposal(ideas: Idea[], proposal: SkillProposal): Idea[] {
  if (proposal.reviewStatus !== 'pending')
    throw new Error('This proposal has already been reviewed.');
  const current = ideas.find((idea) => idea.id === proposal.targetId);
  if (!current || current.revision !== proposal.inputRevision)
    throw new Error('The idea changed after this proposal was created. Run the simulation again.');
  return ideas.map((idea) =>
    idea.id === current.id
      ? reviseIdea(
          current,
          {
            ...proposal.changes,
            status: current.status === 'ready' ? 'selected' : current.status,
            phase: current.phase === 'ready' ? 'refinement' : current.phase,
          },
          'Accepted simulated skill proposal',
        )
      : idea,
  );
}

export function mutationToIdea(seed: Idea, mutation: IdeaMutation, id: string): Idea {
  if (mutation.savedIdeaId) throw new Error('This variation is already saved.');
  if (mutation.approvalStatus === 'rejected')
    throw new Error('Rejected variations cannot be saved.');
  if (seed.id !== mutation.originalIdeaId || seed.revision !== mutation.inputRevision)
    throw new Error('The seed changed. Generate a fresh variation before saving.');
  return {
    ...seed,
    id,
    title: mutation.title,
    description: mutation.proposedChange,
    audience: mutation.audience,
    duration: mutation.format,
    parentIdeaId: seed.id,
    tags: [...seed.tags],
    clusterIds: [...seed.clusterIds],
    sourceRefs: [...mutation.sourceRefs],
    constraints: [...mutation.constraints],
    status: 'candidate',
    phase: 'inspiration',
    editorialApproval: 'pending',
    revision: 1,
    saved: true,
    notes: 'Created from an explicitly simulated mutation proposal.',
    history: [{ revision: 1, summary: `Derived from ${seed.id}`, at: new Date().toISOString() }],
  };
}
