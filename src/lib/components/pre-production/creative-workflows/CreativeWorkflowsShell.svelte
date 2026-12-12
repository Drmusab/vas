<script lang="ts">
  import { onMount } from 'svelte';
  import '$lib/creative-workflows/workspace.css';
  import { productionSession } from '$lib/integration/session';
  import { CreativeWorkflowsStore } from '$lib/creative-workflows/workspace.svelte';
  import ExecutionHistoryView from './ExecutionHistoryView.svelte';
  import ExecutionPlanModal from './ExecutionPlanModal.svelte';
  import GraphCommandBar from './GraphCommandBar.svelte';
  import GraphEditorView from './GraphEditorView.svelte';
  import ManifestImportExportModal from './ManifestImportExportModal.svelte';
  import SkillMapInsightsDrawer from './SkillMapInsightsDrawer.svelte';
  import WorkflowLibraryView from './WorkflowLibraryView.svelte';

  let { activeView }: { activeView: 'library' | 'editor' | 'history' } = $props();

  const session = productionSession();
  const store = session.owner(CreativeWorkflowsStore);
  let hydrated = $state(false);

  onMount(() => {
    hydrated = true;
    const syncCompactViewport = () => {
      if (window.innerWidth <= 1024) {
        store.dockCollapsed = true;
      }
    };
    syncCompactViewport();
    window.addEventListener('resize', syncCompactViewport);
    return () => window.removeEventListener('resize', syncCompactViewport);
  });

  $effect(() => {
    session.workspaceLabel.set(store.activeWorkspace.name);
  });
</script>

<div class="cw-workspace" data-hydrated={hydrated}>
  <GraphCommandBar {store} {activeView} />

  {#if store.lastActionNotice}
    <div class="cw-notice-bar {store.lastActionNotice.tone}" role="status" aria-live="polite">
      <span>{store.lastActionNotice.text}</span>
      <button
        type="button"
        class="text-xs opacity-80 hover:opacity-100"
        aria-label="Dismiss notice"
        onclick={() => (store.lastActionNotice = null)}
      >
        ✕
      </button>
    </div>
  {/if}

  {#if activeView === 'library'}
    <WorkflowLibraryView {store} />
  {:else if activeView === 'editor'}
    <GraphEditorView {store} />
  {:else}
    <ExecutionHistoryView {store} />
  {/if}

  <ExecutionPlanModal {store} />
  <SkillMapInsightsDrawer {store} />
  <ManifestImportExportModal {store} />
</div>
