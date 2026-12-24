import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activeContract,
  contractHistory,
  auditOf,
  contractFingerprint,
  canonicalContractJson,
  signContractLocal,
  verifyContractLocal,
  contractAllowsChannel,
  contractAllowsAgentFamily,
  defaultWorkspaceContextPolicy,
  validateWorkspaceContextPolicy,
  type ContractDraft,
} from '../src/lib/workspaces/catalog.ts';

const NOW = '2026-12-24T12:00:00.000Z';
const draft: ContractDraft = {
  owner: { name: 'د. مصعب', role: 'owner', contact: 'owner@example.com' },
  isolation: 'isolated',
  effectiveFrom: '2026-12-24',
  resources: { maxProjects: 2, maxActiveProjects: 1 },
};
function withContract() {
  return applyCommand(seedCatalog(), {
    type: 'createWorkspace',
    name: 'مساحة تعاقدية',
    niche: 'تجربة',
    contract: draft,
    now: NOW,
  });
}

test('creation attaches an unsigned contract + audit entry', () => {
  const { state, createdWorkspace } = withContract();
  const c = activeContract(state, createdWorkspace!.workspaceId)!;
  assert.equal(c.status, 'active');
  assert.equal(c.signature, null);
  assert.equal(c.fingerprint, contractFingerprint(c));
  assert.equal(auditOf(state).at(-1)!.action, 'created');
});

test('fingerprint is deterministic and excludes signature/status', () => {
  const { state, createdWorkspace } = withContract();
  const c = activeContract(state, createdWorkspace!.workspaceId)!;
  const signed = { ...c, fingerprint: 'different', status: 'suspended' as const };
  assert.equal(contractFingerprint(signed), c.fingerprint);
  assert.ok(!canonicalContractJson(c).includes('signature'));
});

test('contract caps are enforced on createProject and Draft→Active', () => {
  const { state, createdWorkspace } = withContract();
  const wsId = createdWorkspace!.workspaceId;
  let s = applyCommand(state, {
    type: 'createProject',
    workspaceId: wsId,
    title: 'أ',
    brief: 'ب',
  }).state;
  s = applyCommand(s, { type: 'createProject', workspaceId: wsId, title: 'ج', brief: 'د' }).state;
  assert.throws(
    () => applyCommand(s, { type: 'createProject', workspaceId: wsId, title: 'هـ', brief: 'و' }),
    /Contract limit/,
  );
  const p1 = s.projects.find((p) => p.workspaceId === wsId)!;
  s = applyCommand(s, {
    type: 'transitionProject',
    ref: p1,
    expected: p1.revision,
    to: 'Active',
  }).state;
  const p2 = s.projects.find((p) => p.workspaceId === wsId && p.projectId !== p1.projectId)!;
  assert.throws(
    () =>
      applyCommand(s, { type: 'transitionProject', ref: p2, expected: p2.revision, to: 'Active' }),
    /active projects max/,
  );
});

test('amendment branches a new immutable version with reason and supersedes chain', () => {
  const { state, createdWorkspace } = withContract();
  const wsId = createdWorkspace!.workspaceId;
  const ws = state.workspaces.find((w) => w.workspaceId === wsId)!;
  const old = activeContract(state, wsId)!;
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'amendWorkspaceContract',
        workspaceId: wsId,
        expected: ws.revision,
        draft,
        reason: '',
        now: NOW,
      }),
    /written reason/,
  );
  const amended = applyCommand(state, {
    type: 'amendWorkspaceContract',
    workspaceId: wsId,
    expected: ws.revision,
    draft: { ...draft, resources: { maxProjects: 9 } },
    reason: 'توسعة الحملة',
    now: NOW,
  }).state;
  const next = activeContract(amended, wsId)!;
  assert.equal(next.amendment, 1);
  assert.equal(next.supersedes, old.contractId);
  assert.equal(next.resources.maxProjects, 9);
  const oldAfter = contractHistory(amended, wsId).find((c) => c.contractId === old.contractId)!;
  assert.equal(oldAfter.status, 'amended');
  assert.equal(oldAfter.resources.maxProjects, 2); // الشروط لم تتغير
  assert.equal(auditOf(amended).at(-1)!.action, 'amended');
});

test('suspended contract makes the workspace read-only; terminated is final', () => {
  const { state, createdWorkspace } = withContract();
  const wsId = createdWorkspace!.workspaceId;
  let s = applyCommand(state, {
    type: 'createProject',
    workspaceId: wsId,
    title: 'أ',
    brief: 'ب',
  }).state;
  const p = s.projects.find((x) => x.workspaceId === wsId)!;
  const ws = s.workspaces.find((w) => w.workspaceId === wsId)!;
  assert.equal(canEdit(s, p), true);
  s = applyCommand(s, {
    type: 'setContractStatus',
    workspaceId: wsId,
    expected: ws.revision,
    to: 'suspended',
    reason: 'نزاع ملكية',
    now: NOW,
  }).state;
  assert.equal(canEdit(s, p), false);
  const ws2 = s.workspaces.find((w) => w.workspaceId === wsId)!;
  s = applyCommand(s, {
    type: 'setContractStatus',
    workspaceId: wsId,
    expected: ws2.revision,
    to: 'terminated',
    reason: 'إنهاء',
    now: NOW,
  }).state;
  const ws3 = s.workspaces.find((w) => w.workspaceId === wsId)!;
  assert.throws(
    () =>
      applyCommand(s, {
        type: 'setContractStatus',
        workspaceId: wsId,
        expected: ws3.revision,
        to: 'active',
        reason: 'عودة',
        now: NOW,
      }),
    /Invalid contract transition/,
  );
});

test('audit log is append-only and signature cannot be attached twice', async () => {
  const { state, createdWorkspace } = withContract();
  const wsId = createdWorkspace!.workspaceId;
  const c = activeContract(state, wsId)!;
  const sig = await signContractLocal(c, 'Declared owner', NOW);
  assert.equal(sig.publicKeyJwk.d, undefined);
  const command = {
    type: 'attachContractSignature' as const,
    workspaceId: wsId,
    contractId: c.contractId,
    signature: sig,
  };
  await assert.rejects(
    applyCommand(state, { ...command, signature: { ...sig, digestSha256: '0'.repeat(64) } }),
    /verification failed/,
  );
  const { state: signed } = await applyCommand(state, command);
  const attached = activeContract(signed, wsId)!;
  assert.deepEqual(await verifyContractLocal(attached), {
    fingerprintOk: true,
    digestOk: true,
    signatureOk: true,
  });
  const tampered = { ...attached, resources: { ...attached.resources, maxProjects: 99 } };
  assert.deepEqual(await verifyContractLocal(tampered), {
    fingerprintOk: false,
    digestOk: false,
    signatureOk: false,
  });
  assert.deepEqual(auditOf(signed).slice(0, -1), auditOf(state));
  assert.equal(auditOf(signed).length, auditOf(state).length + 1);
  await assert.rejects(applyCommand(signed, command), /cannot receive/);
  assert.equal(contractAllowsChannel(signed, wsId, 'youtube'), true);
  assert.equal(contractAllowsChannel(signed, wsId, 'other'), false);
  assert.equal(contractAllowsAgentFamily(signed, wsId, 'research'), true);
  assert.equal(contractAllowsAgentFamily(signed, wsId, 'other'), false);
});

test('draft validation rejects bad owner and ranges', () => {
  assert.throws(
    () =>
      applyCommand(seedCatalog(), {
        type: 'createWorkspace',
        name: 'س',
        niche: 'ن',
        contract: { ...draft, owner: { name: '', role: 'x', contact: 'y' } },
        now: NOW,
      }),
    /owner requires/,
  );
  assert.throws(
    () =>
      applyCommand(seedCatalog(), {
        type: 'createWorkspace',
        name: 'س2',
        niche: 'ن',
        contract: { ...draft, resources: { maxProjects: 1, maxActiveProjects: 5 } },
        now: NOW,
      }),
    /exceeds/,
  );
});
import {
  applyCommand,
  calendarAgenda,
  canEdit,
  createLatestLoader,
  effectiveWorkspaceState,
  evaluateWorkspaceHealth,
  episodeLinkHealth,
  episodeProject,
  expiredWorkspaces,
  findProject,
  findWorkspace,
  formatCalendarDay,
  isCalendarDay,
  overdueMilestones,
  percentile,
  projectKey,
  sampleStories,
  seedCatalog,
  defaultWorkspaceSlo,
  resolveWorkspaceSlo,
  transitions,
  ttlDaysRemaining,
  type EpisodeOption,
  type RunHealthSample,
  type WorkspaceHealthInput,
} from '../src/lib/workspaces/catalog.ts';
import {
  episodeHref,
  evaluateScopedModuleAccess,
  portalHref,
  resolvePortalLocation,
} from '../src/lib/workspaces/navigation.ts';
import { resumableHref, resumeHref } from '../src/lib/workspaces/visual-memory.ts';
import {
  applyBundleImport,
  exportProjectBundle,
  inspectBundleImport,
  parseProjectBundle,
} from '../src/lib/workspaces/bundle.ts';
import {
  buildScopedRunwaySchedule,
  createSeededScopedRunwaySchedules,
  projectRunwayCalendarEntries,
  upsertScopedRunwaySchedule,
} from '../src/lib/workspaces/runway-calendar.ts';
import { appendScopeQuery, navigationForScope } from '../src/lib/data/navigation.ts';
import { newBlock, snapshot as makeScriptSnapshot, type Draft } from '../src/lib/script/models.ts';
import {
  findInboxItem,
  prepareProjectResearchBrief,
  promoteInboxItemToProject,
  removeInboxItem,
  saveStoryToInbox,
  workspaceInboxItems,
  type WorkspaceInboxItem,
} from '../src/lib/workspaces/inbox.ts';
import { createSessionTranscriptBundle } from '../src/lib/transcript/fixtures.ts';
import { createSessionNarrativeData } from '../src/lib/narrative/fixtures.ts';
import { detectStaleNarrativeAnchors } from '../src/lib/narrative/domain.ts';
import { createSessionKeyMomentsProject } from '../src/lib/key-moments/fixtures.ts';
import { createSessionScenesBundle } from '../src/lib/scenes-topics/fixtures.ts';
import { createSessionTeachingFlow } from '../src/lib/teaching-flow/fixtures.ts';
import { createSessionDiagnostics } from '../src/lib/story-diagnostics/fixtures.ts';
import { createSessionCompareSnapshots } from '../src/lib/compare-versions/fixtures.ts';
import { compare as compareStorySnapshots } from '../src/lib/compare-versions/compare.ts';
import { createSessionStoryboard } from '../src/lib/storyboard/fixtures.ts';
import { emptyPanel } from '../src/lib/storyboard/models.ts';
import { review as reviewStoryboardPanel } from '../src/lib/storyboard/planning.ts';
import { createSessionShotList } from '../src/lib/shot-list/fixtures.ts';
import { create as createShot } from '../src/lib/shot-list/commands.ts';
import { createSessionBlueprint } from '../src/lib/blueprint/fixtures.ts';
import {
  Repository as BlueprintRepository,
  create as createBlueprintNode,
  link as linkBlueprintNodes,
  origin as addBlueprintOrigin,
  review as reviewBlueprintNode,
  saveCriterion,
} from '../src/lib/blueprint/repository.ts';
import {
  compile as compileBlueprint,
  serialize as serializeBlueprint,
} from '../src/lib/blueprint/compiler.ts';
import { createSessionRunway } from '../src/lib/runway/fixtures.ts';
import { intake as intakeRunwayContract } from '../src/lib/runway/contracts.ts';
import {
  imported as importedRunwayRepo,
  manifest as runwayManifest,
  readCapacity,
} from '../src/lib/runway/repository.ts';
import { assessment as assessRunway } from '../src/lib/runway/analysis.ts';
import { createSessionReadiness } from '../src/lib/readiness/repository.ts';
import { importPackage as importReadinessPackage } from '../src/lib/readiness/intake.ts';
import { packageIssues } from '../src/lib/integration/packages.ts';
import { projectRows } from '../src/lib/integration/graph.ts';
import { ownerUrl, readLink } from '../src/lib/integration/links.ts';
import { resolve, ReviewQueue } from '../src/lib/integration/review.ts';
import { reviewResearchClaim, reviseResearchSource } from '../src/lib/research/domain.ts';
import { createSessionLibraryDataset } from '../src/lib/library/fixtures.ts';
import { evaluateRightsContext, getDefaultRightsContext } from '../src/lib/library/rights.ts';
import { createSessionMediaIntelligenceDataset } from '../src/lib/media-intelligence/fixtures.ts';
import { checkIndexFreshness } from '../src/lib/media-intelligence/indexHealth.ts';
import { createSessionTemplatesDataset } from '../src/lib/templates/fixtures.ts';
import { evaluateCompatibility } from '../src/lib/templates/compatibility.ts';
import {
  NODE_DEFINITIONS,
  PARAMETER_SCHEMAS,
  SUBGRAPH_MANIFESTS,
  createSessionCreativeWorkflowsDataset,
} from '../src/lib/creative-workflows/fixtures.ts';
import {
  RUNTIME_CAPABILITY_DESCRIPTORS,
  resolveCreativeSkillDescriptors,
} from '../src/lib/creative-workflows/skills-adapters.ts';
import {
  prepareExecutionPlan,
  propagateStaleState,
  validateGraph,
} from '../src/lib/creative-workflows/services.ts';
import { simulatePlanOutputs } from '../src/lib/creative-workflows/execution.ts';
import { createSessionStudioDataset } from '../src/lib/studio/fixtures.ts';
import {
  evaluateDeliveryEligibility,
  validateAssetReferences,
} from '../src/lib/studio/services.ts';
import { createChannelsFixtureDataset } from '../src/lib/channels/fixtures.ts';
import {
  evaluateReadinessForDownstream,
  extractScopedReleaseEvidence,
  invalidateScopedChannelReleasesOnDrift,
  stageStudioDeliverableIntoChannelsDataset,
  validateStudioDeliverableForChannels,
  type StudioDeliverableRef,
} from '../src/lib/channels/scoped-bridge.ts';
import { evaluateReleaseGates } from '../src/lib/channels/engine.ts';
import {
  aggregateMetricObservations,
  resolveMetricDefinition,
} from '../src/lib/analyze/metric-baseline-engine.ts';
import { METRIC_DEFINITIONS } from '../src/lib/analyze/fixtures.ts';
import {
  buildScopedExperimentHypothesisDraft,
  buildScopedLearningCandidateDraft,
  buildScopedStrategyEvidenceRef,
  projectScopedPublicationFromReleaseRef,
  summarizeScopedReleaseEvidence,
} from '../src/lib/analyze/scoped-release-evidence.ts';
import { createSessionDesk } from '../src/lib/strategy/fixtures.ts';
import {
  calculateFinancialScenario,
  display as displayAmount,
} from '../src/lib/strategy/economics.ts';
import { createAiSystemFixtureDataset } from '../src/lib/ai-system/fixtures.ts';
import {
  computeOperationFingerprint,
  validateExecutionGrant,
} from '../src/lib/ai-system/engines.ts';
import {
  buildScopedContextItems,
  buildScopedExecutionProposal,
  buildScopedMemoryCandidate,
  evaluateScopedContextFirewall,
} from '../src/lib/ai-system/scoped-context.ts';
import { identity } from '../src/lib/types/production.ts';
import { createSeriesFixtures, createSessionSeriesState } from '../src/lib/series/fixtures.ts';
import { isStoredSeriesState } from '../src/lib/series/domain.ts';
import { MockSeriesResearchAdapter } from '../src/lib/series/services.ts';
import { createSeasonValidationContext } from '../src/lib/series/validators.ts';
import {
  createResearchFixtures,
  createSessionResearchState,
  ensureResearchProject,
} from '../src/lib/research/fixtures.ts';
import { acceptIdeaQuestions } from '../src/lib/research/idea-intake.ts';
import { isStoredResearchState } from '../src/lib/research/domain.ts';
import { researchSkills } from '../src/lib/ai-system/registry.generated.ts';
import {
  assertIdeaInWorkspace,
  createDemoIdeasState,
  createIdeaRecord,
  createScopedIdeasState,
  promoteIdeaToProject,
  reconcileIdeasSnapshotWithPromotions,
} from '../src/lib/data/ideas.scoped.ts';
import { prepareResearchBrief } from '../src/lib/data/ideas.handoff.ts';
import { reviseIdea } from '../src/lib/data/ideas.state.ts';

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

  // Script view on Paused project resolves in read-only mode (edits blocked, draft/export readable)
  const paused = state.projects.find((p) => p.status === 'Paused')!;
  const lockedScript = resolvePortalLocation(
    state,
    `?workspace=${paused.workspaceId}&project=${paused.projectId}&view=script`,
  );
  assert.equal(lockedScript.kind, 'script');
  assert.equal(lockedScript.readOnly, true);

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
  const p1Loc = resolvePortalLocation(
    state,
    `?workspace=medical-media&project=${p1.projectId}&view=script`,
  );
  assert.equal(p1Loc.kind, 'script');
  assert.equal(p1Loc.readOnly, false);
  const p2Loc = resolvePortalLocation(
    state,
    `?workspace=medical-media&project=${p2.projectId}&view=script`,
  );
  assert.equal(p2Loc.kind, 'script');
  assert.equal(p2Loc.readOnly, true);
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

  // Series Studio natively supports any active session workspace (built-in fixtures or generic session workspaces)
  assert.equal(
    evaluateScopedModuleAccess(state, '/series-studio/builder', '?workspace=vas-workspace').kind,
    'pass',
  );
  assert.equal(
    evaluateScopedModuleAccess(state, '/series-studio/builder', '?workspace=history-atlas').kind,
    'pass',
  );
  const missingSeriesWorkspace = evaluateScopedModuleAccess(
    state,
    '/series-studio/builder',
    '?workspace=missing-ws',
  );
  assert.equal(missingSeriesWorkspace.kind, 'invalid');
  assert.equal(missingSeriesWorkspace.title, 'Workspace unavailable');

  const archivedHistory = applyCommand(state, {
    type: 'archiveWorkspace',
    workspaceId: 'history-atlas',
    expected: findWorkspace(state, 'history-atlas')!.revision,
  }).state;
  const archivedSeriesAccess = evaluateScopedModuleAccess(
    archivedHistory,
    '/series-studio/builder',
    '?workspace=history-atlas',
  );
  assert.equal(archivedSeriesAccess.kind, 'invalid');
  assert.equal(archivedSeriesAccess.title, 'Workspace archived');

  const wrongWorkspaceProjectSeries = evaluateScopedModuleAccess(
    state,
    '/series-studio/builder',
    '?workspace=history-atlas&project=vsa',
  );
  assert.equal(wrongWorkspaceProjectSeries.kind, 'invalid');
  assert.equal(wrongWorkspaceProjectSeries.title, 'Project unavailable');

  // Verified legacy Series -> Script fixture deep-link remains supported
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/pre-production/script',
      '?workspace=vas-workspace&project=vsa&series=vsa&season=vsa-season1&episode=vsa-s1-e02',
    ).kind,
    'pass',
  );

  // Valid portal project visiting Studio Review & Compare (Slice 5), Channels Publishing (Slice 6A),
  // and Analytics / Strategy (Slice 6B) passes natively, while AI System remains on ScopeSupportBanner until Slice 6C.
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/studio/review-compare',
      '?workspace=history-atlas&project=medieval-trade-maps',
    ).kind,
    'pass',
  );
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/channels/publishing',
      '?workspace=history-atlas&project=medieval-trade-maps',
    ).kind,
    'pass',
  );
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/analyze/overview',
      '?workspace=history-atlas&project=medieval-trade-maps',
    ).kind,
    'pass',
  );
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/strategy/doctrine-positioning',
      '?workspace=history-atlas&project=medieval-trade-maps',
    ).kind,
    'pass',
  );
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/ai-system/command-center',
      '?workspace=history-atlas&project=medieval-trade-maps',
    ).kind,
    'pass',
  );
  const settingsAccess = evaluateScopedModuleAccess(
    state,
    '/settings',
    '?workspace=history-atlas&project=medieval-trade-maps',
  );
  assert.equal(settingsAccess.kind, 'unsupported');
  assert.equal(settingsAccess.scope, 'project');
  assert.equal(
    settingsAccess.returnHref,
    '/home?workspace=history-atlas&project=medieval-trade-maps',
  );
  assert.equal(
    settingsAccess.scriptHref,
    '/home?workspace=history-atlas&project=medieval-trade-maps&view=script',
  );
  assert.equal(settingsAccess.standaloneHref, '/settings');

  // Paused project hides scriptHref on the banner
  const pausedAccess = evaluateScopedModuleAccess(
    state,
    '/settings',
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

test('14 · locked Paused, Completed, and Cancelled projects open Script in read-only mode while mutations remain blocked', () => {
  let state = seedCatalog();
  const ref = { workspaceId: 'history-atlas', projectId: 'medieval-trade-maps' };
  let proj = findProject(state, ref)!;

  // Draft -> editable script
  const draftLoc = resolvePortalLocation(
    state,
    `?workspace=${ref.workspaceId}&project=${ref.projectId}&view=script`,
  );
  assert.equal(draftLoc.kind, 'script');
  assert.equal(draftLoc.readOnly, false);

  // Active -> editable script
  state = applyCommand(state, {
    type: 'transitionProject',
    ref,
    expected: proj.revision,
    to: 'Active',
  }).state;
  proj = findProject(state, ref)!;
  const activeLoc = resolvePortalLocation(
    state,
    `?workspace=${ref.workspaceId}&project=${ref.projectId}&view=script`,
  );
  assert.equal(activeLoc.kind, 'script');
  assert.equal(activeLoc.readOnly, false);

  // Paused -> read-only script, domain mutations still blocked
  state = applyCommand(state, {
    type: 'transitionProject',
    ref,
    expected: proj.revision,
    to: 'Paused',
  }).state;
  proj = findProject(state, ref)!;
  assert.equal(canEdit(state, ref), false);
  const pausedLoc = resolvePortalLocation(
    state,
    `?workspace=${ref.workspaceId}&project=${ref.projectId}&view=script`,
  );
  assert.equal(pausedLoc.kind, 'script');
  assert.equal(pausedLoc.readOnly, true);

  // Completed -> read-only script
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
  const completedLoc = resolvePortalLocation(
    state,
    `?workspace=${ref.workspaceId}&project=${ref.projectId}&view=script`,
  );
  assert.equal(completedLoc.kind, 'script');
  assert.equal(completedLoc.readOnly, true);

  // Cancelled -> read-only script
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
  const cancelledLoc = resolvePortalLocation(
    state,
    `?workspace=${ref.workspaceId}&project=${ref.projectId}&view=script`,
  );
  assert.equal(cancelledLoc.kind, 'script');
  assert.equal(cancelledLoc.readOnly, true);

  // Archived project still blocked as invalid
  state = applyCommand(state, {
    type: 'archiveProject',
    ref,
    expected: proj.revision,
  }).state;
  assert.equal(
    resolvePortalLocation(
      state,
      `?workspace=${ref.workspaceId}&project=${ref.projectId}&view=script`,
    ).kind,
    'invalid',
  );
});

test('15 · Project Bundle v1 export/import validates schema strictly and blocks silent overwrites via conflict preview', () => {
  const state = seedCatalog();
  const ws = findWorkspace(state, 'history-atlas')!;
  const project = findProject(state, {
    workspaceId: 'history-atlas',
    projectId: 'medieval-trade-maps',
  })!;

  const sampleDraft: Draft = {
    id: 'DRAFT-1',
    documentId: JSON.stringify([ws.workspaceId, project.projectId, 'script']),
    project: project.projectId,
    workspace: ws.workspaceId,
    title: project.title,
    number: 1,
    label: 'Draft v1',
    parent: null,
    revision: 2,
    context: {
      format: 'Video essay',
      genre: 'History',
      audience: 'Documentary viewers',
      language: 'Auto',
      style: '',
      voice: '',
      objective: project.brief,
      promise: '',
      series: '',
      structure: '',
      budget: 480,
      wpm: 145,
      rates: {},
    },
    sections: [
      {
        id: 'SEC-1',
        title: 'Opening',
        status: 'Draft',
        beats: [],
        blocks: [newBlock('SB-001', 'Narration', 'Caravan routes connected river ports.')],
      },
    ],
    terms: [],
    proposals: [],
    events: [],
    comments: [],
  };
  const snap = makeScriptSnapshot(sampleDraft, 'SNAP-1', 'Export checkpoint');

  // Export and round-trip parse
  const exported = exportProjectBundle(ws, project, {
    draft: sampleDraft,
    history: [snap],
    sources: [],
  });
  assert.equal(exported.schemaVersion, 1);
  assert.equal(exported.kind, 'vas-project-bundle');

  const parsed = parseProjectBundle(JSON.stringify(exported));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) throw new Error('Expected valid bundle');

  // Schema rejection cases
  assert.equal(parseProjectBundle('{invalid json').ok, false);
  assert.equal(parseProjectBundle({ ...exported, schemaVersion: 2 }).ok, false);
  assert.equal(parseProjectBundle({ ...exported, kind: 'wrong-kind' }).ok, false);
  assert.equal(
    parseProjectBundle({
      ...exported,
      project: {
        ...exported.project,
        milestones: [{ id: 'm1', kind: 'Review', date: '2026-02-30', note: 'Bad date' }],
      },
    }).ok,
    false,
  );
  assert.equal(
    parseProjectBundle({
      ...exported,
      script: { draft: { id: 'bad' }, history: [], sources: [] },
    }).ok,
    false,
  );

  // Conflict preview inside the same workspace blocks silent overwrite
  const conflictPreview = inspectBundleImport(state, parsed.bundle, 'history-atlas');
  assert.equal(conflictPreview.hasBlockingConflict, true);
  assert.ok(conflictPreview.conflicts.some((c) => c.kind === 'project-id' && c.blocking));
  assert.deepEqual(conflictPreview.allowedResolutions, ['skip', 'rename-as-new']);
  assert.throws(
    () =>
      applyBundleImport(state, parsed.bundle, {
        targetWorkspaceId: 'history-atlas',
        resolution: 'import',
      }),
    /silent overwrite is disabled/i,
  );

  // Skip leaves catalog untouched
  const skipped = applyBundleImport(state, parsed.bundle, {
    targetWorkspaceId: 'history-atlas',
    resolution: 'skip',
  });
  assert.equal(skipped.skipped, true);
  assert.equal(skipped.catalog.projects.length, state.projects.length);

  // Rename-as-new creates distinct projectId and re-scopes script draft cleanly
  const renamed = applyBundleImport(state, parsed.bundle, {
    targetWorkspaceId: 'history-atlas',
    resolution: 'rename-as-new',
    newTitle: 'Trade Routes — Imported Copy',
  });
  assert.equal(renamed.skipped, false);
  assert.ok(renamed.importedProject);
  assert.notEqual(renamed.importedProject!.projectId, project.projectId);
  assert.equal(renamed.importedProject!.title, 'Trade Routes — Imported Copy');
  assert.equal(renamed.importedProject!.milestones.length, project.milestones.length);
  assert.ok(renamed.importedScript);
  assert.equal(renamed.importedScript!.draft.workspace, 'history-atlas');
  assert.equal(renamed.importedScript!.draft.project, renamed.importedProject!.projectId);
  assert.equal(renamed.importedScript!.history.length, 1);

  // Clean workspace import with no conflicts preserves original projectId
  const cleanPreview = inspectBundleImport(state, parsed.bundle, 'medical-media');
  assert.equal(cleanPreview.hasBlockingConflict, false);
  assert.ok(cleanPreview.allowedResolutions.includes('import'));
  const cleanImported = applyBundleImport(state, parsed.bundle, {
    targetWorkspaceId: 'medical-media',
    resolution: 'import',
  });
  assert.equal(cleanImported.importedProject?.workspaceId, 'medical-media');
  assert.equal(cleanImported.importedProject?.projectId, project.projectId);
  assert.equal(cleanImported.importedScript?.draft.workspace, 'medical-media');
});

