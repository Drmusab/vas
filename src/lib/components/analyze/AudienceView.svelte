<script lang="ts">
  import { Users } from 'lucide-svelte';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';
  import AudienceCohortAtlasPanel from './audience/AudienceCohortAtlasPanel.svelte';
  import AudienceComparativeAlignmentPanel from './audience/AudienceComparativeAlignmentPanel.svelte';
  import AudienceVoiceNeedsPanel from './audience/AudienceVoiceNeedsPanel.svelte';
  import AudienceWorkbenchToolbar from './audience/AudienceWorkbenchToolbar.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();
</script>

<div class="space-y-3" aria-label="Audience V17 Intelligence Workbench">
  {#if store.workspaceAudienceSnapshots.length === 0}
    <!-- Clean Empty Workspace State (Never Fabricates Audience Counts or Comments) -->
    <section
      class="an-card space-y-2 p-5 text-center text-xs"
      aria-label="Empty Audience Workspace State"
    >
      <div
        class="mx-auto inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-900"
      >
        <Users size={18} class="text-teal-400" />
      </div>
      <h2 class="text-sm font-bold text-slate-100">
        No Audience Snapshots Imported in "{store.activeWorkspace.name}"
      </h2>
      <p class="mx-auto max-w-xl text-[11px] text-slate-400">
        Audience V17 never fabricates synthetic cohorts, comment themes, or affinity indices when a
        channel has zero published audience snapshots. Switch back to
        <strong>Climate &amp; Science Documentary</strong> or
        <strong>VAS Scientific &amp; Technical Education</strong> to inspect verified datasets.
      </p>
      {#if !store.scopedSession}
        <div class="pt-1">
          <button type="button" class="an-btn primary" onclick={() => store.switchWorkspace('VAS')}>
            Switch to Climate &amp; Science Documentary Workspace
          </button>
        </div>
      {/if}
    </section>
  {:else}
    <AudienceWorkbenchToolbar {store} />

    {#if store.audienceFocusSurface === 'cohort-atlas'}
      <AudienceCohortAtlasPanel {store} />
    {:else if store.audienceFocusSurface === 'voice-workbench'}
      <AudienceVoiceNeedsPanel {store} />
    {:else if store.audienceWorkbenchMode === 'composition'}
      <AudienceCohortAtlasPanel {store} />
      <AudienceVoiceNeedsPanel {store} compactPreview={true} />
    {:else if store.audienceWorkbenchMode === 'voice-needs'}
      <AudienceVoiceNeedsPanel {store} />
    {:else}
      <AudienceComparativeAlignmentPanel {store} />
    {/if}
  {/if}
</div>
