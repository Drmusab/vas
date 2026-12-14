<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { MemoryConflictResolutionAction } from '$lib/ai-system/domain';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const conflictActions: readonly {
    id: MemoryConflictResolutionAction;
    label: string;
  }[] = [
    { id: 'establish-temporal-supersession', label: 'Temporal Supersession (v7 > v6)' },
    { id: 'clarify-scope', label: 'Clarify Scene Scope' },
    { id: 'preserve-both', label: 'Preserve Both w/ Context' },
    { id: 'quarantine', label: 'Quarantine Both' },
    { id: 'request-canonical-owner-decision', label: 'Escalate to Production Plan' },
  ];
</script>

{#if store.contextMemoryMode === 'memory'}
  <!-- 1. Bitemporal Governed Operational Memory Registry -->
  <section class="ais-panel space-y-3" aria-label="Bitemporal Governed Memory Registry">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="brain" size={16} />
          <span>Governed Operational Memory Registry (Bitemporal Intervals)</span>
        </div>
        <p class="ais-panel-subtitle">
          Operational observations require provenance, independent root tracking, and explicit human
          promotion. Never duplicates Analyze → Learning V19 or Research Vaults.
        </p>
      </div>
      <span class="ais-badge ais-badge-muted">
        {store.filteredV24Memories.length} of {store.scopedV24Memories.length} scoped records
      </span>
    </div>

    {#if store.filteredV24Memories.length === 0}
      <div class="ais-panel-elevated space-y-1.5 text-xs">
        <strong class="text-slate-100">
          No suitable reviewed operational memory is available for this scope/filter.
        </strong>
        <p class="text-slate-400">
          Context &amp; Memory never manufactures synthetic memories to avoid an empty result.
        </p>
        {#if store.ctmMemoryScopeFilter !== 'all' || store.ctmMemoryKindFilter !== 'all' || store.ctmMemoryTierFilter !== 'all' || store.ctmLocalSearch}
          <button
            type="button"
            class="ais-btn"
            onclick={() => {
              store.ctmMemoryScopeFilter = 'all';
              store.ctmMemoryKindFilter = 'all';
              store.ctmMemoryTierFilter = 'all';
              store.ctmLocalSearch = '';
            }}
          >
            Clear Memory Filters
          </button>
        {/if}
      </div>
    {:else}
      <div class="ais-table-wrap">
        <table class="ais-table">
          <thead>
            <tr>
              <th>Memory ID</th>
              <th>Title &amp; Summary</th>
              <th>Kind / Tier</th>
              <th>Scope</th>
              <th>Roots</th>
              <th>Valid Interval [from, until)</th>
              <th>Lifecycle</th>
            </tr>
          </thead>
          <tbody>
            {#each store.filteredV24Memories as mem (mem.id)}
              <tr
                class:is-selected={store.selectedV24Memory?.id === mem.id}
                class="cursor-pointer"
                onclick={() => (store.ctmSelectedMemoryId = mem.id)}
              >
                <td class="font-mono text-xs text-sky-300">{mem.memoryId}@r{mem.revision}</td>
                <td>
                  <div class="font-semibold text-slate-100">{mem.title}</div>
                  <div class="text-[11px] text-slate-400">
                    {mem.statementSummary ?? '[Payload purged locally via scoped removal]'}
                  </div>
                </td>
                <td>
                  <span class="ais-badge ais-badge-muted">{mem.kind}</span>
                  <span class="ml-1 font-mono text-[10px] text-slate-400">{mem.tier}</span>
                </td>
                <td class="font-mono text-[11px] text-slate-300">{mem.scope.kind}</td>
                <td class="font-mono text-[11px] text-slate-300">
                  {new Set(mem.originRootRefs).size} root(s)
                </td>
                <td class="font-mono text-[10px] text-slate-400">
                  [{mem.validFrom?.slice(0, 10) ?? 'unknown'}, {mem.validUntil?.slice(0, 10) ??
                    'open'})
                </td>
                <td>
                  <span
                    class="ais-badge {mem.lifecycleState === 'active'
                      ? 'ais-badge-verified'
                      : mem.lifecycleState === 'quarantined' || mem.lifecycleState === 'revoked'
                        ? 'ais-badge-blocked'
                        : 'ais-badge-approval'}"
                  >
                    {mem.lifecycleState}
                  </span>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </section>

  <!-- 2. Memory Promotion Gate, Anti-Poisoning Detector & Destination Router -->
  {#if store.selectedV24Memory && store.selectedV24MemoryPromotionEval}
    {@const mem = store.selectedV24Memory}
    {@const promo = store.selectedV24MemoryPromotionEval}
    <section
      class="ais-panel space-y-2.5 text-xs"
      aria-label="Memory Promotion Gate and Anti-Poisoning Inspector"
    >
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="shield" size={16} />
            <span>Memory Promotion Gate &amp; Destination Router · {mem.memoryId}</span>
          </div>
          <p class="ais-panel-subtitle">
            Detects circular provenance, collapses multi-agent citation echoes to their empirical
            roots, and routes non-operational lessons to canonical VAS owners.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <label class="text-[11px] text-slate-400" for="ctm-dest-hint">Classification:</label>
          <select
            id="ctm-dest-hint"
            class="ais-select"
            value={store.ctmCandidateDestinationHint}
            onchange={(e) =>
              (store.ctmCandidateDestinationHint = (e.currentTarget as HTMLSelectElement)
                .value as typeof store.ctmCandidateDestinationHint)}
          >
            <option value="operational">Operational Observation (Context &amp; Memory)</option>
            <option value="creative-lesson"
              >Generalizable Creative Lesson (Route -> Learning V19)</option
            >
            <option value="research-claim">External Factual Claim (Route -> Research Lab)</option>
            <option value="production-requirement"
              >Scene Constraint Change (Route -> Production Plan)</option
            >
            <option value="agent-instruction-change"
              >Agent Directive Update (Route -> Agents V21)</option
            >
            <option value="schedule-commitment">Milestone Deadline (Route -> Calendar)</option>
          </select>
        </div>
      </div>

      <div class="grid gap-2.5 md:grid-cols-2">
        <div class="ais-panel-elevated space-y-1.5">
          <div class="flex items-center justify-between">
            <strong class="text-slate-100">Destination &amp; Validity Verdict</strong>
            <span
              class="ais-badge {promo.eligibleToPromote
                ? 'ais-badge-verified'
                : 'ais-badge-approval'}"
            >
              Target: {promo.recommendedDestination}
            </span>
          </div>
          <p class="text-slate-300">{promo.reasons.join(' ')}</p>
          {#if store.selectedV24MemoryValidity}
            <div class="text-[11px] text-slate-400">
              Temporal check: {store.selectedV24MemoryValidity.reason}
            </div>
          {/if}

          <div class="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              class="ais-btn ais-btn-primary"
              disabled={!promo.eligibleToPromote || mem.lifecycleState === 'active'}
              onclick={() => store.transitionSelectedMemoryLifecycle('active')}
            >
              Promote to Active (Human Review)
            </button>
            <button
              type="button"
              class="ais-btn ais-btn-warn"
              onclick={() => store.transitionSelectedMemoryLifecycle('quarantined')}
            >
              Quarantine
            </button>
            <button
              type="button"
              class="ais-btn ais-btn-danger"
              onclick={() => store.transitionSelectedMemoryLifecycle('rejected')}
            >
              Reject Candidate
            </button>
            {#if promo.recommendedDestination === 'analyze-learning-v19'}
              <a href="/analyze/learning" class="ais-btn no-underline">
                Handoff Preview → Analyze Learning V19
              </a>
            {/if}
          </div>
        </div>

        <div class="ais-panel-elevated space-y-1.5">
          <strong class="text-slate-100">Anti-Poisoning &amp; Echo-Chamber Findings</strong>
          {#if promo.contaminationFindings.length === 0}
            <div class="text-emerald-300">
              Zero circular chains or cross-workspace leaks. {new Set(mem.originRootRefs).size} independent
              empirical root(s) verified.
            </div>
          {:else}
            {#each promo.contaminationFindings as cf (cf.code)}
              <div
                class="rounded border p-2 {cf.severity === 'blocking'
                  ? 'border-rose-500/40 bg-rose-950/25 text-rose-200'
                  : 'border-amber-500/40 bg-amber-950/25 text-amber-200'}"
              >
                <div class="font-mono text-[11px] font-semibold">
                  {cf.code} ({cf.severity} · {cf.independentRootCount} independent root)
                </div>
                <div class="mt-0.5 text-[11px]">{cf.explanation}</div>
              </div>
            {/each}
          {/if}
        </div>
      </div>
    </section>
  {/if}

  <!-- 3. Memory Conflict Explorer (Never Auto-Merged!) -->
  <section class="ais-panel space-y-2.5 text-xs" aria-label="Memory Conflict Explorer">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="warning" size={16} />
          <span>Memory Conflict &amp; Contradiction Explorer</span>
        </div>
        <p class="ais-panel-subtitle">
          Contradictory operational memories are never silently averaged or overwritten without an
          explicit human resolution decision.
        </p>
      </div>
      <span class="ais-badge ais-badge-blocked">Auto-merge: strictly prohibited</span>
    </div>

    {#if store.scopedV24Conflicts.length === 0}
      <div class="ais-panel-elevated text-slate-400">
        No memory conflicts recorded in {store.workspaceId}.
      </div>
    {:else}
      {#each store.scopedV24Conflicts as conf (conf.id)}
        <div class="ais-panel-elevated space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-slate-100">{conf.summary}</strong>
            <span
              class="ais-badge {conf.selectedResolution
                ? 'ais-badge-verified'
                : 'ais-badge-approval'}"
            >
              {conf.selectedResolution
                ? `Resolved: ${conf.selectedResolution}`
                : 'Awaiting human resolution'}
            </span>
          </div>
          <ul class="list-disc pl-5 text-[11px] text-slate-300">
            {#each conf.possibleInterpretations as interp (interp)}
              <li>{interp}</li>
            {/each}
          </ul>
          <div class="flex flex-wrap gap-1.5">
            {#each conflictActions as act (act.id)}
              <button
                type="button"
                class="ais-btn px-2 py-1 text-[11px]"
                class:ais-btn-primary={conf.selectedResolution === act.id}
                onclick={() => store.resolveV24MemoryConflict(conf.id, act.id)}
              >
                {act.label}
              </button>
            {/each}
          </div>
        </div>
      {/each}
    {/if}
  </section>
{:else}
  <!-- Lifecycle, Retention & Scoped Forgetting Mode (Section 24) -->
  <section class="ais-panel space-y-3 text-xs" aria-label="Memory Retention and Scoped Forgetting">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="trash" size={16} />
          <span>Memory Retention, Revocation &amp; Scoped Forgetting</span>
        </div>
        <p class="ais-panel-subtitle">
          Purges local memory payloads, quarantines dependent derived summaries, invalidates context
          caches, and honestly reports unverified external targets (never claims "Deleted
          Everywhere").
        </p>
      </div>

      <button
        type="button"
        class="ais-btn ais-btn-danger"
        onclick={() => store.requestScopedMemoryRemoval()}
      >
        <Icon name="trash" size={13} />
        <span>Execute Scoped Removal (MEM-FORGET-TARGET-01)</span>
      </button>
    </div>

    {#if store.v24RemovalRequests.length === 0}
      <div class="ais-panel-elevated text-slate-300">
        No scoped removal requests executed yet in this session. Click
        <strong>Execute Scoped Removal (MEM-FORGET-TARGET-01)</strong> to inspect derived-summary blast
        radius, cache invalidation, and Undo/Redo purge enforcement.
      </div>
    {:else}
      {#each store.v24RemovalRequests as rem (rem.id)}
        <div class="ais-panel-elevated space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-slate-100">
              {rem.id} · Target {rem.memoryRef}
            </strong>
            <div class="flex gap-1.5">
              <span class="ais-badge ais-badge-verified">{rem.status}</span>
              <span class="ais-badge ais-badge-approval">
                Deleted Everywhere Claim: FALSE (Scoped Only)
              </span>
            </div>
          </div>

          <div class="grid gap-2 md:grid-cols-3 text-[11px]">
            <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2">
              <div class="font-semibold text-slate-200">Quarantined Derived Summaries</div>
              <div class="mt-0.5 font-mono text-amber-300">
                {rem.derivedSummaryRefs.join(', ') || 'None'}
              </div>
            </div>
            <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2">
              <div class="font-semibold text-slate-200">Invalidated Context Caches</div>
              <div class="mt-0.5 font-mono text-sky-300">
                {rem.affectedCacheKeys.length} cache key(s) invalidated
              </div>
            </div>
            <div class="rounded border border-rose-500/35 bg-rose-950/20 p-2">
              <div class="font-semibold text-rose-200">Unverified External Targets</div>
              <div class="mt-0.5 text-rose-300">
                {rem.unresolvedTargetRefs.join(' · ')}
              </div>
            </div>
          </div>
        </div>
      {/each}
    {/if}

    {#if store.v24LifecycleDecisions.length > 0}
      <div class="ais-panel-elevated space-y-1.5">
        <strong class="text-slate-100">Simulated Lifecycle Decision Audit Trail</strong>
        {#each store.v24LifecycleDecisions as dec (dec.id)}
          <div
            class="flex flex-wrap items-center justify-between gap-2 border-b border-[#2b3c4b]/50 py-1 text-[11px]"
          >
            <span class="font-mono text-sky-300">{dec.memoryRevisionRef}</span>
            <span class="text-slate-200">{dec.fromState} → {dec.toState}</span>
            <span class="text-slate-400">{dec.reviewerRef ?? 'system'} · simulated</span>
          </div>
        {/each}
      </div>
    {/if}
  </section>
{/if}
