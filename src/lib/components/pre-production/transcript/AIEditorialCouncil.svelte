<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { TranscriptStore } from '$lib/transcript/transcript.state.svelte';
  let { store }: { store: TranscriptStore } = $props();
  const icons = ['transcript', 'layers', 'shield', 'scan', 'film'];
</script>

<div class="tx-inspector-intro">
  <h3>AI Editorial Council</h3>
  <p>
    Deterministic recommendations · simulated. Approval records your review; use an approved
    suggestion to create a local draft.
  </p>
</div>
{#each store.bundle.recommendations as r, i}<article class="tx-record tx-recommendation">
    <div class="tx-record-head">
      <span class="tx-role-icon"><Icon name={icons[i]} size={17} /></span>
      <div>
        <h4>{r.role}</h4>
        <span class="tx-muted">{r.segmentId} · source r{r.sourceRevision}</span>
      </div>
      <span class="tx-status" class:tx-success={r.status === 'approved'}>{r.status}</span>
    </div>
    <strong>{r.title}</strong>
    <p>{r.rationale}</p>
    {#each r.sourceIds as id}<button
        class="tx-link"
        onclick={() => {
          store.referenceId = id;
          store.dialog = 'reference';
        }}>Inspect {store.bundle.references.find((ref) => ref.id === id)?.title}</button
      >{/each}
    {#if r.sourceRevision !== store.bundle.document.revision}<p class="tx-warning">
        Source revision changed; this suggestion is stale.
      </p>{/if}
    <div class="tx-actions">
      <button class="tx-link" onclick={() => store.select(r.segmentId)}>View segment</button
      >{#if r.status === 'proposed'}<button
          class="button"
          disabled={r.sourceRevision !== store.bundle.document.revision}
          onclick={() => store.decideRecommendation(r.id, 'approved')}>Approve</button
        ><button class="button" onclick={() => store.decideRecommendation(r.id, 'rejected')}
          >Reject</button
        >{:else if r.status === 'approved'}<button
          class="button"
          disabled={r.sourceRevision !== store.bundle.document.revision}
          onclick={() => store.useRecommendation(r.id)}>Use suggestion</button
        >{/if}
    </div>
  </article>{/each}
