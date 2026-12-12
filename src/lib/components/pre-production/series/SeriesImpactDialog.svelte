<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import type { ChangeImpact } from '$lib/series/models';
  import type { SeriesStore } from '$lib/series/series.state.svelte';
  let {
    store,
    impact,
    onclose,
  }: { store: SeriesStore; impact: ChangeImpact; onclose: () => void } = $props();
  let dialog: HTMLDialogElement;
  onMount(() => dialog.showModal());
</script>

<dialog bind:this={dialog} class="ss-dialog" {onclose} aria-labelledby="impact-title">
  <header>
    <span class="eyebrow">EXPLAINABLE CHANGE IMPACT</span><button
      class="icon-button"
      aria-label="Close change impact"
      onclick={onclose}><Icon name="x" size={17} /></button
    >
  </header>
  <h2 id="impact-title">Review affected content</h2>
  <p>
    Starting at {impact.targetKind}: {impact.targetId}. This preview follows explicit episode
    relationships and linked threads.
  </p>
  <h3>Affected episodes</h3>
  <ul>
    {#each impact.episodeIds as id (id)}<li>
        {store.data.episodes.find((e) => e.id === id)?.title ??
          id}{#if impact.lockedEpisodeIds.includes(id)}
          <span class="ss-status warning">Locked · preserve content</span>{/if}
      </li>{/each}
  </ul>
  <h3>Narrative threads</h3>
  <ul>
    {#each impact.threadIds as id (id)}<li>
        {store.data.threads.find((t) => t.id === id)?.title ?? id}
      </li>{/each}
  </ul>
  <p>
    {impact.canonEntryIds.length} linked canon entries · {impact.researchReferenceIds.length} research
    references.
  </p>
  <div class="ss-flag">
    {#each impact.actions as action (action)}<p>{action}</p>{/each}
  </div>
  <footer><button class="button" onclick={onclose}>Close impact preview</button></footer>
</dialog>
