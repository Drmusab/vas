// Svelte 5 Client-Side State Store for VAS Studio V13 — Intelligent Creative Execution Hub.
// Separates canonical mock records from mutable UI state, local draft Undo/Redo, and CIB mock adapters.

import type { LibraryStore } from '$lib/library/workspace.svelte';
import {
  CREATIVE_COACH_TOPICS,
  GATE_03_CAPABILITY_MAP,
  PROVIDER_DESCRIPTORS,
  SPECIALIST_PROFILES,
  STUDIO_WORKSPACES,
  createStudioFixtures,
  type StudioFixtureDataset,
  type StudioWorkspaceInfo,
} from './fixtures.ts';
import {
  DeterministicMockProviderAdapter,
  STUDIO_SKILLS_SNAPSHOT_META,
  VIDEO_EDITOR_HANDOFF_SCRIPT_MAP,
  resolveStudioSkillPassports,
} from './skills-adapters.ts';
import {
  buildHandoffManifest,
  buildRegistrationProposal,
  compareArtifactVersions,
  compareDocumentRevisions,
  evaluateAuthorizationScope,
  evaluateCapabilityEvidence,
  evaluateDeliveryEligibility,
  evaluateDocumentOwnership,
  evaluateQualityChecks,
  evaluateRetryEligibility,
  evaluateUnknownOutcome,
  invalidateStaleAuthorization,
  prepareCreativeCommand,
  previewProposalImpact,
  propagateStaleAssociations,
  reconcileDocumentSnapshot,
  resolveCapabilityRoutes,
  resolveStudioContext,
  validateCreativeCommand,
  validateDeclarativeStudioImport,
  validateExecutionProposal,
  validateInterchangeCompatibility,
  validateRevisionGuard,
  validateTemporalReference,
  type StudioDependencyImpact,
} from './services.ts';
import type {
  AiInteractionMode,
  AssetVersionRef,
  CoachLearningStep,
  CreativeHandoffManifest,
  ExecutionProposal,
  ID,
  InterchangeFormat,
  MockAdapterScenario,
  ProviderDomain,
  QualityCheckResult,
  StudioApprovalStageKind,
  StudioArtifactCandidate,
  StudioAuthorization,
  StudioFocusMode,
  StudioReviewFinding,
} from './domain.ts';

export type RightDrawerTab =
  | 'ai-co-editor'
  | 'coach'
  | 'skills'
  | 'proposal-inspector'
  | 'session-inspector'
  | 'dependency-radar'
  | 'handoff';

export type BottomDockTab = 'scene-map' | 'capability-coverage' | 'interchange' | 'events';

interface StudioDraftUndoSnapshot {
  label: string;
  proposals: ExecutionProposal[];
}

export interface StudioStoreInit {
  workspace: StudioWorkspaceInfo;
  data: StudioFixtureDataset;
  scoped?: boolean;
  readOnly?: boolean;
}

export class StudioWorkspaceStore {
  // Canonical Read-Only Registries
  readonly scopedSession: boolean;
  readonly workspaces: readonly StudioWorkspaceInfo[] = STUDIO_WORKSPACES;
  readonly providers = PROVIDER_DESCRIPTORS;
  readonly gate03Map = GATE_03_CAPABILITY_MAP;
  readonly specialists = SPECIALIST_PROFILES;
  readonly coachTopics = CREATIVE_COACH_TOPICS;
  readonly skillPassports = resolveStudioSkillPassports();
  readonly skillsSnapshotMeta = STUDIO_SKILLS_SNAPSHOT_META;
  readonly handoffScripts = VIDEO_EDITOR_HANDOFF_SCRIPT_MAP;

  // Canonical Fixture Dataset ($state)
  data = $state<StudioFixtureDataset>(createStudioFixtures());
  readOnly = $state(false);
  staleAssetWarnings = $state<string[]>([]);

  // Mutable Selection & Workspace State ($state)
  activeWorkspaceId = $state<ID>('VAS');
  selectedSceneId = $state<ID>('SC-03');
  selectedProviderId = $state<ID>('filmcraft');
  selectedDocumentBindingId = $state<ID>('doc-fc-main-cut');
  selectedProposalId = $state<ID>('prop-sc03-color');
  selectedCandidateId = $state<ID>('art-sc03-v04');
  comparisonCandidateId = $state<ID>('art-sc03-v01');
  selectedJobId = $state<ID>('job-export-v04');
  selectedCommandId = $state<ID>('cmd-hist-v04');

  // AI Co-Editor, Creative Coach & Layout Modes
  aiMode = $state<AiInteractionMode>('advise');
  selectedCoachTopicId = $state<ID>('coach-editorial-pacing');
  coachStep = $state<CoachLearningStep>('explain');
  focusMode = $state<StudioFocusMode>('standard');
  rightTab = $state<RightDrawerTab>('ai-co-editor');
  dockTab = $state<BottomDockTab>('scene-map');
  dockCollapsed = $state<boolean>(false);
  leftDrawerOpen = $state<boolean>(false);
  rightDrawerOpen = $state<boolean>(false);

  // Modals & Command Palette
  authorizationDialogOpen = $state<boolean>(false);
  commandPaletteOpen = $state<boolean>(false);
  manifestModalOpen = $state<boolean>(false);

  // Filters & Mock Adapter Scenario Control
  adapterScenario = $state<MockAdapterScenario>('normal');
  appDomainFilter = $state<'all' | ProviderDomain>('all');
  appSearch = $state<string>('');
  gate03Search = $state<string>('');
  reviewLayerFilter = $state<'all' | StudioReviewFinding['layer']>('all');
  comparisonVisualMode = $state<'side-by-side' | 'ab-toggle' | 'parameter-diff'>('side-by-side');
  abActiveSlot = $state<'older' | 'newer'>('newer');
  selectedInterchangeFormat = $state<InterchangeFormat>('opentimelineio');
  selectedTemporalMarkerId = $state<ID>('tref-sc03-cut-0012');

  // Feedback, Impact & Local Studio Draft Undo/Redo
  notice = $state<{ tone: 'info' | 'success' | 'warning' | 'error'; text: string } | null>(null);
  lastDependencyImpact = $state<StudioDependencyImpact | null>(null);
  draftUndoStack = $state<StudioDraftUndoSnapshot[]>([]);
  draftRedoStack = $state<StudioDraftUndoSnapshot[]>([]);
  private seqCounter = 30;
  private receivedHandoffKeys = new Set<string>();

  constructor(init?: StudioStoreInit) {
    this.scopedSession = Boolean(init?.scoped);
    if (init) {
      this.workspaces = [init.workspace];
      this.data = init.data;
      this.activeWorkspaceId = init.workspace.id;
      this.selectedSceneId = init.data.scenes[0]?.id ?? '';
      this.selectedProviderId = init.data.documentBindings[0]?.providerId ?? 'filmcraft';
      this.selectedDocumentBindingId = init.data.documentBindings[0]?.id ?? '';
      this.selectedProposalId = init.data.proposals[0]?.id ?? '';
      this.selectedCandidateId = init.data.artifactCandidates[0]?.id ?? '';
      this.comparisonCandidateId = init.data.artifactCandidates[1]?.id ?? '';
      this.selectedJobId = init.data.jobs[0]?.id ?? '';
      this.selectedCommandId = init.data.commands[0]?.id ?? '';
      this.selectedTemporalMarkerId = init.data.temporalReferences[0]?.id ?? '';
      this.readOnly = Boolean(init.readOnly);
    }
  }

  setReadOnly(locked: boolean) {
    if (this.readOnly !== locked) {
      this.readOnly = locked;
    }
  }

  private guardWritable(action: string): boolean {
    if (!this.readOnly) return true;
    this.notify(
      'warning',
      `Project is read-only (Paused, Completed, or Cancelled). Resume the project before ${action}.`,
    );
    return false;
  }

  // Derived Context & Records
  activeWorkspace = $derived<StudioWorkspaceInfo>(
    this.workspaces.find((w) => w.id === this.activeWorkspaceId) ?? this.workspaces[0],
  );

  workspaceScenes = $derived(
    this.data.scenes.filter((s) => s.workspaceId === this.activeWorkspace.id),
  );

