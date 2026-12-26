<script lang="ts">
  import { tick } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import SeriesEditDialog from './SeriesEditDialog.svelte';
  import type { SeriesEntityKind } from '$lib/series/models';
  import type { SeriesStore } from '$lib/series/series.state.svelte';

  let { store }: { store: SeriesStore } = $props();
  let editor = $state<{
    kind: SeriesEntityKind;
    targetId: string;
    title: string;
    fields: { key: string; label: string; list?: boolean; options?: string[] }[];
  } | null>(null);
  let creation = $state<'episode' | 'season' | 'series' | ''>(''),
    name = $state(''),
    domain = $state('General');
  let draggedEpisodeId = $state('');
  let dragOverEpisodeId = $state('');
  let inspectorDrawerOpen = $state(false);
  let inspectorOpener: HTMLButtonElement | null = null;

  let orderedEpisodes = $derived.by(() => {
    const draft = store.reorderDraftIds;
    if (!draft) return store.episodes;
    const byId = new Map(store.episodes.map((ep) => [ep.id, ep]));
    return draft
      .map((id) => byId.get(id))
      .filter((ep): ep is NonNullable<typeof ep> => Boolean(ep));
  });

  let selectedEpisode = $derived(
    store.selectedEpisode ?? (store.invalidEpisodeRequested ? undefined : orderedEpisodes[0]),
  );
  let assessments = $derived(new Map(store.episodes.map((ep) => [ep.id, store.assessment(ep.id)])));
  let ready = $derived([...assessments.values()].filter((a) => a.scriptEligible).length);
  let planning = $derived(
    assessments.size
      ? Math.round(
          (100 * [...assessments.values()].reduce((n, a) => n + a.planning.complete, 0)) /
            [...assessments.values()].reduce((n, a) => n + a.planning.total, 0),
        )
      : 0,
  );
  let viewerEntry = $derived(
    selectedEpisode ? store.viewerEntryFor(selectedEpisode.id) : undefined,
  );
  let earlierEpisodes = $derived(
    selectedEpisode ? store.episodes.filter((ep) => ep.order < selectedEpisode.order) : [],
  );
  let reorderPreview = $derived(store.reorderPreview);

  function episodeDeps(epId: string) {
    const requires = store.dependencies
      .filter((d) => d.status === 'approved' && d.type === 'prerequisite' && d.toEpisodeId === epId)
      .map((d) => store.episodes.find((e) => e.id === d.fromEpisodeId))
      .filter((e): e is NonNullable<typeof e> => Boolean(e));
    const feeds = store.dependencies
      .filter(
        (d) => d.status === 'approved' && d.type === 'prerequisite' && d.fromEpisodeId === epId,
      )
      .map((d) => store.episodes.find((e) => e.id === d.toEpisodeId))
      .filter((e): e is NonNullable<typeof e> => Boolean(e));
    return { requires, feeds };
  }

  function epTag(epId: string) {
    const ep = store.episodes.find((e) => e.id === epId);
    return ep ? `EP${String(ep.order).padStart(2, '0')}` : epId;
  }

  function edit(
    kind: SeriesEntityKind,
    targetId: string,
    title: string,
    fields: NonNullable<typeof editor>['fields'],
  ) {
    editor = { kind, targetId, title, fields };
  }

  function create() {
    if (!name.trim()) return;
    if (creation === 'series') store.createSeries(name, domain);
    else if (creation === 'season') store.createSeason(name);
    else store.createEpisode(name);
    creation = '';
    name = '';
  }

  function handleDrop(targetId: string) {
    if (!draggedEpisodeId || draggedEpisodeId === targetId) {
      draggedEpisodeId = '';
      dragOverEpisodeId = '';
      return;
    }
    const ids = orderedEpisodes.map((e) => e.id);
    const from = ids.indexOf(draggedEpisodeId);
    const to = ids.indexOf(targetId);
    if (from >= 0 && to >= 0) {
      const [moved] = ids.splice(from, 1);
      ids.splice(to, 0, moved);
      store.stageReorder(ids);
    }
    draggedEpisodeId = '';
    dragOverEpisodeId = '';
  }

  function toggleCustomWatched(epId: string) {
    const cur = store.viewerEntryCustomIds;
    store.viewerEntryCustomIds = cur.includes(epId)
      ? cur.filter((id) => id !== epId)
      : [...cur, epId];
  }

  function recapKey(episodeId: string, conceptId: string) {
    return `${store.seriesId}:${store.seasonId}:${episodeId}:${conceptId}`;
  }

  function recapValue(episodeId: string, conceptId: string, fallback: string) {
    const key = recapKey(episodeId, conceptId);
    return key in store.recapDrafts ? store.recapDrafts[key] : fallback;
  }

  function setRecap(episodeId: string, conceptId: string, value: string) {
    store.recapDrafts = { ...store.recapDrafts, [recapKey(episodeId, conceptId)]: value };
  }

  function openInspectorDrawer(trigger?: HTMLButtonElement | null) {
    inspectorOpener = trigger ?? null;
    inspectorDrawerOpen = true;
    void tick().then(() =>
      document
        .querySelector<HTMLButtonElement>('[aria-label="Close episode inspector"]')
        ?.focus({ preventScroll: true }),
    );
  }

  function closeInspectorDrawer() {
    inspectorDrawerOpen = false;
    inspectorOpener?.focus({ preventScroll: true });
  }
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.key === 'Escape' && inspectorDrawerOpen) closeInspectorDrawer();
  }}
