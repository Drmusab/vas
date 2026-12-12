<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { LibrarySortKey, RightsStatus } from '$lib/library/models';
  import { formatBytes } from '$lib/library/storage';
  import type { LibraryStore } from '$lib/library/workspace.svelte';

  let { store }: { store: LibraryStore } = $props();

  function formatDuration(sec: number | undefined): string {
    if (sec === undefined || !Number.isFinite(sec)) return '';
    const mins = Math.floor(sec / 60);
    const rem = Math.floor(sec % 60);
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function availabilityTone(status: string): string {
    if (status === 'online') return 'teal';
    if (status === 'offline' || status === 'unknown' || status === 'verifying') return 'warn';
    return 'danger';
  }

  function rightsTone(status: RightsStatus): string {
    if (status === 'CLEARED_FOR_USE') return 'teal';
    if (status === 'DOCUMENTED') return 'info';
    if (status === 'UNKNOWN') return 'warn';
    return 'danger';
  }

  function rightsShortLabel(status: RightsStatus): string {
    if (status === 'CLEARED_FOR_USE') return 'Cleared';
    if (status === 'DOCUMENTED') return 'Documented';
    if (status === 'RESTRICTED') return 'Restricted';
    if (status === 'EXPIRED') return 'Expired';
    return 'Unknown Rights';
  }

  function handleBrowserKey(event: KeyboardEvent) {
    if (event.altKey && event.key === 'ArrowRight') {
      event.preventDefault();
      store.stepSelectedAsset(1);
    } else if (event.altKey && event.key === 'ArrowLeft') {
      event.preventDefault();
      store.stepSelectedAsset(-1);
    }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class="lib-card" aria-label="Asset Browser" onkeydown={handleBrowserKey}>
  <header class="lib-browser-toolbar">
    <div class="flex flex-wrap items-center gap-2">
      <span class="lib-card-title">
        <Icon name="grid" size={14} />Asset Browser
      </span>
      <span class="lib-pill info">
        Showing {store.pagedAssets.length} of {store.filteredAssets.length} matching
      </span>
      {#if store.selectedIds.length > 0}
        <span class="lib-pill teal">Selected: {store.selectedIds.length}</span>
      {/if}
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <div class="segmented-control" role="group" aria-label="Asset browser presentation mode">
        <button
          type="button"
          class:active={store.viewMode === 'grid'}
          aria-pressed={store.viewMode === 'grid'}
          onclick={() => (store.viewMode = 'grid')}
        >
          Grid
        </button>
        <button
          type="button"
          class:active={store.viewMode === 'list'}
          aria-pressed={store.viewMode === 'list'}
          onclick={() => (store.viewMode = 'list')}
        >
          List
        </button>
        <button
          type="button"
          class:active={store.viewMode === 'storage'}
          aria-pressed={store.viewMode === 'storage'}
          onclick={() => (store.viewMode = 'storage')}
        >
          Storage
        </button>
      </div>

      <label class="flex items-center gap-1.5 text-[10.5px] text-[#8ba7b5]">
        <span>Sort</span>
        <select
          class="compact-select"
          aria-label="Sort Library assets"
          value={store.sortBy}
          onchange={(e) => (store.sortBy = e.currentTarget.value as LibrarySortKey)}
        >
          <option value="updated">Last Modified</option>
          <option value="name">Display Name</option>
          <option value="size">File Size</option>
          <option value="usage">Usage References</option>
          <option value="availability">Availability</option>
          <option value="type">Media Type</option>
        </select>
      </label>

      {#if store.viewMode === 'grid'}
        <button
          type="button"
          class="button"
          aria-label="Toggle thumbnail density"
          onclick={() =>
            (store.density = store.density === 'comfortable' ? 'compact' : 'comfortable')}
        >
          {store.density === 'comfortable' ? 'Compact' : 'Comfortable'}
        </button>
      {/if}
    </div>
  </header>

  <!-- Explicit Selection Scope Bar -->
  <div
    class="flex flex-wrap items-center justify-between gap-2 border-b border-[#1c303b] bg-[#0a161e] px-3 py-1.5 text-[10.5px] text-[#90aebc]"
  >
    <div class="flex flex-wrap items-center gap-2">
      <button type="button" class="text-button" onclick={() => store.selectVisible()}>
        Select visible ({store.pagedAssets.length})
      </button>
      <button type="button" class="text-button" onclick={() => store.selectAllMatching()}>
        Select all matching ({store.filteredAssets.length})
      </button>
      {#if store.selectedIds.length > 0}
        <button type="button" class="text-button" onclick={() => store.clearSelection()}>
          Clear selection ({store.selectedIds.length})
        </button>
      {/if}
    </div>
    <span class="text-[10px] text-[#7897a6]">
      Active scope: {store.workspaceInfo.name}
      {#if store.activeCollectionId}
        · Collection filtered
      {/if}
      {#if store.activeProjectId}
        · Project filtered
      {/if}
      {#if store.statusView !== 'all'}
        · Status: {store.statusView}
      {/if}
    </span>
  </div>

  <div class="lib-card-body">
    {#if store.filteredAssets.length === 0}
      <div class="lib-subbox warn p-4">
        <strong class="text-xs text-[#f2d68d]">No matching canonical assets in this scope</strong>
        <p class="text-[11px] text-[#c7d9e2]">
          {#if store.activeCollectionId}
            This collection currently contains zero matching assets (empty collection).
          {:else if store.query.trim()}
            No assets matched "{store.query.trim()}". For semantic transcript, OCR, or visual scene
            search, use Media Intelligence.
          {:else}
            Clear active Explorer filters to inspect all assets in {store.workspaceInfo.name}.
          {/if}
        </p>
        <div class="flex flex-wrap gap-2 pt-1">
          <button type="button" class="button" onclick={() => store.clearFilters()}>
            Clear Filters
          </button>
          <a class="button" href="/media-intelligence/semantic-search">
            Open Media Intelligence ↗
          </a>
        </div>
      </div>
    {:else if store.viewMode === 'grid'}
      <div
        class="lib-asset-grid"
        class:compact={store.density === 'compact'}
        role="list"
        aria-label="Library asset grid"
      >
        {#each store.pagedAssets as entry (entry.asset.id)}
          {@const isSelected = store.selectedAsset?.id === entry.asset.id}
          {@const isChecked = store.selectedIds.includes(entry.asset.id)}
          {@const duration = formatDuration(entry.metadata?.technical.durationSec)}
          <article
            class="lib-asset-card"
            class:selected={isSelected}
            data-asset-id={entry.asset.id}
          >
            <div class="lib-thumb-wrap">
              <input
                type="checkbox"
                class="lib-thumb-check"
                aria-label={`Select ${entry.asset.displayName}`}
                checked={isChecked}
                onchange={() => store.toggleSelection(entry.asset.id)}
              />
              {#if entry.asset.thumbnailPath}
                <img src={entry.asset.thumbnailPath} alt="" loading="lazy" />
              {:else if entry.asset.mediaType === 'audio'}
                <div class="lib-thumb-placeholder" aria-hidden="true">
                  <svg viewBox="0 0 180 60" width="140" height="46" fill="none">
                    <path
                      d="M4 30h10l6-18 8 36 8-28 8 20 8-14 8 10 8-22 8 32 8-24 8 16 8-12 8 18 8-26 8 24 8-12h16"
                      stroke="#55d4c0"
                      stroke-width="2.2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                  <span class="text-[10px] uppercase tracking-wider text-[#8fd9ce]">
                    Audio · {entry.metadata?.technical.containerFormat ?? 'WAV'}
                  </span>
                </div>
              {:else}
                <div class="lib-thumb-placeholder" aria-hidden="true">
                  <Icon name={entry.asset.mediaType === 'archive' ? 'folder' : 'file'} size={26} />
                  <span class="text-[10px] uppercase tracking-wider text-[#8fd9ce]">
                    {entry.asset.mediaType} · {entry.metadata?.technical.containerFormat ?? 'FILE'}
                  </span>
                </div>
              {/if}

              {#if duration}
                <span class="lib-thumb-badge">{duration}</span>
              {:else if entry.metadata?.technical.resolution}
                <span class="lib-thumb-badge">{entry.metadata.technical.resolution}</span>
              {:else}
                <span class="lib-thumb-badge">{formatBytes(entry.sizeBytes)}</span>
              {/if}
            </div>

            <button
              type="button"
              class="lib-card-main-btn"
              aria-pressed={isSelected}
              onclick={() => store.selectAsset(entry.asset.id)}
            >
              <div class="flex items-start justify-between gap-1.5">
                <span class="lib-asset-name" dir={entry.metadata?.direction ?? 'auto'}>
                  {entry.asset.displayName}
                </span>
                <span class="lib-pill info">
                  {entry.currentVersion?.versionLabel ?? 'v1'}
                </span>
              </div>

              <div class="lib-asset-sub">
                {entry.asset.mediaType.toUpperCase()} ·
                {entry.metadata?.technical.containerFormat ?? 'FILE'}
                {#if entry.metadata?.technical.codec}
                  · {entry.metadata.technical.codec}
                {/if}
              </div>

              <div class="flex flex-wrap items-center gap-1 pt-0.5">
                <span class="lib-pill {availabilityTone(entry.availability)}">
                  {entry.availability}
                </span>
                <span class="lib-pill {rightsTone(entry.rights.status)}">
                  {rightsShortLabel(entry.rights.status)}
                </span>
                {#if entry.asset.lifecycleState !== 'active'}
                  <span class="lib-pill warn">{entry.asset.lifecycleState}</span>
                {/if}
                {#if entry.integrity !== 'verified'}
                  <span class="lib-pill warn">{entry.integrity}</span>
                {/if}
              </div>

              <div class="flex items-center justify-between pt-1 text-[10px] text-[#7ea0b0]">
                <span>Used in: {entry.usageSummary.usages.length}</span>
                <span class="font-mono text-[9.5px]">{entry.asset.id}</span>
              </div>
            </button>
          </article>
        {/each}
      </div>
    {:else if store.viewMode === 'list'}
      <div class="lib-table-wrap">
        <table class="lib-table" aria-label="Library asset list">
          <thead>
            <tr>
              <th scope="col">Sel</th>
              <th scope="col">Asset ID</th>
              <th scope="col">Name</th>
              <th scope="col">Type</th>
              <th scope="col">Format</th>
              <th scope="col">Version</th>
              <th scope="col">Size</th>
              <th scope="col">Availability</th>
              <th scope="col">Rights</th>
              <th scope="col">Storage</th>
              <th scope="col">Modified</th>
              <th scope="col">Refs</th>
            </tr>
          </thead>
          <tbody>
            {#each store.pagedAssets as entry (entry.asset.id)}
              {@const isSelected = store.selectedAsset?.id === entry.asset.id}
              {@const primaryStorage = store.workspaceStorage.find(
                (s) => s.id === entry.primaryFile?.storageLocationId,
              )}
              <tr class:selected={isSelected}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Select ${entry.asset.displayName}`}
                    checked={store.selectedIds.includes(entry.asset.id)}
                    onchange={() => store.toggleSelection(entry.asset.id)}
                  />
                </td>
                <td class="font-mono text-[10px]">{entry.asset.id}</td>
                <td>
                  <button
                    type="button"
                    class="text-button font-semibold text-[#e2f2f6]"
                    dir={entry.metadata?.direction ?? 'auto'}
                    onclick={() => store.selectAsset(entry.asset.id)}
                  >
                    {entry.asset.displayName}
                  </button>
                </td>
                <td class="capitalize">{entry.asset.mediaType}</td>
                <td>{entry.metadata?.technical.containerFormat ?? '—'}</td>
                <td>
                  <span class="lib-pill info">
                    {entry.currentVersion?.versionLabel ?? 'v1'} ({entry.versionCount})
                  </span>
                </td>
                <td>{formatBytes(entry.sizeBytes)}</td>
                <td>
                  <span class="lib-pill {availabilityTone(entry.availability)}">
                    {entry.availability}
                  </span>
                </td>
                <td>
                  <span class="lib-pill {rightsTone(entry.rights.status)}">
                    {rightsShortLabel(entry.rights.status)}
                  </span>
                </td>
                <td>{primaryStorage?.displayName ?? '—'}</td>
                <td class="text-[10px] text-[#83a2b0]">{entry.asset.updatedAt.slice(0, 10)}</td>
                <td>{entry.usageSummary.usages.length}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <!-- Storage View: Physical File Instances (Separate from Logical Assets!) -->
      <div class="lib-subbox info mb-1 text-[10.5px] text-[#a7cad9]">
        Storage View lists physical <strong>File Instances</strong> across originals and derived renditions.
        Multiple copies share one logical Asset ID and Asset Version.
      </div>
      <div class="lib-table-wrap">
        <table class="lib-table" aria-label="Physical File Instances table">
          <thead>
            <tr>
              <th scope="col">Asset / Version</th>
              <th scope="col">Classification</th>
              <th scope="col">Storage Location</th>
              <th scope="col">Relative Path</th>
              <th scope="col">Size</th>
              <th scope="col">Availability</th>
              <th scope="col">Integrity</th>
              <th scope="col">Verified</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {#each store.storageViewRows as row (row.file.id)}
              <tr class:selected={store.selectedAsset?.id === row.asset.id}>
                <td>
                  <button
                    type="button"
                    class="text-button font-medium text-[#e0f0f5]"
                    onclick={() => store.selectAsset(row.asset.id)}
                  >
                    {row.asset.displayName}
                  </button>
                  <div class="font-mono text-[9.5px] text-[#7c9ca9]">
                    {row.asset.id} · {row.versionLabel}
                  </div>
                </td>
                <td>
                  <span class="lib-pill {row.classification === 'Original' ? 'teal' : 'info'}">
                    {row.classification}
                  </span>
                </td>
                <td>{row.storageName}</td>
                <td class="font-mono text-[10px] text-[#a6c4d1]">{row.file.relativePath}</td>
                <td>{formatBytes(row.file.sizeBytes)}</td>
                <td>
                  <span class="lib-pill {availabilityTone(row.effectiveAvailability)}">
                    {row.effectiveAvailability}
                  </span>
                </td>
                <td>
                  <span
                    class="lib-pill {row.file.integrityState === 'verified'
                      ? 'teal'
                      : row.file.integrityState === 'mismatch'
                        ? 'danger'
                        : 'warn'}"
                  >
                    {row.file.integrityState}
                  </span>
                </td>
                <td class="text-[10px] text-[#83a2b0]">
                  {row.file.lastVerifiedAt ? row.file.lastVerifiedAt.slice(0, 10) : 'Never'}
                </td>
                <td>
                  {#if row.effectiveAvailability === 'missing'}
                    <button type="button" class="button" onclick={() => (store.relinkOpen = true)}>
                      Relink
                    </button>
                  {:else}
                    <button
                      type="button"
                      class="button"
                      onclick={() => store.requestSimulatedIntegrityCheck(row.file.id)}
                    >
                      Verify (Sim)
                    </button>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}

    <!-- Pagination Footer -->
    {#if store.filteredAssets.length > 0 && store.viewMode !== 'storage'}
      <footer
        class="flex flex-wrap items-center justify-between gap-2 border-t border-[#1c303b] pt-2 text-[11px] text-[#89a7b5]"
      >
        <span>
          Page {store.safePageIndex + 1} of {store.totalPages} ({store.filteredAssets.length} assets)
        </span>
        <div class="flex items-center gap-2">
          <label class="flex items-center gap-1 text-[10.5px]">
            <span>Show</span>
            <select
              class="compact-select"
              aria-label="Assets per page"
              value={String(store.pageSize)}
              onchange={(e) => {
                store.pageSize = Number(e.currentTarget.value);
                store.pageIndex = 0;
              }}
            >
              <option value="6">6</option>
              <option value="12">12</option>
              <option value="24">24</option>
            </select>
          </label>
          <button
            type="button"
            class="button"
            disabled={store.safePageIndex === 0}
            onclick={() => (store.pageIndex = Math.max(0, store.safePageIndex - 1))}
          >
            Prev
          </button>
          <button
            type="button"
            class="button"
            disabled={store.safePageIndex >= store.totalPages - 1}
            onclick={() =>
              (store.pageIndex = Math.min(store.totalPages - 1, store.safePageIndex + 1))}
          >
            Next
          </button>
        </div>
      </footer>
    {/if}
  </div>
</section>
