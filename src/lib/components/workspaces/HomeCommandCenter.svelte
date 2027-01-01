<script lang="ts">
  import {
    ArchiveRestore,
    ArrowRight,
    Calendar,
    ChevronRight,
    Plus,
    Radio,
    Search,
    Upload,
  } from 'lucide-svelte';
  import {
    activeContract,
    calendarAgenda,
    effectiveWorkspaceState,
    ttlDaysRemaining,
    workspacePaletteStyle,
    type CatalogState,
    type Project,
    type ProjectStatus,
    type Workspace,
    type WorkspaceHealthReport,
  } from '$lib/workspaces/catalog';
  import { appendScopeQuery } from '$lib/data/navigation';
  import { portalHref } from '$lib/workspaces/navigation';
  import { workspaceTemplates } from '$lib/workspaces/templates';
  import {
    DEFAULT_PRIORITY_WEIGHTS,
    type HomeMode,
    type HomePriorityWeights,
  } from '$lib/workspaces/home-preferences';
  import type {
    HomeAttentionItem,
    HomeCommandCenterModel,
    HomeFollowUpNote,
    HomeNextBestAction,
    HomeSnoozeEntry,
  } from '$lib/workspaces/home-command-center';
  import type { RunwayCalendarEntry } from '$lib/workspaces/runway-calendar';
  import AgendaList from './AgendaList.svelte';
  import HomeActivityPanel from './HomeActivityPanel.svelte';
  import HomeDecisionQueue from './HomeDecisionQueue.svelte';
  import HomeHealthPanel from './HomeHealthPanel.svelte';
  import WorkspaceBadge from './WorkspaceBadge.svelte';

  let {
    model,
    catalog,
    archivedWorkspaces,
    recentProjects,
    healthReports,
    runwayCalendarEntries = [],
    homeMode,
    acknowledgedKeys,
    snoozes,
    followUpNotes,
    pendingAutoArchiveCount,
    priorityWeights = DEFAULT_PRIORITY_WEIGHTS,
    resolveWorkspaceHref,
    onmodechange,
    onweightschange,
    onnewworkspace,
    onquickimportassets,
    onrestoreworkspace,
    onrunnextaction,
    onacknowledge,
    onsnoozetomorrow,
    onsnoozeonrevision,
    onunsnooze,
    onbatchacknowledge,
    onbatchsnoozetomorrow,
    onsavenote,
  }: {
    model: HomeCommandCenterModel;
    catalog: CatalogState;
    archivedWorkspaces: readonly Workspace[];
    recentProjects: readonly { readonly workspace: Workspace; readonly project: Project }[];
    healthReports: ReadonlyMap<string, WorkspaceHealthReport>;
    runwayCalendarEntries?: readonly RunwayCalendarEntry[];
    homeMode: HomeMode;
    acknowledgedKeys: readonly string[];
    snoozes: Readonly<Record<string, HomeSnoozeEntry>>;
    followUpNotes: Readonly<Record<string, HomeFollowUpNote>>;
    pendingAutoArchiveCount: number;
    priorityWeights?: HomePriorityWeights;
    resolveWorkspaceHref: (workspaceId: string) => string;
    onmodechange: (next: HomeMode) => void;
    onweightschange?: (next: HomePriorityWeights) => void;
    onnewworkspace: () => void;
    onquickimportassets: () => void;
    onrestoreworkspace: (ws: Workspace) => void;
    onrunnextaction: (action: HomeNextBestAction) => void;
    onacknowledge: (key: string) => void;
    onsnoozetomorrow: (item: HomeAttentionItem) => void;
    onsnoozeonrevision: (item: HomeAttentionItem) => void;
    onunsnooze: (itemId: string) => void;
    onbatchacknowledge: (selected: readonly HomeAttentionItem[]) => void;
    onbatchsnoozetomorrow: (selected: readonly HomeAttentionItem[]) => void;
    onsavenote: (item: HomeAttentionItem, label: string, note: string) => void;
  } = $props();

  let homeWorkspaceFilter = $state<'active' | 'archived'>('active');
  let selectedTagFilter = $state<string | null>(null);
  let workspaceSearch = $state('');

  const priorityFactorDefs: readonly { id: keyof HomePriorityWeights; label: string }[] = [
    { id: 'impact', label: 'Impact · التأثير' },
    { id: 'urgency', label: 'Time left · الوقت المتبقي' },
    { id: 'dependency', label: 'Dependencies · الاعتماديات' },
  ];

  let availableWorkspaceTags = $derived.by(() => {
    const seen = new Map<string, string>();
    for (const ws of model.activeWorkspaces) {
      for (const tag of ws.tags ?? []) {
        const key = tag.toLowerCase();
        if (!seen.has(key)) seen.set(key, tag);
      }
    }
    return [...seen.values()];
  });

  let filteredActiveWorkspaces = $derived.by(() => {
    const query = workspaceSearch.trim().toLowerCase();
    return model.activeWorkspaces.filter((ws) => {
      if (selectedTagFilter) {
        const key = selectedTagFilter.toLowerCase();
        if (!(ws.tags ?? []).some((tag) => tag.toLowerCase() === key)) return false;
      }
      if (!query) return true;
      return `${ws.name} ${ws.niche} ${(ws.tags ?? []).join(' ')}`.toLowerCase().includes(query);
    });
  });

  let globalAgendaEntries = $derived(calendarAgenda(catalog).slice(0, 6));
  let globalRunwayPreview = $derived(runwayCalendarEntries.slice(0, 4));

  $effect(() => {
    if (
      selectedTagFilter &&
      !availableWorkspaceTags.some((t) => t.toLowerCase() === selectedTagFilter!.toLowerCase())
    ) {
      selectedTagFilter = null;
    }
  });

  const homeModes: readonly { id: HomeMode; label: string; badge?: () => number }[] = [
    { id: 'focus', label: 'Focus' },
    { id: 'review', label: 'Review', badge: () => model.visibleAttentionItems.length },
    { id: 'launch', label: 'Launch', badge: () => model.launch.launchItems.length },
    { id: 'admin', label: 'Admin', badge: () => model.systemHealth.doctorFindings.length },
  ];

  function nonArchivedCount(workspaceId: string): number {
    return catalog.projects.filter(
      (project) => project.workspaceId === workspaceId && !project.archived,
    ).length;
  }

  function statusClass(status: ProjectStatus): string {
    return status.toLowerCase();
  }
