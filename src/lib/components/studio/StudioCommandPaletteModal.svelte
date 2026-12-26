<script lang="ts">
  import { goto } from '$app/navigation';
  import { Command, Search, X } from 'lucide-svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { StudioWorkspaceStore } from '$lib/studio/workspace.svelte';

  let { store }: { store: StudioWorkspaceStore } = $props();

  let query = $state('');

  interface PaletteAction {
    id: string;
    group: string;
    label: string;
    run: () => void;
  }

  let actions = $derived<PaletteAction[]>([
    {
      id: 'nav-hub',
      group: 'Studio Views',
      label: 'Go to Studio → Execution Hub',
      run: () => void goto('/studio/execution-hub'),
    },
    {
      id: 'nav-apps',
      group: 'Studio Views',
      label: 'Go to Studio → Creative Applications & Gate 03 Map',
      run: () => void goto('/studio/creative-applications'),
    },
    {
      id: 'nav-review',
      group: 'Studio Views',
      label: 'Go to Studio → Review & Compare (Artifact Time Machine)',
      run: () => void goto('/studio/review-compare'),
    },
    {
      id: 'nav-ops',
      group: 'Studio Views',
      label: 'Go to Studio → Operations & Recovery Monitor',
      run: () => void goto('/studio/operations'),
    },
    ...store.workspaceScenes.map((sc) => ({
      id: `scene-${sc.id}`,
      group: 'Select Scene',
      label: `Select ${sc.code} — ${sc.title} (${sc.executionStatus})`,
      run: () => store.selectScene(sc.id),
    })),
    {
      id: 'focus-cinema',
      group: 'Focus Presets',
      label: 'Activate Cinema Focus Mode',
      run: () => {
        store.focusMode = 'cinema';
      },
    },
    {
      id: 'focus-learning',
      group: 'Focus Presets',
      label: 'Activate Guided Learning / Creative Coach Focus',
      run: () => {
        store.focusMode = 'learning';
        store.rightTab = 'coach';
      },
    },
    {
      id: 'focus-standard',
      group: 'Focus Presets',
      label: 'Restore Standard Studio Layout',
      run: () => {
        store.focusMode = 'standard';
      },
    },
    {
      id: 'sim-conflict',
      group: 'CIB Safety Simulations',
      label: 'Simulate Single-Writer Ownership Conflict',
      run: () => store.simulateSingleWriterConflict(),
    },
    {
      id: 'sim-rev-bump',
      group: 'CIB Safety Simulations',
      label: 'Simulate External Document Revision Bump (Invalidate Stale Approvals)',
      run: () => store.simulateExternalDocumentRevisionBump(),
    },
    {
      id: 'sim-script-change',
      group: 'CIB Safety Simulations',
      label: 'Simulate Upstream Script Block BLK-03-01 Change',
      run: () => store.simulateUpstreamScriptBlockChange(),
    },
    {
      id: 'owner-library',
      group: 'Canonical Owner Modules',
      label: 'Open Media → Library (Canonical Asset Registry)',
      run: () => void goto('/library'),
    },
    {
      id: 'owner-cw',
      group: 'Canonical Owner Modules',
      label: 'Open Pre-Production → Creative Workflows Graph Editor',
      run: () => void goto('/pre-production/creative-workflows/editor'),
    },
    {
      id: 'owner-ai',
      group: 'Canonical Owner Modules',
      label: 'Open AI System (306 Skills & Agent Governance)',
      run: () => void goto('/ai-system'),
    },
  ]);

  let filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q),
    );
  });
</script>

{#if store.commandPaletteOpen}
  <dialog
    class="st-dialog"
    use:modal
    aria-labelledby="st-cmd-palette-title"
    onclose={() => (store.commandPaletteOpen = false)}
  >
    <div class="flex items-center justify-between gap-2 border-b border-slate-700/70 pb-3">
      <div class="flex items-center gap-2">
        <Command size={16} class="text-teal-400" />
        <h2 id="st-cmd-palette-title" class="text-sm font-bold text-slate-100">
          Studio Universal Command Palette
        </h2>
      </div>
      <button
        type="button"
        class="st-btn"
        aria-label="Close Studio command palette"
        onclick={() => (store.commandPaletteOpen = false)}
      >
        <X size={14} />
      </button>
    </div>

    <div class="mt-3">
      <label class="relative block">
        <span class="sr-only">Filter Studio commands</span>
        <Search size={14} class=" absolute top-2.5 start- text-slate-400" />
        <input
          type="search"
          class="st-input with-icon w-full"
          placeholder="Search scenes, Studio views, Focus modes, or CIB safety simulations..."
          bind:value={query}
        />
      </label>

      <div class="mt-3 max-h-80 space-y-1 overflow-y-auto">
        {#each filtered as action (action.id)}
          <button
            type="button"
            class="flex w-full items-center justify-between rounded-md border border-transparent px-3 py-2 text-start text-xs text-slate-200 hover:border-teal-400/50 hover:bg-slate-800/80"
            onclick={() => {
              store.commandPaletteOpen = false;
              action.run();
            }}
          >
            <span>{action.label}</span>
            <span class="st-badge">{action.group}</span>
          </button>
        {/each}
      </div>
    </div>
  </dialog>
{/if}