  activeScene = $derived(
    this.workspaceScenes.find((s) => s.id === this.selectedSceneId) ?? this.workspaceScenes[0],
  );

  workspaceBindings = $derived(
    this.data.documentBindings.filter((b) => b.workspaceId === this.activeWorkspace.id),
  );

  activeBinding = $derived(
    this.workspaceBindings.find((b) => b.id === this.selectedDocumentBindingId) ??
      this.workspaceBindings[0],
  );

  studioContext = $derived(
    resolveStudioContext({
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      sceneId: this.activeScene?.id ?? '',
      scenes: this.data.scenes,
      bindings: this.data.documentBindings,
    }),
  );

  activeSession = $derived(
    this.data.sessions.find(
      (s) =>
        s.workspaceId === this.activeWorkspace.id &&
        s.providerId === (this.activeBinding?.providerId ?? this.selectedProviderId),
    ) ?? this.data.sessions.find((s) => s.workspaceId === this.activeWorkspace.id),
  );

  latestDocumentSnapshot = $derived(
    this.data.documentSnapshots
      .filter((sn) => sn.documentBindingId === this.activeBinding?.id)
      .at(-1),
  );

  previousDocumentSnapshot = $derived(
    this.data.documentSnapshots
      .filter((sn) => sn.documentBindingId === this.activeBinding?.id)
      .at(-2),
  );

  activeCapabilitySnapshot = $derived(
    this.data.capabilitySnapshots.find(
      (cs) => cs.providerId === (this.activeBinding?.providerId ?? this.selectedProviderId),
    ),
  );

  ownershipStatus = $derived(
    this.activeBinding
      ? evaluateDocumentOwnership({
          binding: this.activeBinding,
          session: this.activeSession,
          observations: this.data.ownershipObservations,
          requireWriteAuthority: true,
        })
      : { eligible: false, mode: 'unknown' as const, reason: 'No document bound.' },
  );

  revisionGuardStatus = $derived(
    this.activeBinding
      ? validateRevisionGuard({
          expectedRevisionId: this.activeBinding.lastObservedRevisionId,
          binding: this.activeBinding,
          latestSnapshot: this.latestDocumentSnapshot,
          requireExactMatch: true,
        })
      : { valid: false, syncState: 'unknown' as const, reason: 'No document bound.' },
  );

  workspaceProposals = $derived(
    this.data.proposals.filter(
      (p) =>
        p.workspaceId === this.activeWorkspace.id &&
        (!p.sceneRef || p.sceneRef.entityId === this.activeScene?.id),
    ),
  );

  selectedProposal = $derived(
    this.workspaceProposals.find((p) => p.id === this.selectedProposalId) ??
      this.workspaceProposals[0],
  );

  selectedProposalValidation = $derived(
    this.selectedProposal
      ? validateExecutionProposal({
          proposal: this.selectedProposal,
          binding: this.activeBinding,
          latestSnapshot: this.latestDocumentSnapshot,
          capabilitySnapshot: this.activeCapabilitySnapshot,
          knownAssets: this.data.knownAssets,
          intentLock: this.activeScene?.intentLock,
        })
      : undefined,
  );

  selectedProposalPreview = $derived(
    this.selectedProposal
      ? previewProposalImpact(this.selectedProposal, this.latestDocumentSnapshot)
      : undefined,
  );

  sceneCapabilityRoutes = $derived.by(() => {
    const tasks = [
      { label: 'Editorial pacing adjustment', capId: 'cap-editorial-trim' },
      { label: 'Color continuity pass', capId: 'cap-color-grade' },
      { label: 'Audio cleanup & -16 LUFS mix', capId: 'cap-audio-cleanup' },
      { label: 'Motion graphics push-in', capId: 'cap-motion-pushin' },
      { label: 'Generated background plate', capId: 'cap-gen-background' },
      { label: 'VFX fine rotoscoping', capId: 'cap-vfx-rotoscope' },
      { label: 'Final master export', capId: 'cap-delivery-export' },
    ];
    return tasks.map((t) => ({
      ...t,
      routes: resolveCapabilityRoutes({
        requiredCapabilityId: t.capId,
        preferredProviderId: this.activeBinding?.providerId ?? 'filmcraft',
        providers: this.providers,
        installations: this.data.installations,
        sessions: this.data.sessions.filter((s) => s.workspaceId === this.activeWorkspace.id),
        snapshots: this.data.capabilitySnapshots,
        evidenceRecords: this.data.evidenceRecords,
      }),
    }));
  });

  filteredProviders = $derived.by(() => {
    const q = this.appSearch.trim().toLowerCase();
    return this.providers.filter((p) => {
      if (this.appDomainFilter !== 'all' && !p.domains.includes(this.appDomainFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        p.displayName.toLowerCase().includes(q) ||
        p.roleSummary.toLowerCase().includes(q) ||
        p.domains.some((d) => d.includes(q))
      );
    });
  });

  filteredGate03Capabilities = $derived.by(() => {
    const q = this.gate03Search.trim().toLowerCase();
    return this.gate03Map.filter((item) => {
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.domain.toLowerCase().includes(q) ||
        item.coverageState.toLowerCase().includes(q) ||
        item.expectedBehavior.toLowerCase().includes(q)
      );
    });
  });

  workspaceCandidates = $derived(
    this.data.artifactCandidates.filter((c) => c.workspaceId === this.activeWorkspace.id),
  );

  selectedCandidate = $derived(
    this.workspaceCandidates.find((c) => c.id === this.selectedCandidateId) ??
      this.workspaceCandidates.at(-1),
  );

  comparisonCandidate = $derived(
    this.workspaceCandidates.find((c) => c.id === this.comparisonCandidateId) ??
      this.workspaceCandidates[0],
  );

  artifactComparison = $derived(
    this.comparisonCandidate && this.selectedCandidate
      ? compareArtifactVersions(this.comparisonCandidate, this.selectedCandidate)
      : undefined,
  );

  observedSnapshotDiff = $derived(
    this.previousDocumentSnapshot && this.latestDocumentSnapshot
      ? compareDocumentRevisions(this.previousDocumentSnapshot, this.latestDocumentSnapshot)
      : undefined,
  );

  selectedCandidateQc = $derived(
    this.selectedCandidate
      ? evaluateQualityChecks(this.selectedCandidate, this.data.qualityChecks)
      : undefined,
  );

  selectedCandidateDelivery = $derived(
    this.selectedCandidate
      ? evaluateDeliveryEligibility({
          candidate: this.selectedCandidate,
          qualityChecks: this.data.qualityChecks,
          reviewFindings: this.data.reviewFindings,
          authorizations: this.data.authorizations,
          readinessGateApproved:
            this.data.readinessGateApprovedByWorkspace[this.activeWorkspace.id] ?? false,
        })
      : undefined,
  );

  filteredReviewFindings = $derived(
    this.data.reviewFindings.filter((f) => {
      if (this.selectedCandidate && f.artifactRevisionRef.entityId !== this.selectedCandidate.id) {
        return false;
      }
      if (this.reviewLayerFilter !== 'all' && f.layer !== this.reviewLayerFilter) {
        return false;
      }
      return true;
    }),
  );

  interchangeReport = $derived(
    validateInterchangeCompatibility({
      format: this.selectedInterchangeFormat,
      usesNestedCompositions: true,
      usesProviderSpecificColorGrade: true,
      usesBezierMotionCurves: true,
      usesDynamicDataCharts: true,
      usesStyledRtlCaptions: true,
    }),
  );

  validatedTemporalMarkers = $derived(
    this.data.temporalReferences.map((tr) => ({
      ref: tr,
      validation: validateTemporalReference(tr),
    })),
  );

  workspaceJobs = $derived(this.data.jobs.filter((j) => j.workspaceId === this.activeWorkspace.id));

  selectedJob = $derived(
    this.workspaceJobs.find((j) => j.id === this.selectedJobId) ?? this.workspaceJobs[0],
  );

  selectedCommand = $derived(
    this.data.commands.find((c) => c.id === this.selectedCommandId) ?? this.data.commands[0],
  );

  selectedCommandReceipt = $derived(
    this.selectedCommand
      ? this.data.receipts.find((r) => r.commandId === this.selectedCommand!.id)
      : undefined,
  );

