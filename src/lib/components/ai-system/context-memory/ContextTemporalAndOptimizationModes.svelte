<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { CompactionMethod } from '$lib/ai-system/domain';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const briefRevs = [
    { id: 'v5', label: 'v5', sub: 'Historical' },
    { id: 'v6', label: 'v6', sub: 'Superseded' },
    { id: 'v7', label: 'v7', sub: 'Pinned (RUN-041)' },
    { id: 'v8', label: 'v8', sub: 'Available' },
    { id: 'v99-missing', label: 'v99', sub: 'Missing Test' },
  ] as const;

  const compactionMethods: readonly { id: CompactionMethod; label: string }[] = [
    { id: 'exact-deduplication', label: '1. Exact Deduplication (Lossless)' },
    { id: 'optional-block-exclusion', label: '2. Optional Block Exclusion' },
    { id: 'selective-source-excerpts', label: '3. Selective Source Excerpts' },
    { id: 'reference-substitution', label: '4. Reference Substitution Pointer' },
    { id: 'structured-summary-fixture', label: '5. Structured Summary Fixture' },
    {
      id: 'unsafe-remove-required-evidence',
      label: '6. Unsafe Remove Required Evidence (Blocked Test)',
    },
  ];
</script>

{#if store.contextMemoryMode === 'temporal'}
  <!-- 1. Temporal Context / Context Time Machine -->
  <section class="ais-panel space-y-3 text-xs" aria-label="Temporal Context Time Machine">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="clock" size={16} />
          <span>Temporal Context (Context Time Machine · Read-Only Historical Inspection)</span>
        </div>
        <p class="ais-panel-subtitle">
          Historical inspection (v5, v6) lets you inspect past context without mutating historical
          RUN-041. Rebuilding on Brief v8 creates a separate candidate snapshot preview.
        </p>
      </div>

      <button
        type="button"
        class="ais-btn ais-btn-primary"
        onclick={() => store.rebuildV24PreviewWithBriefV8()}
      >
        <Icon name="refresh" size={13} />
        <span>Rebuild Draft Preview on Brief v8</span>
      </button>
    </div>

    <!-- v5 -> v6 -> v7 -> v8 -> v99 Revision Rail -->
    <div class="flex flex-wrap items-center gap-2">
      {#each briefRevs as item, idx (item.id)}
        <button
          type="button"
          class="rounded-md border px-3 py-2 text-center transition-colors {store.ctmTimeMachineRevision ===
          item.id
            ? 'border-[#2dd4bf] bg-[#2dd4bf]/18 text-[#99f6e4]'
            : 'border-[#2b3c4b] bg-[#0e1720] text-slate-300 hover:border-sky-400/50'}"
          onclick={() => (store.ctmTimeMachineRevision = item.id)}
        >
          <div class="font-mono text-sm font-bold">{item.label}</div>
          <div class="text-[10px] text-slate-400">{item.sub}</div>
        </button>
        {#if idx < briefRevs.length - 1}
          <span class="text-slate-500">→</span>
        {/if}
      {/each}
    </div>

    {#if store.activeV24TimeMachineResolution}
      {@const tm = store.activeV24TimeMachineResolution}
      <div class="ais-panel-elevated space-y-1.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="text-slate-100">
            Canonical Source Resolution: BRIEF-P07-SC04@{store.ctmTimeMachineRevision}
          </strong>
          <span
            class="ais-badge {tm.status === 'resolved'
              ? 'ais-badge-verified'
              : tm.status === 'stale'
                ? 'ais-badge-approval'
                : 'ais-badge-blocked'}"
          >
            {tm.status}
          </span>
        </div>
        <p class="text-slate-300">{tm.explanation}</p>
        {#if tm.excerptText}
          <div
            class="rounded border border-[#2b3c4b] bg-[#091017] p-2 font-mono text-[11px] text-slate-200"
          >
            {tm.excerptText}
          </div>
        {/if}
      </div>
    {/if}

    <!-- Bitemporal As-Of Resolution (validAt + knownAt) -->
    <div class="ais-panel-elevated space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <strong class="text-slate-100">
          Bitemporal As-Of Resolver (Excludes Future Information Recorded After knownAt)
        </strong>
        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="ais-btn px-2 py-0.5 text-[11px]"
            onclick={() => {
              store.ctmAsOfValidAt = '2026-12-06T12:00:00Z';
              store.ctmAsOfKnownAt = '2026-12-06T12:00:00Z';
            }}
          >
            As-Of 2026-12-06 (Excludes Brief v8)
          </button>
          <button
            type="button"
            class="ais-btn px-2 py-0.5 text-[11px]"
            onclick={() => {
              store.ctmAsOfValidAt = '2026-11-28T12:00:00Z';
              store.ctmAsOfKnownAt = '2026-11-28T12:00:00Z';
            }}
          >
            As-Of 2026-11-28 (Resolves Brief v6)
          </button>
          <button
            type="button"
            class="ais-btn px-2 py-0.5 text-[11px]"
            onclick={() => {
              store.ctmAsOfValidAt = '2026-12-12T10:00:00Z';
              store.ctmAsOfKnownAt = '2026-12-12T10:00:00Z';
            }}
          >
            As-Of 2026-12-12 (Includes Brief v8)
          </button>
        </div>
      </div>

      {#if store.activeV24AsOfBriefResolution}
        <div class="text-[11px] text-sky-200">
          {store.activeV24AsOfBriefResolution.explanation}
        </div>
      {/if}
    </div>
  </section>

  <!-- 2. 18-Dimension Context Snapshot Diff -->
  {#if store.activeV24SnapshotDiff}
    {@const diff = store.activeV24SnapshotDiff}
    <section class="ais-panel space-y-2.5 text-xs" aria-label="18-Dimension Context Snapshot Diff">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="scan" size={16} />
            <span>18-Dimension Context Snapshot Diff</span>
          </div>
          <p class="ais-panel-subtitle">
            Detects source revision changes, scope expansion, external transfer changes, and
            same-token-count block substitutions.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Baseline context snapshot"
            class="ais-select"
            value={store.ctmDiffLeftSnapshotId}
            onchange={(e) =>
              (store.ctmDiffLeftSnapshotId = (e.currentTarget as HTMLSelectElement).value)}
          >
            {#each store.activeV24Snapshots as snap (snap.id)}
              <option value={snap.id}
                >{snap.id} ({snap.totalSelectedTokens.toLocaleString()} tok)</option
              >
            {/each}
          </select>
          <span class="text-slate-400">vs.</span>
          <select
            aria-label="Candidate context snapshot"
            class="ais-select"
            value={store.ctmDiffRightSnapshotId}
            onchange={(e) =>
              (store.ctmDiffRightSnapshotId = (e.currentTarget as HTMLSelectElement).value)}
          >
            {#each store.activeV24Snapshots as snap (snap.id)}
              <option value={snap.id}
                >{snap.id} ({snap.totalSelectedTokens.toLocaleString()} tok)</option
              >
            {/each}
          </select>
        </div>
      </div>

      <div class="flex flex-wrap gap-2 text-[11px]">
        <span class="ais-badge ais-badge-verified">+{diff.addedTokens.toLocaleString()} added</span>
        <span class="ais-badge ais-badge-blocked"
          >-{diff.removedTokens.toLocaleString()} removed</span
        >
        <span class="ais-badge ais-badge-cap">
          Net: {diff.netTokenDelta >= 0 ? '+' : ''}{diff.netTokenDelta.toLocaleString()} tokens
        </span>
        {#if diff.requiresFreshAccessAssessment}
          <span class="ais-badge ais-badge-approval">Requires Fresh Access Assessment</span>
        {/if}
        {#if diff.requiresTransferEligibilityAssessment}
          <span class="ais-badge ais-badge-blocked">Requires Transfer Eligibility Check</span>
        {/if}
      </div>

      <div class="ais-table-wrap">
        <table class="ais-table">
          <thead>
            <tr>
              <th>Dimension</th>
              <th>Classification</th>
              <th>Baseline ({diff.leftSnapshotId})</th>
              <th>Candidate ({diff.rightSnapshotId})</th>
              <th>Impact Note</th>
            </tr>
          </thead>
          <tbody>
            {#each diff.entries as entry (entry.dimension)}
              <tr>
                <td class="font-semibold text-slate-100">{entry.dimension}</td>
                <td>
                  <span
                    class="ais-badge {entry.classification === 'unchanged'
                      ? 'ais-badge-muted'
                      : entry.classification === 'potentially-breaking' ||
                          entry.classification === 'scope-expanded'
                        ? 'ais-badge-blocked'
                        : 'ais-badge-approval'}"
                  >
                    {entry.classification}
                  </span>
                </td>
                <td class="font-mono text-[11px] text-slate-300">{entry.leftSummary}</td>
                <td class="font-mono text-[11px] text-[#99f6e4]">{entry.rightSummary}</td>
                <td class="text-slate-300">{entry.impactNote}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
  {/if}
{:else}
  <!-- Optimization: Model-Aware Budget Profiles & Compaction Fidelity Inspector (Sections 11 & 20) -->
  <section
    class="ais-panel space-y-3 text-xs"
    aria-label="Context Compaction and Budget Optimization"
  >
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="filter" size={16} />
          <span>Model-Aware Budget Allocator &amp; Compaction Fidelity Inspector</span>
        </div>
        <p class="ais-panel-subtitle">
          Never silently truncates protected instructions or mandatory evidence. Token reduction
          never proves downstream quality without Evolution Lab verification.
        </p>
      </div>
    </div>

    <div class="grid gap-2.5 md:grid-cols-2">
      <div class="ais-panel-elevated space-y-2">
        <label class="block font-semibold text-slate-100" for="ctm-budget-profile">
          Target Model Budget Profile
        </label>
        <select
          id="ctm-budget-profile"
          class="ais-select w-full"
          value={store.ctmSelectedBudgetProfileId}
          onchange={(e) => store.setV24BudgetProfile((e.currentTarget as HTMLSelectElement).value)}
        >
          {#each store.v24BudgetProfiles as bp (bp.id)}
            <option value={bp.id}>{bp.label}</option>
          {/each}
        </select>

        {#if store.activeV24DraftAssembly}
          {@const bgt = store.activeV24DraftAssembly.budget}
          <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2 space-y-1">
            <div class="flex items-center justify-between">
              <span class="text-slate-400">Budget Outcome:</span>
              <span
                class="ais-badge {bgt.outcome === 'fits'
                  ? 'ais-badge-verified'
                  : 'ais-badge-blocked'}"
              >
                {bgt.outcome}
              </span>
            </div>
            {#each bgt.findings as f (f)}
              <p class="text-[11px] text-slate-300">{f}</p>
            {/each}
            {#if bgt.remediationProposals.length > 0}
              <ul class="list-disc pl-4 text-[11px] text-amber-200">
                {#each bgt.remediationProposals as rp (rp)}
                  <li>{rp}</li>
                {/each}
              </ul>
            {/if}
          </div>
        {/if}
      </div>

      <div class="ais-panel-elevated space-y-2">
        <label class="block font-semibold text-slate-100" for="ctm-compaction-method">
          Compaction Strategy Preview
        </label>
        <select
          id="ctm-compaction-method"
          class="ais-select w-full"
          value={store.ctmCompactionMethod}
          onchange={(e) =>
            (store.ctmCompactionMethod = (e.currentTarget as HTMLSelectElement)
              .value as CompactionMethod)}
        >
          {#each compactionMethods as cm (cm.id)}
            <option value={cm.id}>{cm.label}</option>
          {/each}
        </select>

        {#if store.activeV24CompactionPreview}
          {@const cmp = store.activeV24CompactionPreview}
          <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2 space-y-1">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <span class="font-mono text-slate-100">
                {cmp.beforeTokens.toLocaleString()} → {cmp.afterTokens.toLocaleString()} tok ({cmp.reductionPct !==
                null
                  ? `-${cmp.reductionPct}%`
                  : '0%'})
              </span>
              <span class="ais-badge {cmp.valid ? 'ais-badge-verified' : 'ais-badge-blocked'}">
                {cmp.valid ? 'Structurally Valid' : 'BLOCKED'}
              </span>
            </div>
            <div class="text-[11px] text-slate-300">
              Protected blocks intact: <strong>{cmp.protectedBlocksIntact}</strong> · References
              resolvable: <strong>{cmp.requiredReferencesResolvable}</strong>
            </div>
            <div class="text-[11px] text-amber-200">
              Semantic fidelity: <strong>{cmp.semanticFidelity}</strong>
            </div>
            {#each cmp.findings as cf (cf)}
              <p class="text-[11px] text-slate-300">{cf}</p>
            {/each}
          </div>
        {/if}
      </div>
    </div>
  </section>
{/if}
