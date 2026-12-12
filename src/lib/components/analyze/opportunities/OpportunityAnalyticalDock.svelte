<script lang="ts">
  import {
    AlertTriangle,
    Calculator,
    ChevronDown,
    ChevronUp,
    Clock,
    Compass,
    ExternalLink,
    FileCheck2,
    FlaskConical,
    GitCompare,
    Network,
    Scale,
    Send,
    ShieldAlert,
    Sparkles,
    Wrench,
  } from 'lucide-svelte';
  import { FUTURE_OPPORTUNITIES_DATA_GATE, type OpportunityDockPanelId } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  const dockTabs: readonly { id: OpportunityDockPanelId; label: string }[] = [
    { id: 'recovery-matrix', label: 'Recovery Matrix' },
    { id: 'hidden-gems', label: 'Hidden Gems' },
    { id: 'outlier-autopsy', label: 'Outlier & Transfer' },
    { id: 'economics', label: 'Economics & Priority' },
    { id: 'sensitivity', label: 'Sensitivity & Assumptions' },
    { id: 'decay', label: 'Opportunity Decay' },
    { id: 'capital-efficiency', label: 'Capital Efficiency' },
    { id: 'validation-readiness', label: 'Validation Readiness' },
    { id: 'voi', label: 'Value of Information' },
    { id: 'substitution', label: 'Substitution & Cost' },
    { id: 'failure-memory', label: 'Failure & Kill Criteria' },
    { id: 'evidence-graph', label: 'Evidence Graph' },
    { id: 'decision-receipts', label: 'Receipts, Feedback & Skills' },
  ];

  let draftComparisonConcept = $state('Existing Episode 02 published packaging (meta-v1 control)');
  let draftDecisionToInform = $state(
    'Whether to commit $2,400 (48h) to wider packaging optimization across 18 episodes.',
  );

  // Portfolio Concentration by Category (Section 24.3)
  let categoryConcentration = $derived.by(() => {
    const total = store.workspaceV16Opportunities.length || 1;
    const map = new Map<string, number>();
    for (const o of store.workspaceV16Opportunities) {
      map.set(o.category, (map.get(o.category) ?? 0) + 1);
    }
    return [...map.entries()].map(([cat, count]) => ({
      category: cat,
      count,
      sharePct: Number(((count / total) * 100).toFixed(1)),
    }));
  });
</script>

<section
  class="an-card space-y-2.5"
  aria-label="Opportunities V16 Collapsible Contextual Analytical Dock"
