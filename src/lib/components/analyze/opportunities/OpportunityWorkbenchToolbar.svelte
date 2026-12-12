<script lang="ts">
  import {
    Calculator,
    CheckSquare,
    Compass,
    FileCheck2,
    Layers,
    Maximize2,
    Minimize2,
    RefreshCw,
    RotateCcw,
    ShieldCheck,
    TrendingUp,
  } from 'lucide-svelte';
  import type { OpportunityDockPanelId, OpportunityWorkbenchMode } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  const modes: readonly {
    id: OpportunityWorkbenchMode;
    label: string;
    defaultDock: OpportunityDockPanelId;
    icon: typeof Compass;
  }[] = [
    {
      id: 'portfolio',
      label: 'Portfolio',
      defaultDock: 'substitution',
      icon: Layers,
    },
    {
      id: 'frontier',
      label: 'Frontier',
      defaultDock: 'capital-efficiency',
      icon: TrendingUp,
    },
    {
      id: 'recovery',
      label: 'Recovery',
      defaultDock: 'recovery-matrix',
      icon: RotateCcw,
    },
    {
      id: 'scenario-evaluation',
      label: 'Scenario Evaluation',
      defaultDock: 'economics',
      icon: Calculator,
    },
    {
      id: 'validation-readiness',
      label: 'Validation Readiness',
      defaultDock: 'validation-readiness',
      icon: CheckSquare,
    },
    {
      id: 'decision-review',
      label: 'Decision Review',
      defaultDock: 'decision-receipts',
      icon: FileCheck2,
    },
  ];
</script>

<section
  class="an-card space-y-2.5"
  aria-label="Opportunities V16 decision workbench header and mode switcher"
>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="space-y-0.5">
      <div class="flex flex-wrap items-center gap-2">
        <h2 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
          <Compass size={14} class="text-teal-400" />
          <span>Opportunities V16 — Creative Investment &amp; Validation Decision Workbench</span>
        </h2>
        <span class="an-badge pos">
          <ShieldCheck size={10} />
          <span>Hard Gates Override Score · Readiness Owns GO/NO-GO</span>
        </span>
        <span class="an-badge sim">Synthetic Data · Hypothetical Economics</span>
      </div>
      <p class="text-[9.5px] text-slate-400">
        Policy:
        <strong class="text-slate-200">{store.activeV16Policy?.label ?? 'Default Policy'}</strong>
        (<code class="text-slate-300"
          >{store.activeV16Policy?.id}@{store.activeV16Policy?.revisionId}</code
        >) · Objective Focus:
        <strong class="text-purple-300">
          {store.selectedV16Row?.opportunity.strategicObjectiveLabel ?? 'Portfolio'}
        </strong>
        · Freshness:
        <code class="text-teal-300">
          {store.selectedV16Row?.opportunity.freshness ?? 'current'}
        </code>
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="an-btn"
        title="Simulate upstream source finding drift to verify Drift Guard"
        onclick={() => store.simulateOpportunityEvidenceDrift('osig-ctr-gap-024')}
      >
        <RefreshCw size={11} />
        <span>Simulate Evidence Drift</span>
      </button>

      <button
        type="button"
        class="an-btn {store.frontierFocusMode ? 'primary' : ''}"
        aria-pressed={store.frontierFocusMode}
        onclick={() => {
          store.frontierFocusMode = !store.frontierFocusMode;
          if (store.frontierFocusMode) {
            store.opportunityWorkbenchMode = 'frontier';
          }
        }}
      >
        {#if store.frontierFocusMode}
          <Minimize2 size={12} />
          <span>Exit Frontier Focus</span>
        {:else}
          <Maximize2 size={12} />
          <span>Focus Frontier</span>
        {/if}
      </button>
    </div>
  </div>

  <!-- 6 In-Place Analytical Modes (Zero Duplicate Top Routes) -->
  <div
    class="flex flex-wrap items-center gap-1 border-t border-slate-800/80 pt-2"
    role="tablist"
    aria-label="Opportunities V16 workbench modes"
  >
    {#each modes as mode (mode.id)}
      {@const Icon = mode.icon}
      <button
        type="button"
        role="tab"
        data-opp-mode={mode.id}
        aria-selected={store.opportunityWorkbenchMode === mode.id}
        class="an-btn {store.opportunityWorkbenchMode === mode.id ? 'primary' : ''}"
        onclick={() => {
          store.opportunityWorkbenchMode = mode.id;
          store.activeOpportunityDockPanel = mode.defaultDock;
          store.opportunityDockOpen = true;
          if (mode.id !== 'frontier') {
            store.frontierFocusMode = false;
          }
        }}
      >
        <Icon size={12} />
        <span>{mode.label}</span>
      </button>
    {/each}

    <span class="ml-auto text-[9.5px] text-slate-400">
      Rankable:
      <strong class="text-teal-300">{store.v16RankingSummary.rankedEligible.length}</strong> ·
      Blocked/Incomplete:
      <strong class="text-rose-300">{store.v16RankingSummary.excluded.length}</strong> ·
      Shortlisted:
      <strong class="text-sky-300">{store.shortlistedV16Rows.length}</strong>
    </span>
  </div>
</section>
