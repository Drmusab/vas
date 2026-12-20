<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import { clone, doctrine, modes, ref, report, type Context } from '$lib/strategy/domain';
  import { levels, type GrowthThesis } from '$lib/strategy/allocation';
  import {
    calculateAllocationSummary,
    currentPlan,
    duration,
    hours,
    hoursToMinutes,
    percent,
    sliceFor,
    used,
    validateAllocationPlan,
  } from '$lib/strategy/capacity';
  import {
    authorized,
    catalog,
    chosen,
    evaluateCommitmentEligibility,
    evaluateSunsetConditions,
    latestProposals,
    source,
  } from '$lib/strategy/allocation-rules';
  import {
    configureCapacity,
    moveCapacity,
    selectThesis,
    setParent,
    snapshot,
  } from '$lib/strategy/allocation-draft';
  import {
    advanceProposal,
    selectedProposal,
    validateCommitmentProposal,
  } from '$lib/strategy/allocation-workflow';
  import {
    buildCommitmentReviewHandoff,
    submitHandoff,
    validateHandoffScope,
  } from '$lib/strategy/allocation-handoffs';
  import { opportunityPin, sourceHref } from '$lib/analyze/growth-opportunities';
  import Reassessment from './Reassessment.svelte';
  import Landscape from './Landscape.svelte';
  import { compareStrategicAlternatives } from '$lib/strategy/landscape';
  import AllocationInspector from './AllocationInspector.svelte';
  import AllocationHistory from './AllocationHistory.svelte';
  import ThesisEditor from './ThesisEditor.svelte';
  import CommitmentDetails from './CommitmentDetails.svelte';
  let { q }: { q: Context } = $props();
  let s = $derived(q.s),
    a = $derived(s.allocation),
    d = $derived(s.draft.allocation),
    plan = $derived(d.plan),
    env = $derived(d.envelope),
    sum = $derived(calculateAllocationSummary(plan, a.missingEnvelope ? null : env)),
    valid = $derived(validateAllocationPlan(s, d)),
    base = $derived(currentPlan(s));
  let t = $derived(chosen(s) ?? d.theses[0]),
    row = $derived(t && sliceFor(plan, ref(t))),
    key = $derived(t?.opportunities.includes(a.opportunity) ? a.opportunity : t?.opportunities[0]),
    o = $derived(source(s, key)),
    check = $derived(t && evaluateCommitmentEligibility(q, d, t, key)),
    prop = $derived(selectedProposal(s)),
    approved = $derived(authorized(s)),
    live = $derived(approved.find((p) => p.opportunity === key)),
    packet = $derived(live && buildCommitmentReviewHandoff(s, live));
  let editing = $state<GrowthThesis | null>(null),
    dialog = $state(''),
    transfer = $state(0),
    to = $state(''),
    confirm = $state(false),
    capacity = $state(0),
    reserve = $state(0),
    issue = $state('');
  let rows = $derived(
    d.theses
      .filter(
        (z) =>
          (a.filter === 'All' ||
            sliceFor(plan, ref(z))?.children.some((c) => c.requested === a.filter)) &&
          [z.title, z.id, z.mechanism, ...z.opportunities.flatMap((k) => [k, source(s, k)?.title])]
            .join(' ')
            .toLowerCase()
            .includes(a.search.trim().toLowerCase()),
      )
      .sort((x, y) =>
        a.sort === 'Hours'
          ? sliceFor(plan, ref(y))!.minutes - sliceFor(plan, ref(x))!.minutes
          : a.sort === 'Level'
            ? x.requested.localeCompare(y.requested)
            : x.id.localeCompare(y.id),
      ),
  );
  function close() {
    dialog = '';
    issue = '';
  }
  function show(name: string) {
    dialog = name;
    issue = '';
    if (name === 'Allocation history') snapshot(s);
    if (name === 'Capacity and constraints') {
      capacity = hours(env?.availableMinutes ?? 0);
      reserve = hours(plan.reserveMinutes);
      transfer = 0;
      confirm = false;
      to = plan.slices.find((z) => z.id !== row?.id)?.id ?? '';
    }
  }
  function editThesis(fresh = false) {
    close();
    editing = fresh
      ? {
          ...clone(t),
          id: '',
          title: '',
          rationale: '',
          mechanism: '',
          value: '',
          need: '',
          opportunities: [],
          objectives: [],
          hypotheses: [],
          pillars: [],
          support: [],
          counter: [],
          requested: 'Explore',
          secondary: [],
          assumptions: '',
          criteria: '',
          cost: '',
          falsification: '',
          archived: false,
        }
      : clone(t);
  }
  function choose(z: GrowthThesis, k?: string) {
    selectThesis(s, z, k);
    close();
  }
  function openPacket(p: (typeof approved)[number]) {
    const z = d.theses.find((t) => t.opportunities.includes(p.opportunity));
    if (z) {
      choose(z, p.opportunity);
      show('Reviewed handoff');
    }
  }
  function submit() {
    if (!prop) return;
    const r = report(s, advanceProposal(q, prop));
    if (!r.ok) {
      issue = r.reason;
      return;
    }
    if (selectedProposal(s)?.status === 'Submitted') {
      close();
      s.mode = modes[0];
    }
  }
