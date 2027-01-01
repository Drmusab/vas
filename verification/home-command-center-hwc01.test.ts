import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyCommand,
  evaluateWorkspaceHealth,
  exportWorkspaceDna,
  parseWorkspaceDna,
  previewForkWorkspace,
  previewWorkspaceDnaImport,
  seedCatalog,
  type CatalogState,
  type WorkspaceHealthReport,
} from '../src/lib/workspaces/catalog.ts';
import { CalendarRepositoryCore } from '../src/lib/calendar/repository-core.ts';
import { createFixedClock } from '../src/lib/calendar/time.ts';
import {
  buildHomeCommandCenterModel,
  computeElapsedHours,
  isAttentionSnoozed,
} from '../src/lib/workspaces/home-command-center.ts';
import {
  DEFAULT_HOME_PREFS,
  formatHomeDate,
  loadHomePresentationPrefs,
  parseHomePresentationPrefs,
  purgeObsoleteNewsPreferences,
  saveHomePresentationPrefs,
} from '../src/lib/workspaces/home-preferences.ts';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.get(k) ?? null;
    },
    key(i: number) {
      return [...map.keys()][i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, v);
    },
  };
}

test('HWC-01 S1: validated presentation preferences ignore corrupt data and never store decisions', () => {
  const storage = memoryStorage();
  assert.deepEqual(loadHomePresentationPrefs(storage), DEFAULT_HOME_PREFS);

  // Corrupt or hostile input falls back cleanly to validated defaults
  assert.deepEqual(parseHomePresentationPrefs(null), DEFAULT_HOME_PREFS);
  assert.deepEqual(
    parseHomePresentationPrefs({
      homeMode: 'superadmin',
      a11y: { contrast: 'yes', textScale: 'huge', rtl: 1, calendar: 'mars' },
      lastVisitIso: 'not-a-date',
    }),
    DEFAULT_HOME_PREFS,
  );

  // Valid round-trip
  saveHomePresentationPrefs(storage, {
    homeMode: 'review',
    a11y: { contrast: true, textScale: 'large', rtl: true, calendar: 'hijri' },
    lastVisitIso: '2026-05-10T10:00:00.000Z',
  });
  const loaded = loadHomePresentationPrefs(storage);
  assert.equal(loaded.homeMode, 'review');
  assert.equal(loaded.a11y.contrast, true);
  assert.equal(loaded.a11y.textScale, 'large');
  assert.equal(loaded.a11y.rtl, true);
  assert.equal(loaded.a11y.calendar, 'hijri');
  assert.equal(loaded.lastVisitIso, '2026-05-10T10:00:00.000Z');
  assert.ok(formatHomeDate('2026-05-10', 'hijri').includes('2026-05-10'));

  // Obsolete News preference cleanup removes only vas.news* / vas-news* keys and preserves unrelated settings
  storage.setItem('vas.news.filters', '{"topic":"tech"}');
  storage.setItem('vas-news-prefs', '1');
  storage.setItem('vas.workspace-catalog.v1', '{"keep":true}');
  storage.setItem('vas-locale-v1', 'ar');
  const purged = purgeObsoleteNewsPreferences(storage);
  assert.equal(purged, 2);
  assert.equal(storage.getItem('vas.news.filters'), null);
  assert.equal(storage.getItem('vas-news-prefs'), null);
  assert.equal(storage.getItem('vas.workspace-catalog.v1'), '{"keep":true}');
  assert.equal(storage.getItem('vas-locale-v1'), 'ar');
  assert.equal(loadHomePresentationPrefs(storage).homeMode, 'review');
});

