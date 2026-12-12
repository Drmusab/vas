<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { formatTimecode, formatTimeRange } from '$lib/media-intelligence/temporal';
  import type { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';

  let { store }: { store: MediaIntelligenceStore } = $props();

  let asset = $derived(store.selectedAsset);
  let hit = $derived(store.selectedHit);
  let isTemporal = $derived(
    Boolean(asset && asset.mediaType !== 'image' && asset.durationMs && asset.durationMs > 0),
  );
</script>

{#if asset && hit}
  <div class="mi-viewer" aria-label="Selected source preview">
    <div class="flex flex-col gap-2">
      <div class="mi-preview-frame">
        <img src={asset.thumbnailPath} alt={`Preview frame for ${asset.title}`} />
        <div class="mi-preview-overlay">
          <span class="flex items-center gap-1.5">
            <Icon
              name={asset.mediaType === 'audio'
                ? 'radio'
                : asset.mediaType === 'image'
                  ? 'image'
                  : 'play'}
              size={12}
            />
            {#if isTemporal}
              {formatTimecode(store.playheadMs)} / {formatTimecode(asset.durationMs)}
            {:else}
              Still Asset · {asset.dimensions ?? 'Static'}
            {/if}
          </span>
          <span>Local preview</span>
        </div>
      </div>

      {#if isTemporal && asset.durationMs}
        <div class="mi-scrubber">
          <button
            class="icon-button"
            aria-label="Seek back 10 seconds"
            title="Seek back 10s"
            onclick={() => store.seekPlayhead(store.playheadMs - 10_000)}
          >
            <Icon name="left" size={14} />
          </button>
          <input
            type="range"
            aria-label="Simulated media playhead"
            min="0"
            max={asset.durationMs}
            step="1000"
            value={store.playheadMs}
            oninput={(e) => store.seekPlayhead(Number(e.currentTarget.value))}
          />
          <button
            class="icon-button"
            aria-label="Seek forward 10 seconds"
            title="Seek forward 10s"
            onclick={() => store.seekPlayhead(store.playheadMs + 10_000)}
          >
            <Icon name="arrow" size={14} />
          </button>
        </div>
      {:else}
        <p class="mi-meta-line">
          Asset-level preview (no temporal timeline applies to still images).
        </p>
      {/if}
    </div>

    <div class="mi-viewer-meta">
      <div class="mi-viewer-title">
        <h2>{asset.title}</h2>
        <div class="flex flex-wrap gap-1.5">
          <span class="mi-pill teal">
            {hit.resultKind === 'moment'
              ? 'Moment Candidate'
              : hit.resultKind === 'segment'
                ? 'Segment'
                : 'Asset'}
          </span>
          <span
            class="mi-pill {hit.rightsStatus === 'use-allowed'
              ? 'teal'
              : hit.rightsStatus === 'restricted'
                ? 'danger'
                : 'warn'}"
          >
            {hit.rightsStatus}
          </span>
        </div>
      </div>

      <div class="mi-meta-line">
        {asset.projectLabel} · {asset.seasonLabel} · {asset.mediaType.toUpperCase()}
        {#if asset.dimensions}
          · {asset.dimensions}{/if}
        {#if asset.frameRate}
          · {asset.frameRate}{/if}
        · {asset.language}
      </div>

      <p class="mi-viewer-desc" dir="auto">{asset.description}</p>

      {#if hit.target.kind === 'segment'}
        <div class="mi-meta-line">
          Selected segment:
          <strong class="text-[#91ead8]">
            {formatTimeRange(hit.target.segment.startMs, hit.target.segment.endMs)}
          </strong>
          ({formatTimecode(hit.target.segment.endMs - hit.target.segment.startMs)} duration)
        </div>
      {/if}

      <div class="mi-tags">
        {#each asset.tags as tag (tag)}
          <span class="tag">{tag}</span>
        {/each}
      </div>

      <div class="flex flex-wrap gap-2 pt-1">
        <button class="button" onclick={() => store.openMediaDetail('transcript')}>
          <Icon name="transcript" size={13} />Open 6-Mode Media Detail
        </button>
        <a class="button" href="/library">
          <Icon name="folder" size={13} />Open in Library
        </a>
        {#if store.selectedAssetFreshness !== 'up-to-date'}
          <button class="button" onclick={() => store.simulateLocalIndexRepair(asset.id)}>
            <Icon name="refresh" size={13} />Simulate Index Refresh
          </button>
        {/if}
      </div>
    </div>
  </div>
{:else}
  <div class="rounded-lg border border-dashed border-[#2b4450] bg-[#0b1821] p-5 text-center">
    <strong class="text-sm text-[#cde1e8]">{store.emptyDiagnosis.headline}</strong>
    <p class="mt-1 text-xs text-[#86a4b3]">{store.emptyDiagnosis.detail}</p>
  </div>
{/if}
