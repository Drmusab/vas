<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type {
    BottomDockMode,
    CreativeWorkflowsStore,
  } from '$lib/creative-workflows/workspace.svelte';

  let { store }: { store: CreativeWorkflowsStore } = $props();

  const DOCK_TABS: readonly { id: BottomDockMode; label: string }[] = [
    { id: 'validation', label: 'Validation Findings' },
    { id: 'console', label: 'Execution Console' },
    { id: 'artifact-preview', label: 'Decision Board (A/B)' },
    { id: 'temporal-map', label: 'Temporal Output Map' },
    { id: 'run-events', label: 'Run Events & Replay' },
    { id: 'budget', label: 'Budget Governor' },
  ];
</script>

<section class="cw-bottom-dock" aria-label="Workspace Diagnostics and Execution Dock">
  <div class="cw-dock-header">
    <div class="flex flex-wrap items-center gap-1" role="tablist" aria-label="Bottom dock modes">
      {#each DOCK_TABS as tab (tab.id)}
        <button
          type="button"
          role="tab"
          aria-selected={store.dockMode === tab.id && !store.dockCollapsed}
          class="cw-btn px-2.5 py-1 text-[9px]"
          class:primary={store.dockMode === tab.id && !store.dockCollapsed}
          onclick={() => {
            store.dockMode = tab.id;
            store.dockCollapsed = false;
          }}
        >
          {tab.label}
        </button>
      {/each}
    </div>

    <button
      type="button"
      class="cw-btn px-2 py-1 text-[9px]"
      onclick={() => (store.dockCollapsed = !store.dockCollapsed)}
    >
      {store.dockCollapsed ? 'Expand Dock ▲' : 'Collapse Dock ▼'}
    </button>
  </div>

  {#if !store.dockCollapsed}
    <div class="cw-dock-body">
      {#if store.dockMode === 'validation'}
        <div class="flex flex-wrap items-center gap-2 mb-2">
          <span class="cw-pill" class:ok={store.graphValidation.summary.structurallyValid}>
            Structural: {store.graphValidation.summary.structurallyValid ? 'Pass' : 'Fail'}
          </span>
          <span class="cw-pill" class:ok={store.graphValidation.summary.configurationValid}>
            Configuration: {store.graphValidation.summary.configurationValid ? 'Pass' : 'Fail'}
          </span>
          <span class="cw-pill" class:ok={store.graphValidation.summary.policyValid}>
            Policy: {store.graphValidation.summary.policyValid ? 'Pass' : 'Fail'}
          </span>
          <span class="cw-pill" class:ok={store.graphValidation.summary.localSimulationEligible}>
            Local Simulation: {store.graphValidation.summary.localSimulationEligible
              ? 'Eligible'
              : 'Blocked'}
          </span>
          <span class="cw-pill sim">External Runtime: Not Verified</span>
        </div>
        <div class="grid gap-1.5 md:grid-cols-2">
          {#each store.graphValidation.findings as f (f.id)}
            <div
              class="rounded border border-slate-800 bg-slate-950/70 p-2 flex items-start justify-between gap-2"
            >
              <div>
                <span class="cw-pill" class:err={f.severity === 'blocking'}>{f.code}</span>
                <p class="mt-1 text-slate-200">{f.message}</p>
              </div>
              {#if f.suggestedFix}
                <button
                  type="button"
                  class="cw-btn text-[9px]"
                  onclick={() => store.applySuggestedDoctorFix(f.id)}
                >
                  Fix
                </button>
              {/if}
            </div>
          {:else}
            <p class="text-emerald-300">
              All deterministic graph checks passed for local simulation.
            </p>
          {/each}
        </div>
      {:else if store.dockMode === 'console'}
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="space-y-1">
            <strong>Prepared Scope Closure ({store.selectedExecutionScope.kind}):</strong>
            <span class="text-teal-300">
              {store.preparedPlanResult.plan
                ? `${store.preparedPlanResult.plan.nodeIds.length} ordered node(s)`
                : `Blocked (${store.preparedPlanResult.blockingReasons[0] ?? 'check Graph Doctor'})`}
            </span>
            <p class="text-[9.5px] text-slate-400">
              All runs in this frontend execute against deterministic mock adapters; zero GPU,
              Python, NodeTool, or ComfyUI processes are started.
            </p>
          </div>
          <button
            type="button"
            class="cw-btn primary"
            onclick={() => (store.executionPlanModalOpen = true)}
          >
            <Icon name="play" size={12} />
            <span>Open Execution Plan &amp; Gate 2</span>
          </button>
        </div>
      {:else if store.dockMode === 'artifact-preview'}
        <!-- Visual Decision Board A/B Comparison (Section 33) -->
        <div class="grid gap-3 md:grid-cols-2">
          {#each [store.selectedCandidate, store.comparisonCandidate] as cand, idx (cand ? `${cand.id}-${idx}` : idx)}
            {#if cand}
              <div class="rounded border border-slate-800 bg-slate-950/80 p-2.5 flex gap-3">
                {#if cand.artifactRef.previewRef}
                  <img
                    src={cand.artifactRef.previewRef}
                    alt={cand.label}
                    class="h-20 w-28 rounded object-cover border border-slate-700"
                  />
                {/if}
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex items-center justify-between gap-1">
                    <strong class="truncate text-slate-100">{cand.label}</strong>
                    <span class="cw-pill">{cand.reviewStatus}</span>
                  </div>
                  <div class="text-[9px] text-slate-400">
                    {cand.approachTitle} · Seed: {cand.seed ?? 'n/a'} · Freshness: {cand.freshness}
                  </div>
                  <div class="flex gap-1.5 pt-1">
                    <button
                      type="button"
                      class="cw-btn primary py-0.5 text-[9px]"
                      disabled={cand.quarantinedLateArrival}
                      onclick={() => store.approveAndRegisterCandidate(cand.id)}
                    >
                      Approve &amp; Register (Gate 3)
                    </button>
                    <button
                      type="button"
                      class="cw-btn danger py-0.5 text-[9px]"
                      onclick={() => store.rejectCandidate(cand.id)}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            {/if}
          {/each}
        </div>
      {:else if store.dockMode === 'temporal-map'}
        <!-- Temporal Output Map & Stale Impact Analysis (Sections 34 & 35) -->
        <div class="space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong>Temporal bindings</strong>
            <div class="flex gap-1.5">
              <button
                type="button"
                class="cw-btn text-[9px]"
                onclick={() => store.simulateShot02RevisionUpdate()}
                disabled={!store.canReviseShot02}
              >
                Simulate Shot 02 Revision Change
              </button>
              {#if store.staleNodeIds.length > 0}
                <button
                  type="button"
                  class="cw-btn primary text-[9px]"
                  onclick={() => {
                    store.selectedExecutionScope = { kind: 'stale-branch' };
                    store.executionPlanModalOpen = true;
                  }}
                >
                  Prepare Selective Stale Rerun ({store.staleNodeIds.length} nodes)
                </button>
              {/if}
            </div>
          </div>

          <div class="grid gap-2 md:grid-cols-3">
            {#each store.workspaceTemporalBindings as item (item.binding.id)}
              <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
                <div class="flex items-center justify-between">
                  <strong class="text-[10px]">{item.binding.label}</strong>
                  <span
                    class="cw-pill"
                    class:ok={item.binding.status === 'current'}
                    class:sim={item.binding.status === 'stale'}
                  >
                    {item.binding.status}
                  </span>
                </div>
                <div class="mt-1 text-[9px] text-slate-400">
                  Historical provenance intact · Run: {item.binding.runId ?? 'n/a'}
                </div>
              </div>
            {/each}
          </div>
        </div>
      {:else if store.dockMode === 'run-events'}
        {#if store.selectedRun && store.selectedRunReduced}
          {@const run = store.selectedRun}
          {@const envelopes = store.data.runEvents[run.id] ?? []}
          <div class="space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong>Playback Replay (Local Event Log): {run.id}</strong>
                <span class="cw-pill ml-2">Run: {store.selectedRunReduced.run.status}</span>
                <span class="cw-pill ml-1"
                  >External: {store.selectedRunReduced.run.externalJobStatus}</span
                >
              </div>
              <div class="flex items-center gap-1">
                <button
                  type="button"
                  class="cw-btn text-[9px]"
                  onclick={() => store.resetReplayToStart(run.id)}
                >
                  Reset Seq 1
                </button>
                <button
                  type="button"
                  class="cw-btn text-[9px]"
                  onclick={() => store.stepReplay(run.id, -1)}
                >
                  Step −1
                </button>
                <button
                  type="button"
                  class="cw-btn text-[9px]"
                  onclick={() => store.stepReplay(run.id, 1)}
                >
                  Step +1
                </button>
                <button
                  type="button"
                  class="cw-btn text-[9px]"
                  onclick={() => store.completeReplay(run.id)}
                >
                  Show All ({envelopes.length})
                </button>
              </div>
            </div>
            <div class="flex flex-wrap gap-1.5">
              {#each envelopes.slice(0, store.replayEventLimitByRun[run.id] ?? envelopes.length) as env (env.eventId)}
                <span class="cw-pill">#{env.sequence} {env.event.kind}</span>
              {/each}
            </div>
          </div>
        {/if}
      {:else if store.dockMode === 'budget'}
        <!-- Creative Budget Governor (Section 25) -->
        {@const b = store.budget}
        {@const p = store.data.policy}
        <div class="grid gap-2 md:grid-cols-4 text-[9.5px]">
          <div class="rounded border border-slate-800 bg-slate-950/70 p-2">
            <div class="text-slate-400">LLM Reasoning Tokens (Sim)</div>
            <strong class="text-slate-100">
              {b.llmInputTokens + b.llmOutputTokens} / {p.maxTotalTokens}
            </strong>
            <div class="text-[8.5px] text-slate-500">
              In: {b.llmInputTokens} · Out: {b.llmOutputTokens}
            </div>
          </div>
          <div class="rounded border border-slate-800 bg-slate-950/70 p-2">
            <div class="text-slate-400">Model &amp; Tool Calls</div>
            <strong class="text-slate-100">
              Models: {b.modelCalls}/{p.maxModelCalls} · Tools: {b.toolCalls}/{p.maxToolCalls}
            </strong>
            <div class="text-[8.5px] text-slate-500">
              Council Rounds: {b.councilReviewRounds}/{p.maxCouncilReviewRounds}
            </div>
          </div>
          <div class="rounded border border-slate-800 bg-slate-950/70 p-2">
            <div class="text-slate-400">Media Generation Attempts</div>
            <strong class="text-slate-100">
              {b.generationAttempts} / {p.maxGenerationAttempts}
            </strong>
            <div class="text-[8.5px] text-slate-500">
              Media Time: {b.mediaProcessingDurationMs} ms · GPU: {b.gpuResourceClassRequired}
            </div>
          </div>
          <div class="rounded border border-slate-800 bg-slate-950/70 p-2">
            <div class="text-slate-400">Estimated Provider Spend</div>
            <strong class="text-slate-100">
              ${b.estimatedProviderSpendUsd.toFixed(2)} / ${(p.maxCostUsd ?? 0).toFixed(2)}
            </strong>
            <div class="text-[8.5px] text-amber-300">
              Cloud Execution: {p.allowCloudExecution ? 'Allowed' : 'Disabled by Policy'}
            </div>
          </div>
        </div>
      {/if}
    </div>
  {/if}
</section>
