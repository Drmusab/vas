<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import {
    decisionKeys,
    edit,
    labels,
    modes,
    planKeys,
    preferences,
    reasoningKeys,
    ref,
    report,
    type Context,
    interventions,
    type Plan,
  } from '$lib/strategy/domain';
  import {
    decide,
    draftHypothesis,
    evaluateDecisionEligibility,
    reviewHypothesis,
    submitDecision,
    validateHypothesisEvidence,
  } from '$lib/strategy/decisions';
  import { evaluateGrowthConstraints } from '$lib/strategy/assessment';
  import { evaluateDoctrineAlignment } from '$lib/strategy/doctrine';
  import { calculateFinancialScenario, display } from '$lib/strategy/economics';
  import Skills from './Skills.svelte';
  import Handoffs from './Handoffs.svelte';
  let { q }: { q: Context } = $props();
  let s = $derived(q.s),
    p = $derived(s.draft.plan);
  function update(fn: (plan: Plan) => void) {
    edit(s, (d) => {
      fn(d.plan!);
      if (d.plan) d.plan.acknowledged = false;
    });
  }
  function refresh() {
    const a = evaluateGrowthConstraints(q).find((a) => a.dimension === p?.hypothesis.dimension)!;
    update((v) => {
      v.hypothesis.evidence = a.refs;
      v.hypothesis.observation = a.observation;
      v.hypothesis.status = 'Draft';
    });
  }
</script>

