import type { ProductionSession } from '../integration/session';
import { ScriptWorkspace } from '../script/workspace.svelte';
import {
  applyCommand,
  findProject,
  findWorkspace,
  projectKey,
  sameScope,
  seedCatalog,
  type CatalogState,
  type Command,
  type CommandResult,
  type EpisodeOption,
  type NewsStory,
  type Project,
  type ProjectRef,
} from './catalog';
import {
  applyBundleImport,
  exportProjectBundle,
  type ApplyBundleImportOptions,
  type ApplyBundleImportResult,
  type ProjectBundleV1,
} from './bundle';
import {
  promoteInboxItemToProject,
  removeInboxItem,
  saveStoryToInbox,
  workspaceInboxItems,
  type PromoteInboxPayload,
  type PromoteInboxResult,
  type SaveInboxResult,
  type WorkspaceInboxItem,
} from './inbox';
import {
  createSeededScopedRunwaySchedules,
  projectRunwayCalendarEntries,
  upsertScopedRunwaySchedule,
  type RunwayCalendarEntry,
  type ScopedRunwaySchedule,
} from './runway-calendar';
import { browser } from '$app/environment';
import { expiredWorkspaces, /* …البقية كما هي */ } from './catalog';



export class WorkspaceRegistry {
  data = $state.raw<CatalogState>(seedCatalog());
  inbox = $state.raw<WorkspaceInboxItem[]>([]);
  runwaySchedules = $state.raw<ScopedRunwaySchedule[]>(createSeededScopedRunwaySchedules());
  recent = $state.raw<ProjectRef[]>([
    { workspaceId: 'vas-workspace', projectId: 'vsa-ep1-production' },
    { workspaceId: 'medical-media', projectId: 'ct-windowing-guide' },
  ]);
  changed = $state(false);
  private scriptKeys = new Map<string, object>();

  runwayCalendar(workspaceId?: string, displayZone = 'UTC'): RunwayCalendarEntry[] {
    return projectRunwayCalendarEntries(this.data, this.runwaySchedules, workspaceId, displayZone);
  }
const STORAGE_KEY = 'vas.workspace-catalog.v1';

function loadCatalog(): CatalogState {
  if (!browser) return seedCatalog(); // حماية SSR/البناء المسبق
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedCatalog();
    const parsed = JSON.parse(raw) as CatalogState;
    if (!Array.isArray(parsed.workspaces) || !Array.isArray(parsed.projects) ||
        typeof parsed.nextId !== 'number') return seedCatalog();
    return parsed;
  } catch { return seedCatalog(); }
}

// داخل الصنف WorkspaceRegistry:
data = $state.raw<CatalogState>(loadCatalog()); // ← كان seedCatalog()

persist(): void {
  if (!browser) return;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data)); } catch { /* تجاهل */ }
}

sweep(nowIso = new Date().toISOString()): CommandResult | null {
  if (expiredWorkspaces(this.data, nowIso).length === 0) return null; // لا ضجيج كل دقيقة
  return this.dispatch({ type: 'sweepWorkspaceTtl', now: nowIso });
}

