<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { NarrativeStore } from '$lib/narrative/narrative.state.svelte';
  import { frameworks } from '$lib/narrative/models';
  import { timecode } from '$lib/transcript/domain';
  import DigitalTwin from './DigitalTwin.svelte';
  import StoryOutline from './StoryOutline.svelte';
  import Relationships from './Relationships.svelte';
  import BeatInspector from './BeatInspector.svelte';
  import StoryCouncil from './StoryCouncil.svelte';
  import NarrativeDialogs from './NarrativeDialogs.svelte';
  import '$lib/narrative/narrative.css';
  import { productionSession } from '$lib/integration/session';
  const store = productionSession().owner(NarrativeStore);
  let hydrated = $state(false);
  onMount(() => {
    hydrated = true;
    store.councilOpen = window.innerWidth > 1250;
  });
  let claimRefs = $derived(
    store.data.anchors.filter(
      (a) => a.type === 'claim' && store.data.beats.some((b) => b.anchorIds.includes(a.id)),
    ),
  );
  function keys(e: KeyboardEvent) {
    if (store.dialog || ['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName))
      return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) store.redo();
      else store.undo();
    }
    if (e.altKey && ['ArrowUp', 'ArrowDown'].includes(e.key) && store.beat && store.chapter) {
      e.preventDefault();
      store.run({
        type: 'move',
        id: store.beat.id,
        chapterId: store.chapter.id,
        index: store.chapter.beatIds.indexOf(store.beat.id) + (e.key === 'ArrowUp' ? -1 : 1),
      });
    }
  }
</script>

<svelte:window onkeydown={keys} />
<div class="narrative-workspace" class:n-compact={store.compact} data-hydrated={hydrated}>
  <header class="n-heading">
    <div>
      <span class="n-eyebrow">STORY INTELLIGENCE / NARRATIVE ARCHITECTURE</span>
      <h1>Narrative Structure <span class="n-badge">V4 · Local draft</span></h1>
      <p>Shape the story. Preserve its sources.</p>
    </div>
    <div class="n-actions">
      <button
        class="button"
        disabled={!store.history.past.length}
        onclick={() => store.undo()}
        title="Ctrl/⌘ Z">↶ Undo</button
      ><button
        class="button"
        disabled={!store.history.future.length}
        onclick={() => store.redo()}
        title="Ctrl/⌘ Shift Z">↷ Redo</button
      ><button class="button" onclick={() => (store.dialog = 'history')}
        ><Icon name="clock" size={14} /> Revisions</button
      ><button
        class="button"
        aria-pressed={store.councilOpen}
        onclick={() => (store.councilOpen = !store.councilOpen)}
        ><Icon name="bot" size={15} /> Council</button
      >
    </div>
  </header>
  <section class="panel n-context" aria-label="Narrative project context">
    {#if store.data.asset.thumbnail}<img
        src={store.data.asset.thumbnail}
        alt="Illustrative CT reference"
      />{:else}<span class="n-project-icon"><Icon name="workflow" size={30} /></span>{/if}
    <div class="n-project-text">
      <select
        aria-label="Narrative project"
        value={store.datasetId}
        onchange={(e) => store.switchDataset(e.currentTarget.value)}
        >{#each store.datasets as d}<option value={d.id}>{d.title}</option>{/each}</select
      >
      <p>
        {timecode(store.data.asset.durationMs).slice(3)} source edition · {store.data.asset.id} · source
        r1 · narrative r{store.data.revision}
      </p>
    </div>
    <label class="n-field"
      >Narrative framework<select
        aria-label="Narrative framework"
        value={store.data.framework}
        onchange={(e) => store.run({ type: 'framework', value: e.currentTarget.value })}
        >{#each frameworks as f}<option>{f}</option>{/each}</select
      ></label
    >
    <span class="n-badge">{store.data.review} review</span>
  </section>
  <p class="n-disclosure">
    {store.data.projectId === 'ct'
      ? 'Sample educational project · not clinically verified.'
      : 'Illustrative technical project.'} In-memory editing · reload resets drafts · council recommendations
    are simulated.
  </p>
  <div class="n-metrics" aria-label="Structural overview">
    <button onclick={() => (store.view = 'Beats')}
      ><Icon name="layers" size={17} /><strong>{store.data.chapters.length}</strong> Chapters</button
    >
    <button onclick={() => (store.view = 'Beats')}
      ><Icon name="list" size={17} /><strong>{store.data.beats.length}</strong> Story beats</button
    >
    <button onclick={() => (store.mode = 'Arc View')}
      ><Icon name="network" size={17} /><strong>{store.data.threads.length}</strong> Threads</button
    >
    <button
      onclick={() => {
        store.view = 'Beats';
        store.selectBeat(
          store.data.beats.find((b) =>
            b.anchorIds.some((id) => claimRefs.some((a) => a.id === id)),
          )!.id,
        );
      }}
      title={`${claimRefs.length} references across ${new Set(claimRefs.map((a) => a.targetId)).size} unique Research claims`}
      ><Icon name="shield" size={17} /><strong
        >{new Set(claimRefs.map((a) => a.targetId)).size}</strong
      >
      Claims <small>· {claimRefs.length} refs</small></button
    >
    <button
      onclick={() => {
        store.view = 'Dependencies';
        document.getElementById('n-review')?.scrollIntoView({ block: 'nearest' });
      }}
      ><Icon name="warning" size={17} /><strong>{store.findings.length}</strong> Open findings</button
    >
    <button onclick={() => (store.dialog = 'history')}
      ><Icon name="clipboard" size={17} /><strong>{store.ready.complete}/{store.ready.total}</strong
      > Readiness gates</button
    >
  </div>
  <nav class="n-toolbar" aria-label="Narrative workspace views">
    <div class="n-tabs">
      {#each ['Overview', 'Beats', 'Dependencies', 'Promise / Payoff', 'Proposals'] as view}<button
          class:active={store.view === view}
          aria-pressed={store.view === view}
          onclick={() => (store.view = view as typeof store.view)}>{view}</button
        >{/each}
    </div>
    <div class="n-actions">
      <label><input type="checkbox" bind:checked={store.compact} /> Compact</label><button
        class="button"
        aria-pressed={store.inspectorOpen}
        onclick={() => (store.inspectorOpen = !store.inspectorOpen)}>Inspector</button
      >
    </div>
  </nav>
  {#if store.error && !store.dialog}<p role="alert" class="n-warning">{store.error}</p>{/if}
  <div class="n-layout" class:with-council={store.councilOpen}>
    <main class="n-editor">
      <DigitalTwin {store} />
      <div class="n-work-grid" class:without-inspector={!store.inspectorOpen}>
        <StoryOutline {store} />
        <Relationships {store} />
        {#if store.inspectorOpen}<BeatInspector {store} />{/if}
      </div>
    </main>
    {#if store.councilOpen}<StoryCouncil {store} />{/if}
  </div>
  <footer class="n-status" role="status">
    {store.notice || 'Select a beat to inspect its sources and relationships.'}<span
      >Alt ↑/↓ reorder selected beat · Ctrl/⌘ Z undo</span
    >
  </footer>
  <NarrativeDialogs {store} />
</div>