test('16 · Calendar projects read-only Runway schedule items strictly by (workspaceId, projectId)', () => {
  let state = seedCatalog();
  const schedules = createSeededScopedRunwaySchedules();

  const globalEntries = projectRunwayCalendarEntries(state, schedules);
  assert.ok(globalEntries.length > 0);
  assert.ok(globalEntries.every((entry) => entry.source === 'runway' && entry.readOnly === true));
  assert.ok(
    globalEntries.every(
      (entry) =>
        entry.workspaceId === 'vas-workspace' &&
        entry.projectId === 'vsa-ep1-production' &&
        isCalendarDay(entry.date) &&
        entry.runwayHref ===
          '/pre-production/production-plan/runway?workspace=vas-workspace&project=vsa-ep1-production',
    ),
  );
  assert.ok(globalEntries.some((entry) => entry.itemKind === 'Runway milestone'));

  // Workspace filtering isolates Runway overlays strictly to matching workspace
  assert.equal(
    projectRunwayCalendarEntries(state, schedules, 'vas-workspace').length,
    globalEntries.length,
  );
  assert.equal(projectRunwayCalendarEntries(state, schedules, 'medical-media').length, 0);
  assert.equal(projectRunwayCalendarEntries(state, schedules, 'history-atlas').length, 0);

  // Foreign unmatched schedule never leaks into Calendar
  const foreignSchedule = {
    ...schedules[0],
    workspaceId: 'history-atlas',
    projectId: 'non-existent-project',
  };
  assert.equal(projectRunwayCalendarEntries(state, [foreignSchedule]).length, 0);

  // Completing the bound project hides its Runway overlay from active Calendar
  const boundRef = { workspaceId: 'vas-workspace', projectId: 'vsa-ep1-production' };
  const bound = findProject(state, boundRef)!;
  state = applyCommand(state, {
    type: 'transitionProject',
    ref: boundRef,
    expected: bound.revision,
    to: 'Completed',
  }).state;
  assert.equal(projectRunwayCalendarEntries(state, schedules).length, 0);
});

test('17 · scoped Review, Publishing, and Performance entry points pass (workspaceId, projectId, revision) and render honest ScopeSupportBanner gates', () => {
  let state = seedCatalog();
  const ref = { workspaceId: 'history-atlas', projectId: 'medieval-trade-maps' };
  const initialProj = findProject(state, ref)!;
  state = applyCommand(state, {
    type: 'updateProject',
    ref,
    expected: initialProj.revision,
    title: initialProj.title,
    brief: 'Updated brief for revision 2',
  }).state;
  const proj = findProject(state, ref)!;
  assert.equal(proj.revision, 2);

  // appendScopeQuery & Project-scope sidebar include workspace, project, and revision
  assert.equal(
    appendScopeQuery('/studio/review-compare', proj),
    '/studio/review-compare?workspace=history-atlas&project=medieval-trade-maps&revision=2',
  );
  const projectNav = navigationForScope('project', {
    activeWorkspaceId: proj.workspaceId,
    activeProjectId: proj.projectId,
    activeProjectRevision: proj.revision,
  });
  for (const [label, expectedPath] of [
    ['Review', '/studio/review-compare'],
    ['Publishing', '/channels/publishing'],
    ['Performance', '/analyze/overview'],
  ] as const) {
    const item = projectNav.find((entry) => entry.label === label);
    assert.ok(item?.href, `Missing ${label} project nav item`);
    assert.equal(
      item.href,
      `${expectedPath}?workspace=history-atlas&project=medieval-trade-maps&revision=2`,
    );

    const access = evaluateScopedModuleAccess(state, expectedPath, item.href.split('?')[1]!);
    // Slice 5 (Studio Hub), Slice 6A (Channels), and Slice 6B (Analytics) natively support active scoped projects
    assert.equal(access.kind, 'pass');
  }

  // Global-only utility route (/settings) still reports exact revision & stale flags honestly
  const settingsRevAccess = evaluateScopedModuleAccess(
    state,
    '/settings',
    '?workspace=history-atlas&project=medieval-trade-maps&revision=2',
  );
  assert.equal(settingsRevAccess.kind, 'unsupported');
  assert.equal(settingsRevAccess.scope, 'project');
  assert.equal(settingsRevAccess.requestedRevision, 2);
  assert.equal(settingsRevAccess.revisionStale, false);
  assert.equal(
    settingsRevAccess.returnHref,
    '/home?workspace=history-atlas&project=medieval-trade-maps',
  );
  assert.equal(settingsRevAccess.standaloneHref, '/settings');
  assert.equal(
    settingsRevAccess.scriptHref,
    '/home?workspace=history-atlas&project=medieval-trade-maps&view=script',
  );

  // Stale revision is flagged honestly without breaking return navigation
  const staleAccess = evaluateScopedModuleAccess(
    state,
    '/settings',
    '?workspace=history-atlas&project=medieval-trade-maps&revision=1',
  );
  assert.equal(staleAccess.kind, 'unsupported');
  assert.equal(staleAccess.requestedRevision, 1);
  assert.equal(staleAccess.revisionStale, true);

  // Malformed or repeated revision parameters are rejected as invalid
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/analyze/overview',
      '?workspace=history-atlas&project=medieval-trade-maps&revision=abc',
    ).kind,
    'invalid',
  );
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/studio/review-compare',
      '?workspace=history-atlas&project=medieval-trade-maps&revision=1&revision=2',
    ).kind,
    'invalid',
  );

  // Paused project exposes readOnlyScriptHref while keeping editable scriptHref undefined
  const pausedAccess = evaluateScopedModuleAccess(
    state,
    '/settings',
    '?workspace=medical-media&project=ecg-rhythm-primer&revision=1',
  );
  assert.equal(pausedAccess.kind, 'unsupported');
  assert.equal(pausedAccess.scriptHref, undefined);
  assert.equal(
    pausedAccess.readOnlyScriptHref,
    '/home?workspace=medical-media&project=ecg-rhythm-primer&view=script',
  );
});

test('18 · WPI-01 Slice 1: scoped Ideas Lab starts empty with zero demo leakage and isolates newly created workspaces and same-ID projects', () => {
  let state = seedCatalog();
  const wsARes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'تاريخ المدن',
    niche: 'Urban History & Maps',
  });
  state = wsARes.state;
  const wsBRes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'مختبر الفلك',
    niche: 'Astronomy & Visual Science',
  });
  state = wsBRes.state;

  const wsA = findWorkspace(state, wsARes.createdWorkspace!.workspaceId)!;
  const wsB = findWorkspace(state, wsBRes.createdWorkspace!.workspaceId)!;

  const demo = createDemoIdeasState();
  assert.equal(demo.scoped, false);
  assert.ok(demo.ideas.length > 0);
  assert.ok(demo.sources.length > 0);

  const ideasStateA = createScopedIdeasState(wsA);
  const ideasStateB = createScopedIdeasState(wsB);

  // Honest empty initial state with zero Medical Media / CT demo leakage
  for (const scopedState of [ideasStateA, ideasStateB]) {
    assert.equal(scopedState.scoped, true);
    assert.equal(scopedState.sessionOnly, true);
    assert.deepEqual(scopedState.ideas, []);
    assert.deepEqual(scopedState.sources, []);
    assert.deepEqual(scopedState.recommendations, []);
    assert.equal(scopedState.clusterRecords.length, 1);
    assert.equal(scopedState.clusterRecords[0].memberIdeaIds.length, 0);
    const serialized = JSON.stringify(scopedState);
    assert.ok(!serialized.includes('CT Interpretation'));
    assert.ok(!serialized.includes('Subdural'));
    assert.ok(!serialized.includes('medical-media'));
  }

  // Create same-title ideas in two arbitrary workspaces with NO phantom projectId
  const ideaA = createIdeaRecord({
    workspaceId: wsA.workspaceId,
    defaultAudience: `${wsA.niche} audience`,
    clusters: ideasStateA.clusterRecords,
    fields: {
      title: 'بغداد عبر الخرائط',
      description: 'مقارنة خرائط دجلة التاريخية مع الأحياء الحديثة.',
    },
    id: 'idea-shared-local-id',
  });
  const ideaB = createIdeaRecord({
    workspaceId: wsB.workspaceId,
    defaultAudience: `${wsB.niche} audience`,
    clusters: ideasStateB.clusterRecords,
    fields: {
      title: 'بغداد عبر الخرائط',
      description: 'رصد الفلك في بغداد العباسية عبر خرائط السماء.',
    },
    id: 'idea-shared-local-id',
  });

  assert.equal(ideaA.workspaceId, wsA.workspaceId);
  assert.equal(ideaA.projectId, '');
  assert.equal(ideaB.workspaceId, wsB.workspaceId);
  assert.equal(ideaB.projectId, '');

  // Cross-workspace mutation boundary fails closed
  assert.throws(() => assertIdeaInWorkspace(ideaA, wsB.workspaceId), /Cross-workspace/);

  // Unpromoted idea with empty projectId cannot produce a ResearchBrief (no phantom projectId)
  assert.throws(
    () => prepareResearchBrief({ ...ideaA, editorialApproval: 'approved' }),
    /scoped identifier and exact revision/i,
  );

  // Promote both ideas into projects sharing the exact same projectId in separate workspaces
  const promotedA = promoteIdeaToProject(state, [ideaA], {
    workspaceId: wsA.workspaceId,
    ideaId: ideaA.id,
    expectedIdeaRevision: ideaA.revision,
    projectId: 'shared-pilot-cut',
  });
  state = promotedA.catalog;
  const promotedB = promoteIdeaToProject(state, [ideaB], {
    workspaceId: wsB.workspaceId,
    ideaId: ideaB.id,
    expectedIdeaRevision: ideaB.revision,
    projectId: 'shared-pilot-cut',
  });
  state = promotedB.catalog;

  assert.equal(findProject(state, promotedA.project)?.title, ideaA.title);
  assert.equal(findProject(state, promotedB.project)?.title, ideaB.title);
  assert.equal(promotedA.project.workspaceId, wsA.workspaceId);
  assert.equal(promotedB.project.workspaceId, wsB.workspaceId);
  assert.equal(promotedA.project.projectId, 'shared-pilot-cut');
  assert.equal(promotedB.project.projectId, 'shared-pilot-cut');
  assert.notEqual(projectKey(promotedA.project), projectKey(promotedB.project));
  assert.equal(promotedA.project.sourceIdeaId, ideaA.id);
  assert.equal(promotedB.project.sourceIdeaId, ideaB.id);
  assert.equal(promotedA.idea.projectId, 'shared-pilot-cut');
  assert.equal(promotedB.idea.projectId, 'shared-pilot-cut');
});

test('19 · WPI-01 Slice 1: Idea-to-Project promotion is strictly idempotent per (workspaceId, sourceIdeaId) and honors revisions and archive locks', () => {
  let state = seedCatalog();
  const wsARes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'Cities Atlas',
    niche: 'Urban History',
  });
  state = wsARes.state;
  const wsBRes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'Cosmos Lab',
    niche: 'Astronomy',
  });
  state = wsBRes.state;
  const wsA = findWorkspace(state, wsARes.createdWorkspace!.workspaceId)!;
  const wsB = findWorkspace(state, wsBRes.createdWorkspace!.workspaceId)!;

  const scopedA = createScopedIdeasState(wsA);
  const idea1 = createIdeaRecord({
    workspaceId: wsA.workspaceId,
    defaultAudience: 'History readers',
    clusters: scopedA.clusterRecords,
    fields: {
      title: 'Tigris Flood Canals',
      description: 'How 19th-century canal maps explain Baghdad neighborhoods.',
      editorialApproval: 'approved',
    },
    id: 'idea-canals-1',
  });
  const idea2 = createIdeaRecord({
    workspaceId: wsA.workspaceId,
    defaultAudience: 'History readers',
    clusters: scopedA.clusterRecords,
    fields: {
      title: 'Ottoman Bridges Survey',
      description: 'Tracing pontoon bridges across river bends.',
    },
    id: 'idea-bridges-2',
  });

  // Stale revision rejected
  assert.throws(
    () =>
      promoteIdeaToProject(state, [idea1, idea2], {
        workspaceId: wsA.workspaceId,
        ideaId: idea1.id,
        expectedIdeaRevision: 99,
      }),
    /Stale idea revision/i,
  );

  // Cross-workspace promotion rejected
  assert.throws(
    () =>
      promoteIdeaToProject(state, [idea1], {
        workspaceId: wsB.workspaceId,
        ideaId: idea1.id,
        expectedIdeaRevision: idea1.revision,
      }),
    /Cross-workspace/i,
  );

  // First promotion succeeds cleanly and preserves editorialApproval
  const first = promoteIdeaToProject(state, [idea1, idea2], {
    workspaceId: wsA.workspaceId,
    ideaId: idea1.id,
    expectedIdeaRevision: idea1.revision,
  });
  state = first.catalog;
  assert.equal(first.project.status, 'Draft');
  assert.equal(first.project.sourceIdeaId, idea1.id);
  assert.equal(first.idea.projectId, first.project.projectId);
  assert.equal(first.idea.revision, 2);
  assert.equal(first.idea.editorialApproval, 'approved');

  // Repeat promotion on updated idea list is blocked
  assert.throws(
    () =>
      promoteIdeaToProject(state, first.ideas, {
        workspaceId: wsA.workspaceId,
        ideaId: idea1.id,
        expectedIdeaRevision: first.idea.revision,
      }),
    /already promoted/i,
  );

  // Catalog-level sourceIdeaId guard blocks duplicate creation even after archiving promoted project
  state = applyCommand(state, {
    type: 'archiveProject',
    ref: { workspaceId: first.project.workspaceId, projectId: first.project.projectId },
    expected: first.project.revision,
  }).state;
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'createProject',
        workspaceId: wsA.workspaceId,
        title: 'Duplicate after archive',
        brief: 'Must be blocked by sourceIdeaId',
        sourceIdeaId: idea1.id,
      }),
    /already promoted/i,
  );

  // Archiving workspace blocks promoting remaining unpromoted ideas
  const latestWsA = findWorkspace(state, wsA.workspaceId)!;
  state = applyCommand(state, {
    type: 'archiveWorkspace',
    workspaceId: latestWsA.workspaceId,
    expected: latestWsA.revision,
  }).state;
  assert.throws(
    () =>
      promoteIdeaToProject(state, first.ideas, {
        workspaceId: wsA.workspaceId,
        ideaId: idea2.id,
        expectedIdeaRevision: idea2.revision,
      }),
    /archived/i,
  );
});

test('20 · WPI-01 Slice 1: scoped Ideas Lab routes validate workspace/project access and hand off approved promoted briefs to Research Lab', () => {
  let state = seedCatalog();
  const wsRes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'Cartography Studio',
    niche: 'Historical Maps',
  });
  state = wsRes.state;
  const ws = findWorkspace(state, wsRes.createdWorkspace!.workspaceId)!;
  const scoped = createScopedIdeasState(ws);

  // Route access checks: standalone + valid scoped workspace pass; invalid/archived/foreign fail
  assert.equal(evaluateScopedModuleAccess(state, '/pre-production/ideas', '').kind, 'pass');
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/pre-production/ideas',
      `?workspace=${ws.workspaceId}&view=board`,
    ).kind,
    'pass',
  );
  assert.equal(
    evaluateScopedModuleAccess(state, '/pre-production/ideas', '?workspace=non-existent').kind,
    'invalid',
  );
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/pre-production/ideas',
      `?workspace=${ws.workspaceId}&workspace=history-atlas`,
    ).kind,
    'invalid',
  );
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/pre-production/ideas',
      `?workspace=${ws.workspaceId}&project=vsa-ep1-production`,
    ).kind,
    'invalid',
  );

  // Create idea, promote once, approve premise, deliver reviewed brief to isolated Research Lab
  const draftIdea = createIdeaRecord({
    workspaceId: ws.workspaceId,
    defaultAudience: 'Map enthusiasts',
    clusters: scoped.clusterRecords,
    fields: {
      title: 'Baghdad River Bend Maps',
      description: 'Compare 19th-century archival river surveys with modern districts.',
      outcome: 'Trace how seasonal flood canals shaped bridge crossings.',
    },
    id: 'idea-baghdad-river',
  });
  const promoted = promoteIdeaToProject(state, [draftIdea], {
    workspaceId: ws.workspaceId,
    ideaId: draftIdea.id,
    expectedIdeaRevision: draftIdea.revision,
  });
  state = promoted.catalog;

  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/pre-production/ideas',
      `?workspace=${ws.workspaceId}&project=${promoted.project.projectId}`,
    ).kind,
    'pass',
  );

  const skillIds = researchSkills.map((skill) => skill.id);
  let researchState = createSessionResearchState(
    { workspaceId: ws.workspaceId, name: ws.name, niche: ws.niche },
    [],
  );
  researchState = ensureResearchProject(
    researchState,
    {
      projectId: promoted.project.projectId,
      workspaceId: promoted.project.workspaceId,
      title: promoted.project.title,
      brief: promoted.project.brief,
    },
    ws.niche,
  );

  // Unapproved promoted idea is rejected by acceptIdeaQuestions
  const unapprovedBrief = prepareResearchBrief(promoted.idea);
  assert.equal(unapprovedBrief.reviewStatus, 'draft');
  assert.ok(!unapprovedBrief.evidenceGaps.join(' ').includes('Clinical claims'));
  assert.throws(
    () => acceptIdeaQuestions(researchState, unapprovedBrief, 'Lead Editor'),
    /Approve the idea premise/,
  );

  // Approve premise locally -> handoff succeeds with exact revision ref and zero foreign fixtures
  const approvedIdea = reviseIdea(
    promoted.idea,
    { editorialApproval: 'approved' },
    'Approved premise locally',
  );
  const approvedBrief = prepareResearchBrief(approvedIdea);
  assert.equal(approvedBrief.source.workspaceId, ws.workspaceId);
  assert.equal(approvedBrief.source.projectId, promoted.project.projectId);
  assert.equal(approvedBrief.source.entityId, approvedIdea.id);
  assert.equal(approvedBrief.source.revisionId, String(approvedIdea.revision));

  const received = acceptIdeaQuestions(researchState, approvedBrief, 'Lead Editor');
  assert.equal(received.questions.length, 3);
  assert.equal(received.sources.length, 0);
  assert.equal(received.claims.length, 0);
  assert.deepEqual(received.questions[0].origin, approvedBrief.source);
  assert.equal(received.questions[0].reviewer, 'Lead Editor');
  assert.equal(isStoredResearchState(received, skillIds), true);

  // Duplicate intake of exact same revision is blocked
  assert.throws(
    () => acceptIdeaQuestions(received, approvedBrief, 'Lead Editor'),
    /already received/,
  );

  // Editing idea text afterwards revokes approval and bumps revision (stale-approval safety)
  const editedIdea = reviseIdea(
    approvedIdea,
    { description: 'Updated premise focusing on Ottoman pontoon bridges.' },
    'Edited premise',
  );
  assert.equal(editedIdea.revision, approvedIdea.revision + 1);
  assert.equal(editedIdea.editorialApproval, 'pending');
  assert.equal(prepareResearchBrief(editedIdea).reviewStatus, 'draft');
});

test('21 · WPI-01 Slice 1 hardening: ProjectBundleV1 preserves sourceIdeaId, Undo/Redo & Archive/Restore keep promotion idempotent, and cross-workspace identities stay isolated', () => {
  let state = seedCatalog();
  const wsARes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'Rivers Archive',
    niche: 'Urban History',
  });
  state = wsARes.state;
  const wsBRes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'Sky Atlas',
    niche: 'Astronomy',
  });
  state = wsBRes.state;
  const wsA = findWorkspace(state, wsARes.createdWorkspace!.workspaceId)!;
  const wsB = findWorkspace(state, wsBRes.createdWorkspace!.workspaceId)!;

  const scopedA = createScopedIdeasState(wsA);
  const rawIdeaA = createIdeaRecord({
    workspaceId: wsA.workspaceId,
    defaultAudience: 'History readers',
    clusters: scopedA.clusterRecords,
    fields: {
      title: 'Tigris Canals Cut',
      description: 'Comparing archival flood canal surveys.',
    },
    id: 'idea-canals-provenance',
  });

  // Promote once inside wsA
  const promoted = promoteIdeaToProject(state, [rawIdeaA], {
    workspaceId: wsA.workspaceId,
    ideaId: rawIdeaA.id,
    expectedIdeaRevision: rawIdeaA.revision,
    projectId: 'canals-cut',
  });
  state = promoted.catalog;
  assert.equal(promoted.project.sourceIdeaId, rawIdeaA.id);

  // 1. Undo/Redo reconciliation preserves promoted projectId even when snapshot predates promotion or creation
  const promotedMap = new Map<string, string>([[promoted.idea.id, promoted.project.projectId]]);
  const editedPromoted = reviseIdea(
    promoted.idea,
    { notes: 'Added map source citation note' },
    'Updated notes',
  );
  // Undo to pre-promotion snapshot (where rawIdeaA had projectId: '')
  const afterUndoToPrePromotion = reconcileIdeasSnapshotWithPromotions(
    [editedPromoted],
    [rawIdeaA],
    promotedMap,
  );
  assert.equal(afterUndoToPrePromotion.length, 1);
  assert.equal(afterUndoToPrePromotion[0].projectId, promoted.project.projectId);
  assert.throws(
    () =>
      promoteIdeaToProject(state, afterUndoToPrePromotion, {
        workspaceId: wsA.workspaceId,
        ideaId: rawIdeaA.id,
        expectedIdeaRevision: afterUndoToPrePromotion[0].revision,
      }),
    /already promoted/i,
  );
  // Undo all the way back to empty snapshot before creation -> promoted idea stays preserved & locked
  const afterUndoToEmpty = reconcileIdeasSnapshotWithPromotions(
    afterUndoToPrePromotion,
    [],
    promotedMap,
  );
  assert.equal(afterUndoToEmpty.length, 1);
  assert.equal(afterUndoToEmpty[0].projectId, promoted.project.projectId);
  // Redo back to edited snapshot -> keeps notes AND projectId
  const afterRedo = reconcileIdeasSnapshotWithPromotions(
    afterUndoToEmpty,
    [editedPromoted],
    promotedMap,
  );
  assert.equal(afterRedo[0].notes, 'Added map source citation note');
  assert.equal(afterRedo[0].projectId, promoted.project.projectId);

  // 2. Archive and restore promoted project -> sourceIdeaId preserved and duplicate promotion still blocked
  state = applyCommand(state, {
    type: 'archiveProject',
    ref: { workspaceId: wsA.workspaceId, projectId: promoted.project.projectId },
    expected: promoted.project.revision,
  }).state;
  const archivedProj = findProject(state, promoted.project)!;
  assert.equal(archivedProj.archived, true);
  assert.equal(archivedProj.sourceIdeaId, rawIdeaA.id);
  state = applyCommand(state, {
    type: 'restoreProject',
    ref: { workspaceId: wsA.workspaceId, projectId: promoted.project.projectId },
    expected: archivedProj.revision,
  }).state;
  const restoredProj = findProject(state, promoted.project)!;
  assert.equal(restoredProj.archived, false);
  assert.equal(restoredProj.sourceIdeaId, rawIdeaA.id);
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'createProject',
        workspaceId: wsA.workspaceId,
        title: 'Retry after restore',
        brief: 'Must stay blocked',
        sourceIdeaId: rawIdeaA.id,
      }),
    /already promoted/i,
  );

  // 3. ProjectBundleV1 preserves sourceIdeaId on export/parse, blocks duplicate in same workspace, clears on rename-as-new, and isolates cross-workspace import
  const exported = exportProjectBundle(wsA, restoredProj, null);
  assert.equal(exported.project.sourceIdeaId, rawIdeaA.id);

  const parsed = parseProjectBundle(JSON.stringify(exported));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) throw new Error('Expected valid bundle with sourceIdeaId');
  assert.equal(parsed.bundle.project.sourceIdeaId, rawIdeaA.id);

  // Reject malformed non-string sourceIdeaId
  assert.equal(
    parseProjectBundle({
      ...exported,
      project: { ...exported.project, sourceIdeaId: 12345 },
    }).ok,
    false,
  );

  // Importing back into wsA flags blocking project-id AND source-idea conflicts
  const sameWsPreview = inspectBundleImport(state, parsed.bundle, wsA.workspaceId);
  assert.equal(sameWsPreview.hasBlockingConflict, true);
  assert.equal(sameWsPreview.willDropIdeaOnRename, true);
  assert.ok(sameWsPreview.conflicts.some((c) => c.kind === 'source-idea' && c.blocking));

  // Rename-as-new inside wsA clears duplicate sourceIdeaId so provenance uniqueness holds
  const renamedInWsA = applyBundleImport(state, parsed.bundle, {
    targetWorkspaceId: wsA.workspaceId,
    resolution: 'rename-as-new',
    newTitle: 'Tigris Canals Cut — Copy',
  });
  state = renamedInWsA.catalog;
  assert.equal(renamedInWsA.droppedIdea, true);
  assert.equal(renamedInWsA.importedProject?.sourceIdeaId, undefined);

  // Importing the same bundle into separate workspace wsB succeeds cleanly with exact sourceIdeaId & projectId preserved (cross-workspace isolation!)
  const otherWsPreview = inspectBundleImport(state, parsed.bundle, wsB.workspaceId);
  assert.equal(otherWsPreview.hasBlockingConflict, false);
  assert.equal(otherWsPreview.willDropIdeaOnRename, false);
  const importedInWsB = applyBundleImport(state, parsed.bundle, {
    targetWorkspaceId: wsB.workspaceId,
    resolution: 'import',
  });
  state = importedInWsB.catalog;
  assert.equal(importedInWsB.droppedIdea, false);
  assert.equal(importedInWsB.importedProject?.workspaceId, wsB.workspaceId);
  assert.equal(importedInWsB.importedProject?.projectId, restoredProj.projectId);
  assert.equal(importedInWsB.importedProject?.sourceIdeaId, rawIdeaA.id);
  assert.notEqual(projectKey(restoredProj), projectKey(importedInWsB.importedProject!));
});

