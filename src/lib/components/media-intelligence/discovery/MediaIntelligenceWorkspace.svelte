<script lang="ts">
  import { browser } from '$app/environment';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import { mediaStudioSpaces } from '$lib/integration/media-studio-spaces.svelte';
  import {
    resolveScopedWorkspaceContext,
    scopedModuleHref,
    scopedWorkspaceHref,
  } from '$lib/integration/project-scope';
  import { productionSession } from '$lib/integration/session';
  import { formatTimeRange } from '$lib/media-intelligence/temporal';
  import { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import '$lib/media-intelligence/workspace.css';
  import DiscoveryAdvisor from './DiscoveryAdvisor.svelte';
  import DiscoveryCanvas from './DiscoveryCanvas.svelte';
  import DiscoveryCommandBar from './DiscoveryCommandBar.svelte';
  import DiscoveryScopes from './DiscoveryScopes.svelte';
  import HandoffPreview from './HandoffPreview.svelte';
  import IndexHealth from './IndexHealth.svelte';
  import MediaDetail from './MediaDetail.svelte';
  import SmartCollections from './SmartCollections.svelte';
  import TemporalInspector from './TemporalInspector.svelte';

  let {
    mode = 'semantic-search',
  }: {
    mode?: 'semantic-search' | 'smart-collections';
  } = $props();

  const session = productionSession();
  const registry = workspaceRegistry(session);
  const spaces = mediaStudioSpaces(session);
  const standaloneStore = session.owner(MediaIntelligenceStore);

  let hydrated = $state(false);
  let searchInput = $state<HTMLInputElement | undefined>(undefined);

  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedWorkspaceContext(registry.data, urlSearch));
  let workspaceCatalogProjects = $derived(
    scopeCtx.scoped
      ? registry.data.projects
          .filter((p) => p.workspaceId === scopeCtx.workspace.workspaceId && !p.archived)
          .map((p) => ({ projectId: p.projectId, title: p.title }))
      : [],
  );
  let store = $derived(
    scopeCtx.scoped ? spaces.mediaIntelligenceFor(scopeCtx.workspace) : standaloneStore,
  );
  let scopedLibrary = $derived(
    scopeCtx.scoped ? spaces.libraryFor(scopeCtx.workspace, workspaceCatalogProjects) : undefined,
  );

  $effect(() => {
    if (scopeCtx.scoped && scopedLibrary) {
      store.syncFromLibrary(scopedLibrary);
    }
  });

  showWorkspace(session.workspaceLabel, () =>
    scopeCtx.scoped ? scopeCtx.workspace.name : store.workspaceInfo.name,
  );

  let heading = $derived(mode === 'smart-collections' ? 'Smart Collections' : 'Semantic Search');
  let subtitle = $derived(
    mode === 'smart-collections'
      ? 'Media Intelligence — Saved query definitions, dynamic membership & point-in-time snapshots.'
      : 'Media Intelligence — Discovering source moments, visual evidence, B-roll & reusable media across projects.',
  );

  onMount(() => {
    hydrated = true;
  });

  function handleWindowKeys(event: KeyboardEvent) {
    if (
      event.key === '/' &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !(event.target as HTMLElement)?.closest('input,textarea,select,[contenteditable="true"]')
    ) {
      event.preventDefault();
      searchInput?.focus();
    }
  }
</script>

<svelte:head><title>{heading} · VAS</title></svelte:head>
<svelte:window onkeydown={handleWindowKeys} />

<div
  class="mi-workspace"
  data-hydrated={hydrated}
  data-mi-mode={mode}
  data-scoped={scopeCtx.scoped}
