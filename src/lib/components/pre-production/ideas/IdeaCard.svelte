<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { imagePath, type Idea } from '$lib/types/ideas';
  let {
    idea,
    selected = false,
    compact = false,
    onselect,
    onsave,
  }: {
    idea: Idea;
    selected?: boolean;
    compact?: boolean;
    onselect: (idea: Idea) => void;
    onsave: (id: string) => void;
  } = $props();
</script>

<article class="idea-card" class:selected class:compact class:featured={idea.status === 'selected'}>
  <button
    class="idea-card-main"
    aria-label={`Inspect ${idea.title}`}
    aria-pressed={selected}
    onclick={() => onselect(idea)}
  >
    <div class="idea-card-image">
      <img src={imagePath(idea.image)} alt="" loading="lazy" />{#if idea.priority === 'High'}<span
          class="image-priority"><Icon name="flame" size={10} />High priority</span
        >{/if}
    </div>
    <div class="idea-card-body">
      <span class="idea-category">{idea.cluster}</span>
      <h3>{idea.title}</h3>
      {#if idea.status === 'selected'}<p class="idea-description">{idea.description}</p>{/if}
      <div class="idea-tags">
        {#if idea.parentIdeaId}<span class="tag">Derived idea</span
          >{/if}{#each idea.tags.slice(0, 2) as tag}<span
            class="tag"
            class:teal-tag={tag === 'High impact' || tag === 'High relevance'}>{tag}</span
          >{/each}
      </div>
    </div>
  </button>
  {#if idea.status === 'selected' && !compact}<div class="featured-details">
      <div>
        <Icon name="bulb" size={13} />
        <p><strong>The hook</strong>{idea.hook}</p>
      </div>
      <div>
        <Icon name="users" size={13} />
        <p><strong>Audience</strong>{idea.audience}</p>
      </div>
      <div>
        <Icon name="target" size={13} />
        <p><strong>Learning outcome</strong>{idea.outcome}</p>
      </div>
    </div>{/if}
  <div class="card-context">
    {idea.sourceRefs.length} references · {idea.editorialApproval === 'approved'
      ? 'Premise approved'
      : 'Review pending'}
  </div>
  <footer class="idea-card-footer">
    <span class="priority-label" class:high={idea.priority === 'High'}
      ><span></span>{idea.priority} priority</span
    ><button
      class="save-button"
      class:saved={idea.saved}
      aria-label={`${idea.saved ? 'Unsave' : 'Save'} idea: ${idea.title}`}
      aria-pressed={idea.saved}
      onclick={() => onsave(idea.id)}><Icon name="bookmark" size={13} /></button
    >
  </footer>
</article>

<style>
  .card-context {
    font-size: 9px;
    color: var(--muted);
    padding: 0 10px 10px;
    line-height: 1.6;
  }
</style>
