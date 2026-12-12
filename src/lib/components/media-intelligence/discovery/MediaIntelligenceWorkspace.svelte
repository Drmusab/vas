<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import { productionSession } from '$lib/integration/session';
  import { formatTimeRange } from '$lib/media-intelligence/temporal';
  import { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';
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
  const store = session.owner(MediaIntelligenceStore);
  showWorkspace(session.workspaceLabel, () => store.workspaceInfo.name);

  let hydrated = $state(false);
  let searchInput = $state<HTMLInputElement | undefined>(undefined);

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

<div class="mi-workspace" data-hydrated={hydrated} data-mi-mode={mode}>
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
