import {
  formatCalendarDay as kernelFormatCalendarDay,
  isCalendarDay as kernelIsCalendarDay,
  parseStrictUtcMs,
} from '../calendar/time.ts';
import { sameScope, type ProjectRef, type WorkspaceRef } from '../types/production.ts';

import {
  addDays,
  buildContractDraftFromTemplate,
  findTemplate,
  parseCustomTemplate,
  resolveEffectiveCreationPlan,
  resolveTemplateSeedPlan,
  type CreationPlanIssue,
  type EffectiveCreationPlan,
  type GovernanceFieldOverrides,
  type TemplateParts,
  type WorkspaceTemplate,
} from './templates.ts';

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
export const MAX_WORKSPACE_NAME = 80;
export const MIN_RECOMMENDED_WORKSPACE_NAME = 3;
export const MAX_WORKSPACE_NICHE = 160;
export const MAX_WORKSPACE_TAGS = 8;
export const MAX_WORKSPACE_TAG_LEN = 24;

// eslint-disable-next-line no-control-regex
const WORKSPACE_CONTROL_CHARS_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

const graphemeSegmenter: { segment(input: string): Iterable<unknown> } | null =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new (
        Intl as unknown as {
          Segmenter: new (
            locale: string,
            opts: { granularity: 'grapheme' },
          ) => { segment(input: string): Iterable<unknown> };
        }
      ).Segmenter('und', { granularity: 'grapheme' })
    : null;

/** Count user-visible grapheme clusters (preserves Arabic diacritics attached to base letters). */
export function visibleCharCount(text: string): number {
  if (!text) return 0;
  if (graphemeSegmenter) {
    let count = 0;
    for (const _seg of graphemeSegmenter.segment(text)) {
      void _seg;
      count += 1;
    }
    return count;
  }
  return [...text].length;
}

export interface WorkspaceAccent {
  hue: number;
  chroma: number;
  lightness?: number;
}

export interface WorkspaceTemplateProvenance {
  templateId: string;
  version: string;
  nameAr: string;
  nameEn?: string;
  isCustom: boolean;
  derivedFromId?: string;
  governanceSourceId?: string;
  isPartial?: boolean;
}

export type WorkspaceNameValidationStatus = 'empty' | 'invalid' | 'duplicate' | 'warning' | 'valid';

export interface WorkspaceNameValidation {
  readonly valid: boolean;
  readonly status: WorkspaceNameValidationStatus;
  readonly code: 'empty' | 'control-chars' | 'too-long' | 'duplicate' | 'short-advisory' | 'ok';
  readonly trimmed: string;
  readonly length: number;
  readonly maxLength: number;
  readonly conflictWorkspace?: {
    readonly workspaceId: string;
    readonly name: string;
    readonly archived: boolean;
  };
  readonly messageEn: string;
  readonly messageAr: string;
}

/**
 * Single canonical workspace name validation predicate used by BOTH dialog live feedback
 * and domain commands (createWorkspace / DNA / fork).
 * Names under 3 visible chars trigger a non-blocking advisory warning (valid: true).
 */
export function validateWorkspaceName(
  state: Pick<CatalogState, 'workspaces'>,
  rawName: string,
  excludeWorkspaceId?: string,
): WorkspaceNameValidation {
  const trimmed = typeof rawName === 'string' ? rawName.trim() : '';
  const length = visibleCharCount(trimmed);
  if (!trimmed) {
    return {
      valid: false,
      status: 'empty',
      code: 'empty',
      trimmed,
      length: 0,
      maxLength: MAX_WORKSPACE_NAME,
      messageEn: 'Enter a workspace name.',
      messageAr: 'أدخل اسم مساحة العمل.',
    };
  }
  if (WORKSPACE_CONTROL_CHARS_RE.test(trimmed)) {
    return {
      valid: false,
      status: 'invalid',
      code: 'control-chars',
      trimmed,
      length,
      maxLength: MAX_WORKSPACE_NAME,
      messageEn: 'Workspace name contains unsupported control characters.',
      messageAr: 'اسم مساحة العمل يحتوي على رموز تحكم غير صالحة.',
    };
  }
  if (length > MAX_WORKSPACE_NAME || trimmed.length > MAX_WORKSPACE_NAME * 3) {
    return {
      valid: false,
      status: 'invalid',
      code: 'too-long',
      trimmed,
      length,
      maxLength: MAX_WORKSPACE_NAME,
      messageEn: `Workspace name must be at most ${MAX_WORKSPACE_NAME} characters.`,
      messageAr: `يجب ألا يتجاوز اسم مساحة العمل ${MAX_WORKSPACE_NAME} حرفًا.`,
    };
  }
  const lower = trimmed.toLowerCase();
  const conflict = state.workspaces.find(
    (ws) => ws.workspaceId !== excludeWorkspaceId && ws.name.trim().toLowerCase() === lower,
  );
  if (conflict) {
    return {
      valid: false,
      status: 'duplicate',
      code: 'duplicate',
      trimmed,
      length,
      maxLength: MAX_WORKSPACE_NAME,
      conflictWorkspace: {
        workspaceId: conflict.workspaceId,
        name: conflict.name,
        archived: conflict.archived,
      },
      messageEn: conflict.archived
        ? `A workspace named "${trimmed}" already exists in Archive.`
        : `A workspace named "${trimmed}" already exists (check Archive if hidden).`,
      messageAr: conflict.archived
        ? `الاسم "${trimmed}" مستخدم في مساحة عمل مؤرشفة.`
        : `توجد مساحة عمل بالاسم "${trimmed}" بالفعل (راجع الأرشيف إذا كانت مخفية).`,
    };
  }
  if (length < MIN_RECOMMENDED_WORKSPACE_NAME) {
    return {
      valid: true,
      status: 'warning',
      code: 'short-advisory',
      trimmed,
      length,
      maxLength: MAX_WORKSPACE_NAME,
      messageEn: `Short name (${length} chars) — allowed, though 3+ characters are easier to scan.`,
      messageAr: `اسم قصير (${length} أحرف) — مسموح به، لكن يُفضّل 3 أحرف فأكثر للوضوح.`,
    };
  }
  return {
    valid: true,
    status: 'valid',
    code: 'ok',
    trimmed,
    length,
    maxLength: MAX_WORKSPACE_NAME,
    messageEn: 'Available in this catalog.',
    messageAr: 'متاح في هذا الفهرس.',
  };
}

export function validateSingleWorkspaceTag(
  rawTag: string,
):
  | { readonly ok: true; readonly tag: string }
  | { readonly ok: false; readonly errorEn: string; readonly errorAr: string } {
  if (typeof rawTag !== 'string') {
    return {
      ok: false,
      errorEn: 'Each tag must be text.',
      errorAr: 'يجب أن يكون كل وسم نصيًا.',
    };
  }
  const trimmed = rawTag.trim();
  if (!trimmed) {
    return {
      ok: false,
      errorEn: 'Tag cannot be empty.',
      errorAr: 'لا يمكن إضافة وسم فارغ.',
    };
  }
  if (WORKSPACE_CONTROL_CHARS_RE.test(trimmed)) {
    return {
      ok: false,
      errorEn: 'Tag contains invalid control characters.',
      errorAr: 'الوسم يحتوي على رموز تحكم غير صالحة.',
    };
  }
  if (
    visibleCharCount(trimmed) > MAX_WORKSPACE_TAG_LEN ||
    trimmed.length > MAX_WORKSPACE_TAG_LEN * 3
  ) {
    return {
      ok: false,
      errorEn: `Each tag must be at most ${MAX_WORKSPACE_TAG_LEN} characters.`,
      errorAr: `يجب ألا يتجاوز الوسم ${MAX_WORKSPACE_TAG_LEN} حرفًا.`,
    };
  }
  return { ok: true, tag: trimmed };
}

/**
 * Strictly validate and deduplicate workspace tags (preserving Arabic diacritics/marks).
 * Throws explicitly on > MAX_WORKSPACE_TAGS or invalid entries rather than silently truncating.
 */
export function normalizeWorkspaceTags(raw: readonly string[] | undefined): string[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw new Error('Workspace tags must be an array.');
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const check = validateSingleWorkspaceTag(item);
    if (!check.ok) throw new Error(check.errorEn);
    const key = check.tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (out.length >= MAX_WORKSPACE_TAGS) {
      throw new Error(`A workspace can have at most ${MAX_WORKSPACE_TAGS} tags.`);
    }
    out.push(check.tag);
  }
  return out;
}

/** Strictly validate an optional custom OKLCH accent (hue 0..360, chroma 0..0.24, optional lightness 0.25..0.9). */
export function validateWorkspaceAccent(raw: unknown, label = 'accent'): WorkspaceAccent {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`Workspace ${label} must be an object with hue and chroma.`);
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.hue !== 'number' || !Number.isFinite(obj.hue) || obj.hue < 0 || obj.hue > 360) {
    throw new Error(`Workspace ${label}.hue must be a finite number between 0 and 360.`);
  }
  if (
    typeof obj.chroma !== 'number' ||
    !Number.isFinite(obj.chroma) ||
    obj.chroma < 0 ||
    obj.chroma > 0.24
  ) {
    throw new Error(`Workspace ${label}.chroma must be a finite number between 0 and 0.24.`);
  }
  let lightness: number | undefined;
  if (obj.lightness !== undefined) {
    if (
      typeof obj.lightness !== 'number' ||
      !Number.isFinite(obj.lightness) ||
      obj.lightness < 0.25 ||
      obj.lightness > 0.9
    ) {
      throw new Error(`Workspace ${label}.lightness must be between 0.25 and 0.90.`);
    }
    lightness = Math.round(obj.lightness * 1000) / 1000;
  }
  return {
    hue: Math.round(obj.hue * 10) / 10,
    chroma: Math.round(obj.chroma * 1000) / 1000,
    ...(lightness !== undefined ? { lightness } : {}),
  };
}

export function normalizeAccent(raw: unknown): WorkspaceAccent | undefined {
  if (raw === undefined || raw === null) return undefined;
  try {
    return validateWorkspaceAccent(raw);
  } catch {
    return undefined;
  }
}

export function validateTemplateProvenance(raw: unknown): WorkspaceTemplateProvenance {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('templateProvenance must be an object.');
  }
  const obj = raw as Record<string, unknown>;
  const templateId = typeof obj.templateId === 'string' ? obj.templateId.trim() : '';
  const version = typeof obj.version === 'string' ? obj.version.trim() : '';
  const nameAr = typeof obj.nameAr === 'string' ? obj.nameAr.trim() : '';
  const nameEn = typeof obj.nameEn === 'string' ? obj.nameEn.trim() : undefined;
  if (!templateId || templateId.length > 64 || WORKSPACE_CONTROL_CHARS_RE.test(templateId)) {
    throw new Error('templateProvenance.templateId is invalid.');
  }
  if (!version || version.length > 24 || WORKSPACE_CONTROL_CHARS_RE.test(version)) {
    throw new Error('templateProvenance.version is invalid.');
  }
  if (!nameAr || nameAr.length > 80 || WORKSPACE_CONTROL_CHARS_RE.test(nameAr)) {
    throw new Error('templateProvenance.nameAr is invalid.');
  }
  if (nameEn !== undefined && (nameEn.length > 80 || WORKSPACE_CONTROL_CHARS_RE.test(nameEn))) {
    throw new Error('templateProvenance.nameEn is invalid.');
  }
  if (typeof obj.isCustom !== 'boolean') {
    throw new Error('templateProvenance.isCustom must be a boolean.');
  }
  const derivedFromId =
    typeof obj.derivedFromId === 'string' ? obj.derivedFromId.trim() : undefined;
  if (
    derivedFromId !== undefined &&
    (!derivedFromId || derivedFromId.length > 64 || WORKSPACE_CONTROL_CHARS_RE.test(derivedFromId))
  ) {
    throw new Error('templateProvenance.derivedFromId is invalid.');
  }
  const governanceSourceId =
    typeof obj.governanceSourceId === 'string' ? obj.governanceSourceId.trim() : undefined;
  if (
    governanceSourceId !== undefined &&
    (!governanceSourceId ||
      governanceSourceId.length > 64 ||
      WORKSPACE_CONTROL_CHARS_RE.test(governanceSourceId))
  ) {
    throw new Error('templateProvenance.governanceSourceId is invalid.');
  }
  if (obj.isPartial !== undefined && typeof obj.isPartial !== 'boolean') {
    throw new Error('templateProvenance.isPartial must be a boolean.');
  }
  return {
    templateId,
    version,
    nameAr,
    ...(nameEn ? { nameEn } : {}),
    isCustom: obj.isCustom,
    ...(derivedFromId ? { derivedFromId } : {}),
    ...(governanceSourceId ? { governanceSourceId } : {}),
    ...(obj.isPartial !== undefined ? { isPartial: obj.isPartial } : {}),
  };
}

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
// ── Workspace Identity: Persona + Goals/OKRs ─────────────────────────
export const workspaceVoiceTones = ['formal', 'neutral', 'casual', 'technical'] as const;
export type WorkspaceVoiceTone = (typeof workspaceVoiceTones)[number];
export const MAX_PERSONA_TEXT = 280;
export const MAX_PERSONA_CONSTRAINTS = 20;
export const MAX_PERSONA_CONSTRAINT_LEN = 180;
export const MAX_WORKSPACE_GOALS = 20;
export const MAX_GOAL_TITLE_LEN = 140;
export const MAX_GOAL_TARGET = 10_000;
export const MAX_DNA_JSON_BYTES = 256 * 1024;
export const MAX_DNA_PROJECTS = 100;
export const MAX_DNA_MILESTONES_PER_PROJECT = 50;

