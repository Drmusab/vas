import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCommand,
  calendarAgenda,
  canEdit,
  createLatestLoader,
  episodeLinkHealth,
  episodeProject,
  findProject,
  findWorkspace,
  formatCalendarDay,
  isCalendarDay,
  projectKey,
  sampleStories,
  seedCatalog,
  transitions,
  type EpisodeOption,
} from '../src/lib/workspaces/catalog.ts';
import {
  episodeHref,
  evaluateScopedModuleAccess,
  portalHref,
  resolvePortalLocation,
} from '../src/lib/workspaces/navigation.ts';
import {
  findInboxItem,
  prepareProjectResearchBrief,
  promoteInboxItemToProject,
  removeInboxItem,
  saveStoryToInbox,
  workspaceInboxItems,
  type WorkspaceInboxItem,
} from '../src/lib/workspaces/inbox.ts';
import { createSeriesFixtures } from '../src/lib/series/fixtures.ts';
import {
  createResearchFixtures,
  createSessionResearchState,
  ensureResearchProject,
} from '../src/lib/research/fixtures.ts';
import { acceptIdeaQuestions } from '../src/lib/research/idea-intake.ts';
import { isStoredResearchState } from '../src/lib/research/domain.ts';
import { researchSkills } from '../src/lib/ai-system/registry.generated.ts';

function episodesFor(workspaceId: 'vas-workspace' | 'medical-media'): EpisodeOption[] {
  const fixture = createSeriesFixtures(workspaceId);
  const seriesById = new Map(fixture.series.map((s) => [s.id, s]));
  const seasonById = new Map(fixture.seasons.map((s) => [s.id, s]));
  return fixture.episodes.map((ep) => ({
    workspaceId,
    seriesId: ep.seriesId,
    seasonId: ep.seasonId,
    episodeId: ep.id,
    seriesTitle: seriesById.get(ep.seriesId)!.title,
    seasonTitle: seasonById.get(ep.seasonId)!.title,
    episodeTitle: ep.title,
    order: ep.order,
  }));
}

test('1 · identical project titles and identical projectIds stay isolated across workspaces', () => {
  let state = seedCatalog();
  const wsA = applyCommand(state, {
    type: 'createWorkspace',
    name: 'تاريخ المدن',
    niche: 'Urban History',
    workspaceId: 'cities-history',
  });
  state = wsA.state;
  const wsB = applyCommand(state, {
    type: 'createWorkspace',
    name: 'علم الفلك',
    niche: 'Astronomy',
    workspaceId: 'astronomy-lab',
  });
  state = wsB.state;

  const pA = applyCommand(state, {
    type: 'createProject',
    workspaceId: 'cities-history',
    projectId: 'ep-01',
    title: 'الحلقة الأولى',
    brief: 'بغداد عبر الخرائط',
  });
  state = pA.state;

  const pB = applyCommand(state, {
    type: 'createProject',
    workspaceId: 'astronomy-lab',
    projectId: 'ep-01',
    title: 'الحلقة الأولى',
    brief: 'مدار المريخ',
  });
  state = pB.state;

  assert.notEqual(projectKey(pA.createdProject!), projectKey(pB.createdProject!));
  assert.equal(findProject(state, pA.createdProject!)?.brief, 'بغداد عبر الخرائط');
  assert.equal(findProject(state, pB.createdProject!)?.brief, 'مدار المريخ');

  // Same projectId inside the SAME workspace is rejected, while same title is allowed
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'createProject',
        workspaceId: 'cities-history',
        projectId: 'ep-01',
        title: 'Duplicate ID same workspace',
        brief: '',
      }),
    /already exists/,
  );

  const sameTitleSameSpace = applyCommand(state, {
    type: 'createProject',
    workspaceId: 'cities-history',
    title: 'الحلقة الأولى',
    brief: 'Second cut',
  });
  assert.notEqual(sameTitleSameSpace.createdProject!.projectId, 'ep-01');
});

