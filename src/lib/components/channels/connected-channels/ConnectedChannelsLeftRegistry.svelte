<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  const store = channelsWorkspace();

  function lifecycleBadge(lifecycle: string): string {
    if (lifecycle === 'connected') return 'chn-badge-operational';
    if (lifecycle === 'revalidation-required') return 'chn-badge-warn';
    if (lifecycle === 'expired' || lifecycle === 'revoked') return 'chn-badge-block';
    return 'chn-badge-conn';
  }
</script>

<aside
  class="chn-panel chc-v28-left-rail flex flex-col gap-2.5"
  class:drawer-open={store.v28LeftDrawerOpen}
  aria-label="Connected Channel Registry Explorer"
>
  <div class="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
    <div>
      <span class="text-[10px] font-semibold tracking-wider text-teal-300 uppercase">
        Destination Inventory
      </span>
      <h2 class="text-xs font-semibold text-slate-100">
        Connected Channel Registry ({store.v28FilteredRows.length}/{store.v28RegistryCounts
          .registered})
      </h2>
    </div>
    <button
      type="button"
      class="chn-btn chn-btn-primary text-[10px]"
      onclick={() => {
        store.v28LeftDrawerOpen = false;
        store.openV28ConnectionWizard(null);
      }}
    >
      <Icon name="plus" size={12} />
      <span>{store.v28SavedIncompleteWizardDraft ? 'Resume Wizard' : 'Connect'}</span>
    </button>
  </div>

  <!-- 8.4 Derived Registry Counts (Zero arbitrary health percentages!) -->
  <div class="grid grid-cols-3 gap-1 text-center text-[10px]">
    <div class="chn-card px-1.5 py-1">
      <div class="text-slate-400">Sim. Conn</div>
      <strong class="text-xs text-emerald-300">{store.v28RegistryCounts.simulatedConnected}</strong>
    </div>
    <div class="chn-card px-1.5 py-1">
      <div class="text-slate-400">Manual</div>
      <strong class="text-xs text-sky-300">{store.v28RegistryCounts.manualOnly}</strong>
    </div>
    <div class="chn-card px-1.5 py-1">
      <div class="text-slate-400">Revalidate</div>
      <strong class="text-xs text-amber-300">{store.v28RegistryCounts.revalidationRequired}</strong>
    </div>
  </div>

  <!-- 8.2 Multi-Dimension Registry Filters -->
  <div class="grid grid-cols-2 gap-1.5 text-[11px]">
    <select
      aria-label="Filter registry platform"
      class="chn-select"
      bind:value={store.platformFilter}
    >
      <option value="all">All 11 Platforms</option>
      {#each store.dataset.platforms as plat (plat.id)}
        <option value={plat.id}>{plat.displayName}</option>
      {/each}
    </select>

    <select
      aria-label="Filter connection lifecycle"
      class="chn-select"
      bind:value={store.v28LifecycleFilter}
    >
      <option value="all">All Lifecycles</option>
      <option value="connected">Connected (Sim)</option>
      <option value="not-connected">Not Connected / Manual</option>
      <option value="revalidation-required">Revalidation Req.</option>
      <option value="expired">Expired</option>
      <option value="revoked">Revoked</option>
    </select>

    <select
      aria-label="Filter identity verification"
      class="chn-select"
      bind:value={store.v28IdentityFilter}
    >
      <option value="all">All Identity States</option>
      <option value="verified">Verified in Fixture</option>
      <option value="unverified">Unverified Manual</option>
      <option value="mismatch">Identity Mismatch</option>
    </select>

    <select
      aria-label="Filter evidence freshness"
      class="chn-select"
      bind:value={store.v28FreshnessFilter}
    >
      <option value="all">All Freshness</option>
      <option value="current">Current</option>
      <option value="stale">Stale (&gt;14d)</option>
      <option value="expired">Expired</option>
    </select>
  </div>

  <div class="flex items-center justify-between text-[11px] text-slate-400">
    <label class="flex cursor-pointer items-center gap-1.5">
      <input type="checkbox" bind:checked={store.v28ShowUnassigned} />
      <span>Include unassigned</span>
    </label>
    <button
      type="button"
      class="text-[10px] text-teal-300 underline"
      onclick={() => (store.v28Mode = 'registry')}
    >
      Full Table
    </button>
  </div>

  <!-- Destination List -->
  <div class="flex max-h-[580px] flex-col gap-1.5 overflow-y-auto pr-0.5">
    {#each store.v28FilteredRows as row (row.destination.id)}
      <button
        type="button"
        class="chn-card-interactive flex flex-col gap-1 py-2"
        class:selected={store.v28SelectedRow?.destination.id === row.destination.id}
        onclick={() => {
          store.selectedChannelId = row.destination.id;
          store.v28SelectedConnectionRouteId = '';
          store.v28LeftDrawerOpen = false;
        }}
      >
        <div class="flex items-center justify-between gap-1">
          <span class="truncate text-xs font-semibold text-slate-100">
            {row.destination.v28Code} · {row.destination.displayName}
          </span>
          <span class="chn-badge {lifecycleBadge(row.connection?.lifecycle ?? 'not-connected')}">
            {row.connection?.lifecycle ?? 'not-connected'}
          </span>
        </div>
        <div class="flex items-center justify-between gap-1 text-[10px] text-slate-400">
          <span class="truncate">{row.destination.handle ?? 'no-handle'}</span>
          <code class="text-sky-300">{row.destination.preferredDeliveryMode}</code>
        </div>
        <div class="flex flex-wrap items-center gap-1 text-[10px]">
          <span
            class="chn-badge {row.destination.identityStatus === 'verified'
              ? 'chn-badge-pass'
              : row.destination.identityStatus === 'mismatch'
                ? 'chn-badge-block'
                : 'chn-badge-warn'}"
          >
            ID: {row.destination.identityStatus}
          </span>
          <span class="chn-badge">
            {row.binding
              ? `${row.binding.sharingPolicy} · ${row.binding.accessLevel}`
              : 'unassigned'}
          </span>
          {#if row.links.length > 1}
            <span class="chn-badge chn-badge-dist">{row.links.length} routes</span>
          {/if}
        </div>
      </button>
    {:else}
      <div class="chn-card text-xs text-slate-400">
        No destinations match the active filters in {store.activeWorkspace.label}.
      </div>
    {/each}
  </div>
</aside>
