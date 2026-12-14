<script lang="ts">
  import {
    ALL_CHANNEL_OPERATIONS,
    type CapabilityMatrixDisplayStatus,
    type ChannelOperation,
    type TopologyAtlasMode,
  } from '$lib/channels/domain';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  let { mode }: { mode: 'registry' | 'topology' | 'capability' } = $props();
  const store = channelsWorkspace();

  let showTopologyTableAlt = $state(false);

  const topologyModes: { id: TopologyAtlasMode; label: string }[] = [
    { id: 'identity', label: 'Identity View' },
    { id: 'platform', label: 'Platform View' },
    { id: 'workspace', label: 'Workspace View' },
    { id: 'grant', label: 'Grant View' },
    { id: 'dependency', label: 'Dependency View' },
    { id: 'unassigned', label: 'Unassigned View' },
  ];

  function matrixCellBadge(status: CapabilityMatrixDisplayStatus): {
    cls: string;
    symbol: string;
  } {
    switch (status) {
      case 'available':
        return { cls: 'chn-badge-pass', symbol: '✓ Avail' };
      case 'restricted':
        return { cls: 'chn-badge-warn', symbol: '▲ Restr' };
      case 'not-granted':
        return { cls: 'chn-badge-block', symbol: '✕ NoGrant' };
      case 'denied':
        return { cls: 'chn-badge-block', symbol: '⊘ Denied' };
      case 'stale':
        return { cls: 'chn-badge-warn', symbol: '◷ Stale' };
      case 'unsupported':
        return { cls: '', symbol: '— Unsup' };
      default:
        return { cls: '', symbol: '? Unk' };
    }
  }

  function inspectMatrixCell(destinationId: string, operation: ChannelOperation) {
    store.selectedChannelId = destinationId;
    store.selectedOperation = operation;
  }
</script>

