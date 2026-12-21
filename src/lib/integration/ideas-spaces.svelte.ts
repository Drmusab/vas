import { browser } from '$app/environment';
import { boardColumns } from '../data/ideas.mock';
import {
  assertIdeaInWorkspace,
  createDemoIdeasState,
  createIdeaRecord,
  createScopedIdeasState,
  promoteIdeaToProject,
  reconcileIdeasSnapshotWithPromotions,
  type IdeasSnapshot,
  type PromoteIdeaResult,
  type ScopedIdeasState,
} from '../data/ideas.scoped';
import {
  acceptSkillProposal,
  isStoredCluster,
  isStoredIdea,
  isStoredMutation,
  isStoredProposal,
  isStoredRun,
  mutationToIdea,
  normalizeIdeas,
  reviseIdea,
  syncClusters,
} from '../data/ideas.state';
import { simulateMutations } from '../data/mutations.mock';
import { simulateSkill } from '../data/skills.adapter';
import type {
  Cluster,
  Idea,
  IdeaMutation,
  IdeaStatus,
  MutationDimension,
  Recommendation,
  SkillProposal,
  SkillRun,
  Source,
} from '../types/ideas';
import { findWorkspace, type EpisodeOption } from '../workspaces/catalog';
import { workspaceRegistry, type WorkspaceRegistry } from '../workspaces/registry.svelte';
import type { ProductionSession } from './session';

const STANDALONE_STORAGE_KEY = 'vas-svelte-ideas-workspace-v3';
const LEGACY_STORAGE_KEY = 'vas-svelte-ideas-workspace-v1';
const MAX_HISTORY = 40;

const stringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

export class IdeasWorkspaceStore {
  readonly workspaceId: string;
  readonly scoped: boolean;
  readonly sessionOnly: boolean;

  workspaceName = $state('');
  workspaceNiche = $state('');
  ideas = $state<Idea[]>([]);
  clusterRecords = $state<Cluster[]>([]);
  sources = $state.raw<Source[]>([]);
  recommendations = $state.raw<Recommendation[]>([]);
  mutations = $state<IdeaMutation[]>([]);
  runs = $state<SkillRun[]>([]);
  proposals = $state<SkillProposal[]>([]);
  taskChecks = $state<Record<string, boolean>>({});
  selectedId = $state('');
  selectedClusterId = $state('');
  selectedMutationId = $state('');
  entityKind = $state<'idea' | 'cluster' | 'mutation'>('idea');
  savedSourceIds = $state<string[]>([]);
  usedRecommendations = $state<string[]>([]);
  search = $state('');
  priority = $state('All priorities');
  clusterFilter = $state('');
  sort = $state('Priority');
  storageAvailable = $state(true);

  private hydrated = false;
  private disposed = false;
  private runGeneration = 0;
  private runTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private past = $state.raw<IdeasSnapshot[]>([]);
  private future = $state.raw<IdeasSnapshot[]>([]);
  private promotedProjects = new Map<string, string>();
  private readonly onChange?: () => void;

  constructor(initial: ScopedIdeasState, onChange?: () => void) {
    this.onChange = onChange;
    this.workspaceId = initial.workspaceId;
    this.scoped = initial.scoped;
    this.sessionOnly = initial.sessionOnly;
    this.workspaceName = initial.workspaceName;
    this.workspaceNiche = initial.workspaceNiche;
    this.ideas = initial.ideas;
    for (const item of initial.ideas) {
      if (item.projectId.trim()) {
        this.promotedProjects.set(item.id, item.projectId);
      }
    }
    this.clusterRecords = initial.clusterRecords;
    this.sources = initial.sources;
    this.recommendations = initial.recommendations;
    this.mutations = initial.mutations;
    this.runs = initial.runs;
    this.proposals = initial.proposals;
    this.taskChecks = initial.taskChecks;
    this.selectedId = initial.selectedId;
    this.selectedClusterId = initial.selectedClusterId;
    this.selectedMutationId = initial.selectedMutationId;
    this.savedSourceIds = initial.savedSourceIds;
    this.usedRecommendations = initial.usedRecommendations;
    this.storageAvailable = !initial.sessionOnly;
  }

  get clusters(): Cluster[] {
    return syncClusters(this.clusterRecords, this.ideas);
  }

  get selectedIdea(): Idea | undefined {
    return this.ideas.find((idea) => idea.id === this.selectedId) ?? this.ideas[0];
  }

