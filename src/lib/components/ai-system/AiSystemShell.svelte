<script lang="ts">
  import { onMount } from 'svelte';
  let hydrated = $state(false);
  import '$lib/ai-system/workspace.css';
  import { aiSystemPages, type AiSystemViewId } from '$lib/ai-system/navigation';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';
  import AiSystemContextHeader from './AiSystemContextHeader.svelte';
  import AiSystemRightInspector from './AiSystemRightInspector.svelte';
  import BudgetGovernorStrip from './BudgetGovernorStrip.svelte';
  import CommandCenterView from './CommandCenterView.svelte';
  import AgentsView from './AgentsView.svelte';
  import SkillsToolsView from './SkillsToolsView.svelte';
  import ModelsView from './ModelsView.svelte';
  import ProvidersView from './ProvidersView.svelte';
  import ContextMemoryView from './ContextMemoryView.svelte';
  import GovernanceView from './GovernanceView.svelte';
  import RunsObservabilityView from './RunsObservabilityView.svelte';
  import EvolutionLabView from './EvolutionLabView.svelte';

  let { activeView }: { activeView: AiSystemViewId } = $props();
  const store = aiSystemWorkspace();
  onMount(() => {
    if (window.innerWidth <= 1024) store.inspectorOpen = false;
    hydrated = true;
  });

  let currentPage = $derived(aiSystemPages.find((p) => p.id === activeView) ?? aiSystemPages[0]);
</script>

<div class="ais-shell" data-ai-system-view={activeView} data-hydrated={hydrated ? 'true' : 'false'}>
  {#if !store.focusMode}
    <AiSystemContextHeader {currentPage} />
  {:else}
    <div class="ais-panel flex flex-wrap items-center justify-between gap-2 py-2">
      <strong class="text-xs text-slate-200"
        >Focus Mode · VAS AI System · {currentPage.label}</strong
      >
      <button type="button" class="ais-btn" onclick={() => (store.focusMode = false)}>
        Exit Focus Mode
      </button>
    </div>
  {/if}

  <div
    class="ais-workbench-grid"
    class:inspector-closed={!store.inspectorOpen ||
      activeView === 'agents' ||
      activeView === 'skills-tools' ||
      activeView === 'context-memory' ||
      activeView === 'evolution-lab'}
  >
    <main aria-label="{currentPage.label} workbench" class="min-w-0">
      {#if activeView === 'command-center'}
        <CommandCenterView />
      {:else if activeView === 'agents'}
        <AgentsView />
      {:else if activeView === 'skills-tools'}
        <SkillsToolsView />
      {:else if activeView === 'models'}
        <ModelsView />
      {:else if activeView === 'providers'}
        <ProvidersView />
      {:else if activeView === 'context-memory'}
        <ContextMemoryView />
      {:else if activeView === 'governance'}
        <GovernanceView />
      {:else if activeView === 'runs-observability'}
        <RunsObservabilityView />
      {:else if activeView === 'evolution-lab'}
        <EvolutionLabView />
      {/if}
    </main>

    {#if store.inspectorOpen && activeView !== 'agents' && activeView !== 'skills-tools' && activeView !== 'context-memory' && activeView !== 'evolution-lab'}
      <button
        type="button"
        class="ais-inspector-backdrop"
        aria-label="Close contextual inspector backdrop"
        onclick={() => (store.inspectorOpen = false)}
      ></button>
      <AiSystemRightInspector {activeView} />
    {/if}
  </div>

  {#if !store.focusMode}
    <BudgetGovernorStrip />
  {/if}
</div>
