<script lang="ts">
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  const store = channelsWorkspace();
</script>

<footer
  class="chn-panel flex flex-wrap items-center justify-between gap-2 py-2 text-[11px] text-slate-400"
>
  <div class="flex flex-wrap items-center gap-2">
    <span class="chn-badge chn-badge-dist">Provider-Neutral Adapter Seam: Inert Mock Only</span>
    <span>
      Adapters:
      {#each store.dataset.adapters as adp, idx (adp.adapterId)}
        <code class="text-slate-300">{adp.adapterId}</code>{idx < store.dataset.adapters.length - 1
          ? ', '
          : ''}
      {/each}
      (<code class="text-amber-300">liveExternalExecutionEnabled: false</code>)
    </span>
  </div>

  <div class="flex flex-wrap items-center gap-2">
    <span>
      Skills Map Repo Snapshot: <strong class="text-slate-200"
        >{store.dataset.skillsMapRepoSnapshotDate}</strong
      >
      (12 Distribution Repurposing skills · 50 scripts · 91.7 mean structural quality · Analysis Ref {store
        .dataset.skillsMapAnalysisReferenceDate})
    </span>
    <a href="/calendar" class="chn-btn px-2 py-0.5 text-[10px]">Calendar</a>
    <a href="/analyze/overview" class="chn-btn px-2 py-0.5 text-[10px]">Analyze</a>
    <a href="/library" class="chn-btn px-2 py-0.5 text-[10px]">Media Library</a>
    <a href="/ai-system/governance" class="chn-btn px-2 py-0.5 text-[10px]">Governance</a>
  </div>
</footer>
