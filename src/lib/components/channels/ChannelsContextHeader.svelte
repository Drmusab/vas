<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { ChannelsNavPage } from '$lib/channels/navigation';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  let { currentPage }: { currentPage: ChannelsNavPage } = $props();
  const store = channelsWorkspace();
</script>

<header class="chn-panel flex flex-col gap-3">
  <div class="flex flex-wrap items-start justify-between gap-3">
    <div class="min-w-0">
      <div class="flex flex-wrap items-center gap-2">
        <span class="chn-badge chn-badge-dist">
          <Icon name="radio" size={12} />
          <span>Channels V27</span>
        </span>
        <h1 class="text-base font-semibold text-slate-100">
          VAS Channels · {currentPage.label}
        </h1>
        <span class="chn-badge chn-badge-warn">
          Frontend Simulation Only · Zero Live OAuth / Platform APIs
        </span>
        <span class="chn-badge">
          Clock: {store.dataset.evaluationClockIso.slice(0, 16).replace('T', ' ')} UTC
        </span>
      </div>
      <p class="mt-1 text-xs text-slate-400">{currentPage.description}</p>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <button
        type="button"
        class="chn-btn"
        disabled={store.undoStack.length === 0}
        onclick={() => store.undoDraft()}
        title="Undo uncommitted draft edit (frozen releases & receipts untouched)"
      >
        Undo ({store.undoStack.length})
      </button>
      <button
        type="button"
        class="chn-btn"
        disabled={store.redoStack.length === 0}
        onclick={() => store.redoDraft()}
      >
        Redo ({store.redoStack.length})
      </button>
      {#if !store.scopedSession}
        <button type="button" class="chn-btn" onclick={() => store.resetDataset()}>
          Reset Baseline
        </button>
      {/if}
      <button type="button" class="chn-btn" onclick={() => (store.focusMode = !store.focusMode)}>
        <Icon name="maximize" size={13} />
        <span>Focus</span>
      </button>
      <button
        type="button"
        class="chn-btn"
        onclick={() => (store.inspectorOpen = !store.inspectorOpen)}
      >
        <Icon name="panel" size={13} />
        <span>{store.inspectorOpen ? 'Hide Inspector' : 'Show Inspector'}</span>
      </button>
    </div>
  </div>

  <!-- Shared Context Controls (Workspace, Story Scope, Destination, Release, Search, Scenario Preset) -->
  <div class="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-2.5 text-xs">
    {#if !store.scopedSession}
      <label class="flex items-center gap-1.5 text-slate-400">
        <span>Workspace:</span>
        <select
          aria-label="Channels workspace"
          class="chn-select"
          value={store.activeWorkspaceId}
          onchange={(e) => store.setWorkspace((e.currentTarget as HTMLSelectElement).value)}
        >
          {#each store.dataset.workspaces as ws (ws.id)}
            <option value={ws.id}>{ws.label}</option>
          {/each}
        </select>
      </label>
    {/if}

    {#if store.selectedStory}
      <span class="chn-badge chn-badge-dist">
        Story: {store.selectedStory.id} · {store.selectedStory.title} (Pinned {store.selectedStory
          .revisionId}{store.selectedStory.latestAvailableRevisionId !==
        store.selectedStory.revisionId
          ? ` · Upstream ${store.selectedStory.latestAvailableRevisionId} available`
          : ''})
      </span>
    {/if}

    {#if store.workspaceDestinations.length > 0}
      <label class="flex items-center gap-1.5 text-slate-400">
        <span>Destination:</span>
        <select
          aria-label="Selected destination channel"
          class="chn-select max-w-[220px]"
          value={store.selectedDestination?.id ?? ''}
          onchange={(e) => (store.selectedChannelId = (e.currentTarget as HTMLSelectElement).value)}
        >
          {#each store.workspaceDestinations as dest (dest.id)}
            <option value={dest.id}>{dest.displayName}</option>
          {/each}
        </select>
      </label>
    {/if}

    {#if store.activeReleases.length > 0}
      <label class="flex items-center gap-1.5 text-slate-400">
        <span>Release:</span>
        <select
          aria-label="Selected release package"
          class="chn-select max-w-[235px]"
          value={store.selectedRelease?.revisionId ?? ''}
          onchange={(e) => store.selectRelease((e.currentTarget as HTMLSelectElement).value)}
        >
          {#each store.activeReleases as rel (rel.revisionId)}
            <option value={rel.revisionId}>{rel.revisionId} · {rel.title}</option>
          {/each}
        </select>
      </label>
    {/if}

    <input
      type="search"
      aria-label="Search channels and releases"
      class="chn-input min-w-[165px] flex-1"
      placeholder="Filter channels, releases, IDs..."
      bind:value={store.searchQuery}
    />

    {#if !store.scopedSession}
      <label class="flex items-center gap-1.5 text-slate-400">
        <span>Scenario:</span>
        <select
          aria-label="Channels scenario preset"
          class="chn-select max-w-[240px]"
          value={store.selectedPresetId}
          onchange={(e) => store.applyScenarioPreset((e.currentTarget as HTMLSelectElement).value)}
        >
          {#each store.dataset.scenarioPresets as preset (preset.id)}
            <option value={preset.id}>{preset.code} · {preset.label}</option>
          {/each}
        </select>
      </label>
    {/if}
  </div>
</header>
