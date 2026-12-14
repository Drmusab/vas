<script lang="ts">
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';
  import EvolutionLabSummaryHeader from './evolution-lab/EvolutionLabSummaryHeader.svelte';
  import EvolutionLabLeftRail from './evolution-lab/EvolutionLabLeftRail.svelte';
  import EvolutionArenaMode from './evolution-lab/EvolutionArenaMode.svelte';
  import EvolutionCampaignsAndBenchmarksModes from './evolution-lab/EvolutionCampaignsAndBenchmarksModes.svelte';
  import EvolutionEvaluatorsAndMutationsModes from './evolution-lab/EvolutionEvaluatorsAndMutationsModes.svelte';
  import EvolutionRegressionLineageReleaseModes from './evolution-lab/EvolutionRegressionLineageReleaseModes.svelte';
  import EvolutionLabRightInspector from './evolution-lab/EvolutionLabRightInspector.svelte';
  import EvolutionLabBottomDock from './evolution-lab/EvolutionLabBottomDock.svelte';

  const store = aiSystemWorkspace();
</script>

<div class="space-y-3" data-evolution-lab-v26-mode={store.evolutionLabMode}>
  <EvolutionLabSummaryHeader />

  <div class="agt21-layout" class:right-rail-closed={!store.inspectorOpen}>
    {#if store.evoLeftDrawerOpen}
      <button
        type="button"
        class="agt21-drawer-backdrop left-open"
        aria-label="Close Campaign and Debt drawer backdrop"
        onclick={() => (store.evoLeftDrawerOpen = false)}
      ></button>
    {/if}

    <EvolutionLabLeftRail />

    <div class="min-w-0 space-y-3" aria-label="Evolution Lab V26 center workbench">
      {#if store.evolutionLabMode === 'arena'}
        <EvolutionArenaMode />
      {:else if store.evolutionLabMode === 'campaigns' || store.evolutionLabMode === 'benchmarks'}
        <EvolutionCampaignsAndBenchmarksModes />
      {:else if store.evolutionLabMode === 'evaluators' || store.evolutionLabMode === 'mutations'}
        <EvolutionEvaluatorsAndMutationsModes />
      {:else if store.evolutionLabMode === 'regression' || store.evolutionLabMode === 'lineage' || store.evolutionLabMode === 'release'}
        <EvolutionRegressionLineageReleaseModes />
      {/if}
    </div>

    {#if store.evoRightDrawerOpen}
      <button
        type="button"
        class="agt21-drawer-backdrop right-open"
        aria-label="Close Evidence and Validity drawer backdrop"
        onclick={() => (store.evoRightDrawerOpen = false)}
      ></button>
    {/if}

    <EvolutionLabRightInspector />
  </div>

  <EvolutionLabBottomDock />
</div>
