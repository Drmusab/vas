import type { ProductionSession } from '../integration/session';
import { parseStrictUtcMs } from '../calendar/time';
import { ScriptWorkspace } from '../script/workspace.svelte';
import {
  applyCommand,
  activeContract,
  assertProjectCapacity,
  contractAllowsEdits,
  signContractLocal,
  verifyContractLocal,
  findProject,
  findWorkspace,
  isCalendarDay,
  milestoneKinds,
  normalizeWorkspaceTags,
  projectKey,
  projectStatuses,
  sameScope,
  seedCatalog,
  ttlDaysRemaining,
  validateTemplateProvenance,
  validateWorkspaceAccent,
  validateWorkspaceGoals,
  validateWorkspacePersona,
  workspaceTones,
  workspaceTransitions,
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
const storageKey = 'vas.workspace-catalog.v1';

function isStoredCatalog(state: CatalogState | null): state is CatalogState {
  if (
    !state ||
    !Number.isSafeInteger(state.nextId) ||
    state.nextId < 0 ||
    !Array.isArray(state.workspaces) ||
    !Array.isArray(state.projects)
  )
    return false;
  const ids = new Set<string>();
  for (const workspace of state.workspaces) {
    if (
      !workspace ||
      typeof workspace.workspaceId !== 'string' ||
      !workspace.workspaceId ||
      ids.has(workspace.workspaceId) ||
      typeof workspace.name !== 'string' ||
      typeof workspace.niche !== 'string' ||
      !workspaceTones.includes(workspace.tone) ||
      typeof workspace.archived !== 'boolean' ||
      !Number.isSafeInteger(workspace.revision) ||
      workspace.revision < 1 ||
      (workspace.status !== undefined && !Object.hasOwn(workspaceTransitions, workspace.status)) ||
      (workspace.status === 'disposable' &&
        !workspace.archived &&
        ttlDaysRemaining(workspace, workspace.lastActivityAt ?? workspace.createdAt ?? '') === null)
    )
      return false;
    if (workspace.persona !== undefined) {
      try {
        validateWorkspacePersona(workspace.persona);
      } catch {
        return false;
      }
    }
    if (workspace.goals !== undefined) {
      try {
        validateWorkspaceGoals(workspace.goals);
      } catch {
        return false;
      }
    }
    if (workspace.tags !== undefined) {
      try {
        normalizeWorkspaceTags(workspace.tags);
      } catch {
        return false;
      }
    }
    if (workspace.accent !== undefined) {
      try {
        validateWorkspaceAccent(workspace.accent, 'accent');
      } catch {
        return false;
      }
    }
    if (workspace.secondaryAccent !== undefined) {
      try {
        validateWorkspaceAccent(workspace.secondaryAccent, 'secondaryAccent');
      } catch {
        return false;
      }
    }
    if (workspace.templateProvenance !== undefined) {
      try {
        validateTemplateProvenance(workspace.templateProvenance);
      } catch {
        return false;
      }
    }
    ids.add(workspace.workspaceId);
  }
  const projects = new Set<string>();
  for (const project of state.projects) {
    if (
      !project ||
      !ids.has(project.workspaceId) ||
      typeof project.projectId !== 'string' ||
      typeof project.title !== 'string' ||
      typeof project.brief !== 'string' ||
      typeof project.archived !== 'boolean' ||
      !projectStatuses.includes(project.status) ||
      !Number.isSafeInteger(project.revision) ||
      project.revision < 1 ||
      !Array.isArray(project.milestones) ||
      !project.milestones.every(
        (item) =>
          item &&
          typeof item.id === 'string' &&
          milestoneKinds.includes(item.kind) &&
          isCalendarDay(item.date) &&
          typeof item.note === 'string',
      ) ||
      (project.origin !== null &&
        (!project.origin ||
          typeof project.origin.seriesId !== 'string' ||
          typeof project.origin.seasonId !== 'string' ||
          typeof project.origin.episodeId !== 'string'))
    )
      return false;
    const key = projectKey(project);
    if (projects.has(key)) return false;
    projects.add(key);
  }
  return true;
}

export class WorkspaceRegistry {
  data = $state.raw<CatalogState>(seedCatalog());
  inbox = $state.raw<WorkspaceInboxItem[]>([]);
  runwaySchedules = $state.raw<ScopedRunwaySchedule[]>(createSeededScopedRunwaySchedules());
  recent = $state.raw<ProjectRef[]>([
    { workspaceId: 'vas-workspace', projectId: 'vsa-ep1-production' },
    { workspaceId: 'medical-media', projectId: 'ct-windowing-guide' },
  ]);
  changed = $state(false);
  persistenceIssue = $state('');
  lifecycleNow = $state('');
  acknowledgedAlerts = $state.raw<string[]>([]);
  autoArchived = $state.raw<readonly { workspaceId: string; revision: number }[]>([]);
  private storage: Storage | null = null;
  private lastSaved: string | null = null;
  private persistedCatalog = this.data;
  private scriptKeys = new Map<string, object>();

  ackAlert(key: string): void {
    if (!this.acknowledgedAlerts.includes(key)) {
      this.acknowledgedAlerts = [...this.acknowledgedAlerts, key];
    }
  }

  isAlertAcked(key: string): boolean {
    return this.acknowledgedAlerts.includes(key);
  }

  hydrate(storage: Storage): void {
    try {
      this.lastSaved = storage.getItem(storageKey);
      if (this.lastSaved !== null) {
        const state = JSON.parse(this.lastSaved) as CatalogState | null;
        if (!isStoredCatalog(state)) throw new Error('Invalid workspace catalog.');
        this.data = state;
      }
      this.persistedCatalog = this.data;
      this.storage = storage;
    } catch {
      this.persistenceIssue =
        'The saved catalog could not be loaded. Changes will stay in this tab.';
    }
  }

  persist(state: CatalogState): void {
    if (!this.storage || state === this.persistedCatalog) return;
    try {
      if (this.lastSaved !== this.storage.getItem(storageKey)) {
        this.persistenceIssue =
          'The catalog changed in another tab. Reload to use the saved version.';
        return;
      }
      const next = JSON.stringify(state);
      this.storage.setItem(storageKey, next);
      this.lastSaved = next;
      this.persistedCatalog = state;
      this.persistenceIssue = '';
    } catch {
      this.persistenceIssue = 'The catalog could not be saved. Changes will stay in this tab.';
    }
  }

  hasUnsavedChanges(): boolean {
    return this.changed || this.data !== this.persistedCatalog;
  }

  sweep(now = new Date().toISOString()): void {
    this.lifecycleNow = now;
    const { autoArchived } = this.dispatch({ type: 'sweepWorkspaceTtl', now });
    if (autoArchived?.length) {
      this.autoArchived = [
        ...this.autoArchived,
        ...autoArchived.map(({ workspaceId }) => ({
          workspaceId,
          revision: findWorkspace(this.data, workspaceId)!.revision,
        })),
      ];
    }
  }

  touch(workspaceId: string, now = new Date().toISOString()): void {
    const workspace = findWorkspace(this.data, workspaceId);
    if (!workspace || workspace.archived || workspace.status !== 'disposable') return;
    // Coalesce bursts of navigation and input into one activity write per minute.
    const elapsed = parseStrictUtcMs(now) - parseStrictUtcMs(workspace.lastActivityAt);
    if (elapsed >= 0 && elapsed < 60_000) return;
    this.dispatch({ type: 'touchWorkspace', workspaceId, now });
  }

  runwayCalendar(workspaceId?: string, displayZone = 'UTC'): RunwayCalendarEntry[] {
    return projectRunwayCalendarEntries(this.data, this.runwaySchedules, workspaceId, displayZone);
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
    this.touch(ref.workspaceId);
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
    const workspaceId = result.importedProject.workspaceId;
    if (!contractAllowsEdits(this.data, workspaceId))
      throw new Error('Workspace contract is read-only.');
    const contract = activeContract(this.data, workspaceId);
    if (contract) assertProjectCapacity(contract, result.catalog.projects);
    this.data = result.catalog;
    this.changed = true;
    this.visit(result.importedProject);
    if (result.importedScript) {
      const script = this.scriptFor(session, result.importedProject);
      script.loadSnapshot(result.importedScript);
    }
    return result;
  }

  async signActiveContract(workspaceId: string) {
    const workspace = findWorkspace(this.data, workspaceId);
    const contract = activeContract(this.data, workspaceId);
    if (!workspace || !contract) throw new Error('Workspace contract is unavailable.');
    const signature = await signContractLocal(contract, contract.owner.name);
    const state = this.data;
    const result = await applyCommand(state, {
      type: 'attachContractSignature',
      workspaceId,
      contractId: contract.contractId,
      expected: workspace.revision,
      signature,
    });
    if (this.data !== state) throw new Error('Catalog changed during signing. Retry.');
    this.data = result.state;
  }

  async verifyActiveContract(workspaceId: string) {
    const contract = activeContract(this.data, workspaceId);
    if (!contract) throw new Error('Workspace contract is unavailable.');
    const result = await verifyContractLocal(contract);
    if (activeContract(this.data, workspaceId) !== contract)
      throw new Error('Contract changed during verification. Retry.');
    const valid = result.fingerprintOk && result.digestOk && result.signatureOk;
    this.dispatch({
      type: 'recordContractAudit',
      workspaceId,
      contractId: contract.contractId,
      action: 'verified',
      actor: contract.owner.name,
      detail: valid
        ? 'Fingerprint, SHA-256 digest and ECDSA signature verified.'
        : 'Integrity verification incomplete or failed.',
      now: new Date().toISOString(),
    });
    return result;
  }

  dispatch(command: Command, episodes: readonly EpisodeOption[] = []): CommandResult {
    const result = applyCommand(this.data, command, episodes);
    if (result.state === this.data) return result;
    this.data = result.state;
    if (result.createdProject) {
      this.visit(result.createdProject);
    }
    return result;
  }
}

export function workspaceRegistry(session: ProductionSession): WorkspaceRegistry {
  return session.owner(WorkspaceRegistry);
}
