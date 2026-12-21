import {
  clone,
  types as scriptBlockTypes,
  type Draft,
  type Snapshot,
  type Source,
} from '../script/models.ts';
import {
  applyCommand,
  episodeProject,
  findProject,
  findWorkspace,
  isCalendarDay,
  milestoneKinds,
  projectStatuses,
  workspaceTones,
  type CatalogState,
  type EpisodeOption,
  type EpisodeOrigin,
  type MilestoneKind,
  type MilestoneTarget,
  type Project,
  type ProjectStatus,
  type Workspace,
  type WorkspaceTone,
} from './catalog.ts';
import { isSeriesWorkspaceId } from '../series/context.ts';

export interface ProjectBundleScriptSnapshot {
  draft: Draft;
  history: Snapshot[];
  sources: Source[];
}

export interface ProjectBundleV1 {
  schemaVersion: 1;
  kind: 'vas-project-bundle';
  exportedAt: string;
  workspace: {
    workspaceId: string;
    name: string;
    niche: string;
    tone: WorkspaceTone;
  };
  project: {
    projectId: string;
    title: string;
    brief: string;
    status: ProjectStatus;
    revision: number;
    milestones: MilestoneTarget[];
    origin: EpisodeOrigin | null;
    sourceNewsId?: string;
    sourceSignalId?: string;
    sourceIdeaId?: string;
  };
  script: ProjectBundleScriptSnapshot | null;
}

export type ParseProjectBundleResult =
  { ok: true; bundle: ProjectBundleV1 } | { ok: false; errors: string[] };

export type BundleConflictKind =
  'project-id' | 'project-title' | 'episode-origin' | 'source-signal' | 'source-idea';

export interface BundleImportConflict {
  readonly kind: BundleConflictKind;
  readonly blocking: boolean;
  readonly message: string;
}

export type BundleConflictResolution = 'import' | 'rename-as-new' | 'skip';

export interface BundleImportPreview {
  readonly targetWorkspace: Workspace;
  readonly conflicts: BundleImportConflict[];
  readonly hasBlockingConflict: boolean;
  readonly suggestedTitle: string;
  readonly allowedResolutions: readonly BundleConflictResolution[];
  readonly willDropOriginOnRename: boolean;
  readonly willDropSignalOnRename: boolean;
  readonly willDropIdeaOnRename: boolean;
}

export interface ApplyBundleImportOptions {
  targetWorkspaceId: string;
  resolution: BundleConflictResolution;
  newTitle?: string;
}

