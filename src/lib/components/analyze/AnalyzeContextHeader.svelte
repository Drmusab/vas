<script lang="ts">
  import { BarChart3, HelpCircle, Redo2, RotateCcw, Send, ShieldAlert, Undo2 } from 'lucide-svelte';
  import type { ContentFormat } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let {
    store,
    activeViewLabel,
  }: {
    store: AnalyzeWorkspaceStore;
    activeViewLabel: string;
  } = $props();

  const formats: ('all' | ContentFormat)[] = [
    'all',
    'long-form',
    'short-video',
    'newsletter',
    'article',
    'carousel',
    'live',
  ];

  let pub = $derived(store.activePublication);
</script>

<header class="an-header" aria-label="Analyze global context header">
  <div class="flex flex-wrap items-center gap-2.5">
    <span
      class="inline-flex h-7 w-7 items-center justify-center rounded-md border border-teal-400/40 bg-teal-400/15 text-teal-300"
    >
      <BarChart3 size={15} />
    </span>
    <div>
      <div class="flex flex-wrap items-center gap-2">
        <h1 class="text-xs font-bold tracking-wide text-slate-100">VAS Analyze V14</h1>
        <span class="an-badge comp">{activeViewLabel}</span>
        <span
          class="an-badge sim"
          title="Synthetic fixture analytics & simulated skill/platform adapters; zero live external APIs"
        >
          Frontend Simulation · Synthetic Fixture
        </span>
      </div>
      <p class="text-[10px] text-slate-400">
        Evidence-Aware Content Intelligence &amp; Adaptive Learning · {store.activeWorkspace
          .seriesLabel}
      </p>
    </div>

    {#if pub}
      <span class="an-badge">
        Artifact: <strong class="font-mono text-teal-300"
          >{pub.publishedArtifactRef.entityId}@{pub.publishedArtifactRef.revisionId}</strong
        >
      </span>
      <span class="an-badge">
        Content Age: <strong>{store.activePublicationAge.ageDays}d</strong>
      </span>
      <span class="an-badge {pub.freshnessState === 'fresh' ? 'pos' : 'sim'}">
        Freshness: {pub.freshnessState} ({pub.dataOrigin})
      </span>
    {/if}
  </div>

  <div class="flex flex-wrap items-center gap-1.5">
    <button
      type="button"
      class="an-btn"
      disabled={store.undoStack.length === 0}
      title="Undo local Analyze draft edit (never rewrites imported observations)"
      aria-label="Undo Analyze draft"
      onclick={() => store.undoAnalyzeDraft()}
    >
      <Undo2 size={13} />
      <span>Draft Undo</span>
    </button>

    <button
      type="button"
      class="an-btn"
      disabled={store.redoStack.length === 0}
      title="Redo local Analyze draft edit"
      aria-label="Redo Analyze draft"
      onclick={() => store.redoAnalyzeDraft()}
    >
      <Redo2 size={13} />
    </button>

    <button
      type="button"
      class="an-btn"
      onclick={() => {
        store.inspectorTab = 'data-quality';
        store.rightDrawerOpen = true;
      }}
    >
      <ShieldAlert size={13} class="text-amber-400" />
      <span>Data Quality ({store.workspaceDataQualityFindings.length})</span>
    </button>

    <button
      type="button"
      class="an-btn primary"
      onclick={() => {
        store.inspectorTab = 'action-gateway';
        store.rightDrawerOpen = true;
      }}
    >
      <Send size={12} />
      <span>Action Proposals ({store.workspaceProposals.length})</span>
    </button>

    <button
      type="button"
      class="an-btn"
      aria-expanded={store.showIntelligenceLoopGuide}
      onclick={() => (store.showIntelligenceLoopGuide = !store.showIntelligenceLoopGuide)}
      title="Toggle compact Core Intelligence Loop reference"
    >
      <HelpCircle size={13} />
      <span>Loop Guide</span>
    </button>

    {#if !store.scopedSession}
      <button
        type="button"
        class="an-btn"
        title="Reset Analyze demo dataset"
        aria-label="Reset Analyze demo state"
        onclick={() => store.resetDemoState()}
      >
        <RotateCcw size={13} />
      </button>
    {/if}
  </div>
</header>

<div class="an-filter-bar" aria-label="Shared analytical filters">
  <div class="flex flex-wrap items-center gap-2">
    {#if !store.scopedSession}
      <label class="flex items-center gap-1 text-[10px] text-slate-300">
        <span class="text-slate-400">Workspace:</span>
        <select
          class="an-select"
          aria-label="Active Analyze workspace"
          value={store.activeWorkspaceId}
          onchange={(e) => store.switchWorkspace(e.currentTarget.value)}
        >
          {#each store.workspaces as ws (ws.id)}
            <option value={ws.id}>{ws.name}</option>
          {/each}
        </select>
      </label>
    {/if}

    <label class="flex items-center gap-1 text-[10px] text-slate-300">
      <span class="text-slate-400">Platform:</span>
      <select
        class="an-select"
        aria-label="Filter publications by platform"
        value={store.platformFilter}
        onchange={(e) => {
          store.platformFilter = e.currentTarget.value;
          const first = store.data.publications.find(
            (p) =>
              p.workspaceId === store.activeWorkspace.id &&
              (store.platformFilter === 'all' || p.platform === store.platformFilter),
          );
          if (first) store.selectedPublicationId = first.publicationId;
        }}
      >
        <option value="all">All Platforms</option>
        <option value="YouTube">YouTube</option>
        <option value="TikTok">TikTok</option>
        <option value="Substack">Substack</option>
      </select>
    </label>

    <label class="flex items-center gap-1 text-[10px] text-slate-300">
      <span class="text-slate-400">Format:</span>
      <select
        class="an-select"
        aria-label="Filter publications by format"
        value={store.formatFilter}
        onchange={(e) => {
          store.formatFilter = e.currentTarget.value as 'all' | ContentFormat;
        }}
      >
        {#each formats as fmt (fmt)}
          <option value={fmt}>{fmt === 'all' ? 'All Formats' : fmt}</option>
        {/each}
      </select>
    </label>

    <label class="flex items-center gap-1 text-[10px] text-slate-300">
      <span class="text-slate-400">Publication:</span>
      <select
        class="an-select"
        aria-label="Selected publication"
        value={store.selectedPublicationId}
        disabled={store.workspacePublications.length === 0}
        onchange={(e) => {
          store.selectPublication(e.currentTarget.value);
        }}
      >
        {#if store.workspacePublications.length === 0}
          <option value="">No matching publications</option>
        {:else}
          {#each store.workspacePublications as p (p.publicationId)}
            <option value={p.publicationId}>
              {p.title} ({p.platform} · {p.contentFormat})
            </option>
          {/each}
        {/if}
      </select>
    </label>
  </div>

  <div class="flex flex-wrap items-center gap-2 text-[10px]">
    <label class="flex items-center gap-1 text-slate-300">
      <span class="text-slate-400">Time Domain:</span>
      <select
        class="an-select"
        aria-label="Analytical time domain window"
        value={store.observationWindow}
        onchange={(e) => {
          store.observationWindow = e.currentTarget.value as
            '28d-content-age' | '28d-calendar' | 'lifetime';
        }}
      >
        <option value="28d-content-age">Content Age: First 28 Days Post-Publish</option>
        <option value="28d-calendar">Calendar Window: Nov 01–Nov 29 (Distinct Domain)</option>
        <option value="lifetime">Cumulative Since Publish</option>
      </select>
    </label>

    <label class="flex items-center gap-1 text-slate-300">
      <span class="text-slate-400">Baseline:</span>
      <select
        class="an-select"
        aria-label="Baseline comparison mode"
        value={store.comparisonMode}
        onchange={(e) => {
          store.comparisonMode = e.currentTarget.value as 'matched-cohort' | 'previous-period';
        }}
      >
        <option value="matched-cohort">Matched Cohort Median (28d Age)</option>
        <option value="previous-period">Previous Comparable Period</option>
      </select>
    </label>
  </div>
</div>

{#if store.showIntelligenceLoopGuide}
  <div
    class="border-b border-slate-800 bg-slate-950/80 px-4 py-2 text-[10px] text-slate-300"
    aria-label="Analyze Core Intelligence Loop"
  >
    <strong class="text-teal-300">Core Intelligence Loop:</strong>
    Channels Observations → Metric Semantic Layer → Matched Baseline Evidence → Analytical Findings →
    Testable Hypotheses → Controlled Experiment Design → Human Authorization → Validity &amp; Guardrail
    Audit → Scoped Learning Registry → Cross-Module Action Proposals.
  </div>
{/if}
