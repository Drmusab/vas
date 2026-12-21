<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { wordCount, time, seconds } from '$lib/script/integrity';
  import { descriptors } from '$lib/script/fixtures';
  import { stale } from '$lib/script/editing';
  import type { ScriptWorkspace } from '$lib/script/workspace.svelte';
  let { w }: { w: ScriptWorkspace } = $props();
  const lensNames = {
    sources: 'Source links',
    timing: 'Delivery timing',
    cues: 'Production cues',
    reviews: 'Review notes',
  } as const;
</script>

<div class="sc-lower">
  <Panel prefix="sc" title="Narration & Delivery" icon="radio" collapsible>
    <dl>
      <div>
        <dt>WPM target</dt>
        <dd>{w.d.context.wpm} wpm</dd>
      </div>
      <div>
        <dt>Selected block</dt>
        <dd>
          {w.block ? time(seconds(w.block, w.d)) : '0:00'} · {wordCount(w.block?.text ?? '')} words
        </dd>
      </div>
      <div>
        <dt>Script budget</dt>
        <dd>{time(w.total)} / {time(w.d.context.budget)}</dd>
      </div>
    </dl>
    <div class="sc-actions">
      <button disabled={w.readOnly} onclick={() => w.open('Delivery settings')}
        >Adjust delivery</button
      ><button onclick={() => w.open('Script lexicon')}>Lexicon ({w.d.terms.length})</button>
    </div>
  </Panel>
  <Panel prefix="sc" title="Rewrite Sandbox" icon="sparkles" collapsible>
    {#if w.activeProposal}{@const p = w.activeProposal}
      <div class="sc-diff-pair">
        <article>
          <small>Before · captured wording</small>
          <p dir="auto">{p.before}</p>
        </article>
        <article>
          <small>After · local sample</small>
          <p dir="auto">{p.after}</p>
        </article>
      </div>
      <div class="sc-actions">
        <small
          >{p.outcome} {stale(w.d, p) && p.outcome !== 'Accepted' ? '· source changed' : ''}</small
        ><button disabled={w.readOnly} onclick={() => w.open('Rewrite proposal')}
          >Inspect patch</button
        >
      </div>
    {:else}<p>Select a passage to compare a proposed rewrite.</p>
      <button disabled={w.readOnly || !w.block} onclick={() => w.open('Rewrite proposal')}
        >Prepare proposal</button
      >{/if}</Panel
  >
  <Panel prefix="sc" title="Production Cue Drawer" icon="clapperboard" collapsible>
    {#if w.lenses.cues}{#each w.block?.cues ?? [] as c}<button
          class="sc-cue"
          disabled={w.readOnly}
          onclick={() => w.open('Edit cue', c.id)}
          ><b>{c.destination}</b><span>{c.description}</span></button
        >{:else}<small>No cues for this block.</small>{/each}{:else}<small
        >The production cue lens is off.</small
      >{/if}
    <div class="sc-actions">
      <button disabled={w.readOnly || !w.block} onclick={() => w.open('Add cue')}>Add cue</button
      ><button disabled={w.readOnly || !w.all.length} onclick={() => w.open('Handoff preview')}
        >Prepare handoff</button
      >
    </div>
  </Panel>
</div>
<div class="sc-bottom">
  <Panel prefix="sc" title="Writing Skill Descriptors" icon="layers" collapsible compact
    ><small>Historical registry · {descriptors.length} writing descriptors · local samples</small>
    <div class="sc-tags">
      {#each descriptors as s}<button onclick={() => w.open('Skill descriptor', s.id)}
          >{s.name}</button
        >{/each}
    </div></Panel
  >
  <Panel prefix="sc" title="Adaptive Writing Lens" icon="filter" collapsible
    ><div class="sc-lenses">
      {#each Object.entries(lensNames) as [key, label]}<label
          ><input
            type="checkbox"
            aria-label={label}
            bind:checked={w.lenses[key as keyof typeof lensNames]}
          />{label}</label
        >{/each}
    </div></Panel
  >
</div>
