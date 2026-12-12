<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { AgentReleaseStatus, AgentTaxonomyRole } from '$lib/ai-system/domain';
  import { resolveAgentDependencies } from '$lib/ai-system/engines';
  import { aiSystemWorkspace, formatMicrosUsd } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const roles: readonly (AgentTaxonomyRole | 'all')[] = [
    'all',
    'coordinator',
    'architect',
    'research-specialist',
    'creative-specialist',
    'production-specialist',
    'analytical-specialist',
    'critic',
    'validator',
  ];

  const statuses: readonly (AgentReleaseStatus | 'all')[] = [
    'all',
    'released',
    'under-review',
    'draft',
    'prototype',
    'quarantined',
    'deprecated',
  ];
</script>

<div class="space-y-3">
  <!-- 1. Canonical Agent Registry -->
  <section class="ais-panel" aria-label="Canonical Agent Registry">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="bot" size={16} />
          <span
            >Canonical Agent Registry · Multi-Capability Specialists (Not 1 Agent per Skill)</span
          >
        </div>
        <p class="ais-panel-subtitle">
          Curated specialist profiles including deterministic non-LLM validators. Editing a released
          agent branches a draft revision without mutating approved DNA.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <label class="text-xs text-slate-300">
          Role:
          <select
            aria-label="Filter agents by taxonomy role"
            class="ais-select ml-1"
            value={store.agentRoleFilter}
            onchange={(e) =>
              (store.agentRoleFilter = (e.currentTarget as HTMLSelectElement).value as
                AgentTaxonomyRole | 'all')}
          >
            {#each roles as role (role)}
              <option value={role}>{role}</option>
            {/each}
          </select>
        </label>
        <label class="text-xs text-slate-300">
          Status:
          <select
            aria-label="Filter agents by release status"
            class="ais-select ml-1"
            value={store.agentStatusFilter}
            onchange={(e) =>
              (store.agentStatusFilter = (e.currentTarget as HTMLSelectElement).value as
                AgentReleaseStatus | 'all')}
          >
            {#each statuses as st (st)}
              <option value={st}>{st}</option>
            {/each}
          </select>
        </label>
      </div>
    </div>

    <div class="ais-table-wrap">
      <table class="ais-table">
        <thead>
          <tr>
            <th>Agent ID</th>
            <th>Specialist Name</th>
            <th>Taxonomy / Backing</th>
            <th>Active Rev</th>
            <th>Dependency Health</th>
            <th>Write Authority</th>
            <th>Workspaces</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {#each store.filteredAgents as agent (agent.id)}
            {@const rev =
              store.agentRevisions.find((r) => r.id === agent.activeRevisionId) ??
              store.agentRevisions.find((r) => r.agentId === agent.id)!}
            {@const depHealth = resolveAgentDependencies(
              rev,
              store.capabilityRevisions,
              store.quarantines,
            )}
            <tr class:is-selected={store.selectedAgentId === agent.id}>
              <td class="font-mono font-semibold text-[#a78bfa]">{agent.id}</td>
              <td>
                <div class="font-semibold text-slate-100">{agent.name}</div>
                <div class="text-[11px] text-slate-400">{agent.environmentLabel}</div>
              </td>
              <td>
                <div>{agent.taxonomyRole}</div>
                <span
                  class="ais-badge {agent.executionBacking === 'deterministic-validator'
                    ? 'ais-badge-cap'
                    : 'ais-badge-model'}"
                >
                  {agent.executionBacking}
                </span>
              </td>
              <td>
                <span
                  class="ais-badge {rev.releaseStatus === 'released'
                    ? 'ais-badge-verified'
                    : rev.releaseStatus === 'quarantined'
                      ? 'ais-badge-blocked'
                      : 'ais-badge-approval'}"
                >
                  {rev.version} · {rev.releaseStatus}
                </span>
                {#if agent.pinnedRevisionId}
                  <span class="ais-badge ais-badge-muted ml-1">Pinned</span>
                {/if}
              </td>
              <td>
                <span
                  class="ais-badge {depHealth.health === 'healthy'
                    ? 'ais-badge-verified'
                    : 'ais-badge-blocked'}"
                >
                  {depHealth.health}
                </span>
              </td>
              <td>{rev.defaultWriteAuthority}</td>
              <td class="text-xs text-slate-300">{agent.allowedWorkspaceIds.join(', ')}</td>
              <td>
                <button type="button" class="ais-btn" onclick={() => store.selectAgent(agent.id)}>
                  Inspect DNA
                </button>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- 2. 12-Section Agent DNA Configuration Workbench -->
  <section class="ais-panel" aria-label="Agent DNA Configuration Workbench">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="layers" size={16} />
          <span
            >Agent DNA Inspector · {store.selectedAgent.id} ({store.selectedAgent.name}) — Revision
            {store.selectedAgentRevision.version}</span
          >
        </div>
        <p class="ais-panel-subtitle">
          Released revisions are immutable. Create a local draft revision to edit mission parameters
          with local Undo/Redo.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <label class="text-xs text-slate-300">
          Revision:
          <select
            aria-label="Select agent revision"
            class="ais-select ml-1"
            value={store.selectedAgentRevisionId}
            onchange={(e) =>
              (store.selectedAgentRevisionId = (e.currentTarget as HTMLSelectElement).value)}
          >
            {#each store.selectedAgentRevisions as rev (rev.id)}
              <option value={rev.id}>{rev.version} ({rev.releaseStatus})</option>
            {/each}
          </select>
        </label>

        <button
          type="button"
          class="ais-btn ais-btn-primary"
          onclick={() => store.createDraftForSelectedAgent()}
        >
          <Icon name="plus" size={13} />
          Branch Draft Revision
        </button>

        <button
          type="button"
          class="ais-btn"
          onclick={() => store.togglePinSelectedAgentRevision()}
        >
          {store.selectedAgent.pinnedRevisionId === store.selectedAgentRevision.id
            ? 'Unpin Revision'
            : 'Pin Version'}
        </button>
      </div>
    </div>

    <div class="grid gap-2.5 md:grid-cols-3 text-xs">
      <div class="ais-panel-elevated">
        <div class="font-semibold text-slate-200">1–3. Identity, Role & Instructions</div>
        <p class="mt-1 text-slate-300">
          <strong>Role:</strong>
          {store.selectedAgentRevision.role} ({store.selectedAgentRevision.executionBacking})
        </p>
        <p class="mt-1 text-slate-300">
          <strong>Instruction Ref:</strong>
          {store.selectedAgentRevision.instructionRevisionRef.entityId}@{store.selectedAgentRevision
            .instructionRevisionRef.revisionId}
        </p>
        <p class="mt-1 text-slate-400">{store.selectedAgentRevision.changeSummary}</p>
      </div>

      <div class="ais-panel-elevated">
        <div class="font-semibold text-slate-200">4–6. Skills, Tools, Model & Context</div>
        <div class="mt-1 text-slate-300">
          <strong>Skills:</strong>
          {store.selectedAgentRevision.skillRefs.map((s) => s.entityId).join(', ') || 'None'}
        </div>
        <div class="mt-1 text-slate-300">
          <strong>Tools:</strong>
          {store.selectedAgentRevision.toolRefs.map((t) => t.entityId).join(', ') || 'None'}
        </div>
        <div class="mt-1 text-slate-300">
          <strong>Model Policy:</strong>
          {store.selectedAgentRevision.modelPolicyRef.entityId}@{store.selectedAgentRevision
            .modelPolicyRef.revisionId}
        </div>
        <div class="mt-1 text-slate-300">
          <strong>Context Policy:</strong>
          {store.selectedAgentRevision.contextPolicyRef.entityId}@{store.selectedAgentRevision
            .contextPolicyRef.revisionId}
        </div>
      </div>

      <div class="ais-panel-elevated">
        <div class="font-semibold text-slate-200">7–12. Memory, Permissions, Schemas & Eval</div>
        <div class="mt-1 text-slate-300">
          <strong>Memory:</strong>
          {store.selectedAgentRevision.memoryPolicyRef.entityId} (Current run / session scoped)
        </div>
        <div class="mt-1 text-slate-300">
          <strong>Permissions:</strong>
          {store.selectedAgentRevision.permissionPolicyRef.entityId}@{store.selectedAgentRevision
            .permissionPolicyRef.revisionId}
        </div>
        <div class="mt-1 text-slate-300">
          <strong>Default Write Authority:</strong>
          {store.selectedAgentRevision.defaultWriteAuthority}
        </div>
        <div class="mt-1 text-slate-300">
          <strong>Schemas:</strong>
          {store.selectedAgentRevision.inputSchemaRef.entityId} →
          {store.selectedAgentRevision.outputSchemaRef.entityId}@{store.selectedAgentRevision
            .outputSchemaRef.revisionId}
        </div>
      </div>
    </div>

    <!-- Editable Draft Mission Editor (Immutable guard for released revisions) -->
    <div class="mt-2.5 ais-panel-elevated text-xs">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <strong class="text-slate-200">
          Mission Specification ({store.selectedAgentRevision.releaseStatus === 'draft'
            ? 'Editable Draft'
            : 'Read-Only Immutable Revision'})
        </strong>
        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="ais-btn"
            disabled={store.selectedAgentRevision.releaseStatus !== 'draft' ||
              store.draftMissionHistory.length === 0}
            onclick={() => store.undoDraftMission()}
          >
            Undo Draft Edit
          </button>
          <button
            type="button"
            class="ais-btn"
            disabled={store.selectedAgentRevision.releaseStatus !== 'draft' ||
              store.draftMissionRedo.length === 0}
            onclick={() => store.redoDraftMission()}
          >
            Redo Draft Edit
          </button>
        </div>
      </div>
      <input
        type="text"
        aria-label="Agent mission text"
        class="ais-input mt-1.5 w-full"
        readonly={store.selectedAgentRevision.releaseStatus !== 'draft'}
        value={store.selectedAgentRevision.mission}
        onchange={(e) =>
          store.updateSelectedDraftMission((e.currentTarget as HTMLInputElement).value)}
      />
    </div>
  </section>

  <!-- 3. Dynamic Council Composer & Task Blackboard (Section 12) -->
  <div class="grid gap-3 xl:grid-cols-2">
    <section class="ais-panel" aria-label="Dynamic Council Composer">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="users" size={16} />
            <span>Dynamic Council Composer · Preference Ladder Simulator</span>
          </div>
          <p class="ais-panel-subtitle">
            Deterministic Function → Single Agent → Producer–Critic → Specialized Council → Human
            Escalation.
          </p>
        </div>
        <span class="ais-badge ais-badge-agent">
          Recommended: {store.councilRecommendation.recommendedMode}
        </span>
      </div>

      <div class="flex flex-wrap gap-1.5 mb-2.5">
        <button
          type="button"
          class="ais-btn"
          onclick={() =>
            (store.councilSimInput = {
              ...store.councilSimInput,
              deterministicValidatorAvailable: true,
              requiredCapabilityCount: 1,
              requiresIndependentCritique: false,
              crossDomainCoordination: false,
              unresolvedPolicyConflict: false,
            })}
        >
          Preset: Deterministic Gate
        </button>
        <button
          type="button"
          class="ais-btn"
          onclick={() =>
            (store.councilSimInput = {
              ...store.councilSimInput,
              deterministicValidatorAvailable: false,
              requiredCapabilityCount: 2,
              requiresIndependentCritique: false,
              crossDomainCoordination: false,
              riskLevel: 'low',
              unresolvedPolicyConflict: false,
              availableBudgetMicrosUsd: 90_000,
            })}
        >
          Preset: Single Specialist (Fixture A)
        </button>
        <button
          type="button"
          class="ais-btn"
          onclick={() =>
            (store.councilSimInput = {
              ...store.councilSimInput,
              deterministicValidatorAvailable: false,
              requiredCapabilityCount: 2,
              requiresIndependentCritique: true,
              crossDomainCoordination: false,
              riskLevel: 'moderate',
              unresolvedPolicyConflict: false,
              availableBudgetMicrosUsd: 90_000,
            })}
        >
          Preset: Producer–Critic (Fixture B)
        </button>
        <button
          type="button"
          class="ais-btn"
          onclick={() =>
            (store.councilSimInput = {
              ...store.councilSimInput,
              unresolvedPolicyConflict: true,
            })}
        >
          Preset: Human Escalation
        </button>
      </div>

      <div class="ais-panel-elevated space-y-1.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span>Complexity Tier: <strong>{store.councilRecommendation.complexityTier}</strong></span
          >
          <span
            >Max Active Agents:
            <strong>{store.councilRecommendation.maxRecommendedAgents}</strong></span
          >
          <span
            >Same Model Profile:
            <strong
              >{store.councilRecommendation.sameModelAcrossRoles ? 'Yes' : 'Specialized'}</strong
            ></span
          >
        </div>
        <ul class="list-disc pl-4 text-slate-300">
          {#each store.councilRecommendation.reasons as reason (reason)}
            <li>{reason}</li>
          {/each}
        </ul>
      </div>

      <div class="mt-2.5 ais-panel-elevated text-xs">
        <div class="flex items-center justify-between">
          <strong class="text-rose-300">Delegation Boundary Check (Fixture C)</strong>
          <span class="ais-badge ais-badge-blocked">
            {store.delegationDemoCheck.allowed ? 'Allowed' : 'Rejected'}
          </span>
        </div>
        <p class="mt-1 text-slate-400">{store.delegationDemoCheck.reasons[0]}</p>
      </div>
    </section>

    <!-- Council Blackboard & Separate Approval Phases -->
    {#if store.sceneAvailable && store.councilBlackboards[0]}
      {@const bb = store.councilBlackboards[0]}
      <section class="ais-panel" aria-label="Council Blackboard and Decision Board">
        <div class="ais-panel-header">
          <div>
            <div class="ais-panel-title">
              <Icon name="board" size={16} />
              <span>Council Blackboard & Decision Board ({bb.id} · CS-201)</span>
            </div>
            <p class="ais-panel-subtitle">
              Typed shared state with reviewable findings and 3 distinct approval phases (no private
              chain-of-thought).
            </p>
          </div>
          <span class="ais-badge ais-badge-approval">{bb.decisionStatus}</span>
        </div>

        <div class="space-y-2 text-xs">
          <div class="ais-panel-elevated">
            <strong class="text-slate-200">Objective:</strong>
            <span class="ml-1 text-slate-300">{bb.taskObjective}</span>
            <div class="mt-1 text-slate-400">
              Remaining Council Budget:
              <strong class="text-emerald-300"
                >{formatMicrosUsd(bb.remainingBudgetMicrosUsd)}</strong
              >
            </div>
          </div>

          <div class="grid gap-2 sm:grid-cols-2">
            {#each bb.proposals as prop (prop.id)}
              <div class="ais-panel-elevated">
                <div class="font-semibold text-[#a78bfa]">{prop.roleLabel}</div>
                <p class="mt-0.5 text-slate-200">{prop.proposalSummary}</p>
                {#if prop.alternativeApproach}
                  <p class="mt-1 text-[11px] text-slate-400">Alt: {prop.alternativeApproach}</p>
                {/if}
              </div>
            {/each}
          </div>

          <div class="ais-panel-elevated">
            <div class="font-semibold text-slate-200 mb-1">
              Separated Approval Phases (Proposal Approval ≠ Unrestricted Execution)
            </div>
            <div class="flex flex-wrap gap-2">
              {#each bb.approvalRequirements as req (req.phase)}
                <span
                  class="ais-badge {req.status === 'approved'
                    ? 'ais-badge-verified'
                    : 'ais-badge-approval'}"
                >
                  {req.phase}: {req.status}
                </span>
              {/each}
            </div>
          </div>
        </div>
      </section>
    {/if}
  </div>
</div>