{#if p}
  {@const h = p.hypothesis}
  {@const b = p.playbook}
  {@const f = s.draft.scenarios.find((z) => z.label === p.scenario)!}
  {@const r = calculateFinancialScenario(f)}
  {@const valid = validateHypothesisEvidence(q, h)}
  {@const check = evaluateDecisionEligibility(q, p)}
  {@const alignment = evaluateDoctrineAlignment(s, b)}
  <div class="st-columns">
    <div class="st-stack">
      <Panel prefix="st" title={'Hypothesis · ' + ref(h)} icon="flask">
        <p>{h.objective} · {h.doctrine} · {h.dimension}</p>
        <blockquote>{h.observation}</blockquote>
        {#each h.evidence as e}<small
            >{e.relation} · {e.source.entityId} · {e.source.revisionId} · {e.status} · {e.limit}</small
          >{/each}
        {#each reasoningKeys as k}<label
            >{k}<textarea
              rows="2"
              value={h.reasoning[k]}
              oninput={(e) => update((v) => (v.hypothesis.reasoning[k] = e.currentTarget.value))}
            ></textarea></label
          >{/each}
        {#if !valid.ok}<p class="st-warn">{valid.reason}</p>
          <button onclick={refresh}>Refresh proposal evidence</button>{/if}
        <div class="st-row">
          <b>{h.status}</b>
          {#if h.status !== 'Ready to test'}<button
              class="st-primary"
              disabled={!valid.ok}
              onclick={() => report(s, reviewHypothesis(q))}
              >{h.status === 'Draft' ? 'Review hypothesis' : 'Accept for testing'}</button
            >{/if}
          <button onclick={() => report(s, reviewHypothesis(q, true))}>Reject hypothesis</button>
        </div>
      </Panel>
      <Panel prefix="st" title="Capabilities & assumptions" icon="layers"
        ><Skills {s} p={b} />
        <div class="st-row">
          <select
            aria-label="Decision scenario"
            value={p.scenario}
            onchange={(e) =>
              update((v) => (v.scenario = e.currentTarget.value as Plan['scenario']))}
            >{#each labels as name}<option>{name}</option>{/each}</select
          >
          <span>{ref(f)} · {f.currency} · {f.period}</span>
        </div>
        <p>
          Direct costs {display(r.direct)} / {s.budget} USD · Effort {display(f.hours)} / {s.capacity}
          hours
        </p>
        <p class:st-warn={(r.economicContribution ?? 0) < 0}>
          Cash contribution {display(r.cashContribution)} · Economic contribution {display(
            r.economicContribution,
          )}
        </p>
        <small>{f.provenance} · {f.limitations}</small>
        <button
          onclick={() => {
            s.focusScenario = p!.scenario;
            s.economy.episode = true;
            s.mode = modes[3];
          }}>Inspect scenario</button
        >
      </Panel>
    </div>
    <div class="st-stack">
      <Panel prefix="st" title={'Growth Playbook · ' + ref(b)} icon="clipboard">
        <div class="st-fields">
          {#each planKeys as k}<label
              >{k}<textarea
                rows="2"
                value={b.plan[k]}
                oninput={(e) => update((v) => (v.playbook.plan[k] = e.currentTarget.value))}
              ></textarea></label
            >{/each}
        </div>
        <div class="st-fields">
          <label
            >Production hours<input
              type="number"
              min="0"
              value={b.hours ?? ''}
              oninput={(e) =>
                update(
                  (v) =>
                    (v.playbook.hours =
                      e.currentTarget.value === '' ? null : e.currentTarget.valueAsNumber),
                )}
            /></label
          >
          <label
            >Packaging<select
              aria-label="Packaging"
              value={b.packaging}
              onchange={(e) =>
                update((v) => (v.playbook.packaging = e.currentTarget.value as typeof b.packaging))}
              ><option>Accurate</option><option>Exaggerated</option></select
            ></label
          >
          <label
            >Sponsorship<select
              aria-label="Sponsorship"
              value={b.sponsor}
              onchange={(e) =>
                update((v) => (v.playbook.sponsor = e.currentTarget.value as typeof b.sponsor))}
              ><option>None</option><option>Disclosed</option><option>Hidden</option></select
            ></label
          >
        </div>
        <div class="st-row">
          {#each ['captions', 'sources', 'original'] as const as k}<label
              ><input
                type="checkbox"
                checked={b[k]}
                onchange={(e) => update((v) => (v.playbook[k] = e.currentTarget.checked))}
              />{k}</label
            >{/each}
        </div>
        <p class:st-good={alignment.ok} class:st-bad={!alignment.ok}>
          {b.audience} · {alignment.reason}
        </p>
      </Panel>
      <Panel prefix="st" title="Strategic decision" icon="shield">
        <div class="st-fields">
          {#each decisionKeys as k}<label
              >{k}<textarea
                rows="2"
                value={p.decision[k]}
                oninput={(e) => update((v) => (v.decision[k] = e.currentTarget.value))}
              ></textarea></label
            >{/each}
          <label
            >Review date<input
              type="date"
              value={p.reviewDate}
              onchange={(e) => update((v) => (v.reviewDate = e.currentTarget.value))}
            /></label
          >
          <label
            >Decision priority<select
              value={p.priority}
              onchange={(e) =>
                update((v) => (v.priority = e.currentTarget.value as Plan['priority']))}
              >{#each preferences as name}<option>{name}</option>{/each}</select
            ></label
          >
        </div>
        <label
          ><input
            type="checkbox"
            checked={p.acknowledged}
            onchange={(e) => edit(s, (d) => (d.plan!.acknowledged = e.currentTarget.checked))}
          />I reviewed limitations, risks and economic assumptions</label
        >
        <p class:st-warn={!check.ok}>{p.status} · {check.reason}</p>
        <div class="st-row">
          {#if p.status === 'Under Review'}<button
              class="st-primary"
              disabled={!check.ok}
              onclick={() => report(s, decide(q, 'Approved'))}>Approve decision</button
            >
          {:else}<button
              class="st-primary"
              disabled={!check.ok}
              onclick={() => report(s, submitDecision(q))}>Submit for review</button
            >{/if}
          <button onclick={() => report(s, decide(q, 'Deferred'))}>Defer decision</button><button
            onclick={() => report(s, decide(q, 'Rejected'))}>Reject decision</button
          >
          <button onclick={() => edit(s, (d) => (d.plan = null))}>Discard draft</button>
        </div>
      </Panel>
    </div>
  </div>
{:else}
  <div class="st-row">
    <button onclick={() => (s.mode = modes[1])}>Inspect evidence</button><button
      onclick={() => report(s, draftHypothesis(q))}>Draft hypothesis</button
    ><small
      >{s.rejected.length} rejected hypotheses · {interventions(s).length} recorded decisions</small
    >
  </div>
{/if}
{#if interventions(s).length}<Handoffs {q} />{:else if !p}<p class="st-card">
    Select an observation under Growth Opportunities to build a testable proposal. No decisions
    recorded yet.
  </p>{/if}
