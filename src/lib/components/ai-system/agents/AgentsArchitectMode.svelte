<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import {
    AGENT_FAMILY_LABELS,
    type AgentDnaLayerId,
    type BindingEligibility,
    type CapabilityMatrixDimension,
    type CapabilityRequirement,
    type SkillLifecycleState,
  } from '$lib/ai-system/domain';
  import {
    ALL_CAPABILITY_MATRIX_DIMENSIONS,
    resolveAgentAvailability,
    resolveAgentRevisionState,
  } from '$lib/ai-system/engines';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  let capBrowserSearch = $state('');
  let capBrowserLifecycle = $state<SkillLifecycleState | 'all'>('all');
  let capBrowserExecKind = $state<string>('all');
  let bindRequirement = $state<CapabilityRequirement>('required');
  let bindDimension = $state<CapabilityMatrixDimension>('review');
  let selectedBindCapId = $state('story-asset-manifest-skill');
  let proposedPolicyId = $state('perm-pol-cand-relaxed');

  const dnaLayers: ReadonlyArray<{ id: AgentDnaLayerId; num: number; label: string }> = [
    { id: 'identity', num: 1, label: 'Identity' },
    { id: 'mission', num: 2, label: 'Mission' },
    { id: 'behavior', num: 3, label: 'Behavior' },
    { id: 'capabilities', num: 4, label: 'Capabilities' },
    { id: 'tools', num: 5, label: 'Tools' },
    { id: 'intelligence', num: 6, label: 'Intelligence' },
    { id: 'context', num: 7, label: 'Context' },
    { id: 'memory', num: 8, label: 'Memory' },
    { id: 'authority', num: 9, label: 'Authority' },
    { id: 'collaboration', num: 10, label: 'Collaboration' },
    { id: 'input', num: 11, label: 'Input' },
    { id: 'output', num: 12, label: 'Output' },
    { id: 'execution', num: 13, label: 'Execution' },
    { id: 'reliability', num: 14, label: 'Reliability' },
  ];

  let revState = $derived(resolveAgentRevisionState(store.selectedAgentRevision));
  let isDraft = $derived(revState === 'draft');
  let availability = $derived(
    resolveAgentAvailability(store.selectedAgent, store.selectedAgentRevision, store.quarantines),
  );
  let canEditDraft = $derived(store.canOperatorPerform('edit-agent-draft').allowed);

  let browsedCapabilities = $derived.by(() => {
    const q = capBrowserSearch.trim().toLowerCase();
    return store.allCapabilityRows
      .filter((row) => {
        if (capBrowserLifecycle !== 'all' && row.lifecycle !== capBrowserLifecycle) return false;
        if (capBrowserExecKind !== 'all' && row.executionKind !== capBrowserExecKind) return false;
        if (!q) return true;
        return row.id.toLowerCase().includes(q) || row.name.toLowerCase().includes(q);
      })
      .slice(0, 12);
  });

  function badgeForBinding(el: BindingEligibility): string {
    if (el === 'eligible') return 'ais-badge-verified';
    if (el === 'prototype' || el === 'certification-required' || el === 'review-required') {
      return 'ais-badge-approval';
    }
    return 'ais-badge-blocked';
  }
</script>