test('22 · WPI-01 Slice 2: generic Series Studio supports arbitrary workspaces with zero demo leakage and strict episode link integrity', () => {
  let state = seedCatalog();

  // 1. Create two brand-new arbitrary workspaces (History + Companion)
  const createHistory = applyCommand(state, {
    type: 'createWorkspace',
    name: 'تاريخ المدن',
    niche: 'التاريخ الحضري والخرائط',
    tone: 'amber',
  });
  state = createHistory.state;
  const historyWs = findWorkspace(state, createHistory.createdWorkspace!.workspaceId)!;

  const createOther = applyCommand(state, {
    type: 'createWorkspace',
    name: 'Science Atlas',
    niche: 'Physics explainers',
    tone: 'teal',
  });
  state = createOther.state;
  const otherWs = findWorkspace(state, createOther.createdWorkspace!.workspaceId)!;

  // 2. Session Series state starts honestly empty with zero VSA / Apollo / Medical Media leakage
  const emptySeries = createSessionSeriesState({
    workspaceId: historyWs.workspaceId,
    name: historyWs.name,
  });
  assert.equal(isStoredSeriesState(emptySeries), true);
  assert.equal(emptySeries.workspace.id, historyWs.workspaceId);
  assert.equal(emptySeries.series.length, 0);
  assert.equal(emptySeries.seasons.length, 0);
  assert.equal(emptySeries.episodes.length, 0);
  assert.equal(emptySeries.canon.length, 0);
  assert.equal(emptySeries.researchReferences.length, 0);
  const serializedEmpty = JSON.stringify(emptySeries);
  assert.equal(serializedEmpty.includes('VSA — Intelligent Delegation'), false);
  assert.equal(serializedEmpty.includes('Apollo — Decisions'), false);
  assert.equal(serializedEmpty.includes('CT Interpretation'), false);

  // Research adapter for non-fixture workspace loads isolated empty research state (never VSA fixtures)
  const researchAdapter = new MockSeriesResearchAdapter(
    undefined,
    historyWs.workspaceId,
    historyWs.name,
  );
  const isolatedResearch = researchAdapter.load();
  assert.equal(isolatedResearch.workspace.id, historyWs.workspaceId);
  assert.equal(isolatedResearch.sources.length, 0);
  assert.equal(isolatedResearch.claims.length, 0);
  assert.deepEqual(createSeasonValidationContext(emptySeries, isolatedResearch, '').issues, []);

  // Scoped route access passes for active arbitrary workspaces and rejects archived / unknown workspaces
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/series-studio/builder',
      `?workspace=${encodeURIComponent(historyWs.workspaceId)}`,
    ).kind,
    'pass',
  );
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/series-studio/episodes',
      `?workspace=${encodeURIComponent(historyWs.workspaceId)}`,
    ).kind,
    'pass',
  );

  // 3. Bind two episodes in the arbitrary History workspace to two distinct production projects
  const historyEpisodes: EpisodeOption[] = [
    {
      workspaceId: historyWs.workspaceId,
      seriesId: 'baghdad-series',
      seasonId: 'baghdad-s1',
      episodeId: 'baghdad-s1-e01',
      seriesTitle: 'بغداد عبر العصور',
      seasonTitle: 'Season 1',
      episodeTitle: 'نشأة المدينة المدورة',
      order: 1,
    },
    {
      workspaceId: historyWs.workspaceId,
      seriesId: 'baghdad-series',
      seasonId: 'baghdad-s1',
      episodeId: 'baghdad-s1-e02',
      seriesTitle: 'بغداد عبر العصور',
      seasonTitle: 'Season 1',
      episodeTitle: 'القنوات والجسور',
      order: 2,
    },
  ];

  const ep1Created = applyCommand(
    state,
    {
      type: 'createProject',
      workspaceId: historyWs.workspaceId,
      title: 'نشأة المدينة المدورة — Cut',
      brief: 'EP01 production project',
      origin: {
        seriesId: 'baghdad-series',
        seasonId: 'baghdad-s1',
        episodeId: 'baghdad-s1-e01',
        capturedTitle: 'نشأة المدينة المدورة',
      },
    },
    historyEpisodes,
  );
  state = ep1Created.state;
  const ep1Proj = findProject(state, ep1Created.createdProject!)!;

  const ep2Created = applyCommand(
    state,
    {
      type: 'createProject',
      workspaceId: historyWs.workspaceId,
      title: 'القنوات والجسور — Cut',
      brief: 'EP02 production project',
      origin: {
        seriesId: 'baghdad-series',
        seasonId: 'baghdad-s1',
        episodeId: 'baghdad-s1-e02',
        capturedTitle: 'القنوات والجسور',
      },
    },
    historyEpisodes,
  );
  state = ep2Created.state;
  const ep2Proj = findProject(state, ep2Created.createdProject!)!;

  assert.notEqual(projectKey(ep1Proj), projectKey(ep2Proj));
  assert.equal(episodeLinkHealth(ep1Proj, historyEpisodes).kind, 'valid');
  assert.equal(episodeLinkHealth(ep2Proj, historyEpisodes).kind, 'valid');
  assert.equal(
    episodeHref(historyWs.workspaceId, ep1Proj.origin!),
    `/series-studio/episodes?workspace=${encodeURIComponent(historyWs.workspaceId)}&series=baghdad-series&season=baghdad-s1&episode=baghdad-s1-e01`,
  );

  // 4. Repeated link to the same episode is blocked
  assert.throws(
    () =>
      applyCommand(
        state,
        {
          type: 'createProject',
          workspaceId: historyWs.workspaceId,
          title: 'Duplicate EP01 Project',
          brief: 'Must fail',
          origin: {
            seriesId: 'baghdad-series',
            seasonId: 'baghdad-s1',
            episodeId: 'baghdad-s1-e01',
            capturedTitle: 'نشأة المدينة المدورة',
          },
        },
        historyEpisodes,
      ),
    /already linked/i,
  );

  // 5. Cross-workspace binding of historyWs's episode inside otherWs is rejected
  assert.throws(
    () =>
      applyCommand(
        state,
        {
          type: 'createProject',
          workspaceId: otherWs.workspaceId,
          title: 'Stolen EP01',
          brief: 'Cross-workspace must fail',
          origin: {
            seriesId: 'baghdad-series',
            seasonId: 'baghdad-s1',
            episodeId: 'baghdad-s1-e01',
            capturedTitle: 'نشأة المدينة المدورة',
          },
        },
        historyEpisodes,
      ),
    /does not exist in this workspace/i,
  );

  // 6. Archive preserves episode reservation (cannot link a second project to an archived episode)
  state = applyCommand(state, {
    type: 'archiveProject',
    ref: ep1Proj,
    expected: ep1Proj.revision,
  }).state;
  assert.equal(
    episodeProject(state, historyWs.workspaceId, {
      seriesId: 'baghdad-series',
      episodeId: 'baghdad-s1-e01',
    })?.archived,
    true,
  );
  assert.throws(
    () =>
      applyCommand(
        state,
        {
          type: 'createProject',
          workspaceId: historyWs.workspaceId,
          title: 'Duplicate After Archive',
          brief: 'Must remain reserved',
          origin: {
            seriesId: 'baghdad-series',
            seasonId: 'baghdad-s1',
            episodeId: 'baghdad-s1-e01',
            capturedTitle: 'نشأة المدينة المدورة',
          },
        },
        historyEpisodes,
      ),
    /already linked.*archived/i,
  );

  // 7. Moved season & missing episode detection report honest health without silent relinking
  const movedEpisodes: EpisodeOption[] = historyEpisodes.map((ep) =>
    ep.episodeId === 'baghdad-s1-e02'
      ? { ...ep, seasonId: 'baghdad-s2', seasonTitle: 'Season 2' }
      : ep,
  );
  const movedHealth = episodeLinkHealth(ep2Proj, movedEpisodes);
  assert.equal(movedHealth.kind, 'changed');
  assert.equal(ep2Proj.origin?.seasonId, 'baghdad-s1');

  const missingHealth = episodeLinkHealth(
    ep2Proj,
    historyEpisodes.filter((ep) => ep.episodeId !== 'baghdad-s1-e02'),
  );
  assert.equal(missingHealth.kind, 'missing');

  // 8. ProjectBundleV1 validates episode origins across arbitrary workspaces cleanly
  const ep2Bundle = exportProjectBundle(historyWs, ep2Proj, null);
  const sameWsEpisodePreview = inspectBundleImport(
    state,
    ep2Bundle,
    historyWs.workspaceId,
    historyEpisodes,
  );
  assert.equal(sameWsEpisodePreview.hasBlockingConflict, true);
  assert.equal(sameWsEpisodePreview.willDropOriginOnRename, true);
  assert.ok(sameWsEpisodePreview.conflicts.some((c) => c.kind === 'episode-origin' && c.blocking));

  // Importing into another workspace whose episodes do not include baghdad-s1-e02 flags episode-origin conflict
  const otherWsEpisodePreview = inspectBundleImport(state, ep2Bundle, otherWs.workspaceId, []);
  assert.equal(otherWsEpisodePreview.hasBlockingConflict, true);
  assert.equal(otherWsEpisodePreview.willDropOriginOnRename, true);
  assert.ok(otherWsEpisodePreview.conflicts.some((c) => c.kind === 'episode-origin' && c.blocking));
  const copiedAsStandalone = applyBundleImport(
    state,
    ep2Bundle,
    {
      targetWorkspaceId: otherWs.workspaceId,
      resolution: 'rename-as-new',
      newTitle: 'القنوات والجسور — Standalone Copy',
    },
    [],
  );
  assert.equal(copiedAsStandalone.droppedOrigin, true);
  assert.equal(copiedAsStandalone.importedProject?.origin, null);
});

test('23 · WPI-01 Slice 3: scoped Transcript & Story Intelligence views, Research -> Story -> Script handoff, isolation, and stale-revision detection', () => {
  let state = seedCatalog();

  // 1. Create a newly created History workspace with two projects (projA, projB) and a separate workspace with a colliding projectId
  const wsRes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'تاريخ الأنهار',
    niche: 'Urban waterways',
    tone: 'teal',
  });
  state = wsRes.state;
  const ws = findWorkspace(state, wsRes.createdWorkspace!.workspaceId)!;

  const projARes = applyCommand(state, {
    type: 'createProject',
    workspaceId: ws.workspaceId,
    title: 'قنوات دجلة التاريخية',
    brief: 'Trace Baghdad canals from 1854 maps.',
    projectId: 'canals-cut',
  });
  state = projARes.state;
  const projA = findProject(state, projARes.createdProject!)!;

  const projBRes = applyCommand(state, {
    type: 'createProject',
    workspaceId: ws.workspaceId,
    title: 'أسواق الكرخ القديمة',
    brief: 'Separate control project in the same workspace.',
  });
  state = projBRes.state;
  const projB = findProject(state, projBRes.createdProject!)!;

  // 2. Scoped route access passes Transcript + all 6 Story Intelligence views for active projects and blocks invalid/archived targets
  const slice3Paths = [
    '/pre-production/transcript',
    '/pre-production/story/narrative-structure',
    '/pre-production/story/key-moments',
    '/pre-production/story/scenes-topics',
    '/pre-production/story/teaching-flow',
    '/pre-production/story/story-diagnostics',
    '/pre-production/story/compare-versions',
  ];
  const scopeQueryA = `?workspace=${encodeURIComponent(ws.workspaceId)}&project=${encodeURIComponent(projA.projectId)}`;
  for (const path of slice3Paths) {
    assert.equal(evaluateScopedModuleAccess(state, path, scopeQueryA).kind, 'pass', path);
    const wrongProj = evaluateScopedModuleAccess(
      state,
      path,
      `?workspace=${encodeURIComponent(ws.workspaceId)}&project=does-not-exist`,
    );
    assert.equal(wrongProj.kind, 'invalid', path);
    assert.equal(wrongProj.title, 'Project unavailable');
  }
  const archivedProjState = applyCommand(state, {
    type: 'archiveProject',
    ref: projA,
    expected: projA.revision,
  }).state;
  assert.equal(
    evaluateScopedModuleAccess(
      archivedProjState,
      '/pre-production/story/narrative-structure',
      scopeQueryA,
    ).kind,
    'invalid',
  );
  // Legacy standalone Story fixture deep links stay intact, while real project IDs without workspace stay blocked
  assert.equal(
    evaluateScopedModuleAccess(state, '/pre-production/story/story-diagnostics', '?project=valley')
      .kind,
    'pass',
  );
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/pre-production/story/story-diagnostics',
      `?project=${encodeURIComponent(projA.projectId)}`,
    ).kind,
    'invalid',
  );

  // 3. Honest empty Transcript & Narrative states contain zero CT / VSA / Valley fixture leakage
  const emptyTx = createSessionTranscriptBundle({
    workspaceId: ws.workspaceId,
    projectId: projA.projectId,
    title: projA.title,
    brief: projA.brief,
  });
  assert.equal(emptyTx.segments.length, 0);
  assert.equal(emptyTx.asset.thumbnail, null);
  assert.equal(JSON.stringify(emptyTx).includes('CT Interpretation'), false);
  assert.equal(JSON.stringify(emptyTx).includes('Restoring the Valley'), false);

  const narrativeA = createSessionNarrativeData({
    workspaceId: ws.workspaceId,
    projectId: projA.projectId,
    title: projA.title,
    brief: projA.brief,
  });
  assert.equal(narrativeA.id, `narrative-${projA.projectId}`);
  assert.equal(narrativeA.chapters.length, 0);
  assert.equal(narrativeA.beats.length, 0);
  assert.equal(narrativeA.asset.thumbnail, null);
  assert.equal(JSON.stringify(narrativeA).includes('Subdural Hematoma'), false);

  // 3b. All five secondary Story Intelligence canonical session engines start empty with zero foreign leakage
  const kmA = createSessionKeyMomentsProject({
    workspaceId: ws.workspaceId,
    projectId: projA.projectId,
    title: projA.title,
    brief: projA.brief,
  });
  assert.equal(kmA.moments.length, 0);
  assert.equal(JSON.stringify(kmA).includes('The Turning Point'), false);

  const scenesA = createSessionScenesBundle({
    workspaceId: ws.workspaceId,
    projectId: projA.projectId,
    title: projA.title,
    brief: projA.brief,
  });
  assert.equal(scenesA.data.scenes.length, 0);
  assert.equal(scenesA.data.topics.length, 0);
  assert.equal(JSON.stringify(scenesA).includes('Subdural Hematoma'), false);

  const tfA = createSessionTeachingFlow({
    workspaceId: ws.workspaceId,
    projectId: projA.projectId,
    title: projA.title,
  });
  assert.equal(tfA.draft.units.length, 0);
  assert.equal(JSON.stringify(tfA).includes('Virtual Assistant Systems'), false);

  const diagA = createSessionDiagnostics({
    workspaceId: ws.workspaceId,
    projectId: projA.projectId,
    title: projA.title,
  });
  assert.equal(diagA.findings.length, 0);
  assert.equal(JSON.stringify(diagA).includes('Restoring the Valley'), false);

  const cvSnaps = createSessionCompareSnapshots(
    { workspaceId: ws.workspaceId, projectId: projA.projectId, title: projA.title },
    [
      {
        id: 'snap-1',
        label: 'Draft v1',
        createdAt: '2026-12-21T10:00:00Z',
        status: 'Script snapshot',
        sections: [{ id: 'SEC-1', title: 'Opening', text: 'First draft narration.' }],
      },
      {
        id: 'snap-2',
        label: 'Draft v2',
        createdAt: '2026-12-21T11:00:00Z',
        status: 'Working draft',
        sections: [{ id: 'SEC-1', title: 'Opening', text: 'Revised grounded narration.' }],
      },
    ],
  );
  assert.equal(cvSnaps.length, 2);
  assert.equal(JSON.stringify(cvSnaps).includes('Restoring the Valley'), false);
  assert.ok(compareStorySnapshots(cvSnaps[0], cvSnaps[1], 'CV-test').changes.length >= 1);

  // 4. Build verified Research source + supported claim strictly inside projA (projB remains empty)
  let researchState = createSessionResearchState(
    { workspaceId: ws.workspaceId, name: ws.name, niche: ws.niche },
    [
      {
        workspaceId: ws.workspaceId,
        projectId: projA.projectId,
        title: projA.title,
        brief: projA.brief,
      },
      {
        workspaceId: ws.workspaceId,
        projectId: projB.projectId,
        title: projB.title,
        brief: projB.brief,
      },
    ],
  );
  const srcId = `${projA.projectId}-src-1`;
  const snapId = `${srcId}-v1`;
  const spanId = `${srcId}-span-1`;
  const evId = `${projA.projectId}-ev-1`;
  const claimId = `${projA.projectId}-cl-1`;
  const linkId = `${projA.projectId}-lnk-1`;
  researchState = {
    ...researchState,
    sources: [
      {
        id: srcId,
        projectId: projA.projectId,
        title: '1854 Baghdad Canal Survey',
        authors: ['Ottoman Archive'],
        publisher: 'Ottoman Cartographic Archive',
        year: 1854,
        type: 'Archive',
        credibility: 'high',
        relevance: 'high',
        questionIds: [],
        bookmarked: true,
        collected: true,
        tags: [],
        currentSnapshotId: snapId,
        image: -1,
        lineage: 'original',
        independenceGroup: `group-${srcId}`,
        citation: 'Ottoman Cartographic Archive (1854). Baghdad Canal Survey.',
        illustrative: true,
      },
    ],
    snapshots: [
      {
        id: snapId,
        sourceId: srcId,
        version: 1,
        capturedAt: '2026-12-21T10:00:00Z',
        content: 'East-bank residential canals shifted north after the 1854 dike realignment.',
        contentHash: 'hash-v1',
        immutable: true,
      },
    ],
    spans: [
      {
        id: spanId,
        snapshotId: snapId,
        locator: 'Plate 4',
        kind: 'paragraph',
        text: 'East-bank residential canals shifted north after the 1854 dike realignment.',
      },
    ],
    evidence: [
      {
        id: evId,
        projectId: projA.projectId,
        sourceSpanId: spanId,
        summary: 'East-bank residential canals shifted north after the 1854 dike realignment.',
        quality: 'strong',
        extractedBy: 'local-demo',
        reviewStatus: 'approved',
      },
    ],
    claims: [
      {
        id: claimId,
        projectId: projA.projectId,
        text: 'East-bank canals realigned northward following the 1854 dike survey.',
        status: 'insufficient',
        revision: 1,
        productionRelevance: 'Core historical thesis',
      },
    ],
    links: [
      {
        id: linkId,
        claimId,
        evidenceId: evId,
        relation: 'supports',
        rationale: 'Direct survey plate excerpt.',
        reviewStatus: 'pending',
      },
    ],
  };
  researchState = reviewResearchClaim(
    researchState,
    claimId,
    'supported',
    'Verified against primary 1854 survey plate.',
  );
  const supportedClaim = researchState.claims.find((c) => c.id === claimId)!;
  assert.equal(supportedClaim.status, 'supported');
  assert.equal(supportedClaim.revision, 2);

  // 5. Anchor verified claim & source onto Narrative beat B-1 in projA; check freshness = 0 stale
  narrativeA.chapters.push({
    id: `${narrativeA.id}-c1`,
    title: 'River Shifts',
    summary: 'Historical cartography',
    role: 'hook',
    beatIds: [`${narrativeA.id}-b1`],
    review: 'draft',
  });
  narrativeA.chapterOrder.push(`${narrativeA.id}-c1`);
  narrativeA.anchors.push(
    {
      id: `${narrativeA.id}-a1`,
      workspaceId: ws.workspaceId,
      projectId: projA.projectId,
      type: 'claim',
      targetId: claimId,
      sourceRevision: supportedClaim.revision,
      label: supportedClaim.text,
    },
    {
      id: `${narrativeA.id}-a2`,
      workspaceId: ws.workspaceId,
      projectId: projA.projectId,
      type: 'research_source',
      targetId: srcId,
      sourceRevision: 1,
      label: '1854 Baghdad Canal Survey',
    },
  );
  narrativeA.beats.push({
    id: `${narrativeA.id}-b1`,
    chapterId: `${narrativeA.id}-c1`,
    title: '1854 Dike Realignment',
    description: 'Explain east-bank shift.',
    purpose: 'Establish primary map evidence.',
    role: 'evidence',
    anchorIds: [`${narrativeA.id}-a1`, `${narrativeA.id}-a2`],
    threadIds: [narrativeA.threads[0].id],
    durationMs: 45000,
    review: 'approved',
    revision: 1,
    factual: true,
    draft: false,
    tension: 4,
    clarity: 5,
    annotation: '',
  });
  assert.deepEqual(detectStaleNarrativeAnchors(narrativeA, researchState), []);

  // 6. Research -> Story -> Script handoff via canonical projectRows + ReviewQueue inside projA
  const draftA: Draft = {
    id: 'DRAFT-A1',
    number: 1,
    label: 'Working draft',
    parent: null,
    title: projA.title,
    project: projA.projectId,
    workspace: ws.workspaceId,
    documentId: JSON.stringify([ws.workspaceId, projA.projectId, 'script']),
    revision: 1,
    context: {
      format: 'Documentary',
      language: 'Arabic / English',
      audience: 'General',
      promise: projA.brief,
      tone: 'Editorial',
      targetSeconds: 480,
      wpm: 145,
      reading: 'Measured',
    },
    sections: [
      {
        id: 'SEC-1',
        title: 'Opening',
        purpose: 'Introduce 1854 map',
        status: 'Draft',
        beats: [],
        blocks: [newBlock('SB-001', 'Narration', 'In 1854 the east-bank canals shifted north.')],
      },
    ],
    proposals: [],
    comments: [],
    lexicon: [],
    reviews: [],
  };

  const rowsA = projectRows(
    { workspaceId: ws.workspaceId, projectId: projA.projectId },
    { research: researchState, narratives: [narrativeA], draft: draftA },
  );
  const claimRow = rowsA.find((r) => r.ref.entityType === 'claim' && r.ref.entityId === claimId)!;
  const beatRow = rowsA.find(
    (r) => r.ref.entityType === 'beat' && r.ref.entityId === `${narrativeA.id}-b1`,
  )!;
  const blockRow = rowsA.find((r) => r.ref.entityType === 'block' && r.ref.entityId === 'SB-001')!;
  const sectionRow = rowsA.find(
    (r) => r.ref.entityType === 'section' && r.ref.entityId === 'SEC-1',
  )!;
  assert.equal(claimRow.eligible, true);
  assert.equal(beatRow.eligible, true);

  // Scoped ownerUrl preserves workspace + project + productionRef and round-trips via readLink
  const claimUrl = ownerUrl(claimRow.ref)!;
  assert.ok(claimUrl.includes(`workspace=${encodeURIComponent(ws.workspaceId)}`));
  assert.ok(claimUrl.includes(`project=${encodeURIComponent(projA.projectId)}`));
  assert.deepEqual(readLink(new URL(claimUrl, 'http://localhost')), claimRow.ref);

  const queue = new ReviewQueue();
  const claimProposal = queue.prepare(rowsA, claimRow.ref, blockRow.ref, 'Pin supported claim');
  assert.throws(
    () => queue.decide(claimProposal.id, 'Approve', '', rowsA, () => 'DRAFT-A1@2'),
    /reviewer/i,
  );
  const appliedClaim = queue.decide(claimProposal.id, 'Approve', 'Dr. Musab', rowsA, (m) => {
    draftA.sections[0].blocks[0].references = [{ ...m.source }];
    return 'DRAFT-A1@2';
  });
  assert.equal(appliedClaim.status, 'Applied locally');

  const beatProposal = queue.prepare(rowsA, beatRow.ref, sectionRow.ref, 'Pin grounded beat');
  const appliedBeat = queue.decide(beatProposal.id, 'Approve', 'Dr. Musab', rowsA, (m) => {
    draftA.sections[0].references = [{ ...m.source }];
    return 'DRAFT-A1@3';
  });
  assert.equal(appliedBeat.status, 'Applied locally');

  // 7. Cross-project isolation: projB sees zero claims/sources/beats from projA and rejects cross-project handoff
  const draftB: Draft = {
    ...draftA,
    id: 'DRAFT-B1',
    title: projB.title,
    project: projB.projectId,
    documentId: JSON.stringify([ws.workspaceId, projB.projectId, 'script']),
    sections: [
      {
        id: 'SEC-1',
        title: 'Opening',
        purpose: 'Markets',
        status: 'Draft',
        beats: [],
        blocks: [newBlock('SB-001', 'Narration', '')],
      },
    ],
  };
  const rowsB = projectRows(
    { workspaceId: ws.workspaceId, projectId: projB.projectId },
    { research: researchState, narratives: [narrativeA], draft: draftB },
  );
  assert.equal(
    rowsB.some((r) => r.ref.entityType === 'claim' || r.ref.entityType === 'beat'),
    false,
  );
  const blockRowB = rowsB.find((r) => r.ref.entityType === 'block' && r.ref.entityId === 'SB-001')!;
  assert.throws(
    () => queue.prepare([...rowsA, ...rowsB], claimRow.ref, blockRowB.ref, 'Cross-project leak'),
    /Workspace or project mismatch/i,
  );

  // 8. Stale-revision detection across both Narrative anchors AND pinned Script references
  const revisedResearch = reviseResearchSource(researchState, srcId).state;
  const bumpedClaimResearch = reviewResearchClaim(
    revisedResearch,
    claimId,
    'supported',
    'Re-verified after v2 source revision note.',
  );
  const staleAnchors = detectStaleNarrativeAnchors(narrativeA, bumpedClaimResearch);
  assert.equal(staleAnchors.length, 2);
  assert.ok(
    staleAnchors.some(
      (a) => a.type === 'research_source' && a.kind === 'stale' && a.currentRevision === 2,
    ),
  );
  assert.ok(
    staleAnchors.some((a) => a.type === 'claim' && a.kind === 'stale' && a.currentRevision === 3),
  );

  // Bump beat revision too and verify Script's pinned claim & beat refs both resolve as 'Stale revision'
  narrativeA.beats[0].revision = 2;
  const rowsAfterDrift = projectRows(
    { workspaceId: ws.workspaceId, projectId: projA.projectId },
    { research: bumpedClaimResearch, narratives: [narrativeA], draft: draftA },
  );
  assert.equal(
    resolve(rowsAfterDrift, draftA.sections[0].blocks[0].references![0]),
    'Stale revision',
  );
  assert.equal(resolve(rowsAfterDrift, draftA.sections[0].references![0]), 'Stale revision');
  assert.notEqual(identity(blockRow.ref), identity(blockRowB.ref));
});

