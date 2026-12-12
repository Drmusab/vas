<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { highlightParts, timecode } from '$lib/transcript/domain';
  import type { TranscriptSegment } from '$lib/transcript/models';
  import type { TranscriptStore } from '$lib/transcript/transcript.state.svelte';
  import ContextualActionBar from './ContextualActionBar.svelte';
  let { store, segment }: { store: TranscriptStore; segment: TranscriptSegment } = $props();
  let words = $derived(store.bundle.words.filter((w) => w.segmentId === segment.id));
  let selected = $derived(store.selectedId === segment.id);
  let translated = $derived(store.language !== 'original' && store.language !== segment.language);
  let translation = $derived(
    store.bundle.translations.find(
      (t) => t.segmentId === segment.id && t.language === store.language,
    ),
  );
  let matchingIds = $derived(
    new Set(store.hits.filter((h) => h.segmentId === segment.id).flatMap((h) => h.wordIds)),
  );
  let confidence = $derived(
    words.length
      ? Math.round((words.reduce((n, w) => n + w.asrConfidence, 0) / words.length) * 100)
      : null,
  );
</script>

<article class="tx-segment" class:selected data-segment-id={segment.id}>
  <div class="tx-segment-meta">
    <button
      class="tx-select-segment"
      aria-label={`Select segment ${segment.id}`}
      aria-pressed={selected}
      onclick={() => store.select(segment.id)}
      ><span class="tx-selection-dot"
        >{#if selected}<Icon name="check" size={12} />{/if}</span
      >{#if store.timestamps}<time>{timecode(segment.startMs)} – {timecode(segment.endMs)}</time
        >{:else}Segment {store.bundle.segments.indexOf(segment) + 1}{/if}</button
    ><span class="tx-speaker"
      ><Icon name="users" size={11} />{store.bundle.speakers.find((s) => s.id === segment.speakerId)
        ?.name}</span
    ><span
      class:tx-caution={confidence !== null && confidence < 70}
      class="tx-confidence"
      title="Simulated speech-recognition confidence; not factual verification"
      >ASR {confidence}% <small>demo</small></span
    >
  </div>
  <div
    class="tx-segment-text"
    dir={store.language === 'ar' || (store.language === 'original' && segment.language === 'ar')
      ? 'rtl'
      : 'auto'}
    lang={store.language === 'original'
      ? segment.language === 'ar'
        ? 'ar'
        : 'en'
      : store.language}
  >
    {#if store.wordMode && !translated && segment.correctedText === null}
      {#each words as w}<button
          class="tx-word"
          class:chosen={selected && store.wordIds.includes(w.id)}
          class:match={matchingIds.has(w.id)}
          aria-label={`Select word ${w.text} in ${segment.id}`}
          aria-pressed={selected && store.wordIds.includes(w.id)}
          onclick={(e) => store.chooseWord(segment.id, w.id, e.shiftKey)}>{w.text}</button
        >{' '}{/each}
    {:else}<button
        class="tx-text-select"
        aria-label={`Read and select ${segment.id}`}
        onclick={() => store.select(segment.id)}
        >{#each highlightParts(store.text(segment.id), store.query) as part}{#if part.match}<mark
              >{part.text}</mark
            >{:else}{part.text}{/if}{/each}</button
      >{/if}
  </div>
  <div class="tx-segment-foot">
    <span class:tx-success={segment.reviewStatus === 'reviewed'}
      >{segment.reviewStatus === 'reviewed' ? '✓ Reviewed' : 'Review pending'}</span
    >{#if segment.correctedText !== null}<span class="tx-badge">Corrected · segment timing</span
      >{/if}{#if translated}<span class:tx-caution={translation?.needsReview}
        >{translation?.needsReview ? 'Translation needs review' : 'Mock translation'}</span
      >{/if}{#each segment.flags as flag}<span class="tx-caution">{flag.replaceAll('-', ' ')}</span
      >{/each}{#if store.bundle.moments.some((m) => m.segmentId === segment.id)}<span
        class="tx-success">◆ Key moment</span
      >{/if}
  </div>
  {#if selected}<ContextualActionBar {store} />{/if}
</article>
