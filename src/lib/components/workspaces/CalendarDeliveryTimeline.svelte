<script lang="ts">
  import { tick } from 'svelte';
  import {
    AlertTriangle,
    ArrowUpRight,
    ChevronDown,
    ChevronRight,
    GitBranch,
    Layers,
    ShieldAlert,
  } from 'lucide-svelte';
  import type { CalendarEventProjection } from '$lib/calendar/model';
  import type {
    DeliveryTimelineModel,
    TimelineGroupBy,
    TimelineItem,
    TimelineLayerState,
    TimelineRangeDays,
  } from '$lib/calendar/timeline';
  import { isRunwayEvent } from '$lib/calendar/view-model';

  let {
    model,
    groupBy,
    rangeDays,
    layers,
    selectedEventId,
    ongroupchange,
    onrangechange,
    onlayerchange,
    onselectevent,
  }: {
    model: DeliveryTimelineModel;
    groupBy: TimelineGroupBy;
    rangeDays: TimelineRangeDays;
    layers: TimelineLayerState;
    selectedEventId: string | null;
    ongroupchange: (next: TimelineGroupBy) => void;
    onrangechange: (next: TimelineRangeDays) => void;
    onlayerchange: (key: keyof TimelineLayerState) => void;
    onselectevent: (event: CalendarEventProjection, trigger?: HTMLElement | null) => void;
  } = $props();

  let collapsedLanes = $state<Record<string, boolean>>({});
  let hoveredEventId = $state<string | null>(null);

  // Virtualization window for large timeline datasets (> 40 lanes) without losing keyboard/selection access
  const VIRTUAL_THRESHOLD = 40;
  const ROW_HEIGHT_PX = 86;
  let scrollEl = $state<HTMLDivElement | null>(null);
  let scrollTop = $state(0);
  let viewportHeight = $state(540);

  let useVirtual = $derived(model.lanes.length > VIRTUAL_THRESHOLD);
  let maxScrollTop = $derived(
    useVirtual ? Math.max(0, model.lanes.length * ROW_HEIGHT_PX - viewportHeight) : 0,
  );
  let clampedScrollTop = $derived(useVirtual ? Math.min(scrollTop, maxScrollTop) : 0);
  let visibleStartIdx = $derived(
    useVirtual ? Math.max(0, Math.floor(clampedScrollTop / ROW_HEIGHT_PX) - 4) : 0,
  );
  let visibleEndIdx = $derived(
    useVirtual
      ? Math.min(
          model.lanes.length,
          Math.ceil((clampedScrollTop + viewportHeight) / ROW_HEIGHT_PX) + 6,
        )
      : model.lanes.length,
  );
  let visibleLanes = $derived(model.lanes.slice(visibleStartIdx, visibleEndIdx));
  let topSpacerPx = $derived(useVirtual ? visibleStartIdx * ROW_HEIGHT_PX : 0);
  let bottomSpacerPx = $derived(
    useVirtual ? Math.max(0, (model.lanes.length - visibleEndIdx) * ROW_HEIGHT_PX) : 0,
  );

  $effect(() => {
    if (!useVirtual && scrollTop !== 0) {
      scrollTop = 0;
      if (scrollEl) scrollEl.scrollTop = 0;
    } else if (useVirtual && scrollTop > maxScrollTop) {
      scrollTop = maxScrollTop;
      if (scrollEl) scrollEl.scrollTop = maxScrollTop;
    }
  });

  async function focusLaneIndex(targetIdx: number, preferMarker = false) {
    if (model.lanes.length === 0) {
      scrollEl?.focus({ preventScroll: true });
      return;
    }
    const clamped = Math.max(0, Math.min(model.lanes.length - 1, targetIdx));
    if (useVirtual && scrollEl) {
      const targetTop = Math.max(
        0,
        Math.min(maxScrollTop, clamped * ROW_HEIGHT_PX - Math.floor(viewportHeight / 3)),
      );
      if (clamped < visibleStartIdx + 2 || clamped >= visibleEndIdx - 2) {
        scrollTop = targetTop;
        scrollEl.scrollTop = targetTop;
      }
    }
    await tick();
    const row = scrollEl?.querySelector<HTMLElement>(
      `.tl-lane-row[aria-rowindex="${clamped + 1}"]`,
    );
    const target = preferMarker
      ? (row?.querySelector<HTMLElement>('.tl-marker, .tl-lane-toggle') ?? row)
      : (row?.querySelector<HTMLElement>('.tl-lane-toggle, .tl-marker') ?? row);
    if (target) target.focus();
    else scrollEl?.focus({ preventScroll: true });
  }

  export async function focusEvent(eventId: string | null): Promise<boolean> {
    if (!scrollEl) return false;
    if (eventId) {
      const laneIdx = model.lanes.findIndex((lane) =>
        lane.items.some((item) => item.event.id === eventId),
      );
      if (laneIdx >= 0) {
        await focusLaneIndex(laneIdx, true);
        const btn = scrollEl.querySelector<HTMLElement>(
          `.tl-marker[data-event-id="${CSS.escape(eventId)}"]`,
        );
        if (btn) {
          btn.focus();
          return true;
        }
        return document.activeElement !== document.body;
      }
    }
    scrollEl.focus({ preventScroll: true });
    return true;
  }

  function handleScroll(e: Event) {
    if (!useVirtual) return;
    const container = e.currentTarget as HTMLDivElement;
    const activeBefore = document.activeElement as HTMLElement | null;
    const hadFocusInside = Boolean(activeBefore && container.contains(activeBefore));
    scrollTop = container.scrollTop;
    if (hadFocusInside) {
      queueMicrotask(() => {
        if (
          activeBefore &&
          !activeBefore.isConnected &&
          (document.activeElement === document.body || !document.activeElement)
        ) {
          container.focus({ preventScroll: true });
        }
      });
    }
  }

  function handleGridKeydown(e: KeyboardEvent) {
    if (!['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) return;
    const targetEl = e.target as HTMLElement | null;
    const rowEl = targetEl?.closest<HTMLElement>('.tl-lane-row[aria-rowindex]');
    const currentIdx = rowEl ? Number(rowEl.getAttribute('aria-rowindex')) - 1 : visibleStartIdx;
    const pageStep = Math.max(1, Math.floor(viewportHeight / ROW_HEIGHT_PX));
    let nextIdx = currentIdx;
    if (e.key === 'ArrowDown') nextIdx = currentIdx + 1;
    else if (e.key === 'ArrowUp') nextIdx = currentIdx - 1;
    else if (e.key === 'PageDown') nextIdx = currentIdx + pageStep;
    else if (e.key === 'PageUp') nextIdx = currentIdx - pageStep;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = model.lanes.length - 1;
    e.preventDefault();
    void focusLaneIndex(nextIdx, Boolean(targetEl?.classList.contains('tl-marker')));
  }

  let focusEventId = $derived(hoveredEventId ?? selectedEventId);
  let relevantEdges = $derived(
    !layers.dependencies
      ? []
      : focusEventId
        ? model.edges.filter((e) => e.fromEventId === focusEventId || e.toEventId === focusEventId)
        : model.edges.slice(0, 24),
  );

  function toggleLane(key: string) {
    collapsedLanes = { ...collapsedLanes, [key]: !collapsedLanes[key] };
  }

  function itemAriaLabel(item: TimelineItem): string {
    const parts = [item.event.title, item.stage, item.event.statusLabel];
    if (item.drift.available) parts.push(`Drift ${item.drift.label}`);
    if (item.passportRef) parts.push(`Manual passport ${item.passportRef}`);
    if (item.criticalPath) parts.push('Critical path');
    return parts.join(' · ');
  }
</script>

<section class="delivery-timeline" aria-label="Delivery Timeline">
  <div class="tl-controls">
    <div class="tl-group" role="group" aria-label="Group timeline lanes by">
      <span class="tl-label">Group by</span>
      {#each [['workspace', 'Workspace'], ['project', 'Project'], ['channel', 'Channel']] as [id, label] (id)}
        <button
          type="button"
          class:active={groupBy === id}
          aria-pressed={groupBy === id}
          onclick={() => ongroupchange(id as TimelineGroupBy)}
        >
          {label}
        </button>
      {/each}
    </div>

    <div class="tl-group" role="group" aria-label="Timeline horizon">
      <span class="tl-label">Horizon</span>
      {#each [14, 30, 60] as days (days)}
        <button
          type="button"
          class="tabular"
          class:active={rangeDays === days}
          aria-pressed={rangeDays === days}
          onclick={() => onrangechange(days as TimelineRangeDays)}
        >
          {days}d
        </button>
      {/each}
    </div>

    <div class="tl-layers" role="group" aria-label="Timeline layers">
      <span class="tl-label"><Layers size={12} /> Layers</span>
      {#each [['planned', 'Planned'], ['actual', 'Actual'], ['simulated', 'Simulated'], ['dependencies', 'Dependencies'], ['resources', 'Resources']] as [key, label] (key)}
        <button
          type="button"
          class="tl-layer-pill"
          class:active={layers[key as keyof TimelineLayerState]}
          aria-pressed={layers[key as keyof TimelineLayerState]}
          onclick={() => onlayerchange(key as keyof TimelineLayerState)}
        >
          {label}
        </button>
      {/each}
    </div>
  </div>

  <div class="tl-legend" aria-label="Timeline evidence legend">
    <span><i class="leg-band"></i>Permitted window</span>
    <span><i class="leg-plan"></i>Planned</span>
    <span><i class="leg-actual"></i>Actual / Observed</span>
    <span><i class="leg-sim"></i>Simulated receipt</span>
    <span><i class="leg-dep"></i>Dependency ({model.edges.length})</span>
    {#if layers.resources && !model.hasAuthoritativeResources}
      <span class="leg-unknown"
        >Resource capacity: Unknown (no authoritative reservations in range)</span
      >
    {/if}
  </div>

  {#if model.lanes.length === 0}
    <p class="vp-empty tl-empty">
      No scheduled windows, milestones, or evidence fall inside {model.startDay} → {model.endDay}.
      Navigate range or expand horizon to 30d / 60d.
    </p>
  {:else}
    <div
      bind:this={scrollEl}
      class="tl-scroll"
      class:is-virtual={useVirtual}
      style={useVirtual ? `max-height: ${viewportHeight}px; overflow-y: auto;` : undefined}
      onscroll={handleScroll}
      onkeydown={handleGridKeydown}
      tabindex="-1"
      role="grid"
      aria-label="Delivery Timeline lanes"
      aria-rowcount={model.lanes.length}
    >
      <div class="tl-canvas">
        <div class="tl-axis-row" role="row">
          <div class="tl-lane-header-col" role="columnheader">
            Lane ({model.lanes.length}) ·
            <span class="tabular">{model.totalItemsInRange} items</span>
          </div>
          <div class="tl-axis-track" role="columnheader">
            {#each model.ticks as tick (tick.day)}
              <span
                class="tl-tick tabular"
                class:today={tick.isToday}
                style={`left: ${tick.leftPct}%;`}
              >
                {tick.label}
              </span>
            {/each}
            {#if model.todayPct !== null}
              <span
                class="tl-today-pin"
                style={`left: ${model.todayPct}%;`}
                title="Current time indicator"
              ></span>
            {/if}
          </div>
        </div>

        {#if topSpacerPx > 0}
          <div style={`height: ${topSpacerPx}px;`} aria-hidden="true"></div>
        {/if}

        {#each visibleLanes as lane, idx (lane.key)}
          {@const collapsed = Boolean(collapsedLanes[lane.key])}
          <div
            class="tl-lane-row"
            role="row"
            aria-rowindex={visibleStartIdx + idx + 1}
            data-timeline-lane={lane.key}
          >
            <div class="tl-lane-meta" role="rowheader">
              <button
                type="button"
                class="tl-lane-toggle"
                aria-expanded={!collapsed}
                onclick={() => toggleLane(lane.key)}
              >
                {#if collapsed}<ChevronRight size={14} />{:else}<ChevronDown size={14} />{/if}
                <span class="tl-lane-name" dir="auto">{lane.label}</span>
              </button>
              <small class="tl-lane-sub" dir="auto">
                {lane.subtitle} · <span class="tabular">{lane.items.length}</span>
                {#if lane.blockerCount > 0}
                  · <span class="tl-blocker-txt">{lane.blockerCount} blocker</span>
                {/if}
              </small>
            </div>

            <div class="tl-track" role="gridcell">
              {#if model.todayPct !== null}
                <span class="tl-today-line" style={`left: ${model.todayPct}%;`} aria-hidden="true"
                ></span>
              {/if}

              {#if collapsed}
                <div class="tl-collapsed-summary tabular">
                  {lane.items.length} item{lane.items.length === 1 ? '' : 's'} collapsed
                  {#if lane.actualCount > 0}· {lane.actualCount} actual{/if}
                  {#if lane.simulatedCount > 0}· {lane.simulatedCount} simulated{/if}
                </div>
              {:else}
                {#each lane.items as item (item.event.id)}
                  {#if layers.planned && item.windowLeftPct !== null && item.windowWidthPct > 0}
                    <span
                      class="tl-window-band"
                      style={`left: ${item.windowLeftPct}%; width: ${item.windowWidthPct}%;`}
                      title={`Permitted window: ${item.event.permittedWindow?.openUtcIso} → ${item.event.permittedWindow?.endUtcIso}`}
                    ></span>
                  {/if}

                  {#if layers.planned && item.plannedLeftPct !== null}
                    <button
                      type="button"
                      class="tl-marker"
                      data-event-id={item.event.id}
                      class:booking={item.event.kind === 'calendar-window' &&
                        Boolean(item.event.bookingKind)}
                      class:pub-window={item.event.kind === 'calendar-window' &&
                        !item.event.bookingKind}
                      class:runway={isRunwayEvent(item.event)}
                      class:publishing={item.event.kind === 'publishing-release'}
                      class:critical={item.criticalPath}
                      class:selected={selectedEventId === item.event.id}
                      style={`left: ${item.plannedLeftPct}%;${item.plannedWidthPct > 2 ? ` width: ${Math.min(36, item.plannedWidthPct)}%;` : ''}`}
                      aria-label={itemAriaLabel(item)}
                      onmouseenter={() => (hoveredEventId = item.event.id)}
                      onmouseleave={() => (hoveredEventId = null)}
                      onclick={(e) => onselectevent(item.event, e.currentTarget)}
                    >
                      <span class="tl-marker-title" dir="auto">{item.event.title}</span>
                      <span class="tl-marker-tags">
                        {#if item.criticalPath}<em class="tag-crit">CP</em>{/if}
                        {#if item.hasHardConflict}<ShieldAlert size={11} />{/if}
                        {#if item.drift.available}
                          <em
                            class="tag-drift tabular"
                            class:sim={item.drift.isSimulated}
                            title={`Drift vs historical plan: ${item.drift.label}`}
                          >
                            {item.drift.label}
                          </em>
                        {/if}
                        {#if layers.resources && item.resourceRefs.length > 0}
                          <em class="tag-res">{item.resourceRefs[0]}</em>
                        {/if}
                      </span>
                    </button>
                  {/if}

                  {#if item.actualLeftPct !== null && ((item.evidenceClassification === 'simulated-receipt' && layers.simulated) || (item.evidenceClassification !== 'simulated-receipt' && item.evidenceClassification !== 'unavailable' && layers.actual))}
                    <button
                      type="button"
                      class="tl-actual-dot"
                      class:simulated={item.evidenceClassification === 'simulated-receipt'}
                      class:user-reported={item.evidenceClassification === 'user-reported'}
                      style={`left: ${item.actualLeftPct}%;`}
                      title={`${item.evidenceClassification}: ${item.event.actualEvidence.actualTimestampIso} (${item.drift.label})`}
                      aria-label={`${item.evidenceClassification} marker for ${item.event.title}`}
                      onclick={(e) => onselectevent(item.event, e.currentTarget)}
                    >
                      {item.evidenceClassification === 'simulated-receipt' ? 'SIM' : 'ACT'}
                    </button>
                  {/if}
                {/each}

                {#if lane.items.some((i) => i.passportRef)}
                  <div class="tl-passport-strip">
                    {#each lane.items.filter((i) => i.passportRef) as pItem (pItem.event.id + ':pp')}
                      <a
                        class="tl-passport-link"
                        href={pItem.passportDeepLink ?? pItem.event.source.deepLink}
                      >
                        Passport {pItem.passportRef}
                        <ArrowUpRight size={11} />
                      </a>
                    {/each}
                  </div>
                {/if}
              {/if}
            </div>
          </div>
        {/each}

        {#if bottomSpacerPx > 0}
          <div style={`height: ${bottomSpacerPx}px;`} aria-hidden="true"></div>
        {/if}
      </div>
    </div>

    {#if layers.dependencies && relevantEdges.length > 0}
      <div class="tl-dep-bar" aria-label="Active timeline dependencies">
        <strong><GitBranch size={13} /> Dependencies ({relevantEdges.length})</strong>
        <div class="tl-dep-chips">
          {#each relevantEdges as edge (edge.id)}
            <span
              class="tl-dep-chip"
              class:pending={edge.pendingPrerequisite}
              class:critical={edge.critical}
            >
              {#if edge.pendingPrerequisite}<AlertTriangle size={11} />{/if}
              {edge.sourceOwner}: {edge.fromEventId.split(':').pop()} → {edge.toEventId
                .split(':')
                .pop()}
              {#if edge.pendingPrerequisite}
                (prerequisite pending){/if}
            </span>
          {/each}
        </div>
      </div>
    {/if}
  {/if}
</section>

<style>
  .delivery-timeline {
    display: grid;
    gap: 10px;
    min-width: 0;
  }
  .tl-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .tl-group,
  .tl-layers {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 3px;
    padding: 3px 5px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #28414e);
    background: light-dark(var(--bg-overlay), #0c1b24);
  }
  .tl-label {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    color: var(--text-muted);
    padding: 0 4px;
  }
  .tl-group button,
  .tl-layer-pill {
    padding: 4px 8px;
    border-radius: 6px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-muted);
    font-size: 11.5px;
    font-weight: 560;
  }
  .tl-group button.active,
  .tl-layer-pill.active {
    color: var(--text-primary);
    background: light-dark(var(--bg-elevated), #163440);
    border-color: light-dark(oklch(0.66 0.07 182), #34686d);
  }
  .tl-legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    font-size: 11px;
    color: var(--text-muted);
  }
  .tl-legend span {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .tl-legend i {
    display: inline-block;
    width: 10px;
    height: 8px;
    border-radius: 2px;
  }
  .leg-band {
    background: light-dark(oklch(0.86 0.04 195), #1d4a57);
    border: 1px dashed #63c7d8;
  }
  .leg-plan {
    background: #63d6bc;
  }
  .leg-actual {
    background: #77e09f;
    border-radius: 999px !important;
  }
  .leg-sim {
    background: #e3bd79;
    border-radius: 999px !important;
  }
  .leg-dep {
    background: #8fb4e8;
  }
  .leg-unknown {
    color: light-dark(oklch(0.45 0.08 82), #e9c98a);
  }
  .tl-scroll {
    max-width: 100%;
    overflow-x: auto;
    border: 1px solid light-dark(var(--border), #2a424f);
    border-radius: 8px;
    background: light-dark(var(--bg-elevated), #0d1d26);
  }
  .tl-canvas {
    min-width: 760px;
  }
  .tl-axis-row,
  .tl-lane-row {
    display: grid;
    grid-template-columns: 220px minmax(520px, 1fr);
    border-bottom: 1px solid light-dark(var(--border-soft), #1e333e);
  }
  .tl-axis-row {
    position: sticky;
    top: 0;
    z-index: 4;
    background: light-dark(var(--bg-overlay), #132732);
  }
  .tl-lane-header-col {
    padding: 8px 10px;
    font-size: 11px;
    font-weight: 620;
    color: var(--text-primary);
    border-right: 1px solid light-dark(var(--border), #263f4c);
  }
  .tl-axis-track {
    position: relative;
    height: 32px;
  }
  .tl-tick {
    position: absolute;
    top: 8px;
    font-size: 10.5px;
    color: var(--text-muted);
    white-space: nowrap;
  }
  .tl-tick.today {
    color: light-dark(oklch(0.42 0.1 178), #78e3cc);
    font-weight: 700;
  }
  .tl-today-pin {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    background: #63d6bc;
  }
  .tl-lane-meta {
    padding: 8px 10px;
    border-right: 1px solid light-dark(var(--border), #263f4c);
    display: grid;
    align-content: start;
    gap: 3px;
    min-width: 0;
  }
  .tl-lane-toggle {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    border: 0;
    background: transparent;
    color: var(--text-primary);
    font-size: 12.5px;
    font-weight: 600;
    padding: 0;
    text-align: start;
    min-width: 0;
  }
  .tl-lane-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tl-lane-sub {
    font-size: 11px;
    color: var(--text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tl-blocker-txt {
    color: light-dark(oklch(0.45 0.14 22), #ffb4bc);
    font-weight: 600;
  }
  .tl-track {
    position: relative;
    min-height: 76px;
    padding: 8px 0;
  }
  .tl-today-line {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 1px;
    background: rgb(99 214 188 / 45%);
    pointer-events: none;
  }
  .tl-collapsed-summary {
    padding: 12px 14px;
    font-size: 11.5px;
    color: var(--text-muted);
  }
  .tl-window-band {
    position: absolute;
    top: 10px;
    height: 12px;
    border-radius: 4px;
    background: light-dark(oklch(0.88 0.03 195 / 60%), rgb(40 116 136 / 34%));
    border: 1px dashed light-dark(oklch(0.55 0.08 195), #5ec3d8);
    pointer-events: none;
  }
  .tl-marker {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 240px;
    margin: 14px 4px 4px 0;
    padding: 4px 8px;
    border-radius: 6px;
    border: 1px solid light-dark(var(--border), #355464);
    border-left: 3px solid #9fa5e1;
    background: light-dark(var(--bg-overlay), #142b37);
    color: var(--text-primary);
    font-size: 11px;
    text-align: left;
    transform: translateX(-8%);
  }
  .tl-marker.booking {
    border-left-color: #63d6bc;
  }
  .tl-marker.pub-window {
    border-left-color: #5cc3dc;
  }
  .tl-marker.runway {
    border-left-color: #70abd7;
  }
  .tl-marker.publishing {
    border-left-color: #c59ef2;
  }
  .tl-marker.critical {
    border-color: light-dark(oklch(0.65 0.11 26), #9e5360);
  }
  .tl-marker.selected {
    outline: 2px solid var(--accent, #6ad9c4);
    outline-offset: 1px;
  }
  .tl-marker-title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tl-marker-tags {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .tag-crit,
  .tag-drift,
  .tag-res {
    font-style: normal;
    font-size: 9.5px;
    padding: 1px 4px;
    border-radius: 4px;
    background: light-dark(var(--bg-elevated), #0d1d26);
    border: 1px solid light-dark(var(--border), #2d4b5a);
  }
  .tag-crit {
    color: light-dark(oklch(0.45 0.14 22), #ffb4bc);
  }
  .tag-drift.sim {
    color: light-dark(oklch(0.45 0.09 82), #f2d29b);
  }
  .tl-actual-dot {
    position: absolute;
    bottom: 6px;
    transform: translateX(-50%);
    padding: 1px 5px;
    border-radius: 999px;
    border: 1px solid #3c8c67;
    background: light-dark(oklch(0.93 0.04 160), #143f30);
    color: light-dark(oklch(0.35 0.1 160), #84ebb3);
    font-size: 9px;
    font-weight: 700;
  }
  .tl-actual-dot.simulated {
    border-color: #8c6f35;
    background: light-dark(oklch(0.95 0.03 82), #342914);
    color: light-dark(oklch(0.44 0.09 82), #f4d28b);
  }
  .tl-actual-dot.user-reported {
    border-color: #4b709c;
    background: light-dark(oklch(0.94 0.03 240), #182f46);
    color: light-dark(oklch(0.4 0.09 240), #a6d1ff);
  }
  .tl-passport-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 4px 10px 0;
  }
  .tl-passport-link {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-size: 10.5px;
    color: light-dark(oklch(0.42 0.09 182), #8ee4d4);
  }
  .tl-dep-bar {
    display: grid;
    gap: 6px;
    padding: 8px 10px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #263f4c);
    background: light-dark(var(--bg-overlay), #0c1b24);
    font-size: 11.5px;
  }
  .tl-dep-bar strong {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .tl-dep-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .tl-dep-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 7px;
    border-radius: 6px;
    border: 1px solid light-dark(var(--border), #2c4654);
    background: light-dark(var(--bg-elevated), #11242f);
    font-size: 11px;
  }
  .tl-dep-chip.pending {
    border-color: light-dark(oklch(0.7 0.1 82), #7a6030);
    color: light-dark(oklch(0.45 0.09 82), #f2d29b);
  }
  .tl-dep-chip.critical {
    border-color: light-dark(oklch(0.7 0.12 22), #7a3c48);
  }
  .tabular {
    font-variant-numeric: tabular-nums;
  }
</style>
