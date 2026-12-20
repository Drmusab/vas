<script lang="ts">
  import type { DistributionBottomDockTab } from '$lib/channels/domain';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  const store = channelsWorkspace();

  const dockTabs: { id: Exclude<DistributionBottomDockTab, 'closed'>; label: string }[] = [
    { id: 'integrity', label: 'Message Integrity Inspector' },
    { id: 'scenarios', label: 'Scenario Comparison' },
    { id: 'debt', label: 'Distribution Debt' },
    { id: 'impact', label: 'Revision Impact' },
    { id: 'handoff', label: 'Handoff Validation' },
  ];
</script>

<section class="chn-panel flex flex-col gap-2.5" aria-label="Distribution Contextual Bottom Dock">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex flex-wrap items-center gap-1.5">
      <span class="text-[10px] font-semibold tracking-wider text-teal-300 uppercase">
        Contextual Diagnostic Dock
      </span>
      {#each dockTabs as tab (tab.id)}
        <button
          type="button"
          class="chn-btn text-[11px] {store.v29BottomDockTab === tab.id ? 'chn-btn-primary' : ''}"
          onclick={() =>
            (store.v29BottomDockTab = store.v29BottomDockTab === tab.id ? 'closed' : tab.id)}
        >
          {tab.label}
          {#if tab.id === 'debt'}
            ({store.v29DistributionDebt.length})
          {/if}
        </button>
      {/each}
    </div>

    {#if store.v29BottomDockTab !== 'closed'}
      <button
        type="button"
        class="chn-btn px-2 py-0.5 text-[10px]"
        onclick={() => (store.v29BottomDockTab = 'closed')}
      >
        Collapse Dock
      </button>
    {/if}
  </div>

  {#if store.v29BottomDockTab === 'integrity'}
    <!-- Section 13: Evidence-Preserving Message Integrity Inspector -->
    <div class="grid gap-2.5 md:grid-cols-12 text-xs">
      <div class="chn-card md:col-span-5">
        <div class="flex items-center justify-between">
          <strong class="text-emerald-300">Approved Source Statement</strong>
          <code class="text-[10px] text-slate-400">
            {store.v29SelectedBindingVariant?.sourceRevisionRef ?? 'none'}
          </code>
        </div>
        <p class="mt-1 text-slate-200">
          {store.v29SelectedBindingVariant?.approvedSourceStatement ??
            'Select a binding to inspect approved source statement.'}
        </p>
      </div>

      <div
        class="chn-card md:col-span-4"
        dir={store.v29SelectedBindingVariant?.textDirection ?? 'ltr'}
      >
        <div class="flex items-center justify-between">
          <strong class="text-sky-300">
            Reviewed Variant ({store.v29SelectedBindingVariant?.id ?? '—'})
          </strong>
          <span
            class="chn-badge {store.v29SelectedBindingResolution?.integrityOutcome === 'pass'
              ? 'chn-badge-pass'
              : store.v29SelectedBindingResolution?.integrityOutcome === 'block'
                ? 'chn-badge-block'
                : 'chn-badge-warn'}"
          >
            {store.v29SelectedBindingResolution?.integrityOutcome ?? 'unknown'}
          </span>
        </div>
        <p class="mt-1 text-slate-200">
          {store.v29SelectedBindingVariant?.variantStatement ?? 'No variant selected.'}
        </p>
      </div>

      <div class="chn-card flex flex-col justify-between gap-1.5 md:col-span-3">
        <div>
          <strong class="text-slate-100">Non-Compensatory Gate</strong>
          <p class="mt-0.5 text-[11px] text-slate-400">
            Mandatory caveat or claim distortion blocks intent handoff regardless of reach or low
            prep effort. Never silently rewrites content.
          </p>
        </div>
        <button
          type="button"
          class="chn-btn chn-btn-danger w-full text-[10px]"
          onclick={() => store.runV29ScenarioB_MeaningDistortionGuard()}
        >
          Inspect Scenario B Distortion (DB-003)
        </button>
      </div>
    </div>
  {:else if store.v29BottomDockTab === 'scenarios'}
    <div class="grid gap-2 sm:grid-cols-3 text-xs">
      {#each store.v29ScenarioEvaluations.slice(0, 3) as ev (ev.scenarioRef)}
        <div class="chn-card">
          <div class="flex items-center justify-between">
            <strong class="text-slate-100">{ev.scenarioName}</strong>
            <span
              class="chn-badge {ev.feasibility === 'eligible'
                ? 'chn-badge-pass'
                : ev.feasibility === 'blocked'
                  ? 'chn-badge-block'
                  : 'chn-badge-warn'}"
            >
              {ev.feasibility}
            </span>
          </div>
          <div class="mt-1 text-[11px] text-slate-300">
            Known Effort: <code>{ev.knownRemainingHours}h</code> (Shared once:
            <code>{ev.sharedWorkHoursCountedOnce}h</code>) · Unknown: {ev.unknownEstimateCount}
          </div>
        </div>
      {/each}
    </div>
  {:else if store.v29BottomDockTab === 'debt'}
    <!-- Section 12.5: Distribution Debt (Non-Financial Planning Obligations) -->
    <div class="flex flex-col gap-1.5 text-xs">
      <div class="text-[11px] text-slate-400">
        Planning obligations only (never financial liabilities). Mandatory items block actionable
        intent readiness.
      </div>
      <div class="grid gap-1.5 md:grid-cols-2">
        {#each store.v29DistributionDebt.slice(0, 6) as debt (debt.id)}
          <div class="chn-card flex items-start justify-between gap-2 py-1.5">
            <div>
              <div class="font-medium text-slate-100">
                [{debt.category}] {debt.summary}
              </div>
              <div class="text-[10px] text-slate-400">
                Owner: {debt.ownerModuleRef} · {debt.remediation}
              </div>
            </div>
            <span class="chn-badge {debt.mandatory ? 'chn-badge-block' : 'chn-badge-warn'}">
              {debt.mandatory ? 'Mandatory' : 'Optional'}
            </span>
          </div>
        {/each}
      </div>
    </div>
  {:else if store.v29BottomDockTab === 'impact'}
    {@const workspaceImpactCount = store.dataset.v29Distribution.impactReports.filter(
      (r) => r.workspaceId === store.activeWorkspaceId,
    ).length}
    <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
      <span class="text-slate-300">
        Release Blast Radius ({store.v29PlanStory?.id ?? 'ST-024'}: Pinned {store.v29PlanStory
          ?.revisionId ?? 'v7'} vs Upstream {store.v29PlanStory?.latestAvailableRevisionId ??
          'v8'}): {store.releaseBlastRadius.length}
        tracked downstream records · V29 Impact Reports:
        {workspaceImpactCount}
      </span>
      <button
        type="button"
        class="chn-btn chn-btn-warn text-[11px]"
        onclick={() => store.runV29ScenarioC_SourceCorrectionV7ToV8()}
      >
        Simulate Upstream Story Revision v8 (Blast Radius)
      </button>
    </div>
  {:else if store.v29BottomDockTab === 'handoff'}
    <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
      <span class="text-slate-300">
        Plan Validation Findings: {store.v29PlanValidation?.findings.length ?? 0} · Handed-Off Immutable
        Intents: {store.v29WorkspaceIntents.length}
      </span>
      <button
        type="button"
        class="chn-btn chn-btn-primary text-[11px]"
        onclick={() => (store.v29Mode = 'handoff')}
      >
        Open Full 15-Gate Handoff Workbench &rarr;
      </button>
    </div>
  {/if}
</section>
