<script lang="ts">
  import { BarChart3, ZoomIn, ZoomOut, Maximize, ScanLine, ChevronRight } from 'lucide-svelte';
  import { tick } from 'svelte';
  import type { Workspace } from '$lib/runway/workspace.svelte';
  import { DAY, MIN, instant, hours, stamp, lanes } from '$lib/runway/models';
  import { calendar } from '$lib/runway/calendar';
  let { w }: { w: Workspace } = $props();
  let wrap = $state<HTMLDivElement>(),
    svg = $state<SVGSVGElement>(),
    width = $state(780);
  let anchor = $derived(instant(w.p.start)),
    r = $derived(w.audit.result),
    showBase = $state(true),
    showForecast = $state(true);
  let first = $derived(Math.floor(Math.min(anchor, ...r.rows.map((v) => v.start)) / DAY) * DAY),
    last = $derived(
      Math.max(
        anchor + DAY * 5,
        r.finish ?? 0,
        w.base?.result.finish ?? 0,
        w.forecast?.result.finish ?? 0,
        ...w.p.milestones.map((m) => instant(m.target)),
      ) + DAY,
    );
  let days = $derived(Math.ceil((last - first) / DAY)),
    unit = $derived(Math.max(16, (width - 132) / days) * w.zoom),
    plotWidth = $derived(116 + days * unit);
  const left = 116;
  const shortBarWidth = 70;
  const x = (t: number) => left + ((t - first) * unit) / DAY;
  const dayText = (t: number) =>
    new Date(t * MIN).toLocaleDateString('en-GB', {
      timeZone: 'UTC',
      weekday: 'short',
      day: '2-digit',
    });
  let laneRows = $derived.by(() => {
    let y = 60;
    return lanes.flatMap((lane) => {
      const items = w.visible.filter((i) => w.p.tasks.find((t) => t.id === i.id)?.lane === lane);
      if (!items.length) return [];
      const levels: { overlayEnds: number[]; labelRight: number }[] = [];
      const cells = items.map((item) => {
        const row = r.rows.find((p) => p.id === item.id),
          other = w.forecast?.result.rows.find((v) => v.id === item.id),
          base = w.base?.result.rows.find((v) => v.id === item.id);
        // Each overlay has its own vertical track within a lane.
        const overlays = [row, showBase ? base : null, showForecast ? other : null];
        const hasLabel = row && x(row.finish) - x(row.start) < shortBarWidth;
        const labelX = row ? Math.min(x(row.start), plotWidth - 75) : 0;
        let k = levels.findIndex(
          (level) =>
            overlays.every((v, i) => !v || level.overlayEnds[i] <= v.start) &&
            (!hasLabel || level.labelRight <= labelX),
        );
        if (k < 0) k = levels.length;
        levels[k] = {
          overlayEnds: overlays.map((v, i) => v?.finish ?? levels[k]?.overlayEnds[i] ?? -Infinity),
          labelRight: hasLabel
            ? labelX + item.title.length * 6 + 4
            : (levels[k]?.labelRight ?? -Infinity),
        };
        return { item, row, other, base, y: y + 11 + k * 34 };
      });
      const top = y,
        height = Math.max(56, levels.length * 34 + 19);
      y += height;
      return [{ lane, top, height, cells }];
    });
  });
  let cells = $derived(laneRows.flatMap((g) => g.cells)),
    height = $derived(125 + laneRows.reduce((a, b) => a + b.height, 0));
  let weeks = $derived.by(() => {
    const groups: { start: number; length: number; label: string }[] = [];
    for (let n = 0; n < days; n++) {
      const d = new Date((first + n * DAY) * MIN);
      if (n === 0 || d.getUTCDay() === 1)
        groups.push({
          start: n,
          length: 0,
          label: d.toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }),
        });
      groups.at(-1)!.length++;
    }
    return groups;
  });
  function seek(t: number) {
    wrap?.scrollTo({ left: Math.max(0, x(t) - width * 0.45), behavior: 'instant' });
  }
  $effect(() => {
    const serial = w.counter;
    if (serial) {
      const row = r.rows.find((v) => v.id === w.jump);
      if (row) void tick().then(() => seek(row.start));
      const g = w.p.milestones.find((g) => g.id === w.jump);
      if (g) void tick().then(() => seek(instant(g.target)));
    }
  });
  let drag: { id: string; resize: boolean; startX: number; last: number; unit: number } | null =
    null;
  function pointer(e: PointerEvent, id: string, resize = false) {
    if (e.button !== 0) return;
    e.stopPropagation();
    w.select(id);
    svg?.setPointerCapture(e.pointerId);
    drag = { id, resize, startX: e.clientX, last: 0, unit };
  }
  function move(e: PointerEvent) {
    if (!drag || (Math.abs(e.clientX - drag.startX) < 4 && !drag.last)) return;
    const row = r.rows.find((v) => v.id === drag!.id),
      t = w.task;
    if (!row || !t) return;
    const at = drag.resize ? row.finish : row.start,
      c = calendar(w.ctx.calendars, t.calendar, anchor);
    try {
      const target = Math.max(
        anchor,
        at + Math.round(((e.clientX - drag.startX) * DAY) / drag.unit / 30) * 30,
      );
      const delta = c.index(target) - c.index(at);
      if (delta !== drag.last) {
        drag.last = delta;
        w.movement(t.id, delta, drag.resize, false);
      }
    } catch {
      w.error = 'Drag within the scheduling horizon.';
    }
  }
  function end() {
    if (drag?.last && w.draft) w.open('Review schedule edit');
    else w.draft = null;
    drag = null;
  }
  function keyboard(e: KeyboardEvent, id: string) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      w.select(id);
      return;
    }
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      w.select(id);
      w.movement(id, e.key === 'ArrowRight' ? 60 : -60, e.shiftKey);
    }
  }
  function keySelect(e: KeyboardEvent, fn: () => void) {
    if (['Enter', ' '].includes(e.key)) {
      e.preventDefault();
      fn();
    }
  }
