<script lang="ts">
  import { browser } from '$app/environment';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { PanelRight } from 'lucide-svelte';
  import '$lib/analyze/workspace.css';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import { productionSession } from '$lib/integration/session';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import {
    resolveScopedWorkspaceContext,
    scopedWorkspaceHref,
  } from '$lib/integration/project-scope';
  import { portalHref } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { analyzePages, type AnalyzeViewId } from '$lib/analyze/navigation';
  import { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';
  import ActionHandoffModal from './ActionHandoffModal.svelte';
  import AnalyzeContextHeader from './AnalyzeContextHeader.svelte';
  import AnalyzeRightInspector from './AnalyzeRightInspector.svelte';
  import AudienceView from './AudienceView.svelte';
  import ContentRetentionView from './ContentRetentionView.svelte';
  import ExperimentsView from './ExperimentsView.svelte';
  import LearningView from './LearningView.svelte';
  import OpportunitiesView from './OpportunitiesView.svelte';
  import OverviewView from './OverviewView.svelte';

  let { activeView }: { activeView: AnalyzeViewId } = $props();

  const session = productionSession();
  const registry = workspaceRegistry(session);
  const channels = channelsWorkspace(session);
  const store = session.owner(AnalyzeWorkspaceStore);
  let hydrated = $state(false);

  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedWorkspaceContext(registry.data, urlSearch));
  let isReadOnly = $derived(Boolean(scopeCtx.scoped && scopeCtx.project && !scopeCtx.editable));

  let activeViewLabel = $derived(
    analyzePages.find((p) => p.id === activeView)?.label ?? 'Overview',
  );

  let scopedReleaseRefs = $derived(
    scopeCtx.scoped
      ? channels.listScopedReleaseEvidence(
          scopeCtx.workspace.workspaceId,
          scopeCtx.project?.projectId,
        )
      : [],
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
      store.syncScopedReleaseEvidence(scopedReleaseRefs);
    } else if (hydrated) {
      store.leaveScopedWorkspace();
    }
  });

  onMount(() => {
    hydrated = true;
    const syncViewport = () => {
      if (window.innerWidth <= 1024) {
        store.dockCollapsed = true;
      }
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  });

  showWorkspace(session.workspaceLabel, () =>
    scopeCtx.scoped ? scopeCtx.workspace.name : store.activeWorkspace.name,
  );

  $effect(() => {
    const viewSpecificTabs = [
      'retention-evidence',
      'audience-evidence',
      'opportunity-decision',
      'experiment-methodology',
      'learning-knowledge',
    ] as const;
    const isDefaultOrOtherViewTab =
      store.inspectorTab === 'ai-council' ||
      viewSpecificTabs.includes(store.inspectorTab as (typeof viewSpecificTabs)[number]);

    if (activeView === 'content-retention' && isDefaultOrOtherViewTab) {
      store.inspectorTab = 'retention-evidence';
    } else if (activeView === 'audience' && isDefaultOrOtherViewTab) {
      store.inspectorTab = 'audience-evidence';
    } else if (activeView === 'opportunities' && isDefaultOrOtherViewTab) {
      store.inspectorTab = 'opportunity-decision';
    } else if (activeView === 'experiments' && isDefaultOrOtherViewTab) {
      store.inspectorTab = 'experiment-methodology';
    } else if (activeView === 'learning' && isDefaultOrOtherViewTab) {
      store.inspectorTab = 'learning-knowledge';
    } else if (
      activeView !== 'content-retention' &&
      activeView !== 'audience' &&
      activeView !== 'opportunities' &&
      activeView !== 'experiments' &&
      activeView !== 'learning' &&
      viewSpecificTabs.includes(store.inspectorTab as (typeof viewSpecificTabs)[number])
    ) {
      store.inspectorTab = 'ai-council';
    }
  });
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.key === 'Escape' && store.rightDrawerOpen) {
      store.rightDrawerOpen = false;
    }
  }}
/>

<div
  class="an-workspace"
  data-hydrated={hydrated}
  data-scoped={scopeCtx.scoped}
  data-readonly={isReadOnly}
