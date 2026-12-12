<script lang="ts">
  import { untrack } from 'svelte';
  import Still from './Still.svelte';
  import type { Workspace } from '$lib/key-moments/workspace.svelte';
  import { compareMoments, evaluations, freshness, preferred } from '$lib/key-moments/domain';
  import { span, seconds } from '$lib/key-moments/models';
  let { w }: { w: Workspace } = $props();
  let p = $derived(w.project);
  let first = $state(untrack(() => w.checked[0] ?? w.selected)),
    second = $state(
      untrack(() => w.checked[1] ?? w.project.moments.find((m) => m.id !== first)!.id),
    );
  let purpose = $state(''),
    winner = $state(''),
    reason = $state('');
</script>

<div class="km-pair">
  {#each [first, second] as id, i}{@const m = p.moments.find((m) => m.id === id)!}
    <div class="km-inset">
      <label
        >Candidate {i + 1}<select
          aria-label={'Candidate ' + (i + 1)}
          value={id}
          onchange={(e) => {
            if (i) second = e.currentTarget.value;
            else first = e.currentTarget.value;
            winner = '';
          }}
          >{#each p.moments as row}<option value={row.id}>{row.title}</option>{/each}</select
        ></label
      >
      <div class="km-compare-still"><Still index={m.still} /></div>
      <h3>{m.role} · {seconds(preferred(m))}s</h3>
      <small>{span(preferred(m))} · {freshness(p, m)}</small>
      <p>{m.meaning}</p>
      <h4>Intended use</h4>
      <p>{m.purpose}</p>
      <h4>Context requirements</h4>
      <p>{m.requirements.map((r) => r.text).join(' ') || 'No annotated requirements.'}</p>
      {#each evaluations(p, m).slice(2) as [label, rating, basis]}<details>
          <summary>{label} · {rating}</summary>
          <p>{basis}</p>
        </details>{/each}
    </div>{/each}
</div>
<label
  >Editorial purpose<input
    aria-label="Editorial purpose"
    bind:value={purpose}
    placeholder="e.g. Open the second act"
  /></label
><label
  >Preferred candidate<select bind:value={winner} aria-label="Preferred candidate"
    ><option value="">Choose a candidate</option
    >{#each [...new Set([first, second])] as id}<option value={id}
        >{p.moments.find((m) => m.id === id)?.title}</option
      >{/each}</select
  ></label
>
<label
  >Comparison rationale<textarea aria-label="Comparison rationale" bind:value={reason}
  ></textarea></label
><button
  class="button primary"
  disabled={first === second || !winner || !reason.trim() || !purpose.trim()}
  onclick={() => {
    if (
      w.edit(
        (p) => compareMoments(p, first, second, purpose, winner, reason),
        'Comparison recorded.',
      )
    )
      reason = '';
  }}>Record preference</button
>
{#each p.comparisons as c}<p class="km-inset">
    {c.purpose} · {c.pair.join(' / ')} → {c.preferred}<br />{c.reason}
  </p>{/each}
