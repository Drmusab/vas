<script lang="ts">
  import { untrack } from 'svelte';
  import Frame from './Frame.svelte';
  import { clone, uid, type Mark, type Panel } from '$lib/storyboard/models';
  import { touch } from '$lib/storyboard/planning';
  import type { StoryboardWorkspace } from '$lib/storyboard/workspace.svelte';
  let { w }: { w: StoryboardWorkspace } = $props();
  const p = untrack(() => w.panel!);
  let marks = $state.raw(clone(p.marks)),
    guide = $state<Panel['guide']>(p.guide),
    tool = $state<Mark['kind']>('Subject'),
    label = $state('Subject'),
    x = $state(130),
    y = $state(66),
    trail = $state.raw<[number, number][]>([]),
    past = $state.raw<Mark[][]>([]),
    future = $state.raw<Mark[][]>([]);
  let stage: HTMLButtonElement;
  let pointer: number | null = null;
  function point(e: PointerEvent): [number, number] {
    const r = stage.getBoundingClientRect();
    return [
      Math.min(260, Math.max(0, Math.round(((e.clientX - r.left) * 260) / r.width))),
      Math.min(132, Math.max(0, Math.round(((e.clientY - r.top) * 132) / r.height))),
    ];
  }
  function update(next: Mark[]) {
    past = [...past.slice(-59), marks];
    future = [];
    marks = next;
  }
  function place(points?: [number, number][]) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 260 || y < 0 || y > 132) {
      w.err = 'Choose a point inside the frame.';
      return;
    }
    if (tool === 'Label' && !label.trim()) {
      w.err = 'Enter a label.';
      return;
    }
    w.err = '';
    update([
      ...marks,
      {
        id: uid('M'),
        kind: tool,
        x,
        y,
        label,
        points:
          tool === 'Stroke'
            ? (points ?? [
                [x, y],
                [Math.min(x + 12, 260), y],
              ])
            : undefined,
      },
    ]);
  }
  function undo(redo: boolean) {
    const from = redo ? future : past;
    if (!from.length) return;
    const next = from.at(-1)!;
    if (redo) {
      future = from.slice(0, -1);
      past = [...past, marks];
    } else {
      past = from.slice(0, -1);
      future = [...future, marks];
    }
    marks = next;
  }
</script>

<label
  >Composition guide<select aria-label="Composition guide" bind:value={guide}
    ><option>None</option><option>Thirds</option><option>Center</option></select
  ></label
><button
  class="sb-sketch"
  aria-label="Sketch surface"
  bind:this={stage}
  onpointerdown={(e) => {
    if (pointer !== null) return;
    pointer = e.pointerId;
    stage.setPointerCapture(pointer);
    [x, y] = point(e);
    trail = [[x, y]];
  }}
  onpointermove={(e) => {
    if (pointer === e.pointerId && tool === 'Stroke') trail = [...trail, point(e)];
  }}
  onpointercancel={() => {
    pointer = null;
    trail = [];
  }}
  onpointerup={(e) => {
    if (pointer !== e.pointerId) return;
    pointer = null;
    [x, y] = point(e);
    place([...trail, [x, y]]);
    trail = [];
  }}
  onclick={(e) => {
    if (e.detail === 0) place();
  }}
>
  <Frame
    reference={w.b.refs.find((r) => r.id === p.asset)}
    url={w.urls[p.asset]}
    label={p.title}
    {guide}
    marks={trail.length && tool === 'Stroke'
      ? [...marks, { id: 'drawing', kind: 'Stroke', x, y, label: '', points: trail }]
      : marks}
  /></button
>
<div class="sb-two">
  <label
    >Mark<select aria-label="Sketch tool" bind:value={tool}
      >{#each ['Subject', 'Arrow', 'Box', 'Label', 'Stroke'] as k}<option>{k}</option
        >{/each}</select
    ></label
  ><label>Label<input aria-label="Sketch label" bind:value={label} /></label><label
    >X (0–260)<input type="number" bind:value={x} /></label
  ><label>Y (0–132)<input type="number" bind:value={y} /></label>
</div>
<div class="sb-actions">
  <button onclick={() => place()}>Place mark</button><button
    disabled={!past.length}
    onclick={() => undo(false)}>Undo sketch</button
  ><button disabled={!future.length} onclick={() => undo(true)}>Redo sketch</button><button
    disabled={!marks.length}
    onclick={() => update([])}>Clear sketch</button
  >
</div>
<small>{marks.length} marks · choose a position on the frame or enter coordinates.</small><button
  class="sb-primary"
  onclick={() => {
    if (
      w.edit((panel, b) => {
        panel.marks = clone(marks);
        panel.guide = guide;
        touch(b, panel);
      })
    )
      w.close();
  }}>Save composition</button
>
