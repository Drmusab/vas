import {
  clusters as demoClusters,
  initialIdeas as demoInitialIdeas,
  recommendations as demoRecommendations,
  sources as demoSources,
} from './ideas.mock.ts';
import { normalizeIdeas, reviseIdea } from './ideas.state.ts';
import type {
  Cluster,
  Idea,
  IdeaMutation,
  Recommendation,
  SkillProposal,
  SkillRun,
  Source,
} from '../types/ideas.ts';
import {
  applyCommand,
  findProject,
  findWorkspace,
  type CatalogState,
  type EpisodeOption,
  type Project,
  type Workspace,
} from '../workspaces/catalog.ts';

export interface IdeasSnapshot {
  ideas: Idea[];
  clusterRecords: Cluster[];
  mutations: IdeaMutation[];
  runs: SkillRun[];
  proposals: SkillProposal[];
  taskChecks: Record<string, boolean>;
  selectedId: string;
  selectedClusterId: string;
  selectedMutationId: string;
  savedSourceIds: string[];
  usedRecommendations: string[];
}

export interface ScopedIdeasState extends IdeasSnapshot {
  workspaceId: string;
  workspaceName: string;
  workspaceNiche: string;
  scoped: boolean;
  sessionOnly: boolean;
  sources: Source[];
  recommendations: Recommendation[];
}

export interface CreateIdeaRecordParams {
  workspaceId: string;
  projectId?: string;
  defaultAudience: string;
  clusters: readonly Cluster[];
  fields: Partial<Idea> & { title: string };
  id?: string;
  now?: string;
}

export interface PromoteIdeaPayload {
  workspaceId: string;
  ideaId: string;
  expectedIdeaRevision: number;
  title?: string;
  brief?: string;
  projectId?: string;
  episode?: EpisodeOption | null;
}

export interface LinkedProjectSummary {
  projectId: string;
  title: string;
  status: string;
  archived: boolean;
  editable: boolean;
  overviewHref: string;
  scriptHref: string;
}

export interface PromoteIdeaResult {
  catalog: CatalogState;
  project: Project;
  ideas: Idea[];
  idea: Idea;
}

export function defaultWorkspaceCluster(
  workspace: Pick<Workspace, 'workspaceId' | 'name' | 'niche'>,
): Cluster {
  return {
    id: `${workspace.workspaceId}-core-themes`,
    name: 'Core Themes',
    description: `Primary editorial concepts for ${workspace.name}.`,
    category: workspace.niche.trim() || 'Editorial',
    color: '#66d6c4',
    icon: 'layers',
    demand: 0,
    fit: 0,
    revision: 1,
    memberIdeaIds: [],
    rationale: 'Starter theme created for this session workspace; rename or split as ideas grow.',
    editorialOpportunity:
      'Organize workspace-level concepts before promoting selected ideas into Draft projects.',
    status: 'draft',
  };
}

/** Standalone unscoped demo dataset preserving historical Medical Media / CT Ep. 2 fixtures. */
export function createDemoIdeasState(): ScopedIdeasState {
  const clusterRecords = structuredClone(demoClusters);
  const ideas = normalizeIdeas(structuredClone(demoInitialIdeas), clusterRecords);
  return {
    workspaceId: 'medical-media',
    workspaceName: 'Medical Media',
    workspaceNiche: 'Clinical Education',
    scoped: false,
    sessionOnly: false,
    ideas,
    clusterRecords,
    sources: structuredClone(demoSources),
    recommendations: structuredClone(demoRecommendations),
    mutations: [],
    runs: [],
    proposals: [],
    taskChecks: {},
    selectedId: ideas[0]?.id ?? '',
    selectedClusterId: '',
    selectedMutationId: '',
    savedSourceIds: ['s1', 's3', 's5'],
    usedRecommendations: [],
  };
}

/**
 * Honest empty workspace-scoped Ideas Lab state for any active workspace.
 * Contains zero foreign Medical Media / CT demo records, sources, or recommendations.
 */
export function createScopedIdeasState(
  workspace: Pick<Workspace, 'workspaceId' | 'name' | 'niche'>,
): ScopedIdeasState {
  const workspaceId = workspace.workspaceId.trim();
  if (!workspaceId) {
    throw new Error('A valid workspace identifier is required for scoped Ideas Lab state.');
  }
  return {
    workspaceId,
    workspaceName: workspace.name.trim() || workspaceId,
    workspaceNiche: workspace.niche.trim() || 'Editorial workspace',
    scoped: true,
    sessionOnly: true,
    ideas: [],
    clusterRecords: [defaultWorkspaceCluster({ ...workspace, workspaceId })],
    sources: [],
    recommendations: [],
    mutations: [],
    runs: [],
    proposals: [],
    taskChecks: {},
    selectedId: '',
    selectedClusterId: '',
    selectedMutationId: '',
    savedSourceIds: [],
    usedRecommendations: [],
  };
}

export function assertIdeaInWorkspace(idea: Pick<Idea, 'id' | 'workspaceId'>, workspaceId: string) {
  if (!workspaceId.trim() || idea.workspaceId !== workspaceId) {
    throw new Error(
      `Cross-workspace idea mutation blocked: idea "${idea.id}" belongs to "${idea.workspaceId}", not "${workspaceId}".`,
    );
  }
}

