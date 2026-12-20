<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import {
    cashKeys,
    edit,
    incomeKeys,
    labels,
    preferences,
    ref,
    type Amount,
    type Desk,
    type FinancialScenario,
  } from '$lib/strategy/domain';
  import {
    calculateFinancialScenario,
    calculateScenarioSensitivity,
    compareStrategicAlternatives,
    display,
    variables,
  } from '$lib/strategy/economics';
  let { s }: { s: Desk } = $props();
  let f = $derived(s.draft.scenarios.find((z) => z.label === s.focusScenario)!),
    r = $derived(calculateFinancialScenario(f));
  let variable = $state<(typeof variables)[number]>('Eligible views'),
    pct = $state(10),
    sensitivity = $derived(calculateScenarioSensitivity(f, variable, pct));
  let comparison = $derived(compareStrategicAlternatives(s.draft.scenarios));
  let priority = $state<(typeof preferences)[number]>('Balanced sustainability');
  function update(fn: (scenario: FinancialScenario) => void) {
    edit(s, (d) => {
      const v = d.scenarios.find((z) => z.label === s.focusScenario)!;
      fn(v);
      v.revision = ++s.sequence + 1;
      v.createdAt = s.now;
      if (d.plan?.scenario === v.label) {
        d.plan.acknowledged = false;
        d.plan.status = 'Proposed';
      }
    });
  }
</script>

