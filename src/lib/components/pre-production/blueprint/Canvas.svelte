<script lang="ts">
  import { Network, Minus, Plus, Maximize, ArrowUpRight, RotateCcw } from 'lucide-svelte';
  import type { Workspace } from '$lib/blueprint/workspace.svelte';
  import { active, connected } from '$lib/blueprint/models';
  let { w }: { w: Workspace } = $props();
  let zoom = $state(1),
    panX = $state(0),
    panY = $state(0),
    drag: { x: number; y: number; px: number; py: number } | undefined;
  let svg = $state<SVGSVGElement>()!;
  type Box = {
    key: string;
    id: string;
    title: string;
    column: number;
    selected: boolean;
    relevant: boolean;
    x: number;
    y: number;
  };
  let graph = $derived.by(() => {
    const sel = w.selected,
      p = w.plan;
    const groups = new Set<string>(),
      outputs = new Set<string>(),
      req = new Set<string>();
    if (sel?.kind === 'Requirement') {
      req.add(sel.id);
      connected(p, sel.id, 'Assignment').forEach((i) => groups.add(i));
      connected(p, sel.id, 'Satisfaction').forEach((i) => outputs.add(i));
    }
    if (sel?.kind === 'Work package') {
      groups.add(sel.id);
      connected(p, sel.id, 'Assignment', true).forEach((i) => req.add(i));
      connected(p, sel.id, 'Ownership').forEach((i) => outputs.add(i));
    }
    if (sel?.kind === 'Deliverable') {
      outputs.add(sel.id);
      connected(p, sel.id, 'Satisfaction', true).forEach((i) => req.add(i));
      connected(p, sel.id, 'Ownership', true).forEach((i) => groups.add(i));
    }
    const rs = w.report.requirements.filter((r) => req.has(r.id));
    const originIds = new Set(
      rs.flatMap((r) =>
        r.origins.map((o) => (o.kind === 'external' ? o.source : 'manual/' + r.id)),
      ),
    );
    const lanes = [
      ...['Origins', 'Requirements', 'Packages', 'Deliverables'].map(() => [] as Box[]),
    ];
    function box(column: number, key: string, id: string, title: string, relevant: boolean) {
      if (lanes[column].some((n) => n.key === key)) return;
      lanes[column].push({
        key,
        id,
        title,
        column,
        selected: sel?.id === key,
        relevant,
        x: 12 + column * 218,
        y: 41 + lanes[column].length * 68,
      });
    }
    for (const id of originIds) {
      const s = p.sources.find((s) => s.id === id);
      box(
        0,
        id,
        s?.entity ?? (id.startsWith('manual/') ? 'Manual origin' : id),
        s?.module ?? 'Editorial rationale',
        true,
      );
    }
    for (const [i, items, focus] of [
      [1, w.report.requirements, req],
      [2, w.report.packages, groups],
      [3, w.report.deliverables, outputs],
    ] as const) {
      for (const n of items.filter((n) => focus.has(n.id))) box(i, n.id, n.id, n.title, true);
      const other = items.find((n) => !focus.has(n.id) && active(n));
      if (other) box(i, other.id, other.id, other.title, false);
    }
    const boxes = lanes.flat();
    const edges: { from: Box; to: Box; lit: boolean; kind: string }[] = [];
    function edge(a: string, b: string, kind: string) {
      const from = boxes.find((n) => n.key === a),
        to = boxes.find((n) => n.key === b);
      if (from && to) edges.push({ from, to, kind, lit: from.relevant && to.relevant });
    }
    for (const r of rs)
      for (const o of r.origins)
        edge(o.kind === 'external' ? o.source : 'manual/' + r.id, r.id, 'Origin');
    for (const l of p.links)
      if (l.kind === 'Assignment' || l.kind === 'Ownership' || l.kind === 'Satisfaction')
        edge(l.from, l.to, l.kind);
    return {
      boxes,
      edges,
      h: Math.max(195, 48 + 68 * Math.max(...lanes.map((l) => l.length))),
      missing:
        sel?.kind === 'Requirement'
          ? [
              !originIds.size ? 'origin' : '',
              !groups.size ? 'work package' : '',
              !outputs.size ? 'deliverable' : '',
            ].filter(Boolean)
          : [],
    };
  });
  function labelLines(title: string) {
    const words = title.split(/\s+/),
      lines: string[] = [''];
    for (const word of words) {
      const i = lines.length - 1;
      if (lines[i] && (lines[i] + ' ' + word).length > 24) {
        lines.push(word);
      } else lines[i] = [lines[i], word].filter(Boolean).join(' ');
    }
    return [lines[0], lines.length > 2 ? lines[1] + '…' : (lines[1] ?? '')];
  }
  function reset() {
    zoom = 1;
    panX = 0;
    panY = 0;
  }
  function choose(n: Box) {
    if (n.column === 0) {
      w.open('Source reference', n.key);
      return;
    }
    w.select(n.id);
  }
  function point(e: PointerEvent) {
    const box = svg.getBoundingClientRect();
    const scale = Math.min(box.width / 875, box.height / graph.h);
    return { x: e.clientX / scale, y: e.clientY / scale };
  }
