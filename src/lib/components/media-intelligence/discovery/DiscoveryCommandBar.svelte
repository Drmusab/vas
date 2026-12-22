<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { SearchMode } from '$lib/media-intelligence/models';
  import type { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';

  let {
    store,
    searchInput = $bindable(),
  }: {
    store: MediaIntelligenceStore;
    searchInput?: HTMLInputElement;
  } = $props();

  const modes: { id: SearchMode; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'moments', label: 'Moments' },
    { id: 'segments', label: 'Segments' },
    { id: 'assets', label: 'Assets' },
    { id: 'transcript', label: 'Transcript' },
    { id: 'visual', label: 'Visual' },
    { id: 'ocr', label: 'OCR' },
    { id: 'audio', label: 'Audio' },
    { id: 'metadata', label: 'Metadata' },
  ];
</script>

<section class="mi-command-bar" aria-label="Discovery command bar">
  <div class="mi-command-top">
    <div class="mi-search-wrap">
      <Icon name="search" size={15} />
      <input
        id="mi-search-input"
        bind:this={searchInput}
        type="search"
        aria-label="Search media fixtures"
        placeholder="Search speech, scenes, OCR, visuals, Arabic/English terms, or tags..."
        value={store.query}
        oninput={(e) => store.setQuery(e.currentTarget.value)}
      />
      {#if store.query}
        <button
          class="icon-button"
          aria-label="Clear search query"
          onclick={() => store.setQuery('')}
        >
          <Icon name="x" size={14} />
        </button>
      {/if}
    </div>
    <div class="mi-mode-bar" role="group" aria-label="Search modality mode">
      {#each modes as mode (mode.id)}
        <button
          class="mi-mode-btn"
          class:active={store.searchMode === mode.id}
          aria-pressed={store.searchMode === mode.id}
          onclick={() => store.setSearchMode(mode.id)}
        >
          {mode.label}
        </button>
      {/each}
    </div>
  </div>
  <div class="mi-command-meta">
    <div class="flex flex-wrap items-center gap-2">
      <span class="mi-pill teal">Demo Search — Local Fixtures</span>
      <span>
        Showing <strong>{store.filteredHits.length}</strong> result(s) in
        <strong>{store.workspaceInfo.name}</strong>
      </span>
      {#if store.activeCollection}
        <span class="mi-pill info">
          Collection: {store.activeCollection.name}
          <button
            class="text-button"
            aria-label="Clear active collection"
            onclick={() => store.selectCollection(store.activeCollection!.id)}
          >
            <Icon name="x" size={12} />
          </button>
        </span>
      {/if}
      {#if store.indexHealth.hasIncompleteCoverage}
        <span class="mi-pill warn" role="status">
          Partial index coverage ({store.indexHealth.upToDateCount}/{store.indexHealth.totalAssets} up
          to date)
        </span>
      {/if}
    </div>
    <div class="mi-toolbar-actions">
      <div class="mi-mobile-triggers">
        <button class="button" onclick={() => (store.scopesDrawerOpen = true)}>
          <Icon name="filter" size={13} />Scopes & Collections
        </button>
        <button class="button" onclick={() => (store.inspectorModalOpen = true)}>
          <Icon name="panel" size={13} />Temporal Inspector
        </button>
      </div>
      <button
        class="button"
        disabled={!store.selectedAsset}
        onclick={() => store.openMediaDetail(store.activeDetailMode)}
      >
        <Icon name="transcript" size={13} />Media Detail
      </button>
      <button
        class="button"
        aria-expanded={store.advisorOpen}
        onclick={() => (store.advisorOpen = !store.advisorOpen)}
      >
        <Icon name="bot" size={13} />Discovery Advisor
      </button>
      <button class="button" disabled={!store.canUndo} onclick={() => store.undo()}>Undo</button>
      <button class="button" disabled={!store.canRedo} onclick={() => store.redo()}>Redo</button>
      {#if !store.scopedSession}
        <button class="button" onclick={() => store.resetDemo()}>
          <Icon name="refresh" size={13} />Reset Demo
        </button>
      {/if}
    </div>
  </div>
</section>
