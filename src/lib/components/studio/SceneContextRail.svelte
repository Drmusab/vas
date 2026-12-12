<script lang="ts">
  import {
    AlertTriangle,
    Clapperboard,
    ExternalLink,
    FileText,
    Film,
    Lock,
    Target,
  } from 'lucide-svelte';
  import type { StudioWorkspaceStore } from '$lib/studio/workspace.svelte';

  let { store }: { store: StudioWorkspaceStore } = $props();

  let scene = $derived(store.activeScene);
  let durationSec = $derived(
    scene
      ? (
          (scene.contentRange.durationFrames * scene.contentRange.rate.denominator) /
          scene.contentRange.rate.numerator
        ).toFixed(1)
      : '0.0',
  );
</script>

{#if scene}
  <div class="st-rail-scroll" aria-label="Scene context inspector">
    <div class="st-card-elevated">
      <div class="flex items-center justify-between gap-2">
        <span class="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-100">
          <Clapperboard size={14} class="text-sky-400" />
          {scene.code} "{scene.title}"
        </span>
        <span
          class="st-badge {scene.executionStatus === 'approved'
            ? 'ok'
            : scene.executionStatus === 'missing-assets'
              ? 'err'
              : 'info'}"
        >
          {scene.executionStatus}
        </span>
      </div>
      <p class="mt-1.5 text-[10px] leading-relaxed text-slate-300">
        {scene.narrativeObjective}
      </p>
      <div class="mt-2 flex flex-wrap gap-1.5 text-[9.5px] text-slate-400">
        <span class="st-badge">Rev: {scene.revisionId}</span>
        <span class="st-badge">
          {scene.contentRange.durationFrames}f @ {scene.contentRange.rate.numerator}/{scene
            .contentRange.rate.denominator}fps ({durationSec}s)
        </span>
      </div>
    </div>

    <div class="st-card">
      <div class="flex items-center gap-1.5 text-[10.5px] font-semibold text-sky-300">
        <Target size={13} />
        <span>Creative Intent &amp; Constraints</span>
      </div>
      <p class="mt-1 text-[10px] text-slate-300">{scene.creativeIntent}</p>
      <ul class="mt-2 space-y-1 text-[9.5px] text-slate-300">
        {#each scene.constraints as constraint (constraint)}
          <li class="flex items-start gap-1.5">
            <span class="mt-0.5 text-teal-400">•</span>
            <span>{constraint}</span>
          </li>
        {/each}
      </ul>
    </div>

    <div class="st-card">
      <div class="flex items-center justify-between gap-2">
        <span class="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-amber-300">
          <Lock size={13} />
          <span>Creative Intent Lock</span>
        </span>
        <span class="text-[9px] text-slate-400">{scene.intentLock.id}</span>
      </div>
      <div class="mt-1.5 grid grid-cols-2 gap-1.5 text-[9px]">
        <div class="rounded border border-slate-700/70 bg-slate-900/60 px-2 py-1">
          Max Frames: <strong>{scene.intentLock.maxDurationFrames}f</strong>
        </div>
        <div class="rounded border border-slate-700/70 bg-slate-900/60 px-2 py-1">
          Factual Lock: <strong>{scene.intentLock.preserveFactualMeaning ? 'On' : 'Off'}</strong>
        </div>
        <div class="rounded border border-slate-700/70 bg-slate-900/60 px-2 py-1">
          Quote Lock: <strong>{scene.intentLock.preserveQuotationIntegrity ? 'On' : 'Off'}</strong>
        </div>
        <div class="rounded border border-slate-700/70 bg-slate-900/60 px-2 py-1">
          SC-02 Grade: <strong
            >{scene.intentLock.maintainScene02Continuity ? 'Match' : 'Free'}</strong
          >
        </div>
      </div>
    </div>

    <div class="st-card">
      <div class="flex items-center justify-between gap-2">
        <span class="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-teal-300">
          <Film size={13} />
          <span>Bound Library Assets</span>
        </span>
        <a
          href="/library"
          class="inline-flex items-center gap-1 text-[9.5px] text-sky-300 hover:underline"
        >
          <span>Library</span>
          <ExternalLink size={10} />
        </a>
      </div>
      <p class="mt-1 text-[10px] font-medium text-slate-200">
        {scene.assetSummary.videoRefs.length} video · {scene.assetSummary.audioRefs.length} audio · {scene
          .assetSummary.imageRefs.length} image · {scene.assetSummary.voiceoverRefs.length} VO
      </p>
      <div class="mt-2 space-y-1 text-[9px] text-slate-400">
        {#each [...scene.assetSummary.videoRefs.slice(0, 2), ...scene.assetSummary.voiceoverRefs] as ref (`${ref.assetId}-${ref.assetVersionId}`)}
          <div class="flex items-center justify-between rounded bg-slate-900/60 px-2 py-1">
            <span class="truncate font-mono text-slate-200">{ref.assetId}@{ref.assetVersionId}</span
            >
            <span class="st-badge {ref.rightsStatus === 'CLEARED_FOR_USE' ? 'ok' : 'err'}">
              {ref.rightsStatus ?? 'UNKNOWN'}
            </span>
          </div>
        {/each}
      </div>
    </div>

    <div class="st-card">
      <div class="flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-200">
        <FileText size={13} class="text-sky-400" />
        <span>Canonical Upstream Lineage</span>
      </div>
      <div class="mt-2 space-y-1.5 text-[9.5px]">
        <div class="flex items-center justify-between">
          <span class="text-slate-400">Script Block:</span>
          <a href="/pre-production/script" class="font-mono text-sky-300 hover:underline">
            {scene.scriptBlockRef.entityId}@{scene.scriptBlockRef.revisionId}
          </a>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-slate-400">Storyboard:</span>
          <a href="/pre-production/storyboard" class="font-mono text-sky-300 hover:underline">
            {scene.storyboardRef.entityId}@{scene.storyboardRef.revisionId}
          </a>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-slate-400">Shots ({scene.shotRefs.length}):</span>
          <a href="/pre-production/shot-list" class="font-mono text-sky-300 hover:underline">
            {scene.shotRefs.map((s) => s.entityId).join(', ')}
          </a>
        </div>
        {#if scene.workflowRef}
          <div class="flex items-center justify-between">
            <span class="text-slate-400">Creative Graph:</span>
            <a
              href="/pre-production/creative-workflows/editor"
              class="font-mono text-teal-300 hover:underline"
            >
              {scene.workflowRef.entityId}
            </a>
          </div>
        {/if}
        <div class="flex items-center justify-between">
          <span class="text-slate-400">Claims ({scene.evidenceClaimRefs.length}):</span>
          <a
            href="/pre-production/research/sources-evidence"
            class="font-mono text-sky-300 hover:underline"
          >
            {scene.evidenceClaimRefs.map((c) => c.entityId).join(', ') || 'None'}
          </a>
        </div>
      </div>

      <p class="mt-2.5 border-t border-slate-800 pt-2 text-[9.5px] text-slate-400">
        <strong>Notes:</strong>
        {scene.productionNotes}
      </p>

      <button
        type="button"
        class="st-btn mt-2.5 w-full"
        title="Simulate upstream Script Block BLK-03-01 revision to verify selective stale-state propagation"
        onclick={() => store.simulateUpstreamScriptBlockChange()}
      >
        <AlertTriangle size={12} class="text-amber-400" />
        <span>Simulate Script Block Revision</span>
      </button>
    </div>
  </div>
{/if}
