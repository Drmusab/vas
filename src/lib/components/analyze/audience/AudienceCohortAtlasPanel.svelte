<script lang="ts">
  import {
    AlertTriangle,
    Bookmark,
    CheckCircle2,
    Info,
    Lock,
    TrendingUp,
    Users,
  } from 'lucide-svelte';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  const partitionColors = ['#2dd4bf', '#38bdf8', '#a855f7'];

  // Compute SVG Donut arcs strictly when exclusivePartitionEvaluation.exclusiveVisualAllowed is true!
  let donutArcs = $derived.by(() => {
    if (!store.exclusivePartitionEvaluation.exclusiveVisualAllowed) return [];
    const radius = 42;
    const circumference = 2 * Math.PI * radius;
    let cumulativeFraction = 0;

    return store.partitionSegmentCards.map((card, idx) => {
      const pct = card.share?.status === 'ok' ? card.share.value.sharePercent : 0;
      const frac = pct / 100;
      const dashLength = frac * circumference;
      const dashOffset = -cumulativeFraction * circumference;
      cumulativeFraction += frac;
      return {
        id: card.segment.id,
        label: card.segment.label,
        pct,
        numerator: card.share?.status === 'ok' ? card.share.value.numerator : 0,
        color: partitionColors[idx % partitionColors.length],
        strokeDasharray: `${dashLength} ${circumference - dashLength}`,
        strokeDashoffset: dashOffset,
      };
    });
  });
</script>

