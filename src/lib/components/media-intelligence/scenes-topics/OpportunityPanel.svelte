<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { ScenesStore } from '$lib/scenes-topics/scenes.state.svelte';
  let { store }: { store: ScenesStore } = $props();
  let showAll = $state(false);
  let opportunities = $derived(showAll ? store.data.opportunities : store.relatedOpportunities);
</script>

<div class="st-opportunity-panel">
  <div class="st-panel-heading">
    <h3>Scene-to-Content Opportunities <span>{opportunities.length}</span></h3>
    <label><input type="checkbox" bind:checked={showAll} />All scenes</label>
  </div>
  <div class="st-opportunity-generator">
    <select aria-label="Opportunity type" bind:value={store.generationType}
      ><option value="explainer">Explainer</option><option value="comparison">Comparison</option
      ><option value="visualization">Visualization</option><option value="clip"
        >Highlight Clip</option
      ><option value="research_followup">Research Follow-up</option><option
        value="educational_breakdown">Educational Breakdown</option
      ><option value="topic_deep_dive">Topic Deep Dive</option></select
    ><button class="button primary" disabled={!store.scene} onclick={() => store.generate()}
      ><Icon name="plus" size={14} />Generate draft</button
    >
  </div>
  {#each opportunities as o (o.id)}<article class="st-opportunity" data-opportunity-id={o.id}>
      <div class="st-record-heading">
        <span class="st-badge" data-status={o.status}>{o.status.replace('_', ' ')}</span><span
          >{Math.round(o.durationMs / 1000)} sec · {o.type.replaceAll('_', ' ')}</span
        >
      </div>
      <h4>{o.title}</h4>
      <p>{o.rationale}</p>
      <div class="st-tags">
        {#each o.sourceSceneIds as id}{@const s = store.data.scenes.find((s) => s.id === id)}<button
            class="st-chip"
            onclick={() => store.selectScene(id)}
            >Scene {s?.number} · r{o.sceneRevisions[id]}</button
          >{/each}
      </div>
      <p class="st-muted">
        {o.topicIds.length} topics · {o.referenceIds.length} references · destination: {o.destination}
      </p>
      {#if store.stale(o)}<p class="st-warning">
          Source context changed. Return to draft for a fresh review.
        </p>{/if}
      <div class="st-controls">
        <button class="button" onclick={() => store.editOpportunity(o.id)}>Preview / Edit</button
        >{#if o.status === 'draft'}<button
            class="button"
            onclick={() => store.transition(o.id, 'in_review')}>Submit for review</button
          >{:else if o.status === 'in_review'}<button
            class="button"
            disabled={store.stale(o)}
            onclick={() => store.transition(o.id, 'approved')}>Approve</button
          ><button class="button" onclick={() => store.transition(o.id, 'rejected')}>Reject</button
          ><button class="st-link" onclick={() => store.transition(o.id, 'draft')}
            >Return to draft</button
          >{:else}<button class="st-link" onclick={() => store.transition(o.id, 'draft')}
            >Return to draft</button
          >{/if}{#if o.status === 'approved'}<button
            class="button primary"
            disabled={store.stale(o)}
            onclick={() => store.handoff(o.id)}>Prepare handoff</button
          >{/if}
      </div>
    </article>{:else}<div class="st-empty">
      <Icon name="bulb" size={25} />
      <p>
        No opportunity linked to the selected scene. Generate a deterministic draft to explore a
        reuse idea.
      </p>
    </div>{/each}
</div>
