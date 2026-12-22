<script lang="ts">
  import {
    Command,
    FileJson2,
    Layers,
    Redo2,
    RotateCcw,
    ShieldCheck,
    SlidersHorizontal,
    Undo2,
  } from 'lucide-svelte';
  import type { MockAdapterScenario, StudioFocusMode } from '$lib/studio/domain';
  import type { StudioWorkspaceStore } from '$lib/studio/workspace.svelte';

  let {
    store,
    activeViewLabel,
  }: {
    store: StudioWorkspaceStore;
    activeViewLabel: string;
  } = $props();

  const focusModes: { id: StudioFocusMode; label: string }[] = [
    { id: 'standard', label: 'Standard Hub' },
    { id: 'cinema', label: 'Cinema Focus' },
    { id: 'production', label: 'Production Focus' },
    { id: 'review', label: 'Review Focus' },
    { id: 'technical', label: 'Technical Focus' },
    { id: 'learning', label: 'Learning Focus' },
  ];

  const scenarios: { id: MockAdapterScenario; label: string }[] = [
    { id: 'normal', label: 'Sim: Normal CIB' },
    { id: 'missing-installation', label: 'Sim: Missing Install' },
    { id: 'unsupported-capability', label: 'Sim: Unsupported Cap' },
    { id: 'invalid-permissions', label: 'Sim: Read-Only Scope' },
    { id: 'stale-revision', label: 'Sim: Stale Revision' },
    { id: 'ownership-conflict', label: 'Sim: Writer Conflict' },
    { id: 'failed-command', label: 'Sim: Command Error' },
    { id: 'partial-batch', label: 'Sim: Partial Batch (2/3)' },
    { id: 'lost-acknowledgment', label: 'Sim: Lost Ack (Unknown)' },
    { id: 'offline-media-export', label: 'Sim: Offline Media Export' },
  ];

  let readinessApproved = $derived(
    store.data.readinessGateApprovedByWorkspace[store.activeWorkspace.id] ?? false,
  );
</script>

