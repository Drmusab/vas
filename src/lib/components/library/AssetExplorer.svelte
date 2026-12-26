<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { ExplorerStatusView } from '$lib/library/models';
  import { formatBytes } from '$lib/library/storage';
  import type { LibraryStore } from '$lib/library/workspace.svelte';

  let { store }: { store: LibraryStore } = $props();

  let creatingCollection = $state(false);
  let newCollectionName = $state('');
  let renamingId = $state('');
  let renameValue = $state('');

  let collectionsOpen = $state(true);
  let projectsOpen = $state(true);
  let storageOpen = $state(true);
  let statusOpen = $state(true);

  function countCollection(colId: string): number {
    return store.dataset.memberships.filter((m) => m.collectionId === colId).length;
  }

  function countProject(projectId: string): number {
    return store.enrichedWorkspaceAssets.filter((e) =>
      e.usageSummary.projectIds.includes(projectId),
    ).length;
  }

  function submitCreate(event: SubmitEvent) {
    event.preventDefault();
    if (!newCollectionName.trim()) return;
    store.createCollection(newCollectionName);
    newCollectionName = '';
    creatingCollection = false;
  }

  function submitRename(event: SubmitEvent) {
    event.preventDefault();
    if (!renamingId || !renameValue.trim()) return;
    store.renameCollection(renamingId, renameValue);
    renamingId = '';
    renameValue = '';
  }

  const statusItems: {
    id: ExplorerStatusView;
    label: string;
    badge: () => number;
    tone: string;
  }[] = [
    {
      id: 'recent-imports',
      label: 'Recent Imports',
      badge: () => store.statusCounts.recentImports,
      tone: 'info',
    },
    {
      id: 'missing-offline',
      label: 'Missing / Offline',
      badge: () => store.statusCounts.missingOffline,
      tone: 'danger',
    },
    {
      id: 'rights-review',
      label: 'Rights Review',
      badge: () => store.statusCounts.rightsReview,
      tone: 'warn',
    },
    {
      id: 'archived',
      label: 'Archived Assets',
      badge: () => store.statusCounts.archived,
      tone: '',
    },
    {
      id: 'needs-integrity',
      label: 'Needs Integrity Review',
      badge: () => store.statusCounts.needsIntegrity,
      tone: 'warn',
    },
    {
      id: 'duplicate-candidates',
      label: 'Duplicate Candidates',
      badge: () => store.statusCounts.duplicateCandidates,
      tone: 'info',
    },
  ];

  let hasActiveFilters = $derived(
    Boolean(
      store.activeCollectionId ||
      store.activeProjectId ||
      store.activeStorageId ||
      store.statusView !== 'all' ||
      store.category !== 'all' ||
      store.query.trim(),
    ),
  );
</script>