</script>

<header class="vp-title-bar">
  <div>
    <h1 id="vp-home-title">Workspaces</h1>
    <p class="vp-sub">
      Personal Command Center · Open a workspace, resume active production, or coordinate your
      global calendar.
    </p>
  </div>
  <div class="vp-actions">
    <a class="vp-secondary" href={portalHref(undefined, 'agenda')}>
      <Calendar size={14} />
      <span>Calendar</span>
    </a>
    <div class="vp-filter-bar" role="group" aria-label="Filter workspaces by archive state">
      <button
        type="button"
        class="vp-filter-pill"
        class:active={homeWorkspaceFilter === 'active'}
        aria-pressed={homeWorkspaceFilter === 'active'}
        onclick={() => (homeWorkspaceFilter = 'active')}
      >
        Active ({model.activeWorkspaces.length})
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
    <button type="button" class="vp-primary" onclick={onnewworkspace}>
      <Plus size={15} />
      <span>New workspace</span>
    </button>
  </div>
</header>

<div class="home-command-bar">
  <div class="vp-filter-bar" role="group" aria-label="Home presentation mode">
    {#each homeModes as mode (mode.id)}
      {@const count = mode.badge ? mode.badge() : 0}
      <button
        type="button"
        class="vp-filter-pill"
        class:active={homeMode === mode.id}
        aria-pressed={homeMode === mode.id}
        onclick={() => onmodechange(mode.id)}
      >
        {mode.label}{#if count > 0}
          ({count}){/if}
      </button>
    {/each}
  </div>

  <div class="home-quick-actions" role="group" aria-label="Quick actions">
    <button type="button" class="vp-secondary" onclick={onquickimportassets}>
      <Upload size={14} /><span>Import assets…</span>
    </button>
  </div>
</div>

<div class="vp-banner home-briefing" role="status">
  <span dir="auto">
    <strong>Daily briefing:</strong>
    {model.dailyBriefing.headline}
    <small class="briefing-coverage"> · {model.dailyBriefing.coverageNote}</small>
  </span>
  <span class="vp-chip health-chip" data-health={model.systemHealth.overall}>
    {model.systemHealth.overall}
  </span>
</div>

{#if homeMode === 'focus'}
  {#if homeWorkspaceFilter === 'archived'}
    <section
      class="vp-panel vp-panel-body"
      aria-label="Archived workspaces filter"
      style="margin-bottom: 20px;"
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
            <button type="button" class="vp-secondary" onclick={() => onrestoreworkspace(ws)}>
              <ArchiveRestore size={14} />
              <span>Restore workspace</span>
            </button>
          </div>
        {/each}
      {:else}
        <p class="vp-empty">No archived workspaces. Archive a workspace to review it here.</p>
      {/if}
    </section>
  {:else if model.activeWorkspaces.length}
    <div class="home-workspace-toolbar">
      <label class="vp-search home-ws-search">
        <Search size={14} aria-hidden="true" />
        <input
          type="search"
          aria-label="Filter workspaces"
          dir="auto"
          placeholder="Search workspaces, niches, or tags…"
          bind:value={workspaceSearch}
        />
      </label>
      {#if availableWorkspaceTags.length > 0}
        <div class="home-tag-filter" role="group" aria-label="Filter active workspaces by tag">
          <button
            type="button"
            class="vp-filter-pill"
            class:active={selectedTagFilter === null}
            aria-pressed={selectedTagFilter === null}
            onclick={() => (selectedTagFilter = null)}
          >
            All tags
          </button>
          {#each availableWorkspaceTags as tag (tag.toLowerCase())}
            <button
              type="button"
              class="vp-filter-pill"
              class:active={selectedTagFilter?.toLowerCase() === tag.toLowerCase()}
              aria-pressed={selectedTagFilter?.toLowerCase() === tag.toLowerCase()}
              onclick={() =>
                (selectedTagFilter =
                  selectedTagFilter?.toLowerCase() === tag.toLowerCase() ? null : tag)}
            >
              <bdi dir="auto">#{tag}</bdi>
            </button>
          {/each}
        </div>
      {/if}
    </div>
    {#if filteredActiveWorkspaces.length}
      <section class="vp-cards" aria-label="Active workspaces" aria-labelledby="vp-home-title">
        {#each filteredActiveWorkspaces as ws (ws.workspaceId)}
          {@const count = nonArchivedCount(ws.workspaceId)}
          {@const days = ttlDaysRemaining(ws, model.asOfIso)}
          {@const health = healthReports.get(ws.workspaceId)}
          <a
            class="vp-space"
            data-tone={ws.tone}
            style={workspacePaletteStyle(ws)}
            href={resolveWorkspaceHref(ws.workspaceId)}
          >
            <WorkspaceBadge tone={ws.tone} large />
            <h2 dir="auto"><bdi>{ws.name}</bdi></h2>
            <p class="vp-niche" dir="auto">{ws.niche}</p>
            {#if ws.tags?.length}
              <div class="vp-space-tags" aria-label="Workspace tags">
                {#each ws.tags.slice(0, 4) as tag (tag)}
                  <span class="vp-chip vp-tag-chip" dir="auto"><bdi>{tag}</bdi></span>
                {/each}
                {#if ws.tags.length > 4}
                  <span class="vp-chip vp-tag-chip">+{ws.tags.length - 4}</span>
                {/if}
              </div>
            {/if}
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
                {#if days !== null}
                  <span>{days} {days === 1 ? 'day' : 'days'} until idle expiry</span>
                {/if}
              </span>
              <ArrowRight size={15} />
            </div>
          </a>
        {/each}
      </section>
    {:else}
      <section class="vp-panel vp-panel-body" style="margin-bottom: 20px;">
        <p class="vp-empty">
          No workspaces match your current search or tag filter.
          <button
            type="button"
            class="vp-link"
            style="background: transparent; border: 0; padding: 0; margin-inline-start: 6px;"
            onclick={() => {
              workspaceSearch = '';
              selectedTagFilter = null;
            }}
          >
            Reset filters
          </button>
        </p>
      </section>
    {/if}
  {:else}
    <section class="vp-panel vp-panel-body" style="margin-bottom: 20px;">
      <p class="vp-empty">
        No active workspaces yet. Create a new workspace from a verified template or restore one
        from <a class="vp-link" href={portalHref(undefined, 'archive')}>Archive</a>.
      </p>
      <div class="vp-tools-list" style="margin-top: 12px;">
        {#each workspaceTemplates.slice(0, 3) as t (t.templateId)}
          <div class="vp-tool-item">
            <div>
              <strong dir="auto">{t.nameAr}</strong>
              <small dir="auto">{t.descriptionAr} · {t.projects.length} starter project(s)</small>
            </div>
            <button type="button" class="vp-secondary" onclick={onnewworkspace}>
              <Plus size={14} /><span>Use template</span>
            </button>
          </div>
        {/each}
      </div>
    </section>
  {/if}

  {#if model.nextBestActions.length}
    <section
      class="vp-panel vp-panel-body"
      aria-label="Next best action per workspace"
      style="margin-bottom: 20px;"
    >
      <div class="vp-head">
        <h2>Next best action</h2>
        <span class="vp-chip">Ranked: impact × time left × dependencies</span>
      </div>
      {#if onweightschange}
        <div class="priority-controls" role="group" aria-label="Priority factor weights">
          {#each priorityFactorDefs as factor (factor.id)}
            <label class="priority-slider">
              <span dir="auto">{factor.label}</span>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={priorityWeights[factor.id]}
                aria-label={factor.label}
                oninput={(e) =>
                  onweightschange({
                    ...priorityWeights,
                    [factor.id]: Number((e.currentTarget as HTMLInputElement).value),
                  })}
              />
              <output class="tabular">{priorityWeights[factor.id]}</output>
            </label>
          {/each}
          <button
            type="button"
            class="vp-secondary"
            onclick={() => onweightschange(DEFAULT_PRIORITY_WEIGHTS)}
          >
            <span>Reset weights</span>
          </button>
        </div>
      {/if}
      {#each model.nextBestActions as action, rank (action.workspace.workspaceId)}
        <div class="vp-row">
          <span class="priority-rank tabular" aria-label={`Rank ${rank + 1}`}>{rank + 1}</span>
          <WorkspaceBadge tone={action.workspace.tone} />
          <span class="vp-grow">
            <strong dir="auto">{action.workspace.name} · {action.label}</strong>
            <small dir="auto">{action.reason}</small>
            {#if action.priorityEvidence.length}
              <small class="priority-evidence" dir="auto"
                >{action.priorityEvidence.join(' · ')}</small
              >
            {/if}
          </span>
          <span
            class="vp-chip tabular"
            title={`impact ${action.priorityFactors.impact.toFixed(2)} × time ${action.priorityFactors.urgency.toFixed(2)} × deps ${action.priorityFactors.dependency.toFixed(2)}`}
          >
            {Math.round(action.priorityScore * 100)}
          </span>
          <button type="button" class="vp-secondary" onclick={() => onrunnextaction(action)}>
            <span>Open</span>
            <ArrowRight size={14} />
          </button>
        </div>
      {/each}
    </section>
  {/if}

  <div class="vp-grid home-pillars-grid">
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

    <section class="vp-panel" aria-label="Global Calendar">
      <div class="vp-head">
        <h2>Global Calendar</h2>
        <a class="vp-link" href={portalHref(undefined, 'agenda')}>
          <span>Open calendar ({model.launch.upcomingWindowsCount} windows)</span>
          <ArrowRight size={14} />
        </a>
      </div>
      <AgendaList entries={globalAgendaEntries} runwayEntries={globalRunwayPreview} showWorkspace />
    </section>
  </div>
{:else if homeMode === 'review'}
  <div class="vp-stack">
    <HomeDecisionQueue
      items={model.visibleAttentionItems}
      suppressedItems={model.suppressedAttentionItems}
      workspaces={model.activeWorkspaces}
      {snoozes}
      {followUpNotes}
      onacknowledge={(item) => onacknowledge(item.id)}
      {onsnoozetomorrow}
      {onsnoozeonrevision}
      {onunsnooze}
      {onbatchacknowledge}
      {onbatchsnoozetomorrow}
      {onsavenote}
    />

    <HomeActivityPanel
      activity={model.activity}
      sinceAway={model.sinceAway}
      weeklyDigest={model.weeklyDigest}
      personalWins={model.personalWins}
    />
  </div>
{:else if homeMode === 'launch'}
  <div class="vp-stack">
    <section class="vp-panel vp-panel-body" aria-label="Release and launch coordination">
      <div class="vp-head">
        <h2>Launch &amp; Release Coordination</h2>
        <a class="vp-link" href={portalHref(undefined, 'agenda')}>
          <Calendar size={14} /><span>Open Delivery Timeline</span>
        </a>
      </div>

      <dl class="launch-kpi-grid">
        <div class="launch-kpi">
          <dt>Upcoming windows</dt>
          <dd class="tabular">{model.launch.upcomingWindowsCount}</dd>
          <small>Canonical CAL-01 windows</small>
        </div>
        <div class="launch-kpi">
          <dt>Blocked handoffs</dt>
          <dd class="tabular">{model.launch.blockedHandoffsCount}</dd>
          <small>Calendar &amp; Publishing gates</small>
        </div>
        <div class="launch-kpi">
          <dt>Pending authorization</dt>
          <dd class="tabular">{model.launch.pendingAuthorizationCount}</dd>
          <small>Requires human review</small>
        </div>
        <div class="launch-kpi">
          <dt>Readiness coverage</dt>
          <dd class="tabular">
            {model.launch.readinessEvaluatedProjects}/{model.launch.totalActiveProjects}
          </dd>
          <small>Projects visited in session</small>
        </div>
      </dl>

      {#if model.launch.launchItems.length}
        {#each model.launch.launchItems as item (item.id)}
          <div class="vp-row">
            <span
              class="vp-chip health-chip"
              data-health={item.severity === 'info' ? 'unknown' : item.severity}
            >
              {item.sourceOwner}
            </span>
            <span class="vp-grow">
              <strong dir="auto">{item.title}</strong>
              <small dir="auto">{item.detail}</small>
            </span>
            <a class="vp-secondary" href={item.href}>
              <span>{item.actionLabel}</span>
              <ArrowRight size={14} />
            </a>
          </div>
        {/each}
      {:else}
        <p class="vp-empty">
          No blocked release handoffs or unresolved scheduling windows in the current session. Open <a
            class="vp-link"
            href={portalHref(undefined, 'agenda')}>Calendar</a
          > or a workspace’s Channels / Distribution view to stage a release.
        </p>
      {/if}

      {#if model.launch.readinessSamples.length}
        <div class="launch-readiness-list">
          <h3>Live Readiness snapshots ({model.launch.readinessSamples.length})</h3>
          {#each model.launch.readinessSamples as r (`${r.workspaceId}:${r.projectId}`)}
            <div class="vp-row">
              <span class="vp-chip">{r.gateState}</span>
              <span class="vp-grow">
                <strong dir="auto">{r.projectTitle}</strong>
                <small dir="auto">{r.summary}</small>
              </span>
              <a
                class="vp-secondary"
                href={appendScopeQuery('/pre-production/production-plan/readiness', {
                  workspaceId: r.workspaceId,
                  projectId: r.projectId,
                })}
              >
                <span>Open Readiness</span>
                <ArrowRight size={14} />
              </a>
            </div>
          {/each}
        </div>
      {/if}

      <div class="vp-actions" style="margin-top: 12px;">
        {#if model.activeWorkspaces[0]}
          <a
            class="vp-secondary"
            href={appendScopeQuery('/channels/distribution', model.activeWorkspaces[0])}
          >
            <Radio size={14} /><span>Distribution</span>
          </a>
          <a
            class="vp-secondary"
            href={appendScopeQuery('/channels/publishing', model.activeWorkspaces[0])}
          >
            <Radio size={14} /><span>Publishing</span>
          </a>
        {/if}
      </div>
    </section>

    <section class="vp-panel vp-panel-body" aria-label="Start from verified workspace templates">
      <div class="vp-head">
        <h2>Start a new workspace from template</h2>
        <button type="button" class="vp-primary" onclick={onnewworkspace}>
          <Plus size={15} /><span>New workspace</span>
        </button>
      </div>
      <div class="vp-cards" style="margin-bottom: 0;">
        {#each workspaceTemplates as t (t.templateId)}
          <button type="button" class="vp-space" onclick={onnewworkspace}>
            <h3 dir="auto">{t.nameAr}</h3>
            <p class="vp-niche" dir="auto">{t.descriptionAr}</p>
            <div class="vp-cardfoot">
              <span>{t.projects.length} starter project(s)</span>
              <ArrowRight size={15} />
            </div>
          </button>
        {/each}
      </div>
    </section>
  </div>
{:else}
  <div class="vp-stack">
    <HomeHealthPanel health={model.systemHealth} {acknowledgedKeys} {onacknowledge} />

    <div class="vp-grid">
      <section class="vp-panel vp-panel-body" aria-label="Workspace contracts and lifecycle">
        <div class="vp-head">
          <h2>Contracts &amp; Lifecycle</h2>
          <a class="vp-link" href={portalHref(undefined, 'archive')}>
            <span>Open Archive ({pendingAutoArchiveCount} pending undo)</span>
            <ArrowRight size={14} />
          </a>
        </div>
        {#each model.activeWorkspaces as ws (ws.workspaceId)}
          {@const contract = activeContract(catalog, ws.workspaceId)}
          {@const ttl = ttlDaysRemaining(ws, model.asOfIso)}
          <div class="vp-row">
            <WorkspaceBadge tone={ws.tone} />
            <span class="vp-grow">
              <strong dir="auto">{ws.name}</strong>
              <small dir="auto">
                {effectiveWorkspaceState(ws)}
                {#if ttl !== null}
                  · {ttl}d TTL{/if} ·
                {contract
                  ? `Contract ${contract.status} (${contract.signature ? 'signed' : 'unsigned'}, ${contract.isolation})`
                  : 'No contract attached'}
              </small>
            </span>
            <a class="vp-secondary" href={portalHref(ws)}>
              <span>Manage</span>
              <ArrowRight size={14} />
            </a>
          </div>
        {/each}
      </section>

      <section class="vp-panel vp-panel-body" aria-label="Deterministic What-if preview">
        <div class="vp-head">
          <h2>What-if Preview (read-only)</h2>
          <span class="vp-chip">Deterministic rules only</span>
        </div>
        {#each model.whatIfScenarios as sc (sc.id)}
          <div class="whatif-card" class:unsupported={!sc.supported}>
            <div class="vp-head" style="margin-bottom: 4px;">
              <strong>{sc.title}</strong>
              <span class="vp-chip">{sc.supported ? 'Evaluated' : 'Unavailable'}</span>
            </div>
            <p class="vp-note" style="margin: 0 0 4px;">{sc.summary}</p>
            {#if sc.affectedNames.length > 0}
              <small class="whatif-affected">Affected: {sc.affectedNames.join(' · ')}</small>
            {/if}
            <small class="whatif-basis">{sc.basis} — {sc.assumption}</small>
          </div>
        {/each}
      </section>
    </div>
  </div>
{/if}

<style>
  .vp-title-bar .vp-filter-bar {
    margin-bottom: 0;
  }
  .home-command-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 12px;
  }
  .home-command-bar .vp-filter-bar {
    margin-bottom: 0;
  }
  .home-quick-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .home-briefing {
    justify-content: space-between;
    margin-bottom: 16px;
  }
  .briefing-coverage {
    color: var(--vp-sub);
    font-size: 12px;
  }
  .launch-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    margin: 4px 0 14px;
  }
  .launch-kpi {
    padding: 10px 12px;
    border: 1px solid var(--vp-hair);
    border-radius: 8px;
    display: grid;
    gap: 3px;
  }
  .launch-kpi dt {
    font-size: 12px;
    color: var(--vp-sub);
  }
  .launch-kpi dd {
    margin: 0;
    font-size: 18px;
    font-weight: 700;
  }
  .launch-kpi small {
    font-size: 11px;
    color: var(--vp-sub);
  }
  .launch-readiness-list {
    border-top: 1px solid var(--vp-hair);
    margin-top: 12px;
    padding-top: 12px;
  }
  .launch-readiness-list h3 {
    font-size: 13.5px;
    margin: 0 0 8px;
  }
  .whatif-card {
    padding: 10px 12px;
    border: 1px solid var(--vp-hair);
    border-radius: 8px;
    margin-bottom: 8px;
    display: grid;
    gap: 2px;
  }
  .whatif-card.unsupported {
    opacity: 0.72;
  }
  .whatif-affected {
    font-size: 12px;
    color: var(--text-primary);
  }
  .whatif-basis {
    font-size: 11px;
    color: var(--vp-sub);
  }
  .tabular {
    font-variant-numeric: tabular-nums;
  }
  .home-workspace-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 14px;
    margin-bottom: 14px;
  }
  .home-ws-search {
    flex: 1 1 240px;
    max-width: 380px;
  }
  .home-tag-filter {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .home-pillars-grid {
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  }
  @media (max-width: 960px) {
    .home-pillars-grid {
      grid-template-columns: minmax(0, 1fr);
    }
    .home-ws-search {
      max-width: none;
    }
  }
  .vp-space-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 0 0 14px;
    max-width: 100%;
  }
  .vp-tag-chip {
    font-size: 11px;
    padding: 2px 7px;
  }
  .priority-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 18px;
    padding: 4px 0 12px;
    margin-bottom: 10px;
    border-bottom: 1px solid var(--vp-hair);
  }
  .priority-slider {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: var(--vp-sub);
  }
  .priority-slider input[type='range'] {
    width: 130px;
    accent-color: var(--ws-accent, var(--accent));
  }
  .priority-slider output {
    min-width: 3ch;
    text-align: end;
  }
  .priority-rank {
    min-width: 2ch;
    font-weight: 700;
    color: var(--vp-sub);
  }
  .priority-evidence {
    display: block;
    font-size: 11px;
    color: var(--vp-sub);
    opacity: 0.85;
  }
  @media (max-width: 960px) {
    .launch-kpi-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-width: 540px) {
    .launch-kpi-grid {
      grid-template-columns: minmax(0, 1fr);
    }
    .priority-slider input[type='range'] {
      width: 100px;
    }
  }
</style>
