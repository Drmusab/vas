<script lang="ts">
  import { Shapes, Focus, ArrowRight } from 'lucide-svelte';
  import { byId, topics, formats, ratioLabel, type Result } from '$lib/channels/competitors/domain';
  import { adapt, nextStatuses, revisePattern } from '$lib/channels/competitors/transfer';
  import { go, inspect, type Props } from '$lib/channels/competitors/selectors';
  let { m, c, small }: Props = $props();
</script>

{#snippet evidence(name: string, rows: Result[])}
  <div class="cp-panel">
    <h3>{name}</h3>
    {#each rows as r}
      <button
        class="cp-row"
        aria-pressed={c.subject === r.subject}
        onclick={() => inspect(c, r.subject, 'Patterns')}
        >{r.subject} · {byId(c, r.subject)?.title} · {ratioLabel(r)}</button
      >
    {:else}<p>None in scope</p>{/each}
  </div>
{/snippet}
{#if small || c.mode === 'Patterns'}
  <section class="cp-card cp-patterns">
    <div class="cp-row">
      <h2><Shapes />Creative Pattern Intelligence</h2>
      {#if small}<button
          class="push"
          aria-label="Inspect patterns"
          onclick={() => go(c, 'Patterns')}><ArrowRight /></button
        >{/if}
    </div>
    <div class="cp-scroll">
      <table>
        <thead><tr><th>Mechanism</th><th>For</th><th>Against</th><th>State</th></tr></thead>
        <tbody
          >{#each small ? m.patterns.slice(0, 5) : m.patterns as row}
            <tr class:chosen={c.pattern === row.p.id}
              ><td
                ><button
                  class="cp-text"
                  onclick={() => {
                    c.pattern = row.p.id;
                    go(c, 'Patterns');
                  }}>{row.p.name}</button
                ><small>{row.p.id} · r{row.p.revision}</small></td
              ><td>{row.support.length}</td><td>{row.counter.length}</td><td>{row.p.status}</td></tr
            >
          {:else}<tr><td colspan="4">No pattern evidence available.</td></tr>{/each}</tbody
        >
      </table>
    </div>
    {#if !small && m.pattern}
      {@const row = m.pattern}
      {@const p = row.p}
      <h3>{p.id} · {p.category} · {p.name} · {p.status}</h3>
      <p>{p.mechanism}</p>
      <p>{p.constraint} {p.alternative} This interpretation remains untested in VAS.</p>
      <div class="cp-trio">
        {@render evidence('Supporting observations', row.support)}{@render evidence(
          'Counterexamples',
          row.counter,
        )}{@render evidence('Strong without this mechanism', row.alternatives)}
      </div>
      <p>
        Baseline range · {row.neutral.map((r) => r.subject).join(', ') || 'None'} · Unmatched or missing
        · {row.missing.join(', ') || 'None'}
      </p>
      <div class="cp-row">
        {#if byId(c, c.subject)}<button onclick={() => go(c, 'Benchmarks')}
            >Inspect {c.subject}</button
          >{/if}
        {#each nextStatuses[p.status] as status}<button
            onclick={() => {
              if (status !== 'Retired' || confirm('Retire this local interpretation?'))
                revisePattern(c, p.id, status);
            }}>{status}</button
          >{/each}
        <button class="primary" onclick={() => adapt(c, m)}>Extract mechanism</button>
      </div>
      <details>
        <summary>Interpretation and adoption history</summary>
        {#each [...c.patternHistory, p].filter((x) => x.id === p.id) as revision}<p>
            r{revision.revision} · {revision.status} · {revision.at}
          </p>{/each}
        {#each c.packets.filter((x) => x.draft.pattern === p.id) as packet}<p>
            {packet.id} r{packet.revision} · {packet.draft.destination} · {packet.status}
          </p>{/each}
        <p>
          Linked experiments · {p.experiments.join(' · ') || 'No canonical experiment registered'}
        </p>
      </details>
    {/if}
  </section>{/if}
{#if small || c.mode === 'Whitespace'}
  <section class="cp-card cp-whitespace">
    <h2><Focus />Market Whitespace Matrix</h2>
    {#if !small}<label
        ><input type="checkbox" bind:checked={c.shareableOnly} /> Limit matrix to shareable observations</label
      >
      <p>
        An opportunity review includes every source in the sample. Local-only sources block handoff.
        Narrow the sample above to recalculate.
      </p>
    {:else if c.shareableOnly}<small>Shareable observations only</small>{/if}
    <div class="cp-scroll">
      <table class="cp-matrix">
        <thead
          ><tr
            ><th>Topic</th>{#each formats as f}<th title={f}>{small ? f.slice(0, 4) : f}</th
              >{/each}</tr
          ></thead
        >
        <tbody
          >{#each topics as t}<tr
              ><td>{t}</td>{#each m.cells.filter((x) => x.topic === t) as x}
                <td
                  ><button
                    data-supply={x.status}
                    title={x.status}
                    aria-label={x.topic + ' ' + x.format + ' ' + x.status}
                    aria-pressed={!small && c.cell === x.key}
                    onclick={() => {
                      c.cell = x.key;
                      go(c, 'Whitespace');
                    }}>{x.count ?? '?'}{x.status === 'Insufficient' ? '*' : ''}</button
                  ></td
                >
              {/each}</tr
            >{/each}</tbody
        >
      </table>
    </div>
    <small
      >Distinct posts · 0 observed · 1 low · 2–3 moderate · 4+ high · ? unknown · * thin sample</small
    >
    {#if !small}
      {@const cell = m.cell}
      <h3>{cell.topic} / {cell.format} · {cell.status}</h3>
      <p>
        {cell.count ?? 'Unknown'} observed · {cell.owners} represented profiles · {cell.sample} usable
        classifications from {m.subjects.length} subject rows over {c.filters.days} days. One topic and
        format per publication. Baseline-only records excluded.
      </p>
      <p>
        The fixture lacks a complete Automation / Demo sample. Fewer than four classified
        publications is insufficient. Low supply can reflect weak demand, production costs or
        missing records.
      </p>
      <div class="cp-row">
        {#each cell.refs as id}<button onclick={() => inspect(c, id, 'Evidence & Handoffs')}
            >{id}</button
          >{/each}
        {#if ['Low', 'Zero observed'].includes(cell.status) && m.pattern}<button
            onclick={() => adapt(c, m, 'Analyze → Opportunities', true)}
            >Propose opportunity review</button
          >{/if}
      </div>
    {/if}
  </section>{/if}