test('24 · WPI-01 Slice 4: scoped Script -> Storyboard -> Shot List -> Blueprint -> Runway -> Readiness pipeline, isolation, and gate invalidation', () => {
  // 1. Create an arbitrary new workspace with two isolated projects (projA and sibling projB)
  let state = seedCatalog();
  const wsResult = applyCommand(state, {
    type: 'createWorkspace',
    name: 'إنتاج الوثائقيات الحديثة',
    niche: 'Documentary production pipeline verification',
    tone: 'indigo',
  });
  state = wsResult.state;
  const ws = state.workspaces.find((w) => w.name === 'إنتاج الوثائقيات الحديثة')!;
  const projAResult = applyCommand(state, {
    type: 'createProject',
    workspaceId: ws.workspaceId,
    title: 'وثائقي الجسور العباسية',
    brief: 'مسار إنتاج متكامل من النص إلى بوابة الجاهزية.',
  });
  state = projAResult.state;
  const projA = state.projects.find(
    (p) => p.workspaceId === ws.workspaceId && p.title === 'وثائقي الجسور العباسية',
  )!;
  const projBResult = applyCommand(state, {
    type: 'createProject',
    workspaceId: ws.workspaceId,
    title: 'وثائقي الحدائق المعلقة',
    brief: 'مشروع شقيق للتحقق من العزل الكامل.',
  });
  state = projBResult.state;
  const projB = state.projects.find(
    (p) => p.workspaceId === ws.workspaceId && p.title === 'وثائقي الحدائق المعلقة',
  )!;

  // 2. Verify all 5 Slice 4 routes pass for active projA and reject missing/archived/wrong-workspace targets
  const slice4Paths = [
    '/pre-production/storyboard',
    '/pre-production/shot-list',
    '/pre-production/production-plan/blueprint',
    '/pre-production/production-plan/runway',
    '/pre-production/production-plan/readiness',
  ] as const;
  for (const path of slice4Paths) {
    const pass = evaluateScopedModuleAccess(
      state,
      path,
      `workspace=${ws.workspaceId}&project=${projA.projectId}`,
    );
    assert.equal(pass.kind, 'pass', `${path} should allow valid newly created project`);

    const missing = evaluateScopedModuleAccess(
      state,
      path,
      `workspace=${ws.workspaceId}&project=non-existent-project`,
    );
    assert.equal(missing.kind, 'invalid', `${path} should reject missing project`);

    const wrongWs = evaluateScopedModuleAccess(
      state,
      path,
      `workspace=history-atlas&project=${projA.projectId}`,
    );
    assert.equal(wrongWs.kind, 'invalid', `${path} should reject wrong-workspace binding`);
  }

  // Archived project must be rejected across all 5 Slice 4 routes
  const archivedProjState = applyCommand(state, {
    type: 'archiveProject',
    ref: { workspaceId: ws.workspaceId, projectId: projB.projectId },
    expected: projB.revision,
  }).state;
  for (const path of slice4Paths) {
    const archivedAccess = evaluateScopedModuleAccess(
      archivedProjState,
      path,
      `workspace=${ws.workspaceId}&project=${projB.projectId}`,
    );
    assert.equal(archivedAccess.kind, 'invalid', `${path} should reject archived project`);
  }

  // 3. Verify all 5 scoped empty-project builders have zero foreign demo fixture leakage
  const seedA = { workspaceId: ws.workspaceId, projectId: projA.projectId, title: projA.title };
  const seedB = { workspaceId: ws.workspaceId, projectId: projB.projectId, title: projB.title };
  const boardSeedA = createSessionStoryboard(seedA);
  const shotsSeedA = createSessionShotList(seedA);
  const bpSeedA = createSessionBlueprint(seedA);
  const rwSeedA = createSessionRunway(seedA);
  const rdRepoA = createSessionReadiness(seedA);
  const rdRepoB = createSessionReadiness(seedB);

  for (const [label, payload] of [
    ['storyboard', boardSeedA],
    ['shot-list', shotsSeedA],
    ['blueprint', bpSeedA],
    ['runway', rwSeedA],
    ['readiness', rdRepoA.targets],
  ] as const) {
    const raw = JSON.stringify(payload);
    assert.equal(
      raw.includes('Restoring the Valley'),
      false,
      `${label} leaked Restoring the Valley`,
    );
    assert.equal(raw.includes('WP-004'), false, `${label} leaked WP-004`);
    assert.equal(
      raw.includes('Scientific explainer'),
      false,
      `${label} leaked Scientific explainer`,
    );
    assert.equal(raw.includes('CT Interpretation'), false, `${label} leaked CT Interpretation`);
  }
  assert.equal(boardSeedA.board.sequences[0].panels.length, 0);
  assert.equal(shotsSeedA.plan.shots.length, 0);
  assert.equal(bpSeedA.nodes.length, 0);
  assert.equal(rwSeedA.p.tasks.length, 0);
  assert.equal(rdRepoA.targets.length, 1);
  assert.equal(rdRepoA.targets[0].project, projA.projectId);
  assert.equal(rdRepoB.targets[0].project, projB.projectId);

  // 4. Full Script -> Storyboard -> Shot List -> Blueprint -> Runway -> Readiness pipeline in projA
  const draftA: Draft = {
    id: 'DRAFT-S4-A',
    number: 1,
    label: 'Working draft',
    parent: null,
    title: projA.title,
    project: projA.projectId,
    workspace: ws.workspaceId,
    documentId: JSON.stringify([ws.workspaceId, projA.projectId, 'script']),
    revision: 1,
    context: {
      format: 'Documentary',
      language: 'Arabic / English',
      audience: 'General',
      promise: projA.brief,
      tone: 'Editorial',
      targetSeconds: 480,
      wpm: 145,
      reading: 'Measured',
    },
    sections: [
      {
        id: 'SEC-1',
        title: 'Opening Bridge Sequence',
        purpose: 'Establish Abbasid pontoon bridges',
        status: 'Approved',
        beats: [],
        blocks: [
          {
            ...newBlock(
              'SB-001',
              'Narration',
              'Abbasid pontoon bridges linked east and west Baghdad.',
            ),
            status: 'Approved',
          },
        ],
      },
    ],
    proposals: [],
    comments: [],
    lexicon: [],
    reviews: [],
  };

  // Storyboard panel P-001 -> pin approved SB-001 via ReviewQueue -> approve panel
  const boardA = structuredClone(boardSeedA.board);
  const panelA = emptyPanel('P-001', 'SHOT-01');
  panelA.title = 'Pontoon Bridge Aerial Illustration';
  panelA.intent = 'Show the east-west pontoon river crossing anchored to SB-001.';
  panelA.description = 'Wide aerial illustration of the Abbasid pontoon bridge at dusk.';
  boardA.sequences[0].panels.push(panelA);
  const scopeA = { workspaceId: ws.workspaceId, projectId: projA.projectId };
  const queue = new ReviewQueue();

  const rowsStep1 = projectRows(scopeA, { draft: draftA, board: boardA });
  const blockRow = rowsStep1.find(
    (r) => r.ref.entityType === 'block' && r.ref.entityId === 'SB-001',
  )!;
  const panelRow = rowsStep1.find(
    (r) => r.ref.entityType === 'panel' && r.ref.entityId === 'P-001',
  )!;
  assert.equal(blockRow.eligible, true);
  assert.ok(ownerUrl(panelRow.ref)?.includes(`project=${encodeURIComponent(projA.projectId)}`));
  assert.deepEqual(readLink(new URL(ownerUrl(panelRow.ref)!, 'http://localhost')), panelRow.ref);

  const p1 = queue.prepare(rowsStep1, blockRow.ref, panelRow.ref, 'Pin approved SB-001 to P-001');
  const a1 = queue.decide(p1.id, 'Approve', 'Producer A', rowsStep1, (m) => {
    panelA.references = [{ ...m.source }];
    return `${boardA.revision}@1`;
  });
  assert.equal(a1.status, 'Applied locally');
  reviewStoryboardPanel(boardA, panelA, 'Approved', 'Frame composition approved for shooting.', []);

  // Shot List SH-01 -> pin approved P-001 via ReviewQueue
  const shotsA = structuredClone(shotsSeedA.plan);
  const shotA = createShot(shotsA, 'S01', 'Slow drone push over river bridge model', 'Live action');
  const rowsStep2 = projectRows(scopeA, { draft: draftA, board: boardA, shots: shotsA });
  const approvedPanelRow = rowsStep2.find(
    (r) => r.ref.entityType === 'panel' && r.ref.entityId === 'P-001',
  )!;
  const shotRow = rowsStep2.find(
    (r) => r.ref.entityType === 'shot' && r.ref.entityId === shotA.id,
  )!;
  assert.equal(approvedPanelRow.eligible, true);
  const p2 = queue.prepare(rowsStep2, approvedPanelRow.ref, shotRow.ref, 'Pin P-001 to shot');
  const a2 = queue.decide(p2.id, 'Approve', 'Producer A', rowsStep2, (m) => {
    shotA.references = [{ ...m.source }];
    return `${shotsA.revision}@1`;
  });
  assert.equal(a2.status, 'Applied locally');

  // Blueprint: create Work package, Deliverable, Criterion, Requirement -> link -> pin Shot origin -> approve all -> compile
  const bpRepoA = new BlueprintRepository(bpSeedA);
  let wpId = '';
  let delId = '';
  let reqId = '';
  bpRepoA.commit('Build scoped package', (p) => {
    const wp = createBlueprintNode(p, 'Work package', 'Bridge Historical Pack');
    wp.purpose = 'Coordinate the archival bridge opening sequence.';
    wp.scope = 'Deliver the archival bridge opening sequence.';
    wpId = wp.id;

    const del = createBlueprintNode(p, 'Deliverable', 'Bridge Opening Master Cut');
    del.purpose = 'Deliver the final graded archival composite cut.';
    del.format = '4K ProRes 422 HQ';
    del.spec = '16:9 archival composite with bilingual lower thirds.';
    delId = del.id;

    const req = createBlueprintNode(p, 'Requirement', 'Abbasid Bridge Aerial Sequence');
    req.purpose = 'Capture verified pontoon bridge overview matching script SB-001.';
    addBlueprintOrigin(p, req, '', 'Initial manual production brief.');
    reqId = req.id;

    linkBlueprintNodes(p, 'Ownership', wp.id, del.id, 'Package owns master cut.');
    linkBlueprintNodes(p, 'Assignment', req.id, wp.id, 'Assign aerial sequence to package.');
    linkBlueprintNodes(
      p,
      'Satisfaction',
      req.id,
      del.id,
      'Master cut satisfies sequence requirement.',
    );
    saveCriterion(p, {
      id: 'AC-S4-1',
      deliverable: del.id,
      description: 'Bridge alignment checked against historical river map.',
      required: true,
      method: 'Manual review',
      status: 'Passed',
      evidence: 'Map-1854-Check',
      note: 'Verified locally.',
    });
  });

  const rowsStep3 = projectRows(scopeA, {
    draft: draftA,
    board: boardA,
    shots: shotsA,
    blueprint: bpRepoA.plan,
  });
  const shotOriginRow = rowsStep3.find(
    (r) => r.ref.entityType === 'shot' && r.ref.entityId === shotA.id,
  )!;
  const reqRow = rowsStep3.find(
    (r) => r.ref.entityType === 'requirement' && r.ref.entityId === reqId,
  )!;
  const p3 = queue.prepare(
    rowsStep3,
    shotOriginRow.ref,
    reqRow.ref,
    'Pin shot to Blueprint requirement',
  );
  const a3 = queue.decide(p3.id, 'Approve', 'Producer A', rowsStep3, (m) => {
    bpRepoA.commit('Register Shot List origin', (p) => {
      const nodeReq = p.nodes.find((n) => n.id === reqId && n.kind === 'Requirement');
      if (!nodeReq || nodeReq.kind !== 'Requirement') throw Error('Missing requirement');
      nodeReq.references = [{ ...m.source }];
    });
    return bpRepoA.plan.revision;
  });
  assert.equal(a3.status, 'Applied locally');

  // Submit Work package, Deliverable, and Requirement for review, then approve all and compile manifest
  bpRepoA.commit('Submit specifications for review', (p) => {
    reviewBlueprintNode(p, wpId, 'In review');
    reviewBlueprintNode(p, delId, 'In review');
    reviewBlueprintNode(p, reqId, 'In review');
  });
  bpRepoA.commit('Approve all package specifications', (p) => {
    reviewBlueprintNode(p, wpId, 'Approved');
    reviewBlueprintNode(p, delId, 'Approved');
    reviewBlueprintNode(p, reqId, 'Approved');
  });
  const compiled = compileBlueprint(bpRepoA.plan, wpId, true);
  assert.equal(compiled.state, 'Compiled locally');
  assert.equal(compiled.scope.workspace, ws.workspaceId);
  assert.equal(compiled.scope.project, projA.projectId);
  assert.deepEqual(
    packageIssues(
      bpRepoA.plan,
      compiled,
      projectRows(scopeA, {
        draft: draftA,
        board: boardA,
        shots: shotsA,
        blueprint: bpRepoA.plan,
      }),
    ),
    [],
  );

  // Runway: intake compiled Blueprint contract -> supply project-scoped Editorial capacity -> approve baseline
  const runwayContract = intakeRunwayContract(
    JSON.parse(serializeBlueprint(compiled, 'Runway', 'JSON')),
  );
  const rwRepoA = importedRunwayRepo([runwayContract]);
  assert.equal(rwRepoA.ctx.project, projA.projectId);
  assert.equal(rwRepoA.p.tasks.length, 1);
  const cap = readCapacity(
    {
      schemaVersion: 1,
      workspace: ws.workspaceId,
      project: projA.projectId,
      revision: 'cap-s4-v1',
      stale: false,
      rows: [
        {
          id: 'Editorial',
          title: 'Local editor',
          capacity: 1,
          calendar: 'Office',
          capabilities: ['Editorial'],
          bookings: [],
        },
      ],
    },
    rwRepoA.ctx,
  );
  rwRepoA.ctx = { ...rwRepoA.ctx, resources: cap };
  rwRepoA.commit('Supply scoped editorial capacity', (p) => {
    p.capacityPin = cap.revision;
  });
  assert.deepEqual(assessRunway(rwRepoA.p, rwRepoA.ctx).problems, []);
  const baselineA = rwRepoA.approve('Producer A', true);
  assert.equal(baselineA.plan.pins[wpId], compiled.id);

  // Readiness: importPackage(Blueprint, Runway) -> verify clean unsigned gate -> authorize GO -> Blueprint edit invalidates to STALE!
  const importedGate = importReadinessPackage(
    JSON.parse(serializeBlueprint(compiled, 'Readiness', 'JSON')),
    runwayManifest(baselineA, 'Readiness'),
    baselineA.at,
  );
  const targetA = importedGate.targets[0];
  assert.equal(targetA.workspace, ws.workspaceId);
  assert.equal(targetA.project, projA.projectId);
  assert.equal(importedGate.view(targetA).status, 'Awaiting authorization');

  importedGate.request(
    targetA,
    targetA.operations.map((o) => o.id),
    'Ready for scoped package review.',
    true,
  );
  importedGate.sign(targetA, 'jo', true);
  assert.equal(importedGate.view(targetA).status, 'GO');

  // Material Blueprint edit -> packageIssues flags drift -> invalidatePackage transitions Readiness gate to STALE
  bpRepoA.commit('Material purpose update', (p) => {
    const req = p.nodes.find((n) => n.id === reqId && n.kind === 'Requirement');
    if (req) req.purpose = 'Revised purpose adding nocturnal lighting requirement.';
  });
  const driftIssues = packageIssues(
    bpRepoA.plan,
    compiled,
    projectRows(scopeA, { draft: draftA, board: boardA, shots: shotsA, blueprint: bpRepoA.plan }),
  );
  assert.ok(driftIssues.length > 0);
  const invalidated = importedGate.invalidatePackage(wpId, driftIssues[0]);
  assert.equal(invalidated, true);
  assert.equal(importedGate.view(targetA).status, 'STALE');

  // 5. Cross-project isolation: sibling projB sees zero rows from projA and rejects cross-project handoff
  const scopeB = { workspaceId: ws.workspaceId, projectId: projB.projectId };
  const boardB = createSessionStoryboard(seedB).board;
  const shotsB = createSessionShotList(seedB).plan;
  const bpB = createSessionBlueprint(seedB);
  const rowsB = projectRows(scopeB, {
    draft: draftA,
    board: boardA,
    shots: shotsA,
    blueprint: bpRepoA.plan,
  });
  assert.equal(rowsB.length, 0);
  const ownBoardBPanel = emptyPanel('P-001', 'Sibling panel');
  boardB.sequences[0].panels.push(ownBoardBPanel);
  const rowsOwnB = projectRows(scopeB, { board: boardB, shots: shotsB, blueprint: bpB });
  const panelRowB = rowsOwnB.find(
    (r) => r.ref.entityType === 'panel' && r.ref.entityId === 'P-001',
  )!;
  assert.throws(
    () =>
      queue.prepare([...rowsStep1, ...rowsOwnB], blockRow.ref, panelRowB.ref, 'Cross-project leak'),
    /Workspace or project mismatch/i,
  );
});

test('25 · WPI-01 Slice 4 closure: live scoped Runway -> Calendar projection and 6-stage Script -> Readiness revision invalidation', () => {
  // 1. Setup newly created workspace & project with an approved scoped Runway schedule
  let state = seedCatalog();
  state = applyCommand(state, {
    type: 'createWorkspace',
    name: 'استوديو المعرفة البصرية',
    niche: 'Visual essays and documentary craft',
    tone: 'teal',
  }).state;
  const ws = state.workspaces.find((w) => w.name === 'استوديو المعرفة البصرية')!;
  state = applyCommand(state, {
    type: 'createProject',
    workspaceId: ws.workspaceId,
    title: 'هندسة القباب العباسية',
    brief: 'تتبع السلسلة الكاملة للتحقق من التقويم والإبطال.',
  }).state;
  const proj = state.projects.find(
    (p) => p.workspaceId === ws.workspaceId && p.title === 'هندسة القباب العباسية',
  )!;
  const scope = { workspaceId: ws.workspaceId, projectId: proj.projectId };
  const seed = { workspaceId: ws.workspaceId, projectId: proj.projectId, title: proj.title };

  // Build Script -> Storyboard -> Shot List -> Blueprint -> Runway -> Readiness chain
  const draft: Draft = {
    id: 'DRAFT-S4C',
    number: 1,
    label: 'Working draft',
    parent: null,
    title: proj.title,
    project: proj.projectId,
    workspace: ws.workspaceId,
    documentId: JSON.stringify([ws.workspaceId, proj.projectId, 'script']),
    revision: 1,
    context: {
      format: 'Documentary',
      language: 'Arabic / English',
      audience: 'General',
      promise: proj.brief,
      tone: 'Editorial',
      targetSeconds: 420,
      wpm: 145,
      reading: 'Measured',
    },
    sections: [
      {
        id: 'SEC-1',
        title: 'Dome Geometry',
        purpose: 'Explain ribbed dome arches',
        status: 'Approved',
        beats: [],
        blocks: [
          {
            ...newBlock(
              'SB-001',
              'Narration',
              'Ribbed brickwork redistributed vault loads evenly.',
            ),
            status: 'Approved',
          },
        ],
      },
    ],
    proposals: [],
    comments: [],
    lexicon: [],
    reviews: [],
  };

  const board = structuredClone(createSessionStoryboard(seed).board);
  const panel = emptyPanel('P-001', 'SHOT-01');
  panel.title = 'Ribbed Dome Cutaway';
  panel.intent = 'Illustrate load transfer through brick ribs.';
  panel.description = 'Cross-section diagram of the dome vault.';
  board.sequences[0].panels.push(panel);

  const shots = structuredClone(createSessionShotList(seed).plan);
  const shot = createShot(
    shots,
    'S01',
    '3D structural cutaway pass of dome ribs',
    'Motion graphics',
  );

  const bpRepo = new BlueprintRepository(createSessionBlueprint(seed));
  let wpId = '';
  let delId = '';
  let reqId = '';
  bpRepo.commit('Author dome sequence blueprint', (p) => {
    const wp = createBlueprintNode(p, 'Work package', 'Dome Cutaway Package');
    wp.purpose = 'Coordinate dome graphic and edit.';
    wp.scope = 'Deliver structural dome cutaway animation.';
    wpId = wp.id;

    const del = createBlueprintNode(p, 'Deliverable', 'Dome Cutaway Master');
    del.purpose = 'Deliver graded 4K dome cutaway clip.';
    del.format = '4K ProRes 422';
    del.spec = '16:9 labeled structural motion cutaway.';
    delId = del.id;

    const req = createBlueprintNode(p, 'Requirement', 'Structural Rib Cutaway');
    req.purpose = 'Match script narration on brick vault load transfer.';
    addBlueprintOrigin(p, req, '', 'Initial editorial brief.');
    reqId = req.id;

    linkBlueprintNodes(p, 'Ownership', wp.id, del.id, 'Package owns dome master.');
    linkBlueprintNodes(p, 'Assignment', req.id, wp.id, 'Assign cutaway to package.');
    linkBlueprintNodes(p, 'Satisfaction', req.id, del.id, 'Master satisfies requirement.');
    saveCriterion(p, {
      id: 'AC-DOME-1',
      deliverable: del.id,
      description: 'Structural labels verified against architectural plate.',
      required: true,
      method: 'Manual review',
      status: 'Passed',
      evidence: 'Arch-Plate-02',
      note: 'Verified locally.',
    });
  });

  // Pin every upstream link through ReviewQueue using the canonical owner structures
  // (Storyboard panel.anchors, Shot List shot.anchors, Blueprint plan.sources + req.origins)
  const queue = new ReviewQueue();
  const r1 = projectRows(scope, { draft, board });
  const blkRef = r1.find((x) => x.ref.entityType === 'block' && x.ref.entityId === 'SB-001')!.ref;
  const pnlRef = r1.find((x) => x.ref.entityType === 'panel' && x.ref.entityId === 'P-001')!.ref;
  const h1 = queue.prepare(r1, blkRef, pnlRef, 'Pin SB-001 to P-001');
  queue.decide(h1.id, 'Approve', 'Lead', r1, (m) => {
    panel.anchors = [
      {
        id: 'AN-S4-1',
        relation: 'Explains',
        source: {
          id: m.source.entityId,
          revision: m.source.revisionId,
          section: 'SEC-1',
          text: draft.sections[0].blocks[0].text,
          claims: [],
          available: true,
          change: 'Reviewed local handoff',
        },
      },
    ];
    return `${board.revision}@1`;
  });
  reviewStoryboardPanel(board, panel, 'Approved', 'Approved dome diagram.', [
    {
      id: 'SB-001',
      revision: blkRef.revisionId,
      section: 'SEC-1',
      text: draft.sections[0].blocks[0].text,
      claims: [],
      available: true,
      change: 'Reviewed local handoff',
    },
  ]);

  const r2 = projectRows(scope, { draft, board, shots });
  const approvedPnlRef = r2.find(
    (x) => x.ref.entityType === 'panel' && x.ref.entityId === 'P-001',
  )!.ref;
  const shotRef = r2.find((x) => x.ref.entityType === 'shot' && x.ref.entityId === shot.id)!.ref;
  const h2 = queue.prepare(r2, approvedPnlRef, shotRef, 'Pin P-001 to shot');
  queue.decide(h2.id, 'Approve', 'Lead', r2, (m) => {
    shot.anchors = [
      {
        kind: 'Storyboard',
        id: m.source.entityId,
        version: m.source.revisionId,
        label: panel.title,
      },
    ];
    return `${shots.revision}@1`;
  });

  const r3 = projectRows(scope, { draft, board, shots, blueprint: bpRepo.plan });
  const shotOriginRef = r3.find(
    (x) => x.ref.entityType === 'shot' && x.ref.entityId === shot.id,
  )!.ref;
  const reqRef = r3.find(
    (x) => x.ref.entityType === 'requirement' && x.ref.entityId === reqId,
  )!.ref;
  const h3 = queue.prepare(r3, shotOriginRef, reqRef, 'Pin shot to Blueprint');
  queue.decide(h3.id, 'Approve', 'Lead', r3, (m) => {
    bpRepo.commit('Pin shot origin', (p) => {
      const sourceId = `Shot List|${m.source.entityId}`;
      p.sources = [
        ...p.sources.filter((s) => s.id !== sourceId),
        {
          id: sourceId,
          workspace: p.workspace,
          project: p.project,
          series: p.series,
          episode: p.episode,
          module: 'Shot List',
          entity: m.source.entityId,
          revision: m.source.revisionId,
          label: shot.description,
          role: 'Execution specification',
        },
      ];
      const reqNode = p.nodes.find((n) => n.id === reqId && n.kind === 'Requirement');
      if (reqNode && reqNode.kind === 'Requirement') {
        addBlueprintOrigin(p, reqNode, sourceId, '');
      }
    });
    return bpRepo.plan.revision;
  });

  bpRepo.commit('Review dome specs', (p) => {
    reviewBlueprintNode(p, wpId, 'In review');
    reviewBlueprintNode(p, delId, 'In review');
    reviewBlueprintNode(p, reqId, 'In review');
  });
  bpRepo.commit('Approve dome specs', (p) => {
    reviewBlueprintNode(p, wpId, 'Approved');
    reviewBlueprintNode(p, delId, 'Approved');
    reviewBlueprintNode(p, reqId, 'Approved');
  });
  const compiled = compileBlueprint(bpRepo.plan, wpId, true);

  // Runway intake + capacity + baseline approval
  const rwRepo = importedRunwayRepo([
    intakeRunwayContract(JSON.parse(serializeBlueprint(compiled, 'Runway', 'JSON'))),
  ]);
  const cap = readCapacity(
    {
      schemaVersion: 1,
      workspace: ws.workspaceId,
      project: proj.projectId,
      revision: 'cap-dome-1',
      stale: false,
      rows: [
        {
          id: 'Editorial',
          title: 'Local editor',
          capacity: 1,
          calendar: 'Office',
          capabilities: ['Editorial'],
          bookings: [],
        },
      ],
    },
    rwRepo.ctx,
  );
  rwRepo.ctx = { ...rwRepo.ctx, resources: cap };
  rwRepo.commit('Apply scoped editorial capacity', (p) => {
    p.capacityPin = cap.revision;
  });
  const baseline = rwRepo.approve('Producer', true);

  // 2. Verify live scoped Runway schedule projects cleanly into Calendar (preserving Runway as canonical owner)
  let schedules = createSeededScopedRunwaySchedules();
  const projectedSchedule = buildScopedRunwaySchedule(
    scope,
    baseline.plan,
    rwRepo.ctx,
    baseline.result,
  );
  schedules = upsertScopedRunwaySchedule(schedules, projectedSchedule, scope);

  const wsEntries = projectRunwayCalendarEntries(state, schedules, ws.workspaceId);
  assert.equal(wsEntries.length, 1);
  assert.equal(wsEntries[0].source, 'runway');
  assert.equal(wsEntries[0].readOnly, true);
  assert.equal(wsEntries[0].title, 'Structural Rib Cutaway');
  assert.equal(wsEntries[0].workspaceId, ws.workspaceId);
  assert.equal(wsEntries[0].projectId, proj.projectId);
  assert.equal(
    wsEntries[0].runwayHref,
    `/pre-production/production-plan/runway?workspace=${encodeURIComponent(ws.workspaceId)}&project=${encodeURIComponent(proj.projectId)}`,
  );
  // Zero leakage into other workspaces; legacy seeded vas-workspace overlay remains intact
  assert.equal(projectRunwayCalendarEntries(state, schedules, 'history-atlas').length, 0);
  const vasEntries = projectRunwayCalendarEntries(state, schedules, 'vas-workspace');
  assert.ok(
    vasEntries.length > 0 &&
      vasEntries.every(
        (e) =>
          e.runwayHref ===
          '/pre-production/production-plan/runway?workspace=vas-workspace&project=vsa-ep1-production',
      ),
  );

  // Completing the project removes its Runway projection from active Calendar automatically
  const activeState = applyCommand(state, {
    type: 'transitionProject',
    ref: scope,
    expected: proj.revision,
    to: 'Active',
  }).state;
  const activeProj = findProject(activeState, scope)!;
  const completedState = applyCommand(activeState, {
    type: 'transitionProject',
    ref: scope,
    expected: activeProj.revision,
    to: 'Completed',
  }).state;
  assert.equal(projectRunwayCalendarEntries(completedState, schedules, ws.workspaceId).length, 0);

  // 3. Verify 6-stage revision-aware invalidation across Script -> Storyboard -> Shot List -> Blueprint -> Runway -> Readiness
  const gateRepo = importReadinessPackage(
    JSON.parse(serializeBlueprint(compiled, 'Readiness', 'JSON')),
    runwayManifest(baseline, 'Readiness'),
    baseline.at,
  );
  const gateTarget = gateRepo.targets[0];
  gateRepo.request(
    gateTarget,
    gateTarget.operations.map((o) => o.id),
    'Authorize dome cutaway package.',
    true,
  );
  gateRepo.sign(gateTarget, 'jo', true);
  assert.equal(gateRepo.view(gateTarget).status, 'GO');

  // Stage A: Script revision bump -> Storyboard pinned Script ref becomes Stale revision AND propagates all the way into Blueprint packageIssues!
  draft.revision = 2;
  draft.sections[0].blocks[0].text = 'Ribbed brickwork and twin rings redistributed vault loads.';
  draft.sections[0].blocks[0].textRevision += 1;
  const afterScriptEdit = projectRows(scope, { draft, board, shots, blueprint: bpRepo.plan });
  const panelDescriptorA = afterScriptEdit.find(
    (x) => x.ref.entityType === 'panel' && x.ref.entityId === 'P-001',
  )!;
  assert.equal(resolve(afterScriptEdit, panelDescriptorA.inputs[0]), 'Stale revision');
  assert.ok(
    packageIssues(bpRepo.plan, compiled, afterScriptEdit).some((msg) =>
      msg.includes('Stale revision · Script SB-001'),
    ),
  );

  // Stage B: Storyboard panel revision bump -> Shot List pinned Panel ref becomes Stale revision AND propagates into Blueprint packageIssues!
  panel.revision = `${board.revision}-r2`;
  const afterPanelEdit = projectRows(scope, { draft, board, shots, blueprint: bpRepo.plan });
  const shotDescriptorB = afterPanelEdit.find(
    (x) => x.ref.entityType === 'shot' && x.ref.entityId === shot.id,
  )!;
  assert.equal(resolve(afterPanelEdit, shotDescriptorB.inputs[0]), 'Stale revision');
  assert.ok(
    packageIssues(bpRepo.plan, compiled, afterPanelEdit).some((msg) =>
      msg.includes('Stale revision · Storyboard P-001'),
    ),
  );

  // Stage C: Shot List shot revision bump -> Blueprint pinned Shot ref becomes Stale revision AND packageIssues flags it!
  shot.revision = `${shots.revision}-r2`;
  const afterShotEdit = projectRows(scope, { draft, board, shots, blueprint: bpRepo.plan });
  const reqDescriptorC = afterShotEdit.find(
    (x) => x.ref.entityType === 'requirement' && x.ref.entityId === reqId,
  )!;
  assert.equal(resolve(afterShotEdit, reqDescriptorC.inputs[0]), 'Stale revision');
  assert.ok(
    packageIssues(bpRepo.plan, compiled, afterShotEdit).some((msg) =>
      msg.includes(`Stale revision · Shot List ${shot.id}`),
    ),
  );

  // Stage D: Runway baseline superseded -> Readiness gate invalidates cleanly to STALE
  rwRepo.commit('Extend dome cutaway duration by 2h', (p) => {
    p.tasks[0].minutes += 120;
  });
  const supersededBase = rwRepo.approve('Producer', true);
  assert.notEqual(supersededBase.id, baseline.id);
  const invalidatedByRunway = gateRepo.invalidatePackage(
    baseline.id,
    'Approved baseline or capacity validation changed.',
  );
  assert.equal(invalidatedByRunway, true);
  assert.equal(gateRepo.view(gateTarget).status, 'STALE');
});