export interface ApplyBundleImportResult {
  catalog: CatalogState;
  importedProject: Project | null;
  importedScript: ProjectBundleScriptSnapshot | null;
  skipped: boolean;
  droppedOrigin: boolean;
  droppedSignal: boolean;
  droppedIdea: boolean;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidScriptDraft(value: unknown, errors: string[]): value is Draft {
  if (!isPlainObject(value)) {
    errors.push('script.draft must be an object.');
    return false;
  }
  if (!isNonEmptyString(value.id)) errors.push('script.draft.id must be a non-empty string.');
  if (!isNonEmptyString(value.documentId)) {
    errors.push('script.draft.documentId must be a non-empty string.');
  }
  if (!isNonEmptyString(value.title)) errors.push('script.draft.title must be a non-empty string.');
  if (!isNonEmptyString(value.label)) errors.push('script.draft.label must be a non-empty string.');
  if (
    typeof value.revision !== 'number' ||
    !Number.isInteger(value.revision) ||
    value.revision < 1
  ) {
    errors.push('script.draft.revision must be a positive integer.');
  }
  if (typeof value.number !== 'number' || !Number.isInteger(value.number) || value.number < 1) {
    errors.push('script.draft.number must be a positive integer.');
  }
  if (!isPlainObject(value.context)) {
    errors.push('script.draft.context must be an object.');
  }
  if (!Array.isArray(value.sections) || value.sections.length === 0) {
    errors.push('script.draft.sections must be a non-empty array.');
  } else {
    for (let sIdx = 0; sIdx < value.sections.length; sIdx++) {
      const section = value.sections[sIdx];
      if (
        !isPlainObject(section) ||
        !isNonEmptyString(section.id) ||
        !isNonEmptyString(section.title)
      ) {
        errors.push(`script.draft.sections[${sIdx}] must define non-empty id and title.`);
        continue;
      }
      if (!Array.isArray(section.blocks)) {
        errors.push(`script.draft.sections[${sIdx}].blocks must be an array.`);
        continue;
      }
      for (let bIdx = 0; bIdx < section.blocks.length; bIdx++) {
        const block = section.blocks[bIdx];
        if (
          !isPlainObject(block) ||
          !isNonEmptyString(block.id) ||
          typeof block.text !== 'string' ||
          typeof block.type !== 'string' ||
          !(scriptBlockTypes as readonly string[]).includes(block.type)
        ) {
          errors.push(`script.draft.sections[${sIdx}].blocks[${bIdx}] has an invalid block shape.`);
        }
      }
    }
  }
  if (!Array.isArray(value.terms)) errors.push('script.draft.terms must be an array.');
  if (!Array.isArray(value.proposals)) errors.push('script.draft.proposals must be an array.');
  if (!Array.isArray(value.events)) errors.push('script.draft.events must be an array.');
  if (!Array.isArray(value.comments)) errors.push('script.draft.comments must be an array.');
  return errors.length === 0;
}

/**
 * Exports a single project (and optional script draft + revision history) as a schemaVersion 1 JSON bundle.
 */
export function exportProjectBundle(
  workspace: Workspace,
  project: Project,
  script: ProjectBundleScriptSnapshot | null,
  exportedAt = new Date().toISOString(),
): ProjectBundleV1 {
  return {
    schemaVersion: 1,
    kind: 'vas-project-bundle',
    exportedAt,
    workspace: {
      workspaceId: workspace.workspaceId,
      name: workspace.name,
      niche: workspace.niche,
      tone: workspace.tone,
    },
    project: {
      projectId: project.projectId,
      title: project.title,
      brief: project.brief,
      status: project.status,
      revision: project.revision,
      milestones: project.milestones.map((ms) => ({ ...ms })),
      origin: project.origin ? { ...project.origin } : null,
      ...(project.sourceNewsId ? { sourceNewsId: project.sourceNewsId } : {}),
      ...(project.sourceSignalId ? { sourceSignalId: project.sourceSignalId } : {}),
      ...(project.sourceIdeaId ? { sourceIdeaId: project.sourceIdeaId } : {}),
    },
    script: script
      ? {
          draft: clone(script.draft),
          history: clone(script.history),
          sources: clone(script.sources),
        }
      : null,
  };
}

/**
 * Strictly validates an untrusted JSON string or parsed object against ProjectBundleV1 (schemaVersion: 1).
 */
export function parseProjectBundle(raw: string | unknown): ParseProjectBundleResult {
  let value: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) {
      return {
        ok: false,
        errors: ['Paste or select a Project Bundle JSON file before validating.'],
      };
    }
    try {
      value = JSON.parse(trimmed);
    } catch {
      return { ok: false, errors: ['Invalid JSON syntax. Unable to parse project bundle.'] };
    }
  }

  if (!isPlainObject(value)) {
    return { ok: false, errors: ['Project bundle root must be a JSON object.'] };
  }

  const errors: string[] = [];

  if (value.schemaVersion !== 1) {
    errors.push(
      `Unsupported schemaVersion (${String(value.schemaVersion ?? 'missing')}). Expected schemaVersion: 1.`,
    );
  }
  if (value.kind !== 'vas-project-bundle') {
    errors.push('Invalid bundle kind. Expected "vas-project-bundle".');
  }
  if (!isNonEmptyString(value.exportedAt)) {
    errors.push('exportedAt must be a non-empty timestamp string.');
  }

  const ws = value.workspace;
  if (!isPlainObject(ws)) {
    errors.push('workspace metadata object is required.');
  } else {
    if (!isNonEmptyString(ws.workspaceId)) errors.push('workspace.workspaceId is required.');
    if (!isNonEmptyString(ws.name)) errors.push('workspace.name is required.');
    if (typeof ws.niche !== 'string') errors.push('workspace.niche must be a string.');
    if (typeof ws.tone !== 'string' || !(workspaceTones as readonly string[]).includes(ws.tone)) {
      errors.push(`workspace.tone must be one of: ${workspaceTones.join(', ')}.`);
    }
  }

  const proj = value.project;
  const validatedMilestones: MilestoneTarget[] = [];
  let validatedOrigin: EpisodeOrigin | null = null;
  if (!isPlainObject(proj)) {
    errors.push('project object is required.');
  } else {
    if (!isNonEmptyString(proj.projectId)) errors.push('project.projectId is required.');
    if (!isNonEmptyString(proj.title)) errors.push('project.title is required.');
    if (typeof proj.brief !== 'string') errors.push('project.brief must be a string.');
    if (
      typeof proj.status !== 'string' ||
      !(projectStatuses as readonly string[]).includes(proj.status)
    ) {
      errors.push(`project.status must be one of: ${projectStatuses.join(', ')}.`);
    }
    if (
      typeof proj.revision !== 'number' ||
      !Number.isInteger(proj.revision) ||
      proj.revision < 1
    ) {
      errors.push('project.revision must be a positive integer.');
    }
    if (!Array.isArray(proj.milestones)) {
      errors.push('project.milestones must be an array.');
    } else {
      for (let i = 0; i < proj.milestones.length; i++) {
        const ms = proj.milestones[i];
        if (!isPlainObject(ms)) {
          errors.push(`project.milestones[${i}] must be an object.`);
          continue;
        }
        if (!isNonEmptyString(ms.id)) errors.push(`project.milestones[${i}].id is required.`);
        if (
          typeof ms.kind !== 'string' ||
          !(milestoneKinds as readonly string[]).includes(ms.kind)
        ) {
          errors.push(`project.milestones[${i}].kind is invalid.`);
        }
        if (typeof ms.date !== 'string' || !isCalendarDay(ms.date)) {
          errors.push(`project.milestones[${i}].date must be a valid YYYY-MM-DD calendar day.`);
        }
        if (typeof ms.note !== 'string') {
          errors.push(`project.milestones[${i}].note must be a string.`);
        }
        if (
          isNonEmptyString(ms.id) &&
          typeof ms.kind === 'string' &&
          (milestoneKinds as readonly string[]).includes(ms.kind) &&
          typeof ms.date === 'string' &&
          isCalendarDay(ms.date) &&
          typeof ms.note === 'string'
        ) {
          validatedMilestones.push({
            id: ms.id.trim(),
            kind: ms.kind as MilestoneKind,
            date: ms.date,
            note: ms.note,
          });
        }
      }
    }

    if (proj.origin !== null && proj.origin !== undefined) {
      if (
        !isPlainObject(proj.origin) ||
        !isNonEmptyString(proj.origin.seriesId) ||
        !isNonEmptyString(proj.origin.seasonId) ||
        !isNonEmptyString(proj.origin.episodeId)
      ) {
        errors.push('project.origin must be null or include seriesId, seasonId, and episodeId.');
      } else {
        validatedOrigin = {
          seriesId: proj.origin.seriesId.trim(),
          seasonId: proj.origin.seasonId.trim(),
          episodeId: proj.origin.episodeId.trim(),
          ...(isNonEmptyString(proj.origin.capturedTitle)
            ? { capturedTitle: proj.origin.capturedTitle.trim() }
            : {}),
        };
      }
    }

    if (proj.sourceNewsId !== undefined && typeof proj.sourceNewsId !== 'string') {
      errors.push('project.sourceNewsId must be a string when present.');
    }
    if (proj.sourceSignalId !== undefined && typeof proj.sourceSignalId !== 'string') {
      errors.push('project.sourceSignalId must be a string when present.');
    }
    if (proj.sourceIdeaId !== undefined && typeof proj.sourceIdeaId !== 'string') {
      errors.push('project.sourceIdeaId must be a string when present.');
    }
  }

  let validatedScript: ProjectBundleScriptSnapshot | null = null;
  if (value.script !== null && value.script !== undefined) {
    if (!isPlainObject(value.script)) {
      errors.push('script must be null or an object containing draft, history, and sources.');
    } else {
      const scriptErrors: string[] = [];
      isValidScriptDraft(value.script.draft, scriptErrors);
      if (!Array.isArray(value.script.history)) {
        scriptErrors.push('script.history must be an array.');
      }
      if (!Array.isArray(value.script.sources)) {
        scriptErrors.push('script.sources must be an array.');
      }
      if (scriptErrors.length) {
        errors.push(...scriptErrors);
      } else {
        validatedScript = {
          draft: clone(value.script.draft as Draft),
          history: clone(value.script.history as Snapshot[]),
          sources: clone(value.script.sources as Source[]),
        };
      }
    }
  }

  if (errors.length) {
    return { ok: false, errors };
  }

  const wsObj = ws as Record<string, unknown>;
  const projObj = proj as Record<string, unknown>;

  return {
    ok: true,
    bundle: {
      schemaVersion: 1,
      kind: 'vas-project-bundle',
      exportedAt: (value.exportedAt as string).trim(),
      workspace: {
        workspaceId: (wsObj.workspaceId as string).trim(),
        name: (wsObj.name as string).trim(),
        niche: (wsObj.niche as string).trim(),
        tone: wsObj.tone as WorkspaceTone,
      },
      project: {
        projectId: (projObj.projectId as string).trim(),
        title: (projObj.title as string).trim(),
        brief: projObj.brief as string,
        status: projObj.status as ProjectStatus,
        revision: projObj.revision as number,
        milestones: validatedMilestones,
        origin: validatedOrigin,
        ...(isNonEmptyString(projObj.sourceNewsId)
          ? { sourceNewsId: projObj.sourceNewsId.trim() }
          : {}),
        ...(isNonEmptyString(projObj.sourceSignalId)
          ? { sourceSignalId: projObj.sourceSignalId.trim() }
          : {}),
        ...(isNonEmptyString(projObj.sourceIdeaId)
          ? { sourceIdeaId: projObj.sourceIdeaId.trim() }
          : {}),
      },
      script: validatedScript,
    },
  };
}

