<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { LogicalMemoryTier, MemoryRecordKind } from '$lib/ai-system/domain';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const scopeRows = $derived([
    { id: 'run', label: 'Run', count: store.v24MemoryScopeCounts.run },
    { id: 'session', label: 'Session', count: store.v24MemoryScopeCounts.session },
    { id: 'project', label: 'Project', count: store.v24MemoryScopeCounts.project },
    { id: 'series', label: 'Series', count: store.v24MemoryScopeCounts.series },
    { id: 'workspace', label: 'Workspace', count: store.v24MemoryScopeCounts.workspace },
    { id: 'shared', label: 'Shared References', count: store.v24MemoryScopeCounts.shared },
    { id: 'global', label: 'Global References', count: store.v24MemoryScopeCounts.global },
  ]);

  const memoryKinds: readonly { id: MemoryRecordKind; label: string }[] = [
    { id: 'working', label: 'Working' },
    { id: 'episodic', label: 'Episodic' },
    { id: 'semantic', label: 'Semantic' },
    { id: 'procedural-reference', label: 'Procedural Ref' },
    { id: 'prospective', label: 'Prospective' },
  ];

  const logicalTiers: readonly { id: LogicalMemoryTier; label: string }[] = [
    { id: 'hot', label: 'Hot (Active)' },
    { id: 'warm', label: 'Warm (Scoped)' },
    { id: 'cold', label: 'Cold (Archival)' },
  ];
</script>

<aside
  class="ais-panel agt21-left-rail space-y-3 text-xs"
  class:is-drawer-open={store.ctmLeftDrawerOpen}
  aria-label="Memory Atlas, Source Owners, and Library Signals Rail"
