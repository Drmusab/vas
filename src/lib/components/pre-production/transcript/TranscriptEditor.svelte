<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import TranscriptSegmentRow from './TranscriptSegmentRow.svelte';
  import type { TranscriptStore } from '$lib/transcript/transcript.state.svelte';
  let { store }: { store: TranscriptStore } = $props();
  function move(event: KeyboardEvent) {
    if (
      (event.target as HTMLElement).tagName === 'INPUT' ||
      !event.altKey ||
      !['ArrowDown', 'ArrowUp'].includes(event.key)
    )
      return;
    event.preventDefault();
    const rows = store.visibleSegments,
      i = rows.findIndex((s) => s.id === store.selectedId),
      next = rows[Math.max(0, Math.min(rows.length - 1, i + (event.key === 'ArrowDown' ? 1 : -1)))];
    if (next) {
      store.select(next.id);
      document
        .querySelector(`[data-segment-id="${next.id}"]`)
        ?.scrollIntoView({ block: 'nearest' });
    }
  }
</script>

<svelte:window onkeydown={move} />
<section class="panel tx-editor" aria-label="Transcript editor">
  <div class="tx-panel-heading">
    <h2>
      <Icon name="transcript" size={17} />Transcript
      <span>{store.visibleSegments.length} / {store.bundle.segments.length}</span>
    </h2>
    <button class="tx-link" onclick={() => store.open('details')}>Segment details</button>
  </div>
  <div class="tx-editor-options">
    <label><input type="checkbox" bind:checked={store.timestamps} />Timestamps</label><label
      ><input type="checkbox" bind:checked={store.wordMode} />Word selection</label
    ><label><input type="checkbox" bind:checked={store.compact} />Compact</label>
  </div>
  {#if store.wordMode}<p class="tx-hint">
      Click a word, then Shift-click the last word. Corrected and translated text use source-segment
      timing.
    </p>{/if}
  <div class="tx-segments" class:compact={store.compact}>
    {#each store.visibleSegments as segment (segment.id)}<TranscriptSegmentRow
        {store}
        {segment}
      />{:else}<div class="tx-empty">
        <Icon name="filter" size={25} />
        <h3>No segments in this view</h3>
        <p>Clear filters to return to the full transcript.</p>
        <button class="button" onclick={() => store.clearFilters()}>Show all segments</button>
      </div>{/each}
  </div>
  {#if store.visibleSegments.length && !store.visibleSegments.some((s) => s.id === store.selectedId)}<p
      class="tx-hint"
    >
      Select a visible segment to show contextual actions.
    </p>{/if}
  <footer class="tx-editor-footer">
    <span>Alt ↑ / ↓ to move between segments</span><span>Original media preserved</span>
  </footer>
</section>
