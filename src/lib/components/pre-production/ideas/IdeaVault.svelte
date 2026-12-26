<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import IdeaCard from './IdeaCard.svelte';
  import { sources as demoSources } from '$lib/data/ideas.mock';
  import { imagePath, type Idea, type Source } from '$lib/types/ideas';
  let {
    ideas,
    idea,
    sources = demoSources,
    scoped = false,
    savedSourceIds,
    selectedId,
    search = '',
    onselect,
    onsave,
    onsourceadd,
    onsourcesave,
    onattach,
  }: {
    ideas: Idea[];
    idea?: Idea;
    sources?: Source[];
    scoped?: boolean;
    savedSourceIds: string[];
    selectedId: string;
    search?: string;
    onselect: (idea: Idea) => void;
    onsave: (id: string) => void;
    onsourceadd: (source: Source) => void;
    onsourcesave: (id: string) => void;
    onattach?: (sourceId: string) => void;
  } = $props();
  let collection = $state('All saved');
  let presentation = $state('grid');
  let savedIdeas = $derived(ideas.filter((idea) => idea.saved));
  let savedSources = $derived(
    sources.filter(
      (source) =>
        savedSourceIds.includes(source.id) &&
        `${source.title} ${source.publisher} ${source.tags.join(' ')}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    ),
  );
  let collections = $derived(
    scoped
      ? ['All saved', 'Saved ideas', 'Visual references', 'Reading list']
      : ['All saved', 'Teaching cases', 'Visual references', 'Reading list'],
  );
  let visibleIdeas = $derived(
    collection === 'All saved' || collection === 'Saved ideas'
      ? savedIdeas
      : collection === 'Teaching cases'
        ? savedIdeas.filter(
            (idea) => idea.tags.includes('Case-based') || idea.cluster === 'CT Findings',
          )
        : [],
  );
  let visibleSources = $derived(
    savedSources.filter(
      (source) =>
        collection === 'All saved' ||
        (collection === 'Visual references' && ['Video', 'Images'].includes(source.type)) ||
        (collection === 'Reading list' &&
          ['Papers', 'Web', 'Articles', 'Scripts'].includes(source.type)),
    ),
  );
</script>

<section class="vault-view">
  <div class="view-intro">
    <div>
      <h2>Idea Vault</h2>
      <p>Saved ideas and references, shared with the rest of Ideas Lab.</p>
    </div>
    <span class="vault-symbol"><Icon name="bookmark" size={26} /></span>
  </div>
  <p class="vault-disclosure">
    <span class="demo-badge">ILLUSTRATIVE REFERENCES</span> Source records and thumbnails are local examples.
    Verify evidence, rights, and provenance before publishing.
  </p>
  {#if idea && onattach}<div class="vault-selected-context">
      <Icon name="bulb" size={15} />
      <div>
        <span>Link references to the active idea</span><strong>{idea.title}</strong><small
          >{idea.sourceRefs.length} linked source {idea.sourceRefs.length === 1
            ? 'reference'
            : 'references'}</small
        >
      </div>
    </div>{/if}
  <div class="vault-stats">
    <div>
      <Icon name="bookmark" size={17} /><strong>{savedIdeas.length + savedSources.length}</strong
      ><span>{search ? 'Matching saved items' : 'Saved items'}</span>
    </div>
    <div>
      <Icon name="folder" size={17} /><strong>{collections.length - 1}</strong><span
        >Collections</span
      >
    </div>
    <div>
      <Icon name="image" size={17} /><strong
        >{savedSources.filter((source) => source.type === 'Images' || source.type === 'Video')
          .length}</strong
      ><span>Visual references</span>
    </div>
  </div>
  <div class="vault-controls">
    <div class="collection-filters">
      {#each collections as item (item)}<button
          class:active={collection === item}
          aria-pressed={collection === item}
          onclick={() => (collection = item)}>{item}</button
        >{/each}
    </div>
    <div class="segmented-control">
      <button
        class:active={presentation === 'grid'}
        aria-label="Vault grid view"
        aria-pressed={presentation === 'grid'}
        onclick={() => (presentation = 'grid')}><Icon name="grid" size={14} /></button
      ><button
        class:active={presentation === 'list'}
        aria-label="Vault list view"
        aria-pressed={presentation === 'list'}
        onclick={() => (presentation = 'list')}><Icon name="list" size={14} /></button
      >
    </div>
  </div>
  <div class="vault-grid" class:list-presentation={presentation === 'list'}>
    {#each visibleIdeas as savedIdea (savedIdea.id)}<IdeaCard
        idea={savedIdea}
        {scoped}
        compact
        selected={selectedId === savedIdea.id}
        {onselect}
        {onsave}
      />{/each}{#each visibleSources as source (source.id)}<article class="vault-source">
        <img src={imagePath(source.image)} alt={source.title} loading="lazy" />
        <div>
          <span class="idea-category">SAVED REFERENCE · {source.type}</span>
          <h3>{source.title}</h3>
          <p>{source.publisher}</p>
          <div class="vault-source-actions">
            <button class="text-button" onclick={() => onsourceadd(source)}
              ><Icon name="plus" size={13} />Use as idea</button
            >{#if idea && onattach}<button
                class="text-button vault-link-action"
                disabled={idea.sourceRefs.includes(source.id)}
                aria-label={`${idea.sourceRefs.includes(source.id) ? 'Already linked' : 'Link reference'}: ${source.title}`}
                onclick={() => onattach?.(source.id)}
                ><Icon
                  name={idea.sourceRefs.includes(source.id) ? 'check' : 'layers'}
                  size={13}
                />{idea.sourceRefs.includes(source.id) ? 'Linked' : 'Link to active idea'}</button
              >{/if}<button
              class="save-button saved"
              aria-label={`Unsave reference ${source.title}`}
              aria-pressed="true"
              onclick={() => onsourcesave(source.id)}><Icon name="bookmark" size={13} /></button
            >
          </div>
        </div>
      </article>{/each}{#if visibleIdeas.length + visibleSources.length === 0}<div
        class="empty-state"
      >
        <Icon name="bookmark" size={28} /><strong
          >{search ? 'No saved items match this search' : 'No saved items here yet'}</strong
        >
        <p>
          {search
            ? 'Change the search text or choose another collection.'
            : 'Save an idea or reference to keep it close.'}
        </p>
      </div>{/if}
  </div>
</section>

<style>
  .vault-disclosure {
    display: flex;
    align-items: center;
    gap: 7px;
    flex-wrap: wrap;
    color: var(--text-muted);
    font-size: 10px;
    line-height: 1.7;
    margin: 0 0 15px;
  }
  .vault-selected-context {
    display: flex;
    gap: 9px;
    align-items: flex-start;
    padding: 12px;
    margin-bottom: 15px;
    border: 1px solid var(--line);
    background: light-dark(var(--bg-overlay), #132e35);
    border-radius: 7px;
    min-width: 0;
  }
  .vault-selected-context > div {
    display: grid;
    gap: 5px;
    min-width: 0;
  }
  .vault-selected-context > div > span {
    font-size: 9px;
    color: light-dark(oklch(0.45 0.072 178.4), #76b9aa);
  }
  .vault-selected-context strong {
    font-size: 12px;
    line-height: 1.6;
    font-weight: 500;
    color: var(--text-primary);
  }
  .vault-selected-context small {
    font-size: 10px;
    color: var(--text-muted);
  }
  .vault-source-actions {
    display: flex;
    align-items: center;
    gap: 9px;
    flex-wrap: wrap;
  }
  .vault-source-actions .save-button {
    margin-inline-start: auto;
  }
  .vault-source-actions .text-button {
    font-size: 10px;
    white-space: normal;
    text-align: start;
  }
  .vault-link-action:disabled {
    opacity: 0.65;
    cursor: default;
  }
</style>
