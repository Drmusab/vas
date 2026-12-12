<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import Still from './Still.svelte';
  import type { Workspace } from '$lib/key-moments/workspace.svelte';
  import { evaluations, portfolio } from '$lib/key-moments/domain';
  import { span, roleColors, clock } from '$lib/key-moments/models';
  let { w }: { w: Workspace } = $props();
  let layer = $state('Local');
  let m = $derived(w.moment),
    p = $derived(w.project);
  let summary = $derived(portfolio(p, w.checked));
  let parts = $derived(summary.distribution.filter((d) => d.count));
  let gradient = $derived.by(() => {
    let offset = 0;
    return parts
      .map((row) => {
        const prev = offset;
        offset += (100 * row.count) / summary.count;
        return roleColors[row.role] + ' ' + prev + '% ' + offset + '%';
      })
      .join(',');
  });
</script>

<div class="km-secondary">
  <section class="panel km-box">
    <div class="km-heading"><h2><Icon name="layers" />Context Envelope</h2></div>
    <div class="km-tabs">
      {#each ['Local', 'Narrative', 'Evidence'] as l}<button
          aria-pressed={l === layer}
          onclick={() => (layer = l)}>{l}</button
        >{/each}
    </div>
    {#if layer === 'Local'}{#each m.segments as id, i}{@const r = p.records[id]}
        <button
          class="km-context-row"
          disabled={!r?.available || !r.range}
          onclick={() => r.range && w.seek(r.range.startMs)}
        >
          <span class="km-thumb"
            ><Still index={i === 1 ? m.still : m.id === 'KM-024' ? (i === 0 ? 5 : 6) : -1} /></span
          ><span
            ><strong>{['Before', 'Selected', 'After'][i]}</strong>
            <small>{r?.range ? span(r.range) : 'Unavailable'}</small><span dir="auto"
              >{r?.available ? r.summary : 'Passage unavailable'}</span
            ></span
          ></button
        >{/each}
    {:else if layer === 'Narrative'}<h4>{m.purpose}</h4>
      <p>{m.meaning}</p>
      {#each p.relationships.filter((r) => r.from === m.id || r.to === m.id) as r}<p>
          {r.type} · {r.reason}
        </p>{/each}<button class="km-link" onclick={() => w.open('graph')}
        >Inspect relationships ↗</button
      >
    {:else}{#each Object.keys(m.refs).filter( (id) => ['claim', 'evidence'].includes(p.records[id]?.kind) ) as id}<h4
        >
          {p.records[id].kind} · {id}
        </h4>
        <p>{p.records[id].summary}</p>
        <small>{p.records[id].available ? p.records[id].review : 'Unavailable'}</small>{:else}<p>
          No claim or evidence reference is linked.
        </p>{/each}{#each m.requirements.filter((r) => r.layer === 'evidence') as r}<p
          class="km-warn"
        >
          {r.text}
        </p>{/each}{/if}
  </section>
  <section class="panel km-box">
    <div class="km-heading">
      <h2><Icon name="clipboard" />Editorial Decision</h2>
      <small>Demo rubric</small>
    </div>
    {#each evaluations(p, m) as [dimension, rating, reason, references]}<details class="km-rating">
        <summary
          ><span>{dimension}</span><b class:km-warn={rating === 'Needs review'}>{rating}</b
          ></summary
        >
        <p>{reason}</p>
        <small>Basis · {references.join(' · ') || 'No linked research records'}</small>
      </details>{/each}
    <button class="km-link" onclick={() => w.open('review')}>Review history ↗</button>
  </section>
  <section class="panel km-box km-portfolio">
    <div class="km-heading">
      <h2><Icon name="chart" />Moment Portfolio</h2>
      <button class="km-link" onclick={() => w.open('portfolio')}>Summary ↗</button>
    </div>
    <div class="km-chart-body">
      <div
        class="km-donut"
        aria-hidden="true"
        style:background={'conic-gradient(' + gradient + ')'}
      >
        <div><strong>{summary.count}</strong><small>moments</small></div>
      </div>
      <div>
        {#each parts as d}<div class="km-key">
            <i style:background={roleColors[d.role]}></i>{d.role}<b>{d.count}</b>
          </div>{/each}
      </div>
    </div>
    <small
      >{summary.counts.approved} approved · {clock(summary.duration)} combined · {w.checked.length
        ? 'Checked moments'
        : 'Full collection'}</small
    >
  </section>
</div>
