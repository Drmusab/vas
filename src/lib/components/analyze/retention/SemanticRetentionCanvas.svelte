<script lang="ts">
  import {
    AlertOctagon,
    Bookmark,
    Compass,
    Image as ImageIcon,
    SkipBack,
    SkipForward,
    Target,
  } from 'lucide-svelte';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  let bookmarkNoteDraft = $state('');

  function fmtMs(ms: number): string {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  let geom = $derived.by(() => {
    const snap = store.activeRetentionSnapshot;
    const samples = store.visibleSnapshotSamples;
    if (!snap || samples.length === 0) return null;

    const w = 680;
    const h = 192;
    const dh = 96;
    const padL = 44;
    const padR = 16;
    const padT = 22;
    const padB = 24;

    const zStart = store.effectiveZoomRange.startMs;
    const zEnd = Math.max(zStart + 1000, store.effectiveZoomRange.endMs);

    const baseCurve =
      store.activeRetentionBaselineCheck?.status === 'ok'
        ? store.activeRetentionBaselineCheck.value
        : undefined;

    const isIndex = snap.valueUnit === 'index';
    const maxVal = isIndex
      ? 1.1
      : Math.max(
          106,
          ...samples.map((s) => s.value ?? 0),
          ...(baseCurve?.samples.map((bs) => Math.max(bs.value ?? 0, bs.p75Band ?? 0)) ?? []),
        );

    const xMs = (ms: number) =>
      padL +
      ((Math.max(zStart, Math.min(zEnd, ms)) - zStart) / (zEnd - zStart)) * (w - padL - padR);
    const yVal = (v: number) => h - padB - (v / maxVal) * (h - padT - padB);

    // Build Observed Retention polyline segments (breaking cleanly on missing bins!)
    const obsSegments: string[] = [];
    let curr: string[] = [];
    for (const s of samples) {
      const mid = (s.range.startMs + s.range.endMs) / 2;
      if (s.value === null || s.availability !== 'available') {
        if (curr.length > 0) {
          obsSegments.push(curr.join(' '));
          curr = [];
        }
      } else {
        curr.push(`${xMs(mid).toFixed(1)},${yVal(s.value).toFixed(1)}`);
      }
    }
    if (curr.length > 0) obsSegments.push(curr.join(' '));

    // Matched Baseline polyline & optional p25-p75 percentile band polygon
    let basePoints = '';
    let bandPolygon = '';
    if (baseCurve) {
      const visBase = baseCurve.samples.filter(
        (bs) => bs.range.endMs > zStart && bs.range.startMs < zEnd && bs.value !== null,
      );
      basePoints = visBase
        .map(
          (bs) =>
            `${xMs((bs.range.startMs + bs.range.endMs) / 2).toFixed(1)},${yVal(bs.value!).toFixed(1)}`,
        )
        .join(' ');

      const withBands = visBase.filter(
        (bs) =>
          bs.p25Band !== undefined &&
          bs.p25Band !== null &&
          bs.p75Band !== undefined &&
          bs.p75Band !== null,
      );
      if (withBands.length > 1) {
        const upper = withBands.map(
          (bs) =>
            `${xMs((bs.range.startMs + bs.range.endMs) / 2).toFixed(1)},${yVal(bs.p75Band!).toFixed(1)}`,
        );
        const lower = [...withBands]
          .reverse()
          .map(
            (bs) =>
              `${xMs((bs.range.startMs + bs.range.endMs) / 2).toFixed(1)},${yVal(bs.p25Band!).toFixed(1)}`,
          );
        bandPolygon = [...upper, ...lower].join(' ');
      }
    }

    // Delta series (Observed - Baseline) when compatible!
    const deltaSegments: string[] = [];
    const maxAbsDelta = 22;
    const yDelta = (d: number) => {
      const clamped = Math.max(-maxAbsDelta, Math.min(maxAbsDelta, d));
      const midY = dh / 2;
      return midY - (clamped / maxAbsDelta) * (dh / 2 - 14);
    };

    if (store.alignedRetentionSeries?.status === 'ok' && !isIndex) {
      let dCurr: string[] = [];
      for (const row of store.alignedRetentionSeries.value) {
        if (row.range.endMs <= zStart || row.range.startMs >= zEnd) continue;
        const mid = (row.range.startMs + row.range.endMs) / 2;
        if (row.delta === null) {
          if (dCurr.length > 0) {
            deltaSegments.push(dCurr.join(' '));
            dCurr = [];
          }
        } else {
          dCurr.push(`${xMs(mid).toFixed(1)},${yDelta(row.delta).toFixed(1)}`);
        }
      }
      if (dCurr.length > 0) deltaSegments.push(dCurr.join(' '));
    }

    return {
      w,
      h,
      dh,
      zStart,
      zEnd,
      isIndex,
      maxVal,
      xMs,
      yVal,
      yDelta,
      obsSegments,
      basePoints,
      bandPolygon,
      deltaSegments,
    };
  });
</script>

{#if store.activePublication}
  {@const pub = store.activePublication}
  <section class="an-card space-y-3" aria-label="Semantic Retention Workbench">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="text-xs font-bold text-slate-100">
          Semantic Retention Workbench — {pub.title}
        </h2>
        <p class="text-[9.5px] text-slate-400">
          Published Artifact <code class="text-teal-300"
            >{pub.publishedArtifactRef.entityId}@{pub.publishedArtifactRef.revisionId}</code
          >
          · Platform: <strong class="text-slate-200">{pub.platform}</strong> (never mislabeled as
          VAS) · Actual Resolution:
          <strong class="text-sky-300">
            {store.activeRetentionSnapshot
              ? `${store.activeRetentionSnapshot.nativeBinCount} measurement bins (~${Math.round(store.activeRetentionSnapshot.nominalBinDurationMs / 1000)}s nominal)`
              : 'No temporal curve'}
          </strong>
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 text-[9.5px]">
        <span class="an-badge pos">Cursor: {fmtMs(store.retentionCursorMs)}</span>
        <span class="an-badge comp">
          Range: {fmtMs(store.selectedRangeMs.startMs)}–{fmtMs(store.selectedRangeMs.endMs)} ({Math.round(
            (store.selectedRangeMs.endMs - store.selectedRangeMs.startMs) / 1000,
          )}s)
        </span>
        {#if store.zoomRangeMs}
          <span class="an-badge sim">Zoom Active (Native Bins Preserved)</span>
        {/if}
      </div>
    </div>

    {#if !store.activeRetentionSnapshot || !geom}
      <div
        class="rounded-lg border border-amber-500/40 bg-amber-950/20 p-6 text-center text-xs text-amber-200"
        data-retention-unsupported="true"
      >
        Temporal video retention telemetry is unavailable or unsupported for <strong
          >{pub.title}</strong
        >
        ({pub.platform} · {pub.contentFormat}). Analyze never fabricates video retention curves for
        newsletters, articles, or unimported clips.
      </div>
    {:else}
      <!-- Top Workbench Split: Synchronized Read-Only Content Preview + Multi-Layer Retention & Delta Canvas -->
      <div class="grid grid-cols-1 gap-3 xl:grid-cols-[276px_minmax(0,1fr)]">
        <!-- Left Tile: Read-Only Published Content Preview & Seek Controls -->
        <div class="an-card-elevated flex flex-col justify-between space-y-2.5 text-[10px]">
          <div class="space-y-2">
            <div class="flex items-center justify-between gap-1">
              <span class="an-badge pos">
                Published {pub.publishedArtifactRef.revisionId} (Analyzed)
              </span>
              <span class="font-mono text-[9.5px] text-slate-300">
                {pub.durationMs ? fmtMs(pub.durationMs) : pub.contentFormat}
              </span>
            </div>

            {#if pub.previewSource.kind === 'illustrative-svg'}
              <div class="overflow-hidden rounded-md border border-slate-700 bg-slate-950">
                <svg
                  viewBox="0 0 360 154"
                  class="h-32 w-full"
                  role="img"
                  aria-label={`${pub.title} illustrative storyboard reference frame`}
                >
                  <defs>
                    <linearGradient id="ret15-sky" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="#0b1726" />
                      <stop offset="58%" stop-color="#15324a" />
                      <stop offset="100%" stop-color="#1e293b" />
                    </linearGradient>
                    <radialGradient id="ret15-sun" cx="68%" cy="44%" r="38%">
                      <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.58" />
                      <stop offset="55%" stop-color="#38bdf8" stop-opacity="0.18" />
                      <stop offset="100%" stop-color="#0b1726" stop-opacity="0" />
                    </radialGradient>
                  </defs>
                  <rect width="360" height="154" fill="url(#ret15-sky)" />
                  <rect width="360" height="154" fill="url(#ret15-sun)" />
                  <polygon
                    points="0,128 65,86 124,110 198,64 268,102 320,76 360,108 360,154 0,154"
                    fill="#0f1f30"
                  />
                  <polygon
                    points="0,142 88,108 164,126 242,92 310,118 360,98 360,154 0,154"
                    fill="#09131d"
                  />
                  <rect
                    x="8"
                    y="8"
                    width="158"
                    height="20"
                    rx="4"
                    fill="#070d14"
                    fill-opacity="0.85"
                    stroke="#334155"
                  />
                  <text x="14" y="21" fill="#5eead4" font-size="8.5" font-family="monospace">
                    STATIC STILL · {pub.publishedArtifactRef.revisionId}/{pub.productionRevisionRef
                      .revisionId}
                  </text>
                  <rect
                    x="278"
                    y="126"
                    width="74"
                    height="20"
                    rx="4"
                    fill="#070d14"
                    fill-opacity="0.88"
                  />
                  <text x="285" y="139" fill="#e2e8f0" font-size="9" font-family="monospace">
                    {fmtMs(store.retentionCursorMs)} / {pub.durationMs
                      ? fmtMs(pub.durationMs)
                      : '--'}
                  </text>
                </svg>
                <div
                  class="border-t border-slate-800 bg-slate-950 px-2 py-1 text-[8.5px] text-amber-200"
                >
                  Illustrative Storyboard Reference (No Local Video · Zero Fake Playback Controls)
                </div>
              </div>
            {:else if pub.previewSource.kind === 'local-poster'}
              <div class="overflow-hidden rounded-md border border-slate-700 bg-slate-950">
                <img
                  src={pub.previewSource.src}
                  alt={`${pub.title} reference still`}
                  class="h-28 w-full object-cover"
                />
                <div
                  class="flex items-center justify-between px-2 py-1 text-[8.5px] text-amber-200"
                >
                  <span class="inline-flex items-center gap-1">
                    <ImageIcon size={10} />
                    <span>Poster-Only Still ({pub.previewSource.src})</span>
                  </span>
                  <span class="font-mono">{fmtMs(store.retentionCursorMs)}</span>
                </div>
              </div>
            {:else if pub.previewSource.kind === 'unavailable'}
              <div
                class="flex h-32 flex-col items-center justify-center gap-1.5 rounded-md border border-rose-500/40 bg-slate-950 p-3 text-center text-[9.5px] text-rose-200"
              >
                <AlertOctagon size={16} />
                <span>{pub.previewSource.reason}</span>
              </div>
            {/if}

            <!-- Read-Only Synchronized Seek Scrubber (Never NLE editing!) -->
            <div class="space-y-1 rounded bg-slate-950/75 p-2">
              <div class="flex items-center justify-between text-[9px] text-slate-300">
                <span>Read-Only Inspection Position</span>
                <strong class="font-mono text-teal-300">{fmtMs(store.retentionCursorMs)}</strong>
              </div>
              <input
                type="range"
                min="0"
                max={Math.max(1000, (pub.durationMs ?? 999_000) - 1000)}
                step="1000"
                value={store.retentionCursorMs}
                aria-label="Seek published content inspection timestamp"
                class="w-full accent-teal-400"
                oninput={(e) => store.seekRetentionCursor(Number(e.currentTarget.value))}
              />
              <div class="flex flex-wrap items-center justify-between gap-1 pt-0.5">
                <button
                  type="button"
                  class="an-btn"
                  onclick={() => store.seekRetentionCursor(store.retentionCursorMs - 15_000)}
                >
                  <SkipBack size={11} />
                  <span>−15s</span>
                </button>
                {#if pub.publicationId === 'pub-dep-ep03-yt'}
                  <button
                    type="button"
                    class="an-btn primary"
                    onclick={() => store.selectRetentionEvent('RET-018')}
                  >
                    <Target size={11} />
                    <span>RET-018 @ 06:00</span>
                  </button>
                {/if}
                <button
                  type="button"
                  class="an-btn"
                  onclick={() => store.seekRetentionCursor(store.retentionCursorMs + 15_000)}
                >
                  <span>+15s</span>
                  <SkipForward size={11} />
                </button>
              </div>
            </div>
          </div>

          <!-- Publication Provenance Badges + Evidence Bookmark Quick-Save -->
          <div class="space-y-1.5 border-t border-slate-700/60 pt-2 text-[9px]">
            <div class="grid grid-cols-2 gap-1 text-slate-300">
              <div>Format: <strong class="text-slate-100">{pub.contentFormat}</strong></div>
              <div>Platform: <strong class="text-slate-100">{pub.platform}</strong></div>
              <div>
                Content Age: <strong class="text-slate-100"
                  >{store.activePublicationAge.ageDays}d</strong
                >
              </div>
              <div>Origin: <strong class="text-amber-200">{pub.dataOrigin}</strong></div>
            </div>

            <div class="flex gap-1 pt-1">
              <input
                type="text"
                class="an-input min-w-0 flex-1"
                placeholder="Bookmark note for active interval..."
                aria-label="Evidence bookmark note"
                bind:value={bookmarkNoteDraft}
              />
              <button
                type="button"
                class="an-btn"
                title="Bookmark selected analytical interval without copying source media"
                onclick={() => {
                  store.saveRetentionBookmark(bookmarkNoteDraft);
                  bookmarkNoteDraft = '';
                }}
              >
                <Bookmark size={11} class="text-teal-300" />
                <span>Save</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Right Tile: Multi-Layer Retention Curve + Synchronized Delta Chart -->
        <div class="space-y-2 min-w-0">
          <!-- Semantic Segment Header Ribbon (Disabled with explanation if Revision Binding blocks semantics!) -->
          {#if store.showSemanticLayer}
            {#if store.activeRevisionBindingValidation && !store.activeRevisionBindingValidation.semanticDiagnosticsAllowed}
              <div
                class="rounded border border-rose-500/40 bg-rose-950/25 px-2.5 py-1.5 text-[9.5px] text-rose-200"
                data-semantic-blocked="true"
              >
                <strong
                  >Semantic Overlay Tracks Disabled ({store.activeRevisionBindingValidation
                    .effectiveState}):</strong
                >
                Raw retention curve remains valid and inspectable below, while Story/Script/Shot overlays
                are suppressed until revision alignment is verified.
              </div>
            {:else if store.activeCriticalSegments.length > 0}
              <div
                class="flex flex-wrap items-center gap-1 rounded border border-slate-800 bg-slate-950/70 px-2 py-1 text-[9px]"
                aria-label="Read-only Story Intelligence semantic segment ribbon"
              >
                <span class="font-semibold text-slate-400">Semantic Structure:</span>
                {#each store.activeCriticalSegments as seg (seg.id)}
                  <button
                    type="button"
                    class="rounded px-1.5 py-0.5 transition {store.selectedRangeMs.startMs ===
                    seg.range.startMs
                      ? 'bg-teal-400/20 text-teal-200 ring-1 ring-teal-400/60'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800'}"
                    onclick={() => store.selectCriticalSegment(seg.id)}
                  >
                    {seg.label} ({fmtMs(seg.range.startMs)}–{fmtMs(seg.range.endMs)})
                  </button>
                {/each}
              </div>
            {/if}
          {/if}

          <!-- Primary Observed & Matched Baseline Retention SVG -->
          <svg
            viewBox="0 0 {geom.w} {geom.h}"
            class="w-full rounded border border-slate-800 bg-slate-950/90"
            role="img"
            aria-label="Semantic retention workbench curve with synchronized cursor and event intervals"
          >
            <!-- Horizontal Reference Lines -->
            {#if !geom.isIndex}
              <line
                x1="44"
                y1={geom.yVal(100)}
                x2="664"
                y2={geom.yVal(100)}
                stroke="#334155"
                stroke-dasharray="3 3"
              />
              <text x="6" y={geom.yVal(100) + 3} fill="#94a3b8" font-size="8.5">100%</text>
              <line x1="44" y1={geom.yVal(75)} x2="664" y2={geom.yVal(75)} stroke="#1e293b" />
              <text x="11" y={geom.yVal(75) + 3} fill="#64748b" font-size="8">75%</text>
              <line x1="44" y1={geom.yVal(50)} x2="664" y2={geom.yVal(50)} stroke="#1e293b" />
              <text x="11" y={geom.yVal(50) + 3} fill="#94a3b8" font-size="8.5">50%</text>
            {:else}
              <line
                x1="44"
                y1={geom.yVal(0.5)}
                x2="664"
                y2={geom.yVal(0.5)}
                stroke="#334155"
                stroke-dasharray="3 3"
              />
              <text x="6" y={geom.yVal(0.5) + 3} fill="#94a3b8" font-size="8">0.5 idx</text>
            {/if}

            <!-- Optional Empirical p25-p75 Cohort Percentile Band -->
            {#if store.showAnomalyBandLayer && geom.bandPolygon}
              <polygon points={geom.bandPolygon} fill="rgba(56, 189, 248, 0.11)" />
            {/if}

            <!-- Selected Analytical Interval Highlight -->
            {#if store.selectedRangeMs.endMs > geom.zStart && store.selectedRangeMs.startMs < geom.zEnd}
              {@const sx1 = geom.xMs(store.selectedRangeMs.startMs)}
              {@const sx2 = geom.xMs(store.selectedRangeMs.endMs)}
              <rect
                x={sx1}
                y="20"
                width={Math.max(6, sx2 - sx1)}
                height="148"
                fill="rgba(248, 113, 113, 0.12)"
                stroke="rgba(248, 113, 113, 0.45)"
                stroke-dasharray="3 2"
              />
            {/if}

            <!-- Interactive Native Measurement Bins & Explicit Missing-Data Gaps -->
            {#each store.visibleSnapshotSamples as smp, idx (smp.id)}
              {@const x1 = geom.xMs(smp.range.startMs)}
              {@const bw = Math.max(7, geom.xMs(smp.range.endMs) - x1)}
              <rect
                x={x1}
                y="20"
                width={bw}
                height="148"
                fill={smp.value === null
                  ? 'rgba(248, 113, 113, 0.2)'
                  : store.retentionCursorMs >= smp.range.startMs &&
                      store.retentionCursorMs < smp.range.endMs
                    ? 'rgba(45, 212, 191, 0.10)'
                    : 'transparent'}
                role="button"
                tabindex="0"
                aria-label={`Inspect retention sample ${fmtMs(smp.range.startMs)} to ${fmtMs(smp.range.endMs)}`}
                onclick={() =>
                  store.seekRetentionCursor(Math.round((smp.range.startMs + smp.range.endMs) / 2))}
                onkeydown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    store.seekRetentionCursor(
                      Math.round((smp.range.startMs + smp.range.endMs) / 2),
                    );
                  } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    store.seekRetentionCursor(smp.range.endMs + 1000);
                  } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    store.seekRetentionCursor(Math.max(0, smp.range.startMs - 1000));
                  }
                }}
              />
              {#if smp.value === null}
                <text x={x1 + bw / 2} y="96" text-anchor="middle" fill="#fca5a5" font-size="8">
                  Missing
                </text>
              {/if}
              {#if idx % 2 === 0}
                <text x={x1 + 2} y="182" fill="#94a3b8" font-size="8">
                  {fmtMs(smp.range.startMs)}
                </text>
              {/if}
            {/each}

            <!-- Matched Baseline Curve -->
            {#if store.showBaselineLayer && geom.basePoints}
              <polyline
                fill="none"
                stroke="#94a3b8"
                stroke-width="1.8"
                stroke-dasharray="5 4"
                points={geom.basePoints}
              />
            {/if}

            <!-- Observed Retention Curve (Uninterpolated across gaps!) -->
            {#if store.showObservedLayer}
              {#each geom.obsSegments as seg (seg)}
                <polyline fill="none" stroke="#2dd4bf" stroke-width="2.5" points={seg} />
              {/each}
            {/if}

            <!-- Event Markers & RET-018 Callout -->
            {#if store.showEventsLayer}
              {#each store.publicationV15Events.filter((ev) => ev.id !== 'RET-018B') as ev (ev.id)}
                {#if ev.defaultFocusMs >= geom.zStart && ev.defaultFocusMs <= geom.zEnd}
                  {@const ex = geom.xMs(ev.defaultFocusMs)}
                  <g
                    role="button"
                    tabindex="0"
                    aria-label={`Select retention event ${ev.id} ${ev.title}`}
                    onclick={() => store.selectRetentionEvent(ev.id)}
                    onkeydown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        store.selectRetentionEvent(ev.id);
                      }
                    }}
                  >
                    <circle
                      cx={ex}
                      cy="26"
                      r={store.selectedV15Event?.id === ev.id ? 5.5 : 4}
                      fill={ev.severity === 'high'
                        ? '#f87171'
                        : ev.kind === 'rewatch-candidate'
                          ? '#a78bfa'
                          : '#fbbf24'}
                      stroke="#0b1118"
                      stroke-width="1.2"
                    />
                  </g>
                {/if}
              {/each}

              {#if store.selectedV15Event && store.selectedV15Event.defaultFocusMs >= geom.zStart && store.selectedV15Event.defaultFocusMs <= geom.zEnd}
                {@const cev = store.selectedV15Event}
                {@const cx = Math.min(520, Math.max(54, geom.xMs(cev.defaultFocusMs) - 66))}
                <g pointer-events="none">
                  <rect
                    x={cx}
                    y="34"
                    width="138"
                    height="30"
                    rx="5"
                    fill="#121d28"
                    fill-opacity="0.94"
                    stroke={cev.severity === 'high' ? '#f87171' : '#2dd4bf'}
                  />
                  <text x={cx + 7} y="46" fill="#f8fafc" font-size="8.5" font-weight="bold">
                    {cev.id} · {cev.kind}
                  </text>
                  <text x={cx + 7} y="58" fill="#cbd5e1" font-size="8" font-family="monospace">
                    {fmtMs(cev.range.startMs)}–{fmtMs(cev.range.endMs)} ({Math.round(
                      (cev.range.endMs - cev.range.startMs) / 1000,
                    )}s)
                  </text>
                </g>
              {/if}
            {/if}

            <!-- Synchronized Vertical Inspection Cursor -->
            {#if store.retentionCursorMs >= geom.zStart && store.retentionCursorMs <= geom.zEnd}
              {@const curX = geom.xMs(store.retentionCursorMs)}
              <line
                x1={curX}
                y1="18"
                x2={curX}
                y2="168"
                stroke="#f8fafc"
                stroke-width="1.3"
                stroke-dasharray="2 2"
              />
              <rect
                x={Math.min(622, Math.max(44, curX - 18))}
                y="4"
                width="36"
                height="14"
                rx="3"
                fill="#0f172a"
                stroke="#94a3b8"
              />
              <text
                x={Math.min(640, Math.max(62, curX))}
                y="14"
                text-anchor="middle"
                fill="#f8fafc"
                font-size="8"
                font-family="monospace"
              >
                {fmtMs(store.retentionCursorMs)}
              </text>
            {/if}
          </svg>

          <!-- Synchronized Retention Delta Chart (Observed − Baseline) -->
          {#if store.showDeltaLayer}
            {#if store.selectedRangeComparison?.status === 'incompatible' || store.selectedRangeComparison?.status === 'insufficient-data'}
              <div
                class="rounded border border-amber-500/40 bg-amber-950/25 px-3 py-2 text-[9.5px] text-amber-200"
                data-delta-suppressed="true"
              >
                <strong
                  >Retention Delta Chart Suppressed ({store.selectedRangeComparison
                    .status}):</strong
                >
                {store.selectedRangeComparison.limitations[0] ??
                  'Incompatible metric definition or insufficient baseline cohort sample.'}
              </div>
            {:else}
              <svg
                viewBox="0 0 {geom.w} {geom.dh}"
                class="w-full rounded border border-slate-800 bg-slate-950/90"
                role="img"
                aria-label="Pointwise retention delta chart in percentage points"
              >
                <line
                  x1="44"
                  y1={geom.dh / 2}
                  x2="664"
                  y2={geom.dh / 2}
                  stroke="#475569"
                  stroke-dasharray="3 3"
                />
                <text x="6" y="20" fill="#34d399" font-size="8">+15pp</text>
                <text x="12" y={geom.dh / 2 + 3} fill="#94a3b8" font-size="8">0pp</text>
                <text x="6" y={geom.dh - 10} fill="#f87171" font-size="8">−15pp</text>

                {#each geom.deltaSegments as dseg (dseg)}
                  <polyline fill="none" stroke="#fbbf24" stroke-width="2" points={dseg} />
                {/each}

                {#if store.retentionCursorMs >= geom.zStart && store.retentionCursorMs <= geom.zEnd && store.selectedRangeComparison?.pointwiseDeviation !== null && store.selectedRangeComparison?.pointwiseDeviation !== undefined}
                  {@const dx = geom.xMs(store.retentionCursorMs)}
                  {@const dy = geom.yDelta(store.selectedRangeComparison.pointwiseDeviation)}
                  <line
                    x1={dx}
                    y1="8"
                    x2={dx}
                    y2={geom.dh - 8}
                    stroke="#f8fafc"
                    stroke-dasharray="2 2"
                  />
                  <circle cx={dx} cy={dy} r="4" fill="#f87171" />
                  <text
                    x={Math.min(595, dx + 8)}
                    y={Math.max(18, dy - 4)}
                    fill="#fecaca"
                    font-size="8.5"
                    font-family="monospace"
                    font-weight="bold"
                  >
                    Δ {store.selectedRangeComparison.pointwiseDeviation > 0 ? '+' : ''}{store
                      .selectedRangeComparison.pointwiseDeviation} pp
                  </text>
                {/if}
              </svg>
            {/if}
          {/if}

          <!-- Legend -->
          <div class="flex flex-wrap items-center justify-between gap-2 text-[9px] text-slate-400">
            <div class="flex flex-wrap items-center gap-3">
              <span class="inline-flex items-center gap-1 text-teal-300">● Observed Retention</span>
              <span class="inline-flex items-center gap-1 text-slate-300">--- Matched Baseline</span
              >
              <span class="inline-flex items-center gap-1 text-amber-300"
                >— Pointwise Δ (Obs − Base)</span
              >
              <span class="inline-flex items-center gap-1 text-rose-300"
                >■ Missing Gap (Uninterpolated)</span
              >
            </div>
            {#if store.showAnomalyBandLayer}
              <span class="text-sky-300">
                Shaded band = Cohort p25–p75 spread (not CI of mean)
              </span>
            {/if}
          </div>
        </div>
      </div>

      <!-- Accessible Data Table Alternative -->
      {#if store.showRetentionDataTable}
        <div
          class="overflow-x-auto rounded border border-slate-800 bg-slate-950/80 p-2"
          data-retention-table="true"
        >
          <table class="w-full text-left text-[9.5px]">
            <thead class="border-b border-slate-800 text-slate-400">
              <tr>
                <th class="py-1">Bin Interval</th>
                <th class="py-1">Elapsed Ratio</th>
                <th class="py-1">Observed ({store.activeRetentionSnapshot.valueUnit})</th>
                <th class="py-1">Availability</th>
              </tr>
            </thead>
            <tbody>
              {#each store.visibleSnapshotSamples as s (s.id)}
                <tr class="border-b border-slate-900">
                  <td class="py-1 font-mono">{fmtMs(s.range.startMs)}–{fmtMs(s.range.endMs)}</td>
                  <td class="py-1 font-mono"
                    >{(s.elapsedRatioStart * 100).toFixed(1)}%–{(s.elapsedRatioEnd * 100).toFixed(
                      1,
                    )}%</td
                  >
                  <td class="py-1 font-mono text-teal-300">
                    {s.value !== null ? s.value : 'Missing (null)'}
                  </td>
                  <td class="py-1">{s.availability}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}

      <!-- Critical Moments Explorer Strip (P0 — Section 17.4: Synchronized Segment Navigation, NOT duplicating Key Moments!) -->
      {#if store.activeCriticalSegments.length > 0}
        <div class="border-t border-slate-800/80 pt-2.5" aria-label="Critical Moments Explorer">
          <div class="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-slate-100">
              <Compass size={13} class="text-teal-400" />
              <span
                >Critical Moments Explorer (Editorial Function Navigation · Read-Only from Story
                Intelligence)</span
              >
            </span>
            <span class="text-[9px] text-slate-400">
              Observed retention peaks never auto-create approved Key Moments
            </span>
          </div>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
            {#each store.activeCriticalSegments as seg (seg.id)}
              <button
                type="button"
                class="an-card-elevated text-left text-[9.5px] transition {store.selectedRangeMs
                  .startMs === seg.range.startMs
                  ? 'ring-1 ring-teal-400'
                  : ''}"
                data-critical-segment={seg.functionKind}
                onclick={() => store.selectCriticalSegment(seg.id)}
              >
                <div class="flex items-center justify-between gap-1">
                  <strong class="truncate text-slate-100">{seg.label}</strong>
                  <span class="font-mono text-[8.5px] text-slate-400">
                    {fmtMs(seg.range.startMs)}–{fmtMs(seg.range.endMs)}
                  </span>
                </div>
                <div class="mt-1 flex items-center justify-between font-mono text-[10.5px]">
                  {#if seg.deltaPp !== null}
                    <strong class={seg.deltaPp >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                      {seg.deltaPp > 0 ? '+' : ''}{seg.deltaPp} pp
                    </strong>
                    <span class="text-[8.5px] text-slate-400">
                      {seg.deltaPp >= 0 ? '↑ Over' : '↓ Under'}
                    </span>
                  {:else}
                    <span class="text-[9px] text-slate-400">N/A</span>
                  {/if}
                </div>
              </button>
            {/each}
          </div>
        </div>
      {/if}
    {/if}
  </section>
{/if}
