import {
  formatCalendarDay as kernelFormatCalendarDay,
  isCalendarDay as kernelIsCalendarDay,
  parseStrictUtcMs,
} from '../calendar/time.ts';
import { sameScope, type ProjectRef, type WorkspaceRef } from '../types/production.ts';

import { addDays, findTemplate } from './templates.ts';

export type { WorkspaceRef, ProjectRef };
export { sameScope };

export type ProjectStatus = 'Draft' | 'Active' | 'Paused' | 'Completed' | 'Cancelled';
export type MilestoneKind = 'Review' | 'Recording' | 'Deadline' | 'Publication target';
export const workspaceTones = ['teal', 'blue', 'amber', 'violet', 'green'] as const;
export type WorkspaceTone = (typeof workspaceTones)[number];
export type WorkspaceStatus = 'draft' | 'active' | 'paused' | 'disposable';
export type WorkspaceState = WorkspaceStatus | 'archived';

export const projectStatuses: readonly ProjectStatus[] = [
  'Draft',
  'Active',
  'Paused',
  'Completed',
  'Cancelled',
] as const;

export const workspaceTransitions: Record<WorkspaceStatus, readonly WorkspaceStatus[]> = {
  draft: ['active', 'disposable'],
  active: ['paused', 'disposable'],
  paused: ['active', 'disposable'],
  disposable: ['active'], // ترقية الاستكشافية إلى دائمة
} as const;

export const DEFAULT_DISPOSABLE_TTL_DAYS = 7;
export const WORKSPACE_TTL_MAX_DAYS = 90;
export const WORKSPACE_DAY_MS = 86_400_000;

export function effectiveWorkspaceState(workspace: Workspace): WorkspaceState {
  return workspace.archived ? 'archived' : (workspace.status ?? 'active');
}

function validTtlDays(days: number): boolean {
  return Number.isInteger(days) && days >= 1 && days <= WORKSPACE_TTL_MAX_DAYS;
}

function checkTtlDays(days: number): number {
  if (!validTtlDays(days)) {
    throw new Error(`TTL must be a whole number of days between 1 and ${WORKSPACE_TTL_MAX_DAYS}.`);
  }
  return days;
}

function requireWorkspaceTime(value: string | undefined): string {
  if (value === undefined || !Number.isFinite(parseStrictUtcMs(value))) {
    throw new Error('Provide a valid UTC activity timestamp.');
  }
  return value;
}

export function ttlDaysRemaining(workspace: Workspace, nowIso: string): number | null {
  if (effectiveWorkspaceState(workspace) !== 'disposable') return null;
  const days = workspace.ttlDays ?? DEFAULT_DISPOSABLE_TTL_DAYS;
  const lastActivity = parseStrictUtcMs(workspace.lastActivityAt ?? workspace.createdAt);
  const now = parseStrictUtcMs(nowIso);
  if (!validTtlDays(days) || !Number.isFinite(lastActivity) || !Number.isFinite(now)) return null;
  return Math.max(0, Math.ceil((lastActivity + days * WORKSPACE_DAY_MS - now) / WORKSPACE_DAY_MS));
}

export function expiredWorkspaces(state: CatalogState, nowIso: string): Workspace[] {
  requireWorkspaceTime(nowIso);
  return state.workspaces.filter((workspace) => ttlDaysRemaining(workspace, nowIso) === 0);
}

export const milestoneKinds: readonly MilestoneKind[] = [
  'Review',
  'Recording',
  'Deadline',
  'Publication target',
] as const;

export const transitions: Record<ProjectStatus, readonly ProjectStatus[]> = {
  Draft: ['Active', 'Cancelled'],
  Active: ['Paused', 'Completed', 'Cancelled'],
  Paused: ['Active', 'Cancelled'],
  Completed: ['Active'],
  Cancelled: ['Draft'],
} as const;

export interface MilestoneTarget {
  id: string;
  kind: MilestoneKind;
  /** Calendar day formatted as YYYY-MM-DD (UTC date, no timezone shift). */
  date: string;
  note: string;
}

export interface EpisodeOrigin {
  seriesId: string;
  seasonId: string;
  episodeId: string;
  /** Snapshot title captured at link time; live title is read from Series Studio when available. */
  capturedTitle?: string;
}

export interface EpisodeOption {
  workspaceId: string;
  seriesId: string;
  seasonId: string;
  episodeId: string;
  seriesTitle: string;
  seasonTitle: string;
  episodeTitle: string;
  order: number;
}

