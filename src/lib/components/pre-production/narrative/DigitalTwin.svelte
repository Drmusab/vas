<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { NarrativeStore } from '$lib/narrative/narrative.state.svelte';
  import { grounding, graphEdges, label } from '$lib/narrative/domain';
  import { timecode } from '$lib/transcript/domain';
  let { store }: { store: NarrativeStore } = $props();
  let scroll: HTMLDivElement;
  let selectedSources = $derived(
    store.data.sourceOrder.filter(
      (s) =>
        s.beatIds.includes(store.selection.beatId) ||
        s.anchorIds.some((a) => store.beat?.anchorIds.includes(a)),
    ),
  );
  let chapterIndex = $derived(new Map(store.data.chapterOrder.map((id, i) => [id, i])));
  let relatedEdges = $derived(
    graphEdges(store.data).filter(
      (l) => l.from === store.selection.beatId || l.to === store.selection.beatId,
    ),
  );
  let width = $derived(Math.max(980, store.data.chapters.length * 145));
  let lanes = $derived(
    store.mode === 'Source Order' ? ['source', 'narrative'] : ['narrative', 'source'],
  );
  function pan(amount: number) {
    store.pan = Math.max(0, (scroll?.scrollLeft ?? 0) + amount);
    scroll?.scrollTo({ left: store.pan });
  }
  function fit() {
    store.zoom = 1;
    store.pan = 0;
    scroll?.scrollTo({ left: 0 });
  }
</script>

