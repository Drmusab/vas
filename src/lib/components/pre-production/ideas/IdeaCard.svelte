<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { imagePath, type Idea } from '$lib/types/ideas';
  let {
    idea,
    selected = false,
    compact = false,
    scoped = false,
    onselect,
    onsave,
  }: {
    idea: Idea;
    selected?: boolean;
    compact?: boolean;
    scoped?: boolean;
    onselect: (idea: Idea, source?: HTMLElement | null) => void;
    onsave: (id: string) => void;
  } = $props();
</script>

<article
  class="idea-card"
  class:selected
  class:compact
  class:featured={idea.status === 'selected'}
  data-ctx-id={idea.id}
  data-shared-hero={idea.id}
>
  <button
    class="idea-card-main"
    aria-label={`Inspect ${idea.title}`}
    aria-pressed={selected}
    onclick={(event) =>
      onselect(idea, event.currentTarget.closest<HTMLElement>('[data-shared-hero]'))}
  >
    <div class="idea-card-image" class:scoped-placeholder={scoped}>
      {#if scoped}
        <div class="idea-card-emblem" aria-hidden="true">
          <Icon name="bulb" size={22} />
          <span>{idea.projectId ? 'Promoted idea' : 'Workspace concept'}</span>
        </div>
      {:else}
        <img src={imagePath(idea.image)} alt="" loading="lazy" />
      {/if}{#if idea.priority === 'High'}<span class="image-priority"
          ><Icon name="flame" size={10} />High priority</span
        >{/if}
    </div>
    <div class="idea-card-body">
      <span class="idea-category">{idea.cluster}</span>
      <h3 data-shared-title dir="auto"><bdi>{idea.title}</bdi></h3>
      {#if idea.status === 'selected'}<p class="idea-description" dir="auto">
          {idea.description}
        </p>{/if}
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
  .idea-card-image.scoped-placeholder {
    display: grid;
    place-items: center;
    background: linear-gradient(135deg, #10242e 0%, #15343c 100%);
    border-bottom: 1px solid var(--border);
  }
  .idea-card-emblem {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    color: var(--teal);
    font-size: 10px;
    letter-spacing: 0.3px;
  }
  .idea-card-emblem span {
    color: var(--text-muted);
  }
</style>
