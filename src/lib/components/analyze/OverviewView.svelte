<script lang="ts">
  import {
    Activity,
    AlertCircle,
    ArrowRight,
    Bell,
    FlaskConical,
    FolderOpen,
    Table2,
  } from 'lucide-svelte';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  let showTrendTable = $state(false);

  function formatKpiValue(val: number | null, unit: string, availability: string): string {
    if (val === null) {
      return `Unavailable (${availability})`;
    }
    if (unit === 'views' || unit === 'actions' || unit === 'subs') {
      if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
      if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
      return `${val}`;
    }
    if (unit === 'hours') {
      if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M h`;
      if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K h`;
      return `${val} h`;
    }
    if (unit === '%') return `${val.toFixed(1)}%`;
    if (unit === 'sec') {
      const m = Math.floor(val / 60);
      const s = Math.round(val % 60);
      return `${m}m ${String(s).padStart(2, '0')}s`;
    }
    if (unit === 'currency') return `$${val.toLocaleString()}`;
    return `${val} ${unit}`;
  }

  // Build SVG polyline segments that break cleanly on missing (null) observations instead of interpolating!
  let trendSegments = $derived.by(() => {
    const pts = store.activeTrendSeries?.points ?? [];
    if (pts.length === 0) return { primarySegments: [] as string[], baselinePoints: '' };
    const maxV = Math.max(
      1,
      ...pts.map((p) => Math.max(p.views ?? 0, p.matchedBaselineViews ?? 0)),
    );
    const w = 620;
    const h = 150;
    const padX = 36;
    const padY = 18;

    const xAt = (i: number) =>
      padX + (pts.length > 1 ? (i / (pts.length - 1)) * (w - padX * 2) : 0);
    const yAt = (v: number) => h - padY - (v / maxV) * (h - padY * 2);

    const segments: string[] = [];
    let current: string[] = [];
    pts.forEach((p, idx) => {
      if (p.views === null || p.availability !== 'available') {
        if (current.length > 0) {
          segments.push(current.join(' '));
          current = [];
        }
      } else {
        current.push(`${xAt(idx).toFixed(1)},${yAt(p.views).toFixed(1)}`);
      }
    });
    if (current.length > 0) segments.push(current.join(' '));

    const baseCoords = pts
      .filter((p) => p.matchedBaselineViews !== null)
      .map((p) => {
        const idx = pts.indexOf(p);
        return `${xAt(idx).toFixed(1)},${yAt(p.matchedBaselineViews!).toFixed(1)}`;
      })
      .join(' ');

    return { primarySegments: segments, baselinePoints: baseCoords, maxV, xAt, yAt };
  });
</script>

