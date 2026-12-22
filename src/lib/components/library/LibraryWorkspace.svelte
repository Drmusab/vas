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
  import { LibraryStore } from '$lib/library/workspace.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import '$lib/library/workspace.css';
  import AssetBrowser from './AssetBrowser.svelte';
  import AssetExplorer from './AssetExplorer.svelte';
  import AssetInspector from './AssetInspector.svelte';
  import AssetOperationsDock from './AssetOperationsDock.svelte';
  import BulkOperationsModal from './BulkOperationsModal.svelte';
  import DuplicateInspector from './DuplicateInspector.svelte';
  import HandoffPreviewModal from './HandoffPreviewModal.svelte';
  import IngestWizard from './IngestWizard.svelte';
  import LibraryAdvisorDrawer from './LibraryAdvisorDrawer.svelte';
  import LibraryHeader from './LibraryHeader.svelte';
  import PortabilityManifestModal from './PortabilityManifestModal.svelte';
  import RelinkResolver from './RelinkResolver.svelte';

  const session = productionSession();
  const registry = workspaceRegistry(session);
  const spaces = mediaStudioSpaces(session);
  const standaloneStore = session.owner(LibraryStore);

  let hydrated = $state(false);
  let searchInput = $state<HTMLInputElement | undefined>(undefined);
  let newAssetName = $state('');
  let newAssetType = $state<'video' | 'image' | 'audio' | 'graphics'>('video');
  let newAssetRights = $state<'CLEARED_FOR_USE' | 'RESTRICTED' | 'UNKNOWN'>('CLEARED_FOR_USE');
  let newAssetTags = $state('session, master');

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
    scopeCtx.scoped
      ? spaces.libraryFor(scopeCtx.workspace, workspaceCatalogProjects)
      : standaloneStore,
  );

  $effect(() => {
    if (scopeCtx.scoped) {
      store.syncSessionProjects(workspaceCatalogProjects);
    }
  });

  showWorkspace(session.workspaceLabel, () =>
    scopeCtx.scoped ? scopeCtx.workspace.name : store.workspaceInfo.name,
  );

  let semanticSearchHref = $derived(
    scopeCtx.scoped
      ? scopedWorkspaceHref('/media-intelligence/semantic-search', {
          workspaceId: scopeCtx.workspace.workspaceId,
          projectId: scopeCtx.project?.projectId,
        })
      : '/media-intelligence/semantic-search',
  );

  function handleRegisterSessionAsset(event: SubmitEvent) {
    event.preventDefault();
    if (!scopeCtx.scoped || !newAssetName.trim()) return;
    const created = store.registerSessionAsset({
      displayName: newAssetName,
      mediaType: newAssetType,
      projectId: scopeCtx.project?.projectId,
      tags: newAssetTags.split(','),
      licenseStatus: newAssetRights,
    });
    if (created) {
      newAssetName = '';
    }
  }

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

<svelte:head><title>Library · VAS</title></svelte:head>
<svelte:window onkeydown={handleWindowKeys} />

