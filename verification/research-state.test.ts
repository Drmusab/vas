import test from 'node:test';
import assert from 'node:assert/strict';
import { createResearchFixtures } from '../src/lib/research/fixtures.ts';
import { researchSkills } from '../src/lib/research/registry.generated.ts';
import {
  applyResearchEvent,
  isResearchEvent,
  isResearchRequest,
  makeResearchEvent,
  nextRunEvent,
  replayRunJournal,
  researchPhases,
} from '../src/lib/research/events.ts';
import {
  createClaimChallenge,
  evidenceLineage,
  handoffApprovalIssues,
  independentGroups,
  isStoredResearchState,
  prepareProductionHandoff,
  researchIntegrityErrors,
  reviewResearchClaim,
  reviseResearchSource,
  sourceForEvidence,
} from '../src/lib/research/domain.ts';
import type { ResearchRequest, ResearchState } from '../src/lib/research/models.ts';
import { MockResearchExecutionAdapter } from '../src/lib/research/services.ts';

const catalog = researchSkills.map((skill) => skill.id);
function request(changes: Partial<ResearchRequest> = {}): ResearchRequest {
  return {
    projectId: 'vsa',
    objective: 'Compare bounded workflow observations and their limitations.',
    questionIds: ['vsa-q1'],
    sourceIds: ['vsa-s1'],
    skillIds: ['story-search-query-generator-skill'],
    agentIds: ['strategist'],
    mode: 'Local',
    depth: 'standard',
    scenario: 'complete',
    budget: {
      timeoutMs: 30_000,
      maxSources: 20,
      maxParallel: 2,
      tokenBudget: null,
      costLimit: null,
      capabilities: ['read-selected-project'],
      enforced: false,
    },
    ...changes,
  };
}
function fixtureForEvents() {
  const state = createResearchFixtures();
  return {
    ...state,
    runs: [],
    events: [],
    executions: [],
    reviews: state.reviews.filter((item) => item.kind !== 'run'),
  };
}
function start(scenario: ResearchRequest['scenario'] = 'complete') {
  return applyResearchEvent(
    fixtureForEvents(),
    makeResearchEvent('run-1', 1, { type: 'run.created', request: request({ scenario }) }),
    catalog,
  );
}
function advanceToStop(initial: ResearchState) {
  let state = initial;
  for (let count = 0; count < 20; count++) {
    const event = nextRunEvent(state, 'run-1');
    if (!event) return state;
    state = applyResearchEvent(state, event, catalog);
  }
  throw new Error('Simulation did not reach a gate or terminal state.');
}

test('fixtures preserve canonical references and independent project context across three domains', () => {
  const state = createResearchFixtures();
  assert.deepEqual(
    new Set(state.projects.map((project) => project.domain)),
    new Set(['technology', 'medical', 'history']),
  );
  assert.deepEqual(researchIntegrityErrors(state, catalog), []);
  assert.equal(isStoredResearchState(JSON.parse(JSON.stringify(state)), catalog), true);
  for (const project of state.projects) {
    assert.ok(state.sources.some((source) => source.projectId === project.id));
    assert.ok(state.claims.some((claim) => claim.projectId === project.id));
    assert.ok(state.findings.some((finding) => finding.projectId === project.id));
    assert.ok(
      state.runs.some(
        (run) => run.projectId === project.id && run.status === 'needs-review' && run.simulated,
      ),
    );
    assert.ok(
      state.handoffs.some(
        (handoff) =>
          handoff.projectId === project.id && handoff.destination === 'Script' && !handoff.applied,
      ),
    );
  }
  const second = createResearchFixtures();
  assert.deepEqual(second, state);
  state.sources[0].title = 'An edited local title';
  assert.notEqual(second.sources[0].title, state.sources[0].title);
});