test('HWC-01 S1/S2: unified attention projection strictly scopes active workspaces, excludes demo leakage, deduplicates, and honors timezone', () => {
  const catalog = seedCatalog();
  const nowIso = '2026-05-20T12:00:00.000Z';
  const calRepo = new CalendarRepositoryCore([], createFixedClock(nowIso));
  const calSnapshot = calRepo.project(
    { catalog, runwaySchedules: [] },
    { scope: { mode: 'global' }, displayZone: 'Asia/Baghdad', includeUnscheduled: true },
  );
  const healthReports = new Map<string, WorkspaceHealthReport>();
  for (const ws of catalog.workspaces) {
    healthReports.set(
      ws.workspaceId,
      evaluateWorkspaceHealth({
        state: catalog,
        workspaceId: ws.workspaceId,
        today: '2026-05-20',
        nowIso,
        runs: [],
        approvals: [],
        connections: [],
        approvalCoverageComplete: false,
      }),
    );
  }

  const model = buildHomeCommandCenterModel({
    catalog,
    recentProjects: [],
    healthReports,
    calendarSnapshot: calSnapshot,
    calendarConflicts: [],
    calendarAuditLog: [],
    approvals: [
      // In-scope approval
      {
        id: 'APR-LIVE-1',
        operationSnapshotId: 'OP-1',
        workspaceId: 'vas-workspace',
        status: 'pending',
        requestedAt: '2026-05-19T00:00:00.000Z',
      },
      // Foreign demo approval MUST be excluded from active workspace totals
      {
        id: 'APR-DEMO-FOREIGN',
        operationSnapshotId: 'OP-DEMO',
        workspaceId: 'ws-ai-learning-demo',
        status: 'pending',
        requestedAt: '2026-05-18T00:00:00.000Z',
      },
      // Malformed / future timestamp produces null ageHours (unknown != 0)
      {
        id: 'APR-FUTURE',
        operationSnapshotId: 'OP-2',
        workspaceId: 'medical-media',
        status: 'pending',
        requestedAt: '2029-01-01T00:00:00.000Z',
      },
    ],
    approvalReceipts: [],
    runs: [],
    connections: [
      { id: 'CONN-DEMO', workspaceIds: ['ws-ai-learning-demo'], status: 'disconnected' },
      { id: 'CONN-LIVE', workspaceIds: ['vas-workspace'], status: 'unknown' },
    ],
    incidents: [
      {
        id: 'INC-FOREIGN',
        workspaceId: 'ws-ai-learning-demo',
        summary: 'Demo',
        severity: 'critical',
      },
    ],
    readinessSamples: [],
    pendingAutoArchive: [],
    acknowledgedKeys: [],
    snoozes: {},
    persistenceIssue: '',
    hasUnsavedChanges: false,
    nowIso,
    displayZone: 'Asia/Baghdad',
    previousVisitIso: null,
  });

  // Strict scope exclusion of demo workspace items
  assert.equal(model.systemHealth.scopedApprovals.pending, 2);
  assert.equal(model.systemHealth.scopedApprovals.outOfScopeCount, 1);
  assert.equal(model.systemHealth.scopedConnections.total, 1);
  assert.equal(model.systemHealth.scopedConnections.unknown, 1);
  assert.equal(model.systemHealth.scopedConnections.outOfScopeCount, 1);
  assert.equal(model.systemHealth.scopedIncidents, 0);
  assert.ok(!model.allAttentionItems.some((i) => i.sourceEntityId === 'APR-DEMO-FOREIGN'));
  assert.ok(!model.allAttentionItems.some((i) => i.sourceEntityId === 'INC-FOREIGN'));

  // Future/malformed timestamp remains null (unknown, NOT 0)
  const futureApproval = model.allAttentionItems.find((i) => i.sourceEntityId === 'APR-FUTURE');
  assert.ok(futureApproval);
  assert.equal(futureApproval.ageHours, null);
  assert.equal(computeElapsedHours('2029-01-01T00:00:00.000Z', nowIso), null);
  assert.equal(computeElapsedHours('invalid', nowIso), null);

  // No double-counting Health Doctor 'overdue' dimension when canonical overdue milestones are already listed
  assert.ok(!model.allAttentionItems.some((i) => i.id === 'health:vas-workspace:overdue'));
  assert.ok(model.allAttentionItems.some((i) => i.id.startsWith('milestone:vas-workspace:')));

  // First visit Since You Were Away is honest (not fabricated)
  assert.equal(model.sinceAway.available, false);
  assert.equal(model.sinceAway.items.length, 0);
});

