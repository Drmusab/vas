<script lang="ts">
  import { Fingerprint, History } from 'lucide-svelte';
  import { open, message, stamp, deny } from '$lib/channels/operations/domain';
  import { requestReview, reconcile } from '$lib/channels/operations/actions';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import { evaluateRetryEligibility } from '$lib/channels/engine';
  import type { Props } from '$lib/channels/operations/selectors';
  let { q, s, x, a }: Props = $props();
  const store = channelsWorkspace();
  let fb = $derived(
    store.workspacePublications.find(
      (p) => p.id === 'PUB-ST022-FB-UNKNOWN' && p.publicationOutcome === 'outcome-unknown',
    ),
  );
  let batch = $derived(store.partialReleaseOutcome);
</script>

<section class="op-card">
  <div class="op-row">
    <h2><Fingerprint />Reconciliation inspector</h2>
    <span class="op-chip">{x.id} · {a.outcome.outcome}</span><button
      class="right"
      onclick={() => open(s, 'Recovery')}>Return to recovery</button
    >
  </div>
  <p>{a.outcome.reason}</p>
  {#if x.op}
    {@const op = x.op}
    <div class="op-metrics">
      <div>Intent<b>{op.publicationIntentRef}</b></div>
      <div>Release pin<b>{op.releasePackageRevisionRef || 'Unknown'}</b></div>
      <div>Destination<b>{op.destinationChannelRef}</b></div>
      <div>Operation<b>{op.operationRef}</b></div>
      <div>Original attempt<b>{op.attempt} · {stamp(op.submitted)}</b></div>
    </div>
    <p>Contract · {op.contract ?? 'No duplicate protection established'}. {a.retry.reason}</p>
    <div class="op-row">
      <button
        class="primary"
        disabled={x.phase === 'Closed' || !!x.running}
        onclick={() => message(s, reconcile(q, x))}>Look up simulated receipt</button
      >
      <button
        disabled={x.phase === 'Closed' || !!x.running}
        onclick={() => message(s, reconcile(q, x, true))}>Simulate conflicting evidence</button
      >
      <button onclick={() => message(s, requestReview(q, x))}>Request manual evidence</button>
      <button onclick={() => message(s, a.retry)}>Check retry eligibility</button>
    </div>
    <div class="op-scroll">
      <table>
        <thead
          ><tr
            ><th>Observation</th><th>Attempt</th><th>Observed</th><th>Object</th><th>Receipt</th><th
              >Result</th
            ></tr
          ></thead
        ><tbody>
          {#each x.lookups as l}<tr
              ><td>{l.id}</td><td>{l.attempt}</td><td>{stamp(l.observed)}</td><td
                >{l.object ?? '—'}</td
              ><td>{l.receipt ?? 'Missing'}</td><td>{l.kind}</td></tr
            >
          {:else}<tr><td colspan="6">No owner observations yet. Hold delivery.</td></tr
            >{/each}</tbody
        >
      </table>
    </div>
  {:else}<p>Select an incident with an attempted publication to inspect receipts.</p>{/if}
</section>
<section class="op-card">
  <h2><History />Three-Way Native vs. VAS Drift Comparison</h2>
  <small>Workspace publishing records · Separate from recovery simulation</small>
  {#if batch}<p>
      {batch.distributionPlanId} · {batch.campaignOverallVerdict} · {batch.verifiedDestinations} verified
      · {batch.blockedDestinations} blocked · {batch.unknownOutcomes} unknown · {batch.manualHandoffs}
      manual
    </p>{/if}
  {#if fb}{@const pub = fb}
    <div class="op-row">
      <b>Facebook · {fb.id}</b><button
        onclick={() =>
          message(
            s,
            deny(
              'BLIND',
              evaluateRetryEligibility({ publication: pub, reconciliationProposal: undefined })
                .summary,
            ),
          )}>Attempt Blind Retry (Must Block)</button
      >
    </div>{/if}
  {#each store.workspaceRemoteDrifts as r}
    <p>{r.publicationRecordRef} · {r.driftFields.join(', ')} · {r.resolutionProposal}</p>
    <div class="op-metrics">
      {#each [r.originallyApproved, r.lastKnownRemote, r.currentObservedRemote] as snap, i}<div>
          <b>{['Approved', 'Last remote', 'Observed'][i]}</b>{snap.title}<small
            >{snap.visibility} · {snap.thumbnailRef} · {snap.availabilityState} · {snap.capturedAt}</small
          >
        </div>{/each}
    </div>
  {:else}<p>No remote comparisons in scope.</p>{/each}
</section>
