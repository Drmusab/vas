<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { SortKey } from '$lib/media-intelligence/models';
  import { formatTimeRange } from '$lib/media-intelligence/temporal';
  import type { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';

  let { store }: { store: MediaIntelligenceStore } = $props();
</script>

<section class="mi-card" aria-label="Discovery Results">
  <header class="mi-card-head">
    <span class="mi-card-title">
      <Icon name="search" size={14} />Discovery Results ({store.filteredHits.length})
      {#if store.selectedHitIds.length > 0}
        <span class="mi-pill info">{store.selectedHitIds.length} selected</span>
      {/if}
    </span>
    <div class="flex flex-wrap items-center gap-2">
      <label class="flex items-center gap-1.5 text-[10px] text-[#8ba7b5]">
        <span>Sort</span>
        <select
          class="compact-select"
          aria-label="Sort discovery results"
          value={store.sortBy}
          onchange={(e) => (store.sortBy = e.currentTarget.value as SortKey)}
        >
          <option value="relevance">Demo Relevance</option>
          <option value="timecode">Timecode</option>
          <option value="duration">Duration</option>
          <option value="title">Asset Title</option>
          <option value="freshness">Index Freshness</option>
        </select>
      </label>
      <div class="segmented-control" role="group" aria-label="Result layout view">
        <button
          class:active={store.viewMode === 'list'}
          aria-pressed={store.viewMode === 'list'}
          aria-label="List view"
          onclick={() => (store.viewMode = 'list')}
        >
          <Icon name="list" size={13} />
        </button>
        <button
          class:active={store.viewMode === 'grid'}
          aria-pressed={store.viewMode === 'grid'}
          aria-label="Grid view"
          onclick={() => (store.viewMode = 'grid')}
        >
          <Icon name="grid" size={13} />
        </button>
      </div>
    </div>
  </header>

  <div class="mi-card-body">
    {#if store.filteredHits.length === 0}
      <div class="flex flex-col gap-2 rounded-lg border border-[#3a4a35] bg-[#141f1c] p-4">
        <div class="flex items-center gap-2">
          <span class="mi-pill {store.emptyDiagnosis.severity === 'warning' ? 'warn' : 'info'}">
            {store.emptyDiagnosis.severity === 'warning' ? 'Incomplete Index Coverage' : 'No Match'}
          </span>
          <strong class="text-xs text-[#e0edf1]">{store.emptyDiagnosis.headline}</strong>
        </div>
        <p class="text-[11px] text-[#9eb8c5]">{store.emptyDiagnosis.detail}</p>
        <ul class="m-0 list-disc pl-5 text-[10px] text-[#8aa6b4]">
          {#each store.emptyDiagnosis.reasons as reason (reason)}
            <li>{reason}</li>
          {/each}
        </ul>
        <div class="flex gap-2 pt-1">
          <button class="button" onclick={() => store.clearAllFilters()}>Clear Filters</button>
          {#if store.query}
            <button class="button" onclick={() => store.setQuery('')}>Clear Query</button>
          {/if}
        </div>
      </div>
    {:else}
      <div class={store.viewMode === 'grid' ? 'mi-results-grid' : 'mi-results-list'} role="list">
        {#each store.filteredHits as hit (hit.id)}
          {@const asset = store.dataset.assets.find(
            (a) =>
              a.id ===
              (hit.target.kind === 'asset' ? hit.target.assetId : hit.target.segment.assetId),
          )}
          {@const isSelected = store.selectedHit?.id === hit.id}
          {@const isChecked = store.selectedHitIds.includes(hit.id)}
          <article class="mi-result-item" class:selected={isSelected} data-hit-id={hit.id}>
            <input
              type="checkbox"
              aria-label={`Multi-select ${hit.title}`}
              checked={isChecked}
              onchange={() => store.toggleHitMultiSelect(hit.id)}
            />
            {#if asset}
              <div class="mi-result-thumb">
                <img src={asset.thumbnailPath} alt="" />
              </div>
            {/if}
            <button
              type="button"
              class="mi-result-main"
              aria-pressed={isSelected}
              onclick={() => store.selectHit(hit.id)}
            >
              <div class="mi-result-top">
                <span class="mi-pill teal">
                  {hit.resultKind === 'moment'
                    ? 'Moment Candidate'
                    : hit.resultKind === 'segment'
                      ? 'Segment'
                      : 'Asset'}
                </span>
                <span class="mi-result-title">{hit.title}</span>
                {#if hit.target.kind === 'segment'}
                  <span class="mi-pill info">
                    {formatTimeRange(hit.target.segment.startMs, hit.target.segment.endMs)}
                  </span>
                {/if}
              </div>
              <div class="mi-meta-line">{hit.assetLabel}</div>
              <p class="mi-result-explain" dir="auto">{hit.explanation}</p>
              <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
                {#each hit.matchedModalities as mod (mod)}
                  <span class="tag teal-tag">{mod}</span>
                {/each}
                <span
                  class="mi-pill {hit.rightsStatus === 'use-allowed'
                    ? 'teal'
                    : hit.rightsStatus === 'restricted'
                      ? 'danger'
                      : 'warn'}"
                >
                  {hit.rightsStatus}
                </span>
                {#if hit.freshnessStatus !== 'up-to-date'}
                  <span class="mi-pill {hit.freshnessStatus === 'error' ? 'danger' : 'warn'}">
                    {hit.freshnessStatus}
                  </span>
                {/if}
                <span class="mi-pill" title="Deterministic local fixture score">
                  Demo Score {hit.demoScore}
                </span>
              </div>
            </button>
          </article>
        {/each}
      </div>
    {/if}
  </div>
</section>