test('persisted state rejects missing, cross-project and cyclic provenance references', () => {
  const corruptions: ((state: ResearchState) => void)[] = [
    (state) => {
      state.sources[0].questionIds = ['ct-q1'];
    },
    (state) => {
      state.queries[0].projectId = 'missing-project';
    },
    (state) => {
      state.claims[0].projectId = 'missing-project';
    },
    (state) => {
      state.collections[0].noteIds = ['ct-note1'];
    },
    (state) => {
      state.dossiers[0].snapshotIds = ['ct-s1-v1'];
    },
    (state) => {
      state.decisions[0].evidenceLinkIds = ['ct-link1'];
    },
    (state) => {
      state.researchSnapshots[0].claimRevisions[0].revision = 100;
    },
    (state) => {
      state.gaps[0].claimId = 'ct-c1';
    },
    (state) => {
      state.agents[0].skillIds = ['invented-skill'];
    },
    (state) => {
      state.sources[0].derivedFromSourceId = 'vsa-s2';
    },
    (state) => {
      state.executions.push({
        id: 'missing-run-execution',
        runId: 'missing-run',
        skillId: catalog[0],
        status: 'planned',
        warnings: [],
        simulated: true,
      });
    },
  ];
  for (const corrupt of corruptions) {
    const state = createResearchFixtures();
    corrupt(state);
    assert.ok(researchIntegrityErrors(state, catalog).length > 0);
    assert.equal(isStoredResearchState(state, catalog), false);
  }
});

test('persisted state validates nested fields, enums and records that were absent from the initial fixtures', () => {
  const state = createResearchFixtures();
  assert.equal(isStoredResearchState({ ...state, events: [{ runId: 'missing' }] }, catalog), false);
  assert.equal(isStoredResearchState({ ...state, runs: [{ id: 'bad-run' }] }, catalog), false);
  assert.equal(
    isStoredResearchState(
      {
        ...state,
        skillConfigurations: [
          {
            skillId: catalog[0],
            input: 'Input',
            timeoutMs: NaN,
            capabilities: [],
            reviewed: false,
          },
        ],
      },
      catalog,
    ),
    false,
  );
  assert.equal(
    isStoredResearchState({ ...state, sources: [{ ...state.sources[0], tags: [42] }] }, catalog),
    false,
  );
  assert.equal(
    isStoredResearchState(
      { ...state, evidence: [{ ...state.evidence[0], quality: 'verified' }] },
      catalog,
    ),
    false,
  );
  assert.equal(isStoredResearchState({ ...state, collections: undefined }, catalog), false);
  assert.equal(
    isStoredResearchState({ ...state, agents: [{ ...state.agents[0], connected: true }] }, catalog),
    false,
  );
});

test('request and event validation rejects incomplete budgets, malformed IDs and schema mismatches', () => {
  assert.equal(isResearchRequest(request()), true);
  for (const budget of [
    { enforced: false },
    { ...request().budget, timeoutMs: NaN },
    { ...request().budget, maxParallel: 0 },
    { ...request().budget, maxSources: -1 },
    { ...request().budget, tokenBudget: -1 },
    { ...request().budget, costLimit: Infinity },
    { ...request().budget, capabilities: ['same', 'same'] },
    { ...request().budget, enforced: true },
  ])
    assert.equal(isResearchRequest({ ...request(), budget }), false);
  assert.equal(isResearchRequest({ ...request(), sourceIds: [42] }), false);
  assert.equal(isResearchRequest({ ...request(), objective: ' ' }), false);
  const event = makeResearchEvent('run-1', 1, { type: 'run.created', request: request() });
  assert.equal(isResearchEvent(event), true);
  assert.equal(isResearchEvent({ ...event, sequence: 0 }), false);
  assert.equal(isResearchEvent({ ...event, type: 'run.failed' }), false);
  assert.equal(isResearchEvent({ ...event, emittedAt: 'not-a-date' }), false);
});

