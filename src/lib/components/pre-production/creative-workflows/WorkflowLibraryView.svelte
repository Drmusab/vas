<script lang="ts">
  import { goto } from '$app/navigation';
  import Icon from '$lib/components/Icon.svelte';
  import { validateGraph } from '$lib/creative-workflows/services';
  import type { WorkflowType } from '$lib/creative-workflows/domain';
  import type { CreativeWorkflowsStore } from '$lib/creative-workflows/workspace.svelte';

  let { store }: { store: CreativeWorkflowsStore } = $props();

  let newWorkflowName = $state('');
  let newWorkflowType = $state<WorkflowType>('image-generation');
  let compareWfId = $state<string | null>(null);

  const WORKFLOW_TYPES: readonly { value: WorkflowType; label: string }[] = [
    { value: 'image-generation', label: 'Image Generation' },
    { value: 'video-generation', label: 'Video Generation' },
    { value: 'audio-generation', label: 'Audio Generation' },
    { value: 'voice-production', label: 'Voice Production' },
    { value: 'media-enhancement', label: 'Media Enhancement' },
    { value: 'image-transformation', label: 'Image Transformation' },
    { value: 'animation-preparation', label: 'Animation Preparation' },
    { value: 'prompt-compilation', label: 'Prompt Compilation' },
    { value: 'visual-consistency-review', label: 'Visual Consistency Review' },
    { value: 'motion-graphics-preparation', label: 'Motion Graphics Preparation' },
    { value: 'artifact-packaging', label: 'Artifact Packaging' },
    { value: 'studio-handoff', label: 'Studio Handoff' },
  ];

  function openInEditor(workflowId: string) {
    store.selectWorkflow(workflowId);
    void goto('/pre-production/creative-workflows/editor');
  }

  function handleCreateWorkflow(e: SubmitEvent) {
    e.preventDefault();
    if (!newWorkflowName.trim()) return;
    store.createBlankWorkflow(newWorkflowName, newWorkflowType);
    newWorkflowName = '';
  }

  function workflowMetrics(workflowId: string, revisionId: string) {
    const rev = store.data.revisions.find((r) => r.id === revisionId);
    if (!rev) {
      return {
        nodeCount: 0,
        subgraphCount: 0,
        runtimes: [] as string[],
        skills: [] as string[],
        simEligible: false,
        blockingCount: 0,
        lastRunId: 'None',
      };
    }
    const defs = rev.nodes
      .map((n) => store.definitions.find((d) => d.id === n.definitionId))
      .filter((d): d is NonNullable<typeof d> => Boolean(d));
    const check = validateGraph(rev, store.validationContext);
    const lastRun = store.data.runs.find((r) => r.workflowId === workflowId);
    return {
      nodeCount: rev.nodes.length,
      subgraphCount: defs.filter((d) => d.category === 'subgraph').length,
      runtimes: [...new Set(defs.map((d) => d.runtime))],
      skills: [...new Set(defs.flatMap((d) => (d.skillRef ? [d.skillRef.entityId] : [])))],
      simEligible: check.summary.localSimulationEligible,
      blockingCount: check.summary.blockingCount,
      lastRunId: lastRun ? `${lastRun.id} (${lastRun.status})` : 'No run recorded',
    };
  }
</script>

