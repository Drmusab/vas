<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { modal } from '$lib/components/shared/modal';
  import { ref, type Desk } from '$lib/strategy/domain';
  import type { FinancialScenario, CommercialProposal } from '$lib/strategy/commercial';
  import { statement, investment } from '$lib/strategy/commercial-selectors';
  import { resilience } from '$lib/strategy/commercial-analysis';
  import { productionCosts, leakage } from '$lib/strategy/commercial-costs';
  import { simulateRevenueShock } from '$lib/shared/economics/scenarios';
  import { usd, subtractMoney } from '$lib/shared/economics/money';
  let { s, f, pilot }: { s: Desk; f: FinancialScenario; pilot: CommercialProposal } = $props();
  let x = $derived(statement(s, f)),
    r = $derived(resilience(s, f)),
    ai = $derived(productionCosts(f, x, x.specifiedCashCosts)),
    fees = $derived(leakage(f, x));
  let dialog = $state(''),
    key = $state('INC-RM-01'),
    change = $state(-30);
  let test = $derived(simulateRevenueShock(r.rows, [{ component: key, changePct: change }]));
  const palette = ['#2dd4bf', '#38bdf8', '#c4b5fd', '#0d9488', '#fbbf24', '#fb7185'];
  function ring() {
    let sum = 0;
    return (
      'conic-gradient(' +
      r.shares
        .map((row, i) => {
          const start = sum;
          sum += row.share ?? 0;
          return palette[i % palette.length] + ' ' + start + '% ' + sum + '%';
        })
        .join(',') +
      ')'
    );
  }
  const fmt = (n: number | null) => (n === null ? 'Unknown' : n + '%');
  const title = (id: string) => f.inputs.find((a) => a.id === id)?.title ?? id;
</script>

