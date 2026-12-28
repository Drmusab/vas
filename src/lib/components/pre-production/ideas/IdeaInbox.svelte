<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { sources as demoSources } from '$lib/data/ideas.mock';
  import { imagePath, type Idea, type Source, type SourceType } from '$lib/types/ideas';
  let {
    idea,
    sources = demoSources,
    vaultHref = '?view=vault',
    scopedWorkspace = null,
    addedIds,
    savedIds,
    revealed = false,
    onadd,
    onattach,
    onsave,
    onclose,
  }: {
    idea?: Idea;
    sources?: Source[];
    vaultHref?: string;
    scopedWorkspace?: { name: string; portalHref: string } | null;
    addedIds: string[];
    savedIds: string[];
    revealed?: boolean;
    onadd: (source: Source) => void;
    onattach?: (id: string) => void;
    onsave: (id: string) => void;
    onclose: () => void;
  } = $props();
  let search = $state('');
  let type = $state<SourceType | 'All'>('All');
  let topic = $state('All topics');
  let topics = $derived(['All topics', ...new Set(sources.map((source) => source.topic))]);
  const filters: { label: SourceType | 'All'; icon: string }[] = [
    { label: 'All', icon: 'layers' },
    { label: 'Web', icon: 'web' },
    { label: 'Articles', icon: 'file' },
    { label: 'Papers', icon: 'file' },
    { label: 'Scripts', icon: 'transcript' },
    { label: 'Images', icon: 'image' },
    { label: 'Video', icon: 'film' },
    { label: 'Library', icon: 'folder' },
  ];
  let filtered = $derived(
    sources.filter(
      (source) =>
        (type === 'All' || source.type === type) &&
        (topic === 'All topics' || source.topic === topic) &&
        `${source.title} ${source.publisher} ${source.tags.join(' ')}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    ),
  );
</script>

<section
  class="panel inbox-panel"
  class:responsive-open={revealed}
  aria-label="Idea inbox and research signals"
>
  <header class="panel-heading">
    <span class="panel-heading-icon"><Icon name="bulb" size={19} /></span>
    <div>
      <h2>Idea inbox</h2>
      <p>Signals worth a closer look</p>
    </div>
    <button class="icon-button" aria-label="Close source pool" onclick={onclose}
      ><Icon name="closeSidebar" size={15} /></button
    >
  </header>
  <div class="inbox-controls">
    <label class="search-field"
      ><Icon name="search" size={15} /><input
        aria-label="Search source pool"
        placeholder="Search inspiration..."
        bind:value={search}
      />{#if search}<button aria-label="Clear source search" onclick={() => (search = '')}
          ><Icon name="x" size={13} /></button
        >{/if}</label
    >
    <div class="source-type-filters" aria-label="Source type">
      {#each filters as filter}<button
          class:chosen={type === filter.label}
          aria-pressed={type === filter.label}
          onclick={() => (type = filter.label)}
          ><Icon name={filter.icon} size={12} />{filter.label}</button
        >{/each}
    </div>
    <div class="flex items-center justify-between gap-2">
      <select aria-label="Filter sources by topic" bind:value={topic} class="topic-select"
        >{#each topics as item (item)}<option value={item}>{item}</option>{/each}</select
      ><span class="tiny muted">{filtered.length} sources</span>
    </div>
  </div>
  <div class="source-grid">
    {#each filtered as source (source.id)}
      <article class="source-card">
        <div class="source-image">
          <img src={imagePath(source.image)} alt={source.title} loading="lazy" /><span
            class="source-kind"
            ><Icon
              name={source.type === 'Video' ? 'film' : source.type === 'Images' ? 'image' : 'file'}
              size={10}
            />{source.type}</span
          ><button
            class="source-add"
            class:added={addedIds.includes(source.id)}
            disabled={addedIds.includes(source.id)}
            aria-label={addedIds.includes(source.id)
              ? `${source.title} added to ideas`
              : `Add ${source.title} to ideas`}
            onclick={() => onadd(source)}
            ><Icon name={addedIds.includes(source.id) ? 'check' : 'plus'} size={14} /></button
          >{#if source.duration}<span class="source-duration">{source.duration}</span>{/if}
        </div>
        <div class="source-body">
          <h3>{source.title}</h3>
          <p><span class="publisher-dot"></span>{source.publisher}</p>
          <div class="source-bottom">
            <span class="tag">{source.tags[0]}</span><button
              class="save-button"
              class:saved={savedIds.includes(source.id)}
              aria-label={`${savedIds.includes(source.id) ? 'Unsave' : 'Save'} ${source.title}`}
              aria-pressed={savedIds.includes(source.id)}
              onclick={() => onsave(source.id)}><Icon name="bookmark" size={12} /></button
            >
          </div>
          {#if idea && onattach}<button
              class="source-link"
              disabled={idea.sourceRefs.includes(source.id)}
              title={idea.title}
              onclick={() => onattach?.(source.id)}
              >{idea.sourceRefs.includes(source.id)
                ? 'Linked to active idea'
                : 'Link to active idea'}</button
            >{/if}
        </div>
      </article>
    {:else}<div class="empty-state source-empty" data-empty-scene="compact">
        <Icon name="search" size={26} /><strong
          >{sources.length ? 'No sources found' : 'No workspace sources yet'}</strong
        >
        {#if sources.length}
          <p>Try a different topic or source type.</p>
          <button
            class="text-button"
            onclick={() => {
              search = '';
              type = 'All';
              topic = 'All topics';
            }}>Clear filters</button
          >
        {:else if scopedWorkspace}
          <p>
            {scopedWorkspace.name} starts without sample demo sources. Create an original idea on the
            Board or save signals via News → Pre-project inbox.
          </p>
          <a class="text-button" href={scopedWorkspace.portalHref}>Open workspace overview</a>
        {:else}
          <p>No local sources available.</p>
        {/if}
      </div>{/each}
    <div class="scroll-hint" aria-hidden="true"></div>
  </div>
  <footer class="inbox-footer">
    <Icon name="bookmark" size={14} /><span>{savedIds.length} saved references</span><a
      href={vaultHref}
      aria-label="Open idea vault"><Icon name="arrow" size={14} /></a
    >
  </footer>
</section>

<style>
  .source-link {
    font-size: 9px;
    color: var(--teal);
    padding: 8px 0 2px;
    background: transparent;
    text-align: start;
    width: 100%;
  }
  .source-link:disabled {
    color: var(--muted);
  }
</style>
