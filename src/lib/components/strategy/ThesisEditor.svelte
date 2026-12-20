<script lang="ts">
  import {
    activeObjectives,
    doctrine,
    interventions,
    ref,
    report,
    type Desk,
  } from '$lib/strategy/domain';
  import { levers, levels, type GrowthThesis } from '$lib/strategy/allocation';
  import { catalog } from '$lib/strategy/allocation-rules';
  import { saveThesis } from '$lib/strategy/allocation-draft';
  import { opportunityPin } from '$lib/analyze/growth-opportunities';
  import { modal } from '$lib/components/shared/modal';
  let { s, t, close }: { s: Desk; t: GrowthThesis; close: () => void } = $props();
  let doc = $derived(doctrine(s)),
    transfer = $state(false),
    error = $state('');
  function save() {
    const n = s.allocation.revision;
    const saved = report(s, saveThesis(s, t, transfer));
    if (s.allocation.revision !== n) close();
    else error = saved.reason;
  }
</script>

<dialog use:modal aria-label="Growth thesis editor" onclose={close}>
  <header>
    <h2>{t.id ? ref(t) : 'New growth thesis'}</h2>
    <button onclick={close}>Cancel</button>
  </header>
  <div class="st-fields">
    <label>Title<input aria-label="Thesis title" bind:value={t.title} /></label>
    <label
      >Audience<select bind:value={t.audience}
        >{#each doc.audiences as x}<option>{x.Name}</option>{/each}</select
      ></label
    >
    <label>Review date<input type="date" bind:value={t.reviewDue} /></label>
    <label
      >Primary lever<select bind:value={t.primary}
        >{#each levers as x}<option>{x}</option>{/each}</select
      ></label
    >
    <label
      >Requested direction<select bind:value={t.requested}
        >{#each levels as x}<option>{x}</option>{/each}</select
      ></label
    >
    <small>New references start at zero. Use the inspector to change existing requests.</small>
  </div>
  <details>
    <summary>Additional levers and hypothesis revisions</summary>
    <div class="st-fields">
      {#each levers.filter((x) => x !== t.primary) as x}<label
          ><input type="checkbox" value={x} bind:group={t.secondary} />{x}</label
        >{/each}
      {#each interventions(s) as r}<label
          ><input type="checkbox" value={ref(r.plan.hypothesis)} bind:group={t.hypotheses} />{ref(
            r.plan.hypothesis,
          )}</label
        >{:else}<small>No reviewed hypotheses</small>{/each}
    </div>
  </details>
  <b>Approved objectives and content pillars · {ref(doc)}</b>
  <div class="st-fields">
    {#each activeObjectives(s).filter((o) => o.status === 'Approved') as goal}<label
        ><input type="checkbox" value={ref(goal)} bind:group={t.objectives} />{goal.title}</label
      >{/each}
  </div>
  <div class="st-fields">
    {#each doc.pillars.filter((p) => p.active) as p}<label
        ><input type="checkbox" value={p.id} bind:group={t.pillars} />{p.Name}</label
      >{/each}
  </div>
  <b>Analyze references</b>
  <div class="st-fields">
    {#each catalog(s) as o}
      {@const linked = s.draft.allocation.theses.find((x) =>
        x.opportunities.includes(opportunityPin(o)),
      )}
      <label
        ><input
          type="checkbox"
          aria-label={o.id}
          value={opportunityPin(o)}
          bind:group={t.opportunities}
        />{o.title} · {linked?.id ?? 'Unassigned'}</label
      >
    {/each}
  </div>
  {#if t.id}<label
      ><input type="checkbox" bind:checked={t.archived} />Archive thesis after releasing all hours</label
    >{/if}
  <label
    ><input type="checkbox" bind:checked={transfer} />I confirm moving selected zero-hour references
    from other theses.</label
  >
  <div class="st-fields">
    {#each ['rationale', 'need', 'value', 'mechanism', 'assumptions', 'falsification', 'cost', 'criteria'] as const as k, i}
      <label
        >{[
          'Rationale',
          'Audience need',
          'Viewer value',
          'Strategic mechanism',
          'Assumptions',
          'Falsification condition',
          'Opportunity cost',
          'Evaluation criteria',
        ][i]}<textarea aria-label={k} rows="3" bind:value={t[k]}></textarea></label
      >{/each}
  </div>
  <footer>
    <span class:st-bad={!!error}
      >{error ||
        'Save against the current approved doctrine. Incomplete drafts cannot advance.'}</span
    ><button class="st-primary" onclick={save}>Save thesis revision</button>
  </footer>
</dialog>
