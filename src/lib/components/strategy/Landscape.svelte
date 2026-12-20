<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { Context } from '$lib/strategy/domain';
  import { duration } from '$lib/strategy/capacity';
  import {
    buildStrategicCoverageMatrix,
    evaluateGrowthConcentration,
  } from '$lib/strategy/landscape';
  import { selectThesis } from '$lib/strategy/allocation-draft';
  import { source } from '$lib/strategy/allocation-rules';
  const labels: Record<string, string> = {
    'Audience loyalty': 'Loyalty',
    'Practical value': 'Value',
    'Editorial trust': 'Trust',
    Discoverability: 'Reach',
    'Learning quality': 'Learning',
    Sustainability: 'Viability',
  };
  let { q }: { q: Context } = $props();
  let s = $derived(q.s),
    grid = $derived(buildStrategicCoverageMatrix(q)),
    dist = $derived(evaluateGrowthConcentration(s)),
    focus = $state<[number, number] | null>(null),
    overview = $state(false);
</script>

<Panel title="Strategic Growth Landscape" prefix="st" icon="chart">
  {#snippet actions()}<button onclick={() => (overview = true)}>Coverage gaps</button>{/snippet}
  <small>{grid.unique} distinct opportunities · Objective links and hours are non-additive</small>
  <div class="go-scroll">
    <table class="go-matrix">
      <thead
        ><tr
          ><th>Growth lever</th>{#each grid.columns as col}<th
              aria-label={col.title}
              title={col.title}>{labels[col.title] ?? col.title}</th
            >{/each}</tr
        ></thead
      >
      <tbody
        >{#each grid.rows as row, i}<tr
            ><th>{row.lever}</th>
            {#each row.cells as c, j}
              {@const name = row.lever + ' / ' + grid.columns[j].title + ' · ' + c.status}
              <td
                ><button
                  data-state={c.status}
                  title={name}
                  aria-label={name}
                  onclick={() => (focus = [i, j])}
                  >{c.stale.length ? '! ' : c.approved.length ? '✓ ' : ''}{c.keys.length ||
                    '–'}</button
                ></td
              >
            {/each}</tr
          >{/each}</tbody
      >
    </table>
  </div>
  <div class="go-key">
    <span>Candidate</span><span>Incomplete</span><span>Unfunded</span><span>✓ Approved</span>
  </div>
  <small>Numbers show unique references. A dash means no observed match.</small>
  <button class="go-warning" onclick={() => (overview = true)}
    >{dist.filter((z) => z.warning).length} above concentration limit · {grid.warnings.length} objective
    flags →</button
  >
</Panel>
{#if focus}
  {@const [i, j] = focus}
  {@const cell = grid.rows[i].cells[j]}
  <dialog use:modal onclose={() => (focus = null)} aria-label="Coverage detail">
    <header>
      <h2>{grid.rows[i].lever} · {grid.columns[j].title}</h2>
      <button onclick={() => (focus = null)}>Close</button>
    </header>
    <p>
      {cell.status} · {cell.eligible} eligible theses · {duration(cell.minutes)} proposed · {cell.approved.join(
        ', ',
      ) || 'No approved commitment'}
    </p>
    {#if cell.stale.length}<p class="st-warn">
        Reassessment required · {cell.stale.join(', ')}
      </p>{/if}
    <p>Incomplete evidence · {cell.gaps.join(', ') || 'None recorded'}</p>
    {#each cell.issues as issue}<p class="st-warn">{issue}</p>{/each}
    {#each cell.keys as key}<button
        onclick={() => {
          selectThesis(
            s,
            s.draft.allocation.theses.find((t) => t.opportunities.includes(key))!,
            key,
          );
          focus = null;
        }}>{source(s, key)?.title ?? key} →</button
      >{:else}<p>An empty cell alone gives no reason to invest.</p>{/each}
  </dialog>
{:else if overview}
  <dialog use:modal onclose={() => (overview = false)} aria-label="Coverage and concentration">
    <header>
      <h2>Objective coverage and concentration</h2>
      <button onclick={() => (overview = false)}>Close</button>
    </header>
    {#each grid.warnings as warning}<p class="st-warn">{warning}</p>{:else}<p>
        No uncovered objectives.
      </p>{/each}
    <label
      >Scenario concentration alert · {s.allocation.concentration}% of allocated time<input
        type="range"
        min="1"
        max="100"
        bind:value={s.allocation.concentration}
      /></label
    >
    <small
      >Each group distributes the same draft hours. Review focused investments in light of the
      doctrine.</small
    >
    {#each dist as z}<div class="st-line">
        <span>{z.label}</span><span>{duration(z.minutes)} · {z.share}</span><span
          class:st-warn={z.warning}>{z.warning ? 'Review concentration' : 'Within limit'}</span
        >
      </div>{/each}
  </dialog>
{/if}
