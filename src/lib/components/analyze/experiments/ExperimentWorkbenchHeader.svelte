<script lang="ts">
  import {
    Activity,
    BarChart3,
    Download,
    FlaskConical,
    Gavel,
    Lock,
    Maximize2,
    Minimize2,
    PanelLeftClose,
    PanelLeftOpen,
    Play,
    RefreshCw,
    Sliders,
  } from 'lucide-svelte';
  import type { ExperimentDockTabId, ExperimentWorkbenchMode } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  const modes: readonly {
    id: ExperimentWorkbenchMode;
    label: string;
    defaultDock: ExperimentDockTabId;
    icon: typeof FlaskConical;
  }[] = [
    { id: 'design', label: 'Design Mode', defaultDock: 'provenance', icon: Sliders },
    { id: 'monitoring', label: 'Monitoring Mode', defaultDock: 'deviations', icon: Activity },
    { id: 'analysis', label: 'Analysis Mode', defaultDock: 'replication', icon: BarChart3 },
    { id: 'decision', label: 'Decision Mode', defaultDock: 'decisions', icon: Gavel },
  ];
</script>

<section
  class="an-card space-y-2.5"
  aria-label="Experiments V18 scientific context header and mode switcher"
>
  <div class="flex flex-wrap items-start justify-between gap-2">
    <div class="space-y-1">
      <div class="flex flex-wrap items-center gap-1.5">
        <h2 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
          <FlaskConical size={14} class="text-purple-400" />
          <span>Experiments V18 — Creative Experimentation &amp; Scientific Decision Workbench</span
          >
        </h2>
        <span class="an-badge sim">Synthetic Data · Simulation Only</span>
        <span class="an-badge pos">Human Decision Gate · Readiness Owns Execution</span>
      </div>

      {#if store.selectedV18Row}
        {@const row = store.selectedV18Row}
        <p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[9.5px] text-slate-400">
          <span>
            Experiment:
            <code class="font-bold text-teal-300">
              {row.record.id}@{row.record.revisionId}
            </code>
          </span>
          <span>·</span>
          <span>
            Hypothesis:
            <code class="text-sky-300">{row.protocol.hypothesisRef.entityId}</code>
          </span>
          <span>·</span>
          <span>
            Protocol:
            <code class="text-purple-300">
              {row.protocol.id}@{row.protocol.revisionId} ({row.protocol.status})
            </code>
          </span>
          <span>·</span>
          <span>
            Method:
            <code class="text-slate-200">
              {row.protocol.design} / {row.protocol.analysisMethod}
            </code>
          </span>
          <span>·</span>
          <span>
            Origin:
            <code class="text-amber-300">{row.snapshot?.origin ?? 'synthetic'}</code>
          </span>
          <span>·</span>
          <span>
            Freshness:
            <code
              class={row.record.freshness === 'current' ? 'text-emerald-300' : 'text-amber-300'}
            >
              {row.record.freshness}
            </code>
          </span>
        </p>
      {/if}
    </div>

    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="an-btn"
        aria-pressed={!store.experimentRegisterCollapsed}
        onclick={() => (store.experimentRegisterCollapsed = !store.experimentRegisterCollapsed)}
      >
        {#if store.experimentRegisterCollapsed}
          <PanelLeftOpen size={12} />
          <span>Show Register</span>
        {:else}
          <PanelLeftClose size={12} />
          <span>Collapse Register</span>
        {/if}
      </button>

      <button
        type="button"
        class="an-btn"
        title="Intake VAL-024 validation proposal from Opportunities V16 into an unlocked protocol draft"
        onclick={() => store.intakeOpportunityProposalToProtocol('VAL-024')}
      >
        <Download size={11} />
        <span>Intake VAL-024</span>
      </button>

      {#if store.selectedV18Row?.protocol.status !== 'locked'}
        <button
          type="button"
          class="an-btn primary"
          data-lock-protocol-btn="true"
          onclick={() => store.lockSelectedExperimentProtocol('Dr. Musab')}
        >
          <Lock size={11} />
          <span>Lock Protocol</span>
        </button>
      {:else}
        <button
          type="button"
          class="an-btn"
          onclick={() => store.controlSimulatedRun('load-demo-result')}
        >
          <Play size={11} />
          <span>Simulate Run / Demo Result</span>
        </button>
      {/if}

      <button
        type="button"
        class="an-btn"
        title="Simulate new contradictory evidence to verify Decision Reversibility & Drift"
        onclick={() => store.simulateExperimentEvidenceDrift()}
      >
        <RefreshCw size={11} />
        <span>Simulate Drift</span>
      </button>

      <button
        type="button"
        class="an-btn {store.experimentFocusMode ? 'primary' : ''}"
        aria-pressed={store.experimentFocusMode}
        onclick={() => (store.experimentFocusMode = !store.experimentFocusMode)}
      >
        {#if store.experimentFocusMode}
          <Minimize2 size={12} />
          <span>Exit Focus</span>
        {:else}
          <Maximize2 size={12} />
          <span>Focus Workbench</span>
        {/if}
      </button>
    </div>
  </div>

  <!-- 4 Contextual Workbench Modes (Design / Monitoring / Analysis / Decision) -->
  <div
    class="flex flex-wrap items-center gap-1 border-t border-slate-800/80 pt-2"
    role="tablist"
    aria-label="Experiments V18 contextual workbench modes"
  >
    {#each modes as mode (mode.id)}
      {@const Icon = mode.icon}
      <button
        type="button"
        role="tab"
        data-exp-mode={mode.id}
        aria-selected={store.experimentWorkbenchMode === mode.id}
        class="an-btn {store.experimentWorkbenchMode === mode.id ? 'primary' : ''}"
        onclick={() => {
          store.experimentWorkbenchMode = mode.id;
          store.activeExperimentDockTab = mode.defaultDock;
          store.experimentDockOpen = true;
        }}
      >
        <Icon size={12} />
        <span>{mode.label}</span>
      </button>
    {/each}

    <span class="ml-auto text-[9.5px] text-slate-400">
      Experiments:
      <strong class="text-teal-300">{store.evaluatedV18Experiments.length}</strong> · Hypotheses:
      <strong class="text-sky-300">{store.workspaceV18Hypotheses.length}</strong> · Collisions:
      <strong class={store.workspaceCollisions.length > 0 ? 'text-amber-300' : 'text-slate-300'}>
        {store.workspaceCollisions.length}
      </strong>
    </span>
  </div>
</section>