<header class="st-header" aria-label="Studio workspace controls">
  <div class="st-header-left">
    <div class="flex items-center gap-2">
      <span
        class="inline-flex h-7 w-7 items-center justify-center rounded-md border border-teal-400/40 bg-teal-400/15 text-teal-300"
      >
        <Layers size={15} />
      </span>
      <div>
        <div class="flex items-center gap-2">
          <h1 class="text-xs font-bold tracking-wide text-slate-100">VAS Studio V13</h1>
          <span class="st-badge info">{activeViewLabel}</span>
          <span class="st-badge sim" title="No external processes or native files are mutated">
            Frontend Simulation
          </span>
        </div>
        <p class="text-[10px] text-slate-400">
          Intelligent Creative Execution Hub · {store.activeWorkspace.episodeLabel}
        </p>
      </div>
    </div>

    {#if !store.scopedSession}
      <label class="flex items-center gap-1.5 text-[10px] text-slate-300">
        <span class="sr-only">Active Workspace</span>
        <select
          class="st-select"
          aria-label="Active Studio workspace"
          value={store.activeWorkspaceId}
          onchange={(e) => store.switchWorkspace(e.currentTarget.value)}
        >
          {#each store.workspaces as ws (ws.id)}
            <option value={ws.id}>{ws.name} ({ws.id})</option>
          {/each}
        </select>
      </label>
    {/if}

    <label class="flex items-center gap-1.5 text-[10px] text-slate-300">
      <span class="sr-only">Active Scene</span>
      <select
        class="st-select"
        aria-label="Selected production scene"
        value={store.selectedSceneId}
        onchange={(e) => store.selectScene(e.currentTarget.value)}
      >
        {#each store.workspaceScenes as sc (sc.id)}
          <option value={sc.id}>{sc.code} — {sc.title}</option>
        {/each}
      </select>
    </label>

    <label class="flex items-center gap-1.5 text-[10px] text-slate-300">
      <span class="sr-only">Bound External Document</span>
      <select
        class="st-select"
        aria-label="Bound external creative document"
        value={store.selectedDocumentBindingId}
        onchange={(e) => {
          store.selectedDocumentBindingId = e.currentTarget.value;
          const b = store.workspaceBindings.find((item) => item.id === e.currentTarget.value);
          if (b) store.selectedProviderId = b.providerId;
        }}
      >
        {#each store.workspaceBindings as b (b.id)}
          <option value={b.id}>
            {b.title} ({b.purpose} · {b.lastObservedRevisionId ?? 'unobserved'})
          </option>
        {/each}
      </select>
    </label>

    <span class="st-badge {readinessApproved ? 'ok' : 'sim'}">
      Readiness: {readinessApproved ? 'Gate Approved' : 'Pending'}
    </span>
  </div>

  <div class="st-header-right">
    <label class="flex items-center gap-1 text-[10px] text-slate-300" title="Workspace Focus Mode">
      <SlidersHorizontal size={12} class="text-slate-400" />
      <span class="sr-only">Focus Mode</span>
      <select
        class="st-select"
        aria-label="Studio focus mode"
        value={store.focusMode}
        onchange={(e) => {
          const next = e.currentTarget.value as StudioFocusMode;
          store.focusMode = next;
          if (next === 'learning') store.rightTab = 'coach';
          if (next === 'technical') store.rightTab = 'session-inspector';
        }}
      >
        {#each focusModes as fm (fm.id)}
          <option value={fm.id}>{fm.label}</option>
        {/each}
      </select>
    </label>

    <label
      class="flex items-center gap-1 text-[10px] text-slate-300"
      title="Mock CIB Adapter Scenario"
    >
      <span class="sr-only">Mock Adapter Scenario</span>
      <select
        class="st-select"
        aria-label="Simulated CIB adapter scenario"
        value={store.adapterScenario}
        onchange={(e) => {
          store.adapterScenario = e.currentTarget.value as MockAdapterScenario;
        }}
      >
        {#each scenarios as sc (sc.id)}
          <option value={sc.id}>{sc.label}</option>
        {/each}
      </select>
    </label>

    <button
      type="button"
      class="st-btn"
      disabled={store.draftUndoStack.length === 0}
      title="Undo local Studio draft action (never auto-reverses external documents)"
      aria-label="Undo Studio draft"
      onclick={() => store.undoStudioDraft()}
    >
      <Undo2 size={13} />
      <span>Draft Undo</span>
    </button>

    <button
      type="button"
      class="st-btn"
      disabled={store.draftRedoStack.length === 0}
      title="Redo local Studio draft action"
      aria-label="Redo Studio draft"
      onclick={() => store.redoStudioDraft()}
    >
      <Redo2 size={13} />
    </button>

    <button
      type="button"
      class="st-btn primary"
      onclick={() => (store.authorizationDialogOpen = true)}
    >
      <ShieldCheck size={13} />
      <span>Authorize &amp; Execute</span>
    </button>

    <button
      type="button"
      class="st-btn"
      title="Open Studio Command Palette (Alt+K)"
      onclick={() => (store.commandPaletteOpen = true)}
    >
      <Command size={13} />
      <span>Palette</span>
    </button>

    <button
      type="button"
      class="st-btn"
      title="Export or validate declarative CreativeHandoffManifest JSON"
      onclick={() => (store.manifestModalOpen = true)}
    >
      <FileJson2 size={13} />
      <span>Handoff JSON</span>
    </button>

    {#if !store.scopedSession}
      <button
        type="button"
        class="st-btn"
        title="Reset Studio demo state"
        aria-label="Reset Studio demo state"
        onclick={() => store.resetDemoState()}
      >
        <RotateCcw size={13} />
      </button>
    {/if}
  </div>
</header>
