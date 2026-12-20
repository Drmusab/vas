<script lang="ts">
  import { modal } from '$lib/components/shared/modal';
  import { report, ref, type Desk } from '$lib/strategy/domain';
  import { fromMajor, decimal, usd } from '$lib/shared/economics/money';
  import { saveProposal, saveScenario } from '$lib/strategy/commercial-revisions';
  import { investment, statement, evidenceState } from '$lib/strategy/commercial-selectors';
  import type { CommercialProposal, FinancialScenario } from '$lib/strategy/commercial';
  let {
    s,
    p,
    f,
    close,
  }: { s: Desk; p: CommercialProposal | null; f: FinancialScenario | null; close: () => void } =
    $props();
  let reason = $state('Updated assumptions'),
    error = $state(''),
    prices = $state<Record<string, string>>({}),
    query = $state('');
  function save(copy = false) {
    if (f) {
      for (const a of f.inputs) {
        if (prices[a.id] === undefined) continue;
        const v = prices[a.id].trim();
        a.price = fromMajor(v);
        if (v && !a.price) {
          error = 'Use a valid USD amount with at most two decimal places.';
          return;
        }
      }
    }
    if (p) {
      for (const key of ['setup', 'monthly', 'cap', 'loss'] as const) {
        const v = prices[key] === undefined ? p[key] : fromMajor(prices[key]);
        if (!v) {
          error = 'Enter all USD amounts.';
          return;
        }
        p[key] = v;
      }
    }
    const r = p ? saveProposal(s, p) : saveScenario(s, f!, reason, copy);
    report(s, r);
    if (r.ok) close();
    else error = r.reason;
  }
</script>