>
  {#if scopeCtx.scoped}
    <div
      class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-400/35 bg-teal-950/35 px-3 py-2 text-[11px] text-slate-200"
      role="status"
      data-scoped-banner="media-intelligence"
    >
      <div class="flex flex-wrap items-center gap-2">
        <strong class="text-teal-200">SESSION WORKSPACE · {scopeCtx.workspace.name}</strong>
        <span class="text-slate-300">
          Read-only derived index from Library ({store.workspaceAssets.length} indexed · {store
            .indexHealth.staleCount} stale) · Never grants rights clearance.
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <a
          class="button"
          href={scopeCtx.project ? portalHref(scopeCtx.project) : portalHref(scopeCtx.workspace)}
        >
          {scopeCtx.project ? 'Project Overview' : 'Workspace Overview'}
        </a>
        <a
          class="button"
          href={scopedWorkspaceHref('/library', {
            workspaceId: scopeCtx.workspace.workspaceId,
            projectId: scopeCtx.project?.projectId,
          })}
        >
          Library
        </a>
        <a
          class="button"
          href={scopedWorkspaceHref('/templates', {
            workspaceId: scopeCtx.workspace.workspaceId,
            projectId: scopeCtx.project?.projectId,
          })}
        >
          Templates
        </a>
        {#if scopeCtx.project}
          <a class="button" href={scopedModuleHref('/studio/execution-hub', scopeCtx.project)}>
            Studio Hub
          </a>
        {/if}
      </div>
    </div>
  {/if}

  <header class="mi-header">
    <div class="mi-header-main">
      <span class="mi-emblem"><Icon name="brain" size={20} /></span>
      <div>
        <span class="eyebrow">MEDIA · MEDIA INTELLIGENCE V7</span>
        <h1>{heading}</h1>
        <p class="mi-subtitle">{subtitle}</p>
      </div>
    </div>
    <div class="mi-header-badges">
      <span class="mi-pill teal">Demo Search — Local Fixtures</span>
      <span class="mi-pill info">Library Owns Canonical Assets</span>
      <button
        class="button"
        aria-expanded={store.bottomDockOpen}
        onclick={() => (store.bottomDockOpen = !store.bottomDockOpen)}
      >
        {store.bottomDockOpen ? 'Hide Dock' : 'Show Dock'}
      </button>
    </div>
  </header>

  {#if store.notice}
    <div class="mi-notice" role="status" aria-live="polite">
      <span>{store.notice}</span>
      <button class="icon-button" aria-label="Dismiss notice" onclick={() => (store.notice = '')}>
        <Icon name="x" size={14} />
      </button>
    </div>
  {/if}

  <DiscoveryCommandBar {store} bind:searchInput />

  <div class="mi-grid">
    <aside class="mi-rail" aria-label="Discovery filters and collections">
      {#if mode === 'smart-collections'}
        <SmartCollections {store} expanded={true} />
        <DiscoveryScopes {store} />
      {:else}
        <DiscoveryScopes {store} />
        <SmartCollections {store} />
      {/if}
      <IndexHealth {store} />
    </aside>

    <DiscoveryCanvas {store} />

    <aside class="mi-inspector-col" aria-label="Temporal Inspector rail">
      <TemporalInspector {store} />
    </aside>
  </div>

  {#if store.bottomDockOpen}
    <section class="mi-dock" aria-label="Discovery activity and handoff dock">
      <div class="mi-card">
        <header class="mi-card-head">
          <span class="mi-card-title"><Icon name="chart" size={14} />Collection Activity</span>
          <span class="mi-pill">Local Session</span>
        </header>
        <div class="mi-card-body">
          {#each store.workspaceActivity as item (item.id)}
            <div class="flex items-center justify-between gap-2 text-[10.5px]">
              <span class="truncate text-[#bdd3dc]">{item.label}</span>
              <span class="mi-pill">{item.delta}</span>
            </div>
          {:else}
            <p class="mi-meta-line">No local session activity yet.</p>
          {/each}
        </div>
      </div>

      <div class="mi-card">
        <header class="mi-card-head">
          <span class="mi-card-title"
            ><Icon name="send" size={14} />Discovery-to-Production Handoff</span
          >
          <span class="mi-pill warn">Preview Only</span>
        </header>
        <div class="mi-card-body">
          {#if store.selectedAsset && store.selectedHit}
            <div class="text-[11px] font-medium text-[#d8e8ed]">
              {store.selectedAsset.id} ·
              {#if store.selectedHit.target.kind === 'segment'}
                {formatTimeRange(
                  store.selectedHit.target.segment.startMs,
                  store.selectedHit.target.segment.endMs,
                )}
              {:else}
                Whole asset ({store.selectedAsset.assetRevisionId})
              {/if}
            </div>
            <p class="mi-meta-line">
              Prepare a non-duplicating source reference for Production Plan, Research, Storyboard
              or Studio without copying canonical Library media.
            </p>
            <div class="flex flex-wrap gap-2">
              <button class="button primary" onclick={() => store.openHandoffPreview('blueprint')}>
                Create Reference →
              </button>
              <button class="button" onclick={() => store.openHandoffPreview('runway')}>
                Runway Preview
              </button>
            </div>
          {:else}
            <p class="mi-meta-line">Select a search hit to prepare a production handoff preview.</p>
          {/if}
        </div>
      </div>

      <div class="mi-card">
        <header class="mi-card-head">
          <span class="mi-card-title"><Icon name="bot" size={14} />Relevant Skills (Adapter)</span>
          <span class="mi-pill warn">Not Connected</span>
        </header>
        <div class="mi-card-body">
          <div class="flex flex-wrap gap-1.5">
            {#each store.skillAdapters.slice(0, 4) as skill (skill.requestedId)}
              <span class="mi-pill" title={skill.auditStatus}>
                <code>{skill.name}</code>
              </span>
            {/each}
          </div>
          <p class="mi-meta-line">
            Read-only Skills Map metadata ({store.skillAdapters.length} adapters). Execution is disabled
            in frontend-only mode.
          </p>
          <div>
            <button class="button" onclick={() => (store.advisorOpen = true)}>
              Open Discovery Advisor ({store.skillAdapters.length} skills)
            </button>
          </div>
        </div>
      </div>
    </section>
  {/if}
</div>

{#if store.scopesDrawerOpen}
  <dialog
    class="mi-dialog"
    use:modal
    aria-labelledby="mi-scopes-drawer-title"
    onclose={() => (store.scopesDrawerOpen = false)}
  >
    <header class="mi-dialog-head">
      <h2 id="mi-scopes-drawer-title" class="text-sm font-semibold">
        Discovery Scopes, Smart Collections & Index Health
      </h2>
      <button
        class="icon-button"
        aria-label="Close scopes drawer"
        onclick={() => (store.scopesDrawerOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>
    <div class="mi-dialog-body">
      <DiscoveryScopes {store} />
      <SmartCollections {store} expanded={true} />
      <IndexHealth {store} />
    </div>
  </dialog>
{/if}

{#if store.inspectorModalOpen}
  <dialog
    class="mi-dialog"
    use:modal
    aria-labelledby="mi-inspector-drawer-title"
    onclose={() => (store.inspectorModalOpen = false)}
  >
    <header class="mi-dialog-head">
      <h2 id="mi-inspector-drawer-title" class="text-sm font-semibold">Temporal Inspector</h2>
      <button
        class="icon-button"
        aria-label="Close Temporal Inspector"
        onclick={() => (store.inspectorModalOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>
    <div class="mi-dialog-body">
      <TemporalInspector {store} />
    </div>
  </dialog>
{/if}

<MediaDetail {store} />
<DiscoveryAdvisor {store} />
<HandoffPreview {store} />
