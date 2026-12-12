<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import Frame from './Frame.svelte';
  import { Play, Pause, Square, SkipBack, SkipForward } from 'lucide-svelte';
  import { clock } from '$lib/storyboard/models';
  import type { StoryboardWorkspace } from '$lib/storyboard/workspace.svelte';
  let { w }: { w: StoryboardWorkspace } = $props();
  $effect(() => {
    if (!w.playing || w.view !== 'Animatic') return;
    let last = performance.now(),
      handle = 0;
    function frame(now: number) {
      if (!w.playing) return;
      const next = w.position + (now - last) * w.speed;
      last = now;
      w.seek(next);
      if (next >= w.total) {
        w.playing = false;
        return;
      }
      handle = requestAnimationFrame(frame);
    }
    handle = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(handle);
  });
</script>

<Panel prefix="sb" title="Sequence Strip" icon="play"
  >{#snippet actions()}<small>Animatic lite · {clock(w.total)}</small>{/snippet}
  <div class="sb-strip">
    {#each w.panels as p, i (p.id)}<button
        class:active={w.panelId === p.id}
        aria-label={'Jump to ' + p.id}
        onclick={() => w.select(p.id)}
        ><Frame
          reference={w.b.refs.find((r) => r.id === p.asset)}
          label={p.title}
          url={w.urls[p.asset]}
        /><small>{String(i + 1).padStart(2, '0')} · {clock(p.duration)}</small></button
      >{/each}
  </div>
  <div class="sb-transport">
    <button aria-label="Previous marker" disabled={!w.panels.length} onclick={() => w.step(-1)}
      ><SkipBack /></button
    ><button
      aria-label={w.playing ? 'Pause animatic' : 'Play animatic'}
      disabled={!w.total}
      onclick={() => {
        if (w.view !== 'Animatic') w.mode('Animatic');
        w.play();
      }}
      >{#if w.playing}<Pause />{:else}<Play />{/if}</button
    ><button
      aria-label="Stop animatic"
      disabled={!w.total}
      onclick={() => {
        w.playing = false;
        w.seek(0);
      }}><Square /></button
    ><button aria-label="Next marker" disabled={!w.panels.length} onclick={() => w.step(1)}
      ><SkipForward /></button
    ><small>{clock(w.position)}</small><input
      aria-label="Planned time"
      type="range"
      min="0"
      max={w.total || 1}
      step="50"
      value={w.position}
      oninput={(e) => w.seek(+e.currentTarget.value)}
    /><select aria-label="Playback speed" bind:value={w.speed}
      >{#each [0.5, 1, 1.5, 2] as n}<option value={n}>{n}×</option>{/each}</select
    ><label><input type="checkbox" bind:checked={w.captions} />Captions</label>
  </div></Panel
>