test('2 · route resolver rejects cross-workspace mismatches, missing IDs, archived targets, and locked script links', () => {
  let state = seedCatalog();
  const vasProj = state.projects.find((p) => p.workspaceId === 'vas-workspace')!;
  const medWs = state.workspaces.find((w) => w.workspaceId === 'medical-media')!;

  // Cross-workspace mismatch: medical-media + vas-workspace projectId
  const cross = resolvePortalLocation(
    state,
    `?workspace=${medWs.workspaceId}&project=${vasProj.projectId}`,
  );
  assert.equal(cross.kind, 'invalid');

  // Cross-workspace script attempt
  const crossScript = resolvePortalLocation(
    state,
    `?workspace=${medWs.workspaceId}&project=${vasProj.projectId}&view=script`,
  );
  assert.equal(crossScript.kind, 'invalid');

  // Missing workspace with project
  assert.equal(resolvePortalLocation(state, `?project=${vasProj.projectId}`).kind, 'invalid');

  // Repeated parameter
  assert.equal(
    resolvePortalLocation(state, '?workspace=vas-workspace&workspace=medical-media').kind,
    'invalid',
  );

  // Unknown view
  assert.equal(resolvePortalLocation(state, '?view=unknown').kind, 'invalid');

  // Script view on Paused project is rejected even via direct URL
  const paused = state.projects.find((p) => p.status === 'Paused')!;
  const lockedScript = resolvePortalLocation(
    state,
    `?workspace=${paused.workspaceId}&project=${paused.projectId}&view=script`,
  );
  assert.equal(lockedScript.kind, 'invalid');
  assert.match(lockedScript.title, /locked/i);

  // Archived project URL rejected
  state = applyCommand(state, {
    type: 'archiveProject',
    ref: { workspaceId: vasProj.workspaceId, projectId: vasProj.projectId },
    expected: vasProj.revision,
  }).state;
  const archivedProjLoc = resolvePortalLocation(
    state,
    `?workspace=${vasProj.workspaceId}&project=${vasProj.projectId}`,
  );
  assert.equal(archivedProjLoc.kind, 'invalid');

  // Archived workspace URL rejected
  state = applyCommand(state, {
    type: 'archiveWorkspace',
    workspaceId: medWs.workspaceId,
    expected: medWs.revision,
  }).state;
  assert.equal(resolvePortalLocation(state, `?workspace=${medWs.workspaceId}`).kind, 'invalid');
  assert.equal(
    resolvePortalLocation(state, `?workspace=${medWs.workspaceId}&view=agenda`).kind,
    'invalid',
  );

  // Valid URLs resolve cleanly
  assert.equal(resolvePortalLocation(state, '').kind, 'home');
  assert.equal(resolvePortalLocation(state, '', 'agenda').kind, 'agenda');
  assert.equal(
    portalHref({ workspaceId: 'vas-workspace', projectId: 'valley-standalone' }, 'script'),
    '/home?workspace=vas-workspace&project=valley-standalone&view=script',
  );
});

test('3 · lifecycle transitions, edit locks, whitespace guards, and stale revision protection are enforced in domain logic', () => {
  let state = seedCatalog();

  // Whitespace-only workspace name/niche or project title rejected
  assert.throws(
    () => applyCommand(state, { type: 'createWorkspace', name: '   ', niche: 'History' }),
    /workspace name/i,
  );
  assert.throws(
    () => applyCommand(state, { type: 'createWorkspace', name: 'Valid', niche: '   ' }),
    /niche/i,
  );
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'createProject',
        workspaceId: 'history-atlas',
        title: '   ',
        brief: 'Brief',
      }),
    /project title/i,
  );

  const created = applyCommand(state, {
    type: 'createProject',
    workspaceId: 'history-atlas',
    title: 'بغداد عبر الخرائط',
    brief: 'المسودة الأولى',
  });
  state = created.state;
  const ref = created.createdProject!;
  let proj = findProject(state, ref)!;
  assert.equal(proj.status, 'Draft');
  assert.equal(canEdit(state, ref), true);
  assert.deepEqual(transitions.Draft, ['Active', 'Cancelled']);

  // Draft -> Completed directly MUST fail
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'transitionProject',
        ref,
        expected: proj.revision,
        to: 'Completed',
      }),
    /Invalid lifecycle transition/,
  );

  // Draft -> Paused directly MUST fail
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'transitionProject',
        ref,
        expected: proj.revision,
        to: 'Paused',
      }),
    /Invalid lifecycle transition/,
  );

  // Draft -> Active succeeds and increments revision
  state = applyCommand(state, {
    type: 'transitionProject',
    ref,
    expected: proj.revision,
    to: 'Active',
  }).state;
  const staleRev = proj.revision;
  proj = findProject(state, ref)!;
  assert.equal(proj.status, 'Active');
  assert.equal(proj.revision, staleRev + 1);

  // Stale expected revision edit MUST fail
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'updateProject',
        ref,
        expected: staleRev,
        title: 'Updated title',
        brief: 'Updated brief',
      }),
    /Stale project revision/,
  );

  // Active -> Paused locks edits and dates
  state = applyCommand(state, {
    type: 'transitionProject',
    ref,
    expected: proj.revision,
    to: 'Paused',
  }).state;
  proj = findProject(state, ref)!;
  assert.equal(canEdit(state, ref), false);
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'updateProject',
        ref,
        expected: proj.revision,
        title: 'Blocked',
        brief: 'Blocked',
      }),
    /Only Draft and Active/,
  );
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'addMilestone',
        ref,
        expected: proj.revision,
        kind: 'Review',
        date: '2026-06-01',
        note: 'Blocked',
      }),
    /Only Draft and Active/,
  );

  // Paused -> Completed directly MUST fail
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'transitionProject',
        ref,
        expected: proj.revision,
        to: 'Completed',
      }),
    /Invalid lifecycle transition/,
  );

  // Paused -> Active -> Completed -> Active (reopen) -> Cancelled -> Draft (restore)
  state = applyCommand(state, {
    type: 'transitionProject',
    ref,
    expected: proj.revision,
    to: 'Active',
  }).state;
  proj = findProject(state, ref)!;
  state = applyCommand(state, {
    type: 'transitionProject',
    ref,
    expected: proj.revision,
    to: 'Completed',
  }).state;
  proj = findProject(state, ref)!;
  assert.equal(canEdit(state, ref), false);
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'transitionProject',
        ref,
        expected: proj.revision,
        to: 'Draft',
      }),
    /Invalid lifecycle transition/,
  );
  state = applyCommand(state, {
    type: 'transitionProject',
    ref,
    expected: proj.revision,
    to: 'Active',
  }).state;
  proj = findProject(state, ref)!;
  state = applyCommand(state, {
    type: 'transitionProject',
    ref,
    expected: proj.revision,
    to: 'Cancelled',
  }).state;
  proj = findProject(state, ref)!;
  assert.equal(canEdit(state, ref), false);
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'transitionProject',
        ref,
        expected: proj.revision,
        to: 'Active',
      }),
    /Invalid lifecycle transition/,
  );
  state = applyCommand(state, {
    type: 'transitionProject',
    ref,
    expected: proj.revision,
    to: 'Draft',
  }).state;
  proj = findProject(state, ref)!;
  assert.equal(proj.status, 'Draft');
  assert.equal(canEdit(state, ref), true);
});