export interface Workspace extends WorkspaceRef {
  name: string;
  niche: string;
  tone: WorkspaceTone;
  archived: boolean;
  revision: number;
  templateId?: string;
  status?: WorkspaceStatus;
  createdAt?: string;
  lastActivityAt?: string;
  ttlDays?: number | null;
  archivedAt?: string | null;
  archivedBy?: 'user' | 'ttl';
}

export interface Project extends ProjectRef {
  title: string;
  brief: string;
  status: ProjectStatus;
  archived: boolean;
  revision: number;
  milestones: MilestoneTarget[];
  origin: EpisodeOrigin | null;
  sourceNewsId?: string;
  /** Stable inbox signal ID used to block duplicate promotions inside the same workspace. */
  sourceSignalId?: string;
  /** Stable Ideas Lab idea ID used to block duplicate promotions inside the same workspace. */
  sourceIdeaId?: string;
}

export interface NewsStory {
  id: string;
  sampleLabel: 'Sample story';
  category: string;
  date: string;
  title: string;
  summary: string;
  suggestedTitle: string;
  suggestedBrief: string;
}

export interface AgendaEntry {
  workspaceId: string;
  workspaceName: string;
  workspaceTone: WorkspaceTone;
  projectId: string;
  projectTitle: string;
  projectStatus: ProjectStatus;
  milestone: MilestoneTarget;
}

export interface CatalogState {
  workspaces: Workspace[];
  projects: Project[];
  nextId: number;
}

export type EpisodeLinkStatus =
  | { kind: 'standalone' }
  | { kind: 'unsupported'; message: string }
  | { kind: 'valid'; episode: EpisodeOption }
  | { kind: 'changed'; episode: EpisodeOption; message: string }
  | { kind: 'missing'; message: string };

export type Command =
  | {
      type: 'createWorkspace';
      name: string;
      niche: string;
      tone?: WorkspaceTone;
      workspaceId?: string;
      templateId?: string;
      today?: string;
      status?: WorkspaceStatus;
      ttlDays?: number;
      now?: string;
    }
  | {
      type: 'archiveWorkspace';
      workspaceId: string;
      expected: number;
      now?: string;
    }
  | {
      type: 'restoreWorkspace';
      workspaceId: string;
      expected: number;
      now?: string;
    }
  | {
      type: 'setWorkspaceStatus';
      workspaceId: string;
      expected: number;
      to: WorkspaceStatus;
      now: string;
    }
  | { type: 'setWorkspaceTtl'; workspaceId: string; expected: number; ttlDays: number | null }
  | { type: 'touchWorkspace'; workspaceId: string; now: string }
  | { type: 'sweepWorkspaceTtl'; now: string }
  | {
      type: 'createProject';
      workspaceId: string;
      title: string;
      brief: string;
      origin?: EpisodeOrigin | null;
      sourceNewsId?: string;
      sourceSignalId?: string;
      sourceIdeaId?: string;
      projectId?: string;
    }
  | {
      type: 'updateProject';
      ref: ProjectRef;
      expected: number;
      title: string;
      brief: string;
    }
  | {
      type: 'transitionProject';
      ref: ProjectRef;
      expected: number;
      to: ProjectStatus;
    }
  | {
      type: 'archiveProject';
      ref: ProjectRef;
      expected: number;
    }
  | {
      type: 'restoreProject';
      ref: ProjectRef;
      expected: number;
    }
  | {
      type: 'addMilestone';
      ref: ProjectRef;
      expected: number;
      kind: MilestoneKind;
      date: string;
      note: string;
    }
  | {
      type: 'removeMilestone';
      ref: ProjectRef;
      expected: number;
      milestoneId: string;
    };

export interface CommandResult {
  state: CatalogState;
  createdWorkspace?: WorkspaceRef;
  createdProject?: ProjectRef;
  autoArchived?: WorkspaceRef[];
}

function updateWorkspace(state: CatalogState, workspace: Workspace): CatalogState {
  return {
    ...state,
    workspaces: state.workspaces.map((item) =>
      item.workspaceId === workspace.workspaceId ? workspace : item,
    ),
  };
}

function archiveWorkspace(workspace: Workspace, by: 'user' | 'ttl', now: string | null): Workspace {
  return {
    ...workspace,
    archived: true,
    archivedBy: by,
    archivedAt: now,
    revision: workspace.revision + 1,
  };
}

export function projectKey(ref: ProjectRef): string {
  return JSON.stringify([ref.workspaceId, ref.projectId]);
}

