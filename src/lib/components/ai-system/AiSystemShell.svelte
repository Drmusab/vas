<script lang="ts">
  import { browser } from '$app/environment';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  let hydrated = $state(false);
  import '$lib/ai-system/workspace.css';
  import { aiSystemPages, type AiSystemViewId } from '$lib/ai-system/navigation';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';
  import { buildScopedContextItems } from '$lib/ai-system/scoped-context';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import { mediaStudioSpaces } from '$lib/integration/media-studio-spaces.svelte';
  import {
    resolveScopedWorkspaceContext,
    scopedWorkspaceHref,
  } from '$lib/integration/project-scope';
  import { productionSession } from '$lib/integration/session';
  import { portalHref } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import AiSystemContextHeader from './AiSystemContextHeader.svelte';
  import AiSystemRightInspector from './AiSystemRightInspector.svelte';
  import BudgetGovernorStrip from './BudgetGovernorStrip.svelte';
  import CommandCenterView from './CommandCenterView.svelte';
  import AgentsView from './AgentsView.svelte';
  import SkillsToolsView from './SkillsToolsView.svelte';
  import ModelsView from './ModelsView.svelte';
  import ProvidersView from './ProvidersView.svelte';
  import ContextMemoryView from './ContextMemoryView.svelte';
  import GovernanceView from './GovernanceView.svelte';
  import RunsObservabilityView from './RunsObservabilityView.svelte';
  import EvolutionLabView from './EvolutionLabView.svelte';

  let { activeView }: { activeView: AiSystemViewId } = $props();
  const session = productionSession();
  const registry = workspaceRegistry(session);
  const mediaSpaces = mediaStudioSpaces(session);
  const channels = channelsWorkspace(session);
  const store = aiSystemWorkspace();

  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedWorkspaceContext(registry.data, urlSearch));
  let isReadOnly = $derived(Boolean(scopeCtx.scoped && scopeCtx.project && !scopeCtx.editable));

  let scopedLibrary = $derived(
    scopeCtx.scoped ? mediaSpaces.peekLibrary(scopeCtx.workspace) : undefined,
  );
  let scopedReleaseRefs = $derived(
    scopeCtx.scoped
      ? channels.listScopedReleaseEvidence(
          scopeCtx.workspace.workspaceId,
          scopeCtx.project?.projectId,
        )
      : [],
  );

  let scopedContextItems = $derived(
    scopeCtx.scoped
      ? buildScopedContextItems({
          workspaceId: scopeCtx.workspace.workspaceId,
          workspaceName: scopeCtx.workspace.name,
          niche: scopeCtx.workspace.niche,
          projectId: scopeCtx.project?.projectId ?? null,
          projectTitle: scopeCtx.project?.title ?? null,
          projectRevision: scopeCtx.project?.revision ?? scopeCtx.workspace.revision,
          projectStatus: scopeCtx.project?.status,
          libraryAssets: scopedLibrary
            ? scopedLibrary.enrichedWorkspaceAssets.map((item) => ({
                assetId: item.asset.id,
                assetVersionId: item.asset.currentVersionId,
                name: item.asset.displayName,
                mediaType: item.asset.mediaType,
                rightsStatus: item.rights.status,
              }))
            : [],
          releaseRefs: scopedReleaseRefs,
        })
      : [],
  );

  $effect(() => {
    if (scopeCtx.scoped) {
      store.enterScopedWorkspace({
        workspaceId: scopeCtx.workspace.workspaceId,
        workspaceName: scopeCtx.workspace.name,
        projectId: scopeCtx.project?.projectId ?? null,
        projectTitle: scopeCtx.project?.title ?? null,
        readOnly: isReadOnly,
      });
      store.syncScopedContextItems(scopedContextItems);
    } else if (hydrated) {
      store.leaveScopedWorkspace();
    }
  });

  showWorkspace(session.workspaceLabel, () =>
    scopeCtx.scoped ? scopeCtx.workspace.name : store.activeWorkspaceMeta.label,
  );

  onMount(() => {
    if (window.innerWidth <= 1024) store.inspectorOpen = false;
    hydrated = true;
  });

  let currentPage = $derived(aiSystemPages.find((p) => p.id === activeView) ?? aiSystemPages[0]);
</script>

<div
  class="ais-shell"
  data-ai-system-view={activeView}
  data-hydrated={hydrated ? 'true' : 'false'}
  data-scoped={scopeCtx.scoped}
  data-readonly={isReadOnly}
