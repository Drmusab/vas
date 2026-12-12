<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { timecode } from '$lib/transcript/domain';
  import type { TranscriptStore } from '$lib/transcript/transcript.state.svelte';
  let { store }: { store: TranscriptStore } = $props();
  let observation = $derived(
    store.bundle.observations.find((o) => o.segmentId === store.selectedId),
  );
  let ocr = $derived(store.bundle.ocr.find((o) => o.segmentId === store.selectedId));
</script>

<section class="panel tx-media" aria-label="Source media preview">
  <div class="tx-panel-heading">
    <h2><Icon name="video" size={17} />Source viewer</h2>
    <span class="tx-badge">Mock preview</span>
  </div>
  <div class="tx-preview-stage">
    {#if store.bundle.asset.thumbnail}<img
        src={store.bundle.asset.thumbnail}
        alt="Illustrative CT thumbnail, not a decoded video frame"
      />{:else}<div class="tx-workflow-visual">
        <Icon name="workflow" size={54} /><strong>INPUT → EXECUTE → REVIEW</strong><span
          >Bilingual workshop reference</span
        >
      </div>{/if}<span class="tx-preview-caption">REFERENCE ONLY · NO RECORDING ATTACHED</span
    >{#if store.overlays && observation}<div class="tx-visual-label">
        <Icon name="scan" size={14} />{observation.label}
      </div>{/if}{#if store.overlays && ocr}<div class="tx-ocr-label">
        OCR fixture: {ocr.text}
      </div>{/if}
  </div>
  <label class="tx-scrubber"
    ><span
      >Preview position <time
        >{timecode(store.playheadMs)} / {timecode(store.bundle.asset.durationMs)}</time
      ></span
    ><input
      aria-label="Preview time"
      type="range"
      min="0"
      max={store.bundle.asset.durationMs}
      step="1000"
      value={store.playheadMs}
      oninput={(e) => store.seek(Number(e.currentTarget.value))}
    /></label
  >
  <div class="tx-playback">
    <button class="button" disabled title="No playable local fixture is attached"
      ><Icon name="play" size={14} />Play</button
    ><select
      aria-label="Playback speed"
      disabled
      title="Available when a playable recording is attached"><option>1.0×</option></select
    ><label><input type="checkbox" bind:checked={store.overlays} />Overlays</label>
  </div>
  <div class="tx-media-file">
    <Icon name="file" size={13} /><span>{store.bundle.asset.name}</span>
  </div>
  <p class="tx-hint">Position follows the selection. No video decoding or playback is simulated.</p>
  <div class="tx-frames" aria-label="Reference frames">
    {#each store.bundle.observations as frame}<button
        aria-label={`Select reference ${frame.label}`}
        class:active={store.selectedId === frame.segmentId}
        onclick={() => {
          store.select(frame.segmentId, frame.timeMs);
          store.open('moment');
        }}
        >{#if frame.thumbnail}<img src={frame.thumbnail} alt="Illustrative reference" />{:else}<Icon
            name="workflow"
            size={25}
          />{/if}<time>{timecode(frame.timeMs)}</time></button
      >{/each}
  </div>
  <div class="tx-media-context">
    <span class="tx-kicker">SOURCE RELATIONSHIP</span>
    <p>{store.selectedId} <Icon name="arrow" size={12} /> {store.bundle.asset.id}</p>
    <button class="tx-link" onclick={() => store.open('moment')}
      >Inspect multimodal moment <Icon name="arrow" size={12} /></button
    >
  </div>
</section>
