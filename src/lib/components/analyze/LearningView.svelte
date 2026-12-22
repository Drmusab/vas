<script lang="ts">
  import { BookOpen } from 'lucide-svelte';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';
  import LearningBottomDock from './learning/LearningBottomDock.svelte';
  import LearningEvolutionPlaybookImpactStage from './learning/LearningEvolutionPlaybookImpactStage.svelte';
  import LearningInboxAndExplorerRail from './learning/LearningInboxAndExplorerRail.svelte';
  import LearningRegistryAndGraphStage from './learning/LearningRegistryAndGraphStage.svelte';
  import LearningWorkbenchHeader from './learning/LearningWorkbenchHeader.svelte';

  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { learningSamples } from '$lib/analyze/intervention-references';
  let query = $derived(browser ? page.url.searchParams : null);
  let linked = $derived(
    learningSamples({
      workspaceId: query?.get('workspace') ?? '',
      channelRef: query?.get('channel') ?? '',
    }).find((r) => r.knowledge.id === query?.get('playbook')),
  );
  let { store }: { store: AnalyzeWorkspaceStore } = $props();
</script>

<div
  class="space-y-3"
  aria-label="Learning V19 Governed Knowledge Workbench"
  data-learning-v19-root="true"
>
  {#if query?.has('playbook') && query.has('workspace') && query.has('channel')}<section
      class="an-card space-y-2 p-4"
      aria-label="Referenced Learning record"
    >
      {#if linked}<small
          >Read-only Strategy sample · {linked.record.workspaceId} / {linked.channelRef} · {linked
            .knowledge.id}</small
        >
        <h2>{linked.record.id} · {linked.record.title}</h2>
        <p>{linked.record.findingSummary} {linked.record.conditionalGuidance}</p>
        <p>
          {linked.record.supportingEvidenceIds.join(' · ')} · {linked.record.limitations.join(' ')}
          {linked.record.reassessmentRequirements}
        </p>{:else}No matching reviewed reference in this scope.{/if}
      <a class="text-teal-300" href="/strategy/growth-monetization">Return to Growth Playbooks →</a>
    </section>{:else}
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
          Workspace "{store.activeWorkspace.name}" has zero authorized Learning Records, Playbooks,
          or Inbox Candidates. Learning V19 never manufactures synthetic lessons or cross-workspace
          leaks merely to avoid an empty result.
        </p>
        {#if !store.scopedSession}
          <div class="flex flex-wrap justify-center gap-2 pt-1">
            <button
              type="button"
              class="an-btn primary"
              onclick={() => store.switchWorkspace('VAS')}
            >
              Load Documentary Knowledge Workspace
            </button>
            <button
              type="button"
              class="an-btn"
              onclick={() => store.switchWorkspace('vas-workspace')}
            >
              Load Technical Education Workspace
            </button>
          </div>
        {/if}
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
  {/if}
</div>
