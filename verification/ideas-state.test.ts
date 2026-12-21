import test from 'node:test';
import { prepareResearchBrief, prepareSeriesProposal } from '../src/lib/data/ideas.handoff.ts';
import { simulateMutations } from '../src/lib/data/mutations.mock.ts';
import assert from 'node:assert/strict';
import {
  acceptSkillProposal,
  isStoredCluster,
  isStoredIdea,
  isStoredMutation,
  isStoredProposal,
  isStoredRun,
  mutationToIdea,
  normalizeIdeas,
  readinessIssues,
  reviseIdea,
  syncClusters,
} from '../src/lib/data/ideas.state.ts';
import type {
  Cluster,
  Idea,
  IdeaMutation,
  SkillProposal,
  SkillRun,
} from '../src/lib/types/ideas.ts';

function idea(changes: Partial<Idea> = {}): Idea {
  return {
    id: 'seed',
    workspaceId: 'workspace',
    projectId: 'project',
    revision: 3,
    title: 'Read a head CT',
    description: 'Explain a systematic review using verified examples.',
    status: 'selected',
    phase: 'development',
    cluster: 'Findings',
    clusterIds: ['findings'],
    priority: 'High',
    tags: ['Educational'],
    image: 0,
    impact: 95,
    saved: true,
    audience: 'Medical trainees',
    hook: 'Start with a clinical question.',
    outcome: 'Follow a review sequence.',
    duration: '8 min',
    shots: 4,
    notes: 'User-authored note',
    sourceRefs: ['reference-1'],
    constraints: ['Verify image rights'],
    editorialApproval: 'pending',
    history: [{ revision: 3, summary: 'Edited by user', at: '2026-10-30T09:00:00Z' }],
    ...changes,
  };
}

function cluster(changes: Partial<Cluster> = {}): Cluster {
  return {
    id: 'findings',
    name: 'Findings',
    description: 'Interpretation examples',
    category: 'Theme',
    color: '#5fb8da',
    icon: 'brain',
    demand: 0,
    fit: 0,
    revision: 1,
    memberIdeaIds: [],
    rationale: 'Shared teaching context',
    editorialOpportunity: 'Compare examples',
    status: 'draft',
    ...changes,
  };
}

function proposal(changes: Partial<SkillProposal> = {}): SkillProposal {
  return {
    id: 'proposal',
    runId: 'run',
    targetId: 'seed',
    inputRevision: 3,
    changes: { title: 'A clearer approach to head CT' },
    rationale: 'Make the angle explicit',
    evidenceRefs: [],
    reviewStatus: 'pending',
    ...changes,
  };
}

function mutation(changes: Partial<IdeaMutation> = {}): IdeaMutation {
  return {
    id: 'variation',
    originalIdeaId: 'seed',
    inputRevision: 3,
    dimension: 'audience',
    title: 'Head CT for beginners',
    proposedChange: 'Teach the same review sequence to first-year trainees.',
    audience: 'First-year trainees',
    format: 'Visual checklist',
    constraints: ['Keep the core topic'],
    sourceRefs: ['reference-1'],
    approvalStatus: 'pending',
    simulated: true,
    ...changes,
  };
}

test('stored idea validation rejects malformed required fields before migration', () => {
  assert.equal(isStoredIdea(idea()), true);
  for (const changes of [
    { audience: 42 },
    { notes: [] },
    { tags: ['valid', null] },
    { image: 0.5 },
    { image: 18 },
    { image: NaN },
    { impact: Infinity },
    { shots: NaN },
    { status: 'published' },
  ])
    assert.equal(isStoredIdea({ ...idea(), ...changes }), false, JSON.stringify(changes));
  assert.equal(isStoredIdea(null), false);
});

test('legacy migration keeps authored content, recovers source reference, and removes unapproved readiness', () => {
  const legacy = {
    ...idea(),
    status: 'ready',
    phase: 'ready',
    sourceId: 'legacy-reference',
  } as Record<string, unknown>;
  for (const key of [
    'workspaceId',
    'projectId',
    'revision',
    'sourceRefs',
    'clusterIds',
    'constraints',
    'editorialApproval',
    'history',
  ])
    delete legacy[key];
  assert.equal(isStoredIdea(legacy), true);
  const before = structuredClone(legacy);
  const [migrated] = normalizeIdeas([legacy as unknown as Idea], [cluster()]);
  assert.equal(migrated.title, legacy.title);
  assert.equal(migrated.notes, 'User-authored note');
  assert.equal(migrated.revision, 1);
  assert.deepEqual(migrated.sourceRefs, ['legacy-reference']);
  assert.deepEqual(migrated.clusterIds, ['findings']);
  assert.equal(migrated.status, 'selected');
  assert.equal(migrated.phase, 'approval');
  assert.equal(migrated.editorialApproval, 'pending');
  assert.deepEqual(legacy, before);
});

