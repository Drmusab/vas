<script lang="ts">
  import {
    Activity,
    AlertTriangle,
    Bookmark,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Fingerprint,
    GitCompare,
    History,
    Link2,
    PlusCircle,
    Scale,
    Search,
    Send,
    ShieldAlert,
  } from 'lucide-svelte';
  import { FUTURE_RETENTION_DATA_GATE, type FrictionDimension } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  let findingHypothesisDraft = $state('');
  let newHypDimension = $state<FrictionDimension>('narrative');
  let newHypTitle = $state('');
  let newHypStatement = $state('');
  let newHypTest = $state('');
  let showCapabilityStrip = $state(false);

  const dockTabs: {
    id: 'events' | 'binding' | 'friction' | 'baseline' | 'calibration' | 'history';
    label: string;
  }[] = [
    { id: 'events', label: 'Event Queue' },
    { id: 'binding', label: 'Revision Binding' },
    { id: 'friction', label: 'Friction & Hypotheses' },
    { id: 'baseline', label: 'Baseline, Loss & Cohorts' },
    { id: 'calibration', label: 'Prediction Calibration' },
    { id: 'history', label: 'Snapshots, Diff & Integrity' },
  ];

  const frictionDimensions: FrictionDimension[] = [
    'cognitive',
    'narrative',
    'expectation',
    'visual',
    'audio',
    'structural',
    'payoff',
    'playback',
    'external',
  ];

  function fmtMs(ms: number): string {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
</script>

<!-- Compact Published Revision Integrity Summary Bar (Always visible for P0 provenance & V14/V15 verification) -->
{#if store.activePublication && store.activeAlignment}
  {@const pub = store.activePublication}
  {@const rv = store.activeRevisionBindingValidation}
  <section
    class="an-card flex flex-wrap items-center justify-between gap-2 text-[9.5px]"
    data-alignment-status={store.activeAlignment.status}
    aria-label="Published Revision Binding Summary"
  >
    <div class="flex flex-wrap items-center gap-2">
      <Link2 size={13} class="text-teal-400" />
      <strong class="text-slate-100">Published Revision Binding:</strong>
      <span class="an-badge pos">
        Video: {pub.publishedArtifactRef.entityId}@{pub.publishedArtifactRef.revisionId}
      </span>
      <span class="an-badge comp">
        Studio Cut: {pub.productionRevisionRef.entityId}@{pub.productionRevisionRef.revisionId}
      </span>
      {#if store.activeRevisionBinding?.scriptRevisionRef}
        <span class="an-badge">
          Published Script: {store.activeRevisionBinding.scriptRevisionRef.entityId}@{store
            .activeRevisionBinding.scriptRevisionRef.revisionId}
        </span>
      {/if}
      {#if store.activeRevisionBinding?.currentEditableScriptRevisionRef}
        <span class="an-badge sim">
          Editable Script {store.activeRevisionBinding.currentEditableScriptRevisionRef.revisionId} (Isolated)
        </span>
      {/if}
    </div>

    {#if store.activeAlignment.newerUnpublishedDraftWarning}
      <span class="text-amber-200">
        <AlertTriangle size={11} class="inline" />
        {store.activeAlignment.newerUnpublishedDraftWarning}
      </span>
    {:else if rv && !rv.semanticDiagnosticsAllowed}
      <span class="text-rose-300">
        Binding "{rv.effectiveState}" — raw retention active, semantic overlays blocked.
      </span>
    {/if}
  </section>
{/if}

<!-- Collapsible Secondary Analytical Dock (Section 8.3: Progressive Disclosure — Never Permanent Clutter!) -->
<section class="an-card space-y-3" aria-label="Secondary Retention Diagnostic Dock">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div
      class="flex flex-wrap items-center gap-1"
      role="tablist"
      aria-label="Secondary diagnostic panels"
    >
      {#each dockTabs as tab (tab.id)}
        <button
          type="button"
          role="tab"
          aria-selected={store.activeRetentionDockTab === tab.id}
          class="an-mode-pill {store.activeRetentionDockTab === tab.id ? 'active' : ''}"
          onclick={() => {
            store.activeRetentionDockTab = tab.id;
            store.dockCollapsed = false;
          }}
        >
          {tab.label}
        </button>
      {/each}
    </div>

    <button
      type="button"
      class="an-btn"
      aria-expanded={!store.dockCollapsed}
      onclick={() => (store.dockCollapsed = !store.dockCollapsed)}
    >
      {#if store.dockCollapsed}
        <ChevronUp size={12} />
        <span>Expand Diagnostic Dock</span>
      {:else}
        <ChevronDown size={12} />
        <span>Collapse Dock</span>
      {/if}
    </button>
  </div>

  {#if !store.dockCollapsed}
    <!-- TAB 1: RETENTION EVENT QUEUE & FINDING BUILDER -->
    {#if store.activeRetentionDockTab === 'events'}
      <div
        class="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"
        data-event-queue="true"
      >
        <div class="space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <strong class="text-slate-100">
              Retention Event Queue ({store.filteredV15Events.length}/{store.publicationV15Events
                .length})
            </strong>
            <div class="flex flex-wrap items-center gap-1.5">
              <div class="relative">
                <Search
                  size={11}
                  class="pointer-events-none absolute top-2 start- text-slate-400"
                />
                <input
                  type="search"
                  class="an-input with-icon w-40"
                  placeholder="Search RET ID or type..."
                  aria-label="Search retention events"
                  bind:value={store.eventSearchQuery}
                />
              </div>
              <select
                class="an-select"
                aria-label="Filter events by severity"
                bind:value={store.eventSeverityFilter}
              >
                <option value="all">All Severities</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <select
                class="an-select"
                aria-label="Filter events by review status"
                bind:value={store.eventReviewFilter}
              >
                <option value="all">All Review States</option>
                <option value="unreviewed">Needs Review</option>
                <option value="reviewed">Reviewed</option>
              </select>
            </div>
          </div>

          <div class="overflow-x-auto rounded border border-slate-800 bg-slate-950/65">
            <table class="w-full text-start text-[9.5px]">
              <thead class="border-b border-slate-800 text-slate-400">
                <tr>
                  <th class="px-2 py-1.5">Event</th>
                  <th class="px-2 py-1.5">Kind</th>
                  <th class="px-2 py-1.5">Severity</th>
                  <th class="px-2 py-1.5">Interval</th>
                  <th class="px-2 py-1.5">Rule</th>
                  <th class="px-2 py-1.5">Review</th>
                </tr>
              </thead>
              <tbody>
                {#each store.filteredV15Events as ev (ev.id)}
                  <tr
                    class="cursor-pointer border-b border-slate-900/80 transition hover:bg-slate-900/75 {store
                      .selectedV15Event?.id === ev.id
                      ? 'bg-teal-950/35'
                      : ''}"
                    data-event-row={ev.id}
                    onclick={() => store.selectRetentionEvent(ev.id)}
                  >
                    <td class="px-2 py-1.5 font-mono font-bold text-teal-300">{ev.id}</td>
                    <td class="px-2 py-1.5">
                      <strong class="text-slate-100">{ev.title}</strong>
                      <span class="block font-mono text-[8.5px] text-slate-400">{ev.kind}</span>
                    </td>
                    <td class="px-2 py-1.5">
                      <span
                        class="an-badge {ev.severity === 'high'
                          ? 'crit'
                          : ev.severity === 'medium'
                            ? 'sim'
                            : 'comp'}"
                      >
                        {ev.severity}
                      </span>
                    </td>
                    <td class="px-2 py-1.5 font-mono text-slate-300">
                      {fmtMs(ev.range.startMs)}–{fmtMs(ev.range.endMs)} ({Math.round(
                        (ev.range.endMs - ev.range.startMs) / 1000,
                      )}s)
                    </td>
                    <td class="px-2 py-1.5 font-mono text-[8.5px] text-slate-400">
                      {ev.detectionRuleRef.entityId}@{ev.detectionRuleRef.revisionId}
                    </td>
                    <td class="px-2 py-1.5">
                      <span class="an-badge {ev.reviewStatus === 'reviewed' ? 'pos' : 'sim'}">
                        {ev.reviewStatus}
                      </span>
                    </td>
                  </tr>
                {:else}
                  <tr>
                    <td colspan="6" class="p-4 text-center text-slate-400">
                      No retention events match current filters.
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Linked Semantic Context & Evidence-Linked Finding Builder -->
        <div class="space-y-2.5 text-[9.5px]">
          <div class="an-card-elevated space-y-1.5">
            <div class="flex items-center justify-between">
              <strong class="text-teal-300">
                Read-Only Upstream Projections ({store.activeV15SemanticTracks.length})
              </strong>
              <span class="an-badge">Coarse Bin Precision</span>
            </div>
            <div class="max-h-36 space-y-1 overflow-y-auto">
              {#each store.activeV15SemanticTracks as tr (tr.id)}
                <div
                  class="flex items-center justify-between gap-2 rounded bg-slate-950/70 px-2 py-1"
                >
                  <div class="min-w-0">
                    <span class="an-badge comp">{tr.layerKind}</span>
                    <strong class="ms-1 text-slate-100">{tr.label}</strong>
                    <p class="truncate text-[8.5px] text-slate-400">{tr.detail}</p>
                  </div>
                  <a href={tr.ownerHref} class="shrink-0 font-mono text-sky-300 hover:underline">
                    {tr.sourceRef.entityId}@{tr.sourceRef.revisionId}
                  </a>
                </div>
              {/each}
            </div>
          </div>

          <div class="an-card-elevated space-y-1.5">
            <strong class="text-purple-300">
              Record Evidence-Linked Analytical Finding for Selected Interval
            </strong>
            <label class="block">
              <span class="sr-only">Testable hypothesis for selected retention interval</span>
              <textarea
                rows="2"
                class="an-textarea w-full"
                placeholder="Enter testable hypothesis (e.g., Anchor δ18O with 12s physical ice-core visual before formal notation)..."
                bind:value={findingHypothesisDraft}></textarea>
            </label>
            <button
              type="button"
              class="an-btn primary w-full"
              onclick={() => {
                store.createFindingFromSelectedRetentionBin(findingHypothesisDraft);
                findingHypothesisDraft = '';
              }}
            >
              <PlusCircle size={12} />
              <span>Create Evidence-Linked Analytical Finding</span>
            </button>
          </div>
        </div>
      </div>

      <!-- TAB 2: PUBLISHED REVISION BINDING DETAIL -->
    {:else if store.activeRetentionDockTab === 'binding'}
      {#if store.activeRevisionBinding && store.activeRevisionBindingValidation}
        {@const b = store.activeRevisionBinding}
        {@const rv = store.activeRevisionBindingValidation}
        <div
          class="grid grid-cols-1 gap-3 lg:grid-cols-2 text-[10px]"
          data-revision-binding-panel="true"
        >
          <div class="an-card-elevated space-y-2">
            <div class="flex items-center justify-between">
              <strong class="text-slate-100"
                >Historical Production Lineage (Pinned to Published Cut)</strong
              >
              <span class="an-badge {rv.effectiveState === 'verified' ? 'pos' : 'crit'}">
                {rv.effectiveState} · {Math.round(rv.coverageRatio * 100)}% Mapped
              </span>
            </div>
            <div class="grid grid-cols-2 gap-2 rounded bg-slate-950/70 p-2.5 text-[9.5px]">
              <div>
                <span class="text-slate-400">Published Artifact:</span>
                <strong class="block font-mono text-teal-300">
                  {b.publishedArtifactRef.entityId}@{b.publishedArtifactRef.revisionId}
                </strong>
              </div>
              <div>
                <span class="text-slate-400">Studio Cut Used:</span>
                <strong class="block font-mono text-sky-300">
                  {b.productionRevisionRef.entityId}@{b.productionRevisionRef.revisionId}
                </strong>
              </div>
              <div>
                <span class="text-slate-400">Published Script Rev:</span>
                <strong class="block font-mono text-slate-200">
                  {b.scriptRevisionRef
                    ? `${b.scriptRevisionRef.entityId}@${b.scriptRevisionRef.revisionId}`
                    : 'Not linked'}
                </strong>
              </div>
              <div>
                <span class="text-slate-400">Current Editable Script:</span>
                <strong class="block font-mono text-amber-300">
                  {b.currentEditableScriptRevisionRef
                    ? `${b.currentEditableScriptRevisionRef.entityId}@${b.currentEditableScriptRevisionRef.revisionId} (Separate)`
                    : 'Same / N/A'}
                </strong>
              </div>
            </div>
            {#if rv.newerDraftSeparationNote}
              <p
                class="rounded border border-amber-500/40 bg-amber-950/25 p-2 text-[9.5px] text-amber-200"
              >
                {rv.newerDraftSeparationNote}
              </p>
            {/if}
          </div>

          <div class="an-card-elevated space-y-1.5 text-[9.5px]">
            <strong class="text-slate-100">Mapping Guarantees &amp; Fallback Policy</strong>
            <ul class="space-y-1 text-slate-300">
              <li>
                • Raw Retention Observations: <strong class="text-emerald-300">Always Active</strong
                >
                (mapping failures never erase measured telemetry).
              </li>
              <li>
                • Semantic Overlay Projections:
                <strong
                  class={rv.semanticDiagnosticsAllowed ? 'text-emerald-300' : 'text-rose-300'}
                >
                  {rv.semanticDiagnosticsAllowed
                    ? 'Enabled on Mapped Ranges'
                    : 'Blocked by Mismatch'}
                </strong>
              </li>
              {#each rv.reasons as reason (reason)}
                <li class="text-slate-400">• {reason}</li>
              {/each}
            </ul>
          </div>
        </div>
      {/if}

      <!-- TAB 3: FRICTION FINGERPRINT & HYPOTHESIS CHALLENGE -->
    {:else if store.activeRetentionDockTab === 'friction'}
      <div
        class="grid grid-cols-1 gap-3 xl:grid-cols-2 text-[9.5px]"
        data-friction-fingerprint="true"
      >
        <div class="an-card-elevated space-y-2">
          <div class="flex items-center justify-between gap-2">
            <strong class="inline-flex items-center gap-1.5 text-slate-100">
              <Fingerprint size={13} class="text-purple-400" />
              <span>9-Dimension Friction Fingerprint ({store.selectedV15Event?.id ?? 'None'})</span>
            </strong>
            <span class="an-badge sim">Diagnostic Hypotheses Only</span>
          </div>
          {#if store.activeFrictionFingerprint}
            <p class="text-[9px] text-slate-400">{store.activeFrictionFingerprint.disclaimer}</p>
            <div class="space-y-1.5">
              {#each store.activeFrictionFingerprint.dimensions as dim (dim.dimension)}
                <div
                  class="rounded border border-slate-800 bg-slate-950/70 p-2"
                  data-friction-dim={dim.dimension}
                  data-friction-status={dim.evidenceStatus}
                >
                  <div class="flex items-center justify-between gap-2">
                    <strong class="uppercase text-slate-100">{dim.dimension}</strong>
                    <div class="flex items-center gap-1.5">
                      <span
                        class="an-badge {dim.evidenceStatus === 'supporting-signals'
                          ? 'ai'
                          : dim.evidenceStatus === 'not-measured'
                            ? 'crit'
                            : 'comp'}"
                      >
                        {dim.evidenceStatus}
                      </span>
                      {#if dim.diagnosticIndex !== undefined}
                        <span class="font-mono text-[9px] text-purple-300">
                          Heuristic Idx: {dim.diagnosticIndex.toFixed(2)} (not probability)
                        </span>
                      {:else}
                        <span class="font-mono text-[9px] text-slate-400">Unscored (not 0)</span>
                      {/if}
                    </div>
                  </div>
                  <p class="mt-0.5 text-[9px] text-slate-300">{dim.proposedExplanation}</p>
                </div>
              {/each}
            </div>
          {/if}
        </div>

        <!-- Hypothesis Challenge (Competing Explanations + Add Hypothesis Form) -->
        <div class="an-card-elevated space-y-2" data-hypothesis-challenge="true">
          <div class="flex items-center justify-between">
            <strong class="text-purple-300"> Hypothesis Challenge — Competing Explanations </strong>
            <span class="an-badge crit">Causality = false</span>
          </div>

          <div class="max-h-60 space-y-1.5 overflow-y-auto">
            {#each store.activeEventHypothesesEval.scopedHypotheses as h (h.id)}
              <div class="rounded border border-slate-800 bg-slate-950/75 p-2 space-y-1">
                <div class="flex items-center justify-between">
                  <strong class="text-slate-100">{h.title}</strong>
                  <span class="an-badge ai">{h.dimension} · {h.evidenceStatus}</span>
                </div>
                <p class="text-slate-300">{h.statement}</p>
                <div class="text-[8.5px] text-slate-400">
                  Supporting: {h.supportingEvidenceIds.length} · Challenging: {h
                    .contradictingEvidenceIds.length} · Missing: {h.missingMeasurements.join(
                    '; ',
                  ) || 'None'}
                </div>
                <div class="text-[8.5px] text-amber-200">
                  <strong>What Could Falsify/Challenge It:</strong>
                  {h.whatCouldChallengeIt}
                </div>
              </div>
            {/each}
          </div>

          <div class="space-y-1.5 border-t border-slate-800 pt-2">
            <strong class="block text-[9px] text-teal-300"
              >Add Competing Diagnostic Hypothesis</strong
            >
            <div class="grid grid-cols-2 gap-1.5">
              <select
                class="an-select"
                aria-label="Competing hypothesis friction dimension"
                bind:value={newHypDimension}
              >
                {#each frictionDimensions as fd (fd)}
                  <option value={fd}>{fd}</option>
                {/each}
              </select>
              <input
                type="text"
                class="an-input"
                placeholder="Short hypothesis title..."
                aria-label="Competing hypothesis title"
                bind:value={newHypTitle}
              />
            </div>
            <input
              type="text"
              class="an-input w-full"
              placeholder="Diagnostic statement (non-causal)..."
              aria-label="Competing hypothesis statement"
              bind:value={newHypStatement}
            />
            <div class="flex gap-1.5">
              <input
                type="text"
                class="an-input flex-1"
                placeholder="Suggested experiment to test..."
                aria-label="Competing hypothesis suggested test"
                bind:value={newHypTest}
              />
              <button
                type="button"
                class="an-btn primary"
                onclick={() => {
                  store.addCompetingFrictionHypothesis({
                    dimension: newHypDimension,
                    title: newHypTitle,
                    statement: newHypStatement,
                    suggestedTest: newHypTest,
                  });
                  newHypTitle = '';
                  newHypStatement = '';
                  newHypTest = '';
                }}
              >
                Add Hypothesis
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 4: MATCHED BASELINE, LOSS BUDGET, CURVE FINGERPRINT & COHORT DIVERGENCE -->
    {:else if store.activeRetentionDockTab === 'baseline'}
      <div
        class="grid grid-cols-1 gap-3 xl:grid-cols-3 text-[9.5px]"
        data-baseline-comparative-panel="true"
      >
        <!-- Matched Baseline Policy -->
        <div class="an-card-elevated space-y-1.5">
          <div class="flex items-center justify-between">
            <strong class="inline-flex items-center gap-1 text-slate-100">
              <Scale size={13} class="text-sky-400" />
              <span>Matched Baseline Inspector</span>
            </strong>
            {#if store.activeRetentionBaselineCurve}
              <span
                class="an-badge {store.activeRetentionBaselineCurve.validity === 'comparable'
                  ? 'pos'
                  : 'crit'}"
              >
                {store.activeRetentionBaselineCurve.validity} (n = {store
                  .activeRetentionBaselineCurve.sampleSize})
              </span>
            {/if}
          </div>
          {#if store.activeRetentionBaselineCurve}
            {@const bc = store.activeRetentionBaselineCurve}
            <p class="text-slate-300">{bc.label}</p>
            <ul class="space-y-0.5 text-[9px] text-slate-400">
              {#each bc.requiredMatchingConditions as cond (cond)}
                <li>✓ {cond}</li>
              {/each}
            </ul>
            {#if bc.excludedPublications.length > 0}
              <div class="pt-1 text-[8.5px] text-amber-200">
                <strong>Excluded Publications ({bc.excludedPublications.length}):</strong>
                {#each bc.excludedPublications as ex (ex.publicationId)}
                  <div>• {ex.publicationId}: {ex.reason}</div>
                {/each}
              </div>
            {/if}
          {/if}
        </div>

        <!-- Retention Loss Budget (pp·seconds) & Measured Curve Fingerprint -->
        <div class="an-card-elevated space-y-2" data-loss-budget="true">
          <strong class="inline-flex items-center gap-1 text-slate-100">
            <Activity size={13} class="text-teal-400" />
            <span>Retention Loss Budget &amp; Curve Shape</span>
          </strong>
          {#if store.activeLossBudget?.status === 'ok'}
            <div class="rounded bg-slate-950/80 p-2">
              <span class="text-[8.5px] text-slate-400"
                >Integrated Negative Gap Area (Overlaps Merged):</span
              >
              <strong class="block font-mono text-sm text-rose-300">
                {store.activeLossBudget.value.negativeGapPpSeconds} percentage-point seconds
              </strong>
              <span class="text-[8.5px] text-slate-300">
                Valid Event Coverage: {store.activeLossBudget.value.validCoverageSeconds}s · Avg
                Deficit:
                {store.activeLossBudget.value.averageDeficitPp} pp
              </span>
              <p class="mt-1 text-[8.5px] text-amber-200">
                Never equated to lost unique viewers, watch-hours, or revenue.
              </p>
            </div>
          {:else if store.activeLossBudget}
            <div class="rounded border border-amber-500/40 bg-amber-950/25 p-2 text-amber-200">
              Loss Budget {store.activeLossBudget.status}: {store.activeLossBudget.reasons[0]}
            </div>
          {/if}

          {#if store.activeCurveFingerprint}
            <div class="rounded bg-slate-950/70 p-2 text-[9px] text-slate-300">
              <strong class="text-teal-300">Retention Curve Fingerprint (Geometry Only):</strong>
              <p class="mt-0.5">{store.activeCurveFingerprint.summary}</p>
            </div>
          {/if}
        </div>

        <!-- Aggregate Cohort Friction Divergence -->
        <div class="an-card-elevated space-y-1.5" data-cohort-divergence="true">
          <strong class="text-slate-100">Cohort Friction Divergence (Aggregate Only)</strong>
          {#if store.activeCohortDivergence?.status === 'ok'}
            {#each store.activeCohortDivergence.value as pair (pair.cohortA + pair.cohortB)}
              <div class="rounded bg-slate-950/80 p-2">
                <div class="font-semibold text-sky-300">
                  {pair.cohortA} vs {pair.cohortB}
                </div>
                <div class="mt-0.5 font-mono text-xs text-amber-300">
                  Max Divergence: {pair.maxDivergencePp} pp @ {fmtMs(
                    pair.maxDivergenceRange.startMs,
                  )}–{fmtMs(pair.maxDivergenceRange.endMs)}
                </div>
              </div>
            {/each}
          {/if}
          {#each store.activeCohortCurves.filter((c) => !c.filterCompatible) as badCoh (badCoh.id)}
            <div
              class="rounded border border-rose-500/35 bg-rose-950/25 p-1.5 text-[8.5px] text-rose-200"
            >
              <strong>Excluded Cohort ({badCoh.availability}):</strong>
              {badCoh.cohortLabel} —
              {badCoh.limitations}
            </div>
          {/each}
        </div>
      </div>

      <!-- TAB 5: PREDICTION-TO-REALITY CALIBRATION & ERROR ATLAS -->
    {:else if store.activeRetentionDockTab === 'calibration'}
      <div class="space-y-2.5 text-[9.5px]" data-prediction-calibration="true">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong class="text-xs text-slate-100">
              Prediction-to-Reality Calibration Atlas ({store.activePredictionAssessments.length} Segment
              Assessments)
            </strong>
            <p class="text-[9px] text-slate-400">
              Formula: Signed Prediction Error = Observed Loss − Predicted Loss. Rejects
              post-outcome timestamps and incompatible metric units. Never auto-retrains AI models.
            </p>
          </div>
          <button
            type="button"
            class="an-btn ai"
            onclick={() =>
              store.createRetentionBridgeProposal(
                'ai-system',
                'Send reviewed RET-018 prediction error (−2.4 pp overestimation) to AI System evaluation queue.',
              )}
          >
            <Send size={11} />
            <span>Send Calibration Review to AI System</span>
          </button>
        </div>

        <div class="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-4">
          {#each store.activePredictionAssessments as cal (cal.id)}
            <div
              class="an-card-elevated space-y-1.5"
              data-calibration-id={cal.id}
              data-calibration-outcome={cal.outcome}
            >
              <div class="flex items-center justify-between gap-1">
                <strong class="text-slate-100">{cal.segmentLabel}</strong>
                <span
                  class="an-badge {cal.outcome === 'within-tolerance'
                    ? 'pos'
                    : cal.outcome === 'not-comparable'
                      ? 'crit'
                      : 'sim'}"
                >
                  {cal.outcome}
                </span>
              </div>
              <div
                class="grid grid-cols-3 gap-1 rounded bg-slate-950/75 p-1.5 text-center font-mono text-[9px]"
              >
                <div>
                  <span class="block text-[8px] text-slate-400">Predicted</span>
                  <strong class="text-purple-300">
                    {cal.predictedLossPp !== null ? `${cal.predictedLossPp}pp` : 'N/A'}
                  </strong>
                </div>
                <div>
                  <span class="block text-[8px] text-slate-400">Observed</span>
                  <strong class="text-teal-300">
                    {cal.observedLossPp !== null ? `${cal.observedLossPp}pp` : 'N/A'}
                  </strong>
                </div>
                <div>
                  <span class="block text-[8px] text-slate-400">Error</span>
                  <strong class="text-amber-300">
                    {cal.predictionErrorPp !== null
                      ? `${cal.predictionErrorPp > 0 ? '+' : ''}${cal.predictionErrorPp}pp`
                      : '—'}
                  </strong>
                </div>
              </div>
              <p class="text-[8.5px] text-slate-400">{cal.limitations[0]}</p>
            </div>
          {/each}
        </div>
      </div>

      <!-- TAB 6: SNAPSHOT HISTORY, BOOKMARKS, DIAGNOSTIC DIFF & DATA INTEGRITY MONITOR -->
    {:else if store.activeRetentionDockTab === 'history'}
      <div class="grid grid-cols-1 gap-3 xl:grid-cols-3 text-[9.5px]" data-snapshot-history="true">
        <!-- Retention Replay Snapshots & Bookmarks -->
        <div class="an-card-elevated space-y-2">
          <strong class="inline-flex items-center gap-1 text-slate-100">
            <History size={13} class="text-teal-400" />
            <span>Retention Replay ({store.publicationSnapshots.length} Snapshots)</span>
          </strong>
          {#each store.publicationSnapshots as s (s.id)}
            <button
              type="button"
              class="w-full rounded border p-2 text-start {store.activeRetentionSnapshot?.id ===
              s.id
                ? 'border-teal-400 bg-teal-950/25'
                : 'border-slate-800 bg-slate-950/70'}"
              onclick={() => (store.selectedSnapshotId = s.id)}
            >
              <strong class="block text-slate-100">{s.label}</strong>
              <span class="font-mono text-[8.5px] text-slate-400">
                {s.metricDefinitionRef.entityId}@{s.metricDefinitionRef.revisionId} · {s.availability}
              </span>
              {#if s.overlapsSnapshotIds && s.overlapsSnapshotIds.length > 0}
                <span class="mt-0.5 block text-[8.5px] text-amber-200">
                  Overlaps [{s.overlapsSnapshotIds.join(', ')}] — windows are non-independent.
                </span>
              {/if}
            </button>
          {/each}

          <div class="border-t border-slate-800 pt-1.5 space-y-1" data-bookmarks-list="true">
            <strong class="inline-flex items-center gap-1 text-teal-300">
              <Bookmark size={11} />
              <span>Evidence Bookmarks ({store.activeRetentionBookmarks.length})</span>
            </strong>
            {#each store.activeRetentionBookmarks as bm (bm.id)}
              <div class="rounded bg-slate-950/75 px-2 py-1 text-[8.5px]">
                <span class="font-mono text-sky-300">
                  {fmtMs(bm.range.startMs)}–{fmtMs(bm.range.endMs)} ({bm.eventId ?? 'Interval'})
                </span>
                <p class="text-slate-300">{bm.note}</p>
              </div>
            {/each}
          </div>
        </div>

        <!-- Diagnostic Diff Across Revisions -->
        <div class="an-card-elevated space-y-1.5" data-diagnostic-diff="true">
          <strong class="inline-flex items-center gap-1 text-slate-100">
            <GitCompare size={13} class="text-purple-400" />
            <span>Diagnostic Revision Diff</span>
          </strong>
          {#if store.activeDiagnosticDiff}
            {@const d = store.activeDiagnosticDiff}
            <div class="rounded bg-slate-950/75 p-2 space-y-1">
              <div class="font-mono text-[9px] text-purple-300">
                {d.older.revisionId} → {d.newer.revisionId} ({d.diff.statusTransition})
              </div>
              <div class="text-[8.5px] text-slate-300">
                Changed Fields: <code>{d.diff.changedFields.join(', ')}</code>
              </div>
              <div class="text-[8.5px] text-emerald-300">
                Added Competing Hypotheses: +{d.diff.addedHypotheses.length} · Added Evidence: +{d
                  .diff.addedEvidence.length}
              </div>
              <p class="text-[8.5px] text-slate-400">
                Baseline upgraded: {d.older.baselineRef?.entityId} → {d.newer.baselineRef?.entityId}
              </p>
            </div>
          {:else}
            <p class="text-slate-400">Single diagnostic revision recorded for this publication.</p>
          {/if}
        </div>

        <!-- Data Integrity Monitor -->
        <div class="an-card-elevated space-y-1.5" data-integrity-monitor="true">
          <strong class="inline-flex items-center gap-1 text-slate-100">
            <ShieldAlert size={13} class="text-amber-400" />
            <span>Data Integrity Monitor ({store.activeRetentionIntegrityIssues.length})</span>
          </strong>
          {#each store.activeRetentionIntegrityIssues as iss (iss.id)}
            <div class="rounded border border-slate-800 bg-slate-950/75 p-1.5 text-[8.5px]">
              <div class="flex items-center justify-between">
                <span
                  class="an-badge {iss.severity === 'blocking'
                    ? 'crit'
                    : iss.severity === 'warning'
                      ? 'sim'
                      : 'comp'}"
                >
                  {iss.kind}
                </span>
                <span class="text-slate-400">{iss.severity}</span>
              </div>
              <p class="mt-0.5 text-slate-200">{iss.summary}</p>
            </div>
          {:else}
            <p class="text-emerald-300">Zero data integrity issues on active snapshot.</p>
          {/each}
        </div>
      </div>
    {/if}
  {/if}
</section>

<!-- Compact Collapsible Lifecycle & Contextual Capability Reference Footer (Never occupies permanent tall space!) -->
<section
  class="an-card space-y-2 text-[9.5px]"
  aria-label="Session lifecycle and capability references"
>
  <div class="flex flex-wrap items-center justify-between gap-2">
    {#if store.activeRetentionSession}
      <div class="flex flex-wrap items-center gap-1.5">
        <strong class="text-slate-200">Retention Lifecycle:</strong>
        {#each store.activeRetentionSession.lifecycleStages as st (st.stage)}
          <span class="an-badge {st.completed ? 'pos' : 'comp'}">
            {#if st.completed}
              <CheckCircle2 size={10} />
            {/if}
            <span>{st.stage}</span>
          </span>
        {/each}
      </div>
    {/if}

    <button
      type="button"
      class="an-btn"
      aria-expanded={showCapabilityStrip}
      onclick={() => (showCapabilityStrip = !showCapabilityStrip)}
    >
      {showCapabilityStrip ? 'Hide' : 'Show'} Contextual Skill &amp; {FUTURE_RETENTION_DATA_GATE.gateId}
      References
    </button>
  </div>

  {#if showCapabilityStrip}
    <div class="space-y-1.5 border-t border-slate-800 pt-2 text-[9px] text-slate-300">
      <div class="flex flex-wrap items-center gap-1.5">
        <strong class="text-teal-300"
          >Verified Skills Map Adapters (Metadata Only · Zero Python Execution):</strong
        >
        <span class="an-badge">viewer-retention-skill</span>
        <span class="an-badge">audience-retention-diagnosis</span>
        <span class="an-badge">cohort-dropoff-diagnoser-skill</span>
        <span class="an-badge">story-analytics-feedback-skill</span>
        <span class="an-badge">retention-editing-execution-skill</span>
      </div>
      <p class="text-slate-400">
        <strong>{FUTURE_RETENTION_DATA_GATE.gateId}:</strong>
        {FUTURE_RETENTION_DATA_GATE.scope}
      </p>
    </div>
  {/if}
</section>