test('4 · archiving is orthogonal to lifecycle status and workspace archive/restore preserves individual project archive state', () => {
  let state = seedCatalog();
  const pausedRef = { workspaceId: 'medical-media', projectId: 'ecg-rhythm-primer' };
  const activeRef = { workspaceId: 'medical-media', projectId: 'ct-windowing-guide' };

  // Pause -> Archive -> Restore keeps Paused status
  let paused = findProject(state, pausedRef)!;
  assert.equal(paused.status, 'Paused');
  state = applyCommand(state, {
    type: 'archiveProject',
    ref: pausedRef,
    expected: paused.revision,
  }).state;
  paused = findProject(state, pausedRef)!;
  assert.equal(paused.archived, true);
  assert.equal(paused.status, 'Paused');

  state = applyCommand(state, {
    type: 'restoreProject',
    ref: pausedRef,
    expected: paused.revision,
  }).state;
  paused = findProject(state, pausedRef)!;
  assert.equal(paused.archived, false);
  assert.equal(paused.status, 'Paused');

  // Re-archive pausedRef individually, then archive workspace medical-media
  state = applyCommand(state, {
    type: 'archiveProject',
    ref: pausedRef,
    expected: paused.revision,
  }).state;
  const ws = findWorkspace(state, 'medical-media')!;
  state = applyCommand(state, {
    type: 'archiveWorkspace',
    workspaceId: ws.workspaceId,
    expected: ws.revision,
  }).state;

  // All medical-media dates disappear from agenda and writes are blocked
  assert.equal(calendarAgenda(state, 'medical-media').length, 0);
  assert.ok(!calendarAgenda(state).some((item) => item.workspaceId === 'medical-media'));
  assert.equal(canEdit(state, activeRef), false);
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'updateProject',
        ref: activeRef,
        expected: findProject(state, activeRef)!.revision,
        title: 'Blocked while workspace archived',
        brief: '',
      }),
    /archived/i,
  );

  // Restore workspace: activeRef returns active, pausedRef STAYS individually archived!
  const archivedWs = findWorkspace(state, 'medical-media')!;
  state = applyCommand(state, {
    type: 'restoreWorkspace',
    workspaceId: archivedWs.workspaceId,
    expected: archivedWs.revision,
  }).state;
  assert.equal(findProject(state, activeRef)!.archived, false);
  assert.equal(findProject(state, pausedRef)!.archived, true);
  assert.equal(findProject(state, pausedRef)!.status, 'Paused');
  assert.ok(
    calendarAgenda(state, 'medical-media').some((item) => item.projectId === activeRef.projectId),
  );
  assert.ok(
    !calendarAgenda(state, 'medical-media').some((item) => item.projectId === pausedRef.projectId),
  );
});

