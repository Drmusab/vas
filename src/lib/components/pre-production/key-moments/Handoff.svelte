<script lang="ts">
  import type { Workspace } from '$lib/key-moments/workspace.svelte';
  import { handoffIssues, handoffStale, preferred, prepare } from '$lib/key-moments/domain';
  import { destinations, span, display, type Destination } from '$lib/key-moments/models';
  let { w }: { w: Workspace } = $props();
  let p = $derived(w.project),
    m = $derived(w.moment),
    dest = $state<Destination>('Studio'),
    notes = $state(''),
    target = $state('');
  let flags = $derived(handoffIssues(p, m, dest)),
    beatIds = $derived(Object.keys(m.refs).filter((id) => p.records[id]?.kind === 'beat'));
</script>

<p>{m.assetId} → {m.segments[1]} → {m.id} → {display(m.status)} → {dest}</p>
<label
  >Destination<select
    aria-label="Handoff destination"
    bind:value={dest}
    onchange={() => (target = '')}
    >{#each destinations as d}<option>{d}</option>{/each}</select
  ></label
>
{#if dest === 'Narrative Structure'}<label
    >Linked beat<select bind:value={target}
      ><option value="">Unassigned proposal</option>{#each beatIds as id}<option>{id}</option
        >{/each}</select
    ></label
  >{/if}
<dl class="km-facts">
  <dt>Asset</dt>
  <dd>{m.assetId} v{m.refs[m.assetId]}</dd>
  <dt>Source passage</dt>
  <dd>{span(m.range)}</dd>
  <dt>Preferred cut</dt>
  <dd>{preferred(m).name} · {span(preferred(m))}</dd>
  <dt>Context</dt>
  <dd>{m.requirements.map((r) => r.text).join(' ') || 'No annotated conditions.'}</dd>
  <dt>References</dt>
  <dd>{Object.keys(m.refs).join(' · ')}</dd>
</dl>
<label
  >Editorial notes<textarea aria-label="Handoff notes" rows="2" bind:value={notes}
  ></textarea></label
>
{#each flags as f}<p class="km-finding blocking">{f.text}</p>{/each}<button
  class="button primary"
  disabled={!!flags.length}
  onclick={() => {
    if (w.edit((p, m) => prepare(p, m, dest, notes, target), 'Handoff draft prepared locally.'))
      notes = '';
  }}>Prepare handoff draft</button
>
<h3>Moment lineage</h3>
{#each p.handoffs.filter((h) => h.momentId === m.id).toReversed() as h}<details>
    <summary>{h.destination} · {h.status}</summary><strong class:km-warn={handoffStale(p, h)}
      >{handoffStale(p, h) ? 'Requires new review' : 'Snapshot current'}</strong
    >
    <p>
      {h.id} · {h.momentId} · {h.assetId} v{h.assetVersion} · {display(h.review)} r{h.reviewRevision}
    </p>
    <p>Original {span(h.original)} · {h.cut.name} v{h.cut.revision} {span(h.cut)}</p>
    <p>{h.requirements.map((r) => r.text).join(' ') || 'No context requirements.'}</p>
    <p>
      {Object.entries(h.refs)
        .map(([id, v]) => id + ' v' + v)
        .join(' · ')}
    </p>
    <p>{h.targetId || 'Unassigned target'} · {h.notes || 'No editorial notes'}</p>
  </details>{:else}<p>No handoff drafts for this moment.</p>{/each}