export function createIdeaRecord(params: CreateIdeaRecordParams): Idea {
  const workspaceId = params.workspaceId.trim();
  const title = params.fields.title.trim();
  if (!workspaceId) {
    throw new Error('A valid workspace identifier is required to create an idea.');
  }
  if (!title) {
    throw new Error('Enter an idea title.');
  }
  const cluster =
    params.clusters.find((item) => item.name === params.fields.cluster) ?? params.clusters[0];
  const at = params.now ?? new Date().toISOString();
  const id = params.id ?? crypto.randomUUID();
  const defaultConstraint =
    workspaceId === 'medical-media'
      ? 'Verify evidence, image rights and privacy before publication.'
      : 'Verify sources, visual rights, and factual claims before publication.';

  return {
    revision: 1,
    sourceRefs: [],
    clusterIds: cluster ? [cluster.id] : [],
    constraints: [defaultConstraint],
    editorialApproval: 'pending',
    history: [{ revision: 1, summary: 'Local idea created', at }],
    id,
    description: '',
    status: 'candidate',
    phase: 'inspiration',
    cluster: cluster?.name ?? '',
    priority: 'Medium',
    tags: ['New idea'],
    image: 0,
    impact: 0,
    saved: false,
    audience: params.defaultAudience,
    hook: 'Define one clear editorial question.',
    outcome: 'Define the learning or story objective.',
    duration: '5–10 min',
    shots: 4,
    notes: '',
    ...params.fields,
    title,
    workspaceId,
    projectId: params.fields.projectId ?? params.projectId ?? '',
  };
}

/**
 * Promotes a workspace-level idea into exactly one real Draft project inside WorkspaceRegistry.
 * Enforces workspace match, active (non-archived) workspace, exact idea revision, and strict
 * idempotency on both idea.projectId and catalog sourceIdeaId (even if previously archived).
 */
export function promoteIdeaToProject(
  catalog: CatalogState,
  ideas: readonly Idea[],
  payload: PromoteIdeaPayload,
  episodes: readonly EpisodeOption[] = [],
): PromoteIdeaResult {
  const workspace = findWorkspace(catalog, payload.workspaceId);
  if (!workspace) {
    throw new Error(`Workspace "${payload.workspaceId}" was not found.`);
  }
  if (workspace.archived) {
    throw new Error(
      `Workspace "${workspace.name}" is archived. Restore it from Archive before promoting ideas.`,
    );
  }
  const idea = ideas.find((item) => item.id === payload.ideaId);
  if (!idea) {
    throw new Error(`Idea "${payload.ideaId}" does not exist in workspace "${workspace.name}".`);
  }
  assertIdeaInWorkspace(idea, workspace.workspaceId);

  if (idea.projectId.trim()) {
    throw new Error(
      `Idea "${idea.id}" was already promoted to project "${idea.projectId}". Repeated promotion is blocked.`,
    );
  }
  if (idea.revision !== payload.expectedIdeaRevision) {
    throw new Error(
      `Stale idea revision (expected r${payload.expectedIdeaRevision}, current is r${idea.revision}). Reopen the idea and retry.`,
    );
  }

  const title = (payload.title ?? idea.title).trim();
  const brief = (payload.brief ?? (idea.description.trim() || idea.hook.trim())).trim();

  const created = applyCommand(
    catalog,
    {
      type: 'createProject',
      workspaceId: workspace.workspaceId,
      title,
      brief,
      projectId: payload.projectId,
      sourceIdeaId: idea.id,
      origin: payload.episode
        ? {
            seriesId: payload.episode.seriesId,
            seasonId: payload.episode.seasonId,
            episodeId: payload.episode.episodeId,
            capturedTitle: payload.episode.episodeTitle,
          }
        : null,
    },
    episodes,
  );

  const project = findProject(created.state, created.createdProject!);
  if (!project) {
    throw new Error('Unable to locate promoted project after creation.');
  }

  const revisedIdea = reviseIdea(
    idea,
    { projectId: project.projectId },
    `Promoted to Draft project (${project.projectId})`,
  );

  return {
    catalog: created.state,
    project,
    ideas: ideas.map((item) => (item.id === revisedIdea.id ? revisedIdea : item)),
    idea: revisedIdea,
  };
}

/**
 * Reconciles an Undo/Redo snapshot against canonical promoted idea->project bindings.
 * Guarantees local Undo/Redo never strips a promoted projectId or deletes an already-promoted idea.
 */
export function reconcileIdeasSnapshotWithPromotions(
  currentIdeas: readonly Idea[],
  snapshotIdeas: readonly Idea[],
  promotedProjects: ReadonlyMap<string, string>,
): Idea[] {
  const locked = new Map<string, string>(promotedProjects);
  for (const current of currentIdeas) {
    if (current.projectId.trim()) {
      locked.set(current.id, current.projectId);
    }
  }

  const next = snapshotIdeas.map((item) => {
    const lockedProjectId = locked.get(item.id);
    return lockedProjectId && !item.projectId.trim()
      ? { ...item, projectId: lockedProjectId }
      : item;
  });

  const presentIds = new Set(next.map((item) => item.id));
  for (const current of currentIdeas) {
    const lockedProjectId = locked.get(current.id);
    if (lockedProjectId && !presentIds.has(current.id)) {
      next.push(current.projectId.trim() ? current : { ...current, projectId: lockedProjectId });
      presentIds.add(current.id);
    }
  }

  return next;
}