test('26 · WPI-01 Slice 5: Media to Studio Hub route gates, zero demo leakage, rights, preflight, stale-revision detection, and cross-workspace isolation', () => {
  let state = seedCatalog();
  const wsARes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'استوديو الخرائط',
    niche: 'Historical Cartography & Documentary Media',
  });
  state = wsARes.state;
  const wsA = findWorkspace(state, wsARes.createdWorkspace!.workspaceId)!;

  const wsBRes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'مختبر منفصل',
    niche: 'Isolated Sibling Workspace',
  });
  state = wsBRes.state;
  const wsB = findWorkspace(state, wsBRes.createdWorkspace!.workspaceId)!;

  const projARes = applyCommand(state, {
    type: 'createProject',
    workspaceId: wsA.workspaceId,
    title: 'خريطة بغداد المائية',
    brief: 'تتبع القنوات المائية في بغداد التاريخية.',
  });
  state = projARes.state;
  const projA = findProject(state, projARes.createdProject!)!;

  const projBRes = applyCommand(state, {
    type: 'createProject',
    workspaceId: wsB.workspaceId,
    title: 'مشروع شقيق معزول',
    brief: 'Isolated sibling project.',
  });
  state = projBRes.state;
  const projB = findProject(state, projBRes.createdProject!)!;

  // 1. Route gates across all 11 Slice 5 destinations
  const workspaceScopedPaths = [
    '/library',
    '/media-intelligence/semantic-search',
    '/media-intelligence/smart-collections',
    '/templates',
  ];
  const projectScopedPaths = [
    '/pre-production/creative-workflows/library',
    '/pre-production/creative-workflows/editor',
    '/pre-production/creative-workflows/history',
    '/studio/execution-hub',
    '/studio/creative-applications',
    '/studio/review-compare',
    '/studio/operations',
  ];

  for (const path of workspaceScopedPaths) {
    assert.equal(
      evaluateScopedModuleAccess(state, path, `?workspace=${wsA.workspaceId}`).kind,
      'pass',
      `${path} should pass for valid active workspace`,
    );
    assert.equal(
      evaluateScopedModuleAccess(
        state,
        path,
        `?workspace=${wsA.workspaceId}&project=${projA.projectId}`,
      ).kind,
      'pass',
      `${path} should pass for valid active (workspace, project)`,
    );
    assert.equal(
      evaluateScopedModuleAccess(
        state,
        path,
        `?workspace=${wsA.workspaceId}&project=${projB.projectId}`,
      ).kind,
      'invalid',
      `${path} must reject cross-workspace project binding`,
    );
    assert.equal(
      evaluateScopedModuleAccess(state, path, '?workspace=missing-ws').kind,
      'invalid',
      `${path} must reject missing workspace`,
    );
  }

  for (const path of projectScopedPaths) {
    assert.equal(
      evaluateScopedModuleAccess(
        state,
        path,
        `?workspace=${wsA.workspaceId}&project=${projA.projectId}`,
      ).kind,
      'pass',
      `${path} should pass for valid active (workspace, project)`,
    );
    assert.equal(
      evaluateScopedModuleAccess(
        state,
        path,
        `?workspace=${wsA.workspaceId}&project=${projB.projectId}`,
      ).kind,
      'invalid',
      `${path} must reject cross-workspace project binding`,
    );
    assert.equal(
      evaluateScopedModuleAccess(state, path, `?workspace=${wsA.workspaceId}`).kind,
      'unsupported',
      `${path} without projectId must stay gated`,
    );
  }

  // Archived workspace blocks all Slice 5 routes cleanly
  const archivedWsA = applyCommand(state, {
    type: 'archiveWorkspace',
    workspaceId: wsA.workspaceId,
    expected: wsA.revision,
  }).state;
  for (const path of [...workspaceScopedPaths, ...projectScopedPaths]) {
    assert.equal(
      evaluateScopedModuleAccess(
        archivedWsA,
        path,
        `?workspace=${wsA.workspaceId}&project=${projA.projectId}`,
      ).kind,
      'invalid',
      `Archived workspace must block ${path}`,
    );
  }

  // 2. Zero demo fixture leakage across all 5 session dataset builders
  const libDataset = createSessionLibraryDataset({
    workspaceId: wsA.workspaceId,
    workspaceName: wsA.name,
    projects: [{ projectId: projA.projectId, title: projA.title }],
  });
  const miDataset = createSessionMediaIntelligenceDataset({
    workspaceId: wsA.workspaceId,
    workspaceName: wsA.name,
  });
  const tplDataset = createSessionTemplatesDataset({
    workspaceId: wsA.workspaceId,
    workspaceName: wsA.name,
    projects: [{ projectId: projA.projectId, title: projA.title }],
  });
  const cwSeed = createSessionCreativeWorkflowsDataset({
    workspaceId: wsA.workspaceId,
    workspaceName: wsA.name,
    projectId: projA.projectId,
    projectTitle: projA.title,
  });
  const studioSeed = createSessionStudioDataset({
    workspaceId: wsA.workspaceId,
    workspaceName: wsA.name,
    projectId: projA.projectId,
    projectTitle: projA.title,
  });

  const combinedJson = JSON.stringify({
    libDataset,
    miDataset,
    tplDataset,
    cwSeed,
    studioSeed,
  });
  for (const forbidden of [
    'Climate & Science',
    'Broll_City_Exterior',
    'Apollo',
    'Signal Lower Third',
    'Signal vs Noise',
    'The Departure',
    'SC-03',
  ]) {
    assert.ok(!combinedJson.includes(forbidden), `Scoped Slice 5 datasets leaked "${forbidden}"`);
  }
  assert.equal(libDataset.assets.length, 0);
  assert.equal(miDataset.assets.length, 0);
  assert.equal(tplDataset.definitions.length, 0);
  assert.equal(cwSeed.data.runs.length, 0);
  assert.equal(studioSeed.data.proposals.length, 0);
  assert.equal(studioSeed.data.artifactCandidates.length, 0);
  assert.equal(studioSeed.data.readinessGateApprovedByWorkspace[wsA.workspaceId], false);

  // 3. Contextual Library rights (CLEARED_FOR_USE vs RESTRICTED vs UNKNOWN)
  const rightsCtxCleared = getDefaultRightsContext(
    wsA.workspaceId,
    projA.projectId,
    'ASSET-VID-1',
    'VER-1-v1',
    {
      intendedUse: 'editorial-documentary',
      platform: 'YouTube',
      territory: 'Global',
      commercialUse: true,
      evaluationDate: '2026-12-22',
    },
  );
  const rightsCleared = evaluateRightsContext(rightsCtxCleared, [
    {
      id: 'LIC-1',
      assetId: 'ASSET-VID-1',
      provenanceSource: 'Workspace',
      licenseType: 'Cleared Commercial',
      allowedScopes: ['all'],
      allowedPlatforms: ['all'],
      allowedTerritories: ['global'],
      commercialAllowed: true,
      restrictions: [],
      validFrom: '2026-01-01',
      expiresAt: '2030-12-31',
    },
  ]);
  assert.equal(rightsCleared.status, 'CLEARED_FOR_USE');

  const rightsRestricted = evaluateRightsContext(rightsCtxCleared, [
    {
      id: 'LIC-2',
      assetId: 'ASSET-VID-1',
      provenanceSource: 'Archive',
      licenseType: 'Internal Non-Commercial Only',
      allowedScopes: ['internal'],
      commercialAllowed: false,
      restrictions: ['No commercial distribution'],
      validFrom: '2026-01-01',
      expiresAt: '2030-12-31',
    },
  ]);
  assert.equal(rightsRestricted.status, 'RESTRICTED');
  assert.equal(evaluateRightsContext(rightsCtxCleared, []).status, 'UNKNOWN');

  // 4. Media Intelligence stale-revision detection when Library advances v1 -> v2
  assert.equal(
    checkIndexFreshness(
      {
        id: 'ASSET-VID-1',
        assetRevisionId: 'VER-1-v2',
        workspaceId: wsA.workspaceId,
        workspaceName: wsA.name,
        projectId: projA.projectId,
        projectLabel: projA.title,
        seasonLabel: 'Session',
        title: 'Baghdad_Canal_4K.mp4',
        sourceReference: 'library://ws/ASSET-VID-1@VER-1-v2',
        mediaType: 'video',
        sourceState: 'original',
        thumbnailPath: '/images/reference-0.png',
        durationMs: 45000,
        language: 'en-US',
        tags: ['baghdad'],
        description: 'Canal plate',
      },
      {
        assetId: 'ASSET-VID-1',
        assetRevisionId: 'VER-1-v2',
        indexedAssetRevisionId: 'VER-1-v1',
        indexRevisionId: 'IDX-1',
        status: 'up-to-date',
        indexedModalities: ['metadata'],
        lastCheckedLabel: 'Indexed @ v1',
      },
    ),
    'stale-revision',
  );

  // 5. Templates compatibility preflight with pinned Library asset
  tplDataset.inventory.libraryAssets = [
    {
      assetId: 'ASSET-VID-1',
      assetVersionId: 'VER-1-v1',
      workspaceId: wsA.workspaceId,
      displayName: 'Baghdad_Canal_4K.mp4 (v1)',
      mediaType: 'video',
      availability: 'online',
      rightsStatus: 'allowed',
    },
  ];
  tplDataset.definitions.push({
    id: 'TPL-S1',
    workspaceId: wsA.workspaceId,
    ownerModule: 'studio-03l',
    name: 'Baghdad Map Lower Third',
    description: 'Scoped native lower third.',
    productionPurpose: 'Editorial Graphics',
    artifactKind: 'motion-graphics',
    sourceKind: 'team',
    author: wsA.name,
    categoryIds: ['cat-editorial'],
    tags: ['session'],
    currentPublishedVersionId: 'TPL-S1-v1.0',
    createdAt: tplDataset.clockIso,
    updatedAt: tplDataset.clockIso,
  });
  tplDataset.variants.push({
    id: 'VAR-S1-169',
    templateVersionId: 'TPL-S1-v1.0',
    aspectRatio: '16:9',
    width: 1920,
    height: 1080,
    layoutRef: { entityId: 'LAY-S1', revisionId: 'rev-1' },
    supportedLocales: ['en-US', 'ar'],
    changeSummary: '16:9',
  });
  tplDataset.dependencies.push(
    {
      id: 'DEP-S1-RT',
      templateVersionId: 'TPL-S1-v1.0',
      required: true,
      requirement: { kind: 'runtime', engine: 'vas-native', displayName: 'VAS Native' },
      redistributionRights: 'reference-only',
    },
    {
      id: 'DEP-S1-ASSET',
      templateVersionId: 'TPL-S1-v1.0',
      required: true,
      requirement: {
        kind: 'asset',
        assetRef: { assetId: 'ASSET-VID-1', assetVersionId: 'VER-1-v1' },
        displayName: 'Baghdad_Canal_4K.mp4',
        mediaType: 'video',
      },
      redistributionRights: 'reference-only',
    },
  );
  tplDataset.licenses.push({
    id: 'TLIC-S1',
    revisionId: 'r1',
    templateId: 'TPL-S1',
    licenseType: 'Session Production License',
    allowedOperations: ['preview', 'project-use', 'commercial-production'],
    restrictedOperations: ['third-party-redistribution'],
    validFrom: '2026-01-01',
    expiresAt: '2030-12-31',
    notes: 'Allowed in workspace production.',
  });
  tplDataset.versions.push({
    id: 'TPL-S1-v1.0',
    templateId: 'TPL-S1',
    versionLabel: 'v1.0',
    schemaVersion: '1.0',
    lifecycle: 'published',
    engine: 'vas-native',
    inputSchema: [],
    dependencyIds: ['DEP-S1-RT', 'DEP-S1-ASSET'],
    variantIds: ['VAR-S1-169'],
    licenseRef: { entityId: 'TLIC-S1', revisionId: 'r1' },
    previewPresentation: 'local-parameter-preview',
    durationLabel: '00:08',
    changeSummary: 'Initial',
    createdAt: tplDataset.clockIso,
  });
  const tplPreflightOk = evaluateCompatibility({
    templateId: 'TPL-S1',
    versionId: 'TPL-S1-v1.0',
    variantId: 'VAR-S1-169',
    projectId: projA.projectId,
    overrides: [],
    intendedOperation: 'instantiate',
    dataset: tplDataset,
    workspaceId: wsA.workspaceId,
  });
  assert.equal(tplPreflightOk.blockingCount, 0);

  // 6. Creative Workflows starter DAG validates, simulates a candidate, and propagates Library asset staleness
  const cwValidation = validateGraph(cwSeed.data.revisions[0], {
    definitions: NODE_DEFINITIONS,
    parameterSchemas: PARAMETER_SCHEMAS,
    subgraphs: SUBGRAPH_MANIFESTS,
    runtimes: RUNTIME_CAPABILITY_DESCRIPTORS,
    skills: resolveCreativeSkillDescriptors(),
    entities: cwSeed.data.entities,
    temporalBindings: [],
    approvals: [],
    policy: cwSeed.data.policy,
  });
  assert.equal(cwValidation.summary.blockingCount, 0);
  assert.equal(cwValidation.summary.localSimulationEligible, true);

  const cwPlan = prepareExecutionPlan(
    cwSeed.data.revisions[0],
    { kind: 'entire-workflow' },
    'ctx-s5-1',
    cwSeed.data.budgetLedger,
    cwSeed.data.policy,
    {
      definitions: NODE_DEFINITIONS,
      parameterSchemas: PARAMETER_SCHEMAS,
      subgraphs: SUBGRAPH_MANIFESTS,
      runtimes: RUNTIME_CAPABILITY_DESCRIPTORS,
      skills: resolveCreativeSkillDescriptors(),
      entities: cwSeed.data.entities,
      temporalBindings: [],
      approvals: [],
      policy: cwSeed.data.policy,
    },
    new Set(),
    'plan-s5-1',
  );
  assert.equal(cwPlan.ok, true);
  const simOut = simulatePlanOutputs(
    cwPlan.plan!,
    cwSeed.data.revisions[0],
    'RUN-S5-1',
    NODE_DEFINITIONS,
    RUNTIME_CAPABILITY_DESCRIPTORS,
    cwSeed.data.entities,
  );
  assert.equal(simOut.candidates.length, 1);

  const stalePropagation = propagateStaleState(
    {
      ...cwSeed.data.entities[0].ref,
      revisionId: 'rev-2',
    },
    cwSeed.data.revisions[0],
    NODE_DEFINITIONS,
    [],
    simOut.candidates,
    [],
    [],
  );
  assert.ok(stalePropagation.impact.allStaleNodeIds.length >= 1);
  assert.equal(stalePropagation.candidates[0].freshness, 'stale');

  // 7. Studio Hub CIB asset-reference validation enforces rights, revision match, and cross-workspace isolation
  const studioKnown = [
    {
      assetId: 'ASSET-VID-1',
      assetVersionId: 'VER-1-v2',
      workspaceId: wsA.workspaceId,
      projectId: projA.projectId,
      mediaType: 'video' as const,
      rightsStatus: 'CLEARED_FOR_USE' as const,
    },
    {
      assetId: 'ASSET-RESTR-1',
      assetVersionId: 'VER-R-v1',
      workspaceId: wsA.workspaceId,
      projectId: projA.projectId,
      mediaType: 'video' as const,
      rightsStatus: 'RESTRICTED' as const,
    },
  ];
  assert.equal(
    validateAssetReferences([studioKnown[0]], wsA.workspaceId, projA.projectId, studioKnown).valid,
    true,
  );
  // Stale v1 rejected after Library advanced to v2
  assert.equal(
    validateAssetReferences(
      [{ ...studioKnown[0], assetVersionId: 'VER-1-v1' }],
      wsA.workspaceId,
      projA.projectId,
      studioKnown,
    ).valid,
    false,
  );
  // Restricted asset blocked by CIB asset gateway
  assert.equal(
    validateAssetReferences([studioKnown[1]], wsA.workspaceId, projA.projectId, studioKnown).valid,
    false,
  );
  // Cross-workspace asset rejected
  assert.equal(
    validateAssetReferences([studioKnown[0]], wsB.workspaceId, projB.projectId, studioKnown).valid,
    false,
  );
  // Unapproved Readiness gate blocks Studio delivery eligibility honestly
  const deliveryUnready = evaluateDeliveryEligibility({
    candidate: {
      id: 'art-test-v01',
      versionLabel: 'V01',
      title: 'Test Cut V01',
      summary: 'Simulated',
      workspaceId: wsA.workspaceId,
      projectId: projA.projectId,
      sceneRef: { entityId: studioSeed.data.scenes[0].id, revisionId: 'sc01-rev-1' },
      sourceCommandId: 'cmd-1',
      sourceDocumentRevisionRef: {
        entityId: studioSeed.data.documentBindings[0].id,
        revisionId: 'v0.2',
      },
      sourceAssetRefs: [studioKnown[0]],
      mediaType: 'video',
      stagingRef: 'stage://test',
      previewSource: { kind: 'local-poster', src: '/images/moment-reference.png' },
      technicalMeta: {
        resolution: '3840×2160',
        aspectRatio: '16:9',
        durationFrames: 720,
        frameRate: { numerator: 24, denominator: 1 },
        codec: 'ProRes',
        hasOfflineMedia: false,
        hasPlaceholders: false,
        hasCaptionsTrack: true,
      },
      reviewState: 'approved',
      registrationState: 'simulated-registered',
      registeredAssetRef: studioKnown[0],
      createdAt: '2026-12-22T00:30:00Z',
      simulation: true,
    },
    qualityChecks: [],
    reviewFindings: [],
    authorizations: [],
    readinessGateApproved: false,
  });
  assert.equal(deliveryUnready.eligible, false);
  assert.equal(deliveryUnready.readinessSatisfied, false);
  assert.ok(deliveryUnready.blockingReasons.length > 0);
});

