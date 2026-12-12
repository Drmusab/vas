<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace, formatMicrosUsd } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();
</script>

<section class="ais-panel" aria-label="Intelligence Budget Governor">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div class="flex items-center gap-2">
      <span class="text-[#2dd4bf]"><Icon name="shield" size={16} /></span>
      <div>
        <h2 class="text-xs font-semibold uppercase tracking-wider text-slate-200">
          Intelligence Budget Governor
        </h2>
        <p class="text-[11px] text-slate-400">
          Deterministic integer-microdollar accounting · Available = Limit − Confirmed Spend −
          Active Reservations (unknown cost ≠ $0.00)
        </p>
      </div>
    </div>

    {#if store.activeBudgetSummary && store.scopeMode === 'workspace-operational'}
      {@const b = store.activeBudgetSummary}
      <div class="flex flex-wrap items-center gap-2 text-xs">
        <span class="ais-panel-elevated py-1">
          <span class="text-slate-400">Limit:</span>
          <strong class="ml-1 text-slate-100">{formatMicrosUsd(b.configuredLimitMicrosUsd)}</strong>
        </span>
        <span class="ais-panel-elevated py-1">
          <span class="text-slate-400">Confirmed Spend:</span>
          <strong class="ml-1 text-sky-300">{formatMicrosUsd(b.confirmedSpendMicrosUsd)}</strong>
        </span>
        <span class="ais-panel-elevated py-1">
          <span class="text-slate-400">Active Reserved:</span>
          <strong class="ml-1 text-amber-300">{formatMicrosUsd(b.activeReservedMicrosUsd)}</strong>
        </span>
        <span class="ais-panel-elevated py-1">
          <span class="text-slate-400">Unsettled Hold:</span>
          <strong class="ml-1 text-amber-200"
            >{formatMicrosUsd(b.unsettledExternalMicrosUsd)}</strong
          >
        </span>
        <span class="ais-panel-elevated py-1">
          <span class="text-slate-400">Available:</span>
          <strong class="ml-1 text-emerald-300">{formatMicrosUsd(b.availableMicrosUsd)}</strong>
        </span>
        <span class="ais-badge ais-badge-approval">
          Unknown-Cost Ops: {b.unknownCostOperationsCount} (Blocked on hard ceiling)
        </span>
        <a href="/ai-system/governance" class="ais-btn no-underline">
          Manage Policies
          <Icon name="arrow" size={12} />
        </a>
      </div>
    {:else}
      <div class="flex flex-wrap items-center gap-2 text-xs text-slate-400">
        <span class="ais-badge ais-badge-muted">
          {store.scopeMode === 'global-configuration'
            ? 'Global Config View: Workspace budget ledgers hidden'
            : 'No active budget account configured for empty sandbox workspace'}
        </span>
        <a href="/ai-system/governance" class="ais-btn no-underline">Open Governance</a>
      </div>
    {/if}
  </div>
</section>
