<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { MediaDetailMode } from '$lib/media-intelligence/models';
  import { formatTimecode, formatTimeRange } from '$lib/media-intelligence/temporal';
  import type { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';

  let { store }: { store: MediaIntelligenceStore } = $props();

  const modes: { id: MediaDetailMode; label: string }[] = [
    { id: 'transcript', label: 'Transcript' },
    { id: 'text-edit', label: 'Text Edit' },
    { id: 'speakers', label: 'Speakers' },
    { id: 'translations', label: 'Translations' },
    { id: 'captions', label: 'Captions' },
    { id: 'summary', label: 'Summary' },
  ];

  let editSegmentId = $state('');
  let editText = $state('');
  let editNote = $state('');

  function startOverlayEdit(segmentId: string, originalText: string) {
    const existing = store.selectedAssetOverlays.find((o) => o.segmentId === segmentId);
    editSegmentId = segmentId;
    editText = existing?.proposedText ?? originalText;
    editNote = existing?.note ?? '';
  }

  function saveOverlay(event: SubmitEvent) {
    event.preventDefault();
    if (!editSegmentId || !editText.trim()) return;
    store.saveTextEditOverlay(editSegmentId, editText, editNote);
    editSegmentId = '';
  }
</script>

{#if store.detailOpen && store.selectedAsset}
  <dialog
    class="mi-dialog"
    use:modal
    aria-labelledby="mi-detail-title"
    onclose={() => (store.detailOpen = false)}
  >
    <header class="mi-dialog-head">
      <div>
        <span class="eyebrow">MEDIA DETAIL · 6 INTERNAL MODES (SOURCE INSPECTION)</span>
        <h2 id="mi-detail-title" class="text-sm font-semibold text-[#e6f2f5]">
          {store.selectedAsset.title} ({store.selectedAsset.id} @ {store.selectedAsset
            .assetRevisionId})
        </h2>
      </div>
      <button
        class="icon-button"
        aria-label="Close Media Detail"
        onclick={() => (store.detailOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="mi-dialog-body">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="mi-tabs" role="tablist" aria-label="Media Detail modes">
          {#each modes as mode (mode.id)}
            <button
              role="tab"
              aria-selected={store.activeDetailMode === mode.id}
              class="mi-mode-btn"
              class:active={store.activeDetailMode === mode.id}
              onclick={() => (store.activeDetailMode = mode.id)}
            >
              {mode.label}
            </button>
          {/each}
        </div>
        <a class="text-button" href="/pre-production/transcript">
          Open Pre-Production Transcript Workspace ↗
        </a>
      </div>

      <p class="mi-meta-line">
        Source inspection and local index-oriented review only. Editorial transcript ownership
        remains in Pre-Production → Transcript.
      </p>

      {#if store.activeDetailMode === 'transcript'}
        {#if store.selectedAssetTranscripts.length === 0}
          <p class="mi-meta-line">
            No indexed transcript segments exist for this asset in local fixtures.
          </p>
        {:else}
          <div class="flex flex-col gap-2">
            {#each store.selectedAssetTranscripts as seg (seg.id)}
              {@const overlay = store.selectedAssetOverlays.find((o) => o.segmentId === seg.id)}
              <div class="mi-context-box">
                <div
                  class="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#83a3b2]"
                >
                  <span>
                    <strong>{seg.speakerLabel}</strong> · {formatTimeRange(seg.startMs, seg.endMs)} ·
                    <code>{seg.revisionId}</code>
                  </span>
                  <button class="text-button" onclick={() => store.seekPlayhead(seg.startMs)}>
                    Seek {formatTimecode(seg.startMs)}
                  </button>
                </div>
                <p class="text-[11px] text-[#dcebf0]" dir={seg.direction}>{seg.text}</p>
                {#if overlay}
                  <div class="rounded border border-[#3e736b] bg-[#102d2d] p-2 text-[10.5px]">
                    <span class="mi-pill teal">Local correction overlay (proposal preview)</span>
                    <p class="mt-1 text-[#d7f5ee]" dir={seg.direction}>{overlay.proposedText}</p>
                  </div>
                {/if}
              </div>
            {/each}
          </div>
        {/if}
      {:else if store.activeDetailMode === 'text-edit'}
        <div class="mi-pill warn">
          Non-destructive correction overlay: original media, canonical Transcript records and
          Studio timelines are never altered.
        </div>
        {#if store.selectedAssetTranscripts.length === 0}
          <p class="mi-meta-line">No transcript segments available to annotate on this asset.</p>
        {:else}
          {#each store.selectedAssetTranscripts as seg (seg.id)}
            {@const overlay = store.selectedAssetOverlays.find((o) => o.segmentId === seg.id)}
            <div class="mi-context-box">
              <div class="flex items-center justify-between gap-2 text-[10px] text-[#84a2b0]">
                <span><code>{seg.id}</code> · {formatTimeRange(seg.startMs, seg.endMs)}</span>
                <button class="button" onclick={() => startOverlayEdit(seg.id, seg.text)}>
                  {overlay ? 'Edit Overlay' : 'Propose Local Correction'}
                </button>
              </div>
              <p class="text-[11px] text-[#a7c2cf]" dir={seg.direction}>Original: {seg.text}</p>
              {#if overlay}
                <p class="text-[11px] text-[#95ebd9]" dir={seg.direction}>
                  Overlay: {overlay.proposedText}
                </p>
              {/if}
            </div>
          {/each}

          {#if editSegmentId}
            <form
              class="flex flex-col gap-2 rounded-md border border-[#3a686e] bg-[#0c1d27] p-3"
              onsubmit={saveOverlay}
            >
              <strong class="text-xs"
                >Local correction proposal for <code>{editSegmentId}</code></strong
              >
              <label class="mi-field">
                Proposed replacement text (local overlay only)
                <textarea rows="3" dir="auto" required bind:value={editText}></textarea>
              </label>
              <label class="mi-field">
                Review rationale
                <input
                  placeholder="Why this caption/index text needs correction"
                  bind:value={editNote}
                />
              </label>
              <div class="flex justify-end gap-2">
                <button type="button" class="button" onclick={() => (editSegmentId = '')}>
                  Cancel
                </button>
                <button type="submit" class="button primary">Save Local Overlay</button>
              </div>
            </form>
          {/if}
        {/if}
      {:else if store.activeDetailMode === 'speakers'}
        <div class="mi-pill info">
          Diarization cluster labels only — real personal identities are never inferred
          automatically.
        </div>
        {#if store.selectedAssetSpeakers.length === 0}
          <p class="mi-meta-line">
            No diarization clusters recorded for this asset in local fixtures.
          </p>
        {:else}
          {#each store.selectedAssetSpeakers as spk (spk.id)}
            <div class="mi-context-box">
              <div class="flex items-center justify-between gap-2">
                <strong>{spk.clusterLabel}</strong>
                <span class="mi-pill">
                  {spk.segmentIds.length} segment(s) · {formatTimecode(spk.speakingTimeMs)}
                </span>
              </div>
              <p class="text-[10.5px] text-[#92aebc]">{spk.note}</p>
              <div class="text-[10px] text-[#7594a3]">Segments: {spk.segmentIds.join(', ')}</div>
            </div>
          {/each}
        {/if}
      {:else if store.activeDetailMode === 'translations'}
        {#if store.selectedAssetTranslations.length === 0}
          <p class="mi-meta-line">
            No aligned translations available for this asset in local fixtures.
          </p>
        {:else}
          {#each store.selectedAssetTranslations as tr (tr.id)}
            <div class="mi-context-box">
              <div
                class="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#83a2b1]"
              >
                <span>
                  {tr.sourceLanguage} → <strong>{tr.targetLanguage}</strong> ·
                  {formatTimeRange(tr.startMs, tr.endMs)}
                </span>
                <span><code>{tr.revisionId}</code></span>
              </div>
              <p class="text-[10.5px] text-[#9ab5c2]" dir="auto">{tr.sourceText}</p>
              <p class="text-[11.5px] text-[#dcf2f4]" dir={tr.direction}>{tr.translatedText}</p>
            </div>
          {/each}
        {/if}
      {:else if store.activeDetailMode === 'captions'}
        <div class="mi-pill info">
          Caption inspection preview only — no caption encoding or media rendering is executed.
        </div>
        {#if store.selectedAssetCaptions.length === 0}
          <p class="mi-meta-line">No caption cues available for this asset in local fixtures.</p>
        {:else}
          {#each store.selectedAssetCaptions as cue (cue.id)}
            <div class="mi-context-box">
              <div
                class="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#85a4b3]"
              >
                <span
                  ><code>{cue.id}</code> · {formatTimeRange(cue.startMs, cue.endMs)} · {cue.language}</span
                >
                <div class="flex flex-wrap gap-1">
                  {#each cue.validationFlags as flag (flag)}
                    <span class="mi-pill warn">{flag}</span>
                  {/each}
                </div>
              </div>
              <p class="text-[11px] text-[#e1eff3]" dir="auto">{cue.text}</p>
            </div>
          {/each}
        {/if}
      {:else if store.activeDetailMode === 'summary'}
        {#if store.selectedAssetSummary}
          <div class="mi-pill warn">Demo Content — Derived from Deterministic Local Fixtures</div>
          <h3 class="text-xs font-semibold text-[#e3eff2]">
            {store.selectedAssetSummary.headline}
          </h3>
          <ul class="m-0 list-disc space-y-1.5 pl-5 text-[11px] text-[#bdd3dc]">
            {#each store.selectedAssetSummary.bullets as bullet (bullet)}
              <li>{bullet}</li>
            {/each}
          </ul>
          <div class="flex flex-wrap gap-1.5">
            {#each store.selectedAssetSummary.sourceTimeRanges as range (range.label)}
              <button class="mi-pill teal" onclick={() => store.seekPlayhead(range.startMs)}>
                {range.label}: {formatTimeRange(range.startMs, range.endMs)}
              </button>
            {/each}
          </div>
          <p class="mi-meta-line">{store.selectedAssetSummary.disclaimer}</p>
        {:else}
          <p class="mi-meta-line">No demo summary fixture authored for this asset.</p>
        {/if}
      {/if}
    </div>
  </dialog>
{/if}