export interface WorkspacePersona {
  goal: string;
  audience: string;
  voiceTone: WorkspaceVoiceTone;
  constraints: string[];
}
export const workspaceGoalMetrics = [
  'completedProjects',
  'activeProjects',
  'totalProjects',
  'publicationTargets',
] as const;
export type WorkspaceGoalMetric = (typeof workspaceGoalMetrics)[number];
export interface WorkspaceGoal {
  id: string;
  title: string;
  metric: WorkspaceGoalMetric;
  target: number;
}

export function validateWorkspacePersona(persona: unknown): WorkspacePersona {
  if (!persona || typeof persona !== 'object' || Array.isArray(persona)) {
    throw new Error('Workspace persona must be an object.');
  }
  const p = persona as Record<string, unknown>;
  if (typeof p.goal !== 'string' || typeof p.audience !== 'string') {
    throw new Error('Persona goal and audience must be text.');
  }
  const goal = p.goal.trim();
  const audience = p.audience.trim();
  if (goal.length > MAX_PERSONA_TEXT) {
    throw new Error(`Persona goal must be at most ${MAX_PERSONA_TEXT} characters.`);
  }
  if (audience.length > MAX_PERSONA_TEXT) {
    throw new Error(`Persona audience must be at most ${MAX_PERSONA_TEXT} characters.`);
  }
  if (!workspaceVoiceTones.includes(p.voiceTone as WorkspaceVoiceTone)) {
    throw new Error('Invalid persona voice tone.');
  }
  if (!Array.isArray(p.constraints) || p.constraints.some((c) => typeof c !== 'string')) {
    throw new Error('Persona constraints must be a list of text lines.');
  }
  const constraints = (p.constraints as string[]).map((c) => c.trim()).filter(Boolean);
  if (constraints.length > MAX_PERSONA_CONSTRAINTS) {
    throw new Error(`Persona supports at most ${MAX_PERSONA_CONSTRAINTS} constraints.`);
  }
  for (const line of constraints) {
    if (line.length > MAX_PERSONA_CONSTRAINT_LEN) {
      throw new Error(
        `Each persona constraint must be at most ${MAX_PERSONA_CONSTRAINT_LEN} characters.`,
      );
    }
  }
  return {
    goal,
    audience,
    voiceTone: p.voiceTone as WorkspaceVoiceTone,
    constraints,
  };
}

export function validateWorkspaceGoals(goals: unknown): WorkspaceGoal[] {
  if (!Array.isArray(goals)) {
    throw new Error('Goals must be a list.');
  }
  if (goals.length > MAX_WORKSPACE_GOALS) {
    throw new Error(`Workspaces support at most ${MAX_WORKSPACE_GOALS} goals.`);
  }
  const ids = new Set<string>();
  const normalized: WorkspaceGoal[] = [];
  for (const raw of goals) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('Each goal must be an object.');
    }
    const g = raw as Record<string, unknown>;
    if (typeof g.id !== 'string' || !g.id.trim() || g.id.trim().length > 80) {
      throw new Error('Each goal needs a valid id.');
    }
    const id = g.id.trim();
    if (ids.has(id)) throw new Error('Each goal needs a unique id.');
    ids.add(id);
    if (typeof g.title !== 'string' || !g.title.trim()) {
      throw new Error('Each goal needs a title.');
    }
    const title = g.title.trim();
    if (title.length > MAX_GOAL_TITLE_LEN) {
      throw new Error(`Goal title must be at most ${MAX_GOAL_TITLE_LEN} characters.`);
    }
    if (!workspaceGoalMetrics.includes(g.metric as WorkspaceGoalMetric)) {
      throw new Error(`Invalid goal metric: ${String(g.metric)}`);
    }
    if (
      typeof g.target !== 'number' ||
      !Number.isSafeInteger(g.target) ||
      g.target < 1 ||
      g.target > MAX_GOAL_TARGET
    ) {
      throw new Error(`Goal target must be a whole number between 1 and ${MAX_GOAL_TARGET}.`);
    }
    normalized.push({
      id,
      title,
      metric: g.metric as WorkspaceGoalMetric,
      target: g.target,
    });
  }
  return normalized;
}
export interface Workspace extends WorkspaceRef {
  name: string;
  niche: string;
  tone: WorkspaceTone;
  archived: boolean;
  revision: number;
  templateId?: string;
  templateProvenance?: WorkspaceTemplateProvenance;
  status?: WorkspaceStatus;
  createdAt?: string;
  lastActivityAt?: string;
  ttlDays?: number | null;
  archivedAt?: string | null;
  archivedBy?: 'user' | 'ttl';
  slo?: Partial<WorkspaceSloPolicy>;
  contractId?: string;
  contextPolicy?: WorkspaceContextPolicy;
  persona?: WorkspacePersona;
  goals?: WorkspaceGoal[];
  tags?: string[];
  accent?: WorkspaceAccent;
  secondaryAccent?: WorkspaceAccent;
}

