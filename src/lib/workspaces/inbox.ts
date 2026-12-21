import { prepareResearchBrief } from '../data/ideas.handoff.ts';
import type { Idea, ResearchBrief } from '../types/ideas.ts';
import {
  applyCommand,
  findProject,
  findWorkspace,
  type CatalogState,
  type EpisodeOption,
  type NewsStory,
  type Project,
} from './catalog.ts';

/**
 * Lightweight pre-project workspace inbox item.
 * Intentionally holds NO projectId until explicit user-confirmed promotion creates a Draft project.
 */
export interface WorkspaceInboxItem {
  readonly signalId: string;
  readonly workspaceId: string;
  readonly revision: number;
  readonly sourceKind: 'sample-news';
  readonly sourceNewsId: string;
  readonly title: string;
  readonly summary: string;
  readonly suggestedTitle: string;
  readonly suggestedBrief: string;
  readonly category: string;
  readonly capturedDate: string;
  readonly savedAt: string;
  readonly sampleLabel: NewsStory['sampleLabel'];
  readonly status: 'saved' | 'promoted';
  readonly promotedProjectId?: string;
  readonly promotedAt?: string;
}

export interface SaveInboxResult {
  items: WorkspaceInboxItem[];
  item: WorkspaceInboxItem;
  alreadySaved: boolean;
}

export interface PromoteInboxPayload {
  workspaceId: string;
  signalId: string;
  expectedRevision: number;
  title: string;
  brief: string;
  episode?: EpisodeOption | null;
}

export interface PromoteInboxResult {
  catalog: CatalogState;
  items: WorkspaceInboxItem[];
  project: Project;
  item: WorkspaceInboxItem;
}

export interface ProjectResearchBriefInput {
  project: Project;
  workspaceName: string;
  premise: string;
  audience: string;
  angle: string;
  editorialApproval: 'pending' | 'approved';
  sourceRefs?: readonly string[];
  constraints?: readonly string[];
}

export function inboxItemKey(workspaceId: string, signalId: string): string {
  return JSON.stringify([workspaceId, signalId]);
}

export function findInboxItem(
  items: readonly WorkspaceInboxItem[],
  workspaceId: string,
  signalId: string,
): WorkspaceInboxItem | undefined {
  return items.find((item) => item.workspaceId === workspaceId && item.signalId === signalId);
}

export function workspaceInboxItems(
  items: readonly WorkspaceInboxItem[],
  workspaceId: string,
): WorkspaceInboxItem[] {
  return items.filter((item) => item.workspaceId === workspaceId);
}

/**
 * Saves a News signal into a chosen workspace inbox without creating a project or fabricating a projectId.
 * Idempotent on (workspaceId, signalId).
 */
export function saveStoryToInbox(
  catalog: CatalogState,
  items: readonly WorkspaceInboxItem[],
  workspaceId: string,
  story: NewsStory,
  savedAt = '2026-12-21T00:00:00Z',
): SaveInboxResult {
  const workspace = findWorkspace(catalog, workspaceId);
  if (!workspace) {
    throw new Error('Choose a destination workspace before saving to its inbox.');
  }
  if (workspace.archived) {
    throw new Error(
      `Workspace "${workspace.name}" is archived. Restore it from Archive before saving inbox signals.`,
    );
  }
  const existing = findInboxItem(items, workspace.workspaceId, story.id);
  if (existing) {
    return { items: [...items], item: existing, alreadySaved: true };
  }
  const item: WorkspaceInboxItem = {
    signalId: story.id,
    workspaceId: workspace.workspaceId,
    revision: 1,
    sourceKind: 'sample-news',
    sourceNewsId: story.id,
    title: story.title,
    summary: story.summary,
    suggestedTitle: story.suggestedTitle,
    suggestedBrief: story.suggestedBrief,
    category: story.category,
    capturedDate: story.date,
    savedAt,
    sampleLabel: story.sampleLabel,
    status: 'saved',
  };
  return {
    items: [item, ...items],
    item,
    alreadySaved: false,
  };
}

export function removeInboxItem(
  items: readonly WorkspaceInboxItem[],
  workspaceId: string,
  signalId: string,
): WorkspaceInboxItem[] {
  const existing = findInboxItem(items, workspaceId, signalId);
  if (!existing) {
    throw new Error('The selected inbox signal was not found in this workspace.');
  }
  if (existing.status === 'promoted') {
    throw new Error(
      'Promoted inbox items stay recorded in session provenance so duplicate promotions remain blocked.',
    );
  }
  return items.filter((item) => !(item.workspaceId === workspaceId && item.signalId === signalId));
}

