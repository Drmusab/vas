<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { modal } from '$lib/components/shared/modal';
  import {
    ChartNoAxesCombined,
    Layers,
    Users,
    Handshake,
    BookOpen,
    Link,
    Briefcase,
    Coins,
    TrendingUp,
  } from 'lucide-svelte';
  import { clone, ref, report, modes, type Context } from '$lib/strategy/domain';
  import { usd, percent } from '$lib/shared/economics/money';
  import {
    kinds,
    lifecycle,
    type Kind,
    type CommercialProposal,
    type FinancialScenario,
  } from '$lib/strategy/commercial';
  import {
    currentModel,
    selected,
    focused,
    statement,
    units,
    investment,
    breakEven,
  } from '$lib/strategy/commercial-selectors';
  import { createModel, proposalDraft, selectScenario } from '$lib/strategy/commercial-revisions';
  import {
    evaluateMonetizationReadiness,
    statusFor,
    decisionFor,
    submitCommercial,
    destinationsFor,
    prepareCommercialRequest,
    handoffCommercial,
  } from '$lib/strategy/commercial-review';
  import { samples, evidenceFor } from '$lib/strategy/commercial-evidence';
  import CommercialRisk from './CommercialRisk.svelte';
  import CommercialValue from './CommercialValue.svelte';
  import CommercialLab from './CommercialLab.svelte';
  import CommercialEditor from './CommercialEditor.svelte';
  let { q }: { q: Context } = $props();
  let s = $derived(q.s),
    e = $derived(s.economy),
    f = $derived(selected(s)),
    m = $derived(currentModel(s)),
    p = $derived(focused(s));
  let dialog = $state(''),
    target = $state(''),
    title = $state(''),
    type = $state<Kind>('Education'),
    value = $state(''),
    error = $state('');
  let draft = $state<CommercialProposal | null>(null),
    scenario = $state<FinancialScenario | null>(null),
    drawer = $state(false);
  const icons = [ChartNoAxesCombined, Users, Handshake, BookOpen, Link, Briefcase];
  function close() {
    dialog = '';
    draft = null;
    scenario = null;
    error = '';
    drawer = false;
  }
  function edit() {
    close();
    scenario = clone(selected(s)!);
  }
  function proposal(previous?: CommercialProposal) {
    close();
    draft = proposalDraft(s, previous);
    if (!draft) s.notice = 'This scenario lacks the linked model. Select its original scenario.';
  }
  function create() {
    const r = report(s, createModel(s, type, title, value));
    if (r.ok) {
      close();
      title = value = '';
      edit();
    } else error = r.reason;
  }
  function choose(id: string) {
    e.model = id;
    dialog = 'Model details';
  }
  function submit(z: CommercialProposal) {
    close();
    report(s, submitCommercial(q, z));
  }
</script>