<div class="lib-workspace" data-hydrated={hydrated} data-scoped={scopeCtx.scoped}>
  {#if scopeCtx.scoped}
    <div
      class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-400/35 bg-teal-950/35 px-3 py-2 text-[11px] text-slate-200"
      role="status"
      data-scoped-banner="library"
    >
      <div class="flex flex-wrap items-center gap-2">
        <strong class="text-teal-200">SESSION WORKSPACE · {scopeCtx.workspace.name}</strong>
        <span class="text-slate-300">
          Canonical asset authority ({store.workspaceAssets.length} asset{store.workspaceAssets
            .length === 1
            ? ''
            : 's'}) · Zero foreign demo fixtures.
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <a
          class="button"
          href={scopeCtx.project ? portalHref(scopeCtx.project) : portalHref(scopeCtx.workspace)}
        >
          {scopeCtx.project ? 'Project Overview' : 'Workspace Overview'}
        </a>
        <a class="button" href={semanticSearchHref}>Media Intelligence</a>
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
          <a
            class="button"
            href={scopedModuleHref('/pre-production/creative-workflows/editor', scopeCtx.project)}
          >
            Creative Workflows
          </a>
          <a class="button" href={scopedModuleHref('/studio/execution-hub', scopeCtx.project)}>
            Studio Hub
          </a>
        {/if}
      </div>
    </div>

    <form
      class="flex flex-wrap items-center gap-2 rounded-lg border border-slate-700/70 bg-slate-900/70 px-3 py-2 text-[11px]"
      onsubmit={handleRegisterSessionAsset}
      aria-label="Register canonical session asset"
    >
      <strong class="text-teal-200">Register canonical asset:</strong>
      <input
        type="text"
        class="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
        aria-label="New session asset name"
        placeholder="e.g. Baghdad_Maps_4K_Plate.mp4"
        bind:value={newAssetName}
      />
      <select
        class="compact-select"
        aria-label="New session asset media type"
        bind:value={newAssetType}
      >
        <option value="video">Video</option>
        <option value="image">Image</option>
        <option value="audio">Audio</option>
        <option value="graphics">Graphics</option>
      </select>
      <select
        class="compact-select"
        aria-label="New session asset rights status"
        bind:value={newAssetRights}
      >
        <option value="CLEARED_FOR_USE">CLEARED_FOR_USE</option>
        <option value="RESTRICTED">RESTRICTED</option>
        <option value="UNKNOWN">UNKNOWN</option>
      </select>
      <input
        type="text"
        class="w-40 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
        aria-label="New session asset tags"
        placeholder="tags (comma separated)"
        bind:value={newAssetTags}
      />
      <button type="submit" class="button primary" disabled={!newAssetName.trim()}>
        <Icon name="plus" size={13} />Register Asset (v1)
      </button>
      {#if store.selectedAsset}
        <button
          type="button"
          class="button"
          onclick={() =>
            store.selectedAsset &&
            store.createSimulatedVersion(
              store.selectedAsset.id,
              `Revised master grade for ${store.selectedAsset.displayName}`,
            )}
        >
          Advance {store.selectedAsset.id} Version
        </button>
        <button
          type="button"
          class="button"
          onclick={() =>
            store.selectedAsset &&
            store.revokeAssetRights(
              store.selectedAsset.id,
              'restrict',
              'Clearance revoked during workspace audit.',
            )}
        >
          Revoke {store.selectedAsset.id} Rights
        </button>
      {/if}
    </form>
  {/if}

  <LibraryHeader {store} {semanticSearchHref} bind:searchInput />

  {#if store.notice}
    <div class="lib-notice" role="status" aria-live="polite">
      <span>{store.notice}</span>
      <button
        type="button"
        class="icon-button"
        aria-label="Dismiss notice"
        onclick={() => (store.notice = '')}
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  {/if}

  <div class="lib-grid">
    <aside class="lib-rail" aria-label="Asset Explorer rail">
      <AssetExplorer {store} />
    </aside>

    <AssetBrowser {store} />

    <aside class="lib-inspector-col" aria-label="Asset Inspector rail">
      <AssetInspector {store} />
    </aside>
  </div>

  {#if store.dockOpen}
    <AssetOperationsDock {store} />
  {/if}
</div>

{#if store.explorerDrawerOpen}
  <dialog
    class="lib-dialog"
    use:modal
    aria-labelledby="lib-explorer-drawer-title"
    onclose={() => (store.explorerDrawerOpen = false)}
  >
    <header class="lib-dialog-head">
      <h2 id="lib-explorer-drawer-title" class="text-sm font-semibold">Asset Explorer</h2>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Asset Explorer"
        onclick={() => (store.explorerDrawerOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>
    <div class="lib-dialog-body">
      <AssetExplorer {store} />
    </div>
  </dialog>
{/if}

{#if store.inspectorDrawerOpen}
  <dialog
    class="lib-dialog"
    use:modal
    aria-labelledby="lib-inspector-drawer-title"
    onclose={() => (store.inspectorDrawerOpen = false)}
  >
    <header class="lib-dialog-head">
      <h2 id="lib-inspector-drawer-title" class="text-sm font-semibold">Asset Inspector</h2>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Asset Inspector"
        onclick={() => (store.inspectorDrawerOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>
    <div class="lib-dialog-body">
      <AssetInspector {store} />
    </div>
  </dialog>
{/if}

<IngestWizard {store} />
<RelinkResolver {store} />
<DuplicateInspector {store} />
<BulkOperationsModal {store} />
<PortabilityManifestModal {store} />
<LibraryAdvisorDrawer {store} />
<HandoffPreviewModal {store} />
