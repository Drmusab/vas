<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { ResearchStore } from '$lib/research/research.state.svelte';
  import type { ResearchLens, SearchMode, SourceType } from '$lib/research/models';

  let { store }: { store: ResearchStore } = $props();
  const lenses: ResearchLens[] = [
    'Scientific',
    'Technical',
    'Historical',
    'Human-Centric',
    'Comparative',
    'Clinical',
    'Market',
    'Workflow',
    'Content',
  ];
  const sourceTypes: SourceType[] = [
    'Paper',
    'Report',
    'Article',
    'Video',
    'Archive',
    'Dataset',
    'Document',
  ];
  const lensPlans: Record<ResearchLens, string> = {
    Scientific:
      'Prioritize original studies, methods, and reproducible observations. Ask what the evidence can establish.',
    Technical:
      'Compare technical specifications, implementation constraints, and independent evaluations.',
    Historical:
      'Seek dated primary material and distinguish original records from later interpretations.',
    'Human-Centric':
      'Look for first-person context, affected groups, consent, and limitations of representation.',
    Comparative:
      'Use comparable definitions and conditions. Look for contrary cases and shared source ancestry.',
    Clinical:
      'Separate educational examples from clinical evidence. Review applicability, consent, and image rights.',
    Market:
      'Check measurement methods, sampling, dates, and commercial interests before inferring demand.',
    Workflow:
      'Investigate the process, delegation boundaries, operational constraints, and observed outcomes.',
    Content:
      'Investigate audience questions, narrative context, and source-backed teaching opportunities.',
  };
  let queryText = $state('');
  let mode = $state<SearchMode>('Local');
  let types = $state<SourceType[]>([]);
  let credibility = $state('all');
  let relevance = $state('all');
  let year = $state('all');
  let searched = $state(false);
  let busy = $state(false);
  let sourceText = $state('');
  let questionId = $state('');
  let comparisonId = $state('');
  let detailTab = $state<'Preview' | 'Details' | 'Compare'>('Preview');
  let projectContext = $state('');
  let queries = $derived(store.data.queries.filter((query) => query.projectId === store.projectId));
  let source = $derived(store.selectedSource ?? store.sources[0]);
  let snapshot = $derived(source ? store.sourceSnapshot(source.id) : undefined);
  let comparison = $derived(
    store.sources.find((item) => item.id === comparisonId && item.id !== source?.id),
  );
  let filtered = $derived(
    store.sources.filter(
      (item) =>
        (!searched || store.sourceResults.includes(item.id)) &&
        (!types.length || types.includes(item.type)) &&
        (credibility === 'all' || item.credibility === credibility) &&
        (relevance === 'all' || item.relevance === relevance) &&
        (year === 'all' || item.year >= Number(year)) &&
        `${item.title} ${item.publisher} ${item.tags.join(' ')}`
          .toLowerCase()
          .includes(sourceText.toLowerCase()),
    ),
  );
  $effect(() => {
    if (projectContext !== store.projectId) {
      projectContext = store.projectId;
      searched = false;
      queryText = '';
      sourceText = '';
      questionId = '';
      comparisonId = '';
      types = [];
      credibility = 'all';
      relevance = 'all';
      year = 'all';
    }
  });
  async function search(text = queryText) {
    if (!text.trim() || busy) return;
    queryText = text;
    busy = true;
    try {
      await store.query(text.trim(), mode, types);
      searched = true;
    } catch (error) {
      store.notify(
        error instanceof Error ? error.message : 'The local query could not be completed.',
      );
    } finally {
      busy = false;
    }
  }
  function toggleType(type: SourceType) {
    types = types.includes(type) ? types.filter((item) => item !== type) : [...types, type];
  }
  function toggleSavedQuery(id: string) {
    store.saveQuery(id);
  }
</script>