<div class="space-y-3" aria-label="Audience Cohort Atlas and Composition Dynamics">
  <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
    <!-- Left 7 cols: Verified Exclusive Monthly Partition (100,000 Viewers) -->
    <section
      class="an-card space-y-3 xl:col-span-7"
      aria-label="Verified mutually exclusive audience partition"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
            <Users size={14} class="text-teal-400" />
            <span>Audience Cohort Atlas — Verified Exclusive Partition</span>
          </h3>
          <p class="text-[9.5px] text-slate-400">
            100% proportional composition visuals are permitted strictly when cohorts are verified
            mutually exclusive and collectively exhaustive on the same population denominator.
          </p>
        </div>

        {#if store.exclusivePartitionEvaluation.exclusiveVisualAllowed}
          <span class="an-badge pos" data-partition-valid="true">
            <CheckCircle2 size={10} />
            <span>
              Exclusive Partition Verified (
              {store.exclusivePartitionEvaluation.sumNumerators.toLocaleString()} /
              {store.exclusivePartitionEvaluation.totalDenominator?.toLocaleString()})
            </span>
          </span>
        {:else}
          <span class="an-badge crit" data-partition-valid="false">
            <AlertTriangle size={10} />
            <span>100% Partition Chart Blocked</span>
          </span>
        {/if}
      </div>

      {#if store.exclusivePartitionEvaluation.exclusiveVisualAllowed}
        <div class="grid grid-cols-1 items-center gap-3 md:grid-cols-12">
          <!-- Verified SVG Donut Chart -->
          <div
            class="flex flex-col items-center justify-center rounded-lg border border-slate-800/90 bg-slate-950/60 p-2.5 md:col-span-4"
          >
            <svg
              viewBox="0 0 112 112"
              class="h-32 w-32"
              role="img"
              aria-label="Verified 100,000 YouTube monthly viewer exclusive partition: 62% New, 24% Casual, 14% Regular"
            >
              <circle
                cx="56"
                cy="56"
                r="42"
                fill="none"
                stroke="rgba(30, 41, 59, 0.85)"
                stroke-width="13"
              />
              {#each donutArcs as arc (arc.id)}
                <circle
                  cx="56"
                  cy="56"
                  r="42"
                  fill="none"
                  stroke={arc.color}
                  stroke-width="13"
                  stroke-dasharray={arc.strokeDasharray}
                  stroke-dashoffset={arc.strokeDashoffset}
                  transform="rotate(-90 56 56)"
                />
              {/each}
              <text
                x="56"
                y="52"
                text-anchor="middle"
                fill="#f1f5f9"
                font-size="11"
                font-weight="700"
              >
                {(store.exclusivePartitionEvaluation.totalDenominator ?? 0).toLocaleString()}
              </text>
              <text x="56" y="65" text-anchor="middle" fill="#94a3b8" font-size="7.5">
                Monthly Viewers
              </text>
            </svg>
            <span class="mt-1 text-[9px] text-slate-400">
              YouTube 28d Deduplicated Channel Scope
            </span>
          </div>

          <!-- 100% Stacked Bar + Exclusive Partition Cohort Cards -->
          <div class="space-y-2 md:col-span-8">
            <div class="space-y-1">
              <div class="flex justify-between text-[9.5px] text-slate-400">
                <span>100% Partition Composition (`part-yt-regularity-100k`)</span>
                <span class="font-mono text-teal-300">62.0% + 24.0% + 14.0% = 100.0%</span>
              </div>
              <div
                class="flex h-3 w-full overflow-hidden rounded-md border border-slate-700/80 bg-slate-900"
              >
                {#each donutArcs as arc (arc.id)}
                  <div
                    style={`width: ${arc.pct}%; background-color: ${arc.color}`}
                    title={`${arc.label}: ${arc.numerator.toLocaleString()} (${arc.pct}%)`}
                  ></div>
                {/each}
              </div>
            </div>

            <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {#each store.partitionSegmentCards as card, idx (card.segment.id)}
                {@const isSelected = store.selectedAudienceSegmentId === card.segment.id}
                <div
                  class="an-card-elevated flex flex-col justify-between space-y-1.5 text-[10px] transition {isSelected
                    ? 'ring-1 ring-teal-400/80'
                    : ''}"
                >
                  <div class="flex items-start justify-between gap-1">
                    <button
                      type="button"
                      class="text-start font-bold text-slate-100 hover:text-teal-300"
                      onclick={() => store.selectAudienceSegment(card.segment.id)}
                    >
                      <span
                        class="me-1 inline-block h-2 w-2 rounded-full"
                        style={`background-color: ${partitionColors[idx % partitionColors.length]}`}
                      ></span>
                      {card.segment.label}
                    </button>
                    <button
                      type="button"
                      class="text-slate-400 hover:text-amber-300"
                      aria-label={`Bookmark cohort ${card.segment.label}`}
                      aria-pressed={Boolean(card.segment.bookmarked)}
                      onclick={() => store.toggleAudienceCohortBookmark(card.segment.id)}
                    >
                      <Bookmark
                        size={11}
                        class={card.segment.bookmarked ? 'fill-amber-300 text-amber-300' : ''}
                      />
                    </button>
                  </div>

                  {#if card.share?.status === 'ok'}
                    <div>
                      <div class="font-mono text-sm font-bold text-slate-100">
                        {card.share.value.numerator.toLocaleString()}
                      </div>
                      <div class="font-mono text-[10px] text-teal-300">
                        {card.share.value.sharePercent}% of {card.share.value.denominator.toLocaleString()}
                      </div>
                    </div>
                  {:else}
                    <div class="text-amber-300">Unavailable</div>
                  {/if}

                  <div class="border-t border-slate-800/80 pt-1 text-[9px] text-slate-400">
                    <div>Rule: {card.segment.inclusionCriteria[0]}</div>
                    <div class="mt-0.5 font-mono text-[8.5px] text-slate-500">
                      Def: {card.segment.definitionVersion}
                    </div>
                  </div>
                </div>
              {/each}
            </div>
          </div>
        </div>
      {:else}
        <div
          class="rounded-lg border border-amber-500/40 bg-amber-950/25 p-3 text-[10px] text-amber-100"
        >
          <strong class="block font-semibold text-amber-300">
            Partition Integrity Guard Disengaged 100% Donut/Stacked Chart:
          </strong>
          <ul class="mt-1 list-disc space-y-0.5 ps-4 text-amber-200/90">
            {#each store.exclusivePartitionEvaluation.reasons as reason (reason)}
              <li>{reason}</li>
            {/each}
          </ul>
        </div>
      {/if}
    </section>

    <!-- Right 5 cols: Overlapping Topic Affinity, Behavior & Suppressed Slices (NEVER in 100% Donut!) -->
    <section
      class="an-card space-y-2.5 xl:col-span-5"
      aria-label="Overlapping topic affinity and suppressed cohorts"
    >
      <div class="flex flex-wrap items-center justify-between gap-1.5">
        <h3 class="text-xs font-bold text-slate-100">
          Overlapping Topic Affinity, Behavior &amp; Suppressed Slices
        </h3>
        <span class="an-badge sim">Non-Exclusive · Excluded from Donut</span>
      </div>
      <p class="text-[9.5px] text-slate-400">
        Returning Viewers (`Casual ∪ Regular`), Series Followers, and Comment-Derived cohorts
        overlap the partition or use different observation units — adding them to the 100% chart is
        blocked.
      </p>

      <div class="space-y-2">
        {#each store.overlappingSegmentCards as card (`${card.segment.id}@${card.segment.definitionVersion}`)}
          <div
            class="an-card-elevated space-y-1 text-[10px] {store.selectedAudienceSegmentId ===
            card.segment.id
              ? 'ring-1 ring-sky-400/70'
              : ''}"
            data-suppressed={card.suppression.suppressed}
          >
            <div class="flex items-center justify-between gap-2">
              <button
                type="button"
                class="text-start font-bold text-slate-100 hover:text-sky-300"
                onclick={() => store.selectAudienceSegment(card.segment.id)}
              >
                {card.segment.label}
              </button>

              {#if card.suppression.suppressed}
                <span class="an-badge crit">
                  <Lock size={10} />
                  <span>Suppressed (&lt;100)</span>
                </span>
              {:else if card.share?.status === 'ok'}
                <span class="font-mono text-sky-300">
                  {card.share.value.numerator.toLocaleString()} ({card.share.value.sharePercent}% of
                  {card.observation?.observationUnit === 'feedback-item'
                    ? `${card.share.value.denominator} sampled comments`
                    : `${card.share.value.denominator.toLocaleString()} viewers`})
                </span>
              {:else}
                <span class="an-badge sim">Unmeasured</span>
              {/if}
            </div>

            {#if card.suppression.suppressed}
              <p class="text-[9.5px] text-amber-200">{card.suppression.reason}</p>
            {:else if card.share?.status === 'ok'}
              <div class="h-1.5 w-full overflow-hidden rounded bg-slate-900">
                <div
                  class="h-full bg-sky-400/85"
                  style={`width: ${Math.min(100, card.share.value.sharePercent)}%`}
                ></div>
              </div>
            {/if}

            <div
              class="flex flex-wrap items-center justify-between gap-1 text-[9px] text-slate-400"
            >
              <span>Unit: <code>{card.segment.measurementUnit}</code></span>
              <span>{card.segment.limitations[0]}</span>
            </div>
          </div>
        {/each}
      </div>
    </section>
  </div>

  <!-- Population Composition Dynamics Table (Separates Share Shift pp vs Relative Count Growth %) -->
  {#if store.compositionDynamicsComparison}
    <section
      class="an-card space-y-2.5"
      aria-label="Audience population composition dynamics across snapshots"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
            <TrendingUp size={14} class="text-sky-400" />
            <span>
              Population Composition Dynamics ({store.activeAudienceSnapshot?.label} vs.
              {store.comparisonAudienceSnapshot?.label})
            </span>
          </h3>
          <p class="text-[9.5px] text-slate-400">
            {store.compositionDynamicsComparison.antiMigrationDisclaimer}
          </p>
        </div>

        <span class="an-badge comp">
          <Info size={10} />
          <span>Share Shift (`pp`) ≠ Count Growth (`%`) · Zero Sankey Flows</span>
        </span>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-start text-[10px]">
          <thead>
            <tr class="border-b border-slate-800 text-[9px] text-slate-400 uppercase">
              <th class="py-1.5 pe-3">Cohort Segment</th>
              <th class="py-1.5 pe-3">Baseline Share</th>
              <th class="py-1.5 pe-3">Current Share</th>
              <th class="py-1.5 pe-3">Share Change (pp)</th>
              <th class="py-1.5 pe-3">Relative Count Growth (%)</th>
              <th class="py-1.5">Methodological Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-800/70">
            {#each store.compositionDynamicsComparison.rows as row (row.segmentId)}
              <tr class="hover:bg-slate-900/50">
                <td class="py-1.5 pe-3 font-semibold text-slate-100">{row.label}</td>
                <td class="py-1.5 pe-3 font-mono text-slate-300">
                  {row.shareDelta.status === 'ok'
                    ? `${row.shareDelta.value.previousSharePct}%`
                    : '—'}
                </td>
                <td class="py-1.5 pe-3 font-mono text-slate-200">
                  {row.shareDelta.status === 'ok'
                    ? `${row.shareDelta.value.currentSharePct}%`
                    : '—'}
                </td>
                <td class="py-1.5 pe-3 font-mono">
                  {#if row.shareDelta.status === 'ok'}
                    <span
                      class={row.shareDelta.value.percentagePointDelta >= 0
                        ? 'text-teal-300'
                        : 'text-amber-300'}
                    >
                      {row.shareDelta.value.percentagePointDelta >= 0 ? '+' : ''}{row.shareDelta
                        .value.percentagePointDelta} pp
                    </span>
                  {:else}
                    <span class="text-rose-300">{row.shareDelta.status}</span>
                  {/if}
                </td>
                <td class="py-1.5 pe-3 font-mono">
                  {#if row.countGrowth.status === 'ok'}
                    <span class="text-sky-300">
                      {row.countGrowth.value.relativeGrowthPct >= 0 ? '+' : ''}{row.countGrowth
                        .value.relativeGrowthPct}% ({row.countGrowth.value.absoluteDelta >= 0
                        ? '+'
                        : ''}{row.countGrowth.value.absoluteDelta.toLocaleString()})
                    </span>
                  {:else}
                    <span class="text-slate-400">{row.countGrowth.status}</span>
                  {/if}
                </td>
                <td class="py-1.5 text-[9.5px] text-slate-400">
                  {#if row.shareDelta.status === 'ok'}
                    Comparable window ({store.compositionDynamicsComparison.windowCheck.daysA}d vs
                    {store.compositionDynamicsComparison.windowCheck.daysB}d)
                  {:else if 'reasons' in row.shareDelta}
                    <span class="text-amber-200">{row.shareDelta.reasons[0]}</span>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
  {/if}
</div>
