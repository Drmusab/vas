<script lang="ts">
  import {
    ChevronLeft,
    ChevronRight,
    Maximize2,
    Minimize2,
    RotateCcw,
    Table2,
    ZoomIn,
  } from 'lucide-svelte';
  import type { RetentionTemporalAlignmentMode, RetentionWorkbenchMode } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  const modes: { id: RetentionWorkbenchMode; label: string }[] = [
    { id: 'workbench', label: 'Retention Workbench' },
    { id: 'comparative', label: 'Comparative Analysis' },
    { id: 'event-review', label: 'Event Review & Friction' },
    { id: 'calibration', label: 'Prediction Calibration' },
    { id: 'snapshots', label: 'Snapshot History' },
  ];

  function fmtSec(ms: number): string {
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }
</script>

<section
  class="an-card space-y-2.5"
  aria-label="Content and Retention V15 contextual mode and layer controls"
>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div
      class="flex flex-wrap items-center gap-1.5"
      role="tablist"
      aria-label="Retention analytical modes"
    >
      {#each modes as m (m.id)}
        <button
          type="button"
          role="tab"
          aria-selected={store.retentionWorkbenchMode === m.id}
          class="an-mode-pill {store.retentionWorkbenchMode === m.id ? 'active' : ''}"
          onclick={() => {
            store.retentionWorkbenchMode = m.id;
            if (m.id === 'comparative') store.activeRetentionDockTab = 'baseline';
            else if (m.id === 'event-review') store.activeRetentionDockTab = 'friction';
            else if (m.id === 'calibration') store.activeRetentionDockTab = 'calibration';
            else if (m.id === 'snapshots') store.activeRetentionDockTab = 'history';
            else store.activeRetentionDockTab = 'events';
          }}
        >
          {m.label}
        </button>
      {/each}
    </div>

    <div class="flex flex-wrap items-center gap-1.5">
      {#if store.activeRevisionBindingValidation}
        {@const rv = store.activeRevisionBindingValidation}
        <span
          class="an-badge {rv.effectiveState === 'verified'
            ? 'pos'
            : rv.effectiveState === 'revision-mismatch' || rv.effectiveState === 'unmapped'
              ? 'crit'
              : 'sim'}"
          data-v15-binding-state={rv.effectiveState}
        >
          Revision Binding: {rv.effectiveState}
        </span>
      {/if}

      <button
        type="button"
        class="an-btn {store.showRetentionDataTable ? 'ai' : ''}"
        aria-pressed={store.showRetentionDataTable}
        onclick={() => (store.showRetentionDataTable = !store.showRetentionDataTable)}
      >
        <Table2 size={12} />
        <span>Data Table</span>
      </button>

      <button
        type="button"
        class="an-btn {store.focusWorkbenchMode ? 'primary' : ''}"
        aria-pressed={store.focusWorkbenchMode}
        onclick={() => (store.focusWorkbenchMode = !store.focusWorkbenchMode)}
      >
        {#if store.focusWorkbenchMode}
          <Minimize2 size={12} />
          <span>Exit Focus</span>
        {:else}
          <Maximize2 size={12} />
          <span>Focus Workbench</span>
        {/if}
      </button>
    </div>
  </div>

  <!-- Snapshot, Baseline, Temporal Alignment Mode & Zoom Bar -->
  <div
    class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2 text-[10px]"
  >
    <div class="flex flex-wrap items-center gap-2">
      <label class="flex items-center gap-1">
        <span class="text-slate-400">Snapshot:</span>
        <select
          class="an-select"
          aria-label="Selected retention snapshot"
          value={store.activeRetentionSnapshot?.id ?? ''}
          disabled={store.publicationSnapshots.length === 0}
          onchange={(e) => (store.selectedSnapshotId = e.currentTarget.value)}
        >
          {#if store.publicationSnapshots.length === 0}
            <option value="">No retention snapshot</option>
          {:else}
            {#each store.publicationSnapshots as snap (snap.id)}
              <option value={snap.id}>{snap.label}</option>
            {/each}
          {/if}
        </select>
      </label>

      <label class="flex items-center gap-1">
        <span class="text-slate-400">Baseline Curve:</span>
        <select
          class="an-select"
          aria-label="Selected retention baseline curve"
          value={store.activeRetentionBaselineCurve?.id ?? ''}
          disabled={store.publicationBaselineCurves.length === 0}
          onchange={(e) => (store.selectedRetentionBaselineId = e.currentTarget.value)}
        >
          {#if store.publicationBaselineCurves.length === 0}
            <option value="">No baseline curve</option>
          {:else}
            {#each store.publicationBaselineCurves as bc (bc.id)}
              <option value={bc.id}>{bc.label}</option>
            {/each}
          {/if}
        </select>
      </label>

      <label class="flex items-center gap-1">
        <span class="text-slate-400">Time Alignment:</span>
        <select
          class="an-select"
          aria-label="Temporal comparison alignment mode"
          value={store.temporalAlignmentMode}
          onchange={(e) =>
            (store.temporalAlignmentMode = e.currentTarget.value as RetentionTemporalAlignmentMode)}
        >
          <option value="absolute-time">Absolute Content Time</option>
          <option value="normalized-time">Normalized Elapsed Ratio</option>
          <option value="semantic-segment">Semantic Segment Alignment</option>
        </select>
      </label>
    </div>

    <div class="flex flex-wrap items-center gap-1">
      <button
        type="button"
        class="an-btn {store.showObservedLayer ? 'primary' : ''}"
        aria-pressed={store.showObservedLayer}
        onclick={() => (store.showObservedLayer = !store.showObservedLayer)}
      >
        Observed
      </button>
      <button
        type="button"
        class="an-btn {store.showBaselineLayer ? 'comp' : ''}"
        aria-pressed={store.showBaselineLayer}
        onclick={() => (store.showBaselineLayer = !store.showBaselineLayer)}
      >
        Baseline
      </button>
      <button
        type="button"
        class="an-btn {store.showDeltaLayer ? 'ai' : ''}"
        aria-pressed={store.showDeltaLayer}
        onclick={() => (store.showDeltaLayer = !store.showDeltaLayer)}
      >
        Delta (Δ)
      </button>
      <button
        type="button"
        class="an-btn {store.showEventsLayer ? 'ai' : ''}"
        aria-pressed={store.showEventsLayer}
        onclick={() => (store.showEventsLayer = !store.showEventsLayer)}
      >
        Events
      </button>
      <button
        type="button"
        class="an-btn {store.showSemanticLayer ? 'ai' : ''}"
        aria-pressed={store.showSemanticLayer}
        onclick={() => (store.showSemanticLayer = !store.showSemanticLayer)}
      >
        Semantic
      </button>
      <button
        type="button"
        class="an-btn {store.showAnomalyBandLayer ? 'ai' : ''}"
        aria-pressed={store.showAnomalyBandLayer}
        onclick={() => (store.showAnomalyBandLayer = !store.showAnomalyBandLayer)}
        title="Empirical p25–p75 cohort spread (not a confidence interval for the mean)"
      >
        p25–p75 Band
      </button>

      <span class="mx-0.5 text-slate-700">|</span>

      <button
        type="button"
        class="an-btn"
        title="Zoom into active selected interval without inventing sub-bin measurements"
        onclick={() => store.zoomToSelectedRange()}
      >
        <ZoomIn size={12} />
        <span>Zoom Selection</span>
      </button>
      {#if store.zoomRangeMs}
        <button
          type="button"
          class="an-btn"
          aria-label="Pan zoom window earlier"
          onclick={() => store.panRetentionZoom(-1)}
        >
          <ChevronLeft size={12} />
        </button>
        <span class="font-mono text-[9px] text-teal-300">
          {fmtSec(store.zoomRangeMs.startMs)}–{fmtSec(store.zoomRangeMs.endMs)}
        </span>
        <button
          type="button"
          class="an-btn"
          aria-label="Pan zoom window later"
          onclick={() => store.panRetentionZoom(1)}
        >
          <ChevronRight size={12} />
        </button>
        <button type="button" class="an-btn" onclick={() => store.resetRetentionZoom()}>
          <RotateCcw size={11} />
          <span>Fit All</span>
        </button>
      {/if}
    </div>
  </div>
</section>