function nextCopyTitle(catalog: CatalogState, workspaceId: string, baseTitle: string): string {
  const existing = new Set(
    catalog.projects
      .filter((proj) => proj.workspaceId === workspaceId)
      .map((proj) => proj.title.trim().toLowerCase()),
  );
  const candidate = `${baseTitle.trim()} (Imported Copy)`;
  if (!existing.has(candidate.toLowerCase())) return candidate;
  let index = 2;
  while (existing.has(`${baseTitle.trim()} (Imported Copy ${index})`.toLowerCase())) {
    index += 1;
  }
  return `${baseTitle.trim()} (Imported Copy ${index})`;
}

/**
 * Inspects a validated bundle against a destination workspace without mutating state.
 * Surfaces all ID, title, episode-origin, and source-signal conflicts explicitly — never allowing silent overwrite.
 */
export function inspectBundleImport(
  catalog: CatalogState,
  bundle: ProjectBundleV1,
  targetWorkspaceId: string,
  episodes: readonly EpisodeOption[] | null = null,
): BundleImportPreview {
  const targetWorkspace = findWorkspace(catalog, targetWorkspaceId);
  if (!targetWorkspace) {
    throw new Error(`Destination workspace "${targetWorkspaceId}" was not found.`);
  }
  if (targetWorkspace.archived) {
    throw new Error(
      `Workspace "${targetWorkspace.name}" is archived. Restore it from Archive before importing bundles.`,
    );
  }

  const conflicts: BundleImportConflict[] = [];
  let willDropOriginOnRename = false;
  let willDropSignalOnRename = false;
  let willDropIdeaOnRename = false;

  const sameId = findProject(catalog, {
    workspaceId: targetWorkspace.workspaceId,
    projectId: bundle.project.projectId,
  });
  if (sameId) {
    conflicts.push({
      kind: 'project-id',
      blocking: true,
      message: `Project ID "${bundle.project.projectId}" already exists in "${targetWorkspace.name}" (${sameId.archived ? 'archived' : sameId.status}). Silent overwrite is blocked; choose Skip or Rename as new.`,
    });
  }

  const sameTitle = catalog.projects.find(
    (proj) =>
      proj.workspaceId === targetWorkspace.workspaceId &&
      proj.title.trim().toLowerCase() === bundle.project.title.trim().toLowerCase(),
  );
  if (sameTitle) {
    conflicts.push({
      kind: 'project-title',
      blocking: false,
      message: `A project titled "${sameTitle.title}" already exists in "${targetWorkspace.name}".`,
    });
  }

  if (bundle.project.origin) {
    if (!isSeriesWorkspaceId(targetWorkspace.workspaceId)) {
      willDropOriginOnRename = true;
      conflicts.push({
        kind: 'episode-origin',
        blocking: true,
        message: `Workspace "${targetWorkspace.name}" does not support Series Studio episode links; importing as a new copy will import it as a standalone project.`,
      });
    } else {
      const origin = bundle.project.origin;
      const matchingEpisode =
        episodes === null
          ? true
          : episodes.some(
              (ep) =>
                ep.workspaceId === targetWorkspace.workspaceId &&
                ep.seriesId === origin.seriesId &&
                ep.seasonId === origin.seasonId &&
                ep.episodeId === origin.episodeId,
            );
      const reserved = episodeProject(catalog, targetWorkspace.workspaceId, {
        seriesId: origin.seriesId,
        episodeId: origin.episodeId,
      });
      if (!matchingEpisode) {
        willDropOriginOnRename = true;
        conflicts.push({
          kind: 'episode-origin',
          blocking: true,
          message: `Episode "${origin.episodeId}" does not belong to "${targetWorkspace.name}"; importing as a new copy will import it as a standalone project.`,
        });
      } else if (reserved) {
        willDropOriginOnRename = true;
        conflicts.push({
          kind: 'episode-origin',
          blocking: true,
          message: `Episode "${origin.episodeId}" is already reserved by "${reserved.title}" in this workspace; importing as a new copy will clear the duplicate episode link.`,
        });
      }
    }
  }

  if (bundle.project.sourceSignalId) {
    const existingSignal = catalog.projects.find(
      (proj) =>
        proj.workspaceId === targetWorkspace.workspaceId &&
        proj.sourceSignalId === bundle.project.sourceSignalId,
    );
    if (existingSignal) {
      willDropSignalOnRename = true;
      conflicts.push({
        kind: 'source-signal',
        blocking: true,
        message: `Signal "${bundle.project.sourceSignalId}" was already promoted to "${existingSignal.title}" in this workspace; importing as a new copy will clear sourceSignalId so duplicate provenance is not violated.`,
      });
    }
  }

  if (bundle.project.sourceIdeaId) {
    const existingIdea = catalog.projects.find(
      (proj) =>
        proj.workspaceId === targetWorkspace.workspaceId &&
        proj.sourceIdeaId === bundle.project.sourceIdeaId,
    );
    if (existingIdea) {
      willDropIdeaOnRename = true;
      conflicts.push({
        kind: 'source-idea',
        blocking: true,
        message: `Idea "${bundle.project.sourceIdeaId}" was already promoted to "${existingIdea.title}" in this workspace; importing as a new copy will clear sourceIdeaId so duplicate provenance is not violated.`,
      });
    }
  }

  const hasBlockingConflict = conflicts.some((item) => item.blocking);
  const suggestedTitle =
    conflicts.length > 0
      ? nextCopyTitle(catalog, targetWorkspace.workspaceId, bundle.project.title)
      : bundle.project.title;

  return {
    targetWorkspace,
    conflicts,
    hasBlockingConflict,
    suggestedTitle,
    allowedResolutions: hasBlockingConflict
      ? ['skip', 'rename-as-new']
      : ['import', 'rename-as-new', 'skip'],
    willDropOriginOnRename,
    willDropSignalOnRename,
    willDropIdeaOnRename,
  };
}

