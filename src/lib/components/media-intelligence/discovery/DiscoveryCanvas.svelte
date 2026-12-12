<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';
  import MediaSourceViewer from './MediaSourceViewer.svelte';
  import SearchResultList from './SearchResultList.svelte';
  import SemanticTemporalSpine from './SemanticTemporalSpine.svelte';

  let { store }: { store: MediaIntelligenceStore } = $props();
</script>

<div class="mi-center">
  <section class="mi-card" aria-label="Discovery Canvas">
    <header class="mi-card-head">
      <span class="mi-card-title"><Icon name="film" size={14} />Discovery Canvas</span>
      <div class="flex items-center gap-2 text-[10px] text-[#8da8b6]">
        <span>
          {#if store.filteredHits.length > 0}
            Result {store.selectedHitIndex + 1} of {store.filteredHits.length}
          {:else}
            0 results
          {/if}
        </span>
        <button
          class="icon-button"
          aria-label="Previous result"
          disabled={store.filteredHits.length <= 1}
          onclick={() => store.stepResult(-1)}
        >
          <Icon name="left" size={14} />
        </button>
        <button
          class="icon-button"
          aria-label="Next result"
          disabled={store.filteredHits.length <= 1}
          onclick={() => store.stepResult(1)}
        >
          <Icon name="arrow" size={14} />
        </button>
      </div>
    </header>
    <div class="mi-card-body">
      <MediaSourceViewer {store} />
      <div class="border-t border-[var(--line)] pt-3">
        <SemanticTemporalSpine {store} />
      </div>
    </div>
  </section>

  <SearchResultList {store} />
</div>