<dialog use:modal oncancel={close} aria-label="Economic editor">
  <header>
    <h2>{p ? 'Monetization proposal' : 'Assumption ledger'}</h2>
    <button onclick={close}>Discard edits</button>
  </header>
  {#if p}
    <label>Title<input aria-label="Proposal title" bind:value={p.title} /></label>
    <label
      >Request scope<select aria-label="Request scope" bind:value={p.intent}
        ><option>Investigation</option><option>Commercial pilot</option></select
      ></label
    >
    <p>
      {p.scenario} · {p.model} · {p.policy} · Investigation requests evidence only. The figures describe
      a possible pilot.
    </p>
    <div class="st-fields">
      {#each [['setup', 'Setup USD'], ['monthly', 'Monthly USD'], ['cap', 'Spending cap USD'], ['loss', 'Loss limit USD']] as const as pair}
        <label
          >{pair[1]}<input
            aria-label={pair[1]}
            value={prices[pair[0]] ?? decimal(p[pair[0]])}
            oninput={(ev) => (prices[pair[0]] = ev.currentTarget.value)}
          /></label
        >
      {/each}
      {#each [['hours', 'Setup hours'], ['ongoing', 'Hours per month'], ['months', 'Commitment months'], ['days', 'Pilot days']] as const as pair}
        <label
          >{pair[1]}<input
            type="number"
            min="0"
            aria-label={pair[1]}
            bind:value={p[pair[0]]}
          /></label
        >
      {/each}
    </div>
    <div class="me-pair">
      {#each [['offer', 'Minimum useful offer'], ['rationale', 'Strategic rationale'], ['criteria', 'Success criteria'], ['stop', 'Stop and falsification criteria'], ['trust', 'Trust guardrails'], ['risk', 'Critical assumptions'], ['alternative', 'Alternative investment']] as const as pair}
        <label
          >{pair[1]}<textarea aria-label={pair[1]} rows="2" bind:value={p[pair[0]]}
          ></textarea></label
        >
      {/each}
    </div>
    {#if !Object.keys(prices).length}<p>
        Modeled commitment · {usd(investment(p).total)} · {investment(p).hours} hours
      </p>{/if}
  {:else if f}
    <p>
      {ref(f)} · USD · {f.period.start} to {f.period.endExclusive} exclusive · Synthetic monthly model.
      Clear a quantity or price to record an unknown input.
    </p>
    <div class="st-fields">
      <label>Scenario title<input aria-label="Scenario title" bind:value={f.title} /></label><label
        >Revision note<input aria-label="Change note" bind:value={reason} /></label
      ><label>Find assumptions<input type="search" bind:value={query} /></label>
    </div>
    {#each f.inputs.filter((a) => (a.title + ' ' + a.source)
        .toLowerCase()
        .includes(query.toLowerCase())) as a}
      {@const m = f.models.find((z) => z.id === a.model)}
      <div class="st-card">
        <div class="st-fields">
          <div>
            <b>{a.title}</b><small
              >{ref(a)} · {a.kind} · {a.variable
                ? 'Variable'
                : a.kind === 'Expense'
                  ? 'Fixed'
                  : 'Modeled'} · {evidenceState(a, s.now.slice(0, 10))}</small
            >
            {#if m}<label><input type="checkbox" bind:checked={m.included} />Include in model</label
              >{/if}
          </div>
          <label
            >{a.unit}<input
              aria-label={a.title + ' quantity'}
              type="number"
              min="0"
              value={a.value ?? ''}
              oninput={(ev) => {
                a.value = ev.currentTarget.value === '' ? null : ev.currentTarget.valueAsNumber;
                a.origin = 'user-assumption';
                a.source = 'Local assumption / ' + a.id + ' · ' + ref(f);
                a.observedAt = s.now.slice(0, 10);
              }}
            /></label
          >
          <label
            >{m?.type === 'Platform' ? 'RPM' : 'Unit amount'} · USD<input
              aria-label={a.title + ' price'}
              value={prices[a.id] ?? (a.price ? decimal(a.price) : '')}
              oninput={(ev) => {
                const t = ev.currentTarget.value;
                prices[a.id] = t;
                a.price = fromMajor(t);
                a.origin = 'user-assumption';
                a.source = 'Local assumption / ' + a.id + ' · ' + ref(f);
                a.observedAt = s.now.slice(0, 10);
                a.availability = a.price ? 'available' : 'missing';
              }}
            /></label
          >
        </div>
        <details>
          <summary
            >{a.source} · {a.origin} · {a.classification} · {a.observedAt} to {a.validUntil}</summary
          >
          <p>{a.limitations} · Coverage {(m?.coverage ?? a.coverage).join(' / ')}</p>
          {#if m}<div class="me-pair">
              {#each [['value', 'Value mechanism'], ['need', 'Audience need'], ['free', 'Existing free value'], ['gap', 'Added value'], ['fulfillment', 'Fulfillment'], ['constraint', 'Trust constraint'], ['alternative', 'Free alternative']] as const as field}
                <label>{field[1]}<input bind:value={m[field[0]]} /></label>{/each}
              {#if m.type === 'Memberships'}<label
                  >Membership source<select
                    aria-label="Membership source"
                    value={m.coverage[0]}
                    onchange={(ev) => (m.coverage = [ev.currentTarget.value])}
                    ><option value="EXTERNAL-MEMBERS">External members</option><option
                      value="YT-MEMBERS">Included in RPM</option
                    ></select
                  ></label
                >{/if}
            </div>{/if}
        </details>
      </div>
    {/each}
    {@const preview = statement(s, f)}
    <p>
      Preview · {usd(preview.modeledRevenue)} modeled revenue · {usd(preview.specifiedCashCosts)} costs
      · {usd(preview.surplusAfterSpecifiedCosts)} surplus
    </p>
    {#if preview.blockingIssues.length}<p class="st-warn">
        {preview.blockingIssues.join(' · ')}
      </p>{/if}
  {/if}
  <footer>
    <span role="status" class="st-bad">{error}</span>
    {#if f}<button onclick={() => save(true)}>Clone scenario</button>{/if}
    <button class="st-primary" onclick={() => save()}>{p ? 'Save draft' : 'Save scenario'}</button>
  </footer>
</dialog>
