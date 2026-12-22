<script lang="ts">
  import { browser } from '$app/environment';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import '$lib/studio/workspace.css';
  import { evaluateReadinessForDownstream } from '$lib/channels/scoped-bridge';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import { mediaStudioSpaces } from '$lib/integration/media-studio-spaces.svelte';
  import { productionSpaces } from '$lib/integration/production-spaces.svelte';
  import {
    resolveScopedProjectContext,
    scopedModuleHref,
    scopedWorkspaceHref,
  } from '$lib/integration/project-scope';
  import { productionSession } from '$lib/integration/session';
  import { studioPages } from '$lib/studio/navigation';
  import { StudioWorkspaceStore } from '$lib/studio/workspace.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import CommandAuthorizationModal from './CommandAuthorizationModal.svelte';
  import CreativeApplicationsView from './CreativeApplicationsView.svelte';
  import ExecutionHubView from './ExecutionHubView.svelte';
  import HandoffManifestModal from './HandoffManifestModal.svelte';
  import OperationsView from './OperationsView.svelte';
  import ReviewCompareView from './ReviewCompareView.svelte';
  import StudioBottomDock from './StudioBottomDock.svelte';
  import StudioCommandPaletteModal from './StudioCommandPaletteModal.svelte';
  import StudioHeader from './StudioHeader.svelte';
  import StudioStatusStrip from './StudioStatusStrip.svelte';

  let {
    activeView,
  }: {
    activeView: 'execution-hub' | 'creative-applications' | 'review-compare' | 'operations';
  } = $props();

  const session = productionSession();
  const registry = workspaceRegistry(session);
  const spaces = mediaStudioSpaces(session);
  const prodSpaces = productionSpaces(session);
  const standaloneStore = session.owner(StudioWorkspaceStore);

  let hydrated = $state(false);
  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedProjectContext(registry.data, urlSearch));
  let workspaceCatalogProjects = $derived(
    scopeCtx.scoped
      ? registry.data.projects
          .filter((p) => p.workspaceId === scopeCtx.workspace.workspaceId && !p.archived)
          .map((p) => ({ projectId: p.projectId, title: p.title }))
      : [],
  );
  let store = $derived(
    scopeCtx.scoped
      ? spaces.studioFor(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable)
      : standaloneStore,
  );
  let scopedLibrary = $derived(
    scopeCtx.scoped ? spaces.libraryFor(scopeCtx.workspace, workspaceCatalogProjects) : undefined,
  );
  let scopedReadiness = $derived(
    scopeCtx.scoped ? prodSpaces.peekReadiness(scopeCtx.project) : undefined,
  );

  $effect(() => {
    if (scopeCtx.scoped) {
      store.setReadOnly(!scopeCtx.editable);
      if (scopedLibrary) {
        store.syncKnownLibraryAssets(scopedLibrary);
      }
      if (scopedReadiness) {
        const evalRes = evaluateReadinessForDownstream(scopedReadiness.snapshot, 'studio');
        store.syncReadinessGate(evalRes.eligible);
      }
    }
  });

  let activeViewLabel = $derived(
    studioPages.find((p) => p.id === activeView)?.label ?? 'Scene Execution',
  );

  onMount(() => {
    hydrated = true;
    const syncCompactViewport = () => {
      if (window.innerWidth <= 1024) {
        store.dockCollapsed = true;
      }
    };
    syncCompactViewport();
    window.addEventListener('resize', syncCompactViewport);
    return () => window.removeEventListener('resize', syncCompactViewport);
  });

  showWorkspace(session.workspaceLabel, () =>
    scopeCtx.scoped ? scopeCtx.workspace.name : store.activeWorkspace.name,
  );
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.altKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      store.commandPaletteOpen = !store.commandPaletteOpen;
    }
    if (e.key === 'Escape' && (store.leftDrawerOpen || store.rightDrawerOpen)) {
      store.leftDrawerOpen = false;
      store.rightDrawerOpen = false;
    }
  }}
/>

<div
  class="st-workspace"
  data-hydrated={hydrated}
  data-scoped={scopeCtx.scoped}
  data-readonly={scopeCtx.scoped && !scopeCtx.editable}
>
  {#if scopeCtx.scoped}
    <div
      class="flex flex-wrap items-center justify-between gap-2 border-b border-teal-400/35 bg-teal-950/35 px-3 py-2 text-[11px] text-slate-200"
      role="status"
      data-scoped-banner="studio"
    >
      <div class="flex flex-wrap items-center gap-2">
        <strong class="text-teal-200">SESSION PROJECT · {scopeCtx.project.title}</strong>
        <span class="text-slate-300">
          ({scopeCtx.workspace.name} · {scopeCtx.project.status}) · Canonical Studio Hub (CIB
          Simulation) · {store.workspaceProposals.length} proposal{store.workspaceProposals
            .length === 1
            ? ''
            : 's'} ·
          {store.workspaceCandidates.length} candidate{store.workspaceCandidates.length === 1
            ? ''
            : 's'}
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <a class="st-btn" href={portalHref(scopeCtx.project)}>Project Overview</a>
        <a
          class="st-btn"
          href={scopedWorkspaceHref('/library', {
            workspaceId: scopeCtx.workspace.workspaceId,
            projectId: scopeCtx.project.projectId,
          })}
        >
          Library
        </a>
        <a
          class="st-btn"
          href={scopedModuleHref('/pre-production/creative-workflows/editor', scopeCtx.project)}
        >
          Creative Workflows
        </a>
        {#each studioPages as p (p.id)}
          <a
            class="st-btn {activeView === p.id ? 'primary' : ''}"
            href={scopedModuleHref(p.href, scopeCtx.project)}
          >
            {p.label}
          </a>
        {/each}
      </div>
    </div>

    {#if store.staleAssetWarnings.length > 0}
      <div
        class="border-b border-amber-400/40 bg-amber-950/45 px-3 py-1.5 text-[11px] text-amber-200"
        role="alert"
        data-stale-asset-warnings={store.staleAssetWarnings.length}
      >
        <strong>Stale Library Asset Revision Detected:</strong>
        {store.staleAssetWarnings[0]}
      </div>
    {/if}
  {/if}

  <StudioHeader {store} {activeViewLabel} />

  {#if store.notice}
    <div class="st-notice {store.notice.tone}" role="status" aria-live="polite">
      <span>{store.notice.text}</span>
      <button
        type="button"
        class="st-btn"
        aria-label="Dismiss Studio notice"
        onclick={() => (store.notice = null)}
      >
        ✕
      </button>
    </div>
  {/if}

  {#if activeView === 'execution-hub'}
    <ExecutionHubView {store} />
  {:else if activeView === 'creative-applications'}
    <CreativeApplicationsView {store} />
  {:else if activeView === 'review-compare'}
    <ReviewCompareView {store} />
  {:else}
    <OperationsView {store} />
  {/if}

  {#if store.focusMode !== 'cinema'}
    <StudioBottomDock {store} />
  {/if}

  <StudioStatusStrip {store} />

  <CommandAuthorizationModal {store} />
  <StudioCommandPaletteModal {store} />
  <HandoffManifestModal {store} />
</div>
