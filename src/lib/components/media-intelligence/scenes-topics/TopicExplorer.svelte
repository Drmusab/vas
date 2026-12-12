<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { timecode } from '$lib/transcript/domain';
  import type { ScenesStore } from '$lib/scenes-topics/scenes.state.svelte';
  let { store }: { store: ScenesStore } = $props();
</script>

<section class="panel st-explorer" aria-label="Topic Explorer">
  <div class="st-panel-heading">
    <h2><Icon name="network" size={16} />Topics <span>{store.visibleTopics.length}</span></h2>
  </div>
  <div class="st-explorer-filters">
    <label class="st-search"
      ><Icon name="search" size={14} /><input
        aria-label="Search topics and aliases"
        placeholder="Topics or aliases…"
        bind:value={store.topicQuery}
      /></label
    >
    <div class="st-controls">
      <select aria-label="Topic category" bind:value={store.category}
        ><option value="all">All categories</option><option value="core">Core</option><option
          value="context">Context</option
        ><option value="technique">Technique</option></select
      ><select aria-label="Sort topics" bind:value={store.topicSort}
        ><option value="name">Name</option><option value="occurrences">Occurrences</option><option
          value="coverage">Coverage</option
        ></select
      >
    </div>
  </div>
  <div class="st-topic-list">
    {#each store.visibleTopics as topic (topic.id)}{@const stats = store.topicMetrics.get(
        topic.id,
      )!}<button
        class="st-topic-row"
        class:selected={store.selection.topicId === topic.id}
        class:related={store.sceneTopics.some((t) => t.id === topic.id)}
        aria-pressed={store.selection.topicId === topic.id}
        aria-label={`Select topic ${topic.canonicalName}`}
        onclick={() => store.selectTopic(topic.id)}
        ><span class="st-topic-dot" style:background={topic.color}></span><span
          ><strong dir="auto">{topic.canonicalName}</strong><small
            >{stats.sceneCount} scenes · {stats.occurrences} occurrences</small
          ><span class="st-coverage-bar"
            ><i
              style:width={`${(stats.coverageMs / store.data.asset.durationMs) * 100}%`}
              style:background={topic.color}
            ></i></span
          ><small>{timecode(stats.coverageMs).slice(3)} source coverage · {topic.category}</small
          ></span
        ></button
      >{:else}<div class="st-empty">
        No matching topics.<button
          class="st-link"
          onclick={() => {
            store.topicQuery = '';
            store.category = 'all';
          }}>Clear topic filters</button
        >
      </div>{/each}
  </div>
</section>
