<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import { learningSamples, learningHref } from '$lib/analyze/intervention-references';
  import { clone, ref, report, activeObjectives, type Context } from '$lib/strategy/domain';
  import {
    families,
    familyId,
    stages,
    tierNames,
    type GrowthInterventionPlan as Plan,
    type Operation,
    type Stage,
  } from '$lib/strategy/intervention';
  import { applied, mandates, mandate } from '$lib/strategy/intervention-source';
  import {
    current,
    status,
    lookup,
    resolveCapabilityRequirements,
    evaluateReadinessStage,
    evaluateKnowledgeApplicability,
    evaluateCapacityCompatibility,
    validateMeasurementContract,
    validateCapabilitySubstitution,
    fallbackId,
    receiptsFor,
    lastEvent,
  } from '$lib/strategy/intervention-rules';
  import {
    startPlan,
    selectPlan,
    reviewPlan,
    savePlan,
    loadProofs,
  } from '$lib/strategy/intervention-review';
  import { duration } from '$lib/strategy/capacity';
  import { buildOutcomeReview } from '$lib/strategy/intervention-delivery';
  import {
    calculateInterventionDelta,
    calculateInterventionRevisionDiff,
    evaluateStopConditions,
  } from '$lib/strategy/intervention-insights';
  import InterventionMap from './InterventionMap.svelte';
  import InterventionOutcome from './InterventionOutcome.svelte';
  import InterventionEditor from './InterventionEditor.svelte';
  import InterventionPackets from './InterventionPackets.svelte';
  let { q }: { q: Context } = $props();
  let s = $derived(q.s),
    b = $derived(s.books),
    p = $derived(current(s)),
    choices = $derived(mandates(s)),
    heads = $derived(b.plans.filter((x) => b.heads[x.id] === ref(x)));
  let dialog = $state(''),
    section = $state('Plan'),
    step = $state('S3'),
    draft = $state<Plan | null>(null),
    stage = $state<Stage>('Deployment'),
    operation = $state<Operation>('Deployment'),
    reason = $state(''),
    error = $state('');
  function close() {
    dialog = '';
    draft = null;
    error = '';
    reason = '';
  }
  function edit(z: Plan, where = 'Plan', id = 'S3') {
    if (status(s, z) === 'Archived') {
      error = 'Archived interventions are read-only.';
      return;
    }
    close();
    section = where;
    step = id;
    draft = clone(z);
  }
  function send(op: Operation, id = 'S3') {
    operation = op;
    step = id;
    dialog = 'Handoff preview';
  }
  function open(id: string) {
    selectPlan(s, id);
    close();
  }
  function create(pin: string, k?: string) {
    const v = report(s, startPlan(s, pin, k));
    if (v.ok) close();
    else error = v.reason;
  }
  function review(z: Plan, next: Parameters<typeof reviewPlan>[2]) {
    const v = report(s, reviewPlan(s, z, next, reason));
    if (v.ok) close();
    else error = v.reason;
  }
  function substitute(z: Plan) {
    const next = clone(z);
    next.human = [fallbackId(z)];
    if (report(s, savePlan(s, next, 'Human editor proposed for ' + fallbackId(z))).ok) close();
  }
  function load(z: Plan) {
    const v = report(s, loadProofs(s, z));
    error = v.reason;
  }
  function smaller(z: Plan) {
    const cap = evaluateCapacityCompatibility(s, z);
    edit(z);
    if (draft) {
      draft.tier = 'L1';
      draft.scope =
        'Review a single opening and one promised example. No changes beyond the pilot.';
      draft.minutes = Math.min(Math.floor(z.minutes / 2), Math.max(0, cap.budget - cap.other));
    }
  }
  function visible(z: Plan) {
    return (
      (b.family === 'All' ||
        z.family === b.family ||
        (b.family === 'PB-09' && z.family === 'PB-05')) &&
      (b.objective === 'All' || z.objective === b.objective) &&
      (b.filter === 'All' || evaluateKnowledgeApplicability(s, z).state === b.filter) &&
      [z.id, z.plan.Title, z.knowledge, z.objective, z.mechanism]
        .join(' ')
        .toLowerCase()
        .includes(b.query.trim().toLowerCase())
    );
  }
