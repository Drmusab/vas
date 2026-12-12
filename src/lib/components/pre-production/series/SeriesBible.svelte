<script lang="ts">
  import { tick } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import SeriesEditDialog from './SeriesEditDialog.svelte';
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
  let blueprint = $derived(store.data.blueprints.find((item) => item.seriesId === store.series.id));
  let audience = $derived(store.data.audiences.find((item) => item.seriesId === store.series.id));
  let promise = $derived(store.data.promises.find((item) => item.seriesId === store.series.id));
  let allEpisodes = $derived(
    store.data.episodes.filter((episode) => episode.seriesId === store.series.id),
  );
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
  function submit() {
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
  function restore(id: string) {
    store.restoreRevision(id);
  }
</script>

<section class="series-bible" aria-label="Living Series Bible">
  <header class="ss-heading">
    <div>
      <span class="eyebrow">EDITORIAL CANON · VERSIONED KNOWLEDGE</span>
      <h2>One reference for the whole series</h2>
      <p class="ss-muted">
        Definitions, narrative conventions, and editorial standards remain connected to their
        episodes and research.
      </p>
    </div>
    <button class="button primary" onclick={addEntry}
      ><Icon name="plus" size={15} />Add draft entry</button
    >
  </header>
  <section class="panel ss-panel bible-foundation" aria-label="Shared series foundation">
    <div>
      <h3>Premise & core promise</h3>
      <p>{blueprint?.premise ?? store.series.description}</p>
      <strong>{promise?.text ?? 'Define the series promise in Builder.'}</strong>
      <p class="ss-muted">Positioning: {blueprint?.valueProposition ?? 'Not yet defined'}</p>
    </div>
    <div>
      <span class="tag">Promise: {promise?.status ?? 'draft'}</span>
      <h4>Audience value</h4>
      <p>{audience?.profile ?? 'Audience not yet defined.'}</p>
      <p class="ss-muted">{audience?.needs ?? ''}</p>
      <button class="text-button" onclick={() => store.navigate('builder')}
        >Inspect shared blueprint<Icon name="right" size={13} /></button
      >
    </div>
  </section>
  <div class="ss-tabs bible-sections" aria-label="Bible sections">
    {#each ['Canon explorer', 'Editorial standards', 'Visual conventions'] as tab (tab)}<button
        class:active={section === tab}
        aria-pressed={section === tab}
        onclick={() => (section = tab)}>{tab}</button
      >{/each}
  </div>
  {#if section === 'Editorial standards'}
    <section class="standards-grid" aria-label="Audience, format, evidence and editorial standards">
      {#each store.data.editorialRules.filter((rule) => rule.seriesId === store.series.id) as rule (rule.id)}<article
          class="panel ss-panel"
        >
          <div class="ss-actions">
            <span class="tag">{label(rule.category)}</span><span class="tag"
              >{label(rule.approval)}</span
            ><span class="tag">{label(rule.normative)}</span>
          </div>
          <h3>{rule.title}</h3>
          <p>{rule.text}</p>
          <small class="ss-muted">{rule.id} · revision {rule.revision}</small><button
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
        </article>{:else}<p class="ss-empty">No editorial standards have been recorded.</p>{/each}
    </section>
    <p class="policy-note">
      Evidence standards are editorial expectations. Research Lab owns claim validation and source
      verification.
    </p>
  {:else if section === 'Visual conventions'}
    <section class="standards-grid" aria-label="Visual style rules">
      {#each store.data.visualRules.filter((rule) => rule.seriesId === store.series.id) as rule (rule.id)}<article
          class="panel ss-panel"
        >
          <span class="tag">{label(rule.approval)}</span>
          <h3>{rule.title}</h3>
          <p>{rule.text}</p>
          <p class="ss-muted">Motif: {rule.motif}</p>
          <small class="ss-muted">{rule.id} · revision {rule.revision}</small><button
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
        </article>{:else}<p class="ss-empty">No visual conventions have been recorded.</p>{/each}
    </section>
  {:else}
    <div class="bible-layout">
      <section class="panel canon-explorer" aria-label="Canonical knowledge explorer">
        <div class="explorer-toolbar">
          <label class="search-field"
            ><Icon name="search" size={15} /><input
              aria-label="Search Bible entries"
              placeholder="Search definitions, aliases, IDs…"
              bind:value={search}
            /></label
          ><span class="ss-muted">{visible.length} / {entries.length} entries</span>
        </div>
        <div class="explorer-filters">
          <label
            >Type<select
              class="compact-select"
              aria-label="Filter canon by type"
              bind:value={typeFilter}
              ><option value="">All types</option>{#each types as type (type)}<option value={type}
                  >{label(type)}</option
                >{/each}</select
            ></label
          ><label
            >Editorial approval<select
              class="compact-select"
              aria-label="Filter canon by approval"
              bind:value={approvalFilter}
              ><option value="">All approvals</option
              >{#each approvals as approval (approval)}<option value={approval}
                  >{label(approval)}</option
                >{/each}</select
            ></label
          ><label
            >Normative rule<select
              class="compact-select"
              aria-label="Filter canon by normative rule"
              bind:value={normativeFilter}
              ><option value="">All rule strengths</option>{#each norms as norm (norm)}<option
                  value={norm}>{label(norm)}</option
                >{/each}</select
            ></label
          ><label
            >Sort<select class="compact-select" aria-label="Sort Bible entries" bind:value={sort}
              ><option>Title</option><option>Revision</option><option>Type</option></select
            ></label
          >
        </div>
        <div class="ss-table-scroll">
          <table class="ss-table canon-table">
            <caption class="visually-hidden"
              >Canonical editorial knowledge for {store.series.title}</caption
            ><thead
              ><tr
                ><th scope="col">Entry</th><th scope="col">Editorial approval</th><th scope="col"
                  >Normative rule</th
                ><th scope="col">Episode uses</th><th scope="col">Revision</th></tr
              ></thead
            ><tbody
              >{#each visible as entry (entry.id)}<tr class:selected={selected?.id === entry.id}
                  ><th scope="row"
                    ><button
                      class="entry-title"
                      aria-label={`Inspect canon ${entry.title}`}
                      onclick={() => inspect(entry)}>{entry.title}</button
                    ><small>{label(entry.type)} · {entry.id}</small>{#if entry.needsReview}<span
                        class="ss-flag">Review required</span
                      >{/if}</th
                  ><td
                    ><span class="ss-status" class:approved={entry.approval === 'approved'}
                      >{label(entry.approval)}</span
                    ></td
                  ><td
                    ><span class="rule-strength" class:forbidden={entry.normative === 'forbidden'}
                      >{label(entry.normative)}</span
                    ></td
                  ><td>{entry.episodeIds.length}</td><td>r{entry.revision}</td></tr
                >{:else}<tr
                  ><td colspan="5"
                    ><div class="ss-empty">
                      No entries match these filters.<button
                        class="text-button"
                        onclick={() => {
                          search = '';
                          typeFilter = '';
                          approvalFilter = '';
                          normativeFilter = '';
                        }}>Clear filters</button
                      >
                    </div></td
                  ></tr
                >{/each}</tbody
            >
          </table>
        </div>
        <p class="approval-explanation">
          Editorial approval and rule strength are independent. An approved entry can forbid a
          phrase or framing.
        </p>
      </section>
      {#if selected}<aside class="panel canon-inspector" aria-label="Canon entry inspector">
          <header>
            <span class="eyebrow">CANON RECORD · REVISION {selected.revision}</span>
            <h3>{selected.title}</h3>
            <div class="ss-actions">
              <span class="ss-status" class:approved={selected.approval === 'approved'}
                >{label(selected.approval)}</span
              ><span class="rule-strength" class:forbidden={selected.normative === 'forbidden'}
                >{label(selected.normative)}</span
              >
            </div>
          </header>
          <div class="ss-tabs inspector-tabs" aria-label="Canon inspector sections">
            {#each ['Details', 'Research', 'History', 'Proposals'] as tab (tab)}<button
                class:active={inspectorTab === tab}
                aria-pressed={inspectorTab === tab}
                onclick={() => (inspectorTab = tab)}
                >{tab}{#if tab === 'Proposals' && proposals.length}<span>{proposals.length}</span
                  >{/if}</button
              >{/each}
          </div>
          <div class="inspector-body">
            {#if inspectorTab === 'Details'}<h4>Canonical definition</h4>
              <p>{selected.definition}</p>
              <h4>Usage example</h4>
              <p>{selected.usageExample || 'No usage example recorded.'}</p>
              <h4>Scope</h4>
              <p>{selected.scope}</p>
              <h4>Aliases</h4>
              <p>{selected.aliases.join(', ') || 'No aliases recorded.'}</p>
              <h4>Linked episodes</h4>
              {#each selected.episodeIds as id (id)}{@const episode = allEpisodes.find(
                  (item) => item.id === id,
                )}<button
                  class="linked-record"
                  onclick={() => {
                    store.selectEpisode(id);
                    store.navigate('episodes');
                  }}
                  ><span>{episode?.title ?? 'Missing episode reference'}</span><small>{id}</small
                  ></button
                >{:else}<p class="ss-muted">No episodes explicitly linked.</p>{/each}
              <h4>Cross references</h4>
              {#each selected.linkedConceptIds as id (id)}{@const concept = entries.find(
                  (entry) => entry.id === id,
                )}<button
                  class="linked-record"
                  disabled={!concept}
                  onclick={() => concept && inspect(concept)}
                  ><span>{concept?.title ?? 'Missing canon reference'}</span><small>{id}</small
                  ></button
                >{:else}<p class="ss-muted">No linked concepts.</p>{/each}<button
                class="button primary full-width"
                onclick={() => edit(selected)}><Icon name="file" size={14} />Propose edit</button
              >
            {:else if inspectorTab === 'Research'}<p class="ss-muted">
                Research records are read-only. Captured source versions and claim revisions remain
                owned by Research Lab.
              </p>
              {#each selected.researchReferenceIds as id (id)}{@const reference = references.find(
                  (item) => item.id === id,
                )}{#if reference}<article class="research-link">
                    <span class="tag">{reference.reviewState}</span>
                    <h4>{reference.sourceId}</h4>
                    <p>Snapshot: {reference.sourceSnapshotId}</p>
                    {#if reference.claimId}<p>
                        Claim: {reference.claimId} · revision {reference.claimRevision ??
                          'not supplied'}
                      </p>{/if}{#if reference.evidenceId}<p>
                        Evidence: {reference.evidenceId}
                      </p>{/if}<small>Last reviewed: {reference.reviewedAt ?? 'Not reviewed'}</small
                    ><button class="button" onclick={() => store.inspectReference(reference.id)}
                      >Inspect citation & provenance</button
                    >
                  </article>{:else}<p class="ss-flag">
                    Missing research reference: {id}
                  </p>{/if}{:else}<p>No research references linked to this canon entry.</p>{/each}
            {:else if inspectorTab === 'History'}<p class="ss-muted">
                Historical revisions are immutable. Restoring creates a new reviewed revision and
                preserves the earlier record.
              </p>
              {#if history.length}<label class="ss-field"
                  >Compare historical revision<select
                    class="compact-select"
                    bind:value={comparisonRevisionId}
                    ><option value="">Latest recorded revision</option
                    >{#each history as revision (revision.id)}<option value={revision.id}
                        >r{revision.revision} · {revision.summary}</option
                      >{/each}</select
                  ></label
                >{#if selectedRevision}<article class="revision-detail">
                    <div class="ss-actions">
                      <span class="tag"
                        >r{selectedRevision.previousRevision} → r{selectedRevision.revision}</span
                      ><span class="tag">{selectedRevision.approval}</span>
                    </div>
                    <h4>{selectedRevision.summary}</h4>
                    <small>{selectedRevision.at} · {selectedRevision.actor}</small>
                    <p class="identifier">Revision {selectedRevision.id}</p>
                    <p class="ss-muted">
                      Affected episodes: {selectedRevision.affectedEpisodeIds.join(', ') ||
                        'None explicitly linked'}
                    </p>
                    <details open>
                      <summary>Before / after content</summary>
                      <h4>Before · r{selectedRevision.previousRevision}</h4>
                      <pre class="ss-json">{JSON.stringify(selectedRevision.before, null, 2)}</pre>
                      <h4>After · r{selectedRevision.revision}</h4>
                      <pre class="ss-json">{JSON.stringify(selectedRevision.after, null, 2)}</pre>
                    </details>
                    <button class="button" onclick={() => restore(selectedRevision.id)}
                      ><Icon name="refresh" size={13} />Restore content as new revision</button
                    >
                  </article>{/if}{:else}<p>
                  No applied canon revisions yet. Edit proposals are kept separately until reviewed
                  and applied.
                </p>{/if}
            {:else}<p class="ss-muted">
                Inspect the proposed fields and affected entities before approving. Approval and
                application are separate actions.
              </p>
              {#each [...proposals].reverse() as proposal (proposal.id)}<article
                  class="proposal-summary"
                >
                  <span class="tag">{proposal.status}</span>
                  <h4>{proposal.summary}</h4>
                  <p>{proposal.rationale}</p>
                  <small>Based on r{proposal.baseRevision} · {proposal.actor}</small>
                  <p class="ss-muted">
                    {proposal.impact.episodeIds.length} affected episodes · {proposal.impact
                      .lockedEpisodeIds.length} locked plans
                  </p>
                  <button class="button" onclick={() => store.openProposal(proposal.id)}
                    >Review proposal & impact</button
                  >
                </article>{:else}<p>No proposals for this entry.</p>{/each}{/if}
          </div>
        </aside>{:else}<section class="panel ss-empty">
          <Icon name="bookmark" size={28} />
          <h3>Start the living canon</h3>
          <p>Add a draft definition or editorial rule.</p>
        </section>{/if}
    </div>
  {/if}
  {#if formOpen}<section
      class="panel ss-panel canon-form"
      aria-label={editingId ? 'Canon edit proposal' : 'New draft canon entry'}
    >
      <header class="ss-heading">
        <div>
          <span class="eyebrow"
            >{editingId ? 'PROPOSED CHANGE · REVIEW REQUIRED' : 'NEW CANON ENTRY · DRAFT'}</span
          >
          <h3>{editingId ? 'Propose a canonical update' : 'Add a draft entry'}</h3>
        </div>
        <button class="icon-button" aria-label="Close canon form" onclick={() => (formOpen = false)}
          ><Icon name="x" size={16} /></button
        >
      </header>
      <form
        onsubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div class="ss-grid">
          <label class="ss-field"
            >Title<input aria-label="Canon entry title" bind:value={title} required /></label
          ><label class="ss-field"
            >Entry type<select bind:value={entryType}
              >{#each types as type (type)}<option value={type}>{label(type)}</option
                >{/each}</select
            ></label
          >
        </div>
        <label class="ss-field"
          >Canonical definition<textarea
            aria-label="Canon definition"
            rows="4"
            bind:value={definition}
            required></textarea></label
        ><label class="ss-field"
          >Usage example<textarea rows="2" bind:value={usageExample}></textarea></label
        >
        <div class="ss-grid">
          <label class="ss-field">Scope<input bind:value={scope} required /></label><label
            class="ss-field"
            >Normative rule<select aria-label="Canon normative rule" bind:value={normative}
              >{#each norms as norm (norm)}<option value={norm}>{label(norm)}</option
                >{/each}</select
            ></label
          >
        </div>
        {#if editingId}<label class="ss-field"
            >Proposed editorial state<select
              aria-label="Proposed canon approval"
              bind:value={proposedApproval}
              >{#each approvals as approval (approval)}<option value={approval}
                  >{label(approval)}</option
                >{/each}</select
            ></label
          >{/if}<label class="ss-field"
          >Aliases (comma separated)<input bind:value={aliases} /></label
        >
        <div class="link-fields">
          <fieldset>
            <legend>Related episodes</legend>{#each allEpisodes as episode (episode.id)}<label
                ><input type="checkbox" value={episode.id} bind:group={episodeIds} /><span
                  >{episode.title}<small>{episode.id}</small></span
                ></label
              >{/each}
          </fieldset>
          <fieldset>
            <legend>Linked concepts</legend
            >{#each entries.filter((entry) => entry.id !== editingId) as entry (entry.id)}<label
                ><input type="checkbox" value={entry.id} bind:group={linkedConceptIds} /><span
                  >{entry.title}</span
                ></label
              >{:else}<p>No other concepts yet.</p>{/each}
          </fieldset>
        </div>
        <fieldset>
          <legend>Read-only research references to link</legend
          >{#each references as reference (reference.id)}<label
              ><input type="checkbox" value={reference.id} bind:group={researchReferenceIds} /><span
                >{reference.sourceId}<small>{reference.id} · {reference.reviewState}</small></span
              ></label
            >{:else}<p>No imported research references in this series.</p>{/each}
        </fieldset>
        {#if editingId}<label class="ss-field"
            >Reason for change<textarea
              rows="2"
              bind:value={rationale}
              placeholder="Explain the editorial need and affected usage…"></textarea></label
          >{/if}
        <footer class="ss-actions">
          <p class="ss-muted">
            {editingId
              ? 'No canonical data changes until the proposal is approved and applied.'
              : 'New entries start as draft, regardless of normative strength.'}
          </p>
          <button class="button" type="button" onclick={() => (formOpen = false)}>Cancel</button
          ><button class="button primary" type="submit"
            >{editingId ? 'Preview edit proposal' : 'Save draft entry'}</button
          >
        </footer>
      </form>
    </section>{/if}
</section>

{#if ruleEditor}{#key ruleEditor.targetId}<SeriesEditDialog
      {store}
      {...ruleEditor}
      onclose={() => (ruleEditor = null)}
    />{/key}{/if}

<style>
  .series-bible {
    min-width: 0;
  }
  .series-bible > .ss-heading {
    margin-bottom: 17px;
  }
  .bible-foundation {
    display: grid;
    grid-template-columns: 1.4fr 1fr;
    gap: 23px;
    margin-bottom: 16px;
  }
  .bible-foundation p {
    font-size: 12px;
    line-height: 1.8;
    margin: 10px 0;
  }
  .bible-foundation strong {
    font-size: 13px;
    line-height: 1.8;
    font-weight: 500;
    display: block;
    color: #b7dbd0;
  }
  .bible-foundation h4 {
    margin: 12px 0;
  }
  .bible-foundation .text-button {
    margin-top: 10px;
  }
  .bible-sections {
    margin-bottom: 17px;
  }
  .bible-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 340px;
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
    padding: 16px;
    border-bottom: 1px solid var(--border);
  }
  .explorer-toolbar .search-field {
    flex: 1;
    height: 34px;
  }
  .explorer-toolbar > span {
    font-size: 10px;
    white-space: nowrap;
  }
  .explorer-filters {
    display: grid;
    grid-template-columns: 1.2fr 1fr 1fr 0.7fr;
    gap: 10px;
    padding: 13px 16px;
    border-bottom: 1px solid var(--border);
  }
  .explorer-filters label {
    display: grid;
    gap: 6px;
    font-size: 10px;
    color: var(--muted);
  }
  .explorer-filters select {
    width: 100%;
    font-size: 10px;
  }
  .canon-table {
    min-width: 680px;
  }
  .canon-table tbody th {
    text-align: left;
    min-width: 225px;
  }
  .canon-table small {
    display: block;
    font-size: 9px;
    font-weight: 400;
    color: var(--muted);
    margin-top: 6px;
    overflow-wrap: anywhere;
  }
  .canon-table tr.selected {
    background: #17352f;
  }
  .entry-title {
    background: transparent;
    padding: 0;
    text-align: left;
    color: #c9e1dd;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.65;
  }
  .rule-strength {
    display: inline-block;
    font-size: 10px;
    padding: 4px 6px;
    border: 1px solid #3c525a;
    border-radius: 4px;
    color: #acbec5;
    background: #1c2c33;
  }
  .rule-strength.forbidden {
    color: #e2a9a9;
    background: #382b2e;
    border-color: #6a454d;
  }
  .approval-explanation,
  .policy-note {
    font-size: 11px;
    color: var(--muted);
    line-height: 1.7;
    padding: 13px 16px;
    border-top: 1px solid var(--border);
  }
  .canon-inspector > header {
    padding: 17px;
    border-bottom: 1px solid var(--border);
  }
  .canon-inspector > header h3 {
    font-size: 17px;
    line-height: 1.55;
    margin: 8px 0 13px;
  }
  .inspector-tabs {
    padding: 0 8px;
    overflow: auto;
    white-space: nowrap;
  }
  .inspector-tabs button {
    font-size: 10px;
    padding: 11px 8px;
  }
  .inspector-tabs span {
    font-size: 8px;
    margin-left: 4px;
  }
  .inspector-body {
    padding: 17px;
    max-height: 800px;
    overflow: auto;
  }
  .inspector-body h4 {
    font-size: 10px;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    margin: 19px 0 8px;
    color: #b2d3d0;
  }
  .inspector-body h4:first-child {
    margin-top: 0;
  }
  .inspector-body p {
    font-size: 12px;
    line-height: 1.8;
    color: var(--muted);
    margin: 8px 0;
    overflow-wrap: anywhere;
  }
  .inspector-body .full-width {
    margin-top: 19px;
    font-size: 11px;
  }
  .linked-record {
    display: block;
    width: 100%;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: #10252c;
    padding: 10px;
    text-align: left;
    margin: 8px 0;
  }
  .linked-record span {
    display: block;
    font-size: 11px;
    line-height: 1.6;
  }
  .linked-record small {
    display: block;
    font-size: 9px;
    color: var(--muted);
    margin-top: 5px;
    overflow-wrap: anywhere;
  }
  .research-link,
  .proposal-summary,
  .revision-detail {
    padding: 12px;
    border: 1px solid var(--border);
    border-radius: 7px;
    margin: 12px 0;
    background: #10232c;
  }
  .research-link p {
    font-size: 10px;
  }
  .research-link small,
  .proposal-summary small,
  .revision-detail small {
    font-size: 9px;
    color: var(--muted);
    line-height: 1.6;
    overflow-wrap: anywhere;
  }
  .research-link .button,
  .proposal-summary .button,
  .revision-detail .button {
    margin-top: 12px;
    font-size: 10px;
  }
  .revision-detail details {
    margin: 14px 0;
  }
  .revision-detail summary {
    font-size: 11px;
    color: var(--teal);
    cursor: pointer;
  }
  .revision-detail pre {
    max-height: 220px;
    overflow: auto;
    font-size: 9px;
  }
  .identifier {
    font-size: 9px !important;
    overflow-wrap: anywhere;
  }
  .standards-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }
  .standards-grid h3 {
    margin: 14px 0 10px;
  }
  .standards-grid p {
    font-size: 12px;
    line-height: 1.8;
    color: var(--muted);
    margin: 9px 0;
  }
  .standards-grid .text-button {
    display: block;
    margin-top: 13px;
    font-size: 10px;
  }
  .canon-form {
    margin-top: 20px;
    border-color: #40695f;
  }
  .canon-form .ss-field {
    margin: 13px 0;
  }
  .canon-form input,
  .canon-form textarea,
  .canon-form select {
    font-size: 12px;
  }
  .canon-form fieldset {
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 13px;
    margin: 14px 0;
    min-width: 0;
    max-height: 260px;
    overflow: auto;
  }
  .canon-form legend {
    padding: 0 5px;
    font-size: 11px;
    color: #abc8ca;
  }
  .canon-form fieldset label {
    display: flex;
    gap: 8px;
    align-items: start;
    font-size: 11px;
    line-height: 1.7;
    margin: 8px 0;
  }
  .canon-form fieldset input {
    accent-color: var(--teal);
    margin-top: 3px;
  }
  .canon-form fieldset small {
    display: block;
    font-size: 9px;
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .canon-form fieldset p {
    font-size: 11px;
    color: var(--muted);
  }
  .link-fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 15px;
  }
  .canon-form footer {
    padding-top: 13px;
    border-top: 1px solid var(--border);
    flex-wrap: wrap;
  }
  .canon-form footer > p {
    margin-right: auto;
    max-width: 420px;
    font-size: 11px;
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
  :global(.series-studio.compact) .inspector-body {
    padding: 12px;
  }
  :global(.series-studio.compact) .explorer-toolbar {
    padding: 11px;
  }
  :global(.series-studio.compact) .explorer-filters {
    padding: 10px;
  }
  @media (max-width: 1450px) {
    .bible-layout {
      grid-template-columns: 1fr;
    }
    .inspector-body {
      max-height: none;
    }
    .explorer-filters {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-width: 760px) {
    .bible-foundation,
    .standards-grid,
    .link-fields {
      grid-template-columns: 1fr;
    }
    .explorer-filters {
      grid-template-columns: 1fr 1fr;
    }
    .explorer-toolbar {
      flex-wrap: wrap;
    }
    .bible-foundation {
      gap: 16px;
    }
    .canon-form footer > p {
      max-width: none;
      width: 100%;
    }
  }
</style>