test('normalized run creation rejects cross-project questions and sources, unknown agents and unknown skills', () => {
  const state = fixtureForEvents();
  for (const changes of [
    { projectId: 'missing-project' },
    { questionIds: ['ct-q1'] },
    { sourceIds: ['ct-s1'] },
    { agentIds: ['missing-agent'] },
    { skillIds: ['invented-skill'] },
  ])
    assert.throws(
      () =>
        applyResearchEvent(
          state,
          makeResearchEvent('invalid-run', 1, { type: 'run.created', request: request(changes) }),
          catalog,
        ),
      /Unknown|does not belong/,
    );
  assert.equal(state.runs.length, 0);
  assert.equal(state.events.length, 0);
});

test('incoming event and request mutation cannot alter the canonical run or retained journal', () => {
  const input = request();
  const event = makeResearchEvent('run-1', 1, { type: 'run.created', request: input });
  const state = applyResearchEvent(fixtureForEvents(), event, catalog);
  input.objective = 'Caller changed the request after application';
  input.sourceIds.push('ct-s1');
  event.eventId = 'changed-by-caller';
  assert.notEqual(state.runs[0].objective, input.objective);
  assert.deepEqual(state.runs[0].request.sourceIds, ['vsa-s1']);
  assert.equal(state.events[0].eventId, 'run-1:event:1');
  const storedRequest = state.events[0].data;
  assert.equal(storedRequest.type, 'run.created');
  if (storedRequest.type === 'run.created')
    assert.deepEqual(storedRequest.request.sourceIds, ['vsa-s1']);
  assert.deepEqual(replayRunJournal(state, 'run-1').runs, state.runs);
});

test('event identity and stale sequence are idempotent while sequence gaps require resynchronization', () => {
  const state = start();
  assert.equal(applyResearchEvent(state, state.events[0], catalog), state);
  const stale = {
    ...makeResearchEvent('run-1', 1, { type: 'run.warning', message: 'Stale event' }),
    eventId: 'different-old-event',
  };
  assert.equal(applyResearchEvent(state, stale, catalog), state);
  assert.throws(
    () =>
      applyResearchEvent(
        state,
        makeResearchEvent('run-1', 3, { type: 'run.warning', message: 'Skipped a sequence' }),
        catalog,
      ),
    /sequence gap/,
  );
  assert.equal(state.runs[0].lastSequence, 1);
});

test('the deterministic completion scenario advances every phase without modifying source or claim data', () => {
  const initial = start();
  const original = structuredClone(initial);
  const completed = advanceToStop(initial);
  assert.equal(completed.runs[0].status, 'completed');
  assert.equal(completed.runs[0].phase, 'handoff');
  assert.ok(researchPhases.every((phase) => completed.runs[0].stages[phase] === 'complete'));
  assert.deepEqual(
    completed.events.map((event) => event.sequence),
    [1, 2, 3, 4, 5, 6, 7, 8],
  );
  assert.deepEqual(completed.sources, original.sources);
  assert.deepEqual(completed.claims, original.claims);
  assert.deepEqual(completed.artifacts, original.artifacts);
  assert.equal(nextRunEvent(completed, 'run-1'), null);
  assert.deepEqual(researchIntegrityErrors(completed, catalog), []);
  assert.equal(isStoredResearchState(completed, catalog), true);
});

test('phase transitions cannot skip stages or complete a run before handoff', () => {
  const state = start();
  assert.throws(
    () =>
      applyResearchEvent(
        state,
        makeResearchEvent('run-1', 2, {
          type: 'phase.advanced',
          completed: 'plan',
          next: 'verify',
        }),
        catalog,
      ),
    /phase transition/,
  );
  assert.throws(
    () =>
      applyResearchEvent(
        state,
        makeResearchEvent('run-1', 2, { type: 'run.completed', outputIds: [] }),
        catalog,
      ),
    /handoff phase/,
  );
  let handoff = state;
  while (handoff.runs[0].phase !== 'handoff')
    handoff = applyResearchEvent(handoff, nextRunEvent(handoff, 'run-1')!, catalog);
  assert.throws(
    () =>
      applyResearchEvent(
        handoff,
        makeResearchEvent('run-1', 8, { type: 'run.completed', outputIds: ['ct-f1'] }),
        catalog,
      ),
    /canonical findings from this project/,
  );
});