/**
 * Explicitly promotes a saved pre-project inbox signal into a real Draft project inside WorkspaceRegistry.
 * Idempotent on (workspaceId, sourceSignalId) — repeated clicks or stale revisions are rejected.
 */
export function promoteInboxItemToProject(
  catalog: CatalogState,
  items: readonly WorkspaceInboxItem[],
  payload: PromoteInboxPayload,
  episodes: readonly EpisodeOption[] = [],
  promotedAt = '2026-12-21T00:00:00Z',
): PromoteInboxResult {
  const workspace = findWorkspace(catalog, payload.workspaceId);
  if (!workspace) {
    throw new Error(`Workspace "${payload.workspaceId}" was not found.`);
  }
  if (workspace.archived) {
    throw new Error(
      `Workspace "${workspace.name}" is archived. Restore it from Archive before promoting signals.`,
    );
  }
  const existing = findInboxItem(items, workspace.workspaceId, payload.signalId);
  if (!existing) {
    throw new Error(
      `Inbox signal "${payload.signalId}" does not exist inside workspace "${workspace.name}".`,
    );
  }
  if (existing.status === 'promoted' || existing.promotedProjectId) {
    throw new Error(
      `Signal "${existing.signalId}" was already promoted to project "${existing.promotedProjectId ?? 'unknown'}". Repeated promotion is blocked.`,
    );
  }
  if (existing.revision !== payload.expectedRevision) {
    throw new Error(
      `Stale inbox signal revision (expected r${payload.expectedRevision}, current is r${existing.revision}). Reopen the promotion dialog and retry.`,
    );
  }

  const created = applyCommand(
    catalog,
    {
      type: 'createProject',
      workspaceId: workspace.workspaceId,
      title: payload.title,
      brief: payload.brief,
      origin: payload.episode
        ? {
            seriesId: payload.episode.seriesId,
            seasonId: payload.episode.seasonId,
            episodeId: payload.episode.episodeId,
            capturedTitle: payload.episode.episodeTitle,
          }
        : null,
      sourceNewsId: existing.sourceNewsId,
      sourceSignalId: existing.signalId,
    },
    episodes,
  );

  const project = findProject(created.state, created.createdProject!);
  if (!project) {
    throw new Error('Unable to locate promoted project after creation.');
  }

  const promotedItem: WorkspaceInboxItem = {
    ...existing,
    revision: existing.revision + 1,
    status: 'promoted',
    promotedProjectId: project.projectId,
    promotedAt,
  };

  return {
    catalog: created.state,
    items: items.map((entry) =>
      entry.workspaceId === workspace.workspaceId && entry.signalId === existing.signalId
        ? promotedItem
        : entry,
    ),
    project,
    item: promotedItem,
  };
}

/**
 * Prepares a versioned ResearchBrief for a real promoted (workspaceId, projectId) project
 * by delegating to the canonical Ideas handoff contract (prepareResearchBrief).
 * Preserves editorialApproval, revision pinning, and sameScope validation without weakening Research gates.
 */
export function prepareProjectResearchBrief(input: ProjectResearchBriefInput): ResearchBrief {
  const premise = input.premise.trim() || input.project.brief.trim();
  const audience = input.audience.trim() || `${input.workspaceName} audience`;
  const angle = input.angle.trim() || input.project.title;
  const ideaId = input.project.sourceSignalId
    ? `signal-${input.project.sourceSignalId}`
    : `project-${input.project.projectId}`;

  const syntheticIdea: Idea = {
    workspaceId: input.project.workspaceId,
    projectId: input.project.projectId,
    revision: input.project.revision,
    sourceRefs: [
      ...(input.sourceRefs ?? (input.project.sourceNewsId ? [input.project.sourceNewsId] : [])),
    ],
    clusterIds: [],
    constraints: [
      ...(input.constraints ?? [
        'Session-only workspace handoff; verify sources independently in Research Lab.',
      ]),
    ],
    editorialApproval: input.editorialApproval,
    history: [],
    id: ideaId,
    title: input.project.title,
    description: premise,
    status: input.editorialApproval === 'approved' ? 'ready' : 'candidate',
    phase: input.editorialApproval === 'approved' ? 'approval' : 'development',
    cluster: input.workspaceName,
    priority: 'Medium',
    tags: input.project.sourceSignalId ? ['promoted-signal'] : ['project-brief'],
    image: 0,
    impact: 70,
    saved: true,
    audience,
    hook: angle,
    outcome: premise || input.project.title,
    duration: '8 min',
    shots: 0,
    sourceId: input.project.sourceNewsId,
    notes: input.project.brief,
  };

  return prepareResearchBrief(syntheticIdea);
}
