<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { productionSession } from '$lib/integration/session';
  import { resolveScopedProjectContext, scopedModuleHref } from '$lib/integration/project-scope';
  import { storySpaces } from '$lib/integration/story-spaces.svelte';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { timecode } from '$lib/transcript/domain';
  import { ScenesStore } from '$lib/scenes-topics/scenes.state.svelte';
  import '$lib/scenes-topics/scenes.css';
  import SceneTopicTimeline from './SceneTopicTimeline.svelte';
  import SceneExplorer from './SceneExplorer.svelte';
  import TopicExplorer from './TopicExplorer.svelte';
  import SceneTopicMatrix from './SceneTopicMatrix.svelte';
  import SceneInspector from './SceneInspector.svelte';
  import ScenesAdvisor from './ScenesAdvisor.svelte';
  import ScenesDialogs from './ScenesDialogs.svelte';
  const session = productionSession();
  const registry = workspaceRegistry(session);
  const stories = storySpaces(session);
  const standaloneStore = session.owner(ScenesStore);
  let hydrated = $state(false);
  let explorer = $state<'scenes' | 'topics'>('scenes');
  let newSceneTitle = $state('');
  let newSceneTopic = $state('');
  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedProjectContext(registry.data, urlSearch));
  let store = $derived(
    scopeCtx.scoped
      ? stories.scenesTopicsFor(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable)
      : standaloneStore,
  );
  $effect(() => {
    if (scopeCtx.scoped) store.setReadOnly(!scopeCtx.editable);
  });
  onMount(() => {
    hydrated = true;
  });
  function addFirstScene(event: SubmitEvent) {
    event.preventDefault();
    if (scopeCtx.scoped && !scopeCtx.editable) return;
    if (store.addScopedScene(newSceneTitle, newSceneTopic, 45)) {
      if (scopeCtx.scoped) registry.markChanged();
      newSceneTitle = '';
      newSceneTopic = '';
    }
  }
  function keydown(e: KeyboardEvent) {
    const el = e.target as HTMLElement;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || store.dialog) return;
    if (e.key === '/') {
      e.preventDefault();
      document.getElementById('scene-search')?.focus();
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
      e.preventDefault();
      store.undo();
    }
    if (e.altKey && ['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      e.preventDefault();
      const index = store.visibleScenes.findIndex((s) => s.id === store.selection.sceneId),
        next =
          store.visibleScenes[
            Math.max(
              0,
              Math.min(store.visibleScenes.length - 1, index + (e.key === 'ArrowRight' ? 1 : -1)),
            )
          ];
      if (next) store.selectScene(next.id);
    }
  }
</script>

<svelte:window onkeydown={keydown} />
<div
  class="scenes-workspace"
  class:compact={store.compact}
  data-hydrated={hydrated}
  data-scoped={scopeCtx.scoped}
  data-readonly={scopeCtx.scoped && !scopeCtx.editable}