</script>

{#snippet inspector()}
  <AllocationInspector
    {q}
    {t}
    hide={() => {
      a.inspector = false;
      close();
    }}
    edit={() => editThesis()}
    {show}
  />
{/snippet}
<div class="go-work">
  <div class="st-row go-notice">
    <Icon name="layers" /><b>Analyze references · {catalog(s).length}</b><span
      >{plan.cycle} · Draft {ref(plan)} · {base
        ? 'Approved ' + ref(base)
        : 'No approved plan'}</span
    ><a href="/strategy/doctrine-positioning">Inspect doctrine ↗</a>
    <button class="st-push" onclick={() => (a.view = 'Evidence')}>Evidence view</button>
    {#if env}<button onclick={() => show('Analyze opportunities')}
        >Load Analyze opportunities</button
      >
      <button onclick={() => show('Allocation history')}>History & drafts</button>
      <button
        class:go-compact={a.inspector}
        onclick={() => {
          a.inspector = true;
          show('Opportunity Inspector');
        }}>Inspect opportunity</button
      >{/if}
  </div>
  {#if !env || !t || !row}<div class="st-card">
      <h2>Capacity unknown</h2>
      <p>
        No dedicated pool or scoped Analyze sample exists for this channel. Select AI Systems Lab in
        the AI Learning workspace to explore the December simulation.
      </p>
    </div>
  {:else}
    {#if !valid.ok}<div class="st-flash st-bad" role="alert">
        Allocation blocked · {valid.reason}
      </div>{/if}
    {#each approved as p}{@const fresh = evaluateSunsetConditions(s, p)}
      <div class="st-row st-card">
        <b>{p.decision} · {p.opportunity} · {duration(p.proposedTotalMinutes)} {p.requested}</b
        ><span class:st-warn={!fresh.ok}
          >{fresh.ok ? 'Approved · review by ' + p.reviewDue : 'Reassess · ' + fresh.reason}</span
        ><button class="st-push" onclick={() => openPacket(p)}>Review handoff</button>
      </div>{/each}
    {#each latestProposals(s).filter( (p) => ['Draft', 'Ready for Review', 'Submitted'].includes(p.status) ) as p}<div
        class="st-row"
      >
        <span class="st-pill">{p.status}</span>{ref(p)} · {p.opportunity} · {p.plan}<button
          onclick={() => {
            a.selectedProposal = ref(p);
            if (p.status === 'Submitted') s.mode = modes[0];
            else show('Commitment proposal');
          }}>Resume proposal</button
        >
      </div>{/each}
    <div class="go-layout" class:go-hidden={!a.inspector}>
      <div class="go-main">
        <div class="go-primary">
          <Panel prefix="st" title="Growth Allocation Canvas">
            {#snippet actions()}<button onclick={() => show('Capacity and constraints')}
                >Move hours</button
              >{/snippet}
            <div class="go-numbers">
              {#each [[sum.known ? duration(sum.availableMinutes) : 'Unknown', 'Monthly capacity', 'calendar'], [duration(sum.allocatedMinutes), 'Allocated · ' + percent(sum.utilizationRatio), 'layers'], [duration(plan.reserveMinutes), 'Protected reserve', 'shield']] as stat}
                <div>
                  <Icon name={stat[2]} size={21} />
                  <div><strong>{stat[0]}</strong><small>{stat[1]}</small></div>
                </div>{/each}
            </div>
            <div class="st-row go-filters">
              <input
                type="search"
                aria-label="Filter theses"
                placeholder="Find a thesis or opportunity"
                bind:value={a.search}
              /><select aria-label="Request filter" bind:value={a.filter}
                >{#each ['All', ...levels] as level}<option>{level}</option>{/each}</select
              ><select aria-label="Allocation sort" bind:value={a.sort}
                >{#each ['Thesis', 'Hours', 'Level'] as option}<option>{option}</option
                  >{/each}</select
              >
            </div>
            <div class="go-scroll">
              <table class="go-table">
                <thead
                  ><tr
                    ><th>Growth initiative</th><th>Hours</th><th>Share of capacity</th><th
                      >Requested</th
                    ></tr
                  ></thead
                >
                <tbody
                  >{#each rows as z (z.id)}
                    {@const x = sliceFor(plan, ref(z))!}
                    {@const share =
                      sum.known && sum.availableMinutes ? x.minutes / sum.availableMinutes : null}
                    <tr class:go-current={z === t}
                      ><td
                        ><button class="go-pick" aria-pressed={z === t} onclick={() => choose(z)}
                          ><Icon name="layers" /><span
                            >{z.title}<small>{z.id} · {duration(x.minutes - used(x))} free</small
                            ></span
                          ></button
                        ></td
                      >
                      <td
                        ><input
                          type="number"
                          aria-label={z.id + ' hours'}
                          min="0"
                          step="0.25"
                          value={hours(x.minutes)}
                          onchange={(e) => {
                            report(
                              s,
                              setParent(
                                s,
                                x.id,
                                hoursToMinutes(e.currentTarget.valueAsNumber) ?? -1,
                              ),
                            );
                            e.currentTarget.value = String(hours(x.minutes));
                          }}
                        /></td
                      >
                      <td
                        ><div class="go-bar">
                          <span><i style:width={Math.min(100, (share ?? 0) * 100) + '%'}></i></span
                          >{percent(share)}
                        </div></td
                      ><td
                        ><span class="st-pill" class:st-warn={z.requested === 'Validate'}
                          >{z.requested}</span
                        ></td
                      ></tr
                    >
                  {:else}<tr
                      ><td colspan="4"
                        >No matches. <button
                          onclick={() => {
                            a.filter = 'All';
                            a.search = '';
                          }}>Clear filters</button
                        ></td
                      ></tr
                    >{/each}</tbody
                >
              </table>
            </div>
            <div class="st-row">
              <b>Remaining {sum.known ? duration(sum.remainingMinutes) : 'Unknown'}</b><span
                class:st-bad={!valid.ok}
                class:st-good={valid.ok}
                >Headroom {sum.known ? duration(sum.allocatableHeadroomMinutes) : 'Unknown'}</span
              ><button class="st-push" onclick={() => show('Allocation history')}
                >Save / compare</button
              >
            </div>
          </Panel>
          <Landscape {q} />
        </div>
        <div class="go-middle">
          <Panel prefix="st" title="Growth Thesis Builder" icon="file"
            >{#snippet actions()}<button onclick={() => editThesis(true)}>+ New</button>{/snippet}
            <div class="go-stack">
              {#each rows as z}
                <button class="go-card" aria-pressed={t === z} onclick={() => choose(z)}
                  ><span class="st-row"
                    ><span class="st-pill">{z.id}</span><b
                      >{z.archived ? 'Archived · ' : ''}{z.title}</b
                    ></span
                  ><span>{z.rationale}</span><small
                    >{z.opportunities.map((k) => k.split('@')[0]).join(' · ')} · {z.requested}</small
                  ></button
                >
              {/each}
            </div>
            <button onclick={() => editThesis()}>Edit selected thesis</button>
          </Panel>
          <Panel prefix="st" title="Commitment Ladder" icon="chart">
            <small>Opportunity requests · {t.id}</small>
            {#each levels as level}
              <div class="go-rung">
                <span class="st-pill">{level}</span>
                <div>
                  {#each row.children.filter((c) => c.requested === level) as child}<button
                      aria-pressed={key === child.opportunity}
                      onclick={() => choose(t, child.opportunity)}
                      >{source(s, child.opportunity)?.title} · {duration(child.minutes)}</button
                    >{:else}<small>No request</small>{/each}
                </div>
              </div>
            {/each}
            <button class="st-primary" onclick={() => show('Opportunity Inspector')}
              >Inspect request →</button
            ></Panel
          >
          <Panel prefix="st" title="Opportunity Relationships" icon="network">
            {#each a.relations.filter((r) => [r.source, r.target].includes(key)) as r}
              <button class="go-card" onclick={() => show('Relationship evidence')}
                ><b
                  >{r.source.split('@')[0]}
                  {r.direction === 'Both' ? '↔' : '→'}
                  {r.target.split('@')[0]}</b
                ><span class="st-row"
                  ><span class="st-pill" class:st-warn={r.kind.includes('conflict')}>{r.kind}</span
                  ><small>{r.status}</small></span
                ><small>{r.reason}</small></button
              >
            {:else}<small>No relationship recorded for this opportunity.</small>{/each}
            <button onclick={() => show('Relationship evidence')}>All relationships</button>
          </Panel>
        </div>
      </div>
      {#if a.inspector}<aside class="go-inspector">{@render inspector()}</aside>{/if}
    </div>
    <Panel prefix="st" title="Allocation Constraints / Capacity Guard" icon="shield"
      >{#snippet actions()}<button onclick={() => show('Capacity and constraints')}
          >Capacity settings</button
        >{/snippet}
      <div class="go-dock">
        {#each [['Available', sum.known ? duration(sum.availableMinutes) : 'Unknown'], ['Reserve / deficit', duration(plan.reserveMinutes) + ' / ' + (sum.known ? duration(sum.reserveDeficitMinutes) : 'Unknown')], ['Headroom', sum.known ? duration(sum.allocatableHeadroomMinutes) : 'Unknown'], ['Creator bandwidth', sum.known ? duration(sum.availableMinutes - plan.reserveMinutes) : 'Unknown'], ['Concurrent requests', sum.count + ' / ' + (env.maximumConcurrent ?? '—')], ['Doctrine', ref(doctrine(s))], ['Eligibility', check.ok ? 'Reviewable' : 'Blocked']] as item}<div
          >
            <small>{item[0]}</small><b>{item[1]}</b>
          </div>{/each}
      </div>
      <small
        >{env.sourceKind} · {env.sourceRef} · {env.limitations} Execution reservations unknown.</small
      >
    </Panel>
    <button class="st-foot" onclick={() => show('Allocation history')}
      ><Icon name="timeline" /><b>Commitment History / Allocation Log</b><span class="st-pill"
        >{ref(plan)}</span
      >{plan.summary}<span class="st-push">{a.approved.length} approved revisions →</span></button
    >
  {/if}
</div>
{#if editing}<ThesisEditor {s} t={editing} close={() => (editing = null)} />
{:else if dialog === 'Allocation history'}<AllocationHistory {q} {close} />
{:else if dialog && env && row}
  <dialog
    use:modal
    onclose={close}
    aria-label={dialog}
    class:go-drawer={dialog === 'Opportunity Inspector'}
  >
    <header>
      <h2>{dialog}</h2>
      <button onclick={close}>Close</button>
    </header>
    {#if dialog === 'Opportunity Inspector'}{@render inspector()}
    {:else if dialog === 'Capacity and constraints'}
      <p>{ref(env)} · {env.sourceKind} · {env.sourceRef} · {env.pool} · {env.cycle}</p>
      <small>{env.observedAt} → {env.expiresAt} · {env.limitations}</small>
      <div class="st-fields">
        <label
          >Available hours · scenario assumption<input
            aria-label="Scenario hours"
            type="number"
            min="0"
            bind:value={capacity}
          /></label
        ><label
          >Protected hours<input
            type="number"
            min={hours(env.minimumReserveMinutes)}
            bind:value={reserve}
          /></label
        ><button
          onclick={() => {
            const r = report(
              s,
              configureCapacity(s, hoursToMinutes(capacity) ?? -1, hoursToMinutes(reserve) ?? -1),
            );
            issue = r.reason;
          }}>Apply assumption</button
        >
      </div>
      <h3>Move unassigned hours from {t.title} · {duration(row.minutes - used(row))} available</h3>
      <div class="st-fields">
        <label
          >To thesis<select aria-label="Transfer destination" bind:value={to}
            >{#each d.theses.filter((z) => z !== t) as z}<option value={'SL-' + z.id}
                >{z.title}</option
              >{/each}</select
          ></label
        ><label
          >Move hours<input
            aria-label="Transfer hours"
            type="number"
            min="0"
            bind:value={transfer}
          /></label
        ><button
          disabled={!confirm}
          onclick={() => {
            const r = report(
              s,
              moveCapacity(s, row!.id, to, hoursToMinutes(transfer) ?? -1, confirm),
            );
            if (r.ok) close();
            else issue = r.reason;
            confirm = false;
          }}>Confirm transfer</button
        >
      </div>
      <label
        ><input type="checkbox" bind:checked={confirm} />Reduce {t.title} by {transfer} hours</label
      >
      <h3>Simulation only</h3>
      <div class="st-fields">
        {#each ['rights', 'production', 'governance'] as const as k}<label
            >{k}<select aria-label={k} bind:value={a[k]}
              >{#each ['Allowed', 'Unknown', 'Denied'] as status}<option>{status}</option
                >{/each}</select
            ></label
          >{/each}
        <label><input type="checkbox" bind:checked={a.missingEnvelope} />Missing capacity</label>
        <label
          ><input
            type="checkbox"
            checked={!!a.withdrawn}
            onchange={(e) => (a.withdrawn = e.currentTarget.checked ? key : '')}
          />Withdraw {a.withdrawn || key}</label
        >
      </div>
    {:else if dialog === 'Analyze opportunities'}
      <p>{s.workspaceId} · {s.channelRef} · Read-only V16 samples</p>
      {#each catalog(s) as z}{@const owner = d.theses.find((r) =>
          r.opportunities.includes(opportunityPin(z)),
        )}
        <div class="st-line">
          <a href={sourceHref(z)}>{opportunityPin(z)} ↗</a>
          <div><b>{z.title}</b><small>{z.evidenceStatus} · {z.limitations.join(' ')}</small></div>
          <div class="st-row">
            {#if owner}<button onclick={() => choose(owner, opportunityPin(z))}
                >Inspect {owner.id}</button
              >{/if}
            <button
              disabled={owner === t}
              onclick={() => {
                editThesis();
                editing?.opportunities.push(opportunityPin(z));
              }}>Add to {t.id}</button
            >
          </div>
        </div>
      {/each}
    {:else if dialog === 'Commitment proposal' && prop}
      <CommitmentDetails {q} p={prop} />
      <footer>
        <span>Plan and evidence are checked again at review.</span><button
          class="st-primary"
          disabled={!validateCommitmentProposal(q, prop).ok}
          onclick={submit}
          >{prop.status === 'Draft'
            ? 'Mark ready for review'
            : 'Submit to Growth Command Center'}</button
        >
      </footer>
    {:else if dialog === 'Eligibility and evidence'}
      <p>{o?.description} · {o?.updatedAt} · {o?.evidenceStatus}</p>
      <p>
        {o?.limitations.join(' ')} · Support {t.support.join(', ') || 'Unknown'} · Counterevidence {t.counter.join(
          ', ',
        ) || 'None linked'}
      </p>
      <p>{t.assumptions} Reconsider if {t.falsification} · {t.criteria}</p>
      {#each check.gates as g}<div class="st-line">
          <strong>{g.name} · {g.status}</strong><span>{g.reason}</span><small
            >{g.owner} · {g.requirement} · {g.evidence.join(', ')}</small
          >
        </div>{/each}
      <h3>Skill references · No runtime execution</h3>
      {#each check.skills as z}<div class="st-line">
          <b>{z.optional ? 'Optional' : 'Required'}</b><span>{z.id} · {z.lifecycle}</span><small
            >{z.ready ? 'Available for simulation' : 'Unavailable'} · {z.authorization} · {z.compatible
              ? 'Compatible'
              : 'Check version'} · {z.simulated}</small
          >
        </div>{/each}
      <a href="/pre-production/research/sources-evidence">Request evidence in Research Lab ↗</a>
    {:else if dialog === 'Relationship evidence'}
      {#each a.relations as r}<div class="st-card">
          <b>{r.source} {r.direction === 'Both' ? '↔' : '→'} {r.target} · {r.kind} · {r.status}</b>
          <p>{r.reason}</p>
          <small
            >{r.channelRef} · {r.pool} · {r.evidence.join(', ') || 'No supporting observation'} · {r.limit}</small
          >
          {#if r.kind === 'Prerequisite'}<label
              ><input type="checkbox" value={r.source} bind:group={a.completed} />Simulate reviewed
              prerequisite completion</label
            >{/if}
        </div>{/each}
    {:else if dialog === 'Compare alternatives'}
      {@const comparison = compareStrategicAlternatives(q, [
        t,
        ...d.theses.filter((z) => z.id === a.alt && z !== t),
        ...d.theses
          .filter((z) => z.id !== t.id && z.id !== a.alt)
          .reverse()
          .slice(0, 1),
      ])}
      <label
        >Alternative<select aria-label="Alternative thesis" bind:value={a.alt}
          >{#each d.theses.filter((z) => z !== t) as z}<option value={z.id}>{z.title}</option
            >{/each}</select
        ></label
      >
      <p>
        After this draft · {sum.known ? duration(sum.remainingMinutes) : 'Unknown'} remaining · {duration(
          plan.reserveMinutes,
        )} protected · {sum.known ? duration(sum.allocatableHeadroomMinutes) : 'Unknown'} headroom
      </p>
      {#if sum.reserveDeficitMinutes}<p class="st-bad">
          Reduce allocations by {duration(sum.reserveDeficitMinutes)}, defer the intervention or
          review a new capacity assumption.
        </p>{/if}
      <div class="st-fields">
        {#each comparison.options as z}<div class="st-card">
            <b>{z.title}</b>{#each z.rows as pair}<div class="go-section">
                <small>{pair[0]}</small>{pair[1]}
              </div>{/each}
          </div>{/each}
      </div>
      <p>
        Shared scenario · {ref(comparison.scenario)} · {comparison.scenario.currency}
        {comparison.contribution ?? 'Unknown'} conditional contribution for {comparison.scenario
          .period} · {comparison.scenario.limitations}
      </p>
    {:else if dialog === 'Reviewed handoff' && live && packet}
      {@const v = validateHandoffScope(q, packet)}
      <Reassessment {q} p={live} {show} />
      <p>{packet.id} · Simulated packet · {packet.receiver} → {packet.execution}</p>
      {#each Object.entries(packet) as pair}<div class="st-pair">
          <b>{pair[0]}</b><span>{String(pair[1])}</span>
        </div>{/each}
      <footer>
        <span class:st-warn={!v.ok}>{v.reason}</span><button
          disabled={!v.ok}
          class="st-primary"
          onclick={() => {
            if (report(s, submitHandoff(q, packet!)).ok) {
              close();
              if (live?.receiving === 'Growth Playbooks') s.mode = modes[2];
            }
          }}>Submit simulated handoff</button
        >
      </footer>
    {/if}
    {#if issue}<p role="status">{issue}</p>{/if}
  </dialog>{/if}
