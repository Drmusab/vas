<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { AGENT_FAMILY_LABELS, type AgentRevisionState } from '$lib/ai-system/domain';
  import { resolveAgentAvailability, resolveAgentRevisionState } from '$lib/ai-system/engines';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const quickStates: ReadonlyArray<{ id: AgentRevisionState | 'all'; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'released', label: 'Released' },
    { id: 'under-review', label: 'Under Review' },
    { id: 'draft', label: 'Draft' },
    { id: 'prototype', label: 'Prototype' },
  ];
</script>

<aside
  class="ais-panel agt21-left-rail space-y-2.5"
  class:is-drawer-open={store.agentsLeftDrawerOpen}
  aria-label="Canonical Agent Registry left rail"
>
  <div class="ais-panel-header">
    <div>
      <div class="ais-panel-title">
        <Icon name="bot" size={15} />
        <span>Canonical Agent Registry</span>
      </div>
      <p class="ais-panel-subtitle">
        {store.filteredAgents.length} of {store.agents.length} reusable profiles
      </p>
    </div>
    <button
      type="button"
      class="ais-btn agt21-drawer-toggle-left"
      aria-label="Close registry drawer"
      onclick={() => (store.agentsLeftDrawerOpen = false)}
    >
      <Icon name="x" size={13} />
    </button>
  </div>

  <input
    type="search"
    aria-label="Filter canonical agent registry"
    placeholder="Search ID, name, family, tag..."
    class="ais-input w-full"
    value={store.agentsLocalSearch}
    oninput={(e) => (store.agentsLocalSearch = (e.currentTarget as HTMLInputElement).value)}
  />

  <div class="flex flex-wrap gap-1">
    {#each quickStates as st (st.id)}
      <button
        type="button"
        class="ais-btn !px-2 !py-1 !text-[11px]"
        class:ais-btn-primary={store.agentRevisionStateFilter === st.id}
        onclick={() => (store.agentRevisionStateFilter = st.id)}
      >
        {st.label}
      </button>
    {/each}
  </div>

  {#if store.filteredAgents.length === 0}
    <div class="ais-panel-elevated space-y-2 text-xs text-slate-300">
      <div class="font-semibold text-amber-300">Zero matching canonical agents (Fixture U)</div>
      <p class="text-slate-400">
        No registered agent matches the current search or filter criteria. VAS never manufactures
        synthetic placeholder identities to mask an empty result.
      </p>
      <button
        type="button"
        class="ais-btn"
        onclick={() => {
          store.agentsLocalSearch = '';
          store.searchQuery = '';
          store.agentRevisionStateFilter = 'all';
          store.agentFamilyFilter = 'all';
          store.agentAvailabilityFilter = 'all';
          store.agentRoleFilter = 'all';
          store.agentStatusFilter = 'all';
        }}
      >
        Reset Registry Filters
      </button>
    </div>
  {:else}
    <div class="max-h-[720px] space-y-1.5 overflow-y-auto pr-0.5">
      {#each store.filteredAgents as agent (agent.id)}
        {@const primaryRev =
          store.agentRevisions.find(
            (r) => r.id === (agent.defaultReleasedRevisionId ?? agent.activeRevisionId),
          ) ?? store.agentRevisions.find((r) => r.agentId === agent.id)!}
        {@const revState = resolveAgentRevisionState(primaryRev)}
        {@const avail = resolveAgentAvailability(agent, primaryRev, store.quarantines)}
        {@const assessments = store.bindingAssessmentsByRevisionId.get(primaryRev.id) ?? []}
        {@const blockerCount = assessments.filter(
          (a) => a.requirement === 'required' && a.eligibility !== 'eligible',
        ).length}
        {@const authorizedConsumers = store.agentConsumerBindings.filter(
          (cb) =>
            cb.agentRevisionRef.entityId === agent.id &&
            store.scopeMode !== 'global-configuration' &&
            cb.workspaceId === store.workspaceId,
        ).length}

        <button
          type="button"
          class="agt21-agent-card"
          class:is-selected={store.selectedAgentId === agent.id}
          onclick={() => store.selectAgent(agent.id)}
        >
          <div class="flex flex-wrap items-center justify-between gap-1">
            <span class="font-mono text-[11px] font-bold text-[#a78bfa]">{agent.id}</span>
            <div class="flex flex-wrap items-center gap-1">
              <span
                class="ais-badge {avail === 'quarantined'
                  ? 'ais-badge-blocked'
                  : revState === 'released'
                    ? 'ais-badge-verified'
                    : revState === 'under-review'
                      ? 'ais-badge-approval'
                      : 'ais-badge-muted'}"
              >
                {primaryRev.version} · {avail === 'quarantined' ? 'quarantined' : revState}
              </span>
            </div>
          </div>

          <div class="mt-0.5 text-xs font-semibold text-slate-100">{agent.name}</div>

          <div class="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-slate-400">
            <span
              >{agent.familyRef ? AGENT_FAMILY_LABELS[agent.familyRef] : agent.taxonomyRole}</span
            >
            {#if agent.executionBacking === 'deterministic-validator'}
              <span class="ais-badge ais-badge-cap !text-[10px]">No-LLM Validator</span>
            {/if}
            {#if agent.currentDraftRevisionId}
              <span class="ais-badge ais-badge-approval !text-[10px]">Draft Active</span>
            {/if}
          </div>

          <p class="mt-1 line-clamp-2 text-[11px] text-slate-400">{primaryRev.mission}</p>

          <div
            class="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-400"
          >
            <span>
              {store.scopeMode === 'global-configuration'
                ? 'Consumers hidden (Global)'
                : `${authorizedConsumers} consumer(s)`}
            </span>
            {#if blockerCount > 0 || avail === 'quarantined'}
              <span class="font-semibold text-rose-300">
                {avail === 'quarantined' ? 'Quarantine active' : `${blockerCount} dep blocker(s)`}
              </span>
            {:else}
              <span class="text-emerald-300">Deps resolved</span>
            {/if}
          </div>
        </button>
      {/each}
    </div>
  {/if}
</aside>
