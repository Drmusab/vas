<script lang="ts">
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';
  import ContextMemorySummaryHeader from './context-memory/ContextMemorySummaryHeader.svelte';
  import ContextMemoryLeftRail from './context-memory/ContextMemoryLeftRail.svelte';
  import ContextComposerAndRetrievalModes from './context-memory/ContextComposerAndRetrievalModes.svelte';
  import ContextMemoryAndLifecycleModes from './context-memory/ContextMemoryAndLifecycleModes.svelte';
  import ContextTemporalAndOptimizationModes from './context-memory/ContextTemporalAndOptimizationModes.svelte';
  import ContextIntegrityAndContinuityModes from './context-memory/ContextIntegrityAndContinuityModes.svelte';
  import ContextMemoryRightInspector from './context-memory/ContextMemoryRightInspector.svelte';
  import ContextMemoryBottomDock from './context-memory/ContextMemoryBottomDock.svelte';

  const store = aiSystemWorkspace();
</script>

<div class="space-y-3" data-context-memory-v24-mode={store.contextMemoryMode}>
  <ContextMemorySummaryHeader />

  <div class="agt21-layout" class:right-rail-closed={!store.inspectorOpen}>
    {#if store.ctmLeftDrawerOpen}
      <button
        type="button"
        class="agt21-drawer-backdrop left-open"
        aria-label="Close Memory Atlas drawer backdrop"
        onclick={() => (store.ctmLeftDrawerOpen = false)}
      ></button>
    {/if}

    <ContextMemoryLeftRail />

    <div class="min-w-0 space-y-3" aria-label="Context and Memory V24 center workbench">
      {#if store.contextMemoryMode === 'composer' || store.contextMemoryMode === 'retrieval'}
        <ContextComposerAndRetrievalModes />
      {:else if store.contextMemoryMode === 'memory' || store.contextMemoryMode === 'lifecycle'}
        <ContextMemoryAndLifecycleModes />
      {:else if store.contextMemoryMode === 'temporal' || store.contextMemoryMode === 'optimization'}
        <ContextTemporalAndOptimizationModes />
      {:else if store.contextMemoryMode === 'integrity' || store.contextMemoryMode === 'continuity'}
        <ContextIntegrityAndContinuityModes />
      {/if}
    </div>

    {#if store.ctmRightDrawerOpen}
      <button
        type="button"
        class="agt21-drawer-backdrop right-open"
        aria-label="Close Context DNA and Firewall drawer backdrop"
        onclick={() => (store.ctmRightDrawerOpen = false)}
      ></button>
    {/if}

    <ContextMemoryRightInspector />
  </div>

  <ContextMemoryBottomDock />
</div>
