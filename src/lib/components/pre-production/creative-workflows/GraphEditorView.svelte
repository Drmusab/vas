<script lang="ts">
  import BottomDock from './BottomDock.svelte';
  import ContextualInspector from './ContextualInspector.svelte';
  import GraphCanvas from './GraphCanvas.svelte';
  import GraphLeftRail from './GraphLeftRail.svelte';
  import type { CreativeWorkflowsStore } from '$lib/creative-workflows/workspace.svelte';

  let { store }: { store: CreativeWorkflowsStore } = $props();
</script>

<div class="cw-editor-shell" class:focus-mode={store.focusMode}>
  {#if !store.focusMode}
    <GraphLeftRail {store} />
  {/if}

  <div class="cw-center-column">
    <GraphCanvas {store} />
    {#if !store.focusMode}
      <BottomDock {store} />
    {/if}
  </div>

  {#if !store.focusMode}
    <ContextualInspector {store} />
  {/if}
</div>
