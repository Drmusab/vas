<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { highlightParts, timecode } from '$lib/transcript/domain';
  import type { SearchKind } from '$lib/transcript/models';
  import type { TranscriptStore } from '$lib/transcript/transcript.state.svelte';
  let { store }: { store: TranscriptStore } = $props();
  const kinds: [SearchKind, string, string][] = [
    ['speech', 'Speech', 'transcript'],
    ['ocr', 'OCR', 'scan'],
    ['concept', 'Concepts', 'network'],
    ['speakers', 'Speakers', 'users'],
    ['claim', 'Claims', 'shield'],
    ['key_moment', 'Key Moments', 'bookmark'],
    ['visual_event', 'Visual Events', 'image'],
    ['all', 'All', 'search'],
  ];
</script>

<section class="panel tx-search" aria-label="Unified transcript search">
  <div class="tx-toolbar">
    <label class="tx-search-field"
      ><Icon name="search" size={17} /><input
        id="transcript-search"
        aria-label="Search transcript and observations"
        placeholder="Search speech, concepts, claims, and visual observations…"
        bind:value={store.query}
        oninput={() => (store.searchOpen = true)}
      /><kbd>/</kbd></label
    ><button
      class="button"
      aria-expanded={store.searchOpen}
      onclick={() => (store.searchOpen = !store.searchOpen)}
      >{store.hits.length} results <Icon name="down" size={13} /></button
    >
  </div>
  <div class="tx-tabs" aria-label="Search categories">
    {#each kinds as [kind, label, icon]}<button
        class:active={store.kind === kind}
        aria-pressed={store.kind === kind}
        onclick={() => {
          store.kind = kind;
          store.searchOpen = kind !== 'speech';
          store.conceptId = '';
        }}
        ><Icon name={icon} size={14} />{label}<span
          >{store.kind === kind ? store.hits.length : ''}</span
        ></button
      >{/each}
  </div>
  <div class="tx-filterbar">
    <label
      >Speaker<select aria-label="Speaker filter" bind:value={store.speakerId}
        ><option value="all">All speakers</option>{#each store.bundle.speakers as s}<option
            value={s.id}>{s.name}</option
          >{/each}</select
      ></label
    ><label
      >From (sec)<input
        aria-label="Search from seconds"
        type="number"
        min="0"
        max={store.bundle.asset.durationMs / 1000}
        bind:value={store.fromSeconds}
      /></label
    ><label
      >To (sec)<input
        aria-label="Search to seconds"
        type="number"
        min="0"
        max={store.bundle.asset.durationMs / 1000}
        bind:value={store.toSeconds}
      /></label
    ><button class="tx-link" onclick={() => store.clearFilters()}>Clear filters</button
    >{#if store.conceptId}<span class="tx-badge">Concept filter active</span>{/if}
  </div>
  {#if !store.timeFilterValid}<p class="tx-warning" role="alert">
      Enter a valid time range within the media duration, with start before end.
    </p>{/if}
  {#if store.searchOpen}<div class="tx-results" aria-label="Search results">
      {#each store.hits as hit (hit.id)}<button
          class="tx-result"
          class:selected={hit.segmentId === store.selectedId}
          onclick={() => store.selectHit(hit)}
          ><span class="tx-result-type"
            >{hit.kind.replaceAll('_', ' ')}<time>{timecode(hit.startMs)}</time></span
          ><span dir="auto"
            >{#each highlightParts(hit.text, store.query) as part}{#if part.match}<mark
                  >{part.text}</mark
                >{:else}{part.text}{/if}{/each}</span
          ><small
            >{hit.alignment === 'words'
              ? 'Fixture word timing'
              : hit.alignment === 'segment'
                ? 'Segment timing'
                : 'Observation timing'}</small
          ></button
        >{:else}<div class="tx-empty">
          <Icon name="search" size={24} />
          <h3>No matching results</h3>
          <p>Try another term, speaker, or time range.</p>
          <button class="button" onclick={() => store.clearFilters()}>Reset search</button>
        </div>{/each}
    </div>{/if}
</section>
