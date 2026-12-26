<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { NodeCategory } from '$lib/creative-workflows/domain';
  import type { CreativeWorkflowsStore } from '$lib/creative-workflows/workspace.svelte';

  let { store }: { store: CreativeWorkflowsStore } = $props();

  const CATEGORIES: readonly NodeCategory[] = [
    'context',
    'agent',
    'skill',
    'model',
    'image',
    'video',
    'audio',
    'logic',
    'data',
    'evaluation',
    'human',
    'subgraph',
    'temporal',
    'artifact',
    'integration',
  ];

  function toggleFavoriteDef(defId: string) {
    if (store.favoriteDefinitionIds.includes(defId)) {
      store.favoriteDefinitionIds = store.favoriteDefinitionIds.filter((id) => id !== defId);
    } else {
      store.favoriteDefinitionIds = [...store.favoriteDefinitionIds, defId];
    }
  }
</script>

<aside
  class="cw-left-rail"
  class:drawer-open={store.leftDrawerOpen}
  aria-label="Graph Navigator and Smart Node Library"
>
  <div class="cw-rail-tabs" role="tablist" aria-label="Left rail mode">
    <button
      type="button"
      role="tab"
      aria-selected={store.leftRailTab === 'nodes'}
      class:active={store.leftRailTab === 'nodes'}
      onclick={() => (store.leftRailTab = 'nodes')}
    >
      Node Library
    </button>
    <button
      type="button"
      role="tab"
      aria-selected={store.leftRailTab === 'navigator'}
      class:active={store.leftRailTab === 'navigator'}
      onclick={() => (store.leftRailTab = 'navigator')}
    >
      Navigator
    </button>
    <button
      type="button"
      role="tab"
      aria-selected={store.leftRailTab === 'outline'}
      class:active={store.leftRailTab === 'outline'}
      onclick={() => (store.leftRailTab = 'outline')}
    >
      A11y Outline
    </button>
    {#if store.leftDrawerOpen}
      <button
        type="button"
        aria-label="Close left drawer"
        onclick={() => (store.leftDrawerOpen = false)}
      >
        ✕
      </button>
    {/if}
  </div>

  <div class="cw-rail-scroll">
    {#if store.leftRailTab === 'nodes'}
      <!-- Smart Node Library Modes -->
      <div class="grid grid-cols-2 gap-1">
        {#each [['curated', 'VAS Curated'], ['advanced', 'Advanced'], ['provider-native', 'Provider Native'], ['recipes', 'Recipes']] as [mode, label] (mode)}
          <button
            type="button"
            class="cw-btn text-[9px]"
            class:primary={store.nodeLibraryMode === mode}
            onclick={() =>
              store.setNodeLibraryTierFilter(
                mode as 'curated' | 'advanced' | 'provider-native' | 'recipes',
              )}
          >
            {label}
          </button>
        {/each}
      </div>

      {#if store.nodeLibraryMode === 'advanced'}
        <div
          class="rounded border border-amber-500/40 bg-amber-950/30 p-2 text-[9.5px] text-amber-200"
        >
          Advanced Mode reveals configurable technical nodes. It never grants extra tool or runtime
          execution permissions.
        </div>
      {/if}

      <input
        class="cw-input w-full"
        aria-label="Search Smart Node Library"
        placeholder="Search name, port, skill, runtime..."
        bind:value={store.nodeSearch}
      />

      <select
        class="cw-select w-full"
        aria-label="Filter node category"
        bind:value={store.nodeCategoryFilter}
      >
        <option value="all">All 15 Node Categories</option>
        {#each CATEGORIES as cat (cat)}
          <option value={cat}>{cat}</option>
        {/each}
      </select>

      <!-- Context-Compatible Port Suggestions Banner -->
      {#if store.pendingSourcePort}
        <div class="rounded border border-teal-400/50 bg-teal-950/40 p-2 text-[9.5px]">
          <div class="flex items-center justify-between font-semibold text-teal-200">
            <span>Compatible Next Actions ({store.compatibleSuggestions.length})</span>
            <button
              type="button"
              class="underline"
              onclick={() => (store.pendingSourcePort = null)}
            >
              Clear
            </button>
          </div>
          <p class="mt-0.5 text-slate-300">
            Deterministic port compatibility ranking (zero hidden LLM inference):
          </p>
          <div class="mt-1.5 space-y-1">
            {#each store.compatibleSuggestions.slice(0, 6) as sug (`${sug.definition.id}-${sug.targetPort.id}`)}
              <button
                type="button"
                class="w-full rounded border border-slate-700 bg-slate-900/90 p-1.5 text-start hover:border-teal-400"
                onclick={() => store.addNodeFromDefinition(sug.definition.id, 520, 260)}
              >
                <div class="flex items-center justify-between">
                  <strong class="text-slate-100">{sug.definition.label}</strong>
                  <span class="cw-pill">{sug.matchKind}</span>
                </div>
                <div class="text-[8.5px] text-slate-400">{sug.rationale}</div>
              </button>
            {/each}
          </div>
        </div>
      {/if}

      {#if store.nodeLibraryMode === 'recipes'}
        <div class="space-y-2">
          {#each store.workspaceRecipes as rcp (rcp.id)}
            <div class="cw-card space-y-1.5">
              <strong class="block text-[10.5px] text-slate-100">{rcp.name}</strong>
              <p class="text-[9.5px] text-slate-400">{rcp.description}</p>
              <button
                type="button"
                class="cw-btn primary w-full"
                onclick={() => store.instantiateRecipe(rcp.id)}
              >
                <Icon name="plus" size={12} />
                <span>Instantiate Recipe</span>
              </button>
            </div>
          {/each}
        </div>
      {:else}
        <div class="space-y-2" role="list" aria-label="Available node definitions">
          {#each store.filteredNodeDefinitions as def (def.id)}
            <div class="cw-card space-y-1.5" role="listitem" data-node-def={def.id}>
              <div class="flex items-start justify-between gap-1">
                <div>
                  <span class="cw-pill">{def.category}</span>
                  <span class="cw-pill ms-1" class:err={def.verificationStatus === 'unavailable'}>
                    {def.runtime} · {def.verificationStatus}
                  </span>
                  <strong class="mt-1 block text-[10.5px] text-slate-100">{def.label}</strong>
                </div>
                <button
                  type="button"
                  class="text-[10px] text-slate-400 hover:text-teal-300"
                  aria-label={`Favorite node ${def.label}`}
                  onclick={() => toggleFavoriteDef(def.id)}
                >
                  {store.favoriteDefinitionIds.includes(def.id) ? '★' : '☆'}
                </button>
              </div>
              <p class="text-[9.5px] text-slate-400">{def.description}</p>
              <div class="flex flex-wrap gap-1 text-[8.5px] text-slate-400">
                <span>In: {def.inputPorts.map((p) => p.type).join(', ') || 'none'}</span>
                <span>·</span>
                <span>Out: {def.outputPorts.map((p) => p.type).join(', ') || 'none'}</span>
              </div>
              <div class="flex gap-1.5 pt-1">
                <button
                  type="button"
                  class="cw-btn flex-1"
                  onclick={() => store.addNodeFromDefinition(def.id)}
                >
                  <Icon name="plus" size={12} />
                  <span>Add to Graph</span>
                </button>
              </div>
            </div>
          {:else}
            <p class="text-center text-[10px] text-slate-400">No matching node definitions.</p>
          {/each}
        </div>
      {/if}
    {:else if store.leftRailTab === 'navigator'}
      <!-- Graph Navigator: Workflows, Subgraphs, Revisions & Performance Scenarios -->
      <div class="space-y-3">
        <div class="cw-card space-y-1.5">
          <div class="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace Workflows
          </div>
          {#each store.workspaceWorkflows as wf (wf.id)}
            <button
              type="button"
              class="w-full rounded border px-2 py-1.5 text-start text-[10px] {wf.id ===
              store.activeWorkflow?.id
                ? 'border-teal-400 bg-teal-950/40 text-teal-200'
                : 'border-slate-800 bg-slate-900/60 text-slate-300'}"
              onclick={() => store.selectWorkflow(wf.id)}
            >
              <strong class="block truncate">{wf.name}</strong>
              <span class="text-[9px] text-slate-400">{wf.currentRevisionId} · {wf.status}</span>
            </button>
          {/each}
        </div>

        <div class="cw-card space-y-1.5">
          <div class="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">
            Versioned Subgraphs
          </div>
          {#each store.subgraphs as sg (sg.id)}
            <button
              type="button"
              class="w-full rounded border border-slate-800 bg-slate-900/60 p-2 text-start text-[10px] hover:border-teal-400"
              onclick={() => {
                store.selectedSubgraphId = sg.id;
                store.inspectorMode = 'subgraph-inspector';
              }}
            >
              <strong class="block text-slate-100">{sg.label}</strong>
              <span class="text-[9px] text-slate-400">
                {sg.kind} · {sg.id}@{sg.revisionId} · {sg.verificationStatus}
              </span>
            </button>
          {/each}
        </div>

        <div class="cw-card space-y-1.5">
          <div class="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">
            Revision Lineage ({store.workflowRevisions.length})
          </div>
          {#each store.workflowRevisions as rev (rev.id)}
            <div class="rounded border border-slate-800 bg-slate-950/60 p-1.5 text-[9.5px]">
              <div class="flex items-center justify-between">
                <span class="font-mono text-teal-300">{rev.id}</span>
                <span>{rev.published ? 'Immutable' : 'Draft'}</span>
              </div>
              <div class="text-slate-400">{rev.summary ?? 'Graph snapshot'}</div>
            </div>
          {/each}
        </div>

        <div class="cw-card space-y-1.5">
          <div class="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">
            Performance Evaluation Fixtures
          </div>
          <p class="text-[9px] text-slate-400">
            Evaluate keyed rendering &amp; validation responsiveness (not capacity guarantees):
          </p>
          <div class="flex gap-1">
            {#each [25, 100, 300] as count (count)}
              <button
                type="button"
                class="cw-btn flex-1"
                onclick={() => store.loadBenchmarkScenario(count as 25 | 100 | 300)}
              >
                {count}n
              </button>
            {/each}
          </div>
        </div>
      </div>
    {:else}
      <!-- Accessible Keyboard Graph Outline (Section 48) -->
      <div class="space-y-2" aria-label="Accessible Graph Outline">
        <p class="text-[9.5px] text-slate-300">
          Keyboard-first Graph Outline: select any node, toggle enabled state, or connect typed
          ports without pointer dragging.
        </p>
        {#each store.activeRevision.nodes as node (node.id)}
          {@const def = store.definitions.find((d) => d.id === node.definitionId)}
          {@const vState = store.nodeVisualState(node.id)}
          <div class="cw-card space-y-1.5">
            <div class="flex items-center justify-between gap-1">
              <button
                type="button"
                class="text-start font-semibold text-slate-100 underline-offset-2 hover:underline"
                onclick={() => {
                  store.selectedNodeIds = [node.id];
                  store.inspectorMode = 'node-properties';
                }}
              >
                {node.label}
              </button>
              <span class="cw-pill">{vState}</span>
            </div>
            <div class="text-[9px] text-slate-400">
              Category: {def?.category ?? 'unknown'} · ID: {node.id}
            </div>
            {#if def && def.outputPorts.length > 0}
              <div class="flex flex-wrap gap-1">
                {#each def.outputPorts as op (op.id)}
                  <button
                    type="button"
                    class="cw-port-btn"
                    class:pending={store.pendingSourcePort?.nodeId === node.id &&
                      store.pendingSourcePort?.portId === op.id}
                    onclick={() => (store.pendingSourcePort = { nodeId: node.id, portId: op.id })}
                  >
                    Start wire: {op.name} ({op.type})
                  </button>
                {/each}
              </div>
            {/if}
            {#if store.pendingSourcePort && store.pendingSourcePort.nodeId !== node.id && def}
              <div class="flex flex-wrap gap-1 pt-1">
                {#each def.inputPorts as ip (ip.id)}
                  <button
                    type="button"
                    class="cw-btn primary text-[8.5px]"
                    onclick={() =>
                      store.connectPorts(
                        store.pendingSourcePort!.nodeId,
                        store.pendingSourcePort!.portId,
                        node.id,
                        ip.id,
                      )}
                  >
                    Connect → {ip.name} ({ip.type})
                  </button>
                {/each}
              </div>
            {/if}
          </div>
        {/each}
      </div>
    {/if}
  </div>
</aside>