test('HWC-01 S2: revision-bound snooze uses canonical workspaceId (never name) and resurfaces on revision bump or expiry', () => {
  const catalog = seedCatalog();
  const ws = catalog.workspaces[0];
  const item = {
    id: `contract:${ws.workspaceId}:unsigned`,
    sourceOwner: 'Workspaces' as const,
    sourceEntityId: 'CTR-1',
    sourceRevision: ws.revision,
    workspaceId: ws.workspaceId,
    workspaceName: ws.name,
    projectId: null,
    projectTitle: null,
    category: 'permission' as const,
    severity: 'warning' as const,
    isSignal: true,
    isHardBlocker: false,
    title: 'Unsigned contract',
    detail: 'Detail',
    reason: 'Reason',
    provenance: 'canonical-catalog' as const,
    observedAtIso: null,
    ageHours: null,
    slaHours: null,
    slaBreached: false,
    dueDay: null,
    actionLabel: 'Sign',
    href: '/home?workspace=vas-workspace',
  };

  const snooze = {
    itemId: item.id,
    workspaceId: ws.workspaceId,
    revisionAtSnooze: 1,
    createdAtIso: '2026-05-20T10:00:00.000Z',
    reason: 'Until revision changes',
  };
  assert.equal(isAttentionSnoozed(item, snooze, catalog, '2026-05-20T12:00:00.000Z'), true);

  // Material revision bump immediately resurfaces item
  assert.equal(
    isAttentionSnoozed({ ...item, sourceRevision: 2 }, snooze, catalog, '2026-05-20T12:00:00.000Z'),
    false,
  );

  // Foreign workspaceId snooze never matches
  assert.equal(
    isAttentionSnoozed(
      item,
      { ...snooze, workspaceId: 'medical-media' },
      catalog,
      '2026-05-20T12:00:00.000Z',
    ),
    false,
  );

  // Time-bound snooze expires accurately
  const timedSnooze = {
    itemId: item.id,
    workspaceId: ws.workspaceId,
    untilIso: '2026-05-21T10:00:00.000Z',
    createdAtIso: '2026-05-20T10:00:00.000Z',
    reason: '24h',
  };
  assert.equal(isAttentionSnoozed(item, timedSnooze, catalog, '2026-05-20T20:00:00.000Z'), true);
  assert.equal(isAttentionSnoozed(item, timedSnooze, catalog, '2026-05-21T10:00:01.000Z'), false);
});

test('HWC-01 S3: Sandbox Fork resets copied projects strictly to Draft, strips contracts/links, and preserves source untouched', () => {
  let state: CatalogState = seedCatalog();
  const now = '2026-05-20T12:00:00.000Z';

  // Mark one project Completed in vas-workspace + set persona & goal
  state = applyCommand(state, {
    type: 'setWorkspaceIdentity',
    workspaceId: 'vas-workspace',
    expected: 1,
    persona: {
      goal: 'Ship clear documentaries',
      audience: 'Technical learners',
      voiceTone: 'technical',
      constraints: ['Cite primary sources'],
    },
    goals: [{ id: 'g1', title: 'Complete 2 episodes', metric: 'completedProjects', target: 2 }],
  }).state;
  state = applyCommand(state, {
    type: 'transitionProject',
    ref: { workspaceId: 'vas-workspace', projectId: 'vsa-ep1-production' },
    expected: 1,
    to: 'Completed',
  }).state;

  const preview = previewForkWorkspace(state, 'vas-workspace');
  assert.equal(preview.targetStatus, 'disposable');
  assert.equal(preview.resetToDraftCount, 1);
  assert.ok(preview.willOmit.some((x) => x.includes('Signed workspace contracts')));

  const forkedRes = applyCommand(state, {
    type: 'forkWorkspace',
    workspaceId: 'vas-workspace',
    expected: 2,
    name: 'VAS Sandbox',
    now,
  });
  const forkId = forkedRes.createdWorkspace!.workspaceId;
  const forkWs = forkedRes.state.workspaces.find((w) => w.workspaceId === forkId)!;
  const forkProjects = forkedRes.state.projects.filter((p) => p.workspaceId === forkId);

  assert.equal(forkWs.status, 'disposable');
  assert.equal(forkWs.contractId, undefined);
  assert.equal(forkWs.persona?.voiceTone, 'technical');
  assert.equal(forkProjects.length, 2);
  // Every copied project MUST be Draft (never inheriting Completed/Active status!) and have no episode origin
  assert.ok(forkProjects.every((p) => p.status === 'Draft'));
  assert.ok(forkProjects.every((p) => p.origin === null));
  assert.ok(forkProjects.every((p) => !p.sourceIdeaId && !p.sourceSignalId));

  // Source workspace & its Completed project remain completely untouched
  const srcProj = forkedRes.state.projects.find(
    (p) => p.workspaceId === 'vas-workspace' && p.projectId === 'vsa-ep1-production',
  )!;
  assert.equal(srcProj.status, 'Completed');
  assert.ok(srcProj.origin !== null);

  // Archived source workspace cannot be forked
  const archived = applyCommand(state, {
    type: 'archiveWorkspace',
    workspaceId: 'history-atlas',
    expected: 1,
    now,
  }).state;
  assert.throws(
    () =>
      applyCommand(archived, {
        type: 'forkWorkspace',
        workspaceId: 'history-atlas',
        expected: 2,
        now,
      }),
    /archived/i,
  );
});