<section class="panel n-twin" aria-label="Narrative Digital Twin">
  <header class="n-panel-head">
    <div>
      <h2><Icon name="layers" size={18} /> Narrative Digital Twin</h2>
      <p>Original source sequence ↔ editorial order · selection follows every linked source</p>
    </div>
    <div class="n-actions">
      <button class="button" aria-label="Pan narrative left" onclick={() => pan(-360)}>←</button
      ><button
        class="button"
        aria-label="Zoom narrative out"
        disabled={store.zoom <= 0.8}
        onclick={() => (store.zoom = Math.max(0.8, store.zoom - 0.2))}>−</button
      ><span>{Math.round(store.zoom * 100)}%</span><button
        class="button"
        aria-label="Zoom narrative in"
        disabled={store.zoom >= 1.8}
        onclick={() => (store.zoom = Math.min(1.8, store.zoom + 0.2))}>+</button
      ><button class="button" onclick={fit}>Fit / Reset</button><button
        class="button"
        aria-label="Pan narrative right"
        onclick={() => pan(360)}>→</button
      >
    </div>
  </header>
  <div class="n-twin-tools">
    <div class="n-tabs">
      {#each ['Source Order', 'Narrative Order', 'Arc View'] as mode}<button
          class:active={store.mode === mode}
          aria-pressed={store.mode === mode}
          onclick={() => (store.mode = mode as typeof store.mode)}>{mode}</button
        >{/each}
    </div>
    <small>→ Flow · ┄ Prerequisite · ⤴ Setup / payoff · ↩ Callback</small>
  </div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard focus enables native horizontal scrolling) -->
  <div
    class="n-graph-scroll"
    bind:this={scroll}
    tabindex="0"
    role="region"
    aria-label="Scrollable source and narrative lanes"
    onscroll={() => (store.pan = scroll.scrollLeft)}
  >
    <div class="n-twin-canvas" style:width={`${width * store.zoom}px`}>
      {#if store.mode === 'Arc View'}
        <p class="n-muted">
          Local video threads · <a class="n-link" href="/series-studio/arc-timeline"
            >Open Series Studio for multi-episode arcs ↗</a
          >
        </p>
        {#each store.data.threads as thread}<div class="n-thread-lane">
            <button
              class="n-thread-label"
              class:selected={store.selection.threadId === thread.id}
              onclick={() => (store.selection.threadId = thread.id)}
              style:border-color={thread.color}>{thread.title}</button
            >
            <div class="n-thread-track">
              {#each store.data.chapterOrder as cid}{@const chapter = store.data.chapters.find(
                  (c) => c.id === cid,
                )!}{@const members = chapter.beatIds.filter((id) =>
                  store.data.beats.find((b) => b.id === id)?.threadIds.includes(thread.id),
                )}<button
                  class:active={members.includes(store.selection.beatId)}
                  disabled={!members.length}
                  title={`${chapter.title}: ${members.length} beats`}
                  onclick={() => {
                    store.selection.threadId = thread.id;
                    store.selectBeat(members[0]);
                  }}>{members.length ? `${chapter.title} · ${members.length}` : '—'}</button
                >{/each}
            </div>
          </div>{/each}
      {:else}
        {#each lanes as lane}
          <div class="n-lane-label">
            <Icon name={lane === 'source' ? 'file' : 'play'} size={14} /><strong
              >{lane === 'source' ? 'Source Order' : 'Narrative Order'}</strong
            ><small
              >{lane === 'source'
                ? 'Read-only · original media timecodes'
                : 'Editable · audience-facing chapters'}</small
            >
          </div>
          {#if lane === 'source'}<div
              class="n-source-lane"
              data-source-order={store.data.sourceOrder.map((s) => s.id).join(',')}
            >
              {#each store.data.sourceOrder as unit (unit.id)}<button
                  class="n-source-node"
                  class:selected={selectedSources.some((s) => s.id === unit.id)}
                  aria-label={`Source unit ${unit.position}: ${unit.label}`}
                  onclick={() => store.selectBeat(unit.beatIds[0])}
                  ><span class="n-node-index">{unit.position.toString().padStart(2, '0')}</span
                  ><strong>{unit.label}</strong><small
                    >{timecode(unit.startMs).slice(3)}–{timecode(unit.endMs).slice(3)} · {unit
                      .beatIds.length} linked beats</small
                  ></button
                >{/each}
            </div>
          {:else}
            <div class="n-arc-band">
              <svg
                width="100%"
                height="58"
                viewBox={`0 0 ${width} 58`}
                preserveAspectRatio="none"
                aria-label="Setup and payoff connections"
                role="img"
                >{#each store.data.promises.filter((p) => p.payoffId) as p}{@const from =
                    store.data.beats.find((b) => b.id === p.setupId)}{@const to =
                    store.data.beats.find((b) => b.id === p.payoffId)}{#if from && to}{@const x =
                      ((chapterIndex.get(from.chapterId)! + 0.5) * width) /
                      store.data.chapters.length}{@const x2 =
                      ((chapterIndex.get(to.chapterId)! + 0.5) * width) /
                      store.data.chapters.length}<path
                      d={`M${x},54 Q${(x + x2) / 2},-22 ${x2},54`}
                      fill="none"
                      stroke="#bda1d6"
                      stroke-dasharray="5 4"
                      stroke-width="1.5"
                    /><text {x} y="51" fill="#75d5c5" font-size="11">S</text><text
                      x={x2}
                      y="51"
                      fill="#e2c47d"
                      font-size="11">P</text
                    ><title>{p.description}</title>{/if}{/each}
                {#each relatedEdges as edge}
                  {@const from = store.data.beats.find((b) => b.id === edge.from)!}
                  {@const to = store.data.beats.find((b) => b.id === edge.to)!}
                  {@const x =
                    ((chapterIndex.get(from.chapterId)! + 0.5) * width) /
                    store.data.chapters.length}
                  {@const x2 =
                    ((chapterIndex.get(to.chapterId)! + 0.5) * width) / store.data.chapters.length}
                  <path
                    d={`M${x},54 Q${(x + x2) / 2},12 ${x2},54`}
                    stroke={edge.type === 'contrast' ? '#d7b774' : '#78c6be'}
                    stroke-dasharray={edge.type === 'editorial_reference'
                      ? '2 4'
                      : edge.type.includes('context') || edge.type.includes('prerequisite')
                        ? '6 3'
                        : 'none'}
                    stroke-width="1.5"
                    fill="none"><title>{label(edge.type)}: {edge.explanation}</title></path
                  >
                  <text x={(x + x2) / 2} y="30" fill="#a6ccc8" font-size="9" text-anchor="middle"
                    >{edge.type === 'callback'
                      ? '↩'
                      : edge.type === 'contrast'
                        ? '↔'
                        : edge.type === 'evidence_support'
                          ? 'E'
                          : '→'}
                    {label(edge.type)}</text
                  >
                {/each}
              </svg>
            </div>
            <div class="n-narrative-lane" data-narrative-order={store.data.chapterOrder.join(',')}>
              {#each store.data.chapterOrder as cid, i (cid)}{@const c = store.data.chapters.find(
                  (c) => c.id === cid,
                )!}{@const beat = store.data.beats.find(
                  (b) => b.id === c.beatIds[0],
                )}{@const sourcePositions = [
                  ...new Set(
                    store.data.sourceOrder
                      .filter((s) => s.beatIds.some((id) => c.beatIds.includes(id)))
                      .map((s) => s.position),
                  ),
                ]}
                <div
                  class="n-chapter-node"
                  class:selected={store.beat?.chapterId === cid}
                  class:reordered={sourcePositions.length !== 1 || sourcePositions[0] !== i + 1}
                >
                  <button
                    aria-label={`Narrative chapter ${i + 1}: ${c.title}`}
                    onclick={() => store.selectBeat(c.beatIds[0])}
                    ><span class="n-node-index">{i + 1}</span><strong dir="auto">{c.title}</strong
                    ><small
                      >{c.beatIds.length} beats · {beat
                        ? grounding(store.data, beat)
                        : 'Empty chapter'}</small
                    ><small class="n-lineage"
                      >Source {sourcePositions.join(', ') || 'not assigned'}
                      {sourcePositions[0] !== i + 1 ? '· reordered' : ''}</small
                    ></button
                  >
                  <div class="n-node-move">
                    <button
                      aria-label={`Move chapter ${c.title} earlier`}
                      disabled={i === 0}
                      onclick={() => store.run({ type: 'chapter', id: cid, index: i - 1 })}
                      >←</button
                    ><button
                      aria-label={`Move chapter ${c.title} later`}
                      disabled={i === store.data.chapterOrder.length - 1}
                      onclick={() => store.run({ type: 'chapter', id: cid, index: i + 1 })}
                      >→</button
                    >
                  </div>
                </div>{/each}
            </div>
          {/if}
        {/each}
      {/if}
    </div>
  </div>
  <div class="n-twin-foot">
    <span>Selected: <strong>{store.beat?.title}</strong></span><span
      >{selectedSources.length} source units · {store.beat?.anchorIds.length ?? 0} anchors · independent
      narrative r{store.data.revision}</span
    >
  </div>
</section>
