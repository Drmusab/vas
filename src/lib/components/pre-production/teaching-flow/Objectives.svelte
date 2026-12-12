<script lang="ts">
  import Panel from './Panel.svelte';
  import type { Draft } from '$lib/teaching-flow/models';
  import { coverage } from '$lib/teaching-flow/domain';
  let {
    draft,
    selected,
    query,
    filter,
    onselect,
    onedit,
    onmove,
    onreview,
  }: {
    draft: Draft;
    selected: string;
    query: string;
    filter: string;
    onselect: (id: string) => void;
    onedit: (id: string) => void;
    onmove: (id: string, delta: number) => void;
    onreview: (id: string) => void;
  } = $props();
  let rows = $derived(
    draft.objectives.filter(
      (o) =>
        (filter === 'All' || o.status === filter) &&
        [
          o.title,
          o.outcome,
          ...draft.concepts.filter((c) => o.concepts.includes(c.id)).map((c) => c.title),
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase()),
    ),
  );
  let ratio = $derived(coverage(draft).objectives);
</script>

<Panel title="Learning Objectives" icon="target" detail={draft.objectives.length + ' objectives'}>
  {#snippet actions()}<button onclick={() => onedit('')}>+ Add</button>{/snippet}
  <p class="tf-muted">{ratio[0]} of {ratio[1]} mapped · coverage of intended outcomes</p>
  {#if draft.mode === 'Explanation Clarity'}<p class="tf-note">
      Objectives are optional in Explanation Clarity Mode.
    </p>{/if}
  <div class="tf-objectives">
    {#each rows as o, i (o.id)}
      <article class:tf-selected={selected === o.id}>
        <button
          class="tf-objective-select"
          onclick={() => onselect(o.id)}
          aria-pressed={selected === o.id}
        >
          <span class="tf-index">{String(i + 1).padStart(2, '0')}</span><span
            ><strong dir="auto">{o.title}</strong><small dir="auto">{o.outcome}</small></span
          ></button
        >
        <div class="tf-row">
          <span class="tf-badge"
            >{o.unitIds.filter((id) => draft.units.some((u) => u.id === id)).length} units · {draft.checks.filter(
              (c) => c.objectiveId === o.id,
            ).length} checks</span
          ><span class="tf-status">{o.status}</span>
        </div>
        <div class="tf-row">
          <button onclick={() => onedit(o.id)} aria-label={'Edit objective ' + o.title}
            >Edit mapping</button
          >
          <button onclick={() => onreview(o.id)}>Review</button><button
            disabled={draft.objectives[0]?.id === o.id}
            onclick={() => onmove(o.id, -1)}
            aria-label={'Move objective ' + o.title + ' earlier'}>↑</button
          ><button
            disabled={draft.objectives.at(-1)?.id === o.id}
            onclick={() => onmove(o.id, 1)}
            aria-label={'Move objective ' + o.title + ' later'}>↓</button
          >
        </div>
      </article>
    {:else}<p class="tf-empty">No objectives match this view.</p>{/each}
  </div>
</Panel>