  selectedCommandReconciliation = $derived(
    this.selectedCommand
      ? this.data.reconciliations.find((r) => r.commandId === this.selectedCommand!.id)
      : undefined,
  );

  selectedCommandUnknownEval = $derived(
    this.selectedCommand
      ? evaluateUnknownOutcome(
          this.selectedCommand,
          this.selectedCommandReceipt,
          this.latestDocumentSnapshot,
        )
      : undefined,
  );

  selectedCommandRetryEval = $derived(
    this.selectedCommand
      ? evaluateRetryEligibility({
          command: this.selectedCommand,
          receipt: this.selectedCommandReceipt,
          reconciliation: this.selectedCommandReconciliation,
          currentObservedRevisionId: this.latestDocumentSnapshot?.revisionId,
        })
      : undefined,
  );

  selectedCoachTopic = $derived(
    this.coachTopics.find((t) => t.id === this.selectedCoachTopicId) ?? this.coachTopics[0],
  );

  contextualSkills = $derived(
    this.skillPassports.filter((sp) => sp.compatibleProviderIds.includes(this.selectedProviderId)),
  );

  // Actions & Commands
  notify(tone: 'info' | 'success' | 'warning' | 'error', text: string) {
    this.notice = { tone, text };
  }

  private pushDraftUndo(label: string) {
    this.draftUndoStack = [
      ...this.draftUndoStack,
      {
        label,
        proposals: this.data.proposals.map((p) => ({
          ...p,
          operations: [...p.operations],
          impactSummary: [...p.impactSummary],
          predictedLimitations: [...p.predictedLimitations],
        })),
      },
    ].slice(-30);
    this.draftRedoStack = [];
  }

  undoStudioDraft() {
    if (!this.guardWritable('undoing Studio draft actions')) return;
    const snap = this.draftUndoStack.at(-1);
    if (!snap) return;
    this.draftUndoStack = this.draftUndoStack.slice(0, -1);
    this.draftRedoStack = [
      ...this.draftRedoStack,
      { label: snap.label, proposals: this.data.proposals.map((p) => ({ ...p })) },
    ];
    this.data.proposals = snap.proposals;
    this.notify(
      'info',
      `Undid local Studio draft action (${snap.label}). External native documents are never auto-reversed without a provider command.`,
    );
  }

  redoStudioDraft() {
    if (!this.guardWritable('redoing Studio draft actions')) return;
    const snap = this.draftRedoStack.at(-1);
    if (!snap) return;
    this.draftRedoStack = this.draftRedoStack.slice(0, -1);
    this.draftUndoStack = [
      ...this.draftUndoStack,
      { label: snap.label, proposals: this.data.proposals.map((p) => ({ ...p })) },
    ];
    this.data.proposals = snap.proposals;
    this.notify('info', `Redid local Studio draft action (${snap.label}).`);
  }

  switchWorkspace(workspaceId: ID) {
    const ws = this.workspaces.find((w) => w.id === workspaceId);
    if (!ws) return;
    this.activeWorkspaceId = ws.id;
    const firstScene = this.data.scenes.find((s) => s.workspaceId === ws.id);
    if (firstScene) {
      this.selectedSceneId = firstScene.id;
      this.selectedDocumentBindingId = firstScene.defaultDocumentBindingId;
    }
    this.lastDependencyImpact = null;
    this.notify('info', `Switched Studio to isolated workspace "${ws.name}".`);
  }

  selectScene(sceneId: ID) {
    const sc = this.workspaceScenes.find((s) => s.id === sceneId);
    if (!sc) return;
    this.selectedSceneId = sc.id;
    this.selectedDocumentBindingId = sc.defaultDocumentBindingId;
    const firstProp = this.data.proposals.find(
      (p) => p.workspaceId === sc.workspaceId && p.sceneRef?.entityId === sc.id,
    );
    if (firstProp) this.selectedProposalId = firstProp.id;
  }