>
  {#if scopeCtx.scoped}
    {@const summary = store.scopedReleaseSummary}
    {@const wsHypotheses = store.data.v18Experiments.hypotheses.filter(
      (h) => h.workspaceId === scopeCtx.workspace.workspaceId,
    )}
    {@const wsLearningCands = store.data.v19Learning.candidates.filter(
      (c) => c.workspaceId === scopeCtx.workspace.workspaceId,
    )}
    <div
      class="an-notice info flex flex-wrap items-center justify-between gap-2 text-[11px]"
      role="status"
      data-scoped-banner="analyze"
    >
      <div class="flex flex-wrap items-center gap-2">
        <strong class="text-teal-200">
          {scopeCtx.project
            ? `SESSION PROJECT · ${scopeCtx.project.title}`
            : `SESSION WORKSPACE · ${scopeCtx.workspace.name}`}
        </strong>
        <span class="text-slate-300">
          ({scopeCtx.workspace.name}{scopeCtx.project ? ` · ${scopeCtx.project.status}` : ''}) ·
          {summary.linkedReleaseCount} canonical release{summary.linkedReleaseCount === 1
            ? ''
            : 's'}
          ({summary.publishedReleaseCount} simulated pub) · 0 fabricated metrics ·
          {wsHypotheses.length} hypothes{wsHypotheses.length === 1 ? 'is' : 'es'} ·
          {wsLearningCands.length} candidate learning{wsLearningCands.length === 1 ? '' : 's'}
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <a
          class="an-btn"
          href={scopeCtx.project ? portalHref(scopeCtx.project) : portalHref(scopeCtx.workspace)}
        >
          {scopeCtx.project ? 'Project Overview' : 'Workspace Overview'}
        </a>
        <a
          class="an-btn"
          href={scopedWorkspaceHref('/channels/publishing', {
            workspaceId: scopeCtx.workspace.workspaceId,
            projectId: scopeCtx.project?.projectId,
          })}
        >
          Channels
        </a>
        <a
          class="an-btn"
          href={scopedWorkspaceHref('/strategy/doctrine-positioning', {
            workspaceId: scopeCtx.workspace.workspaceId,
            projectId: scopeCtx.project?.projectId,
          })}
        >
          Strategy
        </a>
        {#each analyzePages as ap (ap.id)}
          <a
            class="an-btn {activeView === ap.id ? 'primary' : ''}"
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
      class="an-notice info flex flex-wrap items-center justify-between gap-2 text-[11px]"
      aria-label="Scoped release evidence inquiry"
    >
      {#if summary.releaseRefs.length > 0}
        {@const primaryRel = summary.releaseRefs[0]}
        <span class="text-slate-200">
          Canonical Channels ref:
          <strong class="font-mono text-teal-200">{primaryRel.releaseRevisionId}</strong>
          ({primaryRel.targetChannelRef} · {primaryRel.publicationOutcome} ·
          {primaryRel.assetRevisionRefs[0] ?? primaryRel.sourceRevisionRef}) — No external platform
          telemetry imported; performance metrics are never fabricated.
        </span>
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            class="an-btn primary"
            disabled={isReadOnly}
            onclick={() =>
              store.draftScopedReleaseHypothesis({
                releaseRevisionId: primaryRel.releaseRevisionId,
              })}
          >
            Draft Hypothesis for Release
          </button>
          <button
            type="button"
            class="an-btn"
            disabled={isReadOnly}
            onclick={() =>
              store.logScopedReleaseLearningCandidate({
                releaseRevisionId: primaryRel.releaseRevisionId,
              })}
          >
            Log Candidate Learning
          </button>
        </div>
      {:else}
        <span class="text-slate-300">
          No canonical Channels release packages exist yet for this scope. Stage &amp; simulate a
          release in Channels to link evidence here — zero fabricated views, retention curves, or
          demo telemetry are invented.
        </span>
      {/if}
    </div>
  {/if}

  <AnalyzeContextHeader {store} {activeViewLabel} />

  {#if store.notice}
    <div class="an-notice {store.notice.tone}" role="status" aria-live="polite">
      <span>{store.notice.text}</span>
      <button
        type="button"
        class="an-btn"
        aria-label="Dismiss Analyze notice"
        onclick={() => (store.notice = null)}
      >
        ✕
      </button>
    </div>
  {/if}

  <div class="an-mobile-drawer-bar" aria-label="Compact Analyze inspector controls">
    <button
      type="button"
      class="an-btn"
      aria-expanded={store.rightDrawerOpen}
      onclick={() => (store.rightDrawerOpen = !store.rightDrawerOpen)}
    >
      <PanelRight size={13} />
      <span>Passports, Council &amp; Quality Inspector</span>
    </button>
  </div>

  <div
    class="an-main-grid {(activeView === 'content-retention' && store.focusWorkbenchMode) ||
    (activeView === 'audience' && store.audienceFocusSurface !== 'none') ||
    (activeView === 'opportunities' && store.frontierFocusMode) ||
    (activeView === 'experiments' && store.experimentFocusMode) ||
    (activeView === 'learning' && store.learningFocusMode)
      ? 'focus-workbench'
      : ''}"
  >
    <div class="an-stage">
      {#if activeView === 'overview'}
        <OverviewView {store} />
      {:else if activeView === 'content-retention'}
        <ContentRetentionView {store} />
      {:else if activeView === 'audience'}
        <AudienceView {store} />
      {:else if activeView === 'opportunities'}
        <OpportunitiesView {store} />
      {:else if activeView === 'experiments'}
        <ExperimentsView {store} />
      {:else}
        <LearningView {store} />
      {/if}
    </div>

    <aside
      class="an-right-rail {store.rightDrawerOpen ? 'drawer-open' : ''}"
      aria-label="Analyze contextual inspector drawer"
    >
      <AnalyzeRightInspector {store} {activeView} />
    </aside>
  </div>

  <ActionHandoffModal {store} />
</div>
