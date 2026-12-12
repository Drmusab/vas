<script lang="ts">
  import { untrack } from 'svelte';
  import type { Workspace } from '$lib/key-moments/workspace.svelte';
  import {
    delta,
    freshness,
    inspect,
    preferred,
    recordDecision,
    transitionLabel,
    transitions,
  } from '$lib/key-moments/domain';
  import { display, span, type Status } from '$lib/key-moments/models';
  let { w, trust = false }: { w: Workspace; trust?: boolean } = $props();
  let p = $derived(w.project),
    m = $derived(w.moment),
    issues = $derived(inspect(p, m)),
    changes = $derived(delta(p, m));
  let reviewer = $state('Local editor'),
    reason = $state(''),
    ack = $state(false),
    to = $state<Status>(untrack(() => transitions[w.moment.status][0])),
    refId = $state(untrack(() => w.moment.assetId));
  function save() {
    if (
      w.edit(
        (p, m) =>
          recordDecision(p, m, to, reason, reviewer, ack, trust ? 'revalidation' : 'review'),
        'Decision recorded in local history.',
      )
    ) {
      reason = '';
      ack = false;
      to = transitions[w.moment.status][0];
    }
  }
</script>

<div class="km-inset">
  <strong>{m.title}</strong>
  <p>{m.id} · {span(m.range)} source · {preferred(m).name} {span(preferred(m))}</p>
  <small>Editorial status · {display(m.status)} · Source freshness · {freshness(p, m)}</small>
</div>
{#if trust}<h3>Source revisions</h3>
  <p>Inspect the captured and current mock revisions before revalidating this moment.</p>
  <div class="km-scroll">
    <table>
      <thead><tr><th>Reference</th><th>Captured</th><th>Current</th></tr></thead><tbody
        >{#each Object.entries(m.refs) as [id, rev]}<tr
            ><td>{id} <small>{p.records[id]?.kind}</small></td><td>v{rev}</td><td
              >{p.records[id]?.available ? 'v' + p.records[id].revision : 'Unavailable'}</td
            ></tr
          >{/each}</tbody
      >
    </table>
  </div>
  <label
    >Fixture reference<select aria-label="Fixture reference" bind:value={refId}
      >{#each Object.keys(m.refs) as id}<option value={id}>{p.records[id]?.kind} · {id}</option
        >{/each}</select
    ></label
  >
  <div class="km-actions">
    <button
      class="button"
      onclick={() =>
        w.edit((p) => {
          p.records[refId].revision++;
        }, 'Simulated a source revision.')}>Simulate revision</button
    ><button
      class="button"
      onclick={() =>
        w.edit((p) => {
          p.records[refId].available = !p.records[refId].available;
        }, 'Updated mock reference availability.')}
      >{p.records[refId]?.available ? 'Simulate unavailable' : 'Restore reference'}</button
    >
  </div>
  <small>{p.moments.filter((x) => refId in x.refs).length} moments reference this record.</small>
{:else}<h3>Review conditions</h3>
  {#if issues.some((f) => f.code === 'omitted')}<small
      >Potential Context Risk · based on annotated source ranges</small
    >{/if}{#each issues as f}<p class="km-finding" class:blocking={f.level === 'blocking'}>
      <b>{f.level}</b>
      {f.text} <small>{f.refId}</small>
    </p>{:else}<p class="km-good">Source references and annotated context checks pass.</p>{/each}
  <div class="km-actions">
    <button class="km-link" onclick={() => w.open('cuts')}>Inspect cut variants ↗</button><button
      class="km-link"
      onclick={() => w.open('trust')}>Inspect Trust Delta ↗</button
    >
  </div>
  <label
    >Decision<select aria-label="Decision" bind:value={to}
      >{#each transitions[m.status] as t}<option value={t}
          >{transitionLabel(t)} → {display(t)}</option
        >{/each}</select
    ></label
  >{/if}
<label>Reviewer<input aria-label="Reviewer" bind:value={reviewer} /></label><label
  >Decision rationale<textarea aria-label="Decision rationale" bind:value={reason} rows="2"
  ></textarea></label
>
{#if !trust && issues.some((f) => f.level === 'warning')}<label class="km-inline"
    ><input type="checkbox" bind:checked={ack} /> Acknowledge advisory findings</label
  >{/if}
<button
  class="button primary"
  onclick={save}
  disabled={!reason.trim() ||
    !reviewer.trim() ||
    (trust
      ? !changes.length || changes.some((c) => c.current === undefined)
      : to === 'approved' &&
        (issues.some((i) => i.level === 'blocking') || (issues.length > 0 && !ack)))}
  >{trust ? 'Record revalidation' : 'Record decision'}</button
>
<h3>Decision history</h3>
{#each p.decisions.filter((d) => d.momentId === m.id).toReversed() as d}<details>
    <summary>r{d.revision} · {display(d.from)} → {display(d.to)} · {d.kind}</summary>
    <p>{d.reason}</p>
    <small
      >{d.reviewer} · {d.createdAt} · asset v{d.assetVersion} · {span(d.cut)} · {d.cut.name}</small
    >
    <p>
      {Object.entries(d.refs)
        .map(([id, v]) => id + ' v' + v)
        .join(' · ')}
    </p>
    {#if d.acknowledged.length}<p>Acknowledged · {d.acknowledged.join(', ')}</p>{/if}
  </details>{:else}<p>No recorded decisions for this moment.</p>{/each}
