<script lang="ts">
  import { untrack } from 'svelte';
  import type { Workspace } from '$lib/shot-list/workspace.svelte';
  import { destinations, type Destination } from '$lib/shot-list/models';
  import { handoff, serialize, compare, type Package } from '$lib/shot-list/production';
  let { w }: { w: Workspace } = $props();
  const initial = untrack(() => ({
    ids: w.marked.length ? [...w.marked] : w.selected ? [w.id] : [],
    snapshot: w.history.at(-1)?.id ?? '',
  }));
  let ids = $state(initial.ids),
    dest = $state<Destination>('Production Plan'),
    fmt = $state('JSON'),
    result = $state.raw<Package | null>(null),
    name = $state(''),
    snapshot = $state(initial.snapshot);
  let frozen = $derived(w.history.find((s) => s.id === snapshot));
  function download(pack: Package, format: string) {
    const type =
      format === 'JSON' ? 'application/json' : format === 'CSV' ? 'text/csv' : 'text/markdown';
    const url = URL.createObjectURL(
      new Blob([serialize(pack, format)], { type: type + ';charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download =
      'shot-plan-' +
      pack.shotListRevision +
      '-' +
      pack.destination.toLowerCase().replaceAll(' ', '-') +
      '.' +
      (format === 'Markdown' ? 'md' : format.toLowerCase());
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
</script>

{#if w.dialog === 'Revision history'}<label
    >Snapshot name<input aria-label="Snapshot name" bind:value={name} /></label
  ><button
    onclick={() => {
      if (w.checkpoint(name)) {
        snapshot = w.history.at(-1)!.id;
        name = '';
      }
    }}>Capture snapshot</button
  ><label
    >Inspect snapshot<select aria-label="Inspect snapshot" bind:value={snapshot}
      >{#each [...w.history].reverse() as s}<option value={s.id}
          >{s.name} · draft {s.plan.number}</option
        >{/each}</select
    ></label
  >
  {#if frozen}<article>
      <h3>{frozen.name}</h3>
      <p>{frozen.at} · {frozen.plan.shots.length} shots · {frozen.plan.revision}</p>
      <small>Parent · {frozen.plan.parent ?? 'Initial plan'}</small>
      <h4>Changes in the working plan</h4>
      {#each compare(w.plan, frozen.plan) as change}<p>{change}</p>{:else}<p>
          Working plan matches this snapshot.
        </p>{/each}
      <details>
        <summary>Inspect captured plan</summary>
        <pre>{JSON.stringify(frozen.plan, null, 2)}</pre>
      </details>
    </article>
    <button class="primary" onclick={() => frozen && w.restore(frozen)}>Restore as new draft</button
    >{/if}
{:else}<p>Frontend preview only · No destination write</p>
  <label
    >Destination<select
      aria-label="Handoff destination"
      bind:value={dest}
      onchange={() => (result = null)}
      >{#each destinations as d}<option>{d}</option>{/each}</select
    ></label
  ><button
    onclick={() => {
      ids = w.plan.shots.filter((s) => w.checks.get(s.id)?.state === 'Ready').map((s) => s.id);
      result = null;
    }}>Select eligible shots</button
  >
  <fieldset class="sl-scroll-check">
    <legend>Shots in story order</legend>{#each w.plan.shots as s}<label class="check"
        ><input
          type="checkbox"
          value={s.id}
          bind:group={ids}
          onchange={() => (result = null)}
        />{s.id} · {s.description} · {w.checks.get(s.id)?.state}</label
      >{/each}
  </fieldset>
  <button
    class="primary"
    onclick={() =>
      w.run(() => {
        result = handoff(w.plan, w.sources, ids, dest);
        w.packages = [...w.packages, result];
      })}>Build handoff preview</button
  >
  {#if result}<article>
      <b>{result.destination} · {result.rows.length} shots</b>
      <p>
        {result.rows.filter((r) => r.readiness === 'Ready').length} ready · {result.rows.reduce(
          (n, r) => n + r.findings.length,
          0,
        )} open findings
      </p>
      {#each result.rows.filter((r) => r.findings.length) as r}<small
          >{r.shotId} · {r.findings.map((f) => f.condition).join(' / ')}</small
        >{/each}
    </article>
    <label
      >Export format<select aria-label="Export format" bind:value={fmt}
        >{#each ['JSON', 'CSV', 'Markdown'] as f}<option>{f}</option>{/each}</select
      ></label
    >
    <pre>{serialize(result, fmt)}</pre>
    <button onclick={() => result && download(result, fmt)}>Download preview</button>{/if}
  {#if w.packages.length}<details>
      <summary>Earlier handoff previews ({w.packages.length})</summary
      >{#each [...w.packages].reverse() as p}<button onclick={() => download(p, 'JSON')}
          >{p.destination} · {p.rows.length} shots · {p.shotListRevision}</button
        >{/each}
    </details>{/if}{/if}
