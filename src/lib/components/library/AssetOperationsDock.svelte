<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { AssetOperationKind } from '$lib/library/models';
  import { formatBytes } from '$lib/library/storage';
  import type { LibraryStore } from '$lib/library/workspace.svelte';

  let { store }: { store: LibraryStore } = $props();
  let showReceipts = $state(false);

  const filterKinds: { id: 'all' | AssetOperationKind; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'ingest', label: 'Ingest' },
    { id: 'transfer', label: 'Transfer' },
    { id: 'relink', label: 'Relink' },
    { id: 'duplicate-review', label: 'Duplicate' },
    { id: 'integrity-check', label: 'Integrity' },
  ];

  function countKind(kind: 'all' | AssetOperationKind): number {
    if (kind === 'all') return store.workspaceOperations.length;
    return store.workspaceOperations.filter((o) => o.kind === kind).length;
  }

  function stateTone(state: string): string {
    if (state === 'succeeded') return 'teal';
    if (state === 'failed') return 'danger';
    if (state === 'awaiting-review' || state === 'running') return 'warn';
    return 'info';
  }
</script>

<section
  class="lib-dock"
  aria-label="Asset Operations, Storage Resilience and Usage Dependencies Dock"
>
  <!-- Panel 1: Asset Operations Queue (Deterministic Step Simulation) -->
  <div class="lib-card" aria-label="Asset Operations Queue">
    <header class="lib-card-head">
      <span class="lib-card-title"><Icon name="workflow" size={14} />Asset Operations</span>
      <div class="flex items-center gap-1.5">
        <span class="lib-pill warn">Simulated Queue</span>
        <button
          type="button"
          class="text-button text-[10px]"
          onclick={() => (showReceipts = !showReceipts)}
        >
          {showReceipts ? 'Active Queue' : `Receipts (${store.workspaceOperationReceipts.length})`}
        </button>
      </div>
    </header>
    <div class="lib-card-body">
      {#if !showReceipts}
        <div class="flex flex-wrap gap-1">
          {#each filterKinds as fk (fk.id)}
            <button
              type="button"
              class="lib-tab-btn"
              class:active={store.dockFilter === fk.id}
              onclick={() => (store.dockFilter = fk.id)}
            >
              {fk.label} ({countKind(fk.id)})
            </button>
          {/each}
        </div>

        <div class="flex flex-col gap-1.5">
          {#each store.filteredOperations as op (op.id)}
            <div class="lib-subbox">
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <strong class="text-[10.5px] text-[#dff0f4]">{op.label}</strong>
                <span class="lib-pill {stateTone(op.state)}">
                  {op.state} · Attempt {op.attempt}
                </span>
              </div>
              <div class="lib-meter" aria-hidden="true">
                <div class="lib-meter-fill" style="width: {op.progress}%"></div>
              </div>
              <div
                class="flex flex-wrap items-center justify-between gap-2 text-[9.5px] text-[#83a3b2]"
              >
                <span>
                  {op.errorMessage ??
                    op.payloadSummary ??
                    `Simulated step ${op.stepIndex}/${op.totalSteps}`}
                </span>
                <div class="flex flex-wrap gap-1">
                  {#if ['draft', 'queued', 'running'].includes(op.state)}
                    <button
                      type="button"
                      class="button"
                      onclick={() => store.advanceOperation(op.id)}
                    >
                      Step ({op.stepIndex}/{op.totalSteps})
                    </button>
                    <button
                      type="button"
                      class="button"
                      onclick={() => store.cancelOperation(op.id)}
                    >
                      Cancel
                    </button>
                  {:else if op.state === 'awaiting-review'}
                    <button
                      type="button"
                      class="button primary"
                      onclick={() =>
                        op.kind === 'relink'
                          ? (store.relinkOpen = true)
                          : (store.duplicatesOpen = true)}
                    >
                      Review →
                    </button>
                  {:else if op.state === 'failed' || op.state === 'cancelled'}
                    <button
                      type="button"
                      class="button"
                      onclick={() => store.retryOperation(op.id)}
                    >
                      Retry
                    </button>
                  {/if}
                  {#if op.state === 'succeeded' || op.state === 'cancelled'}
                    <button
                      type="button"
                      class="button"
                      onclick={() => store.dismissOperation(op.id)}
                    >
                      Dismiss
                    </button>
                  {/if}
                </div>
              </div>
            </div>
          {:else}
            <p class="text-[10.5px] text-[#83a3b2]">
              No active simulated operations in this category.
            </p>
          {/each}
        </div>
      {:else}
        <div class="flex flex-col gap-1.5">
          {#each store.workspaceOperationReceipts as rec (rec.id)}
            <div class="lib-subbox">
              <div class="flex items-center justify-between text-[10px]">
                <code>{rec.id}</code>
                <span class="lib-pill {rec.outcome === 'succeeded' ? 'teal' : 'warn'}">
                  {rec.outcome} (Simulated)
                </span>
              </div>
              <p class="text-[10px] text-[#b4ceda]">{rec.summary}</p>
            </div>
          {:else}
            <p class="text-[10.5px] text-[#83a3b2]">No historical operation receipts yet.</p>
          {/each}
        </div>
      {/if}
    </div>
  </div>

  <!-- Panel 2: Storage Resilience -->
  <div class="lib-card" aria-label="Storage Resilience Dock">
    <header class="lib-card-head">
      <span class="lib-card-title"><Icon name="shield" size={14} />Storage Resilience</span>
      <span class="lib-pill info">Fixture-Derived</span>
    </header>
    <div class="lib-card-body">
      {#if store.selectedAsset && store.selectedAssetResilience}
        {@const res = store.selectedAssetResilience}
        <div
          class="lib-subbox {res.severity === 'critical'
            ? 'danger'
            : res.severity === 'warning'
              ? 'warn'
              : 'teal'}"
        >
          <div class="flex items-center justify-between gap-1 text-[10.5px]">
            <strong class="truncate">{store.selectedAsset.displayName}</strong>
            <span class="lib-pill">{store.activeVersion?.versionLabel ?? 'v1'}</span>
          </div>
          <p class="text-[10px]">{res.headline}</p>
          <div class="flex flex-wrap gap-1 text-[9.5px]">
            <span class="lib-pill">Reachable: {res.reachableOriginals}/{res.totalOriginals}</span>
            <span class="lib-pill">Verified: {res.verifiedOriginals}</span>
            <span class="lib-pill">Proxies: {res.reachableProxyCount}</span>
          </div>
        </div>
      {/if}

      <div class="flex flex-col gap-1.5">
        {#each store.storageStats as st (st.location.id)}
          <div class="flex flex-col gap-1 text-[10px]">
            <div class="flex items-center justify-between gap-2">
              <span class="truncate text-[#cee4ec]">{st.location.displayName}</span>
              <span
                class="lib-pill {st.healthLabel === 'Healthy (Fixture)'
                  ? 'teal'
                  : st.healthLabel === 'Offline'
                    ? 'danger'
                    : 'warn'}"
              >
                {st.healthLabel}
              </span>
            </div>
            {#if !st.hasUnknownCapacity}
              <div class="lib-meter" aria-hidden="true">
                <div
                  class="lib-meter-fill {st.location.connectivity === 'offline' ? 'offline' : ''}"
                  style="width: {st.usedPercent ?? 0}%"
                ></div>
              </div>
              <div class="flex justify-between text-[9.5px] text-[#7c9ca9]">
                <span
                  >{formatBytes(st.reportedUsedBytes)} / {formatBytes(
                    st.reportedCapacityBytes,
                  )}</span
                >
                <span>VAS files: {formatBytes(st.vasManagedBytes)}</span>
              </div>
            {:else}
              <span class="text-[9.5px] text-[#eed186]">
                Reported disk capacity unknown · VAS files: {formatBytes(st.vasManagedBytes)}
              </span>
            {/if}
          </div>
        {/each}
      </div>
    </div>
  </div>

  <!-- Panel 3: Usage Dependencies (Selected Asset) -->
  <div class="lib-card" aria-label="Usage Dependencies Dock">
    <header class="lib-card-head">
      <span class="lib-card-title"><Icon name="network" size={14} />Usage Dependencies</span>
      <span class="lib-pill">Read-Only</span>
    </header>
    <div class="lib-card-body">
      {#if store.selectedEntry}
        {@const usages = store.selectedEntry.usageSummary.usages}
        <div class="flex flex-col gap-1.5">
          {#each usages.slice(0, 5) as u (u.id)}
            <div class="lib-subbox">
              <div class="flex items-center justify-between gap-1 text-[10.5px]">
                <strong class="text-[#ddf0f5]">{u.module}</strong>
                <span class="lib-pill {u.versionBinding.kind === 'pinned' ? 'teal' : 'info'}">
                  {u.versionBinding.kind === 'pinned'
                    ? `Pinned ${u.versionBinding.assetVersionId.split('-').pop()}`
                    : 'Follow Current'}
                </span>
              </div>
              <div class="text-[9.5px] text-[#8ba8b6]">
                <code>{u.entityId}</code>
                {#if u.contextLabel}
                  · {u.contextLabel}
                {/if}
              </div>
            </div>
          {:else}
            <p class="text-[10.5px] text-[#83a3b2]">
              No downstream references recorded for this asset.
            </p>
          {/each}
        </div>
        <div class="flex flex-wrap gap-1.5 pt-1">
          <button
            type="button"
            class="button"
            onclick={() => (store.inspectorTab = 'dependencies')}
          >
            Inspect Blast Radius
          </button>
          <button
            type="button"
            class="button primary"
            onclick={() => store.openHandoffPreview('Studio')}
          >
            Studio Preview
          </button>
        </div>
      {/if}
    </div>
  </div>
</section>
