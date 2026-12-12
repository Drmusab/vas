<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { timecode } from '$lib/transcript/domain';
  import type { ScenesStore } from '$lib/scenes-topics/scenes.state.svelte';
  let { store }: { store: ScenesStore } = $props();
</script>

<section class="panel st-explorer" aria-label="Scenes Explorer">
  <div class="st-panel-heading">
    <h2>
      <Icon name="film" size={16} />Scenes
      <span>{store.visibleScenes.length}/{store.data.scenes.length}</span>
    </h2>
  </div>
  <div class="st-explorer-filters">
    <label class="st-search"
      ><Icon name="search" size={14} /><input
        id="scene-search"
        aria-label="Search scenes"
        placeholder="Search scenes…"
        bind:value={store.sceneQuery}
      /></label
    ><select aria-label="Filter scenes by topic" bind:value={store.sceneTopicFilter}
      ><option value="all">All topics</option>{#each store.data.topics as t}<option value={t.id}
          >{t.canonicalName}</option
        >{/each}</select
    >
    <div class="st-controls">
      <select aria-label="Sort scenes" bind:value={store.sceneSort}
        ><option value="time">Chronological</option><option value="title">Title</option></select
      ><label><input type="checkbox" bind:checked={store.favoritesOnly} />Saved only</label>
    </div>
  </div>
  <div class="st-scene-list">
    {#each store.visibleScenes as scene (scene.id)}<div
        class="st-scene-row"
        class:selected={store.selection.sceneId === scene.id}
        class:related={store.relatedSceneIds.includes(scene.id)}
        data-scene-id={scene.id}
      >
        <button
          class="st-scene-select"
          aria-label={`Select scene ${scene.number}`}
          aria-pressed={store.selection.sceneId === scene.id}
          onclick={() => store.selectScene(scene.id)}
          ><span class="st-number">{String(scene.number).padStart(2, '0')}</span
          >{#if scene.thumbnail}<img
              src={scene.thumbnail}
              alt="Illustrative scene thumbnail"
            />{/if}<span
            ><strong dir="auto">{scene.title}</strong><time
              >{timecode(scene.startMs).slice(3)}–{timecode(scene.endMs).slice(3)} · {Math.round(
                (scene.endMs - scene.startMs) / 1000,
              )}s</time
            ><small
              >{store.cells.filter(
                (c) => c.sceneId === scene.id && c.overlapMs > 0 && c.reviewStatus !== 'rejected',
              ).length} topics · {scene.reviewStatus} · r{scene.revision}</small
            ></span
          ></button
        ><button
          class="st-bookmark"
          class:active={scene.bookmarked}
          aria-label={`Bookmark scene ${scene.number}`}
          aria-pressed={scene.bookmarked}
          onclick={() => store.bookmark(scene.id)}><Icon name="bookmark" size={14} /></button
        >
      </div>{:else}<div class="st-empty">
        <p>No scenes match these filters.</p>
        <button
          class="st-link"
          onclick={() => {
            store.sceneQuery = '';
            store.sceneTopicFilter = 'all';
            store.favoritesOnly = false;
          }}>Clear scene filters</button
        >
      </div>{/each}
  </div>
</section>