test('5 · Series Studio episode linking verifies workspace ownership, blocks duplicates even when archived, and warns on drift', () => {
  let state = seedCatalog();
  const vasEpisodes = episodesFor('vas-workspace');
  const medEpisodes = episodesFor('medical-media');

  const ep2 = vasEpisodes.find((ep) => ep.episodeId === 'vsa-s1-e02')!;
  const medEp1 = medEpisodes.find((ep) => ep.episodeId === 'ct-series-s1-e01')!;

  // Linking a foreign workspace episode is rejected
  assert.throws(
    () =>
      applyCommand(
        state,
        {
          type: 'createProject',
          workspaceId: 'vas-workspace',
          title: 'Wrong workspace episode',
          brief: '',
          origin: {
            seriesId: medEp1.seriesId,
            seasonId: medEp1.seasonId,
            episodeId: medEp1.episodeId,
          },
        },
        [...vasEpisodes, ...medEpisodes],
      ),
    /does not exist in this workspace/,
  );

  // Link EP02 inside vas-workspace
  const created = applyCommand(
    state,
    {
      type: 'createProject',
      workspaceId: 'vas-workspace',
      title: 'EP02 Production',
      brief: 'Productivity evidence video',
      origin: {
        seriesId: ep2.seriesId,
        seasonId: ep2.seasonId,
        episodeId: ep2.episodeId,
      },
    },
    vasEpisodes,
  );
  state = created.state;
  const proj = findProject(state, created.createdProject!)!;
  assert.equal(
    episodeHref('vas-workspace', proj.origin!),
    '/series-studio/episodes?workspace=vas-workspace&series=vsa&season=vsa-season1&episode=vsa-s1-e02',
  );
  assert.equal(episodeLinkHealth(proj, vasEpisodes).kind, 'valid');

  // Duplicate link is rejected while active
  assert.throws(
    () =>
      applyCommand(
        state,
        {
          type: 'createProject',
          workspaceId: 'vas-workspace',
          title: 'Duplicate EP02',
          brief: '',
          origin: {
            seriesId: ep2.seriesId,
            seasonId: ep2.seasonId,
            episodeId: ep2.episodeId,
          },
        },
        vasEpisodes,
      ),
    /already linked/,
  );

  // Archive project: episode STILL reserved
  state = applyCommand(state, {
    type: 'archiveProject',
    ref: created.createdProject!,
    expected: proj.revision,
  }).state;
  assert.equal(
    episodeProject(state, 'vas-workspace', { seriesId: ep2.seriesId, episodeId: ep2.episodeId })
      ?.projectId,
    proj.projectId,
  );
  assert.throws(
    () =>
      applyCommand(
        state,
        {
          type: 'createProject',
          workspaceId: 'vas-workspace',
          title: 'Duplicate after archive',
          brief: '',
          origin: {
            seriesId: ep2.seriesId,
            seasonId: ep2.seasonId,
            episodeId: ep2.episodeId,
          },
        },
        vasEpisodes,
      ),
    /already linked/,
  );

  // Drift detection when episode changes season or goes missing (no auto-relinking)
  const movedEpisodes = vasEpisodes.map((ep) =>
    ep.episodeId === 'vsa-s1-e02'
      ? { ...ep, seasonId: 'vsa-season2', seasonTitle: 'Season 2' }
      : ep,
  );
  assert.equal(episodeLinkHealth(proj, movedEpisodes).kind, 'changed');
  assert.equal(
    episodeLinkHealth(
      proj,
      vasEpisodes.filter((ep) => ep.episodeId !== 'vsa-s1-e02'),
    ).kind,
    'missing',
  );
});

test('6 · calendar validates strict UTC dates, shares single milestone source, and hides completed dates without deleting them', () => {
  assert.equal(isCalendarDay('2026-02-28'), true);
  assert.equal(isCalendarDay('2024-02-29'), true);
  assert.equal(isCalendarDay('2026-02-29'), false);
  assert.equal(isCalendarDay('2026-02-30'), false);
  assert.equal(isCalendarDay('2026-04-31'), false);
  assert.equal(isCalendarDay('not-a-date'), false);
  assert.deepEqual(formatCalendarDay('2026-05-01'), {
    month: 'MAY',
    day: '01',
    full: 'MAY 01, 2026',
  });

  let state = seedCatalog();
  const ref = { workspaceId: 'history-atlas', projectId: 'medieval-trade-maps' };
  let proj = findProject(state, ref)!;

  // Reject invalid calendar date
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'addMilestone',
        ref,
        expected: proj.revision,
        kind: 'Publication target',
        date: '2026-02-30',
        note: 'Impossible day',
      }),
    /valid calendar date/,
  );

  // Add valid Publication target with note
  state = applyCommand(state, {
    type: 'addMilestone',
    ref,
    expected: proj.revision,
    kind: 'Publication target',
    date: '2026-06-15',
    note: 'Publish Baghdad map episode',
  }).state;
  proj = findProject(state, ref)!;

  // Global and workspace calendar read the exact same milestone
  const globalMatch = calendarAgenda(state).find(
    (entry) => entry.projectId === ref.projectId && entry.milestone.date === '2026-06-15',
  );
  const spaceMatch = calendarAgenda(state, 'history-atlas').find(
    (entry) => entry.projectId === ref.projectId && entry.milestone.date === '2026-06-15',
  );
  assert.ok(globalMatch);
  assert.deepEqual(globalMatch, spaceMatch);
  assert.equal(globalMatch.milestone.note, 'Publish Baghdad map episode');

  // Complete project (Draft -> Active -> Completed): hidden from agenda, preserved on project!
  state = applyCommand(state, {
    type: 'transitionProject',
    ref,
    expected: proj.revision,
    to: 'Active',
  }).state;
  proj = findProject(state, ref)!;
  state = applyCommand(state, {
    type: 'transitionProject',
    ref,
    expected: proj.revision,
    to: 'Completed',
  }).state;
  proj = findProject(state, ref)!;

  assert.ok(!calendarAgenda(state).some((entry) => entry.projectId === ref.projectId));
  assert.ok(
    !calendarAgenda(state, 'history-atlas').some((entry) => entry.projectId === ref.projectId),
  );
  assert.ok(proj.milestones.some((ms) => ms.date === '2026-06-15'));
});

