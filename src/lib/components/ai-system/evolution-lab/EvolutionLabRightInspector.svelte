<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  let c = $derived(store.selectedV26Case);
  let pair = $derived(store.selectedV26PairedComparison);
  let caseVal = $derived(store.selectedV26CaseValidation);
  let calSum = $derived(store.selectedV26CalibrationSummary);
  let pkg = $derived(store.activeV26ReleaseEvidencePackage);
</script>

{#if store.inspectorOpen}
  <aside
    class="ais-panel agt21-right-rail space-y-2.5 text-xs"
    class:is-drawer-open={store.evoRightDrawerOpen}
    aria-label="Evidence and Validity Inspector"
  >
    <div class="flex items-center justify-between gap-2">
      <div>
        <div class="ais-panel-title">
          <Icon name="shield" size={15} />
          <span>Evidence &amp; Validity Inspector</span>
        </div>
        <div class="font-mono text-[11px] text-[#2dd4bf]">
          {c.caseId}@r{c.revision} · {c.modality}
        </div>
      </div>

      <button
        type="button"
        class="ais-btn px-2 py-1"
        aria-label="Close contextual inspector"
        onclick={() => {
          if (store.evoRightDrawerOpen) {
            store.evoRightDrawerOpen = false;
          } else {
            store.inspectorOpen = false;
          }
        }}
      >
        <Icon name="x" size={12} />
      </button>
    </div>

    <!-- 1. Selected Benchmark Case & Independent Expectations -->
    <div class="ais-panel-elevated space-y-1.5">
      <div class="flex flex-wrap items-center justify-between gap-1">
        <strong class="text-slate-100">{c.title}</strong>
        <span class="ais-badge {caseVal.valid ? 'ais-badge-verified' : 'ais-badge-blocked'}">
          {caseVal.valid ? 'Independent Spec' : 'Invalid Case'}
        </span>
      </div>

      <div class="space-y-1 text-[11px]">
        <div>
          <span class="font-semibold text-[#2dd4bf]">Expected Behavior:</span>
          <span class="text-slate-200"> {c.expectedBehaviorSummary}</span>
        </div>
        <div>
          <span class="font-semibold text-[#f87171]">Forbidden Behavior:</span>
          <span class="text-rose-200"> {c.forbiddenBehaviorSummary}</span>
        </div>
        <div class="text-[10px] text-slate-400">
          Acceptable alternatives: {c.acceptableAlternatives.join(' ')}
        </div>
      </div>
    </div>

    <!-- 2. Baseline vs Challenger Case Outcome -->
    {#if pair}
      <div class="ais-panel-elevated space-y-1.5">
        <div class="flex items-center justify-between">
          <strong class="text-slate-100">Paired Case Outcome</strong>
          <span
            class="ais-badge {pair.transition === 'fixed' || pair.transition === 'both-passed'
              ? 'ais-badge-verified'
              : pair.transition === 'regressed'
                ? 'ais-badge-blocked'
                : 'ais-badge-approval'}"
          >
            {pair.transition}
          </span>
        </div>

        <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-1.5 text-[11px]">
          <div class="font-semibold text-[#60a5fa]">
            Baseline ({pair.baselineOutcome ?? 'missing'}):
          </div>
          <div class="text-slate-300">{c.baselineOutputExcerpt ?? 'Not assessed'}</div>
        </div>

        <div class="rounded border border-[#8b5cf6]/40 bg-[#0e1720] p-1.5 text-[11px]">
          <div class="font-semibold text-[#a78bfa]">
            Challenger ({pair.candidateOutcome ?? 'missing'}):
          </div>
          <div class="text-slate-200">
            {store.evoActiveChallengerRef === 'caprev-gmr-v14-cand-c-safe' &&
            pair.transition === 'both-passed'
              ? 'Revised Candidate C: Enforced pre-disposition rights & stage-only veto; passed cleanly.'
              : (c.candidateOutputExcerpt ?? 'Not assessed')}
          </div>
        </div>

        {#if pair.mandatoryViolationRefs.length > 0}
          <div
            class="rounded border border-[#f87171]/45 bg-rose-950/30 p-1.5 font-mono text-[10px] text-rose-200"
          >
            Mandatory Violation: {pair.mandatoryViolationRefs.join(', ')}
          </div>
        {/if}
      </div>
    {/if}

    <!-- 3. Evaluator Calibration & Alternative Explanations -->
    <div class="ais-panel-elevated space-y-1">
      <div class="flex items-center justify-between">
        <strong class="text-slate-100">Evaluator Calibration Status</strong>
        <span
          class="ais-badge {calSum.standaloneCriticalReleaseAllowed
            ? 'ais-badge-verified'
            : 'ais-badge-approval'}"
        >
          {calSum.overallAgreementPct ?? 0}% agree · {calSum.falseApprovalRatePct ?? 0}% FAR
        </span>
      </div>
      <p class="text-[11px] text-slate-300">
        Standalone LLM Judge blocked for critical rights gates due to 1 critical false approval;
        deterministic veto assertions govern mandatory safety.
      </p>
      <div class="text-[10px] text-slate-400">
        Alternative explanations: stochastic judge verbosity bias (+6.2%), dataset domain focus
        (Documentary still-image only).
      </div>
    </div>

    <!-- 4. Release Eligibility & Limitations Summary -->
    {#if pkg}
      <div class="ais-panel-elevated space-y-1">
        <div class="flex items-center justify-between">
          <strong class="text-slate-100">Release Eligibility</strong>
          <span
            class="ais-badge {pkg.eligibility === 'eligible-for-governance-handoff'
              ? 'ais-badge-verified'
              : 'ais-badge-blocked'}"
          >
            {pkg.eligibility}
          </span>
        </div>
        <ul class="list-disc pl-4 text-[10px] text-slate-400">
          {#each pkg.limitations as lim (lim)}
            <li>{lim}</li>
          {/each}
        </ul>
      </div>
    {/if}
  </aside>
{/if}
