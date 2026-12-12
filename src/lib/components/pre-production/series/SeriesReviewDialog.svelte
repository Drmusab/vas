<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { entityFor } from '$lib/series/domain';
  import type { ChangeProposal } from '$lib/series/models';
  import type { SeriesStore } from '$lib/series/series.state.svelte';
  let {
    store,
    proposal,
    onclose,
  }: { store: SeriesStore; proposal: ChangeProposal; onclose: () => void } = $props();
  let dialog: HTMLDialogElement;
  let error = $state('');
  function review(decision: 'approved' | 'rejected') {
    error = store.reviewProposal(proposal.id, decision) ? '' : store.notice;
  }
  function apply() {
    error = store.applyProposal(proposal.id) ? '' : store.notice;
  }
  let current = $derived(entityFor(store.data, proposal.targetKind, proposal.targetId));
  let stale = $derived(!current || current.revision !== proposal.baseRevision);
  onMount(() => dialog.showModal());
</script>

<dialog bind:this={dialog} class="ss-dialog" {onclose} aria-labelledby="series-proposal-title">
  <header>
    <span class="eyebrow">REVIEWED EDITORIAL CHANGE · LOCAL</span><button
      class="icon-button"
      aria-label="Close Series proposal"
      onclick={onclose}><Icon name="x" size={18} /></button
    >
  </header>
  <h2 id="series-proposal-title">{proposal.summary}</h2>
  <p>{proposal.rationale}</p>
  <span class="ss-status {proposal.status}">{proposal.status}</span>
  <p>
    <strong>{proposal.targetKind}</strong> · {proposal.targetId}<br /><small
      >Proposed against revision {proposal.baseRevision} · actor {proposal.actor}</small
    >
  </p>
  {#if stale && proposal.status !== 'applied'}<p class="ss-flag">
      The target changed after this proposal. Create a new proposal against its current revision.
    </p>{/if}
  <h3>Review the exact changes</h3>
  <div class="ss-table-scroll">
    <table class="ss-table">
      <thead><tr><th>Field</th><th>Current value</th><th>Proposed value</th></tr></thead><tbody
        >{#each Object.entries(proposal.changes) as [key, value] (key)}<tr
            ><th>{key}</th><td
              ><pre class="ss-json">{JSON.stringify(
                  current ? Reflect.get(current, key) : null,
                  null,
                  2,
                )}</pre></td
            ><td><pre class="ss-json">{JSON.stringify(value, null, 2)}</pre></td></tr
          >{/each}</tbody
      >
    </table>
  </div>
  <h3>Change impact</h3>
  <p>
    {proposal.impact.episodeIds.length} episodes · {proposal.impact.threadIds.length} threads · {proposal
      .impact.canonEntryIds.length} canon entries · {proposal.impact.researchReferenceIds.length} research
    references
  </p>
  <ul>
    {#each proposal.impact.episodeIds as value (value)}<li>
        {store.data.episodes.find((x) => x.id === value)?.title ??
          value}{proposal.impact.lockedEpisodeIds.includes(value)
          ? ' · locked content requires review'
          : ''}
      </li>{/each}{#each proposal.impact.actions as action, index (index)}<li>{action}</li>{/each}
  </ul>
  <p class="ss-flag">
    Approval and application are separate actions. Application records a new revision and review
    flags; downstream scripts are not rewritten.
  </p>
  <footer>
    <button
      class="button"
      disabled={proposal.status !== 'pending'}
      onclick={() => review('rejected')}>Reject proposal</button
    ><button
      class="button"
      disabled={proposal.status !== 'pending' || stale}
      onclick={() => review('approved')}>Approve proposal</button
    ><button
      class="button primary"
      disabled={proposal.status !== 'approved' || stale}
      onclick={apply}>Apply approved change</button
    >
  </footer>
  {#if error}<p role="alert" class="ss-flag">{error}</p>{/if}
</dialog>