test('review and blocked scenarios stop at explicit gates and resume only after an acknowledgement', () => {
  for (const scenario of ['review', 'blocked'] as const) {
    const paused = advanceToStop(start(scenario));
    assert.equal(paused.runs[0].status, scenario === 'review' ? 'needs-review' : 'blocked');
    assert.equal(nextRunEvent(paused, 'run-1'), null);
    assert.throws(
      () =>
        applyResearchEvent(
          paused,
          makeResearchEvent('run-1', paused.runs[0].lastSequence + 1, {
            type: 'review.requested',
            message: 'Another review request',
          }),
          catalog,
        ),
      /running research phase/,
    );
    const resumed = applyResearchEvent(
      paused,
      makeResearchEvent('run-1', paused.runs[0].lastSequence + 1, {
        type: 'run.resumed',
        message: 'Editor acknowledged demo-only continuation.',
      }),
      catalog,
    );
    assert.equal(resumed.runs[0].gateResolved, true);
    assert.equal(advanceToStop(resumed).runs[0].status, 'completed');
    assert.deepEqual(resumed.claims, paused.claims);
  }
});

test('cancelled and failed runs remain terminal when late events arrive', () => {
  const initial = start();
  const cancelled = applyResearchEvent(
    initial,
    makeResearchEvent('run-1', 2, { type: 'run.cancelled', message: 'Cancelled by the editor.' }),
    catalog,
  );
  assert.equal(cancelled.runs[0].status, 'cancelled');
  assert.equal(
    applyResearchEvent(
      cancelled,
      makeResearchEvent('run-1', 99, { type: 'run.resumed', message: 'Late response' }),
      catalog,
    ),
    cancelled,
  );
  assert.equal(cancelled.events.length, 2);
  const failed = advanceToStop(start('failure'));
  assert.equal(failed.runs[0].status, 'failed');
  assert.equal(nextRunEvent(failed, 'run-1'), null);
  assert.equal(
    applyResearchEvent(
      failed,
      makeResearchEvent('run-1', failed.runs[0].lastSequence + 1, {
        type: 'run.warning',
        message: 'Late warning',
      }),
      catalog,
    ),
    failed,
  );
});

test('journal replay restores a canonical projection in sequence order and detects tampered persisted projections', () => {
  const completed = advanceToStop(start());
  const shuffled = { ...completed, events: [...completed.events].reverse() };
  const replayed = replayRunJournal(shuffled, 'run-1');
  assert.deepEqual(replayed.runs, completed.runs);
  assert.deepEqual(replayed.events, completed.events);
  const altered = structuredClone(completed);
  altered.runs[0].warnings.push('A warning that has no event');
  assert.equal(isStoredResearchState(altered, catalog), false);
  assert.match(researchIntegrityErrors(altered, catalog).join(' '), /projection differs/);
  const missing = {
    ...completed,
    events: completed.events.filter((event) => event.sequence !== 3),
  };
  assert.equal(isStoredResearchState(missing, catalog), false);
});

test('a standalone adapter replays valid catalog skills after selection changes without execution records', async () => {
  let data = createResearchFixtures();
  const skillId = 'audience-avatar';
  assert.ok(catalog.includes(skillId));
  assert.ok(!data.selectedSkillIds.includes(skillId));
  assert.ok(!data.agents.some((agent) => agent.skillIds.includes(skillId)));
  const repository = {
    load: () => structuredClone(data),
    save: (state: ResearchState) => {
      data = state;
    },
  };
  const adapter = new MockResearchExecutionAdapter(repository, catalog);
  const run = await adapter.createRun(request({ skillIds: [skillId] }));
  while ((await adapter.getRun(run.id)).status === 'running') adapter.advance(run.id);
  const completed = await adapter.getRun(run.id);
  assert.equal(completed.status, 'completed');
  assert.ok(!data.executions.some((execution) => execution.runId === run.id));
  adapter.replay(run.id);
  assert.deepEqual(await adapter.getRun(run.id), completed);
  assert.equal(isStoredResearchState(data, catalog), true);
});

