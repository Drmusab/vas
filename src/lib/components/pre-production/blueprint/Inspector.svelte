<script lang="ts">
  import {
    ScanLine,
    ChevronLeft,
    ChevronRight,
    Target,
    Link2,
    SlidersHorizontal,
    ListChecks,
    Package,
    History,
    GitBranch,
    Pencil,
  } from 'lucide-svelte';
  import type { Workspace } from '$lib/blueprint/workspace.svelte';
  import { connected } from '$lib/blueprint/models';
  import { sourceHealth } from '$lib/blueprint/analysis';
  let { w }: { w: Workspace } = $props();
  let n = $derived(w.selected);
  let peers = $derived(
    w.rows.some((x) => x.id === w.id) ? w.rows : w.plan.nodes.filter((x) => x.kind === n?.kind),
  );
  let index = $derived(peers.findIndex((x) => x.id === w.id));
  let outputs = $derived(
    n?.kind === 'Requirement'
      ? connected(w.plan, n.id, 'Satisfaction')
      : n?.kind === 'Work package'
        ? connected(w.plan, n.id, 'Ownership')
        : n
          ? [n.id]
          : [],
  );
</script>

<section class="bp-panel bp-inspect">
  <header>
    <h2><ScanLine />{n?.kind ?? 'Requirement'} Inspector</h2>
    <div class="bp-controls">
      <button
        aria-label="Previous record"
        disabled={index <= 0}
        onclick={() => w.select(peers[index - 1].id)}><ChevronLeft /></button
      ><small>{Math.max(0, index + 1)} / {peers.length}</small><button
        aria-label="Next record"
        disabled={index < 0 || index === peers.length - 1}
        onclick={() => w.select(peers[index + 1].id)}><ChevronRight /></button
      >
    </div>
  </header>
  {#if n}<div class="bp-inside">
      <div class="bp-identity">
        <div>
          <strong>{n.id}</strong><span class="bp-chip" class:good={n.review === 'Approved'}
            >{n.review}</span
          >
        </div>
        <b dir="auto">{n.title}</b>
      </div>
      <details open>
        <summary><Target />Purpose</summary>
        <p dir="auto">{n.purpose || 'Purpose is missing.'}</p>
        {#if n.kind === 'Work package'}<small>{n.scope}</small
          >{:else if n.kind === 'Deliverable'}<small
            >{n.output} · {n.format || 'Format missing'}</small
          >
          <p>{n.spec || 'Specification missing'}</p>{/if}
      </details>
      {#if n.kind === 'Requirement'}<details open>
          <summary><Link2 />Origins</summary
          >{#each n.origins as o}{#if o.kind === 'external'}{@const s = w.plan.sources.find(
                (s) => s.id === o.source,
              )}<button class="bp-entry" onclick={() => w.open('Source reference', o.source)}
                ><span>{s?.module ?? 'Missing'} · {s?.entity ?? o.source}</span><small
                  >{sourceHealth(w.plan, o)}</small
                ></button
              >{:else}<p>{o.author} · {o.rationale}</p>{/if}{:else}<p>No origin attached.</p>{/each}
        </details>
        <details open>
          <summary><SlidersHorizontal />Constraints</summary>{#each n.constraints as c}<p>
              {c.kind} · {c.text}
            </p>{:else}<p>No constraints recorded.</p>{/each}
        </details>{/if}
      <details open>
        <summary><ListChecks />Acceptance criteria</summary
        >{#each w.plan.criteria.filter((c) => outputs.includes(c.deliverable)) as c}<button
            class="bp-entry"
            onclick={() => w.open('Criterion', c.id)}
            ><span>{c.description}</span><small>{c.status}</small></button
          >{:else}<p>No criteria linked.</p>{/each}<button
          disabled={!outputs.length}
          onclick={() => w.open('Criterion', outputs[0])}>Add criterion</button
        >
      </details>
      <details open>
        <summary><Package />Relationships</summary
        >{#each w.plan.links.filter((l) => l.from === w.id || l.to === w.id) as l}{@const other =
            l.from === w.id ? l.to : l.from}<button
            class="bp-entry"
            title={l.reason}
            onclick={() => w.select(other)}
            ><span>{other} · {w.plan.nodes.find((x) => x.id === other)?.title}</span><small
              >{l.kind}</small
            ></button
          >{:else}<p>No relationships.</p>{/each}<button onclick={() => w.open('Relationships')}
          >Edit relationships</button
        >
      </details>
      <details>
        <summary><History />Revision status</summary>
        <p>{w.report.specification(n)} · {n.review}</p>
        <small>{n.revision}</small>{#each w.report.issues(n.id) as f}<p>
            {f.message}
          </p>{/each}<button onclick={() => w.open('History')}>Inspect history</button>
      </details>
      <div class="bp-controls">
        <button class="primary" onclick={() => w.open('Edit record')}
          ><Pencil />Edit specification</button
        ><button onclick={() => w.open('Record actions')}><GitBranch />Review & actions</button>
      </div>
    </div>{:else}<p class="bp-empty">Select a record to inspect.</p>{/if}
</section>
