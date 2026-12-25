<script lang="ts">
  import { goto, replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount, untrack } from 'svelte';
  import {
    AlertTriangle,
    Archive,
    ArchiveRestore,
    ArrowLeft,
    ArrowRight,
    Calendar,
    ChevronRight,
    ClipboardCheck,
    Download,
    ExternalLink,
    FilePenLine,
    Film,
    FlaskConical,
    FolderKanban,
    Home,
    Inbox,
    Layers,
    Lightbulb,
    LineChart,
    Pencil,
    Plus,
    Radio,
    Search,
    Send,
    Target,
    Trash2,
    Upload,
    X,
  } from 'lucide-svelte';
  import { appendScopeQuery } from '$lib/data/navigation';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';
  import type { AgentRun } from '$lib/ai-system/domain';
  import { parseStrictUtcMs } from '$lib/calendar/time';
  import { deriveChannelOperationalStatus } from '$lib/channels/engine';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import { ideasSpaces } from '$lib/integration/ideas-spaces.svelte';
  import { researchSpaces } from '$lib/integration/research-spaces.svelte';
  import { loadWorkspaceEpisodes, seriesSpaces } from '$lib/integration/series-spaces.svelte';
  import { productionSession } from '$lib/integration/session';
  import { isFixtureSeriesWorkspaceId } from '$lib/series/context';
  import type { ResearchBrief } from '$lib/types/ideas';
  import {
    calendarAgenda,
    activeContract,
    auditOf,
    contractHistory,
    contractAllowsEdits,
    type ContractDraft,
    type ContractIsolation,
    type ContractVerification,
    canEdit,
    createLatestLoader,
    DEFAULT_DISPOSABLE_TTL_DAYS,
    defaultWorkspaceSlo,
    effectiveWorkspaceState,
    episodeLinkHealth,
    evaluateWorkspaceHealth,
    expiredWorkspaces,
    findProject,
    findWorkspace,
    formatCalendarDay,
    projectStatuses,
    sampleStories,
    resolveWorkspaceSlo,
    transitionAction,
    transitions,
    ttlDaysRemaining,
    WORKSPACE_DAY_MS,
    WORKSPACE_TTL_MAX_DAYS,
    workspaceTransitions,
    type EpisodeOption,
    type ApprovalHealthSample,
    type ConnectionHealthSample,
    type HealthDimensionId,
    type MilestoneKind,
    type NewsStory,
    type Project,
    type ProjectStatus,
    type RunHealthSample,
    type Workspace,
    type WorkspaceStatus,
    type WorkspaceHealthReport,
    type WorkspaceSloPolicy,
    type WorkspaceTone,
    exportWorkspaceDna,
    type WorkspaceDnaV1,
  } from '$lib/workspaces/catalog';
  import type { BundleConflictResolution, ProjectBundleV1 } from '$lib/workspaces/bundle';
  import type { WorkspaceInboxItem } from '$lib/workspaces/inbox';
  import {
    episodeHref,
    portalHref,
    resolvePortalLocation,
    seriesWorkspaceHref,
  } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { getVisualMemory, resumeHref } from '$lib/workspaces/visual-memory';
  import { workspaceTemplates } from '$lib/workspaces/templates';
  import AgendaList from './AgendaList.svelte';
  import CalendarWorkbench from './CalendarWorkbench.svelte';
  import PortalDialog, { type DialogState } from './PortalDialog.svelte';
  import ProjectScript from './ProjectScript.svelte';
  import WorkspaceBadge from './WorkspaceBadge.svelte';
  import './portal.css';

  let { defaultView }: { defaultView?: 'agenda' } = $props();

  const session = productionSession();
  const registry = workspaceRegistry(session);
  const visualMemory = getVisualMemory();
  const ideas = ideasSpaces(session);
  const research = researchSpaces(session);
  const series = seriesSpaces(session);
  const ai = aiSystemWorkspace();
  const channels = channelsWorkspace(session);

  let hydrated = $state(false);
  let search = $state('');
  let dialog = $state<DialogState | null>(null);
  let toast = $state('');
  let actionError = $state('');
  let contractBusy = $state(false);
  let contractVerification = $state<{ id: string; result: ContractVerification } | null>(null);
  let contractAmending = $state<{ id: string; revision: number } | null>(null);
  let expandedStoryId = $state('');
  let homeWorkspaceFilter = $state<'active' | 'archived'>('active');
  let projectStatusFilter = $state<'All' | ProjectStatus>('All');
  // ── Personal Command Center (Home) ─────────────────────────────────
  type HomeMode = 'focus' | 'review' | 'launch' | 'admin';
  const HOME_MODE_KEY = 'vas.home-mode.v1';
  const homeModes: { id: HomeMode; label: string }[] = [
    { id: 'focus', label: 'Focus' },
    { id: 'review', label: 'Review' },
    { id: 'launch', label: 'Launch' },
    { id: 'admin', label: 'Admin' },
  ];
  let homeMode = $state<HomeMode>('focus');

  // استعادة الاختيار المحفوظ (جلسة المتصفح) ثم حفظه عند كل تغيير
  $effect(() => {
    if (!hydrated) return;
    try {
      const saved = localStorage.getItem(HOME_MODE_KEY);
      if (saved === 'focus' || saved === 'review' || saved === 'launch' || saved === 'admin')
        homeMode = saved;
    } catch {
      /* تفضيل اختياري */
    }
  });
  $effect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(HOME_MODE_KEY, homeMode);
    } catch {
      /* تفضيل اختياري */
    }
  });

  // Daily Briefing: جملة واحدة من أعداد حقيقية
  let dailyBriefing = $derived.by(() => {
    const today = registry.lifecycleNow ? registry.lifecycleNow.slice(0, 10) : '';
    const changed = new Set(recentProjects.map((i) => i.workspace.workspaceId)).size;
    const pending = ai.approvalRequests.filter((r) => r.status === 'pending').length;
    const attention = channels.dataset.connections.filter((c) => c.status !== 'connected').length;
    const overdue = today
      ? calendarAgenda(registry.data).filter((e) => e.milestone.date < today).length
      : 0;
    const parts: string[] = [];
    if (changed) parts.push(`${changed} workspace(s) with recent activity`);
    if (pending) parts.push(`${pending} approval(s) awaiting you`);
    if (attention) parts.push(`${attention} connection(s) not connected (local simulation)`);
    if (overdue) parts.push(`${overdue} overdue target(s)`);
    return parts.length
      ? parts.join(' · ')
      : 'All quiet — no pending approvals, overdue targets, or connection issues.';
  });

  // Review Mode: ثلاث قوائم حقيقية
  let pendingApprovals = $derived(ai.approvalRequests.filter((r) => r.status === 'pending'));
  let savedSignals = $derived.by(() =>
    activeWorkspaces.flatMap((ws) =>
      registry
        .inboxFor(ws.workspaceId)
        .filter((i) => i.status === 'saved')
        .map((item) => ({ item, ws })),
    ),
  );
  let overdueAgenda = $derived.by(() => {
    const today = registry.lifecycleNow ? registry.lifecycleNow.slice(0, 10) : '';
    if (!today) return [];
    return calendarAgenda(registry.data)
      .filter((e) => e.milestone.date < today)
      .sort((a, b) => a.milestone.date.localeCompare(b.milestone.date));
  });

  // Admin Mode: صحة + عقود + اتصالات + تخزين (محاكاة محلية)
  let adminStats = $derived.by(() => {
    const contracts = { active: 0, suspended: 0, unsigned: 0, none: 0 };
    for (const ws of activeWorkspaces) {
      const c = activeContract(registry.data, ws.workspaceId);
      if (!c) {
        contracts.none += 1;
        continue;
      }
      if (c.status === 'suspended') contracts.suspended += 1;
      else if (c.status === 'active') {
        contracts.active += 1;
        if (!c.signature) contracts.unsigned += 1;
      }
    }
    const connections = channels.dataset.connections;
    const health = [...healthReports.values()];
    return {
      contracts,
      connected: connections.filter((c) => c.status === 'connected').length,
      totalConnections: connections.length,
      unknownConnections: connections.filter((c) => c.status === 'unknown').length,
      expired: registry.lifecycleNow
        ? expiredWorkspaces(registry.data, registry.lifecycleNow).length
        : 0,
      storage: registry.persistenceIssue
        ? 'issue'
        : registry.hasUnsavedChanges()
          ? 'unsaved'
          : 'saved',
      healthy: health.filter((r) => r.state === 'healthy').length,
      warning: health.filter((r) => r.state === 'warning').length,
      critical: health.filter((r) => r.state === 'critical').length,
    };
  });

  // Next Best Action: خطوة واحدة فقط لكل مساحة عمل، بأولوية صارمة
  type NextAction = {
    workspace: Workspace;
    label: string;
    kind: 'overdue' | 'signal' | 'draft' | 'create' | 'open';
    projectRef?: { workspaceId: string; projectId: string };
    signal?: WorkspaceInboxItem;
  };
  let nextBestActions = $derived.by(() => {
    const today = registry.lifecycleNow ? registry.lifecycleNow.slice(0, 10) : '';
    const agenda = calendarAgenda(registry.data);
    const out: NextAction[] = [];
    for (const ws of activeWorkspaces) {
      const overdue = today
        ? agenda.find((e) => e.workspaceId === ws.workspaceId && e.milestone.date < today)
        : undefined;
      if (overdue) {
        out.push({
          workspace: ws,
          kind: 'overdue',
          label: `Review overdue "${overdue.milestone.kind}" target (${overdue.projectTitle})`,
          projectRef: { workspaceId: overdue.workspaceId, projectId: overdue.projectId },
        });
        continue;
      }
      const signal = registry.inboxFor(ws.workspaceId).find((i) => i.status === 'saved');
      if (signal) {
        out.push({
          workspace: ws,
          kind: 'signal',
          label: `Promote signal "${signal.title}" to a project`,
          signal,
        });
        continue;
      }
      const projects = registry.data.projects.filter(
        (p) => p.workspaceId === ws.workspaceId && !p.archived,
      );
      const draft = projects.find((p) => p.status === 'Draft');
      if (draft) {
        out.push({
          workspace: ws,
          kind: 'draft',
          label: `Continue draft "${draft.title}"`,
          projectRef: { workspaceId: draft.workspaceId, projectId: draft.projectId },
        });
        continue;
      }
      if (projects.length === 0) {
        out.push({
          workspace: ws,
          kind: 'create',
          label: 'Create the first project in this workspace',
        });
        continue;
      }
      out.push({ workspace: ws, kind: 'open', label: 'Resume where you left off' });
    }
    return out;
  });

  function runNextAction(action: NextAction) {
    switch (action.kind) {
      case 'overdue':
      case 'draft':
        if (action.projectRef) void navigate(portalHref(action.projectRef));
        break;
      case 'signal':
        if (action.signal) openPromoteInboxDialog(action.workspace, action.signal);
        break;
      case 'create':
        openNewProjectDialog(action.workspace);
        break;
      default:
        void navigate(resumeHref($visualMemory, registry.data, action.workspace.workspaceId));
    }
  }

  const episodeLoader = createLatestLoader<string, EpisodeOption[] | null>();
  let loadedEpisodesFor = $state('');
  let loadedEpisodes = $state.raw<EpisodeOption[] | null>(null);

  let location = $derived(
    resolvePortalLocation(registry.data, hydrated ? page.url.search : '', defaultView),
  );

  let activeWorkspace = $derived(
    location.kind === 'workspace' ||
      location.kind === 'workspace-projects' ||
      location.kind === 'workspace-agenda' ||
      location.kind === 'project' ||
      location.kind === 'script'
      ? location.workspace
      : undefined,
  );

  let activeProject = $derived(
    location.kind === 'project' || location.kind === 'script' ? location.project : undefined,
  );

  let locationKey = $derived(
    `${location.kind}|${activeWorkspace?.workspaceId ?? ''}|${activeProject?.projectId ?? ''}`,
  );

  let activeWorkspaces = $derived(registry.data.workspaces.filter((ws) => !ws.archived));
  let archivedWorkspaces = $derived(registry.data.workspaces.filter((ws) => ws.archived));
  const healthLabels: Record<HealthDimensionId, string> = {
    overdue: 'Milestone targets',
    connections: 'Connections',
    runs: 'Agent runs',
    approvals: 'Approval age',
    cost: 'Settled cost',
  };
  const sloFields: readonly {
    key: keyof WorkspaceSloPolicy;
    label: string;
    step: string;
    max?: number;
  }[] = [
    { key: 'agentResponseP95Ms', label: 'Successful-run p95 (ms)', step: 'any' },
    { key: 'taskSuccessMin', label: 'Minimum success ratio (0–1)', step: 'any', max: 1 },
    { key: 'approvalMaxHours', label: 'Maximum approval age (hours)', step: 'any' },
    { key: 'overdueCriticalDays', label: 'Critical overdue threshold (days)', step: 'any' },
    { key: 'costSpikeWarning', label: 'Cost warning multiplier', step: 'any' },
    { key: 'costSpikeCritical', label: 'Cost critical multiplier', step: 'any' },
  ];
  let sloEditor = $state<{
    workspaceId: string;
    expected: number;
    values: WorkspaceSloPolicy;
  } | null>(null);

  function settledRunCost(run: AgentRun): number | null {
    if (
      !run.reservationIds.length ||
      new Set(run.reservationIds).size !== run.reservationIds.length
    )
      return null;
    const operationIds = new Set<string>();
    let micros = 0;
    for (const id of run.reservationIds) {
      const reservation = ai.budgetReservations.find((item) => item.id === id);
      if (
        !reservation ||
        reservation.status !== 'settled' ||
        reservation.settledMicrosUsd === null ||
        !Number.isFinite(reservation.settledMicrosUsd) ||
        reservation.settledMicrosUsd < 0
      )
        return null;
      const operation = ai.operationSnapshots.find(
        (item) => item.id === reservation.operationSnapshotId,
      );
      const account = ai.budgetAccounts.find((item) => item.id === reservation.budgetAccountId);
      if (
        operation?.runId !== run.id ||
        operation.workspaceId !== run.workspaceId ||
        account?.workspaceId !== run.workspaceId ||
        operationIds.has(operation.id)
      )
        return null;
      operationIds.add(operation.id);
      micros += reservation.settledMicrosUsd;
    }
    return micros / 1_000_000;
  }

  function runSamples(workspaceId: string, nowIso: string): RunHealthSample[] {
    const now = parseStrictUtcMs(nowIso);
    return ai.runs
      .filter((run) => run.workspaceId === workspaceId)
      .map((run) => {
        const started = parseStrictUtcMs(run.startedAt);
        const completed = parseStrictUtcMs(run.completedAt);
        const durationMs =
          Number.isFinite(started) &&
          Number.isFinite(completed) &&
          completed >= started &&
          completed <= now
            ? completed - started
            : null;
        const outcome =
          completed > now
            ? 'other'
            : run.status === 'failed' ||
                (run.status === 'completed' && run.outputValidity === 'invalid')
              ? 'failed'
              : run.status === 'completed' && run.outputValidity === 'valid'
                ? 'succeeded'
                : 'other';
        return {
          outcome,
          durationMs,
          costUsd: completed > now ? null : settledRunCost(run),
          startedAt: run.startedAt,
        };
      });
  }

  function approvalSamples(workspaceId: string): ApprovalHealthSample[] {
    // ReviewQueue.history requires a destination reference and its handoff manifests have no timestamps.
    // Only the timestamped AI approvals can be projected here; the report marks coverage incomplete.
    const operationIds = new Set(
      ai.operationSnapshots
        .filter((item) => item.workspaceId === workspaceId)
        .map((item) => item.id),
    );
    return ai.approvalRequests
      .filter((request) => operationIds.has(request.operationSnapshotId))
      .map((request) => ({
        pending: request.status === 'pending',
        createdAt: request.requestedAt,
        resolvedAt:
          ai.approvalReceipts.findLast((receipt) => receipt.requestId === request.id)?.reviewedAt ??
          null,
      }));
  }

  function connectionSamples(workspaceId: string): ConnectionHealthSample[] {
    const dataset = channels.dataset;
    const accounts = dataset.accounts.filter((account) =>
      account.workspaceAccessRefs.includes(workspaceId),
    );
    const incidents = dataset.incidents.filter((incident) => incident.workspaceId === workspaceId);
    return dataset.destinations
      .filter((destination) => destination.workspaceAccessRefs.includes(workspaceId))
      .map((destination) => {
        const account = accounts.find((item) => item.id === destination.accountRef);
        const connection = dataset.connections.find(
          (item) => item.id === destination.connectionRef && item.accountRef === account?.id,
        );
        if (!account || !connection || connection.status === 'unknown')
          return { assessment: 'unknown' };
        const publishSnapshot = dataset.capabilitySnapshots.find(
          (item) =>
            item.channelRef === destination.id &&
            item.accountRef === account.id &&
            item.connectionRef === connection.id &&
            item.operation === 'publish',
        );
        const { status } = deriveChannelOperationalStatus({
          destination,
          account,
          connection,
          publishSnapshot,
          openIncidents: incidents,
          clockIso: dataset.evaluationClockIso,
        });
        return {
          assessment:
            status === 'operational' && connection.status !== 'connected' ? 'restricted' : status,
        };
      });
  }

  let healthReports = $derived.by(() => {
    const nowIso = registry.lifecycleNow;
    const reports = new Map<string, WorkspaceHealthReport>();
    if (!nowIso) return reports;
    const candidates =
      location.kind === 'home'
        ? activeWorkspaces
        : location.kind === 'workspace'
          ? [location.workspace]
          : [];
    for (const workspace of candidates) {
      const workspaceId = workspace.workspaceId;
      reports.set(
        workspaceId,
        evaluateWorkspaceHealth({
          state: registry.data,
          workspaceId,
          today: nowIso.slice(0, 10),
          nowIso,
          runs: runSamples(workspaceId, nowIso),
          approvals: approvalSamples(workspaceId),
          connections: connectionSamples(workspaceId),
          approvalCoverageComplete: false,
        }),
      );
    }
    return reports;
  });

  $effect(() => {
    if (sloEditor && sloEditor.workspaceId !== activeWorkspace?.workspaceId) sloEditor = null;
  });

  function editSlo(workspace: Workspace) {
    sloEditor = {
      workspaceId: workspace.workspaceId,
      expected: workspace.revision,
      values: resolveWorkspaceSlo(workspace.slo) ?? { ...defaultWorkspaceSlo },
    };
    actionError = '';
  }

  function saveSlo(event: SubmitEvent) {
    event.preventDefault();
    if (!sloEditor || sloEditor.workspaceId !== activeWorkspace?.workspaceId) return;
    const data = new FormData(event.currentTarget as HTMLFormElement);
    const values = { ...sloEditor.values };
    for (const field of sloFields) values[field.key] = Number(data.get(field.key));
    try {
      registry.dispatch({
        type: 'setWorkspaceSlo',
        workspaceId: sloEditor.workspaceId,
        expected: sloEditor.expected,
        slo: values,
      });
      sloEditor = null;
      actionError = '';
      showToast('Workspace SLO policy saved.');
    } catch (error) {
      actionError = error instanceof Error ? error.message : 'Unable to save the SLO policy.';
    }
  }
  let pendingAutoArchive = $derived(
    archivedWorkspaces.filter(
      (ws) =>
        ws.archivedBy === 'ttl' &&
        registry.autoArchived.some(
          (entry) => entry.workspaceId === ws.workspaceId && entry.revision === ws.revision,
        ),
    ),
  );
  // ── System Health Overview (Home) ───────────────────────────────────
  let systemHealth = $derived.by(() => {
    // 1) صحة مساحات العمل: تقارير حقيقية من evaluateWorkspaceHealth
    const reports = [...healthReports.values()];
    const workspaces = {
      healthy: reports.filter((r) => r.state === 'healthy').length,
      warning: reports.filter((r) => r.state === 'warning').length,
      critical: reports.filter((r) => r.state === 'critical').length,
      unknown:
        activeWorkspaces.length -
        reports.length +
        reports.filter((r) => r.state === 'unknown').length,
    };

    // 2) الاتصالات والحوادث (سجل محلي محاكى — سنصرّح بذلك في الواجهة)
    const connections = channels.dataset.connections;
    const connected = connections.filter((c) => c.status === 'connected').length;
    const unknownConnections = connections.filter((c) => c.status === 'unknown').length;
    const incidents = channels.dataset.incidents.length;

    // 3) الموافقات البشرية المعلّقة والتشغيلات الفاشلة
    const pendingApprovals = ai.approvalRequests.filter((r) => r.status === 'pending').length;
    const failedRuns = ai.runs.filter((r) => r.status === 'failed').length;

    // 4) مساحات العمل القابلة للانتهاء خلال 3 أيام
    const expiringSoon = activeWorkspaces.filter((ws) => {
      const days = ttlDaysRemaining(ws, registry.lifecycleNow);
      return days !== null && days <= 3;
    }).length;

    // 5) إشارات أمنية من العقود: معلّقة (تمنع التحرير) أو غير موقّعة
    let unsignedContracts = 0;
    let suspendedContracts = 0;
    for (const ws of activeWorkspaces) {
      const contract = activeContract(registry.data, ws.workspaceId);
      if (!contract) continue;
      if (contract.status === 'suspended') suspendedContracts += 1;
      else if (contract.status === 'active' && !contract.signature) unsignedContracts += 1;
    }

    // 6) حالة حفظ البيانات محليًا (لا مزامنة سحابية في هذا المشروع)
    const storageState = registry.persistenceIssue
      ? 'critical'
      : registry.hasUnsavedChanges()
        ? 'warning'
        : 'healthy';

    // 7) تنبيهات موحّدة: تنبيهات الصحة الحقيقية + تنبيهات النظام، مع احترام الإقرار
    const extraAlerts: { key: string; severity: 'warning' | 'critical'; message: string }[] = [];
    if (registry.persistenceIssue)
      extraAlerts.push({
        key: 'system:storage',
        severity: 'critical',
        message: registry.persistenceIssue,
      });
    if (suspendedContracts > 0)
      extraAlerts.push({
        key: 'system:suspended-contracts',
        severity: 'critical',
        message: `${suspendedContracts} workspace contract(s) suspended — editing is blocked.`,
      });
    if (incidents > 0)
      extraAlerts.push({
        key: 'system:incidents',
        severity: 'warning',
        message: `${incidents} channel incident(s) open (local simulation).`,
      });
    if (failedRuns > 0)
      extraAlerts.push({
        key: 'system:failed-runs',
        severity: 'warning',
        message: `${failedRuns} failed agent run(s) recorded.`,
      });
    if (unsignedContracts > 0)
      extraAlerts.push({
        key: 'system:unsigned-contracts',
        severity: 'warning',
        message: `${unsignedContracts} active contract(s) unsigned — integrity not self-signed yet.`,
      });
    if (expiringSoon > 0)
      extraAlerts.push({
        key: 'system:expiring',
        severity: 'warning',
        message: `${expiringSoon} disposable workspace(s) expire within 3 days.`,
      });

    const alerts = [...extraAlerts, ...reports.flatMap((r) => r.alerts)]
      .filter((a) => !registry.isAlertAcked(a.key))
      .sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'critical' ? -1 : 1))
      .slice(0, 6);

    // 8) الحالة الكلية: الحرج يسبق التحذير، وغياب الأدلة = unknown وليس healthy
    const overall =
      workspaces.critical > 0 || storageState === 'critical'
        ? 'critical'
        : workspaces.warning > 0 ||
            incidents > 0 ||
            expiringSoon > 0 ||
            suspendedContracts > 0 ||
            storageState === 'warning'
          ? 'warning'
          : reports.length === 0
            ? 'unknown'
            : 'healthy';

    return {
      overall,
      workspaces,
      connected,
      totalConnections: connections.length,
      unknownConnections,
      pendingApprovals,
      failedRuns,
      storageState,
      alerts,
    };
  });
  let previewDays = $state<number | undefined>(7);
  let previewNames = $state<string[] | null>(null);

  let archivedProjects = $derived(
    registry.data.projects
      .filter((project) => {
        if (!project.archived) return false;
        const ws = findWorkspace(registry.data, project.workspaceId);
        return Boolean(ws && !ws.archived);
      })
      .map((project) => ({
        project,
        workspace: findWorkspace(registry.data, project.workspaceId)!,
      })),
  );

  let recentProjects = $derived.by(() => {
    const out: { workspace: Workspace; project: Project }[] = [];
    for (const ref of registry.recent) {
      const ws = findWorkspace(registry.data, ref.workspaceId);
      const proj = findProject(registry.data, ref);
      if (ws && !ws.archived && proj && !proj.archived) {
        out.push({ workspace: ws, project: proj });
      }
    }
    return out;
  });

  let workspaceProjects = $derived.by(() => {
    if (!activeWorkspace) return [];
    const term = search.trim().toLowerCase();
    return registry.data.projects.filter((project) => {
      if (project.workspaceId !== activeWorkspace.workspaceId || project.archived) return false;
      if (projectStatusFilter !== 'All' && project.status !== projectStatusFilter) return false;
      if (!term) return true;
      return `${project.title} ${project.brief} ${project.status}`.toLowerCase().includes(term);
    });
  });

  let allActiveProjects = $derived.by(() => {
    const term = search.trim().toLowerCase();
    return registry.data.projects
      .filter((project) => {
        if (project.archived) return false;
        const ws = findWorkspace(registry.data, project.workspaceId);
        if (!ws || ws.archived) return false;
        if (projectStatusFilter !== 'All' && project.status !== projectStatusFilter) return false;
        if (!term) return true;
        return `${project.title} ${project.brief} ${project.status} ${ws.name}`
          .toLowerCase()
          .includes(term);
      })
      .map((project) => ({
        project,
        workspace: findWorkspace(registry.data, project.workspaceId)!,
      }));
  });

  let workspaceAgenda = $derived(
    activeWorkspace ? calendarAgenda(registry.data, activeWorkspace.workspaceId) : [],
  );

  let workspaceInbox = $derived(
    activeWorkspace ? registry.inboxFor(activeWorkspace.workspaceId) : [],
  );

  let projectResearchQuestionCount = $derived(
    activeProject
      ? research.peekReceivedQuestions(activeProject.workspaceId, activeProject.projectId)
      : 0,
  );

  let workspaceSeriesCounts = $derived(
    activeWorkspace ? series.peekCounts(activeWorkspace.workspaceId) : { series: 0, episodes: 0 },
  );

  let currentWorkspaceEpisodes = $derived(
    activeWorkspace && loadedEpisodesFor === activeWorkspace.workspaceId ? loadedEpisodes : null,
  );

  let projectEditable = $derived(activeProject ? canEdit(registry.data, activeProject) : false);

  let projectLinkStatus = $derived(
    activeProject ? episodeLinkHealth(activeProject, currentWorkspaceEpisodes) : null,
  );

  let pageTitle = $derived.by(() => {
    switch (location.kind) {
      case 'home':
        return 'Home · VAS';
      case 'news':
        return 'News · VAS';
      case 'agenda':
        return 'Calendar · VAS';
      case 'archive':
        return 'Archive · VAS';
      case 'projects':
        return 'Projects · VAS';
      case 'workspace':
        return `${location.workspace.name} · VAS`;
      case 'workspace-projects':
        return `${location.workspace.name} Projects · VAS`;
      case 'workspace-agenda':
        return `${location.workspace.name} Calendar · VAS`;
      case 'project':
        return `${location.project.title} · VAS`;
      case 'script':
        return `${location.project.title} · Script · VAS`;
      case 'invalid':
        return `${location.title} · VAS`;
    }
  });

  showWorkspace(session.workspaceLabel, () => activeWorkspace?.name ?? 'Home');

  onMount(() => {
    hydrated = true;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!registry.hasUnsavedChanges()) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  });

  $effect(() => {
    void locationKey;
    search = '';
    dialog = null;
    actionError = '';
    expandedStoryId = '';
    homeWorkspaceFilter = 'active';
    projectStatusFilter = 'All';
  });

  $effect(() => {
    if (!hydrated || page.url.pathname !== '/home') return;
    if (page.url.searchParams.get('new') === 'workspace') {
      dialog = { kind: 'new-workspace' };
      const cleaned = new URL(page.url);
      cleaned.searchParams.delete('new');
      replaceState(`${cleaned.pathname}${cleaned.search}${cleaned.hash}`, {});
    }
  });

  $effect(() => {
    const project = activeProject;
    if (hydrated && project) {
      untrack(() =>
        registry.visit({
          workspaceId: project.workspaceId,
          projectId: project.projectId,
        }),
      );
    }
  });

  $effect(() => {
    const wsId = activeWorkspace?.workspaceId ?? '';
    if (!hydrated || !wsId) {
      episodeLoader.cancel();
      loadedEpisodesFor = '';
      loadedEpisodes = null;
      return;
    }
    void episodeLoader.load(
      wsId,
      () => Promise.resolve().then(() => loadWorkspaceEpisodes(session, wsId)),
      (resolvedWs, items) => {
        loadedEpisodesFor = resolvedWs;
        loadedEpisodes = items;
      },
    );
  });

  function nonArchivedCount(workspaceId: string): number {
    return registry.data.projects.filter(
      (project) => project.workspaceId === workspaceId && !project.archived,
    ).length;
  }

  function showToast(message: string) {
    toast = message;
  }

  function statusClass(status: ProjectStatus): string {
    return status.toLowerCase();
  }

  async function navigate(href: string) {
    await goto(href);
  }

  async function handleCreateWorkspace(
    name: string,
    niche: string,
    tone: WorkspaceTone,
    templateId: string | null,
    status: WorkspaceStatus,
    ttlDays?: number,
    contract?: ContractDraft,
    sign?: boolean,
  ) {
    const now = new Date().toISOString();
    const result = registry.dispatch({
      type: 'createWorkspace',
      name,
      niche,
      tone,
      status,
      ttlDays,
      now,
      contract,
      ...(templateId ? { templateId, today: now.slice(0, 10) } : {}),
    });
    if (result.createdWorkspace) {
      let message = `Created workspace "${name.trim()}".`;
      if (contract && sign) {
        try {
          await registry.signActiveContract(result.createdWorkspace.workspaceId);
          message += ' Contract signed.';
        } catch {
          message += ' Contract created unsigned. Retry signing from its overview.';
        }
      }
      dialog = null;
      showToast(message);
      void navigate(portalHref(result.createdWorkspace));
    }
  }

  async function inspectContract(workspace: Workspace, sign: boolean) {
    if (contractBusy) return;
    contractBusy = true;
    actionError = '';
    try {
      if (sign) await registry.signActiveContract(workspace.workspaceId);
      const contract = activeContract(registry.data, workspace.workspaceId);
      if (!contract) throw new Error('Contract unavailable.');
      const result = await registry.verifyActiveContract(workspace.workspaceId);
      contractVerification = { id: contract.contractId, result };
    } catch (error) {
      actionError = error instanceof Error ? error.message : 'Unable to inspect contract.';
    } finally {
      contractBusy = false;
    }
  }

  function updateContract(event: SubmitEvent, workspace: Workspace, amend: boolean) {
    event.preventDefault();
    actionError = '';
    const fields = new FormData(event.currentTarget as HTMLFormElement);
    const value = (key: string) => String(fields.get(key) ?? '').trim();
    const number = (key: string) => Number(value(key));
    const days = (key: string) => (value(key) ? number(key) : null);
    const list = (key: string) =>
      value(key)
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    try {
      const now = new Date().toISOString();
      if (amend) {
        if (!contractAmending || contractAmending.id !== workspace.contractId)
          throw new Error('Contract changed. Reopen amendment.');
        registry.dispatch({
          type: 'amendWorkspaceContract',
          workspaceId: workspace.workspaceId,
          expected: contractAmending.revision,
          now,
          reason: value('reason'),
          draft: {
            owner: { name: value('owner'), role: value('role'), contact: value('contact') },
            isolation: value('isolation') as ContractIsolation,
            effectiveFrom: value('effective'),
            resources: {
              maxProjects: number('maxProjects'),
              maxActiveProjects: number('maxActive'),
              storageQuotaMb: number('quota'),
              allowedChannels: list('channels'),
              allowedAgentFamilies: list('agents'),
            },
            retention: {
              archiveAfterDays: days('archive'),
              purgeArchivedAfterDays: days('purge'),
              keepAuditLog: true,
            },
            sla: {
              approvalMaxHours: number('approval'),
              taskSuccessMin: number('success') / 100,
              agentResponseP95Ms: number('p95'),
              reviewCadenceDays: number('cadence'),
            },
          },
        });
        contractAmending = null;
        showToast('Amendment created. Sign the new revision when ready.');
      } else {
        const to = value('status');
        if (to !== 'active' && to !== 'suspended' && to !== 'terminated')
          throw new Error('Invalid contract status.');
        registry.dispatch({
          type: 'setContractStatus',
          workspaceId: workspace.workspaceId,
          expected: workspace.revision,
          now,
          to,
          reason: value('reason'),
        });
        showToast(`Contract ${to}.`);
      }
    } catch (error) {
      actionError = error instanceof Error ? error.message : 'Contract update failed.';
    }
  }

  function changeWorkspaceStatus(workspace: Workspace, to: WorkspaceStatus) {
    if ((workspace.status ?? 'active') === to) return;
    actionError = '';
    try {
      registry.dispatch({
        type: 'setWorkspaceStatus',
        workspaceId: workspace.workspaceId,
        expected: workspace.revision,
        to,
        now: new Date().toISOString(),
      });
    } catch (err) {
      actionError = err instanceof Error ? err.message : 'Unable to update workspace status.';
    }
  }

  function changeWorkspaceTtl(event: SubmitEvent, workspace: Workspace) {
    event.preventDefault();
    const days = Number(new FormData(event.currentTarget as HTMLFormElement).get('ttlDays'));
    actionError = '';
    try {
      registry.dispatch({
        type: 'setWorkspaceTtl',
        workspaceId: workspace.workspaceId,
        expected: workspace.revision,
        ttlDays: days,
      });
      registry.sweep();
    } catch (err) {
      actionError = err instanceof Error ? err.message : 'Unable to update the inactivity period.';
    }
  }

  function previewExpiry(event: SubmitEvent) {
    event.preventDefault();
    if (
      previewDays === undefined ||
      !Number.isInteger(previewDays) ||
      previewDays < 0 ||
      previewDays > WORKSPACE_TTL_MAX_DAYS
    )
      return;
    const projected = new Date(Date.now() + previewDays * WORKSPACE_DAY_MS).toISOString();
    previewNames = expiredWorkspaces(registry.data, projected).map((workspace) => workspace.name);
  }

  function undoAutoArchive() {
    for (const workspace of pendingAutoArchive) restoreWorkspace(workspace);
    registry.autoArchived = [];
  }

  function handleCreateProject(payload: {
    workspaceId: string;
    title: string;
    brief: string;
    episode?: EpisodeOption | null;
    sourceNewsId?: string;
  }) {
    const freshEpisodes = loadWorkspaceEpisodes(session, payload.workspaceId) ?? [];
    const result = registry.dispatch(
      {
        type: 'createProject',
        workspaceId: payload.workspaceId,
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
        sourceNewsId: payload.sourceNewsId,
      },
      freshEpisodes,
    );
    dialog = null;
    if (result.createdProject) {
      showToast(`Created draft "${payload.title.trim()}".`);
      void navigate(portalHref(result.createdProject));
    }
  }

  function handleUpdateProject(payload: {
    project: Project;
    expected: number;
    title: string;
    brief: string;
  }) {
    registry.dispatch({
      type: 'updateProject',
      ref: { workspaceId: payload.project.workspaceId, projectId: payload.project.projectId },
      expected: payload.expected,
      title: payload.title,
      brief: payload.brief,
    });
    dialog = null;
    showToast('Saved project details.');
  }

  function handleAddMilestone(payload: {
    project: Project;
    expected: number;
    kind: MilestoneKind;
    date: string;
    note: string;
  }) {
    registry.dispatch({
      type: 'addMilestone',
      ref: { workspaceId: payload.project.workspaceId, projectId: payload.project.projectId },
      expected: payload.expected,
      kind: payload.kind,
      date: payload.date,
      note: payload.note,
    });
    dialog = null;
    showToast(`Added ${payload.kind} date (${payload.date}).`);
  }

  function handleRemoveMilestone(project: Project, milestoneId: string) {
    actionError = '';
    try {
      registry.dispatch({
        type: 'removeMilestone',
        ref: { workspaceId: project.workspaceId, projectId: project.projectId },
        expected: project.revision,
        milestoneId,
      });
      showToast('Removed project date.');
    } catch (err) {
      actionError = err instanceof Error ? err.message : 'Unable to remove date.';
    }
  }

  function requestTransition(project: Project, to: ProjectStatus) {
    actionError = '';
    const spec = transitionAction(project.status, to);
    const run = () => {
      registry.dispatch({
        type: 'transitionProject',
        ref: { workspaceId: project.workspaceId, projectId: project.projectId },
        expected: project.revision,
        to,
      });
      dialog = null;
      showToast(`Project status updated to ${to}.`);
    };
    if (spec.confirm) {
      dialog = {
        kind: 'confirm',
        title: spec.confirm.title,
        body: spec.confirm.body,
        cta: spec.confirm.cta,
        onconfirm: run,
      };
    } else {
      try {
        run();
      } catch (err) {
        actionError = err instanceof Error ? err.message : 'Unable to change project status.';
      }
    }
  }

  function requestArchiveProject(project: Project) {
    actionError = '';
    dialog = {
      kind: 'confirm',
      title: `Archive "${project.title}"?`,
      body: `Archiving hides this project and its calendar dates without changing its ${project.status} status or deleting any data. Any linked Series episode stays reserved. You can restore it from Archive.`,
      cta: 'Archive project',
      onconfirm: () => {
        registry.dispatch({
          type: 'archiveProject',
          ref: { workspaceId: project.workspaceId, projectId: project.projectId },
          expected: project.revision,
        });
        dialog = null;
        showToast(`Archived "${project.title}".`);
        void navigate(portalHref({ workspaceId: project.workspaceId }));
      },
    };
  }

  function requestArchiveWorkspace(workspace: Workspace) {
    actionError = '';
    dialog = {
      kind: 'confirm',
      title: `Archive "${workspace.name}"?`,
      body: 'Archiving this workspace hides all of its projects and calendar dates and blocks edits through the portal. Restoring the workspace later preserves each project’s individual archive state and status.',
      cta: 'Archive workspace',
      onconfirm: () => {
        registry.dispatch({
          type: 'archiveWorkspace',
          workspaceId: workspace.workspaceId,
          expected: workspace.revision,
          now: new Date().toISOString(),
        });
        dialog = null;
        showToast(`Archived workspace "${workspace.name}".`);
        void navigate(portalHref());
      },
    };
  }

  function restoreWorkspace(workspace: Workspace) {
    actionError = '';
    try {
      registry.dispatch({
        type: 'restoreWorkspace',
        workspaceId: workspace.workspaceId,
        expected: workspace.revision,
        now: new Date().toISOString(),
      });
      showToast(`Restored workspace "${workspace.name}".`);
    } catch (err) {
      actionError = err instanceof Error ? err.message : 'Unable to restore workspace.';
    }
  }

  function restoreProject(project: Project) {
    actionError = '';
    try {
      registry.dispatch({
        type: 'restoreProject',
        ref: { workspaceId: project.workspaceId, projectId: project.projectId },
        expected: project.revision,
      });
      showToast(`Restored "${project.title}" (${project.status}).`);
    } catch (err) {
      actionError = err instanceof Error ? err.message : 'Unable to restore project.';
    }
  }

  function openNewProjectDialog(workspace: Workspace) {
    actionError = '';
    episodeLoader.cancel();
    const items = loadWorkspaceEpisodes(session, workspace.workspaceId);
    loadedEpisodesFor = workspace.workspaceId;
    loadedEpisodes = items;
    dialog = { kind: 'new-project', workspace };
  }

  // ── Quick Actions helpers (Home) ─────────────────────────────────────

  /** يختار مساحة العمل المستهدفة: الأحدث استخدامًا، وإلا الأولى النشطة. */
  function quickTargetWorkspace(): Workspace | undefined {
    for (const ref of registry.recent) {
      const ws = findWorkspace(registry.data, ref.workspaceId);
      if (ws && !ws.archived) return ws;
    }
    return activeWorkspaces[0];
  }

  /** إجراء سريع: بدء مشروع داخل مساحة عمل قائمة، أو إنشاء مساحة أولًا. */
  function quickStartProject() {
    const ws = quickTargetWorkspace();
    if (!ws) {
      showToast('Create a workspace first — every project lives inside one.');
      dialog = { kind: 'new-workspace' };
      return;
    }
    openNewProjectDialog(ws);
  }

  /** إجراء سريع: استيراد أصول عبر Media Library ضمن نطاق مساحة العمل. */
  function quickImportAssets() {
    const ws = quickTargetWorkspace();
    if (!ws) {
      showToast('Create a workspace first — assets are stored per workspace.');
      dialog = { kind: 'new-workspace' };
      return;
    }
    void navigate(appendScopeQuery('/library', ws));
  }

  function openNewsDraftDialog(story: NewsStory) {
    actionError = '';
    dialog = { kind: 'news-draft', story };
  }

  function openSaveInboxDialog(story: NewsStory) {
    actionError = '';
    dialog = { kind: 'save-inbox', story };
  }

  function handleSaveInbox(workspaceId: string, story: NewsStory) {
    const result = registry.saveStory(workspaceId, story);
    dialog = null;
    const ws = findWorkspace(registry.data, workspaceId);
    showToast(
      result.alreadySaved
        ? `Signal is already saved in ${ws?.name ?? workspaceId} inbox (no duplicate created).`
        : `Saved signal to ${ws?.name ?? workspaceId} inbox (no project ID yet).`,
    );
  }

  function handleRemoveInbox(workspaceId: string, signalId: string) {
    actionError = '';
    try {
      registry.removeInbox(workspaceId, signalId);
      showToast('Removed signal from workspace inbox.');
    } catch (err) {
      actionError = err instanceof Error ? err.message : 'Unable to remove inbox signal.';
    }
  }

  function openPromoteInboxDialog(workspace: Workspace, item: WorkspaceInboxItem) {
    actionError = '';
    episodeLoader.cancel();
    const items = loadWorkspaceEpisodes(session, workspace.workspaceId);
    loadedEpisodesFor = workspace.workspaceId;
    loadedEpisodes = items;
    dialog = { kind: 'promote-inbox', workspace, item };
  }

  function handlePromoteInbox(payload: {
    workspaceId: string;
    signalId: string;
    expectedRevision: number;
    title: string;
    brief: string;
    episode?: EpisodeOption | null;
  }) {
    const freshEpisodes = loadWorkspaceEpisodes(session, payload.workspaceId) ?? [];
    const result = registry.promoteInbox(payload, freshEpisodes);
    dialog = null;
    showToast(`Promoted signal to Draft project "${result.project.title}".`);
    void navigate(portalHref(result.project));
  }

  function handleResearchHandoff(payload: {
    workspace: Workspace;
    project: Project;
    brief: ResearchBrief;
    reviewer: string;
  }) {
    const target = research.ensureProject(payload.workspace.workspaceId, {
      projectId: payload.project.projectId,
      workspaceId: payload.project.workspaceId,
      title: payload.project.title,
      brief: payload.project.brief,
    });
    target.receiveBrief(payload.brief, payload.reviewer);
    registry.markChanged();
    dialog = null;
    showToast(
      `Sent ${payload.brief.researchQuestions.length} reviewed questions to Research Lab (${payload.workspace.name}).`,
    );
  }

  function openExportBundleDialog(workspace: Workspace, project: Project) {
    actionError = '';
    const bundle = registry.exportBundle(session, {
      workspaceId: workspace.workspaceId,
      projectId: project.projectId,
    });
    dialog = { kind: 'export-bundle', workspace, project, bundle };
  }
  // ── Workspace DNA: Fork / Snapshot / Restore-as-new ───────────────
  function requestForkWorkspace(ws: Workspace) {
    actionError = '';
    dialog = {
      kind: 'confirm',
      title: `Fork "${ws.name}"?`,
      body: 'Creates a disposable Sandbox copy with all non-archived projects and dates. Episode links, signal/idea bindings, and the workspace contract are NOT copied — the original stays untouched.',
      cta: 'Fork workspace',
      onconfirm: () => {
        try {
          const result = registry.dispatch({
            type: 'forkWorkspace',
            workspaceId: ws.workspaceId,
            expected: ws.revision,
            now: new Date().toISOString(),
          });
          dialog = null;
          if (result.createdWorkspace) {
            showToast(`Forked "${ws.name}" into a sandbox.`);
            void navigate(portalHref(result.createdWorkspace));
          }
        } catch (e) {
          dialog = null;
          actionError = e instanceof Error ? e.message : 'Fork failed.';
        }
      },
    };
  }

  function handleExportDna(ws: Workspace) {
    actionError = '';
    try {
      const dna = exportWorkspaceDna(registry.data, ws.workspaceId);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(dna, null, 2)], { type: 'application/json;charset=utf-8' }),
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = `${ws.workspaceId}-dna-v1.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Exported Workspace DNA for "${ws.name}" (${dna.projects.length} projects).`);
    } catch (e) {
      actionError = e instanceof Error ? e.message : 'Export failed.';
    }
  }

  function handleImportDna(payload: {
    dna: WorkspaceDnaV1;
    name: string;
    kind: WorkspaceStatus;
    ttlDays?: number;
  }) {
    actionError = '';
    try {
      const now = new Date().toISOString();
      const created = registry.dispatch({
        type: 'createWorkspace',
        name: payload.name,
        niche: payload.dna.workspace.niche,
        tone: payload.dna.workspace.tone,
        status: payload.kind,
        ttlDays: payload.kind === 'disposable' ? payload.ttlDays : undefined,
        now,
        today: now.slice(0, 10),
        ...(payload.dna.contract ? { contract: payload.dna.contract } : {}),
      });
      const ref = created.createdWorkspace;
      if (!ref) throw new Error('Workspace was not created.');
      const wsId = ref.workspaceId;
      const rev = () => findWorkspace(registry.data, wsId)!.revision;
      if (payload.dna.workspace.slo)
        registry.dispatch({
          type: 'setWorkspaceSlo',
          workspaceId: wsId,
          expected: rev(),
          slo: payload.dna.workspace.slo,
        });
      if (payload.dna.workspace.contextPolicy)
        registry.dispatch({
          type: 'setWorkspaceContextPolicy',
          workspaceId: wsId,
          expected: rev(),
          policy: payload.dna.workspace.contextPolicy,
        });
      for (const p of payload.dna.projects) {
        const pr = registry.dispatch({
          type: 'createProject',
          workspaceId: wsId,
          title: p.title,
          brief: p.brief,
        });
        const pRef = pr.createdProject;
        if (!pRef) continue;
        for (const m of p.milestones) {
          const expected = findProject(registry.data, pRef)!.revision;
          registry.dispatch({
            type: 'addMilestone',
            ref: pRef,
            expected,
            kind: m.kind,
            date: m.date,
            note: m.note,
          });
        }
      }
      dialog = null;
      showToast(`Imported DNA as "${payload.name}" (${payload.dna.projects.length} projects).`);
      void navigate(portalHref({ workspaceId: wsId }));
    } catch (e) {
      dialog = null;
      actionError = e instanceof Error ? e.message : 'DNA import failed.';
    }
  }
  function openImportBundleDialog(workspace: Workspace) {
    actionError = '';
    episodeLoader.cancel();
    const items = loadWorkspaceEpisodes(session, workspace.workspaceId);
    loadedEpisodesFor = workspace.workspaceId;
    loadedEpisodes = items;
    dialog = { kind: 'import-bundle', workspace };
  }

  function handleImportBundle(payload: {
    workspaceId: string;
    bundle: ProjectBundleV1;
    resolution: BundleConflictResolution;
    newTitle?: string;
  }) {
    const freshEpisodes = loadWorkspaceEpisodes(session, payload.workspaceId) ?? [];
    const result = registry.importBundle(
      session,
      payload.bundle,
      {
        targetWorkspaceId: payload.workspaceId,
        resolution: payload.resolution,
        newTitle: payload.newTitle,
      },
      freshEpisodes,
    );
    dialog = null;
    if (result.skipped || !result.importedProject) {
      showToast('Skipped project bundle import — existing projects were left untouched.');
      return;
    }
    showToast(`Imported project bundle "${result.importedProject.title}" (schemaVersion: 1).`);
    void navigate(portalHref(result.importedProject));
  }

  function storyInboxLocations(
    storyId: string,
  ): { workspaceName: string; status: 'saved' | 'promoted' }[] {
    const out: { workspaceName: string; status: 'saved' | 'promoted' }[] = [];
    for (const entry of registry.inbox) {
      if (entry.signalId !== storyId) continue;
      const ws = findWorkspace(registry.data, entry.workspaceId);
      if (!ws || ws.archived) continue;
      out.push({ workspaceName: ws.name, status: entry.status });
    }
    return out;
  }

  const previewModuleLinks = [
    {
      label: 'Workspace · Ideas Lab (Demo)',
      href: '/pre-production/ideas',
      note: 'Standalone sample board',
    },
    {
      label: 'Pre-Production · Script (Demo)',
      href: '/pre-production/script',
      note: 'Demo fixtures',
    },
    { label: 'Media · Library', href: '/library', note: 'Sample assets' },
    { label: 'Studio Hub · Scene Execution', href: '/studio/execution-hub', note: 'Preview hub' },
    { label: 'Analytics · Overview', href: '/analyze/overview', note: 'Sample analytics' },
    {
      label: 'AI System · Command Center',
      href: '/ai-system/command-center',
      note: 'Control plane',
    },
    { label: 'Channels · Overview', href: '/channels/overview', note: 'Publishing owner' },
    {
      label: 'Strategy · Doctrine',
      href: '/strategy/doctrine-positioning',
      note: 'Sample strategy',
    },
  ] as const;
