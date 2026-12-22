<script lang="ts">
  import { browser } from '$app/environment';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import '$lib/channels/workspace.css';
  import { channelsPages, type ChannelsViewId } from '$lib/channels/navigation';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import {
    evaluateReadinessForDownstream,
    type StudioDeliverableRef,
  } from '$lib/channels/scoped-bridge';
  import ChannelsContextHeader from './ChannelsContextHeader.svelte';
  import ChannelsRightInspector from './ChannelsRightInspector.svelte';
  import ChannelsBottomDock from './ChannelsBottomDock.svelte';
  import ChannelsOverviewView from './ChannelsOverviewView.svelte';
  import ConnectedChannelsView from './ConnectedChannelsView.svelte';
  import DistributionView from './DistributionView.svelte';
  import PublishingView from './PublishingView.svelte';
  import PublishingV27View from './PublishingV27View.svelte';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import { mediaStudioSpaces } from '$lib/integration/media-studio-spaces.svelte';
  import { productionSpaces } from '$lib/integration/production-spaces.svelte';
  import {
    resolveScopedWorkspaceContext,
    scopedModuleHref,
    scopedWorkspaceHref,
  } from '$lib/integration/project-scope';
  import { productionSession } from '$lib/integration/session';
  import { portalHref } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import ChannelsAudienceView from './ChannelsAudienceView.svelte';
  import CompetitorsView from './CompetitorsView.svelte';
  import ChannelsOperationsView from './ChannelsOperationsView.svelte';

  let { activeView }: { activeView: ChannelsViewId } = $props();
  const session = productionSession();
  const registry = workspaceRegistry(session);
  const mediaSpaces = mediaStudioSpaces(session);
  const prodSpaces = productionSpaces(session);
  const store = channelsWorkspace(session);
  let hydrated = $state(false);
  let legacyPublishing = $state(false);

  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedWorkspaceContext(registry.data, urlSearch));
  let isReadOnly = $derived(Boolean(scopeCtx.scoped && scopeCtx.project && !scopeCtx.editable));

  let scopedStudio = $derived(
    scopeCtx.scoped && scopeCtx.project ? mediaSpaces.peekStudio(scopeCtx.project) : undefined,
  );
  let scopedLibrary = $derived(
    scopeCtx.scoped ? mediaSpaces.peekLibrary(scopeCtx.workspace) : undefined,
  );
  let scopedReadiness = $derived(
    scopeCtx.scoped && scopeCtx.project ? prodSpaces.peekReadiness(scopeCtx.project) : undefined,
  );

  let studioDeliverables = $derived.by((): StudioDeliverableRef[] => {
    if (!scopeCtx.scoped || !scopeCtx.project || !scopedStudio) return [];
    const readinessEval = scopedReadiness
      ? evaluateReadinessForDownstream(scopedReadiness.snapshot, 'channels')
      : null;
    const readinessOk = readinessEval
      ? readinessEval.eligible
      : Boolean(scopedStudio.data.readinessGateApprovedByWorkspace[scopeCtx.workspace.workspaceId]);

    return scopedStudio.workspaceCandidates.map((cand) => ({
      workspaceId: scopeCtx.workspace.workspaceId,
      workspaceName: scopeCtx.workspace.name,
      projectId: scopeCtx.project!.projectId,
      projectTitle: scopeCtx.project!.title,
      candidateId: cand.id,
      versionLabel: cand.versionLabel,
      title: cand.title,
      summary: cand.summary,
      sourceDocumentBindingId: cand.sourceDocumentRevisionRef.entityId,
      sourceDocumentRevisionId: cand.sourceDocumentRevisionRef.revisionId,
      registeredAssetRef: cand.registeredAssetRef,
      reviewState: cand.reviewState,
      registrationState: cand.registrationState,
      rightsCleared:
        cand.sourceAssetRefs.every((a) => a.rightsStatus === 'CLEARED_FOR_USE') &&
        cand.registeredAssetRef?.rightsStatus === 'CLEARED_FOR_USE',
      readinessGateApproved: readinessOk,
      readinessDecision: readinessEval?.decision,
      readinessConditionsMet: readinessEval?.conditionsMet,
      readinessExcludedScopes: readinessEval?.excludedScopes,
    }));
  });

  let eligibleDeliverable = $derived(
    studioDeliverables.find(
      (d) =>
        d.reviewState === 'approved' &&
        d.registrationState === 'simulated-registered' &&
        Boolean(d.registeredAssetRef) &&
        d.rightsCleared,
    ) ?? studioDeliverables[0],
  );

  $effect(() => {
    if (scopeCtx.scoped) {
      store.enterScopedWorkspace({
        workspaceId: scopeCtx.workspace.workspaceId,
        workspaceName: scopeCtx.workspace.name,
        niche: scopeCtx.workspace.niche,
        projectId: scopeCtx.project?.projectId ?? null,
        projectTitle: scopeCtx.project?.title ?? null,
        readOnly: isReadOnly,
      });
      if (scopeCtx.project && scopedLibrary) {
        for (const item of scopedLibrary.enrichedWorkspaceAssets) {
          store.syncStudioDeliverableDrift({
            workspaceId: scopeCtx.workspace.workspaceId,
            projectId: scopeCtx.project.projectId,
            assetId: item.asset.id,
            currentAssetVersionId: item.asset.currentVersionId,
            currentRightsCleared: item.rights.status === 'CLEARED_FOR_USE',
          });
        }
      }
    } else if (hydrated) {
      store.leaveScopedWorkspace();
    }
  });

  showWorkspace(session.workspaceLabel, () =>
    scopeCtx.scoped ? scopeCtx.workspace.name : store.activeWorkspace.label,
  );

  onMount(() => {
    let wasCompact = window.innerWidth <= 1320;
    if (wasCompact) store.inspectorOpen = false;
    const onResize = () => {
      const nowCompact = window.innerWidth <= 1320;
      if (nowCompact && !wasCompact) {
        store.inspectorOpen = false;
        store.v28LeftDrawerOpen = false;
        store.v29LeftDrawerOpen = false;
      }
      wasCompact = nowCompact;
    };
    window.addEventListener('resize', onResize);
    hydrated = true;
    return () => window.removeEventListener('resize', onResize);
  });

  let currentPage = $derived(channelsPages.find((p) => p.id === activeView) ?? channelsPages[0]);
