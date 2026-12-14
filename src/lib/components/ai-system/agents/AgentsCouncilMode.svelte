<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { AGENT_FAMILY_LABELS } from '$lib/ai-system/domain';
  import { aiSystemWorkspace, formatMicrosUsd } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();
</script>

<div class="space-y-3">
  <!-- 1. Minimum Sufficient Council Composer & Reusable Council Profiles (Sections 23 & 24) -->
  <section class="ais-panel space-y-2.5" aria-label="Minimum Sufficient Council Composer">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="users" size={16} />
          <span>
            Dynamic Council Profiles &amp; Minimum Sufficient Council Composer (Simulated Preview)
          </span>
        </div>
        <p class="ais-panel-subtitle">
          Selects the smallest eligible specialist set satisfying responsibilities and review
          independence. Council Profiles are reusable collaboration contracts — never permanent
          running agent teams.
        </p>
      </div>

      <select
        aria-label="Select reusable Council Profile"
        class="ais-select"
        value={store.selectedCouncilProfileId}
        onchange={(e) =>
          (store.selectedCouncilProfileId = (e.currentTarget as HTMLSelectElement).value)}
      >
        {#each store.councilProfiles as cp (cp.id)}
          <option value={cp.id}>{cp.id} · {cp.name}</option>
        {/each}
      </select>
    </div>

    <div class="ais-panel-elevated flex flex-wrap items-center justify-between gap-2 text-xs">
      <div>
        <strong class="text-slate-200">{store.selectedCouncilProfile.name}</strong>
        <span class="ais-badge ais-badge-ops ml-1.5">
          Configured pattern: {store.selectedCouncilProfile.pattern}
        </span>
        <p class="mt-0.5 text-slate-400">{store.selectedCouncilProfile.objective}</p>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <label class="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={store.councilPreviewIndependentCritique}
            onchange={(e) =>
              (store.councilPreviewIndependentCritique = (
                e.currentTarget as HTMLInputElement
              ).checked)}
          />
          <span>Requires Independent Critique</span>
        </label>
        <label class="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={store.councilPreviewCrossDomain}
            onchange={(e) =>
              (store.councilPreviewCrossDomain = (e.currentTarget as HTMLInputElement).checked)}
          />
          <span>Cross-Domain Coordination</span>
        </label>
        <label class="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={store.councilPreviewStrictModelDiversity}
            onchange={(e) =>
              (store.councilPreviewStrictModelDiversity = (
                e.currentTarget as HTMLInputElement
              ).checked)}
          />
          <span>Require Distinct Model Family (Fixture L)</span>
        </label>
      </div>
    </div>

    <div class="grid gap-2.5 lg:grid-cols-2 text-xs">
      <!-- Composition Output -->
      <div class="ais-panel-elevated space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-1">
          <strong class="text-slate-200">Minimum Sufficient Composition Output</strong>
          <span
            class="ais-badge {store.minimalCouncilPreview.result.kind === 'eligible'
              ? 'ais-badge-verified'
              : 'ais-badge-blocked'}"
          >
            {store.minimalCouncilPreview.result.kind} · Effective pattern:
            {store.minimalCouncilPreview.recommendedPattern}
          </span>
        </div>

        {#if store.minimalCouncilPreview.result.kind === 'eligible'}
          <div class="space-y-1">
            {#each store.minimalCouncilPreview.result.assignments as assign (assign.roleRequirementId)}
              {@const roleSlot = store.selectedCouncilProfile.roleRequirements.find(
                (r) => r.id === assign.roleRequirementId,
              )}
              <div class="rounded border border-emerald-500/30 bg-emerald-950/20 p-2">
                <div class="flex flex-wrap items-center justify-between gap-1">
                  <strong class="text-emerald-300"
                    >{roleSlot?.label ?? assign.roleRequirementId}</strong
                  >
                  <span class="font-mono text-[#a78bfa]">
                    {assign.agentRevisionRef.entityId}@{assign.agentRevisionRef.revisionId}
                  </span>
                </div>
              </div>
            {/each}
          </div>
          {#if store.minimalCouncilPreview.result.omittedOptionalRoleIds.length > 0}
            <div class="text-[11px] text-sky-300">
              Minimality Guardrail Omitted Optional Slots:
              {store.minimalCouncilPreview.result.omittedOptionalRoleIds.join(', ')}
            </div>
          {/if}
          <ul class="list-disc space-y-0.5 pl-4 text-[11px] text-slate-300">
            {#each store.minimalCouncilPreview.result.rationale as rat (rat)}
              <li>{rat}</li>
            {/each}
          </ul>
        {:else if store.minimalCouncilPreview.result.kind === 'incomplete'}
          <div class="rounded border border-rose-500/35 bg-rose-950/25 p-2 text-rose-200">
            <div class="font-semibold">
              Incomplete Composition — Unfilled Required Slots:
              {store.minimalCouncilPreview.result.unfilledRequiredRoleIds.join(', ')}
            </div>
            <ul class="mt-1 list-disc pl-4">
              {#each store.minimalCouncilPreview.result.findings as f (f)}
                <li>{f}</li>
              {/each}
            </ul>
          </div>
        {:else}
          <div class="rounded border border-rose-500/35 bg-rose-950/25 p-2 text-rose-200">
            <div class="font-semibold">Composition Blocked — Human Escalation Required</div>
            <ul class="mt-1 list-disc pl-4">
              {#each store.minimalCouncilPreview.result.findings as f (f)}
                <li>{f}</li>
              {/each}
            </ul>
          </div>
        {/if}

        <div
          class="flex flex-wrap items-center justify-between gap-2 border-t border-[#2b3c4b]/60 pt-1.5 text-[11px] text-slate-400"
        >
          <span>
            Sim Coordination Overhead:
            {formatMicrosUsd(store.minimalCouncilPreview.estimatedCoordinationCostMicrosUsd)}
          </span>
          <span>
            Remaining Budget: {formatMicrosUsd(
              store.minimalCouncilPreview.remainingBudgetMicrosUsd,
            )}
          </span>
          <span>Decision Owner: {store.selectedCouncilProfile.decisionOwnerRole}</span>
        </div>
      </div>

      <!-- Excluded Candidates & Exact Reasons -->
      <div class="ais-panel-elevated space-y-1.5">
        <strong class="text-slate-200">
          Mandatory Candidate Exclusions ({store.minimalCouncilPreview.exclusions.length})
        </strong>
        <div class="max-h-56 space-y-1 overflow-y-auto pr-1">
          {#each store.minimalCouncilPreview.exclusions.slice(0, 10) as ex (ex.roleRequirementId + ex.agentId)}
            <div class="rounded border border-[#2b3c4b] bg-[#0f1822] p-1.5">
              <div class="flex flex-wrap items-center justify-between gap-1">
                <span class="font-mono font-semibold text-slate-200">
                  {ex.agentId} ({ex.revisionId})
                </span>
                <span class="text-[10px] text-slate-400">Slot: {ex.roleRequirementId}</span>
              </div>
              <div class="text-[11px] text-rose-300">{ex.reasons[0]}</div>
            </div>
          {/each}
        </div>
      </div>
    </div>
  </section>

  <!-- 2. Structured Handoff & 9-Way Delegated Authority Intersection Validator (Section 25) -->
  <section class="ais-panel space-y-2.5 text-xs" aria-label="Structured Handoff Validator">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="send" size={16} />
          <span>Structured Handoff &amp; 9-Way Delegated Authority Intersection Validator</span>
        </div>
        <p class="ais-panel-subtitle">
          Distinguishes <code>return-result</code> (coordinator keeps responsibility) from
          <code>transfer-control</code> (scoped task transfer without domain-ownership transfer). Enforces
          depth limits, cycle detection, and non-null grant requirements.
        </p>
      </div>

      <select
        aria-label="Select structured handoff scenario"
        class="ais-select"
        value={store.selectedHandoffId}
        onchange={(e) => (store.selectedHandoffId = (e.currentTarget as HTMLSelectElement).value)}
      >
        {#each store.agentHandoffs as h (h.id)}
          <option value={h.id}>
            {h.id} · {h.fromAgentRevisionRef.entityId} → {h.toAgentRevisionRef.entityId} ({h.returnMode})
          </option>
        {/each}
      </select>
    </div>

    <div class="grid gap-2.5 lg:grid-cols-2">
      <div class="ais-panel-elevated space-y-1">
        <div class="flex flex-wrap items-center justify-between gap-1">
          <strong class="text-slate-200">Handoff Envelope · {store.selectedHandoff.id}</strong>
          <span class="ais-badge ais-badge-agent">{store.selectedHandoff.returnMode}</span>
        </div>
        <div>
          <span class="text-slate-400">From → To:</span>
          <code
            >{store.selectedHandoff.fromAgentRevisionRef.entityId}@{store.selectedHandoff
              .fromAgentRevisionRef.revisionId}</code
          >
          →
          <code
            >{store.selectedHandoff.toAgentRevisionRef.entityId}@{store.selectedHandoff
              .toAgentRevisionRef.revisionId}</code
          >
        </div>
        <div><span class="text-slate-400">Objective:</span> {store.selectedHandoff.objective}</div>
        <div>
          <span class="text-slate-400">Depth &amp; Visited Chain:</span>
          Depth {store.selectedHandoff.currentDelegationDepth} / Max {store.selectedHandoff
            .maxDelegationDepth} · Visited: [{store.selectedHandoff.visitedAgentIds.join(' → ')}]
        </div>
        <div>
          <span class="text-slate-400">Delegated Ops &amp; Grant:</span>
          [{store.selectedHandoff.delegatedOperationIds.join(', ')}] · Grant:
          <code>{store.selectedHandoff.delegatedGrantRef ?? 'null'}</code> · Budget:
          {formatMicrosUsd(store.selectedHandoff.allocatedBudgetMicrosUsd)}
        </div>
      </div>

      <div class="ais-panel-elevated space-y-1.5">
        <div class="flex flex-wrap items-center justify-between gap-1">
          <strong class="text-slate-200">9-Way Intersection &amp; Recursion Verdict</strong>
          <span
            class="ais-badge {store.selectedHandoffValidation.valid
              ? 'ais-badge-verified'
              : 'ais-badge-blocked'}"
          >
            {store.selectedHandoffValidation.valid ? 'Handoff Eligible' : 'Handoff Rejected'}
          </span>
        </div>
        <div>
          <span class="text-slate-400">Active Responsibility Owner:</span>
          <strong>{store.selectedHandoffValidation.responsibilityOwnerId ?? 'Ambiguous'}</strong>
          · Remaining Depth: {store.selectedHandoffValidation.remainingDepth}
          {#if store.selectedHandoffValidation.cycleDetected}
            <span class="ais-badge ais-badge-blocked ml-1">Cycle Detected</span>
          {/if}
        </div>
        <div>
          <span class="text-slate-400">Effective Intersected Operations:</span>
          [{store.selectedHandoffValidation.effectiveDelegatedOperations.join(', ') || 'None'}]
        </div>
        {#if store.selectedHandoffValidation.reasons.length > 0}
          <ul class="list-disc space-y-0.5 pl-4 text-rose-300">
            {#each store.selectedHandoffValidation.reasons as reason (reason)}
              <li>{reason}</li>
            {/each}
          </ul>
        {:else}
          <p class="text-emerald-300">
            Passed workspace isolation, contract match, depth guard, cycle check, budget ceiling,
            and 9-way authority intersection.
          </p>
        {/if}
      </div>
    </div>
  </section>

  <!-- 3. Reusable Role Contract Blueprint Library (Section 15 — 11 Blueprints) -->
  <section class="ais-panel space-y-2.5 text-xs" aria-label="Role Contract Blueprint Library">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="clipboard" size={16} />
          <span>Role Contract Blueprint Library ({store.roleBlueprints.length} Reusable Roles)</span
          >
        </div>
        <p class="ais-panel-subtitle">
          Blueprints define mission defaults, capability categories, and evaluation requirements
          with <code>inheritsExecutionGrants: false</code>.
        </p>
      </div>
    </div>

    <div class="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
      {#each store.roleBlueprints as bp (bp.id)}
        <div class="ais-panel-elevated flex flex-col justify-between gap-2">
          <div>
            <div class="flex flex-wrap items-center justify-between gap-1">
              <strong class="text-slate-100">{bp.name}</strong>
              <span class="ais-badge ais-badge-muted">{AGENT_FAMILY_LABELS[bp.familyRef]}</span>
            </div>
            <p class="mt-1 text-[11px] text-slate-300">{bp.purposeDefault}</p>
            <div class="mt-1 text-[10px] text-slate-400">
              Suggested skills: {bp.suggestedCapabilityIds.join(', ')}
            </div>
          </div>
          <div
            class="flex flex-wrap items-center justify-between gap-1 border-t border-[#2b3c4b]/60 pt-1.5"
          >
            <span class="text-[10px] text-emerald-300">Zero inherited grants</span>
            <button
              type="button"
              class="ais-btn !py-1 !text-[11px]"
              disabled={!store.canOperatorPerform('edit-agent-draft').allowed}
              onclick={() => {
                store.creationMethod = 'role-blueprint';
                store.applyBlueprintToCreationDraft(bp.id);
                store.creationStudioOpen = true;
              }}
            >
              Use Blueprint
            </button>
          </div>
        </div>
      {/each}
    </div>
  </section>
</div>
