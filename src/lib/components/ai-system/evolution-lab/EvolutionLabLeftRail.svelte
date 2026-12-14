<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();
  let debt = $derived(store.activeV26EvaluationDebt);
</script>

<aside
  class="ais-panel agt21-left-rail space-y-3 text-xs"
  class:is-drawer-open={store.evoLeftDrawerOpen}
  aria-label="Campaign, Benchmark, Skills Map Audit, and Evaluation Debt Explorer"
>
  <div class="flex items-center justify-between gap-2">
    <div>
      <div class="ais-panel-title">
        <Icon name="flask" size={15} />
        <span>Campaign &amp; Debt Explorer</span>
      </div>
      <div class="text-[11px] text-slate-400">
        Workspace-isolated evolution targets ({store.workspaceId})
      </div>
    </div>
    {#if store.evoLeftDrawerOpen}
      <button
        type="button"
        class="ais-btn px-2 py-1"
        aria-label="Close Campaign and Debt drawer"
        onclick={() => (store.evoLeftDrawerOpen = false)}
      >
        <Icon name="x" size={12} />
      </button>
    {/if}
  </div>

  <!-- 1. Evolution Campaigns -->
  <div class="ais-panel-elevated space-y-1.5">
    <strong class="text-slate-100">Evolution Campaigns ({store.scopedV26Campaigns.length})</strong>
    {#if store.scopedV26Campaigns.length === 0}
      <div class="text-[11px] text-slate-400">
        No evolution campaigns in {store.workspaceId}. Zero synthetic scores fabricated.
      </div>
    {:else}
      {#each store.scopedV26Campaigns as camp (camp.id)}
        <button
          type="button"
          class="block w-full rounded border px-2 py-1.5 text-start transition-colors {store
            .selectedV26Campaign?.id === camp.id
            ? 'border-[#a78bfa] bg-[#a78bfa]/15 text-slate-100'
            : 'border-[#2b3c4b] bg-[#0e1720] text-slate-300 hover:border-sky-400/50'}"
          onclick={() => (store.evoSelectedCampaignId = camp.id)}
        >
          <div class="flex items-center justify-between gap-1">
            <span class="font-mono text-[11px] font-bold text-[#a78bfa]">{camp.id}</span>
            <span
              class="ais-badge {camp.status === 'handoff-eligible'
                ? 'ais-badge-verified'
                : camp.status === 'blocked'
                  ? 'ais-badge-blocked'
                  : 'ais-badge-approval'}"
            >
              {camp.status}
            </span>
          </div>
          <div class="mt-0.5 truncate text-[11px] font-medium">{camp.title}</div>
          <div class="text-[10px] text-slate-400">
            Target: {camp.target.canonicalEntityRef} ({camp.campaignType})
          </div>
        </button>
      {/each}
    {/if}
  </div>

  <!-- 2. Benchmark Datasets -->
  <div class="ais-panel-elevated space-y-1.5">
    <strong class="text-slate-100">Benchmark Datasets</strong>
    {#each store.v26Datasets as ds (ds.id)}
      <button
        type="button"
        class="flex w-full items-center justify-between gap-1 rounded border px-2 py-1 text-start {store
          .selectedV26Dataset.id === ds.id
          ? 'border-[#2dd4bf] bg-[#2dd4bf]/14 text-[#99f6e4]'
          : 'border-[#2b3c4b] bg-[#0e1720] text-slate-300'}"
        onclick={() => {
          store.evoSelectedDatasetId = ds.id;
          store.evolutionLabMode = 'benchmarks';
        }}
      >
        <div class="min-w-0">
          <div class="truncate font-mono text-[11px] font-semibold">
            {ds.datasetId} v{ds.revision}
          </div>
          <div class="text-[10px] text-slate-400">
            {ds.partition} · {ds.caseRevisionRefs.length} cases
          </div>
        </div>
        <span class="ais-badge {ds.status === 'frozen' ? 'ais-badge-cap' : 'ais-badge-approval'}">
          {ds.status}
        </span>
      </button>
    {/each}
  </div>

  <!-- 3. Evaluation Debt Radar (Section 8.1 — Explainable Factors, Zero Opaque Risk %!) -->
  <div class="ais-panel-elevated space-y-1.5">
    <div class="flex items-center justify-between">
      <strong class="text-slate-100">Evaluation Debt Radar</strong>
      <span class="font-mono text-[10px] text-amber-300">
        {debt.scopedItems.length} open
      </span>
    </div>
    <div class="max-h-48 space-y-1.5 overflow-y-auto pr-0.5">
      {#each debt.scopedItems as item (item.id)}
        <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-1.5 space-y-0.5">
          <div class="flex items-center justify-between gap-1">
            <span class="truncate font-mono text-[10px] text-slate-200">{item.targetEntityRef}</span
            >
            <span
              class="ais-badge {item.priorityTier === 'P0-blocking'
                ? 'ais-badge-blocked'
                : 'ais-badge-approval'}"
            >
              {item.priorityTier}
            </span>
          </div>
          <div class="text-[10px] text-amber-200">{item.coverageGapFactor}</div>
          <div class="text-[10px] text-slate-400">{item.recommendedAction}</div>
        </div>
      {/each}
    </div>
  </div>

  <!-- 4. Skills Map Inventory & Section 5 Candidate Audit (Authoritative 2026-09-07 vs Supplied Ref!) -->
  <div class="ais-panel-elevated space-y-1.5">
    <div>
      <strong class="text-slate-100">Skills Map Test Inventory (Section 5)</strong>
      <div class="text-[10px] text-slate-400">
        Authoritative repo snapshot ({store.skillsMapSummary.snapshotDate}) · folder presence ≠
        executed tests
      </div>
    </div>

    <div class="grid grid-cols-2 gap-1 text-[10px]">
      <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-1">
        <div class="text-slate-400">Mapped Skills</div>
        <strong class="font-mono text-slate-100">306</strong>
      </div>
      <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-1">
        <div class="text-slate-400">With / Without tests/</div>
        <strong class="font-mono text-[#2dd4bf]">296 / 10</strong>
      </div>
      <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-1">
        <div class="text-slate-400">With schemas/</div>
        <strong class="font-mono text-slate-100">228</strong>
      </div>
      <div
        class="rounded border border-[#2b3c4b] bg-[#0e1720] p-1"
        title="Reported separately from 2026-09-07 repo snapshot per Section 5 non-merging rule"
      >
        <div class="text-slate-400">V26 Ref Note (Nov 28)</div>
        <strong class="font-mono text-slate-300">1,140 test files</strong>
      </div>
    </div>

    <div class="max-h-36 space-y-1 overflow-y-auto pt-0.5 text-[10px]">
      {#each store.v26SkillsMapCandidates as sk (sk.skillId)}
        <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-1.5">
          <div class="flex items-center justify-between">
            <strong class="truncate text-slate-200">{sk.skillId}</strong>
            <span class="text-amber-300">{sk.status}</span>
          </div>
          <div class="text-slate-400">
            Audit {sk.historicalAuditQuality}/100 · {sk.scriptCount} scripts · {sk.findingCount} findings
          </div>
        </div>
      {/each}
    </div>
  </div>
</aside>
