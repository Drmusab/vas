<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { ContextMemoryWorkbenchMode } from '$lib/ai-system/domain';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const modes: ReadonlyArray<{
    id: ContextMemoryWorkbenchMode;
    label: string;
    icon: string;
  }> = [
    { id: 'composer', label: 'Composer', icon: 'layers' },
    { id: 'memory', label: 'Memory', icon: 'brain' },
    { id: 'retrieval', label: 'Retrieval', icon: 'search' },
    { id: 'temporal', label: 'Temporal', icon: 'clock' },
    { id: 'optimization', label: 'Optimization', icon: 'filter' },
    { id: 'integrity', label: 'Integrity', icon: 'shield' },
    { id: 'lifecycle', label: 'Lifecycle', icon: 'trash' },
    { id: 'continuity', label: 'Continuity', icon: 'refresh' },
  ];

  let assembly = $derived(store.activeV24DraftAssembly);
  let req = $derived(store.activeV24Request);
</script>

<section class="ais-panel space-y-2.5" aria-label="Context and Memory V24 Summary Header">
  <!-- 1. Provenance Context Strip (Matches visual reference bar: Workspace | Project | Task | Demo / simulated) -->
  <div
    class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#2b3c4b] bg-[#0e1720] px-2.5 py-1.5 text-xs"
  >
    <div class="flex flex-wrap items-center gap-2 text-slate-200">
      <span class="inline-flex items-center gap-1.5 font-semibold text-[#99f6e4]">
        <Icon name="layers" size={14} />
        <span>Workspace: {store.activeWorkspaceMeta.label}</span>
      </span>
      <span class="text-slate-600">|</span>
      <span class="inline-flex items-center gap-1 text-slate-300">
        <Icon name="folder" size={13} />
        <span>
          {req?.projectId === 'proj-07'
            ? 'Project 07 · Scene 04'
            : store.activeWorkspaceMeta.projectLabel}
        </span>
      </span>
      <span class="text-slate-600">|</span>
      <span class="inline-flex items-center gap-1 text-slate-300">
        <Icon name="clipboard" size={13} />
        <span>{req ? req.title : 'No active operational request in this scope'}</span>
      </span>
      {#if store.workspaceId !== 'ai-learning'}
        <button
          type="button"
          class="ais-btn px-2 py-0.5 text-[11px]"
          onclick={() => store.switchWorkspace('ai-learning')}
        >
          Switch to AI Learning (Project 07)
        </button>
      {/if}
    </div>

    <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
      <span class="ais-badge ais-badge-approval"> Operational values: Demo / simulated </span>
      <span class="ais-badge ais-badge-muted">
        V20 Task Cap Ref: {store.assembledContextPacket.budgetAllocation.maxTaskInputBudgetTokens.toLocaleString()}
        tok · SC-04 r7 · stale-revision guard
      </span>
    </div>
  </div>

  <!-- 2. Canonical KPI Summary Strip -->
  <div class="grid gap-2 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7">
    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Active Context Packet</div>
      <div class="ais-kpi-value">{req ? 'CTX-042' : 'None'}</div>
      <div class="ais-kpi-sub">
        {req
          ? `${req.runRef ?? 'Draft'} · ${req.sceneId ?? 'Workspace'} · ${req.agentRevisionRef}`
          : 'Scope isolated'}
      </div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Input Token Allocation</div>
      <div class="ais-kpi-value text-[#2dd4bf]">
        {#if assembly && assembly.budget.selectedInputTokens !== null}
          {assembly.budget.selectedInputTokens.toLocaleString()} / {assembly.budget.availableInputTokens?.toLocaleString() ??
            'Unknown'}
        {:else}
          0 / —
        {/if}
      </div>
      <div class="ais-kpi-sub">
        {#if assembly && assembly.budget.utilizationPct !== null}
          {assembly.budget.utilizationPct}% used · {(
            assembly.budget.remainingInputTokens ?? 0
          ).toLocaleString()} remaining (est.)
        {:else}
          Estimated tokens (not billing)
        {/if}
      </div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Output Reserve (Separate)</div>
      <div class="ais-kpi-value text-sky-300">
        {store.activeV24BudgetProfile.outputReserveTokens.toLocaleString()} tok
      </div>
      <div class="ais-kpi-sub">Reserved separately from input window</div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Readiness Passport</div>
      <div
        class="ais-kpi-value {assembly?.readiness.status === 'ready-for-authorization'
          ? 'text-[#34d399]'
          : 'text-amber-300'}"
      >
        {assembly ? assembly.readiness.status : 'empty-scope'}
      </div>
      <div class="ais-kpi-sub">
        {#if assembly}
          {assembly.readiness.descriptiveCheckNumerator}/{assembly.readiness
            .descriptiveCheckDenominator} checks ({Math.round(
            assembly.readiness.descriptiveCoveragePct,
          )}%) · Exec grant: false
        {:else}
          No operational packet
        {/if}
      </div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Scoped Operational Memory</div>
      <div class="ais-kpi-value">{store.scopedV24Memories.length}</div>
      <div class="ais-kpi-sub">
        {store.pendingV24MemoryCandidates.length} pending review · never auto-saved
      </div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Open Memory Conflicts</div>
      <div class="ais-kpi-value text-amber-300">
        {store.scopedV24Conflicts.filter((c) => c.selectedResolution === null).length}
      </div>
      <div class="ais-kpi-sub">Never auto-merged without human review</div>
    </div>

    <div class="ais-kpi-card">
      <div class="ais-kpi-label">Skills Map Signals</div>
      <div class="ais-kpi-value">{store.skillsMapSummary.totalMappedSkills} skills</div>
      <div class="ais-kpi-sub">
        Memory Orchestration: {store.memoryOrchestrationSkills.length} entries (snapshot)
      </div>
    </div>
  </div>

  <!-- 3. 8-Mode Workbench Selector, Drawer Toggles, Scenario Loader & Draft Undo/Redo -->
  <div class="flex flex-wrap items-center justify-between gap-2 pt-0.5">
    <nav class="agt21-mode-bar" aria-label="Context and Memory V24 contextual modes">
      {#each modes as m (m.id)}
        <button
          type="button"
          class="skt22-mode-btn"
          aria-pressed={store.contextMemoryMode === m.id}
          onclick={() => (store.contextMemoryMode = m.id)}
        >
          <Icon name={m.icon} size={13} />
          <span>{m.label}</span>
        </button>
      {/each}
    </nav>

    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="ais-btn agt21-drawer-toggle-left"
        onclick={() => (store.ctmLeftDrawerOpen = !store.ctmLeftDrawerOpen)}
      >
        <Icon name="layers" size={13} />
        <span>Memory Atlas</span>
      </button>

      <button
        type="button"
        class="ais-btn agt21-drawer-toggle-right"
        onclick={() => {
          store.inspectorOpen = true;
          store.ctmRightDrawerOpen = !store.ctmRightDrawerOpen;
        }}
      >
        <Icon name="shield" size={13} />
        <span>DNA &amp; Firewall</span>
      </button>

      <select
        aria-label="Load deterministic Context and Memory V24 scenario"
        class="ais-select max-w-[235px]"
        value={store.ctmSelectedScenarioCode}
        onchange={(e) => {
          const val = (e.currentTarget as HTMLSelectElement).value;
          if (val) store.loadContextMemoryV24Scenario(val);
        }}
      >
        {#each store.contextMemoryV24Scenarios as scen (scen.id)}
          <option value={scen.code}>{scen.code}: {scen.title}</option>
        {/each}
      </select>

      <button
        type="button"
        class="ais-btn px-2 py-1 text-[11px]"
        disabled={store.ctmDraftUndoStack.length === 0}
        title="Undo uncommitted Context Composer draft edit (never resurrects forgotten memory payloads)"
        onclick={() => store.undoCtmDraft()}
      >
        Undo ({store.ctmDraftUndoStack.length})
      </button>

      <button
        type="button"
        class="ais-btn px-2 py-1 text-[11px]"
        disabled={store.ctmDraftRedoStack.length === 0}
        title="Redo uncommitted Context Composer draft edit"
        onclick={() => store.redoCtmDraft()}
      >
        Redo ({store.ctmDraftRedoStack.length})
      </button>

      <button
        type="button"
        class="ais-btn px-2 py-1 text-[11px]"
        onclick={() => store.resetContextMemoryV24Slice()}
      >
        Reset Baseline
      </button>
    </div>
  </div>
</section>
