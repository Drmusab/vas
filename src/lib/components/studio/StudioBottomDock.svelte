<script lang="ts">
  import { ChevronDown, ChevronUp, Compass, FileSpreadsheet, Layers, Radio } from 'lucide-svelte';
  import type { InterchangeFormat } from '$lib/studio/domain';
  import type { StudioWorkspaceStore } from '$lib/studio/workspace.svelte';

  let { store }: { store: StudioWorkspaceStore } = $props();

  const formats: { id: InterchangeFormat; label: string }[] = [
    { id: 'opentimelineio', label: 'OpenTimelineIO (.otio)' },
    { id: 'aaf', label: 'AAF (.aaf)' },
    { id: 'fcpxml', label: 'FCPXML (.fcpxml)' },
    { id: 'native-project', label: 'Native Project (.fcpj/.blend)' },
    { id: 'rendered-master', label: 'Rendered Master (.mov)' },
    { id: 'audio-stems', label: 'Audio Stems (.wav)' },
  ];
</script>

<section class="st-dock" aria-label="Studio semantic map and diagnostics dock">
  <div class="st-dock-header">
    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="st-btn {store.dockTab === 'scene-map' ? 'ai' : ''}"
        onclick={() => {
          store.dockTab = 'scene-map';
          store.dockCollapsed = false;
        }}
      >
        <Compass size={12} />
        <span>Semantic Scene Map (Read-Only)</span>
      </button>
      <button
        type="button"
        class="st-btn {store.dockTab === 'interchange' ? 'ai' : ''}"
        onclick={() => {
          store.dockTab = 'interchange';
          store.dockCollapsed = false;
        }}
      >
        <FileSpreadsheet size={12} />
        <span>Interchange &amp; Feature Loss</span>
      </button>
      <button
        type="button"
        class="st-btn {store.dockTab === 'capability-coverage' ? 'ai' : ''}"
        onclick={() => {
          store.dockTab = 'capability-coverage';
          store.dockCollapsed = false;
        }}
      >
        <Layers size={12} />
        <span>Gate 03 Domains ({store.gate03Map.length})</span>
      </button>
      <button
        type="button"
        class="st-btn {store.dockTab === 'events' ? 'ai' : ''}"
        onclick={() => {
          store.dockTab = 'events';
          store.dockCollapsed = false;
        }}
      >
        <Radio size={12} />
        <span>CIB Events ({store.data.events.length})</span>
      </button>
    </div>

    <button
      type="button"
      class="st-btn"
      aria-expanded={!store.dockCollapsed}
      onclick={() => (store.dockCollapsed = !store.dockCollapsed)}
    >
      {#if store.dockCollapsed}
        <ChevronUp size={13} />
        <span>Expand Dock</span>
      {:else}
        <ChevronDown size={13} />
        <span>Collapse Dock</span>
      {/if}
    </button>
  </div>

  {#if !store.dockCollapsed}
    <div class="st-dock-body">
      {#if store.dockTab === 'scene-map'}
        <div class="mb-2 flex items-center justify-between gap-2 text-[9.5px] text-slate-400">
          <span>
            Read-Only Semantic Scene Execution Map — VAS Studio coordinates scene intent &amp;
            proposals; frame-level multitrack NLE editing lives in FilmCraft / external tools.
          </span>
          <span class="st-badge info">Zero Browser NLE Duplication</span>
        </div>
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {#each store.workspaceScenes as sc (sc.id)}
            <button
              type="button"
              class="st-card-elevated text-start transition {store.selectedSceneId === sc.id
                ? 'ring-1 ring-teal-400'
                : ''}"
              onclick={() => store.selectScene(sc.id)}
            >
              <div class="flex items-center justify-between gap-2">
                <strong class="text-[10.5px] text-slate-100">{sc.code} · {sc.title}</strong>
                <span
                  class="st-badge {sc.executionStatus === 'approved'
                    ? 'ok'
                    : sc.executionStatus === 'missing-assets'
                      ? 'err'
                      : 'sim'}"
                >
                  {sc.executionStatus}
                </span>
              </div>
              <p class="mt-1 truncate text-[9.5px] text-slate-400">{sc.narrativeObjective}</p>
              <div
                class="mt-1.5 flex items-center justify-between font-mono text-[9px] text-teal-300"
              >
                <span>
                  f{sc.contentRange.startFrame}..{sc.contentRange.startFrame +
                    sc.contentRange.durationFrames}
                </span>
                <span>{sc.resolutionLabel} · {sc.aspectRatio}</span>
              </div>
            </button>
          {/each}
        </div>
      {:else if store.dockTab === 'interchange'}
        {@const losslessAllowed = store.interchangeReport.every((f) => f.support === 'preserved')}
        <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="text-[10px] font-semibold text-slate-200">Interchange Format:</span>
            <select
              class="st-select"
              aria-label="Interchange compatibility format"
              value={store.selectedInterchangeFormat}
              onchange={(e) => {
                store.selectedInterchangeFormat = e.currentTarget.value as InterchangeFormat;
              }}
            >
              {#each formats as fmt (fmt.id)}
                <option value={fmt.id}>{fmt.label}</option>
              {/each}
            </select>
            <span class="st-badge {losslessAllowed ? 'ok' : 'sim'}">
              {losslessAllowed
                ? 'Native Fidelity'
                : 'Loss / Bake Warnings Present (Never Claimed Lossless)'}
            </span>
          </div>
          <span class="text-[9.5px] text-slate-400">
            {store.interchangeReport.length} compatibility checks evaluated
          </span>
        </div>
        <div class="grid grid-cols-1 gap-2 md:grid-cols-3">
          {#each store.interchangeReport as finding (finding.featureId)}
            <div class="rounded border border-slate-700/80 bg-slate-900/60 p-2">
              <div class="flex items-center justify-between gap-1">
                <strong class="text-[10px] text-slate-100">{finding.featureLabel}</strong>
                <span
                  class="st-badge {finding.support === 'preserved'
                    ? 'ok'
                    : finding.support === 'lost'
                      ? 'err'
                      : 'sim'}"
                >
                  {finding.support}
                </span>
              </div>
              <p class="mt-1 text-[9.5px] text-slate-300">{finding.message}</p>
              <p class="mt-0.5 text-[9px] text-teal-300">Alt: {finding.recommendedAlternative}</p>
            </div>
          {/each}
        </div>
      {:else if store.dockTab === 'capability-coverage'}
        <div class="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-6">
          {#each store.gate03Map as cap (cap.id)}
            <div class="rounded border border-slate-700/80 bg-slate-900/60 p-2">
              <div class="flex items-center justify-between gap-1">
                <span class="font-mono text-[9.5px] font-bold uppercase text-sky-300">
                  {cap.domain}
                </span>
                <span
                  class="st-badge {cap.coverageState === 'unsupported'
                    ? 'err'
                    : cap.coverageState === 'documented-by-provider'
                      ? 'info'
                      : 'sim'}"
                >
                  {cap.coverageState}
                </span>
              </div>
              <p class="mt-1 line-clamp-2 text-[9px] text-slate-300">{cap.label}</p>
            </div>
          {/each}
        </div>
      {:else}
        <div class="space-y-1.5">
          {#each store.data.events as ev (ev.id)}
            <div
              class="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-900/60 px-2.5 py-1.5"
            >
              <div class="flex items-center gap-2">
                <span class="font-mono text-[9px] text-teal-300">#{ev.sequence}</span>
                <span class="st-badge info">{ev.kind}</span>
                <span class="text-[10px] text-slate-200">{ev.detail}</span>
              </div>
              <span class="font-mono text-[9px] text-slate-400">{ev.observedAt}</span>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</section>