{#if store.workspacePublications.length === 0}
  <section
    class="an-card flex flex-col items-center justify-center gap-2 py-14 text-center"
    data-empty-workspace="true"
  >
    <FolderOpen size={28} class="text-teal-400" />
    <h2 class="text-sm font-bold text-slate-100">
      No Published Content Observations in Selected Scope
    </h2>
    <p class="max-w-md text-xs text-slate-400">
      This workspace or filter combination has zero published artifact telemetry. Analyze never
      fabricates zero-filled placeholder charts; switch workspace or clear filters to inspect
      verified fixtures.
    </p>
    {#if !store.scopedSession}
      <button
        type="button"
        class="an-btn primary mt-1"
        onclick={() => store.switchWorkspace('VAS')}
      >
        Load Primary Documentary Fixture ("The Departure — Episode 03")
      </button>
    {/if}
  </section>
{:else if store.activePublication}
  {@const pub = store.activePublication}
  <!-- P0: Performance Cockpit (Versioned KPI Cards) -->
  <section class="an-card space-y-2.5" aria-label="Performance KPI cockpit">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="text-xs font-bold text-slate-100">
          Performance Cockpit — {pub.title}
        </h2>
        <p class="text-[10px] text-slate-400">
          Click any KPI to inspect its Metric Passport (definition version, denominator, aggregation
          rule, and comparability limits). Missing values are never shown as zero.
        </p>
      </div>
      <span class="an-badge comp">Window: {store.observationWindow}</span>
    </div>

    <div class="an-kpi-grid">
      {#each store.kpiCards as card (card.definition.id)}
        <button
          type="button"
          class="an-card-elevated text-start transition {store.selectedMetricId ===
          card.definition.id
            ? 'ring-1 ring-teal-400'
            : ''}"
          onclick={() => {
            store.selectedMetricId = card.definition.id;
            store.inspectorTab = 'metric-passport';
            store.rightDrawerOpen = true;
          }}
        >
          <div class="flex items-center justify-between gap-1">
            <span class="text-[9.5px] font-semibold text-slate-400">{card.definition.name}</span>
            <span class="font-mono text-[8.5px] text-slate-400">{card.definition.version}</span>
          </div>

          <div
            class="mt-1 text-sm font-bold {card.currentValue === null
              ? 'text-amber-300 text-[11px]'
              : 'text-slate-100'}"
            data-kpi-id={card.definition.id}
          >
            {formatKpiValue(card.currentValue, card.definition.unit, card.availability)}
          </div>

          <div class="mt-1 flex flex-wrap items-center justify-between gap-1 text-[9px]">
            {#if card.delta.status === 'ok'}
              <span
                class="font-semibold {card.delta.value.absoluteDelta >= 0
                  ? 'text-emerald-300'
                  : 'text-rose-300'}"
              >
                {card.delta.value.formattedDelta} vs cohort
              </span>
            {:else if card.currentValue === 0}
              <span class="text-teal-300">Observed Zero (Verified)</span>
            {:else}
              <span class="text-slate-400">{card.availability}</span>
            {/if}

            {#if card.goalTarget && card.currentValue !== null}
              <span class="font-mono text-sky-300">
                Goal {Math.round((card.currentValue / card.goalTarget) * 100)}%
              </span>
            {/if}
          </div>
        </button>
      {/each}
    </div>
  </section>

  <!-- P0: Performance Trend Canvas + Semantic Retention Preview -->
  <div class="grid grid-cols-1 gap-3 xl:grid-cols-2">
    <!-- Trend Canvas -->
    <section class="an-card space-y-2.5" aria-label="Performance trend canvas">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
            <Activity size={14} class="text-teal-400" />
            <span>Content-Age Progression vs Matched Cohort</span>
          </h3>
          <p class="text-[9.5px] text-slate-400">
            Cumulative Views (unit: views) across Content Age Days 1–28. Missing Day 17 is preserved
            as an uninterpolated gap.
          </p>
        </div>
        <button type="button" class="an-btn" onclick={() => (showTrendTable = !showTrendTable)}>
          <Table2 size={12} />
          <span>{showTrendTable ? 'Chart View' : 'Accessible Table'}</span>
        </button>
      </div>

      {#if !store.activeTrendSeries}
        <p class="py-8 text-center text-[10.5px] text-slate-400">
          Trend progression unavailable for {pub.title} ({pub.platform} · {pub.contentFormat}).
        </p>
      {:else if showTrendTable}
        <div class="overflow-x-auto">
          <table class="w-full text-start text-[10px]">
            <thead class="border-b border-slate-700 text-slate-400">
              <tr>
                <th class="py-1">Date</th>
                <th class="py-1">Content Age</th>
                <th class="py-1">Observed Views</th>
                <th class="py-1">Matched Cohort Median</th>
              </tr>
            </thead>
            <tbody>
              {#each store.activeTrendSeries.points as pt (pt.isoDate)}
                <tr class="border-b border-slate-800/70">
                  <td class="py-1">{pt.dateLabel}</td>
                  <td class="py-1">Day {pt.contentAgeDays}</td>
                  <td class="py-1 font-mono">
                    {pt.views !== null ? pt.views.toLocaleString() : 'Unavailable (Gap)'}
                  </td>
                  <td class="py-1 font-mono">
                    {pt.matchedBaselineViews !== null
                      ? pt.matchedBaselineViews.toLocaleString()
                      : '—'}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}
        <svg
          viewBox="0 0 620 156"
          class="w-full rounded border border-slate-800 bg-slate-950/75"
          role="img"
          aria-label="Content-age views progression chart with missing-data gap on Nov 17"
        >
          <line x1="36" y1="132" x2="584" y2="132" stroke="#2b3c4b" stroke-width="1" />
          <line x1="36" y1="75" x2="584" y2="75" stroke="#1f2e3c" stroke-dasharray="4 4" />
          {#if trendSegments.baselinePoints}
            <polyline
              fill="none"
              stroke="#38bdf8"
              stroke-width="1.8"
              stroke-dasharray="5 4"
              points={trendSegments.baselinePoints}
            />
          {/if}
          {#each trendSegments.primarySegments as seg (seg)}
            <polyline fill="none" stroke="#2dd4bf" stroke-width="2.5" points={seg} />
          {/each}
          {#each store.activeTrendSeries.points as pt, idx (pt.isoDate)}
            {@const cx = trendSegments.xAt ? trendSegments.xAt(idx) : 40}
            {#if pt.views === null}
              <rect x={cx - 14} y="20" width="28" height="110" fill="rgba(248,113,113,0.12)" />
              <text x={cx} y="76" text-anchor="middle" fill="#fca5a5" font-size="8.5">Gap</text>
            {:else if trendSegments.yAt}
              <circle {cx} cy={trendSegments.yAt(pt.views)} r="3.5" fill="#2dd4bf" />
            {/if}
            <text x={cx} y="147" text-anchor="middle" fill="#94a3b8" font-size="8.5">
              {pt.dateLabel} (d{pt.contentAgeDays})
            </text>
          {/each}
        </svg>
        <div class="flex flex-wrap items-center gap-4 text-[9.5px] text-slate-400">
          <span class="inline-flex items-center gap-1.5">
            <span class="inline-block h-2 w-2 rounded-full bg-teal-400"></span>
            <span>Observed Views (views)</span>
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="inline-block h-0.5 w-4 bg-sky-400"></span>
            <span>Matched Cohort Median (views)</span>
          </span>
          <span class="text-rose-300">Red Band = Uninterpolated Missing Observation</span>
        </div>
      {/if}
    </section>

    <!-- Semantic Retention Preview -->
    <section
      class="an-card flex flex-col justify-between space-y-2.5"
      aria-label="Semantic retention preview"
    >
      <div class="flex items-center justify-between gap-2">
        <div>
          <h3 class="text-xs font-bold text-slate-100">
            Semantic Retention Preview — {pub.publishedArtifactRef.entityId}@{pub
              .publishedArtifactRef.revisionId}
          </h3>
          <p class="text-[9.5px] text-slate-400">
            Key published-content signals aligned to Studio cut {pub.productionRevisionRef
              .revisionId}
          </p>
        </div>
        <a href="/analyze/content-retention" class="an-btn primary">
          <span>Open Retention Analyzer</span>
          <ArrowRight size={12} />
        </a>
      </div>

      {#if store.activeRetentionEvents.length > 0}
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {#each store.activeRetentionEvents.slice(0, 4) as ev (ev.id)}
            <div class="an-card-elevated space-y-1 text-[9.5px]">
              <div class="flex items-center justify-between gap-1">
                <strong class="text-slate-100">{ev.label}</strong>
                <span
                  class="an-badge {ev.kind === 'observed-decline' || ev.kind === 'missing-data'
                    ? 'crit'
                    : ev.kind === 'replay-seek-peak'
                      ? 'sim'
                      : 'pos'}"
                >
                  {ev.observedPercent !== null ? `${ev.observedPercent}%` : 'Gap'}
                </span>
              </div>
              <p class="text-slate-300">{ev.summary}</p>
            </div>
          {/each}
        </div>
      {:else}
        <div class="rounded border border-slate-800 bg-slate-950/60 p-4 text-[10px] text-slate-400">
          <AlertCircle size={13} class="inline text-amber-400" />
          Temporal video retention curve is unavailable/unsupported for {pub.title} ({pub.contentFormat}).
        </div>
      {/if}
    </section>
  </div>

  <!-- P0: Performance Signal Inbox + P1 Supporting Summaries -->
  <div class="grid grid-cols-1 gap-3 xl:grid-cols-3">
    <section class="an-card space-y-2 xl:col-span-2" aria-label="Performance signal inbox">
      <div class="flex items-center justify-between">
        <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
          <Bell size={14} class="text-amber-400" />
          <span>Performance Signal Inbox ({store.workspaceSignals.length})</span>
        </h3>
        <span class="an-badge info">Actionable Investigations</span>
      </div>
      <div class="space-y-1.5">
        {#each store.workspaceSignals as sig (sig.id)}
          <div
            class="an-card-elevated flex flex-wrap items-center justify-between gap-2 text-[10px]"
          >
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <span
                  class="an-badge {sig.severity === 'critical'
                    ? 'crit'
                    : sig.severity === 'positive'
                      ? 'pos'
                      : sig.severity === 'investigation'
                        ? 'sim'
                        : 'comp'}"
                >
                  {sig.kind}
                </span>
                <strong class="text-slate-100">{sig.title}</strong>
              </div>
              <p class="mt-0.5 text-[9.5px] text-slate-400">{sig.summary}</p>
            </div>
            <a href={`/analyze/${sig.targetView}`} class="an-btn">
              <span>Inspect</span>
              <ArrowRight size={11} />
            </a>
          </div>
        {/each}
      </div>
    </section>

    <section class="an-card space-y-2" aria-label="Experiments and learning pulse">
      <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
        <FlaskConical size={14} class="text-purple-400" />
        <span>Experiment &amp; Learning Pulse</span>
      </h3>

      <div class="space-y-1.5 text-[9.5px]">
        <div class="rounded bg-slate-900/65 p-2">
          <div class="flex justify-between">
            <strong class="text-slate-200">Experiments ({store.workspaceExperiments.length})</strong
            >
            <a href="/analyze/experiments" class="text-teal-300 hover:underline">Lab →</a>
          </div>
          <p class="mt-0.5 text-slate-400">
            1 Supported · 1 Inconclusive (CTR vs APV) · 2 Invalid / Guardrail-Blocked
          </p>
        </div>

        <div class="rounded bg-slate-900/65 p-2">
          <div class="flex justify-between">
            <strong class="text-slate-200"
              >Learning Registry ({store.workspaceLearningRecords.length})</strong
            >
            <a href="/analyze/learning" class="text-teal-300 hover:underline">Registry →</a>
          </div>
          <p class="mt-0.5 text-slate-400">
            Scoped lessons with active Learning Drift Sentinel &amp; retracted anti-patterns.
          </p>
        </div>

        <div class="rounded bg-slate-900/65 p-2">
          <div class="flex justify-between">
            <strong class="text-slate-200">Audience &amp; Outliers</strong>
            <a href="/analyze/opportunities" class="text-teal-300 hover:underline">Explore →</a>
          </div>
          <p class="mt-0.5 text-slate-400">
            {store.activeCommentThemes.length} reviewed comment themes · {store
              .workspaceOpportunities.length} matched opportunities.
          </p>
        </div>
      </div>
    </section>
  </div>
{/if}