<div class="space-y-3">
  <!-- 1. Agent Identity, Exact Revision & 14-Layer Agent DNA Bar (Sections 12 & 13) -->
  <section class="ais-panel space-y-2.5" aria-label="Agent Architect DNA header">
    <div class="ais-panel-header">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="font-mono text-sm font-bold text-[#a78bfa]">{store.selectedAgent.id}</span>
          <h2 class="text-sm font-bold text-slate-100">{store.selectedAgent.name}</h2>
          <span
            class="ais-badge {revState === 'released'
              ? 'ais-badge-verified'
              : revState === 'under-review'
                ? 'ais-badge-approval'
                : 'ais-badge-muted'}"
          >
            {store.selectedAgentRevision.version} · {revState}
          </span>
          <span
            class="ais-badge {availability === 'enabled'
              ? 'ais-badge-cap'
              : availability === 'quarantined'
                ? 'ais-badge-blocked'
                : 'ais-badge-approval'}"
          >
            Availability: {availability}
          </span>
          <span class="ais-badge ais-badge-ops">
            Creation State: {store.selectedAgentCreationState}
          </span>
        </div>
        <p class="mt-0.5 text-xs text-slate-400">
          Family: {store.selectedAgent.familyRef
            ? AGENT_FAMILY_LABELS[store.selectedAgent.familyRef]
            : store.selectedAgent.taxonomyRole} · Owner: {store.selectedAgent.ownerRef ??
            'AI System'} · Scope: {store.selectedAgent.scope?.kind === 'workspace'
            ? `Workspace (${store.selectedAgent.scope.workspaceId})`
            : 'Shared Definition (workspace invocation still isolated)'} ·Synthetic profile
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
              <option value={rev.id}>
                {rev.version} ({resolveAgentRevisionState(rev)})
              </option>
            {/each}
          </select>
        </label>

        <button
          type="button"
          class="ais-btn ais-btn-primary"
          disabled={!canEditDraft}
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

    <!-- 14-Layer Progressive Agent DNA Strip -->
    <div class="space-y-2">
      <div class="flex flex-wrap items-center gap-1">
        {#each dnaLayers as layer (layer.id)}
          <button
            type="button"
            class="ais-btn !px-2 !py-1 !text-[11px]"
            class:ais-btn-primary={store.expandedDnaLayer === layer.id}
            onclick={() => (store.expandedDnaLayer = layer.id)}
          >
            {layer.num}. {layer.label}
          </button>
        {/each}
      </div>

      <div class="ais-panel-elevated text-xs text-slate-300">
        {#if store.expandedDnaLayer === 'identity'}
          <strong>1. Identity Layer:</strong> ID <code>{store.selectedAgent.id}</code> · Name
          <strong>{store.selectedAgent.name}</strong> · Kind
          <code>{store.selectedAgent.kind ?? store.selectedAgent.executionBacking}</code> · Parent Rev:
          <code>{store.selectedAgentRevision.parentRevisionId ?? 'Root revision'}</code> · Default Released
          Pointer: <code>{store.selectedAgent.defaultReleasedRevisionId ?? 'None'}</code>
        {:else if store.expandedDnaLayer === 'mission'}
          <strong>2. Mission Layer:</strong> Structured Mission Contract
          <code>{store.selectedAgentMission.id}@{store.selectedAgentMission.revisionId}</code> with
          {store.selectedAgentMission.responsibilities.length} responsibilities and
          {store.selectedAgentMission.nonGoals.length} explicit non-goals (non-goals supplement, never
          replace, Governance policies).
        {:else if store.expandedDnaLayer === 'behavior'}
          <strong>3. Behavior &amp; Instructions Layer:</strong> Bound to
          <code>{store.selectedAgentInstruction.id}@{store.selectedAgentInstruction.version}</code> —
          "{store.selectedAgentInstruction.systemDirectiveSummary}" (Prohibitions:
          {store.selectedAgentInstruction.explicitProhibitions.join(' | ')}).
        {:else if store.expandedDnaLayer === 'capabilities'}
          <strong>4. Capabilities Layer:</strong>
          {store.selectedAgentBindings.filter((b) => b.capabilityKind === 'skill').length} referenced
          Skills Map bindings (referenced by ID+revision, never duplicated).
        {:else if store.expandedDnaLayer === 'tools'}
          <strong>5. Tools Layer:</strong>
          {store.selectedAgentBindings.filter((b) => b.capabilityKind === 'tool').length} callable tool
          bindings ({store.selectedAgentBindings
            .filter((b) => b.capabilityKind === 'tool')
            .map((t) => `${t.capabilityRef.entityId}@${t.capabilityRef.revisionId}`)
            .join(', ') || 'None'}).
        {:else if store.expandedDnaLayer === 'intelligence'}
          <strong>6. Intelligence Layer:</strong> Shared ModelPolicy
          <code
            >{store.selectedAgentRevision.modelPolicyRef.entityId}@{store.selectedAgentRevision
              .modelPolicyRef.revisionId}</code
          >
          — {store.selectedAgentModelCompatibility.reasons.join(' ')}
        {:else if store.expandedDnaLayer === 'context'}
          <strong>7. Context Layer:</strong> Shared ContextPolicy
          <code
            >{store.selectedAgentRevision.contextPolicyRef.entityId}@{store.selectedAgentRevision
              .contextPolicyRef.revisionId}</code
          >
          — {store.selectedAgentContextResolution.reasons.join(' ')}
        {:else if store.expandedDnaLayer === 'memory'}
          <strong>8. Memory Layer:</strong> Shared MemoryPolicy
          <code
            >{store.selectedAgentRevision.memoryPolicyRef.entityId}@{store.selectedAgentRevision
              .memoryPolicyRef.revisionId}</code
          >
          ({store.selectedAgentContextResolution.memoryPolicy?.allowedScope ?? 'current-run-only'};
          agent assumptions never auto-persisted).
        {:else if store.expandedDnaLayer === 'authority'}
          <strong>9. Authority Layer:</strong> PermissionPolicy
          <code
            >{store.selectedAgentRevision.permissionPolicyRef.entityId}@{store.selectedAgentRevision
              .permissionPolicyRef.revisionId}</code
          >
          · Default write authority: <code>{store.selectedAgentRevision.defaultWriteAuthority}</code>.
        {:else if store.expandedDnaLayer === 'collaboration'}
          <strong>10. Collaboration Layer:</strong> DelegationPolicy
          <code
            >{store.selectedAgentRevision.delegationPolicyRef?.entityId ??
              'delpol-no-outbound'}@{store.selectedAgentRevision.delegationPolicyRef?.revisionId ??
              'v1.0'}</code
          >
          constrained by 9-way Delegated Authority Intersection.
        {:else if store.expandedDnaLayer === 'input'}
          <strong>11. Input Contract Layer:</strong>
          <code
            >{store.selectedAgentRevision.inputSchemaRef.entityId}@{store.selectedAgentRevision
              .inputSchemaRef.revisionId}</code
          >
          ({store.selectedAgentInputContract?.name ?? 'Unresolved'}) · Required fields: [{store.selectedAgentInputContract?.requiredFields.join(
            ', ',
          ) ?? 'none'}].
        {:else if store.expandedDnaLayer === 'output'}
          <strong>12. Output Contract Layer:</strong>
          <code
            >{store.selectedAgentRevision.outputSchemaRef.entityId}@{store.selectedAgentRevision
              .outputSchemaRef.revisionId}</code
          >
          ({store.selectedAgentOutputContract?.name ?? 'Unresolved'}) · Canonical owner:
          <strong>{store.selectedAgentOutputContract?.canonicalOwnerModule ?? 'Unresolved'}</strong>.
        {:else if store.expandedDnaLayer === 'execution'}
          <strong>13. Execution &amp; Budget Layer:</strong> Shared AgentRunPolicy
          <code
            >{store.selectedAgentRevision.budgetPolicyRef.entityId}@{store.selectedAgentRevision
              .budgetPolicyRef.revisionId}</code
          >
          governed by V20 Budget Governor.
        {:else if store.expandedDnaLayer === 'reliability'}
          <strong>14. Reliability Layer:</strong> Suites [{store.selectedAgentRevision.evaluationSuiteRefs
            .map((s) => `${s.entityId}@${s.revisionId}`)
            .join(', ')}] · Release Gate:
          <strong>{store.readinessByPurpose.release.decision}</strong> (evaluated by Evolution Lab).
        {/if}
      </div>
    </div>
  </section>

  <!-- 2. Structured Mission Contract & Deterministic Mission Linter (Sections 13 & 30) -->
  <section class="ais-panel space-y-2.5" aria-label="Structured Mission Contract and Linter">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="target" size={15} />
          <span>
            Structured Mission Contract ({isDraft
              ? 'Editable Draft'
              : 'Read-Only Immutable Revision'})
          </span>
        </div>
        <p class="ais-panel-subtitle">
          Released revisions cannot be overwritten directly. Draft Undo/Redo modifies uncommitted
          draft state only and never erases approved revisions or governance receipts.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          class="ais-btn"
          disabled={!isDraft ||
            (store.draftMissionHistory.length === 0 && store.draftSnapshotHistory.length === 0)}
          onclick={() => store.undoDraftMission()}
        >
          Undo Draft Edit
        </button>
        <button
          type="button"
          class="ais-btn"
          disabled={!isDraft ||
            (store.draftMissionRedo.length === 0 && store.draftSnapshotRedo.length === 0)}
          onclick={() => store.redoDraftMission()}
        >
          Redo Draft Edit
        </button>
      </div>
    </div>

    <div class="space-y-2 text-xs">
      <div>
        <label for="agt21-mission-purpose" class="font-semibold text-slate-200">
          Mission Purpose
        </label>
        <input
          id="agt21-mission-purpose"
          type="text"
          aria-label="Agent mission text"
          class="ais-input mt-1 w-full"
          readonly={!isDraft || !canEditDraft}
          value={store.selectedAgentRevision.mission}
          onchange={(e) =>
            store.updateSelectedDraftMission((e.currentTarget as HTMLInputElement).value)}
        />
      </div>

      <div class="grid gap-2.5 md:grid-cols-2">
        <div class="ais-panel-elevated space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-1">
            <strong class="text-emerald-300">
              Responsibilities ({store.selectedAgentMission.responsibilities.length})
            </strong>
            <span class="font-mono text-[10px] text-slate-400">
              [{store.selectedAgentMission.responsibilityIds.join(', ')}]
            </span>
          </div>
          {#if isDraft && canEditDraft}
            <textarea
              aria-label="Draft responsibilities (one per line)"
              rows="4"
              class="ais-input w-full"
              value={store.selectedAgentMission.responsibilities.join('\n')}
              onchange={(e) =>
                store.updateSelectedDraftStructuredMission({
                  responsibilitiesText: (e.currentTarget as HTMLTextAreaElement).value,
                })}
            ></textarea>
          {:else}
            <ul class="list-disc space-y-0.5 pl-4 text-slate-300">
              {#each store.selectedAgentMission.responsibilities as resp (resp)}
                <li>{resp}</li>
              {/each}
            </ul>
          {/if}
        </div>

        <div class="ais-panel-elevated space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-1">
            <strong class="text-rose-300">
              Explicit Non-Goals ({store.selectedAgentMission.nonGoals.length})
            </strong>
            <span class="text-[10px] text-slate-400">Supplements Governance policy</span>
          </div>
          {#if isDraft && canEditDraft}
            <textarea
              aria-label="Draft explicit non-goals (one per line)"
              rows="4"
              class="ais-input w-full"
              value={store.selectedAgentMission.nonGoals.join('\n')}
              onchange={(e) =>
                store.updateSelectedDraftStructuredMission({
                  nonGoalsText: (e.currentTarget as HTMLTextAreaElement).value,
                })}
            ></textarea>
          {:else}
            <ul class="list-disc space-y-0.5 pl-4 text-slate-300">
              {#each store.selectedAgentMission.nonGoals as ng (ng)}
                <li>{ng}</li>
              {/each}
            </ul>
          {/if}
        </div>
      </div>

      <div class="grid gap-2 md:grid-cols-3">
        <div class="ais-panel-elevated">
          <strong class="text-slate-200">Quality Requirements</strong>
          <ul class="mt-1 list-disc space-y-0.5 pl-4 text-slate-300">
            {#each store.selectedAgentMission.qualityRequirements as qr (qr)}
              <li>{qr}</li>
            {/each}
          </ul>
        </div>
        <div class="ais-panel-elevated">
          <strong class="text-slate-200">Escalation Conditions</strong>
          <ul class="mt-1 list-disc space-y-0.5 pl-4 text-slate-300">
            {#each store.selectedAgentMission.escalationConditions as esc (esc)}
              <li>{esc}</li>
            {/each}
          </ul>
        </div>
        <div class="ais-panel-elevated">
          <strong class="text-slate-200">Failure Behavior &amp; Domains</strong>
          <ul class="mt-1 list-disc space-y-0.5 pl-4 text-slate-300">
            {#each store.selectedAgentMission.failureBehavior as fb (fb)}
              <li>{fb}</li>
            {/each}
          </ul>
          <div class="mt-1 text-[11px] text-slate-400">
            Domains: {store.selectedAgentMission.applicableDomains.join(', ')}
          </div>
        </div>
      </div>

      <!-- Deterministic Mission Linter & Conflict Diagnostics -->
      <div class="ais-panel-elevated space-y-1.5">
        <div class="flex flex-wrap items-center justify-between gap-1">
          <strong class="text-slate-200">
            Mission Linter &amp; Instruction Conflict Detector
          </strong>
          <span
            class="ais-badge {store.selectedAgentLintDiagnostics.valid
              ? 'ais-badge-verified'
              : 'ais-badge-blocked'}"
          >
            {store.selectedAgentLintDiagnostics.valid
              ? `Valid (${store.selectedAgentLintDiagnostics.findings.length} advisory note(s))`
              : `${store.selectedAgentLintDiagnostics.findings.length} Linter Finding(s)`}
          </span>
        </div>

        {#if store.selectedAgentLintDiagnostics.findings.length === 0}
          <p class="text-[11px] text-emerald-300">
            Zero deterministic mission, instruction, authority-mismatch, or contract ownership
            violations detected.
          </p>
        {:else}
          <div class="space-y-1">
            {#each store.selectedAgentLintDiagnostics.findings as finding (finding.ruleId + finding.field)}
              <div class="rounded border border-[#2b3c4b] bg-[#0f1822] p-2">
                <div class="flex flex-wrap items-center justify-between gap-1">
                  <span class="font-mono font-semibold text-amber-300">
                    {finding.ruleId} · field="{finding.field}"
                  </span>
                  <span
                    class="ais-badge {finding.classification === 'deterministically-invalid'
                      ? 'ais-badge-blocked'
                      : 'ais-badge-approval'}"
                  >
                    {finding.classification}
                  </span>
                </div>
                <p class="mt-0.5 text-slate-200">{finding.message}</p>
                <p class="mt-0.5 text-[11px] text-slate-400">Remediation: {finding.remediation}</p>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    </div>
  </section>

  <!-- 3. Capability Bindings & Skills Map Browser (Section 16) -->
  <section class="ais-panel space-y-2.5" aria-label="Capability Bindings and Preflight">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="sparkles" size={15} />
          <span>
            Capability Bindings (Referenced from Skills &amp; Tools — Never Duplicated)
          </span>
        </div>
        <p class="ais-panel-subtitle">
          A Skills Map static audit score of 100 does not establish runtime readiness. Required
          unavailable capabilities block eligibility; optional ones follow declarative degradation
          rules.
        </p>
      </div>
      <span
        class="ais-badge {store.selectedAgentCapabilityCoverage.allRequiredEligible
          ? 'ais-badge-verified'
          : 'ais-badge-blocked'}"
      >
        {store.selectedAgentCapabilityCoverage.allRequiredEligible
          ? 'Required Coverage Satisfied'
          : `${store.selectedAgentCapabilityCoverage.blockedRequiredBindingIds.length} Required Binding(s) Blocked`}
      </span>
    </div>

    <div class="ais-table-wrap">
      <table class="ais-table">
        <thead>
          <tr>
            <th>Capability Reference</th>
            <th>Kind / Matrix Dim</th>
            <th>Requirement &amp; Rule</th>
            <th>Field Mappings</th>
            <th>Preflight State (Simulated)</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {#each store.selectedAgentBindings as binding (binding.id)}
            {@const assessment = store.selectedAgentBindingAssessments.find(
              (a) => a.bindingId === binding.id,
            )}
            <tr>
              <td>
                <div class="font-mono font-semibold text-[#2dd4bf]">
                  {binding.capabilityRef.entityId}
                </div>
                <div class="font-mono text-[11px] text-slate-400">
                  @{binding.capabilityRef.revisionId}
                </div>
              </td>
              <td>
                <div>{binding.capabilityKind} · {binding.assignmentRole}</div>
                <span class="ais-badge ais-badge-muted mt-0.5">{binding.matrixDimension}</span>
              </td>
              <td>
                <span
                  class="ais-badge {binding.requirement === 'required'
                    ? 'ais-badge-agent'
                    : 'ais-badge-ops'}"
                >
                  {binding.requirement}
                </span>
                <div class="mt-0.5 text-[11px] text-slate-400">
                  Rule: {binding.activationRuleRef?.entityId ?? 'always'} (no eval)
                </div>
              </td>
              <td class="text-[11px] text-slate-300">
                <div>
                  In: {binding.inputMappings
                    .map((m) => `${m.sourcePath.join('.')}→${m.targetPath.join('.')}`)
                    .join(', ')}
                </div>
                <div>
                  Out: {binding.outputMappings
                    .map((m) => `${m.sourcePath.join('.')}→${m.targetPath.join('.')}`)
                    .join(', ')}
                </div>
              </td>
              <td>
                {#if assessment}
                  <span class="ais-badge {badgeForBinding(assessment.eligibility)}">
                    {assessment.eligibility}
                  </span>
                  {#if assessment.degradedModePermitted && assessment.eligibility !== 'eligible'}
                    <span class="ais-badge ais-badge-ops ml-1">Degraded OK</span>
                  {/if}
                  <p class="mt-0.5 max-w-xs text-[11px] text-slate-400">
                    {assessment.findings[0]}
                  </p>
                {/if}
              </td>
              <td>
                <button
                  type="button"
                  class="ais-btn"
                  disabled={!isDraft || !canEditDraft}
                  onclick={() => store.removeCapabilityBindingFromDraft(binding.id)}
                >
                  Unbind
                </button>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <!-- Canonical Capability Binding Browser -->
    <div class="ais-panel-elevated space-y-2 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <strong class="text-slate-200">
          Bind Canonical Skill or Tool from Skills &amp; Tools ({isDraft
            ? 'Draft Ready'
            : 'Branch a draft first to edit bindings'})
        </strong>
        <div class="flex flex-wrap items-center gap-1.5">
          <input
            type="search"
            aria-label="Search Skills and Tools catalog"
            placeholder="Search 306 skills + 4 tools..."
            class="ais-input w-44"
            value={capBrowserSearch}
            oninput={(e) => (capBrowserSearch = (e.currentTarget as HTMLInputElement).value)}
          />
          <select
            aria-label="Filter capability browser by lifecycle"
            class="ais-select"
            value={capBrowserLifecycle}
            onchange={(e) =>
              (capBrowserLifecycle = (e.currentTarget as HTMLSelectElement).value as
                | SkillLifecycleState
                | 'all')}
          >
            <option value="all">All lifecycles</option>
            <option value="released">released</option>
            <option value="prototype">prototype</option>
            <option value="disabled">disabled</option>
            <option value="quarantined">quarantined</option>
          </select>
          <select
            aria-label="Filter capability browser by execution kind"
            class="ais-select"
            value={capBrowserExecKind}
            onchange={(e) => (capBrowserExecKind = (e.currentTarget as HTMLSelectElement).value)}
          >
            <option value="all">All exec kinds</option>
            <option value="llm-assisted">llm-assisted</option>
            <option value="declarative">declarative</option>
            <option value="deterministic-function">deterministic-function</option>
            <option value="external-engine">external-engine</option>
          </select>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <select
          aria-label="Select capability to bind to draft"
          class="ais-select max-w-64"
          value={selectedBindCapId}
          onchange={(e) => (selectedBindCapId = (e.currentTarget as HTMLSelectElement).value)}
        >
          {#each browsedCapabilities as cap (cap.id)}
            <option value={cap.id}>
              {cap.id} ({cap.kind} · {cap.lifecycle} · scripts:{cap.scriptCount} not exposed)
            </option>
          {/each}
        </select>

        <select
          aria-label="Binding requirement mode"
          class="ais-select"
          value={bindRequirement}
          onchange={(e) =>
            (bindRequirement = (e.currentTarget as HTMLSelectElement)
              .value as CapabilityRequirement)}
        >
          <option value="required">required</option>
          <option value="optional">optional (graceful degrade)</option>
        </select>

        <select
          aria-label="Capability matrix dimension"
          class="ais-select"
          value={bindDimension}
          onchange={(e) =>
            (bindDimension = (e.currentTarget as HTMLSelectElement)
              .value as CapabilityMatrixDimension)}
        >
          {#each ALL_CAPABILITY_MATRIX_DIMENSIONS as dim (dim)}
            <option value={dim}>{dim}</option>
          {/each}
        </select>

        <button
          type="button"
          class="ais-btn ais-btn-primary"
          disabled={!isDraft || !canEditDraft}
          onclick={() => {
            const capRev = store.capabilityRevisions.find(
              (c) => c.capabilityId === selectedBindCapId,
            );
            store.addCapabilityBindingToDraft(
              selectedBindCapId,
              capRev?.id ?? 'caprev-unresolved',
              bindRequirement,
              bindDimension,
            );
          }}
        >
          Bind to Draft
        </button>
      </div>
    </div>
  </section>

  <!-- 4. Structured Input/Output Contracts & Governance Policy Proposal (Sections 18 & 21.4) -->
  <div class="grid gap-3 xl:grid-cols-2">
    <section class="ais-panel space-y-2 text-xs" aria-label="Agent Input and Output Contracts">
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="file" size={15} />
          <span>Input &amp; Output Contracts (Section 18)</span>
        </div>
      </div>

      <div class="ais-panel-elevated space-y-1">
        <div class="flex flex-wrap items-center justify-between gap-1">
          <strong class="text-[#38bdf8]">
            Input: {store.selectedAgentInputContract?.name ??
              store.selectedAgentRevision.inputSchemaRef.entityId}
          </strong>
          <span class="font-mono text-[11px] text-slate-400">
            @{store.selectedAgentRevision.inputSchemaRef.revisionId}
          </span>
        </div>
        <div>
          <span class="text-slate-400">Required fields:</span>
          {store.selectedAgentInputContract?.requiredFields.join(', ') ?? 'Unresolved'}
        </div>
        <div>
          <span class="text-slate-400">Accepted resource refs:</span>
          {store.selectedAgentInputContract?.acceptedResourceTypes.join(', ') ?? 'Unresolved'}
        </div>
        <div>
          <span class="text-slate-400">Preconditions:</span>
          {store.selectedAgentInputContract?.preconditions.join('; ') ?? 'None'}
        </div>
      </div>

      <div class="ais-panel-elevated space-y-1">
        <div class="flex flex-wrap items-center justify-between gap-1">
          <strong class="text-[#34d399]">
            Output: {store.selectedAgentOutputContract?.name ??
              store.selectedAgentRevision.outputSchemaRef.entityId}
          </strong>
          <span class="font-mono text-[11px] text-slate-400">
            @{store.selectedAgentRevision.outputSchemaRef.revisionId}
          </span>
        </div>
        <div>
          <span class="text-slate-400">Required fields:</span>
          {store.selectedAgentOutputContract?.requiredFields.join(', ') ?? 'Unresolved'}
        </div>
        <div>
          <span class="text-slate-400">Canonical owner boundary:</span>
          <strong>{store.selectedAgentOutputContract?.canonicalOwnerModule ?? 'Unresolved'}</strong>
        </div>
        <p class="text-[11px] text-amber-200">
          Advisory boundary: A <code>recommend-accept</code> verdict in
          <code>MediaReviewReport</code> is never permission to commit canonical Library registration.
        </p>
      </div>
    </section>

    <section
      class="ais-panel space-y-2 text-xs"
      aria-label="Intelligence compatibility and Governance policy proposals"
    >
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="brain" size={15} />
          <span>Model Compatibility &amp; Governance Policy Routing</span>
        </div>
      </div>

      <div class="ais-panel-elevated space-y-1">
        <div class="flex flex-wrap items-center justify-between gap-1">
          <strong class="text-[#60a5fa]">Shared V20 Model Router Assessment</strong>
          <span
            class="ais-badge {store.selectedAgentModelCompatibility.eligible
              ? 'ais-badge-verified'
              : 'ais-badge-blocked'}"
          >
            {store.selectedAgentModelCompatibility.eligible
              ? 'Compatible Route Found'
              : 'Blocked · No Eligible Route'}
          </span>
        </div>
        <p class="text-slate-300">{store.selectedAgentModelCompatibility.reasons[0]}</p>
        <div class="text-[11px] text-slate-400">
          Mandatory privacy &amp; capability constraints are never relaxed silently.
          <a href="/ai-system/models" class="text-[#60a5fa] underline">Inspect Models workbench</a>
        </div>
      </div>

      <div class="ais-panel-elevated space-y-1.5">
        <strong class="text-slate-200">
          Request Governance Policy Binding Change (Never Self-Approving)
        </strong>
        <p class="text-[11px] text-slate-400">
          Agent Architect cannot broaden effective authority directly or override hard-deny rules;
          proposals route to Governance for human authorization.
        </p>
        <div class="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Select proposed permission policy reference"
            class="ais-select"
            value={proposedPolicyId}
            onchange={(e) => (proposedPolicyId = (e.currentTarget as HTMLSelectElement).value)}
          >
            {#each store.permissionPolicies as pol (pol.id)}
              <option value={pol.id}>{pol.id}@{pol.revisionId} ({pol.name})</option>
            {/each}
          </select>
          <button
            type="button"
            class="ais-btn ais-btn-warn"
            disabled={!store.canOperatorPerform('change-policy-binding').allowed}
            onclick={() =>
              store.proposePolicyChangeForDraft(
                proposedPolicyId,
                `Proposed policy change on ${store.selectedAgent.id} (${store.selectedAgentRevision.version}) routed to Governance.`,
              )}
          >
            Route Policy Proposal to Governance
          </button>
        </div>
      </div>
    </section>
  </div>
</div>
