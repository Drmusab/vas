<script lang="ts">
  import { productionSession } from '$lib/integration/session';
  import { PlanningReview } from '$lib/integration/planning.svelte';
  import type { HandoffManifest } from '$lib/types/production';
  let { destination }: { destination: 'schedule' | 'gate' } = $props();
  const review = new PlanningReview(productionSession());
  let open = $state(false),
    id = $state(''),
    reviewer = $state(''),
    error = $state(''),
    message = $state(''),
    pending = $state.raw<HandoffManifest | null>(null);
  let m = $derived(review.contracts.find((m) => m.id === id) ?? review.contracts[0]);
  let issues = $derived(open && m ? review.current(destination, m).problems : []);

  function act(decision: 'Approve' | 'Reject' | 'Cancel') {
    if (!m || !pending) return;
    try {
      const receipt = review.apply(destination, m, pending, reviewer, decision);
      message = receipt.id + ' · ' + receipt.status + ' · ' + (receipt.appliedRevision ?? m.id);
      pending = null;
      error = '';
    } catch (e) {
      error = (e as Error).message;
    }
  }
</script>

<details class="pp-transfer" bind:open>
  <summary
    >{destination === 'schedule'
      ? 'Receive compiled Blueprint package'
      : 'Receive validated Runway baseline'}</summary
  >
  {#if open}{#if m}<label
        >Compiled contract <select
          aria-label="Compiled production contract"
          value={m.id}
          disabled={!!pending}
          onchange={(e) => (id = e.currentTarget.value)}
          >{#each review.contracts as option}<option value={option.id}
              >{option.id} · {option.workPackage.title}</option
            >{/each}</select
        ></label
      >
      {#each issues as issue}<p>{issue}</p>{/each}
      {#if pending}<p>{pending.preview}</p>
        <label>Reviewer <input aria-label="Package reviewer" bind:value={reviewer} /></label>
        <button disabled={!reviewer.trim() || !!issues.length} onclick={() => act('Approve')}
          >Approve local intake</button
        ><button disabled={!reviewer.trim()} onclick={() => act('Reject')}>Reject intake</button
        ><button onclick={() => act('Cancel')}>Cancel intake</button>
      {:else}<button
          disabled={!!issues.length}
          onclick={() => {
            try {
              pending = review.prepare(destination, m!);
              error = '';
              message = '';
            } catch (e) {
              error = (e as Error).message;
            }
          }}>Preview package intake</button
        >{/if}
    {:else}<p>Compile an approved work package in Blueprint to prepare a session handoff.</p>
      <a href="/pre-production/production-plan/blueprint">Open Blueprint</a>{/if}
    {#if error}<p role="alert">{error}</p>{/if}{#if message}<p role="status">{message}</p>{/if}{/if}
</details>

<style>
  .pp-transfer {
    border: 1px solid var(--border, #355160);
    border-radius: 0.5rem;
    margin: 0.6rem 0;
    padding: 0.65rem 0.85rem;
    overflow-wrap: anywhere;
  }
  summary {
    cursor: pointer;
    font-weight: 600;
  }
  label,
  button,
  a {
    display: inline-block;
    margin: 0.4rem 0.25rem 0.2rem 0;
  }
  select,
  input {
    max-width: 100%;
  }
  a {
    text-decoration: underline;
  }
  :focus-visible {
    outline: 2px solid #40dcd8;
    outline-offset: 2px;
  }
</style>