</script>

<svelte:head><title>{pageTitle}</title></svelte:head>

<div
  class="vp"
  class:vp-editor={location.kind === 'script'}
  data-hydrated={hydrated}
  data-portal-view={location.kind}
>
  {#if location.kind === 'script'}
    <div class="vp-script-host">
      <ProjectScript workspace={location.workspace} project={location.project} />
    </div>
  {:else}
    <div class="vp-main">
      {#if pendingAutoArchive.length}
        <div class="vp-banner">
          <span role="status"
            >Automatically archived for inactivity: {pendingAutoArchive
              .map((ws) => ws.name)
              .join(', ')}.</span
          >
          <button type="button" class="vp-secondary" onclick={undoAutoArchive}
            >Undo auto-archive</button
          >
        </div>
      {/if}
      {#if actionError}
        <div class="vp-banner error" role="alert">
          <span>{actionError}</span>
          <button
            type="button"
            class="vp-icon-btn"
            aria-label="Dismiss error"
            onclick={() => (actionError = '')}
          >
            <X size={15} />
          </button>
        </div>
      {/if}

      {#if location.kind === 'home'}
        <header class="vp-title-bar">
          <div>
            <h1>Workspaces</h1>
            <p class="vp-sub">
              Choose a long-lived editorial workspace, resume a project, or review active dates.
              Workspaces, project details, and milestone dates are saved in this browser.
            </p>
          </div>
          <div class="vp-actions">
            <div class="vp-filter-bar" role="group" aria-label="Filter workspaces by archive state">
              <button
                type="button"
                class="vp-filter-pill"
                class:active={homeWorkspaceFilter === 'active'}
                aria-pressed={homeWorkspaceFilter === 'active'}
                onclick={() => (homeWorkspaceFilter = 'active')}
              >
                Active ({activeWorkspaces.length})
              </button>
              <button
                type="button"
                class="vp-filter-pill"
                class:active={homeWorkspaceFilter === 'archived'}
                aria-pressed={homeWorkspaceFilter === 'archived'}
                onclick={() => (homeWorkspaceFilter = 'archived')}
              >
                Archived ({archivedWorkspaces.length})
              </button>
            </div>
            <button
              type="button"
              class="vp-primary"
              onclick={() => (dialog = { kind: 'new-workspace' })}
            >
              <Plus size={15} />
              <span>New workspace</span>
            </button>
          </div>
        </header>
        <div class="vp-filter-bar" role="group" aria-label="Home mode">
          {#each homeModes as mode (mode.id)}
            <button
              type="button"
              class="vp-filter-pill"
              class:active={homeMode === mode.id}
              aria-pressed={homeMode === mode.id}
              onclick={() => (homeMode = mode.id)}
            >
              {mode.label}
            </button>
          {/each}
        </div>

        <div class="vp-banner" role="status">
          <span dir="auto"><strong>Daily briefing:</strong> {dailyBriefing}</span>
        </div>

        <!-- ── Quick Actions strip (Home) ─────────────────────────────── -->
        <section class="vp-actions vp-actions-strip" aria-label="Quick actions">
          <span class="vp-chip">Quick actions</span>
          <button
            type="button"
            class="vp-primary"
            onclick={() => (dialog = { kind: 'new-workspace' })}
          >
            <Plus size={15} />
            <span>New workspace</span>
          </button>
          <button type="button" class="vp-secondary" onclick={quickStartProject}>
            <Film size={14} />
            <span>Start project</span>
          </button>
          <button type="button" class="vp-secondary" onclick={quickImportAssets}>
            <Upload size={14} />
            <span>Import assets</span>
          </button>
        </section>

        <section class="vp-panel vp-panel-body" aria-label="System health overview">
          <div class="vp-head">
            <h2>System health</h2>
            <span class="vp-chip health-chip" data-health={systemHealth.overall}>
              {systemHealth.overall}
            </span>
          </div>

          <dl class="health-overview-grid">
            <div class="health-overview-tile">
              <dt>Connections</dt>
              <dd>{systemHealth.connected}/{systemHealth.totalConnections} connected</dd>
              <small>
                {#if systemHealth.unknownConnections}
                  {systemHealth.unknownConnections} unknown ·
                {/if}
                local registry (simulated)
              </small>
            </div>
            <div class="health-overview-tile">
              <dt>Workspaces</dt>
              <dd>
                {systemHealth.workspaces.healthy} healthy · {systemHealth.workspaces.warning} warning
                · {systemHealth.workspaces.critical} critical
              </dd>
              <small>{systemHealth.workspaces.unknown} unknown — evidence-based checks</small>
            </div>
            <div class="health-overview-tile">
              <dt>Approvals &amp; runs</dt>
              <dd>{systemHealth.pendingApprovals} pending approvals</dd>
              <small>{systemHealth.failedRuns} failed agent runs</small>
            </div>
            <div class="health-overview-tile">
              <dt>Data storage</dt>
              <dd>
                {#if systemHealth.storageState === 'healthy'}
                  Saved in this browser
                {:else if systemHealth.storageState === 'warning'}
                  Unsaved changes
                {:else}
                  Storage issue
                {/if}
              </dd>
              <small>No cloud sync · session modules reset on reload</small>
            </div>
          </dl>

          {#if systemHealth.alerts.length}
            <ul class="health-overview-alerts">
              {#each systemHealth.alerts as alert (alert.key)}
                <li>
                  <span class="vp-chip health-chip" data-health={alert.severity}
                    >{alert.severity}</span
                  >
                  <span class="vp-grow" dir="auto">{alert.message}</span>
                  <button
                    type="button"
                    class="vp-icon-btn"
                    aria-label="Acknowledge alert"
                    onclick={() => registry.ackAlert(alert.key)}
                  >
                    <X size={14} />
                  </button>
                </li>
              {/each}
            </ul>
          {:else}
            <p class="vp-empty">No active alerts. All checks are local to this browser.</p>
          {/if}

          <p class="vp-note">
            Frontend-only overview: connections, runs and approvals are local simulations. "Unknown"
            means insufficient evidence and is never counted as healthy.
          </p>
        </section>

        {#if homeMode === 'focus'}
          {#if nextBestActions.length}
            <section
              class="vp-panel vp-panel-body"
              aria-label="Next best action per workspace"
              style="margin-bottom: 22px;"
            >
              <div class="vp-head">
                <h2>Next best action</h2>
                <span class="vp-chip">One step per workspace</span>
              </div>
              {#each nextBestActions as action (action.workspace.workspaceId)}
                <div class="vp-row">
                  <WorkspaceBadge tone={action.workspace.tone} />
                  <span class="vp-grow">
                    <strong dir="auto">{action.workspace.name}</strong>
                    <small dir="auto">{action.label}</small>
                  </span>
                  <button type="button" class="vp-secondary" onclick={() => runNextAction(action)}>
                    <span>Do it</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              {/each}
            </section>
          {/if}

          {#if homeWorkspaceFilter === 'archived'}
            <section
              class="vp-panel vp-panel-body"
              aria-label="Archived workspaces filter"
              style="margin-bottom: 22px;"
            >
              <div class="vp-head">
                <h2>Archived workspaces ({archivedWorkspaces.length})</h2>
                <a class="vp-link" href={portalHref(undefined, 'archive')}>
                  <span>Open full Archive</span>
                  <ArrowRight size={14} />
                </a>
              </div>
              {#if archivedWorkspaces.length}
                {#each archivedWorkspaces as ws (ws.workspaceId)}
                  <div class="vp-row">
                    <WorkspaceBadge tone={ws.tone} />
                    <span class="vp-grow">
                      <strong dir="auto">{ws.name}</strong>
                      <small dir="auto">{ws.niche}</small>
                    </span>
                    <span class="vp-chip">Archived</span>
                    <button type="button" class="vp-secondary" onclick={() => restoreWorkspace(ws)}>
                      <ArchiveRestore size={14} />
                      <span>Restore workspace</span>
                    </button>
                  </div>
                {/each}
              {:else}
                <p class="vp-empty">
                  No archived workspaces. Archive a workspace to review it here.
                </p>
              {/if}
            </section>
          {:else if activeWorkspaces.length}
            <section class="vp-cards" aria-label="Active workspaces">
              {#each activeWorkspaces as ws (ws.workspaceId)}
                {@const count = nonArchivedCount(ws.workspaceId)}
                {@const days = ttlDaysRemaining(ws, registry.lifecycleNow)}
                {@const health = healthReports.get(ws.workspaceId)}
                <a
                  class="vp-space"
                  data-tone={ws.tone}
                  href={resumeHref($visualMemory, registry.data, ws.workspaceId)}
                >
                  <WorkspaceBadge tone={ws.tone} large />
                  <h2 dir="auto">{ws.name}</h2>
                  <p class="vp-niche" dir="auto">{ws.niche}</p>
                  <div class="vp-cardfoot">
                    <span class="vp-cardfoot-meta">
                      <span>{count} {count === 1 ? 'project' : 'projects'}</span>
                      <span class="vp-chip">{effectiveWorkspaceState(ws)}</span>
                      <span class="vp-chip health-chip" data-health={health?.state ?? 'unknown'}>
                        {health?.state ?? 'unknown'}
                      </span>
                      {#if health?.knownCount}
                        <span>{health.healthyCount}/{health.knownCount} known checks healthy</span>
                      {:else}
                        <span>Insufficient health evidence</span>
                      {/if}
                      {#if days !== null}<span
                          >{days} {days === 1 ? 'day' : 'days'} until idle expiry</span
                        >{/if}
                    </span>
                    <ArrowRight size={15} />
                  </div>
                </a>
              {/each}
            </section>
          {:else}
            <section class="vp-panel vp-panel-body">
              <p class="vp-empty">
                No active workspaces yet. Start from a ready template, or restore one from
                <a class="vp-link" href={portalHref(undefined, 'archive')}>Archive</a>.
              </p>
              <div class="vp-tools-list" style="margin-top: 12px;">
                {#each workspaceTemplates.slice(0, 3) as t (t.templateId)}
                  <div class="vp-tool-item">
                    <div>
                      <strong dir="auto">{t.nameAr}</strong>
                      <small dir="auto"
                        >{t.descriptionAr} · {t.projects.length} starter project(s)</small
                      >
                    </div>
                    <button
                      type="button"
                      class="vp-secondary"
                      onclick={() => (dialog = { kind: 'new-workspace' })}
                    >
                      <Plus size={14} /><span>Use template</span>
                    </button>
                  </div>
                {/each}
              </div>
            </section>
          {/if}

          <div class="vp-grid">
            <section class="vp-panel" aria-label="Continue working">
              <div class="vp-head">
                <h2>Continue working</h2>
                <span class="vp-chip">{recentProjects.length} recent</span>
              </div>
              {#if recentProjects.length}
                {#each recentProjects as item (`${item.workspace.workspaceId}:${item.project.projectId}`)}
                  <a class="vp-row" href={portalHref(item.project)}>
                    <WorkspaceBadge tone={item.workspace.tone} />
                    <span class="vp-grow">
                      <strong dir="auto">{item.project.title}</strong>
                      <small dir="auto">
                        {item.workspace.name} · {item.project.milestones.length}
                        {item.project.milestones.length === 1 ? 'date' : 'dates'}
                      </small>
                    </span>
                    <span class={`vp-badge ${statusClass(item.project.status)}`}>
                      {item.project.status}
                    </span>
                    <ChevronRight size={15} />
                  </a>
                {/each}
              {:else}
                <p class="vp-empty">
                  Open or create a project inside any workspace to return to it quickly here.
                </p>
              {/if}
            </section>

            <section class="vp-panel" aria-label="Upcoming dates">
              <div class="vp-head">
                <h2>Upcoming dates</h2>
                <a class="vp-link" href={portalHref(undefined, 'agenda')}>
                  <span>Open calendar</span>
                  <ArrowRight size={14} />
                </a>
              </div>
              <AgendaList entries={calendarAgenda(registry.data).slice(0, 6)} showWorkspace />
            </section>
          </div>
        {:else if homeMode === 'review'}
          <div class="vp-stack">
            <section class="vp-panel vp-panel-body" aria-label="Pending approvals">
              <div class="vp-head">
                <h2>Approvals awaiting you</h2>
                <span class="vp-chip">{pendingApprovals.length}</span>
              </div>
              {#if pendingApprovals.length}
                {#each pendingApprovals as request (request.id)}
                  <div class="vp-row">
                    <span class="vp-grow">
                      <strong>{request.id}</strong>
                      <small>Operation {request.operationSnapshotId} · {request.requestedAt}</small>
                    </span>
                    <a class="vp-secondary" href="/ai-system/governance">
                      <span>Review</span><ArrowRight size={14} />
                    </a>
                  </div>
                {/each}
              {:else}
                <p class="vp-empty">No pending approvals.</p>
              {/if}
            </section>

            <section class="vp-panel vp-panel-body" aria-label="Saved inbox signals">
              <div class="vp-head">
                <h2>Inbox signals to promote</h2>
                <span class="vp-chip">{savedSignals.length}</span>
              </div>
              {#if savedSignals.length}
                {#each savedSignals as entry (`${entry.ws.workspaceId}:${entry.item.signalId}`)}
                  <div class="vp-row">
                    <WorkspaceBadge tone={entry.ws.tone} />
                    <span class="vp-grow">
                      <strong dir="auto">{entry.item.title}</strong>
                      <small dir="auto"
                        >{entry.ws.name} · {entry.item.signalId} · r{entry.item.revision}</small
                      >
                    </span>
                    <button
                      type="button"
                      class="vp-secondary"
                      onclick={() => openPromoteInboxDialog(entry.ws, entry.item)}
                    >
                      <Plus size={14} /><span>Promote…</span>
                    </button>
                  </div>
                {/each}
              {:else}
                <p class="vp-empty">No saved signals waiting for promotion.</p>
              {/if}
            </section>

            <section class="vp-panel vp-panel-body" aria-label="Overdue targets">
              <div class="vp-head">
                <h2>Overdue targets</h2>
                <span class="vp-chip">{overdueAgenda.length}</span>
              </div>
              {#if overdueAgenda.length}
                {#each overdueAgenda as entry (`${entry.workspaceId}:${entry.projectId}:${entry.milestone.id}`)}
                  <div class="vp-row">
                    <span class="vp-grow">
                      <strong dir="auto">{entry.projectTitle}</strong>
                      <small dir="auto"
                        >{entry.workspaceName} · {entry.milestone.kind} · {entry.milestone
                          .date}</small
                      >
                    </span>
                    <a
                      class="vp-secondary"
                      href={portalHref({
                        workspaceId: entry.workspaceId,
                        projectId: entry.projectId,
                      })}
                    >
                      <span>Open project</span><ArrowRight size={14} />
                    </a>
                  </div>
                {/each}
              {:else}
                <p class="vp-empty">Nothing overdue.</p>
              {/if}
            </section>
          </div>
        {:else if homeMode === 'launch'}
          <section
            class="vp-panel vp-panel-body"
            aria-label="Start something new"
            style="margin-bottom: 22px;"
          >
            <div class="vp-head">
              <h2>Start something new</h2>
              <button
                type="button"
                class="vp-primary"
                onclick={() => (dialog = { kind: 'new-workspace' })}
              >
                <Plus size={15} /><span>New workspace</span>
              </button>
            </div>
            <p class="vp-note">
              Pick a template below, then select it inside the New workspace dialog. Templates
              create starter projects and computed dates automatically.
            </p>
          </section>
          <section class="vp-cards" aria-label="Workspace templates">
            {#each workspaceTemplates as t (t.templateId)}
              <button
                type="button"
                class="vp-space"
                onclick={() => (dialog = { kind: 'new-workspace' })}
              >
                <h2 dir="auto">{t.nameAr}</h2>
                <p class="vp-niche" dir="auto">{t.descriptionAr}</p>
                <div class="vp-cardfoot">
                  <span class="vp-cardfoot-meta">
                    <span>{t.projects.length} starter project(s)</span>
                  </span>
                  <ArrowRight size={15} />
                </div>
              </button>
            {/each}
          </section>
        {:else}
          <div class="vp-grid">
            <section class="vp-panel vp-panel-body" aria-label="System health and security">
              <div class="vp-head">
                <h2>System &amp; security</h2>
                <span class="vp-chip">Local simulation</span>
              </div>
              {#if registry.persistenceIssue}
                <div class="vp-banner error" role="alert">
                  <span>{registry.persistenceIssue}</span>
                </div>
              {/if}
              <div class="vp-row">
                <span class="vp-grow"
                  ><strong>Data storage</strong>
                  <small
                    >{adminStats.storage === 'saved'
                      ? 'Saved in this browser · no cloud sync'
                      : adminStats.storage === 'unsaved'
                        ? 'Unsaved changes in this tab'
                        : 'Persistence issue — see alert'}</small
                  >
                </span>
                <span
                  class="vp-chip health-chip"
                  data-health={adminStats.storage === 'saved'
                    ? 'healthy'
                    : adminStats.storage === 'unsaved'
                      ? 'warning'
                      : 'critical'}>{adminStats.storage}</span
                >
              </div>
              <div class="vp-row">
                <span class="vp-grow"
                  ><strong>Connections</strong>
                  <small
                    >{adminStats.connected}/{adminStats.totalConnections} connected · {adminStats.unknownConnections}
                    unknown (simulated)</small
                  >
                </span>
              </div>
              <div class="vp-row">
                <span class="vp-grow"
                  ><strong>Workspace health</strong>
                  <small
                    >{adminStats.healthy} healthy · {adminStats.warning} warning · {adminStats.critical}
                    critical</small
                  >
                </span>
              </div>
              <div class="vp-row">
                <span class="vp-grow"
                  ><strong>Contracts</strong>
                  <small
                    >{adminStats.contracts.active} active · {adminStats.contracts.suspended} suspended
                    · {adminStats.contracts.unsigned} unsigned · {adminStats.contracts.none} without contract</small
                  >
                </span>
              </div>
              <div class="vp-row">
                <span class="vp-grow"
                  ><strong>Lifecycle</strong>
                  <small
                    >{adminStats.expired} expired disposable · {pendingAutoArchive.length}
                    auto-archived pending undo</small
                  >
                </span>
              </div>
            </section>

            <section class="vp-panel vp-panel-body" aria-label="Permissions and usage">
              <div class="vp-head">
                <h2>Permissions &amp; usage</h2>
                <a class="vp-link" href={portalHref(undefined, 'archive')}
                  ><span>Open Archive</span><ArrowRight size={14} /></a
                >
              </div>
              {#each activeWorkspaces as ws (ws.workspaceId)}
                {@const contract = activeContract(registry.data, ws.workspaceId)}
                <div class="vp-row">
                  <WorkspaceBadge tone={ws.tone} />
                  <span class="vp-grow">
                    <strong dir="auto">{ws.name}</strong>
                    <small dir="auto">
                      {contract
                        ? `Contract ${contract.status} · ${contract.signature ? 'signed' : 'unsigned'} · isolation ${contract.isolation}`
                        : 'No contract — default open access'}
                    </small>
                  </span>
                  <a class="vp-secondary" href={portalHref(ws)}
                    ><span>Open</span><ArrowRight size={14} /></a
                  >
                </div>
              {/each}
            </section>
          </div>
        {/if}
      {:else if location.kind === 'projects'}
        <header class="vp-title-bar">
          <div>
            <h1>Projects</h1>
            <p class="vp-sub">
              Active projects across all unarchived workspaces. Choose a project to open its
              overview, isolated Script draft, or milestones.
            </p>
          </div>
          <div class="vp-actions">
            <a class="vp-secondary" href={portalHref()}>
              <Home size={15} />
              <span>All workspaces</span>
            </a>
          </div>
        </header>

        <div class="vp-filter-bar" role="group" aria-label="Filter projects by lifecycle status">
          {#each ['All', ...projectStatuses] as status (status)}
            <button
              type="button"
              class="vp-filter-pill"
              class:active={projectStatusFilter === status}
              aria-pressed={projectStatusFilter === status}
              onclick={() => (projectStatusFilter = status as 'All' | ProjectStatus)}
            >
              {status}
            </button>
          {/each}
        </div>

        <section class="vp-panel" aria-label="All active projects">
          <div class="vp-head">
            <h2>Projects ({allActiveProjects.length})</h2>
            <label class="vp-search">
              <Search size={14} aria-hidden="true" />
              <input
                aria-label="Search all projects"
                dir="auto"
                placeholder="Filter projects…"
                bind:value={search}
              />
            </label>
          </div>
          {#if allActiveProjects.length}
            {#each allActiveProjects as item (`${item.workspace.workspaceId}:${item.project.projectId}`)}
              <a class="vp-row" href={portalHref(item.project)}>
                <WorkspaceBadge tone={item.workspace.tone} />
                <span class="vp-grow">
                  <strong dir="auto">{item.project.title}</strong>
                  <small dir="auto">
                    {item.workspace.name} · {item.project.origin
                      ? `Linked episode (${item.project.origin.episodeId})`
                      : 'Standalone project'}
                  </small>
                </span>
                <span class={`vp-badge ${statusClass(item.project.status)}`}>
                  {item.project.status}
                </span>
                <ChevronRight size={15} />
              </a>
            {/each}
          {:else}
            <p class="vp-empty">No matching projects across active workspaces.</p>
          {/if}
        </section>
      {:else if location.kind === 'workspace-projects'}
        {@const ws = location.workspace}
        <header class="vp-title-bar">
          <div class="vp-title-main">
            <WorkspaceBadge tone={ws.tone} large />
            <div>
              <h1 dir="auto">{ws.name} · Projects</h1>
              <p class="vp-sub" dir="auto">
                {ws.niche} · {nonArchivedCount(ws.workspaceId)} active
                {nonArchivedCount(ws.workspaceId) === 1 ? 'project' : 'projects'}
              </p>
            </div>
          </div>
          <div class="vp-actions">
            <button
              type="button"
              class="vp-primary"
              disabled={!contractAllowsEdits(registry.data, ws.workspaceId)}
              onclick={() => openNewProjectDialog(ws)}
            >
              <Plus size={15} />
              <span>New project</span>
            </button>
            <a class="vp-secondary" href={portalHref(ws)}>
              <FolderKanban size={15} />
              <span>Workspace overview</span>
            </a>
          </div>
        </header>

        <div class="vp-filter-bar" role="group" aria-label="Filter workspace projects by status">
          {#each ['All', ...projectStatuses] as status (status)}
            <button
              type="button"
              class="vp-filter-pill"
              class:active={projectStatusFilter === status}
              aria-pressed={projectStatusFilter === status}
              onclick={() => (projectStatusFilter = status as 'All' | ProjectStatus)}
            >
              {status}
            </button>
          {/each}
        </div>

        <section class="vp-panel" aria-label="Workspace projects list">
          <div class="vp-head">
            <h2>Projects ({workspaceProjects.length})</h2>
            <label class="vp-search">
              <Search size={14} aria-hidden="true" />
              <input
                aria-label="Search workspace projects"
                dir="auto"
                placeholder="Filter projects…"
                bind:value={search}
              />
            </label>
          </div>
          {#if workspaceProjects.length}
            {#each workspaceProjects as proj (proj.projectId)}
              <a class="vp-row" href={portalHref(proj)}>
                <span class="vp-grow">
                  <strong dir="auto">{proj.title}</strong>
                  <small dir="auto">
                    {proj.origin
                      ? `Linked episode · ${proj.origin.episodeId}`
                      : 'Standalone project'}
                    {#if proj.milestones.length}
                      {' · '}{proj.milestones.length}
                      {proj.milestones.length === 1 ? 'date' : 'dates'}
                    {/if}
                  </small>
                </span>
                <span class={`vp-badge ${statusClass(proj.status)}`}>{proj.status}</span>
                <ChevronRight size={15} />
              </a>
            {/each}
          {:else}
            <p class="vp-empty">No matching projects in this workspace.</p>
          {/if}
        </section>
      {:else if location.kind === 'workspace'}
        {@const ws = location.workspace}
        {@const contract = activeContract(registry.data, ws.workspaceId)}
        {@const status = ws.status ?? 'active'}
        {@const days = ttlDaysRemaining(ws, registry.lifecycleNow)}
        {@const health = healthReports.get(ws.workspaceId)}
        {@const policy = resolveWorkspaceSlo(ws.slo)}
        <header class="vp-title-bar">
          <div class="vp-title-main">
            <WorkspaceBadge tone={ws.tone} large />
            <div>
              <h1 dir="auto">{ws.name}</h1>
              <p class="vp-sub" dir="auto">
                {ws.niche} · {nonArchivedCount(ws.workspaceId)} active
                {nonArchivedCount(ws.workspaceId) === 1 ? 'project' : 'projects'}
              </p>
            </div>
          </div>
          <div class="vp-actions">
            <button
              type="button"
              class="vp-primary"
              disabled={!contractAllowsEdits(registry.data, ws.workspaceId)}
              onclick={() => openNewProjectDialog(ws)}
            >
              <Plus size={15} />
              <span>New project</span>
            </button>
            <button
              type="button"
              class="vp-secondary"
              disabled={!contractAllowsEdits(registry.data, ws.workspaceId)}
              onclick={() => openImportBundleDialog(ws)}
            >
              <Upload size={15} />
              <span>Import bundle…</span>
            </button>
            <a class="vp-secondary" href={portalHref(ws, 'agenda')}>
              <Calendar size={15} />
              <span>Workspace calendar</span>
            </a>
            <button type="button" class="vp-secondary" onclick={() => requestArchiveWorkspace(ws)}>
              <Archive size={15} />
              <span>Archive workspace</span>
            </button>
          </div>
        </header>

        <div class="vp-grid">
          <div class="vp-stack">
            {#if contract}
              <section class="vp-panel vp-panel-body" aria-label="Workspace contract">
                <div class="vp-head">
                  <h2>Workspace contract</h2>
                  <span class="vp-chip">{contract.status}</span>
                </div>
                <p class="vp-sub">
                  {contract.contractId} · Revision {contract.amendment + 1} · Effective {contract.effectiveFrom}
                </p>
                <p>{contract.owner.name} · {contract.owner.role} · {contract.owner.contact}</p>
                <p>
                  Isolation: {contract.isolation} · {nonArchivedCount(ws.workspaceId)}/{contract
                    .resources.maxProjects} projects · {registry.data.projects.filter(
                    (project) =>
                      project.workspaceId === ws.workspaceId &&
                      !project.archived &&
                      project.status === 'Active',
                  ).length}/{contract.resources.maxActiveProjects} active
                </p>
                <p>
                  Channels: {contract.resources.allowedChannels.join(', ') || 'None'} · Agents: {contract.resources.allowedAgentFamilies.join(
                    ', ',
                  ) || 'None'}
                </p>
                <p>
                  Declared quota: {contract.resources.storageQuotaMb} MB · Archive: {contract
                    .retention.archiveAfterDays ?? 'Unset'} days · Purge: {contract.retention
                    .purgeArchivedAfterDays ?? 'Unset'} days · Audit retained
                </p>
                <p>
                  Declared SLA: approval ≤ {contract.sla.approvalMaxHours}h · success ≥ {contract
                    .sla.taskSuccessMin * 100}% · P95 ≤ {contract.sla.agentResponseP95Ms}ms · review
                  every {contract.sla.reviewCadenceDays} days
                </p>
                <p class="vp-sub">
                  Fingerprint {contract.fingerprint} · {contract.signature
                    ? `Signed by ${contract.signature.signerLabel} · ${contract.signature.signedAt}`
                    : 'Unsigned'}
                </p>
                <p class="vp-sub">
                  Self-signed ECDSA P-256 provides local terms integrity. Owner identity is
                  declared.
                </p>
                {#if !contractAllowsEdits(registry.data, ws.workspaceId)}<p role="status">
                    Contract is read-only. Project changes are disabled.
                  </p>{/if}
                <div class="vp-actions">
                  <button
                    class="vp-secondary"
                    disabled={contractBusy}
                    onclick={() => void inspectContract(ws, false)}>Verify now</button
                  >
                  {#if !contract.signature && ['active', 'suspended'].includes(contract.status)}
                    <button
                      class="vp-secondary"
                      disabled={contractBusy}
                      onclick={() => void inspectContract(ws, true)}>Sign now</button
                    >
                  {/if}
                  {#if ['active', 'suspended'].includes(contract.status)}
                    <button
                      class="vp-secondary"
                      disabled={contractBusy}
                      onclick={() =>
                        (contractAmending = { id: contract.contractId, revision: ws.revision })}
                      >Amend</button
                    >
                  {/if}
                </div>
                {#if contractVerification?.id === contract.contractId}
                  <p role="status">
                    Fingerprint {contractVerification.result.fingerprintOk ? 'valid' : 'failed'} · SHA-256
                    {contractVerification.result.digestOk ? 'valid' : 'unverified'} · ECDSA {contractVerification
                      .result.signatureOk
                      ? 'valid'
                      : 'unverified'}
                  </p>
                {/if}
                {#if ['active', 'suspended'].includes(contract.status)}
                  {#key contract.contractId + contract.status}
                    <form
                      class="contract-form"
                      onsubmit={(event) => updateContract(event, ws, false)}
                    >
                      <label
                        >Change contract status <select name="status"
                          ><option value={contract.status === 'active' ? 'suspended' : 'active'}
                            >{contract.status === 'active' ? 'Suspend' : 'Reactivate'}</option
                          ><option value="terminated">Terminate permanently</option></select
                        ></label
                      >
                      <label>Reason <input name="reason" required /></label>
                      <button class="vp-secondary" disabled={contractBusy}>Update status</button>
                    </form>
                  {/key}
                {/if}
                {#if contractAmending?.id === contract.contractId && ['active', 'suspended'].includes(contract.status)}
                  <form class="contract-form" onsubmit={(event) => updateContract(event, ws, true)}>
                    <h3>Amend contract</h3>
                    <label>Owner <input name="owner" value={contract.owner.name} required /></label>
                    <label>Role <input name="role" value={contract.owner.role} required /></label>
                    <label
                      >Contact <input
                        name="contact"
                        value={contract.owner.contact}
                        required
                      /></label
                    >
                    <label
                      >Isolation <select name="isolation" value={contract.isolation}
                        ><option>isolated</option><option>shared</option><option>dedicated</option
                        ></select
                      ></label
                    >
                    <label
                      >Effective date <input
                        name="effective"
                        type="date"
                        value={contract.effectiveFrom}
                        required
                      /></label
                    >
                    <label
                      >Maximum projects <input
                        name="maxProjects"
                        type="number"
                        min="1"
                        value={contract.resources.maxProjects}
                        required
                      /></label
                    >
                    <label
                      >Maximum active projects <input
                        name="maxActive"
                        type="number"
                        min="1"
                        value={contract.resources.maxActiveProjects}
                        required
                      /></label
                    >
                    <label
                      >Quota MB <input
                        name="quota"
                        type="number"
                        min="1"
                        value={contract.resources.storageQuotaMb}
                        required
                      /></label
                    >
                    <label
                      >Channels <input
                        name="channels"
                        value={contract.resources.allowedChannels.join(', ')}
                      /></label
                    >
                    <label
                      >Agent families <input
                        name="agents"
                        value={contract.resources.allowedAgentFamilies.join(', ')}
                      /></label
                    >
                    <label
                      >Archive days <input
                        name="archive"
                        type="number"
                        min="1"
                        value={contract.retention.archiveAfterDays ?? ''}
                      /></label
                    >
                    <label
                      >Purge days <input
                        name="purge"
                        type="number"
                        min="1"
                        value={contract.retention.purgeArchivedAfterDays ?? ''}
                      /></label
                    >
                    <label
                      >Approval hours <input
                        name="approval"
                        type="number"
                        min="1"
                        value={contract.sla.approvalMaxHours}
                        required
                      /></label
                    >
                    <label
                      >Minimum success (%) <input
                        name="success"
                        type="number"
                        step="any"
                        min="0.01"
                        max="100"
                        value={contract.sla.taskSuccessMin * 100}
                        required
                      /></label
                    >
                    <label
                      >Response P95 (ms) <input
                        name="p95"
                        type="number"
                        min="1"
                        value={contract.sla.agentResponseP95Ms}
                        required
                      /></label
                    >
                    <label
                      >Review cadence (days) <input
                        name="cadence"
                        type="number"
                        min="1"
                        value={contract.sla.reviewCadenceDays}
                        required
                      /></label
                    >
                    <label>Amendment reason <input name="reason" required /></label>
                    <div class="vp-actions">
                      <button class="vp-primary" disabled={contractBusy}>Create amendment</button
                      ><button
                        type="button"
                        class="vp-secondary"
                        onclick={() => (contractAmending = null)}>Cancel</button
                      >
                    </div>
                  </form>
                {/if}
                <h3>Contract history</h3>
                {#each contractHistory(registry.data, ws.workspaceId) as revision (revision.contractId)}
                  <p class="vp-sub">
                    R{revision.amendment + 1} · {revision.status} · {revision.fingerprint} · {revision.signature
                      ? 'Signed'
                      : 'Unsigned'}{revision.supersedes
                      ? ` · Supersedes ${revision.supersedes}`
                      : ''}
                  </p>
                {/each}
                <h3>Audit log</h3>
                {#each auditOf(registry.data)
                  .filter((entry) => entry.workspaceId === ws.workspaceId)
                  .slice()
                  .reverse() as entry (entry.id)}
                  <p class="vp-sub">{entry.at} · {entry.actor} · {entry.action} · {entry.detail}</p>
                {/each}
              </section>
            {:else if ws.contractId}
              <p role="alert">Contract record unavailable. Workspace is read-only.</p>
            {/if}
            <section class="vp-panel vp-panel-body" aria-label="Workspace health">
              <div class="vp-head">
                <h2>Workspace health</h2>
                <span class="vp-chip health-chip" data-health={health?.state ?? 'unknown'}>
                  {health?.state ?? 'unknown'}
                </span>
              </div>
              {#if health}
                <p class="vp-sub">
                  {health.knownCount
                    ? `${health.healthyCount}/${health.knownCount} known checks healthy`
                    : 'No known checks'}
                  · {health.dimensions.length - health.knownCount} unknown · local catalog and simulation
                  evidence
                </p>
                <div class="health-table-scroll">
                  <table class="health-table">
                    <thead
                      ><tr
                        ><th scope="col">Dimension</th><th scope="col">State</th><th scope="col"
                          >Evidence and next step</th
                        ></tr
                      ></thead
                    >
                    <tbody>
                      {#each health.dimensions as dimension (dimension.id)}
                        <tr>
                          <th scope="row">{healthLabels[dimension.id]}</th>
                          <td
                            ><span class="vp-chip health-chip" data-health={dimension.state}
                              >{dimension.state}</span
                            ></td
                          >
                          <td
                            >{dimension.evidence}
                            {#if dimension.recommendation}
                              <small>{dimension.recommendation}</small>
                            {/if}
                          </td>
                        </tr>
                      {/each}
                    </tbody>
                  </table>
                </div>
                <div class="vp-actions">
                  <a class="vp-link" href={portalHref(ws, 'agenda')}>Calendar</a>
                  <a class="vp-link" href={appendScopeQuery('/channels/connected-channels', ws)}
                    >Connected Channels</a
                  >
                  <a class="vp-link" href={appendScopeQuery('/ai-system/runs-observability', ws)}
                    >Runs &amp; Observability</a
                  >
                  <a class="vp-link" href={appendScopeQuery('/analyze/overview', ws)}>Analyze</a>
                </div>
                <div class="health-section">
                  <h3>SLO alerts</h3>
                  <div aria-live="polite">
                    {#each health.alerts.filter((alert) => !registry.isAlertAcked(alert.key)) as alert (alert.key)}
                      <div class="health-alert">
                        <span class="vp-chip health-chip" data-health={alert.severity}
                          >{alert.severity}</span
                        >
                        <p>{alert.message}</p>
                        <button
                          type="button"
                          class="vp-secondary"
                          onclick={() => registry.ackAlert(alert.key)}
                          >Acknowledge · تم الاطلاع</button
                        >
                      </div>
                    {:else}
                      <p class="vp-sub">
                        No unacknowledged breaches. Unknown dimensions remain visible in the table.
                      </p>
                    {/each}
                  </div>
                </div>
              {:else}
                <p class="vp-sub">Workspace health evidence is loading.</p>
              {/if}
              <div class="health-section">
                <div class="vp-head">
                  <h3>Service level objectives (SLOs)</h3>
                  {#if !sloEditor || sloEditor.workspaceId !== ws.workspaceId}
                    <button type="button" class="vp-secondary" onclick={() => editSlo(ws)}
                      >Edit SLOs</button
                    >
                  {/if}
                </div>
                {#if !policy}
                  <p class="vp-sub">
                    The saved policy is invalid. Edit SLOs to restore a valid policy.
                  </p>
                {/if}
                {#if sloEditor?.workspaceId === ws.workspaceId}
                  <form class="health-policy" onsubmit={saveSlo}>
                    {#each sloFields as field (field.key)}
                      <label>
                        {field.label}
                        <input
                          name={field.key}
                          type="number"
                          required
                          min="0"
                          max={field.max}
                          step={field.step}
                          value={sloEditor.values[field.key]}
                        />
                      </label>
                    {/each}
                    <div class="vp-actions">
                      <button type="submit" class="vp-primary">Save SLOs</button>
                      <button type="button" class="vp-secondary" onclick={() => (sloEditor = null)}
                        >Cancel</button
                      >
                    </div>
                  </form>
                {:else if policy}
                  <dl class="health-policy">
                    {#each sloFields as field (field.key)}
                      <div>
                        <dt>{field.label}</dt>
                        <dd>{policy[field.key]}</dd>
                      </div>
                    {/each}
                  </dl>
                {/if}
              </div>
            </section>
            <section class="vp-panel vp-panel-body" aria-label="Workspace lifecycle">
              <div class="vp-head">
                <h2>Lifecycle</h2>
                <span class="vp-chip">{status}</span>
              </div>
              <div class="vp-actions">
                <label>
                  Workspace status
                  <select
                    value={status}
                    onchange={(event) =>
                      changeWorkspaceStatus(ws, event.currentTarget.value as WorkspaceStatus)}
                  >
                    <option value={status}>{status}</option>
                    {#each workspaceTransitions[status] as next (next)}
                      <option value={next}>{next}</option>
                    {/each}
                  </select>
                </label>
                {#if status === 'disposable'}
                  <form class="vp-actions" onsubmit={(event) => changeWorkspaceTtl(event, ws)}>
                    <label>
                      Days of inactivity
                      <input
                        name="ttlDays"
                        type="number"
                        min="1"
                        max={WORKSPACE_TTL_MAX_DAYS}
                        required
                        value={ws.ttlDays ?? DEFAULT_DISPOSABLE_TTL_DAYS}
                      />
                    </label>
                    <button class="vp-secondary" type="submit">Save inactivity period</button>
                  </form>
                {/if}
              </div>
              {#if days !== null}<p class="vp-sub">
                  {days}
                  {days === 1 ? 'day' : 'days'} remaining without activity
                </p>{/if}
            </section>
            <section class="vp-panel" aria-label="Workspace projects">
              <div class="vp-head">
                <h2>Projects</h2>
                <label class="vp-search">
                  <Search size={14} aria-hidden="true" />
                  <input
                    aria-label="Search workspace projects"
                    dir="auto"
                    placeholder="Filter projects…"
                    bind:value={search}
                  />
                </label>
              </div>
              {#if workspaceProjects.length}
                {#each workspaceProjects as proj (proj.projectId)}
                  <a class="vp-row" href={portalHref(proj)}>
                    <span class="vp-grow">
                      <strong dir="auto">{proj.title}</strong>
                      <small dir="auto">
                        {#if proj.origin}
                          Linked episode · {proj.origin.episodeId}
                        {:else}
                          Standalone project
                        {/if}
                        {#if proj.milestones.length}
                          · {proj.milestones.length}
                          {proj.milestones.length === 1 ? 'date' : 'dates'}
                        {/if}
                      </small>
                    </span>
                    <span class={`vp-badge ${statusClass(proj.status)}`}>{proj.status}</span>
                    <ChevronRight size={15} />
                  </a>
                {/each}
              {:else}
                <p class="vp-empty">
                  {search.trim()
                    ? 'No matching projects in this workspace.'
                    : 'No active projects yet. Create a standalone video project or link an episode.'}
                </p>
              {/if}
            </section>

            <section class="vp-panel vp-panel-body" aria-label="Workspace pre-project inbox">
              <div class="vp-head">
                <h2>Pre-project inbox</h2>
                <span class="vp-chip">
                  {workspaceInbox.filter((entry) => entry.status === 'saved').length} saved ·
                  {workspaceInbox.filter((entry) => entry.status === 'promoted').length} promoted
                </span>
              </div>
              <p class="vp-note" style="margin-top: 0; margin-bottom: 10px;">
                Saved News signals stay workspace-scoped with no project ID until you explicitly
                confirm promotion into a Draft project.
              </p>
              {#if workspaceInbox.length}
                {#each workspaceInbox as item (item.signalId)}
                  {@const promotedProject = item.promotedProjectId
                    ? findProject(registry.data, {
                        workspaceId: ws.workspaceId,
                        projectId: item.promotedProjectId,
                      })
                    : undefined}
                  <div class="vp-row vp-inbox-row" data-signal-id={item.signalId}>
                    <span class="vp-grow">
                      <strong dir="auto">{item.title}</strong>
                      <small dir="auto">
                        {item.sampleLabel} · {item.signalId} · r{item.revision} ·
                        {item.status === 'promoted'
                          ? `Promoted (${item.promotedProjectId})`
                          : 'No project ID yet'}
                      </small>
                    </span>
                    {#if item.status === 'saved'}
                      <div class="vp-actions">
                        <button
                          type="button"
                          class="vp-secondary"
                          onclick={() => openPromoteInboxDialog(ws, item)}
                        >
                          <Plus size={14} />
                          <span>Promote to project…</span>
                        </button>
                        <button
                          type="button"
                          class="vp-icon-btn"
                          aria-label={`Remove ${item.title} from inbox`}
                          onclick={() => handleRemoveInbox(ws.workspaceId, item.signalId)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    {:else}
                      <div class="vp-actions">
                        <span class="vp-badge active">Promoted</span>
                        {#if promotedProject && !promotedProject.archived}
                          <a class="vp-secondary" href={portalHref(promotedProject)}>
                            <span>Open project</span>
                            <ArrowRight size={14} />
                          </a>
                        {:else}
                          <span class="vp-chip">Archived project</span>
                        {/if}
                      </div>
                    {/if}
                  </div>
                {/each}
              {:else}
                <p class="vp-empty">
                  No saved signals yet. Save a story from
                  <a class="vp-link" href={portalHref(undefined, 'news')}>News</a>
                  to stage it here before creating a project.
                </p>
              {/if}
            </section>
          </div>

          <div class="vp-stack">
            <section class="vp-panel vp-panel-body" aria-label="Workspace tools">
              <div class="vp-head">
                <h2>Workspace tools</h2>
                <span class="vp-chip">Capability scope</span>
              </div>
              <div class="vp-tools-list">
                <div class="vp-tool-item">
                  <div>
                    <strong>Ideas Lab</strong>
                    <small>
                      {ideas.peekCount(ws.workspaceId) > 0
                        ? `${ideas.peekCount(ws.workspaceId)} workspace ${ideas.peekCount(ws.workspaceId) === 1 ? 'idea' : 'ideas'} in this session · promote ideas once into Draft projects.`
                        : `Session-only Ideas Lab for ${ws.name} (starts empty; promote ideas once into Draft projects).`}
                    </small>
                  </div>
                  <a
                    class="vp-secondary"
                    href={appendScopeQuery('/pre-production/ideas?view=board', ws)}
                  >
                    <Lightbulb size={14} />
                    <span>Open</span>
                  </a>
                </div>
                <div class="vp-tool-item">
                  <div>
                    <strong>Series Studio</strong>
                    <small>
                      {#if isFixtureSeriesWorkspaceId(ws.workspaceId)}
                        Independent workspace module · manages seasons, canon, and episodes for
                        {ws.name} ({workspaceSeriesCounts.series} series, {workspaceSeriesCounts.episodes}
                        {workspaceSeriesCounts.episodes === 1 ? 'episode' : 'episodes'}).
                      {:else if workspaceSeriesCounts.series > 0}
                        Session-only Series Studio for {ws.name} · {workspaceSeriesCounts.series}
                        series, {workspaceSeriesCounts.episodes}
                        {workspaceSeriesCounts.episodes === 1 ? 'episode' : 'episodes'} in this session.
                      {:else}
                        Session-only Series Studio for {ws.name} (starts empty with zero demo fixtures;
                        standalone projects work independently).
                      {/if}
                    </small>
                  </div>
                  <a class="vp-secondary" href={seriesWorkspaceHref(ws.workspaceId)}>
                    <Layers size={14} />
                    <span>Open</span>
                  </a>
                </div>
                <div class="vp-tool-item">
                  <div>
                    <strong>Research Lab</strong>
                    <small>
                      {#if isFixtureSeriesWorkspaceId(ws.workspaceId)}
                        Workspace-scoped evidence desk with local fixture datasets.
                      {:else}
                        Session-only Research workspace for {ws.name} (simulated boundary; no foreign
                        fixtures attached).
                      {/if}
                    </small>
                  </div>
                  <a class="vp-secondary" href={appendScopeQuery('/pre-production/research', ws)}>
                    <FlaskConical size={14} />
                    <span>Open</span>
                  </a>
                </div>
                <div class="vp-tool-item">
                  <div>
                    <strong>Script Editor</strong>
                    <small>
                      Isolated per project (workspaceId + projectId). Open from any Draft or Active
                      project.
                    </small>
                  </div>
                  <span class="vp-chip">Project-scoped</span>
                </div>
                <div class="vp-tool-item">
                  <div>
                    <strong>Media Library</strong>
                    <small>
                      Canonical workspace asset registry, version lineage, and contextual rights
                      (starts empty with zero foreign demo clips).
                    </small>
                  </div>
                  <a class="vp-secondary" href={appendScopeQuery('/library', ws)}>
                    <FolderKanban size={14} />
                    <span>Open</span>
                  </a>
                </div>
                <div class="vp-tool-item vp-tool-item-stack">
                  <div>
                    <strong>Workspace DNA · Fork &amp; Snapshot</strong>
                    <small>
                      Fork a sandbox copy, export a portable DNA snapshot, or import DNA as a new
                      workspace. Originals stay untouched.
                    </small>
                  </div>
                  <div class="vp-actions">
                    <button
                      type="button"
                      class="vp-secondary"
                      onclick={() => requestForkWorkspace(ws)}
                    >
                      <Layers size={14} /><span>Fork sandbox</span>
                    </button>
                    <button type="button" class="vp-secondary" onclick={() => handleExportDna(ws)}>
                      <Download size={14} /><span>Export DNA</span>
                    </button>
                    <button
                      type="button"
                      class="vp-secondary"
                      onclick={() => (dialog = { kind: 'import-dna' })}
                    >
                      <Upload size={14} /><span>Import DNA…</span>
                    </button>
                  </div>
                </div>
                <div class="vp-tool-item">
                  <div>
                    <strong>Media Intelligence</strong>
                    <small>
                      Derived semantic search and smart collections synchronized read-only from this
                      workspace’s Library.
                    </small>
                  </div>
                  <a
                    class="vp-secondary"
                    href={appendScopeQuery('/media-intelligence/semantic-search', ws)}
                  >
                    <Search size={14} />
                    <span>Open</span>
                  </a>
                </div>
                <div class="vp-tool-item">
                  <div>
                    <strong>Templates</strong>
                    <small>
                      Workspace template governance, compatibility preflight, and version-pinned
                      Studio handoffs.
                    </small>
                  </div>
                  <a class="vp-secondary" href={appendScopeQuery('/templates', ws)}>
                    <Layers size={14} />
                    <span>Open</span>
                  </a>
                </div>
                <div class="vp-tool-item">
                  <div>
                    <strong>Channels · Distribution &amp; Publishing</strong>
                    <small>
                      Workspace-scoped destinations, release packages, and simulated publishing
                      (starts empty with zero foreign demo channels).
                    </small>
                  </div>
                  <a class="vp-secondary" href={appendScopeQuery('/channels/overview', ws)}>
                    <Radio size={14} />
                    <span>Open</span>
                  </a>
                </div>
                <div class="vp-tool-item">
                  <div>
                    <strong>Analytics · Evidence &amp; Learning</strong>
                    <small>
                      Release-linked performance inquiry, hypotheses, and candidate learnings (zero
                      fabricated metrics or demo telemetry).
                    </small>
                  </div>
                  <a class="vp-secondary" href={appendScopeQuery('/analyze/overview', ws)}>
                    <LineChart size={14} />
                    <span>Open</span>
                  </a>
                </div>
                <div class="vp-tool-item">
                  <div>
                    <strong>Strategy · Doctrine &amp; Growth</strong>
                    <small>
                      Channel charter and release-linked strategic review over canonical Channels
                      and Analytics references.
                    </small>
                  </div>
                  <a
                    class="vp-secondary"
                    href={appendScopeQuery('/strategy/doctrine-positioning', ws)}
                  >
                    <Target size={14} />
                    <span>Open</span>
                  </a>
                </div>
                <div class="vp-tool-item">
                  <div>
                    <strong>AI System · Context &amp; Governance</strong>
                    <small>
                      Global Agents, Skills &amp; Models paired with workspace-isolated context
                      packets, memory candidates, and human-approved execution proposals.
                    </small>
                  </div>
                  <a class="vp-secondary" href={appendScopeQuery('/ai-system/command-center', ws)}>
                    <Layers size={14} />
                    <span>Open</span>
                  </a>
                </div>
                <div class="vp-tool-item">
                  <div>
                    <strong>Calendar</strong>
                    <small
                      >Book video production and workspace activities, with dates shared to the
                      global calendar.</small
                    >
                  </div>
                  <a class="vp-secondary" href={portalHref(ws, 'agenda')}>
                    <Calendar size={14} />
                    <span>Open</span>
                  </a>
                </div>
              </div>
              <details style="margin-top: 14px;">
                <summary class="vp-link">Preview modules (sample fixtures)</summary>
                <p class="vp-note">
                  These VAS modules still load illustrative demo fixtures and do not receive your
                  project automatically.
                </p>
                <div class="vp-tools-list" style="margin-top: 10px;">
                  {#each previewModuleLinks as mod (mod.href)}
                    <a class="vp-tool-item" href={mod.href}>
                      <div>
                        <strong>{mod.label}</strong>
                        <small>{mod.note}</small>
                      </div>
                      <ExternalLink size={14} />
                    </a>
                  {/each}
                </div>
              </details>
            </section>

            <section class="vp-panel" aria-label="Workspace upcoming dates">
              <div class="vp-head">
                <h2>Workspace dates</h2>
                <a class="vp-link" href={portalHref(ws, 'agenda')}>
                  <span>Full agenda</span>
                  <ArrowRight size={14} />
                </a>
              </div>
              <AgendaList
                entries={workspaceAgenda.slice(0, 4)}
                showWorkspace={false}
                emptyText="No active dates in this workspace yet."
              />
            </section>
          </div>
        </div>
      {:else if location.kind === 'workspace-agenda'}
        {#key location.workspace.workspaceId}
          <CalendarWorkbench
            workspace={location.workspace}
            initialDay={hydrated ? page.url.searchParams.get('day') : null}
          />
        {/key}
      {:else if location.kind === 'project'}
        {@const ws = location.workspace}
        {@const proj = location.project}
        {@const allowedTransitions = transitions[proj.status]}
        <header class="vp-title-bar">
          <div>
            <div class="vp-actions" style="margin-bottom: 8px;">
              <span class={`vp-badge ${statusClass(proj.status)}`}>{proj.status}</span>
              <span class="vp-chip">Revision r{proj.revision}</span>
              <span class="vp-chip" dir="auto">{ws.name}</span>
              {#if proj.sourceSignalId}
                <span class="vp-chip sample">Promoted signal · {proj.sourceSignalId}</span>
              {/if}
              {#if proj.sourceIdeaId}
                <span class="vp-chip sample">Promoted idea · {proj.sourceIdeaId}</span>
              {/if}
            </div>
            <h1 dir="auto">{proj.title}</h1>
          </div>
          <div class="vp-actions">
            {#if projectEditable}
              <a class="vp-primary" href={portalHref(proj, 'script')}>
                <FilePenLine size={15} />
                <span>Open Script</span>
              </a>
              <button
                type="button"
                class="vp-secondary"
                onclick={() => (dialog = { kind: 'edit-project', project: proj })}
              >
                <Pencil size={14} />
                <span>Edit details</span>
              </button>
            {:else}
              <a class="vp-secondary" href={portalHref(proj, 'script')}>
                <FilePenLine size={15} />
                <span>Inspect Script (read-only)</span>
              </a>
            {/if}
            <button
              type="button"
              class="vp-secondary"
              onclick={() => openExportBundleDialog(ws, proj)}
            >
              <Download size={14} />
              <span>Export bundle</span>
            </button>
            <button type="button" class="vp-secondary" onclick={() => requestArchiveProject(proj)}>
              <Archive size={14} />
              <span>Archive project</span>
            </button>
          </div>
        </header>

        {#if !projectEditable}
          <div class="vp-banner warn" role="status">
            <span>
              <strong>Editing locked ({proj.status}):</strong> Brief, dates, and Script edits are
              locked while the project is {proj.status}. You can still inspect the Script draft,
              revision history, and Export in read-only mode.
              {#if proj.status === 'Paused'}
                Resume the project to continue editing.
              {:else if proj.status === 'Completed'}
                Reopen the project to edit Script again.
              {:else}
                Restore the project to Draft to resume work.
              {/if}
            </span>
          </div>
        {/if}

        <section class="vp-actions vp-actions-strip" aria-label="Project lifecycle actions">
          {#each allowedTransitions as target (target)}
            {@const spec = transitionAction(proj.status, target)}
            <button
              type="button"
              class={target === 'Cancelled' ? 'vp-danger-ghost' : 'vp-secondary'}
              onclick={() => requestTransition(proj, target)}
            >
              <span>{spec.label}</span>
            </button>
          {/each}
        </section>

        <div class="vp-grid">
          <div class="vp-stack">
            <section class="vp-panel vp-panel-body" aria-label="Project brief">
              <div class="vp-head">
                <h2>Brief &amp; intent</h2>
                <span class="vp-chip">
                  {projectEditable ? 'Editable' : 'Locked'}
                </span>
              </div>
              <p class="vp-copy" dir="auto">
                {proj.brief || 'No brief recorded yet. Add a brief to clarify the video objective.'}
              </p>
              <p class="vp-note">
                Project status tracks editorial work state only. Marking a project Completed is a
                manual decision and does not verify Readiness gates, episode approval, or channel
                publication. Opening Script does not create an editorial approval or production
                handoff.
              </p>
            </section>

            <section class="vp-panel vp-panel-body" aria-label="Series Studio episode link">
              <div class="vp-head">
                <h2>Series Studio reference</h2>
                <span class="vp-chip">
                  {proj.origin ? 'Linked episode' : 'Standalone'}
                </span>
              </div>
              {#if proj.origin}
                {#if projectLinkStatus?.kind === 'missing' || projectLinkStatus?.kind === 'changed'}
                  <div class="vp-banner warn" role="status">
                    <span style="display: flex; align-items: flex-start; gap: 8px;">
                      <AlertTriangle size={16} style="flex: none; margin-top: 2px;" />
                      <span>{projectLinkStatus.message}</span>
                    </span>
                  </div>
                {:else if projectLinkStatus?.kind === 'unsupported'}
                  <p class="vp-note">{projectLinkStatus.message}</p>
                {/if}
                <p class="vp-copy" dir="auto">
                  <strong>
                    {#if projectLinkStatus?.kind === 'valid'}
                      EP{String(projectLinkStatus.episode.order).padStart(2, '0')} ·
                      {projectLinkStatus.episode.episodeTitle}
                    {:else}
                      {proj.origin.capturedTitle ?? proj.origin.episodeId}
                    {/if}
                  </strong>
                </p>
                <p class="vp-note">
                  Series: <code>{proj.origin.seriesId}</code> · Season:
                  <code>{proj.origin.seasonId}</code> · Episode:
                  <code>{proj.origin.episodeId}</code>
                </p>
                <div class="vp-actions" style="margin-top: 14px;">
                  <a class="vp-secondary" href={episodeHref(ws.workspaceId, proj.origin)}>
                    <Layers size={14} />
                    <span>Open episode</span>
                  </a>
                </div>
                <p class="vp-note">
                  Series Studio remains the canonical owner of episode plans, ordering, and
                  approvals. This project stores an immutable reference only.
                </p>
              {:else}
                <p class="vp-copy">
                  Standalone video project — not bound to any Series Studio episode.
                </p>
              {/if}
            </section>

            <section class="vp-panel vp-panel-body" aria-label="Scoped project entry points">
              <div class="vp-head">
                <h2>Scoped project tools</h2>
                <span class="vp-chip">Identity-checked</span>
              </div>
              <div class="vp-tools-list">
                <div class="vp-tool-item vp-tool-item-stack">
                  <div>
                    <strong>Research Lab · Scoped Intake</strong>
                    <small>
                      {projectResearchQuestionCount > 0
                        ? `${projectResearchQuestionCount} reviewed question${projectResearchQuestionCount === 1 ? '' : 's'} received in Research Lab for this project.`
                        : 'Prepare an approved, revision-pinned brief before Research Lab accepts questions.'}
                    </small>
                  </div>
                  <div class="vp-actions">
                    {#if projectEditable}
                      <button
                        type="button"
                        class="vp-secondary"
                        onclick={() =>
                          (dialog = { kind: 'research-handoff', workspace: ws, project: proj })}
                      >
                        <Send size={14} />
                        <span>Review Research intake…</span>
                      </button>
                    {/if}
                    <a
                      class="vp-secondary"
                      href={appendScopeQuery('/pre-production/research', proj)}
                    >
                      <FlaskConical size={14} />
                      <span>Open in Research Lab</span>
                    </a>
                  </div>
                </div>
                <a class="vp-tool-item" href={appendScopeQuery('/pre-production/transcript', proj)}>
                  <div>
                    <strong>Transcript Intelligence</strong>
                    <small
                      >Project-scoped timed transcript (starts empty with zero foreign clips).</small
                    >
                  </div>
                  <ChevronRight size={15} />
                </a>
                <a
                  class="vp-tool-item"
                  href={appendScopeQuery('/pre-production/story/narrative-structure', proj)}
                >
                  <div>
                    <strong>Narrative Structure · Story Intelligence</strong>
                    <small>
                      Author grounded chapters &amp; beats linked to this project’s Research claims
                      and Script.
                    </small>
                  </div>
                  <ChevronRight size={15} />
                </a>
                <a class="vp-tool-item" href={appendScopeQuery('/pre-production/storyboard', proj)}>
                  <div>
                    <strong>Storyboard</strong>
                    <small
                      >Plan visual frames and pin approved Script blocks for this project.</small
                    >
                  </div>
                  <ChevronRight size={15} />
                </a>
                <a class="vp-tool-item" href={appendScopeQuery('/pre-production/shot-list', proj)}>
                  <div>
                    <strong>Shot List</strong>
                    <small>Build shots and pin approved Storyboard panels for this project.</small>
                  </div>
                  <ChevronRight size={15} />
                </a>
                <a
                  class="vp-tool-item"
                  href={appendScopeQuery('/pre-production/production-plan/blueprint', proj)}
                >
                  <div>
                    <strong>Blueprint · Production Plan</strong>
                    <small
                      >Define requirements, work packages, and deliverables linked to shots.</small
                    >
                  </div>
                  <ChevronRight size={15} />
                </a>
                <a
                  class="vp-tool-item"
                  href={appendScopeQuery('/pre-production/production-plan/runway', proj)}
                >
                  <div>
                    <strong>Runway · Scheduling</strong>
                    <small
                      >Receive compiled Blueprint contracts and approve a schedule baseline.</small
                    >
                  </div>
                  <ChevronRight size={15} />
                </a>
                <a
                  class="vp-tool-item"
                  href={appendScopeQuery('/pre-production/production-plan/readiness', proj)}
                >
                  <div>
                    <strong>Readiness · Authorization Gate</strong>
                    <small
                      >Inspect validated Runway baselines and record scoped producer sign-off.</small
                    >
                  </div>
                  <ChevronRight size={15} />
                </a>
                <a
                  class="vp-tool-item"
                  href={appendScopeQuery('/pre-production/creative-workflows/editor', proj)}
                >
                  <div>
                    <strong>Creative Workflows</strong>
                    <small>
                      Project-scoped Creative Graph DAG for Library-pinned assets, Gate 2
                      simulation, and Gate 3 Studio handoffs.
                    </small>
                  </div>
                  <ChevronRight size={15} />
                </a>
                <a class="vp-tool-item" href={appendScopeQuery('/studio/execution-hub', proj)}>
                  <div>
                    <strong>Studio Hub · Scene Execution</strong>
                    <small>
                      Canonical CIB execution cockpit, provider routing, authorization, and
                      reconciliation for this project.
                    </small>
                  </div>
                  <Film size={14} />
                </a>
                <a class="vp-tool-item" href={appendScopeQuery('/studio/review-compare', proj)}>
                  <div>
                    <strong>Review</strong>
                    <small>
                      Scoped Studio Hub Review &amp; Compare for artifact lineage, QC, and Library
                      registration.
                    </small>
                  </div>
                  <ClipboardCheck size={14} />
                </a>
                <a class="vp-tool-item" href={appendScopeQuery('/channels/publishing', proj)}>
                  <div>
                    <strong>Publishing · Channels</strong>
                    <small>
                      Stage approved Studio deliverables into revision-pinned, simulated release
                      packages.
                    </small>
                  </div>
                  <Radio size={14} />
                </a>
                <a class="vp-tool-item" href={appendScopeQuery('/analyze/overview', proj)}>
                  <div>
                    <strong>Performance · Analytics</strong>
                    <small>
                      Canonical release-linked Analytics workspace (zero fabricated telemetry).
                    </small>
                  </div>
                  <LineChart size={14} />
                </a>
              </div>
            </section>
          </div>

          <section class="vp-panel vp-panel-body" aria-label="Project dates and milestones">
            <div class="vp-head">
              <h2>Dates &amp; milestones</h2>
              {#if projectEditable}
                <button
                  type="button"
                  class="vp-secondary"
                  onclick={() => (dialog = { kind: 'add-milestone', project: proj })}
                >
                  <Plus size={14} />
                  <span>Add date</span>
                </button>
              {/if}
            </div>

            {#if proj.status === 'Completed' || proj.status === 'Cancelled'}
              <p class="vp-note" style="margin-top: 0; margin-bottom: 12px;">
                Because this project is {proj.status}, these dates are hidden from the active
                Calendar but preserved here.
              </p>
            {/if}

            {#if proj.milestones.length}
              {#each proj.milestones as ms (ms.id)}
                {@const day = formatCalendarDay(ms.date)}
                <div class="vp-milestone-row">
                  <time class="vp-date-tile" datetime={ms.date} title={day.full}>
                    <span>{day.month}</span>
                    <b>{day.day}</b>
                  </time>
                  <span class="vp-grow">
                    <strong>{ms.kind}</strong>
                    <small dir="auto">{ms.note || day.full}</small>
                  </span>
                  {#if projectEditable}
                    <button
                      type="button"
                      class="vp-icon-btn"
                      aria-label={`Remove ${ms.kind} on ${ms.date}`}
                      onclick={() => handleRemoveMilestone(proj, ms.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  {/if}
                </div>
              {/each}
            {:else}
              <p class="vp-empty">
                No dates scheduled yet. Add a Review, Recording, Deadline, or Publication target.
              </p>
            {/if}

            <p class="vp-note">
              Stored as calendar days (YYYY-MM-DD). Changing a publication target never publishes to
              any channel or triggers external reminders.
            </p>
          </section>
        </div>
      {:else if location.kind === 'news'}
        <header class="vp-title-bar">
          <div>
            <div class="vp-actions" style="margin-bottom: 8px;">
              <span class="vp-chip sample">Sample news · illustrative local feed</span>
            </div>
            <h1>News</h1>
            <p class="vp-sub">
              Inspect sample stories without creating projects. Save a story to a workspace
              pre-project inbox (no project ID yet), or convert directly into a Draft after choosing
              the destination workspace.
            </p>
          </div>
        </header>

        <div class="vp-stack">
          {#each sampleStories as story (story.id)}
            {@const savedPlaces = storyInboxLocations(story.id)}
            <article class="vp-story" data-story-id={story.id}>
              <div class="vp-story-meta">
                <span class="vp-chip sample">{story.sampleLabel}</span>
                <span>{story.category}</span>
                <span>·</span>
                <time datetime={story.date}>{formatCalendarDay(story.date).full}</time>
                {#each savedPlaces as place (`${place.workspaceName}:${place.status}`)}
                  <span class="vp-chip" dir="auto">
                    {place.status === 'promoted'
                      ? `Promoted in ${place.workspaceName}`
                      : `In ${place.workspaceName} inbox`}
                  </span>
                {/each}
              </div>
              <h2 dir="auto">{story.title}</h2>
              <p class="vp-copy" dir="auto">{story.summary}</p>
              {#if expandedStoryId === story.id}
                <div class="vp-banner" style="margin: 4px 0 0;">
                  <div>
                    <strong>Suggested angle (preview only — no project created yet):</strong>
                    <p class="vp-note" dir="auto" style="margin-top: 6px;">
                      {story.suggestedTitle} — {story.suggestedBrief}
                    </p>
                  </div>
                </div>
              {/if}
              <div class="vp-actions" style="margin-top: 4px;">
                <button
                  type="button"
                  class="vp-secondary"
                  aria-expanded={expandedStoryId === story.id}
                  onclick={() => (expandedStoryId = expandedStoryId === story.id ? '' : story.id)}
                >
                  <span>{expandedStoryId === story.id ? 'Hide story notes' : 'Inspect story'}</span>
                </button>
                <button
                  type="button"
                  class="vp-secondary"
                  disabled={activeWorkspaces.length === 0}
                  onclick={() => openSaveInboxDialog(story)}
                >
                  <Inbox size={14} />
                  <span>Save to workspace inbox…</span>
                </button>
                <button
                  type="button"
                  class="vp-primary"
                  disabled={activeWorkspaces.length === 0}
                  onclick={() => openNewsDraftDialog(story)}
                >
                  <Plus size={14} />
                  <span>Create draft…</span>
                </button>
              </div>
            </article>
          {/each}
        </div>
      {:else if location.kind === 'agenda'}
        <CalendarWorkbench initialDay={hydrated ? page.url.searchParams.get('day') : null} />
      {:else if location.kind === 'archive'}
        <header class="vp-title-bar">
          <div>
            <h1>Archive</h1>
            <p class="vp-sub">
              Archiving is separate from project status and never deletes data. Restoring a
              workspace preserves each project’s individual archive state and lifecycle status.
            </p>
          </div>
        </header>

        <section class="vp-panel vp-panel-body" aria-label="Expiry simulation">
          <form class="vp-actions" onsubmit={previewExpiry}>
            <label>
              Simulate days without activity
              <input
                type="number"
                min="0"
                max={WORKSPACE_TTL_MAX_DAYS}
                required
                bind:value={previewDays}
                oninput={() => (previewNames = null)}
              />
            </label>
            <button class="vp-secondary" type="submit">Preview expiry</button>
          </form>
          {#if previewNames}
            <p role="status">
              {previewNames.length
                ? `Would archive: ${previewNames.join(', ')}.`
                : 'No workspaces would expire.'}
            </p>
          {/if}
        </section>

        <div class="vp-grid">
          <section class="vp-panel vp-panel-body" aria-label="Archived workspaces">
            <div class="vp-head">
              <h2>Archived workspaces ({archivedWorkspaces.length})</h2>
            </div>
            {#if archivedWorkspaces.length}
              {#each archivedWorkspaces as ws (ws.workspaceId)}
                {@const totalProjects = registry.data.projects.filter(
                  (p) => p.workspaceId === ws.workspaceId,
                ).length}
                <div class="vp-row">
                  <WorkspaceBadge tone={ws.tone} />
                  <span class="vp-grow">
                    <strong dir="auto">{ws.name}</strong>
                    <small dir="auto">
                      {ws.niche} · {totalProjects}
                      {totalProjects === 1 ? 'project' : 'projects'} inside · {ws.archivedBy ===
                      'ttl'
                        ? 'Archived for inactivity'
                        : 'Manually archived'}
                    </small>
                  </span>
                  <button type="button" class="vp-secondary" onclick={() => restoreWorkspace(ws)}>
                    <ArchiveRestore size={14} />
                    <span>Restore workspace</span>
                  </button>
                </div>
              {/each}
            {:else}
              <p class="vp-empty">No archived workspaces.</p>
            {/if}
          </section>

          <section class="vp-panel vp-panel-body" aria-label="Archived projects">
            <div class="vp-head">
              <h2>Archived projects ({archivedProjects.length})</h2>
            </div>
            {#if archivedProjects.length}
              {#each archivedProjects as item (`${item.project.workspaceId}:${item.project.projectId}`)}
                <div class="vp-row">
                  <span class="vp-grow">
                    <strong dir="auto">{item.project.title}</strong>
                    <small dir="auto">
                      {item.project.origin
                        ? `${item.workspace.name} · Episode ${item.project.origin.episodeId} reserved`
                        : item.workspace.name}
                    </small>
                  </span>
                  <span class={`vp-badge ${statusClass(item.project.status)}`}>
                    {item.project.status}
                  </span>
                  <button
                    type="button"
                    class="vp-secondary"
                    onclick={() => restoreProject(item.project)}
                  >
                    <ArchiveRestore size={14} />
                    <span>Restore project</span>
                  </button>
                </div>
              {/each}
            {:else}
              <p class="vp-empty">No archived projects in active workspaces.</p>
            {/if}
          </section>
        </div>
      {:else if location.kind === 'invalid'}
        <section class="vp-invalid-card" role="alert">
          <div class="vp-actions">
            <span class="vp-chip">Destination unavailable</span>
          </div>
          <h1>{location.title}</h1>
          <p class="vp-copy">{location.reason}</p>
          <div class="vp-actions">
            <a class="vp-primary" href={location.backHref}>
              <ArrowLeft size={15} />
              <span>{location.backLabel}</span>
            </a>
            {#if location.backHref !== '/home'}
              <a class="vp-secondary" href={portalHref()}>
                <Home size={15} />
                <span>Return to Home</span>
              </a>
            {/if}
          </div>
        </section>
      {/if}
    </div>
  {/if}
</div>

{#if dialog}
  {#key dialog.kind}
    <PortalDialog
      {dialog}
      catalog={registry.data}
      inbox={registry.inbox}
      episodes={currentWorkspaceEpisodes}
      onclose={() => (dialog = null)}
      oncreateworkspace={handleCreateWorkspace}
      oncreateproject={handleCreateProject}
      onupdateproject={handleUpdateProject}
      onaddmilestone={handleAddMilestone}
      onsaveinbox={handleSaveInbox}
      onpromoteinbox={handlePromoteInbox}
      onresearchhandoff={handleResearchHandoff}
      onimportdna={handleImportDna}
      onimportbundle={handleImportBundle}
    />
  {/key}
{/if}

{#if toast}
  <div class="vp-toast" role="status" aria-live="polite">
    <span>{toast}</span>
    <button
      type="button"
      class="vp-icon-btn"
      aria-label="Dismiss notification"
      onclick={() => (toast = '')}
    >
      <X size={14} />
    </button>
  </div>
{/if}

<style>
  .contract-form {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 10px;
    padding: 12px;
    margin: 12px 0;
    border: 1px solid var(--line);
    border-radius: 8px;
  }
  .contract-form h3,
  .contract-form .vp-actions {
    grid-column: 1 / -1;
  }
  .contract-form label {
    display: grid;
    gap: 5px;
    color: var(--muted);
    font-size: 12px;
  }
  .contract-form input,
  .contract-form select {
    min-width: 0;
    padding: 7px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--surface, light-dark(var(--bg-elevated), #14242c));
    color: inherit;
  }
  .health-chip[data-health='healthy'] {
    color: light-dark(oklch(0.45 0.089 165.2), #91ddbc);
    border-color: light-dark(oklch(0.62 0.074 166.7), #3a7760);
    background: light-dark(var(--bg-overlay), #173b30);
  }
  .health-chip[data-health='warning'] {
    color: light-dark(oklch(0.45 0.079 80.9), #f1d19a);
    border-color: light-dark(oklch(0.62 0.072 81.9), #806738);
    background: light-dark(var(--bg-overlay), #352d20);
  }
  .health-chip[data-health='critical'] {
    color: light-dark(oklch(0.45 0.095 10.3), #ffafba);
    border-color: light-dark(oklch(0.62 0.091 7.4), #995563);
    background: light-dark(var(--bg-overlay), #3e262c);
  }
  .health-chip[data-health='unknown'] {
    color: var(--text-primary);
    border-color: light-dark(var(--border), #425b69);
    background: light-dark(var(--bg-overlay), #1b2c36);
  }
  .health-overview-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
    margin: 4px 0 12px;
  }
  .health-overview-tile {
    display: grid;
    gap: 4px;
    padding: 12px 14px;
    border: 1px solid var(--vp-hair);
    border-radius: 10px;
  }
  .health-overview-tile dt {
    color: var(--vp-sub);
    font-size: 12px;
  }
  .health-overview-tile dd {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
  }
  .health-overview-tile small {
    color: var(--vp-sub);
    font-size: 11.5px;
  }
  .health-overview-alerts {
    list-style: none;
    margin: 0 0 8px;
    padding: 0;
    display: grid;
    gap: 8px;
  }
  .health-overview-alerts li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 11px;
    border: 1px solid var(--vp-hair);
    border-radius: 8px;
  }
  @media (max-width: 960px) {
    .health-overview-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-width: 540px) {
    .health-overview-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .health-table-scroll {
    margin: 12px 0;
    overflow-x: auto;
  }
  .health-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
  }
  .health-table th,
  .health-table td {
    text-align: start;
    vertical-align: top;
    padding: 9px 7px;
    border-bottom: 1px solid var(--vp-hair);
    overflow-wrap: anywhere;
  }
  .health-table th {
    font-weight: 600;
  }
  .health-table small {
    display: block;
    color: var(--vp-sub);
    margin-top: 4px;
  }
  .health-section {
    border-top: 1px solid var(--vp-hair);
    margin-top: 16px;
    padding-top: 12px;
  }
  .health-section h3 {
    font-size: 14px;
  }
  .health-alert {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin: 8px 0;
    padding: 10px;
    background: light-dark(var(--bg-overlay), #122832);
    border-radius: 8px;
  }
  .health-alert p {
    flex: 1 1 180px;
    font-size: 12px;
  }
  .health-policy {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    font-size: 12px;
  }
  .health-policy label,
  .health-policy dt {
    color: var(--vp-sub);
  }
  .health-policy input {
    display: block;
    width: 100%;
    margin-top: 4px;
    padding: 8px;
    background: light-dark(var(--bg-elevated), #10212b);
    color: var(--vp-ink);
    border: 1px solid light-dark(var(--border), #36505d);
    border-radius: 6px;
  }
  .health-policy dd {
    margin: 3px 0 0;
    font-weight: 600;
  }
  .health-policy .vp-actions {
    grid-column: 1 / -1;
  }
  @media (max-width: 600px) {
    .health-policy {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
