<script lang="ts">
  import {
    AlertTriangle,
    ArchiveRestore,
    CheckCircle2,
    GitCompare,
    History,
    Library,
    ShieldCheck,
  } from 'lucide-svelte';
  import StudioPreview from './StudioPreview.svelte';
  import type { StudioReviewFinding } from '$lib/studio/domain';
  import type { StudioWorkspaceStore } from '$lib/studio/workspace.svelte';

  let { store }: { store: StudioWorkspaceStore } = $props();

  const reviewLayers: ('all' | StudioReviewFinding['layer'])[] = [
    'all',
    'visual',
    'narrative',
    'evidence',
    'audio',
    'technical',
    'rights',
    'accessibility',
  ];

  let candidateQcChecks = $derived(
    store.data.qualityChecks.filter(
      (qc) => qc.artifactRevisionRef.entityId === store.selectedCandidate?.id,
    ),
  );
</script>

<div
  class="grid flex-1 grid-cols-1 gap-3 p-3 xl:grid-cols-[290px_minmax(0,1fr)_360px]"
  aria-label="Studio Review and Compare workspace"
>
  <!-- Left Column: Artifact Time Machine -->
  <aside class="st-card flex flex-col gap-2.5" aria-label="Artifact Time Machine">
    <div class="flex items-center justify-between gap-2">
      <h2 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
        <History size={14} class="text-teal-400" />
        <span>Artifact Time Machine</span>
      </h2>
      <span class="st-badge info">{store.workspaceCandidates.length} Versions</span>
    </div>
    <p class="text-[9.5px] text-slate-400">
      Full version lineage (`V01`–`V04`). Later exports never silently inherit creative approval or
      Library registration from earlier versions.
    </p>

    <div class="space-y-2 overflow-y-auto">
      {#each store.workspaceCandidates as cand (cand.id)}
        <div
          class="st-card-elevated space-y-1.5 text-[10px] {store.selectedCandidateId === cand.id
            ? 'ring-1 ring-teal-400'
            : ''}"
        >
          <div class="flex items-center justify-between gap-1.5">
            <strong class="text-slate-100">{cand.versionLabel} · {cand.title}</strong>
            <span
              class="st-badge {cand.reviewState === 'approved'
                ? 'ok'
                : cand.reviewState === 'rejected' || cand.reviewState === 'stale'
                  ? 'err'
                  : 'sim'}"
            >
              {cand.reviewState}
            </span>
          </div>
          <p class="text-[9.5px] text-slate-400">{cand.summary}</p>

          <div class="flex flex-wrap gap-1 text-[9px]">
            <span class="st-badge">
              Doc: {cand.sourceDocumentRevisionRef.revisionId}
            </span>
            <span class="st-badge">
              Reg: {cand.registrationState}
            </span>
            {#if cand.technicalMeta.hasOfflineMedia}
              <span class="st-badge err">Offline Media</span>
            {/if}
          </div>

          <div class="flex items-center gap-1.5 pt-1">
            <button
              type="button"
              class="st-btn flex-1 {store.selectedCandidateId === cand.id ? 'primary' : ''}"
              onclick={() => (store.selectedCandidateId = cand.id)}
            >
              Inspect ({cand.versionLabel})
            </button>
            <button
              type="button"
              class="st-btn"
              onclick={() => (store.comparisonCandidateId = cand.id)}
            >
              Set Baseline
            </button>
          </div>
        </div>
      {/each}
    </div>
  </aside>

  <!-- Center Column: Version Comparison & Observed Diff -->
  <section class="space-y-3 min-w-0" aria-label="Version comparison stage">
    <div class="st-card space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <GitCompare size={15} class="text-sky-400" />
          <h2 class="text-xs font-bold text-slate-100">
            Comparing Baseline {store.comparisonCandidate?.versionLabel ?? 'V01'} vs Target {store
              .selectedCandidate?.versionLabel ?? 'V04'}
          </h2>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            class="st-btn {store.comparisonVisualMode === 'side-by-side' ? 'ai' : ''}"
            onclick={() => (store.comparisonVisualMode = 'side-by-side')}
          >
            Side-by-Side
          </button>
          <button
            type="button"
            class="st-btn {store.comparisonVisualMode === 'ab-toggle' ? 'ai' : ''}"
            onclick={() => (store.comparisonVisualMode = 'ab-toggle')}
          >
            A/B Toggle
          </button>
          <button
            type="button"
            class="st-btn {store.comparisonVisualMode === 'parameter-diff' ? 'ai' : ''}"
            onclick={() => (store.comparisonVisualMode = 'parameter-diff')}
          >
            Observed Snapshot Diff
          </button>
        </div>
      </div>

      {#if store.comparisonVisualMode === 'side-by-side'}
        <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {#if store.comparisonCandidate}
            <StudioPreview
              {store}
              compact={true}
              overrideCode={`Baseline ${store.comparisonCandidate.versionLabel}`}
              overrideTitle={store.comparisonCandidate.title}
              overrideSource={store.comparisonCandidate.previewSource}
              overrideResolution={store.comparisonCandidate.technicalMeta.resolution}
              overrideAspect={store.comparisonCandidate.technicalMeta.aspectRatio}
            />
          {/if}
          {#if store.selectedCandidate}
            <StudioPreview
              {store}
              compact={true}
              overrideCode={`Target ${store.selectedCandidate.versionLabel}`}
              overrideTitle={store.selectedCandidate.title}
              overrideSource={store.selectedCandidate.previewSource}
              overrideResolution={store.selectedCandidate.technicalMeta.resolution}
              overrideAspect={store.selectedCandidate.technicalMeta.aspectRatio}
            />
          {/if}
        </div>
      {:else if store.comparisonVisualMode === 'ab-toggle'}
        {@const activeCand =
          store.abActiveSlot === 'older' ? store.comparisonCandidate : store.selectedCandidate}
        <div class="space-y-2">
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="st-btn {store.abActiveSlot === 'older' ? 'primary' : ''}"
              onclick={() => (store.abActiveSlot = 'older')}
            >
              Show A: Baseline ({store.comparisonCandidate?.versionLabel})
            </button>
            <button
              type="button"
              class="st-btn {store.abActiveSlot === 'newer' ? 'primary' : ''}"
              onclick={() => (store.abActiveSlot = 'newer')}
            >
              Show B: Target ({store.selectedCandidate?.versionLabel})
            </button>
          </div>
          {#if activeCand}
            <StudioPreview
              {store}
              compact={true}
              overrideCode={activeCand.versionLabel}
              overrideTitle={activeCand.title}
              overrideSource={activeCand.previewSource}
              overrideResolution={activeCand.technicalMeta.resolution}
              overrideAspect={activeCand.technicalMeta.aspectRatio}
            />
          {/if}
        </div>
      {:else if store.observedSnapshotDiff}
        <div class="st-card-elevated space-y-2 text-[10px]">
          <div class="flex items-center justify-between">
            <strong class="text-teal-300">
              Observed External Document Snapshot Diff ({store.previousDocumentSnapshot?.revisionId} →
              {store.latestDocumentSnapshot?.revisionId})
            </strong>
            <span class="st-badge ok">Observed Snapshot State (Distinct from Proposal Preview)</span
            >
          </div>
          <p class="text-slate-300">
            Duration Delta: <strong>{store.observedSnapshotDiff.durationDeltaFrames} frames</strong>
            · Offline Media Changed:
            <strong>{store.observedSnapshotDiff.offlineMediaChanged ? 'Yes' : 'No'}</strong>
          </p>
          <div class="space-y-1">
            {#each store.observedSnapshotDiff.changedParameterKeys as cp (cp.key)}
              <div
                class="flex items-center justify-between rounded bg-slate-950/60 px-2.5 py-1 font-mono text-[9.5px]"
              >
                <span class="text-sky-300">{cp.key}</span>
                <span>
                  <span class="text-rose-300">{String(cp.before ?? 'unset')}</span>
                  →
                  <span class="text-emerald-300">{String(cp.after ?? 'unset')}</span>
                </span>
              </div>
            {/each}
          </div>
        </div>
      {/if}

      {#if store.artifactComparison}
        <div class="rounded border border-slate-700/70 bg-slate-900/55 p-2.5 text-[10px]">
          <strong class="text-sky-300">Lineage &amp; Technical Delta Summary:</strong>
          <ul class="mt-1 space-y-0.5 text-slate-300">
            {#each store.artifactComparison.summaryNotes as diff (diff)}
              <li>• {diff}</li>
            {/each}
          </ul>
        </div>
      {/if}
    </div>

    <!-- Creative Continuity Monitor -->
    <div class="st-card space-y-2">
      <h3 class="text-xs font-bold text-slate-100">
        Creative Continuity Monitor ({store.data.continuityFindings.length} Active Checks)
      </h3>
      <div class="grid grid-cols-1 gap-2 md:grid-cols-2">
        {#each store.data.continuityFindings as cf (cf.id)}
          <div class="st-card-elevated space-y-1 text-[9.5px]">
            <div class="flex items-center justify-between">
              <span class="st-badge info">{cf.referenceKind}</span>
              <span
                class="st-badge {cf.severity === 'blocking'
                  ? 'err'
                  : cf.severity === 'warning'
                    ? 'sim'
                    : 'ok'}"
              >
                {cf.severity}
              </span>
            </div>
            <p class="font-medium text-slate-100">{cf.summary}</p>
            <p class="text-slate-400">
              {cf.basisNote} ({cf.canonicalRef.entityId}@{cf.canonicalRef.revisionId})
            </p>
          </div>
        {/each}
      </div>
    </div>
  </section>

  <!-- Right Column: Approvals, Library Registration, QC & 7-Layer Review -->
  <aside class="space-y-3" aria-label="Candidate approvals, QC, and review findings">
    {#if store.selectedCandidate}
      {@const cand = store.selectedCandidate}
      <div class="st-card space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-xs font-bold text-slate-100">
            Governance &amp; Delivery Eligibility ({cand.versionLabel})
          </h3>
          {#if store.selectedCandidateDelivery?.eligible}
            <span class="st-badge ok">Delivery Eligible</span>
          {:else}
            <span class="st-badge err">Not Delivery Ready</span>
          {/if}
        </div>

        {#if store.selectedCandidateDelivery && !store.selectedCandidateDelivery.eligible}
          <ul
            class="space-y-1 rounded border border-rose-500/50 bg-rose-950/35 p-2 text-[9.5px] text-rose-200"
          >
            {#each store.selectedCandidateDelivery.blockingReasons as reason (reason)}
              <li>✕ {reason}</li>
            {/each}
          </ul>
        {:else}
          <div
            class="rounded border border-emerald-500/40 bg-emerald-950/25 p-2 text-[10px] text-emerald-200"
          >
            <span class="inline-flex items-center gap-1.5 font-semibold">
              <CheckCircle2 size={13} />
              <span>All 5 governance &amp; QC gates satisfied for {cand.versionLabel}.</span>
            </span>
          </div>
        {/if}

        <div class="flex flex-col gap-1.5">
          <button
            type="button"
            class="st-btn primary"
            disabled={cand.technicalMeta.hasOfflineMedia}
            onclick={() => store.approveSelectedCandidateCreativeSuitability()}
          >
            <ShieldCheck size={13} />
            <span>Stage 3: Approve Creative Suitability ({cand.versionLabel})</span>
          </button>

          <button
            type="button"
            class="st-btn"
            disabled={cand.technicalMeta.hasOfflineMedia}
            onclick={() => store.authorizeAndRegisterCandidateInLibrary()}
          >
            <Library size={13} />
            <span>Stage 5: Authorize &amp; Register in Library</span>
          </button>

          {#if cand.registeredAssetRef}
            <a href="/library" class="st-btn">
              <ArchiveRestore size={12} />
              <span
                >Registered: {cand.registeredAssetRef.assetId}@{cand.registeredAssetRef
                  .assetVersionId}</span
              >
            </a>
          {/if}
        </div>
      </div>
    {/if}

    <!-- Evidence-Backed Technical QC -->
    {#if store.selectedCandidateQc}
      <div class="st-card space-y-2">
        <h3 class="text-xs font-bold text-slate-100">Evidence-Backed Quality Checks</h3>
        {#each candidateQcChecks as qc (qc.id)}
          <div class="rounded border border-slate-800 bg-slate-900/60 p-2 text-[9.5px]">
            <div class="flex items-center justify-between gap-1">
              <strong class="text-slate-100">{qc.label}</strong>
              <div class="flex items-center gap-1">
                <span class="st-badge">{qc.verification}</span>
                <span class="st-badge {qc.outcome === 'pass' ? 'ok' : 'err'}">{qc.outcome}</span>
              </div>
            </div>
            {#each qc.findings as f (f)}
              <p class="mt-1 text-slate-300">• {f}</p>
            {/each}
          </div>
        {/each}
      </div>
    {/if}

    <!-- 7-Layer Review Findings -->
    <div class="st-card space-y-2">
      <div class="flex items-center justify-between gap-2">
        <h3 class="text-xs font-bold text-slate-100">
          7-Layer Review Findings ({store.filteredReviewFindings.length})
        </h3>
        <label>
          <span class="sr-only">Filter review findings by layer</span>
          <select
            class="st-select"
            aria-label="Filter review findings by layer"
            value={store.reviewLayerFilter}
            onchange={(e) => {
              store.reviewLayerFilter = e.currentTarget.value as
                'all' | StudioReviewFinding['layer'];
            }}
          >
            {#each reviewLayers as layer (layer)}
              <option value={layer}>{layer}</option>
            {/each}
          </select>
        </label>
      </div>

      <div class="space-y-1.5">
        {#each store.filteredReviewFindings as rf (rf.id)}
          <div class="st-card-elevated space-y-1 text-[9.5px]">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <div class="flex items-center gap-1">
                <span class="st-badge info uppercase">{rf.layer}</span>
                <span
                  class="st-badge {rf.severity === 'blocking'
                    ? 'err'
                    : rf.severity === 'warning'
                      ? 'sim'
                      : 'ok'}"
                >
                  {rf.severity}
                </span>
              </div>
              <span class="font-mono text-slate-400">{rf.resolutionState}</span>
            </div>
            <p class="text-slate-200">{rf.message}</p>
            <div class="flex items-center justify-between pt-1 text-[9px] text-slate-400">
              <span>Basis: {rf.basis} {rf.timecodeLabel ? `· @ ${rf.timecodeLabel}` : ''}</span>
              {#if rf.resolutionState === 'open'}
                <button
                  type="button"
                  class="st-btn"
                  onclick={() => store.resolveReviewFinding(rf.id)}
                >
                  Mark Resolved
                </button>
              {/if}
            </div>
          </div>
        {:else}
          <p class="text-[10px] text-slate-400">
            <AlertTriangle size={12} class="inline text-teal-400" /> No findings matching layer filter
            on this candidate.
          </p>
        {/each}
      </div>
    </div>
  </aside>
</div>