>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex items-center gap-2">
      <Compass size={14} class="text-sky-400" />
      <h3 class="text-xs font-bold text-slate-100">
        Contextual Analytical Dock — {dockTabs.find(
          (t) => t.id === store.activeOpportunityDockPanel,
        )?.label}
      </h3>
      <span class="an-badge sim">Progressive Disclosure · 13 Decision Lenses</span>
    </div>

    <button
      type="button"
      class="an-btn"
      aria-expanded={store.opportunityDockOpen}
      onclick={() => (store.opportunityDockOpen = !store.opportunityDockOpen)}
    >
      {#if store.opportunityDockOpen}
        <ChevronUp size={12} />
        <span>Collapse Dock</span>
      {:else}
        <ChevronDown size={12} />
        <span>Expand Dock</span>
      {/if}
    </button>
  </div>

  {#if store.opportunityDockOpen}
    <div
      class="flex flex-wrap gap-1 border-t border-slate-800/80 pt-2"
      role="tablist"
      aria-label="Opportunities contextual analytical dock panels"
    >
      {#each dockTabs as tab (tab.id)}
        <button
          type="button"
          role="tab"
          data-opp-dock={tab.id}
          aria-selected={store.activeOpportunityDockPanel === tab.id}
          class="an-btn text-[9.5px] {store.activeOpportunityDockPanel === tab.id ? 'primary' : ''}"
          onclick={() => (store.activeOpportunityDockPanel = tab.id)}
        >
          {tab.label}
        </button>
      {/each}
    </div>

    <div class="border-t border-slate-800/80 pt-2.5 text-[10px]">
      {#if store.activeOpportunityDockPanel === 'recovery-matrix'}
        <!-- 1. CONTENT RECOVERY MATRIX (Section 14.1) -->
        <div class="space-y-2" data-dock-view="recovery-matrix">
          <p class="text-[9.5px] text-slate-400">
            Compares <strong>Exposure (Impressions vs. Matched Baseline)</strong> against
            <strong>Viewing Performance (APV% vs. Matched Baseline)</strong>. CTR is kept strictly
            separate from Exposure, and records with missing baselines remain unclassifiable.
          </p>
          <div class="grid grid-cols-1 gap-2 md:grid-cols-2">
            {#each store.classifiedRecoveryCandidates as item (item.candidate.id)}
              <div
                class="an-card-elevated space-y-1"
                data-recovery-quad={item.classification.quadrant}
              >
                <div class="flex items-center justify-between gap-1">
                  <strong class="text-slate-100">{item.candidate.publicationTitle}</strong>
                  <span
                    class="an-badge {item.classification.quadrant === 'hidden-gem'
                      ? 'pos'
                      : item.classification.quadrant === 'not-classifiable'
                        ? 'crit'
                        : 'comp'}"
                  >
                    {item.classification.quadrant}
                  </span>
                </div>
                <p class="text-[9.5px] text-slate-300">{item.classification.summary}</p>
                <div class="flex flex-wrap gap-2 font-mono text-[9px] text-teal-300">
                  <span>
                    Exposure Δ: {item.classification.exposureDeltaPct !== null
                      ? `${item.classification.exposureDeltaPct}%`
                      : 'Unavailable'}
                  </span>
                  <span>
                    Viewing Δ: {item.classification.viewingDeltaPp !== null
                      ? `${item.classification.viewingDeltaPp >= 0 ? '+' : ''}${item.classification.viewingDeltaPp} pp`
                      : 'Unavailable'}
                  </span>
                  <span>
                    CTR: {item.candidate.observedCtrPct !== null
                      ? `${item.candidate.observedCtrPct}% vs ${item.candidate.matchedBaselineCtrPct}%`
                      : 'Unavailable'}
                  </span>
                </div>
              </div>
            {/each}
          </div>
        </div>
      {:else if store.activeOpportunityDockPanel === 'hidden-gems'}
        <!-- 2. HIDDEN GEMS EXPLORER (Section 14.2 — OPP-024 Exact Reference) -->
        <div class="space-y-2" data-dock-view="hidden-gems">
          {#each store.classifiedRecoveryCandidates.filter((c) => c.classification.quadrant === 'hidden-gem') as gem (gem.candidate.id)}
            <div class="an-card-elevated space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <strong class="text-xs text-teal-300">{gem.candidate.publicationTitle}</strong>
                <span class="an-badge comp">Evidence Status: Preliminary (Not Proven)</span>
              </div>
              <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div class="rounded border border-slate-800 bg-slate-950/70 p-2">
                  <div class="text-[8.5px] text-slate-400 uppercase">Observed CTR</div>
                  <div class="font-mono text-sm font-bold text-amber-300">
                    {gem.candidate.observedCtrPct}%
                  </div>
                  <div class="text-[9px] text-slate-400">
                    Matched: {gem.candidate.matchedBaselineCtrPct}%
                  </div>
                </div>
                <div class="rounded border border-slate-800 bg-slate-950/70 p-2">
                  <div class="text-[8.5px] text-slate-400 uppercase">Observed Avg Viewed</div>
                  <div class="font-mono text-sm font-bold text-teal-300">
                    {gem.candidate.observedAvgPctViewed}%
                  </div>
                  <div class="text-[9px] text-slate-400">
                    Matched: {gem.candidate.matchedBaselineAvgPctViewed}%
                  </div>
                </div>
                <div class="rounded border border-slate-800 bg-slate-950/70 p-2">
                  <div class="text-[8.5px] text-slate-400 uppercase">Reusable Assets</div>
                  <div class="font-mono text-[10px] text-sky-300">
                    {gem.candidate.reusableAssetIds.join(', ')}
                  </div>
                  <div class="text-[9px] text-slate-400">{gem.candidate.rightsNote}</div>
                </div>
                <div class="rounded border border-slate-800 bg-slate-950/70 p-2">
                  <div class="text-[8.5px] text-slate-400 uppercase">Est. Effort</div>
                  <div class="font-mono text-sm font-bold text-slate-100">
                    {gem.candidate.estimatedEffortHours}h
                  </div>
                  <div class="text-[9px] text-slate-400">Validation prep</div>
                </div>
              </div>
              <p class="text-[9.5px] text-slate-200">
                <strong>Traffic Context &amp; Alternative Explanation:</strong>
                {gem.candidate.trafficMixNote}
              </p>
              <p class="text-[9.5px] text-teal-300">
                <strong>Required Next Step:</strong>
                {gem.candidate.validationRequirement}
              </p>
            </div>
          {/each}
        </div>
      {:else if store.activeOpportunityDockPanel === 'outlier-autopsy'}
        <!-- 3. OUTLIER AUTOPSY & FORMAT TRANSFERABILITY (Section 15) -->
        <div class="grid grid-cols-1 gap-3 lg:grid-cols-2" data-dock-view="outlier-autopsy">
          <div class="space-y-2">
            <strong class="text-slate-100">Outlier Autopsy &amp; Survivorship Bias Check</strong>
            {#each store.data.v16Opportunities.outlierAutopsies.filter((a) => a.workspaceId === store.activeWorkspace.id) as aut (aut.id)}
              <div class="an-card-elevated space-y-1 text-[9.5px]">
                <div class="flex items-center justify-between">
                  <strong class="text-teal-300">{aut.publicationTitle}</strong>
                  <span class="an-badge pos">{aut.repeatabilityVerdict}</span>
                </div>
                <p class="text-slate-200">{aut.persistenceSummary}</p>
                <p class="text-slate-300">
                  <strong>Context:</strong>
                  {aut.productionCharacteristics}
                </p>
                <p class="text-amber-200">
                  <strong>Survivorship Guard:</strong>
                  {aut.selectionAndSurvivorshipBiasNotes[0]}
                </p>
              </div>
            {/each}
          </div>

          <div class="space-y-2">
            <strong class="text-slate-100">Cross-Format / Platform Transferability</strong>
            {#each store.data.v16Opportunities.transferabilityRecords.filter((t) => t.workspaceId === store.activeWorkspace.id) as trf (trf.id)}
              <div class="an-card-elevated space-y-1 text-[9.5px]">
                <div class="flex items-center justify-between">
                  <strong class="text-sky-300">
                    {trf.sourceFormatPlatform} → {trf.targetFormatPlatform}
                  </strong>
                  <span class="an-badge comp">{trf.transferStatus}</span>
                </div>
                <p class="text-slate-300">{trf.audienceDifferenceSummary}</p>
                <p class="text-amber-200">
                  <strong>Meaning-Loss Risk ({trf.meaningPreservationRisk}):</strong>
                  {trf.formatConstraintSummary}
                </p>
                <p class="text-teal-300"><strong>Validation:</strong> {trf.requiredValidation}</p>
              </div>
            {/each}
          </div>
        </div>
      {:else if store.activeOpportunityDockPanel === 'economics'}
        <!-- 4. OPPORTUNITY ECONOMICS SIMULATOR & TRANSPARENT PRIORITY WEIGHTS (Sections 17 & 19) -->
        <div class="grid grid-cols-1 gap-3 xl:grid-cols-12" data-dock-view="economics">
          <div class="an-card-elevated space-y-2.5 xl:col-span-7">
            <div class="flex flex-wrap items-center justify-between gap-1.5">
              <strong class="inline-flex items-center gap-1 text-slate-100">
                <Calculator size={13} class="text-teal-400" />
                <span>
                  Opportunity Economics Simulator ({store.selectedV16Row?.opportunity.id})
                </span>
              </strong>
              <div class="flex gap-1">
                {#each ['conservative', 'base', 'optimistic', 'custom'] as modeKey (modeKey)}
                  <button
                    type="button"
                    class="an-btn text-[9px] {store.selectedEconomicsMode === modeKey
                      ? 'primary'
                      : ''}"
                    onclick={() =>
                      (store.selectedEconomicsMode = modeKey as
                        'conservative' | 'base' | 'optimistic' | 'custom')}
                  >
                    {modeKey}
                  </button>
                {/each}
              </div>
            </div>

            {#if store.selectedEconomicsMode === 'custom'}
              <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <label class="flex flex-col gap-0.5 text-[9px] text-slate-400">
                  <span>Baseline Views</span>
                  <input
                    type="number"
                    class="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
                    value={store.customEconomicsInput.baselineViews}
                    oninput={(e) =>
                      (store.customEconomicsInput = {
                        ...store.customEconomicsInput,
                        baselineViews: Number(e.currentTarget.value),
                      })}
                  />
                </label>
                <label class="flex flex-col gap-0.5 text-[9px] text-slate-400">
                  <span>Hypothetical Lift (%)</span>
                  <input
                    type="number"
                    class="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
                    value={store.customEconomicsInput.hypotheticalLiftPct}
                    oninput={(e) =>
                      (store.customEconomicsInput = {
                        ...store.customEconomicsInput,
                        hypotheticalLiftPct: Number(e.currentTarget.value),
                      })}
                  />
                </label>
                <label class="flex flex-col gap-0.5 text-[9px] text-slate-400">
                  <span>RPM ($)</span>
                  <input
                    type="number"
                    class="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
                    value={store.customEconomicsInput.revenuePerThousandViews}
                    oninput={(e) =>
                      (store.customEconomicsInput = {
                        ...store.customEconomicsInput,
                        revenuePerThousandViews: Number(e.currentTarget.value),
                      })}
                  />
                </label>
                <label class="flex flex-col gap-0.5 text-[9px] text-slate-400">
                  <span>Production Hours</span>
                  <input
                    type="number"
                    class="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
                    value={store.customEconomicsInput.productionHours}
                    oninput={(e) =>
                      (store.customEconomicsInput = {
                        ...store.customEconomicsInput,
                        productionHours: Number(e.currentTarget.value),
                      })}
                  />
                </label>
                <label class="flex flex-col gap-0.5 text-[9px] text-slate-400">
                  <span>Time Value ($/h)</span>
                  <input
                    type="number"
                    class="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
                    value={store.customEconomicsInput.timeValuePerHour}
                    oninput={(e) =>
                      (store.customEconomicsInput = {
                        ...store.customEconomicsInput,
                        timeValuePerHour: Number(e.currentTarget.value),
                      })}
                  />
                </label>
                <label class="flex flex-col gap-0.5 text-[9px] text-slate-400">
                  <span>Cash Expenses ($)</span>
                  <input
                    type="number"
                    class="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
                    value={store.customEconomicsInput.additionalCashExpenses}
                    oninput={(e) =>
                      (store.customEconomicsInput = {
                        ...store.customEconomicsInput,
                        additionalCashExpenses: Number(e.currentTarget.value),
                      })}
                  />
                </label>
              </div>
            {/if}

            {#if store.selectedOpportunityEconomicsResult.status === 'ok'}
              {@const out = store.selectedOpportunityEconomicsResult.value}
              <div
                class="grid grid-cols-2 gap-2 sm:grid-cols-4"
                data-econ-net-value={out.incrementalNetValue}
              >
                <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
                  <div class="text-[8px] text-slate-400 uppercase">Additional Views</div>
                  <div class="font-mono text-xs font-bold text-slate-100">
                    +{out.additionalViews.toLocaleString()}
                  </div>
                  <div class="text-[8.5px] text-teal-300">Rev: +${out.additionalRevenue}</div>
                </div>
                <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
                  <div class="text-[8px] text-slate-400 uppercase">Economic Cost</div>
                  <div class="font-mono text-xs font-bold text-slate-100">
                    ${out.estimatedEconomicCost.toLocaleString()}
                  </div>
                  <div class="text-[8.5px] text-slate-400">
                    Time ${out.timeCost} + Cash ${out.cashExpenses}
                  </div>
                </div>
                <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
                  <div class="text-[8px] text-slate-400 uppercase">Incremental Net Value</div>
                  <div
                    class="font-mono text-xs font-bold {out.incrementalNetValue < 0
                      ? 'text-rose-300'
                      : 'text-teal-300'}"
                  >
                    {out.incrementalNetValue < 0 ? '-' : '+'}${Math.abs(
                      out.incrementalNetValue,
                    ).toLocaleString()}
                  </div>
                  <div class="text-[8.5px] text-slate-400">
                    ROI: {out.roiPct !== null ? `${out.roiPct}%` : 'Unavailable'} · $/h:
                    {out.netValuePerHour !== null ? `$${out.netValuePerHour}` : '—'}
                  </div>
                </div>
                <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
                  <div class="text-[8px] text-slate-400 uppercase">Break-Even Lift</div>
                  <div class="font-mono text-xs font-bold text-amber-300">
                    {out.breakEvenLiftPct !== null ? `+${out.breakEvenLiftPct}%` : 'Unavailable'}
                  </div>
                  <div class="text-[8.5px] text-slate-400">
                    {out.breakEvenAdditionalViews !== null
                      ? `${Math.round(out.breakEvenAdditionalViews).toLocaleString()} views`
                      : '—'}
                  </div>
                </div>
              </div>
              <p class="text-[9px] text-amber-200">
                Hypothetical scenario under explicit assumptions — never a financial forecast.
              </p>
            {:else if 'reasons' in store.selectedOpportunityEconomicsResult}
              <div class="rounded border border-rose-500/40 bg-rose-950/25 p-2 text-rose-200">
                {store.selectedOpportunityEconomicsResult.reasons[0]}
              </div>
            {/if}
          </div>

          <!-- Transparent Priority Policy Inspector & Weight Controls -->
          <div class="an-card-elevated space-y-2 xl:col-span-5">
            <div class="flex items-center justify-between">
              <strong class="text-slate-100">Transparent Priority Policy (MCDA)</strong>
              <code class="text-[9px] text-teal-300">
                {store.activeV16Policy?.id}@{store.activeV16Policy?.revisionId}
              </code>
            </div>

            {#if store.activeV16Policy}
              <div class="space-y-1.5">
                {#each store.activeV16Policy.criteria as crit (crit.id)}
                  <label class="flex items-center justify-between gap-2 text-[9.5px]">
                    <span class="text-slate-200">{crit.label} ({crit.weight}%)</span>
                    <input
                      type="range"
                      min="5"
                      max="60"
                      step="5"
                      aria-label={`Adjust weight for ${crit.label}`}
                      value={crit.weight}
                      onchange={(e) =>
                        store.updatePriorityCriterionWeight(crit.id, Number(e.currentTarget.value))}
                    />
                  </label>
                {/each}
              </div>
            {/if}

            {#if store.selectedV16Row?.priority.status === 'rankable'}
              <div class="border-t border-slate-800 pt-1.5 text-[9px] text-slate-300">
                {#each store.selectedV16Row.priority.contributions as c (c.criterionId)}
                  <div class="flex justify-between font-mono">
                    <span>{c.label} ({c.rawScore} × {c.normalizedWeight}%):</span>
                    <span class="text-teal-300">+{c.contribution}</span>
                  </div>
                {/each}
                <p class="mt-1 text-amber-200">
                  {store.selectedV16Row.priority.nonProbabilityDisclaimer}
                </p>
              </div>
            {:else if store.selectedV16Row && 'reasons' in store.selectedV16Row.priority}
              <p class="text-[9px] text-rose-300">{store.selectedV16Row.priority.reasons[0]}</p>
            {/if}
          </div>
        </div>
      {:else if store.activeOpportunityDockPanel === 'sensitivity'}
        <!-- 5. SENSITIVITY GRID & ASSUMPTION LEDGER (Section 25) -->
        <div class="grid grid-cols-1 gap-3 lg:grid-cols-2" data-dock-view="sensitivity">
          <div class="an-card-elevated space-y-1.5">
            <strong class="text-slate-100">
              Lift × Effort Sensitivity Grid (Deterministic Scenarios — Not Probabilities)
            </strong>
            <div class="grid grid-cols-3 gap-1.5 font-mono text-[9.5px]">
              {#each store.selectedOpportunitySensitivityGrid as cell (`${cell.liftPct}-${cell.effortMultiplier}`)}
                <div class="rounded border border-slate-800 bg-slate-950/70 p-1.5">
                  <div class="text-[8.5px] text-slate-400">
                    +{cell.liftPct}% lift · {cell.hours}h
                  </div>
                  <div
                    class="font-bold {(cell.netValue ?? 0) < 0 ? 'text-rose-300' : 'text-teal-300'}"
                  >
                    {cell.netValue !== null
                      ? `${cell.netValue < 0 ? '-' : '+'}$${Math.abs(cell.netValue)}`
                      : '—'}
                  </div>
                </div>
              {/each}
            </div>
          </div>

          <div class="an-card-elevated space-y-1.5">
            <strong class="text-slate-100">Scenario Assumption Ledger</strong>
            {#each store.data.v16Opportunities.assumptions.filter((a) => a.workspaceId === store.activeWorkspace.id) as assm (assm.id)}
              <div class="rounded border border-slate-800 bg-slate-950/65 p-2 text-[9.5px]">
                <div class="flex justify-between">
                  <code class="text-teal-300">{assm.id}</code>
                  <span class="an-badge pos">{assm.reviewStatus}</span>
                </div>
                <p class="mt-0.5 text-slate-200">{assm.description}</p>
                <div class="text-[8.5px] text-slate-400">
                  Value: {assm.currentValueLabel} · Source: {assm.source}
                </div>
              </div>
            {/each}
          </div>
        </div>
      {:else if store.activeOpportunityDockPanel === 'decay'}
        <!-- 6. OPPORTUNITY DECAY (Section 25.2) -->
        <div class="space-y-2" data-dock-view="decay">
          {#if store.selectedOpportunityDecay}
            {@const dec = store.selectedOpportunityDecay}
            <div class="an-card-elevated space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <strong class="inline-flex items-center gap-1 text-slate-100">
                  <Clock size={13} class="text-sky-400" />
                  <span>Decay Profile: {dec.opportunityId} ({dec.decayKind})</span>
                </strong>
                <span class="an-badge comp">Evidence Freshness: {dec.evidenceFreshness}</span>
              </div>
              <p class="text-[9.5px] text-slate-300">{dec.relevanceWindowSummary}</p>
              <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {#each dec.scenarioHorizonCheckpoints as cp (cp.horizonLabel)}
                  <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
                    <div class="text-[9px] font-semibold text-slate-200">{cp.horizonLabel}</div>
                    <div class="font-mono text-sm font-bold text-teal-300">
                      {cp.hypotheticalRetainedValueRatioPct ?? '—'}% retained
                    </div>
                    <div class="text-[8.5px] text-slate-400">{cp.assumptionNote}</div>
                  </div>
                {/each}
              </div>
              <p class="text-[9px] text-amber-200">{dec.limitations[0]}</p>
            </div>
          {/if}
        </div>
      {:else if store.activeOpportunityDockPanel === 'capital-efficiency'}
        <!-- 7. MULTI-OBJECTIVE CREATIVE CAPITAL EFFICIENCY & CONCENTRATION (Sections 18 & 24.3) -->
        <div class="grid grid-cols-1 gap-3 lg:grid-cols-2" data-dock-view="capital-efficiency">
          <div class="an-card-elevated space-y-1.5">
            <strong class="text-slate-100">
              Hypothetical Creative Capital Efficiency (Quality Held Non-Negotiable)
            </strong>
            {#each store.evaluatedV16Portfolio as r (r.opportunity.id)}
              {@const hrs = r.feasibility?.estimatedEffortHours ?? null}
              {@const val = r.valueEstimate?.baseScenarioValue ?? null}
              <div
                class="flex items-center justify-between border-b border-slate-800/70 py-1 text-[9.5px]"
              >
                <span class="text-slate-200">
                  <strong>{r.opportunity.id}</strong> · {r.opportunity.strategicObjectiveLabel}
                </span>
                <span class="font-mono text-teal-300">
                  {hrs && hrs > 0 && val !== null && r.valueEstimate?.currency === 'USD'
                    ? `${(val / hrs).toFixed(1)} USD/h`
                    : 'Non-comparable / N/A'}
                </span>
              </div>
            {/each}
          </div>

          <div class="an-card-elevated space-y-1.5">
            <strong class="text-slate-100">
              Portfolio Category Concentration (Denominator: {store.workspaceV16Opportunities
                .length} Candidates)
            </strong>
            {#each categoryConcentration as cc (cc.category)}
              <div class="flex items-center justify-between text-[9.5px]">
                <span class="capitalize text-slate-300">{cc.category}</span>
                <span class="font-mono text-sky-300">{cc.count} ({cc.sharePct}%)</span>
              </div>
            {/each}
          </div>
        </div>
      {:else if store.activeOpportunityDockPanel === 'validation-readiness'}
        <!-- 8. VALIDATION READINESS PASSPORT & VAL-024 BUILDER (Sections 20 & 22) -->
        <div class="grid grid-cols-1 gap-3 xl:grid-cols-12" data-dock-view="validation-readiness">
          {#if store.selectedV16Row?.readinessRaw && store.selectedV16Row.readinessEval}
            {@const rd = store.selectedV16Row.readinessRaw}
            {@const ev = store.selectedV16Row.readinessEval}
            <div class="an-card-elevated space-y-2 xl:col-span-7">
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <strong class="inline-flex items-center gap-1 text-slate-100">
                  <FlaskConical size={13} class="text-teal-400" />
                  <span>
                    Validation Readiness Passport — {store.selectedV16Row.opportunity.id}
                  </span>
                </strong>
                <span
                  class="an-badge comp"
                  data-readiness-ratio={`${ev.passedChecksCount}/${ev.totalChecksCount}`}
                >
                  {ev.effectiveStatus} ({ev.passedChecksCount} / {ev.totalChecksCount} checks)
                </span>
              </div>

              <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {#each rd.checks as chk (chk.id)}
                  <div class="rounded border border-slate-800 bg-slate-950/70 p-1.5 text-[9px]">
                    <div class="flex items-center justify-between">
                      <strong class="text-slate-100">{chk.label}</strong>
                      <span class="an-badge {chk.passed ? 'pos' : 'crit'}">
                        {chk.passed ? 'Pass' : 'Resolve'}
                      </span>
                    </div>
                    <p class="mt-0.5 text-slate-400">{chk.description}</p>
                  </div>
                {/each}
              </div>

              <div class="rounded border border-teal-500/35 bg-teal-950/20 p-2 text-[9.5px]">
                <strong class="text-teal-300">Minimum Viable Validation:</strong>
                <p class="mt-0.5 text-slate-200">{rd.minimumViableValidation}</p>
              </div>
            </div>

            <div class="an-card-elevated space-y-2 xl:col-span-5">
              <strong class="text-slate-100">
                Opportunity-to-Experiment Contract ({store.selectedOpportunityValidationProposal
                  ?.id ?? 'New Draft'})
              </strong>
              {#if store.selectedOpportunityValidationProposal}
                {@const vp = store.selectedOpportunityValidationProposal}
                <div
                  class="space-y-1 rounded border border-slate-800 bg-slate-950/70 p-2 text-[9px]"
                >
                  <div class="flex justify-between">
                    <code class="font-bold text-teal-300">{vp.id}@{vp.revisionId}</code>
                    <span class="an-badge comp">{vp.status}</span>
                  </div>
                  <p class="text-slate-200"><strong>Hypothesis:</strong> {vp.hypothesis}</p>
                  <p class="text-slate-300">
                    <strong>Primary Metric:</strong>
                    <code>{vp.candidatePrimaryMetricRef?.entityId}</code> ·
                    <strong>Decision:</strong>
                    {vp.decisionToInform}
                  </p>
                </div>
              {/if}

              <div class="space-y-1.5">
                <input
                  type="text"
                  aria-label="Validation comparison control concept"
                  class="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[9.5px] text-slate-100"
                  value={draftComparisonConcept}
                  oninput={(e) => (draftComparisonConcept = e.currentTarget.value)}
                />
                <div class="flex gap-1.5">
                  <button
                    type="button"
                    class="an-btn"
                    onclick={() =>
                      store.buildOrRefreshValidationProposal(
                        draftComparisonConcept,
                        draftDecisionToInform,
                      )}
                  >
                    Build / Refresh Proposal
                  </button>
                  <button
                    type="button"
                    class="an-btn primary"
                    onclick={() => store.prepareOpportunityBridgeHandoff('experiments')}
                  >
                    <Send size={11} />
                    <span>Handoff to Experiments</span>
                  </button>
                </div>
              </div>
            </div>
          {:else}
            <p class="text-slate-400">
              No Validation Readiness Passport recorded for selected opportunity.
            </p>
          {/if}
        </div>
      {:else if store.activeOpportunityDockPanel === 'voi'}
        <!-- 9. VALUE OF INFORMATION (VoI) LENS (Section 21 & Prompt 4.1: $2,400 vs $180 = 7.5%!) -->
        <div class="space-y-2" data-dock-view="voi">
          {#if store.selectedOpportunityVoI}
            {@const voi = store.selectedOpportunityVoI}
            <div class="an-card-elevated space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <strong class="inline-flex items-center gap-1 text-slate-100">
                  <Scale size={13} class="text-purple-400" />
                  <span>Value of Information Lens — {voi.input.opportunityId}</span>
                </strong>
                <span class="an-badge ai">{voi.eval.qualitativeClassification}</span>
              </div>

              <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
                  <div class="text-[8.5px] text-slate-400 uppercase">Full Implementation Cost</div>
                  <div class="font-mono text-base font-bold text-slate-100">
                    ${voi.input.fullImplementationCostUsd?.toLocaleString() ?? '—'}
                  </div>
                  <div class="text-[9px] text-rose-300">Commit before resolving uncertainty</div>
                </div>
                <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
                  <div class="text-[8.5px] text-slate-400 uppercase">Limited Validation Cost</div>
                  <div class="font-mono text-base font-bold text-teal-300">
                    ${voi.input.limitedValidationCostUsd?.toLocaleString() ?? '—'}
                  </div>
                  <div class="text-[9px] text-teal-200">
                    {voi.eval.validationToFullCostRatioPct ?? '—'}% of full implementation cost
                  </div>
                </div>
                <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
                  <div class="text-[8.5px] text-slate-400 uppercase">Decision Mode</div>
                  <div class="font-mono text-xs font-bold text-sky-300">{voi.eval.mode}</div>
                  {#if voi.eval.illustrativeEvsiUsd !== null}
                    <div class="text-[9px] text-slate-300">
                      Illustrative EVSI: ${voi.eval.illustrativeEvsiUsd} (Net: ${voi.eval
                        .netValueOfValidationUsd})
                    </div>
                  {:else}
                    <div class="text-[9px] text-slate-400">Zero fabricated probabilities</div>
                  {/if}
                </div>
              </div>
              <p class="text-[9.5px] text-slate-200">{voi.eval.rationale}</p>
            </div>
          {/if}
        </div>
      {:else if store.activeOpportunityDockPanel === 'substitution'}
        <!-- 10. OPPORTUNITY SUBSTITUTION EXPLORER (Section 24.1 — Includes Explicit No-Action!) -->
        <div class="space-y-2" data-dock-view="substitution">
          <div class="flex items-center justify-between">
            <strong class="inline-flex items-center gap-1 text-slate-100">
              <GitCompare size={13} class="text-teal-400" />
              <span>Alternative Interventions &amp; No-Action Baseline Comparison</span>
            </strong>
            <span class="an-badge comp">Never Claims Equivalent Outcomes Without Evidence</span>
          </div>
          <div class="grid grid-cols-1 gap-2 md:grid-cols-2">
            {#each store.selectedOpportunitySubstitutions as sub (sub.id)}
              <div
                class="an-card-elevated space-y-1 text-[9.5px] {sub.isNoActionBaseline
                  ? 'border border-dashed border-slate-600'
                  : ''}"
              >
                <div class="flex items-center justify-between gap-1">
                  <strong class="text-slate-100">{sub.label}</strong>
                  <span class="font-mono text-teal-300">
                    {sub.estimatedEffortHours}h · ${sub.cashExpenseUsd}
                  </span>
                </div>
                <p class="text-slate-300">{sub.potentialValueSummary}</p>
                <div class="flex flex-wrap gap-1.5 text-[8.5px] text-slate-400">
                  <span>Evidence: <code>{sub.evidenceAdequacy}</code></span>
                  <span>Rights: <code>{sub.rightsStatus}</code></span>
                  <span>Reversibility: <code>{sub.reversibility}</code></span>
                </div>
              </div>
            {/each}
          </div>
        </div>
      {:else if store.activeOpportunityDockPanel === 'failure-memory'}
        <!-- 11. FAILURE MEMORY & OPPORTUNITY KILL CRITERIA (Section 26) -->
        <div class="grid grid-cols-1 gap-3 lg:grid-cols-2" data-dock-view="failure-memory">
          <div class="space-y-2">
            <strong class="inline-flex items-center gap-1 text-slate-100">
              <ShieldAlert size={13} class="text-amber-400" />
              <span>Failure Memory Registry (Reopening Guard Active)</span>
            </strong>
            {#each store.selectedOpportunityFailureMemories as fm (fm.id)}
              <div class="an-card-elevated space-y-1 text-[9.5px]">
                <div class="flex items-center justify-between">
                  <strong class="text-rose-200">{fm.title}</strong>
                  <span class="an-badge crit">{fm.recordKind}</span>
                </div>
                <p class="text-slate-200"><strong>Outcome:</strong> {fm.outcomeSummary}</p>
                <p class="text-slate-300"><strong>Similarity:</strong> {fm.similarityToCurrent}</p>
                <p class="text-amber-200">
                  <strong>Reopen Requirement:</strong>
                  {fm.newEvidenceRequiredToReopen}
                </p>
              </div>
            {/each}
          </div>

          <div class="space-y-2">
            <strong class="text-slate-100">Versioned Opportunity Kill Criteria</strong>
            {#each store.data.v16Opportunities.killCriteria.filter((k) => k.workspaceId === store.activeWorkspace.id) as kc (kc.id)}
              <div class="an-card-elevated space-y-1 text-[9.5px]">
                <div class="flex items-center justify-between">
                  <code class="text-teal-300">{kc.opportunityId} · {kc.category}</code>
                  <span class="an-badge {kc.triggered ? 'crit' : 'pos'}">
                    {kc.triggered ? 'TRIGGERED' : 'Monitoring'}
                  </span>
                </div>
                <p class="text-slate-200">{kc.conditionLabel}</p>
                {#if kc.triggerDetail}
                  <p class="text-rose-300">{kc.triggerDetail}</p>
                {/if}
              </div>
            {/each}
          </div>
        </div>
      {:else if store.activeOpportunityDockPanel === 'evidence-graph'}
        <!-- 12. READ-ONLY OPPORTUNITY EVIDENCE GRAPH (Section 27 — Creative Workflows Owns Authoring!) -->
        <div class="space-y-2" data-dock-view="evidence-graph">
          {#if store.selectedOpportunityEvidenceGraph}
            {@const graph = store.selectedOpportunityEvidenceGraph}
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="inline-flex items-center gap-1 text-slate-100">
                <Network size={13} class="text-teal-400" />
                <span>
                  Read-Only Opportunity Provenance Graph ({graph.nodes.length} Canonical Nodes ·
                  {graph.edges.length} Typed Edges)
                </span>
              </strong>
              <span class="an-badge sim"
                >Read-Only Provenance · Creative Workflows Owns Graph Authoring</span
              >
            </div>
            <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {#each graph.nodes as node (node.id)}
                <div class="an-card-elevated space-y-0.5 text-[9px]">
                  <div class="flex items-center justify-between">
                    <span class="an-badge comp">{node.kind}</span>
                    <span class="text-teal-300">{node.state}</span>
                  </div>
                  <strong class="block text-slate-100">{node.label}</strong>
                  <code class="text-[8px] text-slate-400">{node.refLabel}</code>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      {:else}
        <!-- 13. DECISION RECEIPTS, VALIDATION FEEDBACK LOOP & SKILLS MAP (Sections 23, 30.12 & 33) -->
        <div class="space-y-3" data-dock-view="decision-receipts">
          <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div class="space-y-1.5">
              <strong class="inline-flex items-center gap-1 text-slate-100">
                <FileCheck2 size={13} class="text-teal-400" />
                <span>
                  Append-Only Decision Receipts ({store.workspaceDecisionReceipts.length})
                </span>
              </strong>
              {#each store.workspaceDecisionReceipts as rec (rec.id)}
                <div class="an-card-elevated space-y-1 text-[9.5px]" data-receipt-id={rec.id}>
                  <div class="flex items-center justify-between">
                    <strong class="text-teal-300">
                      {rec.id} · {rec.opportunityRef.entityId}@{rec.opportunityRef.revisionId}
                    </strong>
                    <span class="an-badge pos">{rec.decision}</span>
                  </div>
                  <p class="text-slate-200">{rec.rationale}</p>
                  <div class="text-[8.5px] text-slate-400">
                    By {rec.decidedBy} at {rec.decidedAt} · Policy {rec.policyRef.entityId}@{rec
                      .policyRef.revisionId}
                  </div>
                </div>
              {/each}
            </div>

            <div class="space-y-1.5">
              <strong class="inline-flex items-center gap-1 text-slate-100">
                <Sparkles size={13} class="text-purple-400" />
                <span>Validation Feedback Loop (Read-Only from Experiments)</span>
              </strong>
              {#each store.data.v16Opportunities.validationResults.filter((vr) => vr.workspaceId === store.activeWorkspace.id) as vr (vr.id)}
                <div
                  class="an-card-elevated space-y-0.5 text-[9.5px]"
                  data-val-feedback={vr.outcome}
                >
                  <div class="flex items-center justify-between">
                    <strong class="text-slate-100">{vr.testedIntervention}</strong>
                    <span
                      class="an-badge {vr.outcome === 'supported'
                        ? 'pos'
                        : vr.outcome === 'not-supported' || vr.outcome === 'invalid'
                          ? 'crit'
                          : 'comp'}"
                    >
                      {vr.outcome}
                    </span>
                  </div>
                  <p class="text-slate-300">{vr.guardrailSummary}</p>
                  <p class="text-[8.5px] text-amber-200">{vr.limitations[0]}</p>
                </div>
              {/each}
            </div>
          </div>

          <div class="border-t border-slate-800/80 pt-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="inline-flex items-center gap-1 text-[10.5px] text-slate-100">
                <Wrench size={12} class="text-sky-400" />
                <span>
                  Contextual Skills Map References ({store.opportunityCandidateSkills.length} Skills ·
                  {store.opportunityScripts.length} Verified Script Contracts)
                </span>
              </strong>
              <div class="flex items-center gap-2">
                <span class="an-badge sim">
                  <AlertTriangle size={10} />
                  <span>Deferred Gate: {FUTURE_OPPORTUNITIES_DATA_GATE.gateId}</span>
                </span>
                <a
                  href="/ai-system"
                  class="inline-flex items-center gap-1 text-[9.5px] text-sky-300 hover:underline"
                >
                  <span>AI System</span>
                  <ExternalLink size={10} />
                </a>
              </div>
            </div>
            <div class="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {#each store.opportunityCandidateSkills as sk (sk.requestedId)}
                <div class="an-card-elevated space-y-0.5 text-[9px]">
                  <div class="flex items-center justify-between">
                    <code class="font-bold text-teal-300">{sk.registryId}</code>
                    <span class="an-badge sim">Simulated</span>
                  </div>
                  <p class="text-slate-300">{sk.analyzeResponsibility}</p>
                </div>
              {/each}
            </div>
          </div>
        </div>
      {/if}
    </div>
  {/if}
</section>