export type ContextLifetime = 'burn-after-use' | 'ttl' | 'persistent';
export interface WorkspaceContextPolicy {
  defaultLifetime: ContextLifetime;
  ttlMinutes: number;
  persistentJustification: string | null;
  reviewCadenceDays: number;
}
export const defaultWorkspaceContextPolicy: Readonly<WorkspaceContextPolicy> = {
  defaultLifetime: 'burn-after-use',
  ttlMinutes: 15,
  persistentJustification: null,
  reviewCadenceDays: 30,
};
export function validateWorkspaceContextPolicy(policy: WorkspaceContextPolicy): void {
  if (!policy || !['burn-after-use', 'ttl', 'persistent'].includes(policy.defaultLifetime))
    throw new Error('Invalid context lifetime.');
  if (!Number.isSafeInteger(policy.ttlMinutes) || policy.ttlMinutes < 1 || policy.ttlMinutes > 1440)
    throw new Error('TTL must be a whole number between 1 and 1440 minutes.');
  if (
    !Number.isSafeInteger(policy.reviewCadenceDays) ||
    policy.reviewCadenceDays < 1 ||
    policy.reviewCadenceDays > 36500
  )
    throw new Error('Review cadence must be a whole number between 1 and 36500 days.');
  if (policy.persistentJustification !== null && typeof policy.persistentJustification !== 'string')
    throw new Error('Persistent justification must be text.');
  if (policy.defaultLifetime === 'persistent' && !policy.persistentJustification?.trim())
    throw new Error('Persistent context requires a written justification.');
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
  contracts?: WorkspaceContract[];
  audit?: ContractAuditEntry[];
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
      customTemplate?: WorkspaceTemplate;
      templateProvenance?: WorkspaceTemplateProvenance;
      attachTemplateContract?: boolean;
      tags?: string[];
      accent?: WorkspaceAccent;
      secondaryAccent?: WorkspaceAccent;
      today?: string;
      status?: WorkspaceStatus;
      ttlDays?: number;
      now?: string;
      contract?: ContractDraft;
    }
  | {
      type: 'forkWorkspace';
      workspaceId: string;
      expected: number;
      name?: string;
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
  | {
      type: 'setWorkspaceSlo';
      workspaceId: string;
      expected: number;
      slo: Partial<WorkspaceSloPolicy>;
    }
  | { type: 'touchWorkspace'; workspaceId: string; now: string }
  | {
      type: 'setWorkspaceContextPolicy';
      workspaceId: string;
      expected: number;
      policy: WorkspaceContextPolicy;
    }
  | {
      type: 'amendWorkspaceContract';
      workspaceId: string;
      expected: number;
      draft: ContractDraft;
      reason: string;
      now: string;
    }
  | {
      type: 'setContractStatus';
      workspaceId: string;
      expected: number;
      to: 'active' | 'suspended' | 'terminated';
      reason: string;
      now: string;
    }
  | {
      type: 'recordContractAudit';
      workspaceId: string;
      contractId?: string;
      action: 'verified' | 'violation';
      detail: string;
      actor: string;
      now: string;
    }
  | { type: 'sweepWorkspaceTtl'; now: string }
  | {
      type: 'setWorkspaceIdentity';
      workspaceId: string;
      expected: number;
      persona: WorkspacePersona;
      goals: WorkspaceGoal[];
      tags?: string[] | null;
      tone?: WorkspaceTone;
      accent?: WorkspaceAccent | null;
      secondaryAccent?: WorkspaceAccent | null;
    }
  | {
      type: 'importWorkspaceDna';
      dna: WorkspaceDnaV1;
      name: string;
      status: WorkspaceStatus;
      ttlDays?: number;
      now: string;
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
  if (!workspace || workspace.archived || !contractAllowsEdits(state, ref.workspaceId))
    return false;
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
  requireWritableContract(state, ref.workspaceId);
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
  command: AttachContractSignatureCommand,
): Promise<CommandResult>;
export function applyCommand(
  state: CatalogState,
  command: Command,
  episodes?: readonly EpisodeOption[],
): CommandResult;
export function applyCommand(
  state: CatalogState,
  command: Command | AttachContractSignatureCommand,
  episodes: readonly EpisodeOption[] = [],
): CommandResult | Promise<CommandResult> {
  switch (command.type) {
    case 'attachContractSignature':
      return attachContractSignature(state, command);
    case 'amendWorkspaceContract': {
      const workspace = requireWorkspace(state, command.workspaceId);
      checkRevision(workspace.revision, command.expected, 'workspace');
      const current = activeContract(state, workspace.workspaceId);
      if (!current || contractFingerprint(current) !== current.fingerprint)
        throw new Error('No intact contract to amend.');
      if (current.status !== 'active' && current.status !== 'suspended')
        throw new Error('Only an active or suspended contract can be amended.');
      if (!command.reason.trim()) throw new Error('An amendment requires a written reason.');
      const now = requireWorkspaceTime(command.now);
      const next = buildContract(
        state,
        workspace.workspaceId,
        command.draft,
        now,
        current.amendment + 1,
        current.contractId,
        current.status,
      );
      assertProjectCapacity(next, state.projects);
      const nextState = updateWorkspace(
        {
          ...state,
          nextId: state.nextId + 1,
          contracts: contractsOf(state)
            .map((contract) =>
              contract.contractId === current.contractId
                ? { ...contract, status: 'amended' as const }
                : contract,
            )
            .concat(next),
        },
        { ...workspace, contractId: next.contractId, revision: workspace.revision + 1 },
      );
      return {
        state: appendAudit(nextState, {
          at: now,
          workspaceId: workspace.workspaceId,
          contractId: next.contractId,
          action: 'amended',
          actor: current.owner.name,
          detail: `Supersedes ${current.contractId}. Reason: ${command.reason.trim()}`,
        }),
      };
    }
    case 'setContractStatus': {
      const workspace = requireWorkspace(state, command.workspaceId, true);
      checkRevision(workspace.revision, command.expected, 'workspace');
      const current = activeContract(state, workspace.workspaceId);
      const allowed: Record<ContractStatus, readonly ContractStatus[]> = {
        active: ['suspended', 'terminated'],
        suspended: ['active', 'terminated'],
        amended: [],
        terminated: [],
      };
      if (!current || contractFingerprint(current) !== current.fingerprint)
        throw new Error('No intact contract for this workspace.');
      if (!allowed[current.status].includes(command.to))
        throw new Error(`Invalid contract transition ${current.status} → ${command.to}.`);
      if (!command.reason.trim()) throw new Error('A status change requires a written reason.');
      const now = requireWorkspaceTime(command.now);
      const nextState = updateWorkspace(
        {
          ...state,
          contracts: contractsOf(state).map((contract) =>
            contract.contractId === current.contractId
              ? { ...contract, status: command.to }
              : contract,
          ),
        },
        { ...workspace, revision: workspace.revision + 1 },
      );
      return {
        state: appendAudit(nextState, {
          at: now,
          workspaceId: workspace.workspaceId,
          contractId: current.contractId,
          action: 'status-changed',
          actor: current.owner.name,
          detail: `${current.status} → ${command.to}: ${command.reason.trim()}`,
        }),
      };
    }
    case 'recordContractAudit': {
      const workspace = requireWorkspace(state, command.workspaceId, true);
      const current = activeContract(state, workspace.workspaceId);
      if (!current || (command.contractId && current.contractId !== command.contractId))
        throw new Error('Contract changed before audit recording.');
      if (!command.detail.trim() || !command.actor.trim())
        throw new Error('Audit requires an actor and detail.');
      return {
        state: appendAudit(state, {
          at: requireWorkspaceTime(command.now),
          workspaceId: workspace.workspaceId,
          contractId: current.contractId,
          action: command.action,
          actor: command.actor.trim(),
          detail: command.detail.trim(),
        }),
      };
    }
    case 'setWorkspaceContextPolicy': {
      const workspace = requireWorkspace(state, command.workspaceId);
      checkRevision(workspace.revision, command.expected, 'workspace');
      requireWritableContract(state, workspace.workspaceId);
      validateWorkspaceContextPolicy(command.policy);
      const policy = {
        ...command.policy,
        persistentJustification: command.policy.persistentJustification?.trim() || null,
      };
      return {
        state: updateWorkspace(state, {
          ...workspace,
          revision: workspace.revision + 1,
          contextPolicy: policy,
        }),
      };
    }
    case 'setWorkspaceIdentity': {
      const workspace = requireWorkspace(state, command.workspaceId);
      checkRevision(workspace.revision, command.expected, 'workspace');
      requireWritableContract(state, workspace.workspaceId);
      const persona = validateWorkspacePersona(command.persona);
      const goals = validateWorkspaceGoals(command.goals);
      const nextTags =
        command.tags === undefined
          ? workspace.tags
          : command.tags === null
            ? undefined
            : (() => {
                const normalized = normalizeWorkspaceTags(command.tags);
                return normalized.length ? normalized : undefined;
              })();
      const nextTone =
        command.tone === undefined
          ? workspace.tone
          : (() => {
              if (!workspaceTones.includes(command.tone)) {
                throw new Error(`Invalid workspace tone "${String(command.tone)}".`);
              }
              return command.tone;
            })();
      const nextAccent =
        command.accent === undefined
          ? workspace.accent
          : command.accent === null
            ? undefined
            : validateWorkspaceAccent(command.accent, 'accent');
      const nextSecondaryAccent =
        command.secondaryAccent === undefined
          ? workspace.secondaryAccent
          : command.secondaryAccent === null
            ? undefined
            : validateWorkspaceAccent(command.secondaryAccent, 'secondaryAccent');
      const updated: Workspace = {
        ...workspace,
        tone: nextTone,
        persona,
        goals,
        revision: workspace.revision + 1,
      };
      if (nextTags !== undefined) updated.tags = nextTags;
      else delete updated.tags;
      if (nextAccent !== undefined) updated.accent = nextAccent;
      else delete updated.accent;
      if (nextSecondaryAccent !== undefined) updated.secondaryAccent = nextSecondaryAccent;
      else delete updated.secondaryAccent;
      return {
        state: updateWorkspace(state, updated),
      };
    }
    case 'setWorkspaceSlo': {
      const workspace = requireWorkspace(state, command.workspaceId);
      checkRevision(workspace.revision, command.expected, 'workspace');
      const current = resolveWorkspaceSlo(workspace.slo) ?? defaultWorkspaceSlo;
      const slo = validateWorkspaceSlo({ ...current, ...command.slo });
      return {
        state: updateWorkspace(state, { ...workspace, slo, revision: workspace.revision + 1 }),
      };
    }
    case 'createWorkspace': {
      let template: WorkspaceTemplate | undefined;
      if (command.customTemplate !== undefined) {
        const parsedCustom = parseCustomTemplate(command.customTemplate);
        if (!parsedCustom.ok) {
          throw new Error(`Invalid custom workspace template: ${parsedCustom.error}`);
        }
        if (command.templateId && command.templateId !== parsedCustom.template.templateId) {
          throw new Error(
            `Template ID "${command.templateId}" does not match custom template "${parsedCustom.template.templateId}".`,
          );
        }
        template = parsedCustom.template;
      } else if (command.templateId) {
        template = findTemplate(command.templateId);
        if (!template) {
          throw new Error(`Unknown workspace template "${command.templateId}".`);
        }
      }

      const nameCheck = validateWorkspaceName(state, command.name);
      if (!nameCheck.valid) {
        throw new Error(nameCheck.messageEn);
      }
      const name = nameCheck.trimmed;

      // القالب يوفّر المجال افتراضيًا إن تُرك الحقل فارغًا
      const niche = command.niche.trim() || template?.defaultNiche || '';
      if (!niche) throw new Error('Enter a niche description for the workspace.');
      if (WORKSPACE_CONTROL_CHARS_RE.test(niche)) {
        throw new Error('Niche description contains unsupported control characters.');
      }
      if (visibleCharCount(niche) > MAX_WORKSPACE_NICHE || niche.length > MAX_WORKSPACE_NICHE * 3) {
        throw new Error(`Niche description must be at most ${MAX_WORKSPACE_NICHE} characters.`);
      }

      const tags = command.tags !== undefined ? normalizeWorkspaceTags(command.tags) : [];
      const accent =
        command.accent !== undefined
          ? validateWorkspaceAccent(command.accent, 'accent')
          : undefined;
      const secondaryAccent =
        command.secondaryAccent !== undefined
          ? validateWorkspaceAccent(command.secondaryAccent, 'secondaryAccent')
          : undefined;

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
      if (!Object.hasOwn(workspaceTransitions, status)) {
        throw new Error(`Invalid workspace status "${String(status)}".`);
      }

      const wantsTemplateContract =
        command.attachTemplateContract === true && Boolean(template?.governancePreset);
      if (
        command.attachTemplateContract === true &&
        !template?.governancePreset &&
        !command.contract
      ) {
        throw new Error('Selected template does not include a governance preset to attach.');
      }
      const needsContract = Boolean(command.contract || wantsTemplateContract);

      const now =
        command.now !== undefined || status === 'disposable' || needsContract
          ? requireWorkspaceTime(command.now)
          : undefined;
      const ttlDays = checkTtlDays(command.ttlDays ?? DEFAULT_DISPOSABLE_TTL_DAYS);

      const today = command.today?.trim() || (now ? now.slice(0, 10) : undefined);
      const seedPlan = template ? resolveTemplateSeedPlan(template, today) : null;
      const needsDates = Boolean(
        (seedPlan && seedPlan.totalMilestoneCount > 0) || wantsTemplateContract,
      );
      if (needsDates && (!today || !isCalendarDay(today))) {
        throw new Error('Provide a valid start date (YYYY-MM-DD) for template milestones.');
      }

      const effectiveContractDraft: ContractDraft | null =
        command.contract ??
        (wantsTemplateContract && template
          ? buildContractDraftFromTemplate(template, today!)
          : null);
      if (effectiveContractDraft) {
        validateContractDraft(effectiveContractDraft);
      }

      const templateProvenance: WorkspaceTemplateProvenance | undefined = command.templateProvenance
        ? validateTemplateProvenance(command.templateProvenance)
        : template
          ? {
              templateId: template.templateId,
              version: template.version,
              nameAr: template.nameAr,
              nameEn: template.nameEn,
              isCustom: Boolean(template.isCustom),
            }
          : undefined;

      const workspace: Workspace = {
        workspaceId,
        name,
        niche,
        tone,
        archived: false,
        revision: 1,
        ...(template ? { templateId: template.templateId } : {}),
        ...(templateProvenance ? { templateProvenance } : {}),
        ...(command.status ? { status } : {}),
        ...(now ? { createdAt: now, lastActivityAt: now } : {}),
        ...(status === 'disposable' ? { ttlDays } : {}),
        ...(tags.length ? { tags } : {}),
        ...(accent ? { accent } : {}),
        ...(secondaryAccent ? { secondaryAccent } : {}),
      };

      // مشاريع البداية والمعالم المحلولة من نفس خطة البذور القانونية للمعاينة والإنشاء
      let projects = state.projects;
      let firstProject: ProjectRef | undefined;
      if (seedPlan && seedPlan.projects.length > 0) {
        for (const starter of seedPlan.projects) {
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
            milestones: starter.milestones.map((m, i) => ({
              id: `ms-${nextId}-${i + 1}`,
              kind: m.kind,
              date: m.date ?? addDays(today!, m.offsetDays),
              note: m.note,
            })),
          };
          projects = [project, ...projects];
          firstProject ??= { workspaceId, projectId };
        }
      }

      let nextState: CatalogState = {
        ...state,
        nextId,
        workspaces: [...state.workspaces, workspace],
        projects,
      };
      if (effectiveContractDraft) {
        const contract = buildContract(
          nextState,
          workspaceId,
          effectiveContractDraft,
          now!,
          0,
          null,
        );
        assertProjectCapacity(contract, projects);
        nextState = appendAudit(
          updateWorkspace(
            {
              ...nextState,
              nextId: nextState.nextId + 1,
              contracts: [...contractsOf(nextState), contract],
            },
            { ...workspace, contractId: contract.contractId },
          ),
          {
            at: now!,
            workspaceId,
            contractId: contract.contractId,
            action: 'created',
            actor: contract.owner.name,
            detail:
              wantsTemplateContract || command.attachTemplateContract === true
                ? `Template unsigned governance draft (${contract.isolation}) · ${contract.fingerprint}`
                : `Original contract (${contract.isolation}) · ${contract.fingerprint}`,
          },
        );
      }
      return {
        state: nextState,
        createdWorkspace: { workspaceId },
        ...(firstProject ? { createdProject: firstProject } : {}),
      };
    }

    case 'forkWorkspace': {
      const source = requireWorkspace(state, command.workspaceId);
      checkRevision(source.revision, command.expected, 'workspace');
      const now = requireWorkspaceTime(command.now);
      let nextId = state.nextId + 1;
      const baseName = (command.name?.trim() || `${source.name} (fork)`).slice(0, 80);
      let name = baseName;
      let n = 2;
      while (state.workspaces.some((ws) => ws.name.trim().toLowerCase() === name.toLowerCase())) {
        name = `${baseName} ${n++}`;
      }
      const workspaceId = `${slugify(name, 'fork')}-${nextId}`;
      if (state.workspaces.some((ws) => ws.workspaceId === workspaceId)) {
        throw new Error(`Workspace ID "${workspaceId}" is already in use.`);
      }
      const forked: Workspace = {
        workspaceId,
        name,
        niche: source.niche,
        tone: source.tone,
        archived: false,
        revision: 1,
        status: 'disposable', // Sandbox copy with default inactivity TTL
        ttlDays: DEFAULT_DISPOSABLE_TTL_DAYS,
        createdAt: now,
        lastActivityAt: now,
        ...(source.templateId ? { templateId: source.templateId } : {}),
        ...(source.templateProvenance
          ? { templateProvenance: { ...source.templateProvenance } }
          : {}),
        ...(source.tags?.length ? { tags: [...source.tags] } : {}),
        ...(source.accent ? { accent: { ...source.accent } } : {}),
        ...(source.secondaryAccent ? { secondaryAccent: { ...source.secondaryAccent } } : {}),
        ...(source.slo ? { slo: { ...source.slo } } : {}),
        ...(source.contextPolicy ? { contextPolicy: { ...source.contextPolicy } } : {}),
        ...(source.persona
          ? {
              persona: {
                ...source.persona,
                constraints: [...source.persona.constraints],
              },
            }
          : {}),
        ...(source.goals ? { goals: source.goals.map((g) => ({ ...g })) } : {}),
        // Contracts, credentials, live bindings, authorizations, receipts and episode reservations are intentionally omitted
      };
      const projects: Project[] = [];
      for (const p of state.projects) {
        if (p.workspaceId !== source.workspaceId || p.archived) continue;
        nextId += 1;
        projects.push({
          workspaceId,
          projectId: `proj-${slugify(p.title, 'project')}-${nextId}`,
          title: p.title,
          brief: p.brief,
          // New sandbox plans ALWAYS start as Draft — never inheriting Completed/Active execution history
          status: 'Draft',
          archived: false,
          revision: 1,
          origin: null,
          milestones: p.milestones.map((m, i) => ({
            id: `ms-${nextId}-${i + 1}`,
            kind: m.kind,
            date: m.date,
            note: m.note,
          })),
        });
      }
      return {
        state: {
          ...state,
          nextId,
          workspaces: [...state.workspaces, forked],
          projects: [...projects, ...state.projects],
        },
        createdWorkspace: { workspaceId },
      };
    }

    case 'importWorkspaceDna': {
      // Atomic all-or-nothing DNA import: validates full plan before creating any workspace or project
      const preview = previewWorkspaceDnaImport(state, command.dna, {
        name: command.name,
        status: command.status,
        ttlDays: command.ttlDays,
      });
      if (!preview.valid) {
        throw new Error(preview.errors[0] ?? 'Workspace DNA import validation failed.');
      }
      const now = requireWorkspaceTime(command.now);
      const dna = command.dna;
      const name = command.name.trim();
      const status = command.status;
      const ttlDays =
        status === 'disposable'
          ? checkTtlDays(command.ttlDays ?? DEFAULT_DISPOSABLE_TTL_DAYS)
          : undefined;
      const slo = dna.workspace.slo
        ? validateWorkspaceSlo({ ...defaultWorkspaceSlo, ...dna.workspace.slo })
        : undefined;
      if (dna.workspace.contextPolicy) {
        validateWorkspaceContextPolicy(dna.workspace.contextPolicy);
      }
      const persona = dna.workspace.persona
        ? validateWorkspacePersona(dna.workspace.persona)
        : undefined;
      const goals = dna.workspace.goals ? validateWorkspaceGoals(dna.workspace.goals) : undefined;

      let nextId = state.nextId + 1;
      const workspaceId = `${slugify(name, 'workspace')}-${nextId}`;
      if (state.workspaces.some((ws) => ws.workspaceId === workspaceId)) {
        throw new Error(`Workspace ID "${workspaceId}" is already in use.`);
      }
      const workspace: Workspace = {
        workspaceId,
        name,
        niche: dna.workspace.niche,
        tone: dna.workspace.tone,
        archived: false,
        revision: 1,
        status,
        createdAt: now,
        lastActivityAt: now,
        ...(ttlDays !== undefined ? { ttlDays } : {}),
        ...(dna.workspace.templateId ? { templateId: dna.workspace.templateId } : {}),
        ...(dna.workspace.templateProvenance
          ? { templateProvenance: { ...dna.workspace.templateProvenance } }
          : {}),
        ...(dna.workspace.tags?.length ? { tags: [...dna.workspace.tags] } : {}),
        ...(dna.workspace.accent ? { accent: { ...dna.workspace.accent } } : {}),
        ...(dna.workspace.secondaryAccent
          ? { secondaryAccent: { ...dna.workspace.secondaryAccent } }
          : {}),
        ...(slo ? { slo } : {}),
        ...(dna.workspace.contextPolicy
          ? {
              contextPolicy: {
                ...dna.workspace.contextPolicy,
                persistentJustification:
                  dna.workspace.contextPolicy.persistentJustification?.trim() || null,
              },
            }
          : {}),
        ...(persona ? { persona } : {}),
        ...(goals ? { goals } : {}),
      };

      const importedProjects: Project[] = [];
      for (const p of dna.projects) {
        nextId += 1;
        const projectId = `proj-${slugify(p.title, 'project')}-${nextId}`;
        importedProjects.push({
          workspaceId,
          projectId,
          title: p.title,
          brief: p.brief,
          // Imported DNA project plans ALWAYS start cleanly as Draft (never inheriting historical Completed/Active status)
          status: 'Draft',
          archived: false,
          revision: 1,
          origin: null,
          milestones: p.milestones.map((m, i) => ({
            id: `ms-${nextId}-${i + 1}`,
            kind: m.kind,
            date: m.date,
            note: m.note,
          })),
        });
      }

      const allProjects = [...importedProjects, ...state.projects];
      let nextState: CatalogState = {
        ...state,
        nextId,
        workspaces: [...state.workspaces, workspace],
        projects: allProjects,
      };
      if (dna.contract) {
        // Fresh unsigned draft contract bound strictly to the new workspaceId (never imports signatures or old IDs)
        const contract = buildContract(nextState, workspaceId, dna.contract, now, 0, null);
        assertProjectCapacity(contract, allProjects);
        nextState = appendAudit(
          updateWorkspace(
            {
              ...nextState,
              nextId: nextState.nextId + 1,
              contracts: [...contractsOf(nextState), contract],
            },
            { ...workspace, contractId: contract.contractId },
          ),
          {
            at: now,
            workspaceId,
            contractId: contract.contractId,
            action: 'created',
            actor: contract.owner.name,
            detail: `Imported unsigned contract draft (${contract.isolation}) · ${contract.fingerprint}`,
          },
        );
      }
      return {
        state: nextState,
        createdWorkspace: { workspaceId },
        ...(importedProjects[0]
          ? { createdProject: { workspaceId, projectId: importedProjects[0].projectId } }
          : {}),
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
      requireWritableContract(state, workspace.workspaceId);
      const contract = activeContract(state, workspace.workspaceId);
      if (
        contract &&
        state.projects.filter(
          (project) => project.workspaceId === workspace.workspaceId && !project.archived,
        ).length >= contract.resources.maxProjects
      ) {
        throw new Error(`Contract limit reached: ${contract.resources.maxProjects} projects max.`);
      }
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
      if (command.to === 'Active') {
        const contract = activeContract(state, project.workspaceId);
        if (
          contract &&
          state.projects.filter(
            (item) =>
              item.workspaceId === project.workspaceId &&
              !item.archived &&
              item.status === 'Active',
          ).length >= contract.resources.maxActiveProjects
        ) {
          throw new Error(
            `Contract limit reached: ${contract.resources.maxActiveProjects} active projects max.`,
          );
        }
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
      const contract = activeContract(state, project.workspaceId);
      if (contract)
        assertProjectCapacity(
          contract,
          state.projects.map((item) =>
            sameScope(item, command.ref) ? { ...item, archived: false } : item,
          ),
        );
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

export type ContractIsolation = 'shared' | 'isolated' | 'dedicated';
export type ContractStatus = 'active' | 'amended' | 'suspended' | 'terminated';
export interface ContractOwner {
  name: string;
  role: string;
  contact: string;
}
export interface ContractResources {
  maxProjects: number;
  maxActiveProjects: number;
  allowedChannels: string[];
  allowedAgentFamilies: string[];
  storageQuotaMb: number;
}
export interface ContractRetention {
  archiveAfterDays: number | null;
  purgeArchivedAfterDays: number | null;
  keepAuditLog: true;
}
export interface ContractSla {
  approvalMaxHours: number;
  taskSuccessMin: number;
  agentResponseP95Ms: number;
  reviewCadenceDays: number;
}
export interface ContractSignature {
  algorithm: 'ECDSA-P256-SHA256';
  signedAt: string;
  signerLabel: string;
  publicKeyJwk: JsonWebKey;
  signatureBase64: string;
  digestSha256: string;
}
export interface ContractDraft {
  owner: ContractOwner;
  isolation: ContractIsolation;
  effectiveFrom: string;
  resources?: Partial<ContractResources>;
  retention?: Partial<ContractRetention>;
  sla?: Partial<ContractSla>;
}
export interface WorkspaceContract {
  contractId: string;
  schemaVersion: 1;
  amendment: number;
  workspaceId: string;
  owner: ContractOwner;
  isolation: ContractIsolation;
  effectiveFrom: string;
  resources: ContractResources;
  retention: ContractRetention;
  sla: ContractSla;
  createdAt: string;
  status: ContractStatus;
  fingerprint: string;
  signature: ContractSignature | null;
  supersedes: string | null;
}
export interface ContractAuditEntry {
  id: string;
  at: string;
  workspaceId: string;
  contractId: string;
  action: 'created' | 'signed' | 'amended' | 'status-changed' | 'verified' | 'violation';
  actor: string;
  detail: string;
}
export interface AttachContractSignatureCommand {
  type: 'attachContractSignature';
  workspaceId: string;
  contractId: string;
  expected?: number;
  signature: ContractSignature;
}
export const defaultContractResources: ContractResources = {
  maxProjects: 20,
  maxActiveProjects: 5,
  allowedChannels: ['youtube'],
  allowedAgentFamilies: ['research', 'script', 'review'],
  storageQuotaMb: 512,
};
export const defaultContractRetention: ContractRetention = {
  archiveAfterDays: null,
  purgeArchivedAfterDays: null,
  keepAuditLog: true,
};
export const defaultContractSla: ContractSla = {
  approvalMaxHours: 48,
  taskSuccessMin: 0.9,
  agentResponseP95Ms: 8000,
  reviewCadenceDays: 30,
};

function sortContractKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortContractKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([key, item]) => [key, sortContractKeys(item)]),
    );
  }
  return value;
}

export function canonicalContractJson(contract: WorkspaceContract): string {
  const terms = { ...contract };
  const { signature, fingerprint, status, ...canonical } = terms;
  void signature;
  void fingerprint;
  void status;
  return JSON.stringify(sortContractKeys(canonical));
}

export function contractFingerprint(contract: WorkspaceContract): string {
  const json = canonicalContractJson(contract);
  let hash = 0x811c9dc5;
  for (let index = 0; index < json.length; index++) {
    hash = Math.imul(hash ^ json.charCodeAt(index), 0x01000193) >>> 0;
  }
  return `wsc-v1-${hash.toString(16).padStart(8, '0')}`;
}

export function validateContractDraft(draft: ContractDraft): void {
  if (
    ![draft.owner?.name, draft.owner?.role, draft.owner?.contact].every(
      (value) => typeof value === 'string' && value.trim(),
    )
  )
    throw new Error('Contract owner requires name, role and contact.');
  if (!['shared', 'isolated', 'dedicated'].includes(draft.isolation))
    throw new Error('Invalid isolation.');
  if (!isCalendarDay(draft.effectiveFrom))
    throw new Error('Effective date must be a valid calendar day.');
  const resources = { ...defaultContractResources, ...draft.resources };
  const sla = { ...defaultContractSla, ...draft.sla };
  const retention = { ...defaultContractRetention, ...draft.retention };
  const positive = (value: number, label: string) => {
    if (!Number.isSafeInteger(value) || value < 1)
      throw new Error(`${label} must be a positive whole number.`);
  };
  positive(resources.maxProjects, 'Max projects');
  positive(resources.maxActiveProjects, 'Max active projects');
  positive(resources.storageQuotaMb, 'Storage quota');
  if (resources.maxActiveProjects > resources.maxProjects)
    throw new Error('Active project cap exceeds total project cap.');
  for (const list of [resources.allowedChannels, resources.allowedAgentFamilies]) {
    if (!Array.isArray(list) || !list.every((value) => typeof value === 'string' && value.trim()))
      throw new Error('Allowlist entries must be nonempty strings.');
  }
  if (!(sla.taskSuccessMin > 0 && sla.taskSuccessMin <= 1))
    throw new Error('Task success minimum must be within (0, 1].');
  positive(sla.approvalMaxHours, 'Approval hours');
  positive(sla.agentResponseP95Ms, 'Response P95');
  positive(sla.reviewCadenceDays, 'Review cadence');
  if (retention.archiveAfterDays !== null) positive(retention.archiveAfterDays, 'Archive days');
  if (retention.purgeArchivedAfterDays !== null)
    positive(retention.purgeArchivedAfterDays, 'Purge days');
  if (
    retention.purgeArchivedAfterDays !== null &&
    retention.archiveAfterDays !== null &&
    retention.purgeArchivedAfterDays < retention.archiveAfterDays
  )
    throw new Error('Purge days cannot be shorter than archive days.');
  if (retention.keepAuditLog !== true) throw new Error('Contract audit retention is required.');
}

export function contractsOf(state: CatalogState): WorkspaceContract[] {
  return Array.isArray(state.contracts) ? state.contracts : [];
}
export function auditOf(state: CatalogState): ContractAuditEntry[] {
  return Array.isArray(state.audit) ? state.audit : [];
}
export function activeContract(
  state: CatalogState,
  workspaceId: string,
): WorkspaceContract | undefined {
  const workspace = findWorkspace(state, workspaceId);
  if (!workspace?.contractId) return undefined;
  return contractsOf(state).find(
    (contract) =>
      contract?.contractId === workspace.contractId && contract.workspaceId === workspaceId,
  );
}
export function contractHistory(state: CatalogState, workspaceId: string): WorkspaceContract[] {
  return contractsOf(state)
    .filter((contract) => contract?.workspaceId === workspaceId)
    .sort((a, b) => b.amendment - a.amendment);
}
export function contractAllowsEdits(state: CatalogState, workspaceId: string): boolean {
  const workspace = findWorkspace(state, workspaceId);
  if (!workspace || workspace.archived) return false;
  if (!workspace.contractId) return true;
  const contract = activeContract(state, workspaceId);
  try {
    if (!contract || contract.status !== 'active' || contract.schemaVersion !== 1) return false;
    validateContractDraft(contract);
    return contract.fingerprint === contractFingerprint(contract);
  } catch {
    return false;
  }
}
export function contractAllowsChannel(
  state: CatalogState,
  workspaceId: string,
  platformRef: string,
): boolean {
  return (
    contractAllowsEdits(state, workspaceId) &&
    (activeContract(state, workspaceId)?.resources.allowedChannels.includes(platformRef) ?? true)
  );
}
export function contractAllowsAgentFamily(
  state: CatalogState,
  workspaceId: string,
  family: string,
): boolean {
  return (
    contractAllowsEdits(state, workspaceId) &&
    (activeContract(state, workspaceId)?.resources.allowedAgentFamilies.includes(family) ?? true)
  );
}
function requireWritableContract(state: CatalogState, workspaceId: string): void {
  if (!contractAllowsEdits(state, workspaceId)) throw new Error('Workspace contract is read-only.');
}
export function assertProjectCapacity(
  contract: WorkspaceContract,
  projects: readonly Project[],
): void {
  const current = projects.filter(
    (project) => project.workspaceId === contract.workspaceId && !project.archived,
  );
  if (current.length > contract.resources.maxProjects)
    throw new Error('Contract project limit exceeded.');
  if (
    current.filter((project) => project.status === 'Active').length >
    contract.resources.maxActiveProjects
  )
    throw new Error('Contract active project limit exceeded.');
}
function appendAudit(state: CatalogState, entry: Omit<ContractAuditEntry, 'id'>): CatalogState {
  let nextId = state.nextId + 1;
  const audit = auditOf(state);
  const ids = new Set(audit.map((item) => item.id));
  while (ids.has(`aud-${nextId}`)) nextId++;
  return { ...state, nextId, audit: [...audit, { id: `aud-${nextId}`, ...entry }] };
}
function buildContract(
  state: CatalogState,
  workspaceId: string,
  draft: ContractDraft,
  now: string,
  amendment: number,
  supersedes: string | null,
  status: ContractStatus = 'active',
): WorkspaceContract {
  validateContractDraft(draft);
  const resources = { ...defaultContractResources, ...draft.resources };
  const contract: WorkspaceContract = {
    contractId: `wsc-${workspaceId}-a${amendment}-${state.nextId + 1}`,
    schemaVersion: 1,
    amendment,
    workspaceId,
    supersedes,
    status,
    owner: {
      name: draft.owner.name.trim(),
      role: draft.owner.role.trim(),
      contact: draft.owner.contact.trim(),
    },
    resources: {
      ...resources,
      allowedChannels: [...new Set(resources.allowedChannels.map((item) => item.trim()))].sort(),
      allowedAgentFamilies: [
        ...new Set(resources.allowedAgentFamilies.map((item) => item.trim())),
      ].sort(),
    },
    retention: { ...defaultContractRetention, ...draft.retention, keepAuditLog: true },
    sla: { ...defaultContractSla, ...draft.sla },
    isolation: draft.isolation,
    effectiveFrom: draft.effectiveFrom,
    createdAt: now,
    fingerprint: '',
    signature: null,
  };
  if (draft.effectiveFrom > now.slice(0, 10))
    throw new Error('Future contract activation is not supported.');
  return { ...contract, fingerprint: contractFingerprint(contract) };
}

async function contractDigest(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
export async function signContractLocal(
  contract: WorkspaceContract,
  signerLabel: string,
  now = new Date().toISOString(),
): Promise<ContractSignature> {
  if (!signerLabel.trim()) throw new Error('Signer label is required.');
  requireWorkspaceTime(now);
  if (contract.fingerprint !== contractFingerprint(contract))
    throw new Error('Contract fingerprint mismatch.');
  const bytes = new TextEncoder().encode(canonicalContractJson(contract));
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'sign',
    'verify',
  ]);
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    keys.privateKey,
    bytes,
  );
  return {
    algorithm: 'ECDSA-P256-SHA256',
    signedAt: now,
    signerLabel: signerLabel.trim(),
    publicKeyJwk: await crypto.subtle.exportKey('jwk', keys.publicKey),
    signatureBase64: btoa(String.fromCharCode(...new Uint8Array(signature))),
    digestSha256: await contractDigest(bytes),
  };
}
export interface ContractVerification {
  fingerprintOk: boolean;
  digestOk: boolean;
  signatureOk: boolean;
}
export async function verifyContractLocal(
  contract: WorkspaceContract,
): Promise<ContractVerification> {
  const result = { fingerprintOk: false, digestOk: false, signatureOk: false };
  try {
    result.fingerprintOk = contract.fingerprint === contractFingerprint(contract);
    const signature = contract.signature;
    if (!signature || signature.algorithm !== 'ECDSA-P256-SHA256' || !signature.signerLabel.trim())
      return result;
    if (requireWorkspaceTime(signature.signedAt) < contract.createdAt) return result;
    const bytes = new TextEncoder().encode(canonicalContractJson(contract));
    result.digestOk = signature.digestSha256 === (await contractDigest(bytes));
    const jwk = signature.publicKeyJwk;
    if (jwk.kty !== 'EC' || jwk.crv !== 'P-256' || jwk.d !== undefined) return result;
    const raw = Uint8Array.from(atob(signature.signatureBase64), (character) =>
      character.charCodeAt(0),
    );
    if (raw.length !== 64) return result;
    const publicKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    result.signatureOk = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      raw,
      bytes,
    );
  } catch {
    // Invalid or unavailable cryptographic material never verifies.
  }
  return result;
}
async function attachContractSignature(
  state: CatalogState,
  command: AttachContractSignatureCommand,
): Promise<CommandResult> {
  const workspace = requireWorkspace(state, command.workspaceId);
  if (command.expected !== undefined)
    checkRevision(workspace.revision, command.expected, 'workspace');
  const current = activeContract(state, workspace.workspaceId);
  if (
    !current ||
    current.contractId !== command.contractId ||
    current.signature ||
    !['active', 'suspended'].includes(current.status)
  )
    throw new Error('Contract cannot receive this signature.');
  const signature = structuredClone(command.signature);
  const candidate = { ...current, signature };
  const result = await verifyContractLocal(candidate);
  if (!result.fingerprintOk || !result.digestOk || !result.signatureOk)
    throw new Error('Contract signature verification failed.');
  const next = updateWorkspace(
    {
      ...state,
      contracts: contractsOf(state).map((item) =>
        item.contractId === current.contractId ? candidate : item,
      ),
    },
    { ...workspace, revision: workspace.revision + 1 },
  );
  return {
    state: appendAudit(next, {
      at: signature.signedAt,
      workspaceId: workspace.workspaceId,
      contractId: current.contractId,
      action: 'signed',
      actor: signature.signerLabel,
      detail: 'Local ECDSA P-256 integrity signature verified.',
    }),
  };
}

