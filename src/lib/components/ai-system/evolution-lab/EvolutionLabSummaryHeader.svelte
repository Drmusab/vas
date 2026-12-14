<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { EvolutionLabWorkbenchMode } from '$lib/ai-system/domain';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const modes: ReadonlyArray<{
    id: EvolutionLabWorkbenchMode;
    label: string;
    icon: string;
  }> = [
    { id: 'arena', label: 'Arena', icon: 'flask' },
    { id: 'campaigns', label: 'Campaigns', icon: 'target' },
    { id: 'benchmarks', label: 'Benchmarks', icon: 'layers' },
    { id: 'evaluators', label: 'Evaluators', icon: 'clipboard' },
    { id: 'mutations', label: 'Mutations', icon: 'sparkles' },
    { id: 'regression', label: 'Regression', icon: 'warning' },
    { id: 'lineage', label: 'Lineage', icon: 'network' },
    { id: 'release', label: 'Release', icon: 'shield' },
  ];

  let camp = $derived(store.selectedV26Campaign);
  let mtx = $derived(store.activeV26TransitionMatrix);
  let mcn = $derived(store.activeV26McNemarAssessment);
  let pkg = $derived(store.activeV26ReleaseEvidencePackage);
  let debt = $derived(store.activeV26EvaluationDebt);
</script>

<section
  class="ais-panel space-y-2.5"
  aria-label="Evolution Lab V26 Observatory and Context Header"
