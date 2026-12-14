<script lang="ts">
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';
  import AgentsSummaryHeader from './agents/AgentsSummaryHeader.svelte';
  import AgentsRegistryRail from './agents/AgentsRegistryRail.svelte';
  import AgentsRegistryMode from './agents/AgentsRegistryMode.svelte';
  import AgentsArchitectMode from './agents/AgentsArchitectMode.svelte';
  import AgentsRelationshipMode from './agents/AgentsRelationshipMode.svelte';
  import AgentsCouncilMode from './agents/AgentsCouncilMode.svelte';
  import AgentsCompareMode from './agents/AgentsCompareMode.svelte';
  import AgentsAuthorityInspector from './agents/AgentsAuthorityInspector.svelte';
  import AgentsBottomDock from './agents/AgentsBottomDock.svelte';
  import AgentsModals from './agents/AgentsModals.svelte';

  const store = aiSystemWorkspace();
</script>

<div class="space-y-3" data-agents-v21-mode={store.agentsWorkbenchMode}>
  <AgentsSummaryHeader />

  <div class="agt21-layout" class:right-rail-closed={!store.inspectorOpen}>
    {#if store.agentsLeftDrawerOpen}
      <button
        type="button"
        class="agt21-drawer-backdrop left-open"
        aria-label="Close registry drawer backdrop"
        onclick={() => (store.agentsLeftDrawerOpen = false)}
      ></button>
    {/if}

    <AgentsRegistryRail />

    <div class="min-w-0 space-y-3" aria-label="Agent engineering center canvas">
      {#if store.agentsWorkbenchMode === 'registry'}
        <AgentsRegistryMode />
      {:else if store.agentsWorkbenchMode === 'architect'}
        <AgentsArchitectMode />
      {:else if store.agentsWorkbenchMode === 'relationship'}
        <AgentsRelationshipMode />
      {:else if store.agentsWorkbenchMode === 'council'}
        <AgentsCouncilMode />
      {:else if store.agentsWorkbenchMode === 'compare'}
        <AgentsCompareMode />
      {/if}
    </div>

    {#if store.agentsRightDrawerOpen}
      <button
        type="button"
        class="agt21-drawer-backdrop right-open"
        aria-label="Close authority drawer backdrop"
        onclick={() => (store.agentsRightDrawerOpen = false)}
      ></button>
    {/if}

    <AgentsAuthorityInspector />
  </div>

  <AgentsBottomDock />
  <AgentsModals />
</div>