export interface LatestLoader<K, T> {
  load(key: K, run: () => Promise<T>, onApply: (key: K, value: T) => void): Promise<boolean>;
  cancel(): void;
}

/**
 * Drops stale async completions when a user switches workspaces or projects before a slow request finishes.
 */
export function createLatestLoader<K, T>(): LatestLoader<K, T> {
  let sequence = 0;
  return {
    async load(key, run, onApply) {
      const token = ++sequence;
      const value = await run();
      if (token !== sequence) return false;
      onApply(key, value);
      return true;
    },
    cancel() {
      sequence += 1;
    },
  };
}

export function isCalendarDay(value: string): boolean {
  return kernelIsCalendarDay(value);
}

export function formatCalendarDay(date: string): { month: string; day: string; full: string } {
  return kernelFormatCalendarDay(date);
}

export function findWorkspace(state: CatalogState, workspaceId: string): Workspace | undefined {
  return state.workspaces.find((ws) => ws.workspaceId === workspaceId);
}

export function findProject(state: CatalogState, ref: ProjectRef): Project | undefined {
  return state.projects.find((project) => sameScope(project, ref));
}

export function canEdit(state: CatalogState, ref: ProjectRef): boolean {
  const workspace = findWorkspace(state, ref.workspaceId);
  if (!workspace || workspace.archived) return false;
  const project = findProject(state, ref);
  if (!project || project.archived) return false;
  return project.status === 'Draft' || project.status === 'Active';
}

export function sameEpisode(a: EpisodeOrigin | null, b: EpisodeOrigin | null): boolean {
  if (!a || !b) return false;
  return a.seriesId === b.seriesId && a.seasonId === b.seasonId && a.episodeId === b.episodeId;
}

/**
 * Returns any project in the workspace that reserves the given episode (including archived or cancelled projects).
 */
export function episodeProject(
  state: CatalogState,
  workspaceId: string,
  origin: Pick<EpisodeOrigin, 'seriesId' | 'episodeId'>,
): Project | undefined {
  return state.projects.find(
    (project) =>
      project.workspaceId === workspaceId &&
      project.origin !== null &&
      project.origin.seriesId === origin.seriesId &&
      project.origin.episodeId === origin.episodeId,
  );
}

export function episodeLinkHealth(
  project: Project,
  workspaceEpisodes: readonly EpisodeOption[] | null,
): EpisodeLinkStatus {
  if (!project.origin) return { kind: 'standalone' };
  if (workspaceEpisodes === null) {
    return {
      kind: 'unsupported',
      message:
        'Series Studio is not connected to this workspace yet. The saved episode reference is preserved without automatic changes.',
    };
  }
  const byEpisode = workspaceEpisodes.find((item) => item.episodeId === project.origin?.episodeId);
  if (!byEpisode) {
    return {
      kind: 'missing',
      message: `Episode reference "${project.origin.episodeId}" is no longer present in Series Studio. Review the link manually before continuing.`,
    };
  }
  if (
    byEpisode.seriesId !== project.origin.seriesId ||
    byEpisode.seasonId !== project.origin.seasonId
  ) {
    return {
      kind: 'changed',
      episode: byEpisode,
      message: `Episode "${byEpisode.episodeTitle}" now belongs to ${byEpisode.seriesTitle} · ${byEpisode.seasonTitle} instead of the linked reference (${project.origin.seriesId} / ${project.origin.seasonId}). Review manually; VAS does not relink automatically.`,
    };
  }
  return { kind: 'valid', episode: byEpisode };
}

export function transitionAction(
  from: ProjectStatus,
  to: ProjectStatus,
): {
  label: string;
  confirm?: { title: string; body: string; cta: string };
} {
  if (from === 'Draft' && to === 'Active') return { label: 'Start project' };
  if (from === 'Active' && to === 'Paused') return { label: 'Pause project' };
  if (from === 'Paused' && to === 'Active') return { label: 'Resume project' };
  if (from === 'Completed' && to === 'Active') return { label: 'Reopen project' };
  if (from === 'Cancelled' && to === 'Draft') return { label: 'Restore to draft' };
  if (to === 'Completed') {
    return {
      label: 'Mark completed',
      confirm: {
        title: 'Mark project completed?',
        body: 'This locks the brief, Script editor, and dates, and hides active calendar entries without deleting them. Completing a project is a manual status and does not verify Readiness approval or video publication.',
        cta: 'Mark completed',
      },
    };
  }
  return {
    label: 'Cancel project',
    confirm: {
      title: 'Cancel this project?',
      body: 'This locks the brief, Script editor, and dates, and hides its dates from the active calendar without deleting any recorded data. Any linked Series episode remains reserved. You can restore it to Draft later.',
      cta: 'Cancel project',
    },
  };
}

