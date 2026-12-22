<script lang="ts">
  import { browser } from '$app/environment';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import '$lib/creative-workflows/workspace.css';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import { mediaStudioSpaces } from '$lib/integration/media-studio-spaces.svelte';
  import {
    resolveScopedProjectContext,
    scopedModuleHref,
    scopedWorkspaceHref,
  } from '$lib/integration/project-scope';
  import { productionSession } from '$lib/integration/session';
  import { CreativeWorkflowsStore } from '$lib/creative-workflows/workspace.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import ExecutionHistoryView from './ExecutionHistoryView.svelte';
  import ExecutionPlanModal from './ExecutionPlanModal.svelte';
  import GraphCommandBar from './GraphCommandBar.svelte';
  import GraphEditorView from './GraphEditorView.svelte';
  import ManifestImportExportModal from './ManifestImportExportModal.svelte';
  import SkillMapInsightsDrawer from './SkillMapInsightsDrawer.svelte';
  import WorkflowLibraryView from './WorkflowLibraryView.svelte';

  let { activeView }: { activeView: 'library' | 'editor' | 'history' } = $props();

  const session = productionSession();
  const registry = workspaceRegistry(session);
  const spaces = mediaStudioSpaces(session);
  const standaloneStore = session.owner(CreativeWorkflowsStore);

  let hydrated = $state(false);
  let selectedLibraryAssetId = $state('');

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
      ? spaces.creativeWorkflowsFor(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable)
      : standaloneStore,
  );
  let scopedLibrary = $derived(
    scopeCtx.scoped ? spaces.libraryFor(scopeCtx.workspace, workspaceCatalogProjects) : undefined,
  );
  let scopedStudio = $derived(
    scopeCtx.scoped
      ? spaces.studioFor(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable)
      : undefined,
  );

  $effect(() => {
    if (scopeCtx.scoped) {
      store.setReadOnly(!scopeCtx.editable);
      if (scopedLibrary) {
        store.syncLibraryRevisions(scopedLibrary);
      }
    }
  });

  let effectiveLibraryAssetId = $derived(
    selectedLibraryAssetId || scopedLibrary?.workspaceAssets[0]?.id || '',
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

  function handlePinSelectedLibraryAsset() {
    if (!scopeCtx.scoped || !scopedLibrary || !effectiveLibraryAssetId) return;
    const enriched = scopedLibrary.enrichedWorkspaceAssets.find(
      (e) => e.asset.id === effectiveLibraryAssetId,
    );
    if (!enriched) return;
    const ok = store.bindLibraryAsset({
      assetId: enriched.asset.id,
      versionId: enriched.asset.currentVersionId,
      versionLabel: enriched.currentVersion?.versionLabel ?? enriched.asset.currentVersionId,
      displayName: enriched.asset.displayName,
      rightsCleared: enriched.rights.status === 'CLEARED_FOR_USE',
    });
    if (ok) {
      scopedLibrary.recordDownstreamUsage({
        assetId: enriched.asset.id,
        projectId: scopeCtx.project.projectId,
        module: 'Studio',
        entityId: store.activeWorkflow.id,
        versionId: enriched.asset.currentVersionId,
        contextLabel: `Creative Workflows node (${store.activeRevision.id})`,
      });
    }
  }

  function handleSendReviewedHandoffToStudio() {
    if (!scopeCtx.scoped || !scopedStudio || !scopedLibrary) return;
    const ok = store.createStudioHandoff('filmcraft-pro', 'prepare-editor-package');
    if (!ok) return;
    const latestPreview = store.data.handoffPreviews[0];
    if (!latestPreview || latestPreview.status === 'blocked') return;

    const liveById = new Map(scopedLibrary.enrichedWorkspaceAssets.map((e) => [e.asset.id, e]));
    const assetRefs = latestPreview.approvedArtifactRefs.map((ref) => {
      const live = liveById.get(ref.assetId);
      return {
        assetId: ref.assetId,
        assetVersionId: ref.assetVersionId,
        workspaceId: scopeCtx.workspace.workspaceId,
        projectId: scopeCtx.project.projectId,
        mediaType: (ref.mediaType === 'audio'
          ? 'audio'
          : ref.mediaType === 'video'
            ? 'video'
            : 'image') as 'video' | 'audio' | 'image',
        rightsStatus: (live?.rights.status === 'CLEARED_FOR_USE'
          ? 'CLEARED_FOR_USE'
          : live?.rights.status === 'RESTRICTED'
            ? 'RESTRICTED'
            : live?.rights.status === 'EXPIRED'
              ? 'EXPIRED'
              : 'UNKNOWN') as 'CLEARED_FOR_USE' | 'RESTRICTED' | 'EXPIRED' | 'UNKNOWN',
      };
    });

    scopedStudio.syncKnownLibraryAssets(scopedLibrary);
    const res = scopedStudio.receiveApprovedHandoff({
      sourceModule: 'Creative Workflows',
      title: `${store.activeWorkflow.name} · Gate 3 Handoff`,
      rationale: latestPreview.reviewNotes,
      assetRefs,
      workflowRef: {
        entityId: store.activeWorkflow.id,
        revisionId: store.activeRevision.id,
      },
      handoffKey: latestPreview.id,
    });
    if (res.duplicate) {
      store.notify(
        'warning',
        `Duplicate Studio handoff prevented: "${latestPreview.id}" is already staged in Studio Hub.`,
      );
      return;
    }
    if (!res.accepted) {
      store.notify('error', res.reason ?? 'Studio Hub rejected handoff.');
      return;
    }
    store.notify(
      'success',
      `Sent reviewed handoff "${latestPreview.id}" to Studio Hub as a pending proposal (human execution authorization required in Studio).`,
    );
  }
</script>

<div
  class="cw-workspace"
  data-hydrated={hydrated}
  data-scoped={scopeCtx.scoped}
  data-readonly={scopeCtx.scoped && !scopeCtx.editable}
>
  {#if scopeCtx.scoped}
    <div
      class="flex flex-wrap items-center justify-between gap-2 border-b border-teal-400/35 bg-teal-950/35 px-3 py-2 text-[11px] text-slate-200"
      role="status"
      data-scoped-banner="creative-workflows"
    >
      <div class="flex flex-wrap items-center gap-2">
        <strong class="text-teal-200">SESSION PROJECT · {scopeCtx.project.title}</strong>
        <span class="text-slate-300">
          ({scopeCtx.workspace.name} · {scopeCtx.project.status}) · Canonical Creative Graph ·
          {store.staleNodeIds.length} stale node{store.staleNodeIds.length === 1 ? '' : 's'}
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <a class="cw-btn" href={portalHref(scopeCtx.project)}>Project Overview</a>
        <a
          class="cw-btn"
          href={scopedWorkspaceHref('/library', {
            workspaceId: scopeCtx.workspace.workspaceId,
            projectId: scopeCtx.project.projectId,
          })}
        >
          Library
        </a>
        <a class="cw-btn" href={scopedModuleHref('/studio/execution-hub', scopeCtx.project)}>
          Studio Hub
        </a>
      </div>
    </div>

    <div
      class="flex flex-wrap items-center gap-2 border-b border-slate-700/70 bg-slate-900/75 px-3 py-1.5 text-[11px]"
      aria-label="Scoped Creative Workflows handoff bridge"
    >
      {#if scopedLibrary && scopedLibrary.workspaceAssets.length > 0}
        <select
          class="cw-select"
          aria-label="Workspace Library asset to pin"
          value={effectiveLibraryAssetId}
          disabled={!scopeCtx.editable}
          onchange={(e) => (selectedLibraryAssetId = e.currentTarget.value)}
        >
          {#each scopedLibrary.workspaceAssets as asset (asset.id)}
            <option value={asset.id}>{asset.displayName} ({asset.currentVersionId})</option>
          {/each}
        </select>
        <button
          type="button"
          class="cw-btn"
          disabled={!scopeCtx.editable}
          onclick={handlePinSelectedLibraryAsset}
        >
          Pin Library Asset
        </button>
      {:else}
        <span class="text-slate-400"
          >No workspace Library assets yet — register one in Library first.</span
        >
      {/if}

      <button
        type="button"
        class="cw-btn primary"
        disabled={!scopeCtx.editable}
        onclick={() => store.authorizeAndSimulateRun()}
      >
        Gate 2: Simulate Run
      </button>

      {#if store.selectedCandidate && scopedLibrary}
        <button
          type="button"
          class="cw-btn"
          disabled={!scopeCtx.editable}
          onclick={() =>
            store.selectedCandidate &&
            scopedLibrary &&
            store.registerCandidateIntoLibrary(store.selectedCandidate.id, scopedLibrary)}
        >
          Gate 3: Approve &amp; Register Output
        </button>
      {/if}

      {#if store.selectedCandidate?.registeredAssetRef && store.selectedCandidate.reviewStatus === 'approved'}
        <button
          type="button"
          class="cw-btn primary"
          disabled={!scopeCtx.editable}
          onclick={handleSendReviewedHandoffToStudio}
        >
          Send Reviewed Handoff to Studio Hub
        </button>
      {/if}
    </div>
  {/if}

  <GraphCommandBar
    {store}
    {activeView}
    scopedProject={scopeCtx.scoped ? scopeCtx.project : undefined}
  />

  {#if store.lastActionNotice}
    <div class="cw-notice-bar {store.lastActionNotice.tone}" role="status" aria-live="polite">
      <span>{store.lastActionNotice.text}</span>
      <button
        type="button"
        class="text-xs opacity-80 hover:opacity-100"
        aria-label="Dismiss notice"
        onclick={() => (store.lastActionNotice = null)}
      >
        ✕
      </button>
    </div>
  {/if}

  {#if activeView === 'library'}
    <WorkflowLibraryView {store} />
  {:else if activeView === 'editor'}
    <GraphEditorView {store} />
  {:else}
    <ExecutionHistoryView {store} />
  {/if}

  <ExecutionPlanModal {store} />
  <SkillMapInsightsDrawer {store} />
  <ManifestImportExportModal {store} />
</div>
