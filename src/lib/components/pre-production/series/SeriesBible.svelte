<script lang="ts">
  import { tick } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import SeriesEditDialog from './SeriesEditDialog.svelte';
  import { previewChangeImpact } from '$lib/series/domain';
  import type { SeriesStore } from '$lib/series/series.state.svelte';
  import type { CanonApproval, CanonEntry, CanonType, NormativeRule } from '$lib/series/models';

  let { store }: { store: SeriesStore } = $props();
  let editBaseRevision = 0;
  let ruleEditor = $state<{
    kind: 'editorial-rule' | 'visual-rule';
    targetId: string;
    title: string;
    fields: { key: string; label: string; options?: string[] }[];
  } | null>(null);
  const types: CanonType[] = [
    'definition',
    'term',
    'concept',
    'framework',
    'example',
    'editorial-rule',
    'prohibited-framing',
    'visual-motif',
    'narrative-convention',
    'reusable-explanation',
  ];
  const approvals: CanonApproval[] = ['draft', 'proposed', 'approved', 'deprecated'];
  const norms: NormativeRule[] = ['required', 'recommended', 'allowed', 'avoid', 'forbidden'];
  let search = $state('');
  let typeFilter = $state<CanonType | ''>('');
  let approvalFilter = $state<CanonApproval | ''>('');
  let normativeFilter = $state<NormativeRule | ''>('');
  let sort = $state('Title');
  let section = $state('Canon explorer');
  let inspectorTab = $state('Details');
  let inspectorDrawerOpen = $state(false);
  let inspectorOpener: HTMLButtonElement | null = null;
  let formOpen = $state(false);
  let editingId = $state('');
  let title = $state('');
  let entryType = $state<CanonType>('definition');
  let definition = $state('');
  let usageExample = $state('');
  let scope = $state('Series-wide');
  let normative = $state<NormativeRule>('recommended');
  let proposedApproval = $state<CanonApproval>('draft');
  let aliases = $state('');
  let linkedConceptIds = $state<string[]>([]);
  let episodeIds = $state<string[]>([]);
  let researchReferenceIds = $state<string[]>([]);
  let rationale = $state('');
  let comparisonRevisionId = $state('');
  let formSeriesId = $state('');

  let entries = $derived(store.data.canon.filter((entry) => entry.seriesId === store.series.id));
  let allEpisodes = $derived(
    store.data.episodes.filter((episode) => episode.seriesId === store.series.id),
  );
  let seriesSeasons = $derived(
    store.data.seasons
      .filter((s) => s.seriesId === store.series.id)
      .toSorted((a, b) => a.order - b.order),
  );

  function liveLinkedEpisodeIds(entry: CanonEntry): string[] {
    const ids = new Set<string>(entry.episodeIds);
    for (const ep of allEpisodes) {
      if (ep.canonEntryIds.includes(entry.id)) ids.add(ep.id);
    }
    return [...ids];
  }

  let visible = $derived(
    entries
      .filter(
        (entry) =>
          (!typeFilter || entry.type === typeFilter) &&
          (!approvalFilter || entry.approval === approvalFilter) &&
          (!normativeFilter || entry.normative === normativeFilter) &&
          `${entry.id} ${entry.title} ${entry.definition} ${entry.aliases.join(' ')}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      )
      .toSorted((a, b) =>
        sort === 'Revision'
          ? b.revision - a.revision
          : sort === 'Type'
            ? a.type.localeCompare(b.type) || a.title.localeCompare(b.title)
            : a.title.localeCompare(b.title),
      ),
  );
  let selected = $derived(
    entries.find((entry) => entry.id === store.selectedCanonId) ?? entries[0],
  );
  let selectedImpact = $derived.by(() => {
    if (!selected) return null;
    try {
      return previewChangeImpact(store.data, 'canon', selected.id, store.research);
    } catch {
      return null;
    }
  });
  let selectedImpactBySeason = $derived.by(() => {
    if (!selectedImpact) return [];
    const groups = new Map<
      string,
      { seasonId: string; title: string; order: number; episodes: typeof allEpisodes }
    >();
    for (const epId of selectedImpact.episodeIds) {
      const ep = allEpisodes.find((e) => e.id === epId);
      if (!ep) continue;
      const season = seriesSeasons.find((s) => s.id === ep.seasonId);
      let group = groups.get(ep.seasonId);
      if (!group) {
        group = {
          seasonId: ep.seasonId,
          title: season?.title ?? ep.seasonId,
          order: season?.order ?? 99,
          episodes: [],
        };
        groups.set(ep.seasonId, group);
      }
      group.episodes.push(ep);
    }
    return [...groups.values()]
      .map((g) => ({ ...g, episodes: g.episodes.toSorted((a, b) => a.order - b.order) }))
      .toSorted((a, b) => a.order - b.order);
  });
  let selectedAlerts = $derived(
    selected ? store.issues.filter((issue) => issue.canonEntryIds.includes(selected.id)) : [],
  );
  let blueprint = $derived(store.data.blueprints.find((item) => item.seriesId === store.series.id));
  let audience = $derived(store.data.audiences.find((item) => item.seriesId === store.series.id));
  let promise = $derived(store.data.promises.find((item) => item.seriesId === store.series.id));
  let references = $derived(
    store.data.researchReferences.filter((reference) => reference.seriesId === store.series.id),
  );
  let history = $derived(
    store.data.revisions
      .filter(
        (revision) =>
          revision.seriesId === store.series.id &&
          revision.targetKind === 'canon' &&
          revision.targetId === selected?.id,
      )
      .toSorted((a, b) => b.revision - a.revision),
  );
  let proposals = $derived(
    store.data.proposals.filter(
      (proposal) =>
        proposal.seriesId === store.series.id &&
        proposal.targetKind === 'canon' &&
        proposal.targetId === selected?.id,
    ),
  );
  let selectedRevision = $derived(
    history.find((revision) => revision.id === comparisonRevisionId) ?? history[0],
  );

  function label(value: string) {
    return value
      .split('-')
      .map((word) => word[0]?.toUpperCase() + word.slice(1))
      .join(' ');
  }

  function addEntry() {
    editingId = '';
    title = '';
    entryType = 'definition';
    definition = '';
    usageExample = '';
    scope = 'Series-wide';
    normative = 'recommended';
    proposedApproval = 'draft';
    aliases = '';
    linkedConceptIds = [];
    episodeIds = [];
    researchReferenceIds = [];
    rationale = '';
    formSeriesId = store.series.id;
    formOpen = true;
    void tick().then(() =>
      document.querySelector<HTMLInputElement>('[aria-label="Canon entry title"]')?.focus(),
    );
  }

  function edit(entry: CanonEntry) {
    editBaseRevision = entry.revision;
    editingId = entry.id;
    title = entry.title;
    entryType = entry.type;
    definition = entry.definition;
    usageExample = entry.usageExample;
    scope = entry.scope;
    normative = entry.normative;
    proposedApproval = entry.approval;
    aliases = entry.aliases.join(', ');
    linkedConceptIds = [...entry.linkedConceptIds];
    episodeIds = [...entry.episodeIds];
    researchReferenceIds = [...entry.researchReferenceIds];
    rationale = '';
    formSeriesId = store.series.id;
    formOpen = true;
    void tick().then(() =>
      document.querySelector<HTMLInputElement>('[aria-label="Canon entry title"]')?.focus(),
    );
  }

  function submit(previewOnly = false) {
    if (editingId && store.entries.find((e) => e.id === editingId)?.revision !== editBaseRevision) {
      store.notify(
        'This canon entry changed while the form was open. Reopen it against the current revision.',
      );
      return;
    }
    if (formSeriesId !== store.series.id) {
      store.notify('Series context changed. Open a fresh entry form for this series.');
      return;
    }
    if (!title.trim() || !definition.trim() || !scope.trim()) {
      store.notify('A title, canonical definition, and scope are required.');
      return;
    }
    const changes: Omit<CanonEntry, 'id' | 'seriesId' | 'revision' | 'needsReview'> = {
      title: title.trim(),
      type: entryType,
      definition: definition.trim(),
      usageExample: usageExample.trim(),
      scope: scope.trim(),
      normative,
      approval: editingId ? proposedApproval : 'draft',
      aliases: [
        ...new Set(
          aliases
            .split(',')
            .map((value) => value.trim())
            .filter(Boolean),
        ),
      ],
      linkedConceptIds: [...linkedConceptIds],
      episodeIds: [...episodeIds],
      researchReferenceIds: [...researchReferenceIds],
    };
    if (editingId) {
      if (previewOnly) {
        const ok = store.stageDraftPreview(
          'canon',
          editingId,
          changes,
          `Update canon: ${title.trim()}`,
          rationale.trim() || 'Editor-proposed canonical knowledge update.',
        );
        if (ok) formOpen = false;
      } else {
        const id = store.proposeEdit(
          'canon',
          editingId,
          changes,
          `Update canon: ${title.trim()}`,
          rationale.trim() || 'Editor-proposed canonical knowledge update.',
        );
        if (id) {
          formOpen = false;
          store.openProposal(id);
        }
      }
    } else {
      store.addCanon(changes);
      formOpen = false;
    }
  }

  function inspect(entry: CanonEntry) {
    store.selectCanon(entry.id);
    inspectorTab = 'Details';
    comparisonRevisionId = '';
  }

  function openInspectorDrawer(trigger?: HTMLButtonElement | null) {
    inspectorOpener = trigger ?? null;
    inspectorDrawerOpen = true;
    void tick().then(() =>
      document
        .querySelector<HTMLButtonElement>('[aria-label="Close canon inspector"]')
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

<section class="series-bible" aria-label="Living Series Bible">
  <header class="ss-heading">
    <div>
      <span class="eyebrow">EDITORIAL CANON · VERSIONED KNOWLEDGE</span>
      <h2>Which definition or editorial rule applies, and who would be affected by a revision?</h2>
      <p class="ss-muted">
        Editorial approval and usage rules remain independent. No bulk replacement of existing
        scripts occurs on revision.
      </p>
    </div>
    <div class="ss-actions">
      <button
        class="button inspector-drawer-btn"
        onclick={(e) => openInspectorDrawer(e.currentTarget)}
      >
        <Icon name="panel" size={14} />Inspect selected entry
      </button>
      <button class="button primary" onclick={addEntry}>
        <Icon name="plus" size={15} />Add draft entry
      </button>
    </div>
  </header>

  <section class="panel ss-panel bible-foundation" aria-label="Shared series foundation">
    <div>
      <h3>Premise &amp; core promise</h3>
      <p dir="auto">{blueprint?.premise ?? store.series.description}</p>
      <strong dir="auto">{promise?.text ?? 'Define the series promise in Builder.'}</strong>
      <p class="ss-muted" dir="auto">
        Positioning: {blueprint?.valueProposition ?? 'Not yet defined'}
      </p>
    </div>
    <div>
      <span class="tag">Promise: {promise?.status ?? 'draft'}</span>
      <h4>Audience value</h4>
      <p dir="auto">{audience?.profile ?? 'Audience not yet defined.'}</p>
      <p class="ss-muted" dir="auto">{audience?.needs ?? ''}</p>
      <button class="text-button" onclick={() => store.navigate('builder')}>
        Inspect shared blueprint<Icon name="right" size={13} />
      </button>
    </div>
  </section>

  <div class="ss-tabs bible-sections" aria-label="Bible sections">
    {#each ['Canon explorer', 'Editorial standards', 'Visual conventions'] as tab (tab)}
      <button
        class:active={section === tab}
        aria-pressed={section === tab}
        onclick={() => (section = tab)}>{tab}</button
      >
    {/each}
  </div>

  {#if section === 'Editorial standards'}
    <section class="standards-grid" aria-label="Audience, format, evidence and editorial standards">
      {#each store.data.editorialRules.filter((rule) => rule.seriesId === store.series.id) as rule (rule.id)}
        <article class="panel ss-panel">
          <div class="ss-actions">
            <span class="tag">{label(rule.category)}</span>
            <span class="ss-status" class:approved={rule.approval === 'approved'}>
              Approval: {label(rule.approval)}
            </span>
            <span class="rule-strength" class:forbidden={rule.normative === 'forbidden'}>
              Rule: {label(rule.normative)}
            </span>
          </div>
          <h3 dir="auto">{rule.title}</h3>
          <p dir="auto">{rule.text}</p>
          <small class="ss-muted">
            <code class="ss-id">{rule.id}</code> · revision {rule.revision}
          </small>
          <button
            class="text-button"
            onclick={() =>
              (ruleEditor = {
                kind: 'editorial-rule',
                targetId: rule.id,
                title: 'Edit editorial standard',
                fields: [
                  { key: 'title', label: 'Rule title' },
                  { key: 'text', label: 'Editorial standard' },
                  {
                    key: 'category',
                    label: 'Category',
                    options: ['audience', 'format', 'evidence', 'editorial'],
                  },
                  { key: 'normative', label: 'Normative strength', options: norms },
                  { key: 'approval', label: 'Editorial approval', options: approvals },
                ],
              })}>Propose rule edit<Icon name="right" size={12} /></button
          >
        </article>
      {:else}
        <p class="ss-empty">No editorial standards have been recorded.</p>
      {/each}
    </section>
    <p class="policy-note">
      Evidence standards are editorial expectations. Research Lab owns claim validation and source
      verification.
    </p>
  {:else if section === 'Visual conventions'}
    <section class="standards-grid" aria-label="Visual style rules">
      {#each store.data.visualRules.filter((rule) => rule.seriesId === store.series.id) as rule (rule.id)}
        <article class="panel ss-panel">
          <span class="ss-status" class:approved={rule.approval === 'approved'}>
            Approval: {label(rule.approval)}
          </span>
          <h3 dir="auto">{rule.title}</h3>
          <p dir="auto">{rule.text}</p>
          <p class="ss-muted" dir="auto">Motif: {rule.motif}</p>
          <small class="ss-muted">
            <code class="ss-id">{rule.id}</code> · revision {rule.revision}
          </small>
          <button
            class="text-button"
            onclick={() =>
              (ruleEditor = {
                kind: 'visual-rule',
                targetId: rule.id,
                title: 'Edit visual convention',
                fields: [
                  { key: 'title', label: 'Convention title' },
                  { key: 'text', label: 'Visual standard' },
                  { key: 'motif', label: 'Visual motif' },
                  { key: 'approval', label: 'Editorial approval', options: approvals },
                ],
              })}>Propose visual edit</button
          >
        </article>
      {:else}
        <p class="ss-empty">No visual conventions have been recorded.</p>
      {/each}
    </section>
  {:else}
    <div class="bible-layout">
      <section class="panel canon-explorer" aria-label="Canonical knowledge explorer">
        <div class="explorer-toolbar">
          <label class="search-field">
            <Icon name="search" size={15} />
            <input
              aria-label="Search Bible entries"
              placeholder="Search definitions, aliases, IDs…"
              bind:value={search}
            />
          </label>
          <span class="ss-muted">{visible.length} / {entries.length} entries</span>
        </div>
        <div class="explorer-filters">
          <label>
            Type
            <select
              class="compact-select"
              aria-label="Filter canon by type"
              bind:value={typeFilter}
            >
              <option value="">All types</option>
              {#each types as type (type)}
                <option value={type}>{label(type)}</option>
              {/each}
            </select>
          </label>
          <label>
            Editorial approval
            <select
              class="compact-select"
              aria-label="Filter canon by approval"
              bind:value={approvalFilter}
            >
              <option value="">All approvals</option>
              {#each approvals as approval (approval)}
                <option value={approval}>{label(approval)}</option>
              {/each}
            </select>
          </label>
          <label>
            Usage rule
            <select
              class="compact-select"
              aria-label="Filter canon by normative rule"
              bind:value={normativeFilter}
            >
              <option value="">All rule strengths</option>
              {#each norms as norm (norm)}
                <option value={norm}>{label(norm)}</option>
              {/each}
            </select>
          </label>
          <label>
            Sort
            <select class="compact-select" aria-label="Sort Bible entries" bind:value={sort}>
              <option>Title</option>
              <option>Revision</option>
              <option>Type</option>
            </select>
          </label>
        </div>
        <div class="ss-table-scroll">
          <table class="ss-table canon-table">
            <caption class="visually-hidden">
              Canonical editorial knowledge for {store.series.title}
            </caption>
            <thead>
              <tr>
                <th scope="col">Entry</th>
                <th scope="col">Approval</th>
                <th scope="col">Usage rule</th>
                <th scope="col">Live episode uses</th>
                <th scope="col">Rev</th>
              </tr>
            </thead>
            <tbody>
              {#each visible as entry (entry.id)}
                {@const liveUses = liveLinkedEpisodeIds(entry)}
                {@const lockedCount = liveUses.filter(
                  (id) => allEpisodes.find((e) => e.id === id)?.status === 'locked',
                ).length}
                <tr class:selected={selected?.id === entry.id}>
                  <th scope="row">
                    <button
                      class="entry-title"
                      dir="auto"
                      aria-label={`Inspect canon ${entry.title}`}
                      onclick={() => inspect(entry)}>{entry.title}</button
                    >
                    <small>{label(entry.type)} · <code class="ss-id">{entry.id}</code></small>
                    {#if entry.needsReview}
                      <span class="ss-status warning">Review required</span>
                    {/if}
                  </th>
                  <td>
                    <span class="ss-status" class:approved={entry.approval === 'approved'}>
                      {label(entry.approval)}
                    </span>
                  </td>
                  <td>
                    <span class="rule-strength" class:forbidden={entry.normative === 'forbidden'}>
                      {label(entry.normative)}
                    </span>
                  </td>
                  <td>
                    {liveUses.length}
                    {#if lockedCount}
                      <small class="locked-inline">({lockedCount} protected)</small>
                    {/if}
                  </td>
                  <td>r{entry.revision}</td>
                </tr>
              {:else}
                <tr>
                  <td colspan="5">
                    <div class="ss-empty">
                      No entries match these filters.
                      <button
                        class="text-button"
                        onclick={() => {
                          search = '';
                          typeFilter = '';
                          approvalFilter = '';
                          normativeFilter = '';
                        }}>Clear filters</button
                      >
                    </div>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <p class="approval-explanation">
          Editorial approval and usage rule are separate. An approved prohibition such as
          “Guaranteed productivity” still forbids that framing.
        </p>
      </section>

      {#if inspectorDrawerOpen}
        <div class="ss-drawer-backdrop" role="presentation" onclick={closeInspectorDrawer}></div>
      {/if}
      {#if selected}
        <aside
          class="panel canon-inspector"
          class:drawer-open={inspectorDrawerOpen}
          aria-label="Canon entry inspector"
        >
          <header>
            <div class="inspector-top">
              <span class="eyebrow">CANON RECORD · REVISION {selected.revision}</span>
              {#if inspectorDrawerOpen}
                <button
                  type="button"
                  class="icon-button"
                  aria-label="Close canon inspector"
                  onclick={closeInspectorDrawer}
                >
                  <Icon name="x" size={16} />
                </button>
              {/if}
            </div>
            <h3 dir="auto">{selected.title}</h3>
            <div class="ss-actions">
              <span class="ss-status" class:approved={selected.approval === 'approved'}>
                Approval: {label(selected.approval)}
              </span>
              <span class="rule-strength" class:forbidden={selected.normative === 'forbidden'}>
                Usage rule: {label(selected.normative)}
              </span>
            </div>
          </header>

          <div class="ss-tabs inspector-tabs" aria-label="Canon inspector sections">
            {#each ['Details', 'Impact', 'Research', 'History', 'Proposals'] as tab (tab)}
              <button
                class:active={inspectorTab === tab}
                aria-pressed={inspectorTab === tab}
                onclick={() => (inspectorTab = tab)}
              >
                {tab}
                {#if tab === 'Impact' && selectedImpact}
                  <span>{selectedImpact.episodeIds.length}</span>
                {:else if tab === 'Proposals' && proposals.length}
                  <span>{proposals.length}</span>
                {/if}
              </button>
            {/each}
          </div>

          <div class="inspector-body">
            {#if selectedAlerts.length}
              <div class="bible-alerts" aria-label="Canon alerts and review suggestions">
                {#each selectedAlerts as alert (alert.id)}
                  <article class="ss-warning-card" class:blocking={alert.severity === 'blocking'}>
                    <strong>
                      {alert.code === 'terminology-overlap'
                        ? 'Review suggestion · Terminology overlap'
                        : alert.title}
                    </strong>
                    <p dir="auto">{alert.explanation}</p>
                    {#if alert.matchedField && alert.matchedExcerpt}
                      <p class="matched-passage" dir="auto">
                        <strong>Matched passage ({alert.matchedField}):</strong>
                        “{alert.matchedExcerpt}”
                      </p>
                    {/if}
                    <small>
                      Evidence: {alert.evidenceLocation ?? alert.id} · Next: {alert.suggestedAction}
                    </small>
                  </article>
                {/each}
              </div>
            {/if}

            {#if inspectorTab === 'Details'}
              <h4>Canonical definition</h4>
              <p dir="auto">{selected.definition}</p>
              <h4>Usage example</h4>
              <p dir="auto">{selected.usageExample || 'No usage example recorded.'}</p>
              <h4>Scope &amp; synonyms</h4>
              <p dir="auto">
                {selected.scope} · Synonyms: {selected.aliases.join(', ') || 'None recorded'}
              </p>

              <!-- Live Cross-Season Impact Summary -->
              {#if selectedImpact}
                <section class="inline-impact-card" aria-label="Affected seasons summary">
                  <div class="inline-impact-head">
                    <h4>Affected across seasons</h4>
                    <strong>
                      {selectedImpact.episodeIds.length} episodes
                      {#if selectedImpactBySeason.length > 1}
                        ({selectedImpactBySeason.map((g) => g.episodes.length).join(' + ')})
                      {/if}
                    </strong>
                  </div>
                  {#if selectedImpact.lockedEpisodeIds.length}
                    <span class="ss-protected">
                      Includes {selectedImpact.lockedEpisodeIds.length} locked episode (overlapping subset
                      — never auto-rewritten)
                    </span>
                  {/if}
                  <div class="season-pills">
                    {#each selectedImpactBySeason as group (group.seasonId)}
                      <span>
                        {group.title}: <strong>{group.episodes.length}</strong>
                      </span>
                    {:else}
                      <span class="ss-muted">No episodes explicitly linked yet.</span>
                    {/each}
                  </div>
                  <div class="ss-actions">
                    <button type="button" class="button" onclick={() => (inspectorTab = 'Impact')}>
                      Inspect affected rows
                    </button>
                    <button
                      type="button"
                      class="button"
                      onclick={() => store.previewImpact('canon', selected.id)}
                    >
                      Open full impact preview
                    </button>
                  </div>
                </section>
              {/if}

              <h4>Cross references</h4>
              {#each selected.linkedConceptIds as id (id)}
                {@const concept = entries.find((entry) => entry.id === id)}
                <button
                  class="linked-record"
                  disabled={!concept}
                  onclick={() => concept && inspect(concept)}
                >
                  <span dir="auto">{concept?.title ?? 'Missing canon reference'}</span>
                  <small class="ss-id">{id}</small>
                </button>
              {:else}
                <p class="ss-muted">No linked concepts.</p>
              {/each}

              <button class="button primary full-width" onclick={() => edit(selected)}>
                <Icon name="file" size={14} />Propose edit
              </button>
            {:else if inspectorTab === 'Impact'}
              {#if selectedImpact}
                <p class="ss-muted">
                  Live cross-season impact for <strong dir="auto">{selected.title}</strong>:
                  <strong>{selectedImpact.episodeIds.length}</strong> total episode(s)
                  {#if selectedImpactBySeason.length > 1}
                    ({selectedImpactBySeason.map((g) => g.episodes.length).join(' + ')} across
                    {selectedImpactBySeason.length} seasons)
                  {/if}
                  {#if selectedImpact.lockedEpisodeIds.length}
                    , including {selectedImpact.lockedEpisodeIds.length} protected (locked) episode in
                    that total.
                  {/if}
                </p>
                {#each selectedImpactBySeason as group (group.seasonId)}
                  <div class="bible-season-group">
                    <h4>{group.title} ({group.episodes.length})</h4>
                    {#each group.episodes as ep (ep.id)}
                      <button
                        class="linked-record"
                        class:locked-row={ep.status === 'locked'}
                        onclick={() => {
                          store.selectEpisode(ep.id);
                          store.navigate('episodes');
                        }}
                      >
                        <span dir="auto">
                          EP{String(ep.order).padStart(2, '0')} · {ep.title}
                        </span>
                        <small>
                          <code class="ss-id">{ep.id}</code> · {ep.status}
                          {ep.status === 'locked' ? ' · protected' : ''}
                        </small>
                      </button>
                    {/each}
                  </div>
                {:else}
                  <p class="ss-muted">No episodes explicitly linked to this canon entry.</p>
                {/each}
                <button
                  type="button"
                  class="button full-width"
                  onclick={() => store.previewImpact('canon', selected.id)}
                >
                  Open shared Change Impact panel
                </button>
              {/if}
            {:else if inspectorTab === 'Research'}
              <p class="ss-muted">
                Research records are read-only. Captured source versions and claim revisions remain
                owned by Research Lab.
              </p>
              {#each selected.researchReferenceIds as id (id)}
                {@const reference = references.find((item) => item.id === id)}
                {#if reference}
                  <article class="research-link">
                    <span class="tag">{reference.reviewState}</span>
                    <h4>{reference.sourceId}</h4>
                    <p>Snapshot: <code class="ss-id">{reference.sourceSnapshotId}</code></p>
                    {#if reference.claimId}
                      <p>
                        Claim: <code class="ss-id">{reference.claimId}</code> · r{reference.claimRevision ??
                          '—'}
                      </p>
                    {/if}
                    {#if reference.evidenceId}
                      <p>Evidence: <code class="ss-id">{reference.evidenceId}</code></p>
                    {/if}
                    <small>Last reviewed: {reference.reviewedAt ?? 'Not reviewed'}</small>
                    <button class="button" onclick={() => store.inspectReference(reference.id)}>
                      Inspect citation &amp; provenance
                    </button>
                  </article>
                {:else}
                  <p class="ss-flag">Missing research reference: {id}</p>
                {/if}
              {:else}
                <p>No research references linked to this canon entry.</p>
              {/each}
            {:else if inspectorTab === 'History'}
              <p class="ss-muted">
                Historical revisions are immutable. Restoring creates a new reviewed revision and
                preserves earlier history.
              </p>
              {#if history.length}
                <label class="ss-field">
                  Compare historical revision
                  <select class="compact-select" bind:value={comparisonRevisionId}>
                    <option value="">Latest recorded revision</option>
                    {#each history as revision (revision.id)}
                      <option value={revision.id}>r{revision.revision} · {revision.summary}</option>
                    {/each}
                  </select>
                </label>
                {#if selectedRevision}
                  {@const beforeEntry = selectedRevision.before as CanonEntry}
                  {@const afterEntry = selectedRevision.after as CanonEntry}
                  <article class="revision-detail">
                    <div class="ss-actions">
                      <span class="tag">
                        r{selectedRevision.previousRevision} → r{selectedRevision.revision}
                      </span>
                      <span class="tag">{selectedRevision.approval}</span>
                    </div>
                    <h4>{selectedRevision.summary}</h4>
                    <small>{selectedRevision.at} · {selectedRevision.actor}</small>
                    <div class="wording-compare">
                      <div class="wording-box before">
                        <span>Before · r{selectedRevision.previousRevision}</span>
                        <p dir="auto">{beforeEntry.definition}</p>
                      </div>
                      <div class="wording-box after">
                        <span>After · r{selectedRevision.revision}</span>
                        <p dir="auto">{afterEntry.definition}</p>
                      </div>
                    </div>
                    <details>
                      <summary>Raw revision payload</summary>
                      <pre class="ss-json">{JSON.stringify(
                          { before: selectedRevision.before, after: selectedRevision.after },
                          null,
                          2,
                        )}</pre>
                    </details>
                    <button
                      class="button"
                      onclick={() => store.restoreRevision(selectedRevision.id)}
                    >
                      <Icon name="refresh" size={13} />Restore content as new revision
                    </button>
                  </article>
                {/if}
              {:else}
                <p>No applied canon revisions yet.</p>
              {/if}
            {:else}
              <p class="ss-muted">
                Inspect proposed wording and affected seasons before approving. Approval and
                application are separate actions.
              </p>
              {#each [...proposals].reverse() as proposal (proposal.id)}
                <article class="proposal-summary">
                  <span class="ss-status {proposal.status}">{proposal.status}</span>
                  <h4>{proposal.summary}</h4>
                  <p dir="auto">{proposal.rationale}</p>
                  <small>Based on r{proposal.baseRevision} · {proposal.actor}</small>
                  <p class="ss-muted">
                    {proposal.impact.episodeIds.length} affected episodes (includes
                    {proposal.impact.lockedEpisodeIds.length} locked)
                  </p>
                  <button class="button" onclick={() => store.openProposal(proposal.id)}>
                    Review proposal &amp; impact
                  </button>
                </article>
              {:else}
                <p>No proposals for this entry.</p>
              {/each}
            {/if}
          </div>
        </aside>
      {:else}
        <section class="panel ss-empty">
          <Icon name="bookmark" size={28} />
          <h3>Start the living canon</h3>
          <p>Add a draft definition or editorial rule.</p>
        </section>
      {/if}
    </div>
  {/if}

  {#if formOpen}
    <section
      class="panel ss-panel canon-form"
      aria-label={editingId ? 'Canon edit proposal' : 'New draft canon entry'}
    >
      <header class="ss-heading">
        <div>
          <span class="eyebrow">
            {editingId ? 'PROPOSED CHANGE · REVIEW REQUIRED' : 'NEW CANON ENTRY · DRAFT'}
          </span>
          <h3>{editingId ? 'Propose a canonical update' : 'Add a draft entry'}</h3>
        </div>
        <button
          class="icon-button"
          aria-label="Close canon form"
          onclick={() => (formOpen = false)}
        >
          <Icon name="x" size={16} />
        </button>
      </header>
      <form
        onsubmit={(event) => {
          event.preventDefault();
          submit(false);
        }}
      >
        <div class="ss-grid">
          <label class="ss-field">
            Title<input aria-label="Canon entry title" dir="auto" bind:value={title} required />
          </label>
          <label class="ss-field">
            Entry type
            <select bind:value={entryType}>
              {#each types as type (type)}
                <option value={type}>{label(type)}</option>
              {/each}
            </select>
          </label>
        </div>
        <label class="ss-field">
          Canonical definition
          <textarea
            aria-label="Canon definition"
            dir="auto"
            rows="4"
            bind:value={definition}
            required></textarea>
        </label>
        <label class="ss-field">
          Usage example<textarea dir="auto" rows="2" bind:value={usageExample}></textarea>
        </label>
        <div class="ss-grid">
          <label class="ss-field">Scope<input dir="auto" bind:value={scope} required /></label>
          <label class="ss-field">
            Normative rule
            <select aria-label="Canon normative rule" bind:value={normative}>
              {#each norms as norm (norm)}
                <option value={norm}>{label(norm)}</option>
              {/each}
            </select>
          </label>
        </div>
        {#if editingId}
          <label class="ss-field">
            Proposed editorial state
            <select aria-label="Proposed canon approval" bind:value={proposedApproval}>
              {#each approvals as approval (approval)}
                <option value={approval}>{label(approval)}</option>
              {/each}
            </select>
          </label>
        {/if}
        <label class="ss-field">
          Aliases (comma separated)<input dir="auto" bind:value={aliases} />
        </label>
        <div class="link-fields">
          <fieldset>
            <legend>Related episodes</legend>
            {#each allEpisodes as episode (episode.id)}
              <label>
                <input type="checkbox" value={episode.id} bind:group={episodeIds} />
                <span>{episode.title}<small class="ss-id">{episode.id}</small></span>
              </label>
            {/each}
          </fieldset>
          <fieldset>
            <legend>Linked concepts</legend>
            {#each entries.filter((entry) => entry.id !== editingId) as entry (entry.id)}
              <label>
                <input type="checkbox" value={entry.id} bind:group={linkedConceptIds} />
                <span>{entry.title}</span>
              </label>
            {:else}
              <p>No other concepts yet.</p>
            {/each}
          </fieldset>
        </div>
        <fieldset>
          <legend>Read-only research references to link</legend>
          {#each references as reference (reference.id)}
            <label>
              <input type="checkbox" value={reference.id} bind:group={researchReferenceIds} />
              <span>
                {reference.sourceId}<small>{reference.id} · {reference.reviewState}</small>
              </span>
            </label>
          {:else}
            <p>No imported research references in this series.</p>
          {/each}
        </fieldset>
        {#if editingId}
          <label class="ss-field">
            Reason for change
            <textarea
              rows="2"
              dir="auto"
              bind:value={rationale}
              placeholder="Explain the editorial need and affected usage…"></textarea>
          </label>
        {/if}
        <footer class="ss-actions">
          <p class="ss-muted">
            {editingId
              ? 'No canonical data changes until the proposal is approved and applied.'
              : 'New entries start as draft, regardless of normative strength.'}
          </p>
          <button class="button" type="button" onclick={() => (formOpen = false)}>Cancel</button>
          {#if editingId}
            <button class="button" type="button" onclick={() => submit(true)}>
              Preview impact first
            </button>
          {/if}
          <button class="button primary" type="submit">
            {editingId ? 'Preview edit proposal' : 'Save draft entry'}
          </button>
        </footer>
      </form>
    </section>
  {/if}
</section>

{#if ruleEditor}
  {#key ruleEditor.targetId}
    <SeriesEditDialog {store} {...ruleEditor} onclose={() => (ruleEditor = null)} />
  {/key}
{/if}

<style>
  .series-bible {
    min-width: 0;
  }
  .series-bible > .ss-heading {
    margin-bottom: 16px;
  }
  .inspector-drawer-btn {
    display: none;
  }
  .bible-foundation {
    display: grid;
    grid-template-columns: 1.4fr 1fr;
    gap: 20px;
    margin-bottom: 16px;
  }
  .bible-foundation p {
    font-size: 12px;
    line-height: 1.75;
    margin: 8px 0;
  }
  .bible-foundation strong {
    font-size: 13px;
    line-height: 1.7;
    font-weight: 500;
    display: block;
    color: #b7dbd0;
  }
  .bible-sections {
    margin-bottom: 16px;
  }
  .bible-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 375px;
    gap: 16px;
    align-items: start;
  }
  .canon-explorer,
  .canon-inspector {
    min-width: 0;
    overflow: hidden;
  }
  .explorer-toolbar {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 16px;
    border-bottom: 1px solid var(--border);
  }
  .explorer-toolbar .search-field {
    flex: 1;
    height: 34px;
  }
  .explorer-filters {
    display: grid;
    grid-template-columns: 1.2fr 1fr 1fr 0.7fr;
    gap: 10px;
    padding: 12px 16px;
    border-bottom: 1px solid var(--border);
  }
  .explorer-filters label {
    display: grid;
    gap: 5px;
    font-size: 10px;
    color: var(--muted);
  }
  .canon-table {
    min-width: 640px;
  }
  .canon-table tbody th {
    text-align: start;
    min-width: 210px;
  }
  .canon-table small {
    display: block;
    font-size: 9px;
    font-weight: 400;
    color: var(--muted);
    margin-top: 4px;
  }
  .locked-inline {
    color: var(--ss-lavender, #c8b2eb) !important;
  }
  .canon-table tr.selected {
    background: #17352f;
  }
  .entry-title {
    background: transparent;
    padding: 0;
    text-align: start;
    color: #c9e1dd;
    font-size: 12px;
    font-weight: 550;
  }
  .rule-strength {
    display: inline-block;
    font-size: 10px;
    padding: 3px 6px;
    border: 1px solid #3c525a;
    border-radius: 4px;
    color: #acbec5;
    background: #1c2c33;
  }
  .rule-strength.forbidden {
    color: #e7a9b3;
    background: #38242b;
    border-color: #744955;
  }
  .approval-explanation,
  .policy-note {
    font-size: 11px;
    color: var(--muted);
    line-height: 1.7;
    padding: 12px 16px;
    border-top: 1px solid var(--border);
  }
  .canon-inspector > header {
    padding: 15px 16px;
    border-bottom: 1px solid var(--border);
    display: grid;
    gap: 8px;
  }
  .inspector-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .inspector-tabs {
    padding: 10px 12px 0;
    margin-bottom: 0;
  }
  .inspector-tabs button span {
    margin-inline-start: 4px;
    font-size: 9px;
    color: #84d3c5;
  }
  .inspector-body {
    padding: 14px 16px;
    display: grid;
    gap: 10px;
    font-size: 11px;
  }
  .inspector-body h4 {
    margin: 6px 0 2px;
    color: #a6cad2;
  }
  .bible-alerts {
    display: grid;
    gap: 8px;
  }
  .matched-passage {
    padding: 6px 8px;
    border-radius: 5px;
    background: #181317;
    border: 1px solid #593b45;
    color: #f0ccd2;
  }
  .inline-impact-card {
    padding: 11px 12px;
    border: 1px solid #2b4a52;
    border-radius: 8px;
    background: #0d1d26;
    display: grid;
    gap: 8px;
  }
  .inline-impact-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .season-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    font-size: 10px;
  }
  .season-pills > span {
    padding: 4px 8px;
    border-radius: 5px;
    background: #132833;
    border: 1px solid var(--border);
  }
  .bible-season-group {
    display: grid;
    gap: 6px;
  }
  .linked-record {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    width: 100%;
    text-align: start;
    padding: 8px 10px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: #0d1e27;
    color: var(--text);
  }
  .linked-record.locked-row {
    border-color: var(--ss-lavender-border, #5c4b7b);
    background: #1c182a;
  }
  .research-link,
  .revision-detail,
  .proposal-summary {
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 11px;
    background: #0d1c25;
    display: grid;
    gap: 6px;
  }
  .wording-compare {
    display: grid;
    gap: 8px;
    margin: 6px 0;
  }
  .wording-box {
    padding: 8px 10px;
    border-radius: 6px;
    border: 1px solid var(--border);
    font-size: 11px;
  }
  .wording-box span {
    display: block;
    font-size: 9px;
    text-transform: uppercase;
    color: var(--muted);
    margin-bottom: 4px;
  }
  .wording-box.before {
    background: #152129;
  }
  .wording-box.after {
    background: #112a29;
    border-color: #35675e;
  }
  .standards-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }
  .canon-form {
    margin-top: 16px;
  }
  .canon-form form {
    display: grid;
    gap: 12px;
  }
  .link-fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .canon-form fieldset {
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 10px;
    display: grid;
    gap: 6px;
    max-height: 220px;
    overflow: auto;
  }
  .canon-form fieldset label {
    display: flex;
    gap: 7px;
    align-items: start;
    font-size: 11px;
  }
  .canon-form fieldset small {
    display: block;
    color: var(--muted);
  }
  @media (max-width: 1180px) {
    .bible-layout {
      grid-template-columns: minmax(0, 1fr);
    }
    .inspector-drawer-btn {
      display: inline-flex;
    }
    .canon-inspector {
      display: none;
    }
    .canon-inspector.drawer-open {
      display: block;
      position: fixed;
      right: 12px;
      top: 64px;
      bottom: 12px;
      width: min(410px, calc(100vw - 24px));
      overflow-y: auto;
      z-index: 52;
      box-shadow: 0 18px 50px #000a;
    }
    .bible-foundation,
    .standards-grid,
    .link-fields {
      grid-template-columns: 1fr;
    }
    .explorer-filters {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
