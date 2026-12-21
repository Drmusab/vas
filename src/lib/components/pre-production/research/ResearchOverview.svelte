<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { ResearchStore } from '$lib/research/research.state.svelte';
  let { store }: { store: ResearchStore } = $props();
  let metrics = $derived([
    {
      name: 'Collected sources',
      value: store.sources.filter((source) => source.collected).length,
      icon: 'layers',
    },
    { name: 'Evidence items', value: store.evidence.length, icon: 'file' },
    {
      name: 'Supported claims',
      value: store.claims.filter((claim) => claim.status === 'supported').length,
      icon: 'shield',
    },
    {
      name: 'Open reviews',
      value: store.reviews.filter((review) => review.status === 'pending').length,
      icon: 'warning',
    },
    { name: 'Research runs', value: store.runs.length, icon: 'workflow' },
    { name: 'Local handoffs', value: store.handoffs.length, icon: 'send' },
  ]);
</script>

<section class="overview-metrics" aria-label="Project-derived research metrics">
  {#each metrics as metric (metric.name)}<div class="panel">
      <Icon name={metric.icon} size={20} /><strong>{metric.value}</strong><span>{metric.name}</span>
    </div>{/each}
</section>
<div class="research-grid-two">
  <section class="panel research-section">
    <div class="research-section-heading">
      <div>
        <h2>Research brief</h2>
        <p>A bounded investigation with traceable evidence and editorial review.</p>
      </div>
      <span class="research-status pending">{store.project.status}</span>
    </div>
    <dl>
      <dt>Objective</dt>
      <dd>{store.project.objective}</dd>
      <dt>Audience</dt>
      <dd>{store.project.audience}</dd>
      <dt>Scope</dt>
      <dd>{store.project.scope}</dd>
    </dl>
    {#if store.questions.some((q) => q.origin)}<h3>Questions received from Ideas Lab</h3>
      {#each store.questions.filter((q) => q.origin) as question (question.id)}
        <p>
          {question.text}<br /><small
            >{question.origin?.entityId} @ {question.origin?.revisionId} · Reviewed by {question.reviewer}</small
          >
        </p>
      {/each}
    {/if}
    <div class="research-actions">
      <button class="button primary" onclick={() => store.navigate('discovery')}
        ><Icon name="search" size={14} />Explore source candidates</button
      ><button class="button" onclick={() => store.navigate('runs')}>Plan a mock run</button>
    </div>
  </section>
  <section class="panel research-section">
    <div class="research-section-heading">
      <div>
        <h2>Editorial readiness</h2>
        <p>Source credibility, independence, and claim review are separate.</p>
      </div>
      <Icon name="shield" size={20} />
    </div>
    <div class="research-list">
      {#each store.claims as claim (claim.id)}<div class="research-record">
          <div class="flex items-start justify-between gap-3">
            <button
              class="record-open"
              onclick={() => {
                store.selectClaim(claim.id);
                store.navigate('evidence');
              }}>{claim.text}</button
            ><span class="research-status {claim.status}">{claim.status}</span>
          </div>
          <p>
            {store.independentGroups(claim.id).length} supporting observation groups · {store.linksForClaim(
              claim.id,
            ).length} evidence relationships
          </p>
        </div>{:else}<p class="research-empty">
          No claims recorded in this project yet. Foreign workspace fixtures are never substituted
          here.
        </p>{/each}
    </div>
  </section>
</div>
<div class="research-grid-two overview-row">
  <section class="panel research-section">
    <div class="research-section-heading">
      <div>
        <h2>Review queue</h2>
        <p>Open the authoritative record before deciding.</p>
      </div>
      <span class="tag"
        >{store.reviews.filter((review) => review.status === 'pending').length} pending</span
      >
    </div>
    <div class="research-list">
      {#each store.reviews.filter((review) => review.status === 'pending') as review (review.id)}<article
          class="research-record"
        >
          <h3>{review.title}</h3>
          <p>{review.rationale}</p>
          <button
            class="text-button"
            onclick={() => {
              if (review.kind === 'claim') {
                store.selectClaim(review.entityId);
                store.navigate('evidence');
              } else if (review.kind === 'run') {
                store.selectRun(review.entityId);
                store.navigate('runs');
              } else if (review.kind === 'handoff') store.selectedHandoffId = review.entityId;
              else store.navigate('evidence');
            }}>Inspect {review.kind}<Icon name="arrow" size={13} /></button
          >
        </article>{:else}<p class="research-empty">
          No pending review tickets in this project.
        </p>{/each}
    </div>
  </section>
  <section class="panel research-section">
    <div class="research-section-heading">
      <div>
        <h2>Research gaps & next steps</h2>
        <p>Missing information remains visible in synthesis and handoff.</p>
      </div>
      <Icon name="compass" size={20} />
    </div>
    <div class="research-list">
      {#each store.gaps as gap (gap.id)}<article class="research-record">
          <h3>{gap.title}</h3>
          <p>{gap.kind} · {gap.status}</p>
          <button
            class="text-button"
            onclick={() => {
              if (gap.claimId) store.selectClaim(gap.claimId);
              store.navigate(gap.kind === 'contract' ? 'skills' : 'evidence');
            }}>Review gap<Icon name="right" size={13} /></button
          >
        </article>{/each}
      <div class="research-flag">
        No Skill Runtime is connected. Use local demonstrations to review contracts, evidence, and
        proposed outputs before Gate B.
      </div>
    </div>
  </section>
</div>
<div class="research-grid-two overview-row">
  <section class="panel research-section">
    <div class="research-section-heading">
      <h2>Recent research activity</h2>
      <button class="text-button" onclick={() => store.navigate('runs')}
        >All runs<Icon name="right" size={13} /></button
      >
    </div>
    <div class="research-list">
      {#each [...store.runs].reverse().slice(0, 3) as run (run.id)}<article class="research-record">
          <button
            class="record-open"
            onclick={() => {
              store.selectRun(run.id);
              store.navigate('runs');
            }}>{run.objective}</button
          >
          <p>
            <span class="research-status {run.status}">{run.status}</span>
            {run.phase} · {run.lastSequence} journal events · simulated
          </p>
        </article>{:else}<p class="research-empty">
          No runs yet. Plan a deterministic local simulation from Research Runs.
        </p>{/each}{#each store.notes.slice(-2) as note (note.id)}<article class="research-record">
          <h3>{note.title}</h3>
          <p>{note.text}</p>
          <small>Local note · {note.updatedAt.slice(0, 10)}</small>
        </article>{/each}
    </div>
  </section>
  <section class="panel research-section">
    <div class="research-section-heading">
      <h2>Evidence → Production</h2>
      <button class="text-button" onclick={() => store.navigate('synthesis')}
        >Review synthesis<Icon name="right" size={13} /></button
      >
    </div>
    <div class="flow-strip">
      <span>Sources</span><Icon name="arrow" size={14} /><span>Evidence</span><Icon
        name="arrow"
        size={14}
      /><span>Claims</span><Icon name="arrow" size={14} /><span>Findings</span>
    </div>
    <p class="research-muted">
      Research findings preserve source snapshots, relationships, validation and known limits.
      Production contributions are reviewed proposals.
    </p>
    <div class="research-list handoff-overview">
      {#each [...store.handoffs].reverse().slice(0, 3) as handoff (handoff.id)}<article
          class="research-record"
        >
          <button class="record-open" onclick={() => (store.selectedHandoffId = handoff.id)}
            >{handoff.destination} · {handoff.findingIds.length} findings</button
          >
          <p>
            <span class="research-status {handoff.approvalState}">{handoff.approvalState}</span> Applied:
            no
          </p>
        </article>{:else}<button class="button" onclick={() => store.prepareHandoff('Script')}
          >Prepare local Script handoff preview</button
        >{/each}
    </div>
  </section>
</div>

<style>
  .overview-metrics {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 15px;
  }
  .overview-metrics > div {
    padding: 14px;
    display: grid;
    grid-template-columns: 22px 1fr;
    gap: 5px 10px;
  }
  .overview-metrics :global(svg) {
    color: var(--teal);
    align-self: center;
  }
  .overview-metrics strong {
    font-size: 22px;
    font-weight: 600;
  }
  .overview-metrics span {
    font-size: 10px;
    color: var(--muted);
    grid-column: 1/-1;
  }
  .overview-row {
    margin-top: 14px;
  }
  dt {
    font-size: 10px;
    color: var(--muted);
    margin: 14px 0 5px;
    text-transform: uppercase;
    letter-spacing: 0.6px;
  }
  dd {
    margin: 0 0 10px;
    font-size: 12px;
    line-height: 1.8;
  }
  .flow-strip {
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
    margin: 18px 0;
  }
  .flow-strip span {
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 8px 10px;
    background: var(--raised);
    font-size: 11px;
  }
  .flow-strip :global(svg) {
    color: var(--teal);
  }
  .handoff-overview {
    margin-top: 18px;
  }
  @media (max-width: 1100px) {
    .overview-metrics {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  @media (max-width: 760px) {
    .overview-metrics {
      gap: 7px;
    }
    .overview-metrics > div {
      padding: 10px;
    }
    .overview-metrics strong {
      font-size: 19px;
    }
  }
</style>
