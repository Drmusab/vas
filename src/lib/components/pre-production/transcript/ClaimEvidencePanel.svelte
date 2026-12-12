<script lang="ts">
  import type { TranscriptStore } from '$lib/transcript/transcript.state.svelte';
  let { store }: { store: TranscriptStore } = $props();
  let allClaims = $state(false);
  let claims = $derived(
    store.bundle.claims.filter((c) => allClaims || c.segmentId === store.selectedId),
  );
</script>

<div class="tx-inspector-intro">
  <h3>Claim & Evidence</h3>
  <p>Mock Research references. Evidence status is separate from speech and concept confidence.</p>
  <label><input type="checkbox" bind:checked={allClaims} />Show all project claims</label>
</div>
{#each claims as claim}<article class="tx-record">
    <div class="tx-record-head">
      <span class="tx-badge">Fixture: {claim.status}</span><small>{claim.id}</small>
    </div>
    <h4>{claim.text}</h4>
    <p>{claim.rationale}</p>
    {#if claim.needsReview}<p class="tx-warning">
        Source wording changed after r{claim.sourceRevision}. Recheck this link.
      </p>{/if}
    <div class="tx-reference-list">
      {#each claim.sourceIds as id}<button
          class="tx-reference"
          onclick={() => {
            store.referenceId = id;
            store.dialog = 'reference';
          }}
          ><strong>{store.bundle.references.find((r) => r.id === id)?.title}</strong><span
            >Inspect mock reference →</span
          ></button
        >{/each}
    </div>
    <button
      class="button"
      onclick={() => {
        store.select(claim.segmentId);
        store.requestReview(claim.id);
      }}>Create review request</button
    >
  </article>{:else}<div class="tx-empty">
    <h3>No claim linked to this segment</h3>
    <p>Create a local review request to capture the question for a future Research handoff.</p>
    <button class="button" onclick={() => store.requestReview()}>Create review request</button>
  </div>{/each}
<h4 class="tx-section-title">Research handoff previews ({store.bundle.reviewRequests.length})</h4>
{#each store.bundle.reviewRequests as request}<div class="tx-record">
    <strong>{request.claimId ?? 'Unlinked source question'}</strong>
    <p>{request.reason}</p>
    <small>{request.segmentId} · r{request.sourceRevision} · local preview, not sent</small>
  </div>{:else}<p class="tx-hint">No review requests yet.</p>{/each}
