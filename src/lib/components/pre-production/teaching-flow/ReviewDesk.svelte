<script lang="ts">
  import ReviewControls from './ReviewControls.svelte';
  import type { FlowData, Review } from '$lib/teaching-flow/models';
  import { proposalFresh, handoffStale } from '$lib/teaching-flow/domain';
  let {
    data,
    mode,
    ondecide,
    onrevalidate,
    onapply,
    onhandoff,
    ondestination,
  }: {
    data: FlowData;
    mode: string;
    ondecide: (id: string, to: Review, reason: string) => void;
    onrevalidate: (id: string) => void;
    onapply: (id: string) => void;
    onhandoff: (id: string) => void;
    ondestination: (id: string, dest: string) => void;
  } = $props();
  let filter = $state('All');
</script>

{#if mode === 'proposals'}
  <label
    >Proposal status<select bind:value={filter}
      ><option>All</option><option>Draft</option><option>Needs Review</option><option
        >Approved</option
      ><option>Rejected</option></select
    ></label
  >
  {#each data.proposals.filter((p) => filter === 'All' || p.status === filter) as p (p.id)}
    <article class="tf-review-card" data-proposal={p.id}>
      <div class="tf-row">
        <h3>{p.title}</h3>
        <small>{p.id} · {p.origin}</small>
      </div>
      <p>{p.request}</p>
      <p class="tf-muted">{p.rationale}</p>
      <small
        >Units: {p.unitIds.join(', ')} · flow r{p.baseRevision} · {proposalFresh(data, p)
          ? 'Current'
          : 'Needs revalidation'}</small
      >
      <details>
        <summary>Proposed local change & anchors</summary>
        <pre>{JSON.stringify(p.action, null, 2)}</pre>
        <p>
          {Object.entries(p.refs)
            .map(([id, v]) => id + ' r' + v)
            .join(' · ')}
        </p>
      </details>
      <label
        >Destination<select
          value={p.destination}
          disabled={p.status === 'Approved' || p.status === 'Rejected'}
          onchange={(e) => ondestination(p.id, e.currentTarget.value)}
          >{#each ['Script', 'Storyboard', 'Studio', 'Story Diagnostics'] as dest}<option
              >{dest}</option
            >{/each}</select
        ></label
      >
      <ReviewControls
        {data}
        record={p}
        kind="proposal"
        ondecide={(to, reason) => ondecide(p.id, to, reason)}
        onrevalidate={() => onrevalidate(p.id)}
      />
      <div class="tf-actions">
        <button
          disabled={p.status !== 'Approved' || !proposalFresh(data, p) || !!p.appliedRevision}
          onclick={() => onapply(p.id)}
          >{p.appliedRevision ? 'Applied locally' : 'Apply approved change locally'}</button
        ><button
          disabled={p.status !== 'Approved' || !proposalFresh(data, p)}
          onclick={() => onhandoff(p.id)}>Prepare handoff preview</button
        >
      </div>
    </article>
  {:else}<p>No proposals in this status.</p>{/each}
{:else if mode === 'handoffs'}
  {#each data.handoffs as h}<article class="tf-review-card">
      <div class="tf-row">
        <h3>{h.destination} · {h.id}</h3>
        <span class:tf-warning={handoffStale(data, h)}
          >{handoffStale(data, h) ? 'Historical — needs revalidation' : 'Current snapshot'}</span
        >
      </div>
      <strong class="tf-note">{h.status}</strong>
      <p>{h.request}</p>
      <p>{h.rationale}</p>
      <p>Flow r{h.flowRevision} · proposal r{h.proposalRevision} · {h.units.length} units</p>
      <details>
        <summary>Typed payload, dependencies & source versions</summary>
        <pre>{JSON.stringify(h, null, 2)}</pre>
      </details>
    </article>{:else}<p>No handoff drafts. Approve a proposal to prepare one.</p>{/each}
{:else}
  <div class="tf-table-wrap">
    <table>
      <thead
        ><tr><th>Target / version</th><th>Decision</th><th>Rationale & provenance</th></tr></thead
      ><tbody
        >{#each data.decisions.toReversed() as decision}<tr
            ><td
              >{decision.targetId}<small
                >entity r{decision.entityRevision} · flow r{decision.flowRevision}</small
              ></td
            ><td>{decision.from} → {decision.to}<small>{decision.kind}</small></td><td
              >{decision.rationale}<small>{decision.reviewer} · {decision.at}</small></td
            ></tr
          >{/each}</tbody
      >
    </table>
  </div>
{/if}
