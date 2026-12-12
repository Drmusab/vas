<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { Workspace } from '$lib/key-moments/workspace.svelte';
  import { clock, span, roleColors, display } from '$lib/key-moments/models';
  import { inspect, packTracks, validRange } from '$lib/key-moments/domain';
  let { w, expanded = false }: { w: Workspace; expanded?: boolean } = $props();
  let zoom = $state(1),
    center = $state(0),
    centerMoment = $state(''),
    showLayers = $state(false);
  const layers = ['Candidates', 'Speech', 'Visual', 'Role', 'Flags', 'Status'];
  let visible = $state(['Candidates']);
  let duration = $derived(w.project.asset.durationMs),
    width = $derived(duration / zoom),
    pivot = $derived(centerMoment === w.selected ? center : w.moment.range.startMs),
    start = $derived(Math.max(0, Math.min(duration - width, pivot - width / 2)));
  let layouts = $derived(
    visible.map((name) => {
      const cells = packTracks(w.results, duration, (m) => {
        if (name === 'Flags' && !inspect(w.project, m).length) return;
        if (name !== 'Speech' && name !== 'Visual') return m.range;
        const id =
          name === 'Speech'
            ? m.segments[1]
            : Object.keys(m.refs).find((id) => w.project.records[id]?.kind === 'visual');
        const record = id ? w.project.records[id] : undefined;
        return record?.available ? record.range : undefined;
      }).filter((c) => c.interval.endMs > start && c.interval.startMs < start + width);
      return { name, cells, count: Math.max(1, ...cells.map((c) => c.track + 1)) };
    }),
  );
  let focusSummary = $state('');
  const pct = (v: number) => Math.max(0, Math.min(100, (100 * (v - start)) / width));
  function scale(v: number) {
    center = w.time;
    centerMoment = w.selected;
    zoom = v;
  }
  let context = $derived(
    w.moment.segments
      .map((id) => w.project.records[id])
      .filter((s) => s?.available && s.range && validRange(s.range, duration)),
  );
  function jump(e: MouseEvent) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    w.seek(start + ((e.clientX - rect.left) / rect.width) * width);
  }
</script>

<div class="km-atlas" class:expanded>
  <div class="km-heading">
    <h2><Icon name="timeline" />Moment Atlas</h2>
    <small>Source · {clock(duration)}</small>
  </div>
  <div class="km-atlas-tools">
    <button class="km-link" onclick={() => (showLayers = !showLayers)} aria-expanded={showLayers}
      ><Icon name="layers" size={13} />Lanes</button
    >
    <div class="km-actions">
      <button aria-label="Zoom out" disabled={zoom === 1} onclick={() => scale(zoom / 2)}>−</button
      ><button aria-label="Zoom in" disabled={zoom === 16} onclick={() => scale(zoom * 2)}>+</button
      ><button onclick={() => scale(1)}>Fit</button>
    </div>
  </div>
  {#if showLayers}<div class="km-chips">
      {#each layers as layer}<label
          ><input type="checkbox" value={layer} bind:group={visible} /> {layer}</label
        >{/each}
    </div>{/if}
  <div class="km-axis">
    {#each layouts as layout (layout.name)}
      {@const lane = layout.name}
      <div class="km-lane" style:height={Math.max(20, layout.count * 17 + 4) + 'px'}>
        {#each layout.cells as cell (cell.moment.id)}
          {@const m = cell.moment}
          {@const interval = cell.interval}
          <button
            class="km-mark"
            class:active={m.id === w.selected}
            aria-label={lane + ' · ' + m.title + ' · ' + span(interval)}
            title={m.title + ' · ' + m.role + ' · ' + display(m.status) + ' · ' + span(interval)}
            style:left={pct(interval.startMs) + '%'}
            style:width={pct(interval.endMs) - pct(interval.startMs) + '%'}
            style:top={cell.track * 17 + 3 + 'px'}
            style:--role={roleColors[m.role]}
            onfocus={(e) => (focusSummary = e.currentTarget.title)}
            onblur={() => (focusSummary = '')}
            onclick={() => w.select(m.id)}
            >{lane === 'Flags'
              ? '!'
              : lane === 'Status'
                ? display(m.status)
                : lane === 'Role'
                  ? m.role
                  : ''}</button
          >
        {/each}
      </div>
      {#if visible.length > 1}<small>{lane}</small>{/if}
    {/each}
    {#if w.time >= start && w.time <= start + width}<i
        class="km-needle"
        style:left={pct(w.time) + '%'}
      ></i>{/if}
  </div>
  {#if focusSummary}<small>{focusSummary}</small>{/if}
  {#if context.length}<div class="km-context-track" title="Context envelope boundaries">
      {#each context as s}{#if s.range && s.range.endMs > start && s.range.startMs < start + width}<i
            style:left={pct(s.range.startMs) + '%'}
            style:width={pct(s.range.endMs) - pct(s.range.startMs) + '%'}
            class:chosen={s.id === w.moment.segments[1]}
          ></i>{/if}{/each}
    </div>{/if}
  <button
    class="km-ruler"
    aria-label="Seek along source ruler"
    onclick={(e) => (e.detail ? jump(e) : w.seek(start + width / 2))}
    >{#each [0, 0.25, 0.5, 0.75, 1] as tick}<span>{clock(start + tick * width)}</span
      >{/each}</button
  >
  {#if expanded}<small
      >{w.results.length} filtered moments · {layouts.length} visible lanes · {zoom}×</small
    >{/if}
</div>
