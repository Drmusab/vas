<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  let req = $derived(store.activeV24Request);
  let assembly = $derived(store.activeV24DraftAssembly);
  let includedBlocks = $derived(store.allActiveRequestV24Blocks.filter((b) => b.includedByUser));
  let pinnedBriefRev = $derived.by(() => {
    const briefBlk = store.allActiveRequestV24Blocks.find((b) =>
      b.sourceRefs.some((sr) => sr.entityId === 'BRIEF-P07-SC04'),
    );
    const sref = briefBlk?.sourceRefs[0];
    return sref?.revisionBinding.kind === 'pinned' ? sref.revisionBinding.revisionRef : 'v7';
  });

  const segmentColors = [
    'bg-[#14b8a6]/80 border-[#2dd4bf]',
    'bg-[#0284c7]/80 border-[#38bdf8]',
    'bg-[#6366f1]/80 border-[#818cf8]',
    'bg-[#0891b2]/80 border-[#22d3ee]',
    'bg-[#475569]/85 border-[#94a3b8]',
    'bg-[#7c3aed]/75 border-[#a78bfa]',
    'bg-[#059669]/80 border-[#34d399]',
    'bg-[#d97706]/75 border-[#fbbf24]',
  ];
</script>

{#if !req || !assembly}
  <section class="ais-panel space-y-2 text-xs" aria-label="Empty Scope Context Notice">
    <div class="ais-panel-title">
      <Icon name="layers" size={16} />
      <span>No Suitable Operational Context in Current Scope ({store.workspaceId})</span>
    </div>
    <p class="text-slate-300">
      {store.scopeMode === 'global-configuration'
        ? 'Global Configuration view hides workspace project briefs, run packets, and operational memories.'
        : 'Empty workspace sandbox contains zero operational context requests or memories. Context & Memory never manufactures synthetic records to hide an empty state.'}
    </p>
    <div class="flex flex-wrap gap-2">
      <button
        type="button"
        class="ais-btn ais-btn-primary"
        onclick={() => {
          store.setScopeMode('workspace-operational');
          store.switchWorkspace('ai-learning');
        }}
      >
        Open AI Learning · Project 07 (CTX-042)
      </button>
    </div>
  </section>
{:else}
  {#if store.contextMemoryMode === 'composer'}
    <!-- 1. Context Composer Panel -->
    <section class="ais-panel space-y-3" aria-label="Context Composer">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="layers" size={16} />
            <span>Context Composer</span>
          </div>
          <p class="ais-panel-subtitle">
            Assemble, scope, and optimize the revision-pinned context packet for a run (zero runtime
            ExecutionGrant issued here).
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          {#if assembly.readiness.requirements.some((r) => r.requirementRef === 'req-rights-evidence' && r.status === 'missing')}
            <button
              type="button"
              class="ais-btn ais-btn-warn"
              onclick={() => store.authorizeV24RightsEvidence()}
            >
              <Icon name="shield" size={13} />
              <span>Attach Rights Evidence (+360 tok)</span>
            </button>
          {/if}

          <button
            type="button"
            class="ais-btn ais-btn-primary"
            onclick={() => store.saveImmutableV24Snapshot()}
          >
            <Icon name="play" size={12} />
            <span>Build Preview</span>
          </button>
        </div>
      </div>

      <!-- Packet Identity & Destination Row -->
      <div
        class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#2b3c4b] bg-[#0e1720] px-2.5 py-2 text-xs"
      >
        <div class="flex flex-wrap items-center gap-2">
          <span class="rounded bg-[#2dd4bf]/15 px-2 py-0.5 font-mono font-bold text-[#99f6e4]">
            CTX-042
          </span>
          <span class="text-slate-400">|</span>
          <span class="font-mono text-slate-200">{req.runRef ?? 'Draft'}</span>
          <span class="text-slate-400">|</span>
          <span class="text-slate-200">{req.sceneId ?? 'Project Scope'}</span>
          <span class="ais-badge ais-badge-cap">Revision pinned: {pinnedBriefRev}</span>
          <span class="ais-badge ais-badge-muted">Demo / simulated</span>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <label class="text-[11px] text-slate-400" for="ctm-dest-select">Destination:</label>
          <select
            id="ctm-dest-select"
            aria-label="Select external transfer destination"
            class="ais-select"
            value={req.destinationRef}
            onchange={(e) =>
              store.setV24Destination(
                (e.currentTarget as HTMLSelectElement).value as typeof req.destinationRef,
              )}
          >
            <option value="approved-cloud-provider">approved-cloud-provider</option>
            <option value="local-runtime">local-runtime</option>
            <option value="unverified-external">unverified-external (blocked)</option>
          </select>
        </div>
      </div>

      <!-- Interactive Context Block Stack -->
      <div class="space-y-1.5" role="list" aria-label="Context packet block stack">
        {#each store.activeV24Blocks as blk (blk.id)}
          {@const isSelected = store.selectedV24Block?.id === blk.id}
          {@const sref = blk.sourceRefs[0]}
          <div
            role="listitem"
            class="flex flex-wrap items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs transition-colors {isSelected
              ? 'border-[#2dd4bf] bg-[#172836]'
              : blk.includedByUser
                ? 'border-[#2b3c4b] bg-[#101b25] hover:border-[#38bdf8]/60'
                : 'border-[#2b3c4b]/50 bg-[#0b131b] opacity-75'}"
          >
            <button
              type="button"
              class="min-w-0 flex-1 text-start"
              onclick={() => (store.ctmSelectedBlockId = blk.id)}
            >
              <div class="flex flex-wrap items-center gap-1.5">
                <strong class="text-slate-100">{blk.title}</strong>
                <span class="ais-badge ais-badge-muted">{blk.authority}</span>
                {#if sref}
                  <span class="font-mono text-[10px] text-slate-400">
                    {sref.ownerModuleRef} · {sref.entityId}@{sref.revisionBinding.kind === 'pinned'
                      ? sref.revisionBinding.revisionRef
                      : 'unversioned'}
                  </span>
                {/if}
                {#if blk.transferEligibility === 'local-only'}
                  <span class="ais-badge ais-badge-blocked">local-only</span>
                {/if}
              </div>
              <div class="mt-0.5 text-[11px] text-slate-400">{blk.summary}</div>
            </button>

            <div class="flex items-center gap-2">
              <span class="font-mono text-xs font-semibold text-slate-100">
                {blk.estimatedTokens.toLocaleString()}
                <span class="font-normal text-slate-400">tokens</span>
              </span>

              {#if blk.priority === 'protected'}
                <span
                  class="ais-badge ais-badge-verified"
                  title="Protected system/policy block cannot be removed or truncated"
                >
                  Protected
                </span>
              {:else}
                {#if sref?.revisionBinding.kind === 'pinned' && blk.kind === 'project-constraint'}
                  <span class="ais-badge ais-badge-cap">Pinned</span>
                {/if}
                <button
                  type="button"
                  class="ais-btn px-2 py-0.5 text-[11px]"
                  class:ais-btn-primary={blk.includedByUser}
                  aria-pressed={blk.includedByUser}
                  onclick={() => store.toggleV24ContextBlock(blk.id)}
                >
                  {blk.includedByUser ? 'Included' : 'Include'}
                </button>
              {/if}
            </div>
          </div>
        {/each}
      </div>

      <!-- 2. Context Token Map (Section 11 — Separate Input vs Output Reserve!) -->
      <div
        class="rounded-md border border-[#2b3c4b] bg-[#0e1720] p-3 space-y-2.5"
        aria-label="Context Token Map"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <Icon name="chart" size={14} />
              <span>Context Token Map</span>
            </div>
            <div class="text-[11px] text-slate-400">
              Input stack composition and token allocation (current context only · estimated tokens)
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2 text-center text-xs">
            <div class="rounded border border-[#2b3c4b] bg-[#13202c] px-2.5 py-1">
              <div class="text-[10px] text-slate-400">Input allocation</div>
              <strong class="font-mono text-slate-100">
                {(assembly.budget.selectedInputTokens ?? 0).toLocaleString()} / {assembly.budget.availableInputTokens?.toLocaleString() ??
                  'Unknown'}
              </strong>
            </div>
            <div class="rounded border border-[#2b3c4b] bg-[#13202c] px-2.5 py-1">
              <div class="text-[10px] text-slate-400">Utilization</div>
              <strong class="font-mono text-[#2dd4bf]">
                {assembly.budget.utilizationPct !== null
                  ? `${Math.round(assembly.budget.utilizationPct)}%`
                  : 'Unknown'}
              </strong>
            </div>
            <div class="rounded border border-[#2b3c4b] bg-[#13202c] px-2.5 py-1">
              <div class="text-[10px] text-slate-400">Remaining</div>
              <strong class="font-mono text-slate-100">
                {assembly.budget.remainingInputTokens !== null
                  ? assembly.budget.remainingInputTokens.toLocaleString()
                  : '—'}
              </strong>
            </div>
          </div>
        </div>

        <!-- Proportional Horizontal Bar -->
        {#if (assembly.budget.selectedInputTokens ?? 0) > 0}
          {@const denom = Math.max(
            assembly.budget.availableInputTokens ?? assembly.budget.selectedInputTokens ?? 1,
            assembly.budget.selectedInputTokens ?? 1,
          )}
          <div
            class="flex h-7 w-full overflow-hidden rounded-md border border-[#2b3c4b] bg-[#091017]"
          >
            {#each includedBlocks as blk, idx (blk.id)}
              {@const widthPct = Math.max(3, (blk.estimatedTokens / denom) * 100)}
              <button
                type="button"
                style="width: {widthPct}%"
                title="{blk.title}: {blk.estimatedTokens.toLocaleString()} est. tokens ({blk.priority})"
                class="flex items-center justify-center truncate border-r px-1 font-mono text-[10px] font-semibold text-white {segmentColors[
                  idx % segmentColors.length
                ]}"
                onclick={() => (store.ctmSelectedBlockId = blk.id)}
              >
                {blk.estimatedTokens.toLocaleString()}
              </button>
            {/each}
          </div>

          <div class="flex flex-wrap gap-2 text-[11px] text-slate-300">
            {#each includedBlocks as blk (blk.id)}
              <span class="rounded border border-[#2b3c4b] bg-[#121d28] px-1.5 py-0.5">
                {blk.title} ({blk.estimatedTokens.toLocaleString()})
              </span>
            {/each}
          </div>
        {/if}

        <!-- Separate Output Reserve Callout -->
        <div
          class="flex flex-wrap items-center justify-between gap-2 rounded border border-sky-400/30 bg-sky-950/20 px-2.5 py-1.5 text-[11px] text-sky-100"
        >
          <span>
            <strong>Output reserve</strong> (<em>not part of current input</em>):
            <strong>{assembly.budget.outputReserveTokens.toLocaleString()} tokens</strong>
            (reserved for model response, analysis, and structured output)
          </span>
          <span class="font-mono text-[10px] text-sky-300">
            Budget outcome: {assembly.budget.outcome}
          </span>
        </div>
      </div>
    </section>
  {/if}

  <!-- 3. Retrieval Decision Ledger (Full in 'retrieval' mode, summary preview in 'composer' mode) -->
  <section class="ais-panel space-y-2.5" aria-label="Retrieval Decision Ledger">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="search" size={16} />
          <span>Retrieval Decision Ledger (Eligibility-First Pipeline)</span>
        </div>
        <p class="ais-panel-subtitle">
          Scope, workspace isolation, resource permissions, and revision bindings run BEFORE
          relevance ranking. Blocked foreign candidates are strictly redacted.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <input
          type="search"
          aria-label="Search retrieval candidates and memory records"
          class="ais-input w-52"
          placeholder="Filter candidates / reasons..."
          value={store.ctmLocalSearch}
          oninput={(e) => (store.ctmLocalSearch = (e.currentTarget as HTMLInputElement).value)}
        />
        {#if store.ctmLocalSearch}
          <button
            type="button"
            class="ais-btn px-2 py-1 text-[11px]"
            onclick={() => (store.ctmLocalSearch = '')}
          >
            Clear
          </button>
        {/if}
      </div>
    </div>

    {#if store.activeV24RetrievalLedger.length === 0}
      <div class="ais-panel-elevated text-xs text-slate-300">
        No retrieval candidates match filter "{store.ctmLocalSearch}". Zero synthetic matches were
        manufactured.
      </div>
    {:else}
      <div class="ais-table-wrap">
        <table class="ais-table">
          <thead>
            <tr>
              <th>Source / Candidate</th>
              <th>Owner</th>
              <th>Method</th>
              <th>Decision</th>
              <th>Reason Code</th>
              <th>Score</th>
              <th>Safe Policy Explanation</th>
            </tr>
          </thead>
          <tbody>
            {#each store.contextMemoryMode === 'retrieval' ? store.activeV24RetrievalLedger : store.activeV24RetrievalLedger.slice(0, 5) as row (row.id)}
              <tr>
                <td class="font-medium text-slate-100">
                  {row.displayTitle}
                  {#if row.disclosure === 'redacted'}
                    <span class="ml-1 ais-badge ais-badge-blocked">redacted</span>
                  {/if}
                </td>
                <td class="text-slate-300">{row.ownerLabel}</td>
                <td class="font-mono text-[11px] text-slate-400">{row.retrievalMethod}</td>
                <td>
                  <span
                    class="ais-badge {row.outcome === 'included'
                      ? 'ais-badge-verified'
                      : row.outcome === 'blocked'
                        ? 'ais-badge-blocked'
                        : 'ais-badge-approval'}"
                  >
                    {row.outcome}
                  </span>
                </td>
                <td class="font-mono text-[11px] text-sky-300">{row.reasonCodes.join(', ')}</td>
                <td class="font-mono text-[11px] text-slate-300">
                  {row.relevanceScore !== null ? row.relevanceScore.toFixed(2) : '— (unranked)'}
                </td>
                <td class="text-xs text-slate-300">{row.explanation}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </section>
{/if}