>
  <div class="flex items-center justify-between gap-2">
    <div>
      <div class="ais-panel-title">
        <Icon name="layers" size={15} />
        <span>Memory Atlas</span>
      </div>
      <div class="text-[11px] text-slate-400">
        Memory scopes, lineage, and reference owners ({store.workspaceId})
      </div>
    </div>
    {#if store.ctmLeftDrawerOpen}
      <button
        type="button"
        class="ais-btn px-2 py-1"
        aria-label="Close Memory Atlas drawer"
        onclick={() => (store.ctmLeftDrawerOpen = false)}
      >
        <Icon name="x" size={12} />
      </button>
    {/if}
  </div>

  <!-- 1. Memory Atlas Scope Filter -->
  <div class="ais-panel-elevated space-y-1">
    <div class="flex items-center justify-between text-[11px]">
      <strong class="text-slate-200">7 Isolation Scopes</strong>
      {#if store.ctmMemoryScopeFilter !== 'all'}
        <button
          type="button"
          class="text-[#2dd4bf] hover:underline"
          onclick={() => (store.ctmMemoryScopeFilter = 'all')}
        >
          Reset
        </button>
      {/if}
    </div>

    {#each scopeRows as row (row.id)}
      <button
        type="button"
        class="flex w-full items-center justify-between rounded px-2 py-1 text-start transition-colors {store.ctmMemoryScopeFilter ===
        row.id
          ? 'bg-[#2dd4bf]/16 text-[#99f6e4]'
          : 'text-slate-300 hover:bg-[#1a2936]'}"
        onclick={() => {
          store.ctmMemoryScopeFilter = store.ctmMemoryScopeFilter === row.id ? 'all' : row.id;
          store.contextMemoryMode = 'memory';
        }}
      >
        <span class="inline-flex items-center gap-1.5">
          <Icon name="folder" size={12} />
          <span>{row.label}</span>
        </span>
        <span class="rounded bg-[#0e1720] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
          {row.count}
        </span>
      </button>
    {/each}

    <!-- 5 MemoryRecordKind & 3 Logical Tiers (No fabricated MB/GB disk usage!) -->
    <div class="border-t border-[#2b3c4b]/70 pt-1.5">
      <div class="mb-1 text-[10px] uppercase tracking-wider text-slate-400">
        5 Memory Kinds &amp; 3 Logical Tiers
      </div>
      <div class="flex flex-wrap gap-1">
        {#each memoryKinds as mk (mk.id)}
          <button
            type="button"
            class="rounded border px-1.5 py-0.5 text-[10px] {store.ctmMemoryKindFilter === mk.id
              ? 'border-[#2dd4bf] bg-[#2dd4bf]/15 text-[#99f6e4]'
              : 'border-[#2b3c4b] bg-[#0e1720] text-slate-300'}"
            onclick={() => {
              store.ctmMemoryKindFilter = store.ctmMemoryKindFilter === mk.id ? 'all' : mk.id;
              store.contextMemoryMode = 'memory';
            }}
          >
            {mk.label}
          </button>
        {/each}
      </div>
      <div class="mt-1 flex flex-wrap gap-1">
        {#each logicalTiers as tier (tier.id)}
          <button
            type="button"
            class="rounded border px-1.5 py-0.5 text-[10px] {store.ctmMemoryTierFilter === tier.id
              ? 'border-sky-400 bg-sky-500/15 text-sky-200'
              : 'border-[#2b3c4b] bg-[#0e1720] text-slate-400'}"
            onclick={() => {
              store.ctmMemoryTierFilter = store.ctmMemoryTierFilter === tier.id ? 'all' : tier.id;
              store.contextMemoryMode = 'memory';
            }}
          >
            {tier.label}
          </button>
        {/each}
      </div>
    </div>
  </div>

  <!-- 2. Authoritative Source Owners (Source Owner Remains Canonical!) -->
  <div class="ais-panel-elevated space-y-1">
    <div class="flex items-center justify-between">
      <div>
        <strong class="text-slate-100">Source Owners</strong>
        <div class="text-[10px] text-slate-400">Authoritative owners (never duplicated)</div>
      </div>
      {#if store.ctmOwnerFilter !== 'all'}
        <button
          type="button"
          class="text-[11px] text-[#2dd4bf] hover:underline"
          onclick={() => (store.ctmOwnerFilter = 'all')}
        >
          All
        </button>
      {/if}
    </div>

    <div class="max-h-48 space-y-0.5 overflow-y-auto pr-0.5">
      {#each store.v24SourceOwners as owner (owner.id)}
        {@const refCount = owner.referenceCountByWorkspace[store.workspaceId] ?? 0}
        <button
          type="button"
          title={owner.canonicalResponsibility}
          class="flex w-full items-center justify-between rounded px-2 py-1 text-start transition-colors {store.ctmOwnerFilter ===
          owner.id
            ? 'bg-[#2dd4bf]/16 text-[#99f6e4]'
            : 'text-slate-300 hover:bg-[#1a2936]'}"
          onclick={() => {
            store.ctmOwnerFilter = store.ctmOwnerFilter === owner.id ? 'all' : owner.id;
          }}
        >
          <span class="truncate">{owner.label}</span>
          <span class="rounded bg-[#0e1720] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
            {refCount}
          </span>
        </button>
      {/each}
    </div>
  </div>

  <!-- 3. Library Signals (References — Imported Skills Map Facts, Not Live Runtime Telemetry!) -->
  <div class="ais-panel-elevated space-y-1.5">
    <div>
      <div class="flex items-center gap-1.5 font-semibold text-slate-100">
        <Icon name="radio" size={13} />
        <span>Library Signals (References)</span>
      </div>
      <div class="text-[10px] text-slate-400">Curated mapping signals (not live runtime facts)</div>
    </div>

    <div class="flex flex-wrap gap-1 text-[11px]">
      <span class="rounded border border-[#2dd4bf]/35 bg-[#2dd4bf]/10 px-2 py-0.5 text-[#99f6e4]">
        {store.skillsMapSummary.totalMappedSkills} mapped skills
      </span>
      <span class="rounded border border-sky-400/35 bg-sky-500/10 px-2 py-0.5 text-sky-200">
        Memory Orchestration: {store.memoryOrchestrationSkills.length} entries
      </span>
    </div>

    <div class="space-y-1.5 text-[11px]">
      {#each store.memoryOrchestrationSkills as sk (sk.id)}
        <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-1.5">
          <div class="font-semibold text-slate-100">{sk.id}</div>
          <div class="text-[10px] text-slate-400">
            prototype · structural quality {sk.quality} · {sk.scriptCount} scripts · {sk.findingCount}
            {sk.findingCount === 1 ? 'finding' : 'findings'}
          </div>
        </div>
      {/each}

      <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-1.5">
        <div class="font-semibold text-slate-200">creator-experimentation-learning-loop</div>
        <div class="text-[10px] text-slate-400">
          learning reference (owned by Analyze → Learning V19)
        </div>
      </div>

      <div class="rounded border border-[#2dd4bf]/30 bg-[#0e1720] p-1.5">
        <div class="font-semibold text-[#99f6e4]">generated-media-review</div>
        <div class="text-[10px] text-slate-400">
          active task skill (owned by AI System → Skills &amp; Tools V22)
        </div>
      </div>
    </div>
  </div>
</aside>
