<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { graphEdges, label, progression, proposalStale } from '$lib/narrative/domain';
  import { linkTypes } from '$lib/narrative/models';
  import type { NarrativeStore } from '$lib/narrative/narrative.state.svelte';
  let { store }: { store: NarrativeStore } = $props();
  let edges = $derived(graphEdges(store.data, store.filter));
  let points = $derived(progression(store.data));
  let basePoints = $derived(progression(store.baseline));
  let compare = $state(false);
  let graphScroll = $state<HTMLDivElement>();
  let graphZoom = $state(1);
  let nodes = $derived(store.ordered);
  const color = (type: string) =>
    type === 'evidence_support'
      ? '#93c6a7'
      : type === 'contrast'
        ? '#d7b774'
        : type === 'callback'
          ? '#bfa1dc'
          : '#76c5ca';
  const point = (id: string) => {
    const i = nodes.findIndex((n) => n.id === id);
    return { x: 70 + (i % 4) * 145, y: 40 + Math.floor(i / 4) * 76 };
  };
  const line = (values: typeof points, key: 'tension' | 'clarity') =>
    values
      .map((p, i) => `${25 + (i * 350) / Math.max(1, values.length - 1)},${130 - p[key] * 20}`)
      .join(' ');
</script>

<div class="n-intelligence">
  {#if store.view === 'Beats'}
    <section class="panel">
      <header class="n-panel-head">
        <div>
          <h2><Icon name="list" size={17} /> Beat editing workspace</h2>
          <p>{store.data.framework} · roles are optional, never a mandatory scaffold</p>
        </div>
        <button class="button" onclick={() => store.editBeat()}>Edit selected beat</button>
      </header>
      <div class="n-beat-table">
        <table>
          <thead><tr><th>Beat / role</th><th>Sources</th><th>Threads</th><th>Review</th></tr></thead
          ><tbody
            >{#each store.ordered as b}<tr class:selected={b.id === store.selection.beatId}
                ><td
                  ><button class="n-link" onclick={() => store.selectBeat(b.id)}>{b.title}</button
                  ><small>{b.role} · {b.durationMs / 1000}s</small></td
                ><td>{b.anchorIds.length}</td><td>{b.threadIds.length}</td><td>{b.review}</td></tr
              >{/each}</tbody
          >
        </table>
      </div>
    </section>
  {:else if store.view === 'Promise / Payoff'}
    <section class="panel">
      <header class="n-panel-head">
        <div>
          <h2><Icon name="target" size={17} /> Promise / Payoff</h2>
          <p>Planned resolution, with intentional exceptions</p>
        </div>
        <button class="button" onclick={() => store.openPromise()}>+ Promise</button>
      </header>
      <div class="n-card-list">
        {#each store.data.promises as p}<button
            class="n-promise"
            class:selected={p.setupId === store.selection.beatId ||
              p.payoffId === store.selection.beatId}
            onclick={() => store.openPromise(p)}
            ><span class="n-badge">{label(p.status)}</span><strong>{p.description}</strong>
            <p>
              {store.data.beats.find((b) => b.id === p.setupId)?.title ?? 'Missing setup'} → {store.data.beats.find(
                (b) => b.id === p.payoffId,
              )?.title ?? 'No payoff assigned'}
            </p>
            <small>Expected: {p.expected}</small><small>Planned: {p.planned || 'Not defined'}</small
            >{#if p.exception}<small>Nonlinear exception: {p.exception}</small>{/if}</button
          >{/each}
      </div>
    </section>
  {:else if store.view === 'Proposals'}
    <section class="panel">
      <header class="n-panel-head">
        <div>
          <h2><Icon name="clipboard" size={17} /> Editorial proposals</h2>
          <p>Inspect impact before approving a local change</p>
        </div>
        <button class="button" onclick={() => store.openProposal()}>+ Proposal</button>
      </header>
      <div class="n-card-list">
        {#each store.data.proposals as p}<button
            class="n-proposal-card"
            onclick={() => store.openProposal(p)}
            ><span class="n-badge"
              >{p.review}{p.review === 'proposed' && proposalStale(store.data, p)
                ? ' · stale'
                : ''}</span
            ><strong>{p.title}</strong>
            <p>{p.rationale}</p>
            <small>{p.role} · {p.origin} · {p.priority} priority</small><small>{p.impact}</small
            ></button
          >{/each}
      </div>
    </section>
  {:else}
    <section class="panel">
      <header class="n-panel-head">
        <div>
          <h2><Icon name="network" size={17} /> Narrative dependencies</h2>
          <p>Typed relationships · {edges.length} visible connections</p>
        </div>
        <button class="button" onclick={() => store.openLink()}>+ Link</button>
      </header>
      <div class="n-graph-tools">
        <select aria-label="Relationship type filter" bind:value={store.filter}
          ><option value="all">All relationships</option>{#each linkTypes as t}<option value={t}
              >{label(t)}</option
            >{/each}</select
        ><button
          class="button"
          aria-label="Zoom dependency graph out"
          onclick={() => (graphZoom = Math.max(0.8, graphZoom - 0.2))}>−</button
        ><button
          class="button"
          aria-label="Zoom dependency graph in"
          onclick={() => (graphZoom = Math.min(2, graphZoom + 0.2))}>+</button
        ><button
          class="button"
          onclick={() => {
            graphZoom = 1;
            graphScroll?.scrollTo({ left: 0, top: 0 });
          }}>Reset graph</button
        >
      </div>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (focusable scroll region supplies keyboard pan without dragging) -->
      <div
        class="n-dependency-scroll"
        bind:this={graphScroll}
        tabindex="0"
        role="region"
        aria-label="Dependency graph; scroll to pan"
      >
        <div
          class="n-dependency-canvas"
          style:width={`${610 * graphZoom}px`}
          style:height={`${Math.ceil(nodes.length / 4) * 76 + 20}px`}
        >
          <svg
            width="100%"
            height="100%"
            viewBox={`0 0 610 ${Math.ceil(nodes.length / 4) * 76 + 20}`}
            preserveAspectRatio="none"
            role="img"
            aria-label="Directed narrative relationships"
            ><defs
              ><marker
                id="n-arrow"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
                ><path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" /></marker
              ></defs
            >{#each edges as edge}{@const from = point(edge.from)}{@const to = point(edge.to)}<path
                d={`M${from.x},${from.y} C${from.x + 45},${from.y + 35} ${to.x - 45},${to.y - 35} ${to.x},${to.y}`}
                stroke={color(edge.type)}
                stroke-width={edge.from === store.selection.beatId ||
                edge.to === store.selection.beatId
                  ? 3
                  : 1.3}
                stroke-dasharray={edge.type === 'requires_context' ||
                edge.type === 'concept_prerequisite'
                  ? '5 3'
                  : edge.type === 'editorial_reference'
                    ? '2 4'
                    : 'none'}
                fill="none"
                marker-end="url(#n-arrow)"
                opacity={edge.from === store.selection.beatId || edge.to === store.selection.beatId
                  ? 1
                  : 0.5}><title>{label(edge.type)}: {edge.explanation}</title></path
              >{/each}</svg
          >
          {#each nodes as beat, i (beat.id)}{@const p = point(beat.id)}<button
              class="n-graph-node"
              class:selected={beat.id === store.selection.beatId}
              style:left={`${((p.x - 60) / 610) * 100}%`}
              style:top={`${p.y - 22}px`}
              style:width={`${(120 / 610) * 100}%`}
              aria-label={`Graph beat ${beat.id}`}
              aria-pressed={beat.id === store.selection.beatId}
              onclick={() => store.selectBeat(beat.id)}
              ><small>{i + 1} · {beat.role}</small><span dir="auto">{beat.title}</span></button
            >{/each}
        </div>
      </div>
      <details class="n-edge-list" open={store.view === 'Dependencies'}>
        <summary>Inspect relationships · accessible list</summary>{#each edges as edge}<button
            class:selected={store.selection.linkId === edge.id}
            onclick={() => {
              store.selectBeat(edge.from);
              store.openLink(edge);
            }}
            ><span class="n-edge-key" style:color={color(edge.type)}
              >{edge.type === 'callback' ? '↩' : edge.type === 'contrast' ? '↔' : '→'}
              {label(edge.type)}</span
            ><strong
              >{store.data.beats.find((b) => b.id === edge.from)?.title} → {store.data.beats.find(
                (b) => b.id === edge.to,
              )?.title}</strong
            ><small>{edge.explanation} · {edge.review}</small></button
          >{/each}
      </details>
    </section>
  {/if}
  <section class="panel n-progression">
    <header class="n-panel-head">
      <div>
        <h2><Icon name="chart" size={17} /> Editorial progression</h2>
        <p>Illustrative Editorial Model · planning units 0–5</p>
      </div>
      <label><input type="checkbox" bind:checked={compare} /> Compare saved baseline</label>
    </header>
    <svg
      viewBox="0 0 400 156"
      role="img"
      aria-label="Illustrative tension and educational clarity curves"
      ><path
        d="M25 15 V130 H380"
        stroke="#3c5360"
        fill="none"
      />{#each [0, 1, 2, 3, 4, 5] as n}<text x="8" y={134 - n * 20} fill="#8ea5b4" font-size="9"
          >{n}</text
        >{/each}<polyline
        points={line(points, 'tension')}
        fill="none"
        stroke="#bea1d8"
        stroke-width="2"
      /><polyline
        points={line(points, 'clarity')}
        fill="none"
        stroke="#73d2c3"
        stroke-width="2"
      />{#if compare}<polyline
          points={line(basePoints, 'clarity')}
          fill="none"
          stroke="#bdc8d1"
          stroke-dasharray="4 4"
          stroke-width="1.5"
        />{/if}{#each points as p, i}<g
          role="button"
          tabindex="0"
          aria-label={`Curve point ${p.title}: tension ${p.tension}, clarity ${p.clarity}`}
          onclick={() => store.selectBeat(p.id)}
          onkeydown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              store.selectBeat(p.id);
            }
          }}
          ><circle
            cx={25 + (i * 350) / Math.max(1, points.length - 1)}
            cy={130 - p.clarity * 20}
            r={store.selection.beatId === p.id ? 5 : 3}
            fill="#73d2c3"
          /><title>{p.title}: {p.reason}</title></g
        >{/each}</svg
    >
    <div class="n-legend">
      <span>● Tension: authored intent</span><span>● Clarity: annotated structure − findings</span
      >{#if compare}<span>┄ Baseline r{store.baseline.revision}</span>{/if}
    </div>
    <p class="n-curve-reason">{points.find((p) => p.id === store.selection.beatId)?.reason}</p>
    <p class="n-muted">These values do not measure retention, engagement, or learning outcomes.</p>
  </section>
  <section class="panel n-review" id="n-review">
    <header class="n-panel-head">
      <h2><Icon name="warning" size={17} /> Structural review</h2>
      <span class="n-badge">{store.findings.length} open</span>
    </header>
    <div>
      {#each store.findings as f}<button
          onclick={() => {
            if (f.beatIds[0]) store.selectBeat(f.beatIds[0]);
          }}
          class:selected={f.beatIds.includes(store.selection.beatId)}
          ><span>{f.severity === 'blocking' ? '⛔' : '△'} {f.kind} · {f.severity}</span>
          <p>{f.message}</p></button
        >{/each}{#if !store.findings.length}<p class="n-empty">
          No structural findings. Editorial approval remains separate.
        </p>{/if}
    </div>
  </section>
</div>
