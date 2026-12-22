// Svelte 5 Client-Side State Store for Creative Workflows V12 (Sections 43 & 44).
// Separates canonical mock records, mutable draft editor state, layout revisions, and logical Undo/Redo.

import type { LibraryStore } from '$lib/library/workspace.svelte';
import {
  COMFY_SUBGRAPH_MANIFESTS,
  CREATIVE_WORKSPACES,
  NODE_DEFINITIONS,
  PARAMETER_SCHEMAS,
  SUBGRAPH_MANIFESTS,
  createCreativeWorkflowsFixtures,
  generateBenchmarkGraph,
  type CreativeWorkflowsFixtureDataset,
  type CreativeWorkspaceInfo,
} from './fixtures.ts';
import {
  COUNCIL_SPECIALISTS,
  RUNTIME_CAPABILITY_DESCRIPTORS,
  SKILLS_MAP_SNAPSHOT_SUMMARY,
  resolveCreativeSkillDescriptors,
} from './skills-adapters.ts';
import { simulatePlanOutputs } from './execution.ts';
import {
  applyGraphPatch,
  buildRegistrationProposal,
  buildStudioHandoffPreview,
  compareWorkflowRevisions,
  consumeMockBudget,
  evaluateApprovalScope,
  evaluateCancellationState,
  exportWorkflowManifest,
  invalidateStaleApprovals,
  prepareExecutionPlan,
  prepareRetryPlan,
  previewGraphPatch,
  propagateStaleState,
  reduceRunEvent,
  resolveCompatibleNodes,
  resolveDependencyClosure,
  resolveTemporalBinding,
  validateArtifactLineage,
  validateConnection,
  validateGraph,
  validateWorkflowImportManifest,
  type GraphImpactReport,
  type ReducedRunState,
} from './services.ts';
import type {
  ApprovalKind,
  ApprovalRecord,
  BudgetLedger,
  CandidateArtifactRecord,
  ExecutionScope,
  GraphEdge,
  GraphLayoutRevision,
  GraphNode,
  GraphProjectionLayer,
  ID,
  NodeCategory,
  NodeDefinition,
  NodeExecutionState,
  NodeGroup,
  NodeLibraryTier,
  NodeVisualBadgeState,
  ParameterValue,
  PortDefinition,
  RevisionRef,
  SemanticZoomLevel,
  StudioHandoffPreview,
  WorkflowRecipe,
  WorkflowRecord,
  WorkflowRevision,
  WorkflowRun,
  WorkflowType,
} from './domain.ts';

export type LeftRailTab = 'navigator' | 'nodes' | 'recipes' | 'outline';

export type InspectorMode =
  | 'node-properties'
  | 'ports-io'
  | 'compatibility'
  | 'council'
  | 'patch-review'
  | 'artifact-review'
  | 'graph-doctor'
  | 'temporal-binding'
  | 'artifact-lineage'
  | 'subgraph-inspector'
  | 'studio-handoff';

export type BottomDockMode =
  'console' | 'validation' | 'artifact-preview' | 'temporal-map' | 'run-events' | 'budget';

interface LogicalHistorySnapshot {
  label: string;
  revisionId: ID;
}

function cloneRevision(rev: WorkflowRevision): WorkflowRevision {
  return {
    ...rev,
    nodes: rev.nodes.map((n) => ({
      ...n,
      parameters: n.parameters.map((p) => ({
        key: p.key,
        value:
          p.value.kind === 'reference'
            ? { kind: 'reference', value: { ...p.value.value } }
            : { ...p.value },
      })),
      contextRefs: n.contextRefs.map((r) => ({ ...r })),
    })),
    edges: rev.edges.map((e) => ({
      ...e,
      source: { ...e.source },
      target: { ...e.target },
    })),
    contextRefs: rev.contextRefs.map((r) => ({ ...r })),
    temporalBindingIds: [...rev.temporalBindingIds],
    policyRef: { ...rev.policyRef },
  };
}

export interface CreativeWorkflowsStoreInit {
  workspace: CreativeWorkspaceInfo;
  data: CreativeWorkflowsFixtureDataset;
  scoped?: boolean;
  readOnly?: boolean;
}

export class CreativeWorkflowsStore {
  // Canonical Registries (Read-Only)
  readonly scopedSession: boolean;
  readonly definitions = NODE_DEFINITIONS;
  readonly definitionsById = new Map(this.definitions.map((d) => [d.id, d]));
  readonly parameterSchemas = PARAMETER_SCHEMAS;
  readonly subgraphs = SUBGRAPH_MANIFESTS;
  readonly comfyManifests = COMFY_SUBGRAPH_MANIFESTS;
  readonly runtimes = RUNTIME_CAPABILITY_DESCRIPTORS;
  readonly skills = resolveCreativeSkillDescriptors();
  readonly skillsSnapshotSummary = SKILLS_MAP_SNAPSHOT_SUMMARY;
  readonly specialists = COUNCIL_SPECIALISTS;
  readonly workspaces: readonly CreativeWorkspaceInfo[] = CREATIVE_WORKSPACES;

  // Canonical Domain State ($state)
  data = $state<CreativeWorkflowsFixtureDataset>(createCreativeWorkflowsFixtures());
  readOnly = $state(false);

  // Active Scope & View Selection
  activeWorkspaceId = $state<ID>('VAS');
  selectedWorkflowId = $state<ID>('wf-scene04-sci-explainer');
  private contextSnapshots = $state<Record<ID, ID>>({});
  private budgets = $state<Record<ID, BudgetLedger>>({});

  // Mutable Editor & UI State ($state)
  selectedNodeIds = $state<ID[]>(['n-comfy-gen']);
  selectedEdgeId = $state<ID | null>(null);
  selectedProposalId = $state<ID>('prop-chart-separation-01');
  selectedCandidateId = $state<ID>('cand-04-doc-real');
  comparisonCandidateId = $state<ID>('cand-04-sci-illus');
  selectedRunId = $state<ID>('RUN-101');
  selectedSubgraphId = $state<ID>('sg-comfy-scene-plate');
  comfyDetailLevel = $state<'creative' | 'advanced' | 'native'>('creative');

  activeProjection = $state<GraphProjectionLayer>('execution');
  semanticZoom = $state<SemanticZoomLevel>('authoring');
  leftRailTab = $state<LeftRailTab>('nodes');
  inspectorMode = $state<InspectorMode>('node-properties');
  dockMode = $state<BottomDockMode>('validation');
  dockCollapsed = $state<boolean>(false);
  leftDrawerOpen = $state<boolean>(false);
  rightDrawerOpen = $state<boolean>(false);
  focusMode = $state<boolean>(false);
  skillInsightsOpen = $state<boolean>(false);
  importExportModalOpen = $state<boolean>(false);
  executionPlanModalOpen = $state<boolean>(false);
  revisionCompareModalOpen = $state<boolean>(false);

  // Library Catalog Filters
  librarySearch = $state<string>('');
  libraryTypeFilter = $state<'all' | WorkflowType>('all');
  libraryStatusFilter = $state<'all' | 'draft' | 'published' | 'archived'>('all');
  librarySort = $state<'updated' | 'name' | 'nodes'>('updated');
  libraryTab = $state<'workflows' | 'recipes'>('workflows');

  // Smart Node Library Filters
  nodeLibraryMode = $state<'curated' | 'advanced' | 'provider-native' | 'recipes'>('curated');
  nodeSearch = $state<string>('');
  nodeCategoryFilter = $state<'all' | NodeCategory>('all');
  favoriteDefinitionIds = $state<ID[]>([
    'def-skill-prompt-compiler',
    'def-subgraph-comfy-keyframe',
  ]);
  recentDefinitionIds = $state<ID[]>(['def-data-chart-spec', 'def-skill-media-review']);

  // Port Connection Interactive State
  pendingSourcePort = $state<{ nodeId: ID; portId: ID } | null>(null);
  lastActionNotice = $state<{
    tone: 'info' | 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);
  unsavedDraftChanges = $state<boolean>(false);

  // Stale & Impact State
  private staleByWorkflow = $state<Record<ID, ID[]>>({});
  private impactByWorkflow = $state<Record<ID, GraphImpactReport>>({});

  // Execution Plan Scope & Replay Cursor
  selectedExecutionScope = $state<ExecutionScope>({ kind: 'entire-workflow' });
  replayEventLimitByRun = $state<Record<ID, number>>({});

  // Logical Undo / Redo Stacks (Keyed per workflowId)
  undoByWorkflow = $state<Record<ID, LogicalHistorySnapshot[]>>({});
  redoByWorkflow = $state<Record<ID, LogicalHistorySnapshot[]>>({});
  private revisionCounter = 10;

