<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type {
    AspectRatio,
    CompatibilityStatus,
    TemplateEngine,
    TemplateLifecycle,
    TemplateSortKey,
  } from '$lib/templates/models';
  import type { TemplatesStore } from '$lib/templates/workspace.svelte';

  let {
    store,
    searchInput = $bindable<HTMLInputElement | undefined>(undefined),
  }: {
    store: TemplatesStore;
    searchInput?: HTMLInputElement | undefined;
  } = $props();

  let hasActiveFilters = $derived(
    Boolean(
      store.query.trim() ||
      store.quickView !== 'all' ||
      store.categoryId ||
      store.engineFilter ||
      store.lifecycleFilter ||
      store.compatibilityFilter ||
      store.aspectRatioFilter ||
      store.sourceFilter ||
      store.brandPolicyFilter ||
      store.brandLockedOnly,
    ),
  );
</script>

<header class="tpl-header">
  <div class="tpl-header-top">
    <div class="tpl-brand">
      <div class="tpl-emblem">
        <Icon name="layers" size={18} />
      </div>
      <div>
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <h1>Templates</h1>
          <span class="tpl-pill info">V7 Governance</span>
          <span class="tpl-pill ok">Master–Instance Safety</span>
          <span class="tpl-pill muted">motion-graphics-template-library-skill</span>
        </div>
        <p class="tpl-subtitle">
          Reusable Production Templates &amp; Governance · Catalog, Compatibility Preflight, Version
          Pinning &amp; Studio Handoff
        </p>
      </div>
    </div>

    <div class="tpl-context-row">
      {#if !store.scopedSession}
        <label
          style="display: inline-flex; align-items: center; gap: 5px; font-size: 11px; color: #8eafbe;"
        >
          <span>Workspace</span>
          <select
            class="tpl-select"
            aria-label="Workspace selector"
            value={store.workspaceId}
            onchange={(e) => store.setWorkspace(e.currentTarget.value)}
          >
            {#each store.dataset.workspaces as ws (ws.id)}
              <option value={ws.id}>{ws.name}</option>
            {/each}
          </select>
        </label>
      {/if}

      <label
        style="display: inline-flex; align-items: center; gap: 5px; font-size: 11px; color: #8eafbe;"
      >
        <span>Project</span>
        <select
          class="tpl-select"
          aria-label="Target project selector"
          value={store.projectId}
          onchange={(e) => store.setProject(e.currentTarget.value)}
        >
          {#each store.workspaceProjects as proj (proj.id)}
            <option value={proj.id}>{proj.name} ({proj.targetAspectRatio})</option>
          {/each}
        </select>
      </label>

      {#if store.activeProjectBrandPolicy}
        <span class="tpl-pill info" title="Read-only reference to canonical Brand Owner policy">
          <Icon name="shield" size={11} />
          {store.activeProjectBrandPolicy.id}@{store.activeProjectBrandPolicy.revisionId}
        </span>
      {/if}
    </div>
  </div>

  <div class="tpl-command-row">
    <div class="tpl-search-wrap">
      <span class="tpl-search-icon"><Icon name="search" size={14} /></span>
      <input
        bind:this={searchInput}
        type="search"
        aria-label="Search templates"
        placeholder="Search templates by name, category, capability, brand, or dependency... (/)"
        value={store.query}
        oninput={(e) => {
          store.query = e.currentTarget.value;
          store.pageIndex = 0;
        }}
      />
    </div>

    <select
      class="tpl-select"
      aria-label="Filter by category"
      value={store.categoryId}
      onchange={(e) => {
        store.categoryId = e.currentTarget.value;
        store.pageIndex = 0;
      }}
    >
      <option value="">Category: All</option>
      {#each store.dataset.categories as cat (cat.id)}
        <option value={cat.id}>{cat.label}</option>
      {/each}
    </select>

    <select
      class="tpl-select"
      aria-label="Filter by brand policy"
      value={store.brandPolicyFilter}
      onchange={(e) => {
        store.brandPolicyFilter = e.currentTarget.value;
        store.pageIndex = 0;
      }}
    >
      <option value="">Brand: All</option>
      {#each store.workspaceBrandPolicies as bp (bp.id + bp.revisionId)}
        <option value={bp.id}>{bp.name}</option>
      {/each}
    </select>

    <select
      class="tpl-select"
      aria-label="Filter by engine"
      value={store.engineFilter}
      onchange={(e) => {
        store.engineFilter = e.currentTarget.value as '' | TemplateEngine;
        store.pageIndex = 0;
      }}
    >
      <option value="">Engine: All</option>
      <option value="vas-native">VAS Native</option>
      <option value="adobe-mogrt">Adobe MOGRT</option>
      <option value="fusion-macro">Fusion Macro</option>
      <option value="external">External</option>
    </select>

    <select
      class="tpl-select"
      aria-label="Filter by lifecycle status"
      value={store.lifecycleFilter}
      onchange={(e) => {
        store.lifecycleFilter = e.currentTarget.value as '' | TemplateLifecycle;
        store.pageIndex = 0;
      }}
    >
      <option value="">Status: Active</option>
      <option value="published">Published</option>
      <option value="draft">Draft</option>
      <option value="deprecated">Deprecated</option>
      <option value="archived">Archived</option>
    </select>

    <select
      class="tpl-select"
      aria-label="Filter by compatibility"
      value={store.compatibilityFilter}
      onchange={(e) => {
        store.compatibilityFilter = e.currentTarget.value as '' | CompatibilityStatus;
        store.pageIndex = 0;
      }}
    >
      <option value="">Compatibility: All</option>
      <option value="compatible">Compatible</option>
      <option value="requires-dependencies">Requires Dependencies</option>
      <option value="unsupported">Unsupported</option>
      <option value="not-verified">Not Verified</option>
    </select>

    <select
      class="tpl-select"
      aria-label="Filter by aspect ratio"
      value={store.aspectRatioFilter}
      onchange={(e) => {
        store.aspectRatioFilter = e.currentTarget.value as '' | AspectRatio;
        store.pageIndex = 0;
      }}
    >
      <option value="">Ratio: All</option>
      <option value="16:9">16:9</option>
      <option value="9:16">9:16</option>
      <option value="1:1">1:1</option>
    </select>

    <select
      class="tpl-select"
      aria-label="Sort templates"
      value={store.sortBy}
      onchange={(e) => {
        store.sortBy = e.currentTarget.value as TemplateSortKey;
        store.pageIndex = 0;
      }}
    >
      <option value="relevance">Sort: Relevance</option>
      <option value="updated">Sort: Recently Updated</option>
      <option value="name">Sort: Name A–Z</option>
      <option value="usage">Sort: Most Used</option>
      <option value="compatibility">Sort: Compatibility</option>
      <option value="released">Sort: Version Release</option>
    </select>

    {#if hasActiveFilters}
      <button type="button" class="tpl-btn sm" onclick={() => store.clearFilters()}>
        Clear Filters
      </button>
    {/if}
  </div>

  <div class="tpl-command-row" style="justify-content: space-between;">
    <div class="tpl-command-row">
      <button
        type="button"
        class="tpl-btn sm tpl-compact-only explorer-trigger"
        onclick={() => (store.explorerDrawerOpen = true)}
      >
        <Icon name="filter" size={13} />
        Explorer
      </button>
      <button
        type="button"
        class="tpl-btn sm tpl-compact-only inspector-trigger"
        onclick={() => (store.inspectorDrawerOpen = true)}
      >
        <Icon name="panel" size={13} />
        Inspector
      </button>

      <button type="button" class="tpl-btn primary" onclick={() => (store.authoringOpen = true)}>
        <Icon name="plus" size={13} />
        Create Template
      </button>

      <button type="button" class="tpl-btn" onclick={() => (store.importOpen = true)}>
        <Icon name="download" size={13} />
        Import Package
      </button>

      <button
        type="button"
        class="tpl-btn primary"
        disabled={!store.selectedVersion}
        onclick={() => store.openStudioHandoff('instantiate')}
      >
        <Icon name="play" size={13} />
        Use in Studio
      </button>

      <button
        type="button"
        class="tpl-btn"
        disabled={!store.selectedVersion}
        onclick={() => (store.portableOpen = true)}
      >
        <Icon name="file" size={13} />
        Portable Manifest
      </button>

      <button type="button" class="tpl-btn" onclick={() => (store.advisorOpen = true)}>
        <Icon name="sparkles" size={13} />
        Advisor &amp; Skills
      </button>
    </div>

    <div class="tpl-command-row">
      <button
        type="button"
        class="tpl-btn sm"
        disabled={store.undoStack.length === 0}
        onclick={() => store.undo()}
      >
        Undo
      </button>
      <button
        type="button"
        class="tpl-btn sm"
        disabled={store.redoStack.length === 0}
        onclick={() => store.redo()}
      >
        Redo
      </button>
      <button type="button" class="tpl-btn sm" onclick={() => (store.dockOpen = !store.dockOpen)}>
        {store.dockOpen ? 'Hide Health Dock' : 'Show Health Dock'}
      </button>
      {#if !store.scopedSession}
        <button type="button" class="tpl-btn sm" onclick={() => store.resetDemo()}>
          <Icon name="refresh" size={12} />
          Reset Demo
        </button>
      {/if}
    </div>
  </div>
</header>
