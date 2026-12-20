<script lang="ts">
  import { modal } from '$lib/components/shared/modal';
  import { ref, report, type Desk } from '$lib/strategy/domain';
  import {
    owners,
    tiers,
    tierNames,
    outputs,
    type GrowthInterventionPlan,
  } from '$lib/strategy/intervention';
  import { hours, hoursToMinutes } from '$lib/strategy/capacity';
  import { savePlan } from '$lib/strategy/intervention-review';
  import { validateInterventionPrerequisites } from '$lib/strategy/intervention-rules';
  import { learningSamples } from '$lib/analyze/intervention-references';
  import { skill } from '$lib/strategy/intervention-source';
  let {
    s,
    p,
    close,
    section,
    step,
  }: { s: Desk; p: GrowthInterventionPlan; close: () => void; section: string; step: string } =
    $props();
  let z = $derived(p.steps.find((x) => x.id === step) ?? p.steps[0]),
    error = $state(''),
    reason = $state('Refined pilot requirements');
  function move(offset: number) {
    const index = p.steps.indexOf(z),
      other = index + offset;
    const rows = p.steps.slice();
    rows.splice(index, 1);
    rows.splice(other, 0, z);
    const v = validateInterventionPrerequisites(rows);
    if (!v.ok) {
      error = v.reason;
      return;
    }
    p.steps = rows;
    error = '';
  }
  function save() {
    const v = report(s, savePlan(s, p, reason));
    if (v.ok) close();
    else error = v.reason;
  }
</script>

<dialog use:modal onclose={close} aria-label="Edit intervention">
  <header>
    <h2>{ref(p)} · Edit intervention</h2>
    <button onclick={close}>Discard edits</button>
  </header>
  <div class="st-row">
    {#each ['Plan', 'Step', 'Measurement', 'Stops'] as item}<button
        aria-pressed={section === item}
        onclick={() => (section = item)}>{item}</button
      >{/each}
  </div>
  {#if section === 'Step'}
    <div class="st-row">
      <select aria-label="Edit step" bind:value={step}
        >{#each p.steps as x}<option value={x.id}>{x.id} · {x.intent}</option>{/each}</select
      >
      <button disabled={z === p.steps[0]} onclick={() => move(-1)}>Move earlier</button><button
        disabled={z === p.steps.at(-1)}
        onclick={() => move(1)}>Move later</button
      >
    </div>
    {#key z.id}
      <label>Intent<input aria-label="Step intent" bind:value={z.intent} /></label>
      <div class="st-fields">
        <label
          >Owner<select aria-label="Step owner" bind:value={z.owner}
            >{#each owners as o}<option>{o}</option>{/each}</select
          ></label
        >
        <label
          >Deliverable<select bind:value={z.output}
            >{#each outputs as o}<option>{o}</option>{/each}</select
          ></label
        ><label>Applicability<input bind:value={z.condition} /></label>
      </div>
      <label
        >Output specification<textarea aria-label="Output specification" bind:value={z.spec}
        ></textarea></label
      >
      <b>Prerequisites</b>
      <div class="st-fields">
        {#each p.steps.filter((t) => t.id !== z.id) as other}<label
            ><input type="checkbox" bind:group={z.prerequisites} value={other.id} />{other.id} · {other.intent}</label
          >{/each}
      </div>
      <b>Capability requirements</b>
      {#each Object.values(skill) as id}<div class="st-line">
          <span>{id}</span><label
            ><input
              type="checkbox"
              value={id}
              bind:group={z.required}
              disabled={z.optional.includes(id)}
            />Required</label
          ><label
            ><input
              type="checkbox"
              value={id}
              bind:group={z.optional}
              disabled={z.required.includes(id)}
            />Optional</label
          >
        </div>{/each}
      <small
        >{z.rationale} · {z.limit} · {z.knowledge} · {z.context.join(' / ')} · Expected receipt from {z.owner}
        for {z.output}</small
      >
    {/key}
  {:else if section === 'Measurement'}
    {@const m = p.measurement}
    <p>{m.metric} · {m.owner} · {m.protocol}</p>
    <div class="st-fields">
      <label>Window in days<input type="number" min="1" bind:value={m.window} /></label><label
        >Population<input bind:value={m.population} /></label
      ><label
        >Direction<select bind:value={m.direction}
          ><option>Increase</option><option>Decrease</option><option>Maintain</option></select
        ></label
      >
    </div>
    {#each ['criterion', 'minimum', 'checkpoint', 'guardrail'] as const as k}<label
        >{k}<textarea bind:value={m[k]}></textarea></label
      >{/each}
    <p>{m.limit} · {m.secondary}</p>
  {:else if section === 'Stops'}
    {#each p.stops as rule}<div class="st-line">
        <b>{rule.category}<small>{rule.severity}</small></b><label
          >{rule.reference}<input bind:value={rule.criterion} /></label
        ><label
          >{rule.owner}<select bind:value={rule.response}
            ><option>Review</option><option>Adapt</option><option>Pause</option><option
              >Cancel request</option
            ></select
          ></label
        >
      </div>{/each}
  {:else}
    <div class="st-fields">
      <label>Title<input bind:value={p.plan.Title} /></label>
      <label
        >Proposed tier<select aria-label="Tier" bind:value={p.tier}
          >{#each tiers as tier}<option value={tier}>{tier} · {tierNames[tier]}</option
            >{/each}</select
        ></label
      >
      <label
        >Requested hours<input
          aria-label="Requested hours"
          type="number"
          min="0"
          step=".25"
          value={hours(p.minutes)}
          oninput={(e) => (p.minutes = hoursToMinutes(e.currentTarget.valueAsNumber) ?? 0)}
        /></label
      >
    </div>
    <label
      >Strategic mechanism<textarea aria-label="Strategic mechanism" bind:value={p.mechanism}
      ></textarea></label
    >
    <label
      >Scope and side-effect limits<input aria-label="Pilot scope" bind:value={p.scope} /></label
    >
    <label
      >Knowledge pin<select aria-label="Knowledge revision" bind:value={p.knowledge}
        >{#each learningSamples(s).filter((x) => x.family === p.family && x.knowledge.revisionNumber <= (s.books.updated ? 2 : 1)) as x}<option
            value={x.knowledge.id}>{x.knowledge.id} · {x.record.reassessmentRequirements}</option
          >{/each}</select
      ></label
    >
    <label
      >Local adaptation<textarea
        aria-label="Local adaptation"
        bind:value={p.adaptation}
        placeholder="How will this plan address a difference in audience or language?"
      ></textarea></label
    >
    <div class="st-fields">
      <label
        >Promise<select aria-label="Promise alignment" bind:value={p.packaging}
          ><option>Accurate</option><option>Exaggerated</option></select
        ></label
      ><label
        >Sponsorship<select bind:value={p.sponsor}
          ><option>None</option><option>Hidden</option><option>Disclosed</option></select
        ></label
      >
      <div>
        {#each ['captions', 'original', 'sources'] as const as k}<label
            ><input type="checkbox" bind:checked={p[k]} />{k}</label
          >{/each}
      </div>
    </div>
    <small
      >New revisions need new evidence and approval. Earlier handoffs retain their original
      references.</small
    >
  {/if}
  <footer>
    <label>Change summary<input aria-label="Change summary" bind:value={reason} /></label><span
      role="status"
      class="st-bad">{error}</span
    ><button class="st-primary" onclick={save}>Save new revision</button>
  </footer>
</dialog>
