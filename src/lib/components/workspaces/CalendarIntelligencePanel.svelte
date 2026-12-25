<script lang="ts">
  import {
    Activity,
    AlertTriangle,
    ArrowUpRight,
    Clock3,
    Gauge,
    Sparkles,
    TrendingUp,
  } from 'lucide-svelte';
  import type {
    LearningImprovementSuggestion,
    TemporalIntelligenceReport,
  } from '$lib/calendar/intelligence';

  let {
    report,
    workspaceMode,
    onpreviewsuggestion,
  }: {
    report: TemporalIntelligenceReport;
    workspaceMode: boolean;
    onpreviewsuggestion: (suggestion: LearningImprovementSuggestion) => void;
  } = $props();

  let activeSection = $state<'health' | 'drift' | 'timing' | 'learning'>('health');
</script>

<section class="intel-panel" aria-label="Temporal Intelligence and Learning">
  <header class="intel-head">
    <div class="intel-title">
      <Sparkles size={15} />
      <div>
        <h2>Temporal intelligence</h2>
        <small class="tabular">
          Scope: {report.health.scopeLabel} · As of {report.health.asOfUtcIso
            .slice(0, 16)
            .replace('T', ' ')}Z · Evidence-linked (advisory only)
        </small>
      </div>
    </div>
    <div class="intel-tabs" role="tablist" aria-label="Temporal intelligence sections">
      <button
        type="button"
        role="tab"
        aria-selected={activeSection === 'health'}
        class:active={activeSection === 'health'}
        onclick={() => (activeSection = 'health')}
      >
        <Activity size={13} /> Health
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={activeSection === 'drift'}
        class:active={activeSection === 'drift'}
        onclick={() => (activeSection = 'drift')}
      >
        <TrendingUp size={13} /> Drift &amp; Congestion
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={activeSection === 'timing'}
        class:active={activeSection === 'timing'}
        onclick={() => (activeSection = 'timing')}
      >
        <Clock3 size={13} /> Timing &amp; Durations
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={activeSection === 'learning'}
        class:active={activeSection === 'learning'}
        onclick={() => (activeSection = 'learning')}
      >
        <Gauge size={13} /> Weekly Review
      </button>
    </div>
  </header>

  {#if activeSection === 'health'}
    <div class="intel-grid" aria-label="Scheduling health indicators">
      {#each report.health.metrics as metric (metric.id)}
        <article class="intel-card" data-status={metric.status}>
          <span class="intel-label">{metric.label}</span>
          <strong class="intel-value tabular">
            {#if metric.value === null}
              Unknown
            {:else if metric.denominator !== null}
              {metric.value} / {metric.denominator}
            {:else}
              {metric.value}
            {/if}
          </strong>
          <small>{metric.evidenceBasis}</small>
          <small class="intel-meta tabular">{metric.rangeLabel}</small>
        </article>
      {/each}
    </div>
  {:else if activeSection === 'drift'}
    <div class="intel-split">
      <article class="intel-box" aria-label="Drift intelligence">
        <h3>Planned vs actual drift (segregated populations)</h3>
        <p class="intel-note">{report.drift.summaryNote}</p>
        <dl class="drift-dl">
          <div>
            <dt>Verified real deliveries</dt>
            <dd class="tabular">
              {report.drift.realVerified.sampleSize > 0
                ? `${report.drift.realVerified.onTimeRatePct}% on-time (n=${report.drift.realVerified.sampleSize}, avg ${report.drift.realVerified.averageSignedDriftMinutes}m)`
                : 'No verified real observations (Unknown)'}
            </dd>
          </div>
          <div>
            <dt>User-reported deliveries</dt>
            <dd class="tabular">
              {report.drift.userReported.sampleSize > 0
                ? `${report.drift.userReported.onTimeRatePct}% on-time (n=${report.drift.userReported.sampleSize}, avg ${report.drift.userReported.averageSignedDriftMinutes}m)`
                : 'None recorded'}
            </dd>
          </div>
          <div>
            <dt>Simulated receipts (separate)</dt>
            <dd class="tabular">
              {report.drift.simulated.sampleSize > 0
                ? `${report.drift.simulated.onTimeRatePct}% on-time (n=${report.drift.simulated.sampleSize}, avg ${report.drift.simulated.averageSignedDriftMinutes}m · simulated)`
                : 'No simulated receipts in scope'}
            </dd>
          </div>
          <div>
            <dt>Observed Runway checkpoints</dt>
            <dd class="tabular">
              {report.drift.observedRunway.sampleSize > 0
                ? `n=${report.drift.observedRunway.sampleSize}, avg ${report.drift.observedRunway.averageSignedDriftMinutes}m`
                : 'No observed Runway timestamps'}
            </dd>
          </div>
        </dl>
        {#if report.drift.channelReliability.length > 0}
          <ul class="intel-list">
            {#each report.drift.channelReliability as row (row.channelRef + ':' + row.population)}
              <li class="tabular">
                <strong>{row.channelLabel}</strong> ({row.population}): {row.onTimeRatePct}% on-time
                (n={row.sampleSize}, avg {row.averageSignedDriftMinutes}m)
              </li>
            {/each}
          </ul>
        {/if}
      </article>

      <article class="intel-box" aria-label="Congestion intelligence">
        <h3>Congestion &amp; resource pressure</h3>
        <p class="intel-note">{report.congestion.summaryNote}</p>
        <div class="cong-stats tabular">
          <span>Hard constraints: <b>{report.congestion.hardConstraintCount}</b></span>
          <span>Advisory congestion: <b>{report.congestion.advisoryCongestionCount}</b></span>
          <span>Known resource pressure: <b>{report.congestion.knownResourcePressureCount}</b></span
          >
          <span
            >Unknown capacity notices: <b>{report.congestion.unknownResourceCapacityCount}</b></span
          >
        </div>
        {#if report.congestion.denseDays.length > 0}
          <ul class="intel-list">
            {#each report.congestion.denseDays as period (period.day)}
              <li class:hard={period.severity === 'hard-constraint'}>
                <span class="tabular"><strong>{period.day}</strong> ({period.severity})</span> —
                {period.reason}
              </li>
            {/each}
          </ul>
        {:else}
          <p class="intel-empty">No clustered publishing days detected in current scope.</p>
        {/if}
      </article>
    </div>
  {:else if activeSection === 'timing'}
    <div class="intel-split">
      <article class="intel-box" aria-label="Recommended timing alternatives">
        <h3>Timing suggestions (transparent evidence basis)</h3>
        {#if report.recommendedTiming.length > 0}
          <ul class="intel-list">
            {#each report.recommendedTiming as rec (rec.id)}
              <li class="timing-row">
                <div>
                  <strong class="tabular">{rec.day} {rec.time} ({rec.zone})</strong>
                  <span class="timing-badge">
                    {rec.kind === 'evidence-backed'
                      ? 'Evidence-backed'
                      : 'Rule-based · no telemetry'}
                  </span>
                </div>
                <small>{rec.audienceScope} · Sample size: {rec.sampleSize}</small>
                <small>{rec.supportingEvidence}</small>
                <small class="intel-warn">{rec.limitationNote}</small>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="intel-empty">
            No conflict-free alternative slots identified in the next 14 days.
          </p>
        {/if}
      </article>

      <article class="intel-box" aria-label="Predictive stage durations">
        <h3>Predictive stage duration ranges</h3>
        <p class="intel-note">
          Estimates are derived strictly from measured historical observations and clearly separated
          from actual evidence. Missing data stays Unknown.
        </p>
        <ul class="intel-list">
          {#each report.predictiveDurations as est (est.stage)}
            <li class="tabular">
              <strong style="text-transform: capitalize;">{est.stage}:</strong>
              {#if est.status === 'estimated-from-observations'}
                {est.minMinutes}–{est.maxMinutes}m (median {est.medianMinutes}m, n={est.sampleSize}
                {est.isSimulatedOnly ? ' · simulated fixture only' : ''})
              {:else}
                Unknown ({est.evidenceBasis})
              {/if}
            </li>
          {/each}
        </ul>
      </article>
    </div>
  {:else}
    <div class="intel-box" aria-label="Weekly scheduling review">
      <div class="review-head">
        <div>
          <h3 class="tabular">
            Weekly review ({report.weeklyReview.weekStartDay} → {report.weeklyReview.weekEndDay})
          </h3>
          <small class="tabular">
            Observed deliveries: {report.weeklyReview.observedDeliveries} · Simulated deliveries:
            {report.weeklyReview.simulatedDeliveries} · Verified on-time rate:
            {report.weeklyReview.measuredOnTimeRatePct !== null
              ? `${report.weeklyReview.measuredOnTimeRatePct}%`
              : 'Unknown (no verified deliveries)'}
          </small>
        </div>
        <div class="review-links">
          <a class="vp-secondary" href={report.weeklyReview.analyzeDeepLink}>
            Analyze <ArrowUpRight size={13} />
          </a>
          <a class="vp-secondary" href={report.weeklyReview.strategyDeepLink}>
            Strategy <ArrowUpRight size={13} />
          </a>
        </div>
      </div>

      <p class="intel-note">
        <AlertTriangle size={12} />
        {report.weeklyReview.primaryReasons.join(' · ')}
      </p>

      {#if report.weeklyReview.suggestions.length > 0}
        <div class="suggestion-list">
          {#each report.weeklyReview.suggestions as s (s.id)}
            <div class="suggestion-row">
              <div class="vp-grow">
                <strong>{s.title}</strong>
                <small>{s.summary}</small>
                <small>Basis: {s.evidenceBasis} · Tradeoff: {s.tradeoff}</small>
              </div>
              {#if workspaceMode && s.actionKind === 'reschedule-preview' && s.targetWindowId}
                <button type="button" class="vp-secondary" onclick={() => onpreviewsuggestion(s)}>
                  Preview change
                </button>
              {/if}
            </div>
          {/each}
        </div>
      {:else}
        <p class="intel-empty">
          No advisory rescheduling improvements suggested for the current scope. Recommendations
          never auto-apply.
        </p>
      {/if}
    </div>
  {/if}
</section>

<style>
  .intel-panel {
    margin-bottom: 14px;
    padding: 12px 14px;
    border-radius: 12px;
    border: 1px solid light-dark(var(--border), #294351);
    background: light-dark(var(--bg-elevated), #0e1f29);
    display: grid;
    gap: 12px;
  }
  .intel-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .intel-title {
    display: flex;
    align-items: center;
    gap: 8px;
    color: light-dark(oklch(0.42 0.09 182), #7adcc8);
  }
  .intel-title h2 {
    margin: 0;
    font-size: 14.5px;
    color: var(--text-primary);
  }
  .intel-title small {
    font-size: 11px;
    color: var(--text-muted);
  }
  .intel-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
    padding: 3px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #253d4a);
    background: light-dark(var(--bg-overlay), #0b1921);
  }
  .intel-tabs button {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 9px;
    border-radius: 6px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-muted);
    font-size: 11.5px;
    font-weight: 560;
  }
  .intel-tabs button.active {
    color: var(--text-primary);
    background: light-dark(var(--bg-elevated), #163340);
    border-color: light-dark(oklch(0.66 0.07 182), #34686d);
  }
  .intel-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
    gap: 8px;
  }
  .intel-card {
    padding: 9px 11px;
    border-radius: 9px;
    border: 1px solid light-dark(var(--border), #263f4c);
    background: light-dark(var(--bg-overlay), #0c1b24);
    display: grid;
    gap: 3px;
  }
  .intel-card[data-status='blocker'] {
    border-color: light-dark(oklch(0.7 0.11 22), #7a3c48);
  }
  .intel-card[data-status='attention'] {
    border-color: light-dark(oklch(0.72 0.08 82), #6e5932);
  }
  .intel-label {
    font-size: 11px;
    color: var(--text-muted);
  }
  .intel-value {
    font-size: 16px;
    color: var(--text-primary);
  }
  .intel-card small {
    font-size: 10.5px;
    color: var(--text-muted);
  }
  .intel-meta {
    opacity: 0.85;
  }
  .intel-split {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .intel-box {
    padding: 10px 12px;
    border-radius: 9px;
    border: 1px solid light-dark(var(--border), #253d4a);
    background: light-dark(var(--bg-overlay), #0c1b24);
    display: grid;
    gap: 8px;
    font-size: 12px;
  }
  .intel-box h3 {
    margin: 0;
    font-size: 13px;
  }
  .intel-note {
    margin: 0;
    font-size: 11.5px;
    color: var(--text-muted);
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .intel-empty {
    margin: 0;
    font-size: 12px;
    color: var(--text-muted);
  }
  .drift-dl {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin: 0;
  }
  .drift-dl dt {
    font-size: 10.5px;
    color: var(--text-muted);
  }
  .drift-dl dd {
    margin: 2px 0 0;
    font-size: 12px;
  }
  .cong-stats {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    font-size: 11.5px;
    color: var(--text-muted);
  }
  .intel-list {
    margin: 0;
    padding-inline-start: 16px;
    display: grid;
    gap: 6px;
    font-size: 11.5px;
  }
  .intel-list li.hard {
    color: light-dark(oklch(0.45 0.14 22), #ffb4bc);
  }
  .timing-row {
    list-style: none;
    margin-inline-start: -16px;
    padding: 7px 9px;
    border-radius: 7px;
    border: 1px solid light-dark(var(--border), #27404d);
    background: light-dark(var(--bg-elevated), #10232e);
    display: grid;
    gap: 2px;
  }
  .timing-badge {
    display: inline-block;
    margin-inline-start: 6px;
    padding: 1px 6px;
    border-radius: 5px;
    font-size: 10px;
    background: light-dark(var(--bg-overlay), #173440);
    color: light-dark(oklch(0.42 0.09 182), #8ee4d4);
  }
  .intel-warn {
    color: light-dark(oklch(0.45 0.09 82), #f2d29b);
  }
  .review-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10px;
    flex-wrap: wrap;
  }
  .review-links {
    display: flex;
    gap: 6px;
  }
  .review-links a {
    padding: 5px 9px;
    font-size: 11.5px;
    text-decoration: none;
  }
  .suggestion-list {
    display: grid;
    gap: 8px;
  }
  .suggestion-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    padding: 8px 10px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #284250);
    background: light-dark(var(--bg-elevated), #10232e);
  }
  .suggestion-row small {
    display: block;
    color: var(--text-muted);
    font-size: 11px;
  }
  .tabular {
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 820px) {
    .intel-split,
    .drift-dl {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
