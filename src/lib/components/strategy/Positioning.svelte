<script lang="ts">
  import type { Context } from '$lib/strategy/domain';
  let { q }: { q: Context } = $props();
  let selected = $state(0);
  const coords = [
    [207, 42],
    [83, 56],
    [178, 108],
    [67, 121],
  ];
  let peers = $derived(
    q.d.competitors.filter((c) => c.workspaceId === q.s.workspaceId).slice(0, 3),
  );
  let names = $derived(['VAS', ...peers.map((c) => c.displayName.split(' ')[0])]);
  let observation = $derived(
    q.d.competitorObservations.find(
      (o) => o.workspaceId === q.s.workspaceId && o.competitorRef === peers[selected - 1]?.id,
    ),
  );
</script>

<div class="st-map">
  <svg
    viewBox="0 0 300 162"
    role="img"
    aria-label="Illustrative positioning, depth increases upward and practical application to the right"
  >
    <path d="M10 82H292m-6 -4 6 4-6 4M144 150V8m-4 6 4-6 4 6" stroke="#63808e" fill="none" />
    <g fill="#b7cbd7" font-size="10"
      ><text x="151" y="12">Deeper explanation</text><text x="151" y="156">Introductory</text><text
        x="6"
        y="77">Theory</text
      ><text x="295" y="94" text-anchor="end">Applied</text></g
    >
    <ellipse
      cx="249"
      cy="33"
      rx="44"
      ry="18"
      stroke="var(--teal)"
      stroke-dasharray="3 3"
      fill="#19565544"
    />
    <text x="228" y="32" fill="var(--teal)" font-size="10">Gap?</text>
    {#each names as name, i}<g
        role="button"
        tabindex="0"
        aria-label={name}
        aria-pressed={selected === i}
        onclick={() => (selected = i)}
        onkeydown={(e) => {
          if (['Enter', ' '].includes(e.key)) {
            e.preventDefault();
            selected = i;
          }
        }}
        transform={'translate(' + coords[i].join(' ') + ')'}
        ><circle r="13" fill="transparent" /><circle
          r={i === selected ? 7 : 4}
          fill={i === selected ? '#41e3d4' : '#73889b'}
        /><text y={i === 1 ? -8 : 16} fill="#e3f4fc" font-size="11" text-anchor="middle"
          >{name}</text
        ></g
      >{/each}
  </svg>
</div>
<small
  >Illustrative coordinates · {selected ? peers[selected - 1]?.displayName : 'VAS target'}</small
>
{#if selected && observation}<p>{observation.id} · {observation.observation}</p>
  <small>{observation.limitations.join(' ')}</small>
{:else}<p>
    {peers.length
      ? 'Few examples combine deep explanation with reusable exercises. Demand remains untested.'
      : 'No peer sample in this workspace.'}
  </p>{/if}
<details>
  <summary>Criteria & sources</summary>Depth runs from overview to mechanism and exceptions.
  Application runs from explanation to a repeatable task. Points are editorial examples.
  <a href="/channels/competitors">Competitor observations ↗</a>
  · <a href="/pre-production/research/sources-evidence">Research evidence ↗</a>
</details>