test('7 · sample news stories stay explicitly labelled and drafts require a valid destination workspace', () => {
  assert.ok(sampleStories.length >= 2);
  assert.ok(sampleStories.every((story) => story.sampleLabel === 'Sample story'));
  const state = seedCatalog();
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'createProject',
        workspaceId: '',
        title: sampleStories[0].suggestedTitle,
        brief: sampleStories[0].suggestedBrief,
        sourceNewsId: sampleStories[0].id,
      }),
    /not found/,
  );
  const created = applyCommand(state, {
    type: 'createProject',
    workspaceId: 'history-atlas',
    title: sampleStories[0].suggestedTitle,
    brief: sampleStories[0].suggestedBrief,
    sourceNewsId: sampleStories[0].id,
  });
  const proj = findProject(created.state, created.createdProject!)!;
  assert.equal(proj.status, 'Draft');
  assert.equal(proj.sourceNewsId, sampleStories[0].id);
});

test('8 · slow async workspace response arriving after a switch is discarded cleanly', async () => {
  const loader = createLatestLoader<string, EpisodeOption[]>();
  const applied: { workspaceId: string; count: number }[] = [];
  let resolveSlowVas!: (value: EpisodeOption[]) => void;
  let resolveFastMed!: (value: EpisodeOption[]) => void;

  const vasPending = loader.load(
    'vas-workspace',
    () =>
      new Promise<EpisodeOption[]>((resolve) => {
        resolveSlowVas = resolve;
      }),
    (workspaceId, items) => applied.push({ workspaceId, count: items.length }),
  );

  // User switches to medical-media before vas-workspace finishes loading
  const medPending = loader.load(
    'medical-media',
    () =>
      new Promise<EpisodeOption[]>((resolve) => {
        resolveFastMed = resolve;
      }),
    (workspaceId, items) => applied.push({ workspaceId, count: items.length }),
  );

  const medEpisodes = episodesFor('medical-media');
  const vasEpisodes = episodesFor('vas-workspace');

  resolveFastMed(medEpisodes);
  assert.equal(await medPending, true);
  assert.deepEqual(applied, [{ workspaceId: 'medical-media', count: medEpisodes.length }]);

  // Delayed vas-workspace response arrives late and MUST be ignored
  resolveSlowVas(vasEpisodes);
  assert.equal(await vasPending, false);
  assert.deepEqual(applied, [{ workspaceId: 'medical-media', count: medEpisodes.length }]);

  // Cancelling an in-flight request also discards its late resolution
  let resolveCancelled!: (value: EpisodeOption[]) => void;
  const cancelledPending = loader.load(
    'vas-workspace',
    () =>
      new Promise<EpisodeOption[]>((resolve) => {
        resolveCancelled = resolve;
      }),
    (workspaceId, items) => applied.push({ workspaceId, count: items.length }),
  );
  loader.cancel();
  resolveCancelled(vasEpisodes);
  assert.equal(await cancelledPending, false);
  assert.equal(applied.length, 1);
});

test('9 · two episodes in the same Medical Media season bind to distinct isolated projects and script routes', () => {
  let state = seedCatalog();
  const medEpisodes = episodesFor('medical-media');
  const ep1 = medEpisodes.find((ep) => ep.episodeId === 'ct-series-s1-e01')!;
  const ep2 = medEpisodes.find((ep) => ep.episodeId === 'ct-series-s1-e02')!;

  const p1Res = applyCommand(
    state,
    {
      type: 'createProject',
      workspaceId: 'medical-media',
      title: 'CT EP01 — Windowing Cut',
      brief: 'First episode standalone script scope',
      origin: {
        seriesId: ep1.seriesId,
        seasonId: ep1.seasonId,
        episodeId: ep1.episodeId,
      },
    },
    medEpisodes,
  );
  state = p1Res.state;

  const p2Res = applyCommand(
    state,
    {
      type: 'createProject',
      workspaceId: 'medical-media',
      title: 'CT EP02 — Artifact vs Pathology Cut',
      brief: 'Second episode standalone script scope',
      origin: {
        seriesId: ep2.seriesId,
        seasonId: ep2.seasonId,
        episodeId: ep2.episodeId,
      },
    },
    medEpisodes,
  );
  state = p2Res.state;

  const p1 = findProject(state, p1Res.createdProject!)!;
  const p2 = findProject(state, p2Res.createdProject!)!;

  assert.notEqual(projectKey(p1), projectKey(p2));
  assert.notEqual(portalHref(p1, 'script'), portalHref(p2, 'script'));
  assert.equal(
    episodeProject(state, 'medical-media', { seriesId: ep1.seriesId, episodeId: ep1.episodeId })
      ?.projectId,
    p1.projectId,
  );
  assert.equal(
    episodeProject(state, 'medical-media', { seriesId: ep2.seriesId, episodeId: ep2.episodeId })
      ?.projectId,
    p2.projectId,
  );

  // Pausing EP02 locks only EP02's script route while leaving EP01 editable
  state = applyCommand(state, {
    type: 'transitionProject',
    ref: p2Res.createdProject!,
    expected: p2.revision,
    to: 'Active',
  }).state;
  const p2Active = findProject(state, p2Res.createdProject!)!;
  state = applyCommand(state, {
    type: 'transitionProject',
    ref: p2Res.createdProject!,
    expected: p2Active.revision,
    to: 'Paused',
  }).state;

  assert.equal(canEdit(state, p1Res.createdProject!), true);
  assert.equal(canEdit(state, p2Res.createdProject!), false);
  assert.equal(
    resolvePortalLocation(state, `?workspace=medical-media&project=${p1.projectId}&view=script`)
      .kind,
    'script',
  );
  assert.equal(
    resolvePortalLocation(state, `?workspace=medical-media&project=${p2.projectId}&view=script`)
      .kind,
    'invalid',
  );
});