function rescopeScriptSnapshot(
  script: ProjectBundleScriptSnapshot | null,
  workspaceId: string,
  projectId: string,
  title: string,
): ProjectBundleScriptSnapshot | null {
  if (!script) return null;
  const nextDraft = clone(script.draft);
  nextDraft.workspace = workspaceId;
  nextDraft.project = projectId;
  nextDraft.title = title;
  nextDraft.documentId = JSON.stringify([workspaceId, projectId, 'script']);
  return {
    draft: nextDraft,
    history: clone(script.history),
    sources: clone(script.sources),
  };
}

/**
 * Applies an explicitly chosen conflict resolution for a validated ProjectBundleV1.
 * Never overwrites an existing project.
 */
export function applyBundleImport(
  catalog: CatalogState,
  bundle: ProjectBundleV1,
  options: ApplyBundleImportOptions,
  episodes: readonly EpisodeOption[] = [],
): ApplyBundleImportResult {
  const preview = inspectBundleImport(
    catalog,
    bundle,
    options.targetWorkspaceId,
    isSeriesWorkspaceId(options.targetWorkspaceId) ? episodes : null,
  );

  if (options.resolution === 'skip') {
    return {
      catalog,
      importedProject: null,
      importedScript: null,
      skipped: true,
      droppedOrigin: false,
      droppedSignal: false,
      droppedIdea: false,
    };
  }

  if (options.resolution === 'import' && preview.hasBlockingConflict) {
    throw new Error(
      'Direct import is blocked because conflicts exist in the target workspace. Choose Rename as new or Skip — silent overwrite is disabled.',
    );
  }

  const renameMode = options.resolution === 'rename-as-new';
  const finalTitle = renameMode
    ? options.newTitle?.trim() || preview.suggestedTitle
    : bundle.project.title;
  if (!finalTitle.trim()) {
    throw new Error('Enter a non-empty project title before importing.');
  }

  const dropOrigin = renameMode ? preview.willDropOriginOnRename : false;
  const dropSignal = renameMode ? preview.willDropSignalOnRename : false;
  const dropIdea = renameMode ? preview.willDropIdeaOnRename : false;

  const created = applyCommand(
    catalog,
    {
      type: 'createProject',
      workspaceId: preview.targetWorkspace.workspaceId,
      ...(renameMode ? {} : { projectId: bundle.project.projectId }),
      title: finalTitle,
      brief: bundle.project.brief,
      origin: dropOrigin ? null : bundle.project.origin,
      sourceNewsId: bundle.project.sourceNewsId,
      sourceSignalId: dropSignal ? undefined : bundle.project.sourceSignalId,
      sourceIdeaId: dropIdea ? undefined : bundle.project.sourceIdeaId,
    },
    episodes,
  );

  const createdRef = created.createdProject!;
  let nextState = created.state;
  const restoredMilestones = bundle.project.milestones.map((ms, idx) => ({
    ...ms,
    id: renameMode ? `ms-imp-${nextState.nextId + idx}` : ms.id,
  }));

  nextState = {
    ...nextState,
    nextId: renameMode ? nextState.nextId + restoredMilestones.length : nextState.nextId,
    projects: nextState.projects.map((proj) =>
      proj.workspaceId === createdRef.workspaceId && proj.projectId === createdRef.projectId
        ? {
            ...proj,
            status: bundle.project.status,
            milestones: restoredMilestones,
          }
        : proj,
    ),
  };

  const importedProject = findProject(nextState, createdRef)!;
  const importedScript = rescopeScriptSnapshot(
    bundle.script,
    importedProject.workspaceId,
    importedProject.projectId,
    importedProject.title,
  );

  return {
    catalog: nextState,
    importedProject,
    importedScript,
    skipped: false,
    droppedOrigin: dropOrigin && Boolean(bundle.project.origin),
    droppedSignal: dropSignal && Boolean(bundle.project.sourceSignalId),
    droppedIdea: dropIdea && Boolean(bundle.project.sourceIdeaId),
  };
}
