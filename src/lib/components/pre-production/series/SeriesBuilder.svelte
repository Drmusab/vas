<script lang="ts">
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
  let assessments = $derived(store.episodes.map((e) => store.assessment(e.id)));
  let ready = $derived(assessments.filter((a) => a.scriptEligible).length);
  let planning = $derived(
    assessments.length
      ? Math.round(
          (100 * assessments.reduce((n, a) => n + a.planning.complete, 0)) /
            assessments.reduce((n, a) => n + a.planning.total, 0),
        )
      : 0,
  );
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
</script>

<div class="builder-intro ss-heading">
  <div>
    <span class="eyebrow">DESIGN A COHERENT SEASON</span>
    <h2>From a clear promise to a connected series</h2>
    <p>Define the editorial foundation, plan episodes and review what changes across the season.</p>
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
{#if creation}<form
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
  </form>{/if}
<div class="ss-grid foundations">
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
    <p>{store.blueprint.premise}</p>
    <h3>Distinct value</h3>
    <p>{store.blueprint.valueProposition}</p>
    <div class="scope-grid">
      <div>
        <h3>Included scope</h3>
        <ul>
          {#each store.blueprint.includedTopics as topic, index (index)}<li>{topic}</li>{/each}
        </ul>
      </div>
      <div>
        <h3>Outside the scope</h3>
        <ul>
          {#each store.blueprint.excludedTopics as topic, index (index)}<li>{topic}</li>{/each}
        </ul>
      </div>
    </div>
    <details>
      <summary>Depth, boundaries & evidence requirements</summary>
      <p>{store.blueprint.depth}</p>
      <p>{store.blueprint.boundaries}</p>
      <p>{store.blueprint.researchRequirements}</p>
      <p>{store.blueprint.editorialConstraints}</p>
    </details>
  </section>
  <section class="panel ss-panel">
    <div class="ss-heading">
      <div>
        <span class="eyebrow">02 · EDITORIAL INTENT</span>
        <h2>Audience & core promise</h2>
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
    <h3>{store.audience.profile}</h3>
    <p>{store.audience.priorKnowledge}</p>
    <p>{store.audience.needs}</p>
    <div class="promise">
      <span class="eyebrow">CORE PROMISE · {store.promise.status}</span>
      <p>{store.promise.text}</p>
      <button
        class="text-button"
        onclick={() =>
          edit('promise', store.promise.id, 'Edit series promise', [
            { key: 'text', label: 'Core promise' },
            { key: 'audienceLevel', label: 'Audience level' },
            {
              key: 'status',
              label: 'Editorial approval',
              options: ['draft', 'proposed', 'approved', 'deprecated'],
            },
          ])}>Review promise change <Icon name="arrow" size={12} /></button
      >
    </div>
    <div class="ss-heading season-objective">
      <div>
        <h3>Season objective</h3>
        <p>{store.season.objective}</p>
      </div>
      <button
        class="text-button"
        onclick={() =>
          edit('season', store.season.id, 'Edit season objective', [
            { key: 'title', label: 'Season title' },
            { key: 'objective', label: 'Season objective' },
          ])}>Edit</button
      >
    </div>
  </section>
</div>
<section class="panel ss-panel ss-section-gap">
  <div class="ss-heading">
    <div>
      <span class="eyebrow">03 · EPISODE SEQUENCE</span>
      <h2>{store.episodes.length} connected episodes</h2>
      <p>
        Presentation order uses stable identities. Reordering keeps relationships and exposes
        chronology issues.
      </p>
    </div>
    <button
      class="button primary"
      onclick={() => {
        creation = 'episode';
        name = '';
      }}><Icon name="plus" size={14} />Add episode</button
    >
  </div>
  <div class="episode-cards">
    {#each store.episodes as episode, index (episode.id)}{@const assessment = store.assessment(
        episode.id,
      )}
      <article class="episode-card" class:selected={store.selectedEpisodeId === episode.id}>
        <button
          class="episode-open"
          onclick={() => {
            store.selectEpisode(episode.id);
            store.navigate('episodes');
          }}
          ><span class="episode-number">EP {String(index + 1).padStart(2, '0')}</span>
          <h3>{episode.title}</h3>
          <p>{episode.centralQuestion || 'Define a central question for this episode.'}</p>
          <span class="ss-status">{episode.status.replaceAll('-', ' ')}</span><small
            >{assessment.planning.complete}/{assessment.planning.total} planning fields · {assessment.scriptEligible
              ? 'Readiness gates passed'
              : `${assessment.blockers.length} readiness conditions`}</small
          ></button
        >
        <div class="episode-order">
          <button
            class="icon-button"
            aria-label={`Move ${episode.title} earlier`}
            disabled={index === 0}
            onclick={() => store.moveEpisode(episode.id, -1)}><Icon name="left" size={13} /></button
          ><span>{episode.estimatedDurationMinutes} min</span><button
            class="icon-button"
            aria-label={`Move ${episode.title} later`}
            disabled={index === store.episodes.length - 1}
            onclick={() => store.moveEpisode(episode.id, 1)}><Icon name="right" size={13} /></button
          >
        </div>
      </article>{:else}<p class="ss-empty">
        This season has no episodes. Add its first editorial draft.
      </p>{/each}
  </div>
</section>
<div class="ss-grid ss-section-gap">
  <section class="panel ss-panel">
    <div class="ss-heading">
      <div>
        <h2>Season readiness</h2>
        <p>Derived from explicit fields, references and approvals.</p>
      </div>
      <Icon name="checks" size={20} />
    </div>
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
    </div>
    <details>
      <summary>How readiness is calculated</summary>
      <p>
        Planning checks ten required text fields. Script eligibility also requires current reviewed
        claim support, approved canon, earlier ready prerequisites, explicit editorial approval and
        no blocking continuity issue. Counts of sources do not grant readiness.
      </p>
    </details>
  </section>
  <section class="panel ss-panel">
    <div class="ss-heading">
      <div>
        <h2>Living canon & narrative threads</h2>
        <p>Shared records connect the Bible, episode plans and timeline.</p>
      </div>
    </div>
    <div class="ss-list">
      {#each store.threads.slice(0, 4) as thread (thread.id)}<button
          class="thread-link"
          onclick={() => {
            store.selectThread(thread.id);
            store.navigate('arc-timeline');
          }}
          ><Icon name="network" size={16} /><span
            ><strong>{thread.title}</strong><small
              >{store.arcBeats.filter((b) => b.threadId === thread.id).length} beats · {thread.category}</small
            ></span
          ><Icon name="right" size={14} /></button
        >{/each}
    </div>
    <div class="ss-actions ss-section-gap">
      <button class="button" onclick={() => store.navigate('bible')}>Inspect series canon</button
      ><button class="button" onclick={() => store.navigate('arc-timeline')}
        >Open narrative timeline</button
      >
    </div>
  </section>
</div>
<section class="panel ss-panel ss-section-gap">
  <div class="ss-heading">
    <div>
      <h2>Identity & change history</h2>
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
      {#each store.proposals.filter((p) => p.status === 'pending' || p.status === 'approved') as p (p.id)}<button
          class="thread-link"
          onclick={() => store.openProposal(p.id)}
          ><span
            ><strong>{p.summary}</strong><small>{p.status} · base revision {p.baseRevision}</small
            ></span
          ><Icon name="right" size={14} /></button
        >{/each}{#each [...store.revisions]
        .reverse()
        .slice(0, 12) as revision (revision.id)}<article class="ss-record">
          <h3>{revision.summary}</h3>
          <small
            >{revision.targetKind} · r{revision.previousRevision} → r{revision.revision} · {revision.actor}
            · {revision.at}</small
          >
          <details>
            <summary>Before / after revision</summary>
            <pre class="ss-json">{JSON.stringify(
                { before: revision.before, after: revision.after },
                null,
                2,
              )}</pre>
          </details>
          <button class="text-button" onclick={() => store.restoreRevision(revision.id)}
            >Propose restore as new revision</button
          >
        </article>{/each}
    </div>
  </details>
</section>
{#if editor}{#key editor.targetId}<SeriesEditDialog
      {store}
      {...editor}
      onclose={() => (editor = null)}
    />{/key}{/if}

<style>
  .builder-intro {
    margin: 6px 0 19px;
  }
  .foundations p {
    color: var(--muted);
    font-size: 12px;
    line-height: 1.85;
    margin: 8px 0 16px;
  }
  .foundations h3 {
    margin-top: 9px;
  }
  .scope-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
  }
  .scope-grid ul {
    padding: 8px 0 10px 17px;
    color: var(--muted);
    font-size: 11px;
    line-height: 1.9;
  }
  .promise {
    border-left: 3px solid #649d8a;
    padding: 14px 16px;
    background: #1b302d;
    border-radius: 0 7px 7px 0;
    margin-top: 16px;
  }
  .promise p {
    color: #cfdfd8;
    margin: 6px 0 11px;
  }
  .season-objective {
    margin: 18px 0 0;
  }
  .season-objective p {
    margin: 6px 0 0;
  }
  .episode-cards {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }
  .episode-card {
    border: 1px solid var(--border);
    background: #0f212b;
    border-radius: 8px;
    overflow: hidden;
  }
  .episode-card.selected {
    border-color: #5e8c7d;
  }
  .episode-open {
    display: flex;
    flex-direction: column;
    align-items: start;
    text-align: left;
    padding: 16px;
    gap: 10px;
    width: 100%;
    height: calc(100% - 40px);
  }
  .episode-number {
    font-size: 10px;
    letter-spacing: 1.2px;
    color: #93c0b4;
  }
  .episode-open h3 {
    font-size: 14px;
  }
  .episode-open p {
    color: var(--muted);
    font-size: 11px;
    line-height: 1.7;
    flex: 1;
  }
  .episode-open small {
    font-size: 10px;
    color: var(--muted);
    margin-top: 4px;
  }
  .episode-order {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-top: 1px solid var(--border);
    height: 40px;
    padding: 5px 9px;
    font-size: 10px;
    color: var(--muted);
  }
  .health-row {
    display: grid;
    grid-template-columns: 145px 1fr 45px;
    gap: 12px;
    align-items: center;
    margin: 18px 0;
    font-size: 11px;
  }
  .health-row progress {
    width: 100%;
    height: 6px;
    accent-color: #81b19f;
  }
  .health-row strong {
    text-align: right;
  }
  .ss-panel > p {
    color: var(--muted);
    margin: 14px 0;
    font-size: 11px;
  }
  details {
    margin-top: 15px;
    font-size: 11px;
  }
  summary {
    cursor: pointer;
    color: #a4c4ba;
  }
  details p {
    color: var(--muted);
    margin: 12px 0;
    line-height: 1.8;
  }
  .thread-link {
    display: flex;
    align-items: center;
    gap: 12px;
    text-align: left;
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 12px;
    width: 100%;
    color: #c4d5de;
    background: #10232b;
  }
  .thread-link span {
    flex: 1;
    min-width: 0;
  }
  .thread-link strong {
    font-weight: 500;
    font-size: 12px;
  }
  .thread-link small {
    display: block;
    color: var(--muted);
    font-size: 10px;
    margin-top: 4px;
  }
  .create-strip {
    margin-bottom: 15px;
  }
  .create-strip label {
    max-width: 600px;
  }
  @media (max-width: 1100px) {
    .foundations {
      grid-template-columns: 1fr;
    }
    .episode-cards {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .health-row {
      grid-template-columns: 120px 1fr 40px;
    }
  }
  @media (max-width: 650px) {
    .episode-cards,
    .scope-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
