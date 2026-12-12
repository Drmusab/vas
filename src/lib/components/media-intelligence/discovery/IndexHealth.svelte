<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { checkIndexFreshness } from '$lib/media-intelligence/indexHealth';
  import type { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';

  let { store }: { store: MediaIntelligenceStore } = $props();

  let needsAttention = $derived(
    store.workspaceAssets
      .map((asset) => {
        const state = store.dataset.indexStates.find((s) => s.assetId === asset.id);
        return { asset, state, status: checkIndexFreshness(asset, state) };
      })
      .filter((entry) => entry.status !== 'up-to-date'),
  );
</script>

<section class="mi-card" aria-label="Index Health and Freshness">
  <header class="mi-card-head">
    <span class="mi-card-title"><Icon name="shield" size={14} />Index Health & Freshness</span>
    <span class="mi-pill info">Simulated Index Status</span>
  </header>
  <div class="mi-card-body">
    <div class="flex flex-wrap gap-1.5 text-[10px]">
      <span class="mi-pill">Total: {store.indexHealth.totalAssets}</span>
      <span class="mi-pill teal">Up to date: {store.indexHealth.upToDateCount}</span>
      {#if store.indexHealth.partialCount > 0}
        <span class="mi-pill info">Partial: {store.indexHealth.partialCount}</span>
      {/if}
      {#if store.indexHealth.staleCount > 0}
        <span class="mi-pill warn">Stale: {store.indexHealth.staleCount}</span>
      {/if}
      {#if store.indexHealth.unindexedCount > 0}
        <span class="mi-pill warn">Unindexed: {store.indexHealth.unindexedCount}</span>
      {/if}
      {#if store.indexHealth.errorCount > 0}
        <span class="mi-pill danger">Errors: {store.indexHealth.errorCount}</span>
      {/if}
    </div>

    <div class="flex flex-col gap-2">
      {#each store.indexHealth.modalityCoverage as cov (cov.modality)}
        <div class="mi-health-row">
          <div class="mi-health-label">
            <span class="capitalize">{cov.modality}</span>
            <span>{cov.indexedCount} / {cov.applicableCount} ({cov.coveragePct}%)</span>
          </div>
          <div class="mi-progress" aria-hidden="true">
            <span class:warn={cov.coveragePct < 100} style:width={`${cov.coveragePct}%`}></span>
          </div>
        </div>
      {/each}
    </div>

    {#if needsAttention.length > 0}
      <div class="flex flex-col gap-2 border-t border-[var(--line)] pt-2">
        <span class="eyebrow">ATTENTION REQUIRED ({needsAttention.length})</span>
        {#each needsAttention as item (item.asset.id)}
          <div
            class="flex flex-col gap-1.5 rounded-md border border-[#3a4228] bg-[#1a2016] p-2 text-[10px]"
          >
            <div class="flex items-center justify-between gap-2">
              <strong class="truncate text-[#e6e2c2]">{item.asset.title}</strong>
              <span class="mi-pill {item.status === 'error' ? 'danger' : 'warn'}"
                >{item.status}</span
              >
            </div>
            <span class="text-[#a9b5a0]">
              Library {item.asset.assetRevisionId} · Index {item.state?.indexedAssetRevisionId ??
                'none'}
            </span>
            <button class="button" onclick={() => store.simulateLocalIndexRepair(item.asset.id)}>
              <Icon name="refresh" size={12} />Simulate local sync (demo)
            </button>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</section>
