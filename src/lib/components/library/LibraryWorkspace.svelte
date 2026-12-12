<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import { productionSession } from '$lib/integration/session';
  import { LibraryStore } from '$lib/library/workspace.svelte';
  import '$lib/library/workspace.css';
  import AssetBrowser from './AssetBrowser.svelte';
  import AssetExplorer from './AssetExplorer.svelte';
  import AssetInspector from './AssetInspector.svelte';
  import AssetOperationsDock from './AssetOperationsDock.svelte';
  import BulkOperationsModal from './BulkOperationsModal.svelte';
  import DuplicateInspector from './DuplicateInspector.svelte';
  import HandoffPreviewModal from './HandoffPreviewModal.svelte';
  import IngestWizard from './IngestWizard.svelte';
  import LibraryAdvisorDrawer from './LibraryAdvisorDrawer.svelte';
  import LibraryHeader from './LibraryHeader.svelte';
  import PortabilityManifestModal from './PortabilityManifestModal.svelte';
  import RelinkResolver from './RelinkResolver.svelte';

  const session = productionSession();
  const store = session.owner(LibraryStore);
  showWorkspace(session.workspaceLabel, () => store.workspaceInfo.name);

  let hydrated = $state(false);
  let searchInput = $state<HTMLInputElement | undefined>(undefined);

  onMount(() => {
    hydrated = true;
  });

  function handleWindowKeys(event: KeyboardEvent) {
    if (
      event.key === '/' &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !(event.target as HTMLElement)?.closest('input,textarea,select,[contenteditable="true"]')
    ) {
      event.preventDefault();
      searchInput?.focus();
    }
  }
</script>

<svelte:head><title>Library · VAS</title></svelte:head>
<svelte:window onkeydown={handleWindowKeys} />

<div class="lib-workspace" data-hydrated={hydrated}>
  <LibraryHeader {store} bind:searchInput />

  {#if store.notice}
    <div class="lib-notice" role="status" aria-live="polite">
      <span>{store.notice}</span>
      <button
        type="button"
        class="icon-button"
        aria-label="Dismiss notice"
        onclick={() => (store.notice = '')}
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  {/if}

  <div class="lib-grid">
    <aside class="lib-rail" aria-label="Asset Explorer rail">
      <AssetExplorer {store} />
    </aside>

    <AssetBrowser {store} />

    <aside class="lib-inspector-col" aria-label="Asset Inspector rail">
      <AssetInspector {store} />
    </aside>
  </div>

  {#if store.dockOpen}
    <AssetOperationsDock {store} />
  {/if}
</div>

{#if store.explorerDrawerOpen}
  <dialog
    class="lib-dialog"
    use:modal
    aria-labelledby="lib-explorer-drawer-title"
    onclose={() => (store.explorerDrawerOpen = false)}
  >
    <header class="lib-dialog-head">
      <h2 id="lib-explorer-drawer-title" class="text-sm font-semibold">Asset Explorer</h2>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Asset Explorer"
        onclick={() => (store.explorerDrawerOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>
    <div class="lib-dialog-body">
      <AssetExplorer {store} />
    </div>
  </dialog>
{/if}

{#if store.inspectorDrawerOpen}
  <dialog
    class="lib-dialog"
    use:modal
    aria-labelledby="lib-inspector-drawer-title"
    onclose={() => (store.inspectorDrawerOpen = false)}
  >
    <header class="lib-dialog-head">
      <h2 id="lib-inspector-drawer-title" class="text-sm font-semibold">Asset Inspector</h2>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Asset Inspector"
        onclick={() => (store.inspectorDrawerOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>
    <div class="lib-dialog-body">
      <AssetInspector {store} />
    </div>
  </dialog>
{/if}

<IngestWizard {store} />
<RelinkResolver {store} />
<DuplicateInspector {store} />
<BulkOperationsModal {store} />
<PortabilityManifestModal {store} />
<LibraryAdvisorDrawer {store} />
<HandoffPreviewModal {store} />
