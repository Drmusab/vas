<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { formatTimecode, formatTimeRange } from '$lib/media-intelligence/temporal';
  import type { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';

  let { store }: { store: MediaIntelligenceStore } = $props();

  let asset = $derived(store.selectedAsset);
  let hit = $derived(store.selectedHit);
</script>

<section class="mi-card" aria-label="Retrieval Passport">
  <header class="mi-card-head">
    <span class="mi-card-title"><Icon name="shield" size={14} />Retrieval Passport</span>
    {#if asset}
      <span class="mi-pill teal">{asset.assetRevisionId}</span>
    {/if}
  </header>
  <div class="mi-card-body">
    {#if asset && hit}
      <dl class="mi-kv">
        <dt>Asset ID</dt>
        <dd><code>{asset.id}</code></dd>
        <dt>Asset Revision</dt>
        <dd><code>{asset.assetRevisionId}</code> (Library canonical)</dd>
        <dt>Workspace ID</dt>
        <dd><code>{asset.workspaceId}</code></dd>
        <dt>Project / Season</dt>
        <dd>{asset.projectLabel} / {asset.seasonLabel}</dd>
        <dt>Target Scope</dt>
        <dd>
          {#if hit.target.kind === 'segment'}
            {formatTimeRange(hit.target.segment.startMs, hit.target.segment.endMs)}
            ({formatTimecode(hit.target.segment.endMs - hit.target.segment.startMs)})
          {:else}
            Whole Asset ({asset.durationMs ? formatTimecode(asset.durationMs) : 'Still image'})
          {/if}
        </dd>
        <dt>Language</dt>
        <dd>{asset.language}</dd>
        <dt>Index Revision</dt>
        <dd><code>{hit.indexRevisionId}</code></dd>
        <dt>Index Freshness</dt>
        <dd>
          <span
            class="mi-pill {hit.freshnessStatus === 'up-to-date'
              ? 'teal'
              : hit.freshnessStatus === 'error'
                ? 'danger'
                : 'warn'}"
          >
            {hit.freshnessStatus}
          </span>
        </dd>
        <dt>Source Ref</dt>
        <dd><code>{asset.sourceReference}</code></dd>
        <dt>Rights State</dt>
        <dd>
          <span
            class="mi-pill {hit.rightsStatus === 'use-allowed'
              ? 'teal'
              : hit.rightsStatus === 'restricted'
                ? 'danger'
                : 'warn'}"
          >
            {hit.rightsStatus}
          </span>
          <div class="mt-1 text-[10px] text-[#8ba7b5]">{hit.rightsSummary}</div>
        </dd>
        <dt>Observation Src</dt>
        <dd>
          {#if store.selectedObservation}
            <code
              >{store.selectedObservation.analyzerId}@{store.selectedObservation
                .analyzerVersion}</code
            >
          {:else}
            Library metadata projection
          {/if}
        </dd>
      </dl>
      {#if store.resolvedSelection?.missingObservationIds.length}
        <p class="mi-pill danger">
          Missing observation ref(s): {store.resolvedSelection.missingObservationIds.join(', ')}
        </p>
      {/if}
    {:else}
      <p class="mi-meta-line">
        Select a search result to inspect canonical identity and provenance.
      </p>
    {/if}
  </div>
</section>
