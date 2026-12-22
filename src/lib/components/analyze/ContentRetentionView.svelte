<script lang="ts">
  import { FolderOpen } from 'lucide-svelte';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';
  import RetentionSecondaryPanels from './retention/RetentionSecondaryPanels.svelte';
  import RetentionWorkbenchToolbar from './retention/RetentionWorkbenchToolbar.svelte';
  import SemanticRetentionCanvas from './retention/SemanticRetentionCanvas.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();
</script>

{#if store.workspacePublications.length === 0}
  <section
    class="an-card flex flex-col items-center justify-center gap-2 py-14 text-center"
    data-empty-retention="true"
  >
    <FolderOpen size={28} class="text-teal-400" />
    <h2 class="text-sm font-bold text-slate-100">
      No Published Content Available for Retention Diagnostics
    </h2>
    <p class="max-w-md text-xs text-slate-400">
      Selected workspace or filter scope has zero published records. Content &amp; Retention V15
      never fabricates zero-filled retention curves; switch workspace to inspect verified synthetic
      fixtures.
    </p>
    {#if !store.scopedSession}
      <button
        type="button"
        class="an-btn primary mt-1"
        onclick={() => store.switchWorkspace('VAS')}
      >
        Load Primary Reference Fixture ("The Departure — Episode 03")
      </button>
    {/if}
  </section>
{:else}
  <div class="space-y-3 min-w-0" aria-label="Content and Retention V15 Diagnostics Workbench">
    <RetentionWorkbenchToolbar {store} />
    <SemanticRetentionCanvas {store} />
    <RetentionSecondaryPanels {store} />
  </div>
{/if}
