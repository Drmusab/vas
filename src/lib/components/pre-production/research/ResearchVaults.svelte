<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { ResearchStore } from '$lib/research/research.state.svelte';
  let { store }: { store: ResearchStore } = $props();
  type VaultRecord = {
    id: string;
    kind: string;
    title: string;
    description: string;
    status: string;
    sourceIds: string[];
    findingIds: string[];
    claimIds: string[];
    updatedAt: string;
  };
  let group = $state('all'),
    search = $state(''),
    presentation = $state<'grid' | 'list'>('grid'),
    validation = $state('all'),
    kind = $state('all'),
    sort = $state('Title'),
    selectedId = $state(''),
    newCollection = $state(false),
    collectionName = $state(''),
    attachCollection = $state(''),
    lastProject = $state('');
  const coreGroups = [
    ['all', 'All Research', 'layers'],
    ['collections', 'My Collections', 'folder'],
    ['dossiers', 'Research Dossiers', 'file'],
    ['packs', 'Evidence Packs', 'layers'],
    ['claims', 'Claims & Findings', 'shield'],
    ['notes', 'Research Notes', 'message'],
    ['snapshots', 'Research Snapshots', 'clock'],
    ['runs', 'Saved Research Runs', 'workflow'],
    ['archived', 'Archived Research', 'bookmark'],
  ];
  const smartGroups = [
    ['verified', 'Verified Evidence'],
    ['review', 'Needs Review'],
    ['contradictory', 'Contradictory Claims'],
    ['recent', 'Recently Updated'],
    ['used', 'Used in Scripts'],
    ['unused', 'Unused Research'],
  ];
  $effect(() => {
    if (lastProject !== store.projectId) {
      lastProject = store.projectId;
      group = 'all';
      search = '';
      selectedId = '';
      attachCollection = '';
      newCollection = false;
    }
  });
  let records = $derived<VaultRecord[]>([
    ...store.sources.map((source) => ({
      id: source.id,
      kind: 'source',
      title: source.title,
      description: source.citation,
      status: source.credibility,
      sourceIds: [source.id],
      findingIds: [],
      claimIds: [],
      updatedAt: store.sourceSnapshot(source.id)?.capturedAt ?? '',
    })),
    ...store.evidence.map((item) => ({
      id: item.id,
      kind: 'evidence',
      title: item.summary,
      description: `Located evidence · ${store.data.spans.find((span) => span.id === item.sourceSpanId)?.locator ?? 'Locator missing'}`,
      status: item.reviewStatus,
      sourceIds: [store.sourceForEvidence(item.id)?.id ?? ''].filter(Boolean),
      findingIds: store.findings
        .filter((finding) => finding.evidenceIds.includes(item.id))
        .map((finding) => finding.id),
      claimIds: store.links
        .filter((link) => link.evidenceId === item.id)
        .map((link) => link.claimId),
      updatedAt: '',
    })),
    ...store.claims.map((claim) => ({
      id: claim.id,
      kind: 'claim',
      title: claim.text,
      description: claim.productionRelevance,
      status: claim.status,
      sourceIds: [
        ...new Set(
          store
            .lineage(claim.id)
            .map((trace) => trace.source?.id ?? '')
            .filter(Boolean),
        ),
      ],
      findingIds: store.findings
        .filter((finding) => finding.claimIds.includes(claim.id))
        .map((finding) => finding.id),
      claimIds: [claim.id],
      updatedAt: '',
    })),
    ...store.findings.map((finding) => ({
      id: finding.id,
      kind: 'finding',
      title: finding.title,
      description: finding.summary,
      status: finding.reviewStatus,
      sourceIds: [
        ...new Set(
          finding.evidenceIds.map((id) => store.sourceForEvidence(id)?.id ?? '').filter(Boolean),
        ),
      ],
      findingIds: [finding.id],
      claimIds: finding.claimIds,
      updatedAt: '',
    })),
    ...store.dossiers.map((dossier) => ({
      id: dossier.id,
      kind: 'dossier',
      title: dossier.title,
      description: `${dossier.findingIds.length} linked findings · ${dossier.snapshotIds.length} preserved source versions`,
      status: dossier.reviewStatus,
      sourceIds: [
        ...new Set(
          store.data.snapshots
            .filter((snapshot) => dossier.snapshotIds.includes(snapshot.id))
            .map((snapshot) => snapshot.sourceId),
        ),
      ],
      findingIds: dossier.findingIds,
      claimIds: dossier.claimIds,
      updatedAt: '',
    })),
    ...store.notes.map((note) => ({
      id: note.id,
      kind: 'note',
      title: note.title,
      description: note.text,
      status: 'local',
      sourceIds: note.sourceIds,
      findingIds: [],
      claimIds: [],
      updatedAt: note.updatedAt,
    })),
    ...store.data.researchSnapshots
      .filter((snapshot) => snapshot.projectId === store.projectId)
      .map((snapshot) => ({
        id: snapshot.id,
        kind: 'snapshot',
        title: snapshot.title,
        description: `${snapshot.sourceSnapshotIds.length} source version references · ${snapshot.claimRevisions.length} recorded claim revisions`,
        status: 'preserved',
        sourceIds: [
          ...new Set(
            store.data.snapshots
              .filter((item) => snapshot.sourceSnapshotIds.includes(item.id))
              .map((item) => item.sourceId),
          ),
        ],
        findingIds: snapshot.findingRevisions.map((item) => item.findingId),
        claimIds: snapshot.claimRevisions.map((item) => item.claimId),
        updatedAt: snapshot.createdAt,
      })),
    ...store.runs.map((run) => ({
      id: run.id,
      kind: 'run',
      title: run.objective,
      description: `${run.phase} · ${run.lastSequence} journal events · local simulation`,
      status: run.status,
      sourceIds: run.request.sourceIds,
      findingIds: run.outputIds,
      claimIds: [],
      updatedAt: run.createdAt,
    })),
    ...store.handoffs.map((handoff) => ({
      id: handoff.id,
      kind: 'handoff',
      title: `Research → ${handoff.destination}`,
      description: handoff.proposedOperation,
      status: handoff.approvalState,
      sourceIds: handoff.sourceIds,
      findingIds: handoff.findingIds,
      claimIds: handoff.claimIds,
      updatedAt: handoff.createdAt,
    })),
  ]);
  let currentCollection = $derived(
    store.collections.find((collection) => `collection:${collection.id}` === group),
  );
  let usedSourceIds = $derived([
    ...new Set(
      store.data.artifacts
        .filter((artifact) => artifact.projectId === store.projectId && artifact.kind === 'script')
        .flatMap((artifact) =>
          artifact.claimIds.flatMap((id) =>
            store
              .lineage(id)
              .map((trace) => trace.source?.id ?? '')
              .filter(Boolean),
          ),
        ),
    ),
  ]);
  function matchesGroup(record: VaultRecord) {
    if (currentCollection)
      return (
        currentCollection.sourceIds.includes(record.id) ||
        currentCollection.findingIds.includes(record.id) ||
        currentCollection.dossierIds.includes(record.id) ||
        currentCollection.noteIds.includes(record.id)
      );
    if (group === 'collections' || group === 'packs')
      return store.collections.some(
        (collection) =>
          !collection.archived &&
          (collection.sourceIds.includes(record.id) ||
            collection.findingIds.includes(record.id) ||
            collection.dossierIds.includes(record.id)),
      );
    if (group === 'dossiers') return record.kind === 'dossier';
    if (group === 'claims') return ['claim', 'finding', 'evidence'].includes(record.kind);
    if (group === 'notes') return record.kind === 'note';
    if (group === 'snapshots') return record.kind === 'snapshot';
    if (group === 'runs') return record.kind === 'run';
    if (group === 'archived')
      return store.collections.some(
        (collection) =>
          collection.archived &&
          (collection.sourceIds.includes(record.id) ||
            collection.findingIds.includes(record.id) ||
            collection.dossierIds.includes(record.id) ||
            collection.noteIds.includes(record.id)),
      );
    if (group === 'verified') return record.kind === 'evidence' && record.status === 'approved';
    if (group === 'review')
      return [
        'pending',
        'unreviewed',
        'challenged',
        'insufficient',
        'needs-review',
        'blocked',
      ].includes(record.status);
    if (group === 'contradictory')
      return (
        record.kind === 'claim' &&
        (record.status === 'challenged' ||
          store.linksForClaim(record.id).some((link) => link.relation === 'contradicts'))
      );
    if (group === 'recent') return Boolean(record.updatedAt);
    if (group === 'used') return record.sourceIds.some((id) => usedSourceIds.includes(id));
    if (group === 'unused')
      return (
        record.sourceIds.length > 0 && !record.sourceIds.some((id) => usedSourceIds.includes(id))
      );
    return true;
  }
  let visible = $derived(
    records
      .filter(
        (record) =>
          matchesGroup(record) &&
          (kind === 'all' || record.kind === kind) &&
          (validation === 'all' || record.status === validation) &&
          `${record.title} ${record.description} ${record.id}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      )
      .toSorted((a, b) =>
        sort === 'Last updated'
          ? b.updatedAt.localeCompare(a.updatedAt)
          : a.title.localeCompare(b.title),
      ),
  );
  let selected = $derived(records.find((record) => record.id === selectedId));
  let selectedSources = $derived(
    store.sources.filter((source) => selected?.sourceIds.includes(source.id)),
  );
  let backlinks = $derived(
    store.collections.filter(
      (collection) =>
        selected &&
        (collection.sourceIds.includes(selected.id) ||
          collection.findingIds.includes(selected.id) ||
          collection.dossierIds.includes(selected.id) ||
          collection.noteIds.includes(selected.id)),
    ),
  );
  let productionUses = $derived(
    store.data.artifacts.filter(
      (artifact) =>
        artifact.projectId === store.projectId &&
        selected &&
        (artifact.findingIds.some((id) => selected.findingIds.includes(id)) ||
          artifact.claimIds.some((id) => selected.claimIds.includes(id))),
    ),
  );
  function openAuthoritative(record: VaultRecord) {
    if (record.kind === 'source') {
      store.selectSource(record.id);
      store.navigate('evidence');
    } else if (record.kind === 'claim') {
      store.selectClaim(record.id);
      store.navigate('evidence');
    } else if (record.kind === 'evidence') {
      const item = store.evidence.find((evidence) => evidence.id === record.id);
      const source = item ? store.sourceForEvidence(item.id) : undefined;
      if (source) store.selectSource(source.id);
      store.navigate('evidence');
    } else if (record.kind === 'run') {
      store.selectRun(record.id);
      store.navigate('runs');
    } else if (record.kind === 'handoff') store.selectedHandoffId = record.id;
    else store.navigate('synthesis');
  }
  function downloadPreview() {
    const payload = {
      projectId: store.projectId,
      collection: currentCollection ?? null,
      records: visible.map((record) => ({
        id: record.id,
        kind: record.kind,
        sourceIds: record.sourceIds,
        findingIds: record.findingIds,
        claimIds: record.claimIds,
        status: record.status,
      })),
      snapshots: store.data.snapshots.filter((snapshot) =>
        visible.some((record) => record.sourceIds.includes(snapshot.sourceId)),
      ),
      note: 'Gate A local export preview; no external vault, notebook or citation manager is connected.',
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `vas-research-vault-${store.projectId}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }
</script>

<section class="panel research-section">
  <div class="research-section-heading">
    <div>
      <h2>Research knowledge workspace</h2>
      <p>Collections organize canonical records and preserve evidence lineage.</p>
    </div>
    <div class="research-actions">
      <button class="button" onclick={() => (newCollection = !newCollection)}
        ><Icon name="plus" size={14} />New collection</button
      ><button class="button" onclick={() => store.saveResearchSnapshot()}
        ><Icon name="clock" size={14} />Save research snapshot</button
      ><button class="button" onclick={downloadPreview}
        ><Icon name="download" size={14} />Export evidence preview</button
      >
    </div>
  </div>
  {#if newCollection}<form
      class="new-collection research-form"
      onsubmit={(event) => {
        event.preventDefault();
        store.createCollection(collectionName);
        if (collectionName.trim()) {
          group = `collection:${store.selectedCollectionId}`;
          collectionName = '';
          newCollection = false;
        }
      }}
    >
      <label>Collection name<input required maxlength="100" bind:value={collectionName} /></label
      ><button class="button primary" type="submit">Create local collection</button>
    </form>{/if}
</section>
<div class="vault-layout">
  <aside class="panel vault-explorer" aria-label="Vault Explorer">
    <h3>Vault Explorer</h3>
    <nav aria-label="Research collections">
      {#each coreGroups as [id, label, icon] (id)}<button
          class:active={group === id}
          onclick={() => (group = id)}><Icon name={icon} size={14} />{label}</button
        >{/each}
      <h4>PROJECT COLLECTIONS</h4>
      {#each store.collections as collection (collection.id)}<button
          class:active={group === `collection:${collection.id}`}
          onclick={() => {
            group = `collection:${collection.id}`;
            store.selectedCollectionId = collection.id;
          }}
          ><Icon name="folder" size={14} />{collection.name}<small
            >{collection.sourceIds.length +
              collection.findingIds.length +
              collection.dossierIds.length +
              collection.noteIds.length}</small
          ></button
        >{/each}
      <h4>SMART COLLECTIONS</h4>
      {#each smartGroups as [id, label] (id)}<button
          class:active={group === id}
          onclick={() => (group = id)}
          ><Icon
            name={id === 'verified' ? 'shield' : id === 'contradictory' ? 'warning' : 'filter'}
            size={14}
          />{label}</button
        >{/each}
    </nav>
    <p>
      Verified Evidence means local fixture review. It does not certify a claim, publication, or
      asset right.
    </p>
    <h4>Future integrations</h4>
    <p>
      Obsidian Markdown · NotebookLM source packs · Citation manager · VAS Library. Not connected in
      Gate A.
    </p>
  </aside>
  <div class="vault-content">
    <section class="panel research-section">
      <div class="research-section-heading">
        <div>
          <h2>
            {currentCollection?.name ??
              [...coreGroups, ...smartGroups].find((item) => item[0] === group)?.[1] ??
              'All Research'}
          </h2>
          <p>
            {currentCollection?.description ??
              'Sources, evidence, claims, findings and preserved research artifacts.'}
          </p>
        </div>
        <div class="segmented-control">
          <button
            class:active={presentation === 'grid'}
            aria-pressed={presentation === 'grid'}
            aria-label="Research vault grid view"
            onclick={() => (presentation = 'grid')}><Icon name="grid" size={14} /></button
          ><button
            class:active={presentation === 'list'}
            aria-pressed={presentation === 'list'}
            aria-label="Research vault list view"
            onclick={() => (presentation = 'list')}><Icon name="list" size={14} /></button
          >
        </div>
      </div>
      <div class="vault-controls">
        <label class="search-field"
          ><Icon name="search" size={14} /><input
            aria-label="Search research vault"
            placeholder="Search this collection…"
            bind:value={search}
          /></label
        ><select class="compact-select" aria-label="Vault record type" bind:value={kind}
          ><option value="all">All record types</option
          >{#each ['source', 'evidence', 'claim', 'finding', 'dossier', 'note', 'snapshot', 'run', 'handoff'] as type (type)}<option
              >{type}</option
            >{/each}</select
        ><select class="compact-select" aria-label="Vault validation filter" bind:value={validation}
          ><option value="all">All review states</option
          >{#each ['approved', 'pending', 'supported', 'challenged', 'unreviewed', 'insufficient'] as status (status)}<option
              >{status}</option
            >{/each}</select
        ><select class="compact-select" aria-label="Sort vault records" bind:value={sort}
          ><option>Title</option><option>Last updated</option></select
        >
      </div>
      <p class="result-count">{visible.length} canonical records</p>
      <div class="research-vault-grid" class:list={presentation === 'list'}>
        {#each visible as record (record.id)}<article
            class="vault-record"
            class:selected={selectedId === record.id}
          >
            <button
              aria-label={`Inspect vault record ${record.title}`}
              aria-pressed={selectedId === record.id}
              onclick={() => (selectedId = record.id)}
              ><span class="vault-kind"
                ><Icon
                  name={record.kind === 'source'
                    ? 'file'
                    : record.kind === 'claim'
                      ? 'shield'
                      : record.kind === 'finding'
                        ? 'bulb'
                        : record.kind === 'run'
                          ? 'workflow'
                          : 'folder'}
                  size={17}
                />{record.kind}</span
              >
              <h3>{record.title}</h3>
              <p>{record.description}</p>
              <div>
                <span class="research-status {record.status}">{record.status}</span><small
                  >{record.sourceIds.length} source links</small
                >
              </div></button
            >
          </article>{:else}<div class="research-empty">
            No records match this collection and filter combination.
          </div>{/each}
      </div>
    </section>
    {#if selected}<section
        class="panel research-section vault-intelligence"
        aria-label="Vault Intelligence"
      >
        <div class="research-section-heading">
          <div>
            <span class="eyebrow">VAULT INTELLIGENCE · {selected.kind}</span>
            <h2>{selected.title}</h2>
          </div>
          <span class="research-status {selected.status}">{selected.status}</span>
        </div>
        <p>{selected.description}</p>
        <div class="research-grid-two">
          <div>
            <h3>Source identity & version lineage</h3>
            {#each selectedSources as source (source.id)}<article class="research-record">
                <button
                  class="record-open"
                  onclick={() => {
                    store.selectSource(source.id);
                    store.navigate('evidence');
                  }}>{source.title}<Icon name="right" size={12} /></button
                >
                <p>
                  {source.lineage}{source.derivedFromSourceId
                    ? ` · derived from ${store.sources.find((item) => item.id === source.derivedFromSourceId)?.title}`
                    : ''}
                </p>
                <small>Observation group: {source.independenceGroup}</small>
                <p>
                  {store.data.snapshots
                    .filter((snapshot) => snapshot.sourceId === source.id)
                    .map((snapshot) => `v${snapshot.version} · ${snapshot.id}`)
                    .join(' → ')}
                </p>
              </article>{:else}<p class="research-muted">
                No direct source links on this record.
              </p>{/each}
          </div>
          <div>
            <h3>Backlinks & production uses</h3>
            <p>
              {backlinks.map((collection) => collection.name).join(' · ') ||
                'No collection backlinks yet.'}
            </p>
            {#each productionUses as artifact (artifact.id)}<article class="research-record">
                <h4>{artifact.title}</h4>
                <p>
                  {artifact.kind} · {artifact.status}
                  {artifact.needsReview ? '· revision review required' : ''}
                </p>
              </article>{:else}<p class="research-muted">
                No linked production artifacts in the local fixtures.
              </p>{/each}
            <h3>Linked findings</h3>
            {#each store.findings.filter( (finding) => selected?.findingIds.includes(finding.id) ) as finding (finding.id)}<p
              >
                {finding.title} · {finding.reviewStatus}
              </p>{:else}<p class="research-muted">No linked findings.</p>{/each}
            <h3>Review history</h3>
            {#each store.data.decisions.filter( (decision) => selected?.claimIds.includes(decision.claimId) ) as decision (decision.id)}<p
              >
                {decision.decision} · {decision.reviewerId}<br /><small>{decision.rationale}</small>
              </p>{:else}<p class="research-muted">
                No claim decisions linked to this record.
              </p>{/each}
          </div>
        </div>
        <div class="research-actions">
          <button class="button primary" onclick={() => openAuthoritative(selected)}
            ><Icon name="external" size={14} />Open authoritative workspace</button
          >{#if ['source', 'finding', 'dossier', 'note'].includes(selected.kind)}<label
              class="research-label"
              >Add to collection<select
                class="compact-select"
                bind:value={attachCollection}
                aria-label="Target research collection"
                ><option value="">Choose collection</option
                >{#each store.collections as collection (collection.id)}<option
                    value={collection.id}>{collection.name}</option
                  >{/each}</select
              ></label
            ><button
              class="button"
              disabled={!attachCollection}
              onclick={() =>
                store.addToCollection(
                  attachCollection,
                  selected!.kind as 'source' | 'finding' | 'dossier' | 'note',
                  selected!.id,
                )}>Link canonical record</button
            >{/if}
        </div>
        <p class="research-muted">
          Suggested review: check exact spans, source independence, unresolved contradictions,
          citation completeness and asset rights before reuse.
        </p>
      </section>{/if}
  </div>
</div>

<style>
  .vault-layout {
    display: grid;
    grid-template-columns: 185px minmax(0, 1fr);
    gap: 13px;
    margin-top: 14px;
    align-items: start;
  }
  .vault-explorer {
    padding: 14px 10px;
    position: sticky;
    top: 14px;
  }
  .vault-explorer h3 {
    padding: 0 6px 10px;
  }
  .vault-explorer nav {
    display: grid;
    gap: 3px;
  }
  .vault-explorer nav > button {
    display: flex;
    gap: 7px;
    align-items: center;
    text-align: start;
    background: transparent;
    color: var(--muted);
    padding: 8px 7px;
    font-size: 10px;
    border: 1px solid transparent;
    border-radius: 5px;
  }
  .vault-explorer nav > button.active {
    background: var(--teal-soft);
    color: var(--teal);
    border-color: #335f57;
  }
  .vault-explorer small {
    margin-inline-start: auto;
  }
  .vault-explorer h4 {
    font-size: 8px;
    letter-spacing: 1px;
    color: var(--muted);
    padding: 17px 7px 5px;
  }
  .vault-explorer p {
    font-size: 9px;
    line-height: 1.8;
    color: var(--muted);
    padding: 10px 7px;
  }
  .vault-content {
    min-width: 0;
  }
  .vault-controls {
    display: flex;
    gap: 7px;
    flex-wrap: wrap;
  }
  .vault-controls .search-field {
    flex: 1;
    min-width: 180px;
  }
  .result-count {
    font-size: 10px;
    color: var(--muted);
    margin: 12px 0;
  }
  .research-vault-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(215px, 1fr));
    gap: 11px;
  }
  .research-vault-grid.list {
    grid-template-columns: 1fr;
  }
  .vault-record {
    border: 1px solid var(--border);
    border-radius: 8px;
    background: #0d1e27;
    min-width: 0;
  }
  .vault-record.selected {
    border-color: #52968a;
  }
  .vault-record > button {
    width: 100%;
    text-align: start;
    background: none;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 9px;
    min-height: 220px;
  }
  .vault-kind {
    display: flex;
    gap: 7px;
    align-items: center;
    color: var(--teal);
    font-size: 10px;
    text-transform: capitalize;
  }
  .vault-record h3 {
    font-size: 12px;
    line-height: 1.65;
    overflow-wrap: anywhere;
  }
  .vault-record p {
    font-size: 10px;
    color: var(--muted);
    line-height: 1.8;
    display: -webkit-box;
    -webkit-line-clamp: 4;
    line-clamp: 4;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .vault-record > button > div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 9px;
    width: 100%;
    margin-top: auto;
  }
  .vault-record small {
    font-size: 9px;
    color: var(--muted);
  }
  .list .vault-record > button {
    min-height: 0;
    display: grid;
    grid-template-columns: 100px minmax(0, 1fr) 160px;
    align-items: center;
  }
  .list .vault-record p {
    display: none;
  }
  .new-collection {
    grid-template-columns: minmax(180px, 1fr) auto;
    align-items: end;
    margin-top: 15px;
    max-width: 580px;
  }
  .vault-intelligence {
    margin-top: 14px;
  }
  .vault-intelligence p {
    font-size: 11px;
    line-height: 1.8;
    color: var(--muted);
    margin: 9px 0;
  }
  .vault-intelligence h3 {
    margin: 15px 0 9px;
  }
  .vault-intelligence > .research-actions {
    margin: 16px 0;
    align-items: end;
  }
  .vault-intelligence .research-record {
    margin: 10px 0;
  }
  .vault-intelligence .record-open {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  @media (max-width: 1050px) {
    .vault-layout {
      grid-template-columns: 1fr;
    }
    .vault-explorer {
      position: static;
    }
    .vault-explorer nav {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
    }
    .vault-explorer h4 {
      width: 100%;
      padding-top: 10px;
    }
    .vault-explorer p {
      padding: 6px;
    }
    .list .vault-record > button {
      grid-template-columns: 1fr;
    }
    .new-collection {
      grid-template-columns: 1fr;
    }
  }
</style>
