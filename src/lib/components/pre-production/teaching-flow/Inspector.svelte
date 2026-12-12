<script lang="ts">
  import Panel from './Panel.svelte';
  import { clock } from '$lib/teaching-flow/models';
  import type { FlowData } from '$lib/teaching-flow/models';
  import { activeFindings, freshness, timed } from '$lib/teaching-flow/domain';
  let {
    data,
    selected,
    onselect,
    onedit,
    onsources,
    onreview,
    onfindings,
    onrevalidate,
  }: {
    data: FlowData;
    selected: string;
    onselect: (id: string) => void;
    onedit: (id: string) => void;
    onsources: () => void;
    onreview: () => void;
    onfindings: () => void;
    onrevalidate: () => void;
  } = $props();
  let unit = $derived(timed(data.draft).find((u) => u.id === selected));
  let index = $derived(data.draft.units.findIndex((u) => u.id === selected));
  const names = (ids: string[]) =>
    ids.map((id) => data.draft.concepts.find((c) => c.id === id)?.title ?? id).join(', ') ||
    'None assigned';
</script>

<Panel
  title="Teaching Inspector"
  icon="clipboard"
  detail={index + 1 + ' / ' + data.draft.units.length}
>
  {#snippet actions()}<button
      disabled={index <= 0}
      onclick={() => onselect(data.draft.units[index - 1].id)}
      aria-label="Previous teaching unit">‹</button
    ><button
      disabled={index >= data.draft.units.length - 1}
      onclick={() => onselect(data.draft.units[index + 1].id)}
      aria-label="Next teaching unit">›</button
    >{/snippet}
  {#if unit}
    <h3 dir="auto">{unit.title}</h3>
    <div class="tf-row">
      <span class="tf-status">{unit.status}</span><span
        class:tf-warning={freshness(data, unit) !== 'Current'}>{freshness(data, unit)}</span
      >
    </div>
    <dl class="tf-definition">
      <div>
        <dt>Planned range</dt>
        <dd>{clock(unit.startMs)}–{clock(unit.endMs)}</dd>
      </div>
      <div>
        <dt>Function</dt>
        <dd>{unit.function}</dd>
      </div>
      <div>
        <dt>Objective</dt>
        <dd>
          {data.draft.objectives
            .filter((o) => o.unitIds.includes(unit.id))
            .map((o) => o.title)
            .join('; ') || 'Not mapped'}
        </dd>
      </div>
      <div>
        <dt>Required</dt>
        <dd>{names(unit.requires)}</dd>
      </div>
      <div>
        <dt>Introduced</dt>
        <dd>{names(unit.introduces)}</dd>
      </div>
      <div>
        <dt>Explained here</dt>
        <dd>{names(unit.explains)}</dd>
      </div>
      <div>
        <dt>Referenced</dt>
        <dd>{names(unit.mentions)}</dd>
      </div>
      <div>
        <dt>Explained earlier</dt>
        <dd>{names([...new Set(data.draft.units.slice(0, index).flatMap((u) => u.explains))])}</dd>
      </div>
      <div>
        <dt>Deferred</dt>
        <dd>
          {names(data.draft.deferrals.filter((d) => d.from === unit.id).map((d) => d.conceptId))}
        </dd>
      </div>
    </dl>
    <button class="tf-wide" onclick={onsources}
      >Inspect {Object.keys(unit.refs).length} source anchors ↗</button
    >
    <div class="tf-note">
      {activeFindings(data).filter((f) => f.unitId === unit.id).length} current findings
      <button onclick={onfindings}>Review findings</button>
    </div>
    <div class="tf-actions">
      <button onclick={() => onedit(unit.id)}>Edit unit</button><button onclick={onreview}
        >Review status</button
      ><button onclick={onrevalidate}>Revalidate references</button>
    </div>
    <p class="tf-muted">
      Script / Storyboard target: unassigned. Linked scenes and beats are read-only fixture
      references.
    </p>
  {/if}
</Panel>
