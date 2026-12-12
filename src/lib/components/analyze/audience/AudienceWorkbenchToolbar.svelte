<script lang="ts">
  import {
    AlertTriangle,
    Compass,
    GitCompare,
    Layers,
    Maximize2,
    MessageSquare,
    Minimize2,
    Network,
    ShieldCheck,
    Sparkles,
    Users,
  } from 'lucide-svelte';
  import type { AudienceWorkbenchMode } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  const modes: readonly {
    id: AudienceWorkbenchMode;
    label: string;
    shortDesc: string;
    icon: typeof Users;
  }[] = [
    {
      id: 'composition',
      label: 'Audience Composition',
      shortDesc: 'Partition-guarded cohorts & pp vs % dynamics',
      icon: Users,
    },
    {
      id: 'voice-needs',
      label: 'Voice & Needs',
      shortDesc: '420 sampled comments, RTL/dialect review & JTBD DNA',
      icon: MessageSquare,
    },
    {
      id: 'relationship',
      label: 'Relationship Map',
      shortDesc: 'Measured return sessions × high-intent actions',
      icon: Network,
    },
    {
      id: 'affinity',
      label: 'Affinity Matrix',
      shortDesc: 'Denominator-safe 7×5 Topic × Format indices',
      icon: Sparkles,
    },
    {
      id: 'alignment',
      label: 'Alignment & Tension',
      shortDesc: 'Strategy v2.3 fit & opposing audience desires',
      icon: GitCompare,
    },
    {
      id: 'findings-evidence',
      label: 'Findings, Drift & Blind Spots',
      shortDesc: 'Silent 99.63% audit, definition drift & skills map',
      icon: Compass,
    },
  ];
</script>

<section
  class="an-card space-y-2.5"
  aria-label="Audience V17 intelligence workbench controls and mode switcher"