<section class="research-discovery" aria-label="Discovery Research">
  <div class="discovery-intro">
    <div>
      <span class="eyebrow">DISCOVERY RESEARCH</span>
      <h2>Investigate a clear question.</h2>
      <p>{store.project.objective}</p>
    </div>
    <span class="demo-badge">LOCAL FIXTURE SEARCH</span>
  </div>
  <div class="discovery-zones">
    <aside class="research-desk" aria-label="Research desk">
      <form
        class="query-composer"
        onsubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <label for="research-query">Research question or query</label>
        <textarea
          id="research-query"
          rows="3"
          bind:value={queryText}
          placeholder="What do we need to understand or verify?"
          required></textarea>
        <div class="query-options">
          <label
            >Search mode<select aria-label="Research search mode" bind:value={mode}
              ><option>Local</option><option>Web</option><option>Academic</option></select
            ></label
          ><label
            >Research lens<select
              aria-label="Research lens"
              value={store.lens}
              onchange={(event) => (store.lens = event.currentTarget.value as ResearchLens)}
              >{#each lenses as lens (lens)}<option>{lens}</option>{/each}</select
            ></label
          >
        </div>
        <button class="button primary" disabled={!queryText.trim() || busy}
          ><Icon name={busy ? 'loading' : 'search'} size={15} />{busy
            ? 'Filtering local sources…'
            : 'Search fixture sources'}</button
        >
        <p class="small-copy">
          Every mode uses the same local mock provider. No external query is sent.
        </p>
      </form>
      <div class="lens-plan">
        <Icon name="compass" size={16} />
        <div>
          <strong>{store.lens} lens</strong>
          <p>{lensPlans[store.lens]}</p>
          <button class="text-button" onclick={() => store.navigate('skills')}
            >Inspect suggested capabilities<Icon name="right" size={12} /></button
          >
        </div>
      </div>
      <details class="desk-section" open>
        <summary>Filter source candidates</summary><label class="search-field"
          ><Icon name="search" size={14} /><input
            aria-label="Filter source results"
            placeholder="Title, publisher, tag…"
            bind:value={sourceText}
          /></label
        >
        <div class="source-type-options" aria-label="Source types">
          {#each sourceTypes as type (type)}<button
              class:active={types.includes(type)}
              aria-pressed={types.includes(type)}
              onclick={() => toggleType(type)}>{type}</button
            >{/each}
        </div>
        <div class="filter-fields">
          <label
            >Credibility<select aria-label="Filter source credibility" bind:value={credibility}
              ><option value="all">All assessments</option><option value="high">High</option><option
                value="medium">Medium</option
              ><option value="unassessed">Unassessed</option></select
            ></label
          ><label
            >Relevance<select aria-label="Filter research relevance" bind:value={relevance}
              ><option value="all">All relevance</option><option value="high">High</option><option
                value="medium">Medium</option
              ></select
            ></label
          ><label
            >Published since<select aria-label="Filter publication date" bind:value={year}
              ><option value="all">Any date</option
              >{#each [...new Set(store.sources.map((item) => item.year))].toSorted((a, b) => b - a) as option (option)}<option
                  value={String(option)}>{option}</option
                >{/each}</select
            ></label
          >
        </div>
        <button
          class="text-button"
          onclick={() => {
            types = [];
            credibility = 'all';
            relevance = 'all';
            year = 'all';
            sourceText = '';
            searched = false;
          }}>Reset filters and show all sources</button
        >
      </details>
      <details class="desk-section">
        <summary>Saved queries ({queries.filter((query) => query.saved).length})</summary
        >{#each queries.filter((query) => query.saved) as query (query.id)}<div
            class="query-history-item"
          >
            <button
              class="query-repeat"
              onclick={() => {
                mode = query.mode;
                store.lens = query.lens;
                void search(query.text);
              }}>{query.text}<small>{query.mode} · {query.lens}</small></button
            ><button
              class="icon-button"
              aria-label={`Unsave query ${query.text}`}
              onclick={() => toggleSavedQuery(query.id)}><Icon name="bookmark" size={13} /></button
            >
          </div>{:else}<p class="small-copy">
            Save a completed query in Search history to reuse it.
          </p>{/each}
      </details>
      <details class="desk-section">
        <summary>Search history ({queries.length})</summary>{#each [...queries]
          .reverse()
          .slice(0, 8) as query (query.id)}<div class="query-history-item">
            <button
              class="query-repeat"
              onclick={() => {
                mode = query.mode;
                store.lens = query.lens;
                void search(query.text);
              }}>{query.text}<small>{query.mode} · {query.lens}</small></button
            ><button
              class="icon-button"
              aria-pressed={query.saved}
              aria-label={`${query.saved ? 'Unsave' : 'Save'} query ${query.text}`}
              onclick={() => toggleSavedQuery(query.id)}><Icon name="bookmark" size={13} /></button
            >
          </div>{:else}<p class="small-copy">Queries stay within this research project.</p>{/each}
      </details>
      <section class="source-results" aria-label="Source results" aria-busy={busy}>
        <header>
          <h3>Source candidates</h3>
          <span aria-live="polite">{filtered.length} matches</span>
        </header>
        {#each filtered as item (item.id)}<article class:selected={source?.id === item.id}>
            <button
              class="source-result-select"
              aria-pressed={source?.id === item.id}
              onclick={() => {
                store.selectSource(item.id);
                questionId = '';
              }}
              ><span class="source-type"
                ><Icon
                  name={item.type === 'Video' ? 'video' : item.type === 'Paper' ? 'flask' : 'file'}
                  size={13}
                />{item.type} · {item.year}</span
              ><strong>{item.title}</strong><small>{item.publisher}</small><span
                class="source-result-tags"
                ><span>Relevance: {item.relevance}</span><span>Credibility: {item.credibility}</span
                ></span
              ></button
            ><button
              class="source-bookmark icon-button"
              aria-label={`${item.bookmarked ? 'Unbookmark' : 'Bookmark'} source ${item.title}`}
              aria-pressed={item.bookmarked}
              onclick={() => store.bookmarkSource(item.id)}
              ><Icon name="bookmark" size={14} /></button
            >{#if item.collected}<span class="collected-indicator"
                ><Icon name="check" size={11} />In evidence desk</span
              >{/if}
          </article>{:else}<div class="discovery-empty">
            <Icon name="search" size={23} /><strong>No matching local sources</strong>
            <p>Try a broader query, another source type, or reset filters.</p>
          </div>{/each}
      </section>
    </aside>
    <section class="source-discovery-workspace" aria-label="Selected source workspace">
      {#if source}
        <header class="selected-source-heading">
          <div>
            <span class="eyebrow">CANDIDATE SOURCE · {source.type.toUpperCase()}</span>
            <h3>{source.title}</h3>
            <p>{source.authors.join(', ')} · {source.publisher} · {source.year}</p>
          </div>
          <button
            class="icon-button"
            aria-label={`${source.bookmarked ? 'Unbookmark' : 'Bookmark'} selected source`}
            aria-pressed={source.bookmarked}
            onclick={() => store.bookmarkSource(source.id)}
            ><Icon name="bookmark" size={17} /></button
          >
        </header>
        <div class="source-action-row">
          <button
            class="button primary"
            disabled={source.collected}
            onclick={() => store.collectSource(source.id)}
            ><Icon name={source.collected ? 'check' : 'plus'} size={14} />{source.collected
              ? 'Added to Evidence'
              : 'Add to Evidence'}</button
          ><button
            class="button"
            onclick={() => {
              store.selectSource(source.id);
              store.navigate('evidence');
            }}>Open evidence desk<Icon name="arrow" size={13} /></button
          >
        </div>
        <div class="source-context-cards">
          <div><span>Research relevance</span><strong>{source.relevance}</strong></div>
          <div><span>Source credibility</span><strong>{source.credibility}</strong></div>
          <div><span>Source lineage</span><strong>{source.lineage}</strong></div>
        </div>
        <p class="preview-disclosure">
          <Icon name="warning" size={14} />Illustrative source metadata and excerpt. Credibility
          does not verify any claim.
        </p>
        <div class="source-local-tabs" aria-label="Selected source sections">
          {#each ['Preview', 'Details', 'Compare'] as tab (tab)}<button
              class:active={detailTab === tab}
              aria-pressed={detailTab === tab}
              onclick={() => (detailTab = tab as typeof detailTab)}>{tab}</button
            >{/each}
        </div>
        {#if detailTab === 'Preview'}<div class="source-document-preview">
            <div class="document-heading">
              <Icon name="file" size={16} /><span>MOCK SOURCE EXCERPT</span><small
                >{snapshot ? `Snapshot v${snapshot.version}` : 'No snapshot'}</small
              >
            </div>
            {#if snapshot}<p class="document-text">{snapshot.content}</p>
              <footer>
                <code>{snapshot.id}</code><span>Immutable fixture snapshot</span>
              </footer>{:else}<p class="small-copy">No source preview is available.</p>{/if}
          </div>
          <div class="source-tags">
            {#each source.tags as tag (tag)}<span class="tag">{tag}</span>{/each}
          </div>
        {:else if detailTab === 'Details'}<dl class="source-details">
            <dt>Source ID</dt>
            <dd>{source.id}</dd>
            <dt>Citation</dt>
            <dd>{source.citation}</dd>
            <dt>Independence group</dt>
            <dd>{source.independenceGroup}</dd>
            <dt>Derived from</dt>
            <dd>
              {store.sources.find((item) => item.id === source.derivedFromSourceId)?.title ??
                (source.lineage === 'original' || source.lineage === 'independent'
                  ? 'Original or independent fixture record'
                  : 'No ancestry confirmed')}
            </dd>
            <dt>Snapshot</dt>
            <dd>{snapshot?.id ?? 'Unavailable'}</dd>
            <dt>Captured</dt>
            <dd>{snapshot?.capturedAt ?? 'Unavailable'}</dd>
            <dt>Integrity reference</dt>
            <dd>{snapshot?.contentHash ?? 'Unavailable'}</dd>
          </dl>
        {:else}<label class="comparison-picker"
            >Compare with<select aria-label="Compare selected source with" bind:value={comparisonId}
              ><option value="">Choose a second source</option
              >{#each store.sources.filter((item) => item.id !== source.id) as item (item.id)}<option
                  value={item.id}>{item.title}</option
                >{/each}</select
            ></label
          >{#if comparison}<div class="source-comparison">
              {#each [source, comparison] as item (item.id)}<article>
                  <h4>{item.title}</h4>
                  <dl>
                    <dt>Type / year</dt>
                    <dd>{item.type} · {item.year}</dd>
                    <dt>Credibility</dt>
                    <dd>{item.credibility}</dd>
                    <dt>Lineage</dt>
                    <dd>{item.lineage}</dd>
                    <dt>Independence group</dt>
                    <dd>{item.independenceGroup}</dd>
                  </dl>
                  <p>{store.sourceSnapshot(item.id)?.content}</p>
                </article>{/each}
            </div>
            <p class="preview-disclosure">
              {source.independenceGroup === comparison.independenceGroup
                ? 'These sources share an independence group. They do not count as two independent observations.'
                : 'Different fixture groups are recorded. Actual independence still needs human review.'}
            </p>{:else}<p class="small-copy">
              Choose another source to compare metadata and source ancestry.
            </p>{/if}{/if}
        <section class="question-association">
          <h4>Linked research questions</h4>
          {#each store.questions.filter( (question) => source.questionIds.includes(question.id) ) as question (question.id)}<p
            >
              <Icon name="message" size={13} />{question.text}
            </p>{:else}<p class="small-copy">
              No question is associated with this candidate yet.
            </p>{/each}
          <div>
            <label
              >Add question association<select
                aria-label="Research question to associate"
                bind:value={questionId}
                ><option value="">Choose a question</option
                >{#each store.questions.filter((question) => !source.questionIds.includes(question.id)) as question (question.id)}<option
                    value={question.id}>{question.text}</option
                  >{/each}</select
              ></label
            ><button
              class="button"
              disabled={!questionId || source.questionIds.includes(questionId)}
              onclick={() => {
                store.associateQuestion(source.id, questionId);
                questionId = '';
              }}>Associate</button
            >
          </div>
        </section>
      {:else}<div class="discovery-empty">
          <Icon name="file" size={25} /><strong>Select a source candidate</strong>
          <p>Inspect its context and ancestry before adding it to the evidence desk.</p>
        </div>{/if}
    </section>
  </div>
</section>

<style>
  .research-discovery {
    min-width: 0;
  }
  .discovery-intro {
    display: flex;
    gap: 16px;
    justify-content: space-between;
    align-items: start;
    margin-bottom: 20px;
  }
  .discovery-intro h2 {
    font-size: 19px;
    font-weight: 550;
    margin: 7px 0;
  }
  .discovery-intro p {
    font-size: 12px;
    line-height: 1.7;
    color: var(--muted);
    max-width: 700px;
  }
  .discovery-zones {
    display: grid;
    grid-template-columns: minmax(245px, 0.8fr) minmax(0, 1.5fr);
    gap: 16px;
    align-items: start;
  }
  .research-desk,
  .source-discovery-workspace {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 9px;
    min-width: 0;
  }
  .research-desk {
    overflow: hidden;
  }
  .query-composer {
    padding: 16px;
    border-bottom: 1px solid var(--border);
    display: grid;
    gap: 11px;
  }
  label {
    display: grid;
    gap: 7px;
    font-size: 11px;
    color: #b6cbd3;
    min-width: 0;
  }
  textarea,
  select {
    background: #0d1c25;
    color: var(--text);
    border: 1px solid #30454f;
    border-radius: 5px;
    padding: 9px;
    font: inherit;
    font-size: 12px;
    width: 100%;
    min-width: 0;
  }
  textarea {
    resize: vertical;
    line-height: 1.6;
  }
  .query-options {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 9px;
  }
  .small-copy {
    font-size: 10px;
    line-height: 1.7;
    color: var(--muted);
  }
  .query-composer > .button {
    justify-content: center;
    font-size: 11px;
  }
  .lens-plan {
    display: flex;
    gap: 10px;
    padding: 15px;
    background: #132c31;
    border-bottom: 1px solid var(--border);
  }
  .lens-plan > div {
    min-width: 0;
  }
  .lens-plan :global(svg) {
    flex-shrink: 0;
    color: var(--teal);
    margin-top: 2px;
  }
  .lens-plan strong {
    font-size: 12px;
    color: #b3d6cf;
  }
  .lens-plan p {
    font-size: 11px;
    color: #91aeb7;
    line-height: 1.7;
    margin: 6px 0 9px;
  }
  .lens-plan .text-button {
    font-size: 10px;
    white-space: normal;
  }
  .desk-section {
    padding: 13px 15px;
    border-bottom: 1px solid var(--border);
  }
  summary {
    font-size: 12px;
    font-weight: 500;
    color: #b8d0d7;
    cursor: pointer;
    list-style: revert;
  }
  .desk-section[open] > summary {
    margin-bottom: 13px;
  }
  .source-type-options {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin: 10px 0;
  }
  .source-type-options button {
    font-size: 10px;
    color: var(--muted);
    padding: 6px;
    border-radius: 4px;
    border: 1px solid var(--border);
    background: var(--raised);
  }
  .source-type-options button.active {
    border-color: #43766b;
    background: #193d35;
    color: var(--teal);
  }
  .filter-fields {
    display: grid;
    gap: 10px;
    margin: 12px 0;
  }
  .desk-section > .text-button {
    font-size: 10px;
  }
  .query-history-item {
    display: flex;
    align-items: start;
    gap: 7px;
    padding: 8px 0;
    border-bottom: 1px solid var(--border);
  }
  .query-repeat {
    background: none;
    color: #bdd1d9;
    font-size: 11px;
    line-height: 1.6;
    flex: 1;
    text-align: start;
    padding: 0;
  }
  .query-repeat small {
    display: block;
    font-size: 9px;
    color: var(--muted);
    margin-top: 4px;
  }
  .source-results {
    padding: 14px 12px;
  }
  .source-results > header {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    align-items: center;
    margin-bottom: 13px;
  }
  .source-results h3 {
    font-size: 12px;
  }
  .source-results > header > span {
    font-size: 10px;
    color: var(--muted);
  }
  .source-results > article {
    position: relative;
    border: 1px solid var(--border);
    border-radius: 7px;
    margin-top: 9px;
    background: #10232d;
    overflow: hidden;
  }
  .source-results > article.selected {
    border-color: #52877a;
    background: #15312f;
  }
  .source-result-select {
    display: grid;
    gap: 8px;
    text-align: start;
    width: 100%;
    padding: 13px 35px 13px 12px;
    background: none;
    color: var(--text);
  }
  .source-type {
    display: flex;
    gap: 5px;
    align-items: center;
    font-size: 9px;
    color: #87b8bb;
  }
  .source-result-select strong {
    font-size: 12px;
    line-height: 1.6;
    font-weight: 500;
  }
  .source-result-select small {
    color: var(--muted);
    font-size: 10px;
  }
  .source-result-tags {
    display: flex;
    gap: 7px;
    flex-wrap: wrap;
    color: #8fa8b4;
    font-size: 9px;
    line-height: 1.6;
  }
  .source-bookmark {
    position: absolute;
    right: 4px;
    top: 8px;
  }
  .source-bookmark[aria-pressed='true'] {
    color: var(--teal);
  }
  .collected-indicator {
    display: flex;
    gap: 5px;
    align-items: center;
    padding: 0 12px 11px;
    color: #8ac3b2;
    font-size: 9px;
  }
  .source-discovery-workspace {
    padding: 19px;
  }
  .selected-source-heading {
    display: flex;
    justify-content: space-between;
    gap: 12px;
  }
  .selected-source-heading h3 {
    font-size: 19px;
    font-weight: 550;
    line-height: 1.5;
    margin: 9px 0;
  }
  .selected-source-heading p {
    font-size: 11px;
    color: var(--muted);
    line-height: 1.7;
  }
  .source-action-row {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-top: 17px;
  }
  .source-action-row .button {
    font-size: 11px;
  }
  .source-context-cards {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 9px;
    margin: 18px 0 12px;
  }
  .source-context-cards > div {
    padding: 11px;
    background: #0d2029;
    border: 1px solid var(--border);
    border-radius: 6px;
  }
  .source-context-cards span {
    display: block;
    color: var(--muted);
    font-size: 10px;
    line-height: 1.5;
  }
  .source-context-cards strong {
    display: block;
    font-weight: 500;
    text-transform: capitalize;
    color: #afc9d1;
    font-size: 12px;
    margin-top: 7px;
  }
  .preview-disclosure {
    display: flex;
    gap: 7px;
    font-size: 10px;
    line-height: 1.7;
    color: #adbcad;
    margin: 13px 0;
  }
  .preview-disclosure :global(svg) {
    flex-shrink: 0;
    margin-top: 2px;
  }
  .source-local-tabs {
    display: flex;
    gap: 3px;
    border-bottom: 1px solid var(--border);
    margin: 16px 0;
  }
  .source-local-tabs button {
    background: none;
    padding: 10px 12px;
    color: var(--muted);
    font-size: 12px;
    border-bottom: 2px solid transparent;
  }
  .source-local-tabs button.active {
    color: var(--teal);
    border-color: var(--teal);
  }
  .source-document-preview {
    border: 1px solid var(--border);
    border-radius: 7px;
    background: #0c1b23;
    overflow: hidden;
  }
  .document-heading {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px;
    border-bottom: 1px solid var(--border);
    font-size: 9px;
    color: #8facb9;
  }
  .document-heading small {
    margin-inline-start: auto;
    font-size: 9px;
  }
  .document-text {
    padding: 24px 22px;
    font-size: 13px;
    line-height: 1.95;
    color: #becfd6;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    min-height: 210px;
  }
  .source-document-preview footer {
    display: flex;
    gap: 9px;
    justify-content: space-between;
    flex-wrap: wrap;
    border-top: 1px solid var(--border);
    padding: 10px 12px;
    color: var(--muted);
    font-size: 9px;
  }
  .source-tags {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
    margin: 13px 0;
  }
  .source-details,
  dl {
    display: grid;
    grid-template-columns: minmax(95px, 0.45fr) minmax(0, 1fr);
    gap: 12px;
    font-size: 12px;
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
  .comparison-picker {
    margin: 15px 0;
  }
  .source-comparison {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .source-comparison article {
    border: 1px solid var(--border);
    padding: 14px;
    background: #0e222b;
    border-radius: 6px;
    min-width: 0;
  }
  .source-comparison h4 {
    font-size: 13px;
    line-height: 1.6;
  }
  .source-comparison dl {
    grid-template-columns: 1fr;
    gap: 5px;
    font-size: 11px;
  }
  .source-comparison p {
    font-size: 11px;
    line-height: 1.8;
    color: #9eb8c4;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .question-association {
    border-top: 1px solid var(--border);
    margin-top: 20px;
    padding-top: 17px;
  }
  .question-association h4 {
    font-size: 12px;
    margin-bottom: 12px;
  }
  .question-association > p {
    display: flex;
    gap: 7px;
    align-items: start;
    font-size: 11px;
    color: #a8c2cd;
    line-height: 1.7;
    margin: 7px 0;
  }
  .question-association > p :global(svg) {
    flex-shrink: 0;
    margin-top: 3px;
  }
  .question-association > div {
    display: flex;
    align-items: end;
    gap: 8px;
    margin-top: 15px;
  }
  .question-association label {
    flex: 1;
  }
  .discovery-empty {
    padding: 35px 15px;
    text-align: center;
    display: grid;
    justify-items: center;
    gap: 12px;
    color: #7898a7;
  }
  .discovery-empty strong {
    font-size: 13px;
  }
  .discovery-empty p {
    font-size: 11px;
    line-height: 1.7;
    max-width: 300px;
  }
  .discovery-empty :global(svg) {
    color: var(--teal);
  }
  @media (max-width: 1200px) {
    .discovery-zones {
      grid-template-columns: minmax(240px, 0.8fr) minmax(0, 1.2fr);
    }
    .source-context-cards {
      grid-template-columns: 1fr;
    }
    .source-context-cards > div {
      display: flex;
      justify-content: space-between;
      gap: 7px;
      align-items: center;
    }
    .source-context-cards strong {
      margin: 0;
    }
    .source-discovery-workspace {
      padding: 15px;
    }
    .selected-source-heading h3 {
      font-size: 17px;
    }
    .query-options {
      grid-template-columns: 1fr;
    }
    .source-comparison {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 850px) {
    .discovery-zones {
      grid-template-columns: 1fr;
    }
    .discovery-intro {
      flex-wrap: wrap;
    }
    .source-results {
      max-height: 440px;
      overflow-y: auto;
    }
    .query-options {
      grid-template-columns: 1fr 1fr;
    }
    .source-context-cards {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .source-context-cards > div {
      display: block;
    }
    .source-context-cards strong {
      margin-top: 6px;
    }
    .source-details {
      grid-template-columns: 1fr;
    }
    .question-association > div {
      align-items: stretch;
      flex-direction: column;
    }
  }
</style>