export type HealthState = 'healthy' | 'warning' | 'critical' | 'unknown';
export type HealthDimensionId = 'overdue' | 'connections' | 'runs' | 'approvals' | 'cost';

export interface WorkspaceSloPolicy {
  agentResponseP95Ms: number;
  taskSuccessMin: number;
  approvalMaxHours: number;
  costSpikeWarning: number;
  costSpikeCritical: number;
  overdueCriticalDays: number;
}

export const defaultWorkspaceSlo: Readonly<WorkspaceSloPolicy> = Object.freeze({
  agentResponseP95Ms: 8000,
  taskSuccessMin: 0.9,
  approvalMaxHours: 48,
  costSpikeWarning: 3,
  costSpikeCritical: 5,
  overdueCriticalDays: 7,
});

function validateWorkspaceSlo(overrides: Partial<WorkspaceSloPolicy> = {}): WorkspaceSloPolicy {
  const policy = { ...defaultWorkspaceSlo, ...overrides };
  if (
    !Number.isFinite(policy.taskSuccessMin) ||
    policy.taskSuccessMin <= 0 ||
    policy.taskSuccessMin > 1
  ) {
    throw new Error('taskSuccessMin must be within (0, 1].');
  }
  for (const key of [
    'agentResponseP95Ms',
    'approvalMaxHours',
    'overdueCriticalDays',
    'costSpikeWarning',
    'costSpikeCritical',
  ] as const) {
    if (!Number.isFinite(policy[key]) || policy[key] <= 0) {
      throw new Error(`${key} must be a finite positive number.`);
    }
  }
  if (policy.costSpikeCritical <= policy.costSpikeWarning) {
    throw new Error('costSpikeCritical must be greater than costSpikeWarning.');
  }
  return policy;
}

