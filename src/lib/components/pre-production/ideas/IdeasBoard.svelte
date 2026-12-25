<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import IdeaCard from './IdeaCard.svelte';
  import { flip } from 'svelte/animate';
  import { moveFlip } from '$lib/shared/motion';
  import { boardColumns } from '$lib/data/ideas.mock';
  import type { Idea, IdeaStatus } from '$lib/types/ideas';
  let {
    ideas,
    selectedId,
    scoped = false,
    onselect,
    onsave,
    onadd,
    onmove,
  }: {
    ideas: Idea[];
    selectedId: string;
    scoped?: boolean;
    onselect: (idea: Idea, source?: HTMLElement | null) => void;
    onsave: (id: string) => void;
    onadd: (status: IdeaStatus) => void;
    onmove: (id: string, status: IdeaStatus) => void;
  } = $props();
</script>

<div class="board-scroll">
  <div class="board-columns">
    {#each boardColumns as column}
      {@const columnIdeas = ideas.filter((idea) => idea.status === column.id)}
      <section class="board-column" aria-label={column.label} style:--column-color={column.color}>
        <header class="column-heading">
          <span class="column-dot"></span>
          <h3>{column.label}</h3>
          <span class="column-count">{columnIdeas.length}</span><button
            class="icon-button"
            aria-label={`Add idea to ${column.label}`}
            onclick={() => onadd(column.id)}><Icon name="plus" size={13} /></button
          >
        </header>
        <div class="column-content">
          {#each columnIdeas as idea (idea.id)}<div
              class="board-card-wrapper"
              animate:flip={moveFlip()}
            >
              <IdeaCard
                {idea}
                {scoped}
                selected={selectedId === idea.id}
                {onselect}
                {onsave}
              />{#if idea.status === 'selected'}<button
                  class="send-research"
                  onclick={() => onmove(idea.id, 'ready')}
                  >Ready for research<Icon name="arrow" size={13} /></button
                >{:else if idea.status === 'candidate'}<button
                  class="send-research"
                  onclick={() => onmove(idea.id, 'selected')}
                  >Select idea<Icon name="check" size={13} /></button
                >{:else if idea.status === 'signal'}<button
                  class="send-research"
                  onclick={() => onmove(idea.id, 'candidate')}
                  >Develop idea<Icon name="arrow" size={13} /></button
                >{/if}
            </div>{:else}<div class="column-empty" data-empty-scene="compact">
              <Icon name={column.id === 'ready' ? 'flask' : 'bulb'} size={27} /><strong
                >{column.id === 'ready'
                  ? 'Editorial approval needed'
                  : 'Room for a great idea'}</strong
              >
              <p>{column.description}</p>
            </div>{/each}
        </div>
        <button class="column-add" onclick={() => onadd(column.id)}
          ><Icon name="plus" size={13} />Add idea</button
        >
      </section>
    {/each}
  </div>
</div>
