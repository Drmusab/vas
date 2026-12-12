<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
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
  import { clusters as initialClusters, initialIdeas, boardColumns } from '$lib/data/ideas.mock';
  import {
    isStoredIdea,
    isStoredCluster,
    isStoredMutation,
    isStoredRun,
    isStoredProposal,
    normalizeIdeas,
    syncClusters,
    reviseIdea,
    mutationToIdea,
    acceptSkillProposal,
  } from '$lib/data/ideas.state';
  import { simulateMutations } from '$lib/data/mutations.mock';
  import { simulateSkill } from '$lib/data/skills.adapter';
  import type {
    Cluster,
    Idea,
    IdeaStatus,
    IdeaView,
    IdeaMutation,
    MutationDimension,
    Recommendation,
    SkillRun,
    SkillProposal,
    Source,
  } from '$lib/types/ideas';

  const views: IdeaView[] = ['board', 'timeline', 'clusters', 'mutation', 'vault'];
  let hydrated = $state(false);
  let studioToggle = $state<HTMLButtonElement>();
  let sourceToggle = $state<HTMLButtonElement>();
  let ideas = $state<Idea[]>(normalizeIdeas(structuredClone(initialIdeas), initialClusters));
  let clusterRecords = $state<Cluster[]>(structuredClone(initialClusters));
  let clusters = $derived(syncClusters(clusterRecords, ideas));
  let view = $derived<IdeaView>(
    hydrated && browser && views.includes(page.url.searchParams.get('view') as IdeaView)
      ? (page.url.searchParams.get('view') as IdeaView)
      : 'board',
  );
  let selectedId = $state('acute-sdh');
  let selectedIdea = $derived(ideas.find((idea) => idea.id === selectedId) ?? ideas[0]);
  let selectedClusterId = $state('');
  let selectedMutationId = $state('');
  let entityKind = $state<'idea' | 'cluster' | 'mutation'>('idea');
  let mutations = $state<IdeaMutation[]>([]);
  let runs = $state<SkillRun[]>([]);
  let proposals = $state<SkillProposal[]>([]);
  let taskChecks = $state<Record<string, boolean>>({});
  let agentOpen = $state(true);
  let inboxOpen = $state(false);
  let panelMode = $state<'agent' | 'inspector'>('agent');
  let search = $state('');
  let priority = $state('All priorities');
  let clusterFilter = $state('');
  let sort = $state('Priority');
  let filtersOpen = $state(false);
  let savedSourceIds = $state(['s1', 's3', 's5']);
  let usedRecommendations = $state<string[]>([]);
  let dialogOpen = $state(false);
  let briefOpen = $state(false);
  let briefKind = $state<'research' | 'series'>('research');
  let briefIdeas = $state<Idea[]>([]);
  let editingIdea = $state<Idea | null>(null);
  let newStatus = $state<IdeaStatus>('candidate');
  let toast = $state('');
  let storageAvailable = $state(true);
  let toastTimer: ReturnType<typeof setTimeout>;
  const runTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const storageKey = 'vas-svelte-ideas-workspace-v3';
  const stringArray = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every((item) => typeof item === 'string');
  onMount(() => {
    agentOpen = window.matchMedia('(min-width: 1401px)').matches;
    inboxOpen = agentOpen;
    try {
      const raw =
        localStorage.getItem(storageKey) ?? localStorage.getItem('vas-svelte-ideas-workspace-v1');
      if (raw) {
        const saved: unknown = JSON.parse(raw);
        if (saved && typeof saved === 'object') {
          const data = saved as Record<string, unknown>;
          if (
            Array.isArray(data.clusters) &&
            data.clusters.length &&
            data.clusters.every(isStoredCluster)
          )
            clusterRecords = data.clusters;
          if (Array.isArray(data.ideas) && data.ideas.length && data.ideas.every(isStoredIdea))
            ideas = normalizeIdeas(data.ideas, clusterRecords);
          if (stringArray(data.savedSourceIds)) savedSourceIds = data.savedSourceIds;
          if (stringArray(data.usedRecommendations)) usedRecommendations = data.usedRecommendations;
          if (
            typeof data.selectedId === 'string' &&
            ideas.some((idea) => idea.id === data.selectedId)
          )
            selectedId = data.selectedId;
          if (typeof data.selectedClusterId === 'string')
            selectedClusterId = data.selectedClusterId;
          if (
            data.taskChecks &&
            typeof data.taskChecks === 'object' &&
            Object.values(data.taskChecks).every((value) => typeof value === 'boolean')
          )
            taskChecks = data.taskChecks as Record<string, boolean>;
          if (Array.isArray(data.mutations) && data.mutations.every(isStoredMutation))
            mutations = data.mutations;
          if (Array.isArray(data.runs) && data.runs.every(isStoredRun))
            runs = data.runs.map((run) =>
              run.status === 'running'
                ? {
                    ...run,
                    status: 'cancelled',
                    warnings: [...run.warnings, 'Simulation interrupted by navigation or reload.'],
                  }
                : run,
            );
          if (Array.isArray(data.proposals) && data.proposals.every(isStoredProposal))
            proposals = data.proposals;
        }
      }
    } catch {
      storageAvailable = false;
    }
    hydrated = true;
    return () => {
      clearTimeout(toastTimer);
      for (const timer of runTimers.values()) clearTimeout(timer);
    };
  });
  $effect(() => {
    if (hydrated) {
      const snapshot = JSON.stringify({
        ideas,
        clusters,
        mutations,
        runs,
        proposals,
        taskChecks,
        selectedId,
        selectedClusterId,
        savedSourceIds,
        usedRecommendations,
      });
      try {
        localStorage.setItem(storageKey, snapshot);
        storageAvailable = true;
      } catch {
        storageAvailable = false;
      }
    }
  });
  $effect(() => {
    if (browser && page.url.searchParams.get('new') === '1') {
      untrack(() => newIdea());
      const url = new URL(page.url);
      url.searchParams.delete('new');
      void goto(url, { replaceState: true, noScroll: true, keepFocus: true });
    }
  });
  let filteredIdeas = $derived(
    ideas
      .filter(
        (idea) =>
          `${idea.title} ${idea.description} ${idea.cluster} ${idea.tags.join(' ')}`
            .toLowerCase()
            .includes(search.toLowerCase()) &&
          (priority === 'All priorities' || idea.priority === priority) &&
          (!clusterFilter ||
            idea.clusterIds.includes(
              clusters.find((cluster) => cluster.name === clusterFilter)?.id ?? '',
            )),
      )
      .toSorted((a, b) =>
        sort === 'Title'
          ? a.title.localeCompare(b.title)
          : sort === 'Newest first'
            ? ideas.indexOf(b) - ideas.indexOf(a)
            : ['High', 'Medium', 'Low'].indexOf(a.priority) -
              ['High', 'Medium', 'Low'].indexOf(b.priority),
      ),
  );
  let addedSourceIds = $derived(
    ideas.map((idea) => idea.sourceId).filter((id): id is string => Boolean(id)),
  );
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
  function selectIdea(idea: Idea) {
    selectedId = idea.id;
    showInspector('idea');
  }
  function showInspector(kind: 'idea' | 'cluster' | 'mutation') {
    entityKind = kind;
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
    const current = ideas.find((item) => item.id === idea.id);
    if (!current) return;
    try {
      const clusterIds =
        current.cluster === idea.cluster
          ? idea.clusterIds
          : clusters
              .filter((cluster) => cluster.name === idea.cluster)
              .map((cluster) => cluster.id);
      const changes = { ...idea, clusterIds };
      if (
        current.status === 'ready' &&
        current.editorialApproval === 'approved' &&
        idea.editorialApproval !== 'approved'
      ) {
        changes.status = 'selected';
        changes.phase = 'approval';
      }
      const next = reviseIdea(current, changes, 'Updated idea details');
      ideas = ideas.map((item) => (item.id === next.id ? next : item));
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to update idea.');
    }
  }
  function saveIdea(id: string) {
    const item = ideas.find((idea) => idea.id === id);
    if (item) updateIdea({ ...item, saved: !item.saved });
  }
  function saveSource(id: string) {
    savedSourceIds = savedSourceIds.includes(id)
      ? savedSourceIds.filter((value) => value !== id)
      : [...savedSourceIds, id];
  }
  function attachSource(id: string) {
    if (selectedIdea.sourceRefs.includes(id)) {
      notify('This reference is already linked.');
      return;
    }
    updateIdea({ ...selectedIdea, sourceRefs: [...selectedIdea.sourceRefs, id] });
    notify('Illustrative reference linked to the selected idea.');
  }
  function makeIdea(fields: Partial<Idea> & { title: string }): Idea {
    const cluster = clusters.find((item) => item.name === fields.cluster) ?? clusters[0];
    return {
      workspaceId: 'medical-media',
      projectId: 'ct-interpretation-ep2',
      revision: 1,
      sourceRefs: [],
      clusterIds: cluster ? [cluster.id] : [],
      constraints: ['Verify evidence, image rights and privacy before publication.'],
      editorialApproval: 'pending',
      history: [{ revision: 1, summary: 'Local idea created', at: new Date().toISOString() }],
      id: crypto.randomUUID(),
      description: '',
      status: 'candidate',
      phase: 'inspiration',
      cluster: cluster?.name ?? '',
      priority: 'Medium',
      tags: ['New idea'],
      image: 0,
      impact: 0,
      saved: false,
      audience: 'Junior doctors and medical students',
      hook: 'Define one clear editorial question.',
      outcome: 'Define the learning objective.',
      duration: '5–10 min',
      shots: 4,
      notes: '',
      ...fields,
    };
  }
  function submitIdea(fields: Partial<Idea> & { title: string }) {
    if (!editingIdea && fields.status === 'ready') {
      notify('Create the idea first, then approve its premise in the inspector.');
      return;
    }
    if (editingIdea) {
      const previous = ideas.find((item) => item.id === editingIdea?.id)?.revision;
      updateIdea({ ...editingIdea, ...fields });
      if (ideas.find((item) => item.id === editingIdea?.id)?.revision === previous) return;
      notify('Idea updated locally.');
    } else {
      const idea = makeIdea(fields);
      ideas = [...ideas, idea];
      selectedId = idea.id;
      notify('Idea created locally.');
    }
    dialogOpen = false;
  }
  function addSource(source: Source) {
    const existing = ideas.find((idea) => idea.sourceId === source.id);
    if (existing) {
      selectIdea(existing);
      notify('This reference already has a linked signal.');
      return;
    }
    ideas = [
      ...ideas,
      makeIdea({
        title: source.title,
        description: `Inspired by the illustrative ${source.publisher} record. Verify the source before using its claims.`,
        sourceId: source.id,
        sourceRefs: [source.id],
        image: source.image,
        status: 'signal',
        tags: source.tags,
      }),
    ];
    notify('Reference added to Signals.');
  }
  function useRecommendation(rec: Recommendation) {
    if (usedRecommendations.includes(rec.id)) return;
    ideas = [
      ...ideas,
      makeIdea({
        title: rec.title,
        description: `Demo editorial hypothesis: ${rec.reason}`,
        image: rec.image,
        tags: rec.tags,
        cluster: rec.cluster,
      }),
    ];
    usedRecommendations = [...usedRecommendations, rec.id];
    notify('Demo recommendation added to Candidate ideas.');
  }
  function moveIdea(id: string, status: IdeaStatus) {
    const idea = ideas.find((item) => item.id === id);
    if (idea) {
      updateIdea({ ...idea, status });
      if (ideas.find((item) => item.id === id)?.status === status)
        notify(`Moved to ${boardColumns.find((column) => column.id === status)?.label}.`);
    }
  }
  function focusCluster(cluster: string) {
    clusterFilter = cluster;
    void goto('?view=board', { noScroll: true, keepFocus: true });
  }
  function renameCluster(id: string, name: string) {
    if (
      !name.trim() ||
      clusters.some(
        (cluster) => cluster.id !== id && cluster.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      notify('Choose a unique cluster name.');
      return;
    }
    const previousName = clusters.find((cluster) => cluster.id === id)?.name;
    clusterRecords = clusterRecords.map((cluster) =>
      cluster.id === id ? { ...cluster, name, revision: cluster.revision + 1 } : cluster,
    );
    ideas = ideas.map((idea) =>
      idea.cluster === previousName ? reviseIdea(idea, { cluster: name }, 'Renamed cluster') : idea,
    );
    if (clusterFilter === previousName) clusterFilter = name;
    notify('Cluster renamed locally.');
  }
  function moveClusterIdea(ideaId: string, clusterName: string) {
    const idea = ideas.find((item) => item.id === ideaId);
    if (idea)
      updateIdea({
        ...idea,
        cluster: clusterName,
        clusterIds: clusters
          .filter((cluster) => cluster.name === clusterName)
          .map((cluster) => cluster.id),
      });
  }
  function addClusterMember(ideaId: string, clusterId: string) {
    const idea = ideas.find((item) => item.id === ideaId);
    if (idea && !idea.clusterIds.includes(clusterId)) {
      updateIdea({ ...idea, clusterIds: [...idea.clusterIds, clusterId] });
      notify('Idea added to this cluster. Existing associations preserved.');
    }
  }
  function mergeClusters(sourceId: string, targetId: string) {
    const source = clusters.find((item) => item.id === sourceId),
      target = clusters.find((item) => item.id === targetId);
    if (!source || !target || sourceId === targetId) return;
    ideas = ideas.map((idea) =>
      idea.clusterIds.includes(sourceId)
        ? reviseIdea(
            idea,
            {
              cluster: target.name,
              clusterIds: [
                ...new Set([...idea.clusterIds.filter((id) => id !== sourceId), targetId]),
              ],
            },
            'Applied local cluster merge',
          )
        : idea,
    );
    clusterRecords = clusterRecords
      .filter((item) => item.id !== sourceId)
      .map((item) => (item.id === targetId ? { ...item, revision: item.revision + 1 } : item));
    selectedClusterId = targetId;
    if (clusterFilter === source.name) clusterFilter = target.name;
    notify('Reviewed demo merge applied locally.');
  }
  function splitCluster(id: string, memberIds: string[], name: string) {
    const source = clusters.find((cluster) => cluster.id === id);
    if (
      !source ||
      !memberIds.length ||
      memberIds.length >= source.memberIdeaIds.length ||
      clusters.some((cluster) => cluster.name.toLowerCase() === name.toLowerCase())
    )
      return;
    const newId = crypto.randomUUID();
    clusterRecords = [
      ...clusterRecords.map((cluster) =>
        cluster.id === id ? { ...cluster, revision: cluster.revision + 1 } : cluster,
      ),
      {
        ...source,
        id: newId,
        name,
        revision: 1,
        status: 'draft',
        memberIdeaIds: memberIds,
        rationale: 'Editor-selected focused group from a reviewed local split proposal.',
      },
    ];
    ideas = ideas.map((idea) =>
      memberIds.includes(idea.id)
        ? reviseIdea(
            idea,
            {
              cluster: name,
              clusterIds: [...idea.clusterIds.filter((value) => value !== id), newId],
            },
            'Applied local cluster split',
          )
        : idea,
    );
    selectedClusterId = newId;
    notify('Reviewed demo split applied locally.');
  }
  function openBrief(
    kind: 'research' | 'series' = 'research',
    items: Idea[] = ideas.filter((item) => item.cluster === selectedIdea.cluster),
  ) {
    briefKind = kind;
    briefIdeas = items;
    briefOpen = true;
  }
  function runSkill(skillId: string, idea: Idea = selectedIdea) {
    selectedId = idea.id;
    if (skillId === 'research-brief') {
      openBrief('research');
      return;
    }
    if (runs.some((run) => run.targetId === idea.id && run.status === 'running')) {
      notify('A demo is already running for this idea.');
      return;
    }
    try {
      const result = simulateSkill(skillId, idea);
      runs = [...runs, { ...result.run, status: 'running', progress: 20 }];
      agentOpen = true;
      panelMode = 'agent';
      runTimers.set(
        result.run.id,
        setTimeout(() => {
          runs = runs.map((run) =>
            run.id === result.run.id && run.status === 'running' ? result.run : run,
          );
          if (runs.some((run) => run.id === result.run.id && run.status === 'completed'))
            proposals = [...proposals, result.proposal];
          runTimers.delete(result.run.id);
        }, 1200),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Demo unavailable.';
      runs = [
        ...runs,
        {
          id: crypto.randomUUID(),
          skillId,
          version: 'frontend-demo-v1',
          targetId: idea.id,
          inputRevision: idea.revision,
          status: 'failed',
          progress: 0,
          errors: [message],
          warnings: ['Simulation only. No Skill Runtime was invoked.'],
          simulated: true,
        },
      ];
      agentOpen = true;
      panelMode = 'agent';
      notify(message);
    }
  }
  function cancelRun(id: string) {
    clearTimeout(runTimers.get(id));
    runTimers.delete(id);
    runs = runs.map((run) =>
      run.id === id && run.status === 'running' ? { ...run, status: 'cancelled' } : run,
    );
  }
  function reviewProposal(id: string, status: 'accepted' | 'rejected') {
    const proposal = proposals.find((item) => item.id === id);
    if (!proposal || proposal.reviewStatus !== 'pending') return;
    try {
      if (status === 'accepted') ideas = acceptSkillProposal(ideas, proposal);
      proposals = proposals.map((item) =>
        item.id === id ? { ...item, reviewStatus: status } : item,
      );
      notify(`Demo proposal ${status}.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to apply proposal.');
    }
  }
  function generateMutations(dimensions: MutationDimension[], count: number) {
    mutations = [...mutations, ...simulateMutations(selectedIdea, dimensions, count)];
    notify('Simulated variation proposals created. Review before saving.');
  }
  function saveMutation(mutation: IdeaMutation) {
    const seed = ideas.find((idea) => idea.id === mutation.originalIdeaId);
    if (!seed) return;
    try {
      const idea = mutationToIdea(seed, mutation, crypto.randomUUID());
      ideas = [...ideas, idea];
      mutations = mutations.map((item) =>
        item.id === mutation.id
          ? { ...item, approvalStatus: 'accepted', savedIdeaId: idea.id }
          : item,
      );
      notify('New derived idea saved to Candidate ideas. Original preserved.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to save variation.');
    }
  }
  function combineMutations(items: IdeaMutation[]) {
    if (
      items.length < 2 ||
      items.some(
        (item) =>
          item.originalIdeaId !== selectedIdea.id || item.inputRevision !== selectedIdea.revision,
      )
    )
      return;
    mutations = [
      ...mutations,
      {
        ...items[0],
        id: crypto.randomUUID(),
        title: `Combined direction: ${selectedIdea.title}`,
        proposedChange: items.map((item) => item.proposedChange).join('\n\n'),
        approvalStatus: 'pending',
        savedIdeaId: undefined,
      },
    ];
    notify('Combined demo proposal created for review.');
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
  function exportIdeas() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            project: 'CT Interpretation Ep. 2',
            illustrative: true,
            ideas,
            clusters,
            mutations,
            runs,
            proposals,
            taskChecks,
            savedSourceIds,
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
    link.download = 'vas-ideas-lab.json';
    link.click();
    URL.revokeObjectURL(url);
    notify('Workspace exported as JSON.');
  }
</script>

<svelte:head
  ><title>Ideas Lab · CT Interpretation Ep. 2 · VAS</title><meta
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
<div class="ideas-page">
  <IdeasHeader
    {view}
    {ideas}
    clusterCount={clusters.filter((cluster) => cluster.memberIdeaIds.length).length}
    runCount={runs.length}
    onexport={exportIdeas}
  />
  <p class="workspace-disclosure">
    <span class="demo-badge">LOCAL DEMO</span>Illustrative ideas and reference records. Skill
    operations are simulated; no AI service is connected.
  </p>
  <div
    class="workspace-layout v3-layout"
    class:inbox-hidden={!inboxOpen || view !== 'board'}
    class:agent-hidden={!agentOpen}
  >
    {#if inboxOpen && view === 'board'}<IdeaInbox
        idea={selectedIdea}
        onattach={attachSource}
        revealed={true}
        addedIds={addedSourceIds}
        savedIds={savedSourceIds}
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
          {#if view === 'board'}<button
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
              bind:value={search}
            />{#if search}<button aria-label="Clear idea search" onclick={() => (search = '')}
                ><Icon name="x" size={12} /></button
              >{/if}</label
          ><span class="idea-total">{filteredIdeas.length} ideas</span>
          <div class="flex items-center gap-2">
            <button
              class="button filter-button"
              class:filter-active={priority !== 'All priorities' || clusterFilter}
              aria-expanded={filtersOpen}
              onclick={() => (filtersOpen = !filtersOpen)}
              ><Icon name="filter" size={13} />Filter</button
            ><select class="compact-select sort-select" aria-label="Sort ideas" bind:value={sort}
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
              bind:value={priority}
              ><option>All priorities</option><option>High</option><option>Medium</option><option
                >Low</option
              ></select
            ><select
              class="compact-select"
              aria-label="Filter ideas by cluster"
              bind:value={clusterFilter}
              ><option value="">All clusters</option>{#each clusters as cluster (cluster.id)}<option
                  value={cluster.name}>{cluster.name}</option
                >{/each}</select
            ><button
              class="text-button"
              onclick={() => {
                priority = 'All priorities';
                clusterFilter = '';
                search = '';
              }}>Reset</button
            >
          </div>{/if}
        {#if clusterFilter}<div class="active-filter">
            <Icon name="network" size={13} />{clusterFilter}<button
              aria-label="Clear cluster filter"
              onclick={() => (clusterFilter = '')}><Icon name="x" size={12} /></button
            >
          </div>{/if}
      {/if}
      {#if view === 'board'}<IdeasBoard
          ideas={filteredIdeas}
          {selectedId}
          onselect={selectIdea}
          onsave={saveIdea}
          onadd={newIdea}
          onmove={moveIdea}
        />
      {:else if view === 'timeline'}<IdeasTimeline
          ideas={filteredIdeas}
          {selectedId}
          {taskChecks}
          onselect={selectIdea}
          ontaskchange={(id, checked) => (taskChecks = { ...taskChecks, [id]: checked })}
          onoperation={runSkill}
        />
      {:else if view === 'clusters'}<IdeasClusters
          ideas={filteredIdeas}
          allIdeas={ideas}
          {clusters}
          {selectedClusterId}
          onclusterselect={(id) => {
            selectedClusterId = id;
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
            clusterRecords = clusterRecords.map((cluster) =>
              cluster.id === id
                ? { ...cluster, description, revision: cluster.revision + 1 }
                : cluster,
            );
            notify('Cluster description updated locally.');
          }}
          onseries={(cluster) => {
            const members = ideas.filter((idea) => cluster.memberIdeaIds.includes(idea.id));
            if (members[0]) selectedId = members[0].id;
            openBrief('series', members);
          }}
        />
      {:else if view === 'mutation'}<IdeaMutationCanvas
          seed={selectedIdea}
          {ideas}
          {mutations}
          onseed={(idea) => {
            selectedId = idea.id;
            entityKind = 'idea';
          }}
          oninspect={(mutation) => {
            selectedMutationId = mutation.id;
            showInspector('mutation');
          }}
          ongenerate={generateMutations}
          onsave={saveMutation}
          onreject={(id) =>
            (mutations = mutations.map((item) =>
              item.id === id ? { ...item, approvalStatus: 'rejected' } : item,
            ))}
          onrefine={(id, proposedChange) => {
            mutations = mutations.map((item) =>
              item.id === id && item.approvalStatus === 'pending'
                ? { ...item, proposedChange }
                : item,
            );
            notify('Proposal refined locally.');
          }}
          oncombine={combineMutations}
          onseries={mutationSeries}
        />
      {:else}<IdeaVault
          ideas={filteredIdeas}
          idea={selectedIdea}
          {search}
          {savedSourceIds}
          {selectedId}
          onselect={selectIdea}
          onsave={saveIdea}
          onsourceadd={addSource}
          onsourcesave={saveSource}
          onattach={attachSource}
        />{/if}
      <div class="workspace-footer">
        <span class="status-dot"></span><span
          >{storageAvailable
            ? 'Workspace saved locally'
            : 'Browser storage unavailable — export to keep changes'}</span
        ><span class="footer-context">Selected idea · revision {selectedIdea.revision}</span>
      </div>
    </section>
    {#if agentOpen}<IdeaAgentPanel
        idea={selectedIdea}
        cluster={view === 'clusters' && entityKind === 'cluster'
          ? clusters.find((item) => item.id === selectedClusterId)
          : undefined}
        mutation={view === 'mutation' && entityKind === 'mutation'
          ? mutations.find((item) => item.id === selectedMutationId)
          : undefined}
        {ideas}
        bind:mode={panelMode}
        {usedRecommendations}
        {runs}
        {proposals}
        onrun={runSkill}
        oncancel={cancelRun}
        onreview={reviewProposal}
        onclose={closeStudio}
        onmutation={() => {
          void goto('?view=mutation', { noScroll: true });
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
              selectedClusterId = cluster.id;
              void goto('?view=clusters', { noScroll: true });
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
    onsave={submitIdea}
    onclose={() => (dialogOpen = false)}
  />{/if}
{#if briefOpen}<IdeaBriefDialog
    idea={selectedIdea}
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
  }
  .workspace-view-label {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: #c7dcdf;
  }
  .workspace-view-label :global(svg) {
    color: var(--teal);
  }
  .workspace-tools {
    display: flex;
    gap: 6px;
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
