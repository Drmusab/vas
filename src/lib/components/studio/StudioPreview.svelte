<script lang="ts">
  import { AlertOctagon, Clock, Eye, GitCompare, Image as ImageIcon } from 'lucide-svelte';
  import type { PreviewSource } from '$lib/studio/domain';
  import type { StudioWorkspaceStore } from '$lib/studio/workspace.svelte';

  let {
    store,
    overrideSource,
    overrideTitle,
    overrideCode,
    overrideResolution,
    overrideAspect,
    compact = false,
  }: {
    store: StudioWorkspaceStore;
    overrideSource?: PreviewSource;
    overrideTitle?: string;
    overrideCode?: string;
    overrideResolution?: string;
    overrideAspect?: string;
    compact?: boolean;
  } = $props();

  let scene = $derived(store.activeScene);
  let source = $derived<PreviewSource>(
    overrideSource ?? scene?.previewSource ?? { kind: 'unavailable', reason: 'No scene selected.' },
  );
  let titleText = $derived(overrideTitle ?? scene?.title ?? 'Untitled');
  let codeText = $derived(overrideCode ?? scene?.code ?? 'SC');
  let resText = $derived(overrideResolution ?? scene?.resolutionLabel ?? '4K');
  let aspectText = $derived(overrideAspect ?? scene?.aspectRatio ?? '16:9');

  function formatFrameTimecode(frame: number, num: number, den: number): string {
    const fps = Math.max(1, Math.round(num / Math.max(1, den)));
    const totalSeconds = Math.floor(frame / fps);
    const remFrames = frame % fps;
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `00:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(remFrames).padStart(2, '0')}`;
  }
</script>

<section class="st-card" aria-label="Studio media preview">
  <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
    <div class="flex flex-wrap items-center gap-2">
      <span class="st-badge info">{codeText}</span>
      <h2 class="text-xs font-semibold text-slate-100">{titleText}</h2>
      <span class="st-badge">{resText}</span>
      <span class="st-badge">{aspectText}</span>
      {#if source.kind === 'local-poster'}
        <span class="st-badge sim" title="Static reference frame; video playback is not simulated">
          Poster-Only Preview · Static Still
        </span>
      {:else if source.kind === 'illustrative-svg'}
        <span class="st-badge err">Illustrative Diagnostic Frame</span>
      {:else if source.kind === 'unavailable'}
        <span class="st-badge err">Preview Unavailable</span>
      {:else}
        <span class="st-badge ok">Local Playable Video</span>
      {/if}
    </div>

    {#if !compact}
      <div class="flex items-center gap-2">
        {#if store.focusMode === 'cinema'}
          <button type="button" class="st-btn" onclick={() => (store.focusMode = 'standard')}>
            <Eye size={12} />
            <span>Exit Cinema Focus</span>
          </button>
        {/if}
        <a href="/studio/review-compare" class="st-btn">
          <GitCompare size={12} />
          <span>Compare Versions</span>
        </a>
      </div>
    {/if}
  </div>

  <div class="st-preview-frame" style={compact ? 'max-height: 220px;' : undefined}>
    {#if source.kind === 'local-video'}
      <!-- Real playable HTML5 video ONLY when a verified local video asset exists -->
      <!-- svelte-ignore a11y_media_has_caption -->
      <video controls src={source.src}> Your browser does not support HTML5 video. </video>
    {:else if source.kind === 'local-poster'}
      <img src={source.src} alt={`${codeText} ${titleText} reference still`} />
      {#if !compact}
        <div
          class="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-700/80 bg-slate-950/85 px-3 py-1.5 text-[10px] text-slate-200"
        >
          <span class="inline-flex items-center gap-1.5">
            <ImageIcon size={12} class="text-amber-300" />
            <span>
              Static Poster Reference ({source.src}) — Playable NLE render remains external to
              frontend simulation
            </span>
          </span>
          {#if scene}
            <span class="font-mono text-teal-300">
              Content Range: {scene.contentRange.durationFrames}f @ {scene.contentRange.rate
                .numerator}/{scene.contentRange.rate.denominator}fps
            </span>
          {/if}
        </div>
      {/if}
    {:else if source.kind === 'illustrative-svg'}
      <div
        class="flex h-full w-full flex-col items-center justify-center bg-slate-950 p-4 text-center"
      >
        <svg
          viewBox="0 0 420 150"
          class="h-32 w-full max-w-md"
          role="img"
          aria-label="Illustrative offline media diagnostic diagram"
        >
          <rect
            x="8"
            y="8"
            width="404"
            height="134"
            rx="8"
            fill="#181016"
            stroke="#f87171"
            stroke-dasharray="6 4"
          />
          <line x1="8" y1="8" x2="412" y2="142" stroke="#7f1d1d" stroke-width="1.5" />
          <line x1="412" y1="8" x2="8" y2="142" stroke="#7f1d1d" stroke-width="1.5" />
          <rect x="75" y="46" width="270" height="58" rx="6" fill="#0b1118" stroke="#fbbf24" />
          <text
            x="210"
            y="72"
            text-anchor="middle"
            fill="#fca5a5"
            font-size="11"
            font-weight="bold"
          >
            OFFLINE MEDIA PLACEHOLDER DETECTED
          </text>
          <text x="210" y="91" text-anchor="middle" fill="#cbd5e1" font-size="9.5">
            Fixture: {source.fixtureId} · Missing AST-VID-SC03-B@v1 @ Frame 312
          </text>
        </svg>
        <p class="mt-1 text-[10px] text-rose-300">
          Export completed technically, but offline media blocks QC &amp; Delivery Readiness.
        </p>
      </div>
    {:else}
      <div
        class="flex h-full w-full flex-col items-center justify-center gap-2 bg-slate-950/90 p-6 text-center"
        data-preview-state="unavailable"
      >
        <AlertOctagon size={26} class="text-rose-400" />
        <p class="text-xs font-semibold text-slate-100">Preview Honestly Unavailable</p>
        <p class="max-w-md text-[10.5px] text-slate-400">{source.reason}</p>
        <span class="st-badge sim">No playable video stream or registered still bound</span>
      </div>
    {/if}
  </div>

  {#if !compact}
    <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="inline-flex items-center gap-1 text-[9.5px] font-semibold text-slate-400">
          <Clock size={11} class="text-teal-400" />
          <span>Rational Time Markers:</span>
        </span>
        {#each store.validatedTemporalMarkers as item (item.ref.id)}
          <button
            type="button"
            class="st-btn {store.selectedTemporalMarkerId === item.ref.id ? 'ai' : ''}"
            onclick={() => (store.selectedTemporalMarkerId = item.ref.id)}
            title={`${item.ref.timeDomain} domain · ${item.validation.valid ? 'Validated rational frame range' : item.validation.errors.join('; ')}`}
          >
            <span class="font-mono">
              {formatFrameTimecode(
                item.ref.range.startFrame,
                item.ref.range.rate.numerator,
                item.ref.range.rate.denominator,
              )}
            </span>
            <span>{item.ref.label}</span>
          </button>
        {/each}
      </div>
      <span class="text-[9.5px] text-slate-400">
        Doc Revision: <strong class="font-mono text-teal-300"
          >{store.latestDocumentSnapshot?.revisionId ?? 'unobserved'}</strong
        >
      </span>
    </div>
  {/if}
</section>