</script>

<section class="rw-panel rw-gantt">
  <header>
    <h2><BarChart3 />Production Runway Gantt</h2>
    <div class="rw-inline">
      <button
        aria-label="Zoom out"
        disabled={w.zoom <= 0.5}
        onclick={() => (w.zoom = Math.max(0.5, w.zoom - 0.25))}><ZoomOut /></button
      ><button aria-label="Zoom in" disabled={w.zoom >= 4} onclick={() => (w.zoom += 0.25)}
        ><ZoomIn /></button
      ><button
        onclick={() => {
          w.zoom = Math.min(
            1,
            Math.max(0.1, (width - left) / days / Math.max(16, (width - 132) / days)),
          );
          wrap?.scrollTo({ left: 0 });
        }}>Fit</button
      ><button aria-label="Focus Gantt" aria-pressed={w.focus} onclick={() => (w.focus = !w.focus)}
        ><Maximize /></button
      >
    </div>
  </header>
  <div class="rw-metrics">
    {#each [['Baseline', w.base ? hours(w.base.result.minutes) : 'Unapproved'], ['Forecast', w.forecast ? hours(w.forecast.result.minutes) : 'Awaiting baseline'], ['Observed work', w.progress?.percent != null ? w.progress.percent + '% · ' + w.progress.observed + '/' + w.progress.total : 'Unavailable'], ['Critical path', r.rows.filter((t) => t.critical).length + ' tasks'], ['Protected', w.p.milestones.filter((m) => m.protected).length + ' gates']] as m}<div
      >
        <small>{m[0]}</small><strong
          title={m[0] === 'Observed work'
            ? 'Worked / (worked + remaining) for items with observations. Count shows observation coverage.'
            : String(m[1])}>{m[1]}</strong
        >
      </div>{/each}
  </div>
  {#if !w.visible.length || !r.rows.length}<div class="rw-empty">
      <ScanLine /><strong
        >{!w.p.tasks.length
          ? 'Start with a compiled Blueprint contract'
          : !r.rows.length
            ? 'Schedule needs repair'
            : 'No matching work items'}</strong
      ><span
        >{r.findings[0]?.message ??
          'Select a package, clear the filters or import a contract.'}</span
      ><button
        onclick={() => {
          if (!w.p.tasks.length) w.open('Blueprint intake');
          else if (!r.rows.length) w.open('Dependencies');
          else {
            w.search = '';
            w.pkg = 'All packages';
            w.filter = 'All';
          }
        }}
        >{!w.p.tasks.length
          ? 'Import contract'
          : !r.rows.length
            ? 'Inspect dependencies'
            : 'Clear filters'}</button
      >
    </div>
  {:else}<div class="rw-scroll" bind:this={wrap} bind:clientWidth={width}>
      <svg
        bind:this={svg}
        width={plotWidth}
        {height}
        role="group"
        aria-label="Production schedule in UTC"
        onpointermove={move}
        onpointerup={end}
        onpointercancel={() => {
          drag = null;
          w.draft = null;
        }}
      >
        <defs
          ><pattern id="rw-baseline" width="5" height="5" patternUnits="userSpaceOnUse"
            ><path d="M0 5 L5 0" stroke="#7895af" stroke-width="1.2" /></pattern
          ><marker id="rw-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"
            ><path d="M0 0L5 2.5L0 5" fill="#5d9fba" /></marker
          ></defs
        >
        {#each Array(days) as _, i}{@const date = first + i * DAY}{@const day = new Date(
            date * MIN,
          ).getUTCDay()}<rect
            x={x(date)}
            y="22"
            width={unit}
            height={height - 22}
            fill={day === 0 || day === 6 ? '#0a1721' : '#122532'}
          /><line
            x1={x(date)}
            x2={x(date)}
            y1="23"
            y2={height}
            class="gridline"
          />{#if unit >= 17 || i % 2 === 0}<text x={x(date) + 3} y="46" class="rw-axis-label"
              >{unit >= 45 ? dayText(date) : new Date(date * MIN).getUTCDate()}</text
            >{/if}{/each}
        {#each weeks as week}<rect
            x={left + week.start * unit}
            y="0"
            width={week.length * unit}
            height="22"
            fill="#1b3443"
            stroke="#2d4b5c"
          /><text x={left + week.start * unit + 6} y="15"> Week of {week.label}</text>{/each}
        {#each laneRows as g}<rect
            x="0"
            y={g.top}
            width={left}
            height={g.height}
            fill="#162a37"
          /><text x="9" y={g.top + 20} class="rw-lane">{g.lane}</text><text
            x="9"
            y={g.top + 38}
            class="rw-muted"
            >{g.cells.length} · {hours(
              g.cells.reduce(
                (n, c) => n + (w.p.tasks.find((t) => t.id === c.item.id)?.effort ?? 0),
                0,
              ),
            )} effort</text
          ><line x1="0" x2={plotWidth} y1={g.top} y2={g.top} class="gridline" />{/each}
        {#each w.p.edges as e (e.id)}{@const a = cells.find((c) => c.item.id === e.from)}{@const b =
            cells.find((c) => c.item.id === e.to)}{#if a?.row && b?.row}{@const xa = x(
              e.type[0] === 'F' ? a.row.finish : a.row.start,
            )}{@const xb = x(e.type[1] === 'F' ? b.row.finish : b.row.start)}{@const path =
              'M ' + xa + ' ' + (a.y + 10) + ' H ' + (xa + 5) + ' V ' + (b.y + 10) + ' H ' + xb}<g
              role="button"
              tabindex="0"
              aria-label={'Dependency ' + e.id}
              class:dim={w.xray && !w.related.has(e.from) && !w.related.has(e.to)}
              onclick={() => w.select(e.id, 'Dependency')}
              onkeydown={(ev) => keySelect(ev, () => w.select(e.id, 'Dependency'))}
              ><title>{e.from} → {e.to} · {e.type}</title><path
                d={path}
                class="link"
                class:picked={w.id === e.id}
                marker-end="url(#rw-arrow)"
              /><path d={path} fill="none" stroke="transparent" stroke-width="10" /></g
            >{/if}{/each}
        {#each cells as c (c.item.id)}{#if c.row}{@const row =
              w.preview?.result.rows.find((t) => t.id === c.item.id) ?? c.row}{@const a = x(
              row.start,
            )}{@const size = Math.max(3, x(row.finish) - a)}<g
              class:dim={w.xray && w.kind === 'Task' && !w.related.has(c.item.id)}
            >
              {#if showBase && c.base}<rect
                  x={x(c.base.start)}
                  y={c.y + 23}
                  width={Math.max(2, x(c.base.finish) - x(c.base.start))}
                  height="6"
                  fill="url(#rw-baseline)"
                  stroke="#687c93"
                  stroke-dasharray="3 2"
                />{/if}
              {#if showForecast && c.other}<line
                  x1={x(c.other.start)}
                  x2={x(c.other.finish)}
                  y1={c.y + 21}
                  y2={c.y + 21}
                  stroke="#c19be4"
                  stroke-width="3"
                />{/if}
              <g
                role="button"
                tabindex="0"
                aria-label={'Schedule ' + c.item.title}
                class="rw-bar"
                class:selected={w.id === c.item.id}
                class:critical={row.critical}
                onpointerdown={(e) =>
                  pointer(e, c.item.id, (e.target as Element).classList.contains('rw-handle'))}
                onclick={() => w.select(c.item.id)}
                onkeydown={(e) => keyboard(e, c.item.id)}
                ><title>{c.item.title} · {stamp(row.start)} → {stamp(row.finish)} UTC</title><rect
                  x={a}
                  y={c.y}
                  width={size}
                  height="19"
                  rx="4"
                />{#if size < shortBarWidth}<text x={Math.min(a, plotWidth - 75)} y={c.y - 2}
                    >{c.item.title}</text
                  >{:else}<svg
                    x={a + 2}
                    y={c.y}
                    width={Math.max(1, size - 6)}
                    height="19"
                    overflow="hidden"><text x="2" y="13">{c.item.title}</text></svg
                  >{/if}<rect x={a + size - 5} y={c.y} width="6" height="19" class="rw-handle" /></g
              ></g
            >{/if}{/each}
        {#each w.p.milestones.filter((m) => w.filter !== 'Tasks' && m.items.some( (id) => cells.some((c) => c.item.id === id) )) as m, i}{@const a =
            x(instant(m.target))}<g
            role="button"
            tabindex="0"
            aria-label={'Milestone ' + m.title}
            onclick={() => {
              w.select(m.id, 'Milestone');
              seek(instant(m.target));
            }}
            onkeydown={(e) => keySelect(e, () => w.select(m.id, 'Milestone'))}
            ><line x1={a} x2={a} y1="52" y2={height - 47 + (i % 2) * 16} class="gate" /><path
              d={'M ' + a + ' ' + (height - 48 + (i % 2) * 16) + ' l 6 6 -6 6 -6 -6 z'}
              fill="#f1c46d"
            /><text x={a - 3} y={height - 30 + (i % 2) * 17} text-anchor="end">{m.title}</text></g
          >{/each}
        <text x="8" y="38" class="rw-lane">Execution lanes</text></svg
      >
    </div>{/if}
  <footer>
    <label><input type="checkbox" bind:checked={showBase} />Baseline</label><label
      ><input type="checkbox" bind:checked={showForecast} />Forecast</label
    ><span class="rw-key">Scenario</span><small>UTC · {Math.round(w.zoom * 100)}%</small><button
      disabled={!w.task}
      onclick={() => w.locate(w.id)}><ChevronRight />Locate</button
    >
  </footer>
  {#if w.draft && !w.dialog}<p role="status">
      Proposed edit · {w.changes?.rows.length ?? 0} affected items · {w.preview?.problems.length ??
        0} findings
    </p>{/if}
</section>
