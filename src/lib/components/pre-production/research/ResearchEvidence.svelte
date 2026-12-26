<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { ResearchStore } from '$lib/research/research.state.svelte';
  import type { ClaimStatus, EvidenceRelation, ReviewStatus } from '$lib/research/models';

  let { store }: { store: ResearchStore } = $props();
  let sourceSearch = $state('');
  let collectedOnly = $state(false);
  let previewMode = $state<'Original' | 'Annotated' | 'Compare' | 'Segments'>('Original');
  let snapshotId = $state('');
  let spanId = $state('');
  let compareSnapshotId = $state('');
  let extractionClaimId = $state('');
  let relation = $state<EvidenceRelation>('contextualizes');
  let claimSearch = $state('');
  let claimFilter = $state('all');
  let decision = $state<ClaimStatus>('insufficient');
  let rationale = $state('');
  let evidenceDecision = $state<ReviewStatus>('pending');
  let evidenceRationale = $state('');
  let evidenceReviewContext = $state('');
  let reviewContext = $state('');
  let projectContext = $state('');
  let noteTitle = $state('');
  let noteText = $state('');
  let newSourceTitle = $state('');
  let newSourcePublisher = $state('');
  let newSourceExcerpt = $state('');
  let newClaimText = $state('');
  let source = $derived(store.selectedSource ?? store.sources[0]);
  let claim = $derived(store.selectedClaim ?? store.claims[0]);
  let versions = $derived(
    source
      ? store.data.snapshots
          .filter((item) => item.sourceId === source.id)
          .toSorted((a, b) => b.version - a.version)
      : [],
  );
  let snapshot = $derived(
    versions.find((item) => item.id === snapshotId) ??
      (source ? store.sourceSnapshot(source.id) : undefined),
  );
  let spans = $derived(store.data.spans.filter((item) => item.snapshotId === snapshot?.id));
  let selectedSpan = $derived(spans.find((item) => item.id === spanId) ?? spans[0]);
  let existingEvidence = $derived(
    store.evidence.find((item) => item.sourceSpanId === selectedSpan?.id),
  );
  let extractionAlreadyExists = $derived(
    Boolean(
      existingEvidence &&
      (!extractionClaimId ||
        store.links.some(
          (link) =>
            link.evidenceId === existingEvidence.id &&
            link.claimId === extractionClaimId &&
            link.relation === relation,
        )),
    ),
  );
  let comparison = $derived(
    store.data.snapshots.find(
      (item) =>
        item.id === compareSnapshotId &&
        item.id !== snapshot?.id &&
        store.sources.some((candidate) => candidate.id === item.sourceId),
    ),
  );
  let visibleSources = $derived(
    store.sources.filter(
      (item) =>
        (!collectedOnly || item.collected) &&
        `${item.title} ${item.publisher}`.toLowerCase().includes(sourceSearch.toLowerCase()),
    ),
  );
  let visibleClaims = $derived(
    store.claims.filter(
      (item) =>
        (claimFilter === 'all' || item.status === claimFilter) &&
        `${item.id} ${item.text}`.toLowerCase().includes(claimSearch.toLowerCase()),
    ),
  );
  let selectedLinks = $derived(claim ? store.linksForClaim(claim.id) : []);
  let challenge = $derived(
    store.data.challenges
      .filter((item) => item.projectId === store.projectId && item.claimId === claim?.id)
      .at(-1),
  );
  let impact = $derived(
    store.data.impacts
      .filter((item) => item.projectId === store.projectId && item.sourceId === source?.id)
      .at(-1),
  );
  let decisions = $derived(store.data.decisions.filter((item) => item.claimId === claim?.id));
  let linkedVisuals = $derived(store.visuals.filter((item) => item.sourceId === source?.id));
  $effect(() => {
    if (projectContext !== store.projectId) {
      projectContext = store.projectId;
      sourceSearch = '';
      collectedOnly = false;
      snapshotId = '';
      spanId = '';
      compareSnapshotId = '';
      extractionClaimId = '';
      claimSearch = '';
      claimFilter = 'all';
      noteTitle = '';
      noteText = '';
    }
    if (reviewContext !== claim?.id) {
      reviewContext = claim?.id ?? '';
      rationale = '';
      decision = 'insufficient';
    }
    if (evidenceReviewContext !== existingEvidence?.id) {
      evidenceReviewContext = existingEvidence?.id ?? '';
      evidenceDecision = existingEvidence?.reviewStatus ?? 'pending';
      evidenceRationale = '';
    }
  });
  function selectSource(id: string) {
    store.selectSource(id);
    snapshotId = '';
    spanId = '';
    compareSnapshotId = '';
  }
  function traceEvidence(id: string) {
    const item = store.evidence.find((evidence) => evidence.id === id);
    const span = store.data.spans.find((candidate) => candidate.id === item?.sourceSpanId);
    const version = store.data.snapshots.find((candidate) => candidate.id === span?.snapshotId);
    if (span && version) {
      store.selectSource(version.sourceId);
      snapshotId = version.id;
      spanId = span.id;
      previewMode = 'Annotated';
    }
  }
  function extract() {
    if (!selectedSpan) return;
    store.extractEvidence(selectedSpan.id, extractionClaimId || undefined, relation);
  }
  function review() {
    if (!claim || rationale.trim().length < 12) return;
    const previousDecisionCount = store.data.decisions.length;
    store.reviewClaim(claim.id, decision, rationale.trim());
    if (store.data.decisions.length > previousDecisionCount) rationale = '';
  }
  function reviewEvidence() {
    if (!existingEvidence || evidenceRationale.trim().length < 12) return;
    if (store.reviewEvidence(existingEvidence.id, evidenceDecision, evidenceRationale.trim()))
      evidenceRationale = '';
  }
  function createProjectSource(event: SubmitEvent) {
    event.preventDefault();
    const id = store.addSource({
      title: newSourceTitle,
      publisher: newSourcePublisher,
      excerpt: newSourceExcerpt,
    });
    if (id) {
      newSourceTitle = '';
      newSourcePublisher = '';
      newSourceExcerpt = '';
      snapshotId = '';
      spanId = '';
    }
  }
  function createProjectClaim(event: SubmitEvent) {
    event.preventDefault();
    const id = store.addClaim(newClaimText);
    if (id) {
      newClaimText = '';
    }
  }
</script>

