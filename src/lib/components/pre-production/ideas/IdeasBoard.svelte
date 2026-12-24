<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import IdeaCard from './IdeaCard.svelte';
  import { flip } from 'svelte/animate';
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
    onselect: (idea: Idea) => void;
    onsave: (id: string) => void;
    onadd: (status: IdeaStatus) => void;
    onmove: (id: string, status: IdeaStatus) => void;
  } = $props();
</script>
<script lang="ts">
  import { spring } from 'svelte/motion';
  import { browser } from '$app/environment';
  let { score }: { score: number } = $props(); // القيمة الحقيقية الموجودة أصلًا

  const ring = spring(score, { stiffness: 0.2, damping: 0.8 });
  const reduce = browser && matchMedia('(prefers-reduced-motion: reduce)').matches;
  $effect(() => ring.set(score, { hard: reduce })); // قفز فوري عند تقليل الحركة
</script>

<div class="score-ring" style:--score={`${$ring}%`}> … </div>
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
          // على العنصر ابن الـ each المفتاح (card.id):
animate:flip={{ duration: 220 }}
        </header>
        <div class="column-content">
          {#each columnIdeas as idea (idea.id)}<div class="board-card-wrapper">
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
            </div>{:else}<div class="column-empty">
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