test('10 · scoped module access withholds foreign demo fixtures and validates workspace/project bindings', () => {
  let state = seedCatalog();

  // Direct standalone demo routes pass unchanged
  assert.equal(evaluateScopedModuleAccess(state, '/studio/execution-hub', '').kind, 'pass');
  assert.equal(evaluateScopedModuleAccess(state, '/channels/publishing', '').kind, 'pass');
  assert.equal(evaluateScopedModuleAccess(state, '/analyze/overview', '').kind, 'pass');

  // Legacy redirects pass untouched so redirect components execute cleanly
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/pre-production/series-studio/episodes',
      '?workspace=vas-workspace&series=vsa',
    ).kind,
    'pass',
  );

  // Supported Series Studio workspaces pass; unsupported workspaces get honest scope boundary
  assert.equal(
    evaluateScopedModuleAccess(state, '/series-studio/builder', '?workspace=vas-workspace').kind,
    'pass',
  );
  const unsupportedSeries = evaluateScopedModuleAccess(
    state,
    '/series-studio/builder',
    '?workspace=history-atlas',
  );
  assert.equal(unsupportedSeries.kind, 'unsupported');
  assert.equal(unsupportedSeries.returnHref, '/home?workspace=history-atlas');
  assert.equal(unsupportedSeries.standaloneHref, '/series-studio/builder');

  // Verified legacy Series -> Script fixture deep-link remains supported
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/pre-production/script',
      '?workspace=vas-workspace&project=vsa&series=vsa&season=vsa-season1&episode=vsa-s1-e02',
    ).kind,
    'pass',
  );

  // Valid portal project visiting Review / Publishing / Performance receives honest unsupported-binding banner
  const reviewAccess = evaluateScopedModuleAccess(
    state,
    '/studio/review-compare',
    '?workspace=history-atlas&project=medieval-trade-maps',
  );
  assert.equal(reviewAccess.kind, 'unsupported');
  assert.equal(reviewAccess.scope, 'project');
  assert.equal(reviewAccess.destinationLabel, 'Review & Compare');
  assert.equal(
    reviewAccess.returnHref,
    '/home?workspace=history-atlas&project=medieval-trade-maps',
  );
  assert.equal(
    reviewAccess.scriptHref,
    '/home?workspace=history-atlas&project=medieval-trade-maps&view=script',
  );
  assert.equal(reviewAccess.standaloneHref, '/studio/review-compare');

  // Paused project hides scriptHref on the banner
  const pausedAccess = evaluateScopedModuleAccess(
    state,
    '/channels/publishing',
    '?workspace=medical-media&project=ecg-rhythm-primer',
  );
  assert.equal(pausedAccess.kind, 'unsupported');
  assert.equal(pausedAccess.scriptHref, undefined);

  // Cross-workspace mismatch and archived targets are blocked as invalid
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/analyze/overview',
      '?workspace=medical-media&project=vsa-ep1-production',
    ).kind,
    'invalid',
  );
  const ws = findWorkspace(state, 'history-atlas')!;
  state = applyCommand(state, {
    type: 'archiveWorkspace',
    workspaceId: ws.workspaceId,
    expected: ws.revision,
  }).state;
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/studio/review-compare',
      '?workspace=history-atlas&project=medieval-trade-maps',
    ).kind,
    'invalid',
  );

  // Global and workspace Projects portal views resolve cleanly
  assert.equal(resolvePortalLocation(seedCatalog(), '?view=projects').kind, 'projects');
  assert.equal(
    resolvePortalLocation(seedCatalog(), '?workspace=history-atlas&view=projects').kind,
    'workspace-projects',
  );
});

