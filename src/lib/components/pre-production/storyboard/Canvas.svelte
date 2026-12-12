<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import {
    Grid2X2,
    Clapperboard,
    Play,
    Maximize2,
    Minus,
    Plus,
    MoreHorizontal,
    Link2,
    ChevronLeft,
    ChevronRight,
    Pencil,
  } from 'lucide-svelte';
  import { clock, locate } from '$lib/storyboard/models';
  import { status } from '$lib/storyboard/planning';
  import type { StoryboardWorkspace } from '$lib/storyboard/workspace.svelte';
  import Frame from './Frame.svelte';
  let { w }: { w: StoryboardWorkspace } = $props();
  let preceding = $derived(
    w.view === 'Animatic'
      ? w.panels[w.panels.findIndex((p) => p.id === w.active?.id) - 1]
      : undefined,
  );
  let progress = $derived(
    w.view === 'Animatic' && w.active
      ? Math.min(
          1,
          Math.max(0, (w.position - w.active.start) / Math.min(650, w.active.end - w.active.start)),
        )
      : 1,
  );
  function drop(e: DragEvent, id: string) {
    e.preventDefault();
    if (!w.dragged || w.dragged === id) return;
    const dest = locate(w.b, id);
    const old = locate(w.b, w.dragged);
    w.relocate(
      w.dragged,
      dest.seq.id,
      dest.index - (old.seq.id === dest.seq.id && old.index < dest.index ? 1 : 0),
    );
    w.dragged = '';
  }
</script>

