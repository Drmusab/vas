<script lang="ts">
  import {
    AlertTriangle,
    BarChart3,
    CheckCircle2,
    Gavel,
    GitBranch,
    Lock,
    Send,
    Table,
  } from 'lucide-svelte';
  import type { ExperimentHandoff } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  let decisionRationale = $state(
    'Reviewed validity gates, 95% confidence interval bounds, practical MUE threshold, and mandatory guardrails.',
  );

  const handoffTargets: readonly { id: ExperimentHandoff['targetModule']; label: string }[] = [
    { id: 'opportunities', label: 'Opportunities V16' },
    { id: 'learning', label: 'Learning Candidate' },
    { id: 'channels', label: 'Channels' },
    { id: 'studio', label: 'Studio Hub' },
    { id: 'script', label: 'Script' },
    { id: 'storyboard', label: 'Storyboard' },
    { id: 'story-intelligence', label: 'Story Intel' },
    { id: 'blueprint', label: 'Blueprint' },
    { id: 'strategy', label: 'Strategy' },
  ];

  function toCiX(valPp: number, minPp: number, maxPp: number) {
    const span = maxPp - minPp || 1;
    return 55 + ((valPp - minPp) / span) * 400;
  }
</script>

{#if store.selectedV18Row}
  {@const row = store.selectedV18Row}
  {@const stat = row.statResult}
  {@const prac = row.practical}

  {#if store.experimentWorkbenchMode === 'analysis'}
    <!-- ====================================================================== -->
    <!-- ANALYSIS MODE: STATISTICAL WORKBENCH, CI PLOT, PRACTICAL LENS, TIME SERIES, FOREST PLOT -->
    <!-- ====================================================================== -->
    <div class="space-y-3" data-exp-stage="analysis">
      <!-- 1. Statistical Intelligence Workbench (Section 19) -->
      <section
        class="an-card space-y-3 text-[9.5px]"
        aria-label="Statistical Intelligence Workbench"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <BarChart3 size={14} class="text-teal-400" />
              <span>Statistical Intelligence Workbench — {row.record.id}</span>
            </h3>
            <p class="text-[9px] text-slate-400">
              Every statistic is computed deterministically from the fixture snapshot. Percentage
              points (<code>pp</code>) and relative lift (<code>%</code>) are strictly separated.
            </p>
          </div>
          <span class="an-badge comp">
            Metric: {row.protocol.primaryMetricRef.entityId}@{row.protocol.primaryMetricRef
              .revisionId} · Unit: {row.protocol.experimentalUnit}
          </span>
        </div>

        {#if row.snapshot?.kind === 'binary-aggregate'}
          <!-- Group Comparison Table (Section 19.1) -->
          <div class="overflow-x-auto">
            <table class="w-full border-collapse text-start text-[9px]">
              <thead>
                <tr class="border-b border-slate-800 text-[8px] text-slate-400 uppercase">
                  <th class="py-1 pe-2">Group</th>
                  <th class="py-1 pe-2">Assigned</th>
                  <th class="py-1 pe-2">Analyzable</th>
                  <th class="py-1 pe-2">Outcomes</th>
                  <th class="py-1 pe-2">Observed Rate</th>
                  <th class="py-1 pe-2">Excluded</th>
                  <th class="py-1">Missing</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70 font-mono">
                {#each row.snapshot.groups as grp (grp.variantId)}
                  <tr>
                    <td class="py-1.5 pe-2 font-sans font-bold text-slate-100">
                      {grp.variantLabel}
                    </td>
                    <td class="py-1.5 pe-2 text-slate-300">{grp.assignedUnits.toLocaleString()}</td>
                    <td class="py-1.5 pe-2 text-slate-100">
                      {grp.analyzableUnits.toLocaleString()}
                    </td>
                    <td class="py-1.5 pe-2 text-teal-300">{grp.successes.toLocaleString()}</td>
                    <td class="py-1.5 pe-2 font-bold text-sky-300">
                      {((grp.successes / grp.analyzableUnits) * 100).toFixed(2)}%
                    </td>
                    <td class="py-1.5 pe-2 text-slate-400">{grp.excludedUnits}</td>
                    <td class="py-1.5 text-slate-400">{grp.missingOutcomeUnits}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}

        {#if stat.status === 'calculated'}
          <!-- Effect Size Explorer & Unpooled 95% Confidence Interval Plot (Sections 19.2 & 19.3) -->
          {@const ci = stat.absoluteEffectInterval}
          {@const mue = prac.minimumUsefulEffectPp ?? 0.5}
          {@const minPlot = Math.min(-2.5, (ci?.lower ?? -1) - 0.5)}
          {@const maxPlot = Math.max(3.0, (ci?.upper ?? 2) + 0.5, mue + 0.6)}
          <div
            class="grid grid-cols-2 gap-2 sm:grid-cols-5"
            data-stat-abs-pp={stat.absoluteEffectPp}
            data-stat-rel-lift={stat.relativeLiftPct}
            data-stat-cohens-h={stat.cohensH}
          >
            <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
              <div class="text-[8px] text-slate-400 uppercase">Absolute Effect</div>
              <div class="font-mono text-sm font-bold text-teal-300">
                {stat.absoluteEffectPp >= 0 ? '+' : ''}{stat.absoluteEffectPp.toFixed(2)} pp
              </div>
              <div class="text-[8px] text-slate-400">
                {stat.controlRatePct}% → {stat.treatmentRatePct}%
              </div>
            </div>

            <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
              <div class="text-[8px] text-slate-400 uppercase">Relative Lift</div>
              <div class="font-mono text-sm font-bold text-sky-300">
                {stat.relativeLiftPct !== null
                  ? `${stat.relativeLiftPct >= 0 ? '+' : ''}${stat.relativeLiftPct.toFixed(2)}%`
                  : 'Unavailable'}
              </div>
              <div class="text-[8px] text-slate-400">
                Risk Ratio: {stat.riskRatio ?? '—'}×
              </div>
            </div>

            <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
              <div class="text-[8px] text-slate-400 uppercase">95% CI (Abs Diff)</div>
              <div
                class="font-mono text-xs font-bold text-amber-300"
                data-stat-ci={ci ? `${ci.lower}..${ci.upper}` : 'unavailable'}
              >
                {ci
                  ? `${ci.lower >= 0 ? '+' : ''}${ci.lower.toFixed(2)} to ${ci.upper >= 0 ? '+' : ''}${ci.upper.toFixed(2)} pp`
                  : 'Unavailable'}
              </div>
              <div class="text-[8px] text-slate-400">Unpooled SE: {stat.unpooledSePp} pp</div>
            </div>

            <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
              <div class="text-[8px] text-slate-400 uppercase">Cohen’s h</div>
              <div class="font-mono text-sm font-bold text-purple-300">
                {stat.cohensH !== null ? stat.cohensH.toFixed(4) : '—'}
              </div>
              <div class="text-[8px] text-slate-400">2·(asin√pB − asin√pA)</div>
            </div>

            <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
              <div class="text-[8px] text-slate-400 uppercase">Two-Sided Pooled Z</div>
              <div class="font-mono text-sm font-bold text-slate-100">
                p = {stat.pValue !== null ? stat.pValue.toFixed(4) : '—'}
              </div>
              <div class="text-[8px] text-slate-400">Z = {stat.zStatistic ?? '—'}</div>
            </div>
          </div>

          {#if ci}
            <div class="rounded border border-slate-800 bg-slate-950/80 p-2.5">
              <svg
                viewBox="0 0 500 84"
                class="h-20 w-full"
                role="img"
                aria-label={`95% confidence interval for absolute difference from ${ci.lower} to ${ci.upper} percentage points against zero and +${mue} pp practical threshold`}
              >
                <!-- Zero No-Difference Line -->
                <line
                  x1={toCiX(0, minPlot, maxPlot)}
                  y1="12"
                  x2={toCiX(0, minPlot, maxPlot)}
                  y2="62"
                  stroke="#f87171"
                  stroke-width="1.3"
                  stroke-dasharray="3 3"
                />
                <text
                  x={toCiX(0, minPlot, maxPlot)}
                  y="75"
                  text-anchor="middle"
                  fill="#fca5a5"
                  font-size="8.5"
                >
                  0 pp (No Diff)
                </text>

                <!-- Practical Threshold (+MUE) Line -->
                <line
                  x1={toCiX(mue, minPlot, maxPlot)}
                  y1="12"
                  x2={toCiX(mue, minPlot, maxPlot)}
                  y2="62"
                  stroke="#34d399"
                  stroke-width="1.2"
                  stroke-dasharray="4 2"
                />
                <text
                  x={toCiX(mue, minPlot, maxPlot)}
                  y="10"
                  text-anchor="middle"
                  fill="#6ee7b7"
                  font-size="8"
                >
                  MUE +{mue} pp
                </text>

                <!-- Horizontal Axis -->
                <line x1="55" y1="38" x2="455" y2="38" stroke="rgba(148, 163, 184, 0.35)" />

                <!-- 95% Interval Bar -->
                <line
                  x1={toCiX(ci.lower, minPlot, maxPlot)}
                  y1="38"
                  x2={toCiX(ci.upper, minPlot, maxPlot)}
                  y2="38"
                  stroke="#fbbf24"
                  stroke-width="3.5"
                />
                <line
                  x1={toCiX(ci.lower, minPlot, maxPlot)}
                  y1="30"
                  x2={toCiX(ci.lower, minPlot, maxPlot)}
                  y2="46"
                  stroke="#fbbf24"
                  stroke-width="2"
                />
                <line
                  x1={toCiX(ci.upper, minPlot, maxPlot)}
                  y1="30"
                  x2={toCiX(ci.upper, minPlot, maxPlot)}
                  y2="46"
                  stroke="#fbbf24"
                  stroke-width="2"
                />
                <circle
                  cx={toCiX(stat.absoluteEffectPp, minPlot, maxPlot)}
                  cy="38"
                  r="5"
                  fill="#2dd4bf"
                  stroke="#0f172a"
                  stroke-width="1.5"
                />
              </svg>
            </div>
          {/if}
        {:else if stat.status === 'native-verdict'}
          <!-- Level 1 Provider-Native Verdict Card (Zero Fabricated Raw Counts / CIs!) -->
          <div
            class="rounded border border-purple-500/40 bg-purple-950/20 p-3 space-y-1"
            data-native-verdict-only="true"
          >
            <div class="flex items-center justify-between">
              <strong class="text-purple-200">
                Level 1 Provider-Native Verdict ({stat.providerId})
              </strong>
              <span class="an-badge ai">No Raw Counts · No Fabricated p-Value / CI</span>
            </div>
            <p class="font-mono text-xs font-bold text-teal-300">{stat.verdict}</p>
            <p class="text-[9px] text-slate-300">
              Metric: {stat.nativeMetricLabel} · {stat.nativeMethodDescription ?? ''}
            </p>
            <p class="text-[8.5px] text-amber-200">{stat.limitations[0]}</p>
          </div>
        {:else if stat.status === 'descriptive-only'}
          <div class="rounded border border-sky-500/35 bg-sky-950/20 p-3 space-y-1">
            <div class="flex items-center justify-between">
              <strong class="text-sky-200">Descriptive Aggregate Comparison Only</strong>
              <span class="an-badge comp">Inferential Z-Test Withheld</span>
            </div>
            <div class="font-mono text-xs text-teal-300">
              Control: {stat.controlValue.toLocaleString()} vs Variant:
              {stat.treatmentValue.toLocaleString()} ({stat.absoluteDifference >= 0
                ? '+'
                : ''}{stat.absoluteDifference.toLocaleString()}
              {stat.unitLabel})
              {#if stat.secondaryCtrDeltaPp !== null}
                · Secondary CTR Δ: {stat.secondaryCtrDeltaPp >= 0
                  ? '+'
                  : ''}{stat.secondaryCtrDeltaPp}
                pp
              {/if}
            </div>
            <p class="text-[8.5px] text-amber-200">{stat.limitations[0]}</p>
          </div>
        {:else if stat.status === 'qualitative-summary'}
          <div class="rounded border border-teal-500/35 bg-teal-950/20 p-2.5 text-slate-200">
            {stat.summary}
          </div>
        {:else}
          <div class="rounded border border-rose-500/40 bg-rose-950/25 p-2.5 text-rose-200">
            {stat.reasons[0]}
          </div>
        {/if}
      </section>

      <!-- 2. Practical Significance Lens & Results Over Time (Sections 19.5 & 21) -->
      <div class="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <section
          class="an-card space-y-2 text-[9.5px] lg:col-span-5"
          aria-label="Practical Significance Lens"
        >
          <div class="flex items-center justify-between">
            <strong class="text-slate-100">Practical Significance Lens</strong>
            <span
              class="an-badge {prac.state === 'meaningful-benefit-supported' &&
              prac.mandatoryGuardrailsSatisfied
                ? 'pos'
                : prac.state === 'invalid' || prac.state === 'possible-meaningful-harm'
                  ? 'crit'
                  : 'comp'}"
              data-practical-state={prac.state}
            >
              {prac.state}
            </span>
          </div>
          <p class="text-slate-200">{prac.summary}</p>
          <div class="text-[8.5px] text-slate-400">
            Pre-Specified MUE:
            <code class="text-teal-300">
              {prac.minimumUsefulEffectPp !== null ? `+${prac.minimumUsefulEffectPp} pp` : 'N/A'}
            </code>
            · Guardrails:
            <code class={prac.mandatoryGuardrailsSatisfied ? 'text-emerald-300' : 'text-rose-300'}>
              {prac.mandatoryGuardrailsSatisfied ? 'Passed' : 'BREACHED / BLOCKED'}
            </code>
          </div>
        </section>

        <section
          class="an-card space-y-2 text-[9.5px] lg:col-span-7"
          aria-label="Results Over Time Accrual"
        >
          <div class="flex items-center justify-between">
            <strong class="text-slate-100">
              Results Over Time (Exploratory Accrual — Never Interim Confirmatory Testing)
            </strong>
            <button
              type="button"
              class="an-btn text-[8.5px]"
              onclick={() => (store.showTimeSeriesTable = !store.showTimeSeriesTable)}
            >
              <Table size={10} />
              <span>{store.showTimeSeriesTable ? 'Compact Cards' : 'Accessible Table'}</span>
            </button>
          </div>

          {#if row.snapshot?.timeSeries && row.snapshot.timeSeries.length > 0}
            <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
              {#each row.snapshot.timeSeries as pt (pt.dayIndex)}
                <div
                  class="rounded border p-1.5 text-[8.5px] {pt.availability === 'missing-gap'
                    ? 'border-dashed border-amber-500/45 bg-amber-950/15 text-amber-200'
                    : 'border-slate-800 bg-slate-950/70 text-slate-200'}"
                  data-timeseries-point={pt.availability}
                >
                  <div class="font-bold">{pt.dateLabel}</div>
                  {#if pt.availability === 'missing-gap'}
                    <div class="font-mono text-[8px]">Missing Gap (Uninterpolated)</div>
                  {:else}
                    <div class="font-mono text-sky-300">A: {pt.cumulativeControlRatePct}%</div>
                    <div class="font-mono text-teal-300">B: {pt.cumulativeTreatmentRatePct}%</div>
                  {/if}
                </div>
              {/each}
            </div>

            {#if store.showTimeSeriesTable}
              <table class="w-full border-collapse text-start font-mono text-[8.5px]">
                <thead>
                  <tr class="border-b border-slate-800 text-slate-400">
                    <th class="py-1">Point</th>
                    <th class="py-1">Period N (A/B)</th>
                    <th class="py-1">Cumul. Rate (A/B)</th>
                    <th class="py-1">Event</th>
                  </tr>
                </thead>
                <tbody>
                  {#each row.snapshot.timeSeries as pt (pt.dayIndex)}
                    <tr class="border-b border-slate-800/60">
                      <td class="py-1">{pt.dateLabel}</td>
                      <td class="py-1">
                        {pt.periodControlAnalyzable ?? 'Gap'} /
                        {pt.periodTreatmentAnalyzable ?? 'Gap'}
                      </td>
                      <td class="py-1">
                        {pt.cumulativeControlRatePct ?? '—'}% vs
                        {pt.cumulativeTreatmentRatePct ?? '—'}%
                      </td>
                      <td class="py-1 font-sans text-slate-400">{pt.protocolEventLabel ?? '—'}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            {/if}
          {:else}
            <p class="text-slate-400">
              Single-window snapshot; period-by-period series is not reported for this run.
            </p>
          {/if}
        </section>
      </div>

      <!-- 3. Replication Forest Plot (Section 29 — Compatible Scale Only, Zero Automatic Pooling!) -->
      <section class="an-card space-y-2 text-[9.5px]" aria-label="Replication Forest Plot">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="inline-flex items-center gap-1 text-slate-100">
            <GitBranch size={13} class="text-purple-400" />
            <span>
              Replication Forest Plot — Metric Axis:
              <code>{store.forestPlotEvaluation.anchorMetric}</code> (pp)
            </span>
          </strong>
          <span class="an-badge crit">Automatic Meta-Analytic Pooling Disabled</span>
        </div>

        <div class="space-y-1.5">
          {#each store.forestPlotEvaluation.compatibleRows as fp (fp.experimentId)}
            <div
              class="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-slate-950/70 px-2.5 py-1.5"
              data-forest-row={fp.experimentId}
            >
              <div>
                <strong class="font-mono text-teal-300">{fp.experimentId}</strong>
                <span class="ms-1 text-slate-300"
                  >{fp.title.replace(`${fp.experimentId} — `, '')}</span
                >
              </div>
              <div class="font-mono text-xs">
                <span class={fp.effectPp < 0 ? 'text-rose-300' : 'text-teal-300'}>
                  {fp.effectPp >= 0 ? '+' : ''}{fp.effectPp.toFixed(2)} pp
                </span>
                <span class="ms-1 text-[9px] text-slate-400">
                  [95% CI: {fp.lowerPp >= 0 ? '+' : ''}{fp.lowerPp.toFixed(2)} to
                  {fp.upperPp >= 0 ? '+' : ''}{fp.upperPp.toFixed(2)} pp]
                </span>
              </div>
            </div>
          {/each}
        </div>

        {#if store.forestPlotEvaluation.excludedRows.length > 0}
          <div class="text-[8.5px] text-amber-200">
            <strong>Excluded from Shared Axis (Incompatible Units / Invalid):</strong>
            {store.forestPlotEvaluation.excludedRows
              .map((e) => `${e.experimentId} (${e.reason})`)
              .slice(0, 3)
              .join(' · ')}
          </div>
        {/if}
      </section>

      <!-- 4. Sensitivity & Robustness Comparison + Disabled Counterfactual Notice (Section 32) -->
      {#if store.selectedV18SensitivityEval.length > 0}
        <section class="an-card space-y-2 text-[9.5px]" aria-label="Sensitivity and Robustness">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-slate-100">
              Sensitivity &amp; Exploratory Subgroup Comparison (Primary Result Never Replaced)
            </strong>
            <span class="an-badge sim">Causal Counterfactual Estimator: Deferred (EXP-DATA-00)</span
            >
          </div>
          <div class="grid grid-cols-1 gap-2 md:grid-cols-3">
            {#each store.selectedV18SensitivityEval as item (item.scenario.id)}
              <div class="an-card-elevated space-y-1">
                <span
                  class="an-badge {item.scenario.role === 'primary-prespecified' ? 'pos' : 'comp'}"
                >
                  {item.scenario.role}
                </span>
                <strong class="block text-slate-100">{item.scenario.label}</strong>
                <div class="font-mono text-teal-300">
                  {item.absDiffPp >= 0 ? '+' : ''}{item.absDiffPp} pp
                  {#if item.ci}
                    [{item.ci.lower} to +{item.ci.upper} pp]
                  {/if}
                </div>
                <p class="text-[8.5px] text-slate-400">{item.scenario.limitation}</p>
              </div>
            {/each}
          </div>
        </section>
      {/if}
    </div>
  {:else if store.experimentWorkbenchMode === 'decision'}
    <!-- ====================================================================== -->
    <!-- DECISION MODE: SCIENTIFIC DECISION GATE, APPLICABILITY ENVELOPE, HANDOFFS -->
    <!-- ====================================================================== -->
    <div class="space-y-3" data-exp-stage="decision">
      <section class="an-card space-y-2.5 text-[9.5px]" aria-label="Scientific Decision Gate">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <Gavel size={14} class="text-teal-400" />
              <span>Authoritative Scientific Decision Gate — {row.record.id}</span>
            </h3>
            <p class="text-[9px] text-slate-400">
              Recommended action:
              <code class="text-teal-300">{row.decisionEligibility.recommendedDecision}</code>.
              Experimental decisions never directly authorize production or publishing.
            </p>
          </div>
          {#if row.staleDecisionCheck.stale}
            <span class="an-badge crit" data-decision-drift-flag="true">
              Decision Flagged for Re-Evaluation (Evidence Drift)
            </span>
          {/if}
        </div>

        <label class="flex flex-col gap-0.5 text-slate-300">
          <span class="text-[8.5px] uppercase"
            >Human Scientific Rationale (Required for Receipt)</span
          >
          <input
            type="text"
            aria-label="Scientific decision rationale"
            class="rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
            value={decisionRationale}
            oninput={(e) => (decisionRationale = e.currentTarget.value)}
          />
        </label>

        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="an-btn primary justify-center"
            data-decision-adopt-btn="true"
            disabled={!row.decisionEligibility.adoptEligible}
            title={row.decisionEligibility.adoptBlockingReasons[0] ?? 'Adopt within reviewed scope'}
            onclick={() => store.recordExperimentScientificDecision('adopt', decisionRationale)}
          >
            {#if !row.decisionEligibility.adoptEligible}<Lock size={10} />{/if}
            <span>Adopt in Scope</span>
          </button>

          <button
            type="button"
            class="an-btn justify-center"
            data-decision-restrict-btn="true"
            onclick={() => store.recordExperimentScientificDecision('restrict', decisionRationale)}
          >
            Restrict Scope
          </button>

          <button
            type="button"
            class="an-btn justify-center"
            onclick={() =>
              store.recordExperimentScientificDecision('request-replication', decisionRationale)}
          >
            Request Replication
          </button>

          <button
            type="button"
            class="an-btn justify-center"
            data-decision-retest-btn="true"
            onclick={() => store.recordExperimentScientificDecision('retest', decisionRationale)}
          >
            Retest / Redesign
          </button>

          <button
            type="button"
            class="an-btn justify-center"
            onclick={() => store.recordExperimentScientificDecision('defer', decisionRationale)}
          >
            Defer
          </button>

          <button
            type="button"
            class="an-btn justify-center"
            onclick={() => store.recordExperimentScientificDecision('reject', decisionRationale)}
          >
            Reject
          </button>
        </div>

        {#if !row.decisionEligibility.adoptEligible}
          <div
            class="rounded border border-amber-500/40 bg-amber-950/25 p-2 text-[9px] text-amber-100"
          >
            <AlertTriangle size={11} class="me-1 inline text-amber-400" />
            <strong>Adopt Within Scope Disabled:</strong>
            {row.decisionEligibility.adoptBlockingReasons.join(' · ')}
          </div>
        {/if}
      </section>

      <!-- Applicability Envelope & Controlled Cross-Module Handoffs (Sections 34 & 41) -->
      <div class="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <section
          class="an-card space-y-2 text-[9.5px] lg:col-span-7"
          aria-label="Applicability Envelope"
        >
          <strong class="text-xs text-slate-100"
            >Applicability Envelope (Anti-Overgeneralization)</strong
          >
          {#if row.applicability}
            {@const env = row.applicability}
            <div class="space-y-1.5 rounded border border-slate-800 bg-slate-950/70 p-2.5">
              <div>
                <strong class="text-teal-300">Supported Scope:</strong>
                <span class="text-slate-200">
                  {env.platformRefs.join(', ')} · {env.contentFormats.join(', ')} ·
                  {env.populationScope}
                </span>
              </div>
              <div>
                <strong class="text-emerald-300">Applicable When:</strong>
                <span class="text-slate-300">{env.applicableConditions.join('; ')}</span>
              </div>
              <div>
                <strong class="text-rose-300">Not Established / Excluded:</strong>
                <span class="text-slate-300">{env.excludedConditions.join('; ')}</span>
              </div>
              <div>
                <strong class="text-amber-300">Invalidated If:</strong>
                <span class="text-slate-300">{env.invalidationConditions.join('; ')}</span>
              </div>
            </div>
          {:else}
            <p class="text-slate-400">
              No Applicability Envelope defined (invalid or rejected interventions cannot establish
              applicable scope).
            </p>
          {/if}
        </section>

        <section
          class="an-card space-y-2 text-[9.5px] lg:col-span-5"
          aria-label="Controlled Cross-Module Handoff Router"
        >
          <div class="flex items-center justify-between">
            <strong class="inline-flex items-center gap-1 text-xs text-slate-100">
              <Send size={12} class="text-sky-400" />
              <span>Controlled Handoffs (9 Destinations)</span>
            </strong>
            <span class="an-badge pos">Preview Only</span>
          </div>
          <p class="text-[8.5px] text-slate-400">
            Routes reviewed decision receipts to Opportunities V16, Learning, Channels, or Studio
            without automatic downstream mutation.
          </p>
          <div class="flex flex-wrap gap-1.5">
            {#each handoffTargets as tgt (tgt.id)}
              <button
                type="button"
                data-exp-handoff-btn={tgt.id}
                class="an-btn justify-center text-[8.5px]"
                onclick={() => store.prepareExperimentCrossModuleHandoff(tgt.id)}
              >
                {tgt.label}
              </button>
            {/each}
          </div>
          <div class="pt-1">
            <CheckCircle2 size={10} class="me-1 inline text-teal-400" />
            <span class="text-[8.5px] text-slate-300">
              Active Handoff Previews in Workspace: {store.workspaceV18Handoffs.length}
            </span>
          </div>
        </section>
      </div>
    </div>
  {/if}
{/if}
