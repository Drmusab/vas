<script lang="ts">
  import { onMount } from 'svelte';
  import '$lib/studio/workspace.css';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import { productionSession } from '$lib/integration/session';
  import { studioPages } from '$lib/studio/navigation';
  import { StudioWorkspaceStore } from '$lib/studio/workspace.svelte';
  import CommandAuthorizationModal from './CommandAuthorizationModal.svelte';
  import CreativeApplicationsView from './CreativeApplicationsView.svelte';
  import ExecutionHubView from './ExecutionHubView.svelte';
  import HandoffManifestModal from './HandoffManifestModal.svelte';
  import OperationsView from './OperationsView.svelte';
  import ReviewCompareView from './ReviewCompareView.svelte';
  import StudioBottomDock from './StudioBottomDock.svelte';
  import StudioCommandPaletteModal from './StudioCommandPaletteModal.svelte';
  import StudioHeader from './StudioHeader.svelte';
  import StudioStatusStrip from './StudioStatusStrip.svelte';

  let {
    activeView,
  }: {
    activeView: 'execution-hub' | 'creative-applications' | 'review-compare' | 'operations';
  } = $props();

  const session = productionSession();
  const store = session.owner(StudioWorkspaceStore);
  let hydrated = $state(false);

  let activeViewLabel = $derived(
    studioPages.find((p) => p.id === activeView)?.label ?? 'Scene Execution',
  );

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

  showWorkspace(session.workspaceLabel, () => store.activeWorkspace.name);
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.altKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      store.commandPaletteOpen = !store.commandPaletteOpen;
    }
    if (e.key === 'Escape' && (store.leftDrawerOpen || store.rightDrawerOpen)) {
      store.leftDrawerOpen = false;
      store.rightDrawerOpen = false;
    }
  }}
/>

<div class="st-workspace" data-hydrated={hydrated}>
  <StudioHeader {store} {activeViewLabel} />

  {#if store.notice}
    <div class="st-notice {store.notice.tone}" role="status" aria-live="polite">
      <span>{store.notice.text}</span>
      <button
        type="button"
        class="st-btn"
        aria-label="Dismiss Studio notice"
        onclick={() => (store.notice = null)}
      >
        ✕
      </button>
    </div>
  {/if}

  {#if activeView === 'execution-hub'}
    <ExecutionHubView {store} />
  {:else if activeView === 'creative-applications'}
    <CreativeApplicationsView {store} />
  {:else if activeView === 'review-compare'}
    <ReviewCompareView {store} />
  {:else}
    <OperationsView {store} />
  {/if}

  {#if store.focusMode !== 'cinema'}
    <StudioBottomDock {store} />
  {/if}

  <StudioStatusStrip {store} />

  <CommandAuthorizationModal {store} />
  <StudioCommandPaletteModal {store} />
  <HandoffManifestModal {store} />
</div>
