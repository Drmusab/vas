<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { ConnectedChannelsWorkbenchMode } from '$lib/channels/domain';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';
  import ConnectedChannelsLeftRegistry from './connected-channels/ConnectedChannelsLeftRegistry.svelte';
  import ConnectedChannelsTopologyAndMatrix from './connected-channels/ConnectedChannelsTopologyAndMatrix.svelte';
  import ConnectedChannelsPermissionAndHealth from './connected-channels/ConnectedChannelsPermissionAndHealth.svelte';
  import ConnectedChannelsDriftImpactAndWizard from './connected-channels/ConnectedChannelsDriftImpactAndWizard.svelte';
  import ConnectedChannelsRightInspector from './connected-channels/ConnectedChannelsRightInspector.svelte';

  const store = channelsWorkspace();

  const workbenchModes: {
    id: ConnectedChannelsWorkbenchMode;
    label: string;
    badge?: () => number;
  }[] = [
    { id: 'topology', label: 'Topology Atlas' },
    { id: 'registry', label: 'Registry Table', badge: () => store.v28FilteredRows.length },
    { id: 'capability', label: 'Capability Matrix' },
    { id: 'permission', label: '10-Layer Permission' },
    { id: 'health', label: 'Health & Test Lab' },
    { id: 'drift', label: 'Drift & Diff', badge: () => store.v28CapabilityDrifts.length },
    { id: 'impact', label: 'Impact & Recovery' },
    { id: 'wizard', label: 'Connection Wizard' },
  ];
</script>

<div class="flex flex-col gap-3" data-v28-mode={store.v28Mode}>
  <!-- Section 7.2: In-Place Contextual Workbench Mode Bar (Zero duplicate global 7-view Channels top nav!) -->
  <div
    class="chn-panel flex flex-wrap items-center justify-between gap-2 py-2"
    role="toolbar"
    aria-label="Connected Channels V28 in-place workbench modes"
  >
    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="chn-btn chc-left-rail-drawer-btn"
        aria-expanded={store.v28LeftDrawerOpen}
        onclick={() => (store.v28LeftDrawerOpen = !store.v28LeftDrawerOpen)}
      >
        <Icon name="menu" size={12} />
        <span>Destinations ({store.v28FilteredRows.length})</span>
      </button>

      {#each workbenchModes as wm (wm.id)}
        <button
          type="button"
          class="chn-btn {store.v28Mode === wm.id ? 'chn-btn-primary' : ''}"
          aria-pressed={store.v28Mode === wm.id}
          onclick={() => {
            if (wm.id === 'wizard' && store.v28Mode !== 'wizard') {
              store.openV28ConnectionWizard(null);
            } else {
              store.v28Mode = wm.id;
            }
          }}
        >
          <span>{wm.label}</span>
          {#if wm.badge}
            <span class="rounded bg-slate-900/70 px-1.5 py-0.2 text-[10px] text-teal-300">
              {wm.badge()}
            </span>
          {/if}
        </button>
      {/each}
    </div>

    <div class="flex flex-wrap items-center gap-1.5">
      <span class="chn-badge chn-badge-warn">
        11 Covered Targets · Simulated Frontend Connectivity · Zero Secrets
      </span>
      {#if !store.inspectorOpen}
        <button type="button" class="chn-btn" onclick={() => (store.inspectorOpen = true)}>
          Open Connection Inspector
        </button>
      {/if}
    </div>
  </div>

  <!-- Honest Empty Workspace Registry Banner (when active workspace has 0 bound destinations) -->
  {#if store.v28DestinationRows.length === 0 && store.v28Mode !== 'wizard'}
    <section
      class="chn-panel flex flex-wrap items-center justify-between gap-2 border-amber-500/40"
    >
      <div>
        <span class="chn-badge chn-badge-warn">Empty Workspace Destination Registry</span>
        <p class="mt-1 text-xs text-slate-300">
          No channel destinations are bound to <strong>{store.activeWorkspace.label}</strong>.
          Enable &ldquo;Include unassigned&rdquo; in the left registry, register a destination via
          the 10-Step Connection Wizard, or switch back to AI Learning Demo.
        </p>
      </div>
      <div class="flex flex-wrap gap-1.5">
        <button
          type="button"
          class="chn-btn chn-btn-primary"
          onclick={() => store.openV28ConnectionWizard(null)}
        >
          Launch Connection Wizard
        </button>
        <button type="button" class="chn-btn" onclick={() => (store.v28ShowUnassigned = true)}>
          Show Unassigned Destinations
        </button>
      </div>
    </section>
  {/if}

  <!-- Section 7.3: Structured Three-Region Desktop Workbench -->
  <div class="chc-v28-grid" class:inspector-closed={!store.inspectorOpen}>
    {#if store.v28LeftDrawerOpen}
      <button
        type="button"
        class="chn-inspector-backdrop"
        style="display: block"
        aria-label="Close destination registry drawer"
        onclick={() => (store.v28LeftDrawerOpen = false)}
      ></button>
    {/if}

    <ConnectedChannelsLeftRegistry />

    <div class="flex min-w-0 flex-col gap-3" aria-label="Connected Channels V28 central workspace">
      {#if store.v28Mode === 'registry' || store.v28Mode === 'topology' || store.v28Mode === 'capability'}
        <ConnectedChannelsTopologyAndMatrix mode={store.v28Mode} />
      {:else if store.v28Mode === 'permission' || store.v28Mode === 'health'}
        <ConnectedChannelsPermissionAndHealth mode={store.v28Mode} />
      {:else}
        <ConnectedChannelsDriftImpactAndWizard mode={store.v28Mode} />
      {/if}
    </div>

    {#if store.inspectorOpen}
      <button
        type="button"
        class="chn-inspector-backdrop"
        aria-label="Close contextual connection inspector backdrop"
        onclick={() => (store.inspectorOpen = false)}
      ></button>
      <ConnectedChannelsRightInspector />
    {/if}
  </div>
</div>