export function resolveWorkspaceSlo(
  overrides?: Partial<WorkspaceSloPolicy>,
): WorkspaceSloPolicy | null {
  try {
    return validateWorkspaceSlo(overrides);
  } catch {
    return null;
  }
}

export interface RunHealthSample {
  outcome: 'succeeded' | 'failed' | 'other';
  durationMs: number | null;
  costUsd: number | null;
  startedAt: string | null;
}

export interface ApprovalHealthSample {
  pending: boolean;
  createdAt: string | null;
  resolvedAt: string | null;
}

export interface ConnectionHealthSample {
  assessment: 'operational' | 'attention-required' | 'restricted' | 'blocked' | 'unknown';
}

export interface HealthDimensionReport {
  id: HealthDimensionId;
  state: HealthState;
  evidence: string;
  recommendation: string | null;
}

export interface HealthAlert {
  key: string;
  dimension: HealthDimensionId;
  severity: 'warning' | 'critical';
  message: string;
}

export interface WorkspaceHealthReport {
  workspaceId: string;
  state: HealthState;
  healthyCount: number;
  knownCount: number;
  dimensions: HealthDimensionReport[];
  alerts: HealthAlert[];
}

export function percentile(values: readonly number[], p: number): number | null {
  if (!Number.isFinite(p) || p < 0 || p > 1) return null;
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)];
}

function liveMilestoneProjects(state: CatalogState, workspaceId: string): Project[] {
  if (
    !state.workspaces.some(
      (workspace) => workspace.workspaceId === workspaceId && !workspace.archived,
    )
  )
    return [];
  return state.projects.filter(
    (project) =>
      project.workspaceId === workspaceId &&
      !project.archived &&
      project.status !== 'Completed' &&
      project.status !== 'Cancelled',
  );
}

export function overdueMilestones(state: CatalogState, workspaceId: string, today: string) {
  if (!isCalendarDay(today)) throw new Error('Health evaluation requires a valid YYYY-MM-DD day.');
  const now = Date.parse(today);
  return liveMilestoneProjects(state, workspaceId)
    .flatMap((project) =>
      project.milestones
        .filter((milestone) => isCalendarDay(milestone.date) && Date.parse(milestone.date) < now)
        .map((milestone) => ({
          projectTitle: project.title,
          milestone,
          daysLate: Math.round((now - Date.parse(milestone.date)) / WORKSPACE_DAY_MS),
        })),
    )
    .sort(
      (a, b) =>
        b.daysLate - a.daysLate ||
        a.projectTitle.localeCompare(b.projectTitle) ||
        a.milestone.id.localeCompare(b.milestone.id),
    );
}

export interface WorkspaceHealthInput {
  state: CatalogState;
  workspaceId: string;
  today: string;
  nowIso: string;
  runs: readonly RunHealthSample[];
  approvals: readonly ApprovalHealthSample[];
  connections: readonly ConnectionHealthSample[];
  slo?: Partial<WorkspaceSloPolicy>;
  /** False when a review owner cannot enumerate or timestamp its pending records. */
  approvalCoverageComplete?: boolean;
}

function measuredNumber(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value >= 0;
}

export function evaluateWorkspaceHealth(input: WorkspaceHealthInput): WorkspaceHealthReport {
  const workspace = findWorkspace(input.state, input.workspaceId);
  const slo = resolveWorkspaceSlo({ ...workspace?.slo, ...input.slo });
  const now = parseStrictUtcMs(input.nowIso);
  if (!Number.isFinite(now)) throw new Error('Health evaluation requires a valid UTC timestamp.');
  if (!isCalendarDay(input.today))
    throw new Error('Health evaluation requires a valid YYYY-MM-DD day.');
  if (!workspace || workspace.archived || !slo) {
    const evidence =
      !workspace || workspace.archived
        ? 'Workspace unavailable or archived.'
        : 'Saved SLO policy is invalid.';
    return {
      workspaceId: input.workspaceId,
      state: 'unknown',
      healthyCount: 0,
      knownCount: 0,
      dimensions: (['overdue', 'connections', 'runs', 'approvals', 'cost'] as const).map((id) => ({
        id,
        state: 'unknown',
        evidence,
        recommendation: slo ? null : 'Review and save the SLO policy.',
      })),
      alerts: [],
    };
  }
  const dimensions: HealthDimensionReport[] = [];
  const alerts: HealthAlert[] = [];
  function add(
    id: HealthDimensionId,
    state: HealthState,
    evidence: string,
    recommendation: string | null,
  ) {
    dimensions.push({ id, state, evidence, recommendation });
    if (state === 'warning' || state === 'critical') {
      alerts.push({
        key: `${input.workspaceId}:${id}:${state}`,
        dimension: id,
        severity: state,
        message: recommendation ? `${evidence} ${recommendation}` : evidence,
      });
    }
  }

  // The catalog records milestone target dates, not individual completion receipts.
  const milestones = liveMilestoneProjects(input.state, input.workspaceId).flatMap(
    (project) => project.milestones,
  );
  const invalidDates = milestones.filter((milestone) => !isCalendarDay(milestone.date)).length;
  const late = overdueMilestones(input.state, input.workspaceId, input.today);
  const overdueState: HealthState = late.length
    ? late[0].daysLate >= slo.overdueCriticalDays
      ? 'critical'
      : 'warning'
    : invalidDates
      ? 'unknown'
      : 'healthy';
  add(
    'overdue',
    overdueState,
    `${late.length} overdue of ${milestones.length - invalidDates} dated milestone targets${late.length ? `; oldest ${late[0].daysLate} days (${late[0].projectTitle})` : ''}${invalidDates ? `; ${invalidDates} invalid dates` : ''}.`,
    overdueState === 'healthy' ? null : 'Review target dates in Calendar.',
  );

  const total = input.connections.length;
  const blocked = input.connections.filter(
    (connection) => connection.assessment === 'blocked',
  ).length;
  const restricted = input.connections.filter(
    (connection) => connection.assessment === 'restricted',
  ).length;
  const attention = input.connections.filter(
    (connection) => connection.assessment === 'attention-required',
  ).length;
  const operational = input.connections.filter(
    (connection) => connection.assessment === 'operational',
  ).length;
  const unknown = total - blocked - restricted - attention - operational;
  const connectionState: HealthState =
    total && blocked + restricted === total
      ? 'critical'
      : blocked || restricted || attention
        ? 'warning'
        : !total || unknown
          ? 'unknown'
          : 'healthy';
  add(
    'connections',
    connectionState,
    total
      ? `${operational}/${total} destinations operational; ${blocked} blocked, ${restricted} restricted, ${attention} need attention, ${unknown} unknown (local simulation).`
      : 'No scoped destinations configured.',
    connectionState === 'healthy' ? null : 'Review Connected Channels.',
  );

  const datedRuns = input.runs.flatMap((run) => {
    const time = parseStrictUtcMs(run.startedAt);
    return Number.isFinite(time) && time <= now ? [{ run, time }] : [];
  });
  const undatedRuns = input.runs.filter((run) => !Number.isFinite(parseStrictUtcMs(run.startedAt)));
  const missingRunDates = undatedRuns.filter((run) => run.outcome !== 'other').length;
  const week = datedRuns.filter(({ time }) => now - time <= 7 * WORKSPACE_DAY_MS);
  const decided = week.filter(({ run }) => run.outcome !== 'other');
  const failed = decided.filter(({ run }) => run.outcome === 'failed').length;
  const successes = decided.length - failed;
  const successRate = decided.length ? successes / decided.length : null;
  const durations = decided.flatMap(({ run }) =>
    run.outcome === 'succeeded' && measuredNumber(run.durationMs) ? [run.durationMs] : [],
  );
  const p95 = percentile(durations, 0.95);
  const runState: HealthState =
    (successRate !== null && successRate < 0.5) ||
    (p95 !== null && p95 > 2 * slo.agentResponseP95Ms)
      ? 'critical'
      : (successRate !== null && successRate < slo.taskSuccessMin) ||
          (p95 !== null && p95 > slo.agentResponseP95Ms)
        ? 'warning'
        : successRate === null ||
            p95 === null ||
            durations.length < successes ||
            missingRunDates > 0
          ? 'unknown'
          : 'healthy';
  add(
    'runs',
    runState,
    `${successRate === null ? 'No decided runs' : `${successes}/${decided.length} succeeded (${(successRate * 100).toFixed(1)}%); ${failed} failed`} in 7 days; successful-run duration p95 ${p95 === null ? 'unavailable' : `${Math.round(p95)} ms`} (${durations.length}/${successes} timed successes). ${week.length - decided.length} other runs; ${input.runs.length - datedRuns.length} undated/future records excluded (${missingRunDates} decided without dates).`,
    runState === 'healthy' ? null : 'Inspect Runs & Observability.',
  );

  const pending = input.approvals.filter((approval) => approval.pending);
  const ages = pending.flatMap((approval) => {
    const time = parseStrictUtcMs(approval.createdAt);
    return Number.isFinite(time) && time <= now ? [(now - time) / 3_600_000] : [];
  });
  const oldestHours = ages.length ? Math.max(...ages) : null;
  const complete = input.approvalCoverageComplete !== false && ages.length === pending.length;
  const approvalState: HealthState =
    oldestHours !== null && oldestHours >= 2 * slo.approvalMaxHours
      ? 'critical'
      : oldestHours !== null && oldestHours > slo.approvalMaxHours
        ? 'warning'
        : complete
          ? 'healthy'
          : 'unknown';
  add(
    'approvals',
    approvalState,
    `${pending.length} pending requests; oldest ${oldestHours === null ? 'unavailable' : `${oldestHours.toFixed(1)} h`}; ${ages.length}/${pending.length} ages available.${input.approvalCoverageComplete === false ? ' AI approval requests only; production handoff age coverage unavailable.' : ''}`,
    approvalState === 'healthy' ? null : 'Review pending approvals in their owner module.',
  );

  // Compare observed settled costs with a median daily baseline. Missing costs never count as zero.
  const prior = datedRuns.filter(
    ({ time }) => now - time > 7 * WORKSPACE_DAY_MS && now - time <= 35 * WORKSPACE_DAY_MS,
  );
  const byDay = new Map<string, number>();
  for (const { run, time } of prior) {
    if (!measuredNumber(run.costUsd)) continue;
    const day = new Date(time).toISOString().slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + run.costUsd);
  }
  const costedWeek = week.filter(({ run }) => measuredNumber(run.costUsd));
  const costedPrior = prior.filter(({ run }) => measuredNumber(run.costUsd));
  const last7 = costedWeek.reduce((sum, { run }) => sum + run.costUsd!, 0);
  const daily = [...byDay.values()].sort((a, b) => a - b);
  const baseline = daily.length
    ? ((daily[Math.floor((daily.length - 1) / 2)] + daily[Math.ceil((daily.length - 1) / 2)]) / 2) *
      7
    : null;
  if (
    !costedWeek.length ||
    costedWeek.length !== week.length ||
    costedPrior.length !== prior.length ||
    undatedRuns.some((run) => run.outcome !== 'other' || measuredNumber(run.costUsd)) ||
    daily.length < 7 ||
    baseline === null ||
    baseline <= 0 ||
    !Number.isFinite(baseline) ||
    !Number.isFinite(last7) ||
    !Number.isFinite(last7 / baseline)
  ) {
    add(
      'cost',
      'unknown',
      `Settled cost coverage: ${costedWeek.length}/${week.length} recent runs; ${costedPrior.length}/${prior.length} prior runs across ${daily.length} observed baseline days. A complete dated sample and positive baseline across at least 7 prior days are required.`,
      'Review settled cost telemetry in Models.',
    );
  } else {
    const ratio = last7 / baseline;
    const costState: HealthState =
      ratio >= slo.costSpikeCritical
        ? 'critical'
        : ratio >= slo.costSpikeWarning
          ? 'warning'
          : 'healthy';
    add(
      'cost',
      costState,
      `$${last7.toFixed(2)} settled for runs started in 7 days vs $${baseline.toFixed(2)} estimated baseline (×${ratio.toFixed(2)}; ${daily.length} prior days, local simulation).`,
      costState === 'healthy' ? null : 'Review settled costs in Models.',
    );
  }

  const knownCount = dimensions.filter(({ state }) => state !== 'unknown').length;
  const healthyCount = dimensions.filter(({ state }) => state === 'healthy').length;
  const state: HealthState = dimensions.some((dimension) => dimension.state === 'critical')
    ? 'critical'
    : dimensions.some((dimension) => dimension.state === 'warning')
      ? 'warning'
      : !knownCount
        ? 'unknown'
        : knownCount < dimensions.length
          ? 'warning'
          : 'healthy';
  return { workspaceId: input.workspaceId, state, healthyCount, knownCount, dimensions, alerts };
}
// ── Workspace DNA v1: Versioned portable profile (template, NOT a full backup) ──
export interface WorkspaceDnaV1 {
  schemaVersion: 1;
  kind: 'vas-workspace-dna';
  exportedAt: string;
  workspace: {
    name: string;
    niche: string;
    tone: WorkspaceTone;
    status: WorkspaceStatus;
    ttlDays: number | null;
    templateId?: string;
    templateProvenance?: WorkspaceTemplateProvenance;
    tags?: string[];
    accent?: WorkspaceAccent;
    secondaryAccent?: WorkspaceAccent;
    slo?: Partial<WorkspaceSloPolicy>;
    contextPolicy?: WorkspaceContextPolicy;
    persona?: WorkspacePersona;
    goals?: WorkspaceGoal[];
  };
  contract: ContractDraft | null;
  projects: {
    title: string;
    brief: string;
    status: ProjectStatus;
    milestones: { kind: MilestoneKind; date: string; note: string }[];
  }[];
}

