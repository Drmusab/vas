<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { skillDescriptors } from '$lib/scenes-topics/catalog';
  import type { AdvisorRole } from '$lib/scenes-topics/models';
  import type { ScenesStore } from '$lib/scenes-topics/scenes.state.svelte';
  import ReferenceList from './ReferenceList.svelte';
  import OpportunityPanel from './OpportunityPanel.svelte';
  let { store }: { store: ScenesStore } = $props();
  const roles: [AdvisorRole, string][] = [
    ['Content Optimizer', 'target'],
    ['Comparison Builder', 'layers'],
    ['Teaching Designer', 'network'],
    ['Quality Reviewer', 'shield'],
  ];
</script>

<aside class="panel st-advisor" aria-label="Scenes and Topics AI Advisor">
  <div class="st-panel-heading">
    <h2><Icon name="sparkles" size={18} />AI Advisor</h2>
    <span class="st-badge">Simulated</span><button
      class="icon-button"
      aria-label="Collapse Scenes Advisor"
      onclick={() => (store.advisorOpen = false)}><Icon name="x" size={15} /></button
    >
  </div>
  <p class="st-footnote">Contextual editorial suggestions · no agent or skill execution.</p>
  <div class="st-advisor-roles">
    {#each roles as [role, icon]}<button
        class:active={store.advisorRole === role}
        aria-pressed={store.advisorRole === role}
        onclick={() => (store.advisorRole = role)}
        ><Icon name={icon} size={19} /><span>{role}</span></button
      >{/each}
  </div>
  <select class="st-view-select" aria-label="Advisor view" bind:value={store.advisorTab}
    ><option value="recommendations">Recommendations</option><option value="insights"
      >Insights</option
    ><option value="source">Source Context</option><option value="queue">Review Queue</option
    ><option value="activity">Activity & Rationale</option><option value="skills"
      >Skill Descriptors</option
    ></select
  >
  <div class="st-advisor-body">
    {#if store.advisorTab === 'recommendations'}<span class="st-kicker"
        >SCENE {store.scene?.number ?? '—'} · {store.advisorRole}</span
      >{#each store.recommendations as r}<article class="st-recommendation st-record">
          <div class="st-record-heading">
            <span class="st-badge" data-status={r.status}>{r.status}</span><small
              >{r.priority} priority</small
            >
          </div>
          <h3>{r.title}</h3>
          <p>{r.explanation}</p>
          <small>Origin: {r.origin} · {r.createdAt.slice(0, 10)}</small><ReferenceList
            {store}
            ids={r.referenceIds}
          />
          <div class="st-tags">
            {#each r.sceneIds as id}<button class="st-chip" onclick={() => store.selectScene(id)}
                >Open source scene</button
              >{/each}{#each r.topicIds as id}<button
                class="st-chip"
                onclick={() => store.selectTopic(id)}
                >{store.data.topics.find((t) => t.id === id)?.canonicalName}</button
              >{/each}
          </div>
          {#if Object.entries(r.sceneRevisions).some(([id, v]) => store.data.scenes.find((s) => s.id === id)?.revision !== v)}<p
              class="st-warning"
            >
              Source revision changed; this suggestion is stale.
            </p>{:else}<div class="st-controls">
              {#if r.status === 'proposed'}<button
                  class="button"
                  onclick={() => store.decideRecommendation(r.id, 'approved')}
                  >Approve suggestion</button
                ><button class="button" onclick={() => store.decideRecommendation(r.id, 'rejected')}
                  >Reject suggestion</button
                ><button
                  class="st-link"
                  onclick={() => store.decideRecommendation(r.id, 'dismissed')}>Dismiss</button
                >{/if}{#if r.status === 'proposed' || r.status === 'approved'}<button
                  class="button primary"
                  onclick={() => store.recommendationDraft(r.id)}>Create opportunity draft</button
                >{/if}
            </div>{/if}
        </article>{:else}<p class="st-empty">No recommendations for this selection.</p>{/each}
    {:else if store.advisorTab === 'insights'}<h3>Selection insights</h3>
      <dl>
        <dt>Related topics</dt>
        <dd>{store.sceneTopics.length}</dd>
        <dt>Review flags</dt>
        <dd>
          {store.data.links.filter((l) => l.sceneId === store.selection.sceneId && l.needsReview)
            .length}
        </dd>
        <dt>Opportunities</dt>
        <dd>{store.relatedOpportunities.length}</dd>
      </dl>
      <p class="st-muted">
        These are counts from fixture records. They are not quality scores or audience predictions.
      </p>
    {:else if store.advisorTab === 'source'}<h3>Supporting source context</h3>
      <ReferenceList {store} ids={store.scene?.referenceIds ?? []} />
    {:else if store.advisorTab === 'queue'}<h3>Project review queue</h3>
      <p class="st-muted">
        {store.data.links.filter((l) => l.needsReview || l.reviewStatus === 'proposed').length} relationships
        · {store.data.opportunities.filter((o) => o.status === 'in_review').length} opportunities in review
      </p>
      {#each store.data.links
        .filter((l) => l.needsReview || l.reviewStatus === 'proposed')
        .slice(0, 25) as l}<button
          class="st-queue-item"
          onclick={() => store.selectCell(l.sceneId, l.topicId)}
          ><strong>{store.data.topics.find((t) => t.id === l.topicId)?.canonicalName}</strong><span
            >Scene {store.data.scenes.find((s) => s.id === l.sceneId)?.number} · {l.needsReview
              ? 'needs review'
              : l.reviewStatus}</span
          ></button
        >{/each}
      <p class="st-footnote">
        First 25 pending relationships. Use the matrix to inspect all records.
      </p>
    {:else if store.advisorTab === 'activity'}<h3>Activity & rationale</h3>
      {#each store.data.events.toReversed() as e}<div class="st-record">
          <h4>{e.action}</h4>
          <p>{e.rationale}</p>
          <small>{e.entityId}</small>
        </div>{:else}<p class="st-empty">Local review decisions will appear here.</p>{/each}
    {:else}<h3>Registry capabilities</h3>
      <p class="st-muted">
        Actual registry IDs · metadata only. No scripts are imported or executed.
      </p>
      {#each skillDescriptors.filter((s) => s.role === store.advisorRole) as skill}<details
          class="st-skill"
        >
          <summary>{skill.name}</summary><code>{skill.skillId}</code>
          <p>{skill.description}</p>
          <p>{skill.category} · {skill.registryStatus}</p>
          <small>Example output: {skill.output}</small>
        </details>{/each}{/if}
  </div>
  <div class="st-advisor-opportunities"><OpportunityPanel {store} /></div>
</aside>
