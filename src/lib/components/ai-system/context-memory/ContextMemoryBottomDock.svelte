<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const dockTabs = [
    { id: 'vertical-slice', label: 'Section 30 Vertical Slice (27 Steps)' },
    { id: 'retrieval-ledger', label: 'Retrieval Decision Ledger' },
    { id: 'time-machine', label: 'Temporal Context (v5 → v8)' },
    { id: 'context-diff', label: 'Context Diff & Compaction' },
    { id: 'digital-twin', label: 'V20 Firewall & Digital Twin (SC-04 r7)' },
  ] as const;

  let twin = $derived(store.digitalTwinScenarios[0] ?? null);
</script>

<section class="ais-panel space-y-2.5 text-xs" aria-label="Context and Memory V24 Bottom Dock">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex flex-wrap items-center gap-1.5">
      {#each dockTabs as tab (tab.id)}
        <button
          type="button"
          class="ais-btn px-2.5 py-1 text-[11px]"
          class:ais-btn-primary={store.ctmBottomDockTab === tab.id && store.ctmBottomDockOpen}
          aria-pressed={store.ctmBottomDockTab === tab.id && store.ctmBottomDockOpen}
          onclick={() => {
            store.ctmBottomDockTab = tab.id;
            store.ctmBottomDockOpen = true;
          }}
        >
          {tab.label}
        </button>
      {/each}
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <!-- Preserves V20 Governance Anchor Badges for Cross-Module Smoke Verification -->
      <span class="text-[11px] text-slate-400">
        Guards: SC-04 r7 · stale-revision · Cross-Workspace Exfiltration Attempt (Fixture I) ·
        12,000 cap
      </span>
      <button
        type="button"
        class="ais-btn px-2 py-1 text-[11px]"
        onclick={() => (store.ctmBottomDockOpen = !store.ctmBottomDockOpen)}
      >
        {store.ctmBottomDockOpen ? 'Collapse Dock' : 'Expand Dock'}
      </button>
    </div>
  </div>

  {#if store.ctmBottomDockOpen}
    {#if store.ctmBottomDockTab === 'vertical-slice'}
      <div class="grid gap-2.5 lg:grid-cols-3">
        <div class="ais-panel-elevated space-y-2">
          <div class="flex items-center justify-between">
            <strong class="text-slate-100">
              Section 30 E2E Slice · Step {store.ctmV24SliceStep} / 27
            </strong>
            <span class="ais-badge ais-badge-cap">Deterministic</span>
          </div>
          <p class="text-[11px] text-slate-300">
            Walks end-to-end through CTX-042 assembly, redacted foreign retrieval, 92%
            missing-rights hard gate block, LIB-RIGHTS-AST042@r2 authorization, Brief v8
            non-destructive rebuild, 18-dimension diff, memory conflict resolution, scoped
            forgetting, and checkpoint recovery.
          </p>
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              class="ais-btn ais-btn-primary"
              disabled={store.ctmV24SliceStep >= 27}
              onclick={() => store.advanceContextMemoryV24Slice()}
            >
              <Icon name="play" size={12} />
              <span>
                {store.ctmV24SliceStep >= 27
                  ? 'All 27 Steps Completed'
                  : `Advance to Step ${store.ctmV24SliceStep + 1}`}
              </span>
            </button>
            <button
              type="button"
              class="ais-btn"
              onclick={() => store.resetContextMemoryV24Slice()}
            >
              Reset Slice
            </button>
          </div>
        </div>

        <div
          class="ais-panel-elevated lg:col-span-2 max-h-40 space-y-1 overflow-y-auto font-mono text-[11px]"
        >
          {#each [...store.ctmV24SliceLog].reverse() as entry (entry)}
            <div class="border-b border-[#2b3c4b]/40 pb-1 text-slate-200">{entry}</div>
          {/each}
        </div>
      </div>
    {:else if store.ctmBottomDockTab === 'retrieval-ledger'}
      <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {#each store.activeV24RetrievalLedger.slice(0, 5) as row (row.id)}
          <div class="ais-panel-elevated space-y-1">
            <div class="flex items-center justify-between gap-1">
              <strong class="truncate text-slate-100">{row.displayTitle}</strong>
              <span
                class="ais-badge {row.outcome === 'included'
                  ? 'ais-badge-verified'
                  : row.outcome === 'blocked'
                    ? 'ais-badge-blocked'
                    : 'ais-badge-approval'}"
              >
                {row.outcome}
              </span>
            </div>
            <div class="font-mono text-[10px] text-sky-300">{row.reasonCodes.join(', ')}</div>
            <div class="text-[10px] text-slate-400">{row.explanation}</div>
          </div>
        {/each}
      </div>
    {:else if store.ctmBottomDockTab === 'time-machine'}
      <div class="ais-panel-elevated flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          {#each [{ id: 'v5', sub: 'Historical' }, { id: 'v6', sub: 'Superseded' }, { id: 'v7', sub: 'Pinned (RUN-041)' }, { id: 'v8', sub: 'Available' }] as const as rev, idx (rev.id)}
            <button
              type="button"
              class="rounded border px-3 py-1.5 {store.ctmTimeMachineRevision === rev.id
                ? 'border-[#2dd4bf] bg-[#2dd4bf]/18 text-[#99f6e4]'
                : 'border-[#2b3c4b] bg-[#0e1720] text-slate-300'}"
              onclick={() => {
                store.ctmTimeMachineRevision = rev.id;
                store.contextMemoryMode = 'temporal';
              }}
            >
              <span class="font-mono font-bold">{rev.id}</span>
              <span class="ml-1 text-[10px] text-slate-400">{rev.sub}</span>
            </button>
            {#if idx < 3}
              <span class="text-slate-500">→</span>
            {/if}
          {/each}
        </div>
        <p class="max-w-xl text-[11px] text-slate-300">
          Historical inspection (v5, v6) lets you review past context read-only. Rebuilding on Brief
          v8 creates a new candidate snapshot preview while RUN-041 stays pinned to v7.
        </p>
      </div>
    {:else if store.ctmBottomDockTab === 'context-diff'}
      {#if store.activeV24SnapshotDiff}
        {@const diff = store.activeV24SnapshotDiff}
        <div class="grid gap-2 md:grid-cols-4">
          <div class="ais-panel-elevated">
            <div class="text-slate-400">Added Tokens</div>
            <strong class="font-mono text-sm text-emerald-300">
              +{diff.addedTokens.toLocaleString()} tokens
            </strong>
          </div>
          <div class="ais-panel-elevated">
            <div class="text-slate-400">Removed Tokens</div>
            <strong class="font-mono text-sm text-rose-300">
              -{diff.removedTokens.toLocaleString()} tokens
            </strong>
          </div>
          <div class="ais-panel-elevated">
            <div class="text-slate-400">
              Net Change ({diff.leftSnapshotId} → {diff.rightSnapshotId})
            </div>
            <strong class="font-mono text-sm text-[#2dd4bf]">
              {diff.netTokenDelta >= 0 ? '+' : ''}{diff.netTokenDelta.toLocaleString()} tokens
            </strong>
          </div>
          <div class="ais-panel-elevated flex items-center justify-between">
            <div>
              <div class="text-slate-400">18-Dimension Diff</div>
              <strong class="text-slate-100">
                {diff.entries.filter((e) => e.changed).length} / {diff.entries.length} changed
              </strong>
            </div>
            <button
              type="button"
              class="ais-btn ais-btn-primary"
              onclick={() => (store.contextMemoryMode = 'temporal')}
            >
              Open Full Diff
            </button>
          </div>
        </div>
      {/if}
    {:else if store.ctmBottomDockTab === 'digital-twin'}
      <div class="grid gap-2.5 lg:grid-cols-2">
        <div class="ais-panel-elevated space-y-1">
          <strong class="text-slate-100">
            V20 Context Firewall Evaluations ({store.assembledContextPacket.id})
          </strong>
          {#each store.assembledContextPacket.firewallEvaluations as ev, idx (`${ev.itemId}-${idx}`)}
            <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span class="font-mono text-sky-300">{ev.itemId} ({ev.sourceModule})</span>
              <span class="ais-badge ais-badge-muted">{ev.decision}</span>
            </div>
          {/each}
        </div>

        {#if twin}
          <div class="ais-panel-elevated space-y-1">
            <strong class="text-slate-100">
              P2 Creative Context Digital Twin · {twin.title}
            </strong>
            <div class="text-[11px] text-slate-400">
              Canonical project mutation: {twin.canonicalProjectMutation} · {twin.executionStatus}
            </div>
            <div class="grid gap-1.5 sm:grid-cols-3 pt-1 text-[11px]">
              {#each twin.beforeAfterComparisons as cmp (cmp.field)}
                <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-1.5">
                  <div class="font-semibold text-slate-200">{cmp.field}</div>
                  <div class="text-slate-400">Before: {cmp.beforeValue}</div>
                  <div class="text-[#2dd4bf]">After: {cmp.proposedAfterValue}</div>
                </div>
              {/each}
            </div>
          </div>
        {/if}
      </div>
    {/if}
  {/if}
</section>