export interface ForkWorkspacePreview {
  readonly sourceWorkspaceId: string;
  readonly sourceName: string;
  readonly sourceRevision: number;
  readonly suggestedName: string;
  readonly targetStatus: 'disposable';
  readonly defaultTtlDays: number;
  readonly projectCount: number;
  readonly resetToDraftCount: number;
  readonly willCopy: readonly string[];
  readonly willOmit: readonly string[];
}

export function previewForkWorkspace(
  state: CatalogState,
  workspaceId: string,
  customName?: string,
): ForkWorkspacePreview {
  const source = requireWorkspace(state, workspaceId);
  const baseName = (customName?.trim() || `${source.name} (fork)`).slice(0, 80);
  let suggestedName = baseName;
  let n = 2;
  while (
    state.workspaces.some((ws) => ws.name.trim().toLowerCase() === suggestedName.toLowerCase())
  ) {
    suggestedName = `${baseName} ${n++}`;
  }
  const activeProjects = state.projects.filter(
    (p) => p.workspaceId === source.workspaceId && !p.archived,
  );
  const resetToDraftCount = activeProjects.filter((p) => p.status !== 'Draft').length;
  const willCopy: string[] = [
    `Workspace profile (${source.niche}, ${source.tone}) as disposable sandbox (${DEFAULT_DISPOSABLE_TTL_DAYS}d TTL)`,
    `${activeProjects.length} non-archived project plan(s) with fresh IDs and date-only milestones (all reset to Draft)`,
  ];
  if (source.slo) willCopy.push('Workspace SLO thresholds');
  if (source.contextPolicy) willCopy.push('Workspace context lifetime policy');
  if (source.persona || source.goals?.length) {
    willCopy.push(`Workspace persona and ${source.goals?.length ?? 0} goal definition(s)`);
  }
  const willOmit: string[] = [
    'Signed workspace contracts, signatures, and contract audit history',
    'Completed/Active execution statuses, Calendar windows, and Publishing receipts/authorizations',
    'Connected channel bindings, credentials, AI grants/runs, and private cross-scope memory',
    'Series episode reservations, News signal promotions, and archived projects',
  ];
  return {
    sourceWorkspaceId: source.workspaceId,
    sourceName: source.name,
    sourceRevision: source.revision,
    suggestedName,
    targetStatus: 'disposable',
    defaultTtlDays: DEFAULT_DISPOSABLE_TTL_DAYS,
    projectCount: activeProjects.length,
    resetToDraftCount,
    willCopy,
    willOmit,
  };
}

export interface WorkspaceDnaImportPreview {
  readonly valid: boolean;
  readonly errors: readonly string[];
  readonly destinationName: string;
  readonly destinationStatus: WorkspaceStatus;
  readonly projectCount: number;
  readonly milestoneCount: number;
  readonly hasContractDraft: boolean;
  readonly hasPersona: boolean;
  readonly goalCount: number;
  readonly omittedNote: readonly string[];
}

export function previewWorkspaceDnaImport(
  state: CatalogState,
  dna: WorkspaceDnaV1,
  options: { name: string; status: WorkspaceStatus; ttlDays?: number },
): WorkspaceDnaImportPreview {
  const errors: string[] = [];
  const name = options.name.trim();
  if (!name) errors.push('Enter a destination workspace name.');
  else if (name.length > 80)
    errors.push('Destination workspace name must be at most 80 characters.');
  else if (state.workspaces.some((ws) => ws.name.trim().toLowerCase() === name.toLowerCase())) {
    errors.push(`A workspace named "${name}" already exists (check Archive if hidden).`);
  }
  if (!Object.hasOwn(workspaceTransitions, options.status)) {
    errors.push('Destination workspace status is invalid.');
  }
  if (options.status === 'disposable') {
    const ttl = options.ttlDays ?? DEFAULT_DISPOSABLE_TTL_DAYS;
    if (!validTtlDays(ttl)) {
      errors.push(`TTL must be a whole number of days between 1 and ${WORKSPACE_TTL_MAX_DAYS}.`);
    }
  }
  if (dna.projects.length > MAX_DNA_PROJECTS) {
    errors.push(`DNA cannot import more than ${MAX_DNA_PROJECTS} projects.`);
  }
  if (dna.contract) {
    try {
      validateContractDraft(dna.contract);
      const maxP = dna.contract.resources?.maxProjects;
      if (typeof maxP === 'number' && dna.projects.length > maxP) {
        errors.push(
          `Imported project count (${dna.projects.length}) exceeds the DNA contract maximum (${maxP}).`,
        );
      }
    } catch (e) {
      errors.push(`contract: ${e instanceof Error ? e.message : 'invalid'}`);
    }
  }
  const milestoneCount = dna.projects.reduce((sum, p) => sum + p.milestones.length, 0);
  return {
    valid: errors.length === 0,
    errors,
    destinationName: name || dna.workspace.name,
    destinationStatus: options.status,
    projectCount: dna.projects.length,
    milestoneCount,
    hasContractDraft: Boolean(dna.contract),
    hasPersona: Boolean(dna.workspace.persona),
    goalCount: dna.workspace.goals?.length ?? 0,
    omittedNote: [
      'All imported projects start cleanly as Draft with newly allocated canonical IDs.',
      'Contract (if included) is created as a fresh unsigned draft bound to the new workspace.',
      'No signatures, credentials, channel bindings, Calendar bookings, Publishing receipts, AI grants, or episode reservations are imported.',
    ],
  };
}

function hasDangerousKeys(value: unknown, depth = 0): boolean {
  if (depth > 16 || !value || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    return value.some((item) => hasDangerousKeys(item, depth + 1));
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') return true;
    if (hasDangerousKeys((value as Record<string, unknown>)[key], depth + 1)) return true;
  }
  return false;
}

export function exportWorkspaceDna(state: CatalogState, workspaceId: string): WorkspaceDnaV1 {
  const ws = findWorkspace(state, workspaceId);
  if (!ws) throw new Error('Workspace not found.');
  const contract = activeContract(state, workspaceId);
  return {
    schemaVersion: 1,
    kind: 'vas-workspace-dna',
    exportedAt: new Date().toISOString(),
    workspace: {
      name: ws.name,
      niche: ws.niche,
      tone: ws.tone,
      status: ws.status ?? 'active',
      ttlDays: ws.ttlDays ?? null,
      ...(ws.templateId ? { templateId: ws.templateId } : {}),
      ...(ws.templateProvenance ? { templateProvenance: { ...ws.templateProvenance } } : {}),
      ...(ws.tags?.length ? { tags: [...ws.tags] } : {}),
      ...(ws.accent ? { accent: { ...ws.accent } } : {}),
      ...(ws.secondaryAccent ? { secondaryAccent: { ...ws.secondaryAccent } } : {}),
      ...(ws.slo ? { slo: { ...ws.slo } } : {}),
      ...(ws.contextPolicy ? { contextPolicy: { ...ws.contextPolicy } } : {}),
      ...(ws.persona
        ? { persona: { ...ws.persona, constraints: [...ws.persona.constraints] } }
        : {}),
      ...(ws.goals ? { goals: ws.goals.map((g) => ({ ...g })) } : {}),
    },
    contract: contract
      ? {
          owner: { ...contract.owner },
          isolation: contract.isolation,
          effectiveFrom: contract.effectiveFrom,
          resources: {
            ...contract.resources,
            allowedChannels: [...contract.resources.allowedChannels],
            allowedAgentFamilies: [...contract.resources.allowedAgentFamilies],
          },
          retention: { ...contract.retention },
          sla: { ...contract.sla },
        }
      : null,
    projects: state.projects
      .filter((p) => p.workspaceId === workspaceId && !p.archived)
      .map((p) => ({
        title: p.title,
        brief: p.brief,
        status: p.status,
        milestones: p.milestones.map((m) => ({ kind: m.kind, date: m.date, note: m.note })),
      })),
  };
}

