<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { DistributionWorkbenchMode } from '$lib/channels/domain';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import DistributionLeftPortfolioAndFamily from './distribution/DistributionLeftPortfolioAndFamily.svelte';
  import DistributionAtlasAndMatrixModes from './distribution/DistributionAtlasAndMatrixModes.svelte';
  import DistributionWavesCoverageAndJourneyModes from './distribution/DistributionWavesCoverageAndJourneyModes.svelte';
  import DistributionScenariosLifecycleAndHandoffModes from './distribution/DistributionScenariosLifecycleAndHandoffModes.svelte';
  import DistributionRightInspector from './distribution/DistributionRightInspector.svelte';
  import DistributionContextualBottomDock from './distribution/DistributionContextualBottomDock.svelte';

  const store = channelsWorkspace();

  const workbenchModes: {
    id: DistributionWorkbenchMode;
    label: string;
    badge?: () => number;
  }[] = [
    { id: 'atlas', label: 'Atlas' },
    { id: 'matrix', label: 'Matrix', badge: () => store.v29PortfolioSummary.assignedBindingCount },
    { id: 'waves', label: 'Waves', badge: () => store.v29PlanWaves.length },
    { id: 'coverage', label: 'Coverage' },
    { id: 'journey', label: 'Journey', badge: () => store.v29PlanJourneyEdges.length },
    { id: 'scenarios', label: 'Scenarios', badge: () => store.v29PlanScenarios.length },
    { id: 'lifecycle', label: 'Lifecycle' },
    { id: 'handoff', label: 'Handoff', badge: () => store.v29WorkspaceIntents.length },
  ];
</script>

<div class="flex flex-col gap-3" data-v29-mode={store.v29Mode}>
  <!-- Section 5.1: In-Place Contextual Workbench Mode Bar (Zero duplicate global 7-view Channels top nav!) -->
  <div
    class="chn-panel flex flex-wrap items-center justify-between gap-2 py-2"
    role="toolbar"
    aria-label="Distribution V29 in-place workbench modes"
  >
    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="chn-btn dst-left-rail-drawer-btn"
        aria-expanded={store.v29LeftDrawerOpen}
        onclick={() => (store.v29LeftDrawerOpen = !store.v29LeftDrawerOpen)}
      >
        <Icon name="menu" size={12} />
        <span>Portfolio ({store.v29PortfolioSummary.assignedBindingCount})</span>
      </button>

      {#each workbenchModes as wm (wm.id)}
        <button
          type="button"
          class="chn-btn {store.v29Mode === wm.id ? 'chn-btn-primary' : ''}"
          aria-pressed={store.v29Mode === wm.id}
          onclick={() => (store.v29Mode = wm.id)}
        >
          <span>{wm.label}</span>
          {#if wm.badge}
            <span class="rounded bg-slate-900/70 px-1.5 py-0.2 text-[10px] text-teal-300">
              {wm.badge()}
            </span>
          {/if}
        </button>
      {/each}
    </div>

    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="chn-btn chn-btn-warn text-[11px]"
        onclick={() => store.runV29ScenarioC_SourceCorrectionV7ToV8()}
      >
        Simulate Upstream Story Revision v8
      </button>
      <button
        type="button"
        class="chn-btn chn-btn-primary text-[11px]"
        onclick={() => store.prepareAndHandoffV29DistributionIntent()}
      >
        Prepare Distribution Intent
      </button>
      {#if !store.inspectorOpen}
        <button type="button" class="chn-btn" onclick={() => (store.inspectorOpen = true)}>
          Open Variant Inspector
        </button>
      {/if}
    </div>
  </div>

  {#if store.v29WorkspacePlans.length === 0}
    <!-- Honest Empty Portfolio State -->
    <section
      class="chn-panel flex flex-wrap items-center justify-between gap-2 border-amber-500/40"
      data-empty-scene
    >
      <div>
        <span class="chn-badge chn-badge-warn">Empty Distribution Portfolio</span>
        <p class="mt-1 text-xs text-slate-300">
          No distribution campaigns exist in <strong>{store.activeWorkspace.label}</strong>. VAS
          Distribution never fabricates campaign metrics, variants, or coverage scores when a
          workspace has zero plans.
        </p>
      </div>
      <button
        type="button"
        class="chn-btn chn-btn-primary"
        data-empty-cta
        onclick={() => store.setWorkspace('ws-ai-learning-demo')}
      >
        Switch to AI Learning Demo (DST-024 Campaign)
      </button>
    </section>
  {:else}
    <!-- Section 5.2: Structured Three-Region Desktop Workbench -->
    <div class="dst-v29-grid" class:inspector-closed={!store.inspectorOpen}>
      {#if store.v29LeftDrawerOpen}
        <button
          type="button"
          class="chn-inspector-backdrop"
          style="display: block"
          aria-label="Close distribution portfolio drawer"
          onclick={() => (store.v29LeftDrawerOpen = false)}
        ></button>
      {/if}

      <DistributionLeftPortfolioAndFamily />

      <div class="flex min-w-0 flex-col gap-3" aria-label="Distribution V29 central workbench">
        {#if store.v29Mode === 'atlas' || store.v29Mode === 'matrix'}
          <DistributionAtlasAndMatrixModes mode={store.v29Mode} />
        {:else if store.v29Mode === 'waves' || store.v29Mode === 'coverage' || store.v29Mode === 'journey'}
          <DistributionWavesCoverageAndJourneyModes mode={store.v29Mode} />
        {:else}
          <DistributionScenariosLifecycleAndHandoffModes mode={store.v29Mode} />
        {/if}
      </div>

      {#if store.inspectorOpen}
        <button
          type="button"
          class="chn-inspector-backdrop"
          aria-label="Close distribution variant inspector backdrop"
          onclick={() => (store.inspectorOpen = false)}
        ></button>
        <DistributionRightInspector />
      {/if}
    </div>

    <!-- Contextual Bottom Dock -->
    <DistributionContextualBottomDock />
  {/if}
</div>
