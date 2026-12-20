<script lang="ts">
  import { Orbit, Bot, ChevronRight } from 'lucide-svelte';
  import { modal } from '$lib/components/shared/modal';
  import { roles, type Position } from '$lib/channels/competitors/domain';
  import { go, recommendations, type Props } from '$lib/channels/competitors/selectors';
  let { c, m, small }: Props = $props();
  let axis = $state('Depth'),
    group = $state('Niche');
  let showAll = $state(false);
  let tips = $derived(recommendations(m));
  function follow(tip: ReturnType<typeof recommendations>[number]) {
    if (tip.mode === 'Patterns') c.pattern = tip.ref;
    else if (tip.mode === 'Changes') c.change = tip.ref;
    else if (tip.mode === 'Whitespace') c.cell = tip.ref;
    else c.subject = tip.ref;
    showAll = false;
    go(c, tip.mode);
  }
  function coords(pos: Position) {
    const x = axis === 'Depth' ? pos.depth : pos.access,
      y = axis === 'Depth' ? pos.breadth : pos.diversity;
    const group = m.positions.filter((p) =>
      axis === 'Depth' ? p.depth === x && p.breadth === y : p.access === x && p.diversity === y,
    );
    const offset = group.indexOf(pos) - (group.length - 1) / 2;
    return { x: 10 + (x - 1) * 20, y: 86 - (y - 1) * 18 + offset * 9 };
  }
</script>

<section class="cp-card cp-atlas">
  <div class="cp-row">
    <h2><Orbit />Competitive Landscape Atlas</h2>
    {#if small}<button class="push" onclick={() => go(c, 'Landscape')}>Full view</button>{:else}
      <select aria-label="Position axes" bind:value={axis}
        ><option value="Depth">Depth / Breadth</option><option value="Access"
          >Accessibility / Diversity</option
        ></select
      >
      <select aria-label="Atlas relationship" bind:value={c.filters.role}
        ><option value="">All relationships</option>{#each roles as r}<option>{r}</option
          >{/each}</select
      >
      <select aria-label="Group by" bind:value={group}
        ><option>Niche</option><option>Market</option></select
      >{/if}
  </div>
  <div class="cp-chart">
    <span class="cp-axis">{axis === 'Depth' ? 'Topic breadth' : 'Format diversity'} ↑</span>
    <div class="cp-plot">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"
        ><path
          d="M0 50H100 M50 0V100"
          fill="none"
          stroke="#729da8"
          stroke-dasharray="3 3"
          vector-effect="non-scaling-stroke"
        /></svg
      >
      {#each m.positions as pos}
        {@const x = m.people.find((y) => y.id === pos.owner)!}
        {@const pt = coords(pos)}
        <button
          class="cp-point"
          data-role={x.tracking.primary}
          style:left={pt.x + '%'}
          style:top={pt.y + '%'}
          aria-label={'Position ' + x.displayName}
          aria-pressed={m.owner?.id === pos.owner}
          class:member={m.run?.cohort.owners.includes(x.id)}
          title={x.displayName + ' · ' + pos.basis}
          onclick={() => {
            c.selected = x.id;
            go(c, 'Landscape');
          }}><i></i><span>{x.displayName.split(' ')[0]}</span></button
        >
      {:else}<p>No reviewed coordinates in scope.</p>{/each}
    </div>
    <span class="cp-x">{axis === 'Depth' ? 'Educational depth' : 'Accessibility'} →</span>
  </div>
  <small>Qualitative review · Atlas 1.1 · rings mark cohort members</small>
  {#if !small}
    <p>
      Independent ordinal assessments, 1–5. Depth runs from summary to technical teardown, breadth
      from one topic to several domains. Accessibility runs from prerequisites required to
      beginner-ready. Diversity counts observed formats, capped at five. Tied positions are offset
      for readability. Distance cannot establish shared audiences.
    </p>
    {#each [...new Set(m.people.map( (x) => (group === 'Niche' ? x.relevantDomains[0] : x.tracking.locale) ))] as key}
      <div class="cp-row">
        <b>{key}</b
        >{#each m.people.filter((x) => (group === 'Niche' ? x.relevantDomains[0] : x.tracking.locale) === key) as x}<button
            aria-pressed={m.owner?.id === x.id}
            onclick={() => (c.selected = x.id)}>{x.displayName}</button
          >{/each}
      </div>{/each}
    {#each c.positions.filter((x) => x.owner === m.owner?.id && m.positions.some((y) => y.owner === x.owner)) as pos}<p
      >
        {pos.version} · {pos.basis} · depth {pos.depth}, breadth {pos.breadth}, access {pos.access},
        formats {pos.diversity} · {pos.observations.join(', ')}
      </p>{/each}
    <button onclick={() => go(c, 'Registry')}>Open dossier</button>
  {/if}
</section>
{#if small}<section class="cp-card cp-advisor">
    <div class="cp-row">
      <h2><Bot />Competitive Advisor</h2>
      {#if tips.length}<button class="push" onclick={() => (showAll = true)}
          >All {tips.length}</button
        >{/if}
    </div>
    {#each tips.slice(0, 4) as tip}
      <button class="cp-tip" title={tip.body} onclick={() => follow(tip)}>
        <span><b>{tip.name}</b><small>{tip.body}</small><em>{tip.target} · review</em></span
        ><ChevronRight /></button
      >
    {:else}<p>Collect permitted observations before review.</p>{/each}
    <small>Local rules · human review required</small>
    {#if showAll}<dialog
        use:modal
        aria-label="Competitive recommendations"
        onclose={() => (showAll = false)}
      >
        <div class="cp-row">
          <h2>Review recommendations</h2>
          <button class="push" onclick={() => (showAll = false)}>Close</button>
        </div>
        <p>Local rules on synthetic evidence. Each proposal requires human review.</p>
        {#each tips as tip}
          <div class="cp-panel">
            <h3>{tip.name}</h3>
            <span>{tip.body}</span>
            <small
              >{tip.ref} · {tip.target} · {tip.mode === 'Patterns'
                ? 'Check the pattern gallery for alternatives.'
                : 'No direct counterexample established for this signal.'}</small
            >
            <button onclick={() => follow(tip)}>Inspect {tip.mode}</button>
          </div>
        {/each}
      </dialog>{/if}
  </section>{/if}
