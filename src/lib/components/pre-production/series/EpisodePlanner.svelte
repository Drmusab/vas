<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { page } from '$app/state';
  import { loadWorkspaceEpisodes } from '$lib/integration/series-spaces.svelte';
  import { productionSession } from '$lib/integration/session';
  import { canEdit, episodeProject, findWorkspace } from '$lib/workspaces/catalog';
  import { portalHref } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { buildEpisodeScriptHref, resolveEpisodeProjectContext } from '$lib/series/context';
  import { primaryEpisodeAction } from '$lib/series/validators';
  import EpisodePlanOptionsPanel from './EpisodePlanOptionsPanel.svelte';
  import type { SeriesStore } from '$lib/series/series.state.svelte';
  import type {
    EpisodePlan,
    EpisodeWorkflowStatus,
    EpisodeLinkType,
    SeriesPatch,
  } from '$lib/series/models';
  let { store }: { store: SeriesStore } = $props();
  const session = productionSession();
  const registry = workspaceRegistry(session);
  const views = [
    'Episode Plan',
    'Planning Board',
    'Episode List',
    'Dependencies',
    'Evidence Coverage',
    'Release Plan',
  ];
  const workflow: EpisodeWorkflowStatus[] = [
    'idea',
    'drafting',
    'evidence-review',
    'editorial-review',
    'ready-for-script',
    'locked',
  ];
  const dependencyTypes: EpisodeLinkType[] = [
    'prerequisite',
    'reference',
    'follow-up',
    'shared-concept',
    'editorial-recommendation',
  ];
  let view = $state('Episode Plan');
  let adding = $state(false),
    newTitle = $state(''),
    handledNew = $state(false),
    editBaseRevision = 0;
  let findingId = $state('');
  $effect(() => {
    if (page.url.searchParams.has('new') && !handledNew) {
      adding = true;
      handledNew = true;
    }
  });
  let search = $state('');
  let editing = $state(false);
  let compareOptionsOpen = $state(false);
  let briefPreviewOpen = $state(false);
  let form = $state({
    title: '',
    centralQuestion: '',
    viewerPromise: '',
    objective: '',
    takeaway: '',
    viewerSuccessCriterion: '',
    narrativeFunction: '',
    audienceLevel: '',
    format: '',
    estimatedDurationMinutes: 10,
    opening: '',
    topics: '',
    examples: '',
    resolution: '',
    nextConnection: '',
    releaseDate: '',
    blockingWaiver: '',
  });
  let canonIds = $state<string[]>([]),
    referenceIds = $state<string[]>([]),
    threadIds = $state<string[]>([]),
    claimIds = $state('');
  let evidenceReview = $state<'pending' | 'approved'>('pending'),
    editorialApproval = $state<'pending' | 'approved'>('pending');
  let context = $state(''),
    unlockRationale = $state('');
  let dependencyFrom = $state(''),
    dependencyTo = $state(''),
    dependencyType = $state<EpisodeLinkType>('prerequisite'),
    dependencyDescription = $state(''),
    dependencyFilter = $state('all');
  let releaseDrafts = $state<Record<string, string>>({});
  let episode = $derived(
    store.selectedEpisode ?? (store.invalidEpisodeRequested ? undefined : store.episodes[0]),
  );
  let episodeProjectContext = $derived(
    episode ? resolveEpisodeProjectContext(store.data, episode.id) : undefined,
  );
  let episodeScriptHref = $derived(
    episodeProjectContext ? buildEpisodeScriptHref(episodeProjectContext) : undefined,
  );
  let linkedWorkspace = $derived(findWorkspace(registry.data, store.data.workspace.id));
  let linkedProject = $derived(
    episode
      ? episodeProject(registry.data, store.data.workspace.id, {
          seriesId: store.seriesId,
          episodeId: episode.id,
        })
      : undefined,
  );
  let linkedProjectHref = $derived(
    linkedProject && !linkedProject.archived && !linkedWorkspace?.archived
      ? portalHref(linkedProject)
      : undefined,
  );
  let linkedProjectEditable = $derived(
    Boolean(linkedProject && canEdit(registry.data, linkedProject)),
  );
  let linkedProjectScriptHref = $derived(
    linkedProject && !linkedProject.archived && !linkedWorkspace?.archived
      ? portalHref(linkedProject, 'script')
      : undefined,
  );
  let visible = $derived(
    store.episodes.filter((item) =>
      `${item.title} ${item.centralQuestion} ${item.viewerPromise}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    ),
  );
  let assessment = $derived(episode ? store.assessment(episode.id) : undefined);
  let staleEpisodeProposal = $derived.by(() => {
    if (!episode) return undefined;
    return store.proposals.find(
      (p) =>
        p.targetKind === 'episode' &&
        p.targetId === episode.id &&
        (p.status === 'pending' || p.status === 'approved') &&
        store.proposalFreshness(p.id)?.stale,
    );
  });
  let mainAction = $derived(
    episode && assessment
      ? primaryEpisodeAction(store.data, episode, assessment, staleEpisodeProposal?.id)
      : undefined,
  );
  let topBlockingIssue = $derived(
    assessment?.issues.find((item) => item.severity === 'blocking') ?? assessment?.issues[0],
  );
  let episodeArcBeats = $derived(
    episode ? store.arcBeats.filter((b) => b.episodeId === episode.id) : [],
  );
  let episodeCanon = $derived(store.data.canon.filter((item) => item.seriesId === store.seriesId));
  let references = $derived(
    store.data.researchReferences.filter((item) => item.seriesId === store.seriesId),
  );
  let episodeThreads = $derived(
    store.data.threads.filter((item) => item.seasonId === store.seasonId),
  );
  let dependencies = $derived(
    store.data.dependencies.filter((item) => item.seasonId === store.seasonId),
  );
  let visibleDependencies = $derived(
    dependencies.filter((item) => dependencyFilter === 'all' || item.type === dependencyFilter),
  );
  let relatedProposals = $derived(
    store.data.proposals.filter(
      (item) =>
        item.seriesId === store.seriesId &&
        item.status === 'pending' &&
        (item.targetKind === 'episode' || item.targetKind === 'dependency'),
    ),
  );
  $effect(() => {
    const next = `${store.seriesId}:${store.seasonId}:${episode?.id ?? ''}`;
    if (context !== next) {
      context = next;
      editing = false;
      compareOptionsOpen = false;
      unlockRationale = '';
      dependencyFrom = episode?.id ?? '';
      dependencyTo = '';
      dependencyDescription = '';
      releaseDrafts = {};
    }
  });
  function select(item: EpisodePlan) {
    store.selectEpisode(item.id);
  }
  function beginEdit() {
    if (!episode || episode.status === 'locked') return;
    const item = episode;
    editBaseRevision = item.revision;
    form = {
      title: item.title,
      centralQuestion: item.centralQuestion,
      viewerPromise: item.viewerPromise,
      objective: item.objective,
      takeaway: item.takeaway,
      viewerSuccessCriterion: item.viewerSuccessCriterion ?? '',
      narrativeFunction: item.narrativeFunction,
      audienceLevel: item.audienceLevel,
      format: item.format,
      estimatedDurationMinutes: item.estimatedDurationMinutes,
      opening: item.opening,
      topics: item.topics.join('\n'),
      examples: item.examples.join('\n'),
      resolution: item.resolution,
      nextConnection: item.nextConnection,
      releaseDate: item.releaseDate,
      blockingWaiver: item.blockingWaiver,
    };
    canonIds = [...item.canonEntryIds];
    referenceIds = [...item.researchReferenceIds];
    threadIds = [...item.narrativeThreadIds];
    claimIds = item.requiredClaimIds.join('\n');
    evidenceReview = item.evidenceReview;
    editorialApproval = item.editorialApproval;
    editing = true;
  }
  function proposePlan() {
    if (episode && episode.revision !== editBaseRevision) {
      store.notify(
        'This episode changed while you edited it. Reopen the editor against the current revision.',
      );
      return;
    }
    if (
      !episode ||
      !form.title.trim() ||
      !Number.isFinite(form.estimatedDurationMinutes) ||
      form.estimatedDurationMinutes <= 0
    )
      return;
    const changes: SeriesPatch = {
      ...form,
      title: form.title.trim(),
      topics: lines(form.topics),
      examples: lines(form.examples),
      requiredClaimIds: lines(claimIds),
      canonEntryIds: canonIds,
      researchReferenceIds: referenceIds,
      narrativeThreadIds: threadIds,
      evidenceReview,
      editorialApproval,
      needsReview: false,
    };
    const id = store.proposeEdit('episode', episode.id, changes, 'Review episode plan changes');
    if (id) {
      editing = false;
      store.openProposal(id);
    }
  }
  function lines(value: string) {
    return [
      ...new Set(
        value
          .split('\n')
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    ];
  }
  function toggle(items: string[], id: string) {
    return items.includes(id) ? items.filter((item) => item !== id) : [...items, id];
  }
  function nextStatus(item: EpisodePlan) {
    return workflow[workflow.indexOf(item.status) + 1];
  }
  function advance(item: EpisodePlan) {
    const next = nextStatus(item);
    if (next) store.transitionEpisode(item.id, next);
  }
  function proposeDependency() {
    if (!dependencyFrom || !dependencyTo || !dependencyDescription.trim()) return;
    store.proposeDependency(
      dependencyFrom,
      dependencyTo,
      dependencyType,
      dependencyDescription.trim(),
    );
  }
  function label(id: string) {
    const item = store.episodes.find((candidate) => candidate.id === id);
    return item ? `EP${String(item.order).padStart(2, '0')} · ${item.title}` : id;
  }
  function createLinkedProjectForEpisode(item: EpisodePlan) {
    if (!linkedWorkspace || linkedWorkspace.archived) return;
    try {
      const episodes = loadWorkspaceEpisodes(session, store.data.workspace.id) ?? [];
      const result = registry.dispatch(
        {
          type: 'createProject',
          workspaceId: store.data.workspace.id,
          title: item.title,
          brief:
            item.viewerPromise.trim() ||
            item.centralQuestion.trim() ||
            `${store.series.title} · EP${String(item.order).padStart(2, '0')}`,
          origin: {
            seriesId: store.seriesId,
            seasonId: store.seasonId,
            episodeId: item.id,
            capturedTitle: item.title,
          },
        },
        episodes,
      );
      if (result.createdProject) {
        store.notify(
          `Draft project "${item.title}" linked to EP${String(item.order).padStart(2, '0')}.`,
        );
      }
    } catch (error) {
      store.notify(error instanceof Error ? error.message : 'Unable to link project to episode.');
    }
  }
  function runPrimaryAction() {
    if (!episode || !mainAction) return;
    if (mainAction.kind === 'review-stale-proposal' && mainAction.targetId) {
      store.openProposal(mainAction.targetId);
    } else if (mainAction.kind === 'inspect-reference' && mainAction.targetId) {
      store.inspectReference(mainAction.targetId);
    } else if (mainAction.kind === 'inspect-canon' && mainAction.targetId) {
      store.selectCanon(mainAction.targetId);
      store.navigate('bible');
    } else if (mainAction.kind === 'unlock') {
      document.querySelector<HTMLInputElement>('[aria-label="Episode unlock rationale"]')?.focus();
    } else if (mainAction.kind === 'complete-fields' || mainAction.kind === 'propose-edit') {
      beginEdit();
    } else if (mainAction.kind === 'review-handoff') {
      store.prepareHandoff(episode.id);
    } else if (mainAction.kind === 'advance-workflow') {
      advance(episode);
    }
  }
</script>

<section class="episode-planner" aria-label="Episode Planner">
  <header class="ss-heading">
    <div>
      <span class="eyebrow">EPISODE ARCHITECTURE</span>
      <h2>Every episode makes a distinct promise.</h2>
      <p class="ss-muted">
        Plan structure, prerequisites, research coverage, and a reviewable production handoff.
      </p>
    </div>
    <div class="ss-actions">
      <span class="tag">{store.episodes.length} episodes · {store.season.title}</span><button
        class="button primary"
        onclick={() => (adding = true)}><Icon name="plus" size={14} />New episode</button
      >
    </div>
  </header>
  {#if adding}<form
      class="panel ss-panel ss-form"
      onsubmit={(e) => {
        e.preventDefault();
        if (newTitle.trim()) {
          store.createEpisode(newTitle);
          newTitle = '';
          adding = false;
          view = 'Episode Plan';
        }
      }}
    >
      <label
        >New episode title<input
          aria-label="New episode title"
          dir="auto"
          required
          bind:value={newTitle}
        /></label
      >
      <div class="ss-actions">
        <button class="button primary" type="submit">Create draft episode</button><button
          class="button"
          type="button"
          onclick={() => (adding = false)}>Cancel</button
        >
      </div>
    </form>{/if}
  <div class="planner-toolbar">
    <div class="ss-tabs" aria-label="Episode planning views">
      {#each views as item (item)}<button
          class:active={view === item}
          aria-pressed={view === item}
          onclick={() => (view = item)}>{item}</button
        >{/each}
    </div>
    <label class="search-field"
      ><Icon name="search" size={14} /><input
        aria-label="Search season episodes"
        placeholder="Search episodes…"
        bind:value={search}
      /></label
    >
  </div>
  {#if view === 'Episode Plan'}
    {#if episode}<details class="panel ss-panel" style="margin-bottom:14px">
        <summary>Link a canonical Research finding</summary>
        <div class="ss-form ss-section-gap">
          <label
            >Research finding<select bind:value={findingId}
              ><option value="">Choose a located finding</option
              >{#each store.research.findings as finding (finding.id)}<option value={finding.id}
                  >{finding.summary}</option
                >{/each}</select
            ></label
          ><button
            class="button"
            disabled={!findingId || episode.status === 'locked'}
            onclick={() => store.linkResearchFinding(episode.id, findingId)}
            >Preview finding link</button
          >
          <p class="ss-muted">
            New references retain captured versions and require a separate reference review.
          </p>
        </div>
      </details>{/if}
    <div class="episode-plan-layout">
      <aside class="panel episode-selector" aria-label="Season episodes">
        {#each visible as item (item.id)}{@const ready = store.assessment(item.id)}<button
            class:active={episode?.id === item.id}
            aria-pressed={episode?.id === item.id}
            onclick={() => select(item)}
            ><span>EP{String(item.order).padStart(2, '0')}<small>{item.status}</small></span><strong
              >{item.title}</strong
            ><small>{ready.scriptEligible ? 'Script eligible' : 'Review requirements remain'}</small
            ></button
          >{:else}<p class="ss-empty">No matching episodes.</p>{/each}
      </aside>
      <section class="panel ss-panel episode-plan-detail" aria-label="Selected episode plan">
        {#if episode}<header class="ss-heading">
            <div>
              <span class="eyebrow"
                >EP{String(episode.order).padStart(2, '0')} ·
                <code class="ss-id">{episode.id}</code>
                · REVISION {episode.revision}</span
              >
              <h3 dir="auto">{episode.title}</h3>
            </div>
            <div class="ss-actions">
              {#if episode.status === 'locked'}
                <span class="ss-protected">Protected · locked</span>
              {/if}
              <span
                class="ss-status"
                class:approved={episode.status === 'ready-for-script'}
                class:locked={episode.status === 'locked'}>{episode.status}</span
              >
            </div>
          </header>

          <!-- Unified Decision Header: Question + Promise + Top Blocker + State-Driven Primary Action -->
          <section class="decision-hero" aria-label="Episode decision summary">
            <div class="decision-promise-grid">
              <div>
                <span class="eyebrow">CENTRAL QUESTION</span>
                <p dir="auto">{episode.centralQuestion || 'Not yet defined'}</p>
              </div>
              <div>
                <span class="eyebrow">VIEWER PROMISE</span>
                <p dir="auto">{episode.viewerPromise || 'Not yet defined'}</p>
              </div>
            </div>

            {#if assessment && (topBlockingIssue || assessment.blockers.length)}
              <div
                class="ss-warning-card"
                class:blocking={topBlockingIssue?.severity === 'blocking' ||
                  !assessment.scriptEligible}
                class:protected={episode.status === 'locked'}
                aria-label="Most consequential blocker"
              >
                <div class="blocker-head">
                  <strong>
                    Most consequential blocker:
                    {topBlockingIssue?.title ?? assessment.blockers[0]}
                  </strong>
                  {#if assessment.blockers.length > 1}
                    <span class="tag">+{assessment.blockers.length - 1} other gate(s)</span>
                  {/if}
                </div>
                <dl class="ss-warning-grid">
                  <div>
                    <dt>What changed / blocked</dt>
                    <dd dir="auto">
                      {topBlockingIssue?.explanation ?? assessment.blockers[0]}
                    </dd>
                  </div>
                  <div>
                    <dt>Why it matters</dt>
                    <dd>
                      {topBlockingIssue?.whyItMatters ??
                        'Script handoff stays blocked until all required gates pass.'}
                    </dd>
                  </div>
                  <div>
                    <dt>Evidence / record</dt>
                    <dd>
                      {topBlockingIssue?.evidenceLocation ?? `${episode.id} · r${episode.revision}`}
                    </dd>
                  </div>
                  <div>
                    <dt>What you can do next</dt>
                    <dd>
                      {topBlockingIssue?.suggestedAction ??
                        mainAction?.reason ??
                        'Review the open criteria.'}
                    </dd>
                  </div>
                </dl>
                {#if assessment.blockers.length > 1}
                  <details>
                    <summary>Show all {assessment.blockers.length} blockers</summary>
                    <ul class="other-blockers-list">
                      {#each assessment.blockers as blocker, idx (idx)}
                        <li>{blocker}</li>
                      {/each}
                    </ul>
                  </details>
                {/if}
              </div>
            {:else if assessment?.scriptEligible}
              <div class="decision-ready-strip">
                <Icon name="checks" size={14} />
                <span>
                  All 10 planning fields, evidence reviews, canon checks, prerequisites and
                  editorial approvals passed.
                </span>
              </div>
            {/if}

            <div class="ss-actions decision-actions">
              {#if mainAction}
                <button class="button primary" onclick={runPrimaryAction}>
                  <Icon name="arrow" size={13} />{mainAction.label}
                </button>
              {/if}
              <button
                class="button"
                aria-pressed={compareOptionsOpen}
                onclick={() => (compareOptionsOpen = !compareOptionsOpen)}
              >
                <Icon name="layers" size={13} />{compareOptionsOpen
                  ? 'Hide plan options'
                  : 'Compare plan options'}
              </button>
              <button
                class="button"
                aria-pressed={briefPreviewOpen}
                onclick={() => (briefPreviewOpen = !briefPreviewOpen)}
              >
                <Icon name="file" size={13} />{briefPreviewOpen
                  ? 'Hide writer brief'
                  : 'Writer brief preview'}
              </button>
              <button class="button" disabled={episode.status === 'locked'} onclick={beginEdit}
                ><Icon name="file" size={13} />Propose plan edit</button
              >
              <button class="button" onclick={() => store.prepareHandoff(episode.id)}
                ><Icon name="send" size={13} />Preview Script handoff</button
              >
              {#if linkedProjectHref && linkedProject}
                <a class="button" href={linkedProjectHref}
                  ><Icon name="folder" size={13} />Open project</a
                >
                {#if linkedProjectScriptHref}
                  <a
                    class="button"
                    href={linkedProjectScriptHref}
                    title={linkedProjectEditable
                      ? `Open isolated Script editor for ${linkedProject.title}`
                      : `Inspect Script draft, revision history, and Export for ${linkedProject.title} in read-only mode (${linkedProject.status})`}
                    ><Icon name="file" size={13} />{linkedProjectEditable
                      ? 'Open project script'
                      : `Inspect project script (read-only · ${linkedProject.status})`}</a
                  >
                {/if}
              {:else if linkedProject}
                <a class="button" href={portalHref(undefined, 'archive')}
                  ><Icon name="folder" size={13} />Linked project archived</a
                >
              {/if}
              {#if episodeScriptHref}
                <a
                  class="button"
                  href={episodeScriptHref}
                  title={`Open shared demo Script fixture (${episodeProjectContext?.projectId ?? 'demo'})`}
                  ><Icon name="external" size={13} />Open Script</a
                >
              {:else if !linkedProject}
                {#if linkedWorkspace && !linkedWorkspace.archived}
                  <button
                    type="button"
                    class="button"
                    onclick={() => createLinkedProjectForEpisode(episode)}
                    ><Icon name="plus" size={13} />Create linked project</button
                  >
                {/if}
                <span
                  class="script-unavailable-note"
                  title="No same-workspace Script project is associated with this series"
                >
                  Open Script unavailable (no linked project in {store.data.workspace.name})
                </span>
              {/if}
              <button class="button" onclick={() => store.checkContinuity()}
                >Recompute readiness</button
              >
            </div>
          </section>

          {#if compareOptionsOpen}
            <EpisodePlanOptionsPanel
              {store}
              {episode}
              onclose={() => (compareOptionsOpen = false)}
            />
          {/if}

          {#if briefPreviewOpen}
            <section
              class="panel ss-panel writer-brief-preview"
              aria-label="Read-only writer brief preview"
            >
              <header class="ss-heading">
                <div>
                  <span class="eyebrow">READ-ONLY WRITER BRIEF · APPROVED CANONICAL STATE ONLY</span
                  >
                  <h4>
                    EP{String(episode.order).padStart(2, '0')} · {episode.title} (r{episode.revision})
                  </h4>
                </div>
                <span class="ss-status {assessment?.scriptEligible ? 'approved' : 'warning'}">
                  {assessment?.scriptEligible ? 'Eligible for handoff' : 'Blocked — preview only'}
                </span>
              </header>
              {#if assessment && !assessment.scriptEligible}
                <div class="ss-flag">
                  <strong>Unresolved items before Script handoff:</strong>
                  <ul>
                    {#each assessment.blockers as b, i (i)}
                      <li>{b}</li>
                    {/each}
                  </ul>
                </div>
              {/if}
              <div class="brief-grid">
                <div>
                  <h5>Approved question &amp; promise</h5>
                  <p dir="auto"><strong>Question:</strong> {episode.centralQuestion || '—'}</p>
                  <p dir="auto"><strong>Promise:</strong> {episode.viewerPromise || '—'}</p>
                  <p dir="auto"><strong>Objective:</strong> {episode.objective || '—'}</p>
                  <p dir="auto"><strong>Takeaway:</strong> {episode.takeaway || '—'}</p>
                  {#if episode.viewerSuccessCriterion}
                    <p dir="auto">
                      <strong>Viewer success criterion:</strong>
                      {episode.viewerSuccessCriterion}
                    </p>
                  {/if}
                </div>
                <div>
                  <h5>Traceable canon, evidence &amp; arc beats</h5>
                  <p>
                    <strong>Required claims:</strong>
                    {episode.requiredClaimIds.join(', ') || 'None'}
                  </p>
                  <p>
                    <strong>Research snapshots:</strong>
                    {#each episode.researchReferenceIds as refId (refId)}
                      {@const ref = references.find((r) => r.id === refId)}
                      {@const insp = ref ? store.researchAdapter.inspect(ref) : undefined}
                      <span class="brief-chip" class:stale={insp?.stale}>
                        <code class="ss-id">{ref?.sourceSnapshotId ?? refId}</code>
                        ({insp?.stale ? 'stale' : (ref?.reviewState ?? 'missing')})
                      </span>{' '}
                    {:else}
                      None
                    {/each}
                  </p>
                  <p>
                    <strong>Arc beats ({episodeArcBeats.length}):</strong>
                    {episodeArcBeats.map((b) => `${b.type}: ${b.title}`).join(' · ') || 'None'}
                  </p>
                </div>
              </div>
              <p class="ss-muted">
                Speculative plan options never appear in this brief until approved and applied.
                Opening Script never writes generated prose or approves a handoff.
              </p>
            </section>
          {/if}
          {#if episode.status === 'locked'}<form
              class="unlock-form"
              onsubmit={(event) => {
                event.preventDefault();
                store.unlockEpisode(episode.id, unlockRationale.trim());
                unlockRationale = '';
              }}
            >
              <strong>Locked content requires an explicit revision.</strong><label class="ss-field"
                >Reason for unlock<input
                  aria-label="Episode unlock rationale"
                  minlength="12"
                  required
                  bind:value={unlockRationale}
                /></label
              ><button class="button" disabled={unlockRationale.trim().length < 12}
                >Unlock for a new revision</button
              >
            </form>{/if}
          {#if editing}<form
              class="ss-form plan-edit-form"
              onsubmit={(event) => {
                event.preventDefault();
                proposePlan();
              }}
            >
              <p class="ss-flag">
                Changes form a proposal. The canonical episode is updated only after explicit
                review.
              </p>
              <div class="plan-fields">
                <label class="ss-field"
                  >Episode title<input required bind:value={form.title} /></label
                ><label class="ss-field">Format<input bind:value={form.format} /></label><label
                  class="ss-field"
                  >Estimated duration · minutes<input
                    type="number"
                    min="1"
                    max="240"
                    step="1"
                    bind:value={form.estimatedDurationMinutes}
                  /></label
                ><label class="ss-field"
                  >Audience knowledge level<input bind:value={form.audienceLevel} /></label
                >{#each [['centralQuestion', 'Central question'], ['viewerPromise', 'Viewer promise'], ['objective', 'Episode objective'], ['takeaway', 'Key takeaway'], ['viewerSuccessCriterion', 'Viewer success criterion'], ['narrativeFunction', 'Narrative function'], ['opening', 'Opening premise'], ['resolution', 'Intended resolution'], ['nextConnection', 'Connection to next episode']] as [field, title] (field)}<label
                    class="ss-field"
                    >{title}<textarea
                      rows="2"
                      dir="auto"
                      value={form[field as keyof typeof form]}
                      oninput={(event) => (form = { ...form, [field]: event.currentTarget.value })}
                    ></textarea></label
                  >{/each}<label class="ss-field"
                  >Main arguments / topics · one per line<textarea rows="3" bind:value={form.topics}
                  ></textarea></label
                ><label class="ss-field"
                  >Planned examples · one per line<textarea rows="3" bind:value={form.examples}
                  ></textarea></label
                ><label class="ss-field"
                  >Required Research Lab claim IDs · one per line<textarea
                    rows="3"
                    bind:value={claimIds}></textarea></label
                ><label class="ss-field"
                  >Blocking issue waiver · rationale<textarea
                    rows="3"
                    bind:value={form.blockingWaiver}></textarea></label
                ><label class="ss-field"
                  >Editorial evidence review<select bind:value={evidenceReview}
                    ><option value="pending">Pending</option><option value="approved"
                      >Reviewed editorially</option
                    ></select
                  ></label
                ><label class="ss-field"
                  >Editorial approval<select bind:value={editorialApproval}
                    ><option value="pending">Pending</option><option value="approved"
                      >Approved editorially</option
                    ></select
                  ></label
                ><label class="ss-field"
                  >Release date<input type="date" bind:value={form.releaseDate} /></label
                >
              </div>
              <div class="reference-pickers">
                <fieldset>
                  <legend>Required canon</legend>{#each episodeCanon as entry (entry.id)}<label
                      ><input
                        type="checkbox"
                        checked={canonIds.includes(entry.id)}
                        onchange={() => (canonIds = toggle(canonIds, entry.id))}
                      />{entry.title}<small>{entry.approval} · {entry.normative}</small></label
                    >{/each}
                </fieldset>
                <fieldset>
                  <legend>Research references · read-only source identities</legend
                  >{#each references as reference (reference.id)}<label
                      ><input
                        type="checkbox"
                        checked={referenceIds.includes(reference.id)}
                        onchange={() => (referenceIds = toggle(referenceIds, reference.id))}
                      />{reference.id}<small>{reference.sourceId} · {reference.reviewState}</small
                      ></label
                    >{/each}
                </fieldset>
                <fieldset>
                  <legend>Narrative threads</legend
                  >{#each episodeThreads as thread (thread.id)}<label
                      ><input
                        type="checkbox"
                        checked={threadIds.includes(thread.id)}
                        onchange={() => (threadIds = toggle(threadIds, thread.id))}
                      />{thread.title}</label
                    >{/each}
                </fieldset>
              </div>
              <div class="ss-actions">
                <button class="button primary">Preview plan proposal</button><button
                  type="button"
                  class="button"
                  onclick={() => (editing = false)}>Cancel draft</button
                >
              </div>
            </form>
          {:else}<div class="episode-editorial-fields">
              <section>
                <h4>Central question</h4>
                <p>{episode.centralQuestion || 'Not defined'}</p>
              </section>
              <section>
                <h4>Viewer promise</h4>
                <p>{episode.viewerPromise || 'Not defined'}</p>
              </section>
              <section>
                <h4>Objective, takeaway &amp; viewer success criterion</h4>
                <p dir="auto">{episode.objective || 'Not defined'}</p>
                <p dir="auto">{episode.takeaway || 'No takeaway recorded'}</p>
                {#if episode.viewerSuccessCriterion}
                  <p dir="auto">
                    <strong>Success criterion:</strong>
                    {episode.viewerSuccessCriterion}
                  </p>
                {/if}
              </section>
              <section>
                <h4>Narrative function</h4>
                <p>{episode.narrativeFunction || 'Not defined'}</p>
                <small
                  >{episode.audienceLevel} · {episode.format} · {episode.estimatedDurationMinutes} minutes</small
                >
              </section>
              <section>
                <h4>Opening premise</h4>
                <p>{episode.opening || 'Not defined'}</p>
              </section>
              <section>
                <h4>Main topics</h4>
                <ul>
                  {#each episode.topics as topic, index (index)}<li>{topic}</li>{:else}<li>
                      No topics planned
                    </li>{/each}
                </ul>
              </section>
              <section>
                <h4>Planned examples</h4>
                <ul>
                  {#each episode.examples as example, index (index)}<li>{example}</li>{:else}<li>
                      No examples planned
                    </li>{/each}
                </ul>
              </section>
              <section>
                <h4>Resolution & next connection</h4>
                <p>{episode.resolution || 'Not defined'}</p>
                <p>{episode.nextConnection || 'No next connection recorded'}</p>
              </section>
            </div>
            <section class="episode-beats">
              <h4>Required episode beats</h4>
              {#each store.data.episodeBeats
                .filter((beat) => beat.episodeId === episode.id)
                .toSorted((a, b) => a.order - b.order) as beat (beat.id)}<article class="ss-record">
                  <span class="tag">{beat.type}</span>
                  <div>
                    <strong>{beat.title}</strong>
                    <p>{beat.description}</p>
                  </div>
                </article>{:else}<p class="ss-muted">No episode beats are planned.</p>{/each}
            </section>{/if}
          <section class="workflow-section">
            <h4>Editorial workflow</h4>
            <ol>
              {#each workflow as status, index (status)}<li
                  class:current={episode.status === status}
                  class:completed={workflow.indexOf(episode.status) > index}
                >
                  <span>{index + 1}</span>{status}
                </li>{/each}
            </ol>
            {#if nextStatus(episode)}<button class="button" onclick={() => advance(episode)}
                >Request transition to {nextStatus(episode)}<Icon name="right" size={13} /></button
              >{/if}
            <p class="ss-muted">
              Transitions use the shared state machine. Readiness checks can block advancement.
            </p>
          </section>
          {#if assessment}<section class="readiness-details">
              <h4>Readiness · 8 independent criteria</h4>
              <div class="readiness-grid">
                <span
                  >Form completeness<strong
                    >{assessment.planning.complete}/{assessment.planning.total} fields</strong
                  ></span
                ><span
                  >Evidence review<strong
                    >{assessment.evidenceReady
                      ? 'Ready'
                      : `Review required (${episode.evidenceReview})`}</strong
                  ></span
                ><span
                  >Canon<strong>{assessment.canonReady ? 'Ready' : 'Review required'}</strong></span
                ><span
                  >Prerequisites<strong>{assessment.dependenciesReady ? 'Valid' : 'Blocked'}</strong
                  ></span
                ><span
                  >Editorial approval<strong
                    >{assessment.editorialReady
                      ? 'Approved'
                      : `Pending (${episode.editorialApproval})`}</strong
                  ></span
                ><span>Workflow status<strong>{episode.status}</strong></span><span
                  >Lock state<strong
                    >{episode.status === 'locked' ? 'Locked (protected)' : 'Unlocked'}</strong
                  ></span
                ><span
                  >Script handoff<strong
                    >{assessment.scriptEligible ? 'Eligible' : 'Not eligible'}</strong
                  ></span
                >
              </div>
              <p class="ss-muted">
                A fully completed form ({assessment.planning.complete}/{assessment.planning.total})
                can still be blocked by evidence, canon, prerequisites, workflow stage or lock
                state.
              </p>
              {#if assessment.planning.missing.length}<p class="ss-muted">
                  Missing planning fields: {assessment.planning.missing.join(', ')}.
                </p>{/if}{#each assessment.blockers as blocker, index (index)}<p class="ss-flag">
                  {blocker}
                </p>{/each}
            </section>{/if}
          <section class="episode-linked-context">
            <h4>Research & canon context</h4>
            <div class="ss-actions">
              {#each episode.researchReferenceIds as id (id)}<button
                  class="button"
                  onclick={() => store.inspectReference(id)}
                  ><Icon name="flask" size={12} />{id}</button
                >{:else}<span class="ss-muted">No research references linked.</span>{/each}
            </div>
            <div class="ss-actions">
              {#each episode.canonEntryIds as id (id)}<button
                  class="text-button"
                  onclick={() => {
                    store.selectedCanonId = id;
                    store.navigate('bible');
                  }}
                  >{episodeCanon.find((entry) => entry.id === id)?.title ?? id}<Icon
                    name="right"
                    size={12}
                  /></button
                >{/each}
            </div>
          </section>
        {:else}<div class="ss-empty">
            {#if store.invalidEpisodeRequested}
              <strong>Requested episode unavailable</strong>
              <p>
                Episode <code class="ss-id">{store.invalidEpisodeRequested}</code> was not found in
                {store.series.title} ({store.data.workspace.name}). Choose an available episode from
                the list rather than assuming the first episode matches.
              </p>
              {#if store.episodes[0]}
                <button
                  class="button primary"
                  onclick={() => store.selectEpisode(store.episodes[0].id)}
                >
                  Open {label(store.episodes[0].id)}
                </button>
              {/if}
            {:else}
              Select an episode to plan its structure.
            {/if}
          </div>{/if}
      </section>
    </div>
  {:else if view === 'Planning Board'}<div class="ss-table-scroll planning-board-scroll">
      <div class="planning-board">
        {#each workflow as status (status)}<section class="panel planning-column">
            <header>
              <h3>{status}</h3>
              <span>{visible.filter((item) => item.status === status).length}</span>
            </header>
            {#each visible.filter((item) => item.status === status) as item (item.id)}{@const ready =
                store.assessment(item.id)}
              <article class:selected={episode?.id === item.id}>
                <button
                  class="board-episode"
                  onclick={() => {
                    select(item);
                    view = 'Episode Plan';
                  }}
                  ><span>EP{String(item.order).padStart(2, '0')} · r{item.revision}</span>
                  <h4>{item.title}</h4>
                  <p>{item.viewerPromise || 'Viewer promise needed'}</p>
                  <small
                    >{ready.scriptEligible
                      ? 'Script eligible'
                      : `${ready.blockers.length} readiness blockers`}</small
                  ></button
                >{#if nextStatus(item)}<button
                    class="text-button board-next"
                    onclick={() => advance(item)}
                    >Request {nextStatus(item)}<Icon name="right" size={12} /></button
                  >{/if}
              </article>{:else}<p class="ss-muted">No episodes in this stage.</p>{/each}
          </section>{/each}
      </div>
    </div>
  {:else if view === 'Episode List'}<section class="panel ss-panel">
      <header class="ss-heading">
        <h3>Season episode list</h3>
        <span class="ss-muted">Reordering preserves stable IDs and generates impact reviews.</span>
      </header>
      <div class="ss-table-scroll">
        <table class="ss-table episode-table">
          <thead
            ><tr
              ><th scope="col">Order / stable identity</th><th scope="col">Episode & question</th
              ><th scope="col">Format</th><th scope="col">Workflow</th><th scope="col">Readiness</th
              ><th scope="col">Reorder</th></tr
            ></thead
          ><tbody
            >{#each visible as item (item.id)}{@const ready = store.assessment(item.id)}<tr
                class:selected={episode?.id === item.id}
                ><td>EP{String(item.order).padStart(2, '0')}<small>{item.id}</small></td><td
                  ><button
                    class="record-open"
                    onclick={() => {
                      select(item);
                      view = 'Episode Plan';
                    }}>{item.title}</button
                  >
                  <p>{item.centralQuestion}</p></td
                ><td>{item.format}<small>{item.estimatedDurationMinutes} minutes</small></td><td
                  >{item.status}</td
                ><td
                  >{ready.scriptEligible ? 'Script eligible' : 'Requirements remain'}<small
                    >{ready.planning.complete}/{ready.planning.total} planning fields</small
                  ></td
                ><td
                  ><div class="ss-actions">
                    <button
                      class="icon-button"
                      aria-label={`Move ${item.title} earlier`}
                      disabled={item.order === 1 || item.status === 'locked'}
                      onclick={() => store.moveEpisode(item.id, -1)}
                      ><Icon name="left" size={14} /></button
                    ><button
                      class="icon-button"
                      aria-label={`Move ${item.title} later`}
                      disabled={item.order === store.episodes.length || item.status === 'locked'}
                      onclick={() => store.moveEpisode(item.id, 1)}
                      ><Icon name="right" size={14} /></button
                    >
                  </div></td
                ></tr
              >{:else}<tr><td colspan="6">No matching episodes.</td></tr>{/each}</tbody
          >
        </table>
      </div>
    </section>
  {:else if view === 'Dependencies'}<div class="ss-grid dependency-layout">
      <section class="panel ss-panel">
        <header class="ss-heading">
          <div>
            <h3>Typed episode relationships</h3>
            <p class="ss-muted">
              A prerequisite points from an earlier required episode to its dependent. Soft
              references have separate semantics.
            </p>
          </div>
          <select aria-label="Filter dependency category" bind:value={dependencyFilter}
            ><option value="all">All categories</option
            >{#each dependencyTypes as type (type)}<option>{type}</option>{/each}</select
          >
        </header>
        <div class="ss-list">
          {#each visibleDependencies as link (link.id)}<article class="ss-record dependency-record">
              <span class="tag">{link.type}</span>
              <div>
                <button class="record-open" onclick={() => store.selectEpisode(link.fromEpisodeId)}
                  >{label(link.fromEpisodeId)}</button
                ><span class="dependency-direction"
                  ><Icon name="arrow" size={14} />{label(link.toEpisodeId)}</span
                >
                <p>{link.description}</p>
                <small>{link.status} · {link.id}</small>
              </div>
              <button class="button" onclick={() => store.removeDependency(link.id)}
                >Propose removal</button
              >
            </article>{:else}<p class="ss-empty">No relationships in this category.</p>{/each}
        </div>
      </section>
      <section class="panel ss-panel">
        <h3>Propose a dependency</h3>
        <form
          class="ss-form"
          onsubmit={(event) => {
            event.preventDefault();
            proposeDependency();
          }}
        >
          <label class="ss-field"
            >From episode<select aria-label="Dependency source episode" bind:value={dependencyFrom}
              ><option value="">Choose source episode</option
              >{#each store.episodes as item (item.id)}<option value={item.id}
                  >{label(item.id)}</option
                >{/each}</select
            ></label
          ><label class="ss-field"
            >To dependent episode<select
              aria-label="Dependency target episode"
              bind:value={dependencyTo}
              ><option value="">Choose dependent episode</option
              >{#each store.episodes as item (item.id)}<option value={item.id}
                  >{label(item.id)}</option
                >{/each}</select
            ></label
          ><label class="ss-field"
            >Relationship category<select bind:value={dependencyType}
              >{#each dependencyTypes as type (type)}<option>{type}</option>{/each}</select
            ></label
          ><label class="ss-field"
            >Editorial rationale<textarea rows="3" required bind:value={dependencyDescription}
            ></textarea></label
          ><button
            class="button primary"
            disabled={!dependencyFrom || !dependencyTo || !dependencyDescription.trim()}
            >Preview relationship proposal</button
          >
          <p class="ss-muted">
            Self-links, cross-season references, and hard prerequisite cycles are checked by shared
            validators. Invalid links are retained only as rejected candidates, never silently
            added.
          </p>
        </form>
      </section>
    </div>
  {:else if view === 'Evidence Coverage'}<section class="panel ss-panel">
      <header class="ss-heading">
        <h3>Episode evidence coverage</h3>
        <p class="ss-muted">
          A source count does not establish readiness. Inspect captured versions, required claims,
          and editorial reviews.
        </p>
      </header>
      <div class="ss-table-scroll">
        <table class="ss-table evidence-coverage-table">
          <thead
            ><tr
              ><th scope="col">Episode</th><th scope="col">Required claims</th><th scope="col"
                >Research reference identities</th
              ><th scope="col">Evidence & canon</th><th scope="col">Open requirements</th></tr
            ></thead
          ><tbody
            >{#each visible as item (item.id)}{@const ready = store.assessment(item.id)}<tr
                ><th scope="row"
                  ><button
                    class="record-open"
                    onclick={() => {
                      select(item);
                      view = 'Episode Plan';
                    }}>{label(item.id)}</button
                  ></th
                ><td
                  >{#each item.requiredClaimIds as id (id)}<code>{id}</code>{:else}<span
                      >No required claims linked</span
                    >{/each}</td
                ><td
                  >{#each item.researchReferenceIds as id (id)}{@const reference = references.find(
                      (candidate) => candidate.id === id,
                    )}<button class="evidence-reference" onclick={() => store.inspectReference(id)}
                      >{reference?.sourceId ?? id}<small
                        >{reference?.sourceSnapshotId ?? 'Snapshot missing'} · {reference?.reviewState ??
                          'Unresolved'}</small
                      ></button
                    >{:else}<span>No references linked</span>{/each}</td
                ><td
                  >Evidence: {ready.evidenceReady ? 'Ready' : 'Review required'}<small
                    >Canon: {ready.canonReady ? 'Ready' : 'Review required'}</small
                  ><small>Editorial evidence review: {item.evidenceReview}</small></td
                ><td
                  >{#each ready.blockers as blocker, index (index)}<p>{blocker}</p>{:else}<span
                      >No blocking requirements</span
                    >{/each}</td
                ></tr
              >{/each}</tbody
          >
        </table>
      </div>
    </section>
  {:else}<section class="panel ss-panel">
      <header class="ss-heading">
        <div>
          <h3>Release planning</h3>
          <p class="ss-muted">
            Dates are editorial plans. No episode is scheduled or published externally.
          </p>
        </div>
      </header>
      <div class="ss-table-scroll">
        <table class="ss-table release-table">
          <thead
            ><tr
              ><th scope="col">Order / episode</th><th scope="col">Planned release</th><th
                scope="col">Dependencies & readiness</th
              ><th scope="col">Reviewable action</th></tr
            ></thead
          ><tbody
            >{#each visible as item (item.id)}{@const ready = store.assessment(item.id)}<tr
                ><th scope="row"
                  ><button class="record-open" onclick={() => store.selectEpisode(item.id)}
                    >{label(item.id)}</button
                  ><small>{item.status}</small></th
                ><td
                  ><input
                    type="date"
                    aria-label={`Planned release date for ${item.title}`}
                    value={releaseDrafts[item.id] ?? item.releaseDate}
                    disabled={item.status === 'locked'}
                    onchange={(event) =>
                      (releaseDrafts = { ...releaseDrafts, [item.id]: event.currentTarget.value })}
                  /></td
                ><td
                  >{ready.dependenciesReady
                    ? 'Dependencies valid'
                    : 'Dependency review needed'}<small
                    >{ready.scriptEligible ? 'Script eligible' : 'Not ready for Script'}</small
                  ></td
                ><td
                  ><button
                    class="button"
                    disabled={item.status === 'locked' ||
                      releaseDrafts[item.id] === undefined ||
                      releaseDrafts[item.id] === item.releaseDate}
                    onclick={() => {
                      const id = store.proposeEdit(
                        'episode',
                        item.id,
                        { releaseDate: releaseDrafts[item.id] },
                        'Review planned episode release date',
                      );
                      if (id) store.openProposal(id);
                    }}>Preview date change</button
                  ><button class="text-button" onclick={() => store.prepareHandoff(item.id)}
                    >Script handoff preview</button
                  ></td
                ></tr
              >{/each}</tbody
          >
        </table>
      </div>
    </section>{/if}
  {#if relatedProposals.length}<section class="panel ss-panel pending-planner-proposals">
      <h3>Episode & dependency proposals awaiting review</h3>
      <div class="ss-actions">
        {#each relatedProposals as proposal (proposal.id)}<button
            class="button"
            onclick={() => store.openProposal(proposal.id)}
            >{proposal.summary}<Icon name="right" size={13} /></button
          >{/each}
      </div>
    </section>{/if}
</section>

<style>
  .episode-planner {
    min-width: 0;
  }
  .episode-planner h2 {
    font-size: 19px;
    font-weight: 550;
    margin: 7px 0;
    line-height: 1.5;
  }
  .planner-toolbar {
    display: flex;
    gap: 12px;
    justify-content: space-between;
    align-items: start;
    flex-wrap: wrap;
    margin: 17px 0;
  }
  .planner-toolbar > .search-field {
    min-width: 200px;
    max-width: 280px;
  }
  .planner-toolbar .ss-tabs {
    flex: 1;
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
  }
  .episode-plan-layout {
    display: grid;
    grid-template-columns: 220px minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .episode-selector {
    padding: 10px;
    display: grid;
    gap: 7px;
    max-height: 740px;
    overflow: auto;
  }
  .episode-selector > button {
    display: grid;
    gap: 8px;
    text-align: start;
    padding: 13px;
    background: #0e222b;
    color: #bfd4dc;
    border: 1px solid var(--border);
    border-radius: 6px;
  }
  .episode-selector > button.active {
    background: #17382f;
    border-color: #4c8273;
  }
  .episode-selector > button > span {
    display: flex;
    gap: 7px;
    justify-content: space-between;
    color: #83b8b2;
    font-size: 10px;
    line-height: 1.5;
  }
  .episode-selector strong {
    font-size: 12px;
    line-height: 1.6;
    font-weight: 500;
  }
  .episode-selector small {
    font-size: 9px;
    color: var(--muted);
    line-height: 1.6;
  }
  .episode-plan-detail h3 {
    font-size: 18px;
    line-height: 1.5;
    margin-top: 8px;
  }
  .decision-hero {
    display: grid;
    gap: 12px;
    padding: 14px;
    border-radius: 8px;
    border: 1px solid #2b4752;
    background: #0c1b24;
    margin: 12px 0 16px;
  }
  .decision-promise-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .decision-promise-grid p {
    font-size: 12px;
    color: #d1e3ea;
    line-height: 1.65;
    margin-top: 4px;
  }
  .blocker-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .other-blockers-list {
    margin: 6px 0 0;
    padding-inline-start: 18px;
    font-size: 11px;
  }
  .decision-ready-strip {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px 11px;
    border-radius: 6px;
    border: 1px solid #35675a;
    background: #142f2a;
    color: #a9dfcf;
    font-size: 11px;
  }
  .script-unavailable-note {
    font-size: 10px;
    color: var(--muted);
    padding: 5px 8px;
    border-radius: 5px;
    border: 1px dashed var(--border);
  }
  .writer-brief-preview {
    margin: 12px 0 16px;
    border-color: #365f5b;
    background: #0d1d26;
  }
  .brief-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
    margin: 10px 0;
    font-size: 11px;
  }
  .brief-grid h5 {
    font-size: 11px;
    color: #93c8be;
    margin: 0 0 6px;
  }
  .brief-grid p {
    margin: 4px 0;
    color: #bfd4dc;
    line-height: 1.6;
  }
  .brief-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 6px;
    border-radius: 4px;
    background: #142832;
    border: 1px solid var(--border);
    font-size: 10px;
  }
  .brief-chip.stale {
    border-color: #6b5834;
    background: #2f281b;
    color: #e2bd73;
  }
  .episode-planner :global(.ss-actions .button) {
    white-space: normal;
  }
  .plan-fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 13px;
  }
  .plan-edit-form {
    padding: 16px;
    margin: 18px 0;
    background: #112a31;
    border: 1px solid #36565d;
    border-radius: 7px;
  }
  .reference-pickers {
    display: grid;
    gap: 13px;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  fieldset {
    border: 1px solid var(--border);
    padding: 11px;
    border-radius: 5px;
    min-width: 0;
  }
  legend {
    font-size: 11px;
    padding: 0 5px;
    color: #aac8cf;
  }
  fieldset > label {
    display: flex;
    align-items: start;
    gap: 6px;
    flex-wrap: wrap;
    font-size: 10px;
    line-height: 1.7;
    margin: 8px 0;
    color: #aec6d0;
  }
  fieldset input {
    accent-color: var(--teal);
    margin-top: 3px;
  }
  fieldset small {
    display: block;
    width: 100%;
    padding-inline-start: 19px;
    color: var(--muted);
    font-size: 9px;
    overflow-wrap: anywhere;
  }
  .episode-editorial-fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 19px;
    margin: 22px 0;
  }
  .episode-editorial-fields h4,
  .episode-beats h4,
  .workflow-section h4,
  .readiness-details h4,
  .episode-linked-context h4 {
    font-size: 12px;
    font-weight: 550;
    margin-bottom: 9px;
  }
  .episode-editorial-fields p,
  .episode-editorial-fields li {
    font-size: 12px;
    line-height: 1.8;
    color: #a9c3ce;
  }
  .episode-editorial-fields p + p {
    margin-top: 6px;
  }
  .episode-editorial-fields small {
    font-size: 10px;
    color: var(--muted);
    line-height: 1.7;
  }
  .episode-editorial-fields ul {
    list-style: disc;
    padding-inline-start: 17px;
  }
  .episode-beats,
  .workflow-section,
  .readiness-details,
  .episode-linked-context {
    padding-top: 19px;
    margin-top: 19px;
    border-top: 1px solid var(--border);
  }
  .episode-beats .ss-record {
    display: flex;
    gap: 10px;
    align-items: start;
  }
  .episode-beats strong {
    font-size: 12px;
  }
  .episode-beats p {
    font-size: 11px;
    line-height: 1.7;
    color: var(--muted);
    margin-top: 6px;
  }
  .workflow-section ol {
    display: flex;
    gap: 7px;
    overflow-x: auto;
    padding: 7px 0 14px;
    list-style: none;
  }
  .workflow-section li {
    font-size: 9px;
    padding: 9px 8px;
    background: #0d2029;
    border: 1px solid var(--border);
    border-radius: 5px;
    color: var(--muted);
    display: flex;
    gap: 6px;
    align-items: center;
    white-space: nowrap;
  }
  .workflow-section li > span {
    display: grid;
    place-items: center;
    width: 16px;
    height: 16px;
    border: 1px solid #35545c;
    border-radius: 50%;
    font-size: 8px;
  }
  .workflow-section li.current {
    border-color: #5b9b89;
    color: var(--teal);
    background: #193f35;
  }
  .workflow-section li.completed {
    color: #8fbcb1;
  }
  .workflow-section > .ss-muted {
    margin-top: 10px;
  }
  .readiness-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 9px;
    margin: 13px 0;
  }
  .readiness-grid > span {
    font-size: 10px;
    color: var(--muted);
    background: #0d222a;
    border: 1px solid var(--border);
    padding: 11px;
    border-radius: 6px;
    line-height: 1.6;
  }
  .readiness-grid strong {
    font-size: 11px;
    color: #b3cfd2;
    font-weight: 500;
    display: block;
    margin-top: 6px;
  }
  .readiness-details > .ss-flag {
    margin-top: 9px;
  }
  .episode-linked-context > .ss-actions {
    margin-top: 11px;
  }
  .episode-linked-context .text-button {
    font-size: 11px;
    white-space: normal;
  }
  .unlock-form {
    display: grid;
    gap: 12px;
    padding: 14px;
    background: #2c2b20;
    border: 1px solid #5d5738;
    border-radius: 6px;
    margin: 16px 0;
  }
  .unlock-form > strong {
    font-size: 12px;
    color: #d1c28e;
  }
  .unlock-form .button {
    justify-self: start;
  }
  .planning-board-scroll {
    border: 0;
  }
  .planning-board {
    display: grid;
    grid-template-columns: repeat(6, minmax(195px, 1fr));
    gap: 11px;
    min-width: 1230px;
  }
  .planning-column {
    padding: 11px;
    min-width: 0;
  }
  .planning-column > header {
    display: flex;
    justify-content: space-between;
    gap: 7px;
    font-size: 11px;
    margin-bottom: 15px;
  }
  .planning-column h3 {
    font-weight: 500;
    text-transform: capitalize;
  }
  .planning-column > header > span {
    color: var(--muted);
  }
  .planning-column > article {
    border: 1px solid var(--border);
    border-radius: 6px;
    background: #0e222b;
    overflow: hidden;
    margin: 9px 0;
  }
  .planning-column > article.selected {
    border-color: #4a8072;
  }
  .board-episode {
    display: block;
    width: 100%;
    text-align: start;
    background: none;
    padding: 12px;
    color: #bdd2d9;
  }
  .board-episode > span {
    font-size: 9px;
    color: #7faea8;
  }
  .board-episode h4 {
    font-size: 12px;
    line-height: 1.6;
    margin: 9px 0;
  }
  .board-episode p {
    font-size: 11px;
    line-height: 1.7;
    color: #91b0bd;
  }
  .board-episode small {
    display: block;
    margin-top: 10px;
    font-size: 9px;
    color: #aaa47d;
  }
  .board-next {
    padding: 10px;
    border-top: 1px solid var(--border);
    font-size: 9px;
    width: 100%;
    justify-content: space-between;
  }
  .episode-table {
    min-width: 850px;
  }
  .episode-table small,
  .release-table small,
  .evidence-coverage-table small {
    display: block;
    font-size: 10px;
    color: var(--muted);
    margin-top: 6px;
    line-height: 1.6;
  }
  .episode-table p {
    font-size: 11px;
    color: var(--muted);
    line-height: 1.7;
    margin-top: 6px;
  }
  .episode-table tr.selected {
    background: #17372f;
  }
  .episode-table .record-open,
  .release-table .record-open,
  .evidence-coverage-table .record-open {
    font-size: 12px;
    line-height: 1.7;
    text-align: start;
  }
  .dependency-layout {
    align-items: start;
  }
  .dependency-record {
    display: flex;
    gap: 10px;
    align-items: start;
    flex-wrap: wrap;
  }
  .dependency-record > div {
    flex: 1;
    min-width: 180px;
  }
  .dependency-record .record-open {
    font-size: 11px;
    line-height: 1.7;
    text-align: start;
  }
  .dependency-direction {
    display: flex;
    gap: 6px;
    align-items: start;
    font-size: 11px;
    color: #8bb9b1;
    line-height: 1.7;
    margin-top: 6px;
  }
  .dependency-direction :global(svg) {
    flex-shrink: 0;
    margin-top: 3px;
  }
  .dependency-record p {
    font-size: 11px;
    line-height: 1.7;
    color: var(--muted);
    margin: 8px 0;
  }
  .dependency-record small {
    font-size: 9px;
    color: var(--muted);
  }
  .dependency-record > .button {
    font-size: 10px;
  }
  .evidence-coverage-table {
    min-width: 920px;
  }
  .evidence-coverage-table code {
    display: block;
    font-size: 10px;
    overflow-wrap: anywhere;
    margin-bottom: 7px;
  }
  .evidence-coverage-table p {
    font-size: 11px;
    line-height: 1.7;
    margin-bottom: 7px;
  }
  .evidence-reference {
    display: block;
    background: none;
    color: #8ac2b7;
    text-align: start;
    font-size: 11px;
    line-height: 1.7;
    margin-bottom: 11px;
    padding: 0;
  }
  .release-table {
    min-width: 790px;
  }
  .release-table .text-button {
    display: flex;
    font-size: 10px;
    margin-top: 10px;
  }
  .release-table th > small {
    font-weight: 400;
  }
  .pending-planner-proposals {
    margin-top: 17px;
  }
  .pending-planner-proposals h3 {
    font-size: 13px;
    margin-bottom: 12px;
  }
  @media (max-width: 1200px) {
    .episode-plan-layout {
      grid-template-columns: 190px minmax(0, 1fr);
    }
    .reference-pickers {
      grid-template-columns: 1fr;
    }
    .readiness-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .plan-fields,
    .episode-editorial-fields,
    .decision-promise-grid,
    .brief-grid {
      grid-template-columns: 1fr;
    }
    .dependency-layout {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 850px) {
    .episode-plan-layout {
      grid-template-columns: 1fr;
    }
    .episode-selector {
      display: flex;
      overflow-x: auto;
      max-height: none;
    }
    .episode-selector > button {
      min-width: 200px;
      flex: 0 0 200px;
    }
    .planner-toolbar > .search-field {
      max-width: none;
      width: 100%;
    }
    .episode-plan-detail h3 {
      font-size: 17px;
    }
    .readiness-grid {
      grid-template-columns: 1fr 1fr;
    }
  }
</style>
