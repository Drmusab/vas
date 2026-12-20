<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { modes, ref, report, type Context } from '$lib/strategy/domain';
  import { latestProposals } from '$lib/strategy/allocation-rules';
  import { reviewCommitment, validateCommitmentProposal } from '$lib/strategy/allocation-workflow';
  import CommitmentDetails from './CommitmentDetails.svelte';
  let { q }: { q: Context } = $props();
  let s = $derived(q.s),
    pending = $derived(latestProposals(s).filter((p) => p.status === 'Submitted')),
    current = $derived(pending.find((p) => ref(p) === s.allocation.selectedProposal) ?? pending[0]),
    reason = $state('');
</script>

{#if pending.length}
  <Panel title="Growth commitment review" prefix="st" icon="clipboard">
    {#snippet actions()}<select
        aria-label="Submitted proposals"
        value={ref(current)}
        onchange={(e) => {
          s.allocation.selectedProposal = e.currentTarget.value;
          reason = '';
        }}
        >{#each pending as p}<option value={ref(p)}>{ref(p)} · {p.opportunity}</option
          >{/each}</select
      >{/snippet}
    <CommitmentDetails {q} p={current} />
    <p>
      Approval records the plan baseline and authorizes only the selected slice for planning. Other
      requests still need review. Execution stays with the receiving module.
    </p>
    <label>Decision rationale<input aria-label="Decision rationale" bind:value={reason} /></label>
    <div class="st-row">
      {#each ['Approved', 'Returned', 'Deferred', 'Rejected'] as const as status, i}
        <button
          class:st-primary={!i}
          disabled={!reason.trim() ||
            (!i &&
              (!validateCommitmentProposal(q, current).ok ||
                (current.requested === 'Defer' && !current.release)))}
          onclick={() => {
            if (report(s, reviewCommitment(q, current, status, reason)).ok) {
              reason = '';
              s.mode = modes[1];
              s.allocation.view = 'Allocation';
            }
          }}
          >{['Approve commitment', 'Return for revision', 'Record deferral', 'Reject proposal'][
            i
          ]}</button
        >
      {/each}
    </div>
  </Panel>
{/if}
