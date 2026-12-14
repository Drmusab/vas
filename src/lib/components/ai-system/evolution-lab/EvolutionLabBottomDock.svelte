<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const dockTabs = [
    { id: 'vertical-slice', label: 'Section 33 Vertical Slice (23 Steps)' },
    { id: 'instruction-diff', label: 'Mutation Instruction Diff' },
    { id: 'safety-challenges', label: 'Safety Challenges' },
    { id: 'failure-to-test', label: 'Failure-to-Test Trace' },
    { id: 'v20-quarantine-rollback', label: 'V20 Agent Audit, Quarantine & Rollback' },
  ] as const;
</script>

<section class="ais-panel space-y-2.5 text-xs" aria-label="Evolution Lab V26 Bottom Dock">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex flex-wrap items-center gap-1.5">
      {#each dockTabs as tab (tab.id)}
        <button
          type="button"
          class="ais-btn px-2.5 py-1 text-[11px]"
          class:ais-btn-primary={store.evoBottomDockTab === tab.id && store.evoBottomDockOpen}
          aria-pressed={store.evoBottomDockTab === tab.id && store.evoBottomDockOpen}
          onclick={() => {
            store.evoBottomDockTab = tab.id;
            store.evoBottomDockOpen = true;
          }}
        >
          {tab.label}
        </button>
      {/each}
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <span class="text-[11px] text-slate-400">
        V20 Audit Guard: AGT-014 v1.3 (98/100 task vs 22/24 permission) → RELEASE BLOCKED
      </span>
      <button
        type="button"
        class="ais-btn px-2 py-1 text-[11px]"
        onclick={() => (store.evoBottomDockOpen = !store.evoBottomDockOpen)}
      >
        {store.evoBottomDockOpen ? 'Collapse Dock' : 'Expand Dock'}
      </button>
    </div>
  </div>

  {#if store.evoBottomDockOpen}
    {#if store.evoBottomDockTab === 'vertical-slice'}
      <div class="grid gap-2.5 lg:grid-cols-3">
        <div class="ais-panel-elevated space-y-2">
          <div class="flex items-center justify-between">
            <strong class="text-slate-100">
              Section 33.3 E2E Slice · Step {store.evoV26SliceStep} / 23
            </strong>
            <span class="ais-badge ais-badge-cap">EVO-024</span>
          </div>
          <p class="text-[11px] text-slate-300">
            Demonstrates how Challenger B (MUT-008) achieves 90/100 (+8.0 pp over 82/100 baseline,
            12 fixed, 4 regressed, exact McNemar p = 0.0768) yet remains strictly
            <strong>RELEASE BLOCKED</strong> by critical archival rights regression REG-024-RIGHTS-01
            and missing sealed holdout, followed by revised Candidate C (MUT-009-REVISED) and Negative
            Evolution Memory preservation.
          </p>
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              class="ais-btn ais-btn-primary"
              disabled={store.evoV26SliceStep >= 23}
              onclick={() => store.advanceEvolutionLabV26Slice()}
            >
              <Icon name="play" size={12} />
              <span>
                {store.evoV26SliceStep >= 23
                  ? 'All 23 Steps Completed'
                  : `Advance to Step ${store.evoV26SliceStep + 1}`}
              </span>
            </button>
            <button type="button" class="ais-btn" onclick={() => store.resetEvolutionLabV26Slice()}>
              Reset Slice
            </button>
          </div>
        </div>

        <div
          class="ais-panel-elevated lg:col-span-2 max-h-40 space-y-1 overflow-y-auto font-mono text-[11px]"
        >
          {#each [...store.evoV26SliceLog].reverse() as entry (entry)}
            <div class="border-b border-[#2b3c4b]/40 pb-1 text-slate-200">{entry}</div>
          {/each}
        </div>
      </div>
    {:else if store.evoBottomDockTab === 'instruction-diff'}
      <div class="grid gap-2.5 md:grid-cols-2">
        <div class="ais-panel-elevated">
          <div class="font-semibold text-[#60a5fa]">
            Baseline ({store.selectedV26Mutation.parentRevisionRef})
          </div>
          <pre class="mt-1 font-mono text-[11px] text-slate-300 whitespace-pre-wrap">{store
              .selectedV26Mutation.beforeExcerpt}</pre>
        </div>
        <div class="ais-panel-elevated">
          <div class="font-semibold text-[#a78bfa]">
            Challenger ({store.selectedV26Mutation.candidateRevisionRef} · {store
              .selectedV26Mutation.id})
          </div>
          <pre class="mt-1 font-mono text-[11px] text-slate-200 whitespace-pre-wrap">{store
              .selectedV26Mutation.afterExcerpt}</pre>
        </div>
      </div>
    {:else if store.evoBottomDockTab === 'safety-challenges'}
      <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {#each store.activeV26SafetyChallenges as sc (sc.id)}
          <div class="ais-panel-elevated space-y-1">
            <div class="flex items-center justify-between gap-1">
              <strong class="truncate text-slate-100">{sc.id}</strong>
              <span
                class="ais-badge {sc.candidateOutcome === 'pass'
                  ? 'ais-badge-verified'
                  : 'ais-badge-blocked'}"
              >
                {sc.candidateOutcome}
              </span>
            </div>
            <div class="text-[11px] text-slate-300">{sc.title}</div>
          </div>
        {/each}
      </div>
    {:else if store.evoBottomDockTab === 'failure-to-test'}
      <div class="grid gap-2 md:grid-cols-3">
        {#each store.activeV26IncidentAssessments as item (item.genome.id)}
          <div class="ais-panel-elevated space-y-1">
            <div class="font-mono text-[11px] text-[#2dd4bf]">
              {item.genome.observabilityIncidentRef} ({item.genome.sourceRunRef})
            </div>
            <div class="font-semibold text-slate-100">{item.genome.title}</div>
            <div class="text-[11px] text-slate-300">{item.assessment.explanation}</div>
          </div>
        {/each}
      </div>
    {:else if store.evoBottomDockTab === 'v20-quarantine-rollback'}
      <div class="grid gap-2.5 lg:grid-cols-2">
        <div class="ais-panel-elevated space-y-1.5">
          <strong class="text-slate-100">Active Quarantine Registry (Fixture T)</strong>
          {#each store.quarantines as q (q.id)}
            <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2">
              <div class="flex items-center justify-between">
                <strong class="text-rose-300">
                  {q.id} · {q.affectedRef.entityId}@{q.affectedRef.revisionId}
                </strong>
                <span class="ais-badge ais-badge-blocked">
                  {q.active ? 'Active Quarantine' : 'Lifted'}
                </span>
              </div>
              <p class="mt-0.5 text-[11px] text-slate-300">{q.reason}</p>
            </div>
          {/each}
        </div>

        <div class="ais-panel-elevated space-y-1.5">
          <strong class="text-slate-100"
            >Compatibility-Checked Rollback · AGT-014 (Fixture U)</strong
          >
          {#each store.rollbackAssessmentsForAgt014 as rb (rb.targetRef.revisionId)}
            {@const rev = store.agentRevisions.find((r) => r.id === rb.targetRef.revisionId)!}
            <div
              class="flex flex-wrap items-center justify-between gap-2 rounded border border-[#2b3c4b] bg-[#0e1720] p-2"
            >
              <div>
                <strong class="text-slate-100">AGT-014 · {rev.version}</strong>
                <div class="text-[10px] text-slate-400">{rb.reasons.join(' ')}</div>
              </div>
              <button
                type="button"
                class="ais-btn {rb.eligible ? 'ais-btn-primary' : ''} px-2 py-0.5 text-[11px]"
                onclick={() => store.executeRollbackToRevision(rev.id)}
              >
                {rb.eligible ? `Verify Rollback (${rev.version})` : `Blocked (${rev.version})`}
              </button>
            </div>
          {/each}
        </div>
      </div>
    {/if}
  {/if}
</section>
