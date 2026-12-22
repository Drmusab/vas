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
  import { TemplatesStore } from '$lib/templates/workspace.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import '$lib/templates/workspace.css';
  import CreateTemplateModal from './CreateTemplateModal.svelte';
  import MigrationLabModal from './MigrationLabModal.svelte';
  import PackageImportModal from './PackageImportModal.svelte';
  import PortableManifestModal from './PortableManifestModal.svelte';
  import StudioHandoffModal from './StudioHandoffModal.svelte';
  import TemplateAdvisorModal from './TemplateAdvisorModal.svelte';
  import TemplateExplorer from './TemplateExplorer.svelte';
  import TemplateGallery from './TemplateGallery.svelte';
  import TemplateHeader from './TemplateHeader.svelte';
  import TemplateHealthDock from './TemplateHealthDock.svelte';
  import TemplateInspector from './TemplateInspector.svelte';

  const session = productionSession();
  const registry = workspaceRegistry(session);
  const spaces = mediaStudioSpaces(session);
  const standaloneStore = session.owner(TemplatesStore);

  let hydrated = $state(false);
  let searchInput = $state<HTMLInputElement | undefined>(undefined);
  let newTemplateName = $state('');
  let pinnedAssetKey = $state('');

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
      ? spaces.templatesFor(
          scopeCtx.workspace,
          workspaceCatalogProjects,
          scopeCtx.project?.projectId,
        )
      : standaloneStore,
  );
  let scopedLibrary = $derived(
    scopeCtx.scoped ? spaces.libraryFor(scopeCtx.workspace, workspaceCatalogProjects) : undefined,
  );

  $effect(() => {
    if (scopeCtx.scoped) {
      store.syncSessionProjects(workspaceCatalogProjects, scopeCtx.project?.projectId);
      if (scopedLibrary) {
        store.syncFromLibrary(scopedLibrary);
      }
    }
  });

  showWorkspace(session.workspaceLabel, () =>
    scopeCtx.scoped ? scopeCtx.workspace.name : store.workspaceInfo.name,
  );

  function handleCreateSessionTemplate(event: SubmitEvent) {
    event.preventDefault();
    if (!scopeCtx.scoped || !newTemplateName.trim()) return;
    const chosenAsset = scopedLibrary?.workspaceAssets.find((a) => a.id === pinnedAssetKey);
    const created = store.createSessionTemplate({
      name: newTemplateName,
      ...(chosenAsset
        ? {
            pinnedAssetRef: {
              assetId: chosenAsset.id,
              assetVersionId: chosenAsset.currentVersionId,
            },
            pinnedAssetLabel: chosenAsset.displayName,
            pinnedAssetMediaType: chosenAsset.mediaType,
          }
        : {}),
    });
    if (created) {
      newTemplateName = '';
      pinnedAssetKey = '';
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

<svelte:head><title>Templates · VAS</title></svelte:head>
<svelte:window onkeydown={handleWindowKeys} />

<div class="tpl-workspace" data-hydrated={hydrated} data-scoped={scopeCtx.scoped}>
  {#if scopeCtx.scoped}
    <div
      class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-400/35 bg-teal-950/35 px-3 py-2 text-[11px] text-slate-200"
      role="status"
      data-scoped-banner="templates"
    >
      <div class="flex flex-wrap items-center gap-2">
        <strong class="text-teal-200">SESSION WORKSPACE · {scopeCtx.workspace.name}</strong>
        <span class="text-slate-300">
          Workspace template catalog ({store.workspaceDefinitions.length} template{store
            .workspaceDefinitions.length === 1
            ? ''
            : 's'}) · Live compatibility preflight against Library.
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <a
          class="tpl-btn sm"
          href={scopeCtx.project ? portalHref(scopeCtx.project) : portalHref(scopeCtx.workspace)}
        >
          {scopeCtx.project ? 'Project Overview' : 'Workspace Overview'}
        </a>
        <a
          class="tpl-btn sm"
          href={scopedWorkspaceHref('/library', {
            workspaceId: scopeCtx.workspace.workspaceId,
            projectId: scopeCtx.project?.projectId,
          })}
        >
          Library
        </a>
        {#if scopeCtx.project}
          <a
            class="tpl-btn sm"
            href={scopedModuleHref('/pre-production/creative-workflows/editor', scopeCtx.project)}
          >
            Creative Workflows
          </a>
          <a class="tpl-btn sm" href={scopedModuleHref('/studio/execution-hub', scopeCtx.project)}>
            Studio Hub
          </a>
        {/if}
      </div>
    </div>

    <form
      class="flex flex-wrap items-center gap-2 rounded-lg border border-slate-700/70 bg-slate-900/70 px-3 py-2 text-[11px]"
      onsubmit={handleCreateSessionTemplate}
      aria-label="Create workspace session template"
    >
      <strong class="text-teal-200">Create VAS Native template:</strong>
      <input
        type="text"
        class="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
        aria-label="New workspace template name"
        placeholder="e.g. Baghdad Cartography Callout"
        bind:value={newTemplateName}
      />
      <select
        class="tpl-select"
        aria-label="Pin Library asset dependency"
        bind:value={pinnedAssetKey}
      >
        <option value="">No Library asset dependency</option>
        {#if scopedLibrary}
          {#each scopedLibrary.workspaceAssets as asset (asset.id)}
            <option value={asset.id}>Pin {asset.displayName} ({asset.currentVersionId})</option>
          {/each}
        {/if}
      </select>
      <button type="submit" class="tpl-btn primary" disabled={!newTemplateName.trim()}>
        <Icon name="plus" size={13} />Create Template (v1.0)
      </button>
    </form>
  {/if}

  <TemplateHeader {store} bind:searchInput />

  {#if store.notice}
    <div class="tpl-notice" role="status" aria-live="polite">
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

  <div class="tpl-grid">
    <aside class="tpl-rail" aria-label="Template Explorer rail">
      <TemplateExplorer {store} />
    </aside>

    <TemplateGallery {store} />

    <aside class="tpl-inspector-col" aria-label="Template Inspector rail">
      <TemplateInspector {store} />
    </aside>
  </div>

  {#if store.dockOpen}
    <TemplateHealthDock {store} />
  {/if}
</div>

<!-- Compact Viewport Drawers -->
{#if store.explorerDrawerOpen}
  <dialog
    class="tpl-dialog"
    use:modal
    aria-labelledby="tpl-explorer-drawer-title"
    onclose={() => (store.explorerDrawerOpen = false)}
  >
    <header class="tpl-dialog-head">
      <h2 id="tpl-explorer-drawer-title" style="font-size: 14px; font-weight: 600;">
        Template Explorer
      </h2>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Template Explorer"
        onclick={() => (store.explorerDrawerOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>
    <div class="tpl-dialog-body">
      <TemplateExplorer {store} />
    </div>
  </dialog>
{/if}

{#if store.inspectorDrawerOpen}
  <dialog
    class="tpl-dialog"
    use:modal
    aria-labelledby="tpl-inspector-drawer-title"
    onclose={() => (store.inspectorDrawerOpen = false)}
  >
    <header class="tpl-dialog-head">
      <h2 id="tpl-inspector-drawer-title" style="font-size: 14px; font-weight: 600;">
        Template Inspector
      </h2>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Template Inspector"
        onclick={() => (store.inspectorDrawerOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>
    <div class="tpl-dialog-body">
      <TemplateInspector {store} />
    </div>
  </dialog>
{/if}

<!-- Governance & Workflow Modals -->
<MigrationLabModal {store} />
<PackageImportModal {store} />
<CreateTemplateModal {store} />
<PortableManifestModal {store} />
<StudioHandoffModal {store} />
<TemplateAdvisorModal {store} />