test('migration sanitizes malformed new fields without fabricating evidence', () => {
  const malformed = {
    ...idea(),
    workspaceId: {},
    projectId: 42,
    revision: -1,
    sourceRefs: [42],
    sourceId: 42,
    parentIdeaId: [],
    clusterIds: ['unknown'],
    constraints: 'not an array',
    history: [{ revision: -3 }],
    editorialApproval: 'automatic',
  } as unknown as Idea;
  const [migrated] = normalizeIdeas([malformed], [cluster()]);
  assert.equal(migrated.workspaceId, 'medical-media');
  assert.equal(migrated.projectId, 'ct-interpretation-ep2');
  assert.equal(migrated.revision, 1);
  assert.deepEqual(migrated.sourceRefs, []);
  assert.equal(migrated.sourceId, undefined);
  assert.equal(migrated.parentIdeaId, undefined);
  assert.deepEqual(migrated.clusterIds, ['findings']);
  assert.equal(migrated.editorialApproval, 'pending');
  assert.ok(migrated.constraints.every((value) => typeof value === 'string'));
  assert.equal(migrated.history[0].revision, 1);
});

test('migration retains multiple canonical memberships after cluster rename', () => {
  const input = idea({
    cluster: 'Old display name',
    clusterIds: ['findings', 'audience', 'findings', 'deleted'],
  });
  const [migrated] = normalizeIdeas(
    [input],
    [cluster(), cluster({ id: 'audience', name: 'Audience' })],
  );
  assert.deepEqual(migrated.clusterIds, ['findings', 'audience']);
});

test('migration cannot restore ready state with an incomplete approved premise', () => {
  const [migrated] = normalizeIdeas(
    [idea({ description: ' ', editorialApproval: 'approved', status: 'ready', phase: 'ready' })],
    [cluster()],
  );
  assert.equal(migrated.status, 'selected');
  assert.equal(migrated.phase, 'approval');
});

test('readiness requires premise, audience and explicit approval independently of ranking score', () => {
  const highRanked = idea({ impact: 100 });
  assert.match(readinessIssues(highRanked).join(' '), /Approve the editorial premise/);
  assert.throws(() => reviseIdea(highRanked, { status: 'ready' }, 'Promote'), /Approve/);
  const incomplete = idea({ description: ' ', audience: '', editorialApproval: 'approved' });
  assert.equal(readinessIssues(incomplete).length, 2);
  assert.throws(() => reviseIdea(incomplete, { phase: 'ready' }, 'Approve stage'), /premise/);
});

test('an approved low-ranked idea can become research ready without claiming evidence verification', () => {
  const approved = idea({ impact: 1, sourceRefs: [], editorialApproval: 'approved' });
  assert.deepEqual(readinessIssues(approved), []);
  const promoted = reviseIdea(approved, { status: 'ready' }, 'Prepared for research');
  assert.equal(promoted.status, 'ready');
  assert.equal(promoted.phase, 'ready');
  assert.deepEqual(promoted.sourceRefs, []);
});

test('content edits advance revision, invalidate approval, and return ready ideas to refinement', () => {
  const current = idea({ status: 'ready', phase: 'ready', editorialApproval: 'approved' });
  const before = structuredClone(current);
  const edited = reviseIdea(
    current,
    { description: 'A revised learning premise', id: 'replacement' },
    'Changed premise',
  );
  assert.equal(edited.id, current.id);
  assert.equal(edited.revision, 4);
  assert.equal(edited.editorialApproval, 'pending');
  assert.equal(edited.status, 'selected');
  assert.equal(edited.phase, 'refinement');
  assert.equal(edited.history.at(-1)?.summary, 'Changed premise');
  assert.deepEqual(current, before);
});

test('note edits preserve editorial approval and append a bounded revision history', () => {
  const current = idea({
    editorialApproval: 'approved',
    history: Array.from({ length: 100 }, (_, index) => ({
      revision: index + 1,
      summary: 'Earlier edit',
      at: '2026-10-01T00:00:00Z',
    })),
  });
  const edited = reviseIdea(current, { notes: 'An editorial note' }, 'Updated notes');
  assert.equal(edited.editorialApproval, 'approved');
  assert.equal(edited.history.length, 100);
  assert.equal(edited.history.at(-1)?.summary, 'Updated notes');
});

