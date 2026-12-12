<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { CompatibilityStatus, GalleryViewMode, TemplateEngine } from '$lib/templates/models';
  import type { CatalogTemplateEntry, TemplatesStore } from '$lib/templates/workspace.svelte';
  import TemplatePosterPreview from './TemplatePosterPreview.svelte';

  let { store }: { store: TemplatesStore } = $props();

  const ENGINE_LABELS: Record<TemplateEngine, string> = {
    'vas-native': 'VAS Native',
    'adobe-mogrt': 'Adobe MOGRT',
    'fusion-macro': 'Fusion Macro',
    external: 'External',
  };

  function statusClass(status: CompatibilityStatus): string {
    if (status === 'compatible') return 'ok';
    if (status === 'requires-dependencies') return 'warn';
    if (status === 'unsupported') return 'bad';
    return 'muted';
  }

  function statusText(status: CompatibilityStatus): string {
    if (status === 'compatible') return 'Compatible';
    if (status === 'requires-dependencies') return 'Needs Deps';
    if (status === 'unsupported') return 'Unsupported';
    return 'Not Verified';
  }

  function categoryLabel(entry: CatalogTemplateEntry): string {
    const firstId = entry.def.categoryIds[0];
    return store.dataset.categories.find((c) => c.id === firstId)?.label ?? entry.def.artifactKind;
  }

  function openTemplate(entry: CatalogTemplateEntry) {
    store.selectTemplate(entry.def.id);
    if (typeof window !== 'undefined' && window.innerWidth <= 960) {
      store.inspectorDrawerOpen = true;
    }
  }

  let startIdx = $derived(
    store.sortedEntries.length === 0 ? 0 : store.pageIndex * store.pageSize + 1,
  );
  let endIdx = $derived(
    Math.min(store.sortedEntries.length, (store.pageIndex + 1) * store.pageSize),
  );
</script>