<div class="flex flex-col gap-2.5" aria-label="Asset Explorer">
  {#if hasActiveFilters}
    <button type="button" class="button w-full justify-center" onclick={() => store.clearFilters()}>
      <Icon name="x" size={13} />Clear Active Filters
    </button>
  {/if}

  <!-- A. Library Collections (Manual membership references only) -->
  <section class="lib-card" aria-label="Library Collections">
    <header class="lib-card-head">
      <button
        type="button"
        class="lib-card-title cursor-pointer border-0 bg-transparent p-0"
        aria-expanded={collectionsOpen}
        onclick={() => (collectionsOpen = !collectionsOpen)}
      >
        <Icon name={collectionsOpen ? 'down' : 'right'} size={13} />
        <Icon name="folder" size={13} />
        <span>Collections ({store.workspaceCollections.length})</span>
      </button>
      <button
        type="button"
        class="icon-button"
        aria-label="Create Library Collection"
        onclick={() => {
          collectionsOpen = true;
          creatingCollection = !creatingCollection;
        }}
      >
        <Icon name="plus" size={14} />
      </button>
    </header>

    {#if collectionsOpen}
      <div class="lib-card-body">
        <p class="text-[10px] text-[#7f9dac]">
          Manual asset references only (never duplicates files).
        </p>

        {#if creatingCollection}
          <form class="flex flex-col gap-1.5" onsubmit={submitCreate}>
            <input
              aria-label="New collection name"
              class="rounded border border-[#2c4a58] bg-[#08131a] px-2 py-1 text-[11px] text-[#e4f2f6]"
              placeholder="Collection name..."
              required
              bind:value={newCollectionName}
            />
            <div class="flex gap-1.5">
              <button type="submit" class="button primary">Create</button>
              <button type="button" class="button" onclick={() => (creatingCollection = false)}>
                Cancel
              </button>
            </div>
          </form>
        {/if}

        <div class="lib-nav-list">
          {#each store.workspaceCollections as col (col.id)}
            {#if renamingId === col.id}
              <form class="flex gap-1" onsubmit={submitRename}>
                <input
                  aria-label="Rename collection"
                  class="min-w-0 flex-1 rounded border border-[#3c737c] bg-[#08131a] px-2 py-1 text-[11px]"
                  required
                  bind:value={renameValue}
                />
                <button type="submit" class="button primary">Save</button>
              </form>
            {:else}
              <div class="flex items-center gap-1">
                <button
                  type="button"
                  class="lib-nav-row flex-1"
                  class:active={store.activeCollectionId === col.id}
                  onclick={() => {
                    store.activeCollectionId = store.activeCollectionId === col.id ? '' : col.id;
                    store.pageIndex = 0;
                  }}
                >
                  <span class="truncate">{col.name}</span>
                  <span class="lib-pill">{countCollection(col.id)}</span>
                </button>
                <button
                  type="button"
                  class="icon-button"
                  title="Rename collection"
                  aria-label={`Rename ${col.name}`}
                  onclick={() => {
                    renamingId = col.id;
                    renameValue = col.name;
                  }}
                >
                  <Icon name="more" size={12} />
                </button>
                {#if !col.locked}
                  <button
                    type="button"
                    class="icon-button"
                    title="Delete collection (assets preserved)"
                    aria-label={`Delete ${col.name}`}
                    onclick={() => store.deleteCollection(col.id)}
                  >
                    <Icon name="trash" size={12} />
                  </button>
                {/if}
              </div>
            {/if}
          {/each}
        </div>
      </div>
    {/if}
  </section>

  <!-- B. Projects -->
  <section class="lib-card" aria-label="Workspace Projects">
    <header class="lib-card-head">
      <button
        type="button"
        class="lib-card-title cursor-pointer border-0 bg-transparent p-0"
        aria-expanded={projectsOpen}
        onclick={() => (projectsOpen = !projectsOpen)}
      >
        <Icon name={projectsOpen ? 'down' : 'right'} size={13} />
        <Icon name="clapperboard" size={13} />
        <span>Projects ({store.workspaceProjects.length})</span>
      </button>
    </header>
    {#if projectsOpen}
      <div class="lib-card-body">
        <div class="lib-nav-list">
          {#each store.workspaceProjects as proj (proj.id)}
            <button
              type="button"
              class="lib-nav-row"
              class:active={store.activeProjectId === proj.id}
              onclick={() => {
                if (store.activeProjectId === proj.id) {
                  store.activeProjectId = '';
                } else {
                  store.activeProjectId = proj.id;
                  store.applyProjectRightsContext(proj.id);
                }
                store.pageIndex = 0;
              }}
            >
              <span class="truncate">{proj.name}</span>
              <span class="lib-pill">{countProject(proj.id)}</span>
            </button>
          {/each}
        </div>
      </div>
    {/if}
  </section>

  <!-- C. Storage Locations -->
  <section class="lib-card" aria-label="Storage Locations">
    <header class="lib-card-head">
      <button
        type="button"
        class="lib-card-title cursor-pointer border-0 bg-transparent p-0"
        aria-expanded={storageOpen}
        onclick={() => (storageOpen = !storageOpen)}
      >
        <Icon name={storageOpen ? 'down' : 'right'} size={13} />
        <Icon name="layers" size={13} />
        <span>Storage Locations ({store.storageStats.length})</span>
      </button>
    </header>
    {#if storageOpen}
      <div class="lib-card-body">
        {#each store.storageStats as st (st.location.id)}
          <button
            type="button"
            class="lib-subbox w-full cursor-pointer text-start {store.activeStorageId ===
            st.location.id
              ? 'teal'
              : st.location.connectivity === 'offline'
                ? 'danger'
                : ''}"
            onclick={() => {
              store.activeStorageId =
                store.activeStorageId === st.location.id ? '' : st.location.id;
              store.pageIndex = 0;
            }}
          >
            <div class="flex items-center justify-between gap-1.5">
              <strong class="truncate text-[11px] text-[#dff0f5]">{st.location.displayName}</strong>
              <span
                class="lib-pill {st.location.connectivity === 'online'
                  ? st.healthLabel === 'Healthy (Fixture)'
                    ? 'teal'
                    : 'warn'
                  : 'danger'}"
              >
                {st.location.connectivity === 'offline' ? 'offline' : st.healthLabel}
              </span>
            </div>

            {#if st.hasUnknownCapacity}
              <div class="text-[10px] text-[#f0cf7d]">
                Capacity unknown · {st.registeredFileCount} VAS file(s) ({formatBytes(
                  st.vasManagedBytes,
                )})
              </div>
            {:else}
              <div class="lib-meter" aria-hidden="true">
                <div
                  class="lib-meter-fill {st.location.connectivity === 'offline'
                    ? 'offline'
                    : (st.usedPercent ?? 0) >= 80
                      ? 'warn'
                      : ''}"
                  style="width: {st.usedPercent ?? 0}%"
                ></div>
              </div>
              <div class="flex justify-between text-[9.5px] text-[#83a3b2]">
                <span>
                  Reported: {formatBytes(st.reportedUsedBytes)} / {formatBytes(
                    st.reportedCapacityBytes,
                  )}
                  ({st.usedPercent}%)
                </span>
                <span>{st.registeredFileCount} VAS</span>
              </div>
            {/if}
          </button>
        {/each}
      </div>
    {/if}
  </section>

  <!-- D. Status Views -->
  <section class="lib-card" aria-label="Lifecycle Status Views">
    <header class="lib-card-head">
      <button
        type="button"
        class="lib-card-title cursor-pointer border-0 bg-transparent p-0"
        aria-expanded={statusOpen}
        onclick={() => (statusOpen = !statusOpen)}
      >
        <Icon name={statusOpen ? 'down' : 'right'} size={13} />
        <Icon name="shield" size={13} />
        <span>Status Views</span>
      </button>
    </header>
    {#if statusOpen}
      <div class="lib-card-body">
        <div class="lib-nav-list">
          {#each statusItems as item (item.id)}
            <button
              type="button"
              class="lib-nav-row"
              class:active={store.statusView === item.id}
              onclick={() => {
                store.statusView = store.statusView === item.id ? 'all' : item.id;
                store.pageIndex = 0;
              }}
            >
              <span>{item.label}</span>
              <span class="lib-pill {item.tone}">{item.badge()}</span>
            </button>
          {/each}
        </div>
      </div>
    {/if}
  </section>
</div>
