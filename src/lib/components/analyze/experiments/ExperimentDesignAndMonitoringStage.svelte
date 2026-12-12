<script lang="ts">
  import {
    Activity,
    Calculator,
    CheckCircle2,
    FilePlus2,
    GitCompare,
    Image,
    Lock,
    Pause,
    Play,
    ShieldAlert,
  } from 'lucide-svelte';
  import type { ExperimentProtocol, ExperimentalUnitKind, StudyDesign } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  let amendmentRationale = $state(
    'Extend Browse-only window to 21 days to address external academic embed dilution.',
  );
  let deviationComponent = $state('Metadata Freeze');
  let deviationNote = $state('Observed manual description link adjustment at Day 4.');

  const designs: readonly StudyDesign[] = [
    'randomized-ab',
    'randomized-abn',
    'factorial',
    'switchback',
    'matched-comparison',
    'before-after',
    'holdout',
    'qualitative',
    'provider-undisclosed',
    'simulation',
  ];

  const methods: readonly ExperimentProtocol['analysisMethod'][] = [
    'independent-proportions',
    'descriptive',
    'provider-native',
    'qualitative',
    'bayesian',
    'sequential',
  ];

  const units: readonly ExperimentalUnitKind[] = [
    'impression',
    'session',
    'viewer',
    'publication',
    'time-period',
    'cluster',
    'unknown',
  ];
</script>

