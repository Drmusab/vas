<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import ResearchScenePreview from './ResearchScenePreview.svelte';
  import type { ProductionDestination } from '$lib/research/models';
  import type { ResearchStore } from '$lib/research/research.state.svelte';
  let { store }: { store: ResearchStore } = $props();
  let selectedIds = $state<string[]>([]),
    lastProject = $state(''),
    edit = $state(false),
    objective = $state(''),
    audience = $state(''),
    scope = $state('');
  let destination = $state<ProductionDestination>('Script');
  const destinations: ProductionDestination[] = [
    'Ideas Lab',
    'Series Studio',
    'Script',
    'Storyboard',
    'Shot List',
    'Production Plan',
    'Media Intelligence',
  ];
  $effect(() => {
    if (lastProject !== store.projectId) {
      lastProject = store.projectId;
      selectedIds = store.findings
        .filter((finding) => finding.reviewStatus === 'approved')
        .map((finding) => finding.id);
      edit = false;
    }
  });
  let selectedFindings = $derived(
    store.findings.filter((finding) => selectedIds.includes(finding.id)),
  );
  let selectedClaims = $derived(
    store.claims.filter((claim) =>
      selectedFindings.some((finding) => finding.claimIds.includes(claim.id)),
    ),
  );
  let limits = $derived([...new Set(selectedFindings.flatMap((finding) => finding.limitations))]);
  function beginEdit() {
    objective = store.project.objective;
    audience = store.project.audience;
    scope = store.project.scope;
    edit = true;
  }
</script>

