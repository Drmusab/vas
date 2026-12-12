<script lang="ts">
  import { tick } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import type { SeriesStore } from '$lib/series/series.state.svelte';
  import type {
    ArcBeat,
    ArcBeatType,
    EpisodeLinkType,
    NarrativeThread,
    SeriesEntityKind,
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
    severity = $state('all');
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
    }
  });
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
      const id = store.proposeEdit(
        'setup',
        setupId,
        { ...fields, status: payoffBeatId ? 'resolved' : 'open', reviewStatus: 'approved' },
        'Review setup/payoff change',
        setupRationale.trim() || 'Editor-proposed narrative relationship',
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
    ><span
      ><strong
        >{store.setups.filter(
          (item) => item.status === 'resolved' && item.reviewStatus === 'approved',
        ).length}</strong
      > reviewed payoffs</span
    ><span
      ><strong
        >{store.setups.filter((item) => !item.payoffBeatId || item.status === 'open')
          .length}</strong
      > unresolved setups</span
    ><span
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
      <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard users need to scroll the wide narrative matrix.) -->
      <div
        class="arc-matrix-scroll"
        role="region"
        tabindex="0"
        aria-label="Scrollable season arc matrix"
      >
        <div
          class="arc-matrix"
          style:grid-template-columns={`215px repeat(${Math.max(store.episodes.length, 1)}, minmax(170px,1fr))`}
          style:min-width={`${215 + Math.max(store.episodes.length, 1) * 180}px`}
        >
          <div class="matrix-corner">
            Narrative thread<small>{filteredThreads.length} matching threads</small>
          </div>
          {#each store.episodes as episode (episode.id)}<button
              class="matrix-episode"
              class:selected={store.selectedEpisodeId === episode.id}
              class:related={relatedEpisodeIds.has(episode.id)}
              onclick={() => store.selectEpisode(episode.id)}
              ><span>EP{String(episode.order).padStart(2, '0')}</span><strong
                >{episode.title}</strong
              ><small>{episode.status}</small></button
            >{:else}<div class="matrix-no-episodes">
              Add an episode in Series Builder to plan its narrative beats.
            </div>{/each}
          {#each filteredThreads as item (item.id)}{@const threadBeats = store.arcBeats.filter(
              (candidate) => candidate.threadId === item.id,
            )}<button
              class="matrix-thread"
              class:selected={thread?.id === item.id}
              style:--thread-color={item.color}
              onclick={() => chooseThread(item)}
              ><span>{item.category}</span><strong>{item.title}</strong><small
                >{new Set(threadBeats.map((candidate) => candidate.episodeId)).size}/{store.episodes
                  .length} episode columns touched · {item.status}</small
              ></button
            >{#each store.episodes as episode (episode.id)}<div
                class="matrix-beat-cell"
                class:episode-selected={store.selectedEpisodeId === episode.id}
                class:related={relatedEpisodeIds.has(episode.id)}
              >
                {#each threadBeats.filter((candidate) => candidate.episodeId === episode.id) as itemBeat (itemBeat.id)}<button
                    class="arc-beat"
                    class:selected={beat?.id === itemBeat.id}
                    class:setup-beat={itemBeat.type === 'setup'}
                    class:payoff-beat={['payoff', 'resolution'].includes(itemBeat.type)}
                    aria-pressed={beat?.id === itemBeat.id}
                    onclick={() => chooseBeat(itemBeat)}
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
        Highlighted episode columns share a filtered relationship with the selected episode. Column
        coverage is a count of distinct episodes containing this thread, not a narrative-quality
        score.
      </p>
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
                ><span class="tag">{item.type}</span><strong>{item.title}</strong><small
                  >{episodeLabel(item.episodeId)}</small
                ></button
              >{:else}<p class="ss-muted">No beats in this thread.</p>{/each}
          </div>{:else}<p class="ss-empty">Select a thread in the matrix.</p>{/if}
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
            <button class="button" onclick={() => store.previewImpact('beat', beat.id)}
              >Preview beat impact</button
            ><button
              class="text-button"
              onclick={() => {
                store.selectEpisode(beat.episodeId);
                store.navigate('episodes');
              }}>Inspect episode plan<Icon name="right" size={12} /></button
            >
          </div>{:else}<p class="ss-empty">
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
          {#each store.setups as link (link.id)}<article class="setup-record">
              <header>
                <span class="tag">{link.status}</span><span
                  class="ss-status"
                  class:warning={link.reviewStatus === 'pending'}>{link.reviewStatus}</span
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
                {#if link.payoffBeatId}<button
                    class="text-button"
                    onclick={() => {
                      const item = store.arcBeats.find(
                        (candidate) => candidate.id === link.payoffBeatId,
                      );
                      if (item) {
                        chooseBeat(item);
                        view = 'Season Matrix';
                      }
                    }}>{beatLabel(link.payoffBeatId)}</button
                  >{:else}<span class="unresolved-payoff">Unresolved · no payoff beat assigned</span
                  >{/if}
              </p>
              <small
                >Thread: {store.threads.find((item) => item.id === link.threadId)?.title} · {link.id}</small
              >{#if link.nonlinearReviewed}<p class="nonlinear-note">
                  Reviewed nonlinear exception: {link.reviewRationale}
                </p>{/if}
              <div class="ss-actions">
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
            <p>{issue.explanation}</p>
            <p class="suggested-action">
              <strong>Suggested review:</strong>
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
  .arc-matrix-scroll {
    overflow-x: auto;
    border: 1px solid var(--border);
    border-radius: 6px;
    margin-top: 16px;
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
    background: #132b32;
    padding: 15px;
    color: #abc5ce;
    font-size: 12px;
    display: grid;
    align-content: center;
    gap: 8px;
  }
  .matrix-corner small {
    font-size: 9px;
    color: var(--muted);
  }
  .matrix-episode {
    padding: 13px 12px;
    background: #10232c;
    color: #b9d0d9;
    text-align: left;
    display: grid;
    gap: 9px;
    border-top: 2px solid transparent;
  }
  .matrix-episode > span {
    font-size: 10px;
    color: #82b9ad;
  }
  .matrix-episode strong {
    font-size: 12px;
    line-height: 1.7;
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
    display: grid;
    gap: 9px;
    align-content: start;
    text-align: left;
    background: #122630;
    padding: 15px 12px;
    border-left: 3px solid var(--thread-color);
    color: #b7cdd6;
  }
  .matrix-thread.selected {
    background: #1c3c3b;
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
