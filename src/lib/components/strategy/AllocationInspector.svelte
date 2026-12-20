<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { activeObjectives, doctrine, ref, report, type Context } from '$lib/strategy/domain';
  import { levels, type GrowthThesis } from '$lib/strategy/allocation';
  import {
    currentPlan,
    duration,
    findChild,
    hours,
    hoursToMinutes,
    sliceFor,
    used,
  } from '$lib/strategy/capacity';
  import {
    authorized,
    evaluateCommitmentEligibility,
    source,
  } from '$lib/strategy/allocation-rules';
  import { setChild, selectThesis } from '$lib/strategy/allocation-draft';
  import { createCommitmentProposal, displacement } from '$lib/strategy/allocation-workflow';
  import { sourceHref } from '$lib/analyze/growth-opportunities';
  import { registryVersion } from '$lib/strategy/assessment';
  let {
    q,
    t,
    hide,
    edit,
    show,
  }: {
    q: Context;
    t: GrowthThesis;
    hide: () => void;
    edit: () => void;
    show: (
      v:
        | 'Compare alternatives'
        | 'Commitment proposal'
        | 'Eligibility and evidence'
        | 'Reviewed handoff',
    ) => void;
  } = $props();
  let s = $derived(q.s),
    a = $derived(s.allocation),
    d = $derived(s.draft.allocation),
    k = $derived(t.opportunities.includes(a.opportunity) ? a.opportunity : t.opportunities[0]),
    o = $derived(source(s, k)),
    row = $derived(sliceFor(d.plan, ref(t))!),
    c = $derived(findChild(d.plan, k)!),
    g = $derived(evaluateCommitmentEligibility(q, d, t, k)),
    old = $derived(findChild(currentPlan(s), k)),
    live = $derived(authorized(s).find((p) => p.opportunity === k));
  function prepare(release = false) {
    selectThesis(s, t, k);
    if (report(s, createCommitmentProposal(q, release)).ok) show('Commitment proposal');
  }
</script>

<Panel title="Opportunity Inspector" prefix="st" icon="target">
  {#snippet actions()}<button aria-label="Collapse inspector" onclick={hide}>×</button>{/snippet}
  <select
    aria-label="Selected opportunity"
    value={k}
    onchange={(e) => selectThesis(s, t, e.currentTarget.value)}
    >{#each t.opportunities as key}<option value={key}
        >{key.split('@')[0]} · {source(s, key)?.title ?? 'Unavailable'}</option
      >{/each}</select
  >
  <div class="go-section">
    <b>Strategic fit</b><small>{ref(t)} · {t.title}</small>
    <p>{t.mechanism}</p>
  </div>
  <div class="go-section">
    <div class="st-row">
      <b>Doctrine alignment</b><span class="st-pill" class:st-warn={g.gates[1].status !== 'pass'}
        >{g.gates[1].status === 'pass' ? 'Aligned' : 'Check'}</span
      >
    </div>
    <p>
      {t.audience} · {doctrine(s)
        .pillars.filter((p) => t.pillars.includes(p.id))
        .map((p) => p.Name)
        .join(', ')}
    </p>
    <div class="st-row">
      {#each activeObjectives(s).filter((z) => t.objectives.includes(ref(z))) as z}<span
          class="st-pill">{z.title}</span
        >{/each}
    </div>
  </div>
  <div class="go-section">
    <b>Proposed commitment</b>
    <div class="go-fields">
      <label
        >Request<select
          aria-label="Requested level"
          value={c.requested}
          onchange={(e) => {
            const level = e.currentTarget.value as typeof c.requested;
            report(s, setChild(s, k, level === 'Defer' ? 0 : c.minutes, level));
          }}
          >{#each levels as level}<option>{level}</option>{/each}</select
        ></label
      >
      <label
        >Target hours<input
          aria-label="Opportunity hours"
          type="number"
          min="0"
          step="0.25"
          value={hours(c.minutes)}
          onchange={(e) => {
            report(
              s,
              setChild(s, k, hoursToMinutes(e.currentTarget.valueAsNumber) ?? -1, c.requested),
            );
            e.currentTarget.value = String(hours(c.minutes));
          }}
        /></label
      >
    </div>
    <small
      >{duration(c.minutes)} of {duration(row.minutes)} · {duration(row.minutes - used(row))} unassigned
      · Δ {duration(c.minutes - (old?.minutes ?? 0))} vs plan</small
    >
    <p class:st-warn={!g.ok} class:st-good={g.ok}>{g.reason}</p>
    {#if live}<button onclick={() => show('Reviewed handoff')}
        >{live.decision} · Approved {live.requested} →</button
      >{:else}<small>No approved commitment · No booking</small>{/if}
  </div>
  <div class="go-section">
    <div class="st-row">
      <b>Evidence status</b><span class="st-warn">{o?.evidenceStatus ?? 'Unknown'}</span>
    </div>
    <p>{o?.limitations.join(' ')}</p>
    <div class="st-row">
      <button onclick={() => show('Eligibility and evidence')}>Inspect gates</button>{#if o}<a
          href={sourceHref(o)}>Analyze · {o.revisionId} ↗</a
        >{/if}
    </div>
  </div>
  <div class="go-section">
    <b>Opportunity cost</b>
    <p>{t.cost}</p>
    <small>Reductions · {displacement(s).join(', ') || 'None'}</small>
    <button onclick={() => show('Compare alternatives')}>Compare alternatives</button>
  </div>
  <div class="go-section">
    <b>Recommended handoff</b><small
      >{c.requested === 'Explore'
        ? 'Research Lab'
        : c.requested === 'Defer'
          ? 'Record only'
          : 'Growth Playbooks'} · Human review required</small
    >
    <button class="st-primary" onclick={() => prepare()}>Create proposal →</button>
    {#if live && c.requested === 'Defer'}<button onclick={() => prepare(true)}
        >Propose release</button
      >{/if}
    <button onclick={edit}>Edit thesis</button>
  </div>
  <div>
    <b>Required capabilities</b><small>Registry · {registryVersion} · Prototype references</small>
    <div class="st-row">
      {#each g.skills.slice(0, 3) as skill}<span class="st-pill" class:st-warn={!skill.ready}
          >{skill.id} {skill.optional ? '· optional' : ''}</span
        >{/each}
    </div>
  </div>
</Panel>