function slugify(value: string, fallback: string): string {
  const ascii = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  return ascii || fallback;
}

function sortMilestones(items: MilestoneTarget[]): MilestoneTarget[] {
  return [...items].sort(
    (a, b) =>
      a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id),
  );
}

function requireWorkspace(
  state: CatalogState,
  workspaceId: string,
  allowArchived = false,
): Workspace {
  const workspace = findWorkspace(state, workspaceId);
  if (!workspace) throw new Error(`Workspace "${workspaceId}" was not found.`);
  if (!allowArchived && workspace.archived) {
    throw new Error('This workspace is archived. Restore it from Archive before making changes.');
  }
  return workspace;
}

function requireProject(state: CatalogState, ref: ProjectRef, allowArchived = false): Project {
  requireWorkspace(state, ref.workspaceId, false);
  const project = findProject(state, ref);
  if (!project) {
    throw new Error('The project does not exist inside the specified workspace.');
  }
  if (!allowArchived && project.archived) {
    throw new Error('This project is archived. Restore it from Archive before making changes.');
  }
  return project;
}

function checkRevision(actual: number, expected: number, label: string): void {
  if (!Number.isInteger(expected) || actual !== expected) {
    throw new Error(
      `Stale ${label} revision (expected r${expected}, current is r${actual}). Reopen the form and retry.`,
    );
  }
}

