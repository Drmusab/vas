<script lang="ts">
  import { Zap, History, Workflow, BrainCircuit, Layers, ArrowRight } from 'lucide-svelte';
  import { byId, ratioLabel, date, type Observation } from '$lib/channels/competitors/domain';
  import { go, inspect, type Props } from '$lib/channels/competitors/selectors';
  let { c, m, small }: Props = $props();
  let examples = $derived([
    ...m.outliers.filter((r) => r.classification === 'Positive').slice(0, 2),
    ...m.outliers.filter((r) => r.classification === 'Negative').slice(-1),
  ]);
</script>

{#snippet art(o: Observation)}
  <span
    class="cp-art"
    class:purple={o.thumbnail.includes('2') || o.thumbnail.startsWith('Stack')}
    class:gold={o.thumbnail.includes('4')}
    aria-label="Synthetic thumbnail"
  >
    {#if o.thumbnail.startsWith('Stack')}<Layers
      />{:else if o.mechanisms.includes('PAT-014')}<BrainCircuit />{:else}<Workflow />{/if}
    <small>{o.thumbnail}</small></span
  >
{/snippet}
{#if small || c.mode === 'Outliers'}
  <section class="cp-card cp-outliers">
    <div class="cp-row">
      <h2><Zap />Outlier Observatory</h2>
      {#if small}<button class="push" onclick={() => go(c, 'Outliers')}
          >All {m.outliers.length}</button
        >{/if}
    </div>
    {#if !small}<p>
        Qualified {c.run} results only. Compare similar mechanisms with weak results and strong examples
        without the mechanism. Synthetic thumbnail studies.
      </p>{/if}
    {#each small ? examples : m.outliers as r}
      {@const o = byId(c, r.subject)!}
      <button
        class="cp-out"
        aria-label={'Outlier ' + o.id}
        aria-pressed={m.row?.subject === o.id}
        onclick={() => inspect(c, o.id, 'Outliers')}
      >
        {@render art(o)}
        <span
          ><b>{o.title}</b><small>{o.id} · {o.hook}</small>{#if !small}<small
              >{o.platform} · {o.topic} · {o.format} · published {date(o.published)} · {o.age}h · {o.source}</small
            >{/if}</span
        >
        <strong class:amber={r.classification === 'Negative'}
          >{ratioLabel(r)}<small>{r.classification}</small></strong
        ></button
      >
    {:else}<p>No qualified outliers. Inspect comparability before drawing conclusions.</p>{/each}
    {#if !small}
      {@const current = m.outliers.find((r) => r.subject === c.subject) ?? m.outliers[0]}
      {#if current}
        {@const o = byId(c, current.subject)!}
        <div class="cp-panel">
          <h3>{o.id} · {o.title}</h3>
          <p>{o.ref} · {current.refs.length} baseline publications · {o.policy}</p>
          <p>
            Small matched samples describe relative views only. Topic choice and audience
            familiarity can change the outcome.
          </p>
          <div class="cp-row">
            <button onclick={() => inspect(c, o.id)}>View benchmark</button>
            {#each m.patterns.filter((x) => x.p.evidence.includes(o.id)) as row}<button
                onclick={() => {
                  c.pattern = row.p.id;
                  go(c, 'Patterns');
                }}>Inspect {row.p.name}</button
              >{/each}
          </div>
        </div>{/if}{/if}
  </section>{/if}
{#if small || c.mode === 'Changes'}
  <section class="cp-card cp-changes">
    <div class="cp-row">
      <h2><History />Competitive Change Ledger</h2>
      {#if small}<button class="push" onclick={() => go(c, 'Changes')}>View all</button>{/if}
    </div>
    {#each small ? m.changes.slice(0, 5) : m.changes as ch}<button
        class="cp-event"
        aria-pressed={ch.id === m.change?.id}
        onclick={() => {
          c.change = ch.id;
          c.selected = ch.b.owner;
          c.subject = ch.after;
          go(c, 'Changes');
        }}
        ><b>{ch.changed.join(', ')}</b><span
          >{m.people.find((x) => x.id === ch.b.owner)?.displayName}</span
        ><small>{date(ch.detected).slice(5, 16)}</small></button
      >{:else}<p>No paired observations in this scope.</p>{/each}
    <small>Detection time · UTC. Actual change time unknown.</small>
    {#if !small && m.change}
      {@const ch = m.change}
      <h3>
        {ch.b.context ? 'Channel history' : 'Packaging evolution'} · {ch.id} · {date(ch.detected)} · {c.reviewed.includes(
          ch.id,
        )
          ? 'Reviewed'
          : 'Pending review'}
      </h3>
      <div class="cp-pair">
        {#each [ch.a, ch.b] as post, j}<div class="cp-panel">
            <b>{j ? 'After' : 'Before'} · {post.id} · {date(post.observed)}</b>{#if post.context}<h3
              >
                {post.context.type}
              </h3>
              <p>{post.context.value}</p>{:else}{@render art(post)}
              <h3>{post.title}</h3>
              <p>{post.format} · {post.hook} · {post.description}</p>{/if}<small
              >{post.source} · {post.ref}</small
            >
          </div>{/each}
      </div>
      <p>{ch.implication} {ch.alternative} An unavailable post alone cannot establish deletion.</p>
      <div class="cp-row">
        {#if !c.reviewed.includes(ch.id)}<button onclick={() => c.reviewed.push(ch.id)}
            >Mark change reviewed</button
          >{/if}
        <button onclick={() => inspect(c, ch.after, 'Evidence & Handoffs')}
          >Inspect source <ArrowRight /></button
        >
      </div>
    {/if}
  </section>{/if}