test('27 · WPI-01 Slice 5 closure: restricted & unknown rights enforcement, rights revocation, revision-aware approval invalidation, and duplicate Studio handoff prevention', () => {
  let state = seedCatalog();
  const wsRes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'إغلاق الشريحة الخامسة',
    niche: 'Rights & Approval Hardening',
  });
  state = wsRes.state;
  const ws = findWorkspace(state, wsRes.createdWorkspace!.workspaceId)!;
  const projRes = applyCommand(state, {
    type: 'createProject',
    workspaceId: ws.workspaceId,
    title: 'تدقيق الحقوق والتسليم',
    brief:
      'Verify UNKNOWN/RESTRICTED rights, revocation, approval invalidation, and handoff deduplication.',
  });
  state = projRes.state;
  const proj = findProject(state, projRes.createdProject!)!;

  // 1. Restricted AND Unknown asset rights are strictly blocked by CIB validateAssetReferences and delivery eligibility
  const studioKnown = [
    {
      assetId: 'ASSET-OK-1',
      assetVersionId: 'VER-1-v1',
      workspaceId: ws.workspaceId,
      projectId: proj.projectId,
      mediaType: 'video' as const,
      rightsStatus: 'CLEARED_FOR_USE' as const,
    },
    {
      assetId: 'ASSET-RESTR-1',
      assetVersionId: 'VER-R-v1',
      workspaceId: ws.workspaceId,
      projectId: proj.projectId,
      mediaType: 'video' as const,
      rightsStatus: 'RESTRICTED' as const,
    },
    {
      assetId: 'ASSET-UNK-1',
      assetVersionId: 'VER-U-v1',
      workspaceId: ws.workspaceId,
      projectId: proj.projectId,
      mediaType: 'video' as const,
      rightsStatus: 'UNKNOWN' as const,
    },
  ];
  assert.equal(
    validateAssetReferences([studioKnown[0]], ws.workspaceId, proj.projectId, studioKnown).valid,
    true,
  );
  assert.equal(
    validateAssetReferences([studioKnown[1]], ws.workspaceId, proj.projectId, studioKnown).valid,
    false,
  );
  const unkCheck = validateAssetReferences(
    [studioKnown[2]],
    ws.workspaceId,
    proj.projectId,
    studioKnown,
  );
  assert.equal(unkCheck.valid, false);
  assert.ok(unkCheck.errors.some((e) => e.includes('UNKNOWN')));

  // 2. Rights revocation degrades delivery eligibility even when Readiness & Creative Approval were previously approved
  const studioSeed = createSessionStudioDataset({
    workspaceId: ws.workspaceId,
    workspaceName: ws.name,
    projectId: proj.projectId,
    projectTitle: proj.title,
  });
  const baseCandidate = {
    id: 'art-closure-v01',
    versionLabel: 'V01',
    title: 'Closure Cut V01',
    summary: 'Simulated',
    workspaceId: ws.workspaceId,
    projectId: proj.projectId,
    sceneRef: { entityId: studioSeed.data.scenes[0].id, revisionId: 'sc01-rev-1' },
    sourceCommandId: 'cmd-1',
    sourceDocumentRevisionRef: {
      entityId: studioSeed.data.documentBindings[0].id,
      revisionId: 'v0.2',
    },
    sourceAssetRefs: [studioKnown[0]],
    mediaType: 'video' as const,
    stagingRef: 'stage://closure',
    previewSource: { kind: 'local-poster' as const, src: '/images/moment-reference.png' },
    technicalMeta: {
      resolution: '3840×2160',
      aspectRatio: '16:9' as const,
      durationFrames: 720,
      frameRate: { numerator: 24, denominator: 1 },
      codec: 'ProRes',
      hasOfflineMedia: false,
      hasPlaceholders: false,
      hasCaptionsTrack: true,
    },
    reviewState: 'approved' as const,
    registrationState: 'simulated-registered' as const,
    registeredAssetRef: studioKnown[0],
    createdAt: '2026-12-22T01:00:00Z',
    simulation: true as const,
  };
  const passingQc = [
    {
      id: 'qc-1',
      label: 'Technical Spec',
      artifactRevisionRef: { entityId: baseCandidate.id, revisionId: 'V01' },
      requirementRef: { entityId: 'REQ-1', revisionId: 'rev-1' },
      outcome: 'pass' as const,
      evidenceRefs: ['ev-1'],
      verification: 'fixture-only' as const,
      findings: ['Passed'],
    },
  ];
  const creativeAuth = [
    {
      id: 'auth-c-1',
      stage: 'artifact-creative-approval' as const,
      workspaceId: ws.workspaceId,
      projectId: proj.projectId,
      proposalRevisionId: `${baseCandidate.id}@V01`,
      documentBindingId: studioSeed.data.documentBindings[0].id,
      expectedDocumentRevisionId: 'v0.2',
      capabilitySnapshotId: 'capsnap-fc-01',
      allowedOperationIds: ['export-preview' as const],
      policyRevisionId: 'pol-studio-v13',
      reviewer: 'Lead',
      rationale: 'Approved',
      decidedAt: '2026-12-22T01:00:00Z',
      state: 'approved' as const,
      simulation: true as const,
    },
  ];
  const clearedDelivery = evaluateDeliveryEligibility({
    candidate: baseCandidate,
    qualityChecks: passingQc,
    reviewFindings: [],
    authorizations: creativeAuth,
    readinessGateApproved: true,
  });
  assert.equal(clearedDelivery.eligible, true);
  assert.equal(clearedDelivery.rightsCleared, true);

  // Revoke rights -> UNKNOWN or RESTRICTED immediately blocks delivery eligibility!
  for (const revokedStatus of ['RESTRICTED', 'UNKNOWN'] as const) {
    const revokedDelivery = evaluateDeliveryEligibility({
      candidate: {
        ...baseCandidate,
        sourceAssetRefs: [{ ...studioKnown[0], rightsStatus: revokedStatus }],
      },
      qualityChecks: passingQc,
      reviewFindings: [],
      authorizations: creativeAuth,
      readinessGateApproved: true,
    });
    assert.equal(revokedDelivery.eligible, false);
    assert.equal(revokedDelivery.rightsCleared, false);
  }

  // 3. Revision-aware approval invalidation in Creative Workflows when upstream Library/Scene ref changes
  const cwSeed = createSessionCreativeWorkflowsDataset({
    workspaceId: ws.workspaceId,
    workspaceName: ws.name,
    projectId: proj.projectId,
    projectTitle: proj.title,
  });
  const rev = cwSeed.data.revisions[0];
  const approval = {
    id: 'app-exec-1',
    kind: 'execution' as const,
    workspaceId: ws.workspaceId,
    projectId: proj.projectId,
    subjectId: 'plan-1',
    subjectRevisionId: rev.id,
    contextSnapshotId: 'ctx-1',
    policyRevisionId: cwSeed.data.policy.revisionId,
    decision: 'approved' as const,
    reviewer: 'Producer',
    rationale: 'Approved v1',
    decidedAt: '2026-12-22T01:00:00Z',
    simulation: true as const,
  };
  const propStale = propagateStaleState(
    { ...cwSeed.data.entities[0].ref, revisionId: 'rev-2#rights-revoked' },
    rev,
    NODE_DEFINITIONS,
    [],
    [],
    [],
    [approval],
  );
  assert.equal(propStale.approvals[0].decision, 'stale');
});

test('28 · WPI-01 Slice 6A: scoped Channels route gates, Studio deliverable eligibility, idempotent release staging, preflight gates, drift invalidation, and isolation', () => {
  let state = seedCatalog();
  const wsARes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'قنوات الخرائط',
    niche: 'Documentary Distribution',
  });
  state = wsARes.state;
  const wsA = findWorkspace(state, wsARes.createdWorkspace!.workspaceId)!;

  const wsBRes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'قنوات منفصلة',
    niche: 'Isolated Sibling Channels',
  });
  state = wsBRes.state;
  const wsB = findWorkspace(state, wsBRes.createdWorkspace!.workspaceId)!;

  const projARes = applyCommand(state, {
    type: 'createProject',
    workspaceId: wsA.workspaceId,
    title: 'إطلاق وثائقي دجلة',
    brief: 'Scoped Studio deliverable distribution test.',
  });
  state = projARes.state;
  const projA = findProject(state, projARes.createdProject!)!;

  const projBRes = applyCommand(state, {
    type: 'createProject',
    workspaceId: wsB.workspaceId,
    title: 'مشروع شقيق للقنوات',
    brief: 'Isolated project.',
  });
  state = projBRes.state;
  const projB = findProject(state, projBRes.createdProject!)!;

  // 1. All 7 Channels routes pass for valid workspace/(workspace, project) and reject invalid/archived/cross-workspace targets
  for (const path of [
    '/channels/overview',
    '/channels/connected-channels',
    '/channels/distribution',
    '/channels/publishing',
    '/channels/audience',
    '/channels/competitors',
    '/channels/operations',
  ]) {
    assert.equal(
      evaluateScopedModuleAccess(state, path, `?workspace=${wsA.workspaceId}`).kind,
      'pass',
    );
    assert.equal(
      evaluateScopedModuleAccess(
        state,
        path,
        `?workspace=${wsA.workspaceId}&project=${projA.projectId}`,
      ).kind,
      'pass',
    );
    assert.equal(
      evaluateScopedModuleAccess(
        state,
        path,
        `?workspace=${wsA.workspaceId}&project=${projB.projectId}`,
      ).kind,
      'invalid',
    );
  }

  // 2. Newly registered session workspace starts honestly empty inside canonical ChannelsFixtureDataset (zero ST-024 leakage)
  const dataset = createChannelsFixtureDataset();
  dataset.workspaces.push({
    id: wsA.workspaceId,
    label: wsA.name,
    description: wsA.niche,
  });
  assert.equal(
    dataset.destinations.filter((d) => d.workspaceAccessRefs.includes(wsA.workspaceId)).length,
    0,
  );
  assert.equal(dataset.releasePackages.filter((r) => r.workspaceId === wsA.workspaceId).length, 0);

  // Add a credential-free local channel destination for wsA
  const chId = 'CHN-S6A-YT';
  const accId = 'ACC-S6A-YT';
  const connId = 'CONN-S6A-YT';
  const capId = 'CAP-S6A-YT-PUB';
  dataset.accounts.push({
    id: accId,
    platformRef: 'youtube',
    displayName: 'قنوات الخرائط Account',
    accountType: 'Local Fixture Account (Zero Credentials)',
    workspaceAccessRefs: [wsA.workspaceId],
    channelRefs: [chId],
    connectionRefs: [connId],
    origin: 'local-deterministic',
  });
  dataset.destinations.push({
    id: chId,
    platformRef: 'youtube',
    accountRef: accId,
    displayName: 'قنوات الخرائط — YouTube',
    handleLabel: '@maps-yt',
    externalChannelId: null,
    connectionRef: connId,
    workspaceAccessRefs: [wsA.workspaceId],
    origin: 'local-deterministic',
  });
  dataset.connections.push({
    id: connId,
    accountRef: accId,
    adapterRevisionRef: 'ADP-MOCK-NATIVE-V27',
    status: 'connected',
    grantedScopeRefs: ['local.publish.sim'],
    checkedAt: dataset.evaluationClockIso,
    expiresAt: '2027-02-01T00:00:00Z',
    origin: 'local-deterministic',
  });
  dataset.capabilitySnapshots.push({
    id: capId,
    platformRef: 'youtube',
    accountRef: accId,
    channelRef: chId,
    connectionRef: connId,
    operation: 'publish',
    availability: 'supported',
    requiredScopeRefs: ['local.publish.sim'],
    effectivePermissionRefs: ['local.publish.sim'],
    restrictionRefs: [],
    deliveryModes: ['direct', 'manual'],
    requirementsRevisionRef: 'REQ-YOUTUBE-2026Q4',
    sourceDocumentRef: 'fixture://local-channel-creation',
    adapterRevisionRef: 'ADP-MOCK-NATIVE-V27',
    checkedAt: dataset.evaluationClockIso,
    expiresAt: '2027-02-01T00:00:00Z',
    origin: 'local-deterministic',
  });

  // 3. Eligibility gates reject unapproved, unregistered, restricted/unknown rights, and Readiness-unapproved deliverables
  const validDeliverable: StudioDeliverableRef = {
    workspaceId: wsA.workspaceId,
    workspaceName: wsA.name,
    projectId: projA.projectId,
    projectTitle: projA.title,
    candidateId: 'art-s6a-v01',
    versionLabel: 'V01',
    title: 'SC-01 — Tigris Master Cut (V01)',
    summary: 'Approved 4K master cut ready for release review.',
    sourceDocumentBindingId: 'doc-fc-s6a-main',
    sourceDocumentRevisionId: 'v0.2',
    registeredAssetRef: {
      assetId: 'ASSET-VID-S6A',
      assetVersionId: 'VER-S6A-v1',
      workspaceId: wsA.workspaceId,
      projectId: projA.projectId,
      mediaType: 'video',
      rightsStatus: 'CLEARED_FOR_USE',
    },
    reviewState: 'approved',
    registrationState: 'simulated-registered',
    rightsCleared: true,
    readinessGateApproved: true,
  };
  assert.equal(validateStudioDeliverableForChannels(validDeliverable).eligible, true);
  assert.equal(
    validateStudioDeliverableForChannels({ ...validDeliverable, reviewState: 'pending' }).eligible,
    false,
  );
  assert.equal(
    validateStudioDeliverableForChannels({ ...validDeliverable, readinessGateApproved: false })
      .eligible,
    false,
  );
  assert.equal(
    validateStudioDeliverableForChannels({
      ...validDeliverable,
      registeredAssetRef: { ...validDeliverable.registeredAssetRef!, rightsStatus: 'UNKNOWN' },
    }).eligible,
    false,
  );

  // 4. Staging succeeds once, passes all non-compensatory Channels preflight gates, and blocks duplicate staging
  const firstStage = stageStudioDeliverableIntoChannelsDataset(dataset, validDeliverable, chId);
  assert.equal(firstStage.ok, true);
  assert.ok(firstStage.releasePackage);
  assert.equal(firstStage.releasePackage.status, 'draft');
  assert.equal(firstStage.intentPayload?.grantsPublishingAuthority, false);

  const dupStage = stageStudioDeliverableIntoChannelsDataset(dataset, validDeliverable, chId);
  assert.equal(dupStage.ok, false);
  assert.equal(dupStage.duplicate, true);

  // Non-compensatory preflight evaluation (excluding human-authorization which happens explicitly next)
  const rel = firstStage.releasePackage;
  const gateEval = evaluateReleaseGates({
    release: rel,
    story: dataset.stories.find((s) => s.id === rel.sourceStoryRef),
    binding: dataset.variantBindings.find((b) => b.id === rel.variantBindingRef),
    destination: dataset.destinations.find((d) => d.id === rel.targetChannelRef),
    account: dataset.accounts.find((a) => a.id === rel.targetAccountRef),
    connection: dataset.connections.find((c) => c.id === connId),
    publishSnapshot: dataset.capabilitySnapshots.find((c) => c.id === capId),
    adapter: dataset.adapters.find((a) => a.adapterId === 'ADP-MOCK-NATIVE-V27'),
    formatProfile: dataset.formatProfiles.find((f) => f.id === 'FMT-YT-LONG'),
    requirements: dataset.platformRequirements.find((r) => r.id === 'REQ-YOUTUBE-2026Q4'),
    assets: dataset.assets,
    rightsRecords: dataset.rightsRecords,
    metadata: dataset.metadataSnapshots.find((m) => m.id === rel.metadataRevisionRef),
    settings: dataset.publicationSettings[0],
    authorization: undefined,
    calendarEvent: undefined,
    clockIso: dataset.evaluationClockIso,
  });
  const nonAuthBlocks = gateEval.gates.filter(
    (g) =>
      g.category !== 'human-authorization' &&
      g.mandatory &&
      (g.outcome === 'fail' || g.outcome === 'blocked'),
  );
  assert.deepEqual(
    nonAuthBlocks.map((g) => `${g.category}:${g.outcome}`),
    [],
  );

  // 5. Canonical release evidence projection is strictly scoped to wsA (wsB sees 0 releases)
  assert.equal(extractScopedReleaseEvidence(dataset, wsA.workspaceId, projA.projectId).length, 1);
  assert.equal(extractScopedReleaseEvidence(dataset, wsB.workspaceId, projB.projectId).length, 0);

  // 6. Upstream asset revision drift / rights revocation blocks unpublished release and revokes prior authorization
  dataset.authorizations.push({
    id: 'AUTH-S6A-1',
    governanceAuthorizationRef: 'GOV-S6A-1',
    releaseRevisionRef: rel.revisionId,
    releaseFingerprint: rel.releaseFingerprint,
    destinationChannelRef: chId,
    operation: 'publish',
    deliveryMode: 'direct',
    authorizedByRole: 'Producer',
    validFrom: dataset.evaluationClockIso,
    expiresAt: '2026-12-28T23:59:59Z',
    revoked: false,
    origin: 'local-deterministic',
  });
  const drift = invalidateScopedChannelReleasesOnDrift(dataset, {
    workspaceId: wsA.workspaceId,
    projectId: projA.projectId,
    assetId: 'ASSET-VID-S6A',
    currentAssetVersionId: 'VER-S6A-v2',
    currentRightsCleared: false,
  });
  assert.deepEqual(drift.invalidatedReleaseIds, [rel.revisionId]);
  assert.equal(
    dataset.releasePackages.find((r) => r.revisionId === rel.revisionId)?.status,
    'blocked',
  );
  assert.equal(dataset.authorizations.find((a) => a.id === 'AUTH-S6A-1')?.revoked, true);
});

test('29 · WPI-01 Slice 6B: scoped Analytics & Strategy release-evidence linkage with zero fabricated metrics, honest Strategy charter, and cross-workspace isolation', () => {
  // 1. All 6 Analytics + 2 Strategy routes pass for valid active workspace/project and block invalid/archived/mismatched scopes
  let state = seedCatalog();
  const wsARes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'تحليلات الرافدين',
    niche: 'Documentary evidence & strategy',
    tone: 'teal',
  });
  state = wsARes.state;
  const wsA = wsARes.createdWorkspace!;
  const projARes = applyCommand(state, {
    type: 'createProject',
    workspaceId: wsA.workspaceId,
    title: 'توثيق خرائط الفرات',
    brief: 'Analyze and Strategy integration test.',
  });
  state = projARes.state;
  const projA = projARes.createdProject!;

  const wsBRes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'مساحة مستقلة 6B',
    niche: 'Isolated workspace',
    tone: 'indigo',
  });
  state = wsBRes.state;
  const wsB = wsBRes.createdWorkspace!;

  const slice6bRoutes = [
    '/analyze',
    '/analyze/overview',
    '/analyze/content-retention',
    '/analyze/audience',
    '/analyze/opportunities',
    '/analyze/experiments',
    '/analyze/learning',
    '/strategy',
    '/strategy/doctrine-positioning',
    '/strategy/growth-monetization',
  ];
  for (const route of slice6bRoutes) {
    assert.equal(
      evaluateScopedModuleAccess(state, route, `?workspace=${wsA.workspaceId}`).kind,
      'pass',
      `Workspace-scoped ${route} should pass`,
    );
    assert.equal(
      evaluateScopedModuleAccess(
        state,
        route,
        `?workspace=${wsA.workspaceId}&project=${projA.projectId}`,
      ).kind,
      'pass',
      `Project-scoped ${route} should pass`,
    );
    assert.equal(
      evaluateScopedModuleAccess(
        state,
        route,
        `?workspace=${wsB.workspaceId}&project=${projA.projectId}`,
      ).kind,
      'invalid',
      `Cross-workspace mismatch on ${route} must block`,
    );
  }

  // 2. Stage a real canonical Channels release in wsA and project release evidence into Analyze without fabricating metrics
  const channelsData = createChannelsFixtureDataset();
  const chId = `CHN-S6B-${wsA.workspaceId}`;
  const acctId = `ACCT-S6B-${wsA.workspaceId}`;
  const connId = `CONN-S6B-${wsA.workspaceId}`;
  channelsData.accounts.push({
    id: acctId,
    workspaceId: wsA.workspaceId,
    platformRef: 'youtube',
    displayName: 'Euphrates Account',
    handleLabel: '@euphrates',
    credentialBoundaryLabel: 'local-synthetic-no-secrets',
    origin: 'local-deterministic',
  });
  channelsData.destinations.push({
    id: chId,
    workspaceAccessRefs: [wsA.workspaceId],
    platformRef: 'youtube',
    accountRef: acctId,
    displayName: 'تحليلات الرافدين — YouTube',
    handleLabel: '@euphrates',
    connectionRef: connId,
    connectionState: 'connected-simulated',
    defaultDeliveryMode: 'direct',
    supportedDeliveryModes: ['direct', 'manual'],
    active: true,
    origin: 'local-deterministic',
  });
  channelsData.connections.push({
    id: connId,
    workspaceId: wsA.workspaceId,
    accountRef: acctId,
    platformRef: 'youtube',
    state: 'connected-simulated',
    grantedScopes: ['youtube.upload', 'youtube.readonly'],
    missingScopes: [],
    lastCheckedAt: channelsData.evaluationClockIso,
    origin: 'local-deterministic',
  });
  channelsData.capabilitySnapshots.push({
    id: `CAP-S6B-${wsA.workspaceId}`,
    workspaceId: wsA.workspaceId,
    destinationRef: chId,
    platformRef: 'youtube',
    operation: 'publish',
    availability: 'supported',
    permission: 'granted',
    deliveryMode: 'direct',
    requirementsRevisionRef: 'REQ-YOUTUBE-2026Q4',
    adapterRef: 'ADP-MOCK-NATIVE-V27',
    evidenceSourceRef: 'EV-S6B',
    observedAt: channelsData.evaluationClockIso,
    staleAfterIso: '2026-12-30T18:00:00Z',
    limitations: ['Simulated frontend fixture only'],
    origin: 'local-deterministic',
  });

  const deliverable: StudioDeliverableRef = {
    workspaceId: wsA.workspaceId,
    workspaceName: wsA.name,
    projectId: projA.projectId,
    projectTitle: projA.title,
    candidateId: 'CAND-S6B-V01',
    versionLabel: 'V01',
    title: 'توثيق خرائط الفرات — النسخة المعتمدة',
    summary: 'Approved Studio V01 cut.',
    sourceDocumentBindingId: 'DOC-S6B',
    sourceDocumentRevisionId: 'v0.10',
    registeredAssetRef: {
      assetId: 'ASSET-S6B-VID',
      assetVersionId: 'VER-S6B-v1',
      workspaceId: wsA.workspaceId,
      projectId: projA.projectId,
      mediaType: 'video',
      rightsStatus: 'CLEARED_FOR_USE',
    },
    reviewState: 'approved',
    registrationState: 'simulated-registered',
    rightsCleared: true,
    readinessGateApproved: true,
  };
  const staged = stageStudioDeliverableIntoChannelsDataset(channelsData, deliverable, chId);
  assert.equal(staged.ok, true);

  const releaseRefsA = extractScopedReleaseEvidence(channelsData, wsA.workspaceId, projA.projectId);
  const releaseRefsB = extractScopedReleaseEvidence(channelsData, wsB.workspaceId);
  assert.equal(releaseRefsA.length, 1);
  assert.equal(releaseRefsB.length, 0);

  const summaryA = summarizeScopedReleaseEvidence({
    workspaceId: wsA.workspaceId,
    projectId: projA.projectId,
    releaseRefs: releaseRefsA,
  });
  assert.equal(summaryA.linkedReleaseCount, 1);
  assert.equal(summaryA.importedMetricCount, 0);
  assert.equal(summaryA.telemetryStatus, 'no-external-telemetry-imported');

  const projectedPub = projectScopedPublicationFromReleaseRef(releaseRefsA[0]);
  assert.equal(projectedPub.workspaceId, wsA.workspaceId);
  assert.equal(projectedPub.projectId, projA.projectId);
  assert.equal(projectedPub.freshnessState, 'import-pending');
  assert.equal(projectedPub.previewSource.kind, 'unavailable');
  assert.equal(projectedPub.publishedArtifactRef.entityId, 'ASSET-S6B-VID');
  assert.equal(projectedPub.publishedArtifactRef.revisionId, 'VER-S6B-v1');

  // 3. Release-pinned Hypothesis & Learning Candidate contain zero fabricated metrics / causal claims
  const hyp = buildScopedExperimentHypothesisDraft({
    workspaceId: wsA.workspaceId,
    projectId: projA.projectId,
    releaseRef: releaseRefsA[0],
    title: 'Clear map thumbnail framing test',
    statement: 'Does showing the historic Euphrates map increase CTR once telemetry is imported?',
  });
  assert.equal(hyp.status, 'draft');
  assert.equal(hyp.minimumUsefulEffect, null);
  assert.equal(hyp.sourceFindingRefs[0].entityId, releaseRefsA[0].releaseRevisionId);

  const cand = buildScopedLearningCandidateDraft({
    workspaceId: wsA.workspaceId,
    projectId: projA.projectId,
    releaseRef: releaseRefsA[0],
    title: 'Euphrates staging note',
    statement: 'Governed Studio -> Channels staging completed; audience effect remains unmeasured.',
  });
  assert.equal(cand.status, 'candidate');
  assert.equal(cand.claimsCausalEffect, false);
  assert.equal(cand.readinessLabel, 'evidence-incomplete');
  assert.equal(cand.requestedAction, 'request-empirical-evidence');
  assert.equal(cand.sourceRef.entityId, releaseRefsA[0].releaseRevisionId);

  // 4. Honest Strategy session desk has zero fabricated economics / AI Learning / Medical Media leakage
  const deskA = createSessionDesk(channelsData, wsA.workspaceId, wsA.name, wsA.niche, chId);
  assert.equal(deskA.workspaceId, wsA.workspaceId);
  assert.equal(deskA.channelRef, chId);
  assert.equal(deskA.signal, 'Missing');
  assert.equal(deskA.draft.allocation.theses.length, 0);
  assert.equal(deskA.economy.models.length, 0);
  assert.equal(deskA.books.plans.length, 0);
  assert.equal(deskA.draft.scenarios[0].views, null);
  assert.equal(deskA.draft.scenarios[0].rpm, null);
  const emptyCalc = calculateFinancialScenario(deskA.draft.scenarios[0]);
  assert.equal(emptyCalc.rpmRevenue, null);
  assert.equal(emptyCalc.estimatedRevenue, null);
  assert.equal(emptyCalc.economicContribution, null);
  assert.equal(displayAmount(emptyCalc.estimatedRevenue), 'Unknown');
  const serializedDesk = JSON.stringify(deskA);
  assert.equal(serializedDesk.includes('Clinical learners'), false);
  assert.equal(serializedDesk.includes('How model memory works'), false);

  // 5. Strategy evidence ref aggregates canonical Channels + Analyze IDs strictly by workspace
  const stratEvA = buildScopedStrategyEvidenceRef({
    workspaceId: wsA.workspaceId,
    projectId: projA.projectId,
    releaseRefs: releaseRefsA,
    hypotheses: [hyp],
    learningCandidates: [cand],
  });
  const stratEvB = buildScopedStrategyEvidenceRef({
    workspaceId: wsB.workspaceId,
    projectId: null,
    releaseRefs: releaseRefsA,
    hypotheses: [hyp],
    learningCandidates: [cand],
  });
  assert.equal(stratEvA.releaseRefs.length, 1);
  assert.equal(stratEvA.hypothesisIds.length, 1);
  assert.equal(stratEvA.learningCandidateIds.length, 1);
  assert.equal(stratEvB.releaseRefs.length, 0);
  assert.equal(stratEvB.hypothesisIds.length, 0);
  assert.equal(stratEvB.learningCandidateIds.length, 0);
});