</script>

<section class="bp-panel bp-canvas">
  <header>
    <h2><Network />Production Blueprint Canvas</h2>
    <div class="bp-controls">
      <button
        aria-label="Zoom out"
        disabled={zoom <= 0.5}
        onclick={() => (zoom = Math.max(0.5, zoom - 0.25))}><Minus /></button
      ><span>{Math.round(zoom * 100)}%</span><button
        aria-label="Zoom in"
        disabled={zoom >= 2.5}
        onclick={() => (zoom = Math.min(2.5, zoom + 0.25))}><Plus /></button
      ><button onclick={reset}><Maximize />Fit</button>
    </div>
  </header>
  {#if graph.boxes.length}<div class="bp-graph">
      <svg
        bind:this={svg}
        viewBox={'0 0 875 ' + graph.h}
        role="group"
        aria-label="Blueprint traceability graph"
        onpointerdown={(e) => {
          if ((e.target as Element).closest('[role=button]')) return;
          const pt = point(e);
          drag = { ...pt, px: panX, py: panY };
          svg.setPointerCapture(e.pointerId);
        }}
        onpointermove={(e) => {
          if (drag) {
            const pt = point(e);
            panX = drag.px + pt.x - drag.x;
            panY = drag.py + pt.y - drag.y;
          }
        }}
        onpointerup={() => (drag = undefined)}
        onpointercancel={() => (drag = undefined)}
      >
        <g transform={'translate(' + panX + ' ' + panY + ') scale(' + zoom + ')'}>
          {#each ['Source reference', 'Requirement', 'Work package', 'Deliverable contract'] as label, i}<text
              x={12 + i * 218}
              y="25"
              class="bp-lane">{label}</text
            >{/each}
          {#each graph.edges as e}{@const x = e.from.x + 183}{@const y = e.from.y + 22}{@const end =
              e.to.y + 22}<path
              class:lit={e.lit}
              class:indirect={e.kind === 'Satisfaction'}
              d={e.kind === 'Satisfaction'
                ? 'M ' +
                  x +
                  ' ' +
                  (y + 12) +
                  ' Q ' +
                  (x + e.to.x) / 2 +
                  ' ' +
                  (Math.max(y, end) + 77) +
                  ' ' +
                  e.to.x +
                  ' ' +
                  (end + 12)
                : 'M ' +
                  x +
                  ' ' +
                  y +
                  ' C ' +
                  (x + 23) +
                  ' ' +
                  y +
                  ' ' +
                  (e.to.x - 23) +
                  ' ' +
                  end +
                  ' ' +
                  e.to.x +
                  ' ' +
                  end}><title>{e.kind} · {e.from.id} → {e.to.id}</title></path
            >{/each}
          {#each graph.boxes as n (n.key)}<g
              role="button"
              tabindex="0"
              aria-label={'Inspect ' + n.id}
              class="bp-node"
              class:dim={!n.relevant}
              class:chosen={n.selected}
              transform={'translate(' + n.x + ' ' + n.y + ')'}
              onclick={() => choose(n)}
              onkeydown={(e) => {
                if (['Enter', ' '].includes(e.key)) {
                  e.preventDefault();
                  choose(n);
                }
              }}
              ><title>{n.id} · {n.title}</title><rect width="183" height="56" rx="6" /><text
                x="10"
                y="18">{n.id.length > 22 ? n.id.slice(0, 20) + '…' : n.id}</text
              ><text x="10" y="35" class="bp-node-label">{labelLines(n.title)[0]}</text><text
                x="10"
                y="49"
                class="bp-node-label">{labelLines(n.title)[1]}</text
              ></g
            >{/each}
        </g></svg
      >
    </div>
    <div class="bp-graph-foot">
      <span
        >{graph.missing.length
          ? 'Missing ' + graph.missing.join(' · ')
          : 'Solid connections show origins and ownership. Dashes show satisfaction.'}</span
      >
      <div class="bp-controls">
        {#each [['Left', -32, 0], ['Right', 32, 0], ['Up', 0, -32], ['Down', 0, 32]] as direction, i}<button
            aria-label={'Pan graph ' + direction[0]}
            onclick={() => {
              panX += Number(direction[1]);
              panY += Number(direction[2]);
            }}>{['←', '→', '↑', '↓'][i]}</button
          >{/each}
      </div>
      <button onclick={() => w.open('Inspector')} disabled={!w.selected}
        ><ArrowUpRight />Inspect</button
      ><button aria-label="Reset graph view" onclick={reset}><RotateCcw /></button>
    </div>
  {:else}<p class="bp-empty">Add a requirement to start its traceability graph.</p>{/if}
</section>
