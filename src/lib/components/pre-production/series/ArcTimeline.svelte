<script lang="ts">
  import { tick } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import type { SeriesStore } from '$lib/series/series.state.svelte';
  import { classifySetupLink } from '$lib/series/validators';
  import type {
    ArcBeat,
    ArcBeatType,
    EpisodeLinkType,
    NarrativeThread,
    SeriesEntityKind,
    SetupLinkClassification,
    SetupPayoffLink,
  } from '$lib/series/models';
  let { store }: { store: SeriesStore } = $props();
  const beatTypes: ArcBeatType[] = [
    'setup',
    'development',
    'turning-point',
    'callback',
    'payoff',
    'resolution',
    'open-question',
    'supporting',
  ];
  const threadCategories = [
    'core-concept',
    'evidence-progression',
    'human-story',
    'conflict-risk',
    'technical-workflow',
    'financial-analysis',
    'audience-promise',
    'research-validation',
    'thematic-development',
    'emotional-progression',
  ];
  const localViews = ['Season Matrix', 'Relationships', 'Continuity', 'Change Impact'];
  let threadBase = 0,
    beatBase = 0,
    setupBase = 0;
  const linkTypes: EpisodeLinkType[] = [
    'prerequisite',
    'reference',
    'follow-up',
    'shared-concept',
    'editorial-recommendation',
  ];
  let view = $state('Season Matrix'),
    search = $state(''),
    category = $state('all'),
    statusFilter = $state('all'),
    dependencyFilter = $state('all'),
    severity = $state('all'),
    matrixLayout = $state<'matrix' | 'list'>('matrix'),
    matrixZoom = $state<'standard' | 'compact'>('standard'),
    focusSelectedThread = $state(false),
    activeRow = $state(0),
    activeCol = $state(0),
    draftAnswerEpisodeByLink = $state<Record<string, string>>({});
  let newThread = $state(false),
    threadEditing = $state(false),
    threadTitle = $state(''),
    threadDescription = $state(''),
    threadCategory = $state('core-concept'),
    threadStatus = $state<NarrativeThread['status']>('draft');
  let beatFormOpen = $state(false),
    editBeatId = $state(''),
    beatThread = $state(''),
    beatEpisode = $state(''),
    beatTitle = $state(''),
    beatDescription = $state(''),
    beatType = $state<ArcBeatType>('development'),
    beatReferences = $state<string[]>([]),
    claimToLink = $state('');
  let setupId = $state(''),
    setupThread = $state(''),
    setupBeatId = $state(''),
    payoffBeatId = $state(''),
    promise = $state(''),
    nonlinear = $state(false),
    setupRationale = $state('');
  let impactKind = $state<SeriesEntityKind>('episode'),
    impactTarget = $state(''),
    context = $state('');
  let thread = $derived(store.selectedThread ?? store.threads[0]);
  let beat = $derived(store.selectedBeat);
  let filteredThreads = $derived(
    store.threads.filter(
      (item) =>
        `${item.title} ${item.description}`.toLowerCase().includes(search.toLowerCase()) &&
        (category === 'all' || item.category === category) &&
        (statusFilter === 'all' || item.status === statusFilter),
    ),
  );
  let visibleThreads = $derived(
    focusSelectedThread && thread
      ? filteredThreads.filter((item) => item.id === thread.id)
      : filteredThreads,
  );
  let classifiedSetups = $derived(
    store.setups.map((link) => ({
      link,
      classification: classifySetupLink(store.data, link),
    })),
  );
  let setupCounts = $derived({
    approved: classifiedSetups.filter((s) => s.classification === 'approved-resolution').length,
    linkedDraft: classifiedSetups.filter((s) => s.classification === 'linked-draft').length,
    openQuestion: classifiedSetups.filter((s) => s.classification === 'open-question').length,
    brokenReference: classifiedSetups.filter((s) => s.classification === 'broken-reference').length,
  });
  let selectedThreadSetups = $derived(
    thread ? classifiedSetups.filter((item) => item.link.threadId === thread.id) : [],
  );
  let selectedThreadIssues = $derived(
    thread ? store.issues.filter((issue) => issue.threadIds.includes(thread.id)) : [],
  );
  let selectedBeatIssues = $derived(
    beat
      ? store.issues.filter(
          (issue) =>
            issue.episodeIds.includes(beat.episodeId) ||
            issue.threadIds.includes(beat.threadId) ||
            issue.researchReferenceIds.some((id) => beat.researchReferenceIds.includes(id)),
        )
      : [],
  );
  let categories = $derived([...new Set(store.threads.map((item) => item.category))]);
  let dependencies = $derived(
    store.dependencies.filter(
      (item) => dependencyFilter === 'all' || item.type === dependencyFilter,
    ),
  );
  let relatedEpisodeIds = $derived(
    new Set(
      dependencies
        .filter(
          (item) =>
            item.fromEpisodeId === store.selectedEpisodeId ||
            item.toEpisodeId === store.selectedEpisodeId,
        )
        .flatMap((item) => [item.fromEpisodeId, item.toEpisodeId]),
    ),
  );
  let issues = $derived(
    store.issues.filter((item) => severity === 'all' || item.severity === severity),
  );
  let threadSetups = $derived(
    store.arcBeats.filter((item) => item.threadId === setupThread && item.type === 'setup'),
  );
  let threadPayoffs = $derived(
    store.arcBeats.filter(
      (item) => item.threadId === setupThread && ['payoff', 'resolution'].includes(item.type),
    ),
  );
  let beatLocked = $derived(
    Boolean(beat && store.episodes.find((item) => item.id === beat.episodeId)?.status === 'locked'),
  );
  let formEpisodeLocked = $derived(
    store.episodes.find((item) => item.id === beatEpisode)?.status === 'locked',
  );
  let relevantProposals = $derived(
    store.proposals.filter(
      (item) => item.status === 'pending' && ['thread', 'beat', 'setup'].includes(item.targetKind),
    ),
  );
  let impactTargets = $derived(
    impactKind === 'episode'
      ? store.episodes
      : impactKind === 'thread'
        ? store.threads
        : impactKind === 'beat'
          ? store.arcBeats
          : impactKind === 'canon'
            ? store.entries
            : impactKind === 'setup'
              ? store.setups
              : store.dependencies,
  );
  let contextImpacts = $derived(
    store.impacts.filter(
      (item) =>
        item.episodeIds.some((id) => store.episodes.some((episode) => episode.id === id)) ||
        item.threadIds.some((id) => store.threads.some((candidate) => candidate.id === id)) ||
        impactTargets.some((target) => target.id === item.targetId),
    ),
  );
  $effect(() => {
    const key = `${store.seriesId}:${store.seasonId}`;
    if (context !== key) {
      context = key;
      search = '';
      category = 'all';
      statusFilter = 'all';
      newThread = false;
      threadEditing = false;
      beatFormOpen = false;
      editBeatId = '';
      setupId = '';
      setupThread = '';
      setupBeatId = '';
      payoffBeatId = '';
      promise = '';
      nonlinear = false;
      setupRationale = '';
      impactTarget = '';
      claimToLink = '';
      focusSelectedThread = false;
      activeRow = 0;
      activeCol = 0;
      draftAnswerEpisodeByLink = {};
    }
  });
  function classificationLabel(kind: SetupLinkClassification): string {
    if (kind === 'approved-resolution') return 'Approved resolution';
    if (kind === 'linked-draft') return 'Linked draft (unresolved)';
    if (kind === 'broken-reference') return 'Broken reference';
    return 'Open question';
  }
  function defaultDraftAnswerEpisodeId(link: SetupPayoffLink): string {
    const existing = draftAnswerEpisodeByLink[link.id];
    if (existing && store.episodes.some((ep) => ep.id === existing && ep.status !== 'locked')) {
      return existing;
    }
    const setupBeat = store.arcBeats.find((item) => item.id === link.setupBeatId);
    const setupOrder = store.episodes.find((ep) => ep.id === setupBeat?.episodeId)?.order ?? 0;
    const nextUnlocked =
      store.episodes.find((ep) => ep.order > setupOrder && ep.status !== 'locked') ??
      store.episodes.find((ep) => ep.status !== 'locked');
    return nextUnlocked?.id ?? '';
  }
  function proposeCandidateAnswer(link: SetupPayoffLink) {
    const targetEpisodeId = defaultDraftAnswerEpisodeId(link);
    const targetEp = store.episodes.find((ep) => ep.id === targetEpisodeId);
    const linkThread = store.threads.find((t) => t.id === link.threadId);
    if (!targetEp || !linkThread) return;
    const isFailureRisk = linkThread.title.toLowerCase().includes('failure');
    const title = isFailureRisk
      ? `Draft answer: ${targetEp.title} checkpoint`
      : `Draft resolution for ${linkThread.title}`;
    const description = isFailureRisk
      ? `Candidate review-checkpoint answer in EP${String(targetEp.order).padStart(2, '0')} addressing the open failure/risk setup; remains a linked draft until both beat approval and setup/payoff review pass.`
      : `Candidate resolution beat in EP${String(targetEp.order).padStart(2, '0')} answering "${link.promise}". Requires beat approval and setup/payoff review before closing the open question.`;
    const proposalId = store.proposeDraftSetupAnswer(link.id, targetEpisodeId, title, description);
    if (proposalId) store.openProposal(proposalId);
  }
  function handleMatrixKeydown(
    event: KeyboardEvent,
    rowIndex: number,
    colIndex: number,
    rowThread: NarrativeThread,
    colEpisodeId: string,
    cellBeats: ArcBeat[],
  ) {
    const maxRow = Math.max(visibleThreads.length - 1, 0);
    const maxCol = Math.max(store.episodes.length - 1, 0);
    let nextRow = rowIndex;
    let nextCol = colIndex;
    if (event.key === 'ArrowRight') nextCol = Math.min(colIndex + 1, maxCol);
    else if (event.key === 'ArrowLeft') nextCol = Math.max(colIndex - 1, 0);
    else if (event.key === 'ArrowDown') nextRow = Math.min(rowIndex + 1, maxRow);
    else if (event.key === 'ArrowUp') nextRow = Math.max(rowIndex - 1, 0);
    else if (event.key === 'Home') nextCol = 0;
    else if (event.key === 'End') nextCol = maxCol;
    else if (event.key === 'Enter') {
      event.preventDefault();
      if (cellBeats[0]) chooseBeat(cellBeats[0]);
      else {
        const ep = store.episodes[colIndex];
        if (ep && ep.status !== 'locked') beginBeat(rowThread.id, colEpisodeId);
      }
      return;
    } else return;
    event.preventDefault();
    activeRow = nextRow;
    activeCol = nextCol;
    const nextThread = visibleThreads[nextRow];
    const nextEpisode = store.episodes[nextCol];
    if (nextThread) store.selectThread(nextThread.id);
    if (nextEpisode) store.selectEpisode(nextEpisode.id);
    void tick().then(() => {
      document.querySelector<HTMLElement>(`[data-arc-cell="${nextRow}-${nextCol}"]`)?.focus();
    });
  }
  function chooseThread(item: NarrativeThread) {
    store.selectThread(item.id);
    threadEditing = false;
  }
  function chooseBeat(item: ArcBeat) {
    store.selectBeat(item.id);
    beatFormOpen = false;
    editBeatId = '';
    claimToLink = '';
  }
  function beginThread(edit = false) {
    threadBase = edit && thread ? thread.revision : 0;
    threadEditing = edit;
    newThread = !edit;
    threadTitle = edit && thread ? thread.title : '';
    threadDescription = edit && thread ? thread.description : '';
    threadCategory = edit && thread ? thread.category : 'core-concept';
    threadStatus = edit && thread ? thread.status : 'draft';
    void tick().then(() => document.querySelector<HTMLInputElement>('.thread-form input')?.focus());
  }
  function saveThread() {
    if (threadEditing && thread?.revision !== threadBase) {
      store.notify(
        'This thread changed while the editor was open. Reopen it against the current revision.',
      );
      return;
    }
    if (!threadTitle.trim()) return;
    if (threadEditing && thread) {
      const id = store.proposeEdit(
        'thread',
        thread.id,
        {
          title: threadTitle.trim(),
          description: threadDescription.trim(),
          category: threadCategory.trim() || 'thematic-development',
          status: threadStatus,
        },
        'Review narrative thread edit',
      );
      if (id) {
        threadEditing = false;
        store.openProposal(id);
      }
    } else {
      const id = store.addThread({
        title: threadTitle.trim(),
        description: threadDescription.trim(),
        category: threadCategory.trim() || 'thematic-development',
      });
      if (id) newThread = false;
    }
  }
  function beginBeat(
    threadId = thread?.id ?? '',
    episodeId = store.selectedEpisodeId,
    existing?: ArcBeat,
  ) {
    beatBase = existing?.revision ?? 0;
    editBeatId = existing?.id ?? '';
    beatThread = existing?.threadId ?? threadId;
    beatEpisode = existing?.episodeId ?? episodeId;
    beatTitle = existing?.title ?? '';
    beatDescription = existing?.description ?? '';
    beatType = existing?.type ?? 'development';
    beatReferences = [...(existing?.researchReferenceIds ?? [])];
    beatFormOpen = true;
    void tick().then(() =>
      document.querySelector<HTMLSelectElement>('.beat-editor select')?.focus(),
    );
  }
  function saveBeat() {
    if (editBeatId && store.arcBeats.find((b) => b.id === editBeatId)?.revision !== beatBase) {
      store.notify(
        'This beat changed while the editor was open. Reopen it against the current revision.',
      );
      return;
    }
    if (!beatTitle.trim() || !beatThread || !beatEpisode || formEpisodeLocked) return;
    const fields = {
      threadId: beatThread,
      episodeId: beatEpisode,
      title: beatTitle.trim(),
      type: beatType,
      description: beatDescription.trim(),
      researchReferenceIds: beatReferences,
    };
    if (editBeatId) {
      const id = store.proposeEdit('beat', editBeatId, fields, 'Review narrative beat edit');
      if (id) {
        beatFormOpen = false;
        store.openProposal(id);
      }
    } else {
      const id = store.addArcBeat(fields);
      if (id) {
        store.selectBeat(id);
        beatFormOpen = false;
      }
    }
  }
  function beginSetup(id = '') {
    const item = store.setups.find((candidate) => candidate.id === id);
    setupBase = item?.revision ?? 0;
    setupId = id;
    setupThread = item?.threadId ?? thread?.id ?? '';
    setupBeatId = item?.setupBeatId ?? '';
    payoffBeatId = item?.payoffBeatId ?? '';
    promise = item?.promise ?? '';
    nonlinear = item?.nonlinearReviewed ?? false;
    setupRationale = item?.reviewRationale ?? '';
    view = 'Relationships';
  }
  function saveSetup() {
    if (setupId && store.setups.find((s) => s.id === setupId)?.revision !== setupBase) {
      store.notify(
        'This setup/payoff relationship changed. Reopen it against the current revision.',
      );
      return;
    }
    if (
      !setupThread ||
      !setupBeatId ||
      !promise.trim() ||
      (nonlinear && setupRationale.trim().length < 12)
    )
      return;
    const fields = {
      threadId: setupThread,
      setupBeatId,
      payoffBeatId: payoffBeatId || null,
      promise: promise.trim(),
      nonlinearReviewed: nonlinear,
      reviewRationale: setupRationale.trim(),
    };
    if (setupId) {
      const targetPayoff = store.arcBeats.find((b) => b.id === payoffBeatId);
      const canResolve = Boolean(payoffBeatId && targetPayoff?.approval === 'approved');
      const id = store.proposeEdit(
        'setup',
        setupId,
        {
          ...fields,
          status: canResolve ? 'resolved' : 'open',
          reviewStatus: canResolve ? 'approved' : 'pending',
        },
        'Review setup/payoff change',
        setupRationale.trim() ||
          (payoffBeatId && !canResolve
            ? 'Payoff beat is still draft; link remains pending until beat approval.'
            : 'Editor-proposed narrative relationship'),
      );
      if (id) store.openProposal(id);
    } else store.addSetup(fields);
  }
  function episodeLabel(id: string) {
    const item = store.episodes.find((candidate) => candidate.id === id);
    return item ? `EP${String(item.order).padStart(2, '0')} · ${item.title}` : id;
  }
  function beatLabel(id: string | null) {
    const item = store.arcBeats.find((candidate) => candidate.id === id);
    return item ? `${episodeLabel(item.episodeId)} · ${item.title}` : 'No payoff recorded';
  }
  function targetLabel(item: { id: string }) {
    if ('title' in item) return String(item.title);
    if ('promise' in item) return String(item.promise);
    if ('description' in item) return String(item.description);
    return item.id;
  }