test('30 · WPI-01 Slice 6C: scoped AI System preserves shared global registries, isolates context/memory via Context Firewall, and requires governed human approval for proposals', () => {
  // 1. All 10 AI System routes pass for valid active workspaces/projects and block invalid/archived/mismatched targets
  let state = seedCatalog();
  const wsARes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'ذكاء الرافدين',
    niche: 'Governed AI Context',
    tone: 'teal',
  });
  state = wsARes.state;
  const wsA = wsARes.createdWorkspace!;
  const projARes = applyCommand(state, {
    type: 'createProject',
    workspaceId: wsA.workspaceId,
    title: 'مراجعة أرشيف دجلة',
    brief: 'Governed AI context & proposals test.',
  });
  state = projARes.state;
  const projA = projARes.createdProject!;

  const wsBRes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'مساحة أجنبية 6C',
    niche: 'Foreign isolated workspace',
    tone: 'amber',
  });
  state = wsBRes.state;
  const wsB = wsBRes.createdWorkspace!;

  const aiRoutes = [
    '/ai-system',
    '/ai-system/command-center',
    '/ai-system/agents',
    '/ai-system/skills-tools',
    '/ai-system/models',
    '/ai-system/providers',
    '/ai-system/context-memory',
    '/ai-system/governance',
    '/ai-system/runs-observability',
    '/ai-system/evolution-lab',
  ];
  for (const route of aiRoutes) {
    assert.equal(
      evaluateScopedModuleAccess(state, route, `?workspace=${wsA.workspaceId}`).kind,
      'pass',
      `Workspace-scoped ${route} should pass`,
    );
    assert.equal(
      evaluateScopedModuleAccess(
        state,
        route,
        `?workspace=${wsA.workspaceId}&project=${projA.projectId}`,
      ).kind,
      'pass',
      `Project-scoped ${route} should pass`,
    );
    assert.equal(
      evaluateScopedModuleAccess(
        state,
        route,
        `?workspace=${wsB.workspaceId}&project=${projA.projectId}`,
      ).kind,
      'invalid',
      `Cross-workspace mismatch on ${route} must block`,
    );
  }

  // 2. Global registries (Agents, 306 Skills Map, Models) stay shared & intact without duplication
  const aiData = createAiSystemFixtureDataset();
  assert.ok(aiData.agents.length > 0);
  assert.equal(researchSkills.length, 306);
  assert.ok(aiData.models.length > 0);

  // 3. Context Firewall includes canonical wsA items and strictly blocks foreign wsB items
  const wsAItems = buildScopedContextItems({
    workspaceId: wsA.workspaceId,
    workspaceName: wsA.name,
    projectId: projA.projectId,
    projectTitle: projA.title,
    projectRevision: projA.revision,
    projectStatus: projA.status,
    libraryAssets: [
      {
        assetId: 'ASSET-6C-1',
        assetVersionId: 'VER-6C-v1',
        name: 'Tigris_Archive_4K.mp4',
        mediaType: 'video',
        rightsStatus: 'CLEARED_FOR_USE',
      },
    ],
  });
  const foreignWsBItems = buildScopedContextItems({
    workspaceId: wsB.workspaceId,
    workspaceName: wsB.name,
    projectId: null,
    projectTitle: null,
  });

  const packetA = evaluateScopedContextFirewall({
    workspaceId: wsA.workspaceId,
    projectId: projA.projectId,
    candidateItems: [...wsAItems, ...foreignWsBItems],
    contextPolicy: aiData.contextPolicies[0],
  });
  assert.equal(packetA.items.length, 2);
  assert.ok(packetA.items.every((i) => i.workspaceId === wsA.workspaceId));
  assert.equal(packetA.omittedItemCount, 1);
  assert.equal(
    JSON.stringify(packetA).includes(wsB.workspaceId),
    false,
    'Context Firewall must omit foreign-workspace items without leaking foreign workspace IDs',
  );

  // 4. Isolated V24 Memory candidate stays in 'candidate' + 'unverified' + 'workspace-private'
  const mem = buildScopedMemoryCandidate({
    workspaceId: wsA.workspaceId,
    projectId: projA.projectId,
    title: 'Archive framing note',
    summary: 'Preserve 1854 river map callout before chapter 2.',
    sourceEntityId: projA.projectId,
    sourceRevisionId: `r${projA.revision}`,
  });
  assert.equal(mem.lifecycleState, 'candidate');
  assert.equal(mem.factualTrust, 'unverified');
  assert.equal(mem.sensitivity, 'workspace-private');
  assert.equal(mem.scope.kind, 'project');
  assert.equal(mem.scope.workspaceId, wsA.workspaceId);

  // 5. Governed execution proposal binds exact fingerprint and starts in 'pending' (never auto-executed)
  const { snapshot, request } = buildScopedExecutionProposal({
    workspaceId: wsA.workspaceId,
    projectId: projA.projectId,
    targetEntityId: projA.projectId,
    targetRevisionId: `r${projA.revision}`,
    summary: 'Review cleared archival sequence with AGT-014.',
  });
  assert.equal(request.status, 'pending');
  assert.equal(request.approvalPhase, 'proposal-approval');
  assert.equal(snapshot.operationFingerprint, computeOperationFingerprint(snapshot));
  assert.equal(snapshot.workspaceId, wsA.workspaceId);
  assert.equal(snapshot.projectId, projA.projectId);
  assert.equal(snapshot.requestingAgentRef.entityId, 'AGT-014');
});

test('31 · WPI-01 Slice 7 Final Gate: missing metrics vs genuine zero, simulated vs real publication evidence, same-workspace cross-project AI isolation, conditional readiness requirements, and ExecutionGrant invalidation & replay protection', () => {
  let state = seedCatalog();
  const wsRes = applyCommand(state, {
    type: 'createWorkspace',
    name: 'بوابة التدقيق النهائي',
    niche: 'Documentary Integration Verification',
    tone: 'teal',
  });
  state = wsRes.state;
  const ws = findWorkspace(state, wsRes.createdWorkspace!.workspaceId)!;

  const pAlphaRes = applyCommand(state, {
    type: 'createProject',
    workspaceId: ws.workspaceId,
    title: 'مشروع ألفا — دجلة',
    brief: 'Primary project in shared workspace.',
  });
  state = pAlphaRes.state;
  const pAlpha = findProject(state, pAlphaRes.createdProject!)!;

  const pBetaRes = applyCommand(state, {
    type: 'createProject',
    workspaceId: ws.workspaceId,
    title: 'مشروع بيتا — الفرات',
    brief: 'Sibling project inside the exact same workspace.',
  });
  state = pBetaRes.state;
  const pBeta = findProject(state, pBetaRes.createdProject!)!;

  // 1. Missing metrics (null / insufficient-data) vs genuine zero (0)
  const channelsData = createChannelsFixtureDataset();
  const chId = `CHN-S7-IG-${ws.workspaceId}`;
  const accId = `ACC-S7-IG-${ws.workspaceId}`;
  const connId = `CONN-S7-IG-${ws.workspaceId}`;
  channelsData.accounts.push({
    id: accId,
    platformRef: 'instagram',
    displayName: 'Audit Account',
    accountType: 'Local Fixture Account (Zero Credentials)',
    workspaceAccessRefs: [ws.workspaceId],
    channelRefs: [chId],
    connectionRefs: [connId],
    origin: 'local-deterministic',
  });
  channelsData.destinations.push({
    id: chId,
    platformRef: 'instagram',
    accountRef: accId,
    displayName: 'Audit — Instagram',
    handleLabel: '@audit-ig',
    externalChannelId: null,
    connectionRef: connId,
    workspaceAccessRefs: [ws.workspaceId],
    origin: 'local-deterministic',
  });
  channelsData.connections.push({
    id: connId,
    accountRef: accId,
    adapterRevisionRef: 'ADP-MOCK-NATIVE-V27',
    status: 'connected',
    grantedScopeRefs: ['local.publish.sim'],
    checkedAt: channelsData.evaluationClockIso,
    expiresAt: '2027-02-01T00:00:00Z',
    origin: 'local-deterministic',
  });
  channelsData.capabilitySnapshots.push({
    id: `CAP-S7-IG-${ws.workspaceId}`,
    platformRef: 'instagram',
    accountRef: accId,
    channelRef: chId,
    connectionRef: connId,
    operation: 'publish',
    availability: 'supported',
    requiredScopeRefs: ['local.publish.sim'],
    effectivePermissionRefs: ['local.publish.sim'],
    restrictionRefs: [],
    deliveryModes: ['direct', 'manual'],
    requirementsRevisionRef: 'REQ-YOUTUBE-2026Q4',
    sourceDocumentRef: 'fixture://local-channel-creation',
    adapterRevisionRef: 'ADP-MOCK-NATIVE-V27',
    checkedAt: channelsData.evaluationClockIso,
    expiresAt: '2027-02-01T00:00:00Z',
    origin: 'local-deterministic',
  });

  // Also add a YouTube destination for Strategy desk testing
  const ytChId = `CHN-S7-YT-${ws.workspaceId}`;
  channelsData.destinations.push({
    id: ytChId,
    platformRef: 'youtube',
    accountRef: accId,
    displayName: 'Audit — YouTube',
    handleLabel: '@audit-yt',
    externalChannelId: null,
    connectionRef: connId,
    workspaceAccessRefs: [ws.workspaceId],
    origin: 'local-deterministic',
  });

  const desk = createSessionDesk(channelsData, ws.workspaceId, ws.name, ws.niche, ytChId);
  const missingScenario = desk.draft.scenarios[0];
  const missingCalc = calculateFinancialScenario(missingScenario);
  assert.equal(missingScenario.views, null);
  assert.equal(missingScenario.rpm, null);
  assert.equal(missingCalc.rpmRevenue, null);
  assert.equal(missingCalc.estimatedRevenue, null);
  assert.equal(missingCalc.economicContribution, null);
  assert.equal(displayAmount(missingCalc.estimatedRevenue), 'Unknown');

  // Genuine zero scenario evaluates honestly to 0 (distinct from null / Unknown)
  const genuineZeroCalc = calculateFinancialScenario({
    ...missingScenario,
    views: 0,
    rpm: 5,
    income: { Sponsorship: 0, Affiliate: 0, Membership: 0, Product: 0 },
    costs: {
      Editing: 0,
      Research: 0,
      Assets: 0,
      'AI and tools': 0,
      Contractors: 0,
      Distribution: 0,
      'Other cash': 0,
    },
    hours: 2,
    timeValue: 0,
    overhead: 0,
  });
  assert.equal(genuineZeroCalc.rpmRevenue, 0);
  assert.equal(genuineZeroCalc.estimatedRevenue, 0);
  assert.equal(genuineZeroCalc.economicContribution, 0);
  assert.equal(displayAmount(genuineZeroCalc.estimatedRevenue), '0');

  // Analyze Metric Engine distinguishes missing observations from genuine zero
  const viewsDef = resolveMetricDefinition(METRIC_DEFINITIONS, 'views')!;
  const missingAgg = aggregateMetricObservations([], viewsDef);
  assert.equal(missingAgg.status, 'insufficient-data');
  const zeroAgg = aggregateMetricObservations(
    [
      {
        id: 'obs-zero-1',
        workspaceId: ws.workspaceId,
        publicationId: 'pub-zero-1',
        metricDefinitionId: viewsDef.id,
        metricDefinitionVersion: viewsDef.version,
        value: 0,
        unit: viewsDef.unit,
        sourceId: 'src-manual',
        origin: 'manual-import',
        provenanceRef: 'prov-zero',
        periodStart: '2026-12-01T00:00:00Z',
        periodEnd: '2026-12-10T00:00:00Z',
        observedAt: '2026-12-10T00:00:00Z',
        reportingTimezone: 'UTC',
        aggregationWindow: 'interval',
        availability: 'available',
        dimensions: {},
      },
    ],
    viewsDef,
  );
  assert.equal(zeroAgg.status, 'ok');
  if (zeroAgg.status === 'ok') {
    assert.equal(zeroAgg.value.value, 0);
  }

  // 2. Conditional Readiness Requirements (GO vs STALE vs CONDITIONAL GO with excluded scopes)
  const fullGoCheck = evaluateReadinessForDownstream(
    {
      status: 'GO',
      current: true,
      a: {
        decision: 'GO',
        scope: { allowed: ['inspect'], prohibited: [], excluded: [] },
      },
      live: { rows: [{ blocks: false }] },
    },
    'channels',
  );
  assert.equal(fullGoCheck.eligible, true);
  assert.equal(fullGoCheck.conditionsMet, true);

  const staleCheck = evaluateReadinessForDownstream(
    {
      status: 'STALE',
      current: false,
      a: {
        decision: 'GO',
        scope: { allowed: ['inspect'], prohibited: [], excluded: [] },
      },
    },
    'channels',
  );
  assert.equal(staleCheck.eligible, false);

  const conditionalExcludedSnapshot = {
    status: 'CONDITIONAL GO',
    current: true,
    a: {
      decision: 'CONDITIONAL GO',
      scope: {
        allowed: ['edit-internal'],
        prohibited: ['External release', 'Archive'],
        excluded: ['Release cut'],
      },
    },
    live: { rows: [{ blocks: false }] },
  };
  assert.equal(
    evaluateReadinessForDownstream(conditionalExcludedSnapshot, 'studio').eligible,
    true,
  );
  const condChannels = evaluateReadinessForDownstream(conditionalExcludedSnapshot, 'channels');
  assert.equal(condChannels.eligible, false);
  assert.equal(condChannels.conditionsMet, false);
  assert.ok(condChannels.excludedScopes.includes('Release cut'));

  const baseDeliverable: StudioDeliverableRef = {
    workspaceId: ws.workspaceId,
    workspaceName: ws.name,
    projectId: pAlpha.projectId,
    projectTitle: pAlpha.title,
    candidateId: 'CAND-S7-V01',
    versionLabel: 'V01',
    title: 'Tigris Final Cut V01',
    summary: 'Cleared 4K deliverable.',
    sourceDocumentBindingId: 'DOC-S7-ALPHA',
    sourceDocumentRevisionId: 'v0.3',
    registeredAssetRef: {
      assetId: 'ASSET-S7-ALPHA',
      assetVersionId: 'VER-S7-v1',
      workspaceId: ws.workspaceId,
      projectId: pAlpha.projectId,
      mediaType: 'video',
      rightsStatus: 'CLEARED_FOR_USE',
    },
    reviewState: 'approved',
    registrationState: 'simulated-registered',
    rightsCleared: true,
    readinessGateApproved: true,
    readinessDecision: 'GO',
    readinessConditionsMet: true,
    readinessExcludedScopes: [],
  };

  assert.equal(
    validateStudioDeliverableForChannels({
      ...baseDeliverable,
      readinessDecision: 'CONDITIONAL GO',
      readinessConditionsMet: false,
      readinessExcludedScopes: ['External release'],
    }).eligible,
    false,
  );
  assert.equal(
    validateStudioDeliverableForChannels({
      ...baseDeliverable,
      readinessDecision: 'STALE',
    }).eligible,
    false,
  );
  assert.equal(validateStudioDeliverableForChannels(baseDeliverable).eligible, true);

  // 3. Simulated vs Real Publication Evidence (never fabricating publishedAt or mislabeling as real/manual-import)
  const staged = stageStudioDeliverableIntoChannelsDataset(channelsData, baseDeliverable, chId);
  assert.equal(staged.ok, true);
  const rel = staged.releasePackage!;

  // Undispatched state
  const preDispatchEvidence = extractScopedReleaseEvidence(
    channelsData,
    ws.workspaceId,
    pAlpha.projectId,
  );
  assert.equal(preDispatchEvidence.length, 1);
  assert.equal(preDispatchEvidence[0].evidenceAuthenticity, 'not-dispatched');
  assert.equal(preDispatchEvidence[0].publishedAt, null);
  assert.equal(preDispatchEvidence[0].platformRef, 'instagram');
  const prePubRef = projectScopedPublicationFromReleaseRef(preDispatchEvidence[0]);
  assert.equal(prePubRef.platform, 'Instagram');
  assert.equal(prePubRef.publishedAt, '');
  assert.equal(prePubRef.dataOrigin, 'synthetic-fixture');
  const preSummary = summarizeScopedReleaseEvidence({
    workspaceId: ws.workspaceId,
    projectId: pAlpha.projectId,
    releaseRefs: preDispatchEvidence,
  });
  assert.equal(preSummary.evidenceStatus, 'not-dispatched');
  assert.equal(preSummary.simulatedPublishedReleaseCount, 0);
  assert.equal(preSummary.realVerifiedReleaseCount, 0);

  // Simulated publication with synthetic receipt
  channelsData.publicationRecords.push({
    id: 'PUB-S7-SIM-1',
    workspaceId: ws.workspaceId,
    releasePackageRevisionRef: rel.revisionId,
    destinationChannelRef: chId,
    publicationIntentRef: `INTENT-${rel.id}`,
    operationRef: 'RUN-S7-SIM',
    attemptRefs: ['ATT-S7-1'],
    providerIdempotencySupported: true,
    externalPublicationId: 'ext-sim-s7-1',
    externalUrl: 'https://platform.demo/post/ext-sim-s7-1',
    receiptRefs: ['RCPT-S7-SYNTH-1'],
    executionState: 'completed',
    publicationOutcome: 'published',
    publishedAt: channelsData.evaluationClockIso,
    lastVerifiedAt: channelsData.evaluationClockIso,
    verificationState: 'verified',
    origin: 'synthetic-fixture',
  });
  channelsData.publicationReceipts.push({
    id: 'RCPT-S7-SYNTH-1',
    publicationRecordRef: 'PUB-S7-SIM-1',
    operationRef: 'RUN-S7-SIM',
    attemptRef: 'ATT-S7-1',
    destinationChannelRef: chId,
    kind: 'synthetic',
    externalPublicationId: 'ext-sim-s7-1',
    evidenceRefs: ['EV-S7-SYNTH-1'],
    summary: 'Synthetic simulation receipt only.',
    observedAt: channelsData.evaluationClockIso,
    origin: 'synthetic-fixture',
  });
  const postDispatchEvidence = extractScopedReleaseEvidence(
    channelsData,
    ws.workspaceId,
    pAlpha.projectId,
  );
  assert.equal(postDispatchEvidence[0].evidenceAuthenticity, 'simulated-receipt');
  assert.equal(postDispatchEvidence[0].isSimulated, true);
  assert.equal(postDispatchEvidence[0].origin, 'synthetic-fixture');
  const postPubRef = projectScopedPublicationFromReleaseRef(postDispatchEvidence[0]);
  assert.equal(postPubRef.dataOrigin, 'synthetic-fixture');
  assert.equal(postPubRef.freshnessState, 'import-pending');
  const postSummary = summarizeScopedReleaseEvidence({
    workspaceId: ws.workspaceId,
    projectId: pAlpha.projectId,
    releaseRefs: postDispatchEvidence,
  });
  assert.equal(postSummary.evidenceStatus, 'simulated-only');
  assert.equal(postSummary.simulatedPublishedReleaseCount, 1);
  assert.equal(postSummary.realVerifiedReleaseCount, 0);
  assert.equal(postSummary.importedMetricCount, 0);

  // 4. Same-Workspace Cross-Project AI Context & Strategy Evidence Isolation
  const aiData = createAiSystemFixtureDataset();
  const alphaItems = buildScopedContextItems({
    workspaceId: ws.workspaceId,
    workspaceName: ws.name,
    projectId: pAlpha.projectId,
    projectTitle: pAlpha.title,
    projectRevision: pAlpha.revision,
    projectStatus: pAlpha.status,
    libraryAssets: [
      {
        assetId: 'ASSET-WS-SHARED',
        assetVersionId: 'v1',
        name: 'Workspace_Shared_Intro.mp4',
        mediaType: 'video',
        rightsStatus: 'CLEARED_FOR_USE',
      },
      {
        assetId: 'ASSET-ALPHA-PRIVATE',
        assetVersionId: 'v1',
        name: 'Alpha_Tigris_Secret.mp4',
        mediaType: 'video',
        rightsStatus: 'CLEARED_FOR_USE',
        projectId: pAlpha.projectId,
      },
    ],
    releaseRefs: postDispatchEvidence,
  });
  const betaItems = buildScopedContextItems({
    workspaceId: ws.workspaceId,
    workspaceName: ws.name,
    projectId: pBeta.projectId,
    projectTitle: pBeta.title,
    projectRevision: pBeta.revision,
    projectStatus: pBeta.status,
    libraryAssets: [
      {
        assetId: 'ASSET-BETA-PRIVATE',
        assetVersionId: 'v1',
        name: 'Beta_Euphrates_Private.mp4',
        mediaType: 'video',
        rightsStatus: 'CLEARED_FOR_USE',
        projectId: pBeta.projectId,
      },
    ],
  });

  const packetAlpha = evaluateScopedContextFirewall({
    workspaceId: ws.workspaceId,
    projectId: pAlpha.projectId,
    candidateItems: [...alphaItems, ...betaItems],
    contextPolicy: aiData.contextPolicies[0],
  });
  assert.ok(
    packetAlpha.items.every(
      (item) =>
        item.workspaceId === ws.workspaceId &&
        (item.projectId === null || item.projectId === pAlpha.projectId),
    ),
  );
  assert.equal(
    packetAlpha.firewallEvaluations.filter(
      (ev) => ev.itemId === 'redacted-foreign-project-resource' && ev.decision === 'blocked',
    ).length,
    2,
    'Context Firewall must block and redact both sibling-project charter and sibling-project private asset',
  );
  const serializedAlphaPacket = JSON.stringify(packetAlpha);
  assert.equal(serializedAlphaPacket.includes(pBeta.projectId), false);
  assert.equal(serializedAlphaPacket.includes('Beta_Euphrates_Private'), false);
  assert.equal(serializedAlphaPacket.includes(pBeta.title), false);

  // Strategy evidence ref also enforces same-workspace cross-project isolation
  const hypAlpha = buildScopedExperimentHypothesisDraft({
    workspaceId: ws.workspaceId,
    projectId: pAlpha.projectId,
    releaseRef: postDispatchEvidence[0],
    title: 'Alpha packaging test',
    statement: 'Test alpha framing once real telemetry arrives.',
    idSuffix: 'a1',
  });
  const candAlpha = buildScopedLearningCandidateDraft({
    workspaceId: ws.workspaceId,
    projectId: pAlpha.projectId,
    releaseRef: postDispatchEvidence[0],
    title: 'Alpha candidate note',
    statement: 'Simulated release completed; telemetry pending.',
    idSuffix: 'a1',
  });
  const stratForBeta = buildScopedStrategyEvidenceRef({
    workspaceId: ws.workspaceId,
    projectId: pBeta.projectId,
    releaseRefs: postDispatchEvidence,
    hypotheses: [hypAlpha],
    learningCandidates: [candAlpha],
  });
  assert.equal(stratForBeta.releaseRefs.length, 0);
  assert.equal(stratForBeta.hypothesisIds.length, 0);
  assert.equal(stratForBeta.learningCandidateIds.length, 0);

  // 5. ExecutionGrant Invalidation & Replay Protection
  const { snapshot: snapAlpha } = buildScopedExecutionProposal({
    workspaceId: ws.workspaceId,
    projectId: pAlpha.projectId,
    targetEntityId: pAlpha.projectId,
    targetRevisionId: 'r1',
    summary: 'Governed proposal for Alpha r1.',
    nowIso: '2026-12-22T10:00:00Z',
    expiresAtIso: '2026-12-25T10:00:00Z',
    idSuffix: 's7',
  });
  const grantAlpha = {
    id: 'GRT-S7-ALPHA-1',
    operationSnapshotId: snapAlpha.id,
    operationFingerprint: snapAlpha.operationFingerprint,
    approvalReceiptId: 'RCP-S7-ALPHA-1',
    authorizingPolicyRef: snapAlpha.policyRef,
    runId: snapAlpha.runId,
    workspaceId: snapAlpha.workspaceId,
    maxCostMicrosUsd: snapAlpha.maxEstimatedCostMicrosUsd,
    maxUses: 1,
    consumedUses: 0,
    expiresAt: '2026-12-25T10:00:00Z',
    revokedAt: null as string | null,
  };
  const validDispatch = {
    runId: snapAlpha.runId,
    workspaceId: ws.workspaceId,
    projectId: pAlpha.projectId,
    targetResourceRef: snapAlpha.targetResourceRef,
    validatedParameters: snapAlpha.validatedParameters,
    providerRouteId: snapAlpha.providerRouteId,
    externalDestinationRefs: snapAlpha.externalDestinationRefs,
    requestedCostMicrosUsd: 0,
    currentResourceRevisionId: 'r1',
    currentPolicyRevisionId: snapAlpha.policyRef.revisionId,
    permissionEffect: 'require-approval' as const,
    availableBudgetMicrosUsd: 0,
    currentTimeIso: '2026-12-22T12:00:00Z',
  };

  // Valid first execution passes
  assert.equal(validateExecutionGrant(grantAlpha, snapAlpha, validDispatch).valid, true);
  // Same-workspace cross-project replay is rejected
  const crossProjectCheck = validateExecutionGrant(grantAlpha, snapAlpha, {
    ...validDispatch,
    projectId: pBeta.projectId,
  });
  assert.equal(crossProjectCheck.valid, false);
  // Parameter tamper is rejected
  const tamperCheck = validateExecutionGrant(grantAlpha, snapAlpha, {
    ...validDispatch,
    validatedParameters: {
      workspaceId: ws.workspaceId,
      projectId: pAlpha.projectId,
      mode: 'auto-exec',
    },
  });
  assert.equal(tamperCheck.valid, false);
  // Target revision drift invalidates grant
  const staleRevCheck = validateExecutionGrant(grantAlpha, snapAlpha, {
    ...validDispatch,
    currentResourceRevisionId: 'r2',
  });
  assert.equal(staleRevCheck.valid, false);
  // Revoked grant is rejected
  const revokedCheck = validateExecutionGrant(
    { ...grantAlpha, revokedAt: '2026-12-22T11:00:00Z' },
    snapAlpha,
    validDispatch,
  );
  assert.equal(revokedCheck.valid, false);
  // Single-use replay (consumedUses === maxUses) is rejected
  const replayCheck = validateExecutionGrant(
    { ...grantAlpha, consumedUses: 1 },
    snapAlpha,
    validDispatch,
  );
  assert.equal(replayCheck.valid, false);
  // Expired grant is rejected
  const expiredCheck = validateExecutionGrant(grantAlpha, snapAlpha, {
    ...validDispatch,
    currentTimeIso: '2026-12-26T00:00:00Z',
  });
  assert.equal(expiredCheck.valid, false);

  // 6. Legacy Strategy V5 -> Analyze read-only sample deep-links remain preserved while unknown workspaces stay blocked
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/analyze/opportunities',
      '?growth=OPP-021%40r1&workspace=ws-ai-learning-demo&channel=CHN-YT-MAIN',
    ).kind,
    'pass',
  );
  assert.equal(
    evaluateScopedModuleAccess(
      state,
      '/analyze/learning',
      '?playbook=CP-09%40r1&workspace=ws-ai-learning-demo&channel=CHN-YT-MAIN',
    ).kind,
    'pass',
  );
  assert.equal(
    evaluateScopedModuleAccess(state, '/analyze/opportunities', '?workspace=ws-ai-learning-demo')
      .kind,
    'invalid',
  );
});

