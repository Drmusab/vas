<script lang="ts">
  import { AlertTriangle, Bot, CheckCircle2, Send, ShieldAlert, Sparkles } from 'lucide-svelte';
  import type { DiagnosticReviewStatus } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  let dismissalRationale = $state('');

  const reviewChoices: DiagnosticReviewStatus[] = [
    'proposed',
    'needs-investigation',
    'under-review',
    'reviewed',
    'dismissed',
  ];

  const bridgeDestinations: {
    key:
      | 'experiments'
      | 'learning'
      | 'story-intelligence'
      | 'teaching-flow'
      | 'script'
      | 'storyboard'
      | 'studio'
      | 'channels'
      | 'ai-system'
      | 'series-studio';
    label: string;
    detail: string;
  }[] = [
    { key: 'experiments', label: 'Experiments', detail: 'Test earlier concrete example / split' },
    { key: 'learning', label: 'Learning Draft', detail: 'Descriptive draft only (not causal law)' },
    {
      key: 'story-intelligence',
      label: 'Story Intelligence',
      detail: 'Narrative / Key Moment candidate',
    },
    { key: 'teaching-flow', label: 'Teaching Flow', detail: 'Prerequisite & analog ordering' },
    { key: 'script', label: 'Script', detail: 'Reference published r3 vs editable r7' },
    { key: 'storyboard', label: 'Storyboard', detail: 'Visual diagram scaffolding note' },
    { key: 'studio', label: 'Studio Review', detail: 'Focused pacing review on v0.27' },
    { key: 'channels', label: 'Channels', detail: 'Packaging expectation alignment' },
    { key: 'ai-system', label: 'AI System', detail: 'Prediction calibration evaluation' },
  ];

  function fmtMs(ms: number): string {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  let ev = $derived(store.selectedV15Event);
  let comp = $derived(store.selectedRangeComparison);
  let qual = $derived(store.activeEvidenceQuality);
</script>

<div class="space-y-2.5" data-v15-evidence-inspector="true" data-evidence-passport="true">
  <!-- Header & 3 Primary Pointwise Tiles + Distinct Interval Change Strip -->
  <div class="an-card-elevated space-y-2">
    <div class="flex items-start justify-between gap-2">
      <div>
        <span class="text-[11px] font-bold text-teal-300">
          Evidence Inspector — {ev ? ev.id : 'Interval'}
        </span>
        <p class="text-[9.5px] text-slate-300">
          {ev ? ev.title : 'Selected retention interval'} · Cursor {fmtMs(store.retentionCursorMs)}
        </p>
      </div>
      {#if ev}
        <span
          class="an-badge {ev.reviewStatus === 'reviewed'
            ? 'pos'
            : ev.reviewStatus === 'needs-investigation'
              ? 'sim'
              : 'comp'}"
        >
          {ev.reviewStatus}
        </span>
      {/if}
    </div>

    {#if comp}
      <div class="grid grid-cols-3 gap-1.5 text-center">
        <div class="rounded border border-slate-700/80 bg-slate-950/80 p-1.5">
          <span class="block text-[8.5px] text-slate-400"
            >Observed @ {fmtMs(store.retentionCursorMs)}</span
          >
          <strong class="font-mono text-xs text-teal-300" data-inspector-observed="true">
            {comp.observedAtFocus !== null ? `${comp.observedAtFocus}%` : 'Unavailable'}
          </strong>
        </div>
        <div class="rounded border border-slate-700/80 bg-slate-950/80 p-1.5">
          <span class="block text-[8.5px] text-slate-400">Matched Baseline</span>
          <strong class="font-mono text-xs text-slate-200" data-inspector-baseline="true">
            {comp.baselineAtFocus !== null ? `${comp.baselineAtFocus}%` : 'Unavailable'}
          </strong>
        </div>
        <div class="rounded border border-slate-700/80 bg-slate-950/80 p-1.5">
          <span class="block text-[8.5px] text-slate-400">Pointwise Δ</span>
          <strong
            class="font-mono text-xs {comp.pointwiseDeviation !== null &&
            comp.pointwiseDeviation < 0
              ? 'text-rose-300'
              : 'text-emerald-300'}"
            data-inspector-pointwise-delta="true"
          >
            {comp.pointwiseDeviation !== null
              ? `${comp.pointwiseDeviation > 0 ? '+' : ''}${comp.pointwiseDeviation} pp`
              : comp.status}
          </strong>
        </div>
      </div>

      <!-- Section 12.3 & 12.4: Keep Within-Interval & Excess Change Explicitly Separate from Pointwise Δ! -->
      <div
        class="rounded bg-slate-950/70 px-2 py-1.5 text-[9px] text-slate-300"
        data-interval-deltas="true"
      >
        <div class="font-semibold text-sky-300">
          Distinct Within-Interval Changes ({fmtMs(comp.range.startMs)}–{fmtMs(comp.range.endMs)}):
        </div>
        <div class="mt-0.5 flex flex-wrap justify-between gap-1 font-mono">
          <span>
            Obs Change: {comp.observedIntervalChange !== null
              ? `${comp.observedIntervalChange > 0 ? '+' : ''}${comp.observedIntervalChange} pp`
              : 'N/A'}
          </span>
          <span>
            Base Change: {comp.baselineIntervalChange !== null
              ? `${comp.baselineIntervalChange > 0 ? '+' : ''}${comp.baselineIntervalChange} pp`
              : 'N/A'}
          </span>
          <strong class="text-amber-300">
            Excess: {comp.excessIntervalChange !== null
              ? `${comp.excessIntervalChange > 0 ? '+' : ''}${comp.excessIntervalChange} pp`
              : 'N/A'}
          </strong>
        </div>
      </div>
    {/if}
  </div>

  <!-- Competing Hypotheses & Alternative Explanations -->
  <div class="an-card space-y-1.5 text-[9.5px]">
    <div class="flex items-center justify-between">
      <strong class="text-purple-300">
        Competing Hypotheses ({store.activeEventHypothesesEval.scopedHypotheses.length})
      </strong>
      <span class="an-badge crit">Causality: Not Established</span>
    </div>
    {#each store.activeEventHypothesesEval.scopedHypotheses as hyp (hyp.id)}
      <div class="rounded border border-slate-800 bg-slate-950/65 p-2 space-y-1">
        <div class="flex items-center justify-between gap-1">
          <strong class="text-slate-100">{hyp.title}</strong>
          <span class="an-badge ai">{hyp.dimension}</span>
        </div>
        <p class="text-slate-300">{hyp.statement}</p>
        {#if hyp.suggestedTest}
          <p class="text-[9px] text-teal-300">Next Test: {hyp.suggestedTest}</p>
        {/if}
      </div>
    {:else}
      <p class="text-slate-400">Select an event to inspect competing friction hypotheses.</p>
    {/each}
  </div>

  <!-- 8-Dimension Evidence Quality (Replaces Arbitrary 0.87 Confidence Percentage — Section 15.4) -->
  <div class="an-card space-y-1.5 text-[9.5px]" data-evidence-quality="true">
    <div class="flex flex-wrap items-center justify-between gap-1">
      <strong class="text-slate-100">Inspectable Evidence Quality</strong>
      <span class="an-badge pos">Measurement: {qual.measurementEvidenceLabel}</span>
    </div>
    <div class="text-[9px] text-amber-200">
      Explanatory Status: <strong>{qual.explanatoryEvidenceLabel}</strong> (kept independent of measurement
      quality)
    </div>
    <div class="space-y-1 pt-0.5">
      {#each qual.dimensions as d (d.label)}
        <div
          class="flex items-center justify-between gap-2 rounded bg-slate-950/55 px-2 py-1 text-[8.5px]"
        >
          <span class="font-semibold text-slate-200">{d.label}</span>
          <span
            class={d.state === 'verified'
              ? 'text-emerald-300'
              : d.state === 'partial'
                ? 'text-sky-300'
                : 'text-amber-300'}
          >
            {d.detail}
          </span>
        </div>
      {/each}
    </div>
  </div>

  <!-- Evidence Critic -->
  <div
    class="an-card border-amber-500/40 bg-amber-950/20 space-y-1 text-[9.5px]"
    data-evidence-critic="true"
  >
    <div class="inline-flex items-center gap-1 font-bold text-amber-300">
      <ShieldAlert size={13} />
      <span>Evidence Critic — Mandatory Guardrails</span>
    </div>
    <ul class="space-y-0.5 text-amber-100/90">
      <li>• <strong>Causality not established:</strong> timing alignment never proves cause.</li>
      <li>• <strong>Playback telemetry:</strong> Not measured (client rebuffering unavailable).</li>
      <li>
        • <strong>Experiment required:</strong> verify via controlled A/B or switchback before Learning
        promotion.
      </li>
    </ul>
  </div>

  <!-- Contextual AI Retention Council (MVP 3 Specialists + Optional Expand) -->
  <div class="an-card space-y-1.5 text-[9.5px]">
    <div class="flex items-center justify-between">
      <span class="inline-flex items-center gap-1 font-bold text-purple-200">
        <Bot size={13} class="text-purple-400" />
        <span>AI Retention Council ({store.activeRetentionCouncil.length}/9 Simulated)</span>
      </span>
      <span class="an-badge sim">Simulated Only</span>
    </div>
    {#each store.activeRetentionCouncil as sp (sp.id)}
      <div class="rounded bg-slate-950/65 p-1.5 text-[9px]">
        <strong class="text-purple-300">{sp.name}:</strong>
        <span class="text-slate-300"> {sp.simulatedAssessmentForSelectedEvent}</span>
      </div>
    {/each}
    <div class="flex flex-wrap gap-1 pt-0.5">
      {#each store.retentionCouncilProfiles.filter((p) => !p.mvpDefault) as extra (extra.id)}
        <button
          type="button"
          class="an-btn text-[8.5px] {store.activeExtraRetentionCouncilIds.includes(extra.id)
            ? 'ai'
            : ''}"
          onclick={() => store.toggleRetentionCouncilSpecialist(extra.id)}
        >
          <Sparkles size={10} />
          <span>{extra.name.replace(' Analyst', '').replace(' Specialist', '')}</span>
        </button>
      {/each}
    </div>
  </div>

  <!-- Human Review Decision -->
  {#if ev}
    <div class="an-card space-y-1.5 text-[9.5px]">
      <strong class="inline-flex items-center gap-1 text-slate-100">
        <CheckCircle2 size={12} class="text-emerald-400" />
        <span>Human Review Decision ({ev.id})</span>
      </strong>
      <div class="flex flex-wrap gap-1">
        {#each reviewChoices as st (st)}
          <button
            type="button"
            class="an-btn {ev.reviewStatus === st ? 'primary' : ''}"
            onclick={() => store.updateRetentionEventReview(ev.id, st, dismissalRationale)}
          >
            {st}
          </button>
        {/each}
      </div>
      <input
        type="text"
        class="an-input w-full"
        placeholder="Required rationale if dismissing event..."
        aria-label="Event dismissal rationale"
        bind:value={dismissalRationale}
      />
    </div>
  {/if}

  <!-- Evidence-to-Action Bridge (Section 23 — Approval-Gated Local Handoff Previews) -->
  <div class="an-card space-y-1.5 text-[9.5px]" data-evidence-action-bridge="true">
    <div class="flex items-center justify-between">
      <strong class="inline-flex items-center gap-1 text-teal-300">
        <Send size={12} />
        <span>Evidence-to-Action Bridge</span>
      </strong>
      <span class="an-badge comp">Approval-Gated</span>
    </div>
    <p class="text-[9px] text-slate-400">
      Prepares local handoff previews for owning VAS modules without modifying Script, Studio,
      Channels, or AI weights.
    </p>
    {#if store.activeRevisionBindingValidation && !store.activeRevisionBindingValidation.handoffAllowed}
      <p class="rounded border border-rose-500/40 bg-rose-950/30 p-1.5 text-[9px] text-rose-200">
        <AlertTriangle size={11} class="inline" />
        Content-time creative handoffs are disabled while Revision Binding is "{store
          .activeRevisionBindingValidation.effectiveState}".
      </p>
    {/if}
    <div class="grid grid-cols-1 gap-1">
      {#each bridgeDestinations as dest (dest.key)}
        <button
          type="button"
          class="flex items-center justify-between rounded border border-slate-700/80 bg-slate-900/75 px-2.5 py-1.5 text-start hover:border-teal-400"
          onclick={() => store.createRetentionBridgeProposal(dest.key)}
        >
          <span>
            <strong class="text-slate-100">{dest.label}</strong>
            <span class="block text-[8.5px] text-slate-400">{dest.detail}</span>
          </span>
          <span class="font-mono text-[9px] text-teal-300">Draft →</span>
        </button>
      {/each}
    </div>
  </div>
</div>