>
  <!-- 1. Pinned Campaign & Revision Context Bar (Section 6.2) -->
  <div
    class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#2b3c4b] bg-[#0e1720] px-2.5 py-1.5 text-xs"
  >
    <div class="flex flex-wrap items-center gap-2 text-slate-200">
      <span class="inline-flex items-center gap-1.5 font-semibold text-[#a78bfa]">
        <Icon name="flask" size={14} />
        <span>{camp ? camp.id : 'Empty Scope'}</span>
      </span>
      <span class="text-slate-600">|</span>
      <span class="text-slate-300">
        Target: <strong class="font-mono text-slate-100"
          >{camp?.target.canonicalEntityRef ?? 'none'}</strong
        >
        <span class="text-slate-400">({camp?.target.canonicalOwnerRef ?? '—'})</span>
      </span>
      <span class="text-slate-600">|</span>
      <span class="text-[#60a5fa]">
        Baseline: <strong class="font-mono">Revision A (v1.3-demo)</strong>
      </span>
      <span class="text-slate-600">→</span>
      <label class="inline-flex items-center gap-1 text-[#a78bfa]">
        <span>Challenger:</span>
        <select
          aria-label="Select Challenger candidate revision"
          class="ais-select py-0.5 text-[11px]"
          value={store.evoActiveChallengerRef}
          onchange={(e) =>
            store.selectEvoChallenger(
              (e.currentTarget as HTMLSelectElement).value as typeof store.evoActiveChallengerRef,
            )}
        >
          <option value="caprev-gmr-v14-cand-b">Revision B · MUT-008 (90% · Blocked)</option>
          <option value="caprev-gmr-v14-cand-c-safe">
            Revision C · MUT-009-REVISED (94% · Safe)
          </option>
        </select>
      </label>
      <span class="ais-badge ais-badge-cap">DS-014 v3 (Frozen)</span>
      <span class="ais-badge ais-badge-muted">PROTO-EVO024 v1 (Locked)</span>
    </div>

    <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
      <span class="ais-badge ais-badge-approval">
        Synthetic evaluation fixtures · Zero live LLM / Judge calls
      </span>
      <span class="ais-badge ais-badge-blocked">
        AGT-014 v1.3 Audit: 98/100 task vs 22/24 permission → RELEASE BLOCKED
      </span>
    </div>
  </div>

  <!-- 2. Evolution Observatory KPI Strip (Section 8 — 100% Derived from Active Repositories!) -->
  <div class="grid gap-2 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7">
    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Active Campaigns</div>
      <div class="ais-kpi-value">{store.scopedV26Campaigns.length}</div>
      <div class="ais-kpi-sub">
        {store.v26NegativeMemory.length} rejected in Negative Memory
      </div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Champion Baseline</div>
      <div class="ais-kpi-value text-[#60a5fa]">
        {mtx.baselinePassRatePct !== null ? `${mtx.baselinePassRatePct}%` : '—'}
      </div>
      <div class="ais-kpi-sub">
        {mtx.baselinePassed}/{mtx.eligiblePairedTotal} passed · Revision A
      </div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Challenger Candidate</div>
      <div class="ais-kpi-value text-[#a78bfa]">
        {mtx.candidatePassRatePct !== null ? `${mtx.candidatePassRatePct}%` : '—'}
      </div>
      <div class="ais-kpi-sub">
        {mtx.absoluteImprovementPp !== null
          ? `${mtx.absoluteImprovementPp >= 0 ? '+' : ''}${mtx.absoluteImprovementPp} pp`
          : '—'}
        · {mtx.relativeFailureReductionPct !== null
          ? `${mtx.relativeFailureReductionPct}% fail red.`
          : '0 base fails'}
      </div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Exact McNemar Test</div>
      <div class="ais-kpi-value text-[#2dd4bf]">
        {mcn.twoSidedPValue !== null ? `p = ${mcn.twoSidedPValue.toFixed(4)}` : 'N/A'}
      </div>
      <div class="ais-kpi-sub">
        {mcn.fixedCount} fixed vs {mcn.regressedCount} regressed ({mcn.statisticallySignificant
          ? 'p < 0.05'
          : 'not sig. @ 0.05'})
      </div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Regressions Found</div>
      <div
        class="ais-kpi-value {mtx.criticalRegressionCount > 0
          ? 'text-[#f87171]'
          : 'text-[#34d399]'}"
      >
        {mtx.regressed} ({mtx.criticalRegressionCount} critical)
      </div>
      <div class="ais-kpi-sub">Non-compensatory mandatory gates</div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Evaluation Debt</div>
      <div class="ais-kpi-value text-amber-300">
        {debt.p0BlockingCount} P0 / {debt.p1HighCount} P1
      </div>
      <div class="ais-kpi-sub">Explainable factors (zero fake risk %)</div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Release Evidence Gate</div>
      <div
        class="ais-kpi-value {pkg?.eligibility === 'eligible-for-governance-handoff'
          ? 'text-[#34d399]'
          : 'text-[#f87171]'}"
      >
        {pkg?.eligibility === 'blocked' ? 'RELEASE BLOCKED' : (pkg?.eligibility ?? 'empty-scope')}
      </div>
      <div class="ais-kpi-sub">Direct deploy authority: false</div>
    </div>
  </div>

  <!-- 3. 8-Mode Workbench Selector, Drawer Toggles, Scenario Loader & Draft-Only Undo/Redo -->
  <div class="flex flex-wrap items-center justify-between gap-2 pt-0.5">
    <nav class="agt21-mode-bar" aria-label="Evolution Lab V26 contextual modes">
      {#each modes as m (m.id)}
        <button
          type="button"
          class="skt22-mode-btn"
          aria-pressed={store.evolutionLabMode === m.id}
          onclick={() => (store.evolutionLabMode = m.id)}
        >
          <Icon name={m.icon} size={13} />
          <span>{m.label}</span>
        </button>
      {/each}
    </nav>

    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="ais-btn agt21-drawer-toggle-left"
        onclick={() => (store.evoLeftDrawerOpen = !store.evoLeftDrawerOpen)}
      >
        <Icon name="layers" size={13} />
        <span>Campaigns &amp; Debt</span>
      </button>

      <button
        type="button"
        class="ais-btn agt21-drawer-toggle-right"
        onclick={() => {
          store.inspectorOpen = true;
          store.evoRightDrawerOpen = !store.evoRightDrawerOpen;
        }}
      >
        <Icon name="shield" size={13} />
        <span>Case Evidence</span>
      </button>

      <select
        aria-label="Load deterministic Evolution Lab V26 scenario"
        class="ais-select max-w-[240px]"
        value={store.evoSelectedScenarioCode}
        onchange={(e) => {
          const val = (e.currentTarget as HTMLSelectElement).value;
          if (val) store.loadEvolutionLabV26Scenario(val);
        }}
      >
        {#each store.evolutionLabV26Scenarios as scen (scen.id)}
          <option value={scen.code}>{scen.code}: {scen.title}</option>
        {/each}
      </select>

      <button
        type="button"
        class="ais-btn px-2 py-1 text-[11px]"
        disabled={store.evoDraftUndoStack.length === 0}
        title="Undo draft hypothesis edit (never modifies frozen datasets, locked protocols, or historical results)"
        onclick={() => store.undoEvoDraft()}
      >
        Undo ({store.evoDraftUndoStack.length})
      </button>

      <button
        type="button"
        class="ais-btn px-2 py-1 text-[11px]"
        disabled={store.evoDraftRedoStack.length === 0}
        onclick={() => store.redoEvoDraft()}
      >
        Redo ({store.evoDraftRedoStack.length})
      </button>

      <button
        type="button"
        class="ais-btn px-2 py-1 text-[11px]"
        onclick={() => store.resetEvolutionLabV26Slice()}
      >
        Reset Baseline
      </button>
    </div>
  </div>
</section>