>
  {#if scopeCtx.scoped}
    {@const wsMemories = store.v24Memories.filter(
      (m) =>
        m.scope.kind !== 'global' &&
        m.scope.kind !== 'shared' &&
        m.scope.workspaceId === scopeCtx.workspace.workspaceId,
    )}
    {@const pendingApproval = store.scopedApprovals.find((a) => a.status === 'pending')}
    <div
      class="ais-panel flex flex-wrap items-center justify-between gap-2 border-teal-400/35 bg-teal-950/35 py-2 text-[11px] text-slate-200"
      role="status"
      data-scoped-banner="ai-system"
    >
      <div class="flex flex-wrap items-center gap-2">
        <strong class="text-teal-200">
          {scopeCtx.project
            ? `SESSION PROJECT · ${scopeCtx.project.title}`
            : `SESSION WORKSPACE · ${scopeCtx.workspace.name}`}
        </strong>
        <span class="text-slate-300">
          ({scopeCtx.workspace.name}{scopeCtx.project ? ` · ${scopeCtx.project.status}` : ''}) ·
          Global Registries: {store.agents.length} agents · {store.skillsMapSummary
            .totalMappedSkills} skills · {store.models.length} models (shared read-only) · Isolated:
          {store.assembledContextPacket.items.length} context · {wsMemories.length} memory ·
          {store.pendingApprovalsCount} pending approval{store.pendingApprovalsCount === 1
            ? ''
            : 's'} · {store.scopedGrants.length} grant{store.scopedGrants.length === 1 ? '' : 's'}
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <a
          class="ais-btn"
          href={scopeCtx.project ? portalHref(scopeCtx.project) : portalHref(scopeCtx.workspace)}
        >
          {scopeCtx.project ? 'Project Overview' : 'Workspace Overview'}
        </a>
        {#each aiSystemPages as ap (ap.id)}
          <a
            class="ais-btn {activeView === ap.id
              ? 'border-teal-400/60 bg-teal-950/60 text-teal-200'
              : ''}"
            href={scopedWorkspaceHref(ap.href, {
              workspaceId: scopeCtx.workspace.workspaceId,
              projectId: scopeCtx.project?.projectId,
            })}
          >
            {ap.label}
          </a>
        {/each}
      </div>
    </div>

    <div
      class="ais-panel flex flex-wrap items-center justify-between gap-2 py-2 text-[11px]"
      aria-label="Scoped AI context and governance"
    >
      <span class="text-slate-300">
        Context Firewall active for <strong class="text-teal-200">{scopeCtx.workspace.name}</strong>
        (zero cross-workspace leakage, zero live model inference, human governance required).
      </span>
      <div class="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          class="ais-btn border-teal-400/50 bg-teal-950/50 text-teal-200"
          disabled={isReadOnly}
          onclick={() =>
            store.stageScopedExecutionProposal({
              targetEntityId:
                scopedReleaseRefs[0]?.releaseRevisionId ??
                scopeCtx.project?.projectId ??
                scopeCtx.workspace.workspaceId,
              targetRevisionId:
                scopedReleaseRefs[0]?.sourceRevisionRef ??
                `r${scopeCtx.project?.revision ?? scopeCtx.workspace.revision}`,
              summary: `Review canonical package for ${scopeCtx.project?.title ?? scopeCtx.workspace.name} using global Agent AGT-014 (proposal only).`,
            })}
        >
          Stage Governed Proposal
        </button>
        {#if pendingApproval}
          <button
            type="button"
            class="ais-btn border-emerald-400/50 bg-emerald-950/40 text-emerald-200"
            disabled={isReadOnly}
            onclick={() => store.approveRequest(pendingApproval.id)}
          >
            Approve Pending Proposal ({pendingApproval.id})
          </button>
        {/if}
        <button
          type="button"
          class="ais-btn"
          disabled={isReadOnly}
          onclick={() =>
            store.recordScopedMemoryCandidate({
              title: `Operational note · ${scopeCtx.project?.title ?? scopeCtx.workspace.name}`,
              summary: `Scoped observation pinned to ${scopeCtx.workspace.name} (${store.assembledContextPacket.items.length} context refs). Candidate only — awaits human review.`,
              sourceEntityId: scopeCtx.project?.projectId ?? scopeCtx.workspace.workspaceId,
              sourceRevisionId: `r${scopeCtx.project?.revision ?? scopeCtx.workspace.revision}`,
              sourceModule: scopeCtx.project ? 'Project Context' : 'Workspace Context',
            })}
        >
          Record Memory Candidate
        </button>
      </div>
    </div>
  {/if}

  {#if !store.focusMode}
    <AiSystemContextHeader {currentPage} />
  {:else}
    <div class="ais-panel flex flex-wrap items-center justify-between gap-2 py-2">
      <strong class="text-xs text-slate-200"
        >Focus Mode · VAS AI System · {currentPage.label}</strong
      >
      <button type="button" class="ais-btn" onclick={() => (store.focusMode = false)}>
        Exit Focus Mode
      </button>
    </div>
  {/if}

  <div
    class="ais-workbench-grid"
    class:inspector-closed={!store.inspectorOpen ||
      activeView === 'agents' ||
      activeView === 'skills-tools' ||
      activeView === 'context-memory' ||
      activeView === 'evolution-lab'}
  >
    <main aria-label="{currentPage.label} workbench" class="min-w-0">
      {#if activeView === 'command-center'}
        <CommandCenterView />
      {:else if activeView === 'agents'}
        <AgentsView />
      {:else if activeView === 'skills-tools'}
        <SkillsToolsView />
      {:else if activeView === 'models'}
        <ModelsView />
      {:else if activeView === 'providers'}
        <ProvidersView />
      {:else if activeView === 'context-memory'}
        <ContextMemoryView />
      {:else if activeView === 'governance'}
        <GovernanceView />
      {:else if activeView === 'runs-observability'}
        <RunsObservabilityView />
      {:else if activeView === 'evolution-lab'}
        <EvolutionLabView />
      {/if}
    </main>

    {#if store.inspectorOpen && activeView !== 'agents' && activeView !== 'skills-tools' && activeView !== 'context-memory' && activeView !== 'evolution-lab'}
      <button
        type="button"
        class="ais-inspector-backdrop"
        aria-label="Close contextual inspector backdrop"
        onclick={() => (store.inspectorOpen = false)}
      ></button>
      <AiSystemRightInspector {activeView} />
    {/if}
  </div>

  {#if !store.focusMode}
    <BudgetGovernorStrip />
  {/if}
</div>