</script>

<div
  class="chn-shell"
  data-channels-view={activeView}
  data-hydrated={hydrated ? 'true' : 'false'}
  data-scoped={scopeCtx.scoped}
  data-readonly={isReadOnly}
>
  {#if scopeCtx.scoped}
    <div
      class="chn-panel flex flex-wrap items-center justify-between gap-2 border-teal-400/35 bg-teal-950/35 py-2 text-[11px] text-slate-200"
      role="status"
      data-scoped-banner="channels"
    >
      <div class="flex flex-wrap items-center gap-2">
        <strong class="text-teal-200">
          {scopeCtx.project
            ? `SESSION PROJECT · ${scopeCtx.project.title}`
            : `SESSION WORKSPACE · ${scopeCtx.workspace.name}`}
        </strong>
        <span class="text-slate-300">
          ({scopeCtx.workspace.name}{scopeCtx.project ? ` · ${scopeCtx.project.status}` : ''}) ·
          {store.workspaceDestinations.length} channel{store.workspaceDestinations.length === 1
            ? ''
            : 's'} ·
          {store.activeReleases.length} release{store.activeReleases.length === 1 ? '' : 's'} ·
          {store.workspacePublications.filter((p) => p.publicationOutcome === 'published').length}
          simulated pub · Zero live platform APIs
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <a
          class="chn-btn"
          href={scopeCtx.project ? portalHref(scopeCtx.project) : portalHref(scopeCtx.workspace)}
        >
          {scopeCtx.project ? 'Project Overview' : 'Workspace Overview'}
        </a>
        {#if scopeCtx.project}
          <a class="chn-btn" href={scopedModuleHref('/studio/review-compare', scopeCtx.project)}>
            Studio Review
          </a>
        {/if}
        {#each channelsPages as cp (cp.id)}
          <a
            class="chn-btn {activeView === cp.id ? 'chn-btn-primary' : ''}"
            href={scopedWorkspaceHref(cp.href, {
              workspaceId: scopeCtx.workspace.workspaceId,
              projectId: scopeCtx.project?.projectId,
            })}
          >
            {cp.label}
          </a>
        {/each}
      </div>
    </div>

    <div
      class="chn-panel flex flex-wrap items-center gap-2 py-2 text-[11px]"
      aria-label="Scoped Studio to Channels release pipeline"
    >
      {#if store.workspaceDestinations.length === 0}
        <button
          type="button"
          class="chn-btn chn-btn-primary"
          disabled={isReadOnly}
          onclick={() =>
            store.createLocalChannelFixture({
              platformRef: 'youtube',
              accountName: `${scopeCtx.workspace.name} Account`,
              channelName: `${scopeCtx.workspace.name} — YouTube`,
              handleLabel: `@${scopeCtx.workspace.workspaceId.slice(0, 18)}`,
              deliveryMode: 'direct',
            })}
        >
          Create Local YouTube Channel (Simulated)
        </button>
      {/if}

      {#if scopeCtx.project && eligibleDeliverable}
        <button
          type="button"
          class="chn-btn chn-btn-primary"
          disabled={isReadOnly || store.workspaceDestinations.length === 0}
          onclick={() => store.stageStudioDeliverable(eligibleDeliverable)}
        >
          Stage Studio Deliverable ({eligibleDeliverable.versionLabel})
        </button>
      {:else if scopeCtx.project}
        <span class="text-slate-400">
          No approved, Library-registered Studio deliverable ready yet for {scopeCtx.project.title}.
        </span>
      {/if}

      {#if store.selectedRelease}
        {@const rel = store.selectedRelease}
        {@const existingPub = store.workspacePublications.find(
          (p) => p.releasePackageRevisionRef === rel.revisionId,
        )}
        <button
          type="button"
          class="chn-btn"
          disabled={isReadOnly || rel.status === 'authorized' || rel.status === 'blocked'}
          onclick={() => store.authorizeReleaseInSimulation(rel.revisionId)}
        >
          Authorize Release ({rel.revisionId})
        </button>
        <button
          type="button"
          class="chn-btn"
          disabled={isReadOnly || rel.status !== 'authorized' || Boolean(existingPub)}
          onclick={() => store.simulateAuthorizedDispatch(rel.revisionId)}
        >
          Simulate Dispatch
        </button>
        <button
          type="button"
          class="chn-btn"
          disabled={isReadOnly || !existingPub || existingPub.publicationOutcome === 'published'}
          onclick={() => store.loadSyntheticPublicationReceipt(rel.revisionId)}
        >
          Load Synthetic Receipt
        </button>
      {/if}
    </div>

    {#if store.statusBanner && (activeView === 'operations' || activeView === 'competitors' || activeView === 'audience')}
      <div
        class="chn-panel flex flex-wrap items-center justify-between gap-2 py-2 text-xs text-slate-200"
        role="status"
        data-scoped-channels-status="true"
      >
        <span>{store.statusBanner.message}</span>
        <button
          type="button"
          class="chn-btn px-2 py-0.5 text-[10px]"
          onclick={() => (store.statusBanner = null)}
        >
          Dismiss
        </button>
      </div>
    {/if}
  {/if}

  {#if activeView === 'publishing' && !legacyPublishing && !scopeCtx.scoped}
    <main aria-label="Publishing workbench" class="min-w-0">
      {#key store.activeWorkspaceId}
        <PublishingView
          legacy={() => {
            legacyPublishing = true;
            store.statusBanner = null;
          }}
        />
      {/key}
    </main>
  {:else if activeView === 'operations'}
    <main aria-label="Channel reliability workbench" class="min-w-0">
      {#key store.activeWorkspaceId}<ChannelsOperationsView />{/key}
    </main>
  {:else if activeView === 'competitors'}
    <main aria-label="Competitive intelligence workbench" class="min-w-0">
      {#key store.activeWorkspaceId}<CompetitorsView />{/key}
    </main>
  {:else if activeView === 'audience'}
    <main aria-label="Community workbench" class="min-w-0">
      {#key store.activeWorkspaceId}<ChannelsAudienceView />{/key}
    </main>
  {:else}
    {#if activeView === 'publishing' && !scopeCtx.scoped}
      <button type="button" class="chn-btn" onclick={() => (legacyPublishing = false)}
        >Return to Publishing V30 · Separate V27 fixture walkthrough</button
      >
    {/if}
    {#if !store.focusMode}
      <ChannelsContextHeader {currentPage} />
    {:else}
      <div class="chn-panel flex flex-wrap items-center justify-between gap-2 py-2">
        <strong class="text-xs text-slate-200"
          >Focus Mode · VAS Channels · {currentPage.label}</strong
        >
        <button type="button" class="chn-btn" onclick={() => (store.focusMode = false)}>
          Exit Focus Mode
        </button>
      </div>
    {/if}

    {#if store.statusBanner}
      <div
        class="chn-panel flex flex-wrap items-center justify-between gap-2 py-2 text-xs {store
          .statusBanner.tone === 'block'
          ? 'border-red-500/60 bg-red-950/35 text-red-200'
          : store.statusBanner.tone === 'warn'
            ? 'border-amber-500/60 bg-amber-950/30 text-amber-200'
            : store.statusBanner.tone === 'ok'
              ? 'border-emerald-500/60 bg-emerald-950/30 text-emerald-200'
              : 'border-sky-500/50 bg-sky-950/30 text-sky-200'}"
        role="status"
        data-scoped-channels-status="true"
      >
        <span>{store.statusBanner.message}</span>
        <button
          type="button"
          class="chn-btn px-2 py-0.5 text-[10px]"
          onclick={() => (store.statusBanner = null)}
        >
          Dismiss
        </button>
      </div>
    {/if}

    <div
      class="chn-workbench-grid"
      class:inspector-closed={!store.inspectorOpen ||
        activeView === 'connected-channels' ||
        activeView === 'distribution'}
    >
      <main aria-label="{currentPage.label} workbench" class="min-w-0">
        {#if store.workspaceDestinations.length === 0 && activeView !== 'connected-channels' && activeView !== 'distribution'}
          <!-- Honest Empty Channel Registry State (CHN-EC-01) -->
          <section class="chn-panel flex flex-col items-start gap-2.5 py-6">
            <span class="chn-badge chn-badge-warn">Empty Channel Registry (CHN-EC-01)</span>
            <h2 class="text-base font-semibold text-slate-100">
              No Accounts or Channel Destinations Configured in {store.activeWorkspace.label}
            </h2>
            <p class="max-w-2xl text-xs text-slate-400">
              VAS Channels never fabricates connected accounts, audience counts, or release
              readiness metrics when a workspace has zero configured destinations. Create a
              credential-free local channel fixture in Connected Channels or switch back to AI
              Learning Demo.
            </p>
            <div class="flex flex-wrap gap-2">
              <a
                href={scopeCtx.scoped
                  ? scopedWorkspaceHref('/channels/connected-channels', {
                      workspaceId: scopeCtx.workspace.workspaceId,
                      projectId: scopeCtx.project?.projectId,
                    })
                  : '/channels/connected-channels'}
                class="chn-btn chn-btn-primary"
              >
                Create Local Channel Fixture
              </a>
              {#if !store.scopedSession}
                <button
                  type="button"
                  class="chn-btn"
                  onclick={() => store.setWorkspace('ws-ai-learning-demo')}
                >
                  Switch to AI Learning Demo (ST-024 Slice)
                </button>
              {/if}
            </div>
          </section>
        {:else if activeView === 'overview'}
          <ChannelsOverviewView />
        {:else if activeView === 'connected-channels'}
          <ConnectedChannelsView />
        {:else if activeView === 'distribution'}
          <DistributionView />
        {:else if activeView === 'publishing'}
          <PublishingV27View />
        {/if}
      </main>

      {#if store.inspectorOpen && activeView !== 'connected-channels' && activeView !== 'distribution'}
        <button
          type="button"
          class="chn-inspector-backdrop"
          aria-label="Close contextual inspector backdrop"
          onclick={() => (store.inspectorOpen = false)}
        ></button>
        <ChannelsRightInspector {activeView} />
      {/if}
    </div>

    {#if !store.focusMode}
      <ChannelsBottomDock />
    {/if}
  {/if}
</div>