>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="space-y-0.5">
      <div class="flex flex-wrap items-center gap-2">
        <h2 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
          <Layers size={14} class="text-teal-400" />
          <span>Audience Intelligence Workbench · V17</span>
        </h2>
        <span class="an-badge pos">
          <ShieldCheck size={10} />
          <span>Aggregate-Only · Zero Viewer Profiles</span>
        </span>
        <span class="an-badge sim" title="Synthetic deterministic frontend dataset">
          Synthetic Fixture ({store.activeAudienceSnapshot?.origin ?? 'synthetic-fixture'})
        </span>
      </div>
      <p class="text-[9.5px] text-slate-400">
        Scope:
        <strong class="text-slate-200">
          {store.activePopulationScope?.populationDefinition ?? 'No audience scope available'}
        </strong>
        {#if store.activePopulationScope}
          · Unit:
          <code class="text-teal-300">{store.activePopulationScope.observationUnit}</code>
          · Publications:
          <strong class="text-slate-200">
            {store.activePopulationScope.publicationsRepresentedCount}
          </strong>
        {/if}
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="an-btn {store.audienceFocusSurface === 'cohort-atlas' ? 'primary' : ''}"
        aria-pressed={store.audienceFocusSurface === 'cohort-atlas'}
        onclick={() => {
          store.audienceFocusSurface =
            store.audienceFocusSurface === 'cohort-atlas' ? 'none' : 'cohort-atlas';
          if (store.audienceFocusSurface === 'cohort-atlas') {
            store.audienceWorkbenchMode = 'composition';
          }
        }}
      >
        {#if store.audienceFocusSurface === 'cohort-atlas'}
          <Minimize2 size={12} />
          <span>Exit Atlas Focus</span>
        {:else}
          <Maximize2 size={12} />
          <span>Focus Cohort Atlas</span>
        {/if}
      </button>

      <button
        type="button"
        class="an-btn {store.audienceFocusSurface === 'voice-workbench' ? 'primary' : ''}"
        aria-pressed={store.audienceFocusSurface === 'voice-workbench'}
        onclick={() => {
          store.audienceFocusSurface =
            store.audienceFocusSurface === 'voice-workbench' ? 'none' : 'voice-workbench';
          if (store.audienceFocusSurface === 'voice-workbench') {
            store.audienceWorkbenchMode = 'voice-needs';
          }
        }}
      >
        {#if store.audienceFocusSurface === 'voice-workbench'}
          <Minimize2 size={12} />
          <span>Exit Voice Focus</span>
        {:else}
          <Maximize2 size={12} />
          <span>Focus Voice Workbench</span>
        {/if}
      </button>
    </div>
  </div>

  <!-- Snapshot, Comparison & Segment Context Selectors -->
  <div
    class="grid grid-cols-1 gap-2 border-t border-slate-800/80 pt-2 text-[10px] md:grid-cols-3"
    aria-label="Audience snapshot and cohort selectors"
  >
    <label class="flex flex-col gap-0.5 text-slate-400">
      <span class="text-[9px] font-semibold tracking-wide uppercase">Active Audience Snapshot</span>
      <select
        class="an-select w-full"
        aria-label="Select active audience snapshot"
        value={store.selectedAudienceSnapshotId}
        onchange={(e) => (store.selectedAudienceSnapshotId = e.currentTarget.value)}
      >
        {#each store.workspaceAudienceSnapshots as snap (snap.id)}
          <option value={snap.id}>
            {snap.label} ({snap.availability})
          </option>
        {/each}
      </select>
    </label>

    <label class="flex flex-col gap-0.5 text-slate-400">
      <span class="text-[9px] font-semibold tracking-wide uppercase">
        Comparison Baseline Snapshot
      </span>
      <select
        class="an-select w-full"
        aria-label="Select comparison baseline audience snapshot"
        value={store.comparisonAudienceSnapshotId}
        onchange={(e) => (store.comparisonAudienceSnapshotId = e.currentTarget.value)}
      >
        {#each store.workspaceAudienceSnapshots as snap (snap.id)}
          <option value={snap.id}>
            vs. {snap.label}
          </option>
        {/each}
      </select>
    </label>

    <label class="flex flex-col gap-0.5 text-slate-400">
      <span class="text-[9px] font-semibold tracking-wide uppercase">
        Focused Cohort (Affinity &amp; Inspector)
      </span>
      <select
        class="an-select w-full"
        aria-label="Select focused audience cohort"
        value={store.selectedAudienceSegmentId}
        onchange={(e) => store.selectAudienceSegment(e.currentTarget.value)}
      >
        {#each store.workspaceV17Segments as seg (`${seg.id}@${seg.definitionVersion}`)}
          <option value={seg.id}>
            {seg.label} ({seg.definitionVersion} · {seg.overlapState})
          </option>
        {/each}
      </select>
    </label>
  </div>

  <!-- Contextual Workbench Mode Switcher (6 Progressive-Disclosure Modes) -->
  <div
    class="flex flex-wrap items-center gap-1 border-t border-slate-800/80 pt-2"
    role="tablist"
    aria-label="Audience V17 analytical modes"
  >
    {#each modes as mode (mode.id)}
      {@const Icon = mode.icon}
      <button
        type="button"
        role="tab"
        data-audience-mode={mode.id}
        aria-selected={store.audienceWorkbenchMode === mode.id}
        class="an-btn {store.audienceWorkbenchMode === mode.id ? 'primary' : ''}"
        title={mode.shortDesc}
        onclick={() => {
          store.audienceWorkbenchMode = mode.id;
          store.audienceFocusSurface = 'none';
        }}
      >
        <Icon size={12} />
        <span>{mode.label}</span>
      </button>
    {/each}

    {#if store.silentAudienceCoverage.silentAudiencePct !== null}
      <span
        class="ml-auto inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-950/35 px-2 py-0.5 text-[9.5px] text-amber-200"
        title={store.silentAudienceCoverage.summary}
      >
        <AlertTriangle size={11} class="text-amber-400" />
        <span>
          Silent Viewers: {store.silentAudienceCoverage.silentAudiencePct}% non-commenting
        </span>
      </span>
    {/if}
  </div>
</section>