{#if mode === 'registry'}
  <!-- Section 8.1 & 8.3 Full 11-Column Connected Channel Registry Table -->
  <section class="chn-panel flex flex-col gap-2.5" aria-label="Full Connected Channel Registry">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="text-sm font-semibold text-slate-100">
          Canonical Connected Channel Registry ({store.v28FilteredRows.length} Destinations)
        </h2>
        <p class="text-xs text-slate-400">
          Stable internal IDs + namespaced immutable external IDs. Mutable handles never act as
          identity keys. Zero Credentials / Secrets Stored.
        </p>
      </div>
      <button
        type="button"
        class="chn-btn chn-btn-primary"
        onclick={() => store.openV28ConnectionWizard(null)}
      >
        + Register / Connect Destination
      </button>
    </div>

    <div class="chn-table-wrap">
      <table class="chn-table">
        <thead>
          <tr>
            <th>Code & Platform</th>
            <th>Destination & Handle</th>
            <th>External Identifier</th>
            <th>Connection Lifecycle</th>
            <th>Workspace Binding</th>
            <th>Preferred Delivery</th>
            <th>Identity Status</th>
            <th>Last Verified</th>
            <th>Binding Controls</th>
          </tr>
        </thead>
        <tbody>
          {#each store.v28FilteredRows as row (row.destination.id)}
            <tr
              class:selected-row={store.v28SelectedRow?.destination.id === row.destination.id}
              onclick={() => (store.selectedChannelId = row.destination.id)}
            >
              <td>
                <strong class="text-teal-300">{row.destination.v28Code}</strong>
                <div class="text-[10px] text-slate-400 uppercase">
                  {row.destination.platformRef}
                </div>
              </td>
              <td>
                <div class="font-semibold text-slate-100">{row.destination.displayName}</div>
                <div class="text-[10px] text-slate-400">
                  {row.destination.handle ?? '—'} · {row.destination.accountTypeRef ?? 'Standard'}
                </div>
              </td>
              <td class="text-[10px]">
                {#if row.destination.externalDestinationId}
                  <code class="text-sky-300"
                    >{row.destination.identifierNamespace}:{row.destination
                      .externalDestinationId}</code
                  >
                {:else}
                  <span class="text-amber-300">null (unverified manual)</span>
                {/if}
              </td>
              <td>
                <span
                  class="chn-badge {row.connection?.lifecycle === 'connected'
                    ? 'chn-badge-pass'
                    : row.connection?.lifecycle === 'expired' ||
                        row.connection?.lifecycle === 'revoked'
                      ? 'chn-badge-block'
                      : 'chn-badge-warn'}"
                >
                  {row.connection?.lifecycle ?? 'not-connected'}
                </span>
              </td>
              <td class="text-[10px]">
                {#if row.binding}
                  <div class="text-slate-200">{row.binding.sharingPolicy}</div>
                  <div class="text-slate-400">{row.binding.accessLevel} ({row.binding.status})</div>
                {:else}
                  <span class="chn-badge chn-badge-warn">unassigned</span>
                {/if}
              </td>
              <td
                ><span class="chn-badge chn-badge-conn"
                  >{row.destination.preferredDeliveryMode}</span
                ></td
              >
              <td>
                <span
                  class="chn-badge {row.destination.identityStatus === 'verified'
                    ? 'chn-badge-pass'
                    : row.destination.identityStatus === 'mismatch'
                      ? 'chn-badge-block'
                      : 'chn-badge-warn'}"
                >
                  {row.destination.identityStatus}
                </span>
              </td>
              <td class="text-[10px] text-slate-400">
                {row.destination.lastIdentityCheckAt?.slice(0, 16).replace('T', ' ') ??
                  'Not reported'}
              </td>
              <td>
                {#if row.binding}
                  <div class="flex flex-wrap gap-1">
                    <button
                      type="button"
                      class="chn-btn px-2 py-0.5 text-[10px]"
                      onclick={(e) => {
                        e.stopPropagation();
                        store.toggleV28WorkspaceBindingAccess(
                          row.destination.id,
                          row.binding!.accessLevel === 'read-only'
                            ? 'full-allowed-ops'
                            : 'read-only',
                        );
                      }}
                    >
                      {row.binding.accessLevel === 'read-only' ? 'Enable Write' : 'Set Read-Only'}
                    </button>
                    <button
                      type="button"
                      class="chn-btn px-2 py-0.5 text-[10px]"
                      onclick={(e) => {
                        e.stopPropagation();
                        store.toggleV28WorkspaceBindingAccess(
                          row.destination.id,
                          row.binding!.status === 'suspended' ? 'activate' : 'suspend',
                        );
                      }}
                    >
                      {row.binding.status === 'suspended' ? 'Activate' : 'Suspend'}
                    </button>
                  </div>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>
{/if}

{#if mode === 'topology'}
  <!-- Section 9: Read-Only Interactive Account Topology Atlas / Account Topology Map -->
  <div class="flex flex-col gap-3">
    <section class="chn-panel flex flex-col gap-2.5" aria-label="Account Topology Atlas">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">
            Account Topology Atlas · Account Topology Map ({store.v28TopologyGraph.nodes.length} Nodes
            ·
            {store.v28TopologyGraph.edges.length} Explicit Edges)
          </h2>
          <p class="text-xs text-slate-400">
            Read-only identity & grant relationship projection. Platform-specific grants only (zero
            universal cross-platform OAuth fallacy) · Zero Credentials / Secrets Stored.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            class="chn-btn text-[10px]"
            onclick={() => (showTopologyTableAlt = !showTopologyTableAlt)}
          >
            {showTopologyTableAlt ? 'Visual Atlas View' : 'Accessible Table View'}
          </button>
          <button
            type="button"
            class="chn-btn px-2 py-0.5 text-[10px]"
            onclick={() => (store.v28TopologyZoom = Math.max(80, store.v28TopologyZoom - 10))}
          >
            -
          </button>
          <span class="text-[10px] text-slate-400">{store.v28TopologyZoom}%</span>
          <button
            type="button"
            class="chn-btn px-2 py-0.5 text-[10px]"
            onclick={() => (store.v28TopologyZoom = Math.min(120, store.v28TopologyZoom + 10))}
          >
            +
          </button>
          <button
            type="button"
            class="chn-btn px-2 py-0.5 text-[10px]"
            onclick={() => {
              store.v28TopologyZoom = 100;
              store.v28TopologyMode = 'identity';
              store.v28TopologyEdgeFilter = 'all';
            }}
          >
            Reset
          </button>
        </div>
      </div>

      <!-- 9.3 6 Topology Modes + Edge Filter -->
      <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2">
        <div class="flex flex-wrap gap-1">
          {#each topologyModes as tm (tm.id)}
            <button
              type="button"
              class="chn-btn text-[10px] {store.v28TopologyMode === tm.id ? 'chn-btn-primary' : ''}"
              onclick={() => (store.v28TopologyMode = tm.id)}
            >
              {tm.label}
            </button>
          {/each}
        </div>
        <select
          aria-label="Filter topology relationship"
          class="chn-select text-[10px]"
          bind:value={store.v28TopologyEdgeFilter}
        >
          <option value="all">All Relationship Edges</option>
          <option value="identity-controls-destination">Identity → Destination</option>
          <option value="connection-exposes-destination">Connection → Destination</option>
          <option value="connection-references-grant">Grant → Connection</option>
          <option value="binding-permits-workspace-access">Destination → Workspace Binding</option>
        </select>
      </div>

      {#if showTopologyTableAlt}
        <!-- Accessible Table Alternative (Section 9.4 & 33.3) -->
        <div class="chn-table-wrap">
          <table class="chn-table">
            <thead>
              <tr>
                <th>From Entity</th>
                <th>Relationship Kind</th>
                <th>To Entity</th>
                <th>Route Detail</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {#each store.v28TopologyGraph.edges.filter((e) => store.v28TopologyEdgeFilter === 'all' || e.kind === store.v28TopologyEdgeFilter) as edge (edge.id)}
                {@const fromNode = store.v28TopologyGraph.nodes.find(
                  (n) => n.id === edge.fromNodeId,
                )}
                {@const toNode = store.v28TopologyGraph.nodes.find((n) => n.id === edge.toNodeId)}
                <tr>
                  <td class="font-medium text-slate-200">{fromNode?.label ?? edge.fromNodeId}</td>
                  <td><code class="text-teal-300">{edge.kind}</code></td>
                  <td class="font-medium text-slate-200">{toNode?.label ?? edge.toNodeId}</td>
                  <td class="text-slate-400">{edge.label}</td>
                  <td>
                    <span
                      class="chn-badge {edge.status === 'active'
                        ? 'chn-badge-pass'
                        : 'chn-badge-warn'}"
                    >
                      {edge.status}
                    </span>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}
        <!-- 5-Column Structured Topology Atlas -->
        <div
          class="grid grid-cols-1 gap-2 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 md:grid-cols-4"
          style="font-size: {Math.round((11 * store.v28TopologyZoom) / 100)}px"
        >
          <div class="flex flex-col gap-1.5">
            <span class="text-[10px] font-semibold tracking-wider text-sky-300 uppercase">
              1. Identities & Platform Grants
            </span>
            {#each store.v28TopologyGraph.nodes.filter((n) => n.columnIndex <= 1) as node (node.id)}
              <button
                type="button"
                class="chn-card-interactive py-1.5"
                class:selected={store.v28SelectedTopologyNodeId === node.id}
                onclick={() => (store.v28SelectedTopologyNodeId = node.id)}
              >
                <div class="flex items-center justify-between gap-1">
                  <strong class="truncate text-[11px] text-slate-100">{node.label}</strong>
                  <span class="chn-badge text-[9px]">{node.kind}</span>
                </div>
                <div class="truncate text-[10px] text-slate-400">{node.subtitle}</div>
              </button>
            {/each}
          </div>

          <div class="flex flex-col gap-1.5">
            <span class="text-[10px] font-semibold tracking-wider text-violet-300 uppercase">
              2. Connection Routes
            </span>
            {#each store.v28TopologyGraph.nodes.filter((n) => n.columnIndex === 2) as node (node.id)}
              <button
                type="button"
                class="chn-card-interactive py-1.5"
                class:selected={store.v28SelectedTopologyNodeId === node.id}
                onclick={() => (store.v28SelectedTopologyNodeId = node.id)}
              >
                <div class="flex items-center justify-between gap-1">
                  <strong class="truncate text-[11px] text-slate-100">{node.label}</strong>
                  <span
                    class="chn-badge text-[9px] {node.statusBadge === 'connected'
                      ? 'chn-badge-pass'
                      : 'chn-badge-warn'}"
                  >
                    {node.statusBadge}
                  </span>
                </div>
                <div class="truncate text-[10px] text-slate-400">{node.subtitle}</div>
              </button>
            {/each}
          </div>

          <div class="flex flex-col gap-1.5">
            <span class="text-[10px] font-semibold tracking-wider text-teal-300 uppercase">
              3. Canonical Destinations
            </span>
            {#each store.v28TopologyGraph.nodes.filter((n) => n.columnIndex === 3) as node (node.id)}
              <button
                type="button"
                class="chn-card-interactive py-1.5"
                class:selected={store.v28SelectedTopologyNodeId === node.id}
                onclick={() => {
                  store.v28SelectedTopologyNodeId = node.id;
                  const destId = node.id.replace('node-dest-', '');
                  store.selectedChannelId = destId;
                }}
              >
                <div class="flex items-center justify-between gap-1">
                  <strong class="truncate text-[11px] text-slate-100">{node.label}</strong>
                  <span
                    class="chn-badge text-[9px] {node.statusBadge === 'verified'
                      ? 'chn-badge-pass'
                      : 'chn-badge-warn'}"
                  >
                    {node.statusBadge}
                  </span>
                </div>
                <div class="truncate text-[10px] text-slate-400">{node.subtitle}</div>
                {#if node.restrictedForeignSummary}
                  <div class="mt-0.5 text-[9px] text-amber-300">
                    {node.restrictedForeignSummary}
                  </div>
                {/if}
              </button>
            {/each}
          </div>

          <div class="flex flex-col gap-1.5">
            <span class="text-[10px] font-semibold tracking-wider text-emerald-300 uppercase">
              4. Active Workspace Bindings
            </span>
            {#each store.v28TopologyGraph.nodes.filter((n) => n.columnIndex === 4) as node (node.id)}
              <button
                type="button"
                class="chn-card-interactive py-1.5"
                class:selected={store.v28SelectedTopologyNodeId === node.id}
                onclick={() => (store.v28SelectedTopologyNodeId = node.id)}
              >
                <div class="flex items-center justify-between gap-1">
                  <strong class="truncate text-[11px] text-slate-100">{node.label}</strong>
                  <span class="chn-badge chn-badge-pass text-[9px]">{node.statusBadge}</span>
                </div>
                <div class="truncate text-[10px] text-slate-400">{node.subtitle}</div>
              </button>
            {/each}
          </div>
        </div>
      {/if}
    </section>
  </div>
{/if}

{#if mode === 'topology' || mode === 'capability'}
  <!-- Section 11: Destination-Specific Effective Capability Matrix & Cell Inspector -->
  <section class="chn-panel flex flex-col gap-2.5" aria-label="Effective Capability Matrix">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="text-sm font-semibold text-slate-100">
          Destination-Specific Effective Capability Matrix (8 Operations + Separate Local Prep)
        </h2>
        <p class="text-xs text-slate-400">
          Specific destination rows (never assuming 1 row per platform). Click any cell to inspect
          its 10-layer permission &amp; evidence breakdown. Manual Package Prep is modeled
          separately from external API publishing permissions.
        </p>
      </div>
      <span class="chn-badge chn-badge-conn"> Calendar Planning ≠ Native External Scheduling </span>
    </div>

    <div class="chn-table-wrap">
      <table class="chn-table">
        <thead>
          <tr>
            <th>Destination</th>
            {#each ALL_CHANNEL_OPERATIONS as op (op)}
              <th class="font-mono normal-case">{op}</th>
            {/each}
            <th>Manual Pkg (Local)</th>
          </tr>
        </thead>
        <tbody>
          {#each store.v28FilteredRows as row (row.destination.id)}
            <tr class:selected-row={store.v28SelectedRow?.destination.id === row.destination.id}>
              <td class="whitespace-nowrap">
                <strong class="text-slate-100">{row.destination.v28Code}</strong>
                <span class="ml-1 text-slate-300">{row.destination.displayName}</span>
              </td>
              {#each ALL_CHANNEL_OPERATIONS as op (op)}
                {@const perm = row.permissionsByOp.get(op)!}
                {@const badge = matrixCellBadge(perm.displayStatus)}
                <td>
                  <button
                    type="button"
                    aria-label="Inspect {row.destination.v28Code} {op}: {perm.displayStatus}"
                    class="chn-badge cursor-pointer {badge.cls} {store.v28SelectedRow?.destination
                      .id === row.destination.id && store.selectedOperation === op
                      ? 'ring-1 ring-teal-300'
                      : ''}"
                    onclick={() => inspectMatrixCell(row.destination.id, op)}
                  >
                    {badge.symbol}
                  </button>
                </td>
              {/each}
              <td>
                <span class="chn-badge chn-badge-conn">
                  {row.deliveryEligibilities[2].outcome === 'blocked'
                    ? '⊘ Blocked'
                    : '◎ Local Prep'}
                </span>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <!-- 11.4 Selected Capability Cell Inspector & 11.5 Native vs Local Scheduling -->
    {#if store.v28SelectedRow && store.v28SelectedOpPermission}
      <div class="chn-card grid grid-cols-1 gap-2 text-xs md:grid-cols-3">
        <div>
          <strong class="text-teal-300">
            Cell Inspector: {store.v28SelectedRow.destination.v28Code} · {store.selectedOperation}
          </strong>
          <div class="mt-1 text-[11px] text-slate-300">
            Route: <code>{store.v28SelectedOpPermission.connectionRef ?? 'manual-none'}</code> ·
            Adapter: <code>{store.v28SelectedRow.connection?.adapterRevisionRef ?? 'none'}</code>
          </div>
          <div class="mt-0.5 text-[11px] text-slate-400">
            Tech: <strong>{store.v28SelectedOpPermission.technicalAvailability}</strong> · Grant:
            <strong>{store.v28SelectedOpPermission.grantStatus}</strong> · Freshness:
            <strong>{store.v28SelectedOpPermission.evidenceFreshness}</strong>
          </div>
        </div>
        <div>
          <strong class="text-slate-200">Workspace &amp; Action Separation</strong>
          <div class="mt-1 text-[11px] text-slate-300">
            Destination Eligibility:
            <span class="chn-badge chn-badge-dist"
              >{store.v28SelectedOpPermission.destinationEligibility}</span
            >
          </div>
          <div class="mt-1 text-[11px] text-slate-300">
            Specific Action Auth:
            <span class="chn-badge chn-badge-ai"
              >{store.v28SelectedOpPermission.actionAuthorization}</span
            >
          </div>
        </div>
        <div>
          <strong class="text-slate-200">Native vs. Local Scheduling &amp; Remediation</strong>
          <p class="mt-1 text-[11px] text-slate-400">
            {store.v28SelectedRow.pubSnap?.supportsNativeExternalScheduling
              ? 'Platform supports native external publishAt in fixture; VAS Calendar still owns canonical scheduling.'
              : 'Native external platform scheduling unsupported; local VAS Calendar planning & authorized dispatch remain available.'}
          </p>
        </div>
      </div>
    {/if}
  </section>
{/if}