export function parseWorkspaceDna(
  text: string,
): { ok: true; dna: WorkspaceDnaV1 } | { ok: false; errors: string[] } {
  if (typeof text !== 'string' || !text.trim()) {
    return { ok: false, errors: ['Paste or upload a Workspace DNA JSON document.'] };
  }
  if (text.length > MAX_DNA_JSON_BYTES) {
    return {
      ok: false,
      errors: [`DNA payload exceeds the maximum allowed size (${MAX_DNA_JSON_BYTES / 1024} KB).`],
    };
  }
  const errors: string[] = [];
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['Invalid JSON.'] };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['DNA must be a JSON object.'] };
  }
  if (hasDangerousKeys(raw)) {
    return { ok: false, errors: ['DNA contains forbidden prototype/constructor keys.'] };
  }
  const d = raw as Record<string, unknown>;
  if (d.schemaVersion !== 1) errors.push('schemaVersion must be 1.');
  if (d.kind !== 'vas-workspace-dna') errors.push('kind must be "vas-workspace-dna".');
  const exportedAt =
    typeof d.exportedAt === 'string' && Number.isFinite(parseStrictUtcMs(d.exportedAt))
      ? d.exportedAt
      : new Date().toISOString();

  const w = d.workspace as Record<string, unknown> | undefined;
  let normalizedWorkspace: WorkspaceDnaV1['workspace'] | null = null;
  if (!w || typeof w !== 'object' || Array.isArray(w)) {
    errors.push('workspace section is required.');
  } else {
    const wName = typeof w.name === 'string' ? w.name.trim() : '';
    const wNiche = typeof w.niche === 'string' ? w.niche.trim() : '';
    if (!wName || wName.length > 80) errors.push('workspace.name is required (max 80 chars).');
    if (!wNiche || wNiche.length > 160) errors.push('workspace.niche is required (max 160 chars).');
    if (!workspaceTones.includes(w.tone as WorkspaceTone))
      errors.push('workspace.tone is invalid.');
    if (!Object.hasOwn(workspaceTransitions, w.status as string)) {
      errors.push('workspace.status is invalid.');
    }
    let ttlDays: number | null = null;
    if (w.ttlDays !== null && w.ttlDays !== undefined) {
      if (typeof w.ttlDays !== 'number' || !validTtlDays(w.ttlDays)) {
        errors.push(`workspace.ttlDays must be null or an integer 1–${WORKSPACE_TTL_MAX_DAYS}.`);
      } else {
        ttlDays = w.ttlDays;
      }
    }
    let slo: WorkspaceSloPolicy | undefined;
    if (w.slo !== undefined && w.slo !== null) {
      if (typeof w.slo !== 'object' || Array.isArray(w.slo)) {
        errors.push('workspace.slo must be an object.');
      } else {
        try {
          slo = validateWorkspaceSlo({
            ...defaultWorkspaceSlo,
            ...(w.slo as Partial<WorkspaceSloPolicy>),
          });
        } catch (e) {
          errors.push(`workspace.slo: ${e instanceof Error ? e.message : 'invalid'}`);
        }
      }
    }
    let contextPolicy: WorkspaceContextPolicy | undefined;
    if (w.contextPolicy !== undefined && w.contextPolicy !== null) {
      try {
        validateWorkspaceContextPolicy(w.contextPolicy as WorkspaceContextPolicy);
        const cp = w.contextPolicy as WorkspaceContextPolicy;
        contextPolicy = {
          defaultLifetime: cp.defaultLifetime,
          ttlMinutes: cp.ttlMinutes,
          reviewCadenceDays: cp.reviewCadenceDays,
          persistentJustification: cp.persistentJustification?.trim() || null,
        };
      } catch (e) {
        errors.push(`workspace.contextPolicy: ${e instanceof Error ? e.message : 'invalid'}`);
      }
    }
    let persona: WorkspacePersona | undefined;
    if (w.persona !== undefined && w.persona !== null) {
      try {
        persona = validateWorkspacePersona(w.persona);
      } catch (e) {
        errors.push(`workspace.persona: ${e instanceof Error ? e.message : 'invalid'}`);
      }
    }
    let goals: WorkspaceGoal[] | undefined;
    if (w.goals !== undefined && w.goals !== null) {
      try {
        goals = validateWorkspaceGoals(w.goals);
      } catch (e) {
        errors.push(`workspace.goals: ${e instanceof Error ? e.message : 'invalid'}`);
      }
    }
    const templateId =
      typeof w.templateId === 'string' && w.templateId.trim() && w.templateId.trim().length <= 64
        ? w.templateId.trim()
        : undefined;
    let templateProvenance: WorkspaceTemplateProvenance | undefined;
    if (w.templateProvenance !== undefined && w.templateProvenance !== null) {
      try {
        templateProvenance = validateTemplateProvenance(w.templateProvenance);
      } catch (e) {
        errors.push(`workspace.templateProvenance: ${e instanceof Error ? e.message : 'invalid'}`);
      }
    }
    let tags: string[] | undefined;
    if (w.tags !== undefined && w.tags !== null) {
      try {
        const normalized = normalizeWorkspaceTags(w.tags as string[]);
        if (normalized.length) tags = normalized;
      } catch (e) {
        errors.push(`workspace.tags: ${e instanceof Error ? e.message : 'invalid'}`);
      }
    }
    let accent: WorkspaceAccent | undefined;
    if (w.accent !== undefined && w.accent !== null) {
      try {
        accent = validateWorkspaceAccent(w.accent, 'accent');
      } catch (e) {
        errors.push(`workspace.accent: ${e instanceof Error ? e.message : 'invalid'}`);
      }
    }
    let secondaryAccent: WorkspaceAccent | undefined;
    if (w.secondaryAccent !== undefined && w.secondaryAccent !== null) {
      try {
        secondaryAccent = validateWorkspaceAccent(w.secondaryAccent, 'secondaryAccent');
      } catch (e) {
        errors.push(`workspace.secondaryAccent: ${e instanceof Error ? e.message : 'invalid'}`);
      }
    }
    if (errors.length === 0) {
      normalizedWorkspace = {
        name: wName,
        niche: wNiche,
        tone: w.tone as WorkspaceTone,
        status: w.status as WorkspaceStatus,
        ttlDays,
        ...(templateId ? { templateId } : {}),
        ...(templateProvenance ? { templateProvenance } : {}),
        ...(tags ? { tags } : {}),
        ...(accent ? { accent } : {}),
        ...(secondaryAccent ? { secondaryAccent } : {}),
        ...(slo ? { slo } : {}),
        ...(contextPolicy ? { contextPolicy } : {}),
        ...(persona ? { persona } : {}),
        ...(goals ? { goals } : {}),
      };
    }
  }

  const normalizedProjects: WorkspaceDnaV1['projects'] = [];
  if (!Array.isArray(d.projects)) {
    errors.push('projects must be an array.');
  } else if (d.projects.length > MAX_DNA_PROJECTS) {
    errors.push(`projects exceeds maximum allowed count (${MAX_DNA_PROJECTS}).`);
  } else {
    for (const [i, rawProj] of d.projects.entries()) {
      if (!rawProj || typeof rawProj !== 'object' || Array.isArray(rawProj)) {
        errors.push(`projects[${i}] must be an object.`);
        continue;
      }
      const p = rawProj as Record<string, unknown>;
      const title = typeof p.title === 'string' ? p.title.trim() : '';
      const brief = typeof p.brief === 'string' ? p.brief.trim() : '';
      if (!title || title.length > 140) {
        errors.push(`projects[${i}].title is required (max 140 chars).`);
      }
      if (typeof p.brief !== 'string' || brief.length > 1200) {
        errors.push(`projects[${i}].brief must be a string (max 1200 chars).`);
      }
      if (!projectStatuses.includes(p.status as ProjectStatus)) {
        errors.push(`projects[${i}].status is invalid.`);
      }
      const normalizedMilestones: { kind: MilestoneKind; date: string; note: string }[] = [];
      if (!Array.isArray(p.milestones)) {
        errors.push(`projects[${i}].milestones must be an array.`);
      } else if (p.milestones.length > MAX_DNA_MILESTONES_PER_PROJECT) {
        errors.push(
          `projects[${i}].milestones exceeds maximum allowed count (${MAX_DNA_MILESTONES_PER_PROJECT}).`,
        );
      } else {
        for (const [j, rawMs] of p.milestones.entries()) {
          if (!rawMs || typeof rawMs !== 'object' || Array.isArray(rawMs)) {
            errors.push(`projects[${i}].milestones[${j}] must be an object.`);
            continue;
          }
          const m = rawMs as Record<string, unknown>;
          if (!milestoneKinds.includes(m.kind as MilestoneKind)) {
            errors.push(`projects[${i}].milestones[${j}].kind is invalid.`);
          }
          if (typeof m.date !== 'string' || !isCalendarDay(m.date)) {
            errors.push(`projects[${i}].milestones[${j}].date must be YYYY-MM-DD.`);
          }
          if (typeof m.note !== 'string' || m.note.trim().length > 240) {
            errors.push(`projects[${i}].milestones[${j}].note must be a string (max 240 chars).`);
          }
          normalizedMilestones.push({
            kind: m.kind as MilestoneKind,
            date: String(m.date),
            note: typeof m.note === 'string' ? m.note.trim() : '',
          });
        }
      }
      normalizedProjects.push({
        title,
        brief,
        status: p.status as ProjectStatus,
        milestones: normalizedMilestones,
      });
    }
  }

  let normalizedContract: ContractDraft | null = null;
  if (d.contract !== null && d.contract !== undefined) {
    if (typeof d.contract !== 'object' || Array.isArray(d.contract)) {
      errors.push('contract must be an object or null.');
    } else {
      const c = d.contract as Record<string, unknown>;
      if (
        'signature' in c ||
        'fingerprint' in c ||
        'contractId' in c ||
        'status' in c ||
        'supersedes' in c
      ) {
        errors.push(
          'contract draft must not contain signed/immutable fields (signature, fingerprint, contractId, status, supersedes).',
        );
      } else {
        try {
          const draft = c as unknown as ContractDraft;
          validateContractDraft(draft);
          normalizedContract = {
            owner: {
              name: draft.owner.name.trim(),
              role: draft.owner.role.trim(),
              contact: draft.owner.contact.trim(),
            },
            isolation: draft.isolation,
            effectiveFrom: draft.effectiveFrom,
            ...(draft.resources
              ? {
                  resources: {
                    ...(draft.resources.maxProjects !== undefined
                      ? { maxProjects: draft.resources.maxProjects }
                      : {}),
                    ...(draft.resources.maxActiveProjects !== undefined
                      ? { maxActiveProjects: draft.resources.maxActiveProjects }
                      : {}),
                    ...(draft.resources.storageQuotaMb !== undefined
                      ? { storageQuotaMb: draft.resources.storageQuotaMb }
                      : {}),
                    ...(draft.resources.allowedChannels !== undefined
                      ? {
                          allowedChannels: draft.resources.allowedChannels
                            .map((x) => x.trim())
                            .filter(Boolean),
                        }
                      : {}),
                    ...(draft.resources.allowedAgentFamilies !== undefined
                      ? {
                          allowedAgentFamilies: draft.resources.allowedAgentFamilies
                            .map((x) => x.trim())
                            .filter(Boolean),
                        }
                      : {}),
                  },
                }
              : {}),
            ...(draft.retention ? { retention: { ...draft.retention } } : {}),
            ...(draft.sla ? { sla: { ...draft.sla } } : {}),
          };
        } catch (e) {
          errors.push(`contract: ${e instanceof Error ? e.message : 'invalid'}`);
        }
      }
    }
  }

  if (errors.length || !normalizedWorkspace) return { ok: false, errors };
  return {
    ok: true,
    dna: {
      schemaVersion: 1,
      kind: 'vas-workspace-dna',
      exportedAt,
      workspace: normalizedWorkspace,
      contract: normalizedContract,
      projects: normalizedProjects,
    },
  };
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
/* ═══════════════════════════════════════════════════════════════════════
   DYNAMIC WORKSPACE PALETTE — هوية لونية لكل مساحة عمل
   رقمان (hue + chroma) تشتق منهما كل ألوان الواجهة عبر OKLCH
   ═══════════════════════════════════════════════════════════════════════ */

export interface WorkspaceTheme {
  hue: number;
  chroma: number;
  name: string;
}

export const workspaceThemes = {
  'ai-learning': { hue: 200, chroma: 0.15, name: 'Cyan Focus' },
  'medical-media': { hue: 150, chroma: 0.12, name: 'Medical Green' },
  'empty-sandbox': { hue: 60, chroma: 0.03, name: 'Warm Neutral' },
  'vas-workspace': { hue: 175, chroma: 0.12, name: 'Documentary Teal' },
  'history-atlas': { hue: 80, chroma: 0.13, name: 'Archive Amber' },
  'climate-doc': { hue: 195, chroma: 0.11, name: 'Climate Blue' },
  'studio-talks': { hue: 320, chroma: 0.1, name: 'Studio Magenta' },
} as const satisfies Record<string, WorkspaceTheme>;

export const toneThemes: Record<WorkspaceTone, WorkspaceTheme> = {
  teal: { hue: 175, chroma: 0.12, name: 'Teal' },
  blue: { hue: 235, chroma: 0.13, name: 'Blue' },
  amber: { hue: 80, chroma: 0.13, name: 'Amber' },
  violet: { hue: 300, chroma: 0.12, name: 'Violet' },
  green: { hue: 150, chroma: 0.12, name: 'Green' },
};

export function themeForWorkspace(ws?: Workspace | null): WorkspaceTheme {
  if (ws && !ws.archived) {
    const custom = normalizeAccent(ws.accent);
    if (custom) return { hue: custom.hue, chroma: custom.chroma, name: ws.name };
    const known = Object.hasOwn(workspaceThemes, ws.workspaceId)
      ? workspaceThemes[ws.workspaceId as keyof typeof workspaceThemes]
      : undefined;
    if (known) return known;
    const byTone = workspaceTones.includes(ws.tone) ? toneThemes[ws.tone] : toneThemes.teal;
    return { ...byTone, name: ws.name };
  }
  return { ...toneThemes.teal };
}