test('11 · News signals save to a workspace pre-project inbox without fabricating a projectId and stay isolated per workspace', () => {
  let state = seedCatalog();
  let inbox: WorkspaceInboxItem[] = [];
  const story = sampleStories[2];
  const initialProjectCount = state.projects.length;

  // Saving requires a valid active destination workspace
  assert.throws(() => saveStoryToInbox(state, inbox, '', story), /destination workspace/i);
  assert.throws(
    () => saveStoryToInbox(state, inbox, 'missing-ws', story),
    /destination workspace/i,
  );

  // Save into history-atlas: no project created and no fake projectId attached
  const first = saveStoryToInbox(state, inbox, 'history-atlas', story);
  inbox = first.items;
  assert.equal(first.alreadySaved, false);
  assert.equal(state.projects.length, initialProjectCount);
  assert.equal(first.item.workspaceId, 'history-atlas');
  assert.equal(first.item.signalId, story.id);
  assert.equal(first.item.revision, 1);
  assert.equal(first.item.status, 'saved');
  assert.equal(first.item.promotedProjectId, undefined);
  assert.equal('projectId' in first.item, false);

  // Repeat save in the same workspace is idempotent
  const repeat = saveStoryToInbox(state, inbox, 'history-atlas', story);
  assert.equal(repeat.alreadySaved, true);
  assert.equal(workspaceInboxItems(repeat.items, 'history-atlas').length, 1);

  // Saving the same signal into another workspace remains strictly isolated
  const secondSpace = saveStoryToInbox(state, inbox, 'vas-workspace', story);
  inbox = secondSpace.items;
  assert.equal(secondSpace.alreadySaved, false);
  assert.equal(workspaceInboxItems(inbox, 'history-atlas').length, 1);
  assert.equal(workspaceInboxItems(inbox, 'vas-workspace').length, 1);

  // Removing an unpromoted item works only in its own workspace
  inbox = removeInboxItem(inbox, 'vas-workspace', story.id);
  assert.equal(workspaceInboxItems(inbox, 'vas-workspace').length, 0);
  assert.equal(workspaceInboxItems(inbox, 'history-atlas').length, 1);

  // Archived workspace rejects saving new signals
  const ws = findWorkspace(state, 'history-atlas')!;
  state = applyCommand(state, {
    type: 'archiveWorkspace',
    workspaceId: ws.workspaceId,
    expected: ws.revision,
  }).state;
  assert.throws(
    () => saveStoryToInbox(state, inbox, 'history-atlas', sampleStories[1]),
    /archived/i,
  );
});

test('12 · confirmed promotion creates one Draft project per (workspaceId, sourceSignalId) and blocks duplicate retries even after archive', () => {
  let state = seedCatalog();
  let inbox: WorkspaceInboxItem[] = [];
  const story = sampleStories[2];

  inbox = saveStoryToInbox(state, inbox, 'history-atlas', story).items;
  inbox = saveStoryToInbox(state, inbox, 'vas-workspace', story).items;
  const saved = findInboxItem(inbox, 'history-atlas', story.id)!;

  // Stale revision is rejected
  assert.throws(
    () =>
      promoteInboxItemToProject(state, inbox, {
        workspaceId: 'history-atlas',
        signalId: story.id,
        expectedRevision: 99,
        title: story.suggestedTitle,
        brief: story.suggestedBrief,
      }),
    /Stale inbox signal revision/,
  );

  // First confirmed promotion succeeds cleanly
  const promoted = promoteInboxItemToProject(state, inbox, {
    workspaceId: 'history-atlas',
    signalId: story.id,
    expectedRevision: saved.revision,
    title: 'Editorial Checkpoints Research Cut',
    brief: story.suggestedBrief,
  });
  state = promoted.catalog;
  inbox = promoted.items;

  assert.equal(promoted.project.workspaceId, 'history-atlas');
  assert.equal(promoted.project.status, 'Draft');
  assert.equal(promoted.project.sourceSignalId, story.id);
  assert.equal(promoted.item.status, 'promoted');
  assert.equal(promoted.item.revision, saved.revision + 1);
  assert.equal(promoted.item.promotedProjectId, promoted.project.projectId);

  // Repeated promotion via inbox helper is strictly rejected (both stale and current revision)
  assert.throws(
    () =>
      promoteInboxItemToProject(state, inbox, {
        workspaceId: 'history-atlas',
        signalId: story.id,
        expectedRevision: saved.revision,
        title: 'Duplicate retry',
        brief: story.suggestedBrief,
      }),
    /already promoted/i,
  );
  assert.throws(
    () =>
      promoteInboxItemToProject(state, inbox, {
        workspaceId: 'history-atlas',
        signalId: story.id,
        expectedRevision: promoted.item.revision,
        title: 'Duplicate retry',
        brief: story.suggestedBrief,
      }),
    /already promoted/i,
  );

  // Promoted provenance items cannot be silently deleted from inbox
  assert.throws(() => removeInboxItem(inbox, 'history-atlas', story.id), /provenance/i);

  // Catalog-level sourceSignalId guard blocks duplicate creation even after archiving the promoted project
  state = applyCommand(state, {
    type: 'archiveProject',
    ref: { workspaceId: promoted.project.workspaceId, projectId: promoted.project.projectId },
    expected: promoted.project.revision,
  }).state;
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'createProject',
        workspaceId: 'history-atlas',
        title: 'Duplicate after archive',
        brief: 'Should be blocked by sourceSignalId',
        sourceSignalId: story.id,
      }),
    /already promoted/i,
  );

  // The same signal can still be promoted independently in a DIFFERENT workspace
  const vasSaved = findInboxItem(inbox, 'vas-workspace', story.id)!;
  const vasPromoted = promoteInboxItemToProject(state, inbox, {
    workspaceId: 'vas-workspace',
    signalId: story.id,
    expectedRevision: vasSaved.revision,
    title: 'VAS Checkpoints Cut',
    brief: story.suggestedBrief,
  });
  assert.equal(vasPromoted.project.workspaceId, 'vas-workspace');
  assert.equal(vasPromoted.project.sourceSignalId, story.id);
});