{#if f && m}
  {@const x = statement(s, f)}
  {@const u = units(s, f)}
  {@const pilot = p ?? proposalDraft(s)!}
  {@const g = evaluateMonetizationReadiness(s, pilot)}
  {@const sum = investment(pilot)}
  {@const state = p ? statusFor(s, p) : 'Preview'}
  {@const be = breakEven(s, f)}
  {@const models = f.models.filter(
    (z) =>
      (e.filter === 'All' || e.filter === z.lifecycle) &&
      (z.title + ' ' + z.value).toLowerCase().includes(e.query.toLowerCase()),
  )}
  {#snippet inspector()}
    <Panel prefix="st" title="Economic Decision Inspector" icon="layers">
      {#snippet actions()}<button
          onclick={() => {
            e.collapsed = true;
            close();
          }}>Hide</button
        >{/snippet}
      {#if e.proposals.length}<select aria-label="Proposal" bind:value={e.focus}
          ><option value="">New proposal preview</option>{#each e.proposals as z}<option
              value={ref(z)}>{ref(z)} · {statusFor(s, z)}</option
            >{/each}</select
        >{/if}
      <div class="me-title"><strong>{pilot.title}</strong><span class="st-pill">{state}</span></div>
      <small>{pilot.intent} · {pilot.scenario} · {pilot.model}</small>
      <div class="me-box">
        <b>Strategic rationale</b>
        <p>{pilot.rationale}</p>
        <small>{pilot.offer}</small>
      </div>
      <div class="me-box">
        <b>Financial commitment · modeled</b>
        {#each [['Setup', usd(pilot.setup)], ['Monthly operation', usd(pilot.monthly)], ['Total · ' + pilot.months + ' months', usd(sum.total)], ['Investment cap', usd(pilot.cap)], ['Acceptable loss', usd(pilot.loss)]] as row}<div
            class="me-line"
          >
            <span>{row[0]}</span><strong>{row[1]}</strong>
          </div>{/each}
      </div>
      <div class="me-box">
        <div class="me-line"><b>Creator capacity</b><b>{sum.hours} h</b></div>
        <p>{pilot.hours} h setup + {pilot.ongoing} h monthly · {pilot.days} days</p>
      </div>
      <div class="me-box">
        <b>Critical uncertainty</b>
        <p>{pilot.risk}</p>
        <b>Alternative</b>
        <p>{pilot.alternative}</p>
      </div>
      <details class="me-box">
        <summary>Evidence & capabilities · {g.skills.length}</summary>
        <p>{pilot.proofRef} · {pilot.capacityRef}</p>
        <p>{pilot.registryRef} · Simulated planning access only</p>
        {#each g.skills as skill}<small
            >{skill.id} · {skill.lifecycle} · {skill.ready ? 'Mapped' : 'Unavailable'}</small
          >{/each}<button onclick={() => (dialog = 'Readiness')}>Inspect evidence</button>
      </details>
      <details class="me-box">
        <summary>Criteria, trust & stop conditions</summary>
        <p>{pilot.criteria} {pilot.trust} {pilot.stop}</p>
        <small>{pilot.assumptions.join(' · ')}</small>
      </details>
      <div class="me-box">
        <b>Recommended handoff</b>
        <p>{destinationsFor(pilot).join(' · ')}</p>
        <small
          >{pilot.intent === 'Investigation'
            ? 'Evidence requests only. No commercial launch.'
            : 'Planning only. No authority to spend.'}</small
        >
      </div>
      {#if pilot.intent === 'Investigation'}<small class="st-warn"
          >Commercial pilot requires separate review and capacity checks.</small
        >{/if}
      {#if !g.ok}<small class="st-warn"
          >{g.checks
            .filter((z) => z.required && z.state !== 'Pass')
            .map((z) => z.title)
            .join(' · ')} require review</small
        >{/if}
      <div class="st-row">
        <button class="st-primary" onclick={() => proposal()}>Create proposal</button>
        {#if p}
          {#if state !== 'Superseded'}<button onclick={() => proposal(p)}>Revise</button>{/if}
          {#if state === 'Draft'}<button disabled={!g.ok} onclick={() => submit(p)}
              >Submit for review</button
            >
          {:else if state === 'Submitted'}<button
              onclick={() => {
                e.review = ref(p);
                s.mode = modes[0];
              }}>Open review</button
            >
          {:else if state === 'Approved'}<button
              onclick={() => {
                target = destinationsFor(p)[0];
                dialog = 'Handoff';
              }}>Review handoff</button
            >
            <small>{decisionFor(s, p)?.authority}</small>{/if}
        {/if}
        <button onclick={() => (dialog = 'Economic history')}>History</button>
      </div>
    </Panel>
  {/snippet}
  {#snippet unitTable(detail: boolean)}
    <div class="me-table">
      <table>
        <thead
          ><tr
            ><th>Initiative</th><th>Revenue</th><th>Costs</th>{#if detail}<th>AI included</th><th
                >Contribution</th
              >{/if}<th>Surplus</th><th>Hours</th><th>Per hour</th></tr
          ></thead
        ><tbody>
          {#each [...u.rows]
            .sort( (a, b) => (e.sort === 'Initiative' ? 0 : (b.surplus?.minorUnits ?? 0) - (a.surplus?.minorUnits ?? 0)) )
            .slice(0, detail ? 7 : 3) as row}
            <tr
              ><td
                >{row.title}{#if detail}<small>{row.kind} · {row.role}</small>{/if}</td
              ><td>{usd(row.income)}</td><td>{usd(row.cost)}</td>{#if detail}<td>{usd(row.ai)}</td
                ><td>{usd(row.contribution)}</td>{/if}<td
                class:st-bad={(row.surplus?.minorUnits ?? 0) < 0}>{usd(row.surplus)}</td
              ><td>{row.minutes === null ? 'Unknown' : row.minutes / 60}</td><td>{usd(row.rate)}</td
              ></tr
            >
          {/each}</tbody
        >
      </table>
    </div>
  {/snippet}
  <div class="me-work">
    <div class="st-row me-controls">
      <select
        aria-label="Scenario revision"
        value={e.selected}
        onchange={(ev) => selectScenario(s, ev.currentTarget.value)}
        >{#each [...e.snapshots].reverse() as z}<option value={ref(z)}>{z.title} · {ref(z)}</option
          >{/each}</select
      >
      <select
        aria-label="Demo evidence"
        value={e.proof}
        onchange={(ev) => (e.proof = samples[ev.currentTarget.selectedIndex])}
        >{#each samples as opt}<option value={opt}>Demo · {opt}</option>{/each}</select
      >
      <small>{f.period.start} to {f.period.endExclusive} exclusive · Modeled USD</small>
      <button class="st-push" onclick={edit}>Edit assumptions</button><button
        onclick={() => (e.episode = true)}>Episode calculator</button
      >
      <button
        class="me-toggle"
        class:show={e.collapsed}
        onclick={() => {
          e.collapsed = false;
          drawer = true;
          dialog = 'Inspector';
        }}>Decision inspector</button
      >
    </div>
    {#if x.blockingIssues.length}<div class="st-flash st-warn">
        {x.blockingIssues.join(' · ')}
      </div>{/if}
    <div class="me-grid" class:wide={e.collapsed}>
      <div class="me-main">
        <div class="me-top">
          <Panel prefix="st" title="Revenue Architecture" icon="layers">
            {#snippet actions()}<button onclick={() => (dialog = 'Revenue catalog')}
                >Search & compare</button
              > <button onclick={() => (dialog = 'New model')}>+ Model</button>{/snippet}
            <div class="me-metrics">
              {#each [['Modeled revenue', usd(x.modeledRevenue)], ['Specified costs', usd(x.specifiedCashCosts)], ['Specified surplus', usd(x.surplusAfterSpecifiedCosts)]] as item, i}
                {@const Glyph = [Coins, Layers, TrendingUp][i]}
                <button
                  class:loss={i === 2 && (x.surplusAfterSpecifiedCosts?.minorUnits ?? 0) < 0}
                  onclick={() => (dialog = 'Economic summary')}
                  ><Glyph size={21} /><span>{item[0]}<strong>{item[1]}</strong></span></button
                >
              {/each}
            </div>
            <div class="me-line">
              <span>Margin <b>{x.margin === null ? 'Unknown' : x.margin + '%'}</b></span><span
                >Creator time <b>{usd(x.creatorTimeCost)}</b></span
              ><span>Economic surplus <b>{usd(x.economicSurplus)}</b></span>
            </div>
            <div class="me-cards">
              {#each models.slice(0, 6) as z}
                {@const Icon = icons[f.models.indexOf(z)] ?? BookOpen}
                {@const row = x.income.find((a) => a.id === 'INC-' + z.id)}
                {@const share = percent(row?.amount ?? null, x.modeledRevenue)}
                <button aria-pressed={m.id === z.id} onclick={() => choose(z.id)}
                  ><Icon size={17} /><b>{z.title}</b><small>{z.lifecycle}</small><strong
                    >{row ? usd(row.amount) : 'Excluded'}</strong
                  ><small>{share === null ? 'No share' : share + '%'}</small></button
                >
              {:else}<button onclick={() => (dialog = 'Revenue catalog')}
                  >No matches · adjust filters</button
                >{/each}
            </div>
          </Panel>
          <Panel prefix="st" title="Monetization Readiness" icon="shield">
            {#snippet actions()}<button onclick={() => (dialog = 'Readiness')}>All checks</button
              >{/snippet}
            {#each g.checks
              .filter( (z) => ['Platform eligibility', 'Rights & licensing', 'Payout setup', 'Demand validation', 'Strategic capacity', 'Trust boundary'].includes(z.title) )
              .slice(0, 6) as z}
              <div class="me-line">
                <b>{z.title}</b><span
                  class:st-good={z.state === 'Pass'}
                  class:st-warn={z.state !== 'Pass'}>{z.state}</span
                >
              </div>{/each}
            <small
              >{g.ok ? 'Eligible for ' + pilot.intent.toLowerCase() + ' review' : 'Review blocked'} ·
              separate human decision required</small
            >
          </Panel>
        </div>
        <CommercialLab {s} {f} {edit} summary={() => (dialog = 'Economic summary')} />
        <div class="me-pair">
          <CommercialValue {s} {m} {edit} prepare={() => proposal()} />
          <Panel prefix="st" title="Content Unit Economics" icon="layers">
            {#snippet actions()}<button onclick={() => (dialog = 'Attribution')}
                >All initiatives</button
              >{/snippet}
            {@render unitTable(false)}
            <small
              >Monthly USD · allocated by rule · specified costs include AI · {usd(u.residual)} unattributed</small
            >
          </Panel>
        </div>
        <CommercialRisk {s} {f} {pilot} />
      </div>
      {#if !e.collapsed}<aside>{@render inspector()}</aside>{/if}
    </div>
  </div>
  {#if draft || scenario}<CommercialEditor {s} p={draft} f={scenario} {close} />
  {:else if dialog}
    <dialog use:modal oncancel={close} aria-label={dialog}>
      <header>
        <h2>{dialog}</h2>
        <button onclick={close}>Close</button>
      </header>
      {#if dialog === 'Inspector' && drawer}{@render inspector()}
      {:else if dialog === 'Attribution'}
        <select aria-label="Unit sort" bind:value={e.sort}
          ><option>Initiative</option><option>Surplus</option></select
        >
        {@render unitTable(true)}
        <p>
          Monthly USD · allocated by rule across distinct initiatives. Contribution deducts variable
          costs. Surplus uses all specified costs. Rates use allocated creator hours. Research also
          supports long-term reuse.
        </p>
        <p>
          {usd(u.residual)} unallocated revenue. {u.valid
            ? 'Allocations reconcile.'
            : 'Incomplete or incompatible allocations.'}
        </p>
        {#each u.allocations as a}<details>
            <summary
              >{a.id} · {a.split[0].sourceRef} · remaining {usd(a.validation.residual)}</summary
            >
            {#each a.split as z}<small
                >{z.target} · {z.rule} · {z.period.start} · {usd(z.amount)}</small
              >{/each}
          </details>{/each}
      {:else if dialog === 'Revenue catalog'}
        <div class="st-fields">
          <input
            aria-label="Find revenue"
            type="search"
            placeholder="Search models"
            bind:value={e.query}
          /><select aria-label="Lifecycle" bind:value={e.filter}
            ><option>All</option>{#each lifecycle as name}<option>{name}</option>{/each}</select
          >
          <button
            onclick={() => {
              e.filter = 'All';
              e.query = '';
            }}>Clear filters</button
          >
        </div>
        {#each models as z}<button class="me-line" onclick={() => choose(z.id)}
            ><b>{z.title}</b><span>{z.lifecycle} · {z.recurrence}</span><span
              >{z.included
                ? usd(x.income.find((a) => a.id === 'INC-' + z.id)?.amount ?? null)
                : 'Excluded'}</span
            ></button
          >{:else}<p>No matching models.</p>{/each}
      {:else if dialog === 'Model details'}
        <h3>{m.title} · {ref(m)}</h3>
        <p>{m.value}</p>
        <p>{m.need} · {m.free} → {m.gap} · {m.fulfillment}</p>
        <p>{m.constraint} · Alternative · {m.alternative}</p>
        <p>
          {m.lifecycle} · {m.recurrence} · {m.included ? 'Modeled only' : 'Excluded'} · Eligibility requires
          evidence
        </p>
        <p>{m.audience} · {m.objective} · {m.policy}</p>
        <p>Evidence · {m.evidence} · {m.eligibility}</p>
        <p>Coverage · {m.coverage.join(' · ')}</p>
        <div class="st-row">
          <button onclick={edit}>Edit assumptions</button><button onclick={() => proposal()}
            >Prepare proposal</button
          >
        </div>
      {:else if dialog === 'New model'}
        <label
          >Model type<select bind:value={type}
            >{#each kinds as item}<option>{item}</option>{/each}</select
          ></label
        >
        <label>Title<input aria-label="Model title" bind:value={title} /></label><label
          >Additional value<textarea aria-label="Additional value" bind:value></textarea></label
        >
        <p>Drafts start excluded. Review coverage before including a new source.</p>
        <button onclick={create}>Save candidate</button>
      {:else if dialog === 'Readiness'}
        <p>{pilot.title} · {pilot.intent} · {e.proof} · {pilot.scenario}</p>
        <p>
          {evidenceFor(s).id} · {evidenceFor(s).source} · Valid before {evidenceFor(s).validUntil}
        </p>
        <p>
          Demo reviews apply to the original digital product offer only. Never authorizes execution.
        </p>
        {#each g.checks as z}<div class="st-line">
            <strong>{z.state}</strong><b>{z.title} · {z.required ? 'Required' : 'Advisory'}</b><span
              >{z.detail}<small>{z.source}</small></span
            >
          </div>{/each}
      {:else if dialog === 'Economic summary'}
        <p>{f.title} · {f.period.start} · USD · {f.summary}</p>
        {#each [...x.income, ...x.costs] as row}<div class="me-line">
            <b>{row.sourceRef}</b><span>{row.coverageKeys.join(', ')}</span><span
              >{usd(row.amount)}</span
            >
          </div>{/each}
        <p>
          Break-even · {be.views ?? 'Unavailable'} eligible views after other income, assuming constant
          RPM and fixed expenses. Alternatively {be.units ?? 'unavailable'} packs alone at constant net
          proceeds with all monthly expenses held fixed. If fulfillment and support instead scale with
          packs at {usd(be.perPack)} each, break-even is {be.variableUnits ?? 'unavailable'} packs. All
          other specified costs stay fixed.
        </p>
        <p>
          Estimated streams only. Finalized revenue, receivables, cash receipts, cash paid and cash
          flow are unavailable. The model deducts specified expenses, then unpaid creator time.
        </p>
        {#each x.warnings as w}<p class="st-warn">{w}</p>{/each}
      {:else if dialog === 'Economic history'}
        {#each [...e.snapshots].reverse() as z}<button
            class="me-line"
            onclick={() => {
              selectScenario(s, ref(z));
              close();
            }}
            >{ref(z)} · {z.title}<span>{z.summary} · {usd(statement(s, z).modeledRevenue)}</span
            ></button
          >{/each}
        {#each e.proposals as z}<p>
            {ref(z)} · {z.title} · {statusFor(s, z)} · {z.scenario} · {decisionFor(s, z)?.reason ??
              'No decision'}
            {#if decisionFor(s, z)}· {ref(decisionFor(s, z)!)} · {decisionFor(s, z)?.reviewer}{/if}
          </p>{/each}
        {#each e.requests as h}<small>{h.id} · {h.status} · {h.authority}</small>{/each}
      {:else if dialog === 'Handoff' && p}
        {@const h = prepareCommercialRequest(s, p, target)}
        <select aria-label="Economic destination" bind:value={target}
          >{#each destinationsFor(p) as destination}<option>{destination}</option>{/each}</select
        >
        {#if h}<p>{h.payloadSummary}</p>
          <p>{h.authority} · {h.scenario} · {h.sourceEntityRef}</p>
          <small>{h.assumptions.join(' · ')}</small>
          {#if e.requests.some((z) => z.id === h.id)}<p>Already proposed · {h.id}</p>{:else}<button
              onclick={() => (error = report(s, handoffCommercial(s, p, h)).reason)}
              >Submit simulated request</button
            >{/if}
        {:else}<p>
            Changed evidence or revision. Revise the proposal and request a new decision.
          </p>{/if}
      {/if}
      {#if error}<p role="status">{error}</p>{/if}
    </dialog>{/if}
{:else}<div class="st-card">
    <h2>No scoped financial sample</h2>
    <p>Choose AI Learning and AI Systems Lab for the December demonstration.</p>
    <button onclick={() => (e.episode = true)}>Episode calculator</button>
  </div>{/if}