  reorderProposal(proposalId: ID, direction: -1 | 1) {
    if (!this.guardWritable('reordering execution proposals')) return;
    const idx = this.data.proposals.findIndex((p) => p.id === proposalId);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= this.data.proposals.length) return;
    this.pushDraftUndo('Reorder pending execution proposal');
    const next = [...this.data.proposals];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    this.data.proposals = next;
  }

  createSemanticProposalFromIntent(intentText: string) {
    if (!this.guardWritable('creating execution proposals')) return;
    const trimmed = intentText.trim();
    if (!trimmed || !this.activeScene || !this.activeBinding) return;
    this.pushDraftUndo(`Draft semantic proposal "${trimmed}"`);
    const id = `prop-sem-${++this.seqCounter}`;
    const prop: ExecutionProposal = {
      id,
      revisionId: 'p-rev-1',
      title: trimmed,
      priority: 'P2',
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      sceneRef: { entityId: this.activeScene.id, revisionId: this.activeScene.revisionId },
      documentBindingId: this.activeBinding.id,
      proposedProviderId: this.activeBinding.providerId,
      baseDocumentRevisionId: this.latestDocumentSnapshot?.revisionId ?? 'v0.27',
      contextSnapshotId: 'ctx-sc03-snap-1',
      capabilitySnapshotId: this.activeCapabilitySnapshot?.id ?? 'capsnap-fc-01',
      origin: 'user',
      riskClass: 'edit',
      estimatedResourceImpact: 'Structured parameter proposal (awaits review & authorization)',
      operations: [
        {
          kind: 'apply-parameter',
          documentBindingId: this.activeBinding.id,
          targetRef: `scene:${this.activeScene.id}`,
          parameterSchemaRef: { entityId: 'schema-semantic-intent', revisionId: 'rev-1' },
          parameterKey: 'editorialNoteParam',
          value: trimmed.slice(0, 120),
        },
      ],
      requiredCapabilityIds: ['cap-editorial-trim'],
      requiredPermissionIds: ['perm-studio-edit'],
      rationale: `Structured CIB proposal compiled from semantic intent under Intent Lock ${this.activeScene.intentLock.id}.`,
      impactSummary: [
        'Created structured proposal only; zero unrestricted natural-language commands sent.',
      ],
      predictedLimitations: [
        'Requires Proposal Acceptance + Execution Authorization before simulation.',
      ],
      status: 'awaiting-review',
    };
    this.data.proposals = [prop, ...this.data.proposals];
    this.selectedProposalId = id;
    this.aiMode = 'plan';
    this.notify(
      'success',
      `Created structured ExecutionProposal "${prop.title}". Review required; no command dispatched.`,
    );
  }

  acceptProposalPlan(proposalId: ID) {
    if (!this.guardWritable('accepting proposal plans')) return;
    const prop = this.data.proposals.find((p) => p.id === proposalId);
    if (!prop) return;
    this.pushDraftUndo(`Accept proposal plan "${prop.title}"`);
    this.data.proposals = this.data.proposals.map((p) =>
      p.id === proposalId ? { ...p, status: 'approved' } : p,
    );
    const auth: StudioAuthorization = {
      id: `auth-accept-${++this.seqCounter}`,
      stage: 'proposal-acceptance',
      workspaceId: prop.workspaceId,
      projectId: prop.projectId,
      proposalRevisionId: `${prop.id}@${prop.revisionId}`,
      documentBindingId: prop.documentBindingId,
      expectedDocumentRevisionId: prop.baseDocumentRevisionId,
      capabilitySnapshotId: prop.capabilitySnapshotId,
      allowedOperationIds: prop.operations.map((o) => o.kind),
      policyRevisionId: 'pol-studio-v13',
      reviewer: 'Dr. Musab',
      rationale: 'Accepted creative plan (Stage 1 only; Execution Authorization still required).',
      decidedAt: '2026-11-28T16:00:00Z',
      state: 'approved',
      simulation: true,
    };
    this.data.authorizations = [...this.data.authorizations, auth];
    this.notify(
      'info',
      `Accepted plan "${prop.title}" (Stage 1). Open Authorize & Execute to dispatch a validated CIB command.`,
    );
  }

  rejectProposal(proposalId: ID) {
    if (!this.guardWritable('rejecting proposals')) return;
    this.pushDraftUndo('Reject execution proposal');
    this.data.proposals = this.data.proposals.map((p) =>
      p.id === proposalId ? { ...p, status: 'rejected' } : p,
    );
    this.notify('info', 'Rejected proposal (retained in audit history).');
  }

  private getAdapter(providerId: ID) {
    return new DeterministicMockProviderAdapter({
      providerId,
      getScenario: () => this.adapterScenario,
      lookupInstallation: (pid) =>
        this.data.installations.find((i) => i.providerId === pid) ?? {
          id: `inst-${pid}`,
          providerId: pid,
          transportModes: ['manual'],
          availability: 'unavailable',
          simulation: true,
        },
      lookupSession: (sid) => this.data.sessions.find((s) => s.id === sid),
      lookupSnapshot: (pid) =>
        this.data.capabilitySnapshots.find((cs) => cs.providerId === pid) ??
        this.data.capabilitySnapshots[0],
      lookupDocSnapshot: (bid) =>
        this.data.documentSnapshots.filter((sn) => sn.documentBindingId === bid).at(-1) ??
        this.data.documentSnapshots[0],
    });
  }

  async simulateConnectProvider(providerId: ID) {
    if (!this.guardWritable('connecting providers')) return false;
    const adapter = this.getAdapter(providerId);
    const inst = await adapter.detectFixture();
    this.data.installations = this.data.installations.map((i) =>
      i.providerId === providerId ? inst : i,
    );
    const existingSession = this.data.sessions.find(
      (s) => s.workspaceId === this.activeWorkspace.id && s.providerId === providerId,
    );
    const sessId = existingSession?.id ?? `sess-${providerId}-${++this.seqCounter}`;
    const connected = await adapter.connectFixture(sessId);
    this.data.sessions = existingSession
      ? this.data.sessions.map((s) => (s.id === sessId ? connected : s))
      : [...this.data.sessions, connected];

    if (connected.state === 'error') {
      this.notify(
        'error',
        `Simulated connection failed for "${providerId}" (installation: ${inst.availability}).`,
      );
      return false;
    }
    this.notify(
      'success',
      `Simulated CIB session "${sessId}" connected (${connected.state}; external runtime remains simulated).`,
    );
    return true;
  }

  async simulateDisconnectProvider(providerId: ID) {
    if (!this.guardWritable('disconnecting providers')) return;
    const existing = this.data.sessions.find(
      (s) => s.workspaceId === this.activeWorkspace.id && s.providerId === providerId,
    );
    if (!existing) return;
    const adapter = this.getAdapter(providerId);
    const disconnected = await adapter.disconnectFixture(existing.id);
    this.data.sessions = this.data.sessions.map((s) => (s.id === existing.id ? disconnected : s));
    this.notify(
      'warning',
      `Session "${existing.id}" disconnected. Document references preserved; renew inspection on reconnect.`,
    );
  }

  simulateSingleWriterConflict() {
    if (!this.guardWritable('simulating writer conflicts')) return;
    if (!this.activeBinding) return;
    this.data.ownershipObservations = this.data.ownershipObservations.map((o) =>
      o.canonicalDocumentId === this.activeBinding!.canonicalDocumentId
        ? {
            ...o,
            mode: 'conflict',
            contendingSessionId: 'sess-headless-batch-99',
            observedAt: '2026-11-28T16:20:00Z',
          }
        : o,
    );
    this.notify(
      'error',
      `Simulated Single-Writer Conflict on "${this.activeBinding.canonicalDocumentId}": interactive session contends with headless writer. Mutations blocked.`,
    );
  }

  resolveSingleWriterConflict() {
    if (!this.guardWritable('resolving writer conflicts')) return;
    if (!this.activeBinding || !this.activeSession) return;
    this.data.ownershipObservations = this.data.ownershipObservations.map((o) =>
      o.canonicalDocumentId === this.activeBinding!.canonicalDocumentId
        ? {
            ...o,
            mode: 'exclusive-writer-observed',
            ownerSessionId: this.activeSession!.id,
            contendingSessionId: undefined,
            observedAt: '2026-11-28T16:22:00Z',
          }
        : o,
    );
    this.notify('success', 'Reconciled exclusive-writer observation on canonical document.');
  }

  simulateExternalDocumentRevisionBump() {
    if (!this.guardWritable('reconciling document revisions')) return;
    if (!this.activeBinding || !this.latestDocumentSnapshot) return;
    const nextRev = `v0.${++this.seqCounter}`;
    const newSnap = {
      ...this.latestDocumentSnapshot,
      id: `snap-ext-${this.seqCounter}`,
      revisionId: nextRev,
      observedAt: '2026-11-28T16:25:00Z',
      source: 'simulated-reconciliation' as const,
    };
    this.data.documentSnapshots = [...this.data.documentSnapshots, newSnap];
    this.data.documentBindings = this.data.documentBindings.map((b) =>
      b.canonicalDocumentId === this.activeBinding!.canonicalDocumentId
        ? { ...b, lastObservedRevisionId: nextRev }
        : b,
    );
    this.data.authorizations = [
      ...invalidateStaleAuthorization(this.data.authorizations, this.activeBinding.id, nextRev),
    ];
    this.data.proposals = this.data.proposals.map((p) =>
      p.documentBindingId === this.activeBinding!.id &&
      p.baseDocumentRevisionId !== nextRev &&
      p.status !== 'rejected'
        ? { ...p, status: 'stale' }
        : p,
    );
    this.notify(
      'warning',
      `External document advanced to ${nextRev}: out-of-date proposals and execution authorizations marked stale.`,
    );
  }

  rebaseProposalToLatestRevision(proposalId: ID) {
    if (!this.guardWritable('rebasing proposals')) return;
    const rev = this.latestDocumentSnapshot?.revisionId;
    if (!rev) return;
    this.data.proposals = this.data.proposals.map((p) =>
      p.id === proposalId ? { ...p, baseDocumentRevisionId: rev, status: 'validated' } : p,
    );
    this.notify('info', `Rebased proposal onto observed revision ${rev} for renewed review.`);
  }

  simulateUpstreamScriptBlockChange() {
    const changedRef = {
      entityId: 'BLK-03-01',
      revisionId: `rev-${++this.seqCounter}`,
      workspaceId: 'VAS',
      projectId: 'valley',
      module: 'Script',
    };
    const res = propagateStaleAssociations({
      changedRef,
      scenes: this.data.scenes,
      proposals: this.data.proposals,
      authorizations: this.data.authorizations,
      candidates: this.data.artifactCandidates,
      findings: this.data.reviewFindings,
    });
    this.lastDependencyImpact = res.impact;
    this.data.proposals = res.proposals;
    this.data.authorizations = res.authorizations;
    this.data.artifactCandidates = res.candidates;
    this.rightTab = 'dependency-radar';
    this.rightDrawerOpen = true;
    this.notify(
      'warning',
      `Script Block BLK-03-01 revised: marked ${res.impact.affectedSceneIds.join(', ')} proposals & candidates stale while ${res.impact.unaffectedSceneIds.join(', ')} remain untouched.`,
    );
  }

  async authorizeAndExecuteSelectedProposal() {
    if (!this.guardWritable('authorizing and executing CIB commands')) return false;
    const prop = this.selectedProposal;
    if (!prop || !this.activeBinding || !this.activeSession) {
      this.notify('error', 'Select a valid proposal and active provider session first.');
      return false;
    }

    const authId = `auth-exec-${++this.seqCounter}`;
    const execAuth: StudioAuthorization = {
      id: authId,
      stage: 'execution-authorization',
      workspaceId: prop.workspaceId,
      projectId: prop.projectId,
      proposalRevisionId: `${prop.id}@${prop.revisionId}`,
      documentBindingId: prop.documentBindingId,
      expectedDocumentRevisionId: prop.baseDocumentRevisionId,
      capabilitySnapshotId: prop.capabilitySnapshotId,
      allowedOperationIds: prop.operations.map((o) => o.kind),
      policyRevisionId: 'pol-studio-v13',
      reviewer: 'Dr. Musab (Workspace Owner)',
      rationale: `Explicit Stage 2 Execution Authorization for "${prop.title}".`,
      decidedAt: '2026-11-28T16:30:00Z',
      state: 'approved',
      simulation: true,
    };

    const nextAuths = [...this.data.authorizations, execAuth];
    const cmdId = `cmd-${++this.seqCounter}`;
    const command = prepareCreativeCommand({
      commandId: cmdId,
      proposal: prop,
      operationIndex: 0,
      sessionId: this.activeSession.id,
      actor: 'user',
      authorizationId: authId,
    });

    const preflight = validateCreativeCommand({
      command,
      binding: this.activeBinding,
      session: this.activeSession,
      latestSnapshot: this.latestDocumentSnapshot,
      capabilitySnapshot: this.activeCapabilitySnapshot,
      observations: this.data.ownershipObservations,
      authorizations: nextAuths,
      knownAssets: this.data.knownAssets,
      proposalRevisionId: `${prop.id}@${prop.revisionId}`,
      requiredCapabilityIds: prop.requiredCapabilityIds,
      intentLock: this.activeScene?.intentLock,
    });

    if (!preflight.valid) {
      this.authorizationDialogOpen = false;
      this.notify('error', `CIB Preflight Blocked: ${preflight.blockingReasons[0]}`);
      return false;
    }

    this.data.authorizations = nextAuths;
    this.data.commands = [command, ...this.data.commands];

    const adapter = this.getAdapter(this.activeBinding.providerId);
    const receipt = await adapter.executeFixture(command);
    this.data.receipts = [receipt, ...this.data.receipts];
    this.selectedCommandId = command.id;

    let observedAfter = this.latestDocumentSnapshot;
    if (
      receipt.status === 'succeeded' &&
      receipt.reportedAfterRevisionId &&
      this.latestDocumentSnapshot
    ) {
      const nextParams = { ...this.latestDocumentSnapshot.appliedParameters };
      if (command.operation.kind === 'apply-parameter') {
        nextParams[command.operation.parameterKey] = command.operation.value;
      }
      const nextDur =
        command.operation.kind === 'prepare-trim'
          ? command.operation.proposedRange.durationFrames
          : this.latestDocumentSnapshot.durationFrames;

      observedAfter = {
        ...this.latestDocumentSnapshot,
        id: `snap-sim-${this.seqCounter}`,
        revisionId: receipt.reportedAfterRevisionId,
        durationFrames: nextDur,
        appliedParameters: nextParams,
        observedAt: '2026-11-28T16:30:04Z',
        source: 'simulated-reconciliation',
      };
      this.data.documentSnapshots = [...this.data.documentSnapshots, observedAfter];
      this.data.documentBindings = this.data.documentBindings.map((b) =>
        b.canonicalDocumentId === this.activeBinding!.canonicalDocumentId
          ? { ...b, lastObservedRevisionId: observedAfter!.revisionId }
          : b,
      );
      this.data.sessions = this.data.sessions.map((s) =>
        s.id === this.activeSession!.id
          ? { ...s, observedRevisionId: observedAfter!.revisionId }
          : s,
      );
    }

    const recon = reconcileDocumentSnapshot({
      command,
      receipt,
      previousSnapshot: this.latestDocumentSnapshot,
      observedSnapshot: observedAfter,
    });
    this.data.reconciliations = [recon, ...this.data.reconciliations];

    const jobState =
      receipt.status === 'unknown-outcome'
        ? 'unknown-outcome'
        : receipt.status === 'partial'
          ? 'partial'
          : receipt.status === 'failed'
            ? 'failed'
            : 'review-required';

    const newJob = {
      id: `job-${this.seqCounter}`,
      workspaceId: command.workspaceId,
      projectId: command.projectId,
      commandId: command.id,
      providerId: this.activeBinding.providerId,
      sessionId: command.sessionId,
      documentBindingId: this.activeBinding.id,
      documentRevisionId: observedAfter?.revisionId ?? command.expectedRevisionId ?? 'v0.27',
      title: prop.title,
      state: jobState as StudioFixtureDataset['jobs'][number]['state'],
      externalState:
        receipt.status === 'unknown-outcome'
          ? ('unknown' as const)
          : receipt.status === 'failed'
            ? ('failed' as const)
            : ('completed' as const),
      simulatedProgressPct: receipt.status === 'unknown-outcome' ? 60 : 100,
      estimatedMemoryGb: 6,
      gpuResourceClass: 'local-gpu-8gb' as const,
      estimatedDurationSec: 4,
      candidateOutputIds: receipt.candidateArtifactIds,
      failureFindings: receipt.status === 'succeeded' ? [] : receipt.findings,
      recoveryOptions:
        receipt.status === 'unknown-outcome'
          ? ['Inspect snapshot before retrying; automatic resend is disabled.']
          : receipt.status === 'partial'
            ? ['Prepare compensating command or inspect partial sequence.']
            : ['Review updated revision in Review & Compare.'],
      createdAt: '2026-11-28T16:30:04Z',
      simulation: true as const,
    };
    this.data.jobs = [newJob, ...this.data.jobs];
    this.selectedJobId = newJob.id;
    this.authorizationDialogOpen = false;

    if (receipt.status === 'succeeded') {
      this.data.proposals = this.data.proposals.map((p) =>
        p.id === prop.id ? { ...p, status: 'approved' } : p,
      );
      if (this.scopedSession && observedAfter && this.activeScene) {
        const versionNum = this.workspaceCandidates.length + 1;
        const vLabel = `V${String(versionNum).padStart(2, '0')}`;
        const candId = `art-${this.activeWorkspace.projectId}-${vLabel.toLowerCase()}-${this.seqCounter}`;
        const referencedAssetIds = prop.operations.flatMap((op) =>
          op.kind === 'import-media' ? op.assetRefs.map((r) => r.assetId) : [],
        );
        const referencedKnown = this.data.knownAssets.filter((a) =>
          referencedAssetIds.includes(a.assetId),
        );
        const hasRestrictedRights = referencedKnown.some(
          (a) => a.rightsStatus !== 'CLEARED_FOR_USE',
        );
        const qcId = `qc-${candId}-tech`;
        const qcRightsId = `qc-${candId}-rights`;
        const newCandidate: StudioArtifactCandidate = {
          id: candId,
          versionLabel: vLabel,
          title: `${this.activeScene.code} — ${prop.title} (${vLabel})`,
          summary: `Simulated CIB execution candidate reconciled at ${observedAfter.revisionId} (${prop.title}).`,
          workspaceId: this.activeWorkspace.id,
          projectId: this.activeWorkspace.projectId,
          sceneRef: { entityId: this.activeScene.id, revisionId: this.activeScene.revisionId },
          sourceProposalId: prop.id,
          sourceCommandId: command.id,
          sourceReceiptId: receipt.id,
          sourceDocumentRevisionRef: {
            entityId: this.activeBinding.id,
            revisionId: observedAfter.revisionId,
          },
          sourceAssetRefs: referencedKnown,
          mediaType: 'video',
          stagingRef: `stage://${this.activeWorkspace.id}/${this.activeWorkspace.projectId}/${candId}`,
          previewSource: { kind: 'local-poster', src: '/images/moment-reference.png' },
          technicalMeta: {
            resolution: this.activeScene.resolutionLabel,
            aspectRatio: this.activeScene.aspectRatio,
            durationFrames: observedAfter.durationFrames,
            frameRate: observedAfter.frameRate,
            codec: 'ProRes 422 HQ (Simulated)',
            hasOfflineMedia: observedAfter.offlineMediaState !== 'present',
            hasPlaceholders: false,
            hasCaptionsTrack: true,
          },
          reviewState: 'pending',
          registrationState: 'not-requested',
          createdAt: '2026-12-22T00:30:04Z',
          simulation: true,
        };
        const qcEntries: QualityCheckResult[] = [
          {
            id: qcId,
            label: 'CIB Reconciliation & Technical Spec',
            artifactRevisionRef: { entityId: candId, revisionId: vLabel },
            requirementRef: {
              entityId: `REQ-${this.activeWorkspace.projectId}`,
              revisionId: 'rev-1',
              module: 'Blueprint',
            },
            outcome: 'pass',
            evidenceRefs: [command.id, receipt.id, recon.id],
            verification: 'fixture-only',
            findings: [`Simulated CIB reconciliation passed at ${observedAfter.revisionId}.`],
          },
          {
            id: qcRightsId,
            label: 'Library Contextual Rights Clearance',
            artifactRevisionRef: { entityId: candId, revisionId: vLabel },
            requirementRef: {
              entityId: `REQ-RIGHTS-${this.activeWorkspace.projectId}`,
              revisionId: 'rev-1',
              module: 'Library',
            },
            outcome: hasRestrictedRights ? 'fail' : 'pass',
            evidenceRefs: referencedKnown.map((a) => `${a.assetId}@${a.assetVersionId}`),
            verification: 'fixture-only',
            findings: hasRestrictedRights
              ? ['Referenced Library asset is RESTRICTED/EXPIRED for commercial delivery.']
              : ['All referenced Library assets are cleared for workspace production.'],
          },
        ];
        this.data.artifactCandidates = [...this.data.artifactCandidates, newCandidate];
        this.data.qualityChecks = [...this.data.qualityChecks, ...qcEntries];
        this.selectedCandidateId = candId;
        if (this.workspaceCandidates.length > 1 && !this.comparisonCandidateId) {
          this.comparisonCandidateId = this.workspaceCandidates[0].id;
        }
        this.data.scenes = this.data.scenes.map((s) =>
          s.id === this.activeScene!.id
            ? {
                ...s,
                executionStatus: 'review-required',
                previewSource: { kind: 'local-poster', src: '/images/moment-reference.png' },
              }
            : s,
        );
      }
      this.notify(
        'success',
        `Simulated command ${command.id} succeeded & reconciled (${recon.result}). Creative approval remains a separate Review decision.`,
      );
      return true;
    }

    this.notify(
      'warning',
      `Command ${command.id} finished with status "${receipt.status}" (reconciliation: ${recon.result}). Inspect Operations for safe recovery.`,
    );
    return false;
  }

  approveSelectedCandidateCreativeSuitability() {
    if (!this.guardWritable('approving candidate creative suitability')) return false;
    const cand = this.selectedCandidate;
    if (!cand || !this.activeBinding) return false;
    const auth: StudioAuthorization = {
      id: `auth-creative-${++this.seqCounter}`,
      stage: 'artifact-creative-approval',
      workspaceId: cand.workspaceId,
      projectId: cand.projectId,
      proposalRevisionId: `${cand.id}@${cand.versionLabel}`,
      documentBindingId: this.activeBinding.id,
      expectedDocumentRevisionId: cand.sourceDocumentRevisionRef.revisionId,
      capabilitySnapshotId: this.activeCapabilitySnapshot?.id ?? 'capsnap-fc-01',
      allowedOperationIds: ['export-preview'],
      policyRevisionId: 'pol-studio-v13',
      reviewer: 'Dr. Musab (Creative Lead)',
      rationale: `Approved creative suitability of ${cand.versionLabel}.`,
      decidedAt: '2026-11-28T16:35:00Z',
      state: 'approved',
      simulation: true,
    };
    this.data.authorizations = [...this.data.authorizations, auth];
    this.data.artifactCandidates = this.data.artifactCandidates.map((c) =>
      c.id === cand.id ? { ...c, reviewState: 'approved' } : c,
    );
    this.notify('success', `Recorded Stage 3 Artifact Creative Approval for ${cand.versionLabel}.`);
    return true;
  }

  authorizeAndRegisterCandidateInLibrary(library?: LibraryStore) {
    if (!this.guardWritable('registering Studio candidates into Library')) return false;
    const cand = this.selectedCandidate;
    if (!cand || !this.activeBinding) return false;
    const regAuth: StudioAuthorization = {
      id: `auth-reg-${++this.seqCounter}`,
      stage: 'registration-authorization',
      workspaceId: cand.workspaceId,
      projectId: cand.projectId,
      proposalRevisionId: `${cand.id}@${cand.versionLabel}`,
      documentBindingId: this.activeBinding.id,
      expectedDocumentRevisionId: cand.sourceDocumentRevisionRef.revisionId,
      capabilitySnapshotId: this.activeCapabilitySnapshot?.id ?? 'capsnap-fc-01',
      allowedOperationIds: ['export-preview'],
      policyRevisionId: 'pol-studio-v13',
      reviewer: 'Dr. Musab (Asset Owner)',
      rationale: `Authorized Library registration proposal for ${cand.versionLabel}.`,
      decidedAt: '2026-11-28T16:36:00Z',
      state: 'approved',
      simulation: true,
    };
    const nextAuths = [...this.data.authorizations, regAuth];
    const req = buildRegistrationProposal({
      candidate: cand,
      authorizations: nextAuths,
      simulateLibraryConfirmation: true,
    });

    if (req.status === 'blocked' || !req.registeredAssetRef) {
      this.notify('error', `Library registration blocked: ${req.blockingReasons[0]}`);
      return false;
    }

    this.data.authorizations = nextAuths;
    this.data.registrationRequests = [req, ...this.data.registrationRequests];
    this.data.artifactCandidates = this.data.artifactCandidates.map((c) =>
      c.id === cand.id
        ? {
            ...c,
            registrationState: 'simulated-registered',
            registeredAssetRef: req.registeredAssetRef,
          }
        : c,
    );
    if (library && this.scopedSession && library.workspaceId === this.activeWorkspace.id) {
      const created = library.registerSessionAsset({
        displayName: cand.title,
        mediaType:
          cand.mediaType === 'audio' ? 'audio' : cand.mediaType === 'image' ? 'image' : 'video',
        projectId: this.activeWorkspace.projectId,
        tags: ['studio-hub', 'registered-cut', cand.versionLabel.toLowerCase()],
        description: `Registered from Studio Hub candidate ${cand.id} (${cand.sourceDocumentRevisionRef.revisionId}).`,
        licenseStatus: 'CLEARED_FOR_USE',
        originNote: `Studio Hub registration receipt ${req.id}`,
      });
      if (created) {
        const realRef: AssetVersionRef = {
          assetId: created.assetId,
          assetVersionId: created.assetVersionId,
          workspaceId: this.activeWorkspace.id,
          projectId: this.activeWorkspace.projectId,
          mediaType:
            cand.mediaType === 'audio' ? 'audio' : cand.mediaType === 'image' ? 'image' : 'video',
          rightsStatus: 'CLEARED_FOR_USE',
        };
        this.data.artifactCandidates = this.data.artifactCandidates.map((c) =>
          c.id === cand.id ? { ...c, registeredAssetRef: realRef } : c,
        );
      }
    }
    this.notify(
      'success',
      `Simulated Library registration confirmed: ${req.registeredAssetRef.assetId}@${req.registeredAssetRef.assetVersionId}.`,
    );
    return true;
  }

  resolveReviewFinding(findingId: ID) {
    if (!this.guardWritable('resolving review findings')) return;
    this.data.reviewFindings = this.data.reviewFindings.map((f) =>
      f.id === findingId ? { ...f, resolutionState: 'resolved' } : f,
    );
  }

  exportCurrentHandoffJson(): string {
    const sc = this.activeScene;
    const manifest = buildHandoffManifest({
      id: `studio-manifest-${sc?.id ?? 'default'}`,
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      workPackageRef: { entityId: 'WP-007', revisionId: 'rev-2', module: 'Blueprint' },
      deliverableRef: { entityId: 'REQ-002', revisionId: 'rev-2', module: 'Blueprint' },
      scriptRefs: sc ? [sc.scriptBlockRef] : [],
      sceneRefs: sc ? [{ entityId: sc.id, revisionId: sc.revisionId }] : [],
      shotRefs: sc ? sc.shotRefs : [],
      assetRefs: sc ? sc.assetSummary.videoRefs : [],
      workflowRefs: sc?.workflowRef ? [sc.workflowRef] : [],
      temporalBindingIds: this.data.temporalReferences.map((t) => t.id),
      requiredCapabilityIds: ['cap-editorial-trim', 'cap-color-grade'],
      targetProviderId: this.activeBinding?.providerId,
      targetDocumentBindingId: this.activeBinding?.id,
      reviewReceiptRefs: this.data.qualityChecks.map((q) => q.id),
      authorizationRefs: this.data.authorizations
        .filter((a) => a.state === 'approved')
        .map((a) => a.id),
      limitations: ['Declarative CIB Handoff Preview JSON'],
    });
    return JSON.stringify(manifest, null, 2);
  }

  importDeclarativeHandoffJson(rawJson: string): { ok: boolean; errors: readonly string[] } {
    const res = validateDeclarativeStudioImport(
      rawJson,
      this.activeWorkspace.id,
      this.activeWorkspace.projectId,
    );
    if (!res.valid) {
      this.notify('error', res.errors[0] ?? 'Manifest rejected.');
      return { ok: false, errors: res.errors };
    }
    this.manifestModalOpen = false;
    this.notify('success', 'Validated declarative Studio handoff manifest JSON cleanly.');
    return { ok: true, errors: [] };
  }

  resetDemoState() {
    this.data = createStudioFixtures();
    this.activeWorkspaceId = 'VAS';
    this.selectedSceneId = 'SC-03';
    this.selectedProviderId = 'filmcraft';
    this.selectedDocumentBindingId = 'doc-fc-main-cut';
    this.selectedProposalId = 'prop-sc03-color';
    this.selectedCandidateId = 'art-sc03-v04';
    this.comparisonCandidateId = 'art-sc03-v01';
    this.adapterScenario = 'normal';
    this.focusMode = 'standard';
    this.lastDependencyImpact = null;
    this.draftUndoStack = [];
    this.draftRedoStack = [];
    this.notify('info', 'Reset VAS Studio V13 demo fixtures to baseline.');
  }

  // Expose helper for capability passport inspection
  inspectProviderCapability(providerId: ID, capabilityId: ID) {
    const provider = this.providers.find((p) => p.id === providerId) ?? this.providers[0];
    return evaluateCapabilityEvidence({
      provider,
      installation: this.data.installations.find((i) => i.providerId === providerId),
      session: this.data.sessions.find(
        (s) => s.workspaceId === this.activeWorkspace.id && s.providerId === providerId,
      ),
      snapshot: this.data.capabilitySnapshots.find((cs) => cs.providerId === providerId),
      evidenceRecords: this.data.evidenceRecords,
      requiredCapabilityId: capabilityId,
    });
  }

  syncReadinessGate(approved: boolean) {
    if (!this.scopedSession) return;
    const current = this.data.readinessGateApprovedByWorkspace[this.activeWorkspace.id] ?? false;
    if (current === approved) return;
    this.data.readinessGateApprovedByWorkspace = {
      ...this.data.readinessGateApprovedByWorkspace,
      [this.activeWorkspace.id]: approved,
    };
  }

  /**
   * Read-only sync from canonical LibraryStore.
   * Mirrors canonical asset versions and contextual rights into Studio's knownAssets,
   * and marks proposals/candidates stale when a pinned Library asset advances (v1 -> v2).
   */
  syncKnownLibraryAssets(library: LibraryStore) {
    if (!this.scopedSession || library.workspaceId !== this.activeWorkspace.id) return;
    const nextKnown: AssetVersionRef[] = library.enrichedWorkspaceAssets.map((item) => {
      const mediaType: AssetVersionRef['mediaType'] =
        item.asset.mediaType === 'audio'
          ? 'audio'
          : item.asset.mediaType === 'image' || item.asset.mediaType === 'graphics'
            ? 'image'
            : 'video';
      const rightsStatus: AssetVersionRef['rightsStatus'] =
        item.rights.status === 'CLEARED_FOR_USE'
          ? 'CLEARED_FOR_USE'
          : item.rights.status === 'EXPIRED'
            ? 'EXPIRED'
            : item.rights.status === 'RESTRICTED'
              ? 'RESTRICTED'
              : 'UNKNOWN';
      return {
        assetId: item.asset.id,
        assetVersionId: item.asset.currentVersionId,
        workspaceId: this.activeWorkspace.id,
        projectId: this.activeWorkspace.projectId,
        mediaType,
        rightsStatus,
      };
    });

    const prev = this.data.knownAssets;
    const sameKnown =
      prev.length === nextKnown.length &&
      prev.every(
        (a, idx) =>
          a.assetId === nextKnown[idx]?.assetId &&
          a.assetVersionId === nextKnown[idx]?.assetVersionId &&
          a.rightsStatus === nextKnown[idx]?.rightsStatus,
      );

    if (!sameKnown) {
      this.data.knownAssets = nextKnown;
      if (this.activeScene) {
        const cleared = nextKnown.filter((a) => a.rightsStatus === 'CLEARED_FOR_USE');
        this.data.scenes = this.data.scenes.map((sc) =>
          sc.id === this.activeScene!.id
            ? {
                ...sc,
                assetSummary: {
                  videoRefs: cleared.filter((a) => a.mediaType === 'video'),
                  audioRefs: cleared.filter((a) => a.mediaType === 'audio'),
                  imageRefs: cleared.filter((a) => a.mediaType === 'image'),
                  voiceoverRefs: [],
                },
              }
            : sc,
        );
      }
    }

    // Detect stale Library asset versions AND revoked/unresolved rights pinned inside Studio proposals, candidates, and authorizations
    const latestByAsset = new Map(nextKnown.map((a) => [a.assetId, a]));
    const warnings: string[] = [];
    const staleProposalIds = new Set<ID>();
    const staleCandidateIds = new Set<ID>();

    let proposalsChanged = false;
    const nextProposals = this.data.proposals.map((p) => {
      let staleHere = false;
      for (const op of p.operations) {
        if (op.kind === 'import-media') {
          for (const assetRef of op.assetRefs) {
            const live = latestByAsset.get(assetRef.assetId);
            if (!live) continue;
            if (live.assetVersionId !== assetRef.assetVersionId) {
              staleHere = true;
              warnings.push(
                `Proposal "${p.title}" pins ${assetRef.assetId}@${assetRef.assetVersionId}, but Library is now at ${live.assetVersionId}.`,
              );
            }
            if (live.rightsStatus !== 'CLEARED_FOR_USE') {
              staleHere = true;
              warnings.push(
                `Proposal "${p.title}" references ${assetRef.assetId} whose rights are now "${live.rightsStatus}".`,
              );
            }
          }
        }
      }
      if (staleHere) {
        staleProposalIds.add(p.id);
        if (p.status !== 'stale' && p.status !== 'rejected') {
          proposalsChanged = true;
          return { ...p, status: 'stale' as const };
        }
      }
      return p;
    });

    let candidatesChanged = false;
    const nextCandidates = this.data.artifactCandidates.map((c) => {
      let staleHere = false;
      let refsUpdated = false;
      const updatedSourceRefs = c.sourceAssetRefs.map((ref) => {
        const live = latestByAsset.get(ref.assetId);
        if (!live) return ref;
        if (live.assetVersionId !== ref.assetVersionId) {
          staleHere = true;
          warnings.push(
            `Candidate "${c.versionLabel}" references ${ref.assetId}@${ref.assetVersionId}, but Library advanced to ${live.assetVersionId}.`,
          );
        }
        if (live.rightsStatus !== 'CLEARED_FOR_USE') {
          staleHere = true;
          warnings.push(
            `Candidate "${c.versionLabel}" references ${ref.assetId} whose Library rights are now "${live.rightsStatus}".`,
          );
        }
        if (live.rightsStatus !== ref.rightsStatus) {
          refsUpdated = true;
          return { ...ref, rightsStatus: live.rightsStatus };
        }
        return ref;
      });
      if (staleHere) {
        staleCandidateIds.add(c.id);
      }
      if (refsUpdated || (staleHere && c.reviewState !== 'stale' && c.reviewState !== 'rejected')) {
        candidatesChanged = true;
        return {
          ...c,
          sourceAssetRefs: updatedSourceRefs,
          ...(staleHere && c.reviewState !== 'rejected' ? { reviewState: 'stale' as const } : {}),
        };
      }
      return c;
    });

    // Invalidate prior StudioAuthorization records pinned to stale/revoked proposals or candidates
    let authsChanged = false;
    const nextAuthorizations = this.data.authorizations.map((auth) => {
      if (auth.state !== 'approved') return auth;
      const targetId = auth.proposalRevisionId.split('@')[0];
      if (staleProposalIds.has(targetId) || staleCandidateIds.has(targetId)) {
        authsChanged = true;
        return { ...auth, state: 'stale' as const };
      }
      return auth;
    });

    const uniqueWarnings = [...new Set(warnings)];
    const warningsSame =
      this.staleAssetWarnings.length === uniqueWarnings.length &&
      this.staleAssetWarnings.every((w, i) => w === uniqueWarnings[i]);
    if (!warningsSame) {
      this.staleAssetWarnings = uniqueWarnings;
    }
    if (proposalsChanged) {
      this.data.proposals = nextProposals;
    }
    if (candidatesChanged) {
      this.data.artifactCandidates = nextCandidates;
    }
    if (authsChanged) {
      this.data.authorizations = nextAuthorizations;
    }
  }

  receiveApprovedHandoff(input: {
    sourceModule: 'Library' | 'Templates' | 'Creative Workflows';
    title: string;
    rationale: string;
    assetRefs: AssetVersionRef[];
    workflowRef?: { entityId: ID; revisionId: ID };
    templateRef?: { entityId: ID; revisionId: ID };
    handoffKey?: string;
  }): {
    accepted: boolean;
    duplicate?: boolean;
    reason?: string;
    proposalId?: ID;
    manifestId?: ID;
  } {
    if (!this.guardWritable('receiving handoffs into Studio Hub')) {
      return { accepted: false, reason: 'Project is read-only.' };
    }
    if (!this.activeScene || !this.activeBinding) {
      return { accepted: false, reason: 'No active scene or document binding in Studio Hub.' };
    }

    // Enforce restricted & unknown asset rights before staging any handoff proposal
    for (const ref of input.assetRefs) {
      const live = this.data.knownAssets.find(
        (a) => a.assetId === ref.assetId && a.assetVersionId === ref.assetVersionId,
      );
      const effectiveRights = live?.rightsStatus ?? ref.rightsStatus ?? 'UNKNOWN';
      if (effectiveRights !== 'CLEARED_FOR_USE') {
        const msg = `Handoff blocked: asset "${ref.assetId}@${ref.assetVersionId}" has rights status "${effectiveRights}" (must be CLEARED_FOR_USE).`;
        this.notify('error', msg);
        return { accepted: false, reason: msg };
      }
    }

    // Deterministic semantic deduplication key prevents duplicate proposals even across repeated clicks or new preview IDs
    const assetSig = [...input.assetRefs]
      .map((a) => `${a.assetId}@${a.assetVersionId}`)
      .sort()
      .join(',');
    const semanticKey = [
      input.sourceModule,
      input.workflowRef ? `${input.workflowRef.entityId}@${input.workflowRef.revisionId}` : '',
      input.templateRef ? `${input.templateRef.entityId}@${input.templateRef.revisionId}` : '',
      assetSig,
    ].join('|');

    if (
      (input.handoffKey && this.receivedHandoffKeys.has(input.handoffKey)) ||
      this.receivedHandoffKeys.has(semanticKey)
    ) {
      const existing = this.data.proposals.find((p) => p.title === input.title);
      const msg = `Duplicate Studio handoff blocked: "${input.title}" is already staged for this revision.`;
      this.notify('warning', msg);
      return { accepted: false, duplicate: true, reason: msg, proposalId: existing?.id };
    }

    const seq = ++this.seqCounter;
    const manifestId = `manifest-ho-${seq}`;
    const propId = `prop-ho-${seq}`;
    const baseRev =
      this.latestDocumentSnapshot?.revisionId ??
      this.activeBinding.lastObservedRevisionId ??
      'v0.1';

    const primaryAsset = input.assetRefs[0];
    const manifest: CreativeHandoffManifest = buildHandoffManifest({
      id: manifestId,
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      workPackageRef: {
        entityId: `WP-${this.activeWorkspace.projectId}`,
        revisionId: 'rev-1',
        module: 'Blueprint',
      },
      deliverableRef: {
        entityId: `REQ-${this.activeWorkspace.projectId}`,
        revisionId: 'rev-1',
        module: 'Blueprint',
      },
      scriptRefs: [this.activeScene.scriptBlockRef],
      sceneRefs: [{ entityId: this.activeScene.id, revisionId: this.activeScene.revisionId }],
      shotRefs: this.activeScene.shotRefs,
      assetRefs: input.assetRefs,
      workflowRefs: input.workflowRef
        ? [{ ...input.workflowRef, module: 'Creative Workflows' }]
        : [],
      temporalBindingIds: [],
      requiredCapabilityIds: primaryAsset ? ['cap-editorial-trim'] : ['cap-templates-param'],
      targetProviderId: this.activeBinding.providerId,
      targetDocumentBindingId: this.activeBinding.id,
      reviewReceiptRefs: [],
      authorizationRefs: [],
      limitations: [
        `Received from ${input.sourceModule}. Pending explicit human Proposal Acceptance & Execution Authorization in Studio Hub.`,
      ],
    });

    const operations: ExecutionProposal['operations'] = primaryAsset
      ? [
          {
            kind: 'import-media',
            documentBindingId: this.activeBinding.id,
            assetRefs: input.assetRefs,
          },
        ]
      : [
          {
            kind: 'apply-parameter',
            documentBindingId: this.activeBinding.id,
            targetRef: `scene:${this.activeScene.id}`,
            parameterSchemaRef: {
              entityId: input.templateRef?.entityId ?? 'schema-handoff',
              revisionId: input.templateRef?.revisionId ?? 'rev-1',
            },
            parameterKey: 'handoffPackage',
            value: input.title,
          },
        ];

    const proposal: ExecutionProposal = {
      id: propId,
      revisionId: 'p-rev-1',
      title: input.title,
      priority: 'P1',
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      sceneRef: { entityId: this.activeScene.id, revisionId: this.activeScene.revisionId },
      documentBindingId: this.activeBinding.id,
      proposedProviderId: this.activeBinding.providerId,
      baseDocumentRevisionId: baseRev,
      contextSnapshotId: `ctx-${this.activeWorkspace.projectId}-ho-${seq}`,
      capabilitySnapshotId: this.activeCapabilitySnapshot?.id ?? 'capsnap-fc-01',
      origin: input.sourceModule === 'Creative Workflows' ? 'creative-workflow' : 'user',
      riskClass: primaryAsset ? 'structural' : 'edit',
      estimatedResourceImpact: `Staged CIB handoff from ${input.sourceModule} (awaiting human authorization)`,
      operations,
      requiredCapabilityIds: primaryAsset ? ['cap-editorial-trim'] : ['cap-templates-param'],
      requiredPermissionIds: primaryAsset ? ['perm-studio-import'] : ['perm-studio-edit'],
      rationale: input.rationale,
      impactSummary: [
        `Ingested approved handoff from ${input.sourceModule} without auto-executing.`,
        primaryAsset
          ? `References canonical Library asset ${primaryAsset.assetId}@${primaryAsset.assetVersionId} (${primaryAsset.rightsStatus}).`
          : 'Applies parameterized handoff package to active external document binding.',
      ],
      predictedLimitations: [
        'Requires explicit human authorization in Studio Hub before simulated CIB execution.',
      ],
      status: 'awaiting-review',
    };

    if (input.handoffKey) {
      this.receivedHandoffKeys.add(input.handoffKey);
    }
    this.receivedHandoffKeys.add(semanticKey);
    this.data.handoffManifests = [manifest, ...this.data.handoffManifests];
    this.data.proposals = [proposal, ...this.data.proposals];
    this.selectedProposalId = propId;
    this.notify(
      'info',
      `Received ${input.sourceModule} handoff "${input.title}" as pending proposal (human authorization required before simulated execution).`,
    );
    return { accepted: true, proposalId: propId, manifestId };
  }

  inspectProposalAuthorization(proposal: ExecutionProposal, stage: StudioApprovalStageKind) {
    return evaluateAuthorizationScope(this.data.authorizations, stage, {
      workspaceId: proposal.workspaceId,
      projectId: proposal.projectId,
      proposalRevisionId: `${proposal.id}@${proposal.revisionId}`,
      documentBindingId: proposal.documentBindingId,
      expectedDocumentRevisionId: proposal.baseDocumentRevisionId,
      capabilitySnapshotId: proposal.capabilitySnapshotId,
    });
  }
}