<Panel prefix="sb" title="Visual Sequence Canvas" icon="board">
  {#snippet actions()}<div class="sb-view-tabs">
      {#each [['Board', Grid2X2], ['Director', Clapperboard], ['Animatic', Play]] as entry}{@const Icon =
          entry[1] as typeof Play}<button
          class:active={w.view === entry[0]}
          aria-pressed={w.view === entry[0]}
          onclick={() => w.mode(entry[0] as typeof w.view)}><Icon />{entry[0]}</button
        >{/each}
    </div>{/snippet}
  <div class="sb-canvas-tools">
    <label><input type="checkbox" bind:checked={w.onlySeq} />This sequence</label><small
      >{w.visible.length} frames</small
    ><span class="sb-space"></span>{#if w.view === 'Board'}<button
        aria-label="Smaller frame cards"
        disabled={w.zoom <= 0}
        onclick={() => w.zoom--}><Minus /></button
      ><button aria-label="Larger frame cards" disabled={w.zoom >= 2} onclick={() => w.zoom++}
        ><Plus /></button
      >{/if}<button
      aria-label="Focus canvas"
      aria-pressed={w.focus}
      onclick={() => (w.focus = !w.focus)}><Maximize2 /></button
    >
  </div>
  {#if w.view === 'Board'}<div
      class="sb-board"
      class:dense={w.zoom === 0}
      class:wide={w.zoom === 2}
    >
      {#each w.visible as p (p.id)}{@const pos = w.rows.findIndex(
          (r) => r.id === p.id,
        )}{@const seq = locate(w.b, p.id).seq}
        <article
          class:selected={w.panelId === p.id}
          class:linked={w.highlighted.includes(p.id)}
          class="sb-card"
          aria-label={p.title}
        >
          <button
            class="sb-card-pick"
            title={p.intent}
            aria-label={'Select frame ' + p.id}
            aria-pressed={w.panelId === p.id}
            draggable="true"
            ondragstart={(e) => {
              w.dragged = p.id;
              e.dataTransfer?.setData('text/plain', p.id);
            }}
            ondragover={(e) => e.preventDefault()}
            ondrop={(e) => drop(e, p.id)}
            ondragend={() => (w.dragged = '')}
            onclick={() => w.select(p.id)}
            ondblclick={() => {
              w.select(p.id);
              w.open('Edit frame');
            }}
            onkeydown={(e) => {
              if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
                e.preventDefault();
                const delta = e.key === 'ArrowLeft' ? -1 : 1;
                if (e.altKey) {
                  w.select(p.id);
                  w.panelAction(delta < 0 ? 'Earlier' : 'Later');
                } else {
                  const next = w.visible[w.visible.indexOf(p) + delta];
                  if (next) {
                    w.select(next.id);
                    document.getElementById('sb-pick-' + next.id)?.focus();
                  }
                }
              }
            }}
            id={'sb-pick-' + p.id}
          >
            <span class="sb-card-meta"
              ><strong>{String(pos + 1).padStart(2, '0')}</strong><span>{seq.title}</span><time
                >{clock(p.duration)}</time
              ></span
            >
            <Frame
              reference={w.b.refs.find((r) => r.id === p.asset)}
              label={p.title}
              marks={p.marks}
              guide={p.guide}
              url={w.urls[p.asset]}
            />
            <span class="sb-card-text"
              ><b dir="auto">{p.title}</b>{#if w.zoom > 0}<span class="sb-card-intent" dir="auto"
                  >{p.intent}</span
                >{/if}<span class="sb-tag">{p.modality}</span><small>{p.id}</small></span
            ></button
          >
          <div class="sb-card-foot">
            <label title="Include in handoff"
              ><input
                type="checkbox"
                aria-label={'Mark ' + p.id}
                checked={w.marked.includes(p.id)}
                onchange={() => w.mark(p.id)}
              /></label
            ><small class:good={status(p, w.sources) === 'Approved'}>{status(p, w.sources)}</small
            ><span class="sb-space"></span>{#if p.anchors.length}<Link2 size={11} />{/if}<button
              aria-label={'Actions for ' + p.id}
              onclick={() => {
                w.select(p.id);
                w.open('Frame actions');
              }}><MoreHorizontal /></button
            >
          </div>
        </article>{:else}<div class="sb-empty">
          <Clapperboard /><strong
            >{w.panels.length ? 'No matching frames' : 'Plan your first frame'}</strong
          ><button
            onclick={() =>
              w.panels.length ? w.resetFilters() : w.open(w.seq ? 'Add frame' : 'Add sequence')}
            >{w.panels.length ? 'Clear filters' : w.seq ? 'Add frame' : 'Add sequence'}</button
          >
        </div>{/each}
    </div>
  {:else}{@const p = w.view === 'Animatic' ? w.activePanel : w.panel}{#if p}<div class="sb-hero">
        <div class="sb-preview-stage">
          {#if preceding && p.transition === 'Dissolve' && progress < 1}
            <Frame
              reference={w.b.refs.find((r) => r.id === preceding.asset)}
              marks={preceding.marks}
              guide={preceding.guide}
              label={preceding.title}
              url={w.urls[preceding.asset]}
              large
            />
          {/if}
          <div
            class="sb-preview-layer"
            style:opacity={['Dissolve', 'Fade'].includes(p.transition) ? progress : 1}
            style:clip-path={p.transition === 'Wipe'
              ? 'inset(0 ' + (100 - 100 * progress) + '% 0 0)'
              : p.transition === 'Progressive reveal'
                ? 'inset(0 0 ' + (100 - 100 * progress) + '% 0)'
                : undefined}
          >
            <Frame
              reference={w.b.refs.find((r) => r.id === p.asset)}
              marks={p.marks}
              guide={p.guide}
              label={p.title}
              url={w.urls[p.asset]}
              large
            />
          </div>
        </div>
        {#if w.view === 'Director' || w.captions}<div>
            <small>{p.id} · {p.modality} · {clock(p.duration)}</small>
            <h2 dir="auto">{p.title}</h2>
            <p dir="auto">{p.intent}</p>
          </div>{/if}
      </div>
      <div class="sb-director">
        <button aria-label="Previous frame" onclick={() => w.step(-1)}><ChevronLeft /></button
        ><button aria-label="Next frame" onclick={() => w.step(1)}><ChevronRight /></button
        >{#if w.view === 'Director'}<button onclick={() => w.open('Composition sketch')}
            ><Pencil />Plan composition</button
          ><button onclick={() => w.open('Edit frame')}>Edit frame</button>{:else}<span
            >{p.transition} · planned transition</span
          ><button onclick={() => w.play()}>{w.playing ? 'Pause' : 'Play'} preview</button>{/if}
      </div>{:else}<p>Add a frame to preview the sequence.</p>{/if}{/if}
</Panel>
