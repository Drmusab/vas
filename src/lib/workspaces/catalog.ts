import { sameScope, type ProjectRef, type WorkspaceRef } from '../types/production.ts';

export type { WorkspaceRef, ProjectRef };
export { sameScope };

export type ProjectStatus = 'Draft' | 'Active' | 'Paused' | 'Completed' | 'Cancelled';
export type MilestoneKind = 'Review' | 'Recording' | 'Deadline' | 'Publication target';
export type WorkspaceTone = 'teal' | 'blue' | 'amber' | 'violet';

export const projectStatuses: readonly ProjectStatus[] = [
  'Draft',
  'Active',
  'Paused',
  'Completed',
  'Cancelled',
] as const;

export const milestoneKinds: readonly MilestoneKind[] = [
  'Review',
  'Recording',
  'Deadline',
  'Publication target',
] as const;

export const workspaceTones: readonly WorkspaceTone[] = [
  'teal',
  'blue',
  'amber',
  'violet',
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
    }
  | {
      type: 'archiveWorkspace';
      workspaceId: string;
      expected: number;
    }
  | {
      type: 'restoreWorkspace';
      workspaceId: string;
      expected: number;
    }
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
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

const UTC_MONTHS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

export function formatCalendarDay(date: string): { month: string; day: string; full: string } {
  if (!isCalendarDay(date)) return { month: '---', day: '--', full: date };
  const [year, month, day] = date.trim().split('-').map(Number);
  const label = UTC_MONTHS[month - 1] ?? '---';
  return {
    month: label,
    day: String(day).padStart(2, '0'),
    full: `${label} ${String(day).padStart(2, '0')}, ${year}`,
  };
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
      const name = command.name.trim();
      const niche = command.niche.trim();
      if (!name) throw new Error('Enter a workspace name.');
      if (!niche) throw new Error('Enter a niche description for the workspace.');
      if (state.workspaces.some((ws) => ws.name.trim().toLowerCase() === name.toLowerCase())) {
        throw new Error(`A workspace named "${name}" already exists (check Archive if hidden).`);
      }
      const nextId = state.nextId + 1;
      const requestedId = command.workspaceId?.trim();
      const workspaceId = requestedId || `${slugify(name, 'workspace')}-${nextId}`;
      if (state.workspaces.some((ws) => ws.workspaceId === workspaceId)) {
        throw new Error(`Workspace ID "${workspaceId}" is already in use.`);
      }
      const tone = command.tone ?? workspaceTones[state.workspaces.length % workspaceTones.length];
      const workspace: Workspace = {
        workspaceId,
        name,
        niche,
        tone,
        archived: false,
        revision: 1,
      };
      return {
        state: {
          ...state,
          nextId,
          workspaces: [...state.workspaces, workspace],
        },
        createdWorkspace: { workspaceId },
      };
    }

    case 'archiveWorkspace': {
      const workspace = requireWorkspace(state, command.workspaceId, true);
      checkRevision(workspace.revision, command.expected, 'workspace');
      if (workspace.archived) throw new Error('This workspace is already archived.');
      return {
        state: {
          ...state,
          workspaces: state.workspaces.map((ws) =>
            ws.workspaceId === workspace.workspaceId
              ? { ...ws, archived: true, revision: ws.revision + 1 }
              : ws,
          ),
        },
      };
    }

    case 'restoreWorkspace': {
      const workspace = requireWorkspace(state, command.workspaceId, true);
      checkRevision(workspace.revision, command.expected, 'workspace');
      if (!workspace.archived) throw new Error('This workspace is already active.');
      return {
        state: {
          ...state,
          workspaces: state.workspaces.map((ws) =>
            ws.workspaceId === workspace.workspaceId
              ? { ...ws, archived: false, revision: ws.revision + 1 }
              : ws,
          ),
        },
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
        tone: 'blue',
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