</script>

<section class="arc-timeline" aria-label="Arc Timeline">
  <header class="ss-heading">
    <div>
      <span class="eyebrow">NARRATIVE ARC INTELLIGENCE</span>
      <h2>Follow the promise across the season.</h2>
      <p class="ss-muted">
        Episodes are columns. Narrative threads are rows. Beats and relationships retain stable
        identities.
      </p>
    </div>
    <div class="ss-actions">
      <button class="button" onclick={() => store.checkContinuity()}
        ><Icon name="shield" size={14} />Run continuity checks</button
      ><button class="button primary" onclick={() => beginThread()}
        ><Icon name="plus" size={14} />Add thread</button
      >
    </div>
  </header>
  <div class="arc-health" aria-label="Derived arc indicators">
    <span><strong>{store.threads.length}</strong> threads</span><span
      ><strong>{store.arcBeats.length}</strong> narrative beats</span
    ><span><strong>{setupCounts.approved}</strong> approved resolutions</span><span
      ><strong>{setupCounts.linkedDraft}</strong> linked drafts</span
    ><span><strong>{setupCounts.openQuestion}</strong> open questions</span
    >{#if setupCounts.brokenReference > 0}<span class="broken-count"
        ><strong>{setupCounts.brokenReference}</strong> broken references</span
      >{/if}<span
      ><strong>{store.issues.filter((item) => item.severity === 'blocking').length}</strong> blocking
      continuity issues</span
    ><span
      ><strong
        >{store.arcBeats.filter((item) => item.researchReferenceIds.length > 0).length}</strong
      > evidence-linked beats</span
    >
  </div>
  <div class="ss-tabs arc-context-tabs" aria-label="Arc contextual views">
    {#each localViews as item (item)}<button
        class:active={view === item}
        aria-pressed={view === item}
        onclick={() => (view = item)}>{item}</button
      >{/each}
  </div>
  {#if newThread || threadEditing}<form
      class="panel ss-panel ss-form thread-form"
      onsubmit={(event) => {
        event.preventDefault();
        saveThread();
      }}
    >
      <header class="ss-heading">
        <h3>{threadEditing ? 'Propose thread changes' : 'Add a draft narrative thread'}</h3>
        <button
          type="button"
          class="icon-button"
          aria-label="Close thread editor"
          onclick={() => {
            newThread = false;
            threadEditing = false;
          }}><Icon name="x" size={14} /></button
        >
      </header>
      <div class="ss-grid">
        <label class="ss-field">Thread title<input required bind:value={threadTitle} /></label
        ><label class="ss-field"
          >Configurable category<input
            list="arc-thread-categories"
            bind:value={threadCategory}
          /><datalist id="arc-thread-categories"
            >{#each threadCategories as option (option)}<option value={option}
              ></option>{/each}</datalist
          ></label
        >
      </div>
      <label class="ss-field"
        >Editorial purpose<textarea rows="3" bind:value={threadDescription}></textarea></label
      >{#if threadEditing}<label class="ss-field"
          >Thread state<select bind:value={threadStatus}
            ><option value="draft">Draft</option><option value="active">Active</option><option
              value="resolved">Resolved</option
            ></select
          ></label
        >{/if}<button class="button primary" disabled={!threadTitle.trim()}
        >{threadEditing ? 'Preview thread proposal' : 'Create draft thread'}</button
      >
    </form>{/if}
  {#if view === 'Season Matrix'}
    <section class="panel ss-panel arc-matrix-panel">
      <header class="ss-heading">
        <div>
          <h3>Season arc matrix</h3>
          <p class="ss-muted">
            Select a beat to inspect it. Empty cells can contain new draft beats; locked episodes
            require an explicit unlock in Episode Planner.
          </p>
        </div>
        <div class="matrix-filters">
          <label class="search-field"
            ><Icon name="search" size={13} /><input
              aria-label="Search narrative threads"
              placeholder="Filter threads…"
              bind:value={search}
            /></label
          ><select aria-label="Filter thread category" bind:value={category}
            ><option value="all">All categories</option>{#each categories as item (item)}<option
                >{item}</option
              >{/each}</select
          ><select aria-label="Filter thread state" bind:value={statusFilter}
            ><option value="all">All thread states</option><option value="draft">Draft</option
            ><option value="active">Active</option><option value="resolved">Resolved</option
            ></select
          >
        </div>
      </header>
      <div class="matrix-toolbar" aria-label="Arc timeline display and focus controls">
        <div class="matrix-view-toggle" role="group" aria-label="Matrix layout mode">
          <button
            type="button"
            class:active={matrixLayout === 'matrix'}
            aria-pressed={matrixLayout === 'matrix'}
            onclick={() => (matrixLayout = 'matrix')}>Matrix grid</button
          ><button
            type="button"
            class:active={matrixLayout === 'list'}
            aria-pressed={matrixLayout === 'list'}
            onclick={() => (matrixLayout = 'list')}>Textual list</button
          >
        </div>
        {#if matrixLayout === 'matrix'}
          <div class="matrix-view-toggle" role="group" aria-label="Matrix zoom">
            <button
              type="button"
              class:active={matrixZoom === 'standard'}
              aria-pressed={matrixZoom === 'standard'}
              onclick={() => (matrixZoom = 'standard')}>Standard</button
            ><button
              type="button"
              class:active={matrixZoom === 'compact'}
              aria-pressed={matrixZoom === 'compact'}
              onclick={() => (matrixZoom = 'compact')}>Compact</button
            >
          </div>
        {/if}
        <label class="focus-thread-toggle">
          <input type="checkbox" bind:checked={focusSelectedThread} disabled={!thread} />Focus
          selected thread
        </label>
        <div class="matrix-active-focus" aria-live="polite">
          <span>Active:</span>
          <strong>{thread ? thread.title : 'No thread'}</strong>
          <span>·</span>
          <span
            >{store.selectedEpisodeId ? episodeLabel(store.selectedEpisodeId) : 'No episode'}</span
          >
          {#if beat}<span>· Beat: <em>{beat.title}</em></span>{/if}
        </div>
      </div>
      {#if matrixLayout === 'matrix'}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard users need to scroll the wide narrative matrix.) -->
        <div
          class="arc-matrix-scroll"
          class:compact-zoom={matrixZoom === 'compact'}
          role="region"
          tabindex="0"
          aria-label="Scrollable season arc matrix"
        >
          <div
            class="arc-matrix"
            role="grid"
            aria-label="Narrative threads by episode"
            style:grid-template-columns={matrixZoom === 'compact'
              ? `185px repeat(${Math.max(store.episodes.length, 1)}, minmax(136px,1fr))`
              : `215px repeat(${Math.max(store.episodes.length, 1)}, minmax(170px,1fr))`}
            style:min-width={`${(matrixZoom === 'compact' ? 185 : 215) + Math.max(store.episodes.length, 1) * (matrixZoom === 'compact' ? 142 : 180)}px`}
          >
            <div class="matrix-corner" role="columnheader">
              Narrative thread<small>{visibleThreads.length} shown of {store.threads.length}</small>
            </div>
            {#each store.episodes as episode, colIndex (episode.id)}<button
                class="matrix-episode"
                class:selected={store.selectedEpisodeId === episode.id}
                class:related={relatedEpisodeIds.has(episode.id)}
                class:locked-ep={episode.status === 'locked'}
                onclick={() => {
                  activeCol = colIndex;
                  store.selectEpisode(episode.id);
                }}
                ><span>EP{String(episode.order).padStart(2, '0')}</span><strong
                  >{episode.title}</strong
                ><small>{episode.status === 'locked' ? 'Protected · locked' : episode.status}</small
                ></button
              >{:else}<div class="matrix-no-episodes">
                Add an episode in Series Builder to plan its narrative beats.
              </div>{/each}
            {#each visibleThreads as item, rowIndex (item.id)}{@const threadBeats =
                store.arcBeats.filter(
                  (candidate) => candidate.threadId === item.id,
                )}{@const threadLinks = classifiedSetups.filter(
                (s) => s.link.threadId === item.id,
              )}<button
                class="matrix-thread"
                class:selected={thread?.id === item.id}
                style:--thread-color={item.color}
                onclick={() => {
                  activeRow = rowIndex;
                  chooseThread(item);
                }}
                ><span>{item.category}</span><strong>{item.title}</strong><small
                  >{new Set(threadBeats.map((candidate) => candidate.episodeId)).size}/{store
                    .episodes.length} episodes · {item.status}</small
                >{#if threadLinks.some((s) => s.classification === 'open-question')}<span
                    class="thread-setup-pill open">Open question</span
                  >{:else if threadLinks.some((s) => s.classification === 'linked-draft')}<span
                    class="thread-setup-pill draft">Linked draft</span
                  >{:else if threadLinks.some((s) => s.classification === 'broken-reference')}<span
                    class="thread-setup-pill broken">Broken ref</span
                  >{/if}</button
              >{#each store.episodes as episode, colIndex (episode.id)}{@const cellBeats =
                  threadBeats.filter((candidate) => candidate.episodeId === episode.id)}
                <div
                  class="matrix-beat-cell"
                  class:episode-selected={store.selectedEpisodeId === episode.id}
                  class:related={relatedEpisodeIds.has(episode.id)}
                  class:active-cell={activeRow === rowIndex && activeCol === colIndex}
                  role="gridcell"
                  tabindex={activeRow === rowIndex && activeCol === colIndex ? 0 : -1}
                  data-arc-cell={`${rowIndex}-${colIndex}`}
                  aria-label={`${item.title}, ${episodeLabel(episode.id)}, ${cellBeats.length} beats`}
                  onfocus={() => {
                    activeRow = rowIndex;
                    activeCol = colIndex;
                  }}
                  onkeydown={(event) =>
                    handleMatrixKeydown(event, rowIndex, colIndex, item, episode.id, cellBeats)}
                >
                  {#each cellBeats as itemBeat (itemBeat.id)}<button
                      class="arc-beat"
                      class:selected={beat?.id === itemBeat.id}
                      class:setup-beat={itemBeat.type === 'setup'}
                      class:payoff-beat={['payoff', 'resolution'].includes(itemBeat.type)}
                      aria-pressed={beat?.id === itemBeat.id}
                      onclick={() => {
                        activeRow = rowIndex;
                        activeCol = colIndex;
                        chooseBeat(itemBeat);
                      }}
                      ><span>{itemBeat.type}</span><strong>{itemBeat.title}</strong><small
                        >{itemBeat.researchReferenceIds.length} research links · {itemBeat.approval}</small
                      ></button
                    >{:else}<span class="empty-beat-label">No narrative beat</span>{/each}<button
                    class="add-cell-beat"
                    disabled={episode.status === 'locked'}
                    aria-label={`Add beat to ${item.title} in ${episode.title}`}
                    title={episode.status === 'locked'
                      ? 'Unlock the episode before adding content'
                      : 'Add a draft beat'}
                    onclick={() => beginBeat(item.id, episode.id)}
                    ><Icon name="plus" size={12} />{episode.status === 'locked'
                      ? 'Episode locked'
                      : 'Add beat'}</button
                  >
                </div>{:else}<div class="matrix-no-episodes">
                  No episode columns.
                </div>{/each}{:else}<div class="ss-empty matrix-empty">
                No threads match these filters.
              </div>{/each}
          </div>
        </div>
        <p class="ss-muted matrix-help">
          Use arrow keys, Home/End, and Enter inside the matrix to navigate cells. Episode headers
          and thread labels remain pinned while scrolling. Highlighted columns share a filtered
          relationship with the selected episode.
        </p>
      {:else}
        <div class="arc-textual-list" aria-label="Textual alternative to season arc matrix">
          {#each visibleThreads as item (item.id)}{@const threadBeats = store.arcBeats
              .filter((candidate) => candidate.threadId === item.id)
              .sort(
                (a, b) =>
                  (store.episodes.find((ep) => ep.id === a.episodeId)?.order ?? 0) -
                  (store.episodes.find((ep) => ep.id === b.episodeId)?.order ?? 0),
              )}{@const threadLinks = classifiedSetups.filter((s) => s.link.threadId === item.id)}
            <article class="textual-thread-card" style:--thread-color={item.color}>
              <header>
                <div>
                  <span class="tag">{item.category} · {item.status}</span>
                  <h4>{item.title}</h4>
                  <p class="ss-muted">{item.description}</p>
                </div>
                <div class="ss-actions">
                  <button type="button" class="button" onclick={() => chooseThread(item)}
                    >Inspect thread</button
                  ><button type="button" class="button" onclick={() => beginBeat(item.id)}
                    >Add draft beat</button
                  >
                </div>
              </header>
              {#if threadLinks.length}
                <div class="textual-setups">
                  {#each threadLinks as entry (entry.link.id)}
                    <div class="textual-setup-row">
                      <span class={`setup-state-badge ${entry.classification}`}
                        >{classificationLabel(entry.classification)}</span
                      >
                      <span>{entry.link.promise}</span>
                      <small
                        >Setup: {beatLabel(entry.link.setupBeatId)} → Payoff: {beatLabel(
                          entry.link.payoffBeatId,
                        )}</small
                      >
                      {#if entry.classification === 'open-question'}
                        <button
                          type="button"
                          class="button"
                          disabled={!defaultDraftAnswerEpisodeId(entry.link)}
                          onclick={() => proposeCandidateAnswer(entry.link)}
                          >Propose draft answer in {episodeLabel(
                            defaultDraftAnswerEpisodeId(entry.link),
                          )}</button
                        >
                      {/if}
                    </div>
                  {/each}
                </div>
              {/if}
              <ul class="textual-beats">
                {#each threadBeats as itemBeat (itemBeat.id)}
                  <li>
                    <button
                      type="button"
                      class:selected={beat?.id === itemBeat.id}
                      onclick={() => chooseBeat(itemBeat)}
                    >
                      <span class="tag">{itemBeat.type}</span>
                      <strong>{episodeLabel(itemBeat.episodeId)}</strong>
                      <span>{itemBeat.title}</span>
                      <small
                        >{itemBeat.approval} · {itemBeat.researchReferenceIds.length} refs</small
                      >
                    </button>
                  </li>
                {:else}
                  <li class="ss-muted">No beats recorded for this thread yet.</li>
                {/each}
              </ul>
            </article>
          {:else}
            <p class="ss-empty">No threads match these filters.</p>
          {/each}
        </div>
      {/if}
    </section>
    <div class="ss-grid arc-inspector-grid">
      <section class="panel ss-panel">
        <header class="ss-heading">
          <h3>Thread inspector</h3>
          {#if thread}<button class="button" onclick={() => beginThread(true)}>Propose edit</button
            >{/if}
        </header>
        {#if thread}<span class="tag">{thread.category} · {thread.status}</span>
          <h4 class="selected-thread-title">{thread.title}</h4>
          <p class="thread-description">{thread.description}</p>
          <code class="identity-code">{thread.id} · r{thread.revision}</code>
          <div class="ss-actions">
            <button class="button" onclick={() => beginBeat(thread.id)}>Add draft beat</button
            ><button class="button" onclick={() => beginSetup()}>Map setup / payoff</button><button
              class="button"
              onclick={() => store.previewImpact('thread', thread.id)}
              >Preview change cascade</button
            >
          </div>
          <div class="thread-beat-list">
            {#each store.arcBeats.filter((item) => item.threadId === thread.id) as item (item.id)}<button
                onclick={() => chooseBeat(item)}
                ><span class="tag">{item.type} · {item.approval}</span><strong>{item.title}</strong
                ><small>{episodeLabel(item.episodeId)}</small></button
              >{:else}<p class="ss-muted">No beats in this thread.</p>{/each}
          </div>
          {#if selectedThreadSetups.length}
            <div class="thread-setup-section">
              <h5>Questions &amp; payoffs in this thread</h5>
              {#each selectedThreadSetups as entry (entry.link.id)}
                <article class="inspector-setup-card">
                  <div class="inspector-setup-head">
                    <span class={`setup-state-badge ${entry.classification}`}
                      >{classificationLabel(entry.classification)}</span
                    >
                    <small>{entry.link.reviewStatus}</small>
                  </div>
                  <p>{entry.link.promise}</p>
                  <small
                    >Setup: {beatLabel(entry.link.setupBeatId)} · Payoff: {beatLabel(
                      entry.link.payoffBeatId,
                    )}</small
                  >
                  {#if entry.classification === 'open-question'}
                    <div class="draft-answer-controls">
                      <label class="ss-field">
                        Candidate payoff episode
                        <select
                          aria-label={`Candidate episode for ${entry.link.promise}`}
                          value={defaultDraftAnswerEpisodeId(entry.link)}
                          onchange={(event) =>
                            (draftAnswerEpisodeByLink = {
                              ...draftAnswerEpisodeByLink,
                              [entry.link.id]: event.currentTarget.value,
                            })}
                        >
                          {#each store.episodes.filter((ep) => ep.status !== 'locked') as ep (ep.id)}
                            <option value={ep.id}>{episodeLabel(ep.id)}</option>
                          {/each}
                        </select>
                      </label>
                      <button
                        type="button"
                        class="button primary"
                        disabled={!defaultDraftAnswerEpisodeId(entry.link)}
                        onclick={() => proposeCandidateAnswer(entry.link)}
                        >Propose draft answer (stays unresolved)</button
                      >
                    </div>
                  {:else if entry.classification === 'linked-draft'}
                    <p class="ss-muted">
                      Candidate payoff beat is linked as a draft. Approve both the beat and the
                      setup/payoff review to promote it to an approved resolution.
                    </p>
                  {/if}
                </article>
              {/each}
            </div>
          {/if}
          {#if selectedThreadIssues.length}
            <div class="inspector-issues">
              <h5>Active chronology &amp; thread warnings</h5>
              {#each selectedThreadIssues as issue (issue.id)}
                <article class="ss-warning-card" class:blocking={issue.severity === 'blocking'}>
                  <strong>{issue.title}</strong>
                  <p>{issue.explanation}</p>
                  {#if issue.whyItMatters}<p>
                      <strong>Why it matters:</strong>
                      {issue.whyItMatters}
                    </p>{/if}
                  {#if issue.evidenceLocation}<p>
                      <strong>Evidence:</strong>
                      {issue.evidenceLocation}
                    </p>{/if}
                  <p><strong>Next step:</strong> {issue.suggestedAction}</p>
                </article>
              {/each}
            </div>
          {/if}{:else}<p class="ss-empty">Select a thread in the matrix.</p>{/if}
      </section>
      <section class="panel ss-panel">
        <header class="ss-heading">
          <h3>Beat inspector</h3>
          {#if beat}<button
              class="button"
              disabled={beatLocked}
              onclick={() => beginBeat(beat.threadId, beat.episodeId, beat)}>Propose edit</button
            >{/if}
        </header>
        {#if beat}<span class="tag">{beat.type} · {beat.approval}</span>
          <h4 class="selected-thread-title">{beat.title}</h4>
          <p class="thread-description">{beat.description}</p>
          <p class="ss-muted">
            {episodeLabel(beat.episodeId)} · {store.threads.find(
              (item) => item.id === beat.threadId,
            )?.title}
          </p>
          <code class="identity-code">{beat.id} · r{beat.revision}</code>{#if beatLocked}<p
              class="ss-flag"
            >
              This beat belongs to a locked episode. Unlock the episode explicitly before proposing
              content changes.
            </p>{/if}
          <div class="ss-actions">
            {#each beat.researchReferenceIds as id (id)}<button
                class="button"
                onclick={() => store.inspectReference(id)}
                ><Icon name="flask" size={12} />{id}</button
              >{:else}<span class="ss-muted">No evidence reference linked.</span>{/each}
          </div>
          <form
            class="ss-form beat-claim-link"
            onsubmit={(event) => {
              event.preventDefault();
              if (claimToLink) {
                store.linkClaimToBeat(beat.id, claimToLink);
              }
            }}
          >
            <label class="ss-field"
              >Link a Research Lab claim · read-only reference<select
                aria-label="Research claim to link to beat"
                bind:value={claimToLink}
                disabled={beatLocked}
                ><option value="">Choose a canonical research claim</option
                >{#each store.research.claims as claim (claim.id)}<option value={claim.id}
                    >{claim.text} · {claim.status}</option
                  >{/each}</select
              ></label
            ><button class="button" disabled={!claimToLink || beatLocked}
              >Preview claim reference proposal</button
            >
          </form>
          <div class="ss-actions">
            {#if beat.approval !== 'approved' && !beatLocked}
              <button
                class="button primary"
                onclick={() => {
                  const id = store.proposeEdit(
                    'beat',
                    beat.id,
                    { approval: 'approved' },
                    `Approve narrative beat ${beat.title}`,
                    'Reviewed beat readiness; separate setup/payoff link review still governs thread resolution.',
                  );
                  if (id) store.openProposal(id);
                }}>Propose beat approval</button
              >
            {/if}
            <button class="button" onclick={() => store.previewImpact('beat', beat.id)}
              >Preview beat impact</button
            ><button
              class="text-button"
              onclick={() => {
                store.selectEpisode(beat.episodeId);
                store.navigate('episodes');
              }}>Inspect episode plan<Icon name="right" size={12} /></button
            >
          </div>
          {#if selectedBeatIssues.length}
            <div class="inspector-issues">
              <h5>Related continuity &amp; source warnings</h5>
              {#each selectedBeatIssues.slice(0, 3) as issue (issue.id)}
                <article class="ss-warning-card" class:blocking={issue.severity === 'blocking'}>
                  <strong>{issue.title}</strong>
                  <p>{issue.explanation}</p>
                  {#if issue.whyItMatters}<p>
                      <strong>Why it matters:</strong>
                      {issue.whyItMatters}
                    </p>{/if}
                  {#if issue.evidenceLocation}<p>
                      <strong>Evidence:</strong>
                      {issue.evidenceLocation}
                    </p>{/if}
                  <p><strong>Next step:</strong> {issue.suggestedAction}</p>
                </article>
              {/each}
            </div>
          {/if}{:else}<p class="ss-empty">
            Select a beat in the matrix, or add a draft beat to an unlocked episode.
          </p>{/if}
      </section>
    </div>
  {:else if view === 'Relationships'}<div class="ss-grid relationships-layout">
      <section class="panel ss-panel">
        <header class="ss-heading">
          <div>
            <h3>Explicit setup / payoff relationships</h3>
            <p class="ss-muted">
              Links connect actual beats in one narrative thread. Reviewed nonlinear exceptions
              retain their rationale.
            </p>
          </div>
          <button class="button" onclick={() => beginSetup()}>New relationship</button>
        </header>
        <div class="ss-list">
          {#each classifiedSetups as { link, classification } (link.id)}<article
              class="setup-record"
              class:setup-draft={classification === 'linked-draft'}
              class:setup-broken={classification === 'broken-reference'}
            >
              <header>
                <span class={`setup-state-badge ${classification}`}
                  >{classificationLabel(classification)}</span
                ><span class="ss-status" class:warning={link.reviewStatus === 'pending'}
                  >link {link.reviewStatus}</span
                >
              </header>
              <h4>{link.promise}</h4>
              <p>
                <strong>Setup:</strong>
                <button
                  class="text-button"
                  onclick={() => {
                    const item = store.arcBeats.find(
                      (candidate) => candidate.id === link.setupBeatId,
                    );
                    if (item) {
                      chooseBeat(item);
                      view = 'Season Matrix';
                    }
                  }}>{beatLabel(link.setupBeatId)}</button
                >
              </p>
              <p>
                <strong>Payoff:</strong>
                {#if link.payoffBeatId}{@const payoffBeat = store.arcBeats.find(
                    (candidate) => candidate.id === link.payoffBeatId,
                  )}<button
                    class="text-button"
                    onclick={() => {
                      if (payoffBeat) {
                        chooseBeat(payoffBeat);
                        view = 'Season Matrix';
                      }
                    }}>{beatLabel(link.payoffBeatId)}</button
                  >{#if payoffBeat && payoffBeat.approval !== 'approved'}<span class="tag"
                      >beat {payoffBeat.approval}</span
                    >{/if}{:else}<span class="unresolved-payoff"
                    >Unresolved · no payoff beat assigned</span
                  >{/if}
              </p>
              <small
                >Thread: {store.threads.find((item) => item.id === link.threadId)?.title} ·
                <span class="ss-id">{link.id}</span></small
              >{#if classification === 'linked-draft'}<p class="draft-resolution-note">
                  Candidate payoff linked as a draft. Thread remains unresolved until both the
                  payoff beat is approved and this relationship review is approved.
                </p>{/if}{#if link.nonlinearReviewed}<p class="nonlinear-note">
                  Reviewed nonlinear exception: {link.reviewRationale}
                </p>{/if}
              <div class="ss-actions">
                {#if classification === 'open-question'}
                  <button
                    class="button primary"
                    disabled={!defaultDraftAnswerEpisodeId(link)}
                    onclick={() => proposeCandidateAnswer(link)}
                    >Propose draft answer in {episodeLabel(
                      defaultDraftAnswerEpisodeId(link),
                    )}</button
                  >
                {/if}
                <button class="button" onclick={() => beginSetup(link.id)}
                  >Propose relationship edit</button
                ><button class="button" onclick={() => store.previewImpact('setup', link.id)}
                  >Preview impact</button
                >
              </div>
            </article>{:else}<p class="ss-empty">No setup / payoff relationships yet.</p>{/each}
        </div>
      </section>
      <section class="panel ss-panel">
        <h3>{setupId ? 'Propose setup / payoff change' : 'Map a setup to a payoff'}</h3>
        <form
          class="ss-form"
          onsubmit={(event) => {
            event.preventDefault();
            saveSetup();
          }}
        >
          <label class="ss-field"
            >Narrative thread<select
              aria-label="Setup relationship thread"
              bind:value={setupThread}
              onchange={() => {
                setupBeatId = '';
                payoffBeatId = '';
              }}
              ><option value="">Choose a thread</option
              >{#each store.threads as item (item.id)}<option value={item.id}>{item.title}</option
                >{/each}</select
            ></label
          ><label class="ss-field"
            >Setup beat<select aria-label="Setup beat" bind:value={setupBeatId}
              ><option value="">Choose an actual setup beat</option
              >{#each threadSetups as item (item.id)}<option value={item.id}
                  >{beatLabel(item.id)}</option
                >{/each}</select
            ></label
          ><label class="ss-field"
            >Payoff or resolution beat<select aria-label="Payoff beat" bind:value={payoffBeatId}
              ><option value="">Leave unresolved</option
              >{#each threadPayoffs as item (item.id)}<option value={item.id}
                  >{beatLabel(item.id)}</option
                >{/each}</select
            ></label
          ><label class="ss-field"
            >Narrative promise<textarea rows="3" required bind:value={promise}></textarea></label
          ><label class="nonlinear-checkbox"
            ><input type="checkbox" bind:checked={nonlinear} />Explicitly reviewed nonlinear
            presentation</label
          ><label class="ss-field"
            >Review rationale<textarea
              rows="3"
              bind:value={setupRationale}
              minlength={nonlinear ? 12 : undefined}
              placeholder="Explain any intentional payoff-before-setup exception."
              required={nonlinear}></textarea></label
          ><button
            class="button primary"
            disabled={!setupThread ||
              !setupBeatId ||
              !promise.trim() ||
              (nonlinear && setupRationale.trim().length < 12)}
            >Preview setup / payoff review</button
          >
          <p class="ss-muted">
            The relationship remains pending until reviewed. An unresolved setup is preserved as an
            open editorial issue.
          </p>
        </form>
      </section>
    </div>
  {:else if view === 'Continuity'}<section class="panel ss-panel">
      <header class="ss-heading">
        <div>
          <h3>Explainable continuity checks</h3>
          <p class="ss-muted">
            Deterministic rules distinguish blocking issues from editorial recommendations. No model
            or skill executes.
          </p>
        </div>
        <div class="ss-actions">
          <select aria-label="Filter continuity issue severity" bind:value={severity}
            ><option value="all">All severities</option><option value="blocking">Blocking</option
            ><option value="warning">Warnings</option><option value="recommendation"
              >Recommendations</option
            ><option value="info">Information</option></select
          ><button class="button primary" onclick={() => store.checkContinuity()}
            >Run checks and record review</button
          >
        </div>
      </header>
      <div class="continuity-list">
        {#each issues as issue (issue.id)}<article
            class="continuity-issue"
            class:blocking={issue.severity === 'blocking'}
          >
            <header>
              <span class="ss-status" class:blocked={issue.severity === 'blocking'}
                >{issue.severity}</span
              ><code>{issue.code}</code>
            </header>
            <h4>{issue.title}</h4>
            <p><strong>What changed / observed:</strong> {issue.explanation}</p>
            {#if issue.whyItMatters}<p>
                <strong>Why it matters:</strong>
                {issue.whyItMatters}
              </p>{/if}
            {#if issue.evidenceLocation}<p>
                <strong>Where evidence lives:</strong>
                {issue.evidenceLocation}
              </p>{/if}
            {#if issue.matchedExcerpt}<p class="matched-excerpt">
                <strong>Matched passage ({issue.matchedField ?? 'text'}):</strong>
                "{issue.matchedExcerpt}"
              </p>{/if}
            <p class="suggested-action">
              <strong>Next review step:</strong>
              {issue.suggestedAction}
            </p>
            <div class="ss-actions">
              {#each issue.episodeIds as id (id)}<button
                  class="button"
                  onclick={() => {
                    store.selectEpisode(id);
                    store.navigate('episodes');
                  }}>{episodeLabel(id)}</button
                >{/each}{#each issue.threadIds as id (id)}<button
                  class="button"
                  onclick={() => {
                    store.selectThread(id);
                    view = 'Season Matrix';
                  }}>{store.threads.find((item) => item.id === id)?.title ?? id}</button
                >{/each}{#each issue.canonEntryIds as id (id)}<button
                  class="text-button"
                  onclick={() => {
                    store.selectCanon(id);
                    store.navigate('bible');
                  }}
                  >Inspect canon {store.entries.find((item) => item.id === id)?.title ?? id}</button
                >{/each}{#each issue.researchReferenceIds as id (id)}<button
                  class="text-button"
                  onclick={() => store.inspectReference(id)}>Inspect research {id}</button
                >{/each}
            </div>
          </article>{:else}<div class="ss-empty">
            <Icon name="checks" size={24} /><strong>No issues match this filter.</strong>
            <p>
              Absence of a deterministic warning is not proof of narrative quality or evidence
              verification.
            </p>
          </div>{/each}
      </div>
    </section>
  {:else}<section class="panel ss-panel">
      <header class="ss-heading">
        <div>
          <h3>Change cascade previews</h3>
          <p class="ss-muted">
            Inspect direct episode effects and indirect thread, canon, research, and locked-content
            consequences.
          </p>
        </div>
      </header>
      <form
        class="impact-preview-form"
        onsubmit={(event) => {
          event.preventDefault();
          if (impactTarget) store.previewImpact(impactKind, impactTarget);
        }}
      >
        <label class="ss-field"
          >Changed entity type<select
            aria-label="Impact entity type"
            bind:value={impactKind}
            onchange={() => (impactTarget = '')}
            ><option value="episode">Episode</option><option value="thread">Narrative thread</option
            ><option value="beat">Narrative beat</option><option value="canon">Canon entry</option
            ><option value="setup">Setup / payoff relationship</option><option value="dependency"
              >Episode dependency</option
            ></select
          ></label
        ><label class="ss-field"
          >Changed entity<select aria-label="Impact entity" bind:value={impactTarget}
            ><option value="">Choose a canonical entity</option
            >{#each impactTargets as item (item.id)}<option value={item.id}
                >{targetLabel(item)}</option
              >{/each}</select
          ></label
        ><button class="button primary" disabled={!impactTarget}>Preview change impact</button>
      </form>
      <div class="impact-records">
        {#each [...contextImpacts].reverse() as impact (impact.id)}<article>
            <header>
              <span class="tag">{impact.targetKind}</span><span class="ss-status"
                >{impact.approvalState}</span
              >
            </header>
            <h4>{impact.targetId}</h4>
            <dl>
              <dt>Direct episodes</dt>
              <dd>{impact.episodeIds.length}</dd>
              <dt>Related threads</dt>
              <dd>{impact.threadIds.length}</dd>
              <dt>Canon entries</dt>
              <dd>{impact.canonEntryIds.length}</dd>
              <dt>Research references</dt>
              <dd>{impact.researchReferenceIds.length}</dd>
              <dt>Locked episodes</dt>
              <dd>{impact.lockedEpisodeIds.length}</dd>
            </dl>
            <ul>
              {#each impact.actions as action, index (index)}<li>{action}</li>{/each}
            </ul>
            <button class="button" onclick={() => (store.selectedImpactId = impact.id)}
              >Inspect cascade details</button
            >
          </article>{:else}<p class="ss-empty">
            Choose a series entity to prepare a local change-impact preview.
          </p>{/each}
      </div>
    </section>{/if}
  {#if beatFormOpen}<section class="panel ss-panel beat-editor" aria-label="Narrative beat editor">
      <form
        class="ss-form"
        onsubmit={(event) => {
          event.preventDefault();
          saveBeat();
        }}
      >
        <header class="ss-heading">
          <h3>{editBeatId ? 'Propose beat changes' : 'Create a draft narrative beat'}</h3>
          <button
            type="button"
            class="icon-button"
            aria-label="Close beat editor"
            onclick={() => (beatFormOpen = false)}><Icon name="x" size={15} /></button
          >
        </header>
        <div class="ss-grid">
          <label class="ss-field"
            >Thread<select bind:value={beatThread}
              ><option value="">Choose a thread</option
              >{#each store.threads as item (item.id)}<option value={item.id}>{item.title}</option
                >{/each}</select
            ></label
          ><label class="ss-field"
            >Episode<select bind:value={beatEpisode}
              ><option value="">Choose an episode</option
              >{#each store.episodes as item (item.id)}<option
                  value={item.id}
                  disabled={item.status === 'locked'}
                  >{episodeLabel(item.id)}{item.status === 'locked' ? ' · locked' : ''}</option
                >{/each}</select
            ></label
          ><label class="ss-field">Beat title<input required bind:value={beatTitle} /></label><label
            class="ss-field"
            >Beat semantics<select bind:value={beatType}
              >{#each beatTypes as type (type)}<option>{type}</option>{/each}</select
            ></label
          >
        </div>
        <label class="ss-field"
          >Editorial purpose / proposed action<textarea rows="3" bind:value={beatDescription}
          ></textarea></label
        >
        <fieldset>
          <legend>Linked research reference IDs</legend
          >{#each store.references as reference (reference.id)}<label
              ><input
                type="checkbox"
                checked={beatReferences.includes(reference.id)}
                onchange={() =>
                  (beatReferences = beatReferences.includes(reference.id)
                    ? beatReferences.filter((id) => id !== reference.id)
                    : [...beatReferences, reference.id])}
              />{reference.id}<small>{reference.sourceId} · {reference.reviewState}</small></label
            >{:else}<p class="ss-muted">
              Link research to an episode or beat using the read-only Research adapter first.
            </p>{/each}
        </fieldset>
        {#if formEpisodeLocked}<p class="ss-flag">
            The selected episode is locked. Unlock it before adding or editing its beats.
          </p>{/if}<button
          class="button primary"
          disabled={!beatTitle.trim() || !beatThread || !beatEpisode || formEpisodeLocked}
          >{editBeatId ? 'Preview beat edit proposal' : 'Create draft beat'}</button
        >
        <p class="ss-muted">
          Beat classification and source links are canonical domain metadata. Research evidence
          stays owned by Research Lab.
        </p>
      </form>
    </section>{/if}
  <section class="panel ss-panel dependency-context">
    <header class="ss-heading">
      <div>
        <h3>Contextual dependency map</h3>
        <p class="ss-muted">
          Typed links are presented separately from setup / payoff relationships.
        </p>
      </div>
      <select aria-label="Arc dependency category" bind:value={dependencyFilter}
        ><option value="all">All categories</option>{#each linkTypes as type (type)}<option
            >{type}</option
          >{/each}</select
      >
    </header>
    <div class="dependency-map-list">
      {#each dependencies as link (link.id)}<article>
          <span class="tag">{link.type}</span><button
            onclick={() => store.selectEpisode(link.fromEpisodeId)}
            >{episodeLabel(link.fromEpisodeId)}</button
          ><Icon name="arrow" size={14} /><button
            onclick={() => store.selectEpisode(link.toEpisodeId)}
            >{episodeLabel(link.toEpisodeId)}</button
          ><small>{link.status}</small>
          <p>{link.description}</p>
        </article>{:else}<p class="ss-muted">No episode relationships in this category.</p>{/each}
    </div>
  </section>
  {#if relevantProposals.length}<section class="panel ss-panel arc-pending-proposals">
      <h3>Narrative proposals awaiting review</h3>
      <div class="ss-actions">
        {#each relevantProposals as proposal (proposal.id)}<button
            class="button"
            onclick={() => store.openProposal(proposal.id)}
            >{proposal.summary}<Icon name="right" size={12} /></button
          >{/each}
      </div>
    </section>{/if}
</section>

<style>
  .arc-timeline {
    min-width: 0;
  }
  .arc-timeline h2 {
    font-size: 19px;
    font-weight: 550;
    line-height: 1.5;
    margin: 7px 0;
  }
  .arc-health {
    display: flex;
    gap: 12px 18px;
    flex-wrap: wrap;
    padding: 13px 0 17px;
    color: var(--muted);
    font-size: 10px;
  }
  .arc-health > span {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .arc-health strong {
    font-size: 15px;
    color: #a9d0cb;
    font-weight: 550;
  }
  .arc-context-tabs {
    margin-bottom: 17px;
  }
  .thread-form {
    margin-bottom: 17px;
  }
  .matrix-filters {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
    max-width: 100%;
  }
  .matrix-filters > .search-field {
    min-width: 150px;
    max-width: 240px;
  }
  .matrix-filters > select {
    max-width: 190px;
    font-size: 10px;
  }
  .broken-count strong {
    color: #e28d9a;
  }
  .matrix-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 14px;
    margin-top: 14px;
    padding: 9px 11px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: #0d1d26;
  }
  .matrix-view-toggle {
    display: inline-flex;
    border: 1px solid var(--border);
    border-radius: 5px;
    overflow: hidden;
  }
  .matrix-view-toggle > button {
    font-size: 10px;
    padding: 5px 10px;
    background: #0f222b;
    color: #8eaab6;
  }
  .matrix-view-toggle > button.active {
    background: #173a37;
    color: #b7ebe0;
  }
  .focus-thread-toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 10px;
    color: #a4c0cc;
  }
  .focus-thread-toggle input {
    accent-color: var(--teal);
  }
  .matrix-active-focus {
    margin-left: auto;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    font-size: 10px;
    color: #93b0bc;
  }
  .matrix-active-focus strong {
    color: #b9dcd4;
    font-weight: 550;
  }
  .matrix-active-focus em {
    font-style: normal;
    color: #cbe2ea;
  }
  .arc-matrix-scroll {
    overflow: auto;
    max-height: 520px;
    border: 1px solid var(--border);
    border-radius: 6px;
    margin-top: 12px;
  }
  .arc-matrix-scroll:focus-visible {
    outline: 2px solid var(--teal);
    outline-offset: 3px;
  }
  .arc-matrix {
    display: grid;
    gap: 1px;
    background: var(--border);
  }
  .matrix-corner {
    position: sticky;
    top: 0;
    left: 0;
    z-index: 4;
    background: #132b32;
    padding: 13px;
    color: #abc5ce;
    font-size: 12px;
    display: grid;
    align-content: center;
    gap: 6px;
    box-shadow: 1px 1px 0 var(--border);
  }
  .matrix-corner small {
    font-size: 9px;
    color: var(--muted);
  }
  .matrix-episode {
    position: sticky;
    top: 0;
    z-index: 3;
    padding: 11px 10px;
    background: #10232c;
    color: #b9d0d9;
    text-align: left;
    display: grid;
    gap: 6px;
    border-top: 2px solid transparent;
    box-shadow: 0 1px 0 var(--border);
  }
  .matrix-episode.locked-ep {
    border-top-color: #a995d2;
  }
  .matrix-episode > span {
    font-size: 10px;
    color: #82b9ad;
  }
  .matrix-episode strong {
    font-size: 12px;
    line-height: 1.5;
    font-weight: 500;
  }
  .matrix-episode small {
    font-size: 9px;
    color: var(--muted);
  }
  .matrix-episode.selected {
    background: #173b32;
    border-top-color: var(--teal);
  }
  .matrix-episode.related {
    box-shadow: inset 0 -2px 0 #9b8d59;
  }
  .matrix-thread {
    position: sticky;
    left: 0;
    z-index: 2;
    display: grid;
    gap: 7px;
    align-content: start;
    text-align: left;
    background: #122630;
    padding: 12px 11px;
    border-left: 3px solid var(--thread-color);
    color: #b7cdd6;
    box-shadow: 1px 0 0 var(--border);
  }
  .matrix-thread.selected {
    background: #1c3c3b;
  }
  .thread-setup-pill,
  .setup-state-badge {
    display: inline-flex;
    align-items: center;
    justify-self: start;
    font-size: 9px;
    padding: 2px 7px;
    border-radius: 4px;
    border: 1px solid #355462;
    background: #162e39;
    color: #b3ced9;
  }
  .thread-setup-pill.open,
  .setup-state-badge.open-question {
    border-color: #7c6d3f;
    background: #2b2618;
    color: #e4ce87;
  }
  .thread-setup-pill.draft,
  .setup-state-badge.linked-draft {
    border-color: #5b6a8a;
    background: #1c2538;
    color: #b7ccf2;
  }
  .setup-state-badge.approved-resolution {
    border-color: #36786b;
    background: #13312c;
    color: #8ce2ce;
  }
  .thread-setup-pill.broken,
  .setup-state-badge.broken-reference {
    border-color: #8f4c58;
    background: #331c23;
    color: #f0a7b3;
  }
  .matrix-beat-cell.active-cell {
    outline: 2px solid var(--teal);
    outline-offset: -2px;
  }
  .compact-zoom .matrix-beat-cell {
    min-height: 92px;
    padding: 6px;
  }
  .compact-zoom .arc-beat {
    padding: 7px;
    gap: 4px;
  }
  .arc-textual-list {
    display: grid;
    gap: 12px;
    margin-top: 14px;
  }
  .textual-thread-card {
    border: 1px solid var(--border);
    border-left: 3px solid var(--thread-color);
    border-radius: 6px;
    background: #0e2029;
    padding: 14px;
  }
  .textual-thread-card > header {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 12px;
    flex-wrap: wrap;
  }
  .textual-thread-card h4 {
    font-size: 14px;
    margin: 6px 0 4px;
  }
  .textual-setups {
    display: grid;
    gap: 8px;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid var(--border);
  }
  .textual-setup-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 12px;
    align-items: center;
    font-size: 11px;
    color: #b4ccd7;
  }
  .textual-setup-row small {
    font-size: 10px;
    color: var(--muted);
  }
  .textual-beats {
    list-style: none;
    padding: 0;
    margin: 10px 0 0;
    display: grid;
    gap: 6px;
  }
  .textual-beats button {
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    gap: 8px 10px;
    align-items: center;
    text-align: left;
    padding: 8px 10px;
    border: 1px solid var(--border);
    border-radius: 5px;
    background: #122833;
    color: #bdd4de;
    font-size: 11px;
  }
  .textual-beats button.selected {
    border-color: var(--teal);
    background: #173a35;
  }
  .textual-beats small {
    margin-left: auto;
    font-size: 9px;
    color: var(--muted);
  }
  .thread-setup-section,
  .inspector-issues {
    margin-top: 16px;
    padding-top: 14px;
    border-top: 1px solid var(--border);
    display: grid;
    gap: 10px;
  }
  .thread-setup-section h5,
  .inspector-issues h5 {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    color: #8cb0bd;
    margin: 0;
  }
  .inspector-setup-card {
    padding: 11px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: #0e222b;
    display: grid;
    gap: 7px;
  }
  .inspector-setup-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .inspector-setup-card p {
    font-size: 11px;
    color: #b8cfd9;
    margin: 0;
    line-height: 1.6;
  }
  .inspector-setup-card small {
    font-size: 9px;
    color: var(--muted);
  }
  .draft-answer-controls {
    display: grid;
    gap: 8px;
    margin-top: 4px;
  }
  .setup-record.setup-draft {
    border-color: #4f648a;
  }
  .setup-record.setup-broken {
    border-color: #8f4c58;
  }
  .draft-resolution-note {
    border-left: 2px solid #728cc0;
    padding-left: 9px;
    color: #b7ccf2;
    font-size: 10px;
  }
  .matched-excerpt {
    font-size: 11px;
    color: #d7c7a0;
    background: #1a242b;
    border-left: 2px solid #b59a5a;
    padding: 6px 9px;
    border-radius: 3px;
  }
  .matrix-thread > span {
    font-size: 9px;
    color: #829dac;
  }
  .matrix-thread strong {
    font-size: 13px;
    line-height: 1.6;
    font-weight: 500;
  }
  .matrix-thread small {
    font-size: 9px;
    color: #82a1af;
    line-height: 1.6;
  }
  .matrix-beat-cell {
    background: #0d1d26;
    padding: 9px;
    display: flex;
    flex-direction: column;
    gap: 7px;
    min-height: 130px;
  }
  .matrix-beat-cell.episode-selected {
    background: #112c2c;
  }
  .matrix-beat-cell.related {
    border-bottom: 2px solid #6c6b46;
  }
  .arc-beat {
    display: grid;
    gap: 7px;
    text-align: left;
    padding: 10px;
    background: #172d3b;
    border: 1px solid #334d62;
    border-radius: 5px;
    color: #b8cddd;
  }
  .arc-beat > span {
    font-size: 8px;
    letter-spacing: 0.4px;
    text-transform: uppercase;
    color: #b1a0cc;
  }
  .arc-beat strong {
    font-size: 11px;
    line-height: 1.6;
    font-weight: 500;
  }
  .arc-beat small {
    font-size: 8px;
    line-height: 1.6;
    color: #819bac;
  }
  .arc-beat.selected {
    border-color: var(--teal);
    background: #1b413b;
  }
  .arc-beat.setup-beat {
    border-left: 3px solid #b5a0cf;
  }
  .arc-beat.payoff-beat {
    border-left: 3px solid #82b69e;
  }
  .empty-beat-label {
    font-size: 9px;
    color: #496775;
    margin: 11px 0;
  }
  .add-cell-beat {
    display: flex;
    gap: 5px;
    align-items: center;
    justify-content: center;
    font-size: 9px;
    color: #75a99e;
    background: none;
    border: 1px dashed #2f4a51;
    border-radius: 4px;
    padding: 7px;
    margin-top: auto;
  }
  .add-cell-beat:disabled {
    opacity: 0.45;
  }
  .matrix-no-episodes,
  .matrix-empty {
    background: #10252d;
    padding: 22px;
    font-size: 11px;
    color: var(--muted);
  }
  .matrix-empty {
    grid-column: 1/-1;
  }
  .matrix-help {
    margin-top: 12px;
    font-size: 10px;
  }
  .arc-inspector-grid {
    margin-top: 17px;
    align-items: start;
  }
  .selected-thread-title {
    font-size: 16px;
    font-weight: 550;
    line-height: 1.6;
    margin: 13px 0 10px;
  }
  .thread-description {
    font-size: 12px;
    color: #a0bfcb;
    line-height: 1.8;
    white-space: pre-wrap;
  }
  .identity-code {
    display: block;
    font-size: 9px;
    color: #6e939e;
    margin: 10px 0 16px;
    overflow-wrap: anywhere;
  }
  .arc-inspector-grid .ss-actions {
    margin-top: 15px;
  }
  .arc-inspector-grid .button {
    font-size: 10px;
    white-space: normal;
  }
  .thread-beat-list {
    display: grid;
    gap: 8px;
    margin-top: 17px;
  }
  .thread-beat-list > button {
    display: grid;
    gap: 7px;
    padding: 11px;
    text-align: left;
    background: #0e242d;
    border: 1px solid var(--border);
    border-radius: 5px;
  }
  .thread-beat-list .tag {
    justify-self: start;
  }
  .thread-beat-list strong {
    font-size: 11px;
    color: #b7ced8;
    line-height: 1.6;
    font-weight: 500;
  }
  .thread-beat-list small {
    font-size: 9px;
    color: var(--muted);
    line-height: 1.6;
  }
  .beat-claim-link {
    margin-top: 17px;
    border-top: 1px solid var(--border);
    padding-top: 16px;
  }
  .relationships-layout {
    align-items: start;
  }
  .setup-record {
    padding: 15px;
    border: 1px solid var(--border);
    background: #102630;
    border-radius: 6px;
    margin-top: 13px;
  }
  .setup-record > header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .setup-record h4 {
    font-size: 13px;
    line-height: 1.7;
    margin: 12px 0;
  }
  .setup-record p {
    font-size: 11px;
    line-height: 1.8;
    color: #a2c0cb;
    margin: 8px 0;
  }
  .setup-record p > strong {
    font-size: 10px;
    color: #85a7b0;
    font-weight: 500;
  }
  .setup-record .text-button {
    font-size: 11px;
    white-space: normal;
    text-align: left;
    line-height: 1.8;
  }
  .setup-record > small {
    font-size: 9px;
    line-height: 1.7;
    color: var(--muted);
    display: block;
    overflow-wrap: anywhere;
  }
  .setup-record .ss-actions {
    margin-top: 13px;
  }
  .setup-record .button {
    font-size: 10px;
    white-space: normal;
  }
  .unresolved-payoff {
    color: #c9b477;
  }
  .setup-record .nonlinear-note {
    border-left: 2px solid #a2986a;
    padding-left: 9px;
    color: #bfbc95;
    font-size: 10px;
  }
  .nonlinear-checkbox {
    display: flex;
    align-items: start;
    gap: 8px;
    font-size: 11px;
    color: #b9c9b1;
    line-height: 1.7;
  }
  .nonlinear-checkbox > input {
    accent-color: var(--teal);
    margin-top: 3px;
  }
  .continuity-list {
    display: grid;
    gap: 12px;
    margin-top: 17px;
  }
  .continuity-issue {
    padding: 15px;
    border: 1px solid #3c4c48;
    border-left: 3px solid #a19a66;
    border-radius: 6px;
    background: #14292c;
  }
  .continuity-issue.blocking {
    border-left-color: #c67f8b;
    background: #2a242b;
  }
  .continuity-issue header {
    display: flex;
    gap: 9px;
    justify-content: space-between;
    align-items: center;
  }
  .continuity-issue code {
    font-size: 9px;
    color: #779ba6;
  }
  .continuity-issue h4 {
    font-size: 13px;
    font-weight: 550;
    line-height: 1.6;
    margin: 13px 0 8px;
  }
  .continuity-issue p {
    font-size: 12px;
    line-height: 1.85;
    color: #a5c1cb;
  }
  .continuity-issue .suggested-action {
    font-size: 11px;
    margin-top: 9px;
    color: #b9bb93;
  }
  .continuity-issue .ss-actions {
    margin-top: 13px;
  }
  .continuity-issue .button,
  .continuity-issue .text-button {
    font-size: 10px;
    white-space: normal;
  }
  .impact-preview-form {
    display: grid;
    grid-template-columns: 180px minmax(0, 1fr) auto;
    gap: 12px;
    align-items: end;
    margin: 19px 0;
  }
  .impact-records {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 13px;
  }
  .impact-records > article {
    border: 1px solid var(--border);
    background: #102630;
    padding: 15px;
    border-radius: 7px;
    min-width: 0;
  }
  .impact-records header {
    display: flex;
    align-items: center;
    gap: 10px;
    justify-content: space-between;
  }
  .impact-records h4 {
    font-size: 12px;
    line-height: 1.8;
    overflow-wrap: anywhere;
    margin: 12px 0;
  }
  .impact-records dl {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 8px;
    font-size: 11px;
    line-height: 1.6;
    margin: 14px 0;
  }
  .impact-records dt {
    color: var(--muted);
  }
  .impact-records dd {
    margin: 0;
    color: #9ac8bd;
  }
  .impact-records ul {
    list-style: disc;
    padding-left: 17px;
    color: #8eacb9;
    font-size: 11px;
    line-height: 1.8;
    margin-bottom: 15px;
  }
  .impact-records .button {
    font-size: 10px;
  }
  .beat-editor {
    margin-top: 18px;
    border-color: #476c65;
  }
  .beat-editor fieldset {
    border: 1px solid var(--border);
    border-radius: 5px;
    padding: 12px;
    min-width: 0;
  }
  .beat-editor legend {
    font-size: 11px;
    color: #a0bfc6;
    padding: 0 5px;
  }
  .beat-editor fieldset > label {
    display: flex;
    align-items: start;
    gap: 7px;
    font-size: 10px;
    line-height: 1.7;
    color: #adc6d1;
    margin: 9px 0;
    flex-wrap: wrap;
  }
  .beat-editor fieldset input {
    accent-color: var(--teal);
    margin-top: 3px;
  }
  .beat-editor fieldset small {
    font-size: 9px;
    color: var(--muted);
    display: block;
    overflow-wrap: anywhere;
    width: 100%;
    padding-left: 19px;
  }
  .dependency-context {
    margin-top: 18px;
  }
  .dependency-map-list {
    display: grid;
    gap: 9px;
    margin-top: 15px;
  }
  .dependency-map-list > article {
    display: flex;
    gap: 10px;
    align-items: start;
    flex-wrap: wrap;
    padding: 12px;
    border: 1px solid var(--border);
    border-radius: 5px;
    background: #10252e;
  }
  .dependency-map-list button {
    flex: 1;
    min-width: 150px;
    font-size: 11px;
    line-height: 1.7;
    background: none;
    text-align: left;
    padding: 0;
    color: #acd0d3;
  }
  .dependency-map-list > article > :global(svg) {
    color: #76b7a9;
    flex-shrink: 0;
    margin-top: 4px;
  }
  .dependency-map-list small {
    font-size: 9px;
    color: var(--muted);
    line-height: 1.7;
  }
  .dependency-map-list p {
    width: 100%;
    font-size: 10px;
    line-height: 1.7;
    color: #829eaa;
  }
  .arc-pending-proposals {
    margin-top: 17px;
  }
  .arc-pending-proposals h3 {
    font-size: 13px;
    margin-bottom: 13px;
  }
  @media (max-width: 1200px) {
    .arc-inspector-grid,
    .relationships-layout {
      grid-template-columns: 1fr;
    }
    .impact-preview-form {
      grid-template-columns: 1fr 1fr;
    }
    .impact-preview-form > .button {
      grid-column: 1/-1;
      justify-self: start;
    }
    .impact-records {
      grid-template-columns: 1fr;
    }
    .matrix-filters {
      width: 100%;
    }
    .matrix-filters > .search-field {
      max-width: none;
      flex: 1;
    }
  }
  @media (max-width: 850px) {
    .arc-timeline h2 {
      font-size: 17px;
    }
    .arc-health {
      gap: 10px 13px;
    }
    .arc-health strong {
      font-size: 13px;
    }
    .impact-preview-form {
      grid-template-columns: 1fr;
    }
    .matrix-filters > select {
      max-width: none;
      flex: 1;
    }
    .matrix-episode strong {
      font-size: 11px;
    }
    .matrix-episode,
    .matrix-thread {
      padding: 12px 10px;
    }
    .beat-editor > .ss-form > .ss-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
