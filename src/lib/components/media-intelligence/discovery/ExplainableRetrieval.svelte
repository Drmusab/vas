<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { formatTimeRange } from '$lib/media-intelligence/temporal';
  import type { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';

  let { store }: { store: MediaIntelligenceStore } = $props();

  let observations = $derived(
    store.selectedHitObservations.length > 0
      ? store.selectedHitObservations
      : store.selectedAssetObservations,
  );
</script>

<section class="mi-card" aria-label="Explainable Retrieval">
  <header class="mi-card-head">
    <span class="mi-card-title"><Icon name="sparkles" size={14} />Why this result?</span>
    <span class="mi-pill info">Mock Search Explanation</span>
  </header>
  <div class="mi-card-body">
    {#if store.selectedHit}
      <div class="flex items-center justify-between gap-2 text-[10px]">
        <span class="text-[#8ba6b4]">Deterministic fixture ranking (not factual verification)</span>
        <span class="mi-pill teal">Demo Relevance Score: {store.selectedHit.demoScore}</span>
      </div>
      <p class="text-[11px] text-[#c3d8e1]" dir="auto">{store.selectedHit.explanation}</p>

      {#if observations.length === 0}
        <p class="mi-meta-line">
          No derived observations available for this asset (unindexed or indexing error).
        </p>
      {:else}
        <div class="flex flex-col gap-2">
          {#each observations as obs (obs.id)}
            {@const isSelected = store.selectedObservation?.id === obs.id}
            <div class="mi-evidence-item" class:selected={isSelected}>
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <button
                  type="button"
                  class="text-button"
                  onclick={() => store.selectObservation(obs.id)}
                >
                  <strong class="capitalize">{obs.modality}</strong> · {obs.label}
                </button>
                <span
                  class="mi-pill {obs.reviewStatus === 'human-reviewed'
                    ? 'teal'
                    : obs.reviewStatus === 'rejected'
                      ? 'danger'
                      : 'warn'}"
                >
                  {obs.reviewStatus}
                </span>
              </div>
              <p class="text-[10.5px] text-[#b4ccd6]" dir="auto">
                {obs.matchedSnippet ?? obs.description}
              </p>
              <div
                class="flex flex-wrap items-center justify-between gap-2 text-[9.5px] text-[#7c99a8]"
              >
                <span>
                  <code>{obs.id}</code>
                  {#if obs.target.kind === 'segment'}
                    · {formatTimeRange(obs.target.segment.startMs, obs.target.segment.endMs)}
                  {:else}
                    · Asset-level
                  {/if}
                </span>
                <span>{obs.analyzerId} ({obs.analyzerVersion})</span>
              </div>
              <div class="flex flex-wrap gap-1.5 pt-0.5">
                <button
                  type="button"
                  class="button"
                  disabled={obs.reviewStatus === 'human-reviewed'}
                  onclick={() => store.setObservationReviewStatus(obs.id, 'human-reviewed')}
                >
                  Mark Reviewed
                </button>
                <button
                  type="button"
                  class="button"
                  disabled={obs.reviewStatus === 'rejected'}
                  onclick={() => store.setObservationReviewStatus(obs.id, 'rejected')}
                >
                  Reject
                </button>
                {#if obs.reviewStatus !== 'machine-generated'}
                  <button
                    type="button"
                    class="button"
                    onclick={() => store.setObservationReviewStatus(obs.id, 'machine-generated')}
                  >
                    Reset State
                  </button>
                {/if}
              </div>
            </div>
          {/each}
        </div>
      {/if}
    {:else}
      <p class="mi-meta-line">Select a result to inspect match evidence and analyzer provenance.</p>
    {/if}
  </div>
</section>
