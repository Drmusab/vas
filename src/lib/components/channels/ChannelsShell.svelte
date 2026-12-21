<script lang="ts">
  import { onMount } from 'svelte';
  import '$lib/channels/workspace.css';
  import { channelsPages, type ChannelsViewId } from '$lib/channels/navigation';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import ChannelsContextHeader from './ChannelsContextHeader.svelte';
  import ChannelsRightInspector from './ChannelsRightInspector.svelte';
  import ChannelsBottomDock from './ChannelsBottomDock.svelte';
  import ChannelsOverviewView from './ChannelsOverviewView.svelte';
  import ConnectedChannelsView from './ConnectedChannelsView.svelte';
  import DistributionView from './DistributionView.svelte';
  import PublishingView from './PublishingView.svelte';
  import PublishingV27View from './PublishingV27View.svelte';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import { productionSession } from '$lib/integration/session';
  import ChannelsAudienceView from './ChannelsAudienceView.svelte';
  import CompetitorsView from './CompetitorsView.svelte';
  import ChannelsOperationsView from './ChannelsOperationsView.svelte';

  let { activeView }: { activeView: ChannelsViewId } = $props();
  const store = channelsWorkspace();
  let hydrated = $state(false);
  let legacyPublishing = $state(false);
  const session = productionSession();
  showWorkspace(session.workspaceLabel, () => store.activeWorkspace.label);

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

<div class="chn-shell" data-channels-view={activeView} data-hydrated={hydrated ? 'true' : 'false'}>
  {#if activeView === 'publishing' && !legacyPublishing}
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
    {#if activeView === 'publishing'}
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
              <a href="/channels/connected-channels" class="chn-btn chn-btn-primary">
                Create Local Channel Fixture
              </a>
              <button
                type="button"
                class="chn-btn"
                onclick={() => store.setWorkspace('ws-ai-learning-demo')}
              >
                Switch to AI Learning Demo (ST-024 Slice)
              </button>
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
