<script lang="ts">
  import { untrack } from 'svelte';
  import type { Workspace } from '$lib/key-moments/workspace.svelte';
  import { contains, inspect, preferred, saveCut } from '$lib/key-moments/domain';
  import { span, seconds, type Cut } from '$lib/key-moments/models';
  let { w }: { w: Workspace } = $props();
  let m = $derived(w.moment),
    p = $derived(w.project);
  let cut = $state<Cut>(untrack(() => ({ ...preferred(w.moment) }))),
    choose = $state(true);
  let flags = $derived(inspect(p, m, cut));
  let claims = $derived(Object.keys(m.refs).filter((id) => p.records[id]?.kind === 'claim'));
</script>

<p>Original passage · {span(m.range)} · {seconds(m.range)} seconds</p>
<div class="km-cut-grid">
  {#each m.cuts as c}<button
      class="km-choice"
      aria-pressed={cut.id === c.id}
      onclick={() => (cut = { ...c })}
      ><strong>{c.name}</strong><span>{span(c)} · {seconds(c)}s</span><small
        >{c.id === m.preferred ? 'Preferred' : 'Draft'} · v{c.revision}</small
      ></button
    >{/each}
</div>
<div class="km-pair">
  <label
    >Source start (ms)<input
      type="number"
      aria-label="Cut start"
      step="1"
      bind:value={cut.startMs}
    /></label
  ><label
    >Source end (ms)<input
      type="number"
      aria-label="Cut end"
      step="1"
      bind:value={cut.endMs}
    /></label
  >
</div>
<p>
  Draft duration · {Number.isFinite(seconds(cut)) ? seconds(cut) : '—'}s · Original duration · {seconds(
    m.range,
  )}s
</p>
<h3>Counterfactual Cut</h3>
<blockquote dir="auto">{p.records[m.segments[1]]?.summary}</blockquote>
{#each m.requirements as req}<div class="km-inset">
    <b
      >{req.requiredRange && contains(cut, req.requiredRange) ? 'Included' : 'Excluded'} · {req.layer}
      context</b
    >
    <p>{p.records[req.refId]?.summary}</p>
    <small>{req.refId} · {req.requiredRange ? span(req.requiredRange) : ''}</small>
  </div>{:else}<p>This fixture has no annotated caveat for this passage.</p>{/each}
{#each flags as f}<p class="km-finding" class:blocking={f.level === 'blocking'}>
    <b>{f.level}</b>
    {f.text}
  </p>{/each}
<small>Linked claims · {claims.join(', ') || 'None'} · Intended use · {m.purpose}</small>
<label
  >Review notes<textarea rows="2" aria-label="Cut notes" bind:value={cut.notes}></textarea></label
>
<label class="km-inline"><input type="checkbox" bind:checked={choose} /> Use as preferred cut</label
>
<div class="km-actions">
  <button
    class="button primary"
    onclick={() =>
      w.edit(
        (p, m) => saveCut(p, m, { ...cut }, choose),
        'Cut draft saved. Original range preserved.',
      )}>Save cut draft</button
  ><button class="button" onclick={() => (cut = { ...cut, ...m.range })}
    >Reset to original bounds</button
  ><button class="km-link" onclick={() => w.open('review')}>Editorial review ↗</button><button
    class="km-link"
    onclick={() => w.open('handoff')}>Studio proposal ↗</button
  >
</div>
