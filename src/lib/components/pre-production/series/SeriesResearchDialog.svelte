<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import type { ResearchReference } from '$lib/series/models';
  import type { SeriesStore } from '$lib/series/series.state.svelte';
  let {
    store,
    reference,
    onclose,
  }: { store: SeriesStore; reference: ResearchReference; onclose: () => void } = $props();
  let dialog: HTMLDialogElement;
  let previousFocus: HTMLElement | null = null;
  let inspected = $derived.by(() => {
    void store.research;
    return store.researchAdapter.inspect($state.snapshot(reference));
  });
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
</script>

<dialog
  bind:this={dialog}
  class="ss-dialog"
  oncancel={(e) => {
    e.preventDefault();
    closeModal();
  }}
  aria-labelledby="series-research-title"
>
  <header>
    <span class="eyebrow">RESEARCH LAB · READ-ONLY REFERENCE</span><button
      class="icon-button"
      aria-label="Close research reference"
      onclick={closeModal}><Icon name="x" size={18} /></button
    >
  </header>
  <h2 id="series-research-title">{inspected.source?.title ?? 'Missing research source'}</h2>
  <p>{inspected.citation}</p>
  <span class="ss-status {inspected.stale ? 'warning' : 'draft'}"
    >{inspected.stale ? 'Stale reference' : 'Version inspected'} · {reference.reviewState}</span
  >
  <p>
    Source {reference.sourceId}<br />Snapshot {reference.sourceSnapshotId} · captured version {inspected
      .snapshot?.version ?? 'missing'}<br />Last editorial reference review: {reference.reviewedAt ??
      'Not reviewed'}
  </p>
  <h3>Captured source basis</h3>
  <p>{inspected.snapshot?.content ?? 'Snapshot unavailable'}</p>
  {#if inspected.claim}<h3>Claim · {inspected.claim.status}</h3>
    <p>{inspected.claim.text}</p>
    <p>
      Captured revision {reference.claimRevision ?? 'unknown'} · current revision {inspected.claim
        .revision}
    </p>{/if}{#if inspected.evidence}<h3>Evidence · {inspected.evidence.quality}</h3>
    <p>{inspected.evidence.summary}</p>
    <p>Editorial review: {inspected.evidence.reviewStatus}</p>{/if}{#if inspected.finding}<h3>
      Finding · {inspected.finding.reviewStatus}
    </h3>
    <p>{inspected.finding.summary}</p>{/if}{#if inspected.issues.length}<div class="ss-flag">
      <ul>
        {#each inspected.issues as issue, index (index)}<li>{issue}</li>{/each}
      </ul>
    </div>{/if}
  <p>
    Series Studio stores identities and version references. Authoritative source, claim and evidence
    records remain in Research Lab.
  </p>
  <footer>
    <button
      class="button"
      disabled={reference.reviewState === 'reviewed' ||
        inspected.issues.some((i) => i !== 'Series reference review remains pending.')}
      onclick={() => store.reviewReference(reference.id)}>Record reference review</button
    >
    <button class="button" onclick={() => store.refreshResearch()}
      >Refresh Research references</button
    ><a class="button primary" href="/pre-production/research/sources-evidence"
      >Open Research Lab<Icon name="external" size={13} /></a
    >
  </footer>
</dialog>