{#if store.selectedV18Row}
  {@const row = store.selectedV18Row}
  {@const prot = row.protocol}
  {@const hyp = row.hypothesis}

  {#if store.experimentWorkbenchMode === 'design'}
    <!-- ====================================================================== -->
    <!-- DESIGN MODE: INTAKE, HYPOTHESIS GATE, PROTOCOL DESIGNER, ISOLATION, SAMPLE PLAN -->
    <!-- ====================================================================== -->
    <div class="space-y-3" data-exp-stage="design">
      <!-- 1. Opportunity-to-Experiment Intake Banner (Section 11) -->
      {#if store.workspaceV18Intakes.length > 0}
        <section class="an-card space-y-2 text-[9.5px]" aria-label="Opportunity Validation Intake">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-slate-100">
              Opportunity-to-Experiment Intake Contracts (Consumed Read-Only from Opportunities V16)
            </strong>
            <a href="/analyze/opportunities" class="an-btn text-[8.5px]">Open Opportunities V16</a>
          </div>
          <div class="grid grid-cols-1 gap-2 md:grid-cols-2">
            {#each store.workspaceV18Intakes as intake (intake.id)}
              <div class="an-card-elevated space-y-1">
                <div class="flex items-center justify-between">
                  <code class="font-bold text-teal-300">
                    {intake.validationProposalRef.entityId}@{intake.validationProposalRef
                      .revisionId}
                    ← {intake.opportunityRef.entityId}
                  </code>
                  <span class="an-badge comp">{intake.intakeStatus}</span>
                </div>
                <p class="text-slate-300">{intake.acceptedModifications[0]}</p>
                <div class="flex items-center justify-between pt-0.5">
                  <span class="text-[8.5px] text-amber-200">{intake.feasibilityNotes[0]}</span>
                  <button
                    type="button"
                    class="an-btn primary text-[8.5px]"
                    onclick={() =>
                      store.intakeOpportunityProposalToProtocol(
                        intake.validationProposalRef.entityId,
                      )}
                  >
                    Create Protocol Draft
                  </button>
                </div>
              </div>
            {/each}
          </div>
        </section>
      {/if}

      <!-- 2. Hypothesis Quality Gate & Visual Protocol Flow (Sections 10 & 12) -->
      <section class="an-card space-y-2.5 text-[9.5px]" aria-label="Protocol Designer and Lock">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div class="flex flex-wrap items-center gap-1.5">
              <strong class="text-xs text-slate-100">{row.record.title}</strong>
              <span class="an-badge {prot.status === 'locked' ? 'pos' : 'comp'}">
                Protocol: {prot.id}@{prot.revisionId} ({prot.status})
              </span>
              <span class="an-badge ai">{prot.analysisRole}</span>
            </div>
            {#if hyp}
              <p class="mt-1 text-slate-200">
                <strong class="text-sky-300">{hyp.id}:</strong>
                {hyp.statement}
              </p>
            {/if}
          </div>

          {#if prot.status !== 'locked'}
            <button
              type="button"
              class="an-btn primary"
              disabled={!row.protocolValidation.canLock}
              title={row.protocolValidation.errors[0] ?? 'Lock protocol revision'}
              onclick={() => store.lockSelectedExperimentProtocol('Dr. Musab')}
            >
              <Lock size={11} />
              <span>Review &amp; Lock Protocol</span>
            </button>
          {:else}
            <div class="text-right text-[8.5px] text-emerald-300">
              <div>Locked by {prot.lockedBy ?? 'Reviewer'}</div>
              <code>{prot.localProtocolFingerprint ?? 'local-fp'}</code>
            </div>
          {/if}
        </div>

        <!-- Visual Protocol Pipeline Strip -->
        <div
          class="flex flex-wrap items-center gap-1.5 rounded border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-[8.5px] text-slate-300"
        >
          <span class="an-badge comp">1. Hypothesis ({prot.hypothesisRef.entityId})</span>
          <span>→</span>
          <span class="an-badge comp">2. Unit ({prot.experimentalUnit})</span>
          <span>→</span>
          <span class="an-badge ai">3. Design ({prot.design})</span>
          <span>→</span>
          <span class="an-badge pos">4. Metric ({prot.primaryMetricRef.entityId})</span>
          <span>→</span>
          <span class="an-badge ai">5. Engine ({prot.analysisMethod})</span>
          <span>→</span>
          <span class="an-badge sim">6. Stopping ({prot.stoppingRule.kind})</span>
        </div>

        <!-- Editable Draft Fields vs Locked Pre-Registration Amendment Guard -->
        {#if prot.status !== 'locked'}
          <div
            class="grid grid-cols-1 gap-2 rounded border border-teal-500/30 bg-teal-950/15 p-2.5 sm:grid-cols-3"
          >
            <label class="flex flex-col gap-0.5 text-[9px] text-slate-300">
              <span>Study Design</span>
              <select
                class="an-select"
                aria-label="Draft protocol study design"
                value={prot.design}
                onchange={(e) =>
                  store.updateDraftProtocol(prot.id, {
                    design: e.currentTarget.value as StudyDesign,
                  })}
              >
                {#each designs as ds (ds)}
                  <option value={ds}>{ds}</option>
                {/each}
              </select>
            </label>

            <label class="flex flex-col gap-0.5 text-[9px] text-slate-300">
              <span>Analysis Method</span>
              <select
                class="an-select"
                aria-label="Draft protocol analysis method"
                value={prot.analysisMethod}
                onchange={(e) =>
                  store.updateDraftProtocol(prot.id, {
                    analysisMethod: e.currentTarget.value as ExperimentProtocol['analysisMethod'],
                  })}
              >
                {#each methods as mth (mth)}
                  <option value={mth}>{mth}</option>
                {/each}
              </select>
            </label>

            <label class="flex flex-col gap-0.5 text-[9px] text-slate-300">
              <span>Experimental Unit</span>
              <select
                class="an-select"
                aria-label="Draft protocol experimental unit"
                value={prot.experimentalUnit}
                onchange={(e) =>
                  store.updateDraftProtocol(prot.id, {
                    experimentalUnit: e.currentTarget.value as ExperimentalUnitKind,
                  })}
              >
                {#each units as u (u)}
                  <option value={u}>{u}</option>
                {/each}
              </select>
            </label>
          </div>
        {:else}
          <div class="rounded border border-slate-800 bg-slate-950/65 p-2 space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="text-emerald-300">
                Pre-Registration Lock Active ({prot.approvalReceiptId ?? prot.revisionId})
              </strong>
              <span class="text-[8.5px] text-slate-400">
                Locked protocols cannot be silently edited; material changes create a new amendment
                draft.
              </span>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <input
                type="text"
                aria-label="Protocol amendment rationale"
                class="flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
                value={amendmentRationale}
                oninput={(e) => (amendmentRationale = e.currentTarget.value)}
              />
              <button
                type="button"
                class="an-btn"
                data-create-amendment-btn="true"
                onclick={() => store.createSelectedProtocolAmendment(amendmentRationale)}
              >
                <FilePlus2 size={11} />
                <span>Create Amendment Draft</span>
              </button>
            </div>
          </div>
        {/if}

        {#if row.protocolValidation.errors.length > 0}
          <div class="rounded border border-rose-500/45 bg-rose-950/25 p-2 text-rose-200">
            {#each row.protocolValidation.errors as err (err)}
              <div>• {err}</div>
            {/each}
          </div>
        {/if}

        {#if store.selectedV18HypothesisQuality}
          {@const hq = store.selectedV18HypothesisQuality}
          <div class="border-t border-slate-800/80 pt-2">
            <div class="flex items-center justify-between">
              <strong class="text-sky-300">
                Hypothesis Quality Gate ({hq.hypothesisId}): {hq.passedCount}/{hq.totalCount} Checks
              </strong>
              <span class="an-badge {hq.readyForProtocol ? 'pos' : 'crit'}">
                {hq.readyForProtocol ? 'Falsifiable & Measurable' : 'Incomplete'}
              </span>
            </div>
          </div>
        {/if}
      </section>

      <!-- 3. Side-by-Side Variant Comparison & Variable Isolation Table (Section 13) -->
      <div class="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <section
          class="an-card space-y-2 text-[9.5px] lg:col-span-6"
          aria-label="Side-by-side Variant Comparison"
        >
          <div class="flex items-center justify-between">
            <strong class="inline-flex items-center gap-1 text-slate-100">
              <Image size={13} class="text-teal-400" />
              <span>Variant Comparison (Canonical References Only)</span>
            </strong>
            <span class="an-badge sim">Poster Only · Zero Video Tag</span>
          </div>

          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {#each row.variants as v (v.id)}
              <div class="an-card-elevated space-y-1.5">
                <div class="flex items-center justify-between">
                  <strong class="text-slate-100">{v.label}</strong>
                  <span class="an-badge {v.role === 'control' ? 'comp' : 'pos'}">{v.role}</span>
                </div>
                <div
                  class="rounded border border-dashed border-slate-700 bg-slate-950/80 px-2 py-3 text-center text-[8.5px] text-slate-400"
                >
                  {v.posterCaption}
                </div>
                <p class="text-slate-300">{v.interventionDescription}</p>
                <div class="font-mono text-[8.5px] text-sky-300">
                  Planned Allocation: {v.plannedAllocationRatio !== null
                    ? `${Math.round(v.plannedAllocationRatio * 100)}%`
                    : 'Provider'}
                </div>
              </div>
            {/each}
          </div>
        </section>

        <section
          class="an-card space-y-2 text-[9.5px] lg:col-span-6"
          aria-label="Variable Isolation Inspector"
        >
          <div class="flex items-center justify-between">
            <strong class="inline-flex items-center gap-1 text-slate-100">
              <GitCompare size={13} class="text-purple-400" />
              <span>Variable Isolation Matrix</span>
            </strong>
            <span class="an-badge comp">
              {prot.bundledIntervention ? 'Bundled Intervention' : 'Single-Factor Isolation'}
            </span>
          </div>

          {#if row.variables.length === 0}
            <p class="text-slate-400">
              Variable comparison matrix inherits locked protocol specification ({prot.assignmentSummary}).
            </p>
          {:else}
            <table class="w-full border-collapse text-left text-[9px]">
              <thead>
                <tr class="border-b border-slate-800 text-[8px] text-slate-400 uppercase">
                  <th class="py-1 pr-2">Variable</th>
                  <th class="py-1 pr-2">Expected</th>
                  <th class="py-1">Observed Integrity</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                {#each row.variables as vc (vc.id)}
                  <tr>
                    <td class="py-1.5 pr-2">
                      <strong class="text-slate-100">{vc.variableLabel}</strong>
                      <div class="font-mono text-[8px] text-slate-400">
                        {Object.values(vc.variantValues)
                          .map((val) =>
                            typeof val === 'object' && val ? val.entityId : String(val),
                          )
                          .join(' vs ')}
                      </div>
                    </td>
                    <td class="py-1.5 pr-2">
                      <span class="an-badge comp">{vc.expectedState}</span>
                    </td>
                    <td class="py-1.5">
                      <span
                        class="an-badge {vc.observedState === 'matches-protocol' ? 'pos' : 'crit'}"
                      >
                        {vc.observedState}
                      </span>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          {/if}
        </section>
      </div>

      <!-- 4. Fixed-Horizon Two-Proportion Sample Size Planner (Section 16 — Zero Post-Hoc Power!) -->
      <section
        class="an-card space-y-2 text-[9.5px]"
        aria-label="Fixed-Horizon Two-Proportion Sample Size Planner"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="inline-flex items-center gap-1 text-xs text-slate-100">
            <Calculator size={13} class="text-teal-400" />
            <span>
              Sample Size Planner (Two-Arm Independent Proportions · Equal 50/50 Allocation)
            </span>
          </strong>
          <span class="an-badge sim">Pre-Experiment Design Power Only (Never Post-Hoc Power)</span>
        </div>

        <div class="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <label class="flex flex-col gap-0.5 text-[8.5px] text-slate-400">
            <span>Baseline Rate p0 (0–1)</span>
            <input
              type="number"
              step="0.005"
              aria-label="Sample planner baseline probability"
              class="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
              value={store.samplePlannerInput.baselineProbability}
              oninput={(e) =>
                (store.samplePlannerInput = {
                  ...store.samplePlannerInput,
                  baselineProbability: Number(e.currentTarget.value),
                })}
            />
          </label>

          <label class="flex flex-col gap-0.5 text-[8.5px] text-slate-400">
            <span>Target MDE</span>
            <input
              type="number"
              step="0.1"
              aria-label="Sample planner minimum detectable effect"
              class="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
              value={store.samplePlannerInput.mdeValue}
              oninput={(e) =>
                (store.samplePlannerInput = {
                  ...store.samplePlannerInput,
                  mdeValue: Number(e.currentTarget.value),
                })}
            />
          </label>

          <label class="flex flex-col gap-0.5 text-[8.5px] text-slate-400">
            <span>Effect Unit</span>
            <select
              class="an-select"
              aria-label="Sample planner effect unit"
              value={store.samplePlannerInput.effectUnit}
              onchange={(e) =>
                (store.samplePlannerInput = {
                  ...store.samplePlannerInput,
                  effectUnit: e.currentTarget.value as 'percentage-points' | 'relative-percent',
                })}
            >
              <option value="percentage-points">percentage-points (pp)</option>
              <option value="relative-percent">relative-percent (%)</option>
            </select>
          </label>

          <label class="flex flex-col gap-0.5 text-[8.5px] text-slate-400">
            <span>Two-Sided Alpha</span>
            <input
              type="number"
              step="0.01"
              aria-label="Sample planner alpha"
              class="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
              value={store.samplePlannerInput.alpha}
              oninput={(e) =>
                (store.samplePlannerInput = {
                  ...store.samplePlannerInput,
                  alpha: Number(e.currentTarget.value),
                })}
            />
          </label>

          <label class="flex flex-col gap-0.5 text-[8.5px] text-slate-400">
            <span>Planned Power (1 - β)</span>
            <input
              type="number"
              step="0.05"
              aria-label="Sample planner planned power"
              class="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
              value={store.samplePlannerInput.plannedPower}
              oninput={(e) =>
                (store.samplePlannerInput = {
                  ...store.samplePlannerInput,
                  plannedPower: Number(e.currentTarget.value),
                })}
            />
          </label>
        </div>

        {#if store.samplePlannerResult.status === 'ok'}
          {@const sp = store.samplePlannerResult.value}
          <div
            class="grid grid-cols-2 gap-2 sm:grid-cols-4"
            data-sample-required-per-group={sp.requiredPerGroup}
          >
            <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
              <div class="text-[8px] text-slate-400 uppercase">Required / Arm</div>
              <div class="font-mono text-sm font-bold text-teal-300">
                {sp.requiredPerGroup.toLocaleString()}
              </div>
            </div>
            <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
              <div class="text-[8px] text-slate-400 uppercase">Total Required (2 Arms)</div>
              <div class="font-mono text-sm font-bold text-slate-100">
                {sp.totalRequired.toLocaleString()}
              </div>
            </div>
            <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
              <div class="text-[8px] text-slate-400 uppercase">Target Rate p1</div>
              <div class="font-mono text-sm font-bold text-sky-300">
                {(sp.targetProbability * 100).toFixed(2)}% ({sp.absoluteMdePp >= 0
                  ? '+'
                  : ''}{sp.absoluteMdePp}
                pp)
              </div>
            </div>
            <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
              <div class="text-[8px] text-slate-400 uppercase">Observed Analyzable</div>
              <div class="font-mono text-sm font-bold text-amber-300">
                {row.sampleProgress.analyzableTotal?.toLocaleString() ?? '—'}
              </div>
            </div>
          </div>
          <p class="text-[8.5px] text-slate-400">{store.samplePlannerResult.limitations[0]}</p>
        {:else if 'reasons' in store.samplePlannerResult}
          <div class="rounded border border-rose-500/40 bg-rose-950/25 p-2 text-rose-200">
            {store.samplePlannerResult.reasons[0]}
          </div>
        {/if}
      </section>
    </div>
  {:else if store.experimentWorkbenchMode === 'monitoring'}
    <!-- ====================================================================== -->
    <!-- MONITORING MODE: SIMULATED RUN OPS, SRM CHI-SQUARE, STOPPING, COLLISIONS -->
    <!-- ====================================================================== -->
    <div class="space-y-3" data-exp-stage="monitoring">
      <section class="an-card space-y-2.5 text-[9.5px]" aria-label="Simulated Execution Controls">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong class="inline-flex items-center gap-1.5 text-xs text-slate-100">
              <Activity size={14} class="text-teal-400" />
              <span>Simulated Execution &amp; Sample Accrual ({row.run?.id ?? 'No Run'})</span>
            </strong>
            <p class="text-[9px] text-slate-400">
              Frontend simulation only — zero live platform APIs or real viewer assignment.
            </p>
          </div>

          <div class="flex flex-wrap gap-1">
            <button
              type="button"
              class="an-btn"
              disabled={row.protocol.status !== 'locked' || row.lifecycle === 'running'}
              onclick={() => store.controlSimulatedRun('start')}
            >
              <Play size={11} />
              <span>Start Simulated Run</span>
            </button>
            <button
              type="button"
              class="an-btn"
              disabled={row.lifecycle !== 'running'}
              onclick={() => store.controlSimulatedRun('pause')}
            >
              <Pause size={11} />
              <span>Pause</span>
            </button>
            <button
              type="button"
              class="an-btn"
              disabled={row.lifecycle !== 'paused'}
              onclick={() => store.controlSimulatedRun('resume')}
            >
              <Play size={11} />
              <span>Resume</span>
            </button>
            <button
              type="button"
              class="an-btn primary"
              disabled={row.lifecycle !== 'running' && row.lifecycle !== 'paused'}
              onclick={() => store.controlSimulatedRun('complete')}
            >
              <CheckCircle2 size={11} />
              <span>Complete Run</span>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div class="an-card-elevated">
            <div class="text-[8px] text-slate-400 uppercase">Operational Lifecycle</div>
            <strong class="font-mono text-xs text-teal-300">{row.lifecycle}</strong>
          </div>
          <div class="an-card-elevated">
            <div class="text-[8px] text-slate-400 uppercase">Observed Assigned</div>
            <strong class="font-mono text-xs text-slate-100">
              {row.sampleProgress.observedAssignedTotal?.toLocaleString() ?? '—'}
            </strong>
          </div>
          <div class="an-card-elevated">
            <div class="text-[8px] text-slate-400 uppercase">Analyzable Units</div>
            <strong class="font-mono text-xs text-sky-300">
              {row.sampleProgress.analyzableTotal?.toLocaleString() ?? '—'}
            </strong>
          </div>
          <div class="an-card-elevated">
            <div class="text-[8px] text-slate-400 uppercase">Excluded + Missing</div>
            <strong class="font-mono text-xs text-amber-300">
              {row.sampleProgress.excludedOrMissingTotal?.toLocaleString() ?? '—'}
            </strong>
          </div>
        </div>
      </section>

      <!-- Sample Ratio Mismatch (SRM) & Stopping Rule Governance -->
      <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <section
          class="an-card space-y-2 text-[9.5px]"
          aria-label="Assignment and Sample Ratio Mismatch Inspector"
          data-srm-flagged={row.srm.mismatchFlagged}
        >
          <div class="flex items-center justify-between">
            <strong class="text-slate-100">
              Assigned-Unit Sample Ratio Mismatch (Chi-Square Check)
            </strong>
            <span class="an-badge {row.srm.mismatchFlagged ? 'crit' : 'pos'}">
              {row.srm.mismatchFlagged ? 'SRM ALERT' : row.srm.status}
            </span>
          </div>
          <p class="text-slate-300">{row.srm.summary}</p>
          {#if row.srm.chiSquareStatistic !== null}
            <div class="font-mono text-[9px] text-teal-300">
              Chi-Square (df = 1): {row.srm.chiSquareStatistic} · p = {row.srm.pValue} · Observed Control
              Share: {((row.srm.observedControlShare ?? 0) * 100).toFixed(1)}%
            </div>
          {/if}
        </section>

        <section class="an-card space-y-2 text-[9.5px]" aria-label="Stopping Rule Governance">
          <div class="flex items-center justify-between">
            <strong class="text-slate-100"
              >Stopping Rule Governance ({prot.stoppingRule.kind})</strong
            >
            <span
              class="an-badge {row.stoppingEval.status === 'passed'
                ? 'pos'
                : row.stoppingEval.status === 'blocked'
                  ? 'crit'
                  : 'comp'}"
            >
              {row.stoppingEval.status}
            </span>
          </div>
          <p class="text-slate-300">{row.stoppingEval.explanation}</p>

          <div class="flex flex-wrap gap-1.5 border-t border-slate-800 pt-1.5">
            <input
              type="text"
              aria-label="Deviation component"
              class="w-32 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
              value={deviationComponent}
              oninput={(e) => (deviationComponent = e.currentTarget.value)}
            />
            <input
              type="text"
              aria-label="Observed protocol deviation note"
              class="flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
              value={deviationNote}
              oninput={(e) => (deviationNote = e.currentTarget.value)}
            />
            <button
              type="button"
              class="an-btn"
              onclick={() =>
                store.recordProtocolDeviationOnSelected(deviationComponent, deviationNote)}
            >
              Log Deviation
            </button>
          </div>
        </section>
      </div>

      <!-- Concurrent Experiment Collision Summary -->
      <section class="an-card space-y-2 text-[9.5px]" aria-label="Active Experiment Collisions">
        <div class="flex items-center justify-between">
          <strong class="inline-flex items-center gap-1 text-slate-100">
            <ShieldAlert size={13} class="text-amber-400" />
            <span>Experiment Collision Detector ({store.workspaceCollisions.length})</span>
          </strong>
          <span class="an-badge comp">Shared Publication &amp; Window Check</span>
        </div>

        {#if store.workspaceCollisions.length === 0}
          <p class="text-slate-300">No overlapping experiments detected in active workspace.</p>
        {:else}
          {#each store.workspaceCollisions as col (col.id)}
            <div
              class="an-card-elevated space-y-1 border border-amber-500/35"
              data-collision-finding={col.id}
            >
              <div class="flex items-center justify-between">
                <strong class="text-amber-300">
                  {col.experimentAId} ↔ {col.experimentBId} ({col.overlappingWindowSummary})
                </strong>
                <span class="an-badge crit">{col.outcome}</span>
              </div>
              <p class="text-slate-200">{col.attributionRiskSummary}</p>
              <div class="text-[8.5px] text-teal-300">
                Remedies: {col.proposedRemedies.join(' · ')}
              </div>
            </div>
          {/each}
        {/if}
      </section>
    </div>
  {/if}
{/if}
