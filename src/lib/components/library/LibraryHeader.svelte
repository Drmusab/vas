<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { LibraryCategoryFilter } from '$lib/library/models';
  import type { LibraryStore } from '$lib/library/workspace.svelte';

  let {
    store,
    semanticSearchHref = '/media-intelligence/semantic-search',
    searchInput = $bindable(),
  }: {
    store: LibraryStore;
    semanticSearchHref?: string;
    searchInput?: HTMLInputElement;
  } = $props();

  const categories: { id: LibraryCategoryFilter; label: string }[] = [
    { id: 'all', label: 'All Assets' },
    { id: 'video', label: 'Video' },
    { id: 'image', label: 'Image' },
    { id: 'audio', label: 'Audio' },
    { id: 'graphics', label: 'Graphics' },
    { id: 'archive', label: 'Archive' },
  ];

  function countFor(id: LibraryCategoryFilter): number {
    return store.categoryCounts[id] ?? 0;
  }
</script>

<header class="lib-header" aria-label="Library workspace header">
  <div class="lib-header-top">
    <div class="lib-brand">
      <span class="lib-emblem"><Icon name="folder" size={20} /></span>
      <div>
        <span class="eyebrow">MEDIA · CANONICAL ASSET LIBRARY V7</span>
        <h1>Library</h1>
        <p class="lib-subtitle">
          Canonical Media Assets &amp; Lifecycle Management · {store.workspaceInfo.name}
        </p>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <span class="lib-pill teal">Canonical Asset Authority</span>
      <span class="lib-pill warn">Simulated Local Registry (Frontend-Only)</span>
      {#if !store.scopedSession}
        <label class="flex items-center gap-1.5 text-[10.5px] text-[#8ba7b5]">
          <span>Workspace</span>
          <select
            class="compact-select"
            aria-label="Library workspace"
            value={store.workspaceId}
            onchange={(e) => store.setWorkspace(e.currentTarget.value)}
          >
            {#each store.dataset.workspaces as ws (ws.id)}
              <option value={ws.id}>{ws.name}</option>
            {/each}
          </select>
        </label>
      {/if}
      <button type="button" class="button primary" onclick={() => (store.ingestOpen = true)}>
        <Icon name="plus" size={14} />Ingest
      </button>
      <button type="button" class="button" onclick={() => (store.bulkOpen = true)}>
        <Icon name="layers" size={14} />Bulk Operations
        {#if store.selectedIds.length > 0}
          <span class="lib-pill teal">{store.selectedIds.length}</span>
        {/if}
      </button>
    </div>
  </div>

  <div class="lib-command-row">
    <div class="lib-search-wrap">
      <span class="lib-search-icon"><Icon name="search" size={14} /></span>
      <input
        bind:this={searchInput}
        type="search"
        aria-label="Search Library assets"
        placeholder="Filter assets by name, Asset ID, filename, tag, collection, project, format, or storage..."
        value={store.query}
        oninput={(e) => {
          store.query = e.currentTarget.value;
          store.pageIndex = 0;
        }}
      />
    </div>

    <a
      class="button"
      href={semanticSearchHref}
      title="Semantic transcript, OCR, and visual discovery lives in Media Intelligence"
    >
      <Icon name="brain" size={14} />Semantic Search in Media Intelligence ↗
    </a>

    <button type="button" class="button" onclick={() => (store.relinkOpen = true)}>
      <Icon name="refresh" size={13} />Relink ({store.selectedAssetRelinkEvaluations.length})
    </button>

    <button type="button" class="button" onclick={() => (store.duplicatesOpen = true)}>
      <Icon name="copy" size={13} />Duplicates ({store.workspaceDuplicates.length})
    </button>

    <button type="button" class="button" onclick={() => (store.portabilityOpen = true)}>
      <Icon name="download" size={13} />Portability
    </button>

    <button type="button" class="button" onclick={() => (store.advisorOpen = true)}>
      <Icon name="bot" size={13} />Advisor
    </button>

    <button type="button" class="button" disabled={!store.canUndo} onclick={() => store.undo()}>
      Undo
    </button>
    <button type="button" class="button" disabled={!store.canRedo} onclick={() => store.redo()}>
      Redo
    </button>
    {#if !store.scopedSession}
      <button type="button" class="button" onclick={() => store.resetDemo()}> Reset Demo </button>
    {/if}
    <button
      type="button"
      class="button"
      aria-expanded={store.dockOpen}
      onclick={() => (store.dockOpen = !store.dockOpen)}
    >
      {store.dockOpen ? 'Hide Dock' : 'Show Dock'}
    </button>
  </div>

  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="lib-cat-bar" role="group" aria-label="Asset category filters">
      {#each categories as cat (cat.id)}
        <button
          type="button"
          class="lib-cat-btn"
          class:active={store.category === cat.id}
          aria-pressed={store.category === cat.id}
          onclick={() => {
            store.category = cat.id;
            store.pageIndex = 0;
          }}
        >
          <span>{cat.label}</span>
          <span class="lib-pill">{countFor(cat.id)}</span>
        </button>
      {/each}
    </div>

    <div class="lib-mobile-triggers">
      <button type="button" class="button" onclick={() => (store.explorerDrawerOpen = true)}>
        <Icon name="filter" size={13} />Asset Explorer
      </button>
      <button type="button" class="button" onclick={() => (store.inspectorDrawerOpen = true)}>
        <Icon name="panel" size={13} />Asset Inspector
      </button>
    </div>
  </div>
</header>