test('13 · promoted session project hands off reviewed questions to Research Lab while enforcing sameScope, approval, and revision gates', () => {
  let state = seedCatalog();
  const story = sampleStories[2];
  const saved = saveStoryToInbox(state, [], 'history-atlas', story);
  const promoted = promoteInboxItemToProject(state, saved.items, {
    workspaceId: 'history-atlas',
    signalId: story.id,
    expectedRevision: saved.item.revision,
    title: 'Editorial Checkpoints Research Cut',
    brief: story.suggestedBrief,
  });
  state = promoted.catalog;
  const ws = findWorkspace(state, 'history-atlas')!;
  const project = promoted.project;
  const skillIds = researchSkills.map((skill) => skill.id);

  // Create clean session-only Research state for history-atlas with zero foreign VSA/CT fixtures
  let researchState = createSessionResearchState(
    { workspaceId: ws.workspaceId, name: ws.name, niche: ws.niche },
    [],
  );
  assert.equal(isStoredResearchState(researchState, skillIds), true);
  assert.equal(researchState.sources.length, 0);
  assert.equal(researchState.claims.length, 0);

  // Cross-workspace project injection into ResearchState is strictly rejected
  assert.throws(
    () =>
      ensureResearchProject(researchState, {
        projectId: 'vsa-ep1-production',
        workspaceId: 'vas-workspace',
        title: 'Foreign project',
      }),
    /Cross-workspace/,
  );

  // Bind the promoted project into history-atlas ResearchState (replaces empty workspace shell cleanly)
  researchState = ensureResearchProject(
    researchState,
    {
      projectId: project.projectId,
      workspaceId: project.workspaceId,
      title: project.title,
      brief: project.brief,
    },
    ws.niche,
  );
  assert.equal(isStoredResearchState(researchState, skillIds), true);
  assert.equal(
    researchState.projects.some((item) => item.id === project.projectId),
    true,
  );
  assert.equal(
    researchState.projects.some((item) => item.id === 'history-atlas-workspace-shell'),
    false,
  );

  // Unapproved brief is rejected by canonical acceptIdeaQuestions
  const unapprovedBrief = prepareProjectResearchBrief({
    project,
    workspaceName: ws.name,
    premise: project.brief,
    audience: 'Documentary editors',
    angle: project.title,
    editorialApproval: 'pending',
  });
  assert.equal(unapprovedBrief.reviewStatus, 'draft');
  assert.throws(
    () => acceptIdeaQuestions(researchState, unapprovedBrief, 'Editorial Reviewer'),
    /Approve the idea premise/,
  );

  // Approved brief still requires a named reviewer and matching workspace/project scope
  const approvedBrief = prepareProjectResearchBrief({
    project,
    workspaceName: ws.name,
    premise: project.brief,
    audience: 'Documentary editors',
    angle: project.title,
    editorialApproval: 'approved',
  });
  assert.equal(approvedBrief.reviewStatus, 'approved');
  assert.equal(approvedBrief.source.workspaceId, 'history-atlas');
  assert.equal(approvedBrief.source.projectId, project.projectId);
  assert.equal(approvedBrief.source.revisionId, String(project.revision));

  assert.throws(() => acceptIdeaQuestions(researchState, approvedBrief, '   '), /Approve/);
  assert.throws(
    () => acceptIdeaQuestions(createResearchFixtures('vas-workspace'), approvedBrief, 'Reviewer'),
    /workspace and project/,
  );

  // Valid scoped, approved, reviewed handoff succeeds and blocks duplicate intake of same revision
  const received = acceptIdeaQuestions(researchState, approvedBrief, 'Editorial Reviewer');
  assert.equal(received.questions.length, 3);
  assert.equal(received.claims.length, 0);
  assert.equal(received.sources.length, 0);
  assert.deepEqual(received.questions[0].origin, approvedBrief.source);
  assert.equal(received.questions[0].reviewer, 'Editorial Reviewer');
  assert.equal(isStoredResearchState(received, skillIds), true);
  assert.throws(
    () => acceptIdeaQuestions(received, approvedBrief, 'Editorial Reviewer'),
    /already received/,
  );

  // Scoped Research Lab route passes for valid history-atlas scope and rejects mismatches/archives
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/pre-production/research',
      `?workspace=history-atlas&project=${project.projectId}`,
    ).kind,
    'pass',
  );
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/pre-production/research/overview',
      '?workspace=history-atlas',
    ).kind,
    'pass',
  );
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/pre-production/research',
      `?workspace=medical-media&project=${project.projectId}`,
    ).kind,
    'invalid',
  );
});