test('full editor records cannot restore an unchanged ready milestone after content changes', () => {
  const current = idea({ status: 'ready', phase: 'ready', editorialApproval: 'approved' });
  const edited = reviseIdea(
    current,
    { ...current, description: 'A revised teaching question' },
    'Edited in dialog',
  );
  assert.equal(edited.status, 'selected');
  assert.equal(edited.phase, 'refinement');
  assert.equal(edited.editorialApproval, 'pending');
  const moved = reviseIdea(current, { ...current, status: 'candidate' }, 'Moved on Board');
  assert.equal(moved.status, 'candidate');
  assert.equal(moved.phase, 'refinement');
});

test('stale proposals cannot overwrite a newer idea revision', () => {
  const current = idea({ revision: 4 });
  const before = structuredClone(current);
  assert.throws(() => acceptSkillProposal([current], proposal()), /idea changed/);
  assert.deepEqual(current, before);
});

test('reviewed proposals and missing targets cannot be applied', () => {
  assert.throws(
    () => acceptSkillProposal([idea()], proposal({ reviewStatus: 'accepted' })),
    /already been reviewed/,
  );
  assert.throws(
    () => acceptSkillProposal([idea()], proposal({ reviewStatus: 'rejected' })),
    /already been reviewed/,
  );
  assert.throws(() => acceptSkillProposal([], proposal()), /idea changed/);
});

test('accepted proposals update only their target and require editorial review again', () => {
  const current = idea({ editorialApproval: 'approved', status: 'ready', phase: 'ready' });
  const other = idea({ id: 'other' });
  const updated = acceptSkillProposal([current, other], proposal());
  assert.equal(updated[0].title, 'A clearer approach to head CT');
  assert.equal(updated[0].revision, 4);
  assert.equal(updated[0].editorialApproval, 'pending');
  assert.equal(updated[0].status, 'selected');
  assert.equal(updated[0].phase, 'refinement');
  assert.equal(updated[1], other);
  assert.equal(current.title, 'Read a head CT');
  assert.throws(() => acceptSkillProposal(updated, proposal()), /idea changed/);
});

test('saving a mutation creates an independent child and leaves the seed and proposal unchanged', () => {
  const seed = idea({ editorialApproval: 'approved' });
  const variation = mutation();
  const beforeSeed = structuredClone(seed);
  const beforeVariation = structuredClone(variation);
  const derived = mutationToIdea(seed, variation, 'child');
  assert.equal(derived.id, 'child');
  assert.equal(derived.parentIdeaId, 'seed');
  assert.equal(derived.revision, 1);
  assert.equal(derived.status, 'candidate');
  assert.equal(derived.editorialApproval, 'pending');
  assert.equal(derived.description, variation.proposedChange);
  derived.tags.push('New tag');
  derived.clusterIds.push('another-cluster');
  derived.sourceRefs.push('new-reference');
  derived.constraints.push('New constraint');
  assert.deepEqual(seed, beforeSeed);
  assert.deepEqual(variation, beforeVariation);
});

test('stale, rejected and already-saved mutations cannot be saved as new ideas', () => {
  assert.throws(() => mutationToIdea(idea({ revision: 4 }), mutation(), 'child'), /seed changed/);
  assert.throws(
    () => mutationToIdea(idea({ id: 'different' }), mutation(), 'child'),
    /seed changed/,
  );
  assert.throws(
    () => mutationToIdea(idea(), mutation({ approvalStatus: 'rejected' }), 'child'),
    /Rejected/,
  );
  const saved = mutation({ approvalStatus: 'accepted', savedIdeaId: 'existing-child' });
  assert.throws(() => mutationToIdea(idea(), saved, 'second-child'), /already saved/);
});

test('cluster membership reflects canonical IDs across moves, renames and multiple associations', () => {
  const clusters = [
    cluster({ name: 'Renamed findings', memberIdeaIds: ['stale-member'] }),
    cluster({ id: 'audience', name: 'Audience' }),
  ];
  const ideas = [
    idea({ id: 'first', cluster: 'Outdated label', clusterIds: ['findings', 'audience'] }),
    idea({ id: 'second', clusterIds: ['audience'] }),
  ];
  const synced = syncClusters(clusters, ideas);
  assert.deepEqual(synced[0].memberIdeaIds, ['first']);
  assert.deepEqual(synced[1].memberIdeaIds, ['first', 'second']);
  assert.deepEqual(clusters[0].memberIdeaIds, ['stale-member']);
  assert.equal(synced[0].name, 'Renamed findings');
});

