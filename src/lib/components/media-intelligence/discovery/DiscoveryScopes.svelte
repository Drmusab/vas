<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type {
    IndexFreshnessStatus,
    MediaType,
    ObservationReviewStatus,
    RightsStatus,
  } from '$lib/media-intelligence/models';
  import type { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';

  let { store }: { store: MediaIntelligenceStore } = $props();

  const mediaTypeOptions: { id: MediaType; label: string }[] = [
    { id: 'video', label: 'Video' },
    { id: 'audio', label: 'Audio' },
    { id: 'image', label: 'Image' },
    { id: 'other', label: 'Other' },
  ];

  const rightsOptions: { id: RightsStatus; label: string }[] = [
    { id: 'use-allowed', label: 'Use Allowed' },
    { id: 'restricted', label: 'Restricted' },
    { id: 'permission-pending', label: 'Permission Pending' },
    { id: 'unknown', label: 'Unknown' },
  ];

  const freshnessOptions: { id: IndexFreshnessStatus; label: string }[] = [
    { id: 'up-to-date', label: 'Up to Date' },
    { id: 'partial', label: 'Partial' },
    { id: 'stale-revision', label: 'Stale Revision' },
    { id: 'unindexed', label: 'Unindexed' },
    { id: 'error', label: 'Error' },
  ];

  const reviewOptions: { id: ObservationReviewStatus; label: string }[] = [
    { id: 'human-reviewed', label: 'Human Reviewed' },
    { id: 'machine-generated', label: 'Machine Generated' },
    { id: 'rejected', label: 'Rejected' },
  ];

  function parseSeconds(raw: string): number | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }
</script>

<section class="mi-card" aria-label="Discovery Scopes">
  <header class="mi-card-head">
    <span class="mi-card-title"><Icon name="filter" size={14} />Discovery Scopes</span>
    {#if store.activeFilterCount > 0 || store.activeCollection}
      <button class="text-button" onclick={() => store.clearAllFilters()}>
        Reset ({store.activeFilterCount + (store.activeCollection ? 1 : 0)})
      </button>
    {/if}
  </header>
  <div class="mi-card-body">
    <label class="mi-field">
      Workspace
      <select
        aria-label="Discovery workspace"
        value={store.workspaceId}
        onchange={(e) => store.switchWorkspace(e.currentTarget.value)}
      >
        {#each store.dataset.workspaces as ws (ws.id)}
          <option value={ws.id}>{ws.name}</option>
        {/each}
      </select>
    </label>

    <label class="mi-field">
      Project
      <select
        aria-label="Filter by project"
        value={store.filters.projectId}
        onchange={(e) => (store.filters = { ...store.filters, projectId: e.currentTarget.value })}
      >
        <option value="all">All Projects ({store.workspaceAssets.length} assets)</option>
        {#each store.availableProjects as proj (proj.id)}
          <option value={proj.id}>{proj.label}</option>
        {/each}
      </select>
    </label>

    <label class="mi-field">
      Season
      <select
        aria-label="Filter by season"
        value={store.filters.season}
        onchange={(e) => (store.filters = { ...store.filters, season: e.currentTarget.value })}
      >
        <option value="all">All Seasons</option>
        {#each store.availableSeasons as season (season)}
          <option value={season}>{season}</option>
        {/each}
      </select>
    </label>

    <div class="mi-field">
      <span>Media Type</span>
      <div class="mi-check-grid">
        {#each mediaTypeOptions as opt (opt.id)}
          <label class="mi-check">
            <input
              type="checkbox"
              checked={store.filters.mediaTypes.includes(opt.id)}
              onchange={() => store.toggleMediaType(opt.id)}
            />
            <span>{opt.label}</span>
          </label>
        {/each}
      </div>
    </div>

    <div class="mi-check-grid">
      <label class="mi-field">
        Source State
        <select
          aria-label="Filter by source state"
          value={store.filters.sourceState}
          onchange={(e) =>
            (store.filters = { ...store.filters, sourceState: e.currentTarget.value })}
        >
          <option value="all">All Sources</option>
          <option value="original">Original</option>
          <option value="proxy-reviewed">Proxy Reviewed</option>
          <option value="archival">Archival</option>
        </select>
      </label>

      <label class="mi-field">
        Language
        <select
          aria-label="Filter by language"
          value={store.filters.language}
          onchange={(e) => (store.filters = { ...store.filters, language: e.currentTarget.value })}
        >
          <option value="all">All</option>
          {#each store.availableLanguages as lang (lang)}
            <option value={lang}>{lang}</option>
          {/each}
        </select>
      </label>
    </div>

    <div class="mi-check-grid">
      <label class="mi-field">
        Min Duration (s)
        <input
          type="number"
          min="0"
          placeholder="0"
          aria-label="Minimum duration seconds"
          value={store.filters.minDurationSec ?? ''}
          oninput={(e) =>
            (store.filters = {
              ...store.filters,
              minDurationSec: parseSeconds(e.currentTarget.value),
            })}
        />
      </label>
      <label class="mi-field">
        Max Duration (s)
        <input
          type="number"
          min="0"
          placeholder="Any"
          aria-label="Maximum duration seconds"
          value={store.filters.maxDurationSec ?? ''}
          oninput={(e) =>
            (store.filters = {
              ...store.filters,
              maxDurationSec: parseSeconds(e.currentTarget.value),
            })}
        />
      </label>
    </div>

    <div class="mi-field">
      <span>Rights Status (Library ref)</span>
      <div class="mi-check-grid">
        {#each rightsOptions as opt (opt.id)}
          <label class="mi-check">
            <input
              type="checkbox"
              checked={store.filters.rightsStatuses.includes(opt.id)}
              onchange={() => store.toggleRightsStatus(opt.id)}
            />
            <span>{opt.label}</span>
          </label>
        {/each}
      </div>
    </div>

    <details>
      <summary class="text-button">Index freshness & review filters</summary>
      <div class="mt-2 flex flex-col gap-2">
        <div class="mi-field">
          <span>Index Freshness</span>
          <div class="mi-check-grid">
            {#each freshnessOptions as opt (opt.id)}
              <label class="mi-check">
                <input
                  type="checkbox"
                  checked={store.filters.freshnessStatuses.includes(opt.id)}
                  onchange={() => store.toggleFreshnessStatus(opt.id)}
                />
                <span>{opt.label}</span>
              </label>
            {/each}
          </div>
        </div>
        <div class="mi-field">
          <span>Observation Review</span>
          <div class="mi-check-grid">
            {#each reviewOptions as opt (opt.id)}
              <label class="mi-check">
                <input
                  type="checkbox"
                  checked={store.filters.reviewStatuses.includes(opt.id)}
                  onchange={() => store.toggleReviewStatus(opt.id)}
                />
                <span>{opt.label}</span>
              </label>
            {/each}
          </div>
        </div>
      </div>
    </details>
  </div>
</section>
