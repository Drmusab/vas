<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { excludedRanges, timecode } from '$lib/transcript/domain';
  import type { TranscriptStore } from '$lib/transcript/transcript.state.svelte';
  let { store }: { store: TranscriptStore } = $props();
  let proposal = $derived(store.proposal);
  function move(index: number, delta: number) {
    store.editRanges((ranges) => {
      const target = index + delta;
      if (target < 0 || target >= ranges.length) return;
      [ranges[index], ranges[target]] = [ranges[target], ranges[index]];
    });
  }
</script>

<div class="tx-inspector-intro">
  <h3>Non-destructive Edit Proposal</h3>
  <p>Arrange source excerpts for review. This assembly never changes media or a Studio timeline.</p>
</div>
{#if store.bundle.proposals.length}<label class="tx-field"
    >Proposal<select aria-label="Edit proposal" bind:value={store.proposalId}
      ><option value="">Choose proposal</option>{#each store.bundle.proposals as p}<option
          value={p.id}>{p.title} · {p.status} · {p.id}</option
        >{/each}</select
    ></label
  >{/if}
{#if proposal}<div class="tx-record">
    <div class="tx-record-head">
      <span class="tx-badge">{proposal.status}</span><span
        >Source r{proposal.sourceTranscriptRevision}</span
      >
    </div>
    <p>{proposal.mediaAssetId} · {proposal.transcriptId}</p>
    {#if proposal.sourceTranscriptRevision !== store.bundle.document.revision}<p class="tx-warning">
        Transcript revision changed. Create a new proposal before approval or handoff.
      </p>{/if}
    <h4 class="tx-section-title">Included excerpts · assembly order</h4>
    <ol class="tx-excerpts">
      {#each proposal.sourceRanges as range, i (range.id)}<li>
          <div>
            <strong>{i + 1}. {timecode(range.startMs)} – {timecode(range.endMs)}</strong>
            <p dir="auto">{range.text}</p>
            <small
              >{range.segmentId} · {((range.endMs - range.startMs) / 1000).toFixed(1)} sec</small
            >
          </div>
          <div class="tx-actions">
            <button class="tx-link" onclick={() => store.select(range.segmentId, range.startMs)}
              >View source</button
            ><button
              class="icon-button"
              aria-label={`Move excerpt ${i + 1} earlier`}
              disabled={proposal.status !== 'draft' || i === 0}
              onclick={() => move(i, -1)}><Icon name="left" size={15} /></button
            ><button
              class="icon-button"
              aria-label={`Move excerpt ${i + 1} later`}
              disabled={proposal.status !== 'draft' || i === proposal.sourceRanges.length - 1}
              onclick={() => move(i, 1)}><Icon name="right" size={15} /></button
            ><button
              class="icon-button"
              aria-label={`Remove excerpt ${i + 1}`}
              disabled={proposal.status !== 'draft' || proposal.sourceRanges.length <= 1}
              onclick={() =>
                store.editRanges((ranges) => {
                  ranges.splice(i, 1);
                })}><Icon name="trash" size={14} /></button
            >
          </div>
        </li>{/each}
    </ol>
    {#if proposal.status === 'draft'}<button
        class="button"
        disabled={proposal.sourceTranscriptRevision !== store.bundle.document.revision}
        onclick={() => store.addToProposal()}
        ><Icon name="plus" size={14} />Add selected excerpt</button
      >{/if}
    <details class="tx-details">
      <summary>Excluded source ranges ({excludedRanges(store.bundle, proposal).length})</summary
      >{#each excludedRanges(store.bundle, proposal) as r}<p>
          {timecode(r.startMs)} – {timecode(r.endMs)}
        </p>{:else}<p>All source time is included.</p>{/each}<small
        >Excluded from this proposal only; original media is unchanged.</small
      >
    </details>
    <div class="tx-actions">
      {#if proposal.status === 'draft'}<button
          class="button primary"
          disabled={proposal.sourceTranscriptRevision !== store.bundle.document.revision}
          onclick={() => store.decideProposal('approved')}>Approve proposal</button
        ><button class="button" onclick={() => store.decideProposal('rejected')}
          >Reject proposal</button
        >{:else if proposal.status === 'approved'}<button
          class="button primary"
          disabled={proposal.sourceTranscriptRevision !== store.bundle.document.revision}
          onclick={() => store.prepareHandoff('Studio')}>Preview Studio handoff</button
        >{/if}
    </div>
  </div>{:else}<div class="tx-empty">
    <Icon name="film" size={27} />
    <h3>Build a source assembly</h3>
    <p>Select a segment or aligned words to begin.</p>
  </div>{/if}
<button class="button" onclick={() => store.createProposal()}>New proposal from selection</button>
<h4 class="tx-section-title">Production previews ({store.bundle.handoffs.length})</h4>
{#each store.bundle.handoffs as h}<button
    class="tx-reference"
    onclick={() => {
      store.handoffId = h.id;
      store.dialog = 'handoff';
    }}
    ><strong>{h.destination} · {h.ranges.length} excerpt(s)</strong><span
      >r{h.sourceTranscriptRevision} · {h.status} · not sent</span
    ></button
  >{/each}
