<script lang="ts">
  import {
    Activity,
    AlertTriangle,
    BookOpen,
    GitCompare,
    History,
    Maximize2,
    Minimize2,
    Network,
    PanelLeftClose,
    PanelLeftOpen,
    Search,
    Share2,
    Sparkles,
  } from 'lucide-svelte';
  import type {
    EvidenceAssessment,
    LearningCategory,
    LearningLifecycle,
    LearningWorkbenchMode,
    ReviewFreshnessState,
  } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  const modes: { id: LearningWorkbenchMode; label: string; desc: string }[] = [
    { id: 'registry', label: 'Registry Mode', desc: 'Inbox, Promotion Gate & Canonical Registry' },
    { id: 'graph', label: 'Graph Mode', desc: 'Read-only lineage, conflicts & consumers' },
    { id: 'evolution', label: 'Evolution Mode', desc: 'Immutable revisions, drift & Time Machine' },
    { id: 'playbook', label: 'Playbook Mode', desc: 'Version-pinned conditional guidance' },
    { id: 'impact', label: 'Impact Mode', desc: 'Context Packets, funnel & Application Ledger' },
  ];

  const categories: ('all' | LearningCategory)[] = [
    'all',
    'creative-pattern',
    'narrative',
    'audience',
    'packaging',
    'production',
    'distribution',
    'failure',
    'strategic',
  ];

  const lifecycles: ('all' | LearningLifecycle)[] = [
    'all',
    'active',
    'provisional',
    'needs-revalidation',
    'quarantined',
    'retracted',
    'superseded',
    'archived',
  ];

  const assessments: ('all' | EvidenceAssessment)[] = [
    'all',
    'supported',
    'mixed',
    'preliminary',
    'contradicted',
    'insufficient',
  ];

  const freshnessOptions: ('all' | ReviewFreshnessState)[] = [
    'all',
    'fresh',
    'review-due-soon',
    'overdue-revalidation',
    'suspended',
  ];

  let debt = $derived(store.workspaceV19MaintenanceDebt);
</script>

<section
  class="an-card space-y-2.5"
  aria-label="Learning V19 Workbench Header"
  data-learning-v19-header="true"
