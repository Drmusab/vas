<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import { fly } from 'svelte/transition';
  import { enterFly, sharedMorph } from '$lib/shared/motion';
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { goto } from '$app/navigation';
  import Icon from '$lib/components/Icon.svelte';
  import IdeasHeader from '$lib/components/pre-production/ideas/IdeasHeader.svelte';
  import IdeaInbox from '$lib/components/pre-production/ideas/IdeaInbox.svelte';
  import IdeasBoard from '$lib/components/pre-production/ideas/IdeasBoard.svelte';
  import IdeasTimeline from '$lib/components/pre-production/ideas/IdeasTimeline.svelte';
  import IdeasClusters from '$lib/components/pre-production/ideas/IdeasClusters.svelte';
  import IdeaMutationCanvas from '$lib/components/pre-production/ideas/IdeaMutationCanvas.svelte';
  import IdeaVault from '$lib/components/pre-production/ideas/IdeaVault.svelte';
  import IdeaAgentPanel from '$lib/components/pre-production/ideas/IdeaAgentPanel.svelte';
  import IdeaDialog from '$lib/components/pre-production/ideas/IdeaDialog.svelte';
  import IdeaBriefDialog from '$lib/components/pre-production/ideas/IdeaBriefDialog.svelte';
  import { mutationToIdea } from '$lib/data/ideas.state';
  import type { LinkedProjectSummary } from '$lib/data/ideas.scoped';
  import { ideasSpaces } from '$lib/integration/ideas-spaces.svelte';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import { productionSession } from '$lib/integration/session';
  import { canEdit, findProject, findWorkspace } from '$lib/workspaces/catalog';
  import { portalHref } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import type {
    Idea,
    IdeaStatus,
    IdeaView,
    IdeaMutation,
    MutationDimension,
    Recommendation,
    Source,
  } from '$lib/types/ideas';

  const views: IdeaView[] = ['board', 'timeline', 'clusters', 'mutation', 'vault'];
  const session = productionSession();
  const registry = workspaceRegistry(session);
  const spaces = ideasSpaces(session);

  let hydrated = $state(false);
  let studioToggle = $state<HTMLButtonElement>();
  let sourceToggle = $state<HTMLButtonElement>();
  let workbench = $state<HTMLDivElement>();
  let morphController: ReturnType<typeof sharedMorph> | undefined;
  let selectionSequence = 0;
  let agentOpen = $state(true);
  let inboxOpen = $state(false);
  let panelMode = $state<'agent' | 'inspector'>('agent');
  let filtersOpen = $state(false);
  let dialogOpen = $state(false);
  let briefOpen = $state(false);
  let briefKind = $state<'research' | 'series'>('research');
  let briefIdeas = $state<Idea[]>([]);
  let editingIdea = $state<Idea | null>(null);
  let newStatus = $state<IdeaStatus>('candidate');
  let toast = $state('');
  let toastTimer: ReturnType<typeof setTimeout>;

  let urlSearch = $derived(hydrated && browser ? page.url.search : '');
  let urlParams = $derived(new URLSearchParams(urlSearch));
  let queryWorkspaceId = $derived(urlParams.get('workspace')?.trim() ?? '');
  let queryProjectId = $derived(urlParams.get('project')?.trim() ?? '');

  let activeWorkspace = $derived.by(() => {
    if (!queryWorkspaceId) return undefined;
    const ws = findWorkspace(registry.data, queryWorkspaceId);
    return ws && !ws.archived ? ws : undefined;
  });

  let store = $derived(
    activeWorkspace ? spaces.forWorkspace(activeWorkspace.workspaceId) : spaces.standalone,
  );

  let view = $derived<IdeaView>(
    hydrated && browser && views.includes(urlParams.get('view') as IdeaView)
      ? (urlParams.get('view') as IdeaView)
      : 'board',
  );

  let ideas = $derived(store.ideas);
  let clusters = $derived(store.clusters);
  let selectedIdea = $derived(store.selectedIdea);
  let filteredIdeas = $derived(store.filteredIdeas);
  let addedSourceIds = $derived(store.addedSourceIds);

  let headerWorkspace = $derived.by(() => {
    if (!activeWorkspace) return null;
    const projectCount = registry.data.projects.filter(
      (project) => project.workspaceId === activeWorkspace.workspaceId && !project.archived,
    ).length;
    return {
      workspaceId: activeWorkspace.workspaceId,
      name: activeWorkspace.name,
      niche: activeWorkspace.niche,
      projectCount,
      backHref: portalHref(activeWorkspace),
    };
  });

  let linkedProject = $derived.by<LinkedProjectSummary | null>(() => {
    if (!activeWorkspace || !selectedIdea?.projectId.trim()) return null;
    const project = findProject(registry.data, {
      workspaceId: activeWorkspace.workspaceId,
      projectId: selectedIdea.projectId,
    });
    if (!project) return null;
    return {
      projectId: project.projectId,
      title: project.title,
      status: project.status,
      archived: project.archived,
      editable: canEdit(registry.data, project),
      overviewHref: portalHref(project),
      scriptHref: portalHref(project, 'script'),
    };
  });

  showWorkspace(session.workspaceLabel, () =>
    activeWorkspace ? activeWorkspace.name : 'Medical Media',
  );

  function viewHref(nextView: IdeaView): string {
    const params = new URLSearchParams();
    if (activeWorkspace) {
      params.set('workspace', activeWorkspace.workspaceId);
      if (queryProjectId) params.set('project', queryProjectId);
    }
    params.set('view', nextView);
    return `/pre-production/ideas?${params.toString()}`;
  }

  onMount(() => {
    agentOpen = window.matchMedia('(min-width: 1401px)').matches;
    inboxOpen = agentOpen;
    spaces.standalone.hydrate();
    hydrated = true;
    if (workbench) morphController = sharedMorph(workbench);
    return () => {
      morphController?.destroy();
      clearTimeout(toastTimer);
    };
  });

  $effect(() => {
    if (browser && hydrated && page.url.searchParams.get('new') === '1') {
      untrack(() => newIdea());
      const url = new URL(page.url);
      url.searchParams.delete('new');
      void goto(url, { replaceState: true, noScroll: true, keepFocus: true });
    }
  });

  function notify(message: string) {
    toast = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast = ''), 5000);
  }
  function newIdea(status: IdeaStatus = 'candidate') {
    editingIdea = null;
    newStatus = status;
    dialogOpen = true;
  }
  function selectIdea(idea: Idea, source?: HTMLElement | null) {
    const selectedStore = store;
    const sequence = ++selectionSequence;
    const update = () => {
      if (store !== selectedStore || sequence !== selectionSequence) return;
      store.selectedId = idea.id;
      showInspector('idea');
    };
    if (
      !source ||
      !morphController ||
      (store.selectedId === idea.id && panelMode === 'inspector' && agentOpen)
    ) {
      update();
      return;
    }
    const target = () =>
      [...(workbench?.querySelectorAll<HTMLElement>('[data-shared-target]') ?? [])].find(
        (element) => element.dataset.sharedTarget === idea.id,
      ) ?? null;
    void morphController.run(source, update, target);
  }
  function showInspector(kind: 'idea' | 'cluster' | 'mutation') {
    store.entityKind = kind;
    panelMode = 'inspector';
    agentOpen = true;
    if (window.matchMedia('(max-width: 1400px)').matches) {
      inboxOpen = false;
      void tick().then(() =>
        document
          .querySelector<HTMLButtonElement>('.agent-panel .panel-heading button')
          ?.focus({ preventScroll: true }),
      );
    }
  }
  function closeStudio() {
    agentOpen = false;
    studioToggle?.focus({ preventScroll: true });
  }
  function openStudio() {
    agentOpen = true;
    if (window.matchMedia('(max-width: 1400px)').matches) inboxOpen = false;
    void tick().then(() =>
      document
        .querySelector<HTMLButtonElement>('.agent-panel .panel-heading button')
        ?.focus({ preventScroll: true }),
    );
  }
  function openSources() {
    inboxOpen = true;
    if (window.matchMedia('(max-width: 1400px)').matches) agentOpen = false;
    void tick().then(() =>
      document
        .querySelector<HTMLButtonElement>('.inbox-panel .panel-heading button')
        ?.focus({ preventScroll: true }),
    );
  }
  function closeSources() {
    inboxOpen = false;
    sourceToggle?.focus({ preventScroll: true });
  }
  function updateIdea(idea: Idea) {
    try {
      store.updateIdea(idea);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to update idea.');
    }
  }
  function saveIdea(id: string) {
    try {
      store.toggleSaveIdea(id);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to save idea.');
    }
  }
  function saveSource(id: string) {
    store.toggleSaveSource(id);
  }
  function attachSource(id: string) {
    const outcome = store.attachSource(id);
    if (outcome === 'no-idea') {
      notify('Create or select an idea before linking a reference.');
    } else if (outcome === 'already-linked') {
      notify('This reference is already linked.');
    } else {
      notify('Illustrative reference linked to the selected idea.');
    }
  }
  function submitIdea(fields: Partial<Idea> & { title: string }) {
    if (!editingIdea && fields.status === 'ready') {
      notify('Create the idea first, then approve its premise in the inspector.');
      return;
    }
    try {
      if (editingIdea) {
        const previous = store.ideas.find((item) => item.id === editingIdea?.id)?.revision;
        store.updateIdea({ ...editingIdea, ...fields });
        if (store.ideas.find((item) => item.id === editingIdea?.id)?.revision === previous) return;
        notify('Idea updated locally.');
      } else {
        store.createIdea(fields);
        notify(
          store.sessionOnly
            ? `Idea created in ${activeWorkspace?.name ?? store.workspaceName} (session only).`
            : 'Idea created locally.',
        );
      }
      dialogOpen = false;
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to save idea.');
    }
  }
  function promoteIdea(idea: Idea) {
    try {
      const result = store.promoteIdea(registry, idea.id, {
        title: idea.title,
        brief: idea.description.trim() || idea.hook.trim(),
      });
      notify(`Promoted "${result.project.title}" to Draft project (${result.project.projectId}).`);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to promote idea.');
    }
  }
  function addSource(source: Source) {
    const result = store.addSource(source);
    if (!result.created) {
      selectIdea(result.idea);
      notify('This reference already has a linked signal.');
      return;
    }
    notify('Reference added to Signals.');
  }
  function useRecommendation(rec: Recommendation) {
    if (!store.useRecommendation(rec)) return;
    notify('Demo recommendation added to Candidate ideas.');
  }
  function moveIdea(id: string, status: IdeaStatus) {
    try {
      const label = store.moveIdea(id, status);
      if (label) notify(`Moved to ${label}.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to move idea.');
    }
  }
  function focusCluster(cluster: string) {
    store.clusterFilter = cluster;
    void goto(viewHref('board'), { noScroll: true, keepFocus: true });
  }
  function renameCluster(id: string, name: string) {
    if (!store.renameCluster(id, name)) {
      notify('Choose a unique cluster name.');
      return;
    }
    notify('Cluster renamed locally.');
  }
  function moveClusterIdea(ideaId: string, clusterName: string) {
    try {
      store.moveClusterIdea(ideaId, clusterName);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to move idea to cluster.');
    }
  }
  function addClusterMember(ideaId: string, clusterId: string) {
    try {
      if (store.addClusterMember(ideaId, clusterId)) {
        notify('Idea added to this cluster. Existing associations preserved.');
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to add idea to cluster.');
    }
  }
  function mergeClusters(sourceId: string, targetId: string) {
    if (store.mergeClusters(sourceId, targetId)) {
      notify('Reviewed demo merge applied locally.');
    }
  }
  function splitCluster(id: string, memberIds: string[], name: string) {
    if (store.splitCluster(id, memberIds, name)) {
      notify('Reviewed demo split applied locally.');
    }
  }
  function openBrief(kind: 'research' | 'series' = 'research', items?: Idea[]) {
    if (!selectedIdea) {
      notify('Create or select an idea first.');
      return;
    }
    briefKind = kind;
    briefIdeas = items ?? ideas.filter((item) => item.cluster === selectedIdea.cluster);
    briefOpen = true;
  }
  function runSkill(skillId: string, idea?: Idea) {
    const target = idea ?? selectedIdea;
    if (!target) {
      notify('Create or select an idea before running a simulation.');
      return;
    }
    store.selectedId = target.id;
    if (skillId === 'research-brief') {
      openBrief('research');
      return;
    }
    const outcome = store.runSkill(skillId, target);
    agentOpen = true;
    panelMode = 'agent';
    if (outcome.message) notify(outcome.message);
  }
  function cancelRun(id: string) {
    store.cancelRun(id);
  }
  function reviewProposal(id: string, status: 'accepted' | 'rejected') {
    try {
      if (store.reviewProposal(id, status)) {
        notify(`Demo proposal ${status}.`);
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to apply proposal.');
    }
  }
  function generateMutations(dimensions: MutationDimension[], count: number) {
    if (store.generateMutations(dimensions, count)) {
      notify('Simulated variation proposals created. Review before saving.');
    }
  }
  function saveMutation(mutation: IdeaMutation) {
    try {
      if (store.saveMutation(mutation)) {
        notify('New derived idea saved to Candidate ideas. Original preserved.');
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to save variation.');
    }
  }
  function combineMutations(items: IdeaMutation[]) {
    if (store.combineMutations(items)) {
      notify('Combined demo proposal created for review.');
    }
  }
  function mutationSeries(items: IdeaMutation[]) {
    try {
      const drafts = items
        .map((item) => {
          const seed = ideas.find((idea) => idea.id === item.originalIdeaId)!;
          return item.savedIdeaId
            ? ideas.find((idea) => idea.id === item.savedIdeaId)!
            : mutationToIdea(seed, item, `proposal-${item.id}`);
        })
        .filter(Boolean);
      openBrief('series', drafts);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Regenerate stale variations first.');
    }
  }
  function handleUndo() {
    if (store.undo()) notify('Undid last Ideas Lab edit.');
  }
  function handleRedo() {
    if (store.redo()) notify('Redid Ideas Lab edit.');
  }
  function exportIdeas() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            workspaceId: store.workspaceId,
            workspace: activeWorkspace ? activeWorkspace.name : 'CT Interpretation Ep. 2',
            project: activeWorkspace ? null : 'CT Interpretation Ep. 2',
            sessionOnly: store.sessionOnly,
            illustrative: !store.scoped,
            ideas,
            clusters,
            mutations: store.mutations,
            runs: store.runs,
            proposals: store.proposals,
            taskChecks: store.taskChecks,
            savedSourceIds: store.savedSourceIds,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeWorkspace
      ? `vas-ideas-${activeWorkspace.workspaceId}.json`
      : 'vas-ideas-lab.json';
    link.click();
    URL.revokeObjectURL(url);
    notify('Workspace exported as JSON.');
  }
</script>

<svelte:head
  ><title
    >Ideas Lab · {activeWorkspace ? activeWorkspace.name : 'CT Interpretation Ep. 2'} · VAS</title
  ><meta
    name="description"
    content="A shared creative workspace for developing, clustering and exploring content ideas."
  /></svelte:head
>
<svelte:window
  onkeydown={(event) => {
    if (event.key === 'Escape' && !dialogOpen && !briefOpen) {
      if (agentOpen) closeStudio();
      else if (inboxOpen) closeSources();
    }
  }}
/>
<div
  class="ideas-page"
  data-hydrated={hydrated}
  data-scoped={store.scoped}
  data-workspace={store.workspaceId}
>
  <IdeasHeader
    {view}
    {ideas}
    clusterCount={clusters.filter((cluster) => cluster.memberIdeaIds.length).length}
    runCount={store.runs.length}
    workspace={headerWorkspace}
    onexport={exportIdeas}
  />
  {#if store.scoped && activeWorkspace}
    <p class="workspace-disclosure">
      <span class="demo-badge">SESSION WORKSPACE</span>Ideas in
      <strong dir="auto">{activeWorkspace.name}</strong> stay in current session memory only and start
      empty with zero sample demo data. Promote an idea once into a Draft project before sending reviewed
      questions to Research Lab.
    </p>
  {:else}
    <p class="workspace-disclosure">
      <span class="demo-badge">LOCAL DEMO</span>Illustrative ideas and reference records. Skill
      operations are simulated; no AI service is connected.
    </p>
  {/if}
  <div
    class="workspace-layout v3-layout"
    bind:this={workbench}
    class:inbox-hidden={!inboxOpen || view !== 'board'}
    class:agent-hidden={!agentOpen}
  >
    {#if inboxOpen && view === 'board'}<IdeaInbox
        idea={selectedIdea}
        sources={store.sources}
        vaultHref={viewHref('vault')}
        scopedWorkspace={activeWorkspace
          ? { name: activeWorkspace.name, portalHref: portalHref(activeWorkspace) }
          : null}
        onattach={attachSource}
        revealed={true}
        addedIds={addedSourceIds}
        savedIds={store.savedSourceIds}
        onadd={addSource}
        onsave={saveSource}
        onclose={closeSources}
      />{/if}
    <section class="panel ideas-workspace" aria-label="Ideas workspace">
      <div class="workspace-toolbar">
        <div class="workspace-view-label">
          <Icon
            name={view === 'mutation'
              ? 'sparkles'
              : view === 'clusters'
                ? 'network'
                : view === 'timeline'
                  ? 'timeline'
                  : view === 'vault'
                    ? 'bookmark'
                    : 'board'}
            size={16}
          /><strong
            >{{
              board: 'Idea Board',
              timeline: 'Idea Development Timeline',
              clusters: 'Idea Clusters',
              mutation: 'Mutation Canvas',
              vault: 'Idea Vault',
            }[view]}</strong
          >
        </div>
        <div class="workspace-tools">
          <button
            class="button"
            aria-label="Undo idea edit"
            disabled={!store.canUndo}
            onclick={handleUndo}>Undo</button
          ><button
            class="button"
            aria-label="Redo idea edit"
            disabled={!store.canRedo}
            onclick={handleRedo}>Redo</button
          >{#if view === 'board'}<button
              class="button"
              aria-expanded={inboxOpen}
              bind:this={sourceToggle}
              onclick={() => (inboxOpen ? closeSources() : openSources())}
              ><Icon name="closeSidebar" size={14} />Source pool</button
            >{/if}<button
            bind:this={studioToggle}
            class="button"
            aria-expanded={agentOpen}
            onclick={() => (agentOpen ? closeStudio() : openStudio())}
            ><Icon name="panel" size={14} />{agentOpen ? 'Close studio' : 'Open studio'}</button
          >
        </div>
      </div>
      {#if view !== 'mutation'}<div class="workspace-search-row">
          <label class="search-field"
            ><Icon name="search" size={15} /><input
              aria-label="Search ideas"
              placeholder={view === 'vault'
                ? 'Search saved ideas and references…'
                : 'Search ideas, themes, tags…'}
              bind:value={store.search}
            />{#if store.search}<button
                aria-label="Clear idea search"
                onclick={() => (store.search = '')}><Icon name="x" size={12} /></button
              >{/if}</label
          ><span class="idea-total">{filteredIdeas.length} ideas</span>
          <div class="flex items-center gap-2">
            <button
              class="button filter-button"
              class:filter-active={store.priority !== 'All priorities' || store.clusterFilter}
              aria-expanded={filtersOpen}
              onclick={() => (filtersOpen = !filtersOpen)}
              ><Icon name="filter" size={13} />Filter</button
            ><select
              class="compact-select sort-select"
              aria-label="Sort ideas"
              bind:value={store.sort}
              ><option>Priority</option><option>Newest first</option><option>Title</option></select
            ><button
              class="icon-button add-idea-button"
              aria-label="Add new idea"
              onclick={() => newIdea()}><Icon name="plus" size={17} /></button
            >
          </div>
        </div>
        {#if filtersOpen}<div class="expanded-filters">
            <select
              class="compact-select"
              aria-label="Filter ideas by priority"
              bind:value={store.priority}
              ><option>All priorities</option><option>High</option><option>Medium</option><option
                >Low</option
              ></select
            ><select
              class="compact-select"
              aria-label="Filter ideas by cluster"
              bind:value={store.clusterFilter}
              ><option value="">All clusters</option>{#each clusters as cluster (cluster.id)}<option
                  value={cluster.name}>{cluster.name}</option
                >{/each}</select
            ><button
              class="text-button"
              onclick={() => {
                store.priority = 'All priorities';
                store.clusterFilter = '';
                store.search = '';
              }}>Reset</button
            >
          </div>{/if}
        {#if store.clusterFilter}<div class="active-filter">
            <Icon name="network" size={13} />{store.clusterFilter}<button
              aria-label="Clear cluster filter"
              onclick={() => (store.clusterFilter = '')}><Icon name="x" size={12} /></button
            >
          </div>{/if}
      {/if}
      {#key view}
        <div class="idea-view-content" in:fly={enterFly('y', 'small', workbench)}>
          {#if view === 'board'}<IdeasBoard
              ideas={filteredIdeas}
              selectedId={store.selectedId}
              scoped={store.scoped}
              onselect={selectIdea}
              onsave={saveIdea}
              onadd={newIdea}
              onmove={moveIdea}
            />
          {:else if view === 'timeline'}<IdeasTimeline
              ideas={filteredIdeas}
              selectedId={store.selectedId}
              scoped={store.scoped}
              taskChecks={store.taskChecks}
              onselect={selectIdea}
              ontaskchange={(id, checked) => store.setTaskCheck(id, checked)}
              onoperation={runSkill}
            />
          {:else if view === 'clusters'}<IdeasClusters
              ideas={filteredIdeas}
              allIdeas={ideas}
              {clusters}
              selectedClusterId={store.selectedClusterId}
              scoped={store.scoped}
              onclusterselect={(id) => {
                store.selectedClusterId = id;
                showInspector('cluster');
              }}
              onselect={selectIdea}
              onfocus={focusCluster}
              onrename={renameCluster}
              onmerge={mergeClusters}
              onsplit={splitCluster}
              onmove={moveClusterIdea}
              onaddmember={addClusterMember}
              onrefine={(id, description) => {
                store.refineCluster(id, description);
                notify('Cluster description updated locally.');
              }}
              onseries={(cluster) => {
                const members = ideas.filter((idea) => cluster.memberIdeaIds.includes(idea.id));
                if (members[0]) store.selectedId = members[0].id;
                openBrief('series', members);
              }}
            />
          {:else if view === 'mutation'}
            {#if selectedIdea}
              <IdeaMutationCanvas
                seed={selectedIdea}
                {ideas}
                mutations={store.mutations}
                scoped={store.scoped}
                onseed={(idea) => {
                  store.selectedId = idea.id;
                  store.entityKind = 'idea';
                }}
                oninspect={(mutation) => {
                  store.selectedMutationId = mutation.id;
                  showInspector('mutation');
                }}
                ongenerate={generateMutations}
                onsave={saveMutation}
                onreject={(id) => store.rejectMutation(id)}
                onrefine={(id, proposedChange) => {
                  store.refineMutation(id, proposedChange);
                  notify('Proposal refined locally.');
                }}
                oncombine={combineMutations}
                onseries={mutationSeries}
              />
            {:else}
              <div class="empty-state mutation-empty" data-empty-scene>
                <Icon name="sparkles" size={30} />
                <strong>No seed idea yet</strong>
                <p>
                  Create an idea in {activeWorkspace?.name ?? store.workspaceName} first before exploring
                  simulated variations.
                </p>
                <button class="button primary" data-empty-cta onclick={() => newIdea()}
                  ><Icon name="plus" size={14} />Create first idea</button
                >
              </div>
            {/if}
          {:else}<IdeaVault
              ideas={filteredIdeas}
              idea={selectedIdea}
              sources={store.sources}
              scoped={store.scoped}
              search={store.search}
              savedSourceIds={store.savedSourceIds}
              selectedId={store.selectedId}
              onselect={selectIdea}
              onsave={saveIdea}
              onsourceadd={addSource}
              onsourcesave={saveSource}
              onattach={attachSource}
            />{/if}
        </div>
      {/key}
      <div class="workspace-footer">
        <span class="status-dot"></span><span
          >{store.sessionOnly
            ? 'Session workspace · reload resets new work (export JSON to keep a copy)'
            : store.storageAvailable
              ? 'Workspace saved locally'
              : 'Browser storage unavailable — export to keep changes'}</span
        ><span class="footer-context"
          >{selectedIdea
            ? `Selected idea · revision ${selectedIdea.revision}`
            : 'No ideas in this workspace yet'}</span
        >
      </div>
    </section>
    {#if agentOpen}<IdeaAgentPanel
        idea={selectedIdea}
        sources={store.sources}
        recommendations={store.recommendations}
        scoped={store.scoped}
        {linkedProject}
        onpromote={store.scoped ? promoteIdea : undefined}
        cluster={view === 'clusters' && store.entityKind === 'cluster'
          ? clusters.find((item) => item.id === store.selectedClusterId)
          : undefined}
        mutation={view === 'mutation' && store.entityKind === 'mutation'
          ? store.mutations.find((item) => item.id === store.selectedMutationId)
          : undefined}
        {ideas}
        bind:mode={panelMode}
        usedRecommendations={store.usedRecommendations}
        runs={store.runs}
        proposals={store.proposals}
        onrun={runSkill}
        oncancel={cancelRun}
        onreview={reviewProposal}
        onclose={closeStudio}
        onmutation={() => {
          void goto(viewHref('mutation'), { noScroll: true });
          if (window.matchMedia('(max-width: 1400px)').matches) closeStudio();
        }}
        onuse={useRecommendation}
        onedit={(idea) => {
          editingIdea = idea;
          dialogOpen = true;
        }}
        onupdate={updateIdea}
        onselect={selectIdea}
        onnew={() => newIdea()}
        onbrief={openBrief}
        onnotify={notify}
      />{/if}
  </div>
  {#if view === 'board'}<section class="panel cluster-preview-section">
      <header>
        <div class="flex items-center gap-2">
          <Icon name="network" size={16} />
          <h2>Connected themes</h2>
          <span class="count-badge">{clusters.length}</span>
        </div>
      </header>
      <div class="cluster-preview-grid">
        {#each clusters as cluster (cluster.id)}<button
            class="cluster-preview"
            style:--cluster-color={cluster.color}
            onclick={() => {
              store.selectedClusterId = cluster.id;
              void goto(viewHref('clusters'), { noScroll: true });
            }}
            ><span><Icon name={cluster.icon} size={19} /></span>
            <div>
              <strong>{cluster.name}</strong><small>{cluster.memberIdeaIds.length} ideas</small>
            </div>
            <Icon name="right" size={12} /></button
          >{/each}
      </div>
    </section>{/if}
</div>
{#if dialogOpen}<IdeaDialog
    idea={editingIdea}
    {clusters}
    status={newStatus}
    defaultAudience={store.defaultAudience}
    sessionOnly={store.sessionOnly}
    onsave={submitIdea}
    onclose={() => (dialogOpen = false)}
  />{/if}
{#if briefOpen && selectedIdea}<IdeaBriefDialog
    idea={selectedIdea}
    sources={store.sources}
    scoped={store.scoped}
    workspaceName={activeWorkspace?.name ?? store.workspaceName}
    onpromote={store.scoped ? promoteIdea : undefined}
    ideas={briefIdeas}
    kind={briefKind}
    onclose={() => (briefOpen = false)}
  />{/if}
<div class="toast-region" aria-live="polite" role="status">
  {#if toast}<div class="toast">
      <span><Icon name="check" size={16} /></span>{toast}<button
        class="icon-button"
        aria-label="Dismiss notification"
        onclick={() => (toast = '')}><Icon name="x" size={14} /></button
      >
    </div>{/if}
</div>

<style>
  .workspace-disclosure {
    display: flex;
    align-items: center;
    gap: 9px;
    font-size: 10px;
    color: var(--muted);
    margin: 0 0 13px;
    line-height: 1.7;
    flex-wrap: wrap;
  }
  .workspace-view-label {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: var(--text-primary);
  }
  .workspace-view-label :global(svg) {
    color: var(--teal);
  }
  .workspace-tools {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .workspace-toolbar {
    flex-wrap: wrap;
  }
  .workspace-search-row {
    flex-wrap: wrap;
  }
  .workspace-search-row > .search-field {
    min-width: 130px;
    flex: 1;
  }
  .mutation-empty {
    padding: 36px 20px;
  }
  .v3-layout {
    grid-template-columns: 225px minmax(0, 1fr) 310px;
  }
  .v3-layout.inbox-hidden {
    grid-template-columns: minmax(0, 1fr) 310px;
  }
  .v3-layout.agent-hidden {
    grid-template-columns: 225px minmax(0, 1fr);
  }
  .v3-layout.inbox-hidden.agent-hidden {
    grid-template-columns: minmax(0, 1fr);
  }
  .v3-layout :global(.agent-panel) {
    grid-column: auto;
    position: sticky;
    top: 12px;
  }
  .v3-layout :global(.agent-body),
  .v3-layout :global(.inspector-content) {
    max-height: 73vh;
    overflow-y: auto;
  }
  .v3-layout :global(.board-columns) {
    min-width: 620px;
  }
  .v3-layout :global(.board-scroll) {
    overflow-x: auto;
  }
  .v3-layout :global(.inbox-panel) {
    display: block;
  }
  @media (max-width: 1400px) {
    .v3-layout,
    .v3-layout.inbox-hidden,
    .v3-layout.agent-hidden,
    .v3-layout.inbox-hidden.agent-hidden {
      grid-template-columns: minmax(0, 1fr);
    }
    .v3-layout :global(.agent-panel) {
      position: fixed;
      top: 72px;
      right: 18px;
      bottom: 18px;
      width: 340px;
      max-width: calc(100vw - 35px);
      z-index: 60;
      overflow: auto;
      box-shadow: 0 12px 50px #0008;
    }
    .v3-layout :global(.agent-body),
    .v3-layout :global(.inspector-content) {
      max-height: none;
    }
    .v3-layout :global(.inbox-panel) {
      position: fixed;
      top: 72px;
      left: 240px;
      bottom: 18px;
      width: 300px;
      max-width: calc(100vw - 35px);
      z-index: 59;
      overflow: auto;
      box-shadow: 0 12px 50px #0008;
    }
    .v3-layout :global(.source-grid) {
      grid-template-columns: 1fr;
      max-height: none;
    }
    .v3-layout :global(.agent-grid) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .v3-layout :global(.recommendations) {
      display: block;
    }
  }
  @media (max-width: 760px) {
    .workspace-disclosure {
      align-items: start;
      font-size: 10px;
    }
    .v3-layout :global(.inbox-panel) {
      left: 18px;
    }
    .workspace-view-label {
      font-size: 11px;
    }
    .workspace-tools .button {
      font-size: 9px;
    }
    .workspace-toolbar {
      gap: 10px;
    }
    .v3-layout :global(.agent-panel) {
      top: 65px;
    }
    .v3-layout :global(.inbox-panel) {
      top: 65px;
    }
  }
</style>