test('persisted clusters, mutations and skill records reject malformed payloads', () => {
  const run: SkillRun = {
    id: 'run',
    skillId: 'expand',
    version: 'demo-v1',
    targetId: 'seed',
    inputRevision: 3,
    status: 'completed',
    progress: 100,
    errors: [],
    warnings: [],
    simulated: true,
  };
  assert.equal(isStoredCluster(cluster()), true);
  assert.equal(isStoredCluster({ ...cluster(), memberIdeaIds: [42] }), false);
  assert.equal(isStoredCluster({ ...cluster(), fit: NaN }), false);
  assert.equal(isStoredMutation(mutation()), true);
  assert.equal(isStoredMutation({ ...mutation(), dimension: 'unknown' }), false);
  assert.equal(isStoredMutation({ ...mutation(), simulated: false }), false);
  assert.equal(isStoredRun(run), true);
  assert.equal(isStoredRun({ ...run, progress: Infinity }), false);
  assert.equal(isStoredRun({ ...run, progress: 101 }), false);
  assert.equal(isStoredRun({ ...run, warnings: 'warning' }), false);
  assert.equal(isStoredProposal(proposal()), true);
  assert.equal(isStoredProposal({ ...proposal(), changes: { id: 'overwrite' } }), false);
  assert.equal(isStoredProposal({ ...proposal(), changes: { title: 42 } }), false);
  assert.equal(isStoredProposal({ ...proposal(), changes: null }), false);
});

test('workflow demotion removes the ready milestone and milestone promotion respects approval', () => {
  const ready = idea({ status: 'ready', phase: 'ready', editorialApproval: 'approved' });
  const demoted = reviseIdea(ready, { status: 'candidate' }, 'Move back');
  assert.equal(demoted.phase, 'refinement');
  const developed = reviseIdea(ready, { phase: 'development' }, 'Revisit development');
  assert.equal(developed.status, 'selected');
  assert.throws(() => reviseIdea(idea(), { phase: 'ready' }, 'Promote milestone'), /Approve/);
  const promoted = reviseIdea(
    idea({ editorialApproval: 'approved' }),
    { phase: 'ready' },
    'Promote milestone',
  );
  assert.equal(promoted.status, 'ready');
});

test('research handoff keeps draft premise unapproved and copies source arrays', () => {
  const source = idea();
  const before = structuredClone(source);
  const brief = prepareResearchBrief(source);
  assert.equal(brief.reviewStatus, 'draft');
  assert.equal(brief.approvedPremise, '');
  assert.ok(brief.evidenceGaps.length);
  assert.equal(brief.targetAudience, source.audience);
  brief.existingSources.push('handoff-only');
  brief.constraints.push('handoff-only');
  assert.deepEqual(source, before);
  assert.equal(
    prepareResearchBrief({ ...source, editorialApproval: 'approved' }).approvedPremise,
    source.description,
  );
});

test('series handoff retains every selected episode without duplication or automatic approval', () => {
  const seed = idea();
  const candidates = Array.from({ length: 10 }, (_, index) => idea({ id: `episode-${index}` }));
  const before = structuredClone(candidates);
  const series = prepareSeriesProposal(seed, [seed, ...candidates, candidates[0]]);
  assert.equal(series.candidateEpisodes.length, 11);
  assert.equal(series.episodeRelationships.length, 10);
  assert.equal(series.reviewStatus, 'pending');
  assert.deepEqual(candidates, before);
  assert.equal(series.sourceIdeaId, seed.id);
});

test('scoped normalization keeps empty projectId and non-medical mutations stay domain-neutral', () => {
  const unpromoted = normalizeIdeas(
    [idea({ workspaceId: 'history-ws', projectId: '' })],
    [cluster()],
    { workspaceId: 'history-ws', projectId: '' },
  )[0];
  assert.equal(unpromoted.workspaceId, 'history-ws');
  assert.equal(unpromoted.projectId, '');

  const variations = simulateMutations(
    idea({ workspaceId: 'history-ws', projectId: '' }),
    ['audience'],
    3,
  );
  assert.equal(variations.length, 3);
  assert.ok(variations.every((item) => !item.title.toLowerCase().includes('radiology')));
});