export function applyCommand(
  state: CatalogState,
  command: Command,
  episodes: readonly EpisodeOption[] = [],
): CommandResult {
  switch (command.type) {
    case 'createWorkspace': {
      const template = command.templateId ? findTemplate(command.templateId) : undefined;
      if (command.templateId && !template) {
        throw new Error(`Unknown workspace template "${command.templateId}".`);
      }
      const name = command.name.trim();
      // القالب يوفّر المجال افتراضيًا إن تُرك الحقل فارغًا
      const niche = command.niche.trim() || template?.defaultNiche || '';
      if (!name) throw new Error('Enter a workspace name.');
      if (!niche) throw new Error('Enter a niche description for the workspace.');
      if (state.workspaces.some((ws) => ws.name.trim().toLowerCase() === name.toLowerCase())) {
        throw new Error(`A workspace named "${name}" already exists (check Archive if hidden).`);
      }
      let nextId = state.nextId + 1;
      const requestedId = command.workspaceId?.trim();
      const workspaceId = requestedId || `${slugify(name, 'workspace')}-${nextId}`;
      if (state.workspaces.some((ws) => ws.workspaceId === workspaceId)) {
        throw new Error(`Workspace ID "${workspaceId}" is already in use.`);
      }
      const tone =
        command.tone ??
        template?.defaultTone ??
        workspaceTones[state.workspaces.length % workspaceTones.length];
      const status = command.status ?? 'active';
      const now =
        command.now !== undefined || status === 'disposable'
          ? requireWorkspaceTime(command.now)
          : undefined;
      const ttlDays = checkTtlDays(command.ttlDays ?? DEFAULT_DISPOSABLE_TTL_DAYS);
      const workspace: Workspace = {
        workspaceId,
        name,
        niche,
        tone,
        archived: false,
        revision: 1,
        ...(template ? { templateId: template.templateId } : {}),
        ...(command.status ? { status } : {}),
        ...(now ? { createdAt: now, lastActivityAt: now } : {}),
        ...(status === 'disposable' ? { ttlDays } : {}),
      };
      // مشاريع البداية من القالب
      let projects = state.projects;
      let firstProject: ProjectRef | undefined;
      if (template && template.projects.length > 0) {
        const today = command.today?.trim();
        const needsDates = template.projects.some((p) => p.milestones?.length);
        if (needsDates && (!today || !isCalendarDay(today))) {
          throw new Error('Provide a valid start date (YYYY-MM-DD) for template milestones.');
        }
        for (const starter of template.projects) {
          nextId += 1;
          const projectId = `proj-${slugify(starter.title, 'project')}-${nextId}`;
          const project: Project = {
            workspaceId,
            projectId,
            title: starter.title,
            brief: starter.brief,
            status: 'Draft',
            archived: false,
            revision: 1,
            origin: null,
            milestones: (starter.milestones ?? []).map((m, i) => ({
              id: `ms-${nextId}-${i + 1}`,
              kind: m.kind,
              date: addDays(today!, m.offsetDays),
              note: m.note,
            })),
          };
          projects = [project, ...projects];
          firstProject ??= { workspaceId, projectId };
        }
      }
      return {
        state: { ...state, nextId, workspaces: [...state.workspaces, workspace], projects },
        createdWorkspace: { workspaceId },
        ...(firstProject ? { createdProject: firstProject } : {}),
      };
    }

    case 'setWorkspaceStatus': {
      const workspace = requireWorkspace(state, command.workspaceId);
      checkRevision(workspace.revision, command.expected, 'workspace');
      const from = workspace.status ?? 'active';
      if (!workspaceTransitions[from].includes(command.to)) {
        throw new Error(`Invalid workspace transition from ${from} to ${command.to}.`);
      }
      const now = requireWorkspaceTime(command.now);
      return {
        state: updateWorkspace(state, {
          ...workspace,
          status: command.to,
          ttlDays: command.to === 'disposable' ? DEFAULT_DISPOSABLE_TTL_DAYS : null,
          lastActivityAt: now,
          createdAt: workspace.createdAt ?? now,
          revision: workspace.revision + 1,
        }),
      };
    }

    case 'setWorkspaceTtl': {
      const workspace = requireWorkspace(state, command.workspaceId);
      checkRevision(workspace.revision, command.expected, 'workspace');
      if (workspace.status !== 'disposable') {
        throw new Error('TTL applies to disposable workspaces only.');
      }
      const ttlDays = checkTtlDays(command.ttlDays ?? DEFAULT_DISPOSABLE_TTL_DAYS);
      if (workspace.ttlDays === ttlDays) return { state };
      return {
        state: updateWorkspace(state, { ...workspace, ttlDays, revision: workspace.revision + 1 }),
      };
    }

    case 'touchWorkspace': {
      const workspace = findWorkspace(state, command.workspaceId);
      if (!workspace || effectiveWorkspaceState(workspace) !== 'disposable') return { state };
      const now = parseStrictUtcMs(command.now);
      const previous = parseStrictUtcMs(workspace.lastActivityAt ?? workspace.createdAt);
      if (
        !Number.isFinite(now) ||
        now <= previous ||
        ttlDaysRemaining(workspace, command.now) === 0
      ) {
        return { state };
      }
      return {
        state: updateWorkspace(state, {
          ...workspace,
          lastActivityAt: command.now,
          createdAt: workspace.createdAt ?? command.now,
        }),
      };
    }

    case 'sweepWorkspaceTtl': {
      const expired = expiredWorkspaces(state, command.now);
      if (!expired.length) return { state };
      const ids = new Set(expired.map((workspace) => workspace.workspaceId));
      return {
        state: {
          ...state,
          workspaces: state.workspaces.map((workspace) =>
            ids.has(workspace.workspaceId)
              ? archiveWorkspace(workspace, 'ttl', command.now)
              : workspace,
          ),
        },
        autoArchived: expired.map(({ workspaceId }) => ({ workspaceId })),
      };
    }

    case 'archiveWorkspace': {
      const workspace = requireWorkspace(state, command.workspaceId, true);
      checkRevision(workspace.revision, command.expected, 'workspace');
      if (workspace.archived) throw new Error('This workspace is already archived.');
      return {
        state: updateWorkspace(
          state,
          archiveWorkspace(
            workspace,
            'user',
            command.now === undefined ? null : requireWorkspaceTime(command.now),
          ),
        ),
      };
    }

    case 'restoreWorkspace': {
      const workspace = requireWorkspace(state, command.workspaceId, true);
      checkRevision(workspace.revision, command.expected, 'workspace');
      if (!workspace.archived) throw new Error('This workspace is already active.');
      const now =
        command.now !== undefined || workspace.status === 'disposable'
          ? requireWorkspaceTime(command.now)
          : undefined;
      return {
        state: updateWorkspace(state, {
          ...workspace,
          archived: false,
          archivedAt: null,
          archivedBy: undefined,
          lastActivityAt: now ?? workspace.lastActivityAt,
          revision: workspace.revision + 1,
        }),
      };
    }

    case 'createProject': {
      const workspace = requireWorkspace(state, command.workspaceId, false);
      const title = command.title.trim();
      const brief = command.brief.trim();
      if (!title) throw new Error('Enter a project title.');
      let origin: EpisodeOrigin | null = null;
      if (command.origin) {
        const requested = command.origin;
        const match = episodes.find(
          (ep) =>
            ep.workspaceId === workspace.workspaceId &&
            ep.seriesId === requested.seriesId &&
            ep.seasonId === requested.seasonId &&
            ep.episodeId === requested.episodeId,
        );
        if (!match) {
          throw new Error(
            'The selected episode does not exist in this workspace, series, and season.',
          );
        }
        const existing = episodeProject(state, workspace.workspaceId, {
          seriesId: match.seriesId,
          episodeId: match.episodeId,
        });
        if (existing) {
          throw new Error(
            `This episode is already linked to "${existing.title}"${existing.archived ? ' (archived)' : ''}. Each episode supports one project in this session.`,
          );
        }
        origin = {
          seriesId: match.seriesId,
          seasonId: match.seasonId,
          episodeId: match.episodeId,
          capturedTitle: match.episodeTitle,
        };
      }
      const signalId = command.sourceSignalId?.trim();
      if (signalId) {
        const existingSignalProject = state.projects.find(
          (project) =>
            project.workspaceId === workspace.workspaceId && project.sourceSignalId === signalId,
        );
        if (existingSignalProject) {
          throw new Error(
            `Signal "${signalId}" was already promoted to "${existingSignalProject.title}"${existingSignalProject.archived ? ' (archived)' : ''}. Repeated promotion is blocked.`,
          );
        }
      }
      const ideaId = command.sourceIdeaId?.trim();
      if (ideaId) {
        const existingIdeaProject = state.projects.find(
          (project) =>
            project.workspaceId === workspace.workspaceId && project.sourceIdeaId === ideaId,
        );
        if (existingIdeaProject) {
          throw new Error(
            `Idea "${ideaId}" was already promoted to "${existingIdeaProject.title}"${existingIdeaProject.archived ? ' (archived)' : ''}. Repeated promotion is blocked.`,
          );
        }
      }
      const nextId = state.nextId + 1;
      const requestedProjectId = command.projectId?.trim();
      const projectId = requestedProjectId || `proj-${slugify(title, 'project')}-${nextId}`;
      if (findProject(state, { workspaceId: workspace.workspaceId, projectId })) {
        throw new Error(
          `Project ID "${projectId}" already exists inside workspace "${workspace.name}".`,
        );
      }
      const project: Project = {
        workspaceId: workspace.workspaceId,
        projectId,
        title,
        brief,
        status: 'Draft',
        archived: false,
        revision: 1,
        milestones: [],
        origin,
        ...(command.sourceNewsId ? { sourceNewsId: command.sourceNewsId } : {}),
        ...(signalId ? { sourceSignalId: signalId } : {}),
        ...(ideaId ? { sourceIdeaId: ideaId } : {}),
      };
      return {
        state: {
          ...state,
          nextId,
          projects: [project, ...state.projects],
        },
        createdProject: { workspaceId: workspace.workspaceId, projectId },
      };
    }

    case 'updateProject': {
      const project = requireProject(state, command.ref, false);
      checkRevision(project.revision, command.expected, 'project');
      if (!canEdit(state, command.ref)) {
        throw new Error(
          `Cannot edit project details while status is ${project.status}. Only Draft and Active projects can be edited.`,
        );
      }
      const title = command.title.trim();
      const brief = command.brief.trim();
      if (!title) throw new Error('Enter a project title.');
      return {
        state: {
          ...state,
          projects: state.projects.map((item) =>
            sameScope(item, command.ref)
              ? { ...item, title, brief, revision: item.revision + 1 }
              : item,
          ),
        },
      };
    }

    case 'transitionProject': {
      const project = requireProject(state, command.ref, false);
      checkRevision(project.revision, command.expected, 'project');
      if (!transitions[project.status].includes(command.to)) {
        throw new Error(`Invalid lifecycle transition from ${project.status} to ${command.to}.`);
      }
      return {
        state: {
          ...state,
          projects: state.projects.map((item) =>
            sameScope(item, command.ref)
              ? { ...item, status: command.to, revision: item.revision + 1 }
              : item,
          ),
        },
      };
    }

    case 'archiveProject': {
      const project = requireProject(state, command.ref, true);
      checkRevision(project.revision, command.expected, 'project');
      if (project.archived) throw new Error('This project is already archived.');
      return {
        state: {
          ...state,
          projects: state.projects.map((item) =>
            sameScope(item, command.ref)
              ? { ...item, archived: true, revision: item.revision + 1 }
              : item,
          ),
        },
      };
    }

    case 'restoreProject': {
      const project = requireProject(state, command.ref, true);
      checkRevision(project.revision, command.expected, 'project');
      if (!project.archived) throw new Error('This project is already active.');
      return {
        state: {
          ...state,
          projects: state.projects.map((item) =>
            sameScope(item, command.ref)
              ? { ...item, archived: false, revision: item.revision + 1 }
              : item,
          ),
        },
      };
    }

    case 'addMilestone': {
      const project = requireProject(state, command.ref, false);
      checkRevision(project.revision, command.expected, 'project');
      if (!canEdit(state, command.ref)) {
        throw new Error(
          `Cannot add dates while status is ${project.status}. Only Draft and Active projects can change dates.`,
        );
      }
      if (!milestoneKinds.includes(command.kind)) {
        throw new Error('Choose a supported date type.');
      }
      const date = command.date.trim();
      if (!isCalendarDay(date)) {
        throw new Error('Enter a valid calendar date in YYYY-MM-DD format.');
      }
      const note = command.note.trim();
      const nextId = state.nextId + 1;
      const milestone: MilestoneTarget = {
        id: `ms-${nextId}`,
        kind: command.kind,
        date,
        note,
      };
      return {
        state: {
          ...state,
          nextId,
          projects: state.projects.map((item) =>
            sameScope(item, command.ref)
              ? {
                  ...item,
                  milestones: sortMilestones([...item.milestones, milestone]),
                  revision: item.revision + 1,
                }
              : item,
          ),
        },
      };
    }

    case 'removeMilestone': {
      const project = requireProject(state, command.ref, false);
      checkRevision(project.revision, command.expected, 'project');
      if (!canEdit(state, command.ref)) {
        throw new Error(
          `Cannot remove dates while status is ${project.status}. Only Draft and Active projects can change dates.`,
        );
      }
      if (!project.milestones.some((ms) => ms.id === command.milestoneId)) {
        throw new Error('The selected date was not found on this project.');
      }
      return {
        state: {
          ...state,
          projects: state.projects.map((item) =>
            sameScope(item, command.ref)
              ? {
                  ...item,
                  milestones: item.milestones.filter((ms) => ms.id !== command.milestoneId),
                  revision: item.revision + 1,
                }
              : item,
          ),
        },
      };
    }
  }
}