</script>

{#snippet catalog()}
  <Panel prefix="st" title="Playbook Catalog" icon="layers">
    {#snippet actions()}<button onclick={() => (dialog = 'Knowledge references')}>+ Draft</button
      >{/snippet}
    <input
      type="search"
      aria-label="Search playbooks"
      placeholder="Search titles, sources, objectives"
      bind:value={b.query}
    />
    <div class="gp-pair">
      <select aria-label="Family" bind:value={b.family}
        ><option value="All">All families</option>{#each families as f, i}<option
            value={familyId(i)}>{familyId(i)} · {f}</option
          >{/each}</select
      >
      <select aria-label="Objective filter" bind:value={b.objective}
        ><option value="All">All objectives</option>{#each activeObjectives(s) as z}<option
            value={ref(z)}>{z.title}</option
          >{/each}</select
      >
    </div>
    <select aria-label="Applicability filter" bind:value={b.filter}
      ><option value="All">All applicability states</option
      >{#each ['Applicable within reviewed scope', 'Requires local validation', 'Requires adaptation', 'Incompatible', 'Insufficient evidence', 'Restricted', 'Unknown'] as v}<option
          >{v}</option
        >{/each}</select
    >
    <div class="st-row">
      <b>Interventions</b><small>{heads.length} local</small><button
        class="st-push"
        onclick={() => {
          b.query = '';
          b.family = b.objective = b.filter = 'All';
        }}>Clear</button
      >
    </div>
    <div class="gp-list">
      {#each heads.filter(visible) as z}
        <button class="gp-item" aria-pressed={p === z} onclick={() => open(z.id)}
          ><Icon name="layers" /><span
            ><strong>{z.plan.Title}</strong><small>{ref(z)} · {status(s, z)}</small><small
              >{evaluateKnowledgeApplicability(s, z).state} · {z.objective}</small
            ><small
              >{receiptsFor(s, z).length} requests · {buildOutcomeReview(s, z).execution}</small
            ></span
          ><span class="st-pill">{tierNames[z.tier]}</span></button
        >
      {:else}<small>No matching plans. Other families are taxonomy only.</small>{/each}
    </div>
    <b>Conditional knowledge</b>
    {#each choices.filter((m) => m.example && (b.family === 'All' || b.family === m.family || (b.family === 'PB-09' && m.family === 'PB-05')) && (b.objective === 'All' || b.objective === m.objective)) as m}
      {@const k = learningSamples(s).find(
        (z) => z.family === m.family && z.knowledge.revisionNumber === (b.updated ? 2 : 1),
      )}
      {#if k && [k.knowledge.title, k.knowledge.id, k.record.id]
          .join(' ')
          .toLowerCase()
          .includes(b.query.toLowerCase())}
        <button class="gp-item" onclick={() => (dialog = 'Knowledge references')}
          ><Icon name="file" /><span
            ><b>{k.knowledge.title}</b><small>{k.knowledge.id} · {k.record.id} · Reviewed</small
            ></span
          ></button
        >
      {/if}{/each}
    <button onclick={() => (b.brief = true)}>Open decision brief →</button>
  </Panel>
{/snippet}
{#if p}
  {@const m = mandate(s, p)}
  {@const k = applied(s, p)}
  {@const app = evaluateKnowledgeApplicability(s, p)}
  {@const cap = evaluateCapacityCompatibility(s, p)}
  {@const skills = resolveCapabilityRequirements(s, p)}
  {@const mc = validateMeasurementContract(s, p)}
  {@const gate = evaluateReadinessStage(s, p, 'Deployment')}
  {@const state = status(s, p)}
  {@const outcome = buildOutcomeReview(s, p)}
  {@const os = receiptsFor(s, p)}
  {#snippet inspector()}
    <Panel prefix="st" title="Intervention Inspector" icon="target">
      {#snippet actions()}<button disabled={state === 'Archived'} onclick={() => edit(p)}
          >Edit plan</button
        >{/snippet}
      {#each [['Plan revision', ref(p) + ' · ' + state], ['Learning record', k?.record.id + ' · ' + p.knowledge], ['Approved capacity', duration(cap.budget) + ' · ' + p.envelope], ['Requested / left', duration(p.minutes) + ' / ' + duration(cap.remaining)]] as pair}
        <div class="gp-line"><span>{pair[0]}</span><b>{pair[1]}</b></div>{/each}
      <button class="gp-line" onclick={() => (dialog = 'Applicability')}
        >Applicability <span class:st-good={app.ok} class:st-warn={!app.ok}>{app.state} →</span
        ></button
      >
      <div class="gp-section">
        <div class="st-row">
          <b>Stop conditions</b><button class="st-push" onclick={() => (dialog = 'Stop conditions')}
            >All {p.stops.length}</button
          >
        </div>
        {#each p.stops.filter( (x) => ['Capacity', 'Editorial', 'Sample'].includes(x.category) ) as z}<small
            >• {z.criterion}</small
          >{/each}
      </div>
      <b>Handoff destinations</b>
      <div class="st-row">
        {#each p.steps.filter((z) => ['S3', 'S5', 'S4'].includes(z.id)) as z}<button
            onclick={() => send('Deployment', z.id)}>{z.owner}</button
          >{/each}
      </div>
      <div class="gp-section">
        <b>Latest revision · {p.createdAt.slice(0, 10)}</b>
        <small>{p.summary}</small>
        <small>{outcome.execution} · {outcome.evaluation} · Guardrails {outcome.guard}</small>
      </div>
      <div class="gp-pair">
        <button onclick={() => (dialog = 'Revision history')}
          >History · {b.plans.filter((x) => x.id === p.id).length}</button
        ><button onclick={() => (dialog = 'Outcome review')}>Outcomes</button>
      </div>
    </Panel>
  {/snippet}
  <div class="gp-work">
    <div class="gp-strip">
      <Icon name="layers" size={24} />
      <div>
        <h2>{p.id} · {p.plan.Title}</h2>
        <small>{p.cycle} · {p.tier} {tierNames[p.tier]} · v{p.revision} · {state}</small>
      </div>
      <div class="gp-mechanism">
        <b>Strategic mechanism · {p.envelope} · {duration(cap.budget)}</b><small
          >{p.mechanism}</small
        >
      </div>
      <button onclick={() => (dialog = 'Strategic trace')}>Decision · {p.decision}</button><button
        onclick={() => (dialog = 'Strategic trace')}>{p.thesis} / {p.opportunity}</button
      >
      <button onclick={() => (dialog = 'Readiness & review')} class="st-primary">Review plan</button
      >
    </div>
    <div class="st-row gp-small">
      <button onclick={() => (dialog = 'Catalog')}>Playbook Catalog</button><button
        onclick={() => (dialog = 'Inspector')}>Intervention Inspector</button
      ><button disabled={state === 'Archived'} onclick={() => edit(p)}>Edit plan</button><button
        onclick={() => send('Deployment')}>Handoffs</button
      >
    </div>
    {#if !m || m.issue || b.withdrawn || !cap.ok || !app.expected}<p class="st-flash st-warn">
        {!m || b.withdrawn
          ? 'Strategic reference unavailable'
          : m.issue || (!cap.ok ? cap.reason : app.reason)}
      </p>{/if}
    {#if state === 'Approved' && !gate.ok}<div class="st-flash st-warn">
        Approval recorded · Deployment blocked · {gate.reason}
      </div>{/if}
    <div class="gp-top">
      <aside>{@render catalog()}</aside>
      <Panel title="Intervention Composition Canvas" prefix="st" icon="network">
        {#snippet actions()}<button aria-pressed={!b.map} onclick={() => (b.map = false)}
            >Sequence</button
          > <button aria-pressed={b.map} onclick={() => (b.map = true)}>Map</button>{/snippet}
        {#if b.map}<InterventionMap {s} {p} />{:else}<div class="gp-sequence">
            {#each p.steps as z, i}
              {@const h = os.find((x) => x.operation === 'Deployment' && x.step === z.id)}
              <button
                disabled={state === 'Archived'}
                class="gp-step"
                aria-label={'Edit ' + z.id}
                onclick={() => edit(p, 'Step', z.id)}
              >
                <span class="gp-count">{i + 1}</span><span
                  ><b>{z.intent}</b><small>{z.spec}</small><small
                    >{z.prerequisites.join(' + ') || 'Entry'} → {z.output} · {h
                      ? lastEvent(s, h.id)?.action
                      : 'Planned'}</small
                  ></span
                >
                <span class="gp-owner"><Icon name="users" />{z.owner}</span><span class="gp-chips"
                  >{#each [...z.required, ...z.optional] as id}<span title={id}
                      >{id.replace(/-skill$/, '')}{z.optional.includes(id) ? ' *' : ''}</span
                    >{/each}</span
                ></button
              >
            {/each}
          </div>
        {/if}
        <div class="st-row">
          {#if !b.map}<small>* Optional</small>{/if}<button
            onclick={() => (dialog = 'Intervention delta')}>Delta & paths</button
          ><button class="st-push" onclick={() => send('Evidence')}>Request evidence</button><button
            onclick={() => send('Deployment')}>Handoffs ({os.length})</button
          >
        </div>
      </Panel>
      <aside>{@render inspector()}</aside>
    </div>
    <div class="gp-lower">
      <Panel prefix="st" title="Capability Blueprint" icon="layers">
        {#each skills as z}<div class="gp-line">
            <span>{z.id.replace(/-skill$/, '')}</span><small
              class:st-warn={!z.ready && !z.optional}
              class:st-good={z.ready}
              >{z.optional ? 'Optional' : z.substitute ? 'Human review' : z.validation}</small
            >
          </div>{/each}
        <button onclick={() => (dialog = 'Capability review')}>Resolve capabilities</button></Panel
      >
      <Panel prefix="st" title="Measurement Contract" icon="chart">
        {#each [['Primary', b.metricMissing ? 'Unknown' : mc.metric?.metric.name], ['Secondary', p.measurement.secondary], ['Guardrail', p.measurement.guardrail], ['Window', p.measurement.window + ' days'], ['Capacity', duration(cap.budget)]] as pair}<div
            class="gp-line"
          >
            <span>{pair[0]}</span><b>{pair[1]}</b>
          </div>{/each}
        <small class:st-warn={!mc.ok}>{mc.ok ? 'Baseline and protocol reviewed' : mc.reason}</small>
        <button onclick={() => (dialog = 'Measurement contract')}
          >{mc.ok ? 'Reviewed measurement' : 'Baseline & protocol'}</button
        ></Panel
      >
      <Panel prefix="st" title="Deployment Readiness" icon="shield">
        <div class="st-row">
          <progress aria-label="Mandatory requirements passed" max={gate.total} value={gate.passed}
          ></progress><b>{gate.passed} / {gate.total} required</b>
        </div>
        {@const pending = gate.checks.filter((z) => z.mandatory && z.outcome !== 'Pass')}
        <strong class:st-good={gate.ok} class:st-warn={!gate.ok}
          >{gate.ok
            ? 'Eligible for scoped requests'
            : pending.length + ' unresolved · deployment blocked'}</strong
        >
        {#each (pending.length ? pending : gate.checks.filter((z) => z.mandatory)).slice(0, 5) as z}<div
            class="gp-check"
          >
            <span>{z.requirement}</span><span
              class:st-good={z.outcome === 'Pass'}
              class:st-warn={z.outcome !== 'Pass'}>{z.outcome}</span
            >
          </div>{/each}
        {#if pending.length > 5}<small>+ {pending.length - 5} more requirements to review</small
          >{/if}
        <button onclick={() => (dialog = 'Readiness & review')}>Inspect requirements</button>
      </Panel>
      <Panel prefix="st" title="Minimum Viable Intervention" icon="compass">
        <div class="gp-line"><strong>Broader change</strong><strong>Bounded pilot</strong></div>
        <div class="gp-line">
          <span>{p.family === 'PB-05' ? 'Full connected season' : 'Repackage the library'}</span><b
            >{p.scope}</b
          >
        </div>
        <div class="gp-line">
          <span>Pilot effort</span><span>{duration(p.minutes)} · {p.measurement.window} days</span>
        </div>
        <p>{p.plan.Risks}</p>
        <small>Revert to the previous brief. Sample suitability requires Analyze review.</small>
        <button onclick={() => (dialog = 'Intervention delta')}>Compare pilot & alternatives</button
        ></Panel
      >
    </div>
  </div>
  {#if draft}<InterventionEditor {s} p={draft} {section} {step} {close} />
  {:else if dialog}
    <dialog
      use:modal
      onclose={close}
      aria-label={dialog}
      class:gp-drawer={dialog === 'Catalog' || dialog === 'Inspector'}
    >
      <header>
        <h2>{dialog}</h2>
        <button onclick={close}>Close</button>
      </header>
      {#if dialog === 'Catalog'}{@render catalog()}
      {:else if dialog === 'Inspector'}{@render inspector()}
      {:else if dialog === 'Knowledge references'}
        <p>Read-only Learning samples · Choose a revision to start a separate intervention.</p>
        {#each choices as link}
          <div class="st-card">
            <b
              >{link.family} · {link.objective} · {link.sourceEntityRef} · {link.proposal} · {duration(
                link.minutes,
              )}</b
            >
            <p>{link.issue || link.authority}</p>
            {#each b.evaluations.filter((e) => lookup(s, e.plan)?.family === link.family) as past}<small
                >{past.plan} · {past.result.validity} · {past.guard} · {past.result.limitations.join(
                  ' ',
                )}</small
              >{/each}
            {#each learningSamples(s).filter((x) => x.family === link.family && x.knowledge.revisionNumber <= (b.updated ? 2 : 1)) as x}<div
                class="st-stack gp-section"
              >
                <strong>{x.knowledge.title} · {x.knowledge.id}</strong>
                <p>{x.knowledge.purpose} {x.record.reassessmentRequirements}</p>
                <small
                  >{x.knowledge.status} · {x.record.supportingEvidenceIds.join(', ')} · {x.knowledge.contextRequirements.join(
                    ' ',
                  )}</small
                ><small
                  >{x.record.findingSummary} · {x.knowledge.exceptions.join(' · ')} · {x.record.limitations.join(
                    ' ',
                  )}</small
                >
                <div class="st-row">
                  <a href={learningHref(s, x.knowledge.id)}>Open {x.record.id} ↗</a><button
                    disabled={!!link.issue}
                    onclick={() => create(link.proposal, x.knowledge.id)}
                    >Create {link.family === 'PB-05' ? 'loyalty' : 'promise'} draft · {x.knowledge
                      .id}</button
                  >
                </div>
              </div>{/each}
          </div>
        {/each}
      {:else if dialog === 'Intervention delta'}
        {@const delta = calculateInterventionDelta(s, p)}
        <p>Test assumption · {delta.assumption} {delta.confounds}</p>
        <div class="st-line"><b>Dimension</b><b>Current approach</b><b>Proposed pilot</b></div>
        {#each delta.rows as row}<div class="st-line">
            <b>{row[0]}</b>{row[1]}<span>{row[2]}</span>
          </div>{/each}
        <p>
          Approved limit · {duration(cap.budget)} · Other plans · {duration(cap.other)} · {cap.held.join(
            ' / ',
          ) || 'No other requests'} · Demo cash ceiling USD {s.budget}
        </p>
        <p>
          {p.plan.Deliverables} · {p.plan.Risks} Scope changes require fresh evidence, capacity checks
          and human approval.
        </p>
        <h3>Conditional proposals</h3>
        {#each delta.paths as path}
          <div class="st-card">
            <b>{path.label} · {path.active ? 'Review now' : 'Conditional'}</b>
            <p>{path.condition} · {path.reference} · {path.effort} → {path.output}</p>
            <small>{path.approval} · {path.limit}</small>
          </div>
        {/each}
        <div class="st-row">
          <button onclick={() => send('Protocol design')}>Prepare measurement</button><button
            disabled={cap.budget <= cap.other}
            onclick={() => smaller(p)}>Draft smaller scope</button
          ><button onclick={() => edit(p)}>Revise design</button><button
            onclick={() => (dialog = 'Readiness & review')}>Review pilot</button
          >
        </div>
      {:else if dialog === 'Applicability'}
        {@const newest = learningSamples(s).find(
          (x) => x.family === p.family && x.knowledge.revisionNumber === (b.updated ? 2 : 1),
        )}
        <p>
          Compare local values with the pinned record. Audience or language changes require
          adaptation and review. Incompatible scope blocks reuse across all six steps.
        </p>
        {#if !app.expected}<blockquote>
            Pinned {p.knowledge} · Available {newest?.knowledge.id} · {newest?.record
              .reassessmentRequirements} Select a new knowledge pin in the plan editor and revalidate.
          </blockquote>{/if}
        <div class="st-line"><b>Dimension</b><b>Local</b><b>Source / requirement</b></div>
        {#each app.rows as row}<div class="st-line">
            <b>{row.label}</b><span>{row.local}</span><span class:st-warn={!row.match}
              >{row.origin ?? 'Unknown'} · {row.match ? 'Match' : 'Review'}</span
            >
          </div>{/each}
        <p>Do not reuse · {k?.knowledge.exceptions.join(' · ')}</p>
        <b>{app.reason}</b>
        <p>{k?.record.conditionalGuidance} · {app.limits.join(' ')} · {app.evidence.join(', ')}</p>
        <p>{p.adaptation || 'No local adaptation recorded.'}</p>
        <button onclick={() => edit(p)}>Adapt context</button>{#if k}<a
            href={learningHref(s, p.knowledge)}>Open Learning record ↗</a
          >{/if}
      {:else if dialog === 'Strategic trace'}
        {#each [['Objective', p.objective], ['Doctrine', p.doctrine], ['Decision', p.decision], ['Thesis', p.thesis], ['Opportunity', p.opportunity], ['Commitment', p.commitment], ['Capacity', p.envelope], ['Hypothesis', p.hypothesis], ['Intervention', ref(p)], ['Knowledge', p.knowledge], ['Measurement', ref(p.measurement)], ['Experiment proposal', p.measurement.protocol], ['Outcome', outcome.e?.result.id ?? 'Not evaluated']] as pair}<div
            class="gp-line"
          >
            <b>{pair[0]}</b>{pair[1]}
          </div>{/each}
        {#each os as h}<small>{h.id} · {lastEvent(s, h.id)?.action}</small>{/each}
      {:else if dialog === 'Capability review'}
        <p>
          Registry {p.skillRevision} · All listed skills are prototypes. Scope receipts are simulated.
          No runtime is invoked.
        </p>
        {#each skills as z}<div class="st-card">
            <b>{z.id} · {z.optional ? 'Optional' : 'Required'} · {z.steps.join(', ')}</b>
            <p>{z.purpose} · {z.outputs.join(' / ')}</p>
            <small
              >{z.substitute ? 'Human editorial review' : 'Planning reference only'} · {z.revision} ·
              No runtime certification</small
            ><small
              >{z.available ? 'Available' : 'Missing'} · {z.registry} · {z.authorization} · {z.validation}
              · {z.receipt ?? 'No receipt'} · {p.envelope}</small
            >
            {#if z.id === fallbackId(p)}<p>
                Prototype lacks scoped validation. A human editor can review the same {z.outputs.join(
                  ', ',
                )}.
              </p>
              <button
                disabled={z.substitute || !validateCapabilitySubstitution(s, p, z.id).ok}
                onclick={() => substitute(p)}
                >{z.substitute ? 'Human alternative proposed' : 'Propose human alternative'}</button
              >{/if}
          </div>{/each}
        <button onclick={() => send('Capability')}>Request AI System review</button>
      {:else if dialog === 'Measurement contract'}
        <p>{p.measurement.owner} · {ref(p.measurement)} · {p.measurement.protocol}</p>
        <p>
          {#if b.metricMissing}Unknown metric · request definition review{:else}{mc.metric?.metric
              .description} · {mc.metric?.metric.numeratorDefinitionId} / {mc.metric?.metric
              .denominatorLabel}{/if}
        </p>
        <p>
          {p.measurement.population} · {p.measurement.direction} · {p.measurement.criterion} · {p
            .measurement.guardrail}
        </p>
        <p>{p.measurement.minimum} · {p.measurement.checkpoint} · {p.measurement.limit}</p>
        <p>
          {mc.reason} · {mc.baseline && !b.metricMissing
            ? 'Observation · ' + mc.metric?.observation + ' · ' + mc.baseline.evidence
            : 'Baseline unknown'} · {mc.protocol?.id ?? 'Unreviewed protocol'}
        </p>
        <div class="st-row">
          <button onclick={() => edit(p, 'Measurement')}>Edit measurement</button><button
            onclick={() => send('Protocol design')}>Request protocol design</button
          ><button onclick={() => (error = report(s, loadProofs(s, p, true)).reason)}
            >Load sample baseline</button
          >
        </div>
      {:else if dialog === 'Stop conditions'}
        <p>
          {p.scope} · Signals use the current scope, permissions, receipts and reviewed outcome. Review
          any custom criteria manually before responding.
        </p>
        {#each evaluateStopConditions(s, p) as rule}<div class="st-line">
            <b
              >{rule.category} · {rule.severity}<small
                class:st-warn={rule.state !== 'Not triggered'}>{rule.state}</small
              ></b
            ><span>{rule.criterion}<small>{rule.reference} · {rule.window}</small></span><span
              >{rule.response} → {rule.owner}</span
            >
          </div>{/each}
        <div class="st-row">
          <button onclick={() => edit(p, 'Stops')}>Edit stop rules</button><button
            onclick={() => (dialog = 'Outcome review')}>Review response</button
          >
        </div>
      {:else if dialog === 'Revision history'}
        {#each b.plans.filter((z) => z.id === p.id).reverse() as z}
          {@const before = lookup(s, z.previous ?? '')}
          {@const past = buildOutcomeReview(s, z)}
          <div class="st-card">
            <b>{ref(z)} · {status(s, z)}</b>
            {z.summary}<small
              >{z.createdAt} · {z.plan.Title} · {z.knowledge} · {z.commitment} · {duration(
                z.minutes,
              )}</small
            >
            <p>
              {past.execution} · {past.evaluation} · {past.guard} · {past.e?.result.id ??
                'No reviewed result'}
            </p>
            {#if before}<details>
                <summary>Changes since {ref(before)}</summary>
                {#each calculateInterventionRevisionDiff(before, z) as change}<div class="st-line">
                    <b>{change.field}</b><span>{change.before}</span><span>{change.after}</span>
                  </div>{/each}
              </details>{/if}
            {#each b.history.filter((h) => h.plan === ref(z)) as r}<p>
                {r.status} · {r.reason} · {r.reviewer} · {r.at}
              </p>{/each}
          </div>{/each}
      {:else if dialog === 'Readiness & review'}
        {@const view = evaluateReadinessStage(s, p, stage)}
        <div class="st-row">
          {#each stages as x}<button aria-pressed={stage === x} onclick={() => (stage = x)}
              >{x}</button
            >{/each}<button class="st-push" onclick={() => load(p)}>Load reviewed receipts</button>
        </div>
        <p>
          {ref(p)} · {state} · {view.passed} of {view.total} mandatory checks passed · Production readiness
          belongs to Production Plan.
        </p>
        {#each view.checks as x}<details>
            <summary>{x.requirement} · {x.outcome} · {x.reason}</summary><small
              >{x.owner} · {x.mandatory ? 'Mandatory' : 'Optional or excluded'} · {x.id} · {x.at} → {x.expires}
              · {x.limit}</small
            >
          </details>{/each}
        {#each b.proofs.filter((z) => z.plan === ref(p)) as z}<small
            class:st-warn={Date.parse(z.expires) <= Date.parse(s.now)}
            >{Date.parse(z.expires) <= Date.parse(s.now) ? 'Expired · ' : ''}{z.id} · {z.issuer} · {z.evidence}
            · expires {z.expires}</small
          >{/each}
        <div class="st-row">
          <button onclick={() => (dialog = 'Applicability')}>Check context</button><button
            onclick={() => (dialog = 'Capability review')}>Check skills</button
          ><button onclick={() => send('Protocol design')}>Prepare measurement request</button>
        </div>
        <label>Human review note<input aria-label="Human review note" bind:value={reason} /></label>
        <div class="st-row">
          {#if state === 'Draft'}<button
              class="st-primary"
              disabled={!reason.trim() || !evaluateReadinessStage(s, p, 'Composition').ok}
              onclick={() => review(p, 'Under review')}>Submit intervention</button
            ><button disabled={!reason.trim()} onclick={() => review(p, 'Archived')}
              >Archive draft</button
            >
          {:else if state === 'Under review'}{#each ['Approved', 'Needs context', 'Deferred', 'Rejected'] as const as action}<button
                disabled={!reason.trim() ||
                  (action === 'Approved' && !evaluateReadinessStage(s, p, 'Deployment', true).ok)}
                onclick={() => review(p, action)}
                >{action === 'Approved' ? 'Approve exact revision' : action}</button
              >{/each}
          {:else if state === 'Approved'}<button onclick={() => send('Deployment')}
              >Preview deployment</button
            >{:else if state !== 'Archived'}<button onclick={() => edit(p)}
              >Revise intervention</button
            >{/if}
        </div>
      {:else if dialog === 'Handoff preview'}<InterventionPackets {s} {p} {operation} {step} />
      {:else if dialog === 'Outcome review'}<InterventionOutcome
          {s}
          {p}
          adapt={() => edit(p)}
          feedback={() => send('Learning')}
        />
      {/if}
      {#if error}<p role="status">{error}</p>{/if}
    </dialog>{/if}
{:else}<div class="st-card">
    <h2>No scoped intervention selected</h2>
    <p>Use AI Learning / AI Systems Lab for reviewed examples or inspect the decision brief.</p>
    {#each choices as link}<button onclick={() => create(link.proposal)}
        >{link.sourceEntityRef} · {link.family} · Load example</button
      >{/each}
    <button onclick={() => (b.brief = true)}>Open decision brief</button>
  </div>{/if}