>
  <!-- Top Operational Status Row (Replaces unexplained "Learning System: Healthy" badge) -->
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex flex-wrap items-center gap-2">
      <span class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
        <BookOpen size={14} class="text-teal-400" />
        <span>Learning V19 · Governed Experiential Knowledge</span>
      </span>
      <span class="an-badge info">Advisory Authority Only</span>
      <span class="an-badge sim">
        Scope: {store.activeWorkspace.name} ({store.authorizedV19Knowledge.length} Authorized)
      </span>
      <span class="an-badge comp" title="Frontend authorization demonstration over synthetic data">
        Mock Policy Isolation Active
      </span>
    </div>

    <!-- Actionable Operational Maintenance Conditions (Section 8.3 & 18.2) -->
    <div class="flex flex-wrap items-center gap-1.5 text-[9.5px]" data-operational-debt-bar="true">
      {#if debt.overdueReviewsCount > 0}
        <button
          type="button"
          class="an-badge crit cursor-pointer"
          onclick={() => (store.learningWorkbenchMode = 'evolution')}
        >
          <AlertTriangle size={10} class="mr-1 inline" />
          {debt.overdueReviewsCount} lesson{debt.overdueReviewsCount === 1 ? '' : 's'} require revalidation
        </button>
      {/if}
      {#if debt.unresolvedContradictionsCount > 0}
        <button
          type="button"
          class="an-badge crit cursor-pointer"
          onclick={() => {
            store.learningDockOpen = true;
            store.activeLearningDockTab = 'contradictions';
          }}
        >
          {debt.unresolvedContradictionsCount} unresolved contradiction{debt.unresolvedContradictionsCount ===
          1
            ? ''
            : 's'}
        </button>
      {/if}
      {#if debt.stalePlaybooksCount > 0}
        <button
          type="button"
          class="an-badge sim cursor-pointer"
          onclick={() => (store.learningWorkbenchMode = 'playbook')}
        >
          {debt.stalePlaybooksCount} playbook{debt.stalePlaybooksCount === 1 ? '' : 's'} with stale dependency
        </button>
      {/if}
      {#if debt.quarantinedRecordsCount > 0}
        <span class="an-badge crit">{debt.quarantinedRecordsCount} quarantined</span>
      {/if}
      {#if debt.overdueReviewsCount === 0 && debt.unresolvedContradictionsCount === 0 && debt.stalePlaybooksCount === 0}
        <span class="an-badge pos">0 overdue reviews or stale playbooks in workspace</span>
      {/if}
    </div>
  </div>

  <!-- 5 Contextual Workbench Modes + Focus & Quick Governance Actions -->
  <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
    <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Learning V19 workbench modes">
      {#each modes as m (m.id)}
        <button
          type="button"
          role="tab"
          data-learning-mode-tab={m.id}
          aria-selected={store.learningWorkbenchMode === m.id}
          title={m.desc}
          class="an-btn text-[10px] {store.learningWorkbenchMode === m.id ? 'primary' : ''}"
          onclick={() => (store.learningWorkbenchMode = m.id)}
        >
          {#if m.id === 'registry'}
            <BookOpen size={11} />
          {:else if m.id === 'graph'}
            <Network size={11} />
          {:else if m.id === 'evolution'}
            <History size={11} />
          {:else if m.id === 'playbook'}
            <Sparkles size={11} />
          {:else}
            <Activity size={11} />
          {/if}
          <span>{m.label}</span>
        </button>
      {/each}
    </div>

    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="an-btn text-[9.5px]"
        onclick={() => (store.learningInboxCollapsed = !store.learningInboxCollapsed)}
      >
        {#if store.learningInboxCollapsed}
          <PanelLeftOpen size={11} />
          <span>Show Inbox ({store.workspaceV19Candidates.length})</span>
        {:else}
          <PanelLeftClose size={11} />
          <span>Hide Inbox</span>
        {/if}
      </button>

      <button
        type="button"
        class="an-btn text-[9.5px]"
        data-simulate-retrieval-btn="true"
        onclick={() => {
          store.simulateContextualRetrieval();
          store.learningWorkbenchMode = 'impact';
        }}
      >
        <Sparkles size={11} class="text-teal-300" />
        <span>Simulate Retrieval</span>
      </button>

      <button
        type="button"
        class="an-btn text-[9.5px]"
        onclick={() => {
          store.learningDockOpen = true;
          store.activeLearningDockTab = 'revision-diff';
        }}
      >
        <GitCompare size={11} />
        <span>Compare Revisions</span>
      </button>

      <button
        type="button"
        class="an-btn text-[9.5px]"
        onclick={() => {
          store.learningDockOpen = true;
          store.activeLearningDockTab = 'transfer-sandbox';
        }}
      >
        <Share2 size={11} />
        <span>Review Transfer ({debt.unreviewedTransfersCount})</span>
      </button>

      <button
        type="button"
        class="an-btn text-[9.5px] {store.learningFocusMode ? 'primary' : ''}"
        aria-pressed={store.learningFocusMode}
        data-learning-focus-toggle="true"
        onclick={() => (store.learningFocusMode = !store.learningFocusMode)}
      >
        {#if store.learningFocusMode}
          <Minimize2 size={11} />
          <span>Exit Focus</span>
        {:else}
          <Maximize2 size={11} />
          <span>Focus Stage</span>
        {/if}
      </button>
    </div>
  </div>

  <!-- Search & Multi-Dimensional Knowledge Filters -->
  <div class="flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-2 text-[9.5px]">
    <label
      class="flex min-w-[190px] flex-1 items-center gap-1.5 rounded border border-slate-700 bg-slate-950/80 px-2 py-1"
    >
      <Search size={11} class="text-slate-400" />
      <input
        type="search"
        aria-label="Search authorized Learning Registry"
        placeholder="Search ID, statement, guidance..."
        class="w-full bg-transparent text-slate-100 outline-none"
        value={store.learningSearchQuery}
        oninput={(e) => (store.learningSearchQuery = e.currentTarget.value)}
      />
    </label>

    <label class="flex items-center gap-1">
      <span class="text-slate-400">Category:</span>
      <select
        class="an-select"
        aria-label="Filter learning category"
        value={store.learningCategoryFilter}
        onchange={(e) =>
          (store.learningCategoryFilter = e.currentTarget.value as 'all' | LearningCategory)}
      >
        {#each categories as cat (cat)}
          <option value={cat}>{cat}</option>
        {/each}
      </select>
    </label>

    <label class="flex items-center gap-1">
      <span class="text-slate-400">Lifecycle:</span>
      <select
        class="an-select"
        aria-label="Filter learning lifecycle"
        value={store.learningLifecycleFilter}
        onchange={(e) =>
          (store.learningLifecycleFilter = e.currentTarget.value as 'all' | LearningLifecycle)}
      >
        {#each lifecycles as lc (lc)}
          <option value={lc}>{lc}</option>
        {/each}
      </select>
    </label>

    <label class="flex items-center gap-1">
      <span class="text-slate-400">Evidence:</span>
      <select
        class="an-select"
        aria-label="Filter evidence assessment"
        value={store.learningEvidenceFilter}
        onchange={(e) =>
          (store.learningEvidenceFilter = e.currentTarget.value as 'all' | EvidenceAssessment)}
      >
        {#each assessments as ev (ev)}
          <option value={ev}>{ev}</option>
        {/each}
      </select>
    </label>

    <label class="flex items-center gap-1">
      <span class="text-slate-400">Freshness:</span>
      <select
        class="an-select"
        aria-label="Filter review freshness"
        value={store.learningFreshnessFilter}
        onchange={(e) =>
          (store.learningFreshnessFilter = e.currentTarget.value as 'all' | ReviewFreshnessState)}
      >
        {#each freshnessOptions as fr (fr)}
          <option value={fr}>{fr}</option>
        {/each}
      </select>
    </label>
  </div>
</section>