export function calendarAgenda(state: CatalogState, workspaceId?: string): AgendaEntry[] {
  const activeWorkspaces = new Map(
    state.workspaces
      .filter((ws) => !ws.archived && (!workspaceId || ws.workspaceId === workspaceId))
      .map((ws) => [ws.workspaceId, ws]),
  );
  const entries: AgendaEntry[] = [];
  for (const project of state.projects) {
    if (project.archived) continue;
    if (project.status === 'Completed' || project.status === 'Cancelled') continue;
    const workspace = activeWorkspaces.get(project.workspaceId);
    if (!workspace) continue;
    for (const milestone of project.milestones) {
      entries.push({
        workspaceId: workspace.workspaceId,
        workspaceName: workspace.name,
        workspaceTone: workspace.tone,
        projectId: project.projectId,
        projectTitle: project.title,
        projectStatus: project.status,
        milestone,
      });
    }
  }
  return entries.sort(
    (a, b) =>
      a.milestone.date.localeCompare(b.milestone.date) ||
      a.workspaceName.localeCompare(b.workspaceName) ||
      a.projectTitle.localeCompare(b.projectTitle) ||
      a.milestone.id.localeCompare(b.milestone.id),
  );
}

export const sampleStories: readonly NewsStory[] = [
  {
    id: 'news-baghdad-maps',
    sampleLabel: 'Sample story',
    category: 'Urban History · Sample',
    date: '2026-05-02',
    title: 'Digitized 19th-century Tigris river maps show how Baghdad shifted around flood canals',
    summary:
      'An archival cartography release compares three historical surveys of Baghdad bridges, market quarters, and seasonal bends in the Tigris.',
    suggestedTitle: 'بغداد عبر الخرائط — كيف غيّر دجلة شكل المدينة',
    suggestedBrief:
      'Visual essay comparing archival maps of Baghdad with modern districts to explain how bridges and flood canals shaped urban growth.',
  },
  {
    id: 'news-ct-protocols',
    sampleLabel: 'Sample story',
    category: 'Clinical Education · Sample',
    date: '2026-05-04',
    title:
      'Updated resident checklists emphasize structured lung-window review before vascular cuts',
    summary:
      'A clinical teaching note summarizes common first-year chest CT scan reading errors and recommends a repeatable four-zone sequence.',
    suggestedTitle: 'Structured Chest CT Review Sequence for Residents',
    suggestedBrief:
      'Short teaching video walking through a four-zone chest CT checklist and highlighting two frequent windowing pitfalls.',
  },
  {
    id: 'news-agent-handoffs',
    sampleLabel: 'Sample story',
    category: 'AI Production · Sample',
    date: '2026-05-06',
    title: 'Editorial teams report lower revision churn when automated summaries stay read-only',
    summary:
      'Production retrospectives highlight that keeping human sign-off separate from draft suggestions prevents silent drift across episodes.',
    suggestedTitle: 'Why Read-Only AI Drafts Cut Editorial Rework',
    suggestedBrief:
      'Explainer breaking down concrete review checkpoints that separate draft proposals from canonical creative decisions.',
  },
] as const;