<div class="research-grid-two">
  <section class="panel research-section">
    <div class="research-section-heading">
      <div>
        <h2>Research brief</h2>
        <p>Project context, findings, uncertainty, and open questions.</p>
      </div>
      <button class="button" onclick={beginEdit}
        ><Icon name="file" size={13} />Edit brief context</button
      >
    </div>
    {#if edit}<form
        class="research-form"
        onsubmit={(event) => {
          event.preventDefault();
          store.editProject(objective, audience, scope);
          if (objective.trim() && audience.trim()) edit = false;
        }}
      >
        <label
          >Research objective<textarea rows="3" required bind:value={objective}></textarea></label
        ><label>Audience<input required bind:value={audience} /></label><label
          >Scope<textarea rows="2" bind:value={scope}></textarea></label
        >
        <div class="research-actions">
          <button class="button primary" type="submit">Save context</button><button
            class="button"
            type="button"
            onclick={() => (edit = false)}>Cancel</button
          >
        </div>
      </form>{:else}<dl>
        <dt>Objective</dt>
        <dd>{store.project.objective}</dd>
        <dt>Audience</dt>
        <dd>{store.project.audience}</dd>
        <dt>Scope</dt>
        <dd>{store.project.scope}</dd>
      </dl>{/if}
    <h3>Open research questions</h3>
    <ul class="questions">
      {#each store.questions as question (question.id)}<li>
          {question.text} <span class="research-status pending">{question.status}</span>
        </li>{/each}
    </ul>
  </section>
  <section class="panel research-section">
    <div class="research-section-heading">
      <div>
        <h2>Findings with provenance</h2>
        <p>Choose the findings to include. Review-flagged content retains its status.</p>
      </div>
      <span class="tag">{selectedIds.length} selected</span>
    </div>
    <div class="research-list">
      {#each store.findings as finding (finding.id)}<article class="research-record">
          <label class="research-check"
            ><input
              type="checkbox"
              checked={selectedIds.includes(finding.id)}
              onchange={(event) =>
                (selectedIds = event.currentTarget.checked
                  ? [...selectedIds, finding.id]
                  : selectedIds.filter((id) => id !== finding.id))}
            /><strong>{finding.title}</strong><span class="research-status {finding.reviewStatus}"
              >{finding.reviewStatus}</span
            ></label
          >
          <p>{finding.summary}</p>
          <div class="research-provenance">
            {#each finding.claimIds as id (id)}{@const claim = store.claims.find(
                (item) => item.id === id,
              )}<button
                class="text-button trace"
                onclick={() => {
                  store.selectClaim(id);
                  store.navigate('evidence');
                }}>{id} · {claim?.status ?? 'missing'}<Icon name="right" size={12} /></button
              >{/each}<span
              >{finding.evidenceIds.length} evidence items · revision {finding.revision}</span
            >
          </div>
        </article>{/each}
    </div>
    <button
      class="button dossier-action"
      disabled={!selectedIds.length}
      onclick={() => store.createDossier(selectedIds)}
      ><Icon name="folder" size={14} />Save local synthesis dossier</button
    >
  </section>
</div>
<div class="research-grid-two synthesis-row">
  <section class="panel research-section">
    <div class="research-section-heading">
      <div>
        <h2>Research insights & creative directions</h2>
        <p>Creative hypotheses are distinct from evidence-backed observations.</p>
      </div>
      <Icon name="bulb" size={20} />
    </div>
    {#each store.insights as insight (insight.id)}<article class="research-record">
        <span class="research-status pending">{insight.kind} · {insight.reviewStatus}</span>
        <h3>{insight.title}</h3>
        <p>{insight.description}</p>
        <small>Based on {insight.findingIds.join(', ')}</small>
      </article>{/each}
    <h3 class="subheading">Evidence-to-Scene concepts</h3>
    {#each store.visuals as visual (visual.id)}<article class="research-record visual-concept">
        <Icon
          name={store.project.domain === 'medical'
            ? 'scan'
            : store.project.domain === 'history'
              ? 'clock'
              : 'workflow'}
          size={26}
        />
        <div>
          <h3>{visual.title}</h3>
          <p>{visual.proposedUse}</p>
          <small
            >Source: {store.sources.find((source) => source.id === visual.sourceId)?.title} · rights {visual.rights}</small
          >
        </div>
      </article>{/each}
    <div class="research-flag">
      A visual or scene suggestion is not proof that an asset is licensed, available, or accurate.
    </div>
    <ResearchScenePreview {store} />
  </section>
  <section class="panel research-section">
    <div class="research-section-heading">
      <div>
        <h2>Script foundations</h2>
        <p>Evidence → Finding → Narrative angle → Script section → Scene concept</p>
      </div>
      <Icon name="file" size={20} />
    </div>
    <div class="research-list">
      {#each selectedClaims as claim (claim.id)}<article class="research-record">
          <span class="research-status {claim.status}">{claim.status}</span>
          <h3>{claim.text}</h3>
          <p>{claim.productionRelevance}</p>
          {#each store.lineage(claim.id) as trace (trace.link.id)}<blockquote>
              <p>“{trace.span?.text}”</p>
              <cite>{trace.source?.title} · v{trace.snapshot?.version} · {trace.span?.locator}</cite
              ><span class="research-status {trace.link.reviewStatus}"
                >{trace.link.relation} · {trace.link.reviewStatus}</span
              >
            </blockquote>{/each}
        </article>{:else}<p class="research-empty">
          Select findings to inspect their claim and source basis.
        </p>{/each}
    </div>
  </section>
</div>
<section class="panel research-section synthesis-row">
  <div class="research-section-heading">
    <div>
      <h2>Limitations & production handoff</h2>
      <p>
        Local approval simulation preserves the complete evidence basis and does not write
        downstream.
      </p>
    </div>
    <span class="tag">Gate A preview</span>
  </div>
  <div class="research-grid-two">
    <div>
      <h3>Known limitations</h3>
      <ul>
        {#each limits as limitation, index (index)}<li>
            {limitation}
          </li>{/each}{#each selectedClaims.filter((claim) => claim.status !== 'supported') as claim (claim.id)}<li
          >
            <strong>{claim.id}: {claim.status}</strong> — resolve this claim before approval.
          </li>{/each}
      </ul>
      <h3>Remaining gaps</h3>
      {#each store.gaps.filter((gap) => gap.status === 'open') as gap (gap.id)}<p
          class="research-muted"
        >
          {gap.title}
        </p>{/each}
    </div>
    <div class="research-form">
      <label
        >Requested production destination<select
          bind:value={destination}
          aria-label="Production handoff destination"
          >{#each destinations as target (target)}<option>{target}</option>{/each}</select
        ></label
      ><button
        class="button primary"
        disabled={!selectedIds.length}
        onclick={() => store.prepareHandoff(destination, selectedIds)}
        ><Icon name="send" size={15} />Prepare handoff preview</button
      ><button class="button" onclick={() => store.navigate('vaults')}
        ><Icon name="folder" size={14} />Inspect saved dossiers and handoffs</button
      >
      <p class="research-muted">
        Script, scene, episode and production text stay under VAS control. A handoff retains source
        snapshots, validation, limitations and explicit approval state.
      </p>
    </div>
  </div>
</section>

<style>
  dt {
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: var(--muted);
    margin: 14px 0 4px;
  }
  dd {
    margin: 0 0 10px;
    font-size: 12px;
    line-height: 1.8;
  }
  .questions {
    padding-inline-start: 18px;
    font-size: 11px;
    line-height: 1.8;
  }
  .questions li {
    margin: 8px 0;
  }
  .synthesis-row {
    margin-top: 14px;
  }
  .trace {
    display: flex;
    margin: 6px 0;
  }
  .dossier-action {
    margin-top: 13px;
  }
  .subheading {
    margin: 19px 0 10px;
  }
  .visual-concept {
    display: flex;
    gap: 12px;
    margin-bottom: 12px;
  }
  .visual-concept > :global(svg) {
    color: var(--teal);
    flex-shrink: 0;
  }
  blockquote {
    margin: 12px 0;
    padding-inline-start: 11px;
    border-inline-start: 2px solid #42665f;
  }
  blockquote cite {
    display: block;
    color: var(--muted);
    font-size: 10px;
    line-height: 1.7;
    margin: 5px 0;
  }
  h3 {
    margin-bottom: 6px;
  }
  li {
    font-size: 12px;
    line-height: 1.8;
    margin-bottom: 7px;
  }
  .research-check {
    flex-wrap: wrap;
  }
</style>
