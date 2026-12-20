<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { modal } from '$lib/components/shared/modal';
  import { ref, type Desk } from '$lib/strategy/domain';
  import { usd } from '$lib/shared/economics/money';
  import { comparisons, compareRevisions } from '$lib/strategy/commercial-analysis';
  import { selectScenario } from '$lib/strategy/commercial-revisions';
  import type { FinancialScenario } from '$lib/strategy/commercial';
  let {
    s,
    f,
    edit,
    summary,
  }: { s: Desk; f: FinancialScenario; edit: () => void; summary: () => void } = $props();
  let items = $derived(comparisons(s, f)),
    peak = $derived(Math.max(1, ...items.map((row) => row.after.modeledRevenue?.minorUnits ?? 0)));
  let open = $state(false),
    against = $state('');
  function inspect() {
    against = f.parent ?? ref(s.economy.snapshots[1]);
    open = true;
  }
</script>

<Panel prefix="st" title="Financial Scenario Lab" icon="chart">
  {#snippet actions()}<button onclick={summary}>Break-even</button><button onclick={inspect}
      >Compare revisions</button
    ><button onclick={edit}>Assumption ledger</button>{/snippet}
  <div class="me-lab">
    <div class="me-table">
      <table>
        <thead
          ><tr
            ><th>Scenario</th><th>Modeled revenue</th><th>Costs</th><th>Surplus</th><th
              >Δ surplus</th
            ></tr
          ></thead
        >
        <tbody
          >{#each items as z}
            <tr
              ><td
                ><button
                  aria-pressed={ref(z.scenario) === ref(f)}
                  onclick={() => selectScenario(s, ref(z.scenario))}>{z.scenario.title}</button
                ></td
              >
              <td
                ><div class="me-bar">
                  <i style:width={((z.after.modeledRevenue?.minorUnits ?? 0) / peak) * 100 + '%'}
                  ></i><b>{usd(z.after.modeledRevenue)}</b>
                </div></td
              >
              <td>{usd(z.after.specifiedCashCosts)}</td><td
                >{usd(z.after.surplusAfterSpecifiedCosts)}</td
              >
              <td class:st-bad={(z.delta?.minorUnits ?? 0) < 0}
                >{ref(z.scenario) === ref(f) ? 'Selected' : usd(z.delta)}</td
              ></tr
            >
          {/each}</tbody
        >
      </table>
    </div>
    <div class="me-ledger">
      {#each f.inputs.slice(0, 4) as a}<div class="me-line">
          <b>{a.title}</b><span
            >{a.value?.toLocaleString('en-US') ?? 'Unknown'} × {usd(a.price)}{a.unit ===
            'eligible views'
              ? ' / 1k'
              : ''}</span
          >
        </div>{/each}
    </div>
  </div>
  <div class="me-line">
    <small>{ref(f)} · {f.summary} · Deltas vs selected month at specified costs</small><button
      onclick={() => selectScenario(s, ref(s.economy.snapshots[0]))}>Reset to base</button
    >
  </div>
</Panel>
{#if open}
  <dialog use:modal onclose={() => (open = false)} aria-label="Compare revisions">
    <header>
      <h2>Compare revisions</h2>
      <button onclick={() => (open = false)}>Close</button>
    </header>
    <label
      >Reference revision<select aria-label="Reference revision" bind:value={against}
        >{#each s.economy.snapshots as z}<option value={ref(z)}>{z.title} · {ref(z)}</option
          >{/each}</select
      ></label
    >
    {#each s.economy.snapshots.filter((z) => ref(z) === against) as b}
      {@const diff = compareRevisions(s, f, b)}
      <p>{ref(b)} → {ref(f)} · {f.period.start} · USD · {f.summary}</p>
      <p>
        Specified surplus · {usd(diff.before.surplusAfterSpecifiedCosts)} → {usd(
          diff.after.surplusAfterSpecifiedCosts,
        )} · {diff.compatible
          ? 'Change ' + usd(diff.delta)
          : 'Incompatible or incomplete assumptions'}
      </p>
      {#each diff.changes as row}<div class="st-card">
          <b>{row.title}</b>
          <p>{row.old} → {row.next}</p>
          <small>{row.source}</small>
        </div>{:else}<p>No changes to shared assumptions.</p>{/each}
      {#each diff.removed as a}<p>{a.title} removed</p>{/each}
    {/each}
  </dialog>
{/if}
