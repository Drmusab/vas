<script lang="ts">
  import { FlaskConical, ShieldAlert } from 'lucide-svelte';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';
  import ExperimentAnalysisAndDecisionStage from './experiments/ExperimentAnalysisAndDecisionStage.svelte';
  import ExperimentBottomDock from './experiments/ExperimentBottomDock.svelte';
  import ExperimentDesignAndMonitoringStage from './experiments/ExperimentDesignAndMonitoringStage.svelte';
  import ExperimentRegisterRail from './experiments/ExperimentRegisterRail.svelte';
  import ExperimentWorkbenchHeader from './experiments/ExperimentWorkbenchHeader.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();
</script>

<div
  class="space-y-3"
  aria-label="Experiments V18 Creative Experimentation and Scientific Decision Workbench"
>
  {#if store.evaluatedV18Experiments.length === 0}
    <section
      class="an-card space-y-2 p-5 text-center text-xs"
      aria-label="Empty Experiments Workspace State"
    >
      <div
        class="mx-auto inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-900"
      >
        <FlaskConical size={18} class="text-purple-400" />
      </div>
      <h2 class="text-sm font-bold text-slate-100">
        No Hypotheses or Experiments Recorded in "{store.activeWorkspace.name}"
      </h2>
      <p class="mx-auto max-w-xl text-[11px] text-slate-400">
        Experiments V18 evaluates falsifiable hypotheses derived from observed performance and
        reviewed validation proposals — never fabricating synthetic runs or statistical winners in
        an unlaunched workspace.
      </p>
      {#if !store.scopedSession}
        <div class="pt-1">
          <button type="button" class="an-btn primary" onclick={() => store.switchWorkspace('VAS')}>
            Switch to Climate &amp; Science Documentary Workspace
          </button>
        </div>
      {/if}
    </section>
  {:else}
    <ExperimentWorkbenchHeader {store} />

    <div
      class="grid grid-cols-1 gap-3 {store.experimentRegisterCollapsed || store.experimentFocusMode
        ? 'xl:grid-cols-1'
        : 'xl:grid-cols-[295px_minmax(0,1fr)]'}"
    >
      {#if !store.experimentRegisterCollapsed && !store.experimentFocusMode}
        <ExperimentRegisterRail {store} />
      {/if}

      {#if store.selectedV18Row}
        {@const row = store.selectedV18Row}
        <div class="min-w-0 space-y-3">
          <!-- Multi-Dimensional Scientific State Summary Bar (Section 36) -->
          <section
            class="an-card flex flex-wrap items-center justify-between gap-2 py-2 text-[9.5px]"
            data-experiment-validity={row.legacyValidityBadge}
            aria-label="Multi-dimensional experiment state summary"
          >
            <div class="flex flex-wrap items-center gap-1.5">
              <strong class="text-slate-100">{row.record.id}:</strong>
              <span class="an-badge comp">Protocol: {row.protocol.status}</span>
              <span class="an-badge sim">Run: {row.lifecycle}</span>
              <span
                class="an-badge {row.validityEval.overallValidity === 'valid'
                  ? 'pos'
                  : row.validityEval.overallValidity === 'invalid'
                    ? 'crit'
                    : 'comp'}"
              >
                Validity: {row.validityEval.overallValidity}
              </span>
              <span
                class="an-badge {row.outcome === 'supported'
                  ? 'pos'
                  : row.outcome === 'not-interpretable' || row.outcome === 'not-supported'
                    ? 'crit'
                    : 'comp'}"
              >
                Outcome: {row.outcome}
              </span>
              <span class="an-badge ai">
                Decision: {row.latestDecisionReceipt?.decision ?? 'pending-review'}
              </span>
            </div>

            {#if !row.guardrailEval.allMandatorySatisfied}
              <span class="an-badge crit">
                <ShieldAlert size={10} />
                <span>Mandatory Guardrail BLOCKED</span>
              </span>
            {:else if row.outcome === 'inconclusive'}
              <span class="text-[9px] text-amber-200">
                Insufficient evidence — no defensible winner yet.
              </span>
            {/if}
          </section>

          {#if store.experimentWorkbenchMode === 'design' || store.experimentWorkbenchMode === 'monitoring'}
            <ExperimentDesignAndMonitoringStage {store} />
          {:else}
            <ExperimentAnalysisAndDecisionStage {store} />
          {/if}
        </div>
      {/if}
    </div>

    {#if !store.experimentFocusMode}
      <ExperimentBottomDock {store} />
    {/if}
  {/if}
</div>