test('source independence counts original observations and never deduplicates merely by publisher', () => {
  const state = createResearchFixtures();
  assert.equal(evidenceLineage(state, 'vsa-c1').length, 2);
  assert.deepEqual(independentGroups(state, 'vsa-c1'), ['vsa-lineage-1']);
  const independent = state.sources.find((source) => source.id === 'vsa-s3')!;
  independent.publisher = state.sources[0].publisher;
  state.links.push({
    id: 'additional-independent-support',
    claimId: 'vsa-c1',
    evidenceId: 'vsa-e3',
    relation: 'supports',
    rationale: 'An independently recorded observation.',
    reviewStatus: 'pending',
  });
  assert.deepEqual(independentGroups(state, 'vsa-c1'), ['vsa-lineage-1', 'vsa-lineage-3']);
  assert.equal(sourceForEvidence(state, 'vsa-e2')?.id, 'vsa-s2');
});

test('source credibility cannot approve a claim without located supporting evidence and an explicit rationale', () => {
  const state = createResearchFixtures();
  const before = structuredClone(state);
  assert.throws(
    () => reviewResearchClaim(state, 'vsa-c2', 'supported', 'The source is highly credible.'),
    /traceable supporting evidence/,
  );
  assert.throws(
    () => reviewResearchClaim(state, 'vsa-c4', 'supported', 'Please verify all the image rights.'),
    /traceable supporting evidence/,
  );
  assert.throws(() => reviewResearchClaim(state, 'vsa-c3', 'supported', 'ok'), /12 characters/);
  const reviewed = reviewResearchClaim(
    state,
    'vsa-c3',
    'supported',
    'Reviewed the bounded source excerpt and its limitations.',
  );
  assert.equal(reviewed.claims.find((claim) => claim.id === 'vsa-c3')?.revision, 2);
  assert.equal(reviewed.decisions.at(-1)?.claimRevision, 2);
  assert.equal(reviewed.decisions.at(-1)?.illustrative, true);
  assert.deepEqual(state, before);
});

test('claim challenges retain counter-evidence as proposals without rewriting canonical claims', () => {
  const state = createResearchFixtures();
  const before = structuredClone(state.claims);
  const challenge = createClaimChallenge(state, 'vsa-c2');
  assert.deepEqual(challenge.conflictingIds, ['vsa-e3']);
  assert.ok(challenge.weaknesses.some((item) => item.includes('absolute')));
  assert.ok(challenge.weaknesses.some((item) => item.includes('Conflicting evidence')));
  assert.equal(challenge.simulated, true);
  assert.deepEqual(state.claims, before);
});

test('handoff previews capture provenance and review revisions without editing production artifacts', () => {
  const state = createResearchFixtures();
  const before = structuredClone(state);
  const handoff = prepareProductionHandoff(state, 'vsa', 'Script', ['vsa-f1']);
  assert.deepEqual(handoff.snapshotIds, ['vsa-s1-v1', 'vsa-s2-v1']);
  assert.deepEqual(handoff.findingRevisions, [
    { findingId: 'vsa-f1', revision: 1, reviewStatus: 'approved' },
  ]);
  assert.equal(handoff.approvalState, 'pending');
  assert.equal(handoff.applied, false);
  assert.deepEqual(handoffApprovalIssues(state, handoff), []);
  handoff.evidenceLinks[0].rationale = 'Changed in this preview only';
  assert.deepEqual(state, before);
  assert.throws(
    () => prepareProductionHandoff(state, 'vsa', 'Script', ['ct-f1']),
    /selected project/,
  );
});

