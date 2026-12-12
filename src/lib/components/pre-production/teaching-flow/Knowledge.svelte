<script lang="ts">
  import Panel from './Panel.svelte';
  import type { Draft } from '$lib/teaching-flow/models';
  import { clock } from '$lib/teaching-flow/models';
  import { debt, density, cyclic, timed } from '$lib/teaching-flow/domain';
  let {
    draft,
    selected,
    concept,
    compact,
    onconcept,
    onselect,
    onedit,
  }: {
    draft: Draft;
    selected: string;
    concept: string;
    compact: boolean;
    onconcept: (id: string) => void;
    onselect: (id: string) => void;
    onedit: (kind: string, id: string) => void;
  } = $props();
  let neighbors = $derived(
    draft.dependencies
      .filter((e) => e.from === concept || e.to === concept)
      .flatMap((e) => [e.from, e.to]),
  );
  let rows = $derived(debt(draft));
  const pos = (id: string) => {
    const i = draft.concepts.findIndex((c) => c.id === id);
    return { x: 75 + (i % 3) * 140, y: 32 + Math.floor(i / 3) * 63 };
  };
</script>

<div class="tf-secondary">
  <Panel
    title="Prerequisite Map"
    icon="network"
    detail={draft.concepts.length + ' concepts'}
    collapsible
    {compact}
  >
    <svg
      class="tf-graph"
      viewBox="0 0 440 205"
      role="img"
      aria-label="Directed concept prerequisites. Select a concept below or inspect the relationship table."
    >
      <defs
        ><marker
          id="tf-arrow"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#76c8c1" /></marker
        ></defs
      >
      {#each draft.dependencies as edge}<path
          d={'M ' +
            pos(edge.from).x +
            ' ' +
            (pos(edge.from).y + 10) +
            ' L ' +
            pos(edge.to).x +
            ' ' +
            (pos(edge.to).y - 10)}
          stroke="#59968f"
          stroke-width="1.4"
          marker-end="url(#tf-arrow)"
        />{/each}
      {#each draft.concepts as c}<g
          ><rect
            x={pos(c.id).x - 64}
            y={pos(c.id).y - 13}
            width="128"
            height="28"
            rx="10"
            fill={c.id === concept ? '#19564e' : '#162c39'}
            stroke={neighbors.includes(c.id) ? '#7edfd0' : '#658697'}
          /><text
            x={pos(c.id).x}
            y={pos(c.id).y + 5}
            text-anchor="middle"
            fill="#e0ecef"
            font-size="10">{c.title}</text
          ></g
        >{/each}
    </svg>
    <div class="tf-chips">
      {#each draft.concepts as c}<button
          class:active={c.id === concept}
          onclick={() => onconcept(c.id)}>{c.title}</button
        >{/each}
    </div>
    <p class:tf-warning={cyclic(draft)} class="tf-muted">
      {cyclic(draft)
        ? 'Circular dependency requires repair.'
        : 'Directed prerequisites · each edge has an editorial rationale.'}
    </p>
    <details>
      <summary>Relationships & rationale</summary>{#each draft.dependencies as e, i}<div
          class="tf-list-row"
        >
          <span
            >{draft.concepts.find((c) => c.id === e.from)?.title} → {draft.concepts.find(
              (c) => c.id === e.to,
            )?.title}<small>{e.rationale}</small></span
          ><button onclick={() => onedit('dependency', String(i))}>Edit</button>
        </div>{/each}<button onclick={() => onedit('dependency', '')}>+ Dependency</button>
    </details>
  </Panel>
  <Panel
    title="Cognitive Pressure Terrain"
    icon="chart"
    detail="Annotated information density"
    collapsible
    {compact}
  >
    <div class="tf-density" role="group" aria-label="Information density by teaching unit">
      {#each timed(draft) as u}<button
          class:active={selected === u.id}
          style={'flex:' + Math.max(1, u.durationMs)}
          title={clock(u.startMs) + '–' + clock(u.endMs) + ' planned'}
          onclick={() => onselect(u.id)}
          aria-label={'Inspect density for ' + u.title}
          ><span
            class="tf-density-bar"
            style={'height:' + Math.max(12, density(draft, u).points * 20) + 'px'}
          ></span><strong>{density(draft, u).level}</strong><small>{u.title}</small></button
        >{/each}
    </div>
    <p class="tf-muted">
      Widths follow planned duration. Producer annotations and a local rubric; no viewer
      measurements.
    </p>
    <details>
      <summary>Rubric & accessible data</summary>
      <p>
        Terms/min: &gt;2 adds 1, &gt;5 adds 2. Unmet prerequisites add up to 2. More than 2 visual
        elements adds 1. Continuous explanation over 120s adds 1. Total 0–1: Low; 2–3: Moderate; ≥4:
        Elevated. Missing terms or invalid duration: Unknown.
      </p>
      <div class="tf-table-wrap">
        <table>
          <thead><tr><th>Unit / planned time</th><th>Level</th><th>Rule basis</th></tr></thead
          ><tbody
            >{#each timed(draft) as u}<tr
                ><td>{u.title}<small>{clock(u.startMs)}–{clock(u.endMs)}</small></td><td
                  >{density(draft, u).level}</td
                ><td>{density(draft, u).reasons.join('; ')}</td></tr
              >{/each}</tbody
          >
        </table>
      </div>
    </details>
  </Panel>
  <Panel
    title="Knowledge Debt Ledger"
    icon="book"
    detail={rows.filter((r) => r.status !== 'Resolved').length + ' open concepts'}
    collapsible
    {compact}
  >
    {#each rows.filter((r) => r.status !== 'Resolved') as row}<div
        class="tf-debt-row"
        class:tf-linked={concept === row.concept.id}
      >
        <button class="tf-text-button" onclick={() => onconcept(row.concept.id)}
          >{row.concept.title}</button
        ><span class="tf-status">{row.status}</span><small
          >First: {clock(row.first.startMs)} · explained: {row.explanation
            ? clock(row.explanation.startMs)
            : 'Unassigned'} · delay: {row.distanceMs === null
            ? 'Unknown'
            : clock(row.distanceMs)}</small
        >{#if row.plan}<small>{row.plan.rationale}</small>{/if}<button
          onclick={() => onedit('deferral', row.concept.id)}>Inspect deferral</button
        >
      </div>{:else}<p>No unresolved knowledge debt for this audience assumption.</p>{/each}
  </Panel>
</div>