<section class="flex flex-1 flex-col" aria-label="Workflow Library">
  <div
    class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3"
  >
    <div>
      <div class="eyebrow">PRE-PRODUCTION · CREATIVE WORKFLOWS V12</div>
      <h1 class="text-lg font-semibold text-slate-100">Workflow Library &amp; Reusable Recipes</h1>
      <p class="text-[11px] text-slate-400">
        Build once, instantiate per scene or shot using version-pinned production references without
        duplicating graph definitions or canonical assets.
      </p>
    </div>

    <form class="flex flex-wrap items-center gap-2" onsubmit={handleCreateWorkflow}>
      <input
        class="cw-input w-48"
        aria-label="New workflow name"
        placeholder="New workflow title..."
        bind:value={newWorkflowName}
      />
      <select class="cw-select" aria-label="New workflow type" bind:value={newWorkflowType}>
        {#each WORKFLOW_TYPES as wt (wt.value)}
          <option value={wt.value}>{wt.label}</option>
        {/each}
      </select>
      <button type="submit" class="cw-btn primary">
        <Icon name="plus" size={13} />
        <span>Create Workflow</span>
      </button>
    </form>
  </div>

  <!-- Search & Filters Bar -->
  <div
    class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-900/40 px-4 py-2.5"
  >
    <div class="flex items-center gap-2">
      <button
        type="button"
        class="cw-btn"
        class:primary={store.libraryTab === 'workflows'}
        onclick={() => (store.libraryTab = 'workflows')}
      >
        <Icon name="workflow" size={13} />
        <span>Workflows ({store.filteredWorkflows.length})</span>
      </button>
      <button
        type="button"
        class="cw-btn"
        class:primary={store.libraryTab === 'recipes'}
        onclick={() => (store.libraryTab = 'recipes')}
      >
        <Icon name="layers" size={13} />
        <span>Reusable Recipes ({store.workspaceRecipes.length})</span>
      </button>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <input
        class="cw-input w-52"
        aria-label="Search workflows"
        placeholder="Search workflows, purpose, type..."
        bind:value={store.librarySearch}
      />
      <select
        class="cw-select"
        aria-label="Filter workflow type"
        bind:value={store.libraryTypeFilter}
      >
        <option value="all">All Workflow Types</option>
        {#each WORKFLOW_TYPES as wt (wt.value)}
          <option value={wt.value}>{wt.label}</option>
        {/each}
      </select>
      <select
        class="cw-select"
        aria-label="Filter workflow status"
        bind:value={store.libraryStatusFilter}
      >
        <option value="all">Active (Draft &amp; Published)</option>
        <option value="draft">Draft Only</option>
        <option value="published">Published Only</option>
        <option value="archived">Archived</option>
      </select>
      <select class="cw-select" aria-label="Sort workflows" bind:value={store.librarySort}>
        <option value="updated">Sort: Recently Updated</option>
        <option value="name">Sort: Alphabetical</option>
        <option value="nodes">Sort: Node Count</option>
      </select>
    </div>
  </div>

  {#if store.libraryTab === 'workflows'}
    <div class="cw-library-grid">
      {#each store.filteredWorkflows as wf (wf.id)}
        {@const m = workflowMetrics(wf.id, wf.currentRevisionId)}
        <article class="cw-card flex flex-col justify-between gap-3" data-workflow-card={wf.id}>
          <div class="flex flex-col gap-2">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="cw-pill info">{wf.workflowType}</span>
                  <span class="cw-pill" class:ok={wf.status === 'published'}>
                    {wf.status}
                  </span>
                  <span class="cw-pill" class:ok={m.simEligible} class:err={!m.simEligible}>
                    {m.simEligible ? 'Sim-Valid' : `${m.blockingCount} Blocking`}
                  </span>
                </div>
                <h2 class="mt-2 text-sm font-semibold text-slate-100">{wf.name}</h2>
              </div>
              <button
                type="button"
                class="cw-btn"
                aria-label={`Favorite ${wf.name}`}
                onclick={() => store.toggleWorkflowFavorite(wf.id)}
              >
                <Icon name="bookmark" size={13} />
                <span>{wf.favorite ? 'Starred' : 'Star'}</span>
              </button>
            </div>

            <!-- Deterministic Mini Topology Preview -->
            <div
              class="flex items-center justify-between rounded-md border border-slate-800 bg-slate-950/70 px-3 py-2 text-[10px]"
            >
              <span class="text-cyan-300">Context ({wf.usageRefs.length})</span>
              <span class="text-slate-500">→</span>
              <span class="text-purple-300">Skills ({m.skills.length})</span>
              <span class="text-slate-500">→</span>
              <span class="text-teal-300">Nodes ({m.nodeCount})</span>
              <span class="text-slate-500">→</span>
              <span class="text-emerald-300">Subgraphs ({m.subgraphCount})</span>
            </div>

            <p class="text-[11px] leading-relaxed text-slate-300">{wf.purpose}</p>

            <dl
              class="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-slate-800 pt-2 text-[10px] text-slate-400"
            >
              <div>
                <dt class="inline text-slate-500">Revision:</dt>
                <dd class="inline text-slate-200">{wf.currentRevisionId}</dd>
              </div>
              <div>
                <dt class="inline text-slate-500">Scope:</dt>
                <dd class="inline text-slate-200">{wf.workspaceId} / {wf.projectId}</dd>
              </div>
              <div>
                <dt class="inline text-slate-500">Runtimes:</dt>
                <dd class="inline text-slate-200">{m.runtimes.join(', ') || 'vas-local'}</dd>
              </div>
              <div>
                <dt class="inline text-slate-500">Last Sim Run:</dt>
                <dd class="inline text-slate-200">{m.lastRunId}</dd>
              </div>
            </dl>

            {#if wf.recipeOriginRef}
              <div class="text-[9.5px] text-teal-300">
                Recipe Lineage: {wf.recipeOriginRef.entityId}@{wf.recipeOriginRef.revisionId}
              </div>
            {/if}

            {#if wf.usageRefs.length > 0}
              <div class="flex flex-wrap gap-1">
                {#each wf.usageRefs as u (`${u.entityId}-${u.revisionId}`)}
                  <span class="cw-pill">{u.entityId}@{u.revisionId}</span>
                {/each}
              </div>
            {/if}
          </div>

          <div class="flex flex-wrap items-center gap-1.5 border-t border-slate-800 pt-2.5">
            <button type="button" class="cw-btn primary" onclick={() => openInEditor(wf.id)}>
              <Icon name="workflow" size={13} />
              <span>Open Graph</span>
            </button>
            <button
              type="button"
              class="cw-btn"
              onclick={() => {
                store.selectWorkflow(wf.id);
                store.saveCurrentAsRecipe();
              }}
            >
              <span>Save Recipe</span>
            </button>
            <button type="button" class="cw-btn" onclick={() => store.forkWorkflow(wf.id)}>
              <Icon name="copy" size={12} />
              <span>Fork</span>
            </button>
            <button
              type="button"
              class="cw-btn"
              onclick={() => (compareWfId = compareWfId === wf.id ? null : wf.id)}
            >
              <span>Revisions</span>
            </button>
            <button
              type="button"
              class="cw-btn"
              onclick={() => {
                store.selectWorkflow(wf.id);
                store.importExportModalOpen = true;
              }}
            >
              <span>Export</span>
            </button>
            {#if wf.status !== 'archived'}
              <button
                type="button"
                class="cw-btn danger"
                onclick={() => store.archiveWorkflow(wf.id)}
              >
                <span>Archive</span>
              </button>
            {/if}
          </div>

          {#if compareWfId === wf.id}
            {@const revs = store.data.revisions.filter((r) => r.workflowId === wf.id)}
            <div class="rounded border border-slate-700 bg-slate-950/90 p-2 text-[10px]">
              <strong class="block text-slate-200"
                >Traceable Logical Revisions ({revs.length})</strong
              >
              <ul class="mt-1 space-y-1 text-slate-300">
                {#each revs as r (r.id)}
                  <li>
                    <span class="font-mono text-teal-300">{r.id}</span>
                    {#if r.parentRevisionId}
                      <span class="text-slate-500"> (parent: {r.parentRevisionId})</span>
                    {/if}
                    — {r.nodes.length} nodes, {r.edges.length} edges · {r.summary ?? 'Snapshot'}
                  </li>
                {/each}
              </ul>
            </div>
          {/if}
        </article>
      {:else}
        <div class="cw-card col-span-full py-10 text-center text-slate-400">
          No workflows match the current filter in workspace "{store.activeWorkspace.name}".
        </div>
      {/each}
    </div>
  {:else}
    <!-- Reusable Workflow Recipes Tab -->
    <div class="cw-library-grid">
      {#each store.workspaceRecipes as rcp (rcp.id)}
        <article class="cw-card flex flex-col justify-between gap-3" data-recipe-card={rcp.id}>
          <div class="space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="cw-pill agent">Reusable Recipe · {rcp.id}@{rcp.revisionId}</span>
              <span class="cw-pill info">{rcp.workflowType}</span>
            </div>
            <h2 class="text-sm font-semibold text-slate-100">{rcp.name}</h2>
            <p class="text-[11px] text-slate-300">{rcp.description}</p>
            <div class="text-[10px] text-slate-400">
              Required Context Slots:
              {#each rcp.requiredContextSlots as slot (slot)}
                <span class="cw-pill ml-1">{slot}</span>
              {/each}
            </div>
            <div class="text-[10px] text-slate-400">
              Template Graph: {rcp.templateNodes.length} nodes · {rcp.templateEdges.length} edges · Instantiated
              {rcp.instantiatedWorkflowIds.length} time(s)
            </div>
          </div>
          <div class="flex items-center justify-between border-t border-slate-800 pt-2.5">
            <span class="text-[9.5px] text-slate-400">
              Recipes govern graph topology; Templates V7 owns graphic compositions.
            </span>
            <button
              type="button"
              class="cw-btn primary"
              onclick={() => {
                store.instantiateRecipe(rcp.id);
                void goto('/pre-production/creative-workflows/editor');
              }}
            >
              <Icon name="plus" size={13} />
              <span>Instantiate Recipe</span>
            </button>
          </div>
        </article>
      {/each}
    </div>
  {/if}
</section>
