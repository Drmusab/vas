<script lang="ts">
  import { BookOpen } from 'lucide-svelte';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';
  import LearningBottomDock from './learning/LearningBottomDock.svelte';
  import LearningEvolutionPlaybookImpactStage from './learning/LearningEvolutionPlaybookImpactStage.svelte';
  import LearningInboxAndExplorerRail from './learning/LearningInboxAndExplorerRail.svelte';
  import LearningRegistryAndGraphStage from './learning/LearningRegistryAndGraphStage.svelte';
  import LearningWorkbenchHeader from './learning/LearningWorkbenchHeader.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();
</script>

<div
  class="space-y-3"
  aria-label="Learning V19 Governed Knowledge Workbench"
  data-learning-v19-root="true"
>
  <LearningWorkbenchHeader {store} />

  {#if store.activeWorkspace.id === 'empty-analyze-ws' && store.authorizedV19Knowledge.length === 0 && store.workspaceV19Candidates.length === 0}
    <section
      class="an-card space-y-2.5 p-6 text-center"
      aria-label="Empty Knowledge Workspace State"
      data-empty-learning-workspace="true"
    >
      <BookOpen size={22} class="mx-auto text-teal-400" />
      <h2 class="text-xs font-bold text-slate-100">
        No suitable reviewed knowledge is available for this context.
      </h2>
      <p class="mx-auto max-w-xl text-[10px] text-slate-400">
        Workspace "{store.activeWorkspace.name}" has zero authorized Learning Records, Playbooks, or
        Inbox Candidates. Learning V19 never manufactures synthetic lessons or cross-workspace leaks
        merely to avoid an empty result.
      </p>
      <div class="flex flex-wrap justify-center gap-2 pt-1">
        <button type="button" class="an-btn primary" onclick={() => store.switchWorkspace('VAS')}>
          Load Documentary Knowledge Workspace
        </button>
        <button type="button" class="an-btn" onclick={() => store.switchWorkspace('vas-workspace')}>
          Load Technical Education Workspace
        </button>
      </div>
    </section>
  {:else}
    <div
      class="grid grid-cols-1 gap-3 {store.learningInboxCollapsed || store.learningFocusMode
        ? ''
        : 'xl:grid-cols-[295px_minmax(0,1fr)]'}"
    >
      {#if !store.learningInboxCollapsed && !store.learningFocusMode}
        <LearningInboxAndExplorerRail {store} />
      {/if}

      <div class="min-w-0 space-y-3">
        {#if store.learningWorkbenchMode === 'registry' || store.learningWorkbenchMode === 'graph'}
          <LearningRegistryAndGraphStage {store} />
        {:else}
          <LearningEvolutionPlaybookImpactStage {store} />
        {/if}

        <LearningBottomDock {store} />
      </div>
    </div>
  {/if}
</div>
