<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import {
    AGENT_FAMILY_LABELS,
    type AgentAvailability,
    type AgentFamilyId,
    type AgentRevisionState,
  } from '$lib/ai-system/domain';
  import {
    resolveAgentAvailability,
    resolveAgentDependencies,
    resolveAgentRevisionState,
    resolveCapabilityBindings,
  } from '$lib/ai-system/engines';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const familyKeys = Object.keys(AGENT_FAMILY_LABELS) as AgentFamilyId[];
  const revisionStates: readonly (AgentRevisionState | 'all')[] = [
    'all',
    'released',
    'under-review',
    'draft',
    'prototype',
    'superseded',
  ];
  const availabilities: readonly (AgentAvailability | 'all')[] = [
    'all',
    'enabled',
    'quarantined',
    'deprecated',
    'disabled',
    'retired',
  ];

  const distinctBoundCapabilityIds = $derived(
    [...new Set(store.agentCapabilityBindings.map((b) => b.capabilityRef.entityId))].sort(),
  );

  const distinctAuthorizedConsumers = $derived(
    store.scopeMode === 'global-configuration'
      ? []
      : [
          ...new Set(
            store.agentConsumerBindings
              .filter((c) => c.workspaceId === store.workspaceId)
              .map((c) => c.consumerModule),
          ),
        ].sort(),
  );
</script>