{#snippet costs(full: boolean)}
  <div class="me-table">
    <table>
      <thead
        ><tr
          ><th>AI production</th><th>Modeled usage</th>{#if full}<th>Rate</th><th>Reference</th
            >{/if}<th>Cost</th><th>Share¹</th></tr
        ></thead
      >
      <tbody
        >{#each ai.rows.slice(0, full ? 7 : 4) as a}<tr
            ><td>{a.title}</td><td>{a.count.toLocaleString('en-US')} {a.unit}</td>{#if full}<td
                >{usd(a.price)}</td
              ><td>{a.id}</td>{/if}<td>{usd(a.cost)}</td><td>{fmt(a.share)}</td></tr
          >
        {:else}<tr><td colspan="4">No matching usage for this revision</td></tr>{/each}</tbody
      >
    </table>
  </div>
  <div class="me-line">
    <b>Total AI · {ai.rows.length || 'Unknown'} lines</b><strong>{usd(ai.amount)}</strong><span
      >{fmt(ai.share)}</span
    >
  </div>
  <small
    >¹ Share of specified costs · {ai.linked
      ? 'Synthetic rates and usage'
      : 'Attribution unavailable'}</small
  >
{/snippet}
<div class="me-pair">
  <Panel title="AI Production Cost Intelligence" prefix="st" icon="cpu">
    {#snippet actions()}<button onclick={() => (dialog = 'AI cost attribution')}>All costs</button
      >{/snippet}
    {@render costs(false)}
  </Panel>
  <Panel title="Revenue Resilience" prefix="st" icon="shield">
    {#snippet actions()}<button onclick={() => (dialog = 'Quality & leakage')}
        >Quality & leakage</button
      ><button onclick={() => (dialog = 'Stress tests')}>Stress tests</button>{/snippet}
    <div class="me-risk">
      <div class="me-mix">
        {#if x.modeledRevenue?.minorUnits}<div class="me-ring" style:background={ring()}>
            <b>{usd(x.modeledRevenue)}</b>
          </div>{/if}
        <div>
          {#each r.shares.slice(0, 6) as row, i}<div class="me-key">
              <i style:background={palette[i]}></i><span>{title(row.id)}</span><b
                >{fmt(row.share)}</b
              >
            </div>{/each}
        </div>
      </div>
      <div>
        <b>Monthly stress · revenue</b>
        {#each r.cases.slice(0, 3) as row}
          <div class="me-line">
            <span>{row.name}</span><strong>{usd(row.result?.after.modeledRevenue ?? null)}</strong>
          </div>
        {/each}
        <small>Combined · platform −30% and sponsor loss</small>
      </div>
    </div>
  </Panel>
</div>
{#if dialog}
  <dialog use:modal onclose={() => (dialog = '')} aria-label={dialog}>
    <header>
      <h2>{dialog}</h2>
      <button onclick={() => (dialog = '')}>Close</button>
    </header>
    <p>{f.title} · {ref(f)} · USD · {f.period.start} to {f.period.endExclusive} exclusive</p>
    {#if dialog === 'Stress tests'}
      <p>
        Baseline revenue {usd(x.modeledRevenue)} · Specified costs {usd(x.specifiedCashCosts)} · Surplus
        {usd(x.surplusAfterSpecifiedCosts)}
      </p>
      <div class="me-table">
        <table>
          <thead
            ><tr><th>Shock</th><th>Revenue</th><th>Costs</th><th>Surplus</th><th>Δ surplus</th></tr
            ></thead
          >
          <tbody
            >{#each r.cases as row}<tr
                ><td>{row.name}</td><td>{usd(row.result?.after.modeledRevenue ?? null)}</td><td
                  >{usd(row.result?.after.specifiedCashCosts ?? null)}</td
                ><td>{usd(row.result?.after.surplusAfterSpecifiedCosts ?? null)}</td><td
                  >{usd(row.result?.delta ?? null)}</td
                ></tr
              >{/each}</tbody
          >
        </table>
      </div>
      <p>
        Combined includes platform and sponsorship shocks. Production raises editing, studio,
        licensing and AI costs. Each case holds all other lines constant.
      </p>
      <h3>Single-input sensitivity</h3>
      <div class="me-pair">
        <label
          >Component<select aria-label="Shock component" bind:value={key}
            >{#each [...x.income, ...x.costs.filter((a) => a.basis === 'specified')] as row}<option
                value={row.id}>{title(row.id)}</option
              >{/each}</select
          ></label
        >
        <label
          >Change in percent<input
            type="number"
            min="-100"
            aria-label="Change percent"
            bind:value={change}
          /></label
        >
      </div>
      {#if test}<p>
          Revenue {usd(test.after.modeledRevenue)} · Costs {usd(test.after.specifiedCashCosts)} · Surplus
          {usd(test.after.surplusAfterSpecifiedCosts)} · Change {usd(test.delta)}
        </p>
      {:else}<p>
          Unavailable. Check the source lines and enter a whole percentage of at least −100.
        </p>{/if}
      <p>
        Separate pilot · {pilot.scenario} · {investment(pilot).hours} of 42 hours · Remaining investment
        capacity {usd(subtractMoney(pilot.cap, investment(pilot).total))} · Stop at {usd(
          pilot.loss,
        )} loss.
      </p>
      <p>
        {pilot.risk} These monthly changes do not alter pilot terms or establish available cash.
      </p>
    {:else if dialog === 'Quality & leakage'}
      {#each r.shares as row}
        {@const m = f.models.find((v) => 'INC-' + v.id === row.id)}
        <div class="me-line">
          <b>{title(row.id)}</b><span
            >{m?.recurrence} · {m?.lifecycle} · {x.income.find((z) => z.id === row.id)
              ?.amountBasis}</span
          ><span>{usd(row.amount)} · {fmt(row.share)}</span>
        </div>
      {/each}
      <p>
        All streams are modeled estimates. Finalized amounts, receivables and cash received are
        unknown.
      </p>
      <h3>Revenue leakage</h3>
      <p>
        Pack settlement assumption · PACK-FEE and PACK-REFUND v1 · Synthetic USD per pack, $3 fee
        and $2 refund allowance when the original net price applies.
      </p>
      <div class="me-line">
        Gross {usd(fees.gross)} <span>− {usd(fees.fee)} processing</span><span
          >− {usd(fees.refund)} refunds</span
        ><b>Net {usd(fees.net)}</b>
      </div>
      <p>
        Pack deductions are already included in net proceeds. A changed input needs a new breakdown.
        Other deductions are unknown.
      </p>
      {#each fees.expenses as row}<div class="me-line">
          {title(row.id)} · specified expense <span>{row.sourceRef}</span><b>{usd(row.amount)}</b>
        </div>{/each}
    {:else}
      {@render costs(true)}
      <p>
        {ai.source} · Included once in specified expenses. No metered usage or provider invoice is available.
      </p>
      {#if ai.linked}<p>
          AI System sample inputs as of {ai.rows[0].observedAt}, valid before {ai.rows[0]
            .validUntil}. Review and retries cover additional usage only.
        </p>{/if}
    {/if}
  </dialog>
{/if}