/>

<div class="builder-intro ss-heading">
  <div>
    <span class="eyebrow">DESIGN A COHERENT SEASON</span>
    <h2>What does the season promise, and in what order do viewers encounter the ideas?</h2>
    <p>
      Define the promise once, arrange episodes with previewed chronology checks, and inspect what
      newcomers need before watching.
    </p>
  </div>
  <div class="ss-actions">
    <button
      class="button"
      onclick={() => {
        creation = 'series';
        name = '';
      }}><Icon name="plus" size={14} />New series</button
    ><button
      class="button"
      onclick={() => {
        creation = 'season';
        name = '';
      }}>New season</button
    >
  </div>
</div>

{#if creation}
  <form
    class="panel ss-panel create-strip ss-form"
    onsubmit={(e) => {
      e.preventDefault();
      create();
    }}
  >
    <label
      >Name for new {creation}<input
        bind:value={name}
        required
        placeholder={creation === 'episode'
          ? 'Episode title'
          : creation === 'season'
            ? 'Season title'
            : 'Series title'}
      /></label
    >{#if creation === 'series'}<label>Domain<input bind:value={domain} required /></label>{/if}
    <div class="ss-actions">
      <button class="button primary" type="submit">Create draft {creation}</button><button
        type="button"
        class="button"
        onclick={() => (creation = '')}>Cancel</button
      >
    </div>
  </form>
{/if}

<!-- Single authoritative Season Promise surfaced once above the episode sequence -->
<section class="panel ss-panel promise-strip" aria-label="Series promise and season objective">
  <div class="promise-main">
    <div class="ss-actions">
      <span class="eyebrow">CORE SERIES PROMISE · {store.promise.status.toUpperCase()}</span>
      <span class="tag">Audience level: {store.promise.audienceLevel}</span>
      <span class="ss-id">{store.promise.id} · r{store.promise.revision}</span>
    </div>
    <p class="promise-statement" dir="auto">{store.promise.text}</p>
    <p class="season-obj-line" dir="auto">
      <strong>{store.season.title} objective:</strong>
      {store.season.objective}
    </p>
  </div>
  <div class="ss-actions">
    <button
      class="button"
      onclick={() =>
        edit('promise', store.promise.id, 'Edit series promise', [
          { key: 'text', label: 'Core promise' },
          { key: 'audienceLevel', label: 'Audience level' },
          {
            key: 'status',
            label: 'Editorial approval',
            options: ['draft', 'proposed', 'approved', 'deprecated'],
          },
        ])}
    >
      Review promise change
    </button>
    <button
      class="button"
      onclick={() =>
        edit('season', store.season.id, 'Edit season objective', [
          { key: 'title', label: 'Season title' },
          { key: 'objective', label: 'Season objective' },
        ])}
    >
      Edit season objective
    </button>
  </div>
</section>

<!-- Episode Sequence + Selected Episode Inspector & Viewer Entry -->
<div class="builder-sequence-layout">
  <section class="panel ss-panel sequence-panel" aria-label="Episode sequence">
    <div class="ss-heading">
      <div>
        <span class="eyebrow">EPISODE SEQUENCE · STABLE IDENTITIES</span>
        <h2>{store.episodes.length} connected episodes</h2>
        <p>
          Drag cards or use move controls to preview order changes before confirming. Reordering
          keeps IDs and exposes broken prerequisites or displaced payoffs.
        </p>
      </div>
      <div class="ss-actions">
        <button
          class="button inspector-drawer-btn"
          onclick={(e) => openInspectorDrawer(e.currentTarget)}
        >
          <Icon name="panel" size={14} />Episode inspector &amp; Viewer entry
        </button>
        <button
          class="button primary"
          onclick={() => {
            creation = 'episode';
            name = '';
          }}><Icon name="plus" size={14} />Add episode</button
        >
      </div>
    </div>

    {#if reorderPreview}
      <div
        class="reorder-preview-box"
        class:has-risk={reorderPreview.newlyBrokenPrerequisites.length > 0 ||
          reorderPreview.displacedPayoffs.length > 0}
        role="region"
        aria-label="Episode reorder preview"
      >
        <div class="reorder-preview-head">
          <div>
            <strong>Reorder preview (unconfirmed)</strong>
            <p>
              {reorderPreview.movedEpisodeIds.length} episode position(s) changed ·
              {reorderPreview.newlyBrokenPrerequisites.length} newly broken prerequisite(s) ·
              {reorderPreview.displacedPayoffs.length} displaced payoff(s)
              {#if reorderPreview.protectedEpisodeIds.length}
                · <span class="ss-protected"
                  >{reorderPreview.protectedEpisodeIds.length} protected (locked)</span
                >
              {/if}
            </p>
          </div>
          <div class="ss-actions">
            <button type="button" class="button" onclick={() => store.cancelReorder()}>
              Cancel reorder
            </button>
            <button
              type="button"
              class="button primary"
              disabled={!reorderPreview.valid}
              onclick={() => store.confirmReorder()}
            >
              Confirm order
            </button>
          </div>
        </div>
        {#if reorderPreview.error}
          <p class="ss-flag" role="alert">{reorderPreview.error}</p>
        {/if}
        {#if reorderPreview.newlyBrokenPrerequisites.length || reorderPreview.displacedPayoffs.length}
          <ul class="reorder-warnings">
            {#each [...reorderPreview.newlyBrokenPrerequisites, ...reorderPreview.displacedPayoffs] as issue (issue.id)}
              <li>
                <strong>{issue.title}:</strong>
                {issue.explanation}
                <small>{issue.suggestedAction}</small>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    {/if}

    <div class="episode-cards">
      {#each orderedEpisodes as episode, index (episode.id)}
        {@const assessment = assessments.get(episode.id)}
        {@const deps = episodeDeps(episode.id)}
        {@const isSelected = selectedEpisode?.id === episode.id}
        {@const isLocked = episode.status === 'locked'}
        <article
          class="episode-card"
          class:selected={isSelected}
          class:locked-card={isLocked}
          class:drag-over={dragOverEpisodeId === episode.id && draggedEpisodeId !== episode.id}
          draggable="true"
          ondragstart={() => (draggedEpisodeId = episode.id)}
          ondragover={(e) => {
            e.preventDefault();
            dragOverEpisodeId = episode.id;
          }}
          ondragleave={() => {
            if (dragOverEpisodeId === episode.id) dragOverEpisodeId = '';
          }}
          ondrop={(e) => {
            e.preventDefault();
            handleDrop(episode.id);
          }}
          ondragend={() => {
            draggedEpisodeId = '';
            dragOverEpisodeId = '';
          }}
        >
          <button
            type="button"
            class="episode-open"
            aria-pressed={isSelected}
            onclick={() => store.selectEpisode(episode.id)}
            onkeydown={(e) => {
              if (e.altKey && e.key === 'ArrowLeft') {
                e.preventDefault();
                store.stageMoveEpisode(episode.id, -1);
              } else if (e.altKey && e.key === 'ArrowRight') {
                e.preventDefault();
                store.stageMoveEpisode(episode.id, 1);
              }
            }}
          >
            <div class="episode-thumb" class:locked-thumb={isLocked}>
              <span class="episode-number">EP {String(index + 1).padStart(2, '0')}</span>
              <span
                class="ss-status {isLocked
                  ? 'locked'
                  : assessment?.scriptEligible
                    ? 'approved'
                    : 'pending'}"
              >
                {episode.status.replaceAll('-', ' ')}
              </span>
            </div>
            <h3 dir="auto">{episode.title}</h3>
            <p class="ep-contribution" dir="auto">
              {episode.narrativeFunction || 'Define distinct contribution'}
            </p>
            <p class="ep-question" dir="auto">
              {episode.viewerPromise || episode.centralQuestion || 'Define viewer promise.'}
            </p>
            <div class="ep-dep-cues">
              {#if deps.requires.length}
                <span class="dep-cue">
                  Requires: {deps.requires.map((e) => epTag(e.id)).join(', ')}
                </span>
              {/if}
              {#if deps.feeds.length}
                <span class="dep-cue feeds">
                  Feeds: {deps.feeds.map((e) => epTag(e.id)).join(', ')}
                </span>
              {/if}
              {#if isLocked}
                <span class="ss-protected">Protected</span>
              {/if}
            </div>
            <small>
              {assessment?.planning.complete ?? 0}/{assessment?.planning.total ?? 10} fields ·
              {assessment?.scriptEligible
                ? 'Ready for Script'
                : `${assessment?.blockers.length ?? 0} gate(s) open`}
            </small>
          </button>
          <div class="episode-order">
            <div class="order-controls">
              <button
                type="button"
                class="icon-button"
                aria-label={`Move ${episode.title} earlier`}
                disabled={index === 0}
                onclick={() => store.stageMoveEpisode(episode.id, -1)}
              >
                <Icon name="left" size={13} />
              </button>
              <span>{episode.estimatedDurationMinutes}m</span>
              <button
                type="button"
                class="icon-button"
                aria-label={`Move ${episode.title} later`}
                disabled={index === orderedEpisodes.length - 1}
                onclick={() => store.stageMoveEpisode(episode.id, 1)}
              >
                <Icon name="right" size={13} />
              </button>
            </div>
            <button
              type="button"
              class="text-button"
              onclick={() => {
                store.selectEpisode(episode.id);
                store.navigate('episodes');
              }}
            >
              Plan <Icon name="right" size={11} />
            </button>
          </div>
        </article>
      {:else}
        <div class="ss-empty sequence-empty">
          <p>This season has no episodes yet. Add its first editorial draft to begin.</p>
        </div>
      {/each}
    </div>
  </section>

  <!-- Selected Episode Inspector + Viewer Entry Path Simulator -->
  {#if inspectorDrawerOpen}
    <div class="ss-drawer-backdrop" role="presentation" onclick={closeInspectorDrawer}></div>
  {/if}
  <aside
    class="panel ss-panel builder-inspector"
    class:drawer-open={inspectorDrawerOpen}
    aria-label="Selected episode inspector and Viewer entry"
  >
    <div class="inspector-header">
      <div>
        <span class="eyebrow">SELECTED EPISODE INSPECTOR</span>
        <h3>
          {#if selectedEpisode}
            EP{String(selectedEpisode.order).padStart(2, '0')} · {selectedEpisode.title}
          {:else}
            No episode selected
          {/if}
        </h3>
      </div>
      {#if inspectorDrawerOpen}
        <button
          type="button"
          class="icon-button"
          aria-label="Close episode inspector"
          onclick={closeInspectorDrawer}
        >
          <Icon name="x" size={16} />
        </button>
      {/if}
    </div>

    {#if selectedEpisode && viewerEntry}
      {@const selAssessment = assessments.get(selectedEpisode.id)}
      <div class="inspector-meta">
        <code class="ss-id">{selectedEpisode.id} · r{selectedEpisode.revision}</code>
        <span class="ss-status {selectedEpisode.status === 'locked' ? 'locked' : ''}">
          {selectedEpisode.status}
        </span>
      </div>
      <p class="inspector-copy" dir="auto">
        <strong>Promise:</strong>
        {selectedEpisode.viewerPromise || 'Not defined'}
      </p>
      <p class="inspector-copy" dir="auto">
        <strong>Central question:</strong>
        {selectedEpisode.centralQuestion || 'Not defined'}
      </p>
      <div class="ss-actions">
        <button
          type="button"
          class="button primary"
          onclick={() => {
            store.selectEpisode(selectedEpisode.id);
            store.navigate('episodes');
          }}
        >
          Open in Episode Planner
        </button>
        <button
          type="button"
          class="button"
          onclick={() => store.previewImpact('episode', selectedEpisode.id)}
        >
          Preview impact
        </button>
      </div>

      {#if selAssessment && selAssessment.blockers.length}
        <div class="ss-warning-card" aria-label="Selected episode blockers">
          <strong>{selAssessment.blockers.length} open gate(s)</strong>
          <p>{selAssessment.blockers[0]}</p>
        </div>
      {/if}

      <!-- Viewer Entry Path Simulator -->
      <section class="viewer-entry-panel" aria-label="Viewer entry simulation">
        <span class="eyebrow">VIEWER ENTRY · CONCEPT CONTEXT</span>
        <h4>How does a viewer arrive at EP{String(selectedEpisode.order).padStart(2, '0')}?</h4>
        <div class="ss-tabs viewer-mode-tabs" role="group" aria-label="Viewer entry path">
          {#each [['first-visit', 'First visit'], ['in-order', 'In order'], ['custom', 'Custom subset']] as [modeId, modeLabel] (modeId)}
            <button
              type="button"
              aria-pressed={store.viewerEntryMode === modeId}
              onclick={() =>
                (store.viewerEntryMode = modeId as 'first-visit' | 'in-order' | 'custom')}
            >
              {modeLabel}
            </button>
          {/each}
        </div>

        {#if store.viewerEntryMode === 'custom'}
          <fieldset class="custom-watched-list">
            <legend>Earlier episodes this viewer already watched</legend>
            {#each earlierEpisodes as earlier (earlier.id)}
              <label class="ss-check">
                <input
                  type="checkbox"
                  checked={store.viewerEntryCustomIds.includes(earlier.id)}
                  onchange={() => toggleCustomWatched(earlier.id)}
                />
                <span>EP{String(earlier.order).padStart(2, '0')} · {earlier.title}</span>
              </label>
            {:else}
              <p class="ss-muted">This is the first episode in the season.</p>
            {/each}
          </fieldset>
        {/if}

        {#if !viewerEntry.mappingKnown}
          <p class="ss-flag">
            <strong>Concept prerequisites unknown:</strong> No explicit concept-introduction mappings
            are recorded for this episode yet. Missing mappings mean unknown — not verified standalone
            readiness.
          </p>
        {:else}
          <p class="exposure-note">
            Prior exposure indicates the viewer encountered an earlier episode; it never proves
            comprehension.
          </p>

          {#if viewerEntry.coveredConcepts.length}
            <div class="concept-group">
              <h5>Prior exposure covered ({viewerEntry.coveredConcepts.length})</h5>
              <ul>
                {#each viewerEntry.coveredConcepts as item (item.conceptId)}
                  <li>
                    <strong dir="auto">{item.label}</strong>
                    <small>
                      From EP{String(item.introducedInEpisodeOrder).padStart(2, '0')} ·
                      {item.introducedInEpisodeTitle}
                    </small>
                  </li>
                {/each}
              </ul>
            </div>
          {/if}

          {#if viewerEntry.missingConcepts.length}
            <div class="concept-group missing">
              <h5>
                Missing context &amp; recap suggestions ({viewerEntry.missingConcepts.length})
              </h5>
              {#each viewerEntry.missingConcepts as item (item.conceptId)}
                <article class="recap-card">
                  <div class="recap-card-head">
                    <strong dir="auto">{item.label}</strong>
                    <button
                      type="button"
                      class="text-button"
                      onclick={() => store.selectEpisode(item.introducedInEpisodeId)}
                    >
                      Origin: EP{String(item.introducedInEpisodeOrder).padStart(2, '0')}
                    </button>
                  </div>
                  <small>
                    Introduced in EP{String(item.introducedInEpisodeOrder).padStart(2, '0')} ·
                    {item.introducedInEpisodeTitle}
                    {#if item.introducedInBeatId}
                      (<code class="ss-id">{item.introducedInBeatId}</code>)
                    {/if}
                  </small>
                  <label class="ss-field">
                    Short recap suggestion (editable · non-binding)
                    <textarea
                      rows="2"
                      dir="auto"
                      value={recapValue(selectedEpisode.id, item.conceptId, item.recapHint)}
                      oninput={(e) =>
                        setRecap(selectedEpisode.id, item.conceptId, e.currentTarget.value)}
                    ></textarea>
                  </label>
                </article>
              {/each}
              <p class="recap-boundary">
                A recap suggestion helps viewer orientation only. It cannot satisfy a hard
                prerequisite, validate a source, unlock content, or edit Script.
              </p>
            </div>
          {:else if viewerEntry.coveredConcepts.length > 0}
            <p class="ss-muted">
              No missing mapped concepts along this path — redundant recap suggestions were removed.
            </p>
          {:else}
            <p class="ss-muted">
              Entry point: no earlier concepts are mapped as prerequisites for this episode.
            </p>
          {/if}
        {/if}

        {#if viewerEntry.upstreamIssues.length}
          <div
            class="ss-warning-card blocking"
            aria-label="Upstream evidence and continuity issues"
          >
            <strong>
              Upstream issues remain active regardless of viewing order ({viewerEntry.upstreamIssues
                .length})
            </strong>
            {#each viewerEntry.upstreamIssues as up (`${up.episodeId}:${up.code}`)}
              <div class="upstream-issue-row">
                <p>
                  <strong>EP{String(up.episodeOrder).padStart(2, '0')} · {up.episodeTitle}:</strong>
                  {up.title} — {up.explanation}
                </p>
                <div class="ss-actions">
                  {#if up.researchReferenceIds[0]}
                    <button
                      type="button"
                      class="button"
                      onclick={() => store.inspectReference(up.researchReferenceIds[0])}
                    >
                      Inspect source ({up.researchReferenceIds[0]})
                    </button>
                  {/if}
                  <button
                    type="button"
                    class="text-button"
                    onclick={() => {
                      store.selectEpisode(up.episodeId);
                      store.navigate('episodes');
                    }}
                  >
                    Open EP{String(up.episodeOrder).padStart(2, '0')}
                  </button>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </section>
    {:else}
      <p class="ss-empty">
        {store.invalidEpisodeRequested
          ? `Requested episode "${store.invalidEpisodeRequested}" is unavailable. Select an episode from the sequence.`
          : 'Add or select an episode to inspect its contribution and viewer entry context.'}
      </p>
    {/if}
  </aside>
</div>

<!-- Series Blueprint & Audience Foundation -->
<div class="ss-grid foundations ss-section-gap">
  <section class="panel ss-panel">
    <div class="ss-heading">
      <div>
        <span class="eyebrow">01 · FOUNDATION</span>
        <h2>Series blueprint</h2>
      </div>
      <button
        class="button"
        onclick={() =>
          edit('blueprint', store.blueprint.id, 'Edit series blueprint', [
            { key: 'premise', label: 'Premise' },
            { key: 'valueProposition', label: 'Value proposition' },
            { key: 'includedTopics', label: 'Included topics', list: true },
            { key: 'excludedTopics', label: 'Excluded topics', list: true },
            { key: 'depth', label: 'Depth' },
            { key: 'boundaries', label: 'Scope boundaries' },
            { key: 'researchRequirements', label: 'Research requirements' },
            { key: 'editorialConstraints', label: 'Editorial constraints' },
          ])}>Edit blueprint</button
      >
    </div>
    <h3>Premise</h3>
    <p dir="auto">{store.blueprint.premise}</p>
    <h3>Distinct value</h3>
    <p dir="auto">{store.blueprint.valueProposition}</p>
    <div class="scope-grid">
      <div>
        <h3>Included scope</h3>
        <ul>
          {#each store.blueprint.includedTopics as topic, index (index)}<li dir="auto">
              {topic}
            </li>{/each}
        </ul>
      </div>
      <div>
        <h3>Outside the scope</h3>
        <ul>
          {#each store.blueprint.excludedTopics as topic, index (index)}<li dir="auto">
              {topic}
            </li>{/each}
        </ul>
      </div>
    </div>
    <details>
      <summary>Depth, boundaries &amp; evidence requirements</summary>
      <p dir="auto">{store.blueprint.depth}</p>
      <p dir="auto">{store.blueprint.boundaries}</p>
      <p dir="auto">{store.blueprint.researchRequirements}</p>
      <p dir="auto">{store.blueprint.editorialConstraints}</p>
    </details>
  </section>
  <section class="panel ss-panel">
    <div class="ss-heading">
      <div>
        <span class="eyebrow">02 · AUDIENCE &amp; READINESS</span>
        <h2>Audience profile &amp; season health</h2>
      </div>
      <button
        class="button"
        onclick={() =>
          edit('audience', store.audience.id, 'Edit audience profile', [
            { key: 'profile', label: 'Audience profile' },
            { key: 'priorKnowledge', label: 'Prior knowledge' },
            { key: 'needs', label: 'Audience needs' },
            { key: 'outcomes', label: 'Desired outcomes', list: true },
            { key: 'expectations', label: 'Audience expectations' },
          ])}>Edit audience</button
      >
    </div>
    <h3 dir="auto">{store.audience.profile}</h3>
    <p dir="auto">{store.audience.priorKnowledge}</p>
    <p dir="auto">{store.audience.needs}</p>
    <div class="health-row">
      <span>Planning completeness</span><progress max="100" value={planning}></progress><strong
        >{planning}%</strong
      >
    </div>
    <div class="health-row">
      <span>Script eligibility</span><progress
        max={Math.max(1, store.episodes.length)}
        value={ready}
      ></progress><strong>{ready}/{store.episodes.length}</strong>
    </div>
    <div class="health-row">
      <span>Reviewed canon</span><progress
        max={Math.max(1, store.entries.length)}
        value={store.entries.filter((c) => c.approval === 'approved' && !c.needsReview).length}
      ></progress><strong
        >{store.entries.filter((c) => c.approval === 'approved' && !c.needsReview).length}/{store
          .entries.length}</strong
      >
    </div>
    <p>
      {store.issues.filter((i) => i.severity === 'blocking').length} blocking continuity findings · {store.setups.filter(
        (s) => s.status === 'open',
      ).length} open narrative promises
    </p>
    <div class="ss-actions">
      <button class="button" onclick={() => store.checkContinuity()}>Check continuity</button
      ><button class="button" onclick={() => store.previewImpact('season', store.seasonId)}
        >Preview season impact</button
      >
      <button class="button" onclick={() => store.navigate('bible')}>Inspect series canon</button>
      <button class="button" onclick={() => store.navigate('arc-timeline')}
        >Open arc timeline</button
      >
    </div>
  </section>
</div>

<section class="panel ss-panel ss-section-gap">
  <div class="ss-heading">
    <div>
      <h2>Identity &amp; change history</h2>
      <p>
        {store.series.domain} · {store.series.category} · {store.series.format} · {store.series
          .language}
      </p>
    </div>
    <button
      class="button"
      onclick={() =>
        edit('series', store.seriesId, 'Edit series identity', [
          { key: 'title', label: 'Series title' },
          { key: 'description', label: 'Description' },
          { key: 'category', label: 'Category' },
          { key: 'domain', label: 'Domain' },
          { key: 'format', label: 'Format' },
          { key: 'language', label: 'Language' },
          { key: 'platforms', label: 'Platforms', list: true },
          { key: 'tags', label: 'Tags', list: true },
        ])}>Edit identity</button
    >
  </div>
  <details>
    <summary
      >{store.revisions.length} preserved revisions · {store.proposals.filter(
        (p) => p.status === 'pending',
      ).length} pending proposals</summary
    >
    <div class="ss-list ss-section-gap">
      {#each store.proposals.filter((p) => p.status === 'pending' || p.status === 'approved') as p (p.id)}
        <button class="thread-link" onclick={() => store.openProposal(p.id)}>
          <span>
            <strong>{p.summary}</strong>
            <small>{p.status} · base revision {p.baseRevision}</small>
          </span>
          <Icon name="right" size={14} />
        </button>
      {/each}
      {#each [...store.revisions].reverse().slice(0, 12) as revision (revision.id)}
        <article class="ss-record">
          <h3>{revision.summary}</h3>
          <small>
            {revision.targetKind} · r{revision.previousRevision} → r{revision.revision} · {revision.actor}
            · {revision.at}
          </small>
          <details>
            <summary>Before / after revision</summary>
            <pre class="ss-json">{JSON.stringify(
                { before: revision.before, after: revision.after },
                null,
                2,
              )}</pre>
          </details>
          <button class="text-button" onclick={() => store.restoreRevision(revision.id)}>
            Propose restore as new revision
          </button>
        </article>
      {/each}
    </div>
  </details>
</section>

{#if editor}
  {#key editor.targetId}
    <SeriesEditDialog {store} {...editor} onclose={() => (editor = null)} />
  {/key}
{/if}

<style>
  .builder-intro {
    margin: 4px 0 14px;
  }
  .promise-strip {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
    gap: 14px;
    border-inline-start: 3px solid #6cdec9;
    background: #12272c;
    margin-bottom: 16px;
  }
  .promise-main {
    flex: 1;
    min-width: 240px;
  }
  .promise-statement {
    font-size: 14px;
    font-weight: 550;
    color: #e4f3ef;
    margin: 8px 0 6px;
    line-height: 1.55;
  }
  .season-obj-line {
    font-size: 11px;
    color: var(--muted);
  }
  .builder-sequence-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 355px;
    gap: 16px;
    align-items: start;
  }
  .sequence-panel {
    min-width: 0;
  }
  .inspector-drawer-btn {
    display: none;
  }
  .reorder-preview-box {
    border: 1px solid #3c6c62;
    background: #122a2a;
    border-radius: 8px;
    padding: 12px;
    margin-bottom: 14px;
  }
  .reorder-preview-box.has-risk {
    border-color: var(--ss-amber-border, #635334);
    background: var(--ss-amber-bg, #2c261b);
  }
  .reorder-preview-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
  }
  .reorder-preview-head p {
    font-size: 11px;
    color: var(--muted);
    margin-top: 4px;
  }
  .reorder-warnings {
    margin: 10px 0 0;
    padding-inline-start: 18px;
    font-size: 11px;
    color: #e2bd73;
  }
  .reorder-warnings small {
    display: block;
    color: var(--muted);
  }
  .episode-cards {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }
  .episode-card {
    border: 1px solid var(--border);
    background: #0f212b;
    border-radius: 8px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .episode-card.selected {
    border-color: #6cdec9;
    background: #132c30;
  }
  .episode-card.locked-card {
    border-color: var(--ss-lavender-border, #5c4b7b);
  }
  .episode-card.drag-over {
    outline: 2px dashed #6cdec9;
  }
  .episode-open {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    text-align: start;
    padding: 12px;
    gap: 7px;
    width: 100%;
    flex: 1;
    background: transparent;
  }
  .episode-thumb {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    padding: 6px 8px;
    border-radius: 5px;
    background: #0b1922;
    border: 1px solid #20343e;
  }
  .episode-thumb.locked-thumb {
    background: #221c30;
    border-color: #554572;
  }
  .episode-number {
    font-size: 10px;
    font-weight: 650;
    letter-spacing: 1px;
    color: #84d3c5;
  }
  .episode-open h3 {
    font-size: 13px;
    line-height: 1.45;
  }
  .ep-contribution {
    font-size: 10px;
    color: #93c4bb;
  }
  .ep-question {
    color: var(--muted);
    font-size: 11px;
    line-height: 1.55;
    flex: 1;
  }
  .ep-dep-cues {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-top: 2px;
  }
  .dep-cue {
    font-size: 9px;
    padding: 2px 6px;
    border-radius: 4px;
    background: #152b34;
    border: 1px solid #2a4752;
    color: #a6c9d4;
  }
  .dep-cue.feeds {
    color: #99d4c4;
    border-color: #2f5b53;
  }
  .episode-open small {
    font-size: 10px;
    color: var(--muted);
  }
  .episode-order {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-top: 1px solid var(--border);
    padding: 5px 8px;
    font-size: 10px;
    color: var(--muted);
  }
  .order-controls {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .sequence-empty {
    grid-column: 1 / -1;
  }
  .builder-inspector {
    display: grid;
    gap: 10px;
    min-width: 0;
  }
  .inspector-header {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 8px;
  }
  .inspector-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  .inspector-copy {
    font-size: 11px;
    color: #b7ccd5;
    line-height: 1.6;
  }
  .viewer-entry-panel {
    border-top: 1px solid var(--border);
    padding-top: 12px;
    margin-top: 4px;
    display: grid;
    gap: 9px;
  }
  .viewer-entry-panel h4 {
    font-size: 12px;
    margin: 0;
  }
  .viewer-mode-tabs {
    margin-bottom: 2px;
  }
  .custom-watched-list {
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 8px 10px;
    display: grid;
    gap: 6px;
    font-size: 11px;
  }
  .custom-watched-list legend {
    font-size: 10px;
    color: var(--muted);
    padding: 0 4px;
  }
  .exposure-note,
  .recap-boundary {
    font-size: 10px;
    color: var(--muted);
    line-height: 1.55;
  }
  .concept-group h5 {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    color: #93c4bb;
    margin: 0 0 6px;
  }
  .concept-group.missing h5 {
    color: #e2bd73;
  }
  .concept-group ul {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 5px;
  }
  .concept-group li {
    padding: 7px 9px;
    border-radius: 6px;
    border: 1px solid #2a4745;
    background: #102427;
    font-size: 11px;
  }
  .concept-group li small {
    display: block;
    color: var(--muted);
    font-size: 10px;
  }
  .recap-card {
    padding: 9px;
    border-radius: 6px;
    border: 1px solid #594b2d;
    background: #231f16;
    display: grid;
    gap: 6px;
    margin-bottom: 6px;
  }
  .recap-card-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
    font-size: 11px;
  }
  .recap-card small {
    font-size: 10px;
    color: var(--muted);
  }
  .upstream-issue-row {
    display: grid;
    gap: 6px;
    padding-top: 6px;
    border-top: 1px solid #513740;
  }
  .foundations p {
    color: var(--muted);
    font-size: 12px;
    line-height: 1.75;
    margin: 6px 0 12px;
  }
  .scope-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }
  .scope-grid ul {
    padding: 6px 0 8px 17px;
    color: var(--muted);
    font-size: 11px;
    line-height: 1.8;
  }
  .health-row {
    display: grid;
    grid-template-columns: 135px 1fr 44px;
    gap: 10px;
    align-items: center;
    margin: 12px 0;
    font-size: 11px;
  }
  .health-row progress {
    width: 100%;
    height: 6px;
    accent-color: #6cdec9;
  }
  .health-row strong {
    text-align: end;
  }
  .thread-link {
    display: flex;
    align-items: center;
    gap: 12px;
    text-align: start;
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 10px 12px;
    width: 100%;
    color: #c4d5de;
    background: #10232b;
  }
  .thread-link span {
    flex: 1;
    min-width: 0;
  }
  .thread-link small {
    display: block;
    color: var(--muted);
    font-size: 10px;
  }
  .create-strip {
    margin-bottom: 14px;
  }
  @media (max-width: 1380px) {
    .episode-cards {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-width: 1180px) {
    .builder-sequence-layout {
      grid-template-columns: minmax(0, 1fr);
    }
    .inspector-drawer-btn {
      display: inline-flex;
    }
    .builder-inspector {
      display: none;
    }
    .builder-inspector.drawer-open {
      display: grid;
      position: fixed;
      right: 12px;
      top: 64px;
      bottom: 12px;
      width: min(410px, calc(100vw - 24px));
      overflow-y: auto;
      z-index: 52;
      box-shadow: 0 18px 50px #000a;
    }
    .foundations {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 720px) {
    .episode-cards,
    .scope-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