visit(ref: ProjectRef): void {
  // ↓ اللمس قبل Early-return الموجود، حتى تتجددActivity عند تكرار الزيارة
  this.dispatch({ type: 'touchWorkspace', workspaceId: ref.workspaceId, now: new Date().toISOString() });
  if (this.recent[0] && sameScope(this.recent[0], ref)) return;
  const next = [ref, ...this.recent.filter((item) => !sameScope(item, ref))].slice(0, 8);
  this.recent = next;
}
  syncScopedRunwaySchedule(scope: ProjectRef, schedule: ScopedRunwaySchedule | null): void {
    const prev = this.runwaySchedules.find(
      (item) => item.workspaceId === scope.workspaceId && item.projectId === scope.projectId,
    );
    const empty = !schedule || (!schedule.plan.tasks.length && !schedule.plan.milestones.length);
    if (empty && !prev) return;
    if (
      !empty &&
      prev &&
      prev.revision === schedule.revision &&
      prev.plan.tasks.length === schedule.plan.tasks.length &&
      prev.plan.milestones.length === schedule.plan.milestones.length &&
      prev.result.finish === schedule.result.finish
    ) {
      return;
    }
    this.runwaySchedules = upsertScopedRunwaySchedule(this.runwaySchedules, schedule, scope);
  }

  inboxFor(workspaceId: string): WorkspaceInboxItem[] {
    return workspaceInboxItems(this.inbox, workspaceId);
  }

  saveStory(workspaceId: string, story: NewsStory): SaveInboxResult {
    const result = saveStoryToInbox(this.data, this.inbox, workspaceId, story);
    this.inbox = result.items;
    if (!result.alreadySaved) {
      this.changed = true;
    }
    return result;
  }

  removeInbox(workspaceId: string, signalId: string): void {
    this.inbox = removeInboxItem(this.inbox, workspaceId, signalId);
    this.changed = true;
  }

  promoteInbox(
    payload: PromoteInboxPayload,
    episodes: readonly EpisodeOption[] = [],
  ): PromoteInboxResult {
    const result = promoteInboxItemToProject(this.data, this.inbox, payload, episodes);
    this.data = result.catalog;
    this.inbox = result.items;
    this.changed = true;
    this.visit(result.project);
    return result;
  }

  visit(ref: ProjectRef): void {
    if (this.recent[0] && sameScope(this.recent[0], ref)) return;
    const next = [ref, ...this.recent.filter((item) => !sameScope(item, ref))].slice(0, 8);
    this.recent = next;
  }

  markChanged(): void {
    if (!this.changed) this.changed = true;
  }

  scriptKey(ref: ProjectRef): object {
    const composite = projectKey(ref);
    let token = this.scriptKeys.get(composite);
    if (!token) {
      token = {};
      this.scriptKeys.set(composite, token);
    }
    return token;
  }

  scriptFor(session: ProductionSession, project: Project): ScriptWorkspace {
    return session.retain(
      () =>
        new ScriptWorkspace({
          workspaceId: project.workspaceId,
          projectId: project.projectId,
          title: project.title,
          brief: project.brief,
          seriesId: project.origin?.seriesId ?? null,
        }),
      this.scriptKey(project),
    );
  }

  peekScript(session: ProductionSession, project: Project): ScriptWorkspace | null {
    const composite = projectKey(project);
    if (!this.scriptKeys.has(composite)) return null;
    return this.scriptFor(session, project);
  }

  exportBundle(session: ProductionSession, ref: ProjectRef): ProjectBundleV1 {
    const workspace = findWorkspace(this.data, ref.workspaceId);
    const project = findProject(this.data, ref);
    if (!workspace || !project) {
      throw new Error('Unable to locate workspace or project for bundle export.');
    }
    const existingScript = this.peekScript(session, project);
    return exportProjectBundle(
      workspace,
      project,
      existingScript ? existingScript.exportSnapshot() : null,
    );
  }

  importBundle(
    session: ProductionSession,
    bundle: ProjectBundleV1,
    options: ApplyBundleImportOptions,
    episodes: readonly EpisodeOption[] = [],
  ): ApplyBundleImportResult {
    const result = applyBundleImport(this.data, bundle, options, episodes);
    if (result.skipped || !result.importedProject) {
      return result;
    }
    this.data = result.catalog;
    this.changed = true;
    this.visit(result.importedProject);
    if (result.importedScript) {
      const script = this.scriptFor(session, result.importedProject);
      script.loadSnapshot(result.importedScript);
    }
    return result;
  }

  dispatch(command: Command, episodes: readonly EpisodeOption[] = []): CommandResult {
    const result = applyCommand(this.data, command, episodes);
    this.data = result.state;
    this.changed = true;
    if (result.createdProject) {
      this.visit(result.createdProject);
    }
    return result;
  }
}

export function workspaceRegistry(session: ProductionSession): WorkspaceRegistry {
  return session.owner(WorkspaceRegistry);
}