test('handoff approval blocks changed claim reviews and stale or unapproved finding revisions', () => {
  const state = createResearchFixtures();
  const handoff = prepareProductionHandoff(state, 'vsa', 'Script', ['vsa-f1']);
  const reviewed = reviewResearchClaim(
    state,
    'vsa-c1',
    'supported',
    'A new explicit review changes the claim revision.',
  );
  assert.match(handoffApprovalIssues(reviewed, handoff).join(' '), /claim changed/);
  const revisedFinding = structuredClone(state);
  revisedFinding.findings[0].revision++;
  assert.match(handoffApprovalIssues(revisedFinding, handoff).join(' '), /finding changed/);
  const unapproved = structuredClone(state);
  unapproved.findings[0].reviewStatus = 'pending';
  const pendingPreview = prepareProductionHandoff(unapproved, 'vsa', 'Script', ['vsa-f1']);
  assert.match(
    handoffApprovalIssues(unapproved, pendingPreview).join(' '),
    /finding requires editorial approval/,
  );
  assert.ok(
    handoffApprovalIssues(state, prepareProductionHandoff(state, 'vsa', 'Script', ['vsa-f2']))
      .length > 0,
  );
});

test('handoff approval detects changed evidence relationships, missing review metadata and broken provenance', () => {
  const state = createResearchFixtures();
  const handoff = prepareProductionHandoff(state, 'vsa', 'Script', ['vsa-f1']);
  const changedLink = structuredClone(state);
  changedLink.links[0].reviewStatus = 'pending';
  assert.match(
    handoffApprovalIssues(changedLink, handoff).join(' '),
    /relationships or their reviews changed/,
  );
  const changedEvidence = structuredClone(state);
  changedEvidence.evidence[0].summary = 'A different interpretation';
  assert.match(handoffApprovalIssues(changedEvidence, handoff).join(' '), /evidence changed/);
  assert.match(
    handoffApprovalIssues(state, { ...handoff, validation: [] }).join(' '),
    /Claim validation metadata is incomplete/,
  );
  const missing = structuredClone(state);
  missing.spans = missing.spans.filter((span) => span.id !== 'vsa-s1-v1-span1');
  assert.match(handoffApprovalIssues(missing, handoff).join(' '), /provenance is missing/);
  assert.throws(
    () => prepareProductionHandoff(missing, 'vsa', 'Script', ['vsa-f1']),
    /complete source provenance/,
  );
});

test('source revisions append immutable snapshots and flag all dependent records while preserving historical evidence', () => {
  const state = createResearchFixtures();
  const before = structuredClone(state);
  const handoff = prepareProductionHandoff(state, 'vsa', 'Storyboard', ['vsa-f1']);
  const result = reviseResearchSource(state, 'vsa-s1');
  assert.equal(
    result.state.sources.find((source) => source.id === 'vsa-s1')?.currentSnapshotId,
    'vsa-s1-v2',
  );
  assert.deepEqual(
    result.state.snapshots.find((snapshot) => snapshot.id === 'vsa-s1-v1'),
    state.snapshots.find((snapshot) => snapshot.id === 'vsa-s1-v1'),
  );
  assert.equal(
    evidenceLineage(result.state, 'vsa-c1').find((item) => item.source?.id === 'vsa-s1')?.snapshot
      ?.id,
    'vsa-s1-v1',
  );
  assert.ok(result.impact.findingIds.includes('vsa-f1'));
  assert.ok(result.impact.artifactIds.includes('vsa-script1'));
  assert.ok(result.impact.dossierIds.includes('vsa-dossier1'));
  assert.equal(
    result.state.artifacts.find((artifact) => artifact.id === 'vsa-script1')?.needsReview,
    true,
  );
  assert.deepEqual(
    result.state.artifacts.map((artifact) => artifact.title),
    state.artifacts.map((artifact) => artifact.title),
  );
  assert.match(handoffApprovalIssues(result.state, handoff).join(' '), /dependent source revision/);
  assert.deepEqual(researchIntegrityErrors(result.state, catalog), []);
  assert.deepEqual(state, before);
  const revisedAgain = reviseResearchSource(result.state, 'vsa-s1');
  assert.equal(revisedAgain.impact.nextSnapshotId, 'vsa-s1-v3');
});