test('HWC-01 S3: Workspace DNA strict parser rejects hostile/smuggled payloads and atomic importWorkspaceDna is all-or-nothing', () => {
  let state = seedCatalog();
  const now = '2026-05-20T12:00:00.000Z';

  // Reject prototype pollution keys
  const protoRes = parseWorkspaceDna(
    '{"schemaVersion":1,"kind":"vas-workspace-dna","workspace":{"name":"X","niche":"Y","tone":"teal","status":"active","ttlDays":null,"__proto__":{"polluted":true}},"contract":null,"projects":[]}',
  );
  assert.equal(protoRes.ok, false);

  // Reject smuggled contract signatures / immutable contractId
  const smuggled = parseWorkspaceDna(
    JSON.stringify({
      schemaVersion: 1,
      kind: 'vas-workspace-dna',
      exportedAt: now,
      workspace: { name: 'Bad', niche: 'Test', tone: 'teal', status: 'active', ttlDays: null },
      contract: {
        contractId: 'CTR-STOLEN',
        signature: { signerLabel: 'fake' },
        owner: { name: 'A', role: 'B', contact: 'C' },
        isolation: 'isolated',
        effectiveFrom: '2026-05-01',
      },
      projects: [],
    }),
  );
  assert.equal(smuggled.ok, false);

  // Valid export -> parse -> preview -> atomic import
  state = applyCommand(state, {
    type: 'setWorkspaceIdentity',
    workspaceId: 'vas-workspace',
    expected: 1,
    persona: {
      goal: 'Editorial rigor',
      audience: 'Creators',
      voiceTone: 'formal',
      constraints: ['No hype'],
    },
    goals: [{ id: 'g1', title: 'Publish plan', metric: 'publicationTargets', target: 4 }],
  }).state;
  const exported = exportWorkspaceDna(state, 'vas-workspace');
  const parsed = parseWorkspaceDna(JSON.stringify(exported));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  // Duplicate destination name fails preview & atomic command leaves catalog 100% unchanged
  const badPreview = previewWorkspaceDnaImport(state, parsed.dna, {
    name: 'VAS Creative Workspace',
    status: 'active',
  });
  assert.equal(badPreview.valid, false);
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'importWorkspaceDna',
        dna: parsed.dna,
        name: 'VAS Creative Workspace',
        status: 'active',
        now,
      }),
    /already exists/i,
  );

  // Contract capacity violation blocks entire import atomically (zero partial workspace created!)
  const overCapDna = {
    ...parsed.dna,
    contract: {
      owner: { name: 'Lead', role: 'Producer', contact: 'lead@vas.local' },
      isolation: 'isolated' as const,
      effectiveFrom: '2026-05-01',
      resources: {
        maxProjects: 1,
        maxActiveProjects: 1,
        storageQuotaMb: 256,
        allowedChannels: [],
        allowedAgentFamilies: [],
      },
    },
  };
  const overCapPreview = previewWorkspaceDnaImport(state, overCapDna, {
    name: 'Should Not Exist',
    status: 'active',
  });
  assert.equal(overCapPreview.valid, false);
  const beforeWsCount = state.workspaces.length;
  const beforeProjCount = state.projects.length;
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'importWorkspaceDna',
        dna: overCapDna,
        name: 'Should Not Exist',
        status: 'active',
        now,
      }),
    /exceeds/i,
  );
  assert.equal(state.workspaces.length, beforeWsCount);
  assert.equal(state.projects.length, beforeProjCount);

  // Valid atomic import succeeds cleanly with all imported projects in Draft
  const imported = applyCommand(state, {
    type: 'importWorkspaceDna',
    dna: parsed.dna,
    name: 'Imported Editorial Studio',
    status: 'active',
    now,
  });
  const newWsId = imported.createdWorkspace!.workspaceId;
  const newWs = imported.state.workspaces.find((w) => w.workspaceId === newWsId)!;
  const newProjs = imported.state.projects.filter((p) => p.workspaceId === newWsId);
  assert.equal(newWs.persona?.goal, 'Editorial rigor');
  assert.equal(newWs.goals?.length, 1);
  assert.equal(newProjs.length, 2);
  assert.ok(newProjs.every((p) => p.status === 'Draft'));
});

test('HWC-01 S3: setWorkspaceIdentity enforces bounds, contract writability, and stale revision rejection', () => {
  const state = seedCatalog();
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'setWorkspaceIdentity',
        workspaceId: 'vas-workspace',
        expected: 99,
        persona: { goal: 'Ok', audience: 'Ok', voiceTone: 'neutral', constraints: [] },
        goals: [],
      }),
    /changed|revision/i,
  );
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'setWorkspaceIdentity',
        workspaceId: 'vas-workspace',
        expected: 1,
        persona: { goal: 'x'.repeat(300), audience: 'Ok', voiceTone: 'neutral', constraints: [] },
        goals: [],
      }),
    /at most 280/i,
  );
});
