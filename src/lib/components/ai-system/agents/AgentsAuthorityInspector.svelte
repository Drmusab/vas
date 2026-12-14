<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type {
    AgentManagementAction,
    EffectiveAuthorityState,
    ReadinessPurpose,
  } from '$lib/ai-system/domain';
  import { aiSystemWorkspace, formatMicrosUsd } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  function badgeForAuthority(state: EffectiveAuthorityState): string {
    switch (state) {
      case 'allowed-by-policy':
        return 'ais-badge-verified';
      case 'requires-approval':
        return 'ais-badge-approval';
      case 'not-granted':
        return 'ais-badge-muted';
      case 'explicitly-denied':
      case 'scope-mismatch':
      case 'budget-blocked':
        return 'ais-badge-blocked';
      case 'stale-policy-reference':
      case 'unresolved':
        return 'ais-badge-approval';
    }
  }

  function labelForAuthority(state: EffectiveAuthorityState): string {
    switch (state) {
      case 'allowed-by-policy':
        return 'Allowed by policy';
      case 'requires-approval':
        return 'Requires approval';
      case 'not-granted':
        return 'Not granted';
      case 'explicitly-denied':
        return 'Explicitly denied';
      case 'scope-mismatch':
        return 'Denied (scope)';
      case 'budget-blocked':
        return 'Budget blocked';
      case 'stale-policy-reference':
        return 'Stale policy ref';
      case 'unresolved':
        return 'Unresolved';
    }
  }

  const managementActions: readonly AgentManagementAction[] = [
    'inspect-metadata',
    'reference-agent',
    'request-invocation',
    'edit-agent-draft',
    'change-policy-binding',
    'request-evaluation',
    'request-release',
    'request-quarantine',
    'request-retirement',
  ];

  const purposes: ReadonlyArray<{ id: ReadinessPurpose; label: string }> = [
    { id: 'configuration', label: 'Configuration' },
    { id: 'evaluation-request', label: 'Eval Request' },
    { id: 'release', label: 'Release Gate' },
    { id: 'simulated-invocation', label: 'Sim Invocation' },
  ];

  let activeRunPolicy = $derived(
    store.runPolicies.find(
      (rp) =>
        rp.id === store.selectedAgentRevision.budgetPolicyRef.entityId &&
        rp.revisionId === store.selectedAgentRevision.budgetPolicyRef.revisionId,
    ) ?? store.runPolicies[0],
  );
</script>

