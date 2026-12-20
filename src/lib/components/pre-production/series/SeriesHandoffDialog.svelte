<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { handoffIssues } from '$lib/series/domain';
  import type { SeriesProductionHandoff } from '$lib/series/models';
  import type { SeriesStore } from '$lib/series/series.state.svelte';
  let {
    store,
    handoff,
    onclose,
  }: { store: SeriesStore; handoff: SeriesProductionHandoff; onclose: () => void } = $props();
  let dialog: HTMLDialogElement;
  let previousFocus: HTMLElement | null = null;
  let issues = $derived(handoffIssues(store.data, handoff, store.research));
  function closeModal() {
    onclose();
    previousFocus?.focus({ preventScroll: true });
  }
  onMount(() => {
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
  });
  onDestroy(() => {
    if (dialog?.open) dialog.close();
  });
  function download() {
    const u = URL.createObjectURL(
      new Blob([JSON.stringify(handoff, null, 2)], { type: 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = u;
    a.download = 'vas-series-handoff-preview.json';
    a.click();
    URL.revokeObjectURL(u);
  }
</script>

<dialog
  bind:this={dialog}
  class="ss-dialog"
  oncancel={(e) => {
    e.preventDefault();
    closeModal();
  }}
  aria-labelledby="series-handoff-title"
>
  <header>
    <span class="eyebrow">PRODUCTION HANDOFF · LOCAL PREVIEW</span><button
      class="icon-button"
      aria-label="Close Series handoff"
      onclick={closeModal}><Icon name="x" size={18} /></button
    >
  </header>
  <h2 id="series-handoff-title">Episode → {handoff.destination}</h2>
  <span class="ss-status {handoff.status}">{handoff.status}</span>
  <p>{handoff.requestedAction}</p>
  <h3>Objective &amp; viewer promise</h3>
  <p dir="auto">{handoff.objective}</p>
  <p dir="auto">{handoff.viewerPromise}</p>
  {#if handoff.viewerSuccessCriterion}
    <h3>Viewer success criterion</h3>
    <p dir="auto">{handoff.viewerSuccessCriterion}</p>
  {/if}
  <h3>Outline</h3>
  <ol>
    {#each handoff.outline as item, index (index)}<li dir="auto">{item}</li>{/each}
  </ol>
  <h3>Preserved context &amp; provenance</h3>
  <p>
    Episode r{handoff.episodeRevision} · {handoff.canonRevisions.length} approved canon revisions · {handoff
      .researchReferenceIds.length} research references · {handoff.narrativeBeats.length} required beats
    ({handoff.beatProvenance
      ? `${handoff.beatProvenance.length} signed`
      : 'legacy packet · missing beat provenance'})
  </p>
  <ul>
    {#each handoff.researchReferenceIds as value (value)}<li>
        <button
          class="text-button"
          onclick={() => {
            onclose();
            store.inspectReference(value);
          }}>{value}</button
        >
      </li>{/each}{#each handoff.openIssues as item, index (index)}<li>{item}</li>{/each}
  </ul>
  {#if issues.length}<div class="ss-flag">
      <strong>Approval requirements</strong>
      <ul>
        {#each issues as item, index (index)}<li>{item}</li>{/each}
      </ul>
    </div>{/if}
  <details>
    <summary>Inspect normalized payload</summary>
    <pre class="ss-json">{JSON.stringify(handoff, null, 2)}</pre>
  </details>
  <p class="ss-flag">
    Applied to downstream production: no. This preview preserves editorial and evidence context
    without changing a Script artifact.
  </p>
  <footer>
    <button class="button" onclick={download}>Download JSON preview</button><button
      class="button"
      disabled={handoff.status !== 'pending'}
      onclick={() => store.reviewHandoff(handoff.id, 'rejected')}>Reject handoff</button
    ><button
      class="button primary"
      disabled={issues.length > 0 || handoff.status !== 'pending'}
      onclick={() => store.reviewHandoff(handoff.id, 'approved')}>Approve local handoff</button
    >
  </footer>
</dialog>
