<script lang="ts">
  import {
    activeObjectives,
    availability,
    day,
    modes,
    objective,
    ref,
    report,
    yes,
    type Context,
  } from '$lib/strategy/domain';
  import { evaluateGrowthConstraints } from '$lib/strategy/assessment';
  import { decisionByRef, evaluateDecisionFreshness } from '$lib/strategy/decisions';
  import Allocation from './Allocation.svelte';
  import AllocationReview from './AllocationReview.svelte';
  import AllocationInbox from './AllocationInbox.svelte';
  import '$lib/strategy/allocation.css';
  import Command from './Command.svelte';
  import Composer from './Composer.svelte';
  import { mandates } from '$lib/strategy/intervention-source';
  import { startPlan } from '$lib/strategy/intervention-review';
  import '$lib/strategy/intervention.css';
  import Playbooks from './Playbooks.svelte';
  import Commercial from './Commercial.svelte';
  import CommercialReview from './CommercialReview.svelte';
  import '$lib/strategy/commercial.css';
  import Economics from './Economics.svelte';
  let { q }: { q: Context } = $props();
  let composing = $derived(q.s.mode === modes[2] && !q.s.books.brief);
  function openComposer() {
    s.books.brief = false;
    const first = mandates(s)[0];
    if (!s.books.selected && first) report(s, startPlan(s, first.proposal));
  }
  let allocation = $derived(q.s.mode === modes[1] && q.s.allocation.view === 'Allocation');
  let s = $derived(q.s),
    profile = $derived(evaluateGrowthConstraints(q)),
    r = $derived(decisionByRef(s, s.activeDecision));
  function load() {
    s.loaded = true;
    report(
      s,
      yes(
        profile.some((z) => z.refs.some((e) => e.owner !== 'Strategy'))
          ? 'Scoped sample loaded. Check availability and limits.'
          : 'No reviewed sample for this channel and window.',
      ),
    );
  }
</script>

