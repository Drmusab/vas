<script lang="ts">
  import Panel from './Panel.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { clock } from '$lib/teaching-flow/models';
  import type { Draft } from '$lib/teaching-flow/models';
  import { timed, missing } from '$lib/teaching-flow/domain';
  let {
    draft,
    selected,
    objective,
    concept,
    query,
    filter,
    onselect,
    onedit,
    onmove,
    onconcept,
  }: {
    draft: Draft;
    selected: string;
    objective: string;
    concept: string;
    query: string;
    filter: string;
    onselect: (id: string) => void;
    onedit: (id: string) => void;
    onmove: (id: string, delta: number) => void;
    onconcept: (id: string) => void;
  } = $props();
  let rows = $derived(timed(draft)),
    linked = $derived(draft.objectives.find((o) => o.id === objective)?.unitIds ?? []);
  let icons = ['book', 'layers', 'play', 'warning', 'clipboard', 'arrow'];
</script>

<Panel
  title="Comprehension Journey"
  icon="network"
  detail={rows.length + ' stages · ' + clock(rows.at(-1)?.endMs ?? 0)}
>
  {#snippet actions()}<button onclick={() => onedit('')}>+ Unit</button>{/snippet}
  <p class="tf-muted">Planned sequence · source passages keep their original timecodes</p>
  <ol class="tf-journey">
    {#each rows as u, i (u.id)}
      <li
        class:tf-selected={u.id === selected}
        class:tf-linked={linked.includes(u.id) ||
          [...u.requires, ...u.introduces, ...u.mentions].includes(concept)}
        class:tf-dim={(filter !== 'All' && u.status !== filter) ||
          (query !== '' &&
            ![
              u.title,
              u.notes,
              u.function,
              ...draft.concepts
                .filter((c) => [...u.requires, ...u.introduces, ...u.mentions].includes(c.id))
                .map((c) => c.title),
            ]
              .join(' ')
              .toLowerCase()
              .includes(query.toLowerCase()))}
        style={'--stage:' +
          ['#80b7e9', '#63d8cb', '#87d8b6', '#e6c86e', '#b99ce8', '#e39ebd'][i % 6]}
      >
        <button
          class="tf-stage"
          onclick={() => onselect(u.id)}
          aria-pressed={u.id === selected}
          aria-label={'Select teaching unit ' + u.title}
        >
          <span class="tf-row"
            ><span class="tf-stage-number">{String(i + 1).padStart(2, '0')}</span><Icon
              name={icons[i % 6]}
              size={21}
            /></span
          >
          <strong dir="auto">{u.title}</strong><span class="tf-muted">{u.function}</span>
          <span class="tf-time">{clock(u.startMs)}–{clock(u.endMs)} · {clock(u.durationMs)}</span>
          <span class="tf-stage-notes" dir="auto">{u.notes}</span>
          <span class="tf-status"
            >{missing(draft, u).length
              ? missing(draft, u).length + ' prerequisite gaps'
              : u.status}</span
          >
        </button>
        <div class="tf-row tf-stage-tools">
          <button
            onclick={() => onmove(u.id, -1)}
            disabled={i === 0}
            aria-label={'Move ' + u.title + ' earlier'}>↑</button
          ><button onclick={() => onedit(u.id)} aria-label={'Edit unit ' + u.title}>Edit</button
          ><button
            onclick={() => onmove(u.id, 1)}
            disabled={i === rows.length - 1}
            aria-label={'Move ' + u.title + ' later'}>↓</button
          >
        </div>
      </li>
    {/each}
  </ol>
  <div class="tf-strip">
    <strong>Concept progression</strong>
    <div class="tf-chips">
      {#each draft.concepts.slice(0, 5) as c}<button
          class:active={concept === c.id}
          onclick={() => onconcept(c.id)}>{c.title}</button
        >{/each}
    </div>
  </div>
</Panel>
