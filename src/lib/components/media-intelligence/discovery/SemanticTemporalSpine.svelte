<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { SearchModality } from '$lib/media-intelligence/models';
  import { formatTimecode, formatTimeRange, getTimeTicks } from '$lib/media-intelligence/temporal';
  import type { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';

  let { store }: { store: MediaIntelligenceStore } = $props();

  let asset = $derived(store.selectedAsset);
  let durationMs = $derived(asset?.durationMs ?? null);
  let isTemporal = $derived(
    Boolean(asset && asset.mediaType !== 'image' && durationMs && durationMs > 0),
  );
  let ticks = $derived(getTimeTicks(durationMs, 6));
  let playheadPct = $derived(
    isTemporal && durationMs
      ? Math.max(0, Math.min(100, (store.playheadMs / durationMs) * 100))
      : 0,
  );

  const trackIcons: Record<SearchModality, string> = {
    transcript: 'transcript',
    visual: 'image',
    ocr: 'scan',
    audio: 'radio',
    metadata: 'layers',
  };

  function seekFromTrackClick(event: MouseEvent) {
    if (!isTemporal || !durationMs) return;
    const target = event.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    store.seekPlayhead(Math.round(ratio * durationMs));
  }
</script>

<section class="mi-spine-wrap" aria-label="Semantic-Temporal Search Spine">
  <div class="mi-spine-controls">
    <div class="flex items-center gap-2">
      <strong class="text-[11px] text-[#d6e7ec]">Semantic-Temporal Search Spine</strong>
      {#if isTemporal && durationMs}
        <span>00:00 – {formatTimecode(durationMs)}</span>
        <span class="mi-pill teal">Playhead {formatTimecode(store.playheadMs)}</span>
      {:else}
        <span class="mi-pill info">Asset-Level Presentation</span>
      {/if}
    </div>
    {#if isTemporal}
      <div class="flex items-center gap-2">
        <label class="flex items-center gap-1.5">
          <span>Zoom {store.timelineZoom.toFixed(1)}×</span>
          <input
            type="range"
            aria-label="Timeline zoom"
            min="1"
            max="4"
            step="0.5"
            value={store.timelineZoom}
            oninput={(e) => store.setTimelineZoom(Number(e.currentTarget.value))}
          />
        </label>
        <button class="button" onclick={() => store.fitTimeline()}>Fit</button>
      </div>
    {/if}
  </div>

  {#if !asset}
    <p class="mi-meta-line">Select a search result to inspect multimodal observations over time.</p>
  {:else if !isTemporal}
    <div class="rounded-lg border border-[#233a47] bg-[#0a1720] p-3 text-[11px] text-[#9ab5c2]">
      <strong class="text-[#d6e7ec]">Still / non-temporal asset:</strong>
      {asset.title} has no temporal playback duration. Indexed observations are attached at the asset
      level ({store.selectedAssetObservations.length} observation(s)).
    </div>
  {:else}
    <div class="mi-spine-scroll">
      <div class="mi-spine-canvas" style:width={`${Math.round(store.timelineZoom * 100)}%`}>
        <div class="mi-spine-axis" aria-hidden="true">
          {#each ticks as tick (tick.ms)}
            <span class="mi-spine-tick" style:left={`${tick.pct}%`}>{tick.label}</span>
          {/each}
        </div>

        {#each store.spineTracks as track (track.modality)}
          {@const rowHeight = Math.max(26, track.laneCount * 22 + 6)}
          <div class="mi-spine-track-row">
            <span class="mi-spine-track-label">
              <Icon name={trackIcons[track.modality]} size={13} />
              <span>{track.modality}</span>
            </span>
            <div
              class="mi-spine-lane-area"
              role="presentation"
              style:height={`${rowHeight}px`}
              onclick={seekFromTrackClick}
            >
              <div class="mi-playhead" style:left={`${playheadPct}%`}></div>
              {#each track.markers as marker (marker.observation.id)}
                {@const isSelected = store.selectedObservation?.id === marker.observation.id}
                <button
                  type="button"
                  class="mi-spine-marker {track.modality}"
                  class:selected={isSelected}
                  class:rejected={marker.observation.reviewStatus === 'rejected'}
                  style:left={`${marker.leftPct}%`}
                  style:width={`${marker.widthPct}%`}
                  style:top={`${marker.lane * 22 + 3}px`}
                  title={`${marker.observation.modality.toUpperCase()}: ${marker.observation.label} (${formatTimeRange(marker.startMs, marker.endMs)}) [${marker.observation.reviewStatus}]`}
                  aria-label={`Select ${marker.observation.modality} observation ${marker.observation.label} at ${formatTimeRange(marker.startMs, marker.endMs)}`}
                  aria-pressed={isSelected}
                  onclick={(e) => {
                    e.stopPropagation();
                    store.selectObservation(marker.observation.id);
                  }}
                >
                  {marker.observation.label}
                </button>
              {:else}
                <span class="px-2 text-[9px] leading-[24px] text-[#577382]">
                  No indexed {track.modality} observations
                </span>
              {/each}
            </div>
          </div>
        {/each}
      </div>
    </div>
  {/if}

  {#if store.metadataObservations.length > 0}
    <div class="flex flex-wrap items-center gap-1.5 text-[10px]">
      <span class="text-[#7896a5]">Asset-level metadata signals:</span>
      {#each store.metadataObservations as meta (meta.id)}
        <button
          class="mi-pill"
          class:teal={store.selectedObservation?.id === meta.id}
          onclick={() => store.selectObservation(meta.id)}
        >
          <Icon name="layers" size={11} />{meta.label}
        </button>
      {/each}
    </div>
  {/if}
</section>