{#if store.inspectorOpen || store.agentsRightDrawerOpen}
  <aside
    class="ais-panel agt21-right-rail space-y-2.5 text-xs"
    class:is-drawer-open={store.agentsRightDrawerOpen}
    aria-label="Agent Authority Envelope and Policy Inspector"
  >
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="shield" size={15} />
          <span>Authority Envelope &amp; Policies</span>
        </div>
        <p class="ais-panel-subtitle">
          {store.selectedAgent.id} · {store.selectedAgentRevision.version} (Simulated permissions)
        </p>
      </div>
      <button
        type="button"
        class="ais-btn"
        aria-label="Close contextual inspector"
        onclick={() => {
          store.agentsRightDrawerOpen = false;
          if (typeof window !== 'undefined' && window.innerWidth > 1200) {
            store.inspectorOpen = false;
          }
        }}
      >
        <Icon name="x" size={13} />
      </button>
    </div>

    <!-- 9-Row Operation-Specific Authority Envelope (Section 21.2) -->
    <div class="ais-panel-elevated space-y-1.5">
      <div class="flex flex-wrap items-center justify-between gap-1">
        <strong class="text-slate-200">9-Row Effective Authority Matrix</strong>
        <span class="ais-badge ais-badge-muted">
          {store.selectedAgentRevision.permissionPolicyRef.entityId}@{store.selectedAgentRevision
            .permissionPolicyRef.revisionId}
        </span>
      </div>
      <p class="text-[11px] text-slate-400">
        Distinguishes configured maximum envelope from task-specific effective authority across 8
        states (never collapsed to binary Allowed/Denied).
      </p>

      <div class="space-y-1">
        {#each store.selectedAgentAuthorityEnvelope as row (row.operationLabel)}
          <div
            class="rounded border border-[#2b3c4b]/70 bg-[#0f1822] px-2 py-1.5"
            title={row.reason}
          >
            <div class="flex flex-wrap items-center justify-between gap-1">
              <span class="font-medium text-slate-200">{row.operationLabel}</span>
              <span class="ais-badge {badgeForAuthority(row.taskEffectiveState)}">
                {labelForAuthority(row.taskEffectiveState)}
              </span>
            </div>
            {#if row.configuredMaxState !== row.taskEffectiveState}
              <div class="mt-0.5 text-[10px] text-amber-300">
                Configured max: {labelForAuthority(row.configuredMaxState)} → Task:
                {labelForAuthority(row.taskEffectiveState)}
              </div>
            {/if}
            <div class="mt-0.5 text-[10px] text-slate-400">Owner: {row.targetOwner}</div>
          </div>
        {/each}
      </div>
    </div>

    <!-- 4-Purpose Readiness Passport Quick Summary (Zero Fake 96% Score — Section 31) -->
    <div class="ais-panel-elevated space-y-1.5">
      <div class="flex flex-wrap items-center justify-between gap-1">
        <strong class="text-slate-200">4-Purpose Mandatory Gates</strong>
        <button
          type="button"
          class="text-[11px] text-[#38bdf8] underline"
          onclick={() => (store.agentsWorkbenchMode = 'compare')}
        >
          Open Passport
        </button>
      </div>
      <div class="grid grid-cols-2 gap-1.5">
        {#each purposes as p (p.id)}
          {@const assessment = store.readinessByPurpose[p.id]}
          <button
            type="button"
            class="rounded border border-[#2b3c4b] bg-[#0f1822] p-1.5 text-start"
            onclick={() => {
              store.readinessPurpose = p.id;
              store.agentsWorkbenchMode = 'compare';
            }}
          >
            <div class="text-[10px] text-slate-400">{p.label}</div>
            <div class="mt-0.5 flex flex-wrap items-center justify-between gap-1">
              <span
                class="ais-badge !text-[10px] {assessment.decision === 'eligible'
                  ? 'ais-badge-verified'
                  : assessment.decision === 'review-required'
                    ? 'ais-badge-approval'
                    : 'ais-badge-blocked'}"
              >
                {assessment.decision}
              </span>
              <span class="font-mono text-[10px] text-slate-300">
                {assessment.satisfiedMandatoryCount}/{assessment.totalMandatoryCount}
              </span>
            </div>
          </button>
        {/each}
      </div>
    </div>

    <!-- Shared Model, Context, Memory & Budget Policies (Sections 19, 20, 22) -->
    <div class="ais-panel-elevated space-y-1">
      <strong class="text-slate-200">Shared Control-Plane Policy Refs</strong>
      <div>
        <span class="text-slate-400">Model Policy:</span>
        {store.selectedAgentRevision.modelPolicyRef.entityId}@{store.selectedAgentRevision
          .modelPolicyRef.revisionId}
        <span
          class="ais-badge ml-1 !text-[10px] {store.selectedAgentModelCompatibility.eligible
            ? 'ais-badge-verified'
            : 'ais-badge-blocked'}"
        >
          {store.selectedAgentModelCompatibility.deterministicNoModelNeeded
            ? 'Zero-LLM'
            : store.selectedAgentModelCompatibility.eligible
              ? 'Route Eligible'
              : 'No Route'}
        </span>
      </div>
      <div>
        <span class="text-slate-400">Context Policy:</span>
        {store.selectedAgentRevision.contextPolicyRef.entityId}@{store.selectedAgentRevision
          .contextPolicyRef.revisionId} (Cross-ws: denied)
      </div>
      <div>
        <span class="text-slate-400">Memory Scope:</span>
        {store.selectedAgentContextResolution.memoryPolicy?.allowedScope ?? 'current-run-only'}
      </div>
      <div>
        <span class="text-slate-400">Run Budget Ceiling:</span>
        {formatMicrosUsd(activeRunPolicy.maxCostMicrosUsd)} · Max {activeRunPolicy.maxModelCalls}
        model calls · Depth ≤ {activeRunPolicy.maxDelegationDepth} · Rounds ≤
        {activeRunPolicy.maxCouncilReviewRounds}
      </div>
      <p class="text-[10px] text-slate-400">
        Effective budget is constrained by V20 Budget Governor workspace/project remaining
        reservations (never an unrestricted grant).
      </p>
    </div>

    <!-- Use vs Edit Operator Separation (Section 21.5) -->
    <div class="ais-panel-elevated space-y-1">
      <strong class="text-slate-200">Operator Use vs Edit Separation ({store.operatorRole})</strong>
      <div class="flex flex-wrap gap-1 pt-0.5">
        {#each managementActions as act (act)}
          {@const check = store.canOperatorPerform(act)}
          <span
            class="ais-badge !text-[10px] {check.allowed
              ? 'ais-badge-verified'
              : 'ais-badge-blocked'}"
            title={check.reason}
          >
            {act}: {check.allowed ? 'Yes' : 'No'}
          </span>
        {/each}
      </div>
    </div>
  </aside>
{/if}