>
  {#if scopeCtx.scoped}
    <div class="panel st-scoped-banner" role="status">
      <strong>SESSION PROJECT · {scopeCtx.project.title}</strong>
      <span
        >({scopeCtx.workspace.name} · {scopeCtx.project.status}) — Canonical Scenes & Topics engine
        with zero foreign CT/VSA fixtures.</span
      >
      <a class="button" href={portalHref(scopeCtx.project)}>Project Overview</a>
      <a
        class="button"
        href={scopedModuleHref('/pre-production/story/narrative-structure', scopeCtx.project)}
        >Narrative Structure</a
      >
      <a class="button" href={portalHref(scopeCtx.project, 'script')}>Open Script</a>
    </div>
  {/if}
  <div class="st-context-row">
    <header class="st-page-header">
      <div>
        <span class="st-kicker">STORY INTELLIGENCE / SEMANTIC EXPLORATION</span>
        <h1>Scenes & Topics <span>V3.1</span></h1>
        <p>Understand the structure. Follow the topics. Discover the next story.</p>
      </div>
      <div class="st-controls">
        <button
          class="button"
          disabled={store.readOnly || !store.history.length}
          onclick={() => store.undo()}><Icon name="refresh" size={14} />Undo</button
        ><label><input type="checkbox" bind:checked={store.compact} />Compact</label><button
          class="button"
          aria-pressed={store.advisorOpen}
          onclick={() => (store.advisorOpen = !store.advisorOpen)}
          ><Icon name="panel" size={15} />Advisor</button
        >
      </div>
    </header>
    <section class="panel st-project" aria-label="Active scene analysis fixture">
      {#if store.data.asset.thumbnail}<img
          src={store.data.asset.thumbnail}
          alt="Illustrative media reference"
        />{:else}<span class="st-project-icon"><Icon name="workflow" size={28} /></span>{/if}
      <div>
        {#if scopeCtx.scoped}
          <strong dir="auto">{store.data.asset.title}</strong>
        {:else}
          <select
            aria-label="Scene analysis fixture"
            value={store.datasetId}
            onchange={(e) => store.switchDataset(e.currentTarget.value)}
            >{#each store.datasets as d}<option value={d.id}>{d.asset.title}</option>{/each}</select
          >
        {/if}
        <p>{store.data.asset.subtitle}</p>
        <small
          >{timecode(store.data.asset.durationMs).slice(3)} · source revision {store.data.asset
            .sourceRevision} · {store.data.asset.id}</small
        >
      </div>
      <span class="st-badge"
        >{scopeCtx.scoped ? 'Project session' : 'Analysis fixture · in-memory'}</span
      ><button
        class="button"
        disabled={!store.scene}
        onclick={() => {
          store.view = 'overview';
          document.getElementById('scene-inspector')?.scrollIntoView({ block: 'nearest' });
        }}>Inspect source <Icon name="right" size={13} /></button
      >
    </section>
  </div>
  {#if scopeCtx.scoped && !store.data.scenes.length}
    <section class="panel st-empty-project" aria-label="Empty project Scenes and Topics">
      <h2>No editorial scenes or topics mapped in this project yet</h2>
      <p>
        Add an editorial scene directly inside the canonical Scenes & Topics engine to build your
        timeline, topic matrix, opportunities, and Undo history without foreign demo media.
      </p>
      {#if !store.readOnly}
        <form class="st-empty-form" onsubmit={addFirstScene}>
          <input
            aria-label="New project scene title"
            dir="auto"
            required
            placeholder="Scene title (e.g. Opening map sequence)"
            bind:value={newSceneTitle}
          />
          <input
            aria-label="New project topic label"
            dir="auto"
            placeholder="Initial topic tag (optional)"
            bind:value={newSceneTopic}
          />
          <button type="submit" class="button primary">Add project scene</button>
        </form>
      {/if}
    </section>
  {/if}
  <div class="st-metrics">
    <div>
      <Icon name="film" size={21} /><span
        ><strong>{store.data.scenes.length}</strong><small>Editorial scenes</small></span
      >
    </div>
    <div>
      <Icon name="layers" size={21} /><span
        ><strong>{store.data.topics.length}</strong><small
          >Topics · {store.data.occurrences.length} occurrences</small
        ></span
      >
    </div>
    <div>
      <Icon name="network" size={21} /><span
        ><strong>{store.data.concepts.length}</strong><small>Distinct concepts</small></span
      >
    </div>
    <div>
      <Icon name="bulb" size={21} /><span
        ><strong>{store.data.opportunities.length}</strong><small>Content opportunities</small
        ></span
      >
    </div>
    <div>
      <Icon name="transcript" size={21} /><span
        ><strong>{store.transcriptCoverage.toFixed(1)}%</strong><small
          >Transcript time coverage</small
        ></span
      >
    </div>
  </div>
  <div class="st-disclosure">
    <span
      >Simulated analysis & references · changes reset on reload · coverage measures time, not
      accuracy.</span
    ><span role="status" aria-live="polite">{store.notice}</span>
  </div>
  {#if store.error}<div class="st-error" role="alert">
      {store.error}<button class="st-link" onclick={() => (store.error = '')}>Dismiss</button>
    </div>{/if}
  <div class="st-workspace-grid" class:without-advisor={!store.advisorOpen}>
    <div class="st-main">
      <SceneTopicTimeline {store} />
      <div class="st-explorer-switch">
        <button class:active={explorer === 'scenes'} onclick={() => (explorer = 'scenes')}
          >Scenes Explorer</button
        ><button class:active={explorer === 'topics'} onclick={() => (explorer = 'topics')}
          >Topic Explorer</button
        >
      </div>
      <div class="st-explore-grid" data-explorer={explorer}>
        <div class="st-scene-explorer"><SceneExplorer {store} /></div>
        <div class="st-topic-explorer"><TopicExplorer {store} /></div>
        <div class="st-relationships"><SceneTopicMatrix {store} /><SceneInspector {store} /></div>
      </div>
    </div>
    {#if store.advisorOpen}<ScenesAdvisor {store} />{/if}
  </div>
  <footer class="st-page-footer">
    Alt ← / → changes scene · / searches scenes · Ctrl/Cmd Z undoes local changes. No media
    analysis, skill execution, or production edits run here.
  </footer>
  <ScenesDialogs {store} />
</div>

<style>
  .st-scoped-banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    margin-bottom: 12px;
    font-size: 0.85rem;
  }
  .st-empty-project {
    padding: 18px;
    margin-bottom: 14px;
  }
  .st-empty-form {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 10px;
  }
  .st-empty-form input {
    flex: 1 1 220px;
    padding: 7px 10px;
    border-radius: 8px;
    border: 1px solid rgba(148, 163, 184, 0.35);
    background: rgba(15, 23, 42, 0.7);
    color: inherit;
  }
</style>
