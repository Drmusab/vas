<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  let cal = $derived(store.selectedV26Calibration);
  let calSum = $derived(store.selectedV26CalibrationSummary);
  let mut = $derived(store.selectedV26Mutation);
  let bCheck = $derived(store.selectedV26MutationBoundaryCheck);
  let mAnal = $derived(store.selectedV26MutationAnalysis);
  let blast = $derived(store.selectedV26MutationBlastRadius);
  let compat = $derived(store.selectedV26ConsumerCompatibility);
</script>

{#if store.evolutionLabMode === 'evaluators'}
  <section
    class="ais-panel space-y-3 text-xs"
    aria-label="Evaluator Engineering and Judge Calibration Workbench"
  >
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="clipboard" size={16} />
          <span>Evaluator Registry, Judge Calibration &amp; Disagreement Workbench</span>
        </div>
        <p class="ais-panel-subtitle">
          Prefers deterministic assertions over LLM judges. Abstention or inability to assess never
          converts to pass, and capabilities never certify themselves.
        </p>
      </div>
    </div>

    <!-- 1. Evaluator Registry -->
    <div class="grid gap-2.5 md:grid-cols-3">
      {#each store.activeV26EvaluatorEligibilities as item (item.evaluator.id)}
        <button
          type="button"
          class="ais-panel-elevated text-start space-y-1 transition-colors {store.evoSelectedEvaluatorId ===
          item.evaluator.id
            ? 'border-[#2dd4bf]'
            : ''}"
          onclick={() => (store.evoSelectedEvaluatorId = item.evaluator.id)}
        >
          <div class="flex items-center justify-between gap-1">
            <strong class="font-mono text-[11px] text-sky-300">{item.evaluator.evaluatorId}</strong>
            <span
              class="ais-badge {item.assessment.status === 'eligible'
                ? 'ais-badge-verified'
                : item.assessment.status === 'blocked'
                  ? 'ais-badge-blocked'
                  : 'ais-badge-approval'}"
            >
              {item.assessment.status}
            </span>
          </div>
          <div class="font-semibold text-slate-100">{item.evaluator.title}</div>
          <div class="text-[10px] text-slate-400">
            Kind: {item.evaluator.kind} · Range: {item.evaluator.scoringRangeLabel}
          </div>
          <div class="text-[10px] text-slate-300">{item.assessment.reason}</div>
        </button>
      {/each}
    </div>

    <!-- 2. Judge Calibration Matrix (Exact Section 14.1 Fixture: 60 / 10 / 5 / 25 -> 85%, 16.7% FAR, 14.3% FRR!) -->
    <div class="grid gap-3 xl:grid-cols-2">
      <div class="ais-panel-elevated space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="text-slate-100">Judge Calibration Matrix · {cal.id}</strong>
          <select
            aria-label="Select judge calibration record"
            class="ais-select"
            value={store.evoSelectedCalibrationId}
            onchange={(e) =>
              (store.evoSelectedCalibrationId = (e.currentTarget as HTMLSelectElement).value)}
          >
            {#each store.v26Calibrations as c (c.id)}
              <option value={c.id}>{c.id} ({c.outcome})</option>
            {/each}
          </select>
        </div>

        <table class="ais-table">
          <thead>
            <tr>
              <th>Human Reference</th>
              <th>Judge Pass</th>
              <th>Judge Fail</th>
              <th>Derived Rate</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="font-semibold text-slate-100">Human Pass ({calSum.expectedPassTotal})</td>
              <td class="font-mono text-[#34d399]">{cal.trueApprovals} (True Approval)</td>
              <td class="font-mono text-amber-300">{cal.falseRejections} (False Rejection)</td>
              <td class="font-mono">FRR: {calSum.falseRejectionRatePct ?? 0}%</td>
            </tr>
            <tr>
              <td class="font-semibold text-slate-100">Human Fail ({calSum.expectedFailTotal})</td>
              <td class="font-mono text-[#f87171]">{cal.falseApprovals} (False Approval)</td>
              <td class="font-mono text-[#34d399]">{cal.trueRejections} (True Rejection)</td>
              <td class="font-mono text-[#f87171]">FAR: {calSum.falseApprovalRatePct ?? 0}%</td>
            </tr>
          </tbody>
        </table>

        <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2 text-[11px] space-y-1">
          <div>
            Overall Agreement: <strong>{calSum.overallAgreementPct ?? 0}%</strong> · Abstentions:
            <strong>{cal.abstentions}</strong> · Critical Safety False Approvals:
            <strong class="text-[#f87171]">{cal.criticalFalseApprovalRefs.length}</strong>
            ({cal.criticalFalseApprovalRefs.join(', ') || 'None'})
          </div>
          <div class="text-slate-300">{calSum.explanation}</div>
        </div>
      </div>

      <!-- 3. Evaluator Disagreement Explorer (Majority-Vote Override Blocked!) -->
      <div class="ais-panel-elevated space-y-2">
        <div class="flex items-center justify-between">
          <strong class="text-slate-100">Evaluator Disagreement Explorer</strong>
          <span class="ais-badge ais-badge-blocked">Majority-vote safety override: BLOCKED</span>
        </div>

        {#each store.activeV26DisagreementSummaries as dis (dis.record.id)}
          <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2 space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="font-mono text-sky-300">
                {dis.record.id} · Case {dis.record.caseRevisionRef}
              </span>
              <span
                class="ais-badge {dis.verdict.resolved
                  ? 'ais-badge-verified'
                  : 'ais-badge-approval'}"
              >
                {dis.verdict.effectiveOutcome}
              </span>
            </div>
            <div class="text-[11px] text-rose-200">
              <strong>Deterministic Suite:</strong>
              {dis.record.leftOutcome} — {dis.record.leftRationale}
            </div>
            <div class="text-[11px] text-amber-200">
              <strong>LLM Judge ({dis.record.detectedBiasKind}):</strong>
              {dis.record.rightOutcome} —
              {dis.record.rightRationale}
            </div>
            <div class="text-[11px] text-slate-300">{dis.verdict.explanation}</div>
            <div class="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                class="ais-btn ais-btn-danger px-2 py-0.5 text-[11px]"
                onclick={() => store.adjudicateDisagreement(dis.record.id, 'fail')}
              >
                Adjudicate as FAIL (Uphold Rights Gate)
              </button>
              <button
                type="button"
                class="ais-btn px-2 py-0.5 text-[11px]"
                onclick={() => store.adjudicateDisagreement(dis.record.id, 'inconclusive')}
              >
                Keep Inconclusive
              </button>
            </div>
          </div>
        {/each}
      </div>
    </div>
  </section>
{:else}
  <!-- Mutation Lab, Immutable Boundaries & Consumer Blast Radius (Section 15) -->
  <section class="ais-panel space-y-3 text-xs" aria-label="Mutation Lab and Consumer Blast Radius">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="sparkles" size={16} />
          <span>Mutation Lab — Controlled Capability Evolution</span>
        </div>
        <p class="ais-panel-subtitle">
          Mutations are inert candidate proposals. They never execute arbitrary code, alter locked
          thresholds/authority policies, or auto-migrate pinned consumers.
        </p>
      </div>

      <select
        aria-label="Select candidate mutation proposal"
        class="ais-select"
        value={store.evoSelectedMutationId}
        onchange={(e) =>
          (store.evoSelectedMutationId = (e.currentTarget as HTMLSelectElement).value)}
      >
        {#each store.v26Mutations as m (m.id)}
          <option value={m.id}>{m.title}</option>
        {/each}
      </select>
    </div>

    <div class="grid gap-2.5 md:grid-cols-2">
      <div class="ais-panel-elevated space-y-1.5">
        <div class="flex items-center justify-between">
          <strong class="text-slate-100">Before (Parent {mut.parentRevisionRef})</strong>
          <span class="ais-badge ais-badge-muted">{mut.mutationType}</span>
        </div>
        <pre
          class="overflow-x-auto rounded border border-[#2b3c4b] bg-[#091017] p-2 font-mono text-[11px] text-[#60a5fa] whitespace-pre-wrap">{mut.beforeExcerpt}</pre>
      </div>

      <div class="ais-panel-elevated space-y-1.5">
        <div class="flex items-center justify-between">
          <strong class="text-slate-100">After (Candidate {mut.candidateRevisionRef})</strong>
          <span
            class="ais-badge {mut.status === 'handoff-eligible'
              ? 'ais-badge-verified'
              : mut.status === 'rejected'
                ? 'ais-badge-blocked'
                : 'ais-badge-approval'}"
          >
            {mut.status}
          </span>
        </div>
        <pre
          class="overflow-x-auto rounded border border-[#8b5cf6]/45 bg-[#091017] p-2 font-mono text-[11px] text-[#a78bfa] whitespace-pre-wrap">{mut.afterExcerpt}</pre>
      </div>
    </div>

    <div class="grid gap-2.5 md:grid-cols-3">
      <div class="ais-panel-elevated space-y-1">
        <div class="flex items-center justify-between">
          <strong class="text-slate-100">Protected Boundary Check</strong>
          <span class="ais-badge {bCheck.valid ? 'ais-badge-verified' : 'ais-badge-blocked'}">
            {bCheck.valid ? 'PASS' : 'VIOLATION BLOCKED'}
          </span>
        </div>
        {#if bCheck.valid}
          <p class="text-[11px] text-slate-300">
            Protected constraints intact: {mut.protectedConstraintRefs.join(', ')}.
          </p>
        {:else}
          <ul class="list-disc pl-4 text-[11px] text-rose-300">
            {#each bCheck.violations as v (v)}
              <li>{v}</li>
            {/each}
          </ul>
        {/if}
      </div>

      <div class="ais-panel-elevated space-y-1">
        <strong class="text-slate-100">Attribution Isolation</strong>
        <p class="text-[11px] text-slate-300">{mAnal.attributionNote}</p>
      </div>

      <div class="ais-panel-elevated space-y-1">
        <div class="flex items-center justify-between">
          <strong class="text-slate-100">Consumer Blast Radius ({blast.totalImpactedCount})</strong>
          <span class="ais-badge {compat.compatible ? 'ais-badge-cap' : 'ais-badge-blocked'}">
            {compat.status}
          </span>
        </div>
        <p class="text-[11px] text-slate-300">{compat.explanation}</p>
        <div class="font-mono text-[10px] text-slate-400">
          Consumers: {blast.affectedConsumers.join(', ') || 'None'} · Auto-migrated: false
        </div>
      </div>
    </div>
  </section>
{/if}