{#if !allocation && !composing && s.mode !== modes[3]}<div class="st-row st-toolbar">
    <select
      aria-label="Strategic objective"
      value={s.selected}
      onchange={(e) => {
        s.selected = e.currentTarget.value;
        s.dimension = objective(s).dimension;
      }}
      >{#each activeObjectives(s) as o}<option value={o.id}>{o.title} · {ref(o)}</option
        >{/each}</select
    >
    <select aria-label="Evidence window" bind:value={s.window}
      >{#each [7, 28, 90] as n}<option value={n}>{n} days</option>{/each}</select
    >
    <button class="st-primary" onclick={load}
      >{s.loaded ? 'Refresh sample' : 'Load reviewed observation'}</button
    >
    <a class="st-push" href="/strategy/doctrine-positioning">Inspect doctrine ↗</a>
  </div>{/if}
<details class="st-settings">
  <summary
    >Simulation controls · {day(s)}{#if s.mode !== modes[3]}
      · {s.capacity} h playbook limit · USD {s.budget} cash limit{/if}</summary
  >
  <div class="st-fields">
    {#if composing}
      <label
        >Local language<select bind:value={s.books.language}
          ><option>English</option><option>Arabic</option></select
        ></label
      >
      <label
        >Channel topic<select bind:value={s.books.niche}
          ><option>technical education</option><option>entertainment</option></select
        ></label
      >
      <label
        >Unavailable capability<input
          bind:value={s.books.missing}
          placeholder="Registry ID"
        /></label
      >
      <label><input type="checkbox" bind:checked={s.books.updated} />New Learning revision</label>
      <label><input type="checkbox" bind:checked={s.books.denied} />Deny plan authorization</label>
      <label
        ><input type="checkbox" bind:checked={s.books.withdrawn} />Withdraw strategic approval</label
      >
      <label
        ><input type="checkbox" bind:checked={s.books.metricMissing} />Hide measurement definition</label
      >
      <button onclick={() => (s.now = new Date(Date.parse(s.now) + 8 * 86400000).toISOString())}
        >Advance 8 days</button
      >
    {/if}
    <label
      >Source availability<select aria-label="Source availability" bind:value={s.signal}
        >{#each availability as v}<option>{v}</option>{/each}</select
      ></label
    >
    {#each ['derivedPermission', 'sharePermission', 'permission'] as const as k, i}<label
        >{['Derive evidence', 'Share evidence', 'Skill authorization'][i]}<select
          aria-label={['Derive evidence', 'Share evidence', 'Skill authorization'][i]}
          bind:value={s[k]}
          >{#each ['Allowed', 'Denied', 'Unknown'] as v}<option>{v}</option>{/each}</select
        ></label
      >{/each}
    <label
      >Required skill<select aria-label="Required skill" bind:value={s.skillState}
        >{#each ['Ready', 'Missing', 'Outdated', 'No budget'] as v}<option>{v}</option
          >{/each}</select
      ></label
    >
    <label
      >Capacity hours<input
        aria-label="Capacity hours"
        type="number"
        min="0"
        bind:value={s.capacity}
      /></label
    >
    <label
      >Cash limit USD<input
        aria-label="Cash limit USD"
        type="number"
        min="0"
        bind:value={s.budget}
      /></label
    >
    <label><input type="checkbox" bind:checked={s.optionalFailed} />Fail optional skill</label>
    <label><input type="checkbox" bind:checked={s.newConflict} />Contradictory evidence</label>
    <button onclick={() => (s.now = new Date(Date.parse(s.now) + 31 * 86400000).toISOString())}
      >Advance 31 days</button
    >
    <button
      onclick={() => {
        s.now = q.d.evaluationClockIso;
        s.signal = 'Available';
        s.derivedPermission = s.permission = s.sharePermission = 'Allowed';
        s.books.updated = s.books.denied = s.books.metricMissing = s.books.withdrawn = false;
        s.books.missing = '';
        s.books.language = 'English';
        s.books.niche = 'technical education';
        s.capacity = 16;
        s.budget = 300;
        s.skillState = 'Ready';
        s.newConflict = s.optionalFailed = false;
      }}>Reset simulation controls</button
    >
  </div>
</details>
<div class="st-tabs">
  {#each modes as mode}<button
      aria-pressed={s.mode === mode}
      onclick={() => {
        s.mode = mode;
        if (mode === modes[3]) s.economy.episode = !!r;
        if (mode === modes[2]) openComposer();
        if (mode === modes[1]) {
          s.allocation.view = 'Allocation';
          s.loaded = true;
        }
        s.notice = '';
      }}>{mode}</button
    >{/each}
</div>
{#if r && r.status === 'Approved' && !s.retired.includes(ref(r))}
  {@const fresh = evaluateDecisionFreshness(q, r)}
  {#if !fresh.ok}<p class="st-warn st-card">
      {ref(r)} · Reassessment required · {fresh.reason}
    </p>{/if}{/if}
{#if s.mode === modes[1] && !allocation}<button
    class="st-primary"
    onclick={() => (s.allocation.view = 'Allocation')}>Open allocation canvas</button
  >{/if}
{#if s.mode === modes[0]}<CommercialReview {q} /><AllocationReview
    {q}
  />{:else if s.mode === modes[2]}<AllocationInbox {q} />{/if}
{#if allocation}<Allocation {q} />{:else if s.mode === modes[0] || s.mode === modes[1]}<Command
    {q}
    {profile}
  />{:else if composing}<Composer {q} />{:else if s.mode === modes[2]}<button onclick={openComposer}
    >Open intervention composer</button
  ><Playbooks {q} />{:else if s.economy.episode}<button onclick={() => (s.economy.episode = false)}
    >Monthly portfolio</button
  ><Economics {s} />{:else}<Commercial {q} />{/if}
