<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import Still from '../key-moments/Still.svelte';
  import type { CompareWorkspace } from '$lib/compare-versions/workspace.svelte';
  let { w }: { w: CompareWorkspace } = $props();
</script>

<aside class="cv-stack">
  <Panel
    prefix="cv"
    title="Version stack"
    icon="layers"
    collapsible
    detail={w.versions.length + ' snapshots'}
  >
    <input
      aria-label="Filter snapshots"
      placeholder="Filter snapshots…"
      bind:value={w.versionFilter}
    />
    <div class="cv-version-list">
      {#each w.versions.filter((v) => w
          .label(v.id)
          .toLowerCase()
          .includes(w.versionFilter.toLowerCase())) as v}<button
          class:chosen={v.id === w.b.id}
          class:base={v.id === w.a.id}
          onclick={() => w.open('Snapshot details', v.id)}
          ><span class="cv-thumb"
            ><Still
              index={w.project === 'vsa' ? -1 : [0, 3, 1, 5, 4][w.versions.indexOf(v) % 5]}
            /></span
          ><span
            ><strong>{w.label(v.id)}</strong><small
              >{w.blind
                ? 'Frozen comparison input'
                : v.createdAt.slice(0, 10) + ' · ' + v.status}</small
            ></span
          >{#if v.id === w.b.id || v.id === w.a.id}<b class="cv-pin"
              >{v.id === w.a.id ? 'A' : 'B'}</b
            >{/if}</button
        >{/each}
    </div>
  </Panel>
  <Panel prefix="cv" title="Comparison session" icon="workflow" detail={w.session.id}>
    <label
      >{w.sideA}<select
        aria-label="Select baseline"
        value={w.a.id}
        onchange={(e) => w.pair(e.currentTarget.value, w.b.id)}
        >{#each w.versions as v}<option value={v.id} disabled={v.id === w.b.id}
            >{w.label(v.id)}</option
          >{/each}</select
      ></label
    >
    <label
      >{w.sideB}<select
        aria-label="Select candidate"
        value={w.b.id}
        onchange={(e) => w.pair(w.a.id, e.currentTarget.value)}
        >{#each w.versions as v}<option value={v.id} disabled={v.id === w.a.id}
            >{w.label(v.id)}</option
          >{/each}</select
      ></label
    >
    <div class="cv-actions">
      <button onclick={() => w.pair(w.b.id, w.a.id)}>Swap A / B</button><button
        onclick={() => w.open('Session history')}>History</button
      >
    </div>
    <small
      >{w.stale
        ? 'Stale · a successor snapshot is available'
        : w.merge
          ? 'Three-way branch review'
          : 'Pairwise review'} · {Object.keys(w.session.review.decisions).length} decisions</small
    >{#if !w.blind}<small>{w.session.owner} · {w.session.createdAt.slice(0, 10)}</small>{/if}
  </Panel>
</aside>