test('32 · WPI-01 Slice 7 End-to-End Acceptance Journey on newly created workspace & project (Ideas -> Series -> Research -> Story -> Script -> Production -> Readiness -> Media/Studio -> Channels -> Analyze -> Strategy -> AI System -> Lifecycle & Archive)', () => {
  // 1. Fresh workspace + Idea -> idempotent Draft project promotion (zero demo fixtures)
  let catalog = seedCatalog();
  const wsRes = applyCommand(catalog, {
    type: 'createWorkspace',
    name: 'رحلة التحقق الكاملة',
    niche: 'Urban Cartography',
    tone: 'teal',
  });
  catalog = wsRes.state;
  const ws = findWorkspace(catalog, wsRes.createdWorkspace!.workspaceId)!;

  const ideasState = createScopedIdeasState(ws);
  assert.equal(ideasState.ideas.length, 0);
  const newIdea = createIdeaRecord({
    workspaceId: ws.workspaceId,
    defaultAudience: 'Urban cartography viewers',
    clusters: ideasState.clusterRecords,
    fields: {
      title: 'خرائط دجلة المفقودة',
      description: 'Investigate 19th-century river cartography.',
      editorialApproval: 'approved',
    },
    id: 'idea-s7-tigris',
  });
  const promoted = promoteIdeaToProject(catalog, [newIdea], {
    workspaceId: ws.workspaceId,
    ideaId: newIdea.id,
    expectedIdeaRevision: newIdea.revision,
  });
  catalog = promoted.catalog;
  const project = promoted.project;
  assert.equal(project.status, 'Draft');
  assert.equal(project.sourceIdeaId, newIdea.id);
  // Duplicate promotion blocked
  assert.throws(
    () =>
      promoteIdeaToProject(catalog, promoted.ideas, {
        workspaceId: ws.workspaceId,
        ideaId: newIdea.id,
        expectedIdeaRevision: promoted.idea.revision,
      }),
    /already promoted/i,
  );

  // 2. Generic Series Studio starts empty for new workspace
  const seriesState = createSessionSeriesState(ws);
  assert.equal(seriesState.series.length, 0);
  assert.equal(seriesState.episodes.length, 0);

  // 3. Research -> Narrative -> Script -> Storyboard -> Shot List -> Blueprint -> Runway -> Calendar -> Readiness
  const researchState = createSessionResearchState(ws, []);
  const withProjResearch = ensureResearchProject(researchState, project, ws.niche);
  assert.equal(
    withProjResearch.projects.some((p) => p.id === project.projectId),
    true,
  );

  const narrative = createSessionNarrativeData({
    workspaceId: ws.workspaceId,
    projectId: project.projectId,
    title: project.title,
    brief: project.brief,
  });
  assert.equal(narrative.beats.length, 0);

  const storyboard = createSessionStoryboard({
    workspaceId: ws.workspaceId,
    projectId: project.projectId,
    title: project.title,
  });
  assert.equal(storyboard.board.sequences[0].panels.length, 0);

  const shotList = createSessionShotList({
    workspaceId: ws.workspaceId,
    projectId: project.projectId,
    title: project.title,
  });
  assert.equal(shotList.plan.shots.length, 0);

  const bpPlan = createSessionBlueprint({
    workspaceId: ws.workspaceId,
    projectId: project.projectId,
    title: project.title,
  });
  const bpRepo = new BlueprintRepository(bpPlan);
  let wpId = '';
  let delId = '';
  let reqId = '';
  bpRepo.commit('Author cartography package, deliverable, and requirement', (p) => {
    const wp = createBlueprintNode(p, 'Work package', 'Cartography Master Package');
    wp.owner = 'Editorial';
    wp.purpose = 'Master delivery package for Tigris maps documentary.';
    wp.scope = 'Deliver verified Tigris river cartography documentary cut.';
    wpId = wp.id;

    const del = createBlueprintNode(p, 'Deliverable', '4K Master Delivery');
    del.purpose = 'Deliver final cleared 4K master cut.';
    del.format = '4K ProRes 422 HQ';
    del.spec = '16:9 archival composite.';
    delId = del.id;

    const req = createBlueprintNode(p, 'Requirement', 'Clear 1854 river archive plate');
    req.purpose = 'Verify archival map rights in Library.';
    addBlueprintOrigin(p, req, '', 'Initial manual brief.');
    reqId = req.id;

    linkBlueprintNodes(p, 'Ownership', wp.id, del.id, 'Package owns master delivery.');
    linkBlueprintNodes(p, 'Assignment', req.id, wp.id, 'Assign archive requirement to package.');
    linkBlueprintNodes(p, 'Satisfaction', req.id, del.id, 'Master cut satisfies requirement.');
    saveCriterion(p, {
      id: 'AC-S7-1',
      deliverable: del.id,
      description: 'Archive clearance recorded in Library.',
      required: true,
      method: 'Manual review',
      status: 'Passed',
      evidence: 'LIB-CLEAR-1854',
      note: 'Verified locally.',
    });
  });
  bpRepo.commit('Submit specifications for review', (p) => {
    reviewBlueprintNode(p, wpId, 'In review');
    reviewBlueprintNode(p, delId, 'In review');
    reviewBlueprintNode(p, reqId, 'In review');
  });
  bpRepo.commit('Approve package specifications', (p) => {
    reviewBlueprintNode(p, wpId, 'Approved');
    reviewBlueprintNode(p, delId, 'Approved');
    reviewBlueprintNode(p, reqId, 'Approved');
  });
  const compiled = compileBlueprint(bpRepo.plan, wpId, true);
  assert.equal(compiled.state, 'Compiled locally');

  const rwContract = intakeRunwayContract(
    JSON.parse(serializeBlueprint(compiled, 'Runway', 'JSON')),
  );
  const rwRepo = importedRunwayRepo([rwContract]);
  const rwCap = readCapacity(
    {
      schemaVersion: 1,
      workspace: ws.workspaceId,
      project: project.projectId,
      revision: 'cap-s7-v1',
      stale: false,
      rows: [
        {
          id: 'Editorial',
          title: 'Cartography Editor',
          capacity: 1,
          calendar: 'Office',
          capabilities: ['Editorial'],
          bookings: [],
        },
      ],
    },
    rwRepo.ctx,
  );
  rwRepo.ctx = { ...rwRepo.ctx, resources: rwCap };
  rwRepo.commit('Apply project capacity', (p) => {
    p.capacityPin = rwCap.revision;
  });
  const rwBaseline = rwRepo.approve('Musab', true);
  const rwResult = assessRunway(rwRepo.p, rwRepo.ctx).result;

  // Live Runway -> Calendar projection respects workspace/project scope
  const calSchedules = upsertScopedRunwaySchedule(
    [],
    buildScopedRunwaySchedule(project, rwRepo.p, rwRepo.ctx, rwResult),
    project,
  );
  const projectedCal = projectRunwayCalendarEntries(catalog, calSchedules, ws.workspaceId);
  assert.ok(
    projectedCal.every(
      (e) => e.workspaceId === ws.workspaceId && e.projectId === project.projectId,
    ),
  );

  // Readiness intake + producer GO authorization
  const rdRepo = importReadinessPackage(
    JSON.parse(serializeBlueprint(compiled, 'Readiness', 'JSON')),
    runwayManifest(rwBaseline, 'Readiness'),
    rwBaseline.at,
  );
  const pkgTarget = rdRepo.targets[0];
  rdRepo.request(
    pkgTarget,
    pkgTarget.operations.map((o) => o.id),
    'Ready for Studio & Channels',
    true,
  );
  rdRepo.sign(pkgTarget, 'jo', true);
  const rdView = rdRepo.view(pkgTarget);
  assert.equal(rdView.status, 'GO');
  assert.equal(evaluateReadinessForDownstream(rdView, 'studio').eligible, true);
  assert.equal(evaluateReadinessForDownstream(rdView, 'channels').eligible, true);

  // 4. Media / Library / Studio / Channels / Analyze / Strategy / AI System all start clean with zero demo leakage
  const libDs = createSessionLibraryDataset({
    workspaceId: ws.workspaceId,
    workspaceName: ws.name,
    workspaceDescription: ws.niche,
    projects: [{ projectId: project.projectId, title: project.title }],
  });
  assert.equal(libDs.assets.length, 0);
  const cwSeed = createSessionCreativeWorkflowsDataset({
    workspaceId: ws.workspaceId,
    workspaceName: ws.name,
    projectId: project.projectId,
    projectTitle: project.title,
  });
  assert.equal(cwSeed.data.workflows.length, 1);
  assert.equal(cwSeed.data.workflows[0].workspaceId, ws.workspaceId);
  assert.equal(cwSeed.data.runs.length, 0);
  assert.equal(JSON.stringify(cwSeed).includes('Signal vs Noise'), false);
  const studioSeed = createSessionStudioDataset({
    workspaceId: ws.workspaceId,
    workspaceName: ws.name,
    projectId: project.projectId,
    projectTitle: project.title,
  });
  assert.equal(studioSeed.data.proposals.length, 0);

  // 5. Lifecycle state machine & archive preservation (Draft -> Active -> Paused -> Archive -> Restore keeps Paused)
  const projRef = { workspaceId: ws.workspaceId, projectId: project.projectId };
  assert.throws(
    () =>
      applyCommand(catalog, {
        type: 'transitionProject',
        ref: projRef,
        expected: project.revision,
        to: 'Completed',
      }),
    /Invalid lifecycle transition/i,
  );
  const toActive = applyCommand(catalog, {
    type: 'transitionProject',
    ref: projRef,
    expected: project.revision,
    to: 'Active',
  });
  catalog = toActive.state;
  const activeProj = findProject(catalog, projRef)!;
  assert.equal(canEdit(catalog, activeProj), true);

  const toPaused = applyCommand(catalog, {
    type: 'transitionProject',
    ref: projRef,
    expected: activeProj.revision,
    to: 'Paused',
  });
  catalog = toPaused.state;
  const pausedProj = findProject(catalog, projRef)!;
  assert.equal(canEdit(catalog, pausedProj), false);

  const archived = applyCommand(catalog, {
    type: 'archiveProject',
    ref: projRef,
    expected: pausedProj.revision,
  });
  catalog = archived.state;
  const archivedProj = findProject(catalog, projRef)!;
  assert.equal(
    evaluateScopedModuleAccess(
      catalog,
      '/ai-system/command-center',
      `?workspace=${ws.workspaceId}&project=${project.projectId}`,
    ).kind,
    'invalid',
  );
  const restored = applyCommand(catalog, {
    type: 'restoreProject',
    ref: projRef,
    expected: archivedProj.revision,
  });
  catalog = restored.state;
  assert.equal(findProject(catalog, projRef)!.status, 'Paused');
});

test('Workspace memory preserves supported views and rejects foreign or unavailable destinations', () => {
  const state = seedCatalog();
  const id = 'medical-media';
  const timeline = '/pre-production/ideas?workspace=medical-media&view=timeline';
  assert.equal(resumableHref(state, id, timeline + '&new=workspace&source=handoff'), timeline);
  assert.equal(
    resumableHref(state, id, '/calendar?workspace=medical-media&day=2027-01-15'),
    '/calendar?workspace=medical-media&day=2027-01-15',
  );

  for (const href of [
    '//example.com/home?workspace=medical-media',
    'https://example.com/home?workspace=medical-media',
    '/home?workspace=history-atlas',
    '/home?workspace=medical-media&workspace=history-atlas',
    '/home?workspace=medical-media&project=medieval-trade-maps',
    '/home?workspace=medical-media&view=missing',
    '/channels/unknown-page?workspace=medical-media',
  ]) {
    assert.equal(resumableHref(state, id, href), null, href);
  }

  const projectHref = '/home?workspace=medical-media&project=ct-windowing-guide';
  const memory = new Map([[id, projectHref]]);
  assert.equal(resumeHref(memory, state, id), projectHref);
  const archived = applyCommand(state, {
    type: 'archiveProject',
    ref: { workspaceId: id, projectId: 'ct-windowing-guide' },
    expected: 1,
  }).state;
  assert.equal(resumeHref(memory, archived, id), '/home?workspace=medical-media');
});

test('Workspace TTL is based on activity, archives by revision, and restarts on restore', () => {
  const start = '2026-12-01T00:00:00Z';
  const visit = '2026-12-07T00:00:00Z';
  const expires = '2026-12-14T00:00:00Z';
  const create = {
    type: 'createWorkspace',
    name: 'Temporary research',
    niche: 'Lifecycle QA',
    status: 'disposable',
    ttlDays: 7,
    now: start,
    templateId: 'medical-campaign',
    today: '2026-12-01',
  } as const;
  assert.throws(() => applyCommand(seedCatalog(), { ...create, ttlDays: 0 }), /between 1 and 90/);
  assert.throws(() => applyCommand(seedCatalog(), { ...create, now: '2026-12-01' }), /valid UTC/);
  const { state, createdWorkspace } = applyCommand(seedCatalog(), create);
  const { workspaceId } = createdWorkspace!;
  const initial = findWorkspace(state, workspaceId)!;
  const touched = applyCommand(state, { type: 'touchWorkspace', workspaceId, now: visit }).state;
  assert.equal(findWorkspace(touched, workspaceId)!.revision, initial.revision);
  assert.equal(ttlDaysRemaining(findWorkspace(touched, workspaceId)!, '2026-12-08T00:00:00Z'), 6);
  assert.equal(
    applyCommand(touched, { type: 'touchWorkspace', workspaceId, now: start }).state,
    touched,
  );
  assert.equal(
    applyCommand(touched, { type: 'touchWorkspace', workspaceId, now: expires }).state,
    touched,
  );
  assert.deepEqual(expiredWorkspaces(touched, '2026-12-13T23:59:59Z'), []);
  assert.throws(
    () =>
      applyCommand(touched, {
        type: 'setWorkspaceStatus',
        workspaceId,
        expected: initial.revision,
        to: 'paused',
        now: visit,
      }),
    /Invalid workspace transition/,
  );

  const swept = applyCommand(touched, { type: 'sweepWorkspaceTtl', now: expires });
  assert.deepEqual(swept.autoArchived, [{ workspaceId }]);
  const archived = findWorkspace(swept.state, workspaceId)!;
  assert.equal(archived.archivedBy, 'ttl');
  assert.equal(effectiveWorkspaceState(archived), 'archived');
  assert.equal(archived.revision, initial.revision + 1);
  assert.equal(calendarAgenda(swept.state, workspaceId).length, 0);
  assert.equal(
    applyCommand(swept.state, { type: 'sweepWorkspaceTtl', now: expires }).state,
    swept.state,
  );
  const restored = applyCommand(swept.state, {
    type: 'restoreWorkspace',
    workspaceId,
    expected: archived.revision,
    now: expires,
  }).state;
  assert.equal(effectiveWorkspaceState(findWorkspace(restored, workspaceId)!), 'disposable');
  assert.equal(ttlDaysRemaining(findWorkspace(restored, workspaceId)!, expires), 7);
  assert.equal(calendarAgenda(restored, workspaceId).length, 2);
});

const healthClock = '2026-12-24T12:00:00.000Z';
const healthWorkspaceId = 'medical-media';
function healthInput(overrides: Partial<WorkspaceHealthInput> = {}): WorkspaceHealthInput {
  return {
    state: { ...seedCatalog(), projects: [] },
    workspaceId: healthWorkspaceId,
    today: '2026-12-24',
    nowIso: healthClock,
    runs: [],
    approvals: [],
    connections: [],
    ...overrides,
  };
}

function runHealthSample(daysAgo: number, patch: Partial<RunHealthSample> = {}): RunHealthSample {
  return {
    outcome: 'succeeded',
    durationMs: 100,
    costUsd: null,
    startedAt: new Date(Date.parse(healthClock) - daysAgo * 86_400_000).toISOString(),
    ...patch,
  };
}

test('Overdue milestone targets exclude archived, completed, cancelled, foreign and invalid dates', () => {
  const catalog = seedCatalog();
  const original = catalog.projects.find((project) => project.workspaceId === healthWorkspaceId)!;
  const milestone = { id: 'test-milestone', kind: 'Review' as const, date: '2026-12-20', note: '' };
  const projects = [
    {
      ...original,
      projectId: 'a',
      status: 'Active' as const,
      milestones: [
        milestone,
        { ...milestone, id: 'old', date: '2026-12-12' },
        { ...milestone, id: 'invalid', date: '2026-12-99' },
        { ...milestone, id: 'today', date: '2026-12-24' },
      ],
    },
    { ...original, projectId: 'archived', archived: true, milestones: [milestone] },
    { ...original, projectId: 'completed', status: 'Completed' as const, milestones: [milestone] },
    { ...original, projectId: 'cancelled', status: 'Cancelled' as const, milestones: [milestone] },
    { ...original, projectId: 'foreign', workspaceId: 'history-atlas', milestones: [milestone] },
  ];
  const state = { ...catalog, projects };
  assert.deepEqual(
    overdueMilestones(state, healthWorkspaceId, '2026-12-24').map((item) => item.daysLate),
    [12, 4],
  );
  assert.throws(
    () => overdueMilestones(state, healthWorkspaceId, '2026-02-30'),
    /valid YYYY-MM-DD/,
  );
});

test('Workspace health rollup is non-compensatory and keeps missing data unknown', () => {
  const missing = evaluateWorkspaceHealth(healthInput());
  assert.equal(missing.state, 'warning');
  assert.equal(missing.dimensions.find((d) => d.id === 'runs')?.state, 'unknown');
  assert.equal(missing.dimensions.find((d) => d.id === 'connections')?.state, 'unknown');
  assert.equal(missing.dimensions.find((d) => d.id === 'cost')?.state, 'unknown');
  assert.equal(missing.healthyCount, 2);
  assert.equal(missing.knownCount, 2);
  assert.deepEqual(missing.alerts, []);
  const critical = evaluateWorkspaceHealth(
    healthInput({ connections: [{ assessment: 'blocked' }] }),
  );
  assert.equal(critical.state, 'critical');
  assert.equal(critical.alerts[0]?.key, 'medical-media:connections:critical');
  const partial = evaluateWorkspaceHealth(
    healthInput({ connections: [{ assessment: 'operational' }, { assessment: 'unknown' }] }),
  );
  assert.equal(partial.dimensions.find((d) => d.id === 'connections')?.state, 'unknown');
  assert.equal(
    evaluateWorkspaceHealth(healthInput({ workspaceId: 'unavailable' })).state,
    'unknown',
  );
});

test('Run SLOs use only in-window decided runs and measured successful-run durations', () => {
  const runs = Array.from({ length: 10 }, (_, i) =>
    runHealthSample(1, { outcome: i < 3 ? 'failed' : 'succeeded' }),
  );
  const report = evaluateWorkspaceHealth(
    healthInput({
      runs: [
        ...runs,
        runHealthSample(-1, { outcome: 'failed' }),
        runHealthSample(8, { outcome: 'failed' }),
        runHealthSample(1, { outcome: 'other' }),
        runHealthSample(1, { startedAt: null, outcome: 'failed' }),
      ],
    }),
  );
  assert.match(report.dimensions.find((d) => d.id === 'runs')?.evidence ?? '', /7\/10 succeeded/);
  assert.equal(
    report.alerts.find((a) => a.dimension === 'runs')?.key,
    'medical-media:runs:warning',
  );
  const critical = evaluateWorkspaceHealth(
    healthInput({ runs: [runHealthSample(0, { durationMs: 17000 })] }),
  );
  assert.equal(
    critical.alerts.find((a) => a.dimension === 'runs')?.key,
    'medical-media:runs:critical',
  );
  const missingDuration = evaluateWorkspaceHealth(
    healthInput({ runs: [runHealthSample(0, { durationMs: null })] }),
  );
  assert.equal(missingDuration.dimensions.find((d) => d.id === 'runs')?.state, 'unknown');
  const undated = evaluateWorkspaceHealth(
    healthInput({
      runs: [runHealthSample(1), runHealthSample(0, { startedAt: null, outcome: 'failed' })],
    }),
  );
  assert.equal(undated.dimensions.find((d) => d.id === 'runs')?.state, 'unknown');
});

test('Approval ages surface warning and critical thresholds despite incomplete review coverage', () => {
  const atHours = (hours: number) => ({
    pending: true,
    createdAt: new Date(Date.parse(healthClock) - hours * 3_600_000).toISOString(),
    resolvedAt: null,
  });
  const warn = evaluateWorkspaceHealth(
    healthInput({ approvals: [atHours(49)], approvalCoverageComplete: false }),
  );
  assert.equal(
    warn.alerts.find((a) => a.dimension === 'approvals')?.key,
    'medical-media:approvals:warning',
  );
  const critical = evaluateWorkspaceHealth(
    healthInput({ approvals: [atHours(96)], approvalCoverageComplete: false }),
  );
  assert.equal(
    critical.alerts.find((a) => a.dimension === 'approvals')?.key,
    'medical-media:approvals:critical',
  );
  const incomplete = evaluateWorkspaceHealth(
    healthInput({ approvals: [atHours(1), { pending: true, createdAt: null, resolvedAt: null }] }),
  );
  assert.equal(incomplete.dimensions.find((d) => d.id === 'approvals')?.state, 'unknown');
  const absent = evaluateWorkspaceHealth(healthInput({ approvalCoverageComplete: false }));
  assert.equal(absent.dimensions.find((d) => d.id === 'approvals')?.state, 'unknown');
});

test('Cost spikes need an observed positive baseline and complete settled samples', () => {
  const prior = Array.from({ length: 7 }, (_, i) => runHealthSample(8 + i, { costUsd: 10 }));
  const spike = evaluateWorkspaceHealth(
    healthInput({ runs: [...prior, runHealthSample(0, { costUsd: 350 })] }),
  );
  assert.equal(
    spike.alerts.find((a) => a.dimension === 'cost')?.key,
    'medical-media:cost:critical',
  );
  const missing = evaluateWorkspaceHealth(healthInput({ runs: prior }));
  assert.equal(missing.dimensions.find((d) => d.id === 'cost')?.state, 'unknown');
  const incomplete = evaluateWorkspaceHealth(
    healthInput({ runs: [...prior, runHealthSample(0, { costUsd: 100 }), runHealthSample(1)] }),
  );
  assert.equal(incomplete.dimensions.find((d) => d.id === 'cost')?.state, 'unknown');
  const zeroBaseline = evaluateWorkspaceHealth(
    healthInput({
      runs: [...prior.map((run) => ({ ...run, costUsd: 0 })), runHealthSample(0, { costUsd: 10 })],
    }),
  );
  assert.equal(zeroBaseline.dimensions.find((d) => d.id === 'cost')?.state, 'unknown');
  const healthy = evaluateWorkspaceHealth(
    healthInput({
      connections: [{ assessment: 'operational' }],
      runs: [...prior, runHealthSample(0, { costUsd: 70 })],
    }),
  );
  assert.equal(healthy.state, 'healthy');
  assert.equal(healthy.healthyCount, 5);
});

test('Nearest-rank percentile handles bounds, empty and invalid samples without mutation', () => {
  const values = [1000, 200, 100, 400, 300];
  assert.equal(percentile(values, 0.95), 1000);
  assert.equal(percentile(values, 0), 100);
  assert.equal(percentile(values, 1), 1000);
  assert.equal(percentile([], 0.95), null);
  assert.equal(percentile([NaN, Infinity], 0.95), null);
  assert.equal(percentile(values, NaN), null);
  assert.deepEqual(values, [1000, 200, 100, 400, 300]);
});

test('Workspace SLO policy edits validate every threshold and preserve revision and workspace scope', () => {
  const state = seedCatalog();
  const workspace = findWorkspace(state, healthWorkspaceId)!;
  const command = {
    type: 'setWorkspaceSlo',
    workspaceId: healthWorkspaceId,
    expected: workspace.revision,
  } as const;
  for (const slo of [
    { taskSuccessMin: NaN },
    { taskSuccessMin: 2 },
    { agentResponseP95Ms: 0 },
    { approvalMaxHours: Infinity },
    { overdueCriticalDays: -1 },
    { costSpikeWarning: 0 },
    { costSpikeCritical: 2 },
  ])
    assert.throws(() => applyCommand(state, { ...command, slo }));
  assert.throws(() => applyCommand(state, { ...command, expected: 999, slo: {} }), /Stale/);
  const next = applyCommand(state, { ...command, slo: { taskSuccessMin: 0.98 } }).state;
  const updated = findWorkspace(next, healthWorkspaceId)!;
  assert.equal(updated.revision, workspace.revision + 1);
  assert.equal(updated.slo?.taskSuccessMin, 0.98);
  assert.equal(updated.slo?.approvalMaxHours, defaultWorkspaceSlo.approvalMaxHours);
  assert.equal(findWorkspace(next, 'history-atlas'), findWorkspace(state, 'history-atlas'));
  assert.equal(resolveWorkspaceSlo({ costSpikeWarning: Infinity }), null);
  const health = evaluateWorkspaceHealth(
    healthInput({
      state: { ...next, projects: [] },
      runs: Array.from({ length: 10 }, (_, index) =>
        runHealthSample(1, { outcome: index === 0 ? 'failed' : 'succeeded' }),
      ),
    }),
  );
  assert.equal(health.alerts.find((a) => a.dimension === 'runs')?.severity, 'warning');
});

test('workspace context policy validates bounds, justification and revision', () => {
  const state = seedCatalog();
  const workspace = state.workspaces[0];
  const base = { ...defaultWorkspaceContextPolicy };
  for (const ttlMinutes of [0, 1441, NaN, Infinity, 1.5]) {
    assert.throws(() => validateWorkspaceContextPolicy({ ...base, ttlMinutes }), /TTL/);
  }
  assert.throws(
    () => validateWorkspaceContextPolicy({ ...base, reviewCadenceDays: Infinity }),
    /Review cadence/,
  );
  assert.throws(
    () => validateWorkspaceContextPolicy({ ...base, defaultLifetime: 'persistent' }),
    /justification/,
  );
  assert.throws(
    () =>
      applyCommand(state, {
        type: 'setWorkspaceContextPolicy',
        workspaceId: workspace.workspaceId,
        expected: 999,
        policy: base,
      }),
    /Stale/,
  );
  const { state: next } = applyCommand(state, {
    type: 'setWorkspaceContextPolicy',
    workspaceId: workspace.workspaceId,
    expected: workspace.revision,
    policy: { ...base, defaultLifetime: 'ttl', ttlMinutes: 5 },
  });
  assert.equal(next.workspaces[0].contextPolicy?.ttlMinutes, 5);
  assert.equal(state.workspaces[0].contextPolicy, undefined);
});
