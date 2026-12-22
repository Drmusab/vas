<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { creativeWorkflowPages } from '$lib/creative-workflows/navigation';
  import type { CreativeWorkflowsStore } from '$lib/creative-workflows/workspace.svelte';
  import { scopedModuleHref } from '$lib/integration/project-scope';

  let {
    store,
    activeView,
    scopedProject,
  }: {
    store: CreativeWorkflowsStore;
    activeView: 'library' | 'editor' | 'history';
    scopedProject?: { workspaceId: string; projectId: string };
  } = $props();

  let summary = $derived(store.graphValidation.summary);
</script>

<header class="cw-command-bar" aria-label="Creative Workflows Command Bar">
  <div class="cw-cmd-left">
    {#if !store.scopedSession}
      <label class="flex items-center gap-1.5 text-[10px]">
        <span class="text-slate-400">Workspace</span>
        <select
          class="cw-select"
          aria-label="Creative Workflows workspace"
          value={store.activeWorkspaceId}
          onchange={(e) => store.switchWorkspace((e.currentTarget as HTMLSelectElement).value)}
        >
          {#each store.workspaces as ws (ws.id)}
            <option value={ws.id}>{ws.name}</option>
          {/each}
        </select>
      </label>
    {/if}

    <span class="cw-pill info" title="Active Project & Episode Context">
      <Icon name="clapperboard" size={12} />
      <span>{store.activeWorkspace.episodeLabel}</span>
    </span>

    <nav class="cw-view-switcher" aria-label="Creative Workflows views">
      {#each creativeWorkflowPages as view (view.id)}
        <a
          href={scopedProject ? scopedModuleHref(view.href, scopedProject) : view.href}
          class:active={activeView === view.id}
          aria-current={activeView === view.id ? 'page' : undefined}
        >
          <Icon name={view.icon} size={13} />
          <span>{view.label}</span>
        </a>
      {/each}
    </nav>

    <div class="flex items-center gap-1.5">
      <strong class="max-w-[240px] truncate text-[11px]" title={store.activeWorkflow?.name}>
        {store.activeWorkflow?.name}
      </strong>
      <span class="cw-pill" title="Logical Graph Revision (Immutable when published)">
        Rev: {store.activeRevision.id}
      </span>
      <span class="cw-pill" title="Separate Visual Layout Revision">
        Layout: {store.activeLayout.id}
      </span>
      <span class="cw-pill" class:ok={store.activeWorkflow?.status === 'published'}>
        {store.activeWorkflow?.status === 'published' ? 'Published' : 'Draft'}
        {#if store.unsavedDraftChanges}
          <span>· Unsaved</span>
        {/if}
      </span>
    </div>
  </div>

  <div class="cw-cmd-right">
    <span
      class="cw-pill"
      class:ok={summary.localSimulationEligible}
      class:err={!summary.localSimulationEligible}
      title="Graph Validation Readiness (External execution remains Not Verified)"
    >
      <Icon name={summary.localSimulationEligible ? 'shield' : 'warning'} size={12} />
      <span>
        {summary.localSimulationEligible
          ? `Sim-Eligible (${summary.warningCount} warn)`
          : `${summary.blockingCount} Blocking`}
      </span>
    </span>

    <span
      class="cw-pill"
      class:ok={store.executionAuthorization.authorized}
      title="Gate 2 Execution Plan Authorization State"
    >
      <Icon name="check" size={12} />
      <span>{store.executionAuthorization.authorized ? 'Gate 2 Authorized' : 'Gate 2 Pending'}</span
      >
    </span>

    <span class="cw-pill sim" title="Frontend-Only Deterministic Simulation Boundary">
      <Icon name="flask" size={12} />
      <span>Simulation Only · External Runtimes Not Verified</span>
    </span>

    <button
      type="button"
      class="cw-btn"
      onclick={() => store.saveDraftSnapshot()}
      title="Save in-memory draft revision"
    >
      <Icon name="check" size={13} />
      <span>Save Draft</span>
    </button>

    <button
      type="button"
      class="cw-btn"
      disabled={!store.canUndo}
      onclick={() => store.undo()}
      aria-label="Undo graph edit"
    >
      <span>Undo</span>
    </button>

    <button
      type="button"
      class="cw-btn"
      disabled={!store.canRedo}
      onclick={() => store.redo()}
      aria-label="Redo graph edit"
    >
      <span>Redo</span>
    </button>

    <button
      type="button"
      class="cw-btn"
      onclick={() => {
        store.inspectorMode = 'graph-doctor';
        store.rightDrawerOpen = true;
      }}
    >
      <Icon name="shield" size={13} />
      <span>Validate Graph</span>
    </button>

    <button
      type="button"
      class="cw-btn council"
      onclick={() => {
        store.inspectorMode = 'council';
        store.rightDrawerOpen = true;
      }}
    >
      <Icon name="users" size={13} />
      <span>Open Council</span>
    </button>

    <button
      type="button"
      class="cw-btn primary"
      onclick={() => (store.executionPlanModalOpen = true)}
    >
      <Icon name="play" size={13} />
      <span>Review &amp; Run</span>
    </button>

    {#if activeView === 'editor'}
      <button
        type="button"
        class="cw-btn"
        aria-pressed={store.focusMode}
        onclick={() => (store.focusMode = !store.focusMode)}
      >
        <Icon name="maximize" size={13} />
        <span>{store.focusMode ? 'Exit Focus' : 'Focus Mode'}</span>
      </button>
    {/if}

    <button
      type="button"
      class="cw-btn"
      onclick={() => (store.skillInsightsOpen = true)}
      title="Inspect 306-Skill Map Registry & V12 ADRs"
    >
      <Icon name="sparkles" size={13} />
      <span>Skills &amp; ADRs</span>
    </button>

    <button
      type="button"
      class="cw-btn"
      onclick={() => (store.importExportModalOpen = true)}
      title="Declarative JSON Manifest Import / Export"
    >
      <Icon name="download" size={13} />
      <span>Manifest JSON</span>
    </button>

    {#if !store.scopedSession}
      <button
        type="button"
        class="cw-btn"
        onclick={() => store.resetAllDemoFixtures()}
        title="Reset in-memory Creative Workflows session"
      >
        <Icon name="refresh" size={13} />
        <span>Reset</span>
      </button>
    {/if}
  </div>
</header>
