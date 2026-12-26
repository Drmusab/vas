<script lang="ts">
  import {
    AlertTriangle,
    Compass,
    ExternalLink,
    GitCompare,
    Network,
    RefreshCw,
    Route,
    Send,
    ShieldAlert,
    Sparkles,
    Wrench,
  } from 'lucide-svelte';
  import { FUTURE_AUDIENCE_DATA_GATE } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  let plottedRelationshipPoints = $derived(
    store.activeRelationshipPoints.filter(
      (p) => p.xParticipationPer1kViews !== null && p.yRepeatSessionSharePct !== null,
    ),
  );

  let unplottedRelationshipPoints = $derived(
    store.activeRelationshipPoints.filter(
      (p) => p.xParticipationPer1kViews === null || p.yRepeatSessionSharePct === null,
    ),
  );
</script>

{#if store.audienceWorkbenchMode === 'relationship'}
  <!-- MODE 3: RELATIONSHIP INTELLIGENCE & AGGREGATE JOURNEYS (Section 12) -->
  <div class="space-y-3" aria-label="Audience Relationship Map and Aggregate Journeys">
    <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
      <section
        class="an-card space-y-2.5 xl:col-span-7"
        aria-label="Measured Audience Relationship Map"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <Network size={14} class="text-teal-400" />
              <span>Audience Relationship Map — Measured Behavioral Axes</span>
            </h3>
            <p class="text-[9.5px] text-slate-400">
              Axes use explicit measured definitions (`(Saves + Comments) per 1,000 views` vs `%
              with ≥2 sessions in 28d`). Subjective "Loyalty" axis labels are prohibited.
            </p>
          </div>
          <span class="an-badge pos">Deterministic Axes · Zero "Loyalty" Claims</span>
        </div>

        <div class="rounded-lg border border-slate-800/90 bg-slate-950/70 p-3">
          <svg
            viewBox="0 0 520 230"
            class="h-52 w-full"
            role="img"
            aria-label="Measured Audience Relationship Map plotting Saves+Comments per 1,000 views against ≥2-session return share"
          >
            <!-- Gridlines -->
            {#each [0, 25, 50, 75, 100] as yTick (yTick)}
              {@const yPos = 195 - (yTick / 100) * 165}
              <line
                x1="56"
                y1={yPos}
                x2="495"
                y2={yPos}
                stroke="rgba(51, 65, 85, 0.45)"
                stroke-dasharray="3 3"
              />
              <text x="48" y={yPos + 3} text-anchor="end" fill="#94a3b8" font-size="8.5">
                {yTick}%
              </text>
            {/each}

            {#each [0, 5, 10, 15, 20, 25] as xTick (xTick)}
              {@const xPos = 56 + (xTick / 25) * 439}
              <line
                x1={xPos}
                y1="25"
                x2={xPos}
                y2="195"
                stroke="rgba(51, 65, 85, 0.35)"
                stroke-dasharray="3 3"
              />
              <text x={xPos} y="208" text-anchor="middle" fill="#94a3b8" font-size="8.5">
                {xTick}
              </text>
            {/each}

            <!-- Axis Titles -->
            <text
              x="275"
              y="224"
              text-anchor="middle"
              fill="#cbd5e1"
              font-size="9"
              font-weight="600"
            >
              X: High-Intent Actions — (Saves + Comments) per 1,000 Views
            </text>
            <text
              x="14"
              y="112"
              text-anchor="middle"
              fill="#cbd5e1"
              font-size="9"
              font-weight="600"
              transform="rotate(-90 14 112)"
            >
              Y: ≥2 Sessions in 28d (%)
            </text>

            <!-- Plotted Cohorts -->
            {#each plottedRelationshipPoints as pt (pt.id)}
              {@const cx = 56 + (Math.min(25, pt.xParticipationPer1kViews ?? 0) / 25) * 439}
              {@const cy = 195 - (Math.min(100, pt.yRepeatSessionSharePct ?? 0) / 100) * 165}
              {@const active = store.selectedAudienceSegmentId === pt.segmentRef.segmentId}
              <g
                class="cursor-pointer"
                role="button"
                tabindex="0"
                aria-label={`${pt.segmentLabel}: ${pt.xParticipationPer1kViews} actions/1k views, ${pt.yRepeatSessionSharePct}% ≥2 sessions`}
                onclick={() => store.selectAudienceSegment(pt.segmentRef.segmentId)}
                onkeydown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    store.selectAudienceSegment(pt.segmentRef.segmentId);
                  }
                }}
              >
                <circle
                  {cx}
                  {cy}
                  r={active ? 11 : 8.5}
                  fill={active ? 'rgba(45, 212, 191, 0.32)' : 'rgba(56, 189, 248, 0.24)'}
                  stroke={active ? '#2dd4bf' : '#38bdf8'}
                  stroke-width="2"
                />
                <text
                  x={cx}
                  y={cy - 13}
                  text-anchor="middle"
                  fill="#f8fafc"
                  font-size="8.5"
                  font-weight="600"
                >
                  {pt.segmentLabel}
                </text>
              </g>
            {/each}
          </svg>
        </div>

        {#if unplottedRelationshipPoints.length > 0}
          <div class="rounded border border-amber-500/35 bg-amber-950/20 p-2 text-[9.5px]">
            <strong class="text-amber-300">
              Cohorts Intentionally Unplotted (Missing Behavioral Dimension — Never Guessed):
            </strong>
            <ul class="mt-1 space-y-0.5 text-slate-300">
              {#each unplottedRelationshipPoints as up (up.id)}
                <li>
                  <strong>{up.segmentLabel}:</strong>
                  {up.missingDimensionNote ?? up.patternSummary}
                </li>
              {/each}
            </ul>
          </div>
        {/if}
      </section>

      <section
        class="an-card space-y-2.5 xl:col-span-5"
        aria-label="Measured Relationship Observations and Aggregate Content Journeys"
      >
        <h3 class="text-xs font-bold text-slate-100">
          Relationship Dimension Observations ({store.activeRelationshipObservations.length})
        </h3>
        <div class="space-y-2">
          {#each store.activeRelationshipObservations as rel (rel.id)}
            <article class="an-card-elevated space-y-1 text-[10px]">
              <div class="flex items-center justify-between gap-1">
                <span class="an-badge comp">{rel.dimension}</span>
                <span class="an-badge pos">{rel.evidenceStatus}</span>
              </div>
              <strong class="block text-slate-100">{rel.measuredLabel}</strong>
              {#if rel.interpretation}
                <p class="text-slate-300">{rel.interpretation}</p>
              {/if}
              <p class="text-[9px] text-amber-200">{rel.limitations[0]}</p>
            </article>
          {/each}
        </div>

        <div class="border-t border-slate-800/80 pt-2">
          <h4 class="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-100">
            <Route size={13} class="text-sky-400" />
            <span>Aggregate Episodic Continuation Bridges</span>
          </h4>
          <div class="mt-1.5 space-y-1.5">
            {#each store.activeJourneys as jrn (jrn.id)}
              <div class="an-card-elevated flex items-center justify-between gap-2 text-[9.5px]">
                <div>
                  <strong class="text-slate-100">{jrn.entryLabel} → {jrn.nextContentLabel}</strong>
                  <p class="text-slate-400">{jrn.note}</p>
                </div>
                <span class="an-badge {jrn.aggregateTransitionSharePct !== null ? 'pos' : 'sim'}">
                  {jrn.aggregateTransitionSharePct !== null
                    ? `${jrn.aggregateTransitionSharePct}%`
                    : jrn.availability}
                </span>
              </div>
            {/each}
          </div>
        </div>
      </section>
    </div>
  </div>
{:else if store.audienceWorkbenchMode === 'affinity'}
  <!-- MODE 4: TOPIC × FORMAT RELATIVE AFFINITY MATRIX & COHORT DIVERGENCE (Section 16) -->
  <div class="space-y-3" aria-label="Audience Topic and Format Relative Affinity Matrix">
    <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
      <section
        class="an-card space-y-2.5 xl:col-span-8"
        aria-label="7 by 5 Topic by Format Affinity Matrix"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <Sparkles size={14} class="text-teal-400" />
              <span>
                Topic × Format Relative Affinity Matrix — {store.selectedV17Segment?.label ??
                  'Selected Cohort'}
              </span>
            </h3>
            <p class="text-[9.5px] text-slate-400">
              Formula: `Segment Interest Rate ÷ Reference Population Rate`. Zero-reference cells
              return `undefined-reference-rate` (never `Infinity`), unobserved cells remain blank,
              and engagement-per-impression ratios are labeled distinctly.
            </p>
          </div>
          <span class="an-badge comp">1.00× = Reference Baseline</span>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-start text-[10px]">
            <thead>
              <tr class="border-b border-slate-800 text-[9px] text-slate-400 uppercase">
                <th class="py-1.5 pe-2">Topic \ Format</th>
                {#each store.affinityFormats as fmt (fmt.id)}
                  <th class="px-1.5 py-1.5 text-center">{fmt.label}</th>
                {/each}
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/70">
              {#each store.activeAffinityMatrix as row (row.topicId)}
                <tr>
                  <th class="py-1.5 pe-2 font-semibold text-slate-100">{row.topicLabel}</th>
                  {#each row.cells as cell (cell.formatId)}
                    {@const isSel =
                      store.selectedAffinityTopicId === row.topicId &&
                      store.selectedAffinityFormatId === cell.formatId}
                    <td class="p-1 text-center">
                      <button
                        type="button"
                        data-affinity-cell={`${row.topicId}:${cell.formatId}`}
                        data-affinity-status={cell.result.status}
                        class="w-full rounded border px-1.5 py-1.5 font-mono text-[10px] transition {isSel
                          ? 'ring-2 ring-teal-400'
                          : ''} {cell.result.status === 'comparable'
                          ? cell.result.index >= 1.25
                            ? 'border-teal-500/50 bg-teal-950/45 text-teal-200'
                            : cell.result.index <= 0.9
                              ? 'border-amber-500/40 bg-amber-950/30 text-amber-200'
                              : 'border-sky-500/40 bg-sky-950/30 text-sky-200'
                          : cell.result.status === 'limited'
                            ? 'border-purple-500/45 bg-purple-950/30 text-purple-200'
                            : cell.result.status === 'suppressed' ||
                                cell.result.status === 'undefined-reference-rate' ||
                                cell.result.status === 'incompatible'
                              ? 'border-rose-500/40 bg-rose-950/25 text-rose-200'
                              : 'border-slate-800 bg-slate-950/45 text-slate-500'}"
                        onclick={() => {
                          store.selectedAffinityTopicId = row.topicId;
                          store.selectedAffinityFormatId = cell.formatId;
                        }}
                      >
                        {#if cell.result.status === 'comparable'}
                          {cell.result.index.toFixed(2)}×
                        {:else if cell.result.status === 'limited'}
                          {cell.result.index.toFixed(2)}×*
                        {:else if cell.result.status === 'undefined-reference-rate'}
                          0-Ref
                        {:else if cell.result.status === 'suppressed'}
                          &lt;100
                        {:else if cell.result.status === 'incompatible'}
                          Incomp
                        {:else}
                          —
                        {/if}
                      </button>
                    </td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>

      <!-- Selected Cell Denominator Breakdown & Cohort Divergence -->
      <section
        class="an-card space-y-2.5 xl:col-span-4"
        aria-label="Selected Affinity Cell Denominator and Cohort Divergence"
      >
        <h3 class="text-xs font-bold text-slate-100">Cell Denominator &amp; Divergence Audit</h3>

        {#if store.selectedAffinityCell}
          {@const sc = store.selectedAffinityCell}
          <div class="an-card-elevated space-y-1.5 text-[10px]">
            <div class="flex items-center justify-between gap-1">
              <strong class="text-slate-100">{sc.topicLabel} × {sc.formatLabel}</strong>
              <span class="an-badge comp">{sc.result.status}</span>
            </div>

            {#if sc.result.status === 'comparable' || sc.result.status === 'limited'}
              <div class="font-mono text-sm font-bold text-teal-300">
                {sc.result.index.toFixed(2)}× ({sc.result.metricKindLabel})
              </div>
              <div class="space-y-0.5 text-[9.5px] text-slate-300">
                <div>
                  Segment Rate:
                  <strong class="font-mono text-slate-100">{sc.result.segmentRate}%</strong>
                  ({sc.input?.segmentInterestedUnits?.toLocaleString()} /
                  {sc.input?.segmentEligibleUnits?.toLocaleString()})
                </div>
                <div>
                  Reference Rate:
                  <strong class="font-mono text-slate-100">{sc.result.referenceRate}%</strong>
                  ({sc.input?.referenceInterestedUnits?.toLocaleString()} /
                  {sc.input?.referenceEligibleUnits?.toLocaleString()})
                </div>
              </div>
              <p class="text-[9px] text-amber-200">{sc.result.limitations[0]}</p>
            {:else if 'reasons' in sc.result}
              <p class="text-[9.5px] text-rose-200">{sc.result.reasons[0]}</p>
            {/if}
          </div>
        {/if}

        <div class="space-y-1.5 border-t border-slate-800/80 pt-2 text-[10px]">
          <label class="flex flex-col gap-0.5 text-slate-400">
            <span class="text-[9px] font-semibold uppercase">Compare Against Cohort</span>
            <select
              class="an-select"
              aria-label="Select comparison cohort for affinity divergence"
              value={store.comparisonAffinitySegmentId}
              onchange={(e) => (store.comparisonAffinitySegmentId = e.currentTarget.value)}
            >
              {#each store.workspaceV17Segments as seg (`${seg.id}@${seg.definitionVersion}`)}
                <option value={seg.id}>{seg.label}</option>
              {/each}
            </select>
          </label>

          {#if store.selectedAffinityDivergence}
            <div class="rounded border border-slate-800 bg-slate-900/70 p-2 text-[9.5px]">
              <div class="flex items-center justify-between">
                <strong class="text-sky-300">Divergence Pattern:</strong>
                <span class="an-badge ai">
                  {store.selectedAffinityDivergence.divergence.pattern}
                </span>
              </div>
              <p class="mt-1 text-slate-200">
                {store.selectedAffinityDivergence.divergence.summary}
              </p>
            </div>
          {/if}
        </div>
      </section>
    </div>
  </div>
{:else if store.audienceWorkbenchMode === 'alignment'}
  <!-- MODE 5: TARGET VS OBSERVED ALIGNMENT, EXPECTATION LEDGER & CONTRADICTION EXPLORER (Sections 17 & 18) -->
  <div class="space-y-3" aria-label="Audience Strategy Alignment and Contradiction Explorer">
    <section class="an-card space-y-2.5" aria-label="Target versus observed audience alignment">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
            <GitCompare size={14} class="text-teal-400" />
            <span>Target vs. Observed Audience Alignment Diagnostics (Strategy v2.3)</span>
          </h3>
          <p class="text-[9.5px] text-slate-400">
            Uses qualitative evidence statuses (`aligned`, `possible-mismatch`, `stale`) — arbitrary
            alignment percentages (e.g., `92%`) are strictly prohibited. Strategy retains ownership
            of target definitions.
          </p>
        </div>
        <span class="an-badge pos">Zero Fake Percentage Bars · Revision-Bound</span>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-start text-[10px]">
          <thead>
            <tr class="border-b border-slate-800 text-[9px] text-slate-400 uppercase">
              <th class="py-1.5 pe-2">Fit Dimension</th>
              <th class="py-1.5 pe-2">Strategy Target (Intended)</th>
              <th class="py-1.5 pe-2">Observed Audience Evidence</th>
              <th class="py-1.5 pe-2">Qualitative Status</th>
              <th class="py-1.5">Strategy Revision</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-800/70">
            {#each store.activeAlignmentEvaluations as algn (algn.id)}
              <tr data-alignment-id={algn.id} data-alignment-status={algn.effectiveStatus}>
                <td class="py-1.5 pe-2 font-semibold text-slate-100">{algn.dimension}</td>
                <td class="py-1.5 pe-2 text-slate-300">{algn.intendedSummary}</td>
                <td class="py-1.5 pe-2 text-slate-200">
                  <div>{algn.observedSignalSummary}</div>
                  <div class="text-[9px] text-slate-400">Alt: {algn.alternativeInterpretation}</div>
                </td>
                <td class="py-1.5 pe-2">
                  <span
                    class="an-badge {algn.effectiveStatus === 'aligned'
                      ? 'pos'
                      : algn.effectiveStatus === 'stale'
                        ? 'crit'
                        : 'comp'}"
                  >
                    {algn.effectiveStatus}
                  </span>
                </td>
                <td class="py-1.5 font-mono text-[9.5px] text-slate-300">
                  {algn.strategyRevisionRef.entityId}@{algn.strategyRevisionRef.revisionId}
                  {#if algn.effectiveStatus === 'stale'}
                    <span class="block text-[8.5px] text-rose-300">
                      Superseded by {algn.currentCanonicalStrategyRevisionId}
                    </span>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    <!-- Audience Contradiction Explorer (Preserves Opposing Needs + Co-Occurring Single-Viewer Proof!) -->
    {#each store.activeContradictionsWithChecks as item (item.contradiction.id)}
      <section
        class="an-card space-y-2.5"
        aria-label="Audience Contradiction Explorer"
        data-contradiction-id={item.contradiction.id}
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-xs font-bold text-slate-100">
              Audience Contradiction Explorer — {item.contradiction.title}
            </h3>
            <p class="text-[9.5px] text-slate-400">{item.contradiction.tensionDescription}</p>
          </div>
          <span class="an-badge ai">
            Both Sides Preserved · Segment Link: {item.contradiction.segmentLinkageState}
          </span>
        </div>

        <div class="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <div class="an-card-elevated space-y-1.5 border-s-2 border-teal-400 text-[10px]">
            <div class="flex items-center justify-between">
              <strong class="text-teal-300">Side A: {item.contradiction.sideALabel}</strong>
              <span class="font-mono text-[9px] text-slate-300">
                {item.contradiction.sideAPrevalenceLabel}
              </span>
            </div>
            {#each item.contradiction.sideAExcerpts as exA (exA)}
              <blockquote class="rounded bg-slate-950/70 p-2 text-[9.5px] italic text-slate-200">
                {exA}
              </blockquote>
            {/each}
          </div>

          <div class="an-card-elevated space-y-1.5 border-s-2 border-purple-400 text-[10px]">
            <div class="flex items-center justify-between">
              <strong class="text-purple-300">Side B: {item.contradiction.sideBLabel}</strong>
              <span class="font-mono text-[9px] text-slate-300">
                {item.contradiction.sideBPrevalenceLabel}
              </span>
            </div>
            {#each item.contradiction.sideBExcerpts as exB (exB)}
              <blockquote class="rounded bg-slate-950/70 p-2 text-[9.5px] italic text-slate-200">
                {exB}
              </blockquote>
            {/each}
          </div>
        </div>

        {#if item.check.hasCoOccurringSameViewerItems}
          <div class="rounded border border-sky-500/35 bg-sky-950/25 p-2 text-[9.5px]">
            <strong class="text-sky-300">
              Same-Comment Co-Occurrence Detected ({item.contradiction.coOccurringFeedbackRefs.join(
                ', ',
              )}):
            </strong>
            <p class="mt-0.5 text-slate-200">{item.contradiction.coOccurringExcerpt}</p>
          </div>
        {/if}

        <div
          class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2 text-[9.5px]"
        >
          <span class="text-amber-200">{item.contradiction.limitations[0]}</span>
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              class="an-btn primary"
              onclick={() =>
                store.createAudienceBridgeProposal(
                  'experiments',
                  item.contradiction.possibleResolutionPaths[0],
                )}
            >
              <Send size={11} />
              <span>Test Tension in Experiments</span>
            </button>
            <button
              type="button"
              class="an-btn"
              onclick={() =>
                store.createAudienceBridgeProposal(
                  'strategy',
                  item.contradiction.possibleResolutionPaths[1],
                )}
            >
              <Send size={11} />
              <span>Prepare Strategy Audit</span>
            </button>
          </div>
        </div>
      </section>
    {/each}

    <!-- Packaging Promise & Expectation Ledger -->
    {#if store.activeExpectationLedger.length > 0}
      <section class="an-card space-y-2" aria-label="Audience Expectation Ledger">
        <h3 class="text-xs font-bold text-slate-100">
          Packaging Promise vs. Expressed Expectation Ledger
        </h3>
        {#each store.activeExpectationLedger as led (led.id)}
          <div class="an-card-elevated space-y-1 text-[10px]">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <strong class="text-slate-100">{led.packagingPromise}</strong>
              <code class="text-[9px] text-teal-300">
                {led.packagingRef.entityId}@{led.packagingRef.revisionId}
              </code>
            </div>
            <p class="text-slate-300">
              <strong>Expressed Expectation:</strong>
              {led.expressedExpectation}
            </p>
            <p class="text-amber-200">
              <strong>Diagnostic Hypothesis:</strong>
              {led.possibleGapSummary}
            </p>
            <p class="text-[9px] text-slate-400">
              Non-Causal Guard: {led.alternativeExplanations[0]}
            </p>
          </div>
        {/each}
      </section>
    {/if}
  </div>
{:else}
  <!-- MODE 6: FINDINGS, DRIFT MONITOR, BLIND SPOTS, TRUST & SKILLS / GATE AUDIT (Sections 19, 20, 21 & 26) -->
  <div class="space-y-3" aria-label="Audience Findings, Drift, Blind Spots and Skills Governance">
    <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
      <!-- Structured Findings Queue + Definition Drift Simulator -->
      <section
        class="an-card space-y-2.5 xl:col-span-7"
        aria-label="Audience Findings and Drift Monitor"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <Compass size={14} class="text-teal-400" />
              <span>Audience Findings Queue &amp; Drift Monitor</span>
            </h3>
            <p class="text-[9.5px] text-slate-400">
              Separates recurring audience shifts from provider definition changes (`yt-reg-v1 →
              yt-reg-v2`). Stale findings are blocked from cross-module handoff.
            </p>
          </div>

          <button
            type="button"
            class="an-btn"
            onclick={() => store.simulateAudienceDefinitionChange('seg-ev-example-seekers')}
          >
            <RefreshCw size={11} />
            <span>Simulate Cohort Definition Drift</span>
          </button>
        </div>

        <div class="space-y-2">
          {#each store.workspaceAudienceFindings as fnd (fnd.id)}
            <article
              class="an-card-elevated space-y-1 text-[10px] {store.selectedAudienceFindingId ===
              fnd.id
                ? 'ring-1 ring-teal-400/80'
                : ''}"
              data-finding-id={fnd.id}
              data-finding-status={fnd.reviewStatus}
            >
              <div class="flex flex-wrap items-center justify-between gap-1">
                <button
                  type="button"
                  class="text-start font-bold text-slate-100 hover:text-teal-300"
                  onclick={() => store.selectAudienceFinding(fnd.id)}
                >
                  {fnd.title}
                </button>
                <div class="flex items-center gap-1">
                  <span class="an-badge comp">{fnd.category}</span>
                  <span
                    class="an-badge {fnd.reviewStatus === 'reviewed'
                      ? 'pos'
                      : fnd.reviewStatus === 'stale'
                        ? 'crit'
                        : 'sim'}"
                  >
                    {fnd.reviewStatus}
                  </span>
                </div>
              </div>
              <p class="text-slate-300">{fnd.observation}</p>
              <p class="text-[9px] text-amber-200">{fnd.populationLimitations[0]}</p>
            </article>
          {/each}
        </div>

        <div class="space-y-1.5 border-t border-slate-800/80 pt-2">
          <strong class="text-[10.5px] text-slate-200">
            Audience Drift Events ({store.activeAudienceDriftEvents.length})
          </strong>
          {#each store.activeAudienceDriftEvents as drf (drf.id)}
            <div class="an-card-elevated space-y-1 text-[9.5px]">
              <div class="flex items-center justify-between gap-1">
                <strong class="text-slate-100">{drf.title}</strong>
                <span class="an-badge {drf.isMethodologicalOrDefinitionShift ? 'crit' : 'comp'}">
                  {drf.isMethodologicalOrDefinitionShift
                    ? 'Definition Shift (Non-Behavioral)'
                    : drf.stabilityState}
                </span>
              </div>
              <p class="text-slate-300">{drf.alternativeExplanations[0]}</p>
            </div>
          {/each}
        </div>
      </section>

      <!-- Blind Spot Detector, Silent Audience Coverage & Trust Monitor -->
      <section
        class="an-card space-y-2.5 xl:col-span-5"
        aria-label="Blind Spot Detector and Silent Audience Indicator"
      >
        <div class="flex items-center justify-between gap-2">
          <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
            <ShieldAlert size={14} class="text-amber-400" />
            <span>Blind Spot Detector &amp; Silent Audience Audit</span>
          </h3>
          <span class="an-badge crit">{store.activeAudienceBlindSpots.length} Active Notices</span>
        </div>

        <div
          class="rounded border border-amber-500/40 bg-amber-950/25 p-2 text-[9.5px] text-amber-100"
        >
          <strong class="block text-amber-300">Silent Audience Coverage Check:</strong>
          <p class="mt-0.5">{store.silentAudienceCoverage.summary}</p>
        </div>

        <div class="space-y-1.5">
          {#each store.activeAudienceBlindSpots as bs (bs.id)}
            <div class="an-card-elevated space-y-0.5 text-[9.5px]">
              <div class="flex items-center justify-between gap-1">
                <strong class="text-slate-100">{bs.title}</strong>
                <span class="an-badge {bs.severity === 'blocking' ? 'crit' : 'comp'}">
                  {bs.severity}
                </span>
              </div>
              <p class="text-slate-300">{bs.summary}</p>
              <p class="text-[9px] text-teal-300">Remediation: {bs.remediation}</p>
            </div>
          {/each}
        </div>

        <div class="space-y-1.5 border-t border-slate-800/80 pt-2">
          <strong class="text-[10.5px] text-slate-200">
            Trust &amp; Evidence Sensitivity Monitor (Zero Fake Trust Score)
          </strong>
          {#each store.activeTrustItems as tr (tr.id)}
            <div class="an-card-elevated flex items-center justify-between gap-2 text-[9.5px]">
              <div>
                <span class="an-badge comp">{tr.kind}</span>
                <p class="mt-0.5 text-slate-200">{tr.summary}</p>
              </div>
              <span class="font-mono text-[9px] text-sky-300">→ {tr.routedModule}</span>
            </div>
          {/each}
        </div>
      </section>
    </div>

    <!-- Contextual Skills Map Integration & AUD-DATA-00 Gate Boundary (Section 26) -->
    <section
      class="an-card space-y-2.5"
      aria-label="Contextual Audience Skills Map References and Deferred Backend Gate"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
            <Wrench size={14} class="text-sky-400" />
            <span>
              Contextual Audience Skills Map Contracts ({store.audienceCandidateSkills.length} Skills
              · {store.audienceScripts.length} Script Contracts)
            </span>
          </h3>
          <p class="text-[9.5px] text-slate-400">
            Contextual capability metadata only (canonical Skills Map lives in `/ai-system`,
            {store.skillsMeta.totalSkills} skills / {store.skillsMeta.analyticsLearningSkills}
            Analytics Learning). Zero Python subprocesses execute in this frontend workbench.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <span class="an-badge sim">
            <AlertTriangle size={10} />
            <span>Deferred Gate: {FUTURE_AUDIENCE_DATA_GATE.gateId}</span>
          </span>
          <a
            href="/ai-system"
            class="inline-flex items-center gap-1 text-[9.5px] text-sky-300 hover:underline"
          >
            <span>Open AI System</span>
            <ExternalLink size={10} />
          </a>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-4">
        {#each store.audienceCandidateSkills as sk (sk.requestedId)}
          <div class="an-card-elevated space-y-0.5 text-[9.5px]">
            <div class="flex items-center justify-between gap-1">
              <code class="font-bold text-teal-300">{sk.registryId}</code>
              <span class="an-badge pos">{sk.registryStatus}</span>
            </div>
            <p class="text-slate-300">{sk.analyzeResponsibility}</p>
            <p class="text-[8.5px] text-slate-400">
              Stage: {sk.lifecycleStage} · Scripts: {sk.scriptCount}
            </p>
          </div>
        {/each}
      </div>
    </section>
  </div>
{/if}