<section class="tpl-card tpl-main-col" aria-label="Template Gallery">
  <div class="tpl-gallery-bar">
    <div class="tpl-card-title">
      <Icon name="grid" size={14} />
      <span>Template Gallery ({store.sortedEntries.length})</span>
      {#if store.activeProject}
        <span class="tpl-pill muted">
          Target: {store.activeProject.code} · {store.activeProject.targetAspectRatio}
        </span>
      {/if}
    </div>

    <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
      <div style="display: inline-flex; gap: 3px;" role="group" aria-label="Gallery view mode">
        {#each ['grid', 'cards', 'compact'] as const as mode (mode)}
          <button
            type="button"
            class="tpl-btn sm"
            class:active={store.viewMode === mode}
            onclick={() => (store.viewMode = mode as GalleryViewMode)}
          >
            {mode === 'grid' ? 'Grid' : mode === 'cards' ? 'Cards' : 'Compact'}
          </button>
        {/each}
      </div>

      <button
        type="button"
        class="tpl-btn sm"
        onclick={() =>
          (store.density = store.density === 'comfortable' ? 'compact' : 'comfortable')}
      >
        {store.density === 'comfortable' ? 'Comfortable' : 'Dense'}
      </button>
    </div>
  </div>

  {#if store.pagedEntries.length === 0}
    <div style="padding: 36px 20px; text-align: center; color: #8da9b7;">
      <p style="font-size: 13px; font-weight: 600; color: #d8edf2; margin-bottom: 6px;">
        No templates match the active filters
      </p>
      <p style="font-size: 11px; margin-bottom: 12px;">
        Adjust your search query, compatibility filter, or explorer quick view to inspect catalog
        entries.
      </p>
      <button type="button" class="tpl-btn primary" onclick={() => store.clearFilters()}>
        Reset All Filters
      </button>
    </div>
  {:else}
    <div
      class="tpl-gallery-grid"
      class:cards={store.viewMode === 'cards'}
      class:compact={store.viewMode === 'compact'}
      class:dense={store.density === 'compact'}
    >
      {#each store.pagedEntries as entry (entry.def.id)}
        {@const isSelected = store.selectedDefinition?.id === entry.def.id}
        {#if store.viewMode === 'compact'}
          <div
            class="tpl-card-item compact-row"
            class:selected={isSelected}
            role="button"
            tabindex="0"
            data-template-card={entry.def.id}
            onclick={() => openTemplate(entry)}
            onkeydown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openTemplate(entry);
              }
            }}
          >
            <div style="min-width: 0; flex: 1;">
              <div class="tpl-card-name">{entry.def.name}</div>
              <div class="tpl-card-sub">
                <span>{entry.def.id}</span>
                <span>·</span>
                <span>{categoryLabel(entry)}</span>
                <span>·</span>
                <span>{entry.version.versionLabel}</span>
              </div>
            </div>
            <span class="tpl-pill {entry.version.engine === 'vas-native' ? 'info' : 'muted'}">
              {ENGINE_LABELS[entry.version.engine]}
            </span>
            <span class="tpl-pill {statusClass(entry.compatibilityStatus)}">
              {statusText(entry.compatibilityStatus)}
            </span>
            <span class="tpl-pill muted">{entry.impact.totalInstances} inst.</span>
          </div>
        {:else}
          <article
            class="tpl-card-item"
            class:selected={isSelected}
            data-template-card={entry.def.id}
          >
            <div
              style="position: relative;"
              role="button"
              tabindex="0"
              aria-label="Inspect {entry.def.name}"
              onclick={() => openTemplate(entry)}
              onkeydown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openTemplate(entry);
                }
              }}
            >
              <TemplatePosterPreview
                definition={entry.def}
                version={entry.version}
                aspectRatio={entry.aspectRatios[0] ?? '16:9'}
                compact={true}
              />
              <button
                type="button"
                class="tpl-fav-btn"
                class:active={Boolean(entry.def.favorite)}
                aria-label={entry.def.favorite
                  ? `Remove ${entry.def.name} from favorites`
                  : `Add ${entry.def.name} to favorites`}
                onclick={(e) => {
                  e.stopPropagation();
                  store.toggleFavorite(entry.def.id);
                }}
              >
                {entry.def.favorite ? '★' : '☆'}
              </button>
            </div>

            <div
              class="tpl-card-meta"
              role="button"
              tabindex="0"
              onclick={() => openTemplate(entry)}
              onkeydown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openTemplate(entry);
                }
              }}
            >
              <div
                style="display: flex; align-items: center; justify-content: space-between; gap: 6px;"
              >
                <span class="tpl-card-name">{entry.def.name}</span>
                <span class="tpl-pill muted">{entry.version.versionLabel}</span>
              </div>

              <div class="tpl-card-sub">
                <span>{categoryLabel(entry)}</span>
                <span>·</span>
                <span
                  >{entry.def.ownerModule === 'studio-03l'
                    ? 'Studio Master'
                    : entry.def.ownerModule}</span
                >
              </div>

              {#if store.viewMode === 'cards'}
                <p style="font-size: 10.5px; color: #95b5c3; line-height: 1.35;">
                  {entry.def.description}
                </p>
              {/if}

              <div style="display: flex; flex-wrap: wrap; gap: 4px; margin-top: 2px;">
                <span class="tpl-pill {entry.version.engine === 'vas-native' ? 'info' : 'muted'}">
                  {ENGINE_LABELS[entry.version.engine]}
                </span>
                <span class="tpl-pill {statusClass(entry.compatibilityStatus)}">
                  {statusText(entry.compatibilityStatus)}
                </span>
                {#if entry.version.lifecycle === 'deprecated'}
                  <span class="tpl-pill warn">Deprecated</span>
                {:else if entry.version.lifecycle === 'archived'}
                  <span class="tpl-pill muted">Archived</span>
                {:else if entry.hasDraftUpdate}
                  <span class="tpl-pill info">Draft Ready</span>
                {/if}
              </div>

              <div class="tpl-card-sub" style="justify-content: space-between; margin-top: 2px;">
                <span>Inputs: {entry.version.inputSchema.length}</span>
                {#if entry.isBrandLocked}
                  <span style="color: #82e3d0;">Brand-Locked</span>
                {:else if entry.impact.upgradeCandidateCount > 0}
                  <span style="color: #f6d586;">{entry.impact.upgradeCandidateCount} drift</span>
                {:else}
                  <span>{entry.impact.totalInstances} instances</span>
                {/if}
              </div>

              <div class="tpl-ratio-row">
                {#each entry.aspectRatios as ratio (ratio)}
                  <span class="tpl-ratio-chip">{ratio}</span>
                {/each}
              </div>
            </div>
          </article>
        {/if}
      {/each}
    </div>
  {/if}

  <div class="tpl-pagination">
    <span>
      Showing {startIdx}–{endIdx} of {store.sortedEntries.length} templates
    </span>
    <div style="display: flex; align-items: center; gap: 6px;">
      <button
        type="button"
        class="tpl-btn sm"
        disabled={store.pageIndex <= 0}
        onclick={() => (store.pageIndex = Math.max(0, store.pageIndex - 1))}
      >
        Prev
      </button>
      <span>Page {Math.min(store.pageIndex + 1, store.pageCount)} / {store.pageCount}</span>
      <button
        type="button"
        class="tpl-btn sm"
        disabled={store.pageIndex + 1 >= store.pageCount}
        onclick={() => (store.pageIndex = Math.min(store.pageCount - 1, store.pageIndex + 1))}
      >
        Next
      </button>
    </div>
  </div>
</section>