  constructor(init?: CreativeWorkflowsStoreInit) {
    this.scopedSession = Boolean(init?.scoped);
    if (init) {
      this.workspaces = [init.workspace];
      this.data = init.data;
      this.activeWorkspaceId = init.workspace.id;
      this.selectedWorkflowId = init.data.workflows[0]?.id ?? '';
      const firstRev = init.data.revisions[0];
      this.selectedNodeIds = firstRev?.nodes[0] ? [firstRev.nodes[0].id] : [];
      this.selectedProposalId = init.data.proposals[0]?.id ?? '';
      this.selectedCandidateId = init.data.candidates[0]?.id ?? '';
      this.comparisonCandidateId = init.data.candidates[1]?.id ?? '';
      this.selectedRunId = init.data.runs[0]?.id ?? '';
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

  // Derived Scope & Workflow Records
  activeWorkspace = $derived<CreativeWorkspaceInfo>(
    this.workspaces.find((w) => w.id === this.activeWorkspaceId) ?? this.workspaces[0],
  );

  workspaceWorkflows = $derived<WorkflowRecord[]>(
    this.data.workflows.filter((w) => w.workspaceId === this.activeWorkspace.id),
  );

  filteredWorkflows = $derived.by(() => {
    const q = this.librarySearch.trim().toLowerCase();
    return this.workspaceWorkflows
      .filter((w) => {
        if (this.libraryStatusFilter === 'all' && w.status === 'archived') return false;
        if (this.libraryStatusFilter !== 'all' && w.status !== this.libraryStatusFilter)
          return false;
        if (this.libraryTypeFilter !== 'all' && w.workflowType !== this.libraryTypeFilter)
          return false;
        if (!q) return true;
        return (
          w.name.toLowerCase().includes(q) ||
          w.purpose.toLowerCase().includes(q) ||
          w.workflowType.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
        if (this.librarySort === 'name') return a.name.localeCompare(b.name);
        if (this.librarySort === 'nodes') {
          const na =
            this.data.revisions.find((r) => r.id === a.currentRevisionId)?.nodes.length ?? 0;
          const nb =
            this.data.revisions.find((r) => r.id === b.currentRevisionId)?.nodes.length ?? 0;
          return nb - na;
        }
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  });

  workspaceRecipes = $derived<WorkflowRecipe[]>(
    this.data.recipes.filter((r) => r.workspaceId === this.activeWorkspace.id),
  );

  activeWorkflow = $derived<WorkflowRecord>(
    this.workspaceWorkflows.find((w) => w.id === this.selectedWorkflowId) ??
      this.workspaceWorkflows[0],
  );

  activeRevision = $derived<WorkflowRevision>(
    this.data.revisions.find((r) => r.id === this.activeWorkflow?.currentRevisionId) ??
      this.data.revisions[0],
  );

  nodesById = $derived(new Map(this.activeRevision.nodes.map((node) => [node.id, node])));
  workspaceEntities = $derived(
    this.data.entities.filter(
      (e) =>
        e.workspaceId === this.activeWorkspace.id && e.projectId === this.activeWorkspace.projectId,
    ),
  );
  contextSnapshotId = $derived(
    this.contextSnapshots[this.activeWorkflow.id] ??
      (this.activeWorkflow.id === 'wf-scene04-sci-explainer'
        ? 'ctx-snap-scn04-v1'
        : `context-${this.activeWorkflow.id}`),
  );
  staleNodeIds = $derived(this.staleByWorkflow[this.activeWorkflow.id] ?? []);
  lastImpactReport = $derived(this.impactByWorkflow[this.activeWorkflow.id] ?? null);
  canReviseShot02 = $derived(
    this.activeRevision.workspaceId === 'VAS' &&
      this.activeRevision.projectId === 'valley' &&
      this.activeRevision.nodes.some((node) =>
        node.contextRefs.some((ref) => ref.entityId === 'SH-042'),
      ),
  );
  budget = $derived<BudgetLedger>(
    this.budgets[this.activeWorkspace.id] ??
      (this.activeWorkspace.id === 'VAS'
        ? this.data.budgetLedger
        : {
            id: `budget-${this.activeWorkspace.id}`,
            revisionId: 'rev-1',
            policyRef: this.data.budgetLedger.policyRef,
            llmInputTokens: 0,
            llmOutputTokens: 0,
            modelCalls: 0,
            toolCalls: 0,
            councilReviewRounds: 0,
            generationAttempts: 0,
            reasoningDurationMs: 0,
            mediaProcessingDurationMs: 0,
            estimatedProviderSpendUsd: 0,
            gpuResourceClassRequired: 'none',
            simulation: true,
          }),
  );

  workflowRevisions = $derived<WorkflowRevision[]>(
    this.data.revisions.filter((r) => r.workflowId === this.activeWorkflow?.id),
  );

  activeLayout = $derived<GraphLayoutRevision>(
    this.data.layouts.find((l) => l.id === this.activeWorkflow?.currentLayoutRevisionId) ??
      this.data.layouts[0],
  );

  validationContext = $derived({
    definitions: this.definitions,
    parameterSchemas: this.parameterSchemas,
    subgraphs: this.subgraphs,
    runtimes: this.runtimes,
    skills: this.skills,
    entities: this.data.entities,
    temporalBindings: this.data.temporalBindings.filter(
      (tb) => tb.workspaceId === this.activeWorkspace.id,
    ),
    approvals: this.data.approvals.filter((a) => a.workspaceId === this.activeWorkspace.id),
    policy: this.data.policy,
  });

  graphValidation = $derived(validateGraph(this.activeRevision, this.validationContext));

  primarySelectedNode = $derived<GraphNode | undefined>(
    this.activeRevision.nodes.find((n) => n.id === this.selectedNodeIds[0]),
  );

  primarySelectedNodeDef = $derived<NodeDefinition | undefined>(
    this.primarySelectedNode
      ? this.definitions.find((d) => d.id === this.primarySelectedNode!.definitionId)
      : undefined,
  );

  // Visible Nodes Filtered by Multi-Layer Projection (Section 17)
  projectedNodes = $derived.by(() => {
    const nodes = this.activeRevision.nodes;
    if (this.activeProjection === 'execution') return nodes;
    if (this.activeProjection === 'intent') {
      return nodes.filter((n) => {
        const cat = this.definitions.find((d) => d.id === n.definitionId)?.category;
        return cat === 'context' || cat === 'skill' || cat === 'temporal';
      });
    }
    if (this.activeProjection === 'council') {
      return nodes.filter((n) => {
        const cat = this.definitions.find((d) => d.id === n.definitionId)?.category;
        return (
          cat === 'context' ||
          cat === 'agent' ||
          cat === 'skill' ||
          cat === 'evaluation' ||
          cat === 'human'
        );
      });
    }
    if (this.activeProjection === 'runtime') {
      return nodes.filter((n) => {
        const def = this.definitions.find((d) => d.id === n.definitionId);
        return (
          def?.runtime !== 'vas-local' ||
          def?.category === 'subgraph' ||
          def?.category === 'model' ||
          def?.category === 'integration'
        );
      });
    }
    // 'artifact'
    return nodes.filter((n) => {
      const cat = this.definitions.find((d) => d.id === n.definitionId)?.category;
      return (
        cat === 'subgraph' ||
        cat === 'image' ||
        cat === 'video' ||
        cat === 'audio' ||
        cat === 'artifact' ||
        cat === 'evaluation' ||
        cat === 'human' ||
        cat === 'temporal' ||
        cat === 'integration'
      );
    });
  });

  projectedEdges = $derived.by(() => {
    const visibleIds = new Set(this.projectedNodes.map((n) => n.id));
    return this.activeRevision.edges.filter(
      (e) => visibleIds.has(e.source.nodeId) && visibleIds.has(e.target.nodeId),
    );
  });

  filteredNodeDefinitions = $derived.by(() => {
    const q = this.nodeSearch.trim().toLowerCase();
    return this.definitions.filter((d) => {
      if (this.nodeLibraryMode !== 'recipes' && d.tier !== this.nodeLibraryMode) return false;
      if (this.nodeCategoryFilter !== 'all' && d.category !== this.nodeCategoryFilter) return false;
      if (!q) return true;
      const portsText = [...d.inputPorts, ...d.outputPorts]
        .map((p) => `${p.name} ${p.type}`)
        .join(' ')
        .toLowerCase();
      return (
        d.label.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.runtime.toLowerCase().includes(q) ||
        (d.sourcePackage ?? '').toLowerCase().includes(q) ||
        d.verificationStatus.toLowerCase().includes(q) ||
        portsText.includes(q)
      );
    });
  });

  compatibleSuggestions = $derived.by(() => {
    if (!this.pendingSourcePort) return [];
    const srcNode = this.activeRevision.nodes.find((n) => n.id === this.pendingSourcePort!.nodeId);
    const srcDef = srcNode
      ? this.definitions.find((d) => d.id === srcNode.definitionId)
      : undefined;
    const port: PortDefinition | undefined =
      srcDef?.outputPorts.find((p) => p.id === this.pendingSourcePort!.portId) ??
      srcDef?.inputPorts.find((p) => p.id === this.pendingSourcePort!.portId);
    if (!port) return [];
    return resolveCompatibleNodes(port, this.definitions);
  });

  activeCouncilSession = $derived(
    this.data.sessions.find(
      (s) =>
        s.workspaceId === this.activeWorkspace.id &&
        s.projectId === this.activeWorkspace.projectId &&
        this.workflowRevisions.some((r) => r.id === s.workflowRevisionId),
    ),
  );

  workspaceProposals = $derived(
    this.data.proposals.filter((p) => {
      return p.sessionId === this.activeCouncilSession?.id;
    }),
  );

  selectedProposal = $derived(
    this.workspaceProposals.find((p) => p.id === this.selectedProposalId) ??
      this.workspaceProposals[0],
  );

  selectedPatchPreview = $derived(
    this.selectedProposal
      ? previewGraphPatch(this.selectedProposal, this.activeRevision, this.validationContext)
      : undefined,
  );

  workspaceRuns = $derived<WorkflowRun[]>(
    this.data.runs.filter((r) => r.workspaceId === this.activeWorkspace.id),
  );

  selectedRun = $derived<WorkflowRun | undefined>(
    this.workspaceRuns.find((r) => r.id === this.selectedRunId) ?? this.workspaceRuns[0],
  );

  selectedRunReduced = $derived.by<ReducedRunState | undefined>(() => {
    const run = this.selectedRun;
    if (!run) return undefined;
    const envelopes = this.data.runEvents[run.id] ?? [];
    const limit = this.replayEventLimitByRun[run.id] ?? envelopes.length;
    const initial: ReducedRunState = {
      run: { ...run, status: envelopes.length > 0 ? 'queued' : run.status },
      nodeStates: {},
      attempts: [],
      stagedCandidateIds: [],
      quarantinedLateCandidateIds: [],
      processedEventIds: [],
      lastSequence: 0,
      rejectedEvents: [],
    };
    let acc = initial;
    for (const env of envelopes.slice(0, limit)) {
      acc = reduceRunEvent(acc, env);
    }
    if (envelopes.length === 0) {
      return { ...initial, run };
    }
    return acc;
  });

  selectedRunCancellation = $derived(
    this.selectedRun
      ? evaluateCancellationState(this.selectedRun, this.data.candidates)
      : undefined,
  );

  workspaceCandidates = $derived<CandidateArtifactRecord[]>(
    this.data.candidates.filter((c) => c.context.workspaceId === this.activeWorkspace.id),
  );

  selectedCandidate = $derived<CandidateArtifactRecord | undefined>(
    this.workspaceCandidates.find((c) => c.id === this.selectedCandidateId) ??
      this.workspaceCandidates[0],
  );

  comparisonCandidate = $derived<CandidateArtifactRecord | undefined>(
    this.workspaceCandidates.find((c) => c.id === this.comparisonCandidateId) ??
      this.workspaceCandidates[1],
  );

  workspaceTemporalBindings = $derived(
    this.data.temporalBindings
      .filter((tb) => tb.workspaceId === this.activeWorkspace.id)
      .map((tb) => resolveTemporalBinding(tb, this.data.entities)),
  );

  preparedPlanResult = $derived(
    prepareExecutionPlan(
      this.activeRevision,
      this.selectedExecutionScope,
      this.contextSnapshotId,
      this.budget,
      this.data.policy,
      this.validationContext,
      new Set(this.staleNodeIds),
    ),
  );

  executionAuthorization = $derived(
    this.preparedPlanResult.plan
      ? evaluateApprovalScope(this.data.approvals, 'execution', {
          workspaceId: this.activeWorkspace.id,
          projectId: this.activeWorkspace.projectId,
          subjectId: this.preparedPlanResult.plan.id,
          subjectRevisionId: this.activeRevision.id,
          contextSnapshotId: this.contextSnapshotId,
          policyRevisionId: this.data.policy.revisionId,
        })
      : { authorized: false, reason: 'The current scope has no valid plan.' },
  );

  canUndo = $derived((this.undoByWorkflow[this.activeWorkflow?.id ?? '']?.length ?? 0) > 0);
  canRedo = $derived((this.redoByWorkflow[this.activeWorkflow?.id ?? '']?.length ?? 0) > 0);

  // Visual badge derivation from separated domain records (Section 29)
  nodeVisualState(nodeId: ID): NodeVisualBadgeState {
    const node = this.nodesById.get(nodeId);
    if (!node || !node.enabled) return 'disabled';
    const def = this.definitionsById.get(node.definitionId);
    if (!def || def.verificationStatus === 'unavailable') return 'unavailable';
    if (this.staleNodeIds.includes(nodeId)) return 'stale';
    const runNodeState: NodeExecutionState | undefined =
      this.selectedRun?.workflowRevisionId === this.activeRevision.id
        ? this.selectedRunReduced?.nodeStates[nodeId]
        : undefined;
    if (runNodeState === 'running') return 'running';
    if (runNodeState === 'failed') return 'failed';
    if (
      def.category === 'human' &&
      this.workspaceCandidates.some(
        (c) => c.reviewStatus === 'pending' && !c.quarantinedLateArrival,
      )
    ) {
      return 'review-required';
    }
    if (runNodeState === 'completed') return 'completed';
    return 'ready';
  }

  notify(tone: 'info' | 'success' | 'warning' | 'error', text: string) {
    this.lastActionNotice = { tone, text };
  }

  switchWorkspace(workspaceId: ID) {
    const ws = this.workspaces.find((w) => w.id === workspaceId);
    if (!ws) return;
    this.activeWorkspaceId = ws.id;
    const firstWf = this.data.workflows.find((w) => w.workspaceId === ws.id);
    if (firstWf) {
      this.selectedWorkflowId = firstWf.id;
      const rev = this.data.revisions.find((r) => r.id === firstWf.currentRevisionId);
      this.selectedNodeIds = rev?.nodes[0] ? [rev.nodes[0].id] : [];
    }
    this.pendingSourcePort = null;
    this.selectedExecutionScope = { kind: 'entire-workflow' };
    this.selectedEdgeId = null;
    this.notify('info', `Switched to isolated workspace "${ws.name}".`);
  }

  selectWorkflow(workflowId: ID) {
    const wf = this.workspaceWorkflows.find((w) => w.id === workflowId);
    if (!wf) return;
    this.selectedWorkflowId = wf.id;
    this.selectedExecutionScope = { kind: 'entire-workflow' };
    const rev = this.data.revisions.find((r) => r.id === wf.currentRevisionId);
    this.selectedNodeIds = rev?.nodes[0] ? [rev.nodes[0].id] : [];
    this.selectedEdgeId = null;
    this.pendingSourcePort = null;
  }

  private commitLogicalEdit(label: string, mutator: (draft: WorkflowRevision) => WorkflowRevision) {
    if (!this.guardWritable(label.toLowerCase())) return;
    const current = this.activeRevision;
    const snapshot: LogicalHistorySnapshot = {
      label,
      revisionId: current.id,
    };
    const nextRevNumber = ++this.revisionCounter;
    const nextDraft = mutator(cloneRevision(current));
    const nextRevision: WorkflowRevision = {
      ...nextDraft,
      id: `${current.workflowId}-rev-draft-${nextRevNumber}`,
      parentRevisionId: current.id,
      createdAt: '2026-11-28T09:15:00Z',
      summary: label,
      published: false,
    };

    const wfId = current.workflowId;
    this.undoByWorkflow = {
      ...this.undoByWorkflow,
      [wfId]: [...(this.undoByWorkflow[wfId] ?? []), snapshot].slice(-40),
    };
    this.redoByWorkflow = {
      ...this.redoByWorkflow,
      [wfId]: [],
    };

    // Selectively invalidate approvals & proposals affected by logical graph changes
    const updatedApprovals = invalidateStaleApprovals(
      this.data.approvals,
      current,
      nextRevision,
      this.contextSnapshotId,
      this.data.policy.revisionId,
    );
    const diff = compareWorkflowRevisions(current, nextRevision);
    const updatedProposals = diff.executionRelevantChanged
      ? this.data.proposals.map((p) =>
          p.baseWorkflowRevisionId === current.id &&
          (p.status === 'draft' || p.status === 'validated' || p.status === 'approved')
            ? { ...p, status: 'stale' as const }
            : p,
        )
      : this.data.proposals;

    this.data.revisions = [...this.data.revisions, nextRevision];
    this.data.workflows = this.data.workflows.map((w) =>
      w.id === wfId
        ? {
            ...w,
            currentRevisionId: nextRevision.id,
            status: 'draft',
            updatedAt: nextRevision.createdAt,
          }
        : w,
    );
    this.data.approvals = [...updatedApprovals];
    this.data.proposals = updatedProposals;
    this.unsavedDraftChanges = true;
  }

  undo() {
    if (!this.guardWritable('undoing graph edits')) return;
    const wfId = this.activeWorkflow?.id;
    if (!wfId) return;
    const stack = this.undoByWorkflow[wfId] ?? [];
    if (stack.length === 0) return;
    const targetSnap = stack.at(-1)!;
    const current = this.activeRevision;

    this.undoByWorkflow = {
      ...this.undoByWorkflow,
      [wfId]: stack.slice(0, -1),
    };
    this.redoByWorkflow = {
      ...this.redoByWorkflow,
      [wfId]: [
        ...(this.redoByWorkflow[wfId] ?? []),
        { label: current.summary ?? 'Redo step', revisionId: current.id },
      ],
    };

    this.data.workflows = this.data.workflows.map((w) =>
      w.id === wfId ? { ...w, currentRevisionId: targetSnap.revisionId } : w,
    );
    // Note: Historical execution records and invalidated approvals are NEVER silently restored by Undo (Section 44).
    this.notify('info', `Undid: ${targetSnap.label} (historical runs & approval audit preserved).`);
  }

  redo() {
    if (!this.guardWritable('redoing graph edits')) return;
    const wfId = this.activeWorkflow?.id;
    if (!wfId) return;
    const stack = this.redoByWorkflow[wfId] ?? [];
    if (stack.length === 0) return;
    const nextSnap = stack.at(-1)!;
    const current = this.activeRevision;

    this.redoByWorkflow = {
      ...this.redoByWorkflow,
      [wfId]: stack.slice(0, -1),
    };
    this.undoByWorkflow = {
      ...this.undoByWorkflow,
      [wfId]: [
        ...(this.undoByWorkflow[wfId] ?? []),
        { label: nextSnap.label, revisionId: current.id },
      ],
    };

    this.data.workflows = this.data.workflows.map((w) =>
      w.id === wfId ? { ...w, currentRevisionId: nextSnap.revisionId } : w,
    );
    this.notify('info', `Redid: ${nextSnap.label} (execution never auto-repeated).`);
  }

  saveDraftSnapshot() {
    this.unsavedDraftChanges = false;
    this.notify(
      'success',
      `Saved in-memory revision ${this.activeRevision.id} (resets on full browser reload).`,
    );
  }

  publishCurrentRevision() {
    if (!this.guardWritable('publishing a revision')) return;
    if (this.graphValidation.summary.blockingCount > 0) {
      this.notify(
        'error',
        `Cannot publish revision with ${this.graphValidation.summary.blockingCount} blocking Graph Doctor finding(s).`,
      );
      return;
    }
    const revId = this.activeRevision.id;
    this.data.revisions = this.data.revisions.map((r) =>
      r.id === revId ? { ...r, published: true } : r,
    );
    this.data.workflows = this.data.workflows.map((w) =>
      w.id === this.activeWorkflow.id
        ? { ...w, publishedRevisionId: revId, status: 'published' }
        : w,
    );
    this.unsavedDraftChanges = false;
    this.notify('success', `Published immutable logical revision ${revId}.`);
  }

  /**
   * Purely visual layout mutation: updates `GraphLayoutRevision` ONLY.
   * Logical `WorkflowRevision` and Gate 2 execution approvals remain completely intact (Scenario D).
   */
  moveNodeLayout(nodeId: ID, x: number, y: number, snapToGrid = true) {
    if (!this.guardWritable('moving graph nodes')) return;
    const snappedX = snapToGrid ? Math.round(x / 16) * 16 : Math.round(x);
    const snappedY = snapToGrid ? Math.round(y / 16) * 16 : Math.round(y);
    const layout = this.activeLayout;
    const nextId = `layout-${layout.workflowId}-${++this.revisionCounter}`;
    const exists = layout.nodeLayouts.some((nl) => nl.nodeId === nodeId);
    const nextNodeLayouts = exists
      ? layout.nodeLayouts.map((nl) =>
          nl.nodeId === nodeId ? { ...nl, x: snappedX, y: snappedY } : nl,
        )
      : [...layout.nodeLayouts, { nodeId, x: snappedX, y: snappedY, collapsed: false }];

    const nextLayout: GraphLayoutRevision = {
      ...layout,
      id: nextId,
      nodeLayouts: nextNodeLayouts,
    };
    this.data.layouts = [...this.data.layouts, nextLayout];
    this.data.workflows = this.data.workflows.map((w) =>
      w.id === layout.workflowId ? { ...w, currentLayoutRevisionId: nextId } : w,
    );
  }

  updateViewport(x: number, y: number, zoom: number) {
    const clampedZoom = Math.min(1.8, Math.max(0.02, zoom));
    const layout = this.activeLayout;
    this.data.layouts = this.data.layouts.map((l) =>
      l.id === layout.id ? { ...l, viewport: { x, y, zoom: clampedZoom } } : l,
    );
  }

  addNodeFromDefinition(definitionId: ID, x = 280, y = 240) {
    const def = this.definitions.find((d) => d.id === definitionId);
    if (!def) return;
    const schema = this.parameterSchemas.find((s) => s.id === def.parameterSchemaRef.entityId);
    const defaultParams = (schema?.fields ?? []).flatMap((f) => {
      if (f.defaultValue) return [{ key: f.key, value: f.defaultValue }];
      if (!f.required) return [];
      if (f.kind === 'text')
        return [{ key: f.key, value: { kind: 'text' as const, value: def.label } }];
      if (f.kind === 'number')
        return [{ key: f.key, value: { kind: 'number' as const, value: f.min ?? 16 } }];
      if (f.kind === 'boolean')
        return [{ key: f.key, value: { kind: 'boolean' as const, value: true } }];
      if (f.kind === 'enum' && f.enumValues?.[0]) {
        return [{ key: f.key, value: { kind: 'enum' as const, value: f.enumValues[0] } }];
      }
      if (f.kind === 'reference') {
        const entity = this.data.entities.find((e) => e.workspaceId === this.activeWorkspace.id);
        if (entity) {
          return [{ key: f.key, value: { kind: 'reference' as const, value: entity.ref } }];
        }
      }
      return [];
    });

    const newNodeId = `node-${def.category}-${++this.revisionCounter}`;
    const newNode: GraphNode = {
      id: newNodeId,
      definitionId: def.id,
      definitionVersionId: def.versionId,
      label: def.label,
      parameters: defaultParams,
      contextRefs: [],
      enabled: true,
      ...(def.subgraphRef ? { subgraphId: def.subgraphRef.entityId } : {}),
    };

    this.commitLogicalEdit(`Add node "${def.label}"`, (draft) => ({
      ...draft,
      nodes: [...draft.nodes, newNode],
    }));
    this.moveNodeLayout(newNodeId, x, y);
    this.selectedNodeIds = [newNodeId];
    this.recentDefinitionIds = [
      def.id,
      ...this.recentDefinitionIds.filter((id) => id !== def.id),
    ].slice(0, 6);

    // If user had a pending port connection, attempt auto-connect!
    if (this.pendingSourcePort) {
      const src = this.pendingSourcePort;
      const targetPort = def.inputPorts[0];
      if (targetPort) {
        this.connectPorts(src.nodeId, src.portId, newNodeId, targetPort.id);
      }
      this.pendingSourcePort = null;
    } else {
      this.notify('success', `Added "${def.label}" to draft graph.`);
    }
  }

  connectPorts(sourceNodeId: ID, sourcePortId: ID, targetNodeId: ID, targetPortId: ID) {
    const srcNode = this.activeRevision.nodes.find((n) => n.id === sourceNodeId);
    const srcDef = srcNode
      ? this.definitions.find((d) => d.id === srcNode.definitionId)
      : undefined;
    const srcPort = srcDef?.outputPorts.find((p) => p.id === sourcePortId);

    const kind: GraphEdge['kind'] =
      srcPort?.type === 'approval-ref'
        ? 'approval'
        : srcPort?.type === 'control'
          ? 'control'
          : srcPort?.type === 'context-ref' &&
              this.definitions
                .find(
                  (d) =>
                    d.id ===
                    this.activeRevision.nodes.find((n) => n.id === targetNodeId)?.definitionId,
                )
                ?.inputPorts.find((p) => p.id === targetPortId)?.type === 'context-ref'
            ? 'context'
            : 'data';

    const candidateEdge: GraphEdge = {
      id: `edge-${sourceNodeId}-${targetNodeId}-${++this.revisionCounter}`,
      source: { nodeId: sourceNodeId, portId: sourcePortId },
      target: { nodeId: targetNodeId, portId: targetPortId },
      kind,
    };

    const validation = validateConnection(candidateEdge, this.activeRevision, this.definitions);
    if (!validation.valid) {
      const converterHint = validation.suggestedConverterDefinitionId
        ? ` Suggested converter: "${this.definitions.find((d) => d.id === validation.suggestedConverterDefinitionId)?.label}".`
        : '';
      this.notify('error', `[${validation.code}] ${validation.reason}${converterHint}`);
      return false;
    }

    this.commitLogicalEdit('Connect typed edge', (draft) => ({
      ...draft,
      edges: [...draft.edges, candidateEdge],
    }));
    this.pendingSourcePort = null;
    this.notify('success', 'Connected typed edge cleanly.');
    return true;
  }

  disconnectEdge(edgeId: ID) {
    if (!this.activeRevision.edges.some((e) => e.id === edgeId)) return;
    this.commitLogicalEdit('Disconnect edge', (draft) => ({
      ...draft,
      edges: draft.edges.filter((e) => e.id !== edgeId),
    }));
    if (this.selectedEdgeId === edgeId) this.selectedEdgeId = null;
    this.notify('info', 'Disconnected edge.');
  }

  deleteSelectedNodes() {
    if (this.selectedNodeIds.length === 0) return;
    const toRemove = new Set(this.selectedNodeIds);
    const dependentEdges = this.activeRevision.edges.filter(
      (e) => toRemove.has(e.source.nodeId) || toRemove.has(e.target.nodeId),
    );
    this.commitLogicalEdit(
      `Delete ${toRemove.size} node(s) & ${dependentEdges.length} dependent edge(s)`,
      (draft) => ({
        ...draft,
        nodes: draft.nodes.filter((n) => !toRemove.has(n.id)),
        edges: draft.edges.filter(
          (e) => !toRemove.has(e.source.nodeId) && !toRemove.has(e.target.nodeId),
        ),
      }),
    );
    this.selectedNodeIds = [];
    this.notify(
      'info',
      `Deleted ${toRemove.size} node(s) and cleaned ${dependentEdges.length} connected edge(s).`,
    );
  }

  duplicateNode(nodeId: ID) {
    const orig = this.activeRevision.nodes.find((n) => n.id === nodeId);
    if (!orig) return;
    const copyId = `${orig.id}-copy-${++this.revisionCounter}`;
    const copy: GraphNode = {
      ...orig,
      id: copyId,
      label: `${orig.label} (Copy)`,
      parameters: orig.parameters.map((p) => ({ ...p })),
      contextRefs: orig.contextRefs.map((r) => ({ ...r })),
    };
    const origLayout = this.activeLayout.nodeLayouts.find((l) => l.nodeId === nodeId);
    this.commitLogicalEdit(`Duplicate "${orig.label}"`, (draft) => ({
      ...draft,
      nodes: [...draft.nodes, copy],
    }));
    this.moveNodeLayout(copyId, (origLayout?.x ?? 200) + 48, (origLayout?.y ?? 200) + 48);
    this.selectedNodeIds = [copyId];
    this.notify('success', `Duplicated draft node "${orig.label}".`);
  }

  renameNode(nodeId: ID, label: string) {
    const trimmed = label.trim();
    if (!trimmed) return;
    this.commitLogicalEdit(`Rename node to "${trimmed}"`, (draft) => ({
      ...draft,
      nodes: draft.nodes.map((n) => (n.id === nodeId ? { ...n, label: trimmed } : n)),
    }));
  }

  toggleNodeEnabled(nodeId: ID) {
    const target = this.activeRevision.nodes.find((n) => n.id === nodeId);
    if (!target) return;
    this.commitLogicalEdit(
      `${target.enabled ? 'Disable' : 'Enable'} "${target.label}"`,
      (draft) => ({
        ...draft,
        nodes: draft.nodes.map((n) => (n.id === nodeId ? { ...n, enabled: !n.enabled } : n)),
      }),
    );
  }

  updateNodeParameter(nodeId: ID, key: string, value: ParameterValue) {
    this.commitLogicalEdit(`Edit parameter "${key}"`, (draft) => ({
      ...draft,
      nodes: draft.nodes.map((n) => {
        if (n.id !== nodeId) return n;
        const exists = n.parameters.some((p) => p.key === key);
        return {
          ...n,
          parameters: exists
            ? n.parameters.map((p) => (p.key === key ? { key, value } : p))
            : [...n.parameters, { key, value }],
        };
      }),
    }));
  }

  groupSelectedNodes(label = 'Creative Stage Group') {
    if (this.selectedNodeIds.length < 2) {
      this.notify('warning', 'Select at least 2 nodes on Canvas to form a logical group.');
      return;
    }
    const group: NodeGroup = {
      id: `grp-${++this.revisionCounter}`,
      label,
      nodeIds: [...this.selectedNodeIds],
      collapsed: false,
    };
    const layout = this.activeLayout;
    this.data.layouts = this.data.layouts.map((l) =>
      l.id === layout.id ? { ...l, groups: [...(l.groups ?? []), group] } : l,
    );
    this.notify('success', `Grouped ${group.nodeIds.length} nodes into "${label}".`);
  }

  acceptReferenceRevision(findingId: ID) {
    const finding = this.graphValidation.findings.find(
      (f) => f.id === findingId && f.code === 'STALE_CONTEXT_REVISION',
    );
    if (!finding) return;
    const [previous, next] = finding.relatedRefs;
    if (
      !previous ||
      !next ||
      !this.workspaceEntities.some(
        (entity) =>
          entity.ref.entityId === next.entityId && entity.ref.revisionId === next.revisionId,
      )
    )
      return;
    const update = (ref: RevisionRef) =>
      ref.entityId === previous.entityId &&
      ref.revisionId === previous.revisionId &&
      (!ref.workspaceId || ref.workspaceId === this.activeWorkspace.id) &&
      (!ref.projectId || ref.projectId === this.activeWorkspace.projectId)
        ? { ...ref, revisionId: next.revisionId }
        : ref;
    this.commitLogicalEdit(`Use ${next.entityId}@${next.revisionId}`, (draft) => ({
      ...draft,
      contextRefs: draft.contextRefs.map(update),
      nodes: draft.nodes.map((node) => ({
        ...node,
        contextRefs: node.contextRefs.map(update),
        parameters: node.parameters.map((p) =>
          p.value.kind === 'reference'
            ? { ...p, value: { kind: 'reference', value: update(p.value.value) } }
            : p,
        ),
      })),
    }));
    this.notify(
      'success',
      `Updated graph references to ${next.entityId}@${next.revisionId}. Review the new revision before running it.`,
    );
  }

  applySuggestedDoctorFix(findingId: ID) {
    const finding = this.graphValidation.findings.find((f) => f.id === findingId);
    if (!finding?.suggestedFix) return;
    const fix = finding.suggestedFix;
    if (fix.op === 'disconnect-edge') {
      this.disconnectEdge(fix.edgeId);
    } else if (fix.op === 'set-node-enabled') {
      this.commitLogicalEdit(`Graph Doctor fix: set enabled=${fix.enabled}`, (draft) => ({
        ...draft,
        nodes: draft.nodes.map((n) => (n.id === fix.nodeId ? { ...n, enabled: fix.enabled } : n)),
      }));
      this.notify('success', 'Applied reviewed Graph Doctor correction.');
    } else if (fix.op === 'remove-node') {
      this.selectedNodeIds = [fix.nodeId];
      this.deleteSelectedNodes();
    } else if (fix.op === 'set-parameter') {
      this.updateNodeParameter(fix.nodeId, fix.parameter.key, fix.parameter.value);
    }
  }

  // Council & Gate 1 Patch Approval Actions
  simulateCouncilReviewRound() {
    const session = this.activeCouncilSession;
    if (!session || session.reviewRoundsCompleted >= this.data.policy.maxCouncilReviewRounds) {
      this.notify(
        'warning',
        session
          ? 'Council review round limit reached.'
          : 'No Council session is configured for this workflow.',
      );
      return false;
    }
    const consume = consumeMockBudget(this.budget, this.data.policy, {
      llmInputTokens: 3600,
      llmOutputTokens: 1400,
      modelCalls: 2,
      toolCalls: 2,
      councilReviewRounds: 1,
      reasoningDurationMs: 9200,
    });

    this.budgets[this.activeWorkspace.id] = consume.ledger;
    if (!consume.committed) {
      this.data.sessions = this.data.sessions.map((s) =>
        s.id === session.id ? { ...s, status: 'budget-exhausted' } : s,
      );
      this.notify(
        'error',
        `Council halted — shared budget exhausted (${consume.exhaustedDimension}): ${consume.reason} Existing proposals preserved.`,
      );
      return false;
    }

    this.data.sessions = this.data.sessions.map((s) =>
      s.id === session.id
        ? {
            ...s,
            reviewRoundsCompleted: s.reviewRoundsCompleted + 1,
            status: 'waiting-user',
            scopes: {
              ...s.scopes,
              sessionMemoryNotes: [
                ...s.scopes.sessionMemoryNotes,
                `Round ${s.reviewRoundsCompleted + 1}: Deterministic Coordinator verified policy & budget reservation.`,
              ],
            },
          }
        : s,
    );
    this.notify('success', 'Simulated bounded Council review round within shared budget.');
    return true;
  }

  refreshStaleProposalBase(proposalId: ID) {
    if (!this.workspaceProposals.some((p) => p.id === proposalId)) return;
    this.data.proposals = this.data.proposals.map((p) =>
      p.id === proposalId
        ? { ...p, baseWorkflowRevisionId: this.activeRevision.id, status: 'validated' }
        : p,
    );
    this.notify(
      'info',
      `Rebased proposal onto current revision ${this.activeRevision.id} for review.`,
    );
  }

  private makeApproval(
    kind: ApprovalKind,
    subjectId: ID,
    subjectRevisionId: ID,
    decision: 'approved' | 'rejected' | 'revoked',
    rationale = 'Reviewed by local workspace owner.',
  ): ApprovalRecord {
    const rec: ApprovalRecord = {
      id: `app-${kind}-${++this.revisionCounter}`,
      kind,
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      subjectId,
      subjectRevisionId,
      contextSnapshotId: this.contextSnapshotId,
      policyRevisionId: this.data.policy.revisionId,
      readinessReceiptRef: this.data.entities.find(
        (e) =>
          e.workspaceId === this.activeWorkspace.id &&
          e.projectId === this.activeWorkspace.projectId &&
          e.entityType === 'readiness-gate' &&
          e.readinessApproved,
      )?.ref,
      reviewer: 'Dr. Musab (Workspace Owner)',
      decision,
      rationale,
      decidedAt: '2026-11-28T09:20:00Z',
      simulation: true,
    };
    return rec;
  }

  approveAndApplySelectedPatch() {
    if (!this.guardWritable('applying council patches')) return false;
    const proposal = this.selectedProposal;
    if (!proposal) return false;
    if (proposal.baseWorkflowRevisionId !== this.activeRevision.id) {
      this.data.proposals = this.data.proposals.map((p) =>
        p.id === proposal.id ? { ...p, status: 'stale' } : p,
      );
      this.notify(
        'error',
        'Proposal is stale against the current workflow revision. Rebase and review before applying.',
      );
      return false;
    }

    const approval = this.makeApproval(
      'graph-patch',
      proposal.id,
      this.activeRevision.id,
      'approved',
      `Gate 1 approval for "${proposal.title}" (does not start media execution).`,
    );

    const nextRevId = `${this.activeWorkflow.id}-rev-council-${++this.revisionCounter}`;
    const res = applyGraphPatch(
      proposal,
      this.activeRevision,
      approval,
      this.validationContext,
      nextRevId,
    );

    if (!res.ok || !res.committedRevision) {
      this.notify('error', res.reason ?? 'Failed to apply GraphPatch; original graph preserved.');
      return false;
    }

    // Record Undo snapshot & commit new logical revision without starting execution!
    this.data.approvals = [
      ...invalidateStaleApprovals(
        this.data.approvals,
        this.activeRevision,
        res.committedRevision,
        this.contextSnapshotId,
        this.data.policy.revisionId,
      ),
      approval,
    ];
    const wfId = this.activeWorkflow.id;
    this.redoByWorkflow[wfId] = [];
    this.undoByWorkflow = {
      ...this.undoByWorkflow,
      [wfId]: [
        ...(this.undoByWorkflow[wfId] ?? []),
        {
          label: `Before Council patch "${proposal.title}"`,
          revisionId: this.activeRevision.id,
        },
      ].slice(-40),
    };

    // Place any newly added nodes cleanly on the layout
    let yOffset = 460;
    for (const op of proposal.graphPatch) {
      if (op.op === 'add-node') {
        this.moveNodeLayout(op.node.id, 64, yOffset);
        yOffset += 176;
      }
    }

    this.data.revisions = [...this.data.revisions, res.committedRevision];
    this.data.workflows = this.data.workflows.map((w) =>
      w.id === wfId ? { ...w, currentRevisionId: res.committedRevision!.id, status: 'draft' } : w,
    );
    this.data.proposals = this.data.proposals.map((p) =>
      p.id === proposal.id ? { ...p, status: 'applied' } : p,
    );
    this.notify(
      'success',
      `Applied Council GraphPatch as logical revision ${res.committedRevision.id}. No execution started (Gate 2 still required).`,
    );
    return true;
  }

  // Gate 2 Execution Authorization & Simulated Run
  authorizeAndSimulateRun() {
    if (!this.guardWritable('running a simulated workflow')) return false;
    const planRes = this.preparedPlanResult;
    if (!planRes.ok || !planRes.plan || !planRes.budget) {
      this.notify('error', planRes.blockingReasons[0] ?? 'Execution plan blocked by validation.');
      return false;
    }

    const plan = planRes.plan;
    if (!this.data.plans.some((p) => p.id === plan.id)) {
      this.data.plans = [...this.data.plans, plan];
    }

    const approval = this.makeApproval(
      'execution',
      plan.id,
      this.activeRevision.id,
      'approved',
      `Gate 2 Execution & Budget Authorization for ${plan.id}.`,
    );

    const budgetRes = consumeMockBudget(this.budget, this.data.policy, planRes.budget);
    this.data.approvals = [...this.data.approvals, approval];
    this.budgets[this.activeWorkspace.id] = budgetRes.ledger;

    const runId = `RUN-SIM-${++this.revisionCounter}`;
    if (!budgetRes.committed) {
      const exhaustedRun: WorkflowRun = {
        id: runId,
        planId: plan.id,
        workflowId: this.activeWorkflow.id,
        workflowRevisionId: this.activeRevision.id,
        workspaceId: this.activeWorkspace.id,
        projectId: this.activeWorkspace.projectId,
        authorizationId: approval.id,
        scopeLabel: `Halted — Budget Exhausted (${budgetRes.exhaustedDimension})`,
        status: 'budget-exhausted',
        externalJobStatus: 'not-dispatched',
        simulatedDurationMs: 0,
        createdAt: '2026-11-28T09:25:00Z',
        simulation: true,
      };
      this.data.runs = [exhaustedRun, ...this.data.runs];
      this.selectedRunId = runId;
      this.notify('error', `Simulation stopped: ${budgetRes.reason}`);
      return false;
    }

    const { candidates, events, durationMs } = simulatePlanOutputs(
      plan,
      this.activeRevision,
      runId,
      this.definitions,
      this.runtimes,
      this.data.entities,
    );

    const newRun: WorkflowRun = {
      id: runId,
      planId: plan.id,
      workflowId: this.activeWorkflow.id,
      workflowRevisionId: this.activeRevision.id,
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      authorizationId: approval.id,
      scopeLabel: `Simulated Run (${plan.scope.kind}) · ${plan.nodeIds.length} nodes`,
      status: 'completed',
      externalJobStatus: 'completed',
      providerJobId: `sim-job-${this.revisionCounter}`,
      idempotencyKey: plan.idempotencyKey,
      simulatedDurationMs: durationMs,
      createdAt: '2026-11-28T09:25:00Z',
      simulation: true,
    };

    this.data.runs = [newRun, ...this.data.runs];
    this.data.runEvents = { ...this.data.runEvents, [runId]: events };
    this.data.candidates = [...candidates, ...this.data.candidates];
    this.selectedRunId = runId;
    if (candidates.length) this.selectedCandidateId = candidates[0].id;
    const executed = new Set(plan.nodeIds);
    this.staleByWorkflow[this.activeWorkflow.id] = this.staleNodeIds.filter(
      (id) => !executed.has(id),
    );
    this.executionPlanModalOpen = false;
    this.dockMode = 'run-events';
    this.dockCollapsed = false;
    this.notify(
      'success',
      candidates.length
        ? `Simulated ${runId}: ${candidates.length} media output(s) awaiting independent Gate 3 review.`
        : `Simulated ${runId}: ${plan.nodeIds.length} nodes completed. This scope produced no media.`,
    );
    return true;
  }

  // Event Replay Step Controls (Section 30)
  stepReplay(runId: ID, delta: number) {
    const total = (this.data.runEvents[runId] ?? []).length;
    if (total === 0) return;
    const current = this.replayEventLimitByRun[runId] ?? total;
    const next = Math.max(0, Math.min(total, current + delta));
    this.replayEventLimitByRun = { ...this.replayEventLimitByRun, [runId]: next };
  }

  resetReplayToStart(runId: ID) {
    this.replayEventLimitByRun = { ...this.replayEventLimitByRun, [runId]: 1 };
  }

  completeReplay(runId: ID) {
    const total = (this.data.runEvents[runId] ?? []).length;
    this.replayEventLimitByRun = { ...this.replayEventLimitByRun, [runId]: total };
  }

  requestRunCancellation(runId: ID, mode: 'confirmed' | 'best-effort-active') {
    if (!this.guardWritable('cancelling runs')) return;
    this.data.runs = this.data.runs.map((r) =>
      r.id === runId
        ? {
            ...r,
            status: mode === 'confirmed' ? 'cancelled' : 'cancel-requested',
            externalJobStatus: mode === 'confirmed' ? 'cancel-confirmed' : 'active',
          }
        : r,
    );
    this.notify(
      mode === 'confirmed' ? 'info' : 'warning',
      mode === 'confirmed'
        ? `Simulated stop acknowledged for ${runId} (cancel-confirmed; hardware VRAM release unverified).`
        : `Local workflow stopped waiting on ${runId}, but external ComfyUI job remains active without confirmation.`,
    );
  }

  prepareRetryForSelectedRun() {
    const run = this.selectedRun;
    if (!run) return false;
    const res = prepareRetryPlan(
      run,
      this.activeRevision,
      this.data.approvals,
      this.contextSnapshotId,
      this.budget,
      this.data.policy,
      this.validationContext,
      this.data.candidates,
    );
    if (!res.ok || !res.retryPlan) {
      this.notify('error', res.blockingReasons[0] ?? 'Retry blocked by governance rules.');
      return false;
    }
    this.data.plans = [...this.data.plans, res.retryPlan];
    this.notify(
      'success',
      `Prepared retry plan ${res.retryPlan.id} linked to parent ${run.id} (idempotency: ${res.retryPlan.idempotencyKey}).`,
    );
    return true;
  }

  // Gate 3 Candidate Review, Quarantine Disposition, Library Registration & Studio Handoff
  releaseQuarantineForReview(candidateId: ID) {
    if (!this.guardWritable('releasing quarantined candidates')) return;
    this.data.candidates = this.data.candidates.map((c) =>
      c.id === candidateId
        ? {
            ...c,
            quarantinedLateArrival: false,
            reviewerNotes: `${c.reviewerNotes} [Quarantine released by human reviewer for explicit inspection.]`,
          }
        : c,
    );
    this.notify('info', 'Released late-arriving candidate from quarantine into explicit review.');
  }

  rejectCandidate(candidateId: ID, note = 'Rejected during human comparison.') {
    if (!this.guardWritable('rejecting candidates')) return;
    this.data.candidates = this.data.candidates.map((c) =>
      c.id === candidateId ? { ...c, reviewStatus: 'rejected', reviewerNotes: note } : c,
    );
    this.notify('info', 'Marked candidate as rejected (historical lineage retained).');
  }

  approveAndRegisterCandidate(candidateId: ID) {
    if (!this.guardWritable('approving and registering candidates')) return false;
    const cand = this.workspaceCandidates.find((c) => c.id === candidateId);
    if (!cand) return false;
    if (cand.reviewStatus === 'approved' && cand.registeredAssetRef && cand.freshness === 'current')
      return true;
    const approval = this.makeApproval(
      'artifact-registration',
      cand.id,
      cand.context.workflowRevisionId,
      'approved',
      `Gate 3 Artifact Review & Registration approval for "${cand.label}".`,
    );

    const propRes = buildRegistrationProposal(
      cand,
      [...this.data.approvals, approval],
      this.data.policy.revisionId,
      true,
    );

    if (!propRes.ok || !propRes.proposal || !propRes.proposal.registeredAssetRef) {
      this.notify('error', propRes.blockingReasons[0] ?? 'Registration proposal blocked.');
      return false;
    }

    const regRef = propRes.proposal.registeredAssetRef;
    this.data.approvals = [...this.data.approvals, approval];
    this.data.candidates = this.data.candidates.map((c) =>
      c.id === cand.id ? { ...c, reviewStatus: 'approved', registeredAssetRef: regRef } : c,
    );
    this.data.registrationProposals = [propRes.proposal, ...this.data.registrationProposals];

    // Update linked temporal binding if bound to this candidate
    this.data.temporalBindings = this.data.temporalBindings.map((tb) =>
      tb.candidateArtifactId === cand.id
        ? { ...tb, registeredAssetRef: regRef, status: 'current' }
        : tb,
    );

    this.notify(
      'success',
      `Gate 3 approved: simulated Library registration receipt ${regRef.assetId}@${regRef.assetVersionId}.`,
    );
    return true;
  }

  createStudioHandoff(
    targetProviderId: 'filmcraft-pro' | 'studio-03l' | 'davinci-bridge',
    requestedOperation: StudioHandoffPreview['requestedOperation'],
  ) {
    if (!this.guardWritable('preparing a Studio handoff')) return false;
    const candidate = this.selectedCandidate;
    if (candidate) {
      const blockedSource = candidate.sourceAssetRefs.find((ref) => {
        const ent = this.data.entities.find(
          (e) =>
            e.ref.entityId === ref.entityId &&
            e.workspaceId === this.activeWorkspace.id &&
            e.projectId === this.activeWorkspace.projectId,
        );
        return ent?.entityType === 'asset' && ent.rightsCleared === false;
      });
      if (blockedSource) {
        this.notify(
          'error',
          `Studio handoff blocked: source asset "${blockedSource.entityId}" is restricted or has unresolved rights.`,
        );
        return false;
      }
    }
    const asset = candidate?.registeredAssetRef;
    const approvedAssets =
      candidate &&
      asset &&
      candidate.freshness === 'current' &&
      candidate.reviewStatus === 'approved' &&
      !candidate.quarantinedLateArrival
        ? [asset]
        : [];

    const bindings = this.data.temporalBindings.filter(
      (tb) =>
        tb.workspaceId === this.activeWorkspace.id &&
        tb.projectId === this.activeWorkspace.projectId &&
        tb.workflowRevisionId === candidate?.context.workflowRevisionId &&
        (tb.candidateArtifactId === candidate?.id ||
          (asset &&
            tb.registeredAssetRef?.assetId === asset.assetId &&
            tb.registeredAssetRef.assetVersionId === asset.assetVersionId)),
    );

    const preview = buildStudioHandoffPreview({
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      workflowRevisionId: candidate?.context.workflowRevisionId ?? this.activeRevision.id,
      targetProviderId,
      targetDocumentRef: {
        entityId: `DOC-${targetProviderId.toUpperCase()}-${this.activeWorkspace.projectId}`,
        revisionId: 'rev-1',
        workspaceId: this.activeWorkspace.id,
        projectId: this.activeWorkspace.projectId,
      },
      artifacts: approvedAssets,
      registrations: this.data.registrationProposals,
      temporalBindings: bindings,
      requestedOperation,
      approvals: this.data.approvals,
      entities: this.data.entities,
      reviewNotes: `Prepared local Studio Hub / CIB preview for ${targetProviderId} (no external timeline mutated).`,
    });

    this.data.handoffPreviews = [
      preview,
      ...this.data.handoffPreviews.filter((h) => h.id !== preview.id),
    ];

    if (preview.status === 'blocked') {
      this.notify('error', `Studio handoff blocked: ${preview.blockingReasons[0]}`);
      return false;
    }
    this.notify(
      'success',
      `Prepared versioned Studio Hub / CIB handoff preview (${preview.approvedArtifactRefs.length} registered asset(s)).`,
    );
    return true;
  }

  // Scenario J Interactive Demo: Revise Shot 02 & Selective Stale Propagation
  simulateShot02RevisionUpdate() {
    if (!this.canReviseShot02) return;
    const nextRevId = `rev-${++this.revisionCounter}`;
    this.data.entities = this.data.entities.map((e) =>
      e.ref.entityId === 'SH-042' &&
      e.workspaceId === this.activeWorkspace.id &&
      e.projectId === this.activeWorkspace.projectId
        ? {
            ...e,
            ref: { ...e.ref, revisionId: nextRevId },
            summary: `Revised Shot 02 (${nextRevId}) — Closer 50mm macro framing on ice-core strata.`,
          }
        : e,
    );
    const changedRef = {
      entityId: 'SH-042',
      revisionId: nextRevId,
      workspaceId: 'VAS',
      projectId: 'valley',
    };
    this.contextSnapshots[this.activeWorkflow.id] =
      `context-${this.activeWorkflow.id}-${nextRevId}`;
    const propagated = propagateStaleState(
      changedRef,
      this.activeRevision,
      this.definitions,
      this.data.temporalBindings,
      this.data.candidates,
      this.data.proposals,
      this.data.approvals,
    );

    this.staleByWorkflow[this.activeWorkflow.id] = [...propagated.impact.allStaleNodeIds];
    this.impactByWorkflow[this.activeWorkflow.id] = propagated.impact;
    this.data.temporalBindings = [...propagated.temporalBindings];
    this.data.candidates = [...propagated.candidates];
    this.data.proposals = [...propagated.proposals];
    this.data.approvals = [...propagated.approvals];
    this.selectedExecutionScope = { kind: 'stale-branch' };

    this.notify(
      'warning',
      `Shot 02 revised to ${nextRevId}: ${propagated.impact.allStaleNodeIds.length} dependent nodes marked stale while Shot 01 & Shot 03 remain Current.`,
    );
  }

  // Workflow Library Catalog Actions
  toggleWorkflowFavorite(workflowId: ID) {
    this.data.workflows = this.data.workflows.map((w) =>
      w.id === workflowId ? { ...w, favorite: !w.favorite } : w,
    );
  }

  archiveWorkflow(workflowId: ID) {
    if (!this.guardWritable('archiving workflows')) return;
    this.data.workflows = this.data.workflows.map((w) =>
      w.id === workflowId ? { ...w, status: 'archived' } : w,
    );
    this.notify('info', 'Archived workflow in local catalog.');
  }

  forkWorkflow(workflowId: ID) {
    if (!this.guardWritable('forking workflows')) return;
    const srcWf = this.workspaceWorkflows.find((w) => w.id === workflowId);
    const srcRev = this.data.revisions.find((r) => r.id === srcWf?.currentRevisionId);
    const srcLayout = this.data.layouts.find((l) => l.id === srcWf?.currentLayoutRevisionId);
    if (!srcWf || !srcRev || !srcLayout) return;

    const forkId = `wf-fork-${++this.revisionCounter}`;
    const forkRevId = `${forkId}-rev-1`;
    const forkLayoutId = `layout-${forkId}-1`;

    const forkedRev: WorkflowRevision = {
      ...cloneRevision(srcRev),
      id: forkRevId,
      workflowId: forkId,
      parentRevisionId: srcRev.id,
      createdAt: '2026-11-28T09:30:00Z',
      summary: `Forked from ${srcWf.name}@${srcRev.id}`,
      published: false,
    };

    const forkedLayout: GraphLayoutRevision = {
      ...srcLayout,
      id: forkLayoutId,
      workflowId: forkId,
    };

    const forkedWf: WorkflowRecord = {
      ...srcWf,
      id: forkId,
      name: `${srcWf.name} (Fork)`,
      currentRevisionId: forkRevId,
      publishedRevisionId: undefined,
      currentLayoutRevisionId: forkLayoutId,
      status: 'draft',
      updatedAt: '2026-11-28T09:30:00Z',
    };

    this.data.revisions = [...this.data.revisions, forkedRev];
    this.data.layouts = [...this.data.layouts, forkedLayout];
    this.data.workflows = [forkedWf, ...this.data.workflows];
    this.selectedWorkflowId = forkId;
    this.notify('success', `Forked "${srcWf.name}" with traceable parent revision ${srcRev.id}.`);
  }

  saveCurrentAsRecipe(name?: string) {
    if (!this.guardWritable('saving recipes')) return;
    const rev = this.activeRevision;
    const rcpId = `rcp-custom-${++this.revisionCounter}`;
    const recipe: WorkflowRecipe = {
      id: rcpId,
      revisionId: 'rev-1',
      workspaceId: this.activeWorkspace.id,
      name: name?.trim() || `Recipe — ${this.activeWorkflow.name}`,
      description: `Reusable graph contract captured from ${rev.id} (accepts typed scene/shot references).`,
      workflowType: this.activeWorkflow.workflowType,
      requiredContextSlots: ['scene', 'shot', 'block'],
      templateNodes: cloneRevision(rev).nodes,
      templateEdges: cloneRevision(rev).edges,
      defaultLayouts: [...this.activeLayout.nodeLayouts],
      instantiatedWorkflowIds: [this.activeWorkflow.id],
      createdAt: '2026-11-28T09:32:00Z',
    };
    this.data.recipes = [recipe, ...this.data.recipes];
    this.notify('success', `Saved reusable workflow recipe "${recipe.name}".`);
  }

  instantiateRecipe(recipeId: ID, customName?: string) {
    if (!this.guardWritable('instantiating recipes')) return;
    const rcp = this.workspaceRecipes.find((r) => r.id === recipeId);
    if (!rcp) return;
    const wfId = `wf-inst-${++this.revisionCounter}`;
    const revId = `${wfId}-rev-1`;
    const layoutId = `layout-${wfId}-1`;

    const rev: WorkflowRevision = {
      id: revId,
      workflowId: wfId,
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      schemaVersion: 'cw-v12.1',
      nodes: rcp.templateNodes.map((n) => ({ ...n })),
      edges: rcp.templateEdges.map((e) => ({ ...e })),
      contextRefs: [],
      temporalBindingIds: [],
      policyRef: {
        entityId: this.data.policy.id,
        revisionId: this.data.policy.revisionId,
      },
      createdAt: '2026-11-28T09:35:00Z',
      summary: `Instantiated from recipe ${rcp.id}@${rcp.revisionId}`,
      published: false,
    };

    const layout: GraphLayoutRevision = {
      id: layoutId,
      workflowId: wfId,
      nodeLayouts: rcp.defaultLayouts.map((l) => ({ ...l })),
      viewport: { x: 24, y: 24, zoom: 0.9 },
    };

    const wf: WorkflowRecord = {
      id: wfId,
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      name: customName?.trim() || `${rcp.name.replace(/^Recipe — /, '')} (Instance)`,
      purpose: rcp.description,
      workflowType: rcp.workflowType,
      currentRevisionId: revId,
      currentLayoutRevisionId: layoutId,
      status: 'draft',
      favorite: false,
      recipeOriginRef: { entityId: rcp.id, revisionId: rcp.revisionId },
      previewKind: 'scientific-scene',
      usageRefs: [],
      updatedAt: '2026-11-28T09:35:00Z',
    };

    this.data.revisions = [...this.data.revisions, rev];
    this.data.layouts = [...this.data.layouts, layout];
    this.data.workflows = [wf, ...this.data.workflows];
    this.data.recipes = this.data.recipes.map((r) =>
      r.id === rcp.id ? { ...r, instantiatedWorkflowIds: [...r.instantiatedWorkflowIds, wfId] } : r,
    );
    this.selectedWorkflowId = wfId;
    this.notify('success', `Instantiated workflow from recipe ${rcp.id}@${rcp.revisionId}.`);
  }

  createBlankWorkflow(name: string, workflowType: WorkflowType) {
    if (!this.guardWritable('creating workflows')) return;
    const wfId = `wf-new-${++this.revisionCounter}`;
    const revId = `${wfId}-rev-1`;
    const layoutId = `layout-${wfId}-1`;
    const defaultEntity = this.data.entities.find(
      (e) => e.workspaceId === this.activeWorkspace.id && e.entityType === 'scene',
    );

    const starterNode: GraphNode = {
      id: 'n-starter-scene',
      definitionId: 'def-context-scene',
      definitionVersionId: 'v1.2',
      label: 'Scene Context Intake',
      parameters: defaultEntity
        ? [{ key: 'entityRef', value: { kind: 'reference', value: defaultEntity.ref } }]
        : [],
      contextRefs: defaultEntity ? [defaultEntity.ref] : [],
      enabled: true,
    };

    const rev: WorkflowRevision = {
      id: revId,
      workflowId: wfId,
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      schemaVersion: 'cw-v12.1',
      nodes: [starterNode],
      edges: [],
      contextRefs: defaultEntity ? [defaultEntity.ref] : [],
      temporalBindingIds: [],
      policyRef: { entityId: this.data.policy.id, revisionId: this.data.policy.revisionId },
      createdAt: '2026-11-28T09:40:00Z',
      summary: 'Created new local creative workflow.',
      published: false,
    };

    const layout: GraphLayoutRevision = {
      id: layoutId,
      workflowId: wfId,
      nodeLayouts: [{ nodeId: 'n-starter-scene', x: 80, y: 120, collapsed: false }],
      viewport: { x: 24, y: 24, zoom: 1 },
    };

    const wf: WorkflowRecord = {
      id: wfId,
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      name: name.trim() || 'Untitled Creative Workflow',
      purpose: 'Local draft creative workflow.',
      workflowType,
      currentRevisionId: revId,
      currentLayoutRevisionId: layoutId,
      status: 'draft',
      favorite: false,
      previewKind: 'diagram',
      usageRefs: defaultEntity ? [defaultEntity.ref] : [],
      updatedAt: '2026-11-28T09:40:00Z',
    };

    this.data.revisions = [...this.data.revisions, rev];
    this.data.layouts = [...this.data.layouts, layout];
    this.data.workflows = [wf, ...this.data.workflows];
    this.selectedWorkflowId = wfId;
    this.selectedNodeIds = ['n-starter-scene'];
    this.notify('success', `Created workflow "${wf.name}".`);
  }

  loadBenchmarkScenario(size: 25 | 100 | 300) {
    const { revision, layout } = generateBenchmarkGraph(
      size,
      this.activeWorkspace.id,
      this.activeWorkspace.projectId,
    );
    const wfId = revision.workflowId;
    if (this.workspaceWorkflows.some((workflow) => workflow.id === wfId)) {
      this.selectWorkflow(wfId);
      this.notify('info', `Reopened the existing ${size}-node evaluation workflow.`);
      return;
    }
    const wf: WorkflowRecord = {
      id: wfId,
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      name: `Performance Evaluation Fixture (${size} Nodes)`,
      purpose: `Stress evaluation graph (${size} typed nodes) testing keyed rendering & non-blocking validation.`,
      workflowType: 'artifact-packaging',
      currentRevisionId: revision.id,
      currentLayoutRevisionId: layout.id,
      status: 'draft',
      favorite: false,
      previewKind: 'diagram',
      usageRefs: [],
      updatedAt: '2026-11-28T09:45:00Z',
    };

    this.data.revisions = [...this.data.revisions.filter((r) => r.id !== revision.id), revision];
    this.data.layouts = [...this.data.layouts.filter((l) => l.id !== layout.id), layout];
    this.data.workflows = [...this.data.workflows.filter((w) => w.id !== wfId), wf];
    this.selectedWorkflowId = wfId;
    this.selectedNodeIds = [revision.nodes[0].id];
    this.notify('info', `Loaded ${size}-node performance evaluation scenario.`);
  }

  exportCurrentManifest(): string {
    return exportWorkflowManifest(this.activeRevision);
  }

  importWorkflowManifestJson(rawJson: string): { ok: boolean; errors: readonly string[] } {
    const res = validateWorkflowImportManifest(
      rawJson,
      this.activeWorkspace.id,
      this.activeWorkspace.projectId,
      this.validationContext,
    );
    if (!res.valid || !res.revision) {
      this.notify('error', res.errors[0] ?? 'Manifest import rejected.');
      return { ok: false, errors: res.errors };
    }

    const importedRev: WorkflowRevision = {
      ...res.revision,
      id: `${res.revision.id}-imp-${++this.revisionCounter}`,
    };
    const wfId = `wf-imported-${this.revisionCounter}`;
    importedRev.workflowId = wfId;

    const layout: GraphLayoutRevision = {
      id: `layout-${wfId}`,
      workflowId: wfId,
      nodeLayouts: importedRev.nodes.map((n, idx) => ({
        nodeId: n.id,
        x: 64 + (idx % 5) * 280,
        y: 80 + Math.floor(idx / 5) * 180,
        collapsed: false,
      })),
      viewport: { x: 24, y: 24, zoom: 0.9 },
    };

    const wf: WorkflowRecord = {
      id: wfId,
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      name: `Imported Workflow (${res.revision.id})`,
      purpose: 'Validated declarative Control-Plane workflow manifest import.',
      workflowType: 'image-generation',
      currentRevisionId: importedRev.id,
      currentLayoutRevisionId: layout.id,
      status: 'draft',
      favorite: false,
      previewKind: 'scientific-scene',
      usageRefs: [],
      updatedAt: '2026-11-28T09:50:00Z',
    };

    this.data.revisions = [...this.data.revisions, importedRev];
    this.data.layouts = [...this.data.layouts, layout];
    this.data.workflows = [wf, ...this.data.workflows];
    this.selectedWorkflowId = wfId;
    this.importExportModalOpen = false;
    this.notify('success', `Validated and imported declarative workflow "${wf.name}".`);
    return { ok: true, errors: [] };
  }

  resetAllDemoFixtures() {
    this.data = createCreativeWorkflowsFixtures();
    this.activeWorkspaceId = 'VAS';
    this.selectedWorkflowId = 'wf-scene04-sci-explainer';
    this.selectedNodeIds = ['n-comfy-gen'];
    this.selectedEdgeId = null;
    this.pendingSourcePort = null;
    this.staleByWorkflow = {};
    this.impactByWorkflow = {};
    this.contextSnapshots = {};
    this.budgets = {};
    this.undoByWorkflow = {};
    this.redoByWorkflow = {};
    this.unsavedDraftChanges = false;
    this.notify('info', 'Reset Creative Workflows V12 fixtures to clean baseline.');
  }

  // Helper expose for Lineage inspection
  inspectSelectedCandidateLineage() {
    if (!this.selectedCandidate) return undefined;
    return validateArtifactLineage(
      this.selectedCandidate,
      this.activeWorkspace.id,
      this.activeWorkspace.projectId,
    );
  }

  inspectSelectedNodeClosure() {
    if (!this.primarySelectedNode) return undefined;
    return resolveDependencyClosure(
      this.activeRevision,
      { kind: 'selected-branch', targetNodeId: this.primarySelectedNode.id },
      this.definitions,
      new Set(this.staleNodeIds),
      this.data.temporalBindings,
    );
  }

  bindLibraryAsset(asset: {
    assetId: ID;
    versionId: ID;
    versionLabel: string;
    displayName: string;
    rightsCleared: boolean;
  }): boolean {
    if (!this.guardWritable('binding Library assets')) return false;
    const assetRef: RevisionRef = {
      entityId: asset.assetId,
      revisionId: asset.versionId,
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      module: 'Library',
      entityType: 'asset',
    };

    const existingEntity = this.data.entities.find(
      (e) =>
        e.ref.entityId === asset.assetId &&
        e.workspaceId === this.activeWorkspace.id &&
        e.projectId === this.activeWorkspace.projectId,
    );
    const nextEntity = {
      ref: assetRef,
      workspaceId: this.activeWorkspace.id,
      projectId: this.activeWorkspace.projectId,
      entityType: 'asset' as const,
      title: `${asset.displayName} (${asset.versionLabel})`,
      summary: `Canonical Library reference ${asset.assetId}@${asset.versionId}.`,
      rightsCleared: asset.rightsCleared,
    };
    this.data.entities = existingEntity
      ? this.data.entities.map((e) =>
          e.ref.entityId === asset.assetId &&
          e.workspaceId === this.activeWorkspace.id &&
          e.projectId === this.activeWorkspace.projectId
            ? nextEntity
            : e,
        )
      : [...this.data.entities, nextEntity];

    const nodeId = `n-lib-${asset.assetId.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase()}`;
    const alreadyInGraph = this.activeRevision.nodes.some((n) => n.id === nodeId);

    this.commitLogicalEdit(
      `Pin Library asset ${asset.displayName} (${asset.versionLabel})`,
      (draft) => {
        const refNode: GraphNode = {
          id: nodeId,
          definitionId: 'def-context-library-asset',
          definitionVersionId: 'v1.0',
          label: `Library Asset · ${asset.displayName}`,
          parameters: [{ key: 'entityRef', value: { kind: 'reference', value: assetRef } }],
          contextRefs: [assetRef],
          enabled: true,
        };
        const updatedNodes = alreadyInGraph
          ? draft.nodes.map((n) => (n.id === nodeId ? refNode : n))
          : [refNode, ...draft.nodes];
        const withAssetContext = updatedNodes.map((n) => {
          if (
            n.definitionId === 'def-subgraph-comfy-keyframe' ||
            n.definitionId === 'def-artifact-stage'
          ) {
            const rest = n.contextRefs.filter((r) => r.entityId !== asset.assetId);
            return { ...n, contextRefs: [...rest, assetRef] };
          }
          return n;
        });
        const restRevRefs = draft.contextRefs.filter((r) => r.entityId !== asset.assetId);
        return {
          ...draft,
          nodes: withAssetContext,
          contextRefs: [...restRevRefs, assetRef],
        };
      },
    );

    if (!alreadyInGraph) {
      this.moveNodeLayout(nodeId, 64, 300);
    }
    this.contextSnapshots[this.activeWorkflow.id] =
      `context-${this.activeWorkflow.id}-${asset.versionId}`;
    this.staleByWorkflow[this.activeWorkflow.id] = [];
    this.notify(
      'success',
      `Pinned canonical Library asset ${asset.assetId}@${asset.versionLabel} onto ${this.activeWorkflow.name}.`,
    );
    return true;
  }

  /**
   * Read-only revision watch against canonical LibraryStore.
   * When a pinned Library asset advances (v1 -> v2), propagates selective staleness to
   * dependent graph nodes, candidates, proposals, and approvals without mutating Library.
   */
  syncLibraryRevisions(library: LibraryStore) {
    if (!this.scopedSession || library.workspaceId !== this.activeWorkspace.id) return;
    const enrichedById = new Map(library.enrichedWorkspaceAssets.map((e) => [e.asset.id, e]));

    for (const entity of this.data.entities) {
      if (entity.entityType !== 'asset') continue;
      const live = enrichedById.get(entity.ref.entityId);
      if (!live) continue;
      const liveVersionId = live.asset.currentVersionId;
      const liveRightsCleared = live.rights.status === 'CLEARED_FOR_USE';
      if (entity.ref.revisionId === liveVersionId && entity.rightsCleared === liveRightsCleared) {
        continue;
      }

      const rightsRevoked = entity.rightsCleared !== false && !liveRightsCleared;
      const versionChanged = entity.ref.revisionId !== liveVersionId;

      const changedRef: RevisionRef = {
        ...entity.ref,
        revisionId: liveVersionId,
      };
      this.data.entities = this.data.entities.map((e) =>
        e.ref.entityId === entity.ref.entityId &&
        e.workspaceId === this.activeWorkspace.id &&
        e.projectId === this.activeWorkspace.projectId
          ? {
              ...e,
              ref: changedRef,
              title: `${live.asset.displayName} (${live.currentVersion?.versionLabel ?? liveVersionId})`,
              rightsCleared: liveRightsCleared,
            }
          : e,
      );

      this.contextSnapshots[this.activeWorkflow.id] =
        `context-${this.activeWorkflow.id}-lib-${liveVersionId}-${liveRightsCleared ? 'ok' : 'revoked'}`;

      const effectiveChangedRef: RevisionRef = rightsRevoked
        ? { ...changedRef, revisionId: `${liveVersionId}#rights-revoked` }
        : changedRef;

      const propagated = propagateStaleState(
        effectiveChangedRef,
        this.activeRevision,
        this.definitions,
        this.data.temporalBindings,
        this.data.candidates,
        this.data.proposals,
        this.data.approvals,
      );

      const mergedStale = new Set([
        ...(this.staleByWorkflow[this.activeWorkflow.id] ?? []),
        ...propagated.impact.allStaleNodeIds,
      ]);
      this.staleByWorkflow[this.activeWorkflow.id] = [...mergedStale];
      this.impactByWorkflow[this.activeWorkflow.id] = propagated.impact;
      this.data.temporalBindings = [...propagated.temporalBindings];
      this.data.candidates = [...propagated.candidates];
      this.data.proposals = [...propagated.proposals];
      this.data.approvals = [...propagated.approvals];
      this.notify(
        'warning',
        rightsRevoked
          ? `Library rights revoked on "${live.asset.displayName}" (${live.rights.status}): ${propagated.impact.allStaleNodeIds.length} dependent node(s) and prior approvals invalidated.`
          : versionChanged
            ? `Library asset "${live.asset.displayName}" advanced to ${live.currentVersion?.versionLabel ?? liveVersionId}: ${propagated.impact.allStaleNodeIds.length} dependent node(s) and prior approvals marked stale.`
            : `Library asset "${live.asset.displayName}" rights updated to ${live.rights.status}.`,
      );
    }
  }

  registerCandidateIntoLibrary(candidateId: ID, library: LibraryStore): boolean {
    if (!this.guardWritable('registering candidates into Library')) return false;
    const preCand = this.workspaceCandidates.find((c) => c.id === candidateId);
    if (preCand) {
      const blockedSource = preCand.sourceAssetRefs.find((ref) => {
        const ent = this.data.entities.find(
          (e) =>
            e.ref.entityId === ref.entityId &&
            e.workspaceId === this.activeWorkspace.id &&
            e.projectId === this.activeWorkspace.projectId,
        );
        return ent?.entityType === 'asset' && ent.rightsCleared === false;
      });
      if (blockedSource) {
        this.notify(
          'error',
          `Gate 3 blocked: source asset "${blockedSource.entityId}" lacks cleared Library rights.`,
        );
        return false;
      }
    }
    const approved = this.approveAndRegisterCandidate(candidateId);
    if (!approved) return false;
    const cand = this.workspaceCandidates.find((c) => c.id === candidateId);
    if (!cand) return false;
    const created = library.registerSessionAsset({
      displayName: `${this.activeWorkspace.projectName} · ${cand.label}`,
      mediaType: cand.artifactRef.mediaType === 'video' ? 'video' : 'image',
      projectId: this.activeWorkspace.projectId,
      tags: ['creative-workflow', 'gate-3-approved', 'staged-output'],
      description: `Gate 3 approved output from Creative Workflows (${cand.context.workflowRevisionId}, run ${cand.context.runId}).`,
      licenseStatus: 'CLEARED_FOR_USE',
      originNote: `Registered from Creative Workflows candidate ${cand.id}`,
    });
    if (created) {
      const regRef = {
        kind: 'registered-asset' as const,
        assetId: created.assetId,
        assetVersionId: created.assetVersionId,
        mediaType: cand.artifactRef.mediaType,
      };
      this.data.candidates = this.data.candidates.map((c) =>
        c.id === cand.id ? { ...c, registeredAssetRef: regRef } : c,
      );
      this.data.registrationProposals = this.data.registrationProposals.map((p) =>
        p.candidateId === cand.id ? { ...p, registeredAssetRef: regRef } : p,
      );
      library.recordDownstreamUsage({
        assetId: created.assetId,
        projectId: this.activeWorkspace.projectId,
        module: 'Studio',
        entityId: this.activeWorkflow.id,
        versionId: created.assetVersionId,
        contextLabel: `Creative Workflows Gate 3 output (${cand.context.workflowRevisionId})`,
      });
    }
    return true;
  }

  setNodeLibraryTierFilter(tier: NodeLibraryTier | 'recipes') {
    this.nodeLibraryMode = tier;
  }
}
