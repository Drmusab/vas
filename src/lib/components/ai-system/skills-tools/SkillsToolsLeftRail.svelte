<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import {
    resolveCapabilityAvailability,
    resolveCertificationStatus,
    resolveV22ExecutionKind,
  } from '$lib/ai-system/engines';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  let topRailRows = $derived(store.v22FilteredCapabilityRows.slice(0, 14));
  let maxStageValue = $derived(
    Math.max(
      1,
      ...store.normalizedSkillsMapAtlas.stageBreakdown.map((st) =>
        store.atlasMetricMode === 'skills'
          ? st.skills
          : store.atlasMetricMode === 'scripts'
            ? st.scripts
            : st.findings,
      ),
    ),
  );
</script>

<aside
  class="ais-panel agt21-left-rail space-y-2.5"
  class:is-drawer-open={store.skillsLeftDrawerOpen}
  aria-label="Capability Atlas and Canonical Registry Rail"
>
  <div class="flex items-center justify-between gap-2">
    <div>
      <div class="ais-panel-title">
        <Icon name="layers" size={15} />
        <span>Capability Atlas &amp; Registry</span>
      </div>
      <div class="text-[11px] text-slate-400">
        {store.v22FilteredCapabilityRows.length} matching of {store.allCapabilityRows.length} records
      </div>
    </div>
    {#if store.skillsLeftDrawerOpen}
      <button
        type="button"
        class="ais-btn px-2 py-1"
        aria-label="Close capability registry rail"
        onclick={() => (store.skillsLeftDrawerOpen = false)}
      >
        <Icon name="x" size={12} />
      </button>
    {/if}
  </div>

  <!-- Search & Kind Quick Filter -->
  <div class="space-y-1.5">
    <input
      type="search"
      aria-label="Search capabilities by ID, name, owner, or stage"
      class="ais-input w-full"
      placeholder="Search ID, name, owner, stage..."
      value={store.capabilityLocalSearch}
      oninput={(e) => {
        store.capabilityLocalSearch = (e.currentTarget as HTMLInputElement).value;
        store.capabilityPage = 1;
      }}
    />

    <div class="flex flex-wrap gap-1">
      <button
        type="button"
        class="ais-btn px-2 py-0.5 text-[11px]"
        class:ais-btn-primary={store.capabilityKindFilter === 'all'}
        onclick={() => {
          store.capabilityKindFilter = 'all';
          store.capabilityPage = 1;
        }}
      >
        All ({store.allCapabilityRows.length})
      </button>
      <button
        type="button"
        class="ais-btn px-2 py-0.5 text-[11px]"
        class:ais-btn-primary={store.capabilityKindFilter === 'skill'}
        onclick={() => {
          store.capabilityKindFilter = 'skill';
          store.capabilityPage = 1;
        }}
      >
        Skills ({store.skillsSummaryMetrics.skillCount})
      </button>
      <button
        type="button"
        class="ais-btn px-2 py-0.5 text-[11px]"
        class:ais-btn-primary={store.capabilityKindFilter === 'tool'}
        onclick={() => {
          store.capabilityKindFilter = 'tool';
          store.capabilityPage = 1;
        }}
      >
        Tools ({store.skillsSummaryMetrics.registeredToolCount})
      </button>
    </div>
  </div>

  <!-- Compact 12-Stage Lifecycle Atlas Filter (Section 7.3) -->
  <div class="ais-panel-elevated space-y-1.5">
    <div class="flex items-center justify-between gap-1 text-[11px]">
      <strong class="text-slate-200">12-Stage Snapshot Atlas</strong>
      <div class="flex gap-1">
        {#each ['skills', 'scripts', 'findings'] as const as metric (metric)}
          <button
            type="button"
            class="rounded px-1.5 py-0.5 text-[10px] font-semibold {store.atlasMetricMode === metric
              ? 'bg-[#2dd4bf]/20 text-[#99f6e4]'
              : 'text-slate-400 hover:text-slate-200'}"
            onclick={() => (store.atlasMetricMode = metric)}
          >
            {metric}
          </button>
        {/each}
      </div>
    </div>

    {#if store.capabilityStageFilter !== 'all'}
      <button
        type="button"
        class="w-full rounded border border-[#2dd4bf]/40 bg-[#2dd4bf]/10 px-2 py-0.5 text-start text-[11px] text-[#99f6e4]"
        onclick={() => {
          store.capabilityStageFilter = 'all';
          store.capabilityPage = 1;
        }}
      >
        Stage: {store.capabilityStageFilter} (Click to clear)
      </button>
    {/if}

    <div class="max-h-44 space-y-1 overflow-y-auto pr-0.5">
      {#each store.normalizedSkillsMapAtlas.stageBreakdown as st (st.name)}
        {@const val =
          store.atlasMetricMode === 'skills'
            ? st.skills
            : store.atlasMetricMode === 'scripts'
              ? st.scripts
              : st.findings}
        {@const pct = Math.max(5, Math.round((val / maxStageValue) * 100))}
        <button
          type="button"
          class="block w-full rounded px-1.5 py-1 text-start text-[11px] transition-colors {store.capabilityStageFilter ===
          st.name
            ? 'bg-[#2dd4bf]/15 text-[#99f6e4]'
            : 'hover:bg-[#1a2936] text-slate-300'}"
          onclick={() => {
            store.capabilityStageFilter = store.capabilityStageFilter === st.name ? 'all' : st.name;
            store.capabilityPage = 1;
          }}
        >
          <div class="flex items-center justify-between gap-1">
            <span class="truncate">{st.name}</span>
            <span class="font-mono text-[10px] text-slate-400">{val}</span>
          </div>
          <div class="mt-0.5 h-1 w-full rounded bg-[#0b1118]">
            <div class="h-1 rounded bg-[#2dd4bf]" style:width="{pct}%"></div>
          </div>
        </button>
      {/each}
    </div>
  </div>

  <!-- Curated & Filtered Capability List -->
  <div class="space-y-1.5 max-h-[500px] overflow-y-auto pr-0.5">
    {#if topRailRows.length === 0}
      <div class="ais-panel-elevated text-xs text-slate-400 space-y-1.5">
        <p class="font-semibold text-slate-200">0 capabilities match active filters.</p>
        <p>No fictional records are manufactured to fill empty results.</p>
        <button
          type="button"
          class="ais-btn text-[11px]"
          onclick={() => {
            store.capabilityLocalSearch = '';
            store.searchQuery = '';
            store.capabilityKindFilter = 'all';
            store.capabilityStageFilter = 'all';
            store.capabilityLifecycleFilter = 'all';
            store.capabilityExecKindFilter = 'all';
            store.capabilityCertFilter = 'all';
            store.capabilityAvailabilityFilter = 'all';
          }}
        >
          Reset Filters
        </button>
      </div>
    {:else}
      {#each topRailRows as row (row.id)}
        {@const def = store.capabilityIdentities.find((d) => d.id === row.id)}
        {@const rev = store.capabilityRevisions.find((r) => r.id === row.revisionId)}
        {@const certStatus = rev
          ? resolveCertificationStatus({
              revision: rev,
              certifications: store.v22Certifications,
              activePolicyRevisionId: 'v2.0',
              nowIso: '2026-12-12T12:00:00Z',
            }).status
          : 'unverified'}
        {@const avail =
          def && rev ? resolveCapabilityAvailability(def, rev, store.quarantines) : 'enabled'}
        <button
          type="button"
          class="skt22-cap-card"
          class:is-selected={store.selectedCapabilityId === row.id}
          onclick={() => {
            store.selectCapability(row.id);
            store.skillsLeftDrawerOpen = false;
          }}
        >
          <div class="flex items-center justify-between gap-1">
            <span
              class="font-mono text-[11px] font-bold {row.kind === 'tool'
                ? 'text-[#38bdf8]'
                : 'text-[#2dd4bf]'} truncate"
            >
              {row.id}
            </span>
            <span
              class="ais-badge {avail === 'quarantined' || avail === 'disabled'
                ? 'ais-badge-blocked'
                : certStatus === 'certified'
                  ? 'ais-badge-verified'
                  : certStatus === 'expired'
                    ? 'ais-badge-blocked'
                    : 'ais-badge-approval'}"
            >
              {avail === 'quarantined' || avail === 'disabled'
                ? avail
                : certStatus === 'certified'
                  ? 'certified'
                  : certStatus === 'expired'
                    ? 'expired'
                    : row.lifecycle}
            </span>
          </div>
          <div class="mt-0.5 truncate text-xs font-semibold text-slate-200">
            {def?.displayName ?? row.name}
          </div>
          <div
            class="mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-400"
          >
            <span
              >{row.kind.toUpperCase()} · {rev
                ? resolveV22ExecutionKind(rev)
                : row.executionKind}</span
            >
            <span>{row.lifecycleStage}</span>
          </div>
        </button>
      {/each}
    {/if}
  </div>
</aside>