export function seedCatalog(): CatalogState {
  return {
    nextId: 100,
    workspaces: [
      {
        workspaceId: 'vas-workspace',
        name: 'VAS Creative Workspace',
        niche: 'AI Systems & Documentary',
        tone: 'teal',
        archived: false,
        revision: 1,
      },
      {
        workspaceId: 'medical-media',
        name: 'Medical Media',
        niche: 'Clinical Education',
        tone: 'green',
        archived: false,
        revision: 1,
      },
      {
        workspaceId: 'history-atlas',
        name: 'History',
        niche: 'Urban & Cartographic History',
        tone: 'amber',
        archived: false,
        revision: 1,
      },
    ],
    projects: [
      {
        workspaceId: 'vas-workspace',
        projectId: 'vsa-ep1-production',
        title: 'Foundations of VSA — Episode Production',
        brief:
          'Introduce bounded delegation boundaries with concrete before/after studio workflows and verified claim references.',
        status: 'Active',
        archived: false,
        revision: 1,
        milestones: [
          {
            id: 'ms-1',
            kind: 'Review',
            date: '2026-05-07',
            note: 'Editorial structure check before voice recording',
          },
          {
            id: 'ms-2',
            kind: 'Publication target',
            date: '2026-05-14',
            note: 'Target season opener window (manual publish via Channels)',
          },
        ],
        origin: {
          seriesId: 'vsa',
          seasonId: 'vsa-season1',
          episodeId: 'vsa-s1-e01',
          capturedTitle: 'Foundations of VSA',
        },
      },
      {
        workspaceId: 'vas-workspace',
        projectId: 'valley-standalone',
        title: 'Restoring the Valley — Standalone Essay',
        brief:
          'Standalone documentary essay examining watershed restoration field logs without binding to a multi-episode series.',
        status: 'Draft',
        archived: false,
        revision: 1,
        milestones: [
          {
            id: 'ms-3',
            kind: 'Recording',
            date: '2026-05-11',
            note: 'Opening narration test pass',
          },
        ],
        origin: null,
      },
      {
        workspaceId: 'medical-media',
        projectId: 'ct-windowing-guide',
        title: 'Chest CT Windowing Walkthrough',
        brief:
          'Practical bedside guide contrasting lung, mediastinal, and bone window presets for clinical trainees.',
        status: 'Active',
        archived: false,
        revision: 1,
        milestones: [
          {
            id: 'ms-4',
            kind: 'Deadline',
            date: '2026-05-09',
            note: 'Deliver annotated slide frames for peer check',
          },
        ],
        origin: null,
      },
      {
        workspaceId: 'medical-media',
        projectId: 'ecg-rhythm-primer',
        title: 'Rapid ECG Rhythm Primer',
        brief:
          'Paused introductory review awaiting updated clinical illustrations from the teaching unit.',
        status: 'Paused',
        archived: false,
        revision: 1,
        milestones: [
          {
            id: 'ms-5',
            kind: 'Review',
            date: '2026-05-18',
            note: 'Revisit once updated tracings arrive',
          },
        ],
        origin: null,
      },
      {
        workspaceId: 'history-atlas',
        projectId: 'medieval-trade-maps',
        title: 'Trade Routes on Medieval Maps',
        brief:
          'Trace caravan and river junctions across historical atlases to show how trade corridors persisted across centuries.',
        status: 'Draft',
        archived: false,
        revision: 1,
        milestones: [
          {
            id: 'ms-6',
            kind: 'Recording',
            date: '2026-05-16',
            note: 'Record map narration draft',
          },
        ],
        origin: null,
      },
    ],
  };
}
