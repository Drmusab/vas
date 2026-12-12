<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { timecode } from '$lib/transcript/domain';
  import type { ScenesStore } from '$lib/scenes-topics/scenes.state.svelte';
  let { store }: { store: ScenesStore } = $props();
  const pct = (value: number) => (value / store.data.asset.durationMs) * 100;
  let tracks = $derived(
    store.selection.topicId
      ? store.data.topics.filter((t) => t.id === store.selection.topicId)
      : store.data.topics.filter((t) => store.data.occurrences.some((o) => o.topicId === t.id)),
  );
</script>

<section class="panel st-timeline" aria-label="Scene and topic timeline">
  <div class="st-panel-heading">
    <h2><Icon name="timeline" size={17} />Scene & Topic Timeline</h2>
    <div class="st-controls">
      {#each ['scenes', 'topics', 'both'] as mode}<button
          class="st-toggle"
          class:active={store.mode === mode}
          aria-pressed={store.mode === mode}
          onclick={() => (store.mode = mode as typeof store.mode)}
          >{mode === 'both' ? 'Both Layers' : mode === 'scenes' ? 'Scenes' : 'Topics'}</button
        >{/each}<button
        class="icon-button"
        aria-label="Zoom out timeline"
        disabled={store.zoom <= 1}
        onclick={() => (store.zoom = Math.max(1, store.zoom - 0.5))}>−</button
      ><span class="st-muted">{store.zoom.toFixed(1)}×</span><button
        class="icon-button"
        aria-label="Zoom in timeline"
        disabled={store.zoom >= 8}
        onclick={() => (store.zoom = Math.min(8, store.zoom + 0.5))}>+</button
      ><button class="st-toggle" onclick={() => (store.zoom = 1)}>Fit</button><label
        ><input type="checkbox" bind:checked={store.transitions} />Transitions</label
      >
    </div>
  </div>
  <div class="st-timeline-scroll" role="region" aria-label="Scrollable media timeline">
    <div class="st-timeline-canvas" style:width={`${store.zoom * 100}%`}>
      <div class="st-ruler">
        {#each Array.from({ length: 9 }, (_, i) => (i / 8) * store.data.asset.durationMs) as time, i}<span
            style:left={`${(i / 8) * 100}%`}
            class:last={i === 8}>{timecode(time).slice(3)}</span
          >{/each}
      </div>
      {#if store.mode !== 'topics'}<div class="st-scene-track" aria-label="Scene intervals">
          {#each store.data.scenes as scene (scene.id)}<button
              class="st-scene-block"
              class:selected={store.selection.sceneId === scene.id}
              class:related={store.relatedSceneIds.includes(scene.id)}
              style:left={`${pct(scene.startMs)}%`}
              style:width={`${pct(scene.endMs - scene.startMs)}%`}
              title={`${scene.number}. ${scene.title} · ${timecode(scene.startMs)}–${timecode(scene.endMs)} · draft r${scene.revision}`}
              aria-label={`Timeline scene ${scene.number}: ${scene.title}`}
              aria-pressed={store.selection.sceneId === scene.id}
              onclick={() => store.selectScene(scene.id)}
              >{#if scene.thumbnail}<img
                  src={scene.thumbnail}
                  alt="Illustrative scene reference"
                />{:else}<Icon name="workflow" size={20} />{/if}<span
                >{String(scene.number).padStart(2, '0')}</span
              ><strong>{scene.title}</strong></button
            >{/each}{#if store.transitions}{#each store.data.scenes.slice(1) as s}<span
                class="st-transition"
                style:left={`${pct(s.startMs)}%`}
                title={`Scene boundary at ${timecode(s.startMs)}`}>◇</span
              >{/each}{/if}
        </div>{/if}
      {#if store.mode !== 'scenes'}<div
          class="st-topic-tracks"
          aria-label="Topic occurrence tracks"
        >
          {#each tracks as topic}<div
              class="st-topic-track"
              class:active={store.selection.topicId === topic.id}
            >
              <span class="st-track-name" title={topic.canonicalName}>{topic.canonicalName}</span
              >{#each store.data.occurrences.filter((o) => o.topicId === topic.id) as occurrence (occurrence.id)}<button
                  class="st-occurrence"
                  class:selected={store.selection.occurrenceId === occurrence.id}
                  style:left={`${pct(occurrence.startMs)}%`}
                  style:width={`${pct(occurrence.endMs - occurrence.startMs)}%`}
                  style:--topic-color={topic.color}
                  title={`${topic.canonicalName} · ${timecode(occurrence.startMs)}–${timecode(occurrence.endMs)} · ${occurrence.context}`}
                  aria-label={`Occurrence ${occurrence.id}`}
                  onclick={() => store.selectOccurrence(occurrence.id)}
                  ><span>{topic.canonicalName}</span></button
                >{/each}
            </div>{/each}
        </div>{/if}
      <svg
        class="st-waveform"
        viewBox="0 0 1024 38"
        preserveAspectRatio="none"
        role="img"
        aria-label="Deterministic audio waveform fixture, not analyzed audio"
        ><line
          x1="0"
          y1="19"
          x2="1024"
          y2="19"
          stroke="#31565d"
        />{#each store.data.waveform as amplitude, i}<line
            x1={i * 4}
            x2={i * 4}
            y1={19 - amplitude * 16}
            y2={19 + amplitude * 16}
            stroke="#64aaa7"
            stroke-width="2"
          />{/each}</svg
      >
      <div class="st-time-cursor" style:left={`${pct(store.selection.timeMs)}%`} aria-hidden="true">
        <span></span>
      </div>
    </div>
  </div>
  <div class="st-timeline-footer">
    <label
      >Preview position<input
        aria-label="Timeline position"
        type="range"
        min="0"
        max={store.data.asset.durationMs}
        step="1000"
        value={store.selection.timeMs}
        oninput={(e) => store.seek(Number(e.currentTarget.value))}
      /><time>{timecode(store.selection.timeMs)}</time></label
    ><span>Waveform & analysis: deterministic fixtures</span>
  </div>
  {#if !store.data.scenes.length}<p class="st-empty">
      No scenes or topic occurrences in this fixture.
    </p>{/if}
</section>