{#snippet numeric(
  title: string,
  n: Amount,
  assign: (v: FinancialScenario, n: Amount) => void,
  disabled = false,
)}
  <label
    >{title}<input
      aria-label={title}
      type="number"
      min="0"
      step="any"
      {disabled}
      value={n ?? ''}
      placeholder="Unknown"
      oninput={(e) =>
        update((v) =>
          assign(
            v,
            Number.isFinite(e.currentTarget.valueAsNumber) ? e.currentTarget.valueAsNumber : null,
          ),
        )}
    /></label
  >
{/snippet}
<div class="st-row">
  {#each labels as label}<button
      aria-pressed={s.focusScenario === label}
      onclick={() => (s.focusScenario = label)}>{label}</button
    >{/each}<small>{ref(f)} · Conditional scenarios only · No forecast</small>
  {#if s.draft.plan}<button
      class="st-push"
      onclick={() =>
        edit(s, (d) => {
          d.plan!.priority = priority;
          d.plan!.scenario = f.label;
          d.plan!.acknowledged = false;
        })}>Use selection in proposal</button
    >{/if}
</div>
<div class="st-columns">
  <Panel prefix="st" title="Episode assumptions" icon="settings">
    <div class="st-fields">
      {#each ['period', 'platform', 'currency', 'provenance', 'limitations'] as const as key}<label
          >{key}<input
            aria-label={key}
            value={f[key]}
            oninput={(e) => update((v) => (v[key] = e.currentTarget.value))}
          /></label
        >{/each}
    </div>
    <h3>Revenue inputs</h3>
    <p>
      Creator RPM is revenue per 1,000 eligible views. Mark other streams already included in this
      rate.
    </p>
    <div class="st-fields">
      {@render numeric('Eligible views', f.views, (v, n) => (v.views = n))}
      {@render numeric('Assumed RPM', f.rpm, (v, n) => (v.rpm = n))}
      <label
        >Volume unit<select
          value={f.definition}
          onchange={(e) =>
            update((v) => (v.definition = e.currentTarget.value as typeof v.definition))}
          ><option>Eligible views</option><option>Impressions</option></select
        ></label
      >
      <label
        >RPM basis<select
          aria-label="RPM basis"
          value={f.rpmBasis}
          onchange={(e) => update((v) => (v.rpmBasis = e.currentTarget.value as typeof v.rpmBasis))}
          ><option>Eligible views</option><option>Ad plays</option></select
        ></label
      >
      {#each incomeKeys as k}<div>
          {@render numeric(k, f.income[k], (v, n) => (v.income[k] = n), f.included.includes(k))}
          <label
            ><input
              type="checkbox"
              checked={f.included.includes(k)}
              onchange={(e) =>
                update(
                  (v) =>
                    (v.included = e.currentTarget.checked
                      ? [...v.included, k]
                      : v.included.filter((x) => x !== k)),
                )}
            />In RPM</label
          >
        </div>{/each}
    </div>
    <h3>Direct cash and allocated costs</h3>
    <div class="st-fields">
      {#each cashKeys as k}{@render numeric(k, f.costs[k], (v, n) => (v.costs[k] = n))}{/each}
      {@render numeric('Production hours', f.hours, (v, n) => (v.hours = n))}
      {@render numeric('Hourly time value', f.timeValue, (v, n) => (v.timeValue = n))}
      {@render numeric('Additional overhead', f.overhead, (v, n) => (v.overhead = n))}
    </div>
    <label
      ><input
        type="checkbox"
        checked={f.fixed}
        onchange={(e) => update((v) => (v.fixed = e.currentTarget.checked))}
      />Fixed costs and constant RPM</label
    >
    <label
      ><input
        type="checkbox"
        checked={f.overlap}
        onchange={(e) => update((v) => (v.overlap = e.currentTarget.checked))}
      />Expense allocations overlap</label
    >
  </Panel>
  <div class="st-stack">
    <Panel prefix="st" title={'Contribution · ' + f.currency} icon="chart">
      {#each r.issues as issue}<p class="st-warn">{issue}</p>{/each}
      {#each Object.entries( { 'RPM revenue': r.rpmRevenue, 'Separate streams': r.other, 'Estimated revenue': r.estimatedRevenue, 'Direct costs': r.direct, 'Cash contribution': r.cashContribution, 'Imputed time cost': r.imputedTimeCost, 'Economic contribution': r.economicContribution, 'Revenue / hour': r.revenuePerProductionHour, 'Economic contribution / hour': r.contributionPerProductionHour, 'Cash margin (%)': r.cashMargin === null ? null : r.cashMargin * 100, 'Cash break-even views': r.cashBreakEvenViews, 'Economic break-even views': r.economicBreakEvenViews } ) as [name, n]}
        <div class="st-calc">
          <span>{name}</span><b class:st-warn={n === null || n < 0}>{display(n)}</b>
        </div>{/each}
      <p>{display(f.hours)} h required · {s.capacity} h available</p>
      <details>
        <summary>How this is calculated</summary>Eligible views × RPM / 1,000 plus separate streams
        gives revenue. Deduct direct costs for cash contribution, then creator time and additional
        overhead for economic contribution. Break-even rounds remaining costs after separate revenue
        up to whole views at positive RPM. Variable costs disable this estimate.
      </details>
    </Panel>
    <Panel prefix="st" title="Sensitivity" icon="filter">
      <div class="st-fields">
        <label
          >Variable<select bind:value={variable}
            >{#each variables as key}<option>{key}</option>{/each}</select
          ></label
        >
        <label>Change (%)<input type="number" min="-100" bind:value={pct} /></label>
      </div>
      <blockquote>
        Economic contribution · {display(r.economicContribution)} → {display(
          sensitivity.after.economicContribution,
        )} · Δ {display(sensitivity.delta)}
        {f.currency}
      </blockquote>
    </Panel>
    <Panel prefix="st" title="Strategic assumptions" icon="compass">
      <div class="st-fields">
        {#each ['reach', 'loyalty', 'value', 'editorial', 'sustainability'] as const as k}<label
            >{k}<input
              value={f[k]}
              oninput={(e) => update((v) => (v[k] = e.currentTarget.value))}
            /></label
          >{/each}
        <label
          >Preference<select bind:value={priority}
            >{#each preferences as name}<option>{name}</option>{/each}</select
          ></label
        >
      </div>
    </Panel>
  </div>
</div>
<Panel prefix="st" title="Trade-off Inspector" icon="layers">
  <p>{priority} · {comparison.reason}</p>
  <div class="st-comparison">
    {#each comparison.rows as row}<div class="st-card">
        <h3>{row.f.label} · {row.f.currency}</h3>
        <p>{display(row.f.views)} views · RPM {display(row.f.rpm)} · {display(row.f.hours)} h</p>
        <p>
          Cash {display(row.r.cashContribution)} · Economic
          <b class:st-warn={(row.r.economicContribution ?? 0) < 0}
            >{display(row.r.economicContribution)}</b
          >
        </p>
        <p>Reach {row.f.reach} · Loyalty {row.f.loyalty} · Value {row.f.value}</p>
        <p>{row.f.editorial} · {row.f.sustainability}</p>
        <small>{row.f.provenance} · {row.f.limitations}</small>
      </div>{/each}
  </div></Panel
>