  get filteredIdeas(): Idea[] {
    const activeClusters = this.clusters;
    const term = this.search.toLowerCase();
    return this.ideas
      .filter(
        (idea) =>
          `${idea.title} ${idea.description} ${idea.cluster} ${idea.tags.join(' ')}`
            .toLowerCase()
            .includes(term) &&
          (this.priority === 'All priorities' || idea.priority === this.priority) &&
          (!this.clusterFilter ||
            idea.clusterIds.includes(
              activeClusters.find((cluster) => cluster.name === this.clusterFilter)?.id ?? '',
            )),
      )
      .toSorted((a, b) =>
        this.sort === 'Title'
          ? a.title.localeCompare(b.title)
          : this.sort === 'Newest first'
            ? this.ideas.indexOf(b) - this.ideas.indexOf(a)
            : ['High', 'Medium', 'Low'].indexOf(a.priority) -
              ['High', 'Medium', 'Low'].indexOf(b.priority),
      );
  }

  get addedSourceIds(): string[] {
    return this.ideas.map((idea) => idea.sourceId).filter((id): id is string => Boolean(id));
  }

  get defaultAudience(): string {
    if (!this.scoped) return 'Junior doctors and medical students';
    return this.workspaceNiche
      ? `${this.workspaceNiche} audience`
      : `${this.workspaceName} audience`;
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  private captureSnapshot(): IdeasSnapshot {
    return {
      ideas: structuredClone($state.snapshot(this.ideas)),
      clusterRecords: structuredClone($state.snapshot(this.clusterRecords)),
      mutations: structuredClone($state.snapshot(this.mutations)),
      runs: structuredClone($state.snapshot(this.runs)),
      proposals: structuredClone($state.snapshot(this.proposals)),
      taskChecks: { ...$state.snapshot(this.taskChecks) },
      selectedId: this.selectedId,
      selectedClusterId: this.selectedClusterId,
      selectedMutationId: this.selectedMutationId,
      savedSourceIds: [...$state.snapshot(this.savedSourceIds)],
      usedRecommendations: [...$state.snapshot(this.usedRecommendations)],
    };
  }

  private recordUndo(): void {
    this.past = [...this.past, this.captureSnapshot()].slice(-MAX_HISTORY);
    this.future = [];
  }

  private applySnapshotPreservingPromotions(snapshot: IdeasSnapshot): void {
    this.ideas = reconcileIdeasSnapshotWithPromotions(
      this.ideas,
      snapshot.ideas,
      this.promotedProjects,
    );
    this.clusterRecords = snapshot.clusterRecords;
    this.mutations = snapshot.mutations;
    this.runs = snapshot.runs;
    this.proposals = snapshot.proposals;
    this.taskChecks = snapshot.taskChecks;
    this.selectedId = this.ideas.some((item) => item.id === snapshot.selectedId)
      ? snapshot.selectedId
      : (this.ideas[0]?.id ?? '');
    this.selectedClusterId = snapshot.selectedClusterId;
    this.selectedMutationId = snapshot.selectedMutationId;
    this.savedSourceIds = snapshot.savedSourceIds;
    this.usedRecommendations = snapshot.usedRecommendations;
    this.persist();
  }

  undo(): boolean {
    if (!this.past.length) return false;
    const previous = this.past[this.past.length - 1];
    this.future = [...this.future, this.captureSnapshot()].slice(-MAX_HISTORY);
    this.past = this.past.slice(0, -1);
    this.applySnapshotPreservingPromotions(previous);
    return true;
  }

  redo(): boolean {
    if (!this.future.length) return false;
    const next = this.future[this.future.length - 1];
    this.past = [...this.past, this.captureSnapshot()].slice(-MAX_HISTORY);
    this.future = this.future.slice(0, -1);
    this.applySnapshotPreservingPromotions(next);
    return true;
  }

  hydrate(): void {
    if (this.hydrated) return;
    this.hydrated = true;
    if (this.sessionOnly || !browser) return;
    try {
      const raw =
        localStorage.getItem(STANDALONE_STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) {
        const saved: unknown = JSON.parse(raw);
        if (saved && typeof saved === 'object') {
          const data = saved as Record<string, unknown>;
          if (
            Array.isArray(data.clusters) &&
            data.clusters.length &&
            data.clusters.every(isStoredCluster)
          )
            this.clusterRecords = data.clusters;
          if (Array.isArray(data.ideas) && data.ideas.length && data.ideas.every(isStoredIdea))
            this.ideas = normalizeIdeas(data.ideas, this.clusterRecords);
          if (stringArray(data.savedSourceIds)) this.savedSourceIds = data.savedSourceIds;
          if (stringArray(data.usedRecommendations))
            this.usedRecommendations = data.usedRecommendations;
          if (
            typeof data.selectedId === 'string' &&
            this.ideas.some((idea) => idea.id === data.selectedId)
          )
            this.selectedId = data.selectedId;
          if (typeof data.selectedClusterId === 'string')
            this.selectedClusterId = data.selectedClusterId;
          if (
            data.taskChecks &&
            typeof data.taskChecks === 'object' &&
            Object.values(data.taskChecks).every((value) => typeof value === 'boolean')
          )
            this.taskChecks = data.taskChecks as Record<string, boolean>;
          if (Array.isArray(data.mutations) && data.mutations.every(isStoredMutation))
            this.mutations = data.mutations;
          if (Array.isArray(data.runs) && data.runs.every(isStoredRun))
            this.runs = data.runs.map((run) =>
              run.status === 'running'
                ? {
                    ...run,
                    status: 'cancelled',
                    warnings: [...run.warnings, 'Simulation interrupted by navigation or reload.'],
                  }
                : run,
            );
          if (Array.isArray(data.proposals) && data.proposals.every(isStoredProposal))
            this.proposals = data.proposals;
        }
      }
      this.storageAvailable = true;
    } catch {
      this.storageAvailable = false;
    }
  }

  persist(): void {
    this.onChange?.();
    if (!this.hydrated || this.sessionOnly || !browser) return;
    const snapshot = JSON.stringify({
      ideas: this.ideas,
      clusters: this.clusters,
      mutations: this.mutations,
      runs: this.runs,
      proposals: this.proposals,
      taskChecks: this.taskChecks,
      selectedId: this.selectedId,
      selectedClusterId: this.selectedClusterId,
      savedSourceIds: this.savedSourceIds,
      usedRecommendations: this.usedRecommendations,
    });
    try {
      localStorage.setItem(STANDALONE_STORAGE_KEY, snapshot);
      this.storageAvailable = true;
    } catch {
      this.storageAvailable = false;
    }
  }

  destroy(): void {
    this.disposed = true;
    this.runGeneration += 1;
    for (const timer of this.runTimers.values()) clearTimeout(timer);
    this.runTimers.clear();
  }

  createIdea(fields: Partial<Idea> & { title: string }): Idea {
    const idea = createIdeaRecord({
      workspaceId: this.workspaceId,
      projectId: this.scoped ? '' : 'ct-interpretation-ep2',
      defaultAudience: this.defaultAudience,
      clusters: this.clusters,
      fields,
    });
    this.recordUndo();
    this.ideas = [...this.ideas, idea];
    this.selectedId = idea.id;
    this.entityKind = 'idea';
    this.persist();
    return idea;
  }

  updateIdea(idea: Idea): Idea | null {
    const current = this.ideas.find((item) => item.id === idea.id);
    if (!current) return null;
    assertIdeaInWorkspace(current, this.workspaceId);
    assertIdeaInWorkspace(idea, this.workspaceId);
    const activeClusters = this.clusters;
    const clusterIds =
      current.cluster === idea.cluster
        ? idea.clusterIds
        : activeClusters
            .filter((cluster) => cluster.name === idea.cluster)
            .map((cluster) => cluster.id);
    const changes: Partial<Idea> = {
      ...idea,
      workspaceId: this.workspaceId,
      projectId: current.projectId,
      clusterIds,
    };
    if (
      current.status === 'ready' &&
      current.editorialApproval === 'approved' &&
      idea.editorialApproval !== 'approved'
    ) {
      changes.status = 'selected';
      changes.phase = 'approval';
    }
    const next = reviseIdea(current, changes, 'Updated idea details');
    this.recordUndo();
    this.ideas = this.ideas.map((item) => (item.id === next.id ? next : item));
    this.persist();
    return next;
  }

  toggleSaveIdea(id: string): void {
    const item = this.ideas.find((idea) => idea.id === id);
    if (item) this.updateIdea({ ...item, saved: !item.saved });
  }

  toggleSaveSource(id: string): void {
    this.savedSourceIds = this.savedSourceIds.includes(id)
      ? this.savedSourceIds.filter((value) => value !== id)
      : [...this.savedSourceIds, id];
    this.persist();
  }

  attachSource(id: string): 'linked' | 'already-linked' | 'no-idea' {
    const active = this.selectedIdea;
    if (!active) return 'no-idea';
    if (active.sourceRefs.includes(id)) return 'already-linked';
    this.updateIdea({ ...active, sourceRefs: [...active.sourceRefs, id] });
    return 'linked';
  }

  addSource(source: Source): { created: boolean; idea: Idea } {
    const existing = this.ideas.find((idea) => idea.sourceId === source.id);
    if (existing) {
      this.selectedId = existing.id;
      return { created: false, idea: existing };
    }
    const idea = this.createIdea({
      title: source.title,
      description: `Inspired by the illustrative ${source.publisher} record. Verify the source before using its claims.`,
      sourceId: source.id,
      sourceRefs: [source.id],
      image: source.image,
      status: 'signal',
      tags: source.tags,
    });
    return { created: true, idea };
  }

  useRecommendation(rec: Recommendation): boolean {
    if (this.usedRecommendations.includes(rec.id)) return false;
    this.createIdea({
      title: rec.title,
      description: `Demo editorial hypothesis: ${rec.reason}`,
      image: rec.image,
      tags: rec.tags,
      cluster: rec.cluster,
    });
    this.usedRecommendations = [...this.usedRecommendations, rec.id];
    this.persist();
    return true;
  }

  moveIdea(id: string, status: IdeaStatus): string | null {
    const idea = this.ideas.find((item) => item.id === id);
    if (!idea) return null;
    const next = this.updateIdea({ ...idea, status });
    if (next?.status === status) {
      return boardColumns.find((column) => column.id === status)?.label ?? status;
    }
    return null;
  }

  renameCluster(id: string, name: string): boolean {
    const activeClusters = this.clusters;
    if (
      !name.trim() ||
      activeClusters.some(
        (cluster) => cluster.id !== id && cluster.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      return false;
    }
    const previousName = activeClusters.find((cluster) => cluster.id === id)?.name;
    this.recordUndo();
    this.clusterRecords = this.clusterRecords.map((cluster) =>
      cluster.id === id ? { ...cluster, name, revision: cluster.revision + 1 } : cluster,
    );
    this.ideas = this.ideas.map((idea) =>
      idea.cluster === previousName ? reviseIdea(idea, { cluster: name }, 'Renamed cluster') : idea,
    );
    if (this.clusterFilter === previousName) this.clusterFilter = name;
    this.persist();
    return true;
  }

  refineCluster(id: string, description: string): void {
    this.recordUndo();
    this.clusterRecords = this.clusterRecords.map((cluster) =>
      cluster.id === id ? { ...cluster, description, revision: cluster.revision + 1 } : cluster,
    );
    this.persist();
  }

  moveClusterIdea(ideaId: string, clusterName: string): void {
    const idea = this.ideas.find((item) => item.id === ideaId);
    if (idea) {
      this.updateIdea({
        ...idea,
        cluster: clusterName,
        clusterIds: this.clusters
          .filter((cluster) => cluster.name === clusterName)
          .map((cluster) => cluster.id),
      });
    }
  }

  addClusterMember(ideaId: string, clusterId: string): boolean {
    const idea = this.ideas.find((item) => item.id === ideaId);
    if (idea && !idea.clusterIds.includes(clusterId)) {
      this.updateIdea({ ...idea, clusterIds: [...idea.clusterIds, clusterId] });
      return true;
    }
    return false;
  }

  mergeClusters(sourceId: string, targetId: string): boolean {
    const activeClusters = this.clusters;
    const source = activeClusters.find((item) => item.id === sourceId);
    const target = activeClusters.find((item) => item.id === targetId);
    if (!source || !target || sourceId === targetId) return false;
    this.recordUndo();
    this.ideas = this.ideas.map((idea) =>
      idea.clusterIds.includes(sourceId)
        ? reviseIdea(
            idea,
            {
              cluster: target.name,
              clusterIds: [
                ...new Set([...idea.clusterIds.filter((id) => id !== sourceId), targetId]),
              ],
            },
            'Applied local cluster merge',
          )
        : idea,
    );
    this.clusterRecords = this.clusterRecords
      .filter((item) => item.id !== sourceId)
      .map((item) => (item.id === targetId ? { ...item, revision: item.revision + 1 } : item));
    this.selectedClusterId = targetId;
    if (this.clusterFilter === source.name) this.clusterFilter = target.name;
    this.persist();
    return true;
  }

  splitCluster(id: string, memberIds: string[], name: string): boolean {
    const activeClusters = this.clusters;
    const source = activeClusters.find((cluster) => cluster.id === id);
    if (
      !source ||
      !memberIds.length ||
      memberIds.length >= source.memberIdeaIds.length ||
      activeClusters.some((cluster) => cluster.name.toLowerCase() === name.toLowerCase())
    )
      return false;
    const newId = crypto.randomUUID();
    this.recordUndo();
    this.clusterRecords = [
      ...this.clusterRecords.map((cluster) =>
        cluster.id === id ? { ...cluster, revision: cluster.revision + 1 } : cluster,
      ),
      {
        ...source,
        id: newId,
        name,
        revision: 1,
        status: 'draft',
        memberIdeaIds: memberIds,
        rationale: 'Editor-selected focused group from a reviewed local split proposal.',
      },
    ];
    this.ideas = this.ideas.map((idea) =>
      memberIds.includes(idea.id)
        ? reviseIdea(
            idea,
            {
              cluster: name,
              clusterIds: [...idea.clusterIds.filter((value) => value !== id), newId],
            },
            'Applied local cluster split',
          )
        : idea,
    );
    this.selectedClusterId = newId;
    this.persist();
    return true;
  }

  runSkill(skillId: string, targetIdea?: Idea): { started: boolean; message?: string } {
    const idea = targetIdea ?? this.selectedIdea;
    if (!idea) {
      return { started: false, message: 'Create or select an idea before running a simulation.' };
    }
    assertIdeaInWorkspace(idea, this.workspaceId);
    this.selectedId = idea.id;
    if (this.runs.some((run) => run.targetId === idea.id && run.status === 'running')) {
      return { started: false, message: 'A demo is already running for this idea.' };
    }
    try {
      const result = simulateSkill(skillId, idea);
      const generation = this.runGeneration;
      this.runs = [...this.runs, { ...result.run, status: 'running', progress: 20 }];
      this.persist();
      this.runTimers.set(
        result.run.id,
        setTimeout(() => {
          this.runTimers.delete(result.run.id);
          if (this.disposed || generation !== this.runGeneration) return;
          this.runs = this.runs.map((run) =>
            run.id === result.run.id && run.status === 'running' ? result.run : run,
          );
          if (this.runs.some((run) => run.id === result.run.id && run.status === 'completed')) {
            this.proposals = [...this.proposals, result.proposal];
          }
          this.persist();
        }, 1200),
      );
      return { started: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Demo unavailable.';
      this.runs = [
        ...this.runs,
        {
          id: crypto.randomUUID(),
          skillId,
          version: 'frontend-demo-v1',
          targetId: idea.id,
          inputRevision: idea.revision,
          status: 'failed',
          progress: 0,
          errors: [message],
          warnings: ['Simulation only. No Skill Runtime was invoked.'],
          simulated: true,
        },
      ];
      this.persist();
      return { started: false, message };
    }
  }

  cancelRun(id: string): void {
    clearTimeout(this.runTimers.get(id));
    this.runTimers.delete(id);
    this.runs = this.runs.map((run) =>
      run.id === id && run.status === 'running' ? { ...run, status: 'cancelled' } : run,
    );
    this.persist();
  }

  reviewProposal(id: string, status: 'accepted' | 'rejected'): boolean {
    const proposal = this.proposals.find((item) => item.id === id);
    if (!proposal || proposal.reviewStatus !== 'pending') return false;
    this.recordUndo();
    if (status === 'accepted') this.ideas = acceptSkillProposal(this.ideas, proposal);
    this.proposals = this.proposals.map((item) =>
      item.id === id ? { ...item, reviewStatus: status } : item,
    );
    this.persist();
    return true;
  }

  generateMutations(dimensions: MutationDimension[], count: number): boolean {
    const seed = this.selectedIdea;
    if (!seed) return false;
    this.recordUndo();
    this.mutations = [...this.mutations, ...simulateMutations(seed, dimensions, count)];
    this.persist();
    return true;
  }

  saveMutation(mutation: IdeaMutation): Idea | null {
    const seed = this.ideas.find((idea) => idea.id === mutation.originalIdeaId);
    if (!seed) return null;
    assertIdeaInWorkspace(seed, this.workspaceId);
    const derived = mutationToIdea(seed, mutation, crypto.randomUUID());
    const scopedDerived: Idea = this.scoped ? { ...derived, projectId: '' } : derived;
    this.recordUndo();
    this.ideas = [...this.ideas, scopedDerived];
    this.mutations = this.mutations.map((item) =>
      item.id === mutation.id
        ? { ...item, approvalStatus: 'accepted', savedIdeaId: scopedDerived.id }
        : item,
    );
    this.persist();
    return scopedDerived;
  }

  rejectMutation(id: string): void {
    this.recordUndo();
    this.mutations = this.mutations.map((item) =>
      item.id === id ? { ...item, approvalStatus: 'rejected' } : item,
    );
    this.persist();
  }

  refineMutation(id: string, proposedChange: string): void {
    this.recordUndo();
    this.mutations = this.mutations.map((item) =>
      item.id === id && item.approvalStatus === 'pending' ? { ...item, proposedChange } : item,
    );
    this.persist();
  }

  combineMutations(items: IdeaMutation[]): boolean {
    const seed = this.selectedIdea;
    if (
      !seed ||
      items.length < 2 ||
      items.some((item) => item.originalIdeaId !== seed.id || item.inputRevision !== seed.revision)
    )
      return false;
    this.recordUndo();
    this.mutations = [
      ...this.mutations,
      {
        ...items[0],
        id: crypto.randomUUID(),
        title: `Combined direction: ${seed.title}`,
        proposedChange: items.map((item) => item.proposedChange).join('\n\n'),
        approvalStatus: 'pending',
        savedIdeaId: undefined,
      },
    ];
    this.persist();
    return true;
  }

  setTaskCheck(id: string, checked: boolean): void {
    this.taskChecks = { ...this.taskChecks, [id]: checked };
    this.persist();
  }

  promoteIdea(
    registry: WorkspaceRegistry,
    ideaId: string,
    options: { title?: string; brief?: string; episode?: EpisodeOption | null } = {},
    episodes: readonly EpisodeOption[] = [],
  ): PromoteIdeaResult {
    const idea = this.ideas.find((item) => item.id === ideaId);
    if (!idea) {
      throw new Error(`Idea "${ideaId}" was not found in this workspace.`);
    }
    const result = promoteIdeaToProject(
      registry.data,
      this.ideas,
      {
        workspaceId: this.workspaceId,
        ideaId: idea.id,
        expectedIdeaRevision: idea.revision,
        title: options.title,
        brief: options.brief,
        episode: options.episode,
      },
      episodes,
    );
    registry.data = result.catalog;
    registry.markChanged();
    registry.visit(result.project);
    this.promotedProjects.set(result.idea.id, result.project.projectId);
    this.ideas = result.ideas;
    this.selectedId = result.idea.id;
    this.persist();
    return result;
  }
}

class StandaloneIdeasStore extends IdeasWorkspaceStore {
  constructor() {
    super(createDemoIdeasState());
  }
}

class IdeasScope {
  sessionVersion = $state(0);
  readonly workspaceTokens = new Map<string, object>();
}

export function ideasSpaces(session: ProductionSession) {
  const scope = session.owner(IdeasScope);
  const registry = workspaceRegistry(session);

  function tokenFor(workspaceId: string): object {
    let token = scope.workspaceTokens.get(workspaceId);
    if (!token) {
      token = {};
      scope.workspaceTokens.set(workspaceId, token);
    }
    return token;
  }

  function forWorkspace(workspaceId: string): IdeasWorkspaceStore {
    const workspace = findWorkspace(registry.data, workspaceId);
    if (!workspace || workspace.archived) {
      throw new Error(`Unknown or archived Ideas Lab workspace: "${workspaceId}".`);
    }
    return session.retain(
      () =>
        new IdeasWorkspaceStore(createScopedIdeasState(workspace), () => {
          scope.sessionVersion += 1;
        }),
      tokenFor(workspace.workspaceId),
    );
  }

  function peekCount(workspaceId: string): number {
    void scope.sessionVersion;
    if (!scope.workspaceTokens.has(workspaceId)) return 0;
    try {
      return forWorkspace(workspaceId).ideas.length;
    } catch {
      return 0;
    }
  }

  return {
    get standalone(): IdeasWorkspaceStore {
      return session.owner(StandaloneIdeasStore);
    },
    forWorkspace,
    peekCount,
  };
}