<section class="research-evidence" aria-label="Sources and Evidence">
  <header class="evidence-intro">
    <div>
      <span class="eyebrow">SOURCES & EVIDENCE</span>
      <h2>Keep every claim connected to its basis.</h2>
      <p>
        Source credibility, evidence strength, independence, and reviewer decisions remain separate.
      </p>
    </div>
    <span class="demo-badge">ILLUSTRATIVE RECORDS</span>
  </header>
  <div class="source-inspection-layout">
    <aside class="source-desk" aria-label="Source desk">
      <header>
        <h3>Source desk</h3>
        <span>{visibleSources.length} sources</span>
      </header>
      <label class="search-field"
        ><Icon name="search" size={14} /><input
          aria-label="Search evidence sources"
          bind:value={sourceSearch}
          placeholder="Find a source…"
        /></label
      ><label class="checkbox-label"
        ><input type="checkbox" bind:checked={collectedOnly} />Collected sources only</label
      >
      <div class="desk-sources">
        {#each visibleSources as item (item.id)}<button
            class:active={source?.id === item.id}
            aria-pressed={source?.id === item.id}
            onclick={() => selectSource(item.id)}
            ><span
              >{item.type} · {item.year}<Icon
                name={item.collected ? 'checks' : 'file'}
                size={13}
              /></span
            ><strong>{item.title}</strong><small
              >{item.publisher} · credibility {item.credibility}</small
            ></button
          >{:else}<p class="muted-copy">
            No matching sources. Add candidates from Discovery or broaden the filters.
          </p>{/each}
      </div>
      <button class="button full-width" onclick={() => store.navigate('discovery')}
        ><Icon name="search" size={13} />Discover sources</button
      >
      <details class="local-add-box">
        <summary><Icon name="plus" size={13} />Add project source</summary>
        <form class="local-add-form" onsubmit={createProjectSource}>
          <label>
            Source title
            <input
              aria-label="New source title"
              dir="auto"
              required
              placeholder="e.g. Historical Baghdad Canal Map (1854)"
              bind:value={newSourceTitle}
            />
          </label>
          <label>
            Publisher / archive
            <input
              aria-label="New source publisher"
              dir="auto"
              placeholder="e.g. Ottoman Cartographic Archive"
              bind:value={newSourcePublisher}
            />
          </label>
          <label>
            Primary excerpt
            <textarea
              aria-label="New source excerpt"
              dir="auto"
              rows="3"
              required
              placeholder="Located passage captured in snapshot v1…"
              bind:value={newSourceExcerpt}></textarea>
          </label>
          <button type="submit" class="button primary">Capture source snapshot</button>
        </form>
      </details>
    </aside>
    <section class="source-inspector" aria-label="Source inspector">
      {#if source}
        <header class="source-inspector-heading">
          <div>
            <span class="eyebrow">SOURCE INSPECTOR</span>
            <h3>{source.title}</h3>
            <p>{source.publisher} · {source.year} · {source.lineage}</p>
          </div>
          <button
            class="icon-button"
            aria-label={`${source.bookmarked ? 'Unbookmark' : 'Bookmark'} evidence source`}
            aria-pressed={source.bookmarked}
            onclick={() => store.bookmarkSource(source.id)}
            ><Icon name="bookmark" size={16} /></button
          >
        </header>
        <div class="preview-toolbar">
          <div class="preview-tabs" aria-label="Source preview modes">
            {#each ['Original', 'Annotated', 'Compare', 'Segments'] as mode (mode)}<button
                class:active={previewMode === mode}
                aria-pressed={previewMode === mode}
                onclick={() => (previewMode = mode as typeof previewMode)}>{mode}</button
              >{/each}
          </div>
          <label
            >Snapshot<select
              aria-label="Source snapshot version"
              value={snapshot?.id ?? ''}
              onchange={(event) => {
                snapshotId = event.currentTarget.value;
                spanId = '';
              }}
              >{#each versions as version (version.id)}<option value={version.id}
                  >v{version.version}{version.id === source.currentSnapshotId
                    ? ' · current'
                    : ' · preserved'}</option
                >{/each}</select
            ></label
          >
        </div>
        {#if snapshot}
          <div class="snapshot-context">
            <span class="demo-badge">MOCK {source.type.toUpperCase()} PREVIEW</span><span
              >Snapshot v{snapshot.version} · immutable</span
            >{#if snapshot.id !== source.currentSnapshotId}<strong>Historic evidence basis</strong
              >{/if}
          </div>
          {#if previewMode === 'Original'}<article class="source-document">
              <span class="document-caption">Source content is untrusted reference data.</span>
              <p>{snapshot.content}</p>
            </article>
          {:else if previewMode === 'Annotated'}<div class="annotated-document">
              {#each spans as span (span.id)}{@const extracted = store.evidence.filter(
                  (item) => item.sourceSpanId === span.id,
                )}<button
                  class:selected={selectedSpan?.id === span.id}
                  onclick={() => (spanId = span.id)}
                  ><small>{span.locator} · {span.kind} · {extracted.length} evidence records</small
                  ><span>{span.text}</span>{#if extracted.length}<em
                      >Extracted · review status: {extracted
                        .map((item) => item.reviewStatus)
                        .join(', ')}</em
                    >{/if}</button
                >{:else}<p class="muted-copy">This snapshot has no extractable spans.</p>{/each}
            </div>
          {:else if previewMode === 'Compare'}<label class="compare-picker"
              >Compare with another immutable snapshot<select
                aria-label="Snapshot to compare"
                bind:value={compareSnapshotId}
                ><option value="">Choose a source version</option
                >{#each store.data.snapshots.filter((item) => item.id !== snapshot?.id && store.sources.some((candidate) => candidate.id === item.sourceId)) as version (version.id)}<option
                    value={version.id}
                    >{store.sources.find((item) => item.id === version.sourceId)?.title} · v{version.version}</option
                  >{/each}</select
              ></label
            >{#if comparison}<div class="version-comparison">
                {#each [snapshot, comparison] as version (version.id)}<article>
                    <h4>{store.sources.find((item) => item.id === version.sourceId)?.title}</h4>
                    <small>Snapshot v{version.version} · {version.id}</small>
                    <p>{version.content}</p>
                  </article>{/each}
              </div>{:else}<p class="muted-copy">
                Choose a preserved version or another source to compare. This preview does not
                perform automated document diffing.
              </p>{/if}
          {:else}<div class="source-segments">
              {#each spans as span (span.id)}<button
                  class:selected={selectedSpan?.id === span.id}
                  aria-pressed={selectedSpan?.id === span.id}
                  onclick={() => (spanId = span.id)}
                  ><span class="segment-location"
                    ><Icon
                      name={span.kind === 'timestamp' ? 'play' : 'file'}
                      size={14}
                    />{span.locator}</span
                  >
                  <p>{span.text}</p>
                  <code>{span.id}</code></button
                >{:else}<p class="muted-copy">
                  No document segments or media timestamps are available.
                </p>{/each}
            </div>{/if}
          <details class="source-metadata">
            <summary>Source details & immutable provenance</summary>
            <dl>
              <dt>Source identity</dt>
              <dd>{source.id}</dd>
              <dt>Citation</dt>
              <dd>{source.citation}</dd>
              <dt>Credibility assessment</dt>
              <dd>{source.credibility} · fixture classification</dd>
              <dt>Independence group</dt>
              <dd>{source.independenceGroup}</dd>
              <dt>Snapshot identity</dt>
              <dd>{snapshot.id}</dd>
              <dt>Captured</dt>
              <dd>{snapshot.capturedAt}</dd>
              <dt>Integrity reference</dt>
              <dd>{snapshot.contentHash}</dd>
              <dt>Rights / provenance</dt>
              <dd>
                Illustrative material. Citation, permissions, and source claims require review.
              </dd>
            </dl>
          </details>
          <section class="extraction-panel">
            <h4>Extract traceable evidence</h4>
            <p class="muted-copy">
              Extraction records a span. It does not verify a claim or assign a reviewer decision.
            </p>
            <div class="extraction-fields">
              <label
                >Source span<select
                  aria-label="Evidence source span"
                  value={selectedSpan?.id ?? ''}
                  onchange={(event) => (spanId = event.currentTarget.value)}
                  >{#each spans as span (span.id)}<option value={span.id}
                      >{span.locator} · {span.text.slice(0, 80)}</option
                    >{/each}</select
                ></label
              ><label
                >Optional claim<select
                  aria-label="Claim to link extracted evidence"
                  bind:value={extractionClaimId}
                  ><option value="">Extract without a claim link</option
                  >{#each store.claims as item (item.id)}<option value={item.id}>{item.text}</option
                    >{/each}</select
                ></label
              ><label
                >Evidence relationship<select
                  aria-label="Evidence relationship"
                  bind:value={relation}
                  disabled={!extractionClaimId}
                  ><option value="contextualizes">Contextualizes</option><option value="supports"
                    >Supports</option
                  ><option value="contradicts">Contradicts</option></select
                ></label
              ><button
                class="button primary"
                disabled={!selectedSpan || extractionAlreadyExists}
                onclick={extract}
                ><Icon
                  name={extractionAlreadyExists ? 'check' : 'plus'}
                  size={14}
                />{extractionAlreadyExists
                  ? 'Evidence already captured'
                  : 'Extract local evidence'}</button
              >
            </div>
            {#if extractionAlreadyExists}<p class="muted-copy">
                This span and relationship are already recorded. Choose another claim or
                relationship to add a new link.
              </p>{/if}
            {#if existingEvidence}
              <form
                class="evidence-review-form"
                onsubmit={(event) => {
                  event.preventDefault();
                  reviewEvidence();
                }}
              >
                <div class="evidence-review-heading">
                  <h4>Evidence editorial review</h4>
                  <span class="tag">{existingEvidence.reviewStatus}</span>
                </div>
                <p class="muted-copy">
                  Review the selected evidence item separately from its claims. This manual fixture
                  decision changes editorial review status only. Evidence strength, source
                  credibility, and claim validation remain unchanged.
                </p>
                <p class="evidence-record-reference">
                  <code>{existingEvidence.id}</code> · strength {existingEvidence.quality} · snapshot
                  v{snapshot.version} · {selectedSpan?.locator}
                </p>
                <label
                  >Evidence review decision<select
                    aria-label="Evidence editorial review decision"
                    bind:value={evidenceDecision}
                    ><option value="pending">Pending further review</option><option value="approved"
                      >Approve evidence editorially</option
                    ><option value="rejected">Reject evidence for use</option></select
                  ></label
                >
                <label
                  >Evidence reviewer rationale<textarea
                    aria-label="Evidence review rationale"
                    rows="3"
                    minlength="12"
                    bind:value={evidenceRationale}
                    placeholder="Explain the source span, limitations, and reason for this editorial decision."
                    required></textarea></label
                >
                <small class="muted-copy"
                  >Use at least 12 characters. The rationale is retained as a source-linked research
                  note.</small
                >
                <button class="button" disabled={evidenceRationale.trim().length < 12}
                  ><Icon name="clipboard" size={13} />Record evidence review</button
                >
              </form>
            {/if}
          </section>
        {:else}<p class="muted-copy">No source snapshot is available.</p>{/if}
        <section class="source-lineage">
          <h4>Research lineage</h4>
          <div>
            <span class="tag">{source.lineage}</span><span class="tag"
              >Group: {source.independenceGroup}</span
            >
          </div>
          {#if source.derivedFromSourceId}{@const ancestor = store.sources.find(
              (item) => item.id === source.derivedFromSourceId,
            )}
            <p>
              Derived from: <button
                class="text-button"
                disabled={!ancestor}
                onclick={() => {
                  if (ancestor) selectSource(ancestor.id);
                }}>{ancestor?.title ?? source.derivedFromSourceId}</button
              >
            </p>{/if}{#each store.sources.filter((item) => item.derivedFromSourceId === source.id) as derivative (derivative.id)}<p
            >
              Referenced by: <button class="text-button" onclick={() => selectSource(derivative.id)}
                >{derivative.title}</button
              >
            </p>{/each}
          <p class="muted-copy">
            Several publications may share one original observation. Publisher count does not
            establish evidence independence.
          </p>
        </section>
        <section class="revision-panel">
          <header>
            <div>
              <h4>Source revision impact</h4>
              <p class="muted-copy">
                Create an illustrative new version and flag dependent records. Existing evidence
                keeps its original snapshot.
              </p>
            </div>
            <button
              class="button"
              onclick={() => {
                store.reviseSource(source.id);
                snapshotId = '';
                spanId = '';
              }}><Icon name="refresh" size={13} />Simulate source revision</button
            >
          </header>
          {#if impact}<div class="revision-result">
              <span class="tag amber"
                >{impact.acknowledged ? 'Impact acknowledged' : 'Human review required'}</span
              >
              <p><code>{impact.previousSnapshotId}</code> → <code>{impact.nextSnapshotId}</code></p>
              <div class="impact-counts">
                <span>{impact.evidenceIds.length} evidence items</span><span
                  >{impact.claimIds.length} claims</span
                ><span>{impact.findingIds.length} findings</span><span
                  >{impact.artifactIds.length} production artifacts</span
                ><span>{impact.dossierIds.length} dossiers</span>
              </div>
              {#each store.data.artifacts.filter( (item) => impact.artifactIds.includes(item.id) ) as artifact (artifact.id)}<p
                >
                  <strong>{artifact.title}</strong> · {artifact.status} · {artifact.needsReview
                    ? 'flagged for review'
                    : 'review status unchanged'}
                </p>{/each}
              <p class="muted-copy">
                Dependent production text is preserved. Inspect Synthesis before preparing another
                handoff.
              </p>
              <button class="text-button" onclick={() => store.navigate('synthesis')}
                >Inspect affected findings and handoffs<Icon name="right" size={12} /></button
              >
            </div>{/if}
        </section>
      {:else}<p class="muted-copy">Select a source to inspect its evidence basis.</p>{/if}
    </section>
  </div>

  <section class="evidence-matrix" aria-label="Evidence matrix">
    <header>
      <div>
        <h3>Evidence matrix</h3>
        <p>
          Each atomic claim retains its support, conflicts, ancestry, and explicit review decision.
        </p>
      </div>
      <div class="matrix-filters">
        <label class="search-field"
          ><Icon name="search" size={13} /><input
            aria-label="Search claims"
            placeholder="Find an atomic claim…"
            bind:value={claimSearch}
          /></label
        ><select aria-label="Filter claims by validation status" bind:value={claimFilter}
          ><option value="all">All validation states</option><option value="unreviewed"
            >Unreviewed</option
          ><option value="supported">Supported</option><option value="challenged">Challenged</option
          ><option value="insufficient">Insufficient</option></select
        >
      </div>
    </header>
    <details class="local-add-box" style="margin-bottom: 12px;">
      <summary><Icon name="plus" size={13} />Add atomic claim</summary>
      <form class="local-add-form" onsubmit={createProjectClaim}>
        <label>
          Claim statement
          <input
            aria-label="New claim text"
            dir="auto"
            required
            placeholder="e.g. Canal realignment shifted east-bank residential growth after 1854."
            bind:value={newClaimText}
          />
        </label>
        <button type="submit" class="button primary">Record atomic claim</button>
      </form>
    </details>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard users need to scroll the wide evidence matrix.) -->
    <div class="matrix-scroll" tabindex="0" role="region" aria-label="Scrollable evidence matrix">
      <table>
        <caption
          >Source credibility and evidence strength are independent of claim validation.</caption
        ><thead
          ><tr
            ><th scope="col">Atomic claim</th><th scope="col">Linked sources / quality</th><th
              scope="col">Supporting evidence</th
            ><th scope="col">Contradicting evidence</th><th scope="col">Evidence strength</th><th
              scope="col">Independence</th
            ><th scope="col">Validation / reviewer decision</th><th scope="col"
              >Production relevance</th
            ></tr
          ></thead
        ><tbody
          >{#each visibleClaims as item (item.id)}{@const links = store.linksForClaim(
              item.id,
            )}{@const items = store.evidenceForClaim(item.id)}{@const sourceIds = [
              ...new Set(
                items
                  .map((evidence) => store.sourceForEvidence(evidence.id)?.id)
                  .filter((id): id is string => Boolean(id)),
              ),
            ]}{@const groups = store.independentGroups(item.id)}{@const lastDecision =
              store.data.decisions.filter((entry) => entry.claimId === item.id).at(-1)}<tr
              class:selected={claim?.id === item.id}
              ><th scope="row"
                ><button
                  aria-pressed={claim?.id === item.id}
                  onclick={() => store.selectClaim(item.id)}
                  ><code>{item.id}</code>{item.text}</button
                ></th
              ><td
                >{#each sourceIds as id (id)}{@const linkedSource = store.sources.find(
                    (candidate) => candidate.id === id,
                  )}<button class="matrix-source" onclick={() => selectSource(id)}
                    >{linkedSource?.title}<small>Credibility: {linkedSource?.credibility}</small
                    ></button
                  >{:else}<span>No linked sources</span>{/each}</td
              ><td
                >{links.filter((link) => link.relation === 'supports').length} records<small
                  >{links.filter(
                    (link) => link.relation === 'supports' && link.reviewStatus === 'approved',
                  ).length} links reviewed</small
                ></td
              ><td class:has-conflict={links.some((link) => link.relation === 'contradicts')}
                >{links.filter((link) => link.relation === 'contradicts').length} records<small
                  >{links.filter((link) => link.relation === 'contextualizes').length} contextual links</small
                ></td
              ><td
                >{#each [...new Set(items.map((evidence) => evidence.quality))] as quality (quality)}<span
                    class="table-tag">{quality}</span
                  >{:else}<span>Unassessed</span>{/each}</td
              ><td
                >{groups.length} supporting groups<small
                  >Across {sourceIds.length} linked publications</small
                >{#each groups as group (group)}<code class="group-code">{group}</code>{/each}</td
              ><td
                ><span class="validation-state" class:has-conflict={item.status === 'challenged'}
                  >{item.status}</span
                ><small
                  >{lastDecision
                    ? `${lastDecision.reviewerId} · r${lastDecision.claimRevision}`
                    : 'No reviewer decision'}</small
                >{#if lastDecision}<small>{lastDecision.rationale}</small>{/if}</td
              ><td>{item.productionRelevance}</td></tr
            >{:else}<tr><td colspan="8">No claims match these filters.</td></tr>{/each}</tbody
        >
      </table>
    </div>
  </section>

  <div class="evidence-lower-grid">
    <section class="claim-inspector" aria-label="Claim inspector">
      {#if claim}<header>
          <div>
            <span class="eyebrow">CLAIM INSPECTOR · REVISION {claim.revision}</span>
            <h3>{claim.text}</h3>
          </div>
          <span class="tag">{claim.status}</span>
        </header>
        <p class="muted-copy">
          Claim identity: <code>{claim.id}</code> · Production relevance: {claim.productionRelevance}
        </p>
        <div class="claim-evidence-links">
          {#each selectedLinks as link (link.id)}{@const evidence = store.evidence.find(
              (item) => item.id === link.evidenceId,
            )}{@const span = store.data.spans.find(
              (item) => item.id === evidence?.sourceSpanId,
            )}{@const basis = store.data.snapshots.find(
              (item) => item.id === span?.snapshotId,
            )}{@const linkedSource = store.sources.find((item) => item.id === basis?.sourceId)}
            <article class:conflicting-link={link.relation === 'contradicts'}>
              <div>
                <span class="tag">{link.relation}</span><span class="link-review"
                  >Link review: {link.reviewStatus}</span
                >
              </div>
              <p>{evidence?.summary ?? 'Missing evidence record'}</p>
              <small
                >Evidence: {evidence?.quality ?? 'unassessed'} · Source credibility: {linkedSource?.credibility ??
                  'unassessed'} · Group: {linkedSource?.independenceGroup ?? 'unknown'}</small
              >
              <p class="link-rationale">{link.rationale}</p>
              <button class="trace-link" onclick={() => traceEvidence(link.evidenceId)}
                >{linkedSource?.title ?? 'Source unavailable'} → snapshot v{basis?.version ?? '?'} → {span?.locator ??
                  'span unavailable'}<Icon name="right" size={12} /></button
              ><code>{evidence?.id} · {span?.id} · {basis?.id}</code>
            </article>{:else}<p class="muted-copy">
              No evidence links. Select a source span and extract it with this claim association.
            </p>{/each}
        </div>
        <form
          class="claim-review"
          onsubmit={(event) => {
            event.preventDefault();
            review();
          }}
        >
          <h4>Record a manual validation decision</h4>
          <p class="muted-copy">
            Review the actual evidence and conflicts. A high-credibility publisher never approves a
            claim automatically.
          </p>
          <label
            >Decision<select aria-label="Manual claim validation decision" bind:value={decision}
              ><option value="insufficient">Insufficient evidence</option><option value="challenged"
                >Challenged / conflict remains</option
              ><option value="supported">Supported after manual review</option><option
                value="unreviewed">Return to unreviewed</option
              ></select
            ></label
          ><label
            >Reviewer rationale<textarea
              aria-label="Claim review rationale"
              rows="3"
              minlength="12"
              bind:value={rationale}
              placeholder="Explain the evidence basis, uncertainty, and remaining limitations."
              required></textarea></label
          ><small class="muted-copy">Use at least 12 characters to explain the decision.</small
          ><button class="button primary" disabled={rationale.trim().length < 12}
            ><Icon name="clipboard" size={13} />Record local reviewer decision</button
          >
        </form>
        <section class="claim-challenge">
          <header>
            <div>
              <h4>Claim Challenge</h4>
              <p class="muted-copy">
                Inspect adversarial review prompts derived from existing fixture links.
              </p>
            </div>
            <button class="button" onclick={() => store.challengeClaim(claim.id)}
              ><Icon name="shield" size={13} />Simulate claim challenge</button
            >
          </header>
          {#if challenge}<div class="challenge-result">
              <span class="demo-badge">DETERMINISTIC REVIEW PROPOSAL</span>
              <p>
                Input claim revision {challenge.claimRevision}{challenge.claimRevision !==
                claim.revision
                  ? ' · Claim has changed; repeat the challenge before relying on this preview.'
                  : ''}
              </p>
              <dl>
                <dt>Supporting records</dt>
                <dd>{challenge.supportingIds.length}</dd>
                <dt>Conflicting records</dt>
                <dd>{challenge.conflictingIds.length}</dd>
              </dl>
              <h5>Potential weaknesses</h5>
              <ul>
                {#each challenge.weaknesses as weakness (weakness)}<li>{weakness}</li>{/each}
              </ul>
              <h5>Missing information</h5>
              <ul>
                {#each challenge.missingInformation as missing (missing)}<li>{missing}</li>{/each}
              </ul>
              <h5>Review recommendations</h5>
              <ul>
                {#each challenge.recommendations as recommendation (recommendation)}<li>
                    {recommendation}
                  </li>{/each}
              </ul>
              <p class="muted-copy">
                This proposal does not create a validation decision or change a production artifact.
              </p>
            </div>{/if}
        </section>
        <details class="decision-history">
          <summary>Reviewer history ({decisions.length})</summary
          >{#each [...decisions].reverse() as entry (entry.id)}<article>
              <strong>{entry.decision} · claim r{entry.claimRevision}</strong>
              <p>{entry.rationale}</p>
              <small
                >{entry.reviewerId} · {entry.reviewedAt} · {entry.evidenceLinkIds.length} linked records
                reviewed</small
              >
            </article>{:else}<p class="muted-copy">
              No manual validation decisions are recorded.
            </p>{/each}
        </details>{:else}<p class="muted-copy">Select a claim in the evidence matrix.</p>{/if}
    </section>
    <aside class="evidence-supporting-panel" aria-label="Visual references and research notes">
      <section>
        <h3>Visual references</h3>
        {#each linkedVisuals as visual (visual.id)}<article class="visual-reference">
            {#if visual.image >= 0}<img
                src={`/images/reference-${visual.image}.png`}
                alt={`Illustrative reference: ${visual.title}`}
                loading="lazy"
              />{:else}<div class="visual-concept">
                <Icon name="image" size={28} /><span>Proposed visual · no asset attached</span>
              </div>{/if}
            <div>
              <h4>{visual.title}</h4>
              <p>{visual.proposedUse}</p>
              <span class="tag amber">Rights {visual.rights}</span><button
                class="text-button"
                onclick={() => selectSource(visual.sourceId)}
                >Inspect source<Icon name="right" size={12} /></button
              >
            </div>
          </article>{:else}<p class="muted-copy">
            No visual references are linked to the selected source.
          </p>{/each}
      </section>
      <section>
        <h3>Research notes</h3>
        <form
          class="research-note-form"
          onsubmit={(event) => {
            event.preventDefault();
            if (noteTitle.trim() && noteText.trim()) {
              store.addNote(noteTitle.trim(), noteText.trim(), source ? [source.id] : []);
              noteTitle = '';
              noteText = '';
            }
          }}
        >
          <label
            >Note title<input
              aria-label="Research note title"
              bind:value={noteTitle}
              required
            /></label
          ><label
            >Research observation<textarea
              aria-label="Research note text"
              bind:value={noteText}
              rows="4"
              required></textarea></label
          ><button class="button" disabled={!noteTitle.trim() || !noteText.trim()}
            ><Icon name="plus" size={13} />Save note with source context</button
          >
        </form>
        {#each store.notes
          .filter((note) => !source || note.sourceIds.includes(source.id))
          .toReversed()
          .slice(0, 5) as note (note.id)}<article class="research-note">
            <h4>{note.title}</h4>
            <p>{note.text}</p>
            <small>{note.sourceIds.length} source links · {note.updatedAt}</small>
          </article>{/each}
      </section>
      <section>
        <h3>Review queue</h3>
        {#each store.data.reviews.filter((item) => item.projectId === store.projectId && item.status === 'pending' && (item.kind === 'claim' || item.kind === 'revision')) as item (item.id)}<button
            class="review-queue-item"
            onclick={() => {
              if (item.kind === 'claim') store.selectClaim(item.entityId);
              else {
                const revision = store.data.impacts.find(
                  (candidate) => candidate.id === item.entityId,
                );
                if (revision) selectSource(revision.sourceId);
                else store.navigate('overview');
              }
            }}
            ><span class="tag amber">{item.kind}</span><strong>{item.title}</strong><small
              >{item.rationale}</small
            ></button
          >{:else}<p class="muted-copy">No pending claim or revision reviews.</p>{/each}
      </section>
    </aside>
  </div>
</section>

<style>
  .research-evidence {
    min-width: 0;
  }
  .evidence-intro {
    display: flex;
    justify-content: space-between;
    gap: 15px;
    align-items: start;
    margin-bottom: 19px;
  }
  .evidence-intro h2 {
    font-size: 19px;
    font-weight: 550;
    line-height: 1.5;
    margin: 7px 0;
  }
  .evidence-intro p {
    font-size: 12px;
    color: var(--muted);
    line-height: 1.7;
  }
  .source-inspection-layout {
    display: grid;
    grid-template-columns: 225px minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .source-desk,
  .source-inspector,
  .evidence-matrix,
  .claim-inspector,
  .evidence-supporting-panel {
    border: 1px solid var(--border);
    background: var(--panel);
    border-radius: 8px;
    min-width: 0;
  }
  .source-desk {
    padding: 14px;
  }
  .source-desk > header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 7px;
    margin-bottom: 13px;
  }
  .source-desk h3 {
    font-size: 13px;
  }
  .source-desk > header > span {
    font-size: 10px;
    color: var(--muted);
  }
  .checkbox-label {
    display: flex;
    align-items: center;
    gap: 7px;
    color: var(--muted);
    font-size: 10px;
    margin: 13px 0;
  }
  .checkbox-label input {
    width: 12px;
    height: 12px;
    accent-color: var(--teal);
  }
  .desk-sources {
    display: grid;
    gap: 8px;
    max-height: 560px;
    overflow-y: auto;
    margin: 12px 0;
  }
  .desk-sources > button {
    text-align: start;
    display: grid;
    gap: 7px;
    border: 1px solid var(--border);
    background: #0d202a;
    border-radius: 6px;
    padding: 11px;
    color: #c2d3da;
  }
  .desk-sources > button.active {
    border-color: #4e8276;
    background: #15352e;
  }
  .desk-sources > button > span {
    display: flex;
    justify-content: space-between;
    gap: 7px;
    font-size: 9px;
    color: #80adae;
  }
  .desk-sources strong {
    font-size: 11px;
    line-height: 1.6;
    font-weight: 500;
  }
  .desk-sources small {
    font-size: 9px;
    line-height: 1.6;
    color: var(--muted);
  }
  .source-desk > .button {
    font-size: 10px;
  }
  .source-inspector {
    padding: 18px;
  }
  .source-inspector-heading {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    align-items: start;
  }
  .source-inspector-heading h3 {
    font-size: 17px;
    line-height: 1.5;
    font-weight: 550;
    margin: 8px 0;
  }
  .source-inspector-heading p {
    font-size: 11px;
    color: var(--muted);
    line-height: 1.7;
  }
  .preview-toolbar {
    display: flex;
    gap: 10px;
    align-items: end;
    justify-content: space-between;
    flex-wrap: wrap;
    margin: 17px 0;
  }
  .preview-tabs {
    display: flex;
    gap: 2px;
    border: 1px solid var(--border);
    border-radius: 5px;
    padding: 3px;
    flex-wrap: wrap;
    background: #0c1c26;
  }
  .preview-tabs > button {
    padding: 7px 9px;
    background: none;
    color: var(--muted);
    font-size: 11px;
    border-radius: 3px;
  }
  .preview-tabs > button.active {
    background: #204338;
    color: var(--teal);
  }
  label {
    display: grid;
    gap: 7px;
    font-size: 11px;
    color: #b3c9d1;
    min-width: 0;
  }
  select,
  input:not([type='checkbox']),
  textarea {
    width: 100%;
    min-width: 0;
    background: #0c1d26;
    color: var(--text);
    font: inherit;
    font-size: 11px;
    border: 1px solid #324953;
    border-radius: 5px;
    padding: 9px;
  }
  textarea {
    resize: vertical;
    line-height: 1.7;
  }
  .source-desk .search-field input,
  .matrix-filters .search-field input {
    border: 0;
    padding: 0;
  }
  .snapshot-context {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
    color: var(--muted);
    font-size: 10px;
    margin: 12px 0;
  }
  .snapshot-context strong {
    font-size: 10px;
    color: #d6bb7c;
  }
  .source-document {
    background: #0c1b23;
    border: 1px solid var(--border);
    padding: 23px;
    border-radius: 6px;
    min-height: 220px;
  }
  .document-caption {
    color: #6e939f;
    font-size: 9px;
  }
  .source-document > p {
    color: #c0d1d9;
    font-size: 13px;
    line-height: 1.95;
    white-space: pre-wrap;
    margin-top: 18px;
    overflow-wrap: anywhere;
  }
  .annotated-document,
  .source-segments {
    display: grid;
    gap: 9px;
  }
  .annotated-document > button,
  .source-segments > button {
    display: grid;
    gap: 9px;
    background: #0e222b;
    border: 1px solid #2d4953;
    border-radius: 6px;
    padding: 15px;
    text-align: start;
    color: #bcd1da;
  }
  .annotated-document > button.selected,
  .source-segments > button.selected {
    border-color: #528574;
    background: #16352f;
  }
  .annotated-document small {
    font-size: 9px;
    color: #8eafbc;
  }
  .annotated-document > button > span {
    font-size: 12px;
    line-height: 1.8;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .annotated-document em {
    font-size: 9px;
    color: #7fc0aa;
    font-style: normal;
  }
  .compare-picker {
    margin-bottom: 14px;
  }
  .version-comparison {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .version-comparison > article {
    padding: 15px;
    background: #0d2029;
    border: 1px solid var(--border);
    border-radius: 6px;
    min-width: 0;
  }
  .version-comparison h4 {
    font-size: 12px;
    line-height: 1.6;
  }
  .version-comparison small {
    font-size: 9px;
    color: var(--muted);
    display: block;
    line-height: 1.6;
    overflow-wrap: anywhere;
    margin: 7px 0;
  }
  .version-comparison p {
    font-size: 12px;
    line-height: 1.85;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    color: #a9c2cd;
  }
  .segment-location {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 10px;
    color: #8fbeb8;
  }
  .source-segments p {
    font-size: 12px;
    line-height: 1.8;
  }
  .source-segments code {
    font-size: 9px;
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .source-metadata {
    padding: 14px 0;
    border-bottom: 1px solid var(--border);
  }
  summary {
    font-size: 11px;
    color: #a9c5ce;
    cursor: pointer;
    list-style: revert;
  }
  dl {
    display: grid;
    grid-template-columns: minmax(100px, 0.4fr) minmax(0, 1fr);
    gap: 11px;
    font-size: 11px;
    line-height: 1.7;
    margin: 16px 0;
  }
  dt {
    color: var(--muted);
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .extraction-panel,
  .source-lineage {
    border-bottom: 1px solid var(--border);
    padding: 17px 0;
  }
  .source-inspector h4,
  .claim-inspector h4 {
    font-size: 12px;
    font-weight: 550;
    margin-bottom: 8px;
  }
  .muted-copy {
    font-size: 11px;
    line-height: 1.75;
    color: var(--muted);
  }
  .extraction-fields {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    align-items: end;
    margin-top: 13px;
  }
  .extraction-fields > .button {
    font-size: 11px;
    justify-content: center;
    white-space: normal;
  }
  .evidence-review-form {
    display: grid;
    gap: 12px;
    border: 1px solid #375259;
    border-radius: 7px;
    background: #142b31;
    padding: 15px;
    margin-top: 17px;
  }
  .evidence-review-heading {
    display: flex;
    gap: 10px;
    align-items: start;
    justify-content: space-between;
  }
  .evidence-review-heading h4 {
    margin-bottom: 0;
  }
  .evidence-record-reference {
    font-size: 10px;
    line-height: 1.7;
    color: #83b6af;
    overflow-wrap: anywhere;
  }
  .evidence-review-form > .button {
    justify-content: center;
    font-size: 11px;
    white-space: normal;
  }
  .source-lineage > div {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
    margin: 10px 0;
  }
  .source-lineage p {
    font-size: 11px;
    line-height: 1.7;
    margin: 8px 0;
  }
  .source-lineage .text-button {
    font-size: 11px;
    white-space: normal;
    text-align: start;
  }
  .revision-panel {
    padding-top: 17px;
  }
  .revision-panel > header,
  .claim-challenge > header {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 13px;
    flex-wrap: wrap;
  }
  .revision-panel .button,
  .claim-challenge .button {
    font-size: 10px;
    white-space: normal;
  }
  .revision-panel > header > div {
    flex: 1;
    min-width: 180px;
  }
  .revision-result {
    padding: 13px;
    margin-top: 14px;
    border: 1px solid #544d37;
    background: #292b22;
    border-radius: 6px;
  }
  .revision-result p {
    font-size: 11px;
    line-height: 1.7;
    margin: 9px 0;
    overflow-wrap: anywhere;
  }
  .impact-counts {
    display: flex;
    gap: 7px;
    flex-wrap: wrap;
    font-size: 10px;
    color: #cbbea0;
  }
  .impact-counts > span {
    border: 1px solid #4b4c36;
    border-radius: 4px;
    padding: 5px;
  }
  .revision-result .text-button {
    font-size: 10px;
    white-space: normal;
  }
  .evidence-matrix {
    margin-top: 18px;
    padding: 17px;
    overflow: hidden;
  }
  .evidence-matrix > header {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 15px;
    flex-wrap: wrap;
  }
  .evidence-matrix h3 {
    font-size: 15px;
  }
  .evidence-matrix > header p {
    font-size: 11px;
    color: var(--muted);
    line-height: 1.7;
    margin: 7px 0;
  }
  .matrix-filters {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .matrix-filters > .search-field {
    min-width: 200px;
  }
  .matrix-filters > select {
    width: auto;
    max-width: 190px;
  }
  .matrix-scroll {
    overflow-x: auto;
    margin-top: 14px;
    border: 1px solid var(--border);
    border-radius: 6px;
  }
  .matrix-scroll:focus-visible {
    outline: 2px solid var(--teal);
    outline-offset: 3px;
  }
  table {
    border-collapse: collapse;
    width: 100%;
    min-width: 1160px;
    table-layout: fixed;
  }
  caption {
    text-align: start;
    padding: 11px 13px;
    background: #122b31;
    color: #8facb4;
    font-size: 10px;
    line-height: 1.7;
  }
  th,
  td {
    padding: 12px 11px;
    vertical-align: top;
    border-bottom: 1px solid var(--border);
    border-inline-end: 1px solid var(--border);
    font-size: 11px;
    line-height: 1.75;
    overflow-wrap: anywhere;
  }
  thead th {
    background: #0b1d26;
    color: #a1bcc7;
    text-align: start;
    font-size: 10px;
    font-weight: 500;
  }
  thead th:first-child {
    width: 230px;
  }
  thead th:nth-child(2) {
    width: 190px;
  }
  tbody th {
    font-weight: 400;
    text-align: start;
  }
  tbody tr.selected {
    background: #15332e;
  }
  tbody th button {
    display: grid;
    gap: 6px;
    font-size: 11px;
    line-height: 1.75;
    background: none;
    padding: 0;
    color: #c1d6dc;
    text-align: start;
  }
  tbody th code {
    color: #83bdb5;
    font-size: 9px;
  }
  td {
    color: #a0b8c3;
  }
  td > small {
    display: block;
    font-size: 9px;
    color: var(--muted);
    line-height: 1.7;
    margin-top: 6px;
  }
  .matrix-source {
    display: block;
    background: none;
    text-align: start;
    color: #a9c9d3;
    padding: 0;
    margin-bottom: 10px;
    font-size: 10px;
    line-height: 1.6;
  }
  .matrix-source small {
    display: block;
    color: #79a59d;
    font-size: 9px;
    margin-top: 4px;
  }
  .has-conflict {
    color: #df9ba4;
  }
  .table-tag {
    display: inline-block;
    padding: 2px 5px;
    border: 1px solid #35505b;
    border-radius: 4px;
    margin: 0 3px 4px 0;
    font-size: 9px;
    text-transform: capitalize;
  }
  .validation-state {
    text-transform: capitalize;
    color: #b1c9cd;
  }
  .group-code {
    display: block;
    font-size: 8px;
    color: #6b939f;
    margin-top: 6px;
  }
  .evidence-lower-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.6fr) minmax(240px, 1fr);
    gap: 17px;
    margin-top: 18px;
    align-items: start;
  }
  .claim-inspector {
    padding: 18px;
  }
  .claim-inspector > header {
    display: flex;
    gap: 12px;
    align-items: start;
    justify-content: space-between;
  }
  .claim-inspector h3 {
    font-size: 16px;
    line-height: 1.6;
    font-weight: 550;
    margin: 8px 0 12px;
  }
  .claim-evidence-links {
    display: grid;
    gap: 11px;
    margin-top: 17px;
  }
  .claim-evidence-links > article {
    padding: 13px;
    border: 1px solid var(--border);
    border-inline-start: 2px solid #528b7a;
    border-radius: 6px;
    background: #0f232d;
  }
  .claim-evidence-links > article.conflicting-link {
    border-inline-start-color: #cb8894;
  }
  .claim-evidence-links > article > div {
    display: flex;
    gap: 8px;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
  }
  .link-review {
    color: var(--muted);
    font-size: 9px;
  }
  .claim-evidence-links article > p {
    font-size: 12px;
    line-height: 1.8;
    margin: 10px 0;
    color: #bdd0d8;
  }
  .claim-evidence-links article > small {
    font-size: 9px;
    line-height: 1.7;
    color: #85aaa9;
  }
  .claim-evidence-links article > p.link-rationale {
    font-size: 10px;
    color: var(--muted);
  }
  .trace-link {
    display: flex;
    align-items: start;
    gap: 6px;
    text-align: start;
    color: #83c5b6;
    background: none;
    font-size: 10px;
    line-height: 1.7;
    padding: 0;
  }
  .trace-link :global(svg) {
    flex-shrink: 0;
    margin-top: 3px;
  }
  .claim-evidence-links article > code {
    display: block;
    font-size: 8px;
    color: #657f8c;
    overflow-wrap: anywhere;
    margin-top: 8px;
  }
  .claim-review {
    margin-top: 19px;
    padding: 16px;
    border: 1px solid #375259;
    border-radius: 7px;
    background: #142c33;
    display: grid;
    gap: 11px;
  }
  .claim-review > .button {
    font-size: 11px;
    justify-content: center;
    white-space: normal;
  }
  .claim-challenge {
    padding-top: 20px;
    margin-top: 20px;
    border-top: 1px solid var(--border);
  }
  .claim-challenge > header > div {
    flex: 1;
    min-width: 170px;
  }
  .challenge-result {
    margin-top: 13px;
    padding: 14px;
    background: #1b2633;
    border: 1px solid #3b455b;
    border-radius: 6px;
  }
  .challenge-result p,
  .challenge-result li {
    font-size: 11px;
    line-height: 1.8;
    color: #a7b6c8;
  }
  .challenge-result p {
    margin: 9px 0;
  }
  .challenge-result h5 {
    font-size: 11px;
    color: #c4c9dc;
    margin: 15px 0 7px;
  }
  .challenge-result ul {
    list-style: disc;
    padding-inline-start: 17px;
  }
  .challenge-result dl {
    margin: 12px 0;
  }
  .decision-history {
    margin-top: 18px;
    padding-top: 16px;
    border-top: 1px solid var(--border);
  }
  .decision-history article {
    padding: 13px 0;
    border-bottom: 1px solid var(--border);
  }
  .decision-history strong {
    font-size: 11px;
    font-weight: 500;
  }
  .decision-history p {
    font-size: 11px;
    line-height: 1.8;
    color: #a0b7c2;
    margin: 7px 0;
  }
  .decision-history small {
    font-size: 9px;
    color: var(--muted);
    line-height: 1.6;
  }
  .evidence-supporting-panel {
    padding: 17px;
  }
  .evidence-supporting-panel > section + section {
    padding-top: 19px;
    margin-top: 19px;
    border-top: 1px solid var(--border);
  }
  .evidence-supporting-panel h3 {
    font-size: 14px;
    margin-bottom: 14px;
  }
  .visual-reference {
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: 7px;
    background: #0e222b;
    margin-top: 10px;
  }
  .visual-reference > img {
    width: 100%;
    height: 130px;
    object-fit: cover;
  }
  .visual-reference > div.visual-concept {
    min-height: 110px;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 12px;
    color: #81b9b0;
    font-size: 10px;
    background: #143039;
    border-bottom: 1px solid var(--border);
  }
  .visual-reference > div {
    padding: 12px;
  }
  .visual-reference h4 {
    font-size: 12px;
    line-height: 1.7;
  }
  .visual-reference p {
    font-size: 11px;
    color: var(--muted);
    line-height: 1.7;
    margin: 7px 0;
  }
  .visual-reference .text-button {
    display: flex;
    margin-top: 10px;
    font-size: 10px;
  }
  .research-note-form {
    display: grid;
    gap: 12px;
  }
  .research-note-form > .button {
    font-size: 10px;
    white-space: normal;
  }
  .research-note {
    border-top: 1px solid var(--border);
    padding: 14px 0;
  }
  .research-note h4 {
    font-size: 12px;
  }
  .research-note p {
    font-size: 11px;
    line-height: 1.8;
    white-space: pre-wrap;
    color: #a5bec9;
    margin: 8px 0;
  }
  .research-note small {
    font-size: 9px;
    color: var(--muted);
    line-height: 1.7;
  }
  .review-queue-item {
    display: grid;
    gap: 8px;
    padding: 12px;
    text-align: start;
    background: #20291f;
    border: 1px solid #424c33;
    border-radius: 6px;
    width: 100%;
    margin: 10px 0;
    color: #c2ccae;
  }
  .review-queue-item strong {
    font-weight: 500;
    font-size: 11px;
    line-height: 1.7;
  }
  .review-queue-item small {
    font-size: 10px;
    color: #9ba78e;
    line-height: 1.7;
  }
  .review-queue-item > .tag {
    justify-self: start;
  }
  @media (max-width: 1200px) {
    .source-inspection-layout {
      grid-template-columns: 210px minmax(0, 1fr);
    }
    .source-inspector {
      padding: 15px;
    }
    .version-comparison,
    .evidence-lower-grid {
      grid-template-columns: 1fr;
    }
    .source-inspector-heading h3 {
      font-size: 15px;
    }
    .extraction-fields {
      grid-template-columns: 1fr;
    }
    .claim-inspector,
    .evidence-supporting-panel {
      padding: 15px;
    }
    .source-document {
      padding: 18px;
    }
  }
  @media (max-width: 850px) {
    .source-inspection-layout {
      grid-template-columns: 1fr;
    }
    .desk-sources {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      max-height: 280px;
    }
    .evidence-intro {
      flex-wrap: wrap;
    }
    .evidence-intro h2 {
      font-size: 17px;
    }
    .source-inspector-heading h3 {
      font-size: 16px;
    }
    .preview-tabs > button {
      font-size: 10px;
    }
    .evidence-matrix {
      padding: 12px;
    }
    dl {
      grid-template-columns: 1fr;
      gap: 6px;
    }
    .matrix-filters {
      width: 100%;
    }
    .matrix-filters > .search-field {
      min-width: 0;
      width: 100%;
    }
    .matrix-filters > select {
      width: 100%;
      max-width: none;
    }
  }
  .local-add-box {
    margin-top: 10px;
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 8px 10px;
    background: rgba(255, 255, 255, 0.02);
  }
  .local-add-box summary {
    cursor: pointer;
    font-size: 12px;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .local-add-form {
    display: grid;
    gap: 8px;
    margin-top: 10px;
  }
  .local-add-form label {
    display: grid;
    gap: 4px;
    font-size: 11px;
    color: var(--muted);
  }
  .local-add-form input,
  .local-add-form textarea {
    padding: 7px 9px;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: #11252f;
    color: var(--text);
    font-size: 12px;
  }
</style>
