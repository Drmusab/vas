<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type {
    ExplorerQuickView,
    TemplateEngine,
    TemplateSourceKind,
  } from '$lib/templates/models';
  import type { TemplatesStore } from '$lib/templates/workspace.svelte';

  let { store }: { store: TemplatesStore } = $props();

  let quickViews = $derived<{ id: ExplorerQuickView; label: string; count: number }[]>([
    { id: 'all', label: 'All Templates', count: store.explorerCounts.all },
    { id: 'favorites', label: 'Favorites', count: store.explorerCounts.favorites },
    { id: 'recent', label: 'Recently Updated', count: store.explorerCounts.recent },
    { id: 'team', label: 'Team Templates', count: store.explorerCounts.team },
    { id: 'personal', label: 'Personal', count: store.explorerCounts.personal },
    { id: 'brand-locked', label: 'Brand-Locked', count: store.explorerCounts.brandLocked },
    {
      id: 'update-available',
      label: 'Update Available',
      count: store.explorerCounts.updateAvailable,
    },
    {
      id: 'missing-dependencies',
      label: 'Missing Dependencies',
      count: store.explorerCounts.missingDependencies,
    },
    { id: 'deprecated', label: 'Deprecated', count: store.explorerCounts.deprecated },
    { id: 'archived', label: 'Archived', count: store.explorerCounts.archived },
  ]);

  const ENGINES: { id: TemplateEngine; label: string }[] = [
    { id: 'vas-native', label: 'VAS Native' },
    { id: 'adobe-mogrt', label: 'Adobe MOGRT' },
    { id: 'fusion-macro', label: 'Fusion Macro' },
    { id: 'external', label: 'External' },
  ];

  const SOURCES: { id: TemplateSourceKind; label: string }[] = [
    { id: 'official', label: 'Official' },
    { id: 'imported', label: 'Imported' },
    { id: 'team', label: 'Team' },
    { id: 'personal', label: 'Personal' },
  ];
</script>

<div class="tpl-card">
  <div class="tpl-card-head">
    <span class="tpl-card-title">
      <Icon name="compass" size={14} />
      Template Explorer
    </span>
    <span class="tpl-pill muted">{store.explorerCounts.totalIncludingArchived} cataloged</span>
  </div>

  <div class="tpl-card-body">
    <div class="tpl-rail-section" role="group" aria-label="Quick views">
      <div class="tpl-rail-label">Quick Views</div>
      {#each quickViews as item (item.id)}
        <button
          type="button"
          class="tpl-rail-item"
          class:active={store.quickView === item.id}
          onclick={() => store.setQuickView(item.id)}
        >
          <span>{item.label}</span>
          <span class="tpl-rail-count">{item.count}</span>
        </button>
      {/each}
    </div>

    <div class="tpl-rail-section" role="group" aria-label="Categories">
      <div class="tpl-rail-label">Categories</div>
      {#each store.dataset.categories as cat (cat.id)}
        <button
          type="button"
          class="tpl-rail-item"
          class:active={store.categoryId === cat.id}
          onclick={() => {
            store.categoryId = store.categoryId === cat.id ? '' : cat.id;
            store.pageIndex = 0;
          }}
        >
          <span>{cat.label}</span>
          <span class="tpl-rail-count">{store.explorerCounts.byCategory[cat.id] ?? 0}</span>
        </button>
      {/each}
    </div>

    <div class="tpl-rail-section" role="group" aria-label="Engine and Runtime">
      <div class="tpl-rail-label">Engine / Runtime</div>
      {#each ENGINES as eng (eng.id)}
        <button
          type="button"
          class="tpl-rail-item"
          class:active={store.engineFilter === eng.id}
          onclick={() => {
            store.engineFilter = store.engineFilter === eng.id ? '' : eng.id;
            store.pageIndex = 0;
          }}
        >
          <span>{eng.label}</span>
          <span class="tpl-rail-count">{store.explorerCounts.byEngine[eng.id]}</span>
        </button>
      {/each}
    </div>

    <div class="tpl-rail-section" role="group" aria-label="Source">
      <div class="tpl-rail-label">Source</div>
      {#each SOURCES as src (src.id)}
        <button
          type="button"
          class="tpl-rail-item"
          class:active={store.sourceFilter === src.id}
          onclick={() => {
            store.sourceFilter = store.sourceFilter === src.id ? '' : src.id;
            store.pageIndex = 0;
          }}
        >
          <span>{src.label}</span>
          <span class="tpl-rail-count">{store.explorerCounts.bySource[src.id]}</span>
        </button>
      {/each}
    </div>
  </div>
</div>