<section class="ais-panel space-y-3" aria-label="Canonical Agent Registry full workbench">
  <div class="ais-panel-header">
    <div>
      <div class="ais-panel-title">
        <Icon name="bot" size={16} />
        <span>Canonical Agent Registry · One Definition, Multiple Contextual Consumers</span>
      </div>
      <p class="ais-panel-subtitle">
        Independent classification across family, functional role, domain, lifecycle, availability,
        capability bindings, and dependency health. Deterministic validators remain distinct from
        LLM-backed specialists.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="ais-btn"
        class:ais-btn-primary={store.agentsRegistryView === 'list'}
        onclick={() => (store.agentsRegistryView = 'list')}
      >
        <Icon name="list" size={13} />
        List
      </button>
      <button
        type="button"
        class="ais-btn"
        class:ais-btn-primary={store.agentsRegistryView === 'grid'}
        onclick={() => (store.agentsRegistryView = 'grid')}
      >
        <Icon name="grid" size={13} />
        Grid
      </button>
    </div>
  </div>

  <!-- Multi-Axis Filter & Sort Toolbar (Section 11.3) -->
  <div class="ais-panel-elevated flex flex-wrap items-center gap-2 text-xs">
    <label class="flex items-center gap-1">
      <span class="text-slate-400">Family:</span>
      <select
        aria-label="Filter registry by agent family"
        class="ais-select"
        value={store.agentFamilyFilter}
        onchange={(e) =>
          (store.agentFamilyFilter = (e.currentTarget as HTMLSelectElement).value as
            | AgentFamilyId
            | 'all')}
      >
        <option value="all">All families</option>
        {#each familyKeys as fam (fam)}
          <option value={fam}>{AGENT_FAMILY_LABELS[fam]}</option>
        {/each}
      </select>
    </label>

    <label class="flex items-center gap-1">
      <span class="text-slate-400">Lifecycle:</span>
      <select
        aria-label="Filter registry by revision lifecycle state"
        class="ais-select"
        value={store.agentRevisionStateFilter}
        onchange={(e) =>
          (store.agentRevisionStateFilter = (e.currentTarget as HTMLSelectElement).value as
            | AgentRevisionState
            | 'all')}
      >
        {#each revisionStates as st (st)}
          <option value={st}>{st}</option>
        {/each}
      </select>
    </label>

    <label class="flex items-center gap-1">
      <span class="text-slate-400">Availability:</span>
      <select
        aria-label="Filter registry by availability"
        class="ais-select"
        value={store.agentAvailabilityFilter}
        onchange={(e) =>
          (store.agentAvailabilityFilter = (e.currentTarget as HTMLSelectElement).value as
            | AgentAvailability
            | 'all')}
      >
        {#each availabilities as av (av)}
          <option value={av}>{av}</option>
        {/each}
      </select>
    </label>

    <label class="flex items-center gap-1">
      <span class="text-slate-400">Capability:</span>
      <select
        aria-label="Filter registry by bound capability"
        class="ais-select max-w-44"
        value={store.agentCapabilityFilter}
        onchange={(e) =>
          (store.agentCapabilityFilter = (e.currentTarget as HTMLSelectElement).value)}
      >
        <option value="all">All capabilities</option>
        {#each distinctBoundCapabilityIds as capId (capId)}
          <option value={capId}>{capId}</option>
        {/each}
      </select>
    </label>

    <label class="flex items-center gap-1">
      <span class="text-slate-400">Consumer:</span>
      <select
        aria-label="Filter registry by authorized consumer module"
        class="ais-select"
        value={store.agentConsumerFilter}
        disabled={store.scopeMode === 'global-configuration'}
        onchange={(e) =>
          (store.agentConsumerFilter = (e.currentTarget as HTMLSelectElement).value)}
      >
        <option value="all">
          {store.scopeMode === 'global-configuration' ? 'Hidden in Global Config' : 'All consumers'}
        </option>
        {#each distinctAuthorizedConsumers as cm (cm)}
          <option value={cm}>{cm}</option>
        {/each}
      </select>
    </label>

    <label class="flex items-center gap-1">
      <span class="text-slate-400">Dep Health:</span>
      <select
        aria-label="Filter registry by dependency health"
        class="ais-select"
        value={store.agentDepHealthFilter}
        onchange={(e) =>
          (store.agentDepHealthFilter = (e.currentTarget as HTMLSelectElement).value)}
      >
        <option value="all">All health</option>
        <option value="healthy">healthy</option>
        <option value="missing-dependency">missing-dependency</option>
        <option value="quarantined-dependency">quarantined-dependency</option>
        <option value="unverified">unverified</option>
      </select>
    </label>

    <label class="flex items-center gap-1">
      <span class="text-slate-400">Sort:</span>
      <select
        aria-label="Sort agent registry"
        class="ais-select"
        value={store.agentSortBy}
        onchange={(e) =>
          (store.agentSortBy = (e.currentTarget as HTMLSelectElement).value as
            | 'name'
            | 'revision'
            | 'review-state')}
      >
        <option value="name">Stable ID / Name</option>
        <option value="revision">Latest Revision</option>
        <option value="review-state">Review State</option>
      </select>
    </label>
  </div>

  {#if store.filteredAgents.length === 0}
    <div class="ais-panel-elevated space-y-2 p-4 text-xs text-slate-300" role="status">
      <div class="text-sm font-semibold text-amber-300">
        No matching agents in Canonical Registry (Fixture U)
      </div>
      <p class="text-slate-400">
        Zero agent definitions matched your search and multi-axis filter combination. Reset filters
        or open Agent Creation Studio only after verifying no existing agent covers the gap.
      </p>
      <button
        type="button"
        class="ais-btn ais-btn-primary"
        onclick={() => {
          store.agentsLocalSearch = '';
          store.searchQuery = '';
          store.agentFamilyFilter = 'all';
          store.agentRevisionStateFilter = 'all';
          store.agentAvailabilityFilter = 'all';
          store.agentCapabilityFilter = 'all';
          store.agentConsumerFilter = 'all';
          store.agentDepHealthFilter = 'all';
          store.agentRoleFilter = 'all';
          store.agentStatusFilter = 'all';
        }}
      >
        Clear All Registry Filters
      </button>
    </div>
  {:else if store.agentsRegistryView === 'list'}
    <div class="ais-table-wrap">
      <table class="ais-table">
        <thead>
          <tr>
            <th>ID &amp; Specialist</th>
            <th>Family &amp; Kind</th>
            <th>Scope &amp; Owner</th>
            <th>Released / Draft</th>
            <th>Lifecycle &amp; Availability</th>
            <th>Consumers &amp; Blockers</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {#each store.filteredAgents as agent (agent.id)}
            {@const primaryRev =
              store.agentRevisions.find(
                (r) => r.id === (agent.defaultReleasedRevisionId ?? agent.activeRevisionId),
              ) ?? store.agentRevisions.find((r) => r.agentId === agent.id)!}
            {@const revState = resolveAgentRevisionState(primaryRev)}
            {@const avail = resolveAgentAvailability(agent, primaryRev, store.quarantines)}
            {@const depHealth = resolveAgentDependencies(
              primaryRev,
              store.capabilityRevisions,
              store.quarantines,
            )}
            {@const bindings = resolveCapabilityBindings(primaryRev, store.agentCapabilityBindings)}
            {@const authorizedConsumers = store.agentConsumerBindings.filter(
              (cb) =>
                cb.agentRevisionRef.entityId === agent.id &&
                store.scopeMode !== 'global-configuration' &&
                cb.workspaceId === store.workspaceId,
            )}
            <tr class:is-selected={store.selectedAgentId === agent.id}>
              <td>
                <div class="font-mono font-bold text-[#a78bfa]">{agent.id}</div>
                <div class="font-semibold text-slate-100">{agent.name}</div>
                <p class="mt-0.5 max-w-xs text-[11px] text-slate-400">{primaryRev.mission}</p>
              </td>
              <td>
                <div class="font-medium text-slate-200">
                  {agent.familyRef ? AGENT_FAMILY_LABELS[agent.familyRef] : agent.taxonomyRole}
                </div>
                <span
                  class="ais-badge mt-1 {agent.executionBacking === 'deterministic-validator'
                    ? 'ais-badge-cap'
                    : 'ais-badge-model'}"
                >
                  {agent.kind ?? agent.executionBacking}
                </span>
              </td>
              <td class="text-xs">
                <div class="text-slate-200">{agent.ownerRef ?? 'AI System'}</div>
                <div class="text-[11px] text-slate-400">
                  {agent.scope?.kind === 'workspace'
                    ? `Workspace: ${agent.scope.workspaceId}`
                    : 'Shared config (no global data grant)'}
                </div>
              </td>
              <td>
                <div class="font-mono text-xs text-slate-200">
                  Default: {agent.defaultReleasedRevisionId ? primaryRev.version : 'None'}
                </div>
                {#if agent.currentDraftRevisionId}
                  <span class="ais-badge ais-badge-approval mt-1">
                    Draft: {agent.currentDraftRevisionId}
                  </span>
                {/if}
                <div class="mt-0.5 text-[11px] text-slate-400">
                  {bindings.length} bound capabilities
                </div>
              </td>
              <td>
                <div class="flex flex-wrap gap-1">
                  <span
                    class="ais-badge {revState === 'released'
                      ? 'ais-badge-verified'
                      : revState === 'under-review'
                        ? 'ais-badge-approval'
                        : 'ais-badge-muted'}"
                  >
                    Rev: {revState}
                  </span>
                  <span
                    class="ais-badge {avail === 'enabled'
                      ? 'ais-badge-cap'
                      : avail === 'quarantined'
                        ? 'ais-badge-blocked'
                        : 'ais-badge-approval'}"
                  >
                    Avail: {avail}
                  </span>
                </div>
              </td>
              <td class="text-xs">
                <div>
                  {store.scopeMode === 'global-configuration'
                    ? 'Scoped consumers hidden'
                    : `${authorizedConsumers.length} pinned consumer(s)`}
                </div>
                <span
                  class="ais-badge mt-1 {depHealth.health === 'healthy'
                    ? 'ais-badge-verified'
                    : 'ais-badge-blocked'}"
                >
                  {depHealth.health}
                </span>
              </td>
              <td>
                <div class="flex flex-wrap gap-1">
                  <button
                    type="button"
                    class="ais-btn"
                    onclick={() => {
                      store.selectAgent(agent.id);
                      store.agentsWorkbenchMode = 'architect';
                    }}
                  >
                    Architect
                  </button>
                  <button
                    type="button"
                    class="ais-btn"
                    onclick={() => {
                      store.selectAgent(agent.id);
                      store.agentsWorkbenchMode = 'compare';
                    }}
                  >
                    Compare
                  </button>
                  <button
                    type="button"
                    class="ais-btn"
                    disabled={avail === 'deprecated'}
                    onclick={() => store.requestAgentDeprecation(agent.id)}
                  >
                    Deprecate
                  </button>
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {:else}
    <div class="grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
      {#each store.filteredAgents as agent (agent.id)}
        {@const primaryRev =
          store.agentRevisions.find(
            (r) => r.id === (agent.defaultReleasedRevisionId ?? agent.activeRevisionId),
          ) ?? store.agentRevisions.find((r) => r.agentId === agent.id)!}
        {@const revState = resolveAgentRevisionState(primaryRev)}
        {@const avail = resolveAgentAvailability(agent, primaryRev, store.quarantines)}
        <div class="ais-panel-elevated flex flex-col justify-between gap-2 text-xs">
          <div>
            <div class="flex flex-wrap items-center justify-between gap-1">
              <span class="font-mono font-bold text-[#a78bfa]">{agent.id}</span>
              <span
                class="ais-badge {avail === 'quarantined'
                  ? 'ais-badge-blocked'
                  : revState === 'released'
                    ? 'ais-badge-verified'
                    : 'ais-badge-approval'}"
              >
                {primaryRev.version} · {revState} · {avail}
              </span>
            </div>
            <div class="mt-1 text-sm font-semibold text-slate-100">{agent.name}</div>
            <div class="text-[11px] text-slate-400">
              {agent.familyRef ? AGENT_FAMILY_LABELS[agent.familyRef] : agent.taxonomyRole} · Owner:
              {agent.ownerRef ?? 'AI System'}
            </div>
            <p class="mt-1.5 text-slate-300">{primaryRev.mission}</p>
          </div>
          <div class="flex flex-wrap gap-1.5 border-t border-[#2b3c4b]/60 pt-2">
            <button
              type="button"
              class="ais-btn ais-btn-primary"
              onclick={() => {
                store.selectAgent(agent.id);
                store.agentsWorkbenchMode = 'architect';
              }}
            >
              Inspect DNA
            </button>
            <button
              type="button"
              class="ais-btn"
              onclick={() => {
                store.selectAgent(agent.id);
                store.agentsWorkbenchMode = 'relationship';
              }}
            >
              Relationships
            </button>
          </div>
        </div>
      {/each}
    </div>
  {/if}
</section>