export function secondaryThemeForWorkspace(ws?: Workspace | null): WorkspaceTheme | null {
  if (!ws || ws.archived) return null;
  const custom = normalizeAccent(ws.secondaryAccent);
  if (!custom) return null;
  return { hue: custom.hue, chroma: custom.chroma, name: `${ws.name} (secondary)` };
}

export function paletteVars(
  t: WorkspaceTheme,
  secondary?: WorkspaceTheme | null,
): Record<string, string> {
  return {
    '--accent-h': String(t.hue),
    '--accent-c': String(t.chroma),
    ...(secondary
      ? { '--accent-2-h': String(secondary.hue), '--accent-2-c': String(secondary.chroma) }
      : {}),
  };
}

export function paletteStyle(t: WorkspaceTheme, secondary?: WorkspaceTheme | null): string {
  const base = `--accent-h:${t.hue};--accent-c:${t.chroma};`;
  return secondary
    ? `${base}--accent-2-h:${secondary.hue};--accent-2-c:${secondary.chroma};`
    : base;
}

export function workspacePaletteStyle(ws?: Workspace | null): string {
  if (!ws) return '';
  return paletteStyle(themeForWorkspace(ws), secondaryThemeForWorkspace(ws));
}

export function themeSwatch(t: Pick<WorkspaceTheme, 'hue' | 'chroma'>, lightness = 0.75): string {
  return `oklch(${lightness} ${t.chroma} ${t.hue})`;
}

/* ═══════════════════════════════════════════════════════════════════════
   WSC-02 SLICE 1 & 2 — REAL NON-MUTATING DRY-RUN & CLONE PROJECTIONS
   Executes the EXACT canonical validation + createWorkspace transaction
   probe against a detached snapshot without mutating CatalogState.
   ═══════════════════════════════════════════════════════════════════════ */

export interface CreationDryRunInput {
  readonly name: string;
  readonly niche: string;
  readonly tone?: WorkspaceTone;
  readonly tags?: readonly string[];
  readonly accent?: WorkspaceAccent;
  readonly secondaryAccent?: WorkspaceAccent;
  readonly baseTemplate: WorkspaceTemplate | null;
  readonly parts?: Partial<TemplateParts>;
  readonly governanceSource?: WorkspaceTemplate | null;
  readonly governanceSourceId?: string | null;
  readonly governanceOverrides?: GovernanceFieldOverrides;
  readonly workspaceKind?: WorkspaceStatus;
  readonly ttlDays?: number;
  readonly referenceDay: string;
  readonly nowIso: string;
}

export interface CreationDryRunReceipt {
  readonly valid: boolean;
  readonly compatibility: EffectiveCreationPlan['compatibility'];
  readonly fingerprintKey: string;
  readonly referenceDay: string;
  readonly catalogNextId: number;
  readonly catalogWorkspaceCount: number;
  readonly appliedCounts: {
    readonly projects: number;
    readonly milestones: number;
    readonly specialtyTasks: number;
    readonly tags: number;
    readonly hasUnsignedContract: boolean;
  };
  readonly skippedParts: readonly ('projects' | 'channels' | 'agents' | 'governance')[];
  readonly issues: readonly CreationPlanIssue[];
  readonly unavailableChecks: readonly string[];
  readonly plan: EffectiveCreationPlan;
  readonly noticeEn: string;
  readonly noticeAr: string;
}

export function runCreationDryRun(
  state: CatalogState,
  input: CreationDryRunInput,
): CreationDryRunReceipt {
  const catalogRevision = `${state.nextId}:${state.workspaces.length}:${state.workspaces.map((w) => w.revision).join(',')}`;
  const plan = resolveEffectiveCreationPlan({
    baseTemplate: input.baseTemplate,
    parts: input.parts,
    governanceSource: input.governanceSource,
    governanceSourceId: input.governanceSourceId,
    governanceOverrides: input.governanceOverrides,
    workspaceKind: input.workspaceKind,
    ttlDays: input.ttlDays,
    referenceDay: input.referenceDay,
    catalogRevision,
  });

  const issues: CreationPlanIssue[] = [...plan.issues];

  // Canonical name validation
  const nameCheck = validateWorkspaceName(state, input.name);
  if (!nameCheck.valid) {
    issues.push({
      code: `name:${nameCheck.code}`,
      severity: 'error',
      field: 'name',
      messageEn: nameCheck.messageEn,
      messageAr: nameCheck.messageAr,
    });
  } else if (nameCheck.status === 'warning') {
    issues.push({
      code: `name:${nameCheck.code}`,
      severity: 'warning',
      field: 'name',
      messageEn: nameCheck.messageEn,
      messageAr: nameCheck.messageAr,
    });
  }

  // Canonical niche validation
  const effectiveNiche = input.niche.trim() || plan.effectiveTemplate?.defaultNiche || '';
  if (!effectiveNiche) {
    issues.push({
      code: 'niche-empty',
      severity: 'error',
      field: 'niche',
      messageEn: 'Enter a niche description for the workspace.',
      messageAr: 'أدخل وصفًا لمجال مساحة العمل.',
    });
  } else if (WORKSPACE_CONTROL_CHARS_RE.test(effectiveNiche)) {
    issues.push({
      code: 'niche-control-chars',
      severity: 'error',
      field: 'niche',
      messageEn: 'Niche description contains unsupported control characters.',
      messageAr: 'وصف المجال يحتوي على رموز تحكم غير صالحة.',
    });
  } else if (
    visibleCharCount(effectiveNiche) > MAX_WORKSPACE_NICHE ||
    effectiveNiche.length > MAX_WORKSPACE_NICHE * 3
  ) {
    issues.push({
      code: 'niche-too-long',
      severity: 'error',
      field: 'niche',
      messageEn: `Niche description must be at most ${MAX_WORKSPACE_NICHE} characters.`,
      messageAr: `يجب ألا يتجاوز وصف المجال ${MAX_WORKSPACE_NICHE} حرفًا.`,
    });
  }

  // Canonical tags & accents validation
  let normalizedTags: string[] = [];
  if (input.tags?.length) {
    try {
      normalizedTags = normalizeWorkspaceTags(input.tags);
    } catch (err) {
      issues.push({
        code: 'tags-invalid',
        severity: 'error',
        field: 'tags',
        messageEn: err instanceof Error ? err.message : 'Workspace tags are invalid.',
        messageAr: err instanceof Error ? err.message : 'الوسوم المدخلة غير صالحة.',
      });
    }
  }
  if (input.accent) {
    try {
      validateWorkspaceAccent(input.accent, 'accent');
    } catch (err) {
      issues.push({
        code: 'accent-invalid',
        severity: 'error',
        field: 'accent',
        messageEn: err instanceof Error ? err.message : 'Primary accent is invalid.',
        messageAr: err instanceof Error ? err.message : 'اللون الأساسي غير صالح.',
      });
    }
  }
  if (input.secondaryAccent) {
    try {
      validateWorkspaceAccent(input.secondaryAccent, 'secondaryAccent');
    } catch (err) {
      issues.push({
        code: 'secondary-accent-invalid',
        severity: 'error',
        field: 'accent',
        messageEn: err instanceof Error ? err.message : 'Secondary accent is invalid.',
        messageAr: err instanceof Error ? err.message : 'اللون الثانوي غير صالح.',
      });
    }
  }

  // Execute real non-mutating createWorkspace transaction probe on current catalog snapshot
  let probedProjects = plan.seedPlan?.projectCount ?? 0;
  let probedMilestones = plan.seedPlan?.totalMilestoneCount ?? 0;
  let probedHasContract = Boolean(plan.contractDraft);

  if (!issues.some((i) => i.severity === 'error')) {
    try {
      const tpl = plan.effectiveTemplate;
      const probeCmd: Command = {
        type: 'createWorkspace',
        name: input.name,
        niche: effectiveNiche,
        tone: input.tone,
        status: input.workspaceKind ?? 'active',
        ttlDays: input.workspaceKind === 'disposable' ? input.ttlDays : undefined,
        now: input.nowIso,
        today: input.referenceDay,
        ...(tpl
          ? tpl.isCustom || plan.isDerived
            ? { customTemplate: tpl, templateId: tpl.templateId }
            : { templateId: tpl.templateId }
          : {}),
        ...(plan.provenance ? { templateProvenance: plan.provenance } : {}),
        ...(plan.contractDraft
          ? { contract: plan.contractDraft, attachTemplateContract: true }
          : {}),
        ...(normalizedTags.length ? { tags: normalizedTags } : {}),
        ...(input.accent ? { accent: input.accent } : {}),
        ...(input.secondaryAccent ? { secondaryAccent: input.secondaryAccent } : {}),
      };
      const probeResult = applyCommand(state, probeCmd);
      const createdId = probeResult.createdWorkspace?.workspaceId;
      if (createdId) {
        const createdProjs = probeResult.state.projects.filter((p) => p.workspaceId === createdId);
        probedProjects = createdProjs.length;
        probedMilestones = createdProjs.reduce((sum, p) => sum + p.milestones.length, 0);
        const createdContract = activeContract(probeResult.state, createdId);
        probedHasContract = Boolean(createdContract && createdContract.signature === null);
      }
    } catch (err) {
      issues.push({
        code: 'transaction-probe-failed',
        severity: 'error',
        field: 'template',
        messageEn: err instanceof Error ? err.message : 'Creation validation failed.',
        messageAr: err instanceof Error ? err.message : 'تعذّر التحقق من معاملة الإنشاء.',
      });
    }
  }

  const hasError = issues.some((i) => i.severity === 'error');
  const hasWarning = issues.some((i) => i.severity === 'warning');
  const fullFingerprint = `${plan.fingerprintKey}:${nameCheck.trimmed.toLowerCase()}:${effectiveNiche}:${normalizedTags.join('|')}`;

  return {
    valid: !hasError,
    compatibility: hasError ? 'incompatible' : hasWarning ? 'warning' : 'compatible',
    fingerprintKey: fullFingerprint,
    referenceDay: input.referenceDay,
    catalogNextId: state.nextId,
    catalogWorkspaceCount: state.workspaces.length,
    appliedCounts: {
      projects: probedProjects,
      milestones: probedMilestones,
      specialtyTasks: plan.seedPlan?.specialtyTaskCount ?? 0,
      tags: normalizedTags.length,
      hasUnsignedContract: probedHasContract,
    },
    skippedParts: plan.skippedParts,
    issues,
    unavailableChecks: plan.unavailableChecks,
    plan,
    noticeEn:
      'Local non-mutating dry-run only — no workspace created, no contract signed, no calendar slot reserved.',
    noticeAr:
      'تحقق محلي غير مُعدِّل فقط — لم تُنشأ مساحة عمل، ولم يُوقَّع عقد، ولم يُحجز موعد في التقويم.',
  };
}

function truncateToVisibleChars(text: string, maxChars: number): string {
  if (maxChars <= 0) return '';
  if (visibleCharCount(text) <= maxChars) return text;
  if (graphemeSegmenter) {
    let out = '';
    let count = 0;
    for (const seg of graphemeSegmenter.segment(text)) {
      if (count >= maxChars) break;
      out += (seg as { segment: string }).segment;
      count += 1;
    }
    return out.trimEnd();
  }
  return [...text].slice(0, maxChars).join('').trimEnd();
}

/**
 * Derive an editable, guaranteed-unique clone workspace name respecting Unicode graphemes and MAX_WORKSPACE_NAME.
 * Reserves space for the suffix BEFORE truncating so duplicate disambiguation always terminates cleanly.
 */
export function deriveUniqueCloneName(
  state: Pick<CatalogState, 'workspaces'>,
  sourceName: string,
  suffix = '(copy)',
): string {
  const cleanSource = sourceName.trim() || 'Workspace';
  const cleanSuffix = suffix.trim() || '(copy)';
  for (let n = 1; n <= 500; n++) {
    const tail = n === 1 ? ` ${cleanSuffix}` : ` ${cleanSuffix} ${n}`;
    const tailLen = visibleCharCount(tail);
    const maxBase = Math.max(1, MAX_WORKSPACE_NAME - tailLen);
    const base = truncateToVisibleChars(cleanSource, maxBase);
    const candidate = `${base}${tail}`.trim();
    if (validateWorkspaceName(state, candidate).valid) {
      return candidate;
    }
  }
  // Bounded deterministic fallback guaranteed to terminate
  const fallbackTail = ` #${state.workspaces.length + 1}`;
  const base = truncateToVisibleChars(
    cleanSource,
    Math.max(1, MAX_WORKSPACE_NAME - visibleCharCount(fallbackTail)),
  );
  return `${base}${fallbackTail}`;
}

/**
 * Build a validated, safe WorkspaceDnaV1 clone projection from an existing non-archived workspace.
 * Never copies signed contracts, credentials, active jobs, approvals, calendar bookings, or live publishing state.
 */
export function buildCloneDnaProjection(
  state: CatalogState,
  workspaceId: string,
  includeProjects: boolean,
): WorkspaceDnaV1 {
  const ws = findWorkspace(state, workspaceId);
  if (!ws) throw new Error('Source workspace no longer exists.');
  if (ws.archived) throw new Error('Archived workspaces cannot be cloned directly.');
  const exported = exportWorkspaceDna(state, workspaceId);
  const projected: WorkspaceDnaV1 = {
    ...exported,
    // Clone mode NEVER carries contracts, signatures, credentials, approvals, or bookings
    contract: null,
    projects: includeProjects ? exported.projects : [],
  };
  const verified = parseWorkspaceDna(JSON.stringify(projected));
  if (!verified.ok) {
    throw new Error(`Clone projection failed canonical validation: ${verified.errors.join(' ')}`);
  }
  return verified.dna;
}
