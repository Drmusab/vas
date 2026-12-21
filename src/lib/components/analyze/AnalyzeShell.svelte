<script lang="ts">
  import { onMount } from 'svelte';
  import { PanelRight } from 'lucide-svelte';
  import '$lib/analyze/workspace.css';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import { productionSession } from '$lib/integration/session';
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
  const store = session.owner(AnalyzeWorkspaceStore);
  let hydrated = $state(false);

  let activeViewLabel = $derived(
    analyzePages.find((p) => p.id === activeView)?.label ?? 'Overview',
  );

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

  showWorkspace(session.workspaceLabel, () => store.activeWorkspace.name);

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

<div class="an-workspace" data-hydrated={hydrated}>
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
