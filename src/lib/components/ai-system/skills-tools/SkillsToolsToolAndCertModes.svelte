<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { validateDeclaredEffects } from '$lib/ai-system/engines';
  import type { CapabilityReadinessPurpose, FailureCode } from '$lib/ai-system/domain';
  import { aiSystemWorkspace, formatMicrosUsd } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const purposes: ReadonlyArray<{ id: CapabilityReadinessPurpose; label: string }> = [
    { id: 'configuration', label: '1. Configuration' },
    { id: 'evaluation-request', label: '2. Eval Request' },
    { id: 'certification-review', label: '3. Certification Review' },
    { id: 'release', label: '4. Governed Release' },
    { id: 'task-resolution', label: '5. Task Resolution' },
  ];

  let selectedOp = $derived(store.selectedToolOperation);
  let selectedOpEffect = $derived(
    store.capabilityEffectProfiles.find((e) => e.id === selectedOp.effectProfileRef),
  );
  let selectedOpEffectCheck = $derived(validateDeclaredEffects(selectedOpEffect));
</script>

{#if store.skillsWorkbenchMode === 'tool'}
  <!-- TOOL OPERATIONS & MULTI-DIMENSIONAL EFFECT PROFILE MODE (Sections 13 & 14) -->
  <div class="space-y-3" aria-label="Tool Registry and Multi-Dimensional Effect Workbench">
    <section class="ais-panel space-y-2.5">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="wrench" size={16} />
            <span>
              Executable Tool Operation Catalog ({store.toolOperations.length} Registered Operations —
              Never 1,932 Script Files)
            </span>
          </div>
          <p class="ais-panel-subtitle">
            Replaces single-value SideEffectClass and fabricated latency claims with 7 independent
            effect dimensions, explicit idempotency, and truthful cancellation semantics.
          </p>
        </div>
        <span class="ais-badge ais-badge-ops">No fabricated runtime latency stats</span>
      </div>

      <div class="ais-table-wrap">
        <table class="ais-table">
          <thead>
            <tr>
              <th>Operation Name</th>
              <th>Category</th>
              <th>Data Effects</th>
              <th>Network / Transfer</th>
              <th>Cost / Reversibility</th>
              <th>Idempotency / Cancel</th>
              <th>Inspect</th>
            </tr>
          </thead>
          <tbody>
            {#each store.toolOperations as op (op.id)}
              {@const eff = store.capabilityEffectProfiles.find(
                (e) => e.id === op.effectProfileRef,
              )}
              <tr class:is-selected={selectedOp.id === op.id}>
                <td>
                  <div class="font-mono font-semibold text-[#38bdf8]">{op.operationName}</div>
                  <div class="text-[11px] text-slate-400">Rev: {op.toolRevisionRef}</div>
                </td>
                <td>{op.category}</td>
                <td>
                  <div class="flex flex-wrap gap-1">
                    {#each eff?.dataEffects ?? [] as de (de)}
                      <span class="ais-badge ais-badge-muted">{de}</span>
                    {/each}
                  </div>
                </td>
                <td>
                  <span
                    class="ais-badge {eff?.networkAccess === 'unknown'
                      ? 'ais-badge-blocked'
                      : eff?.networkAccess === 'external'
                        ? 'ais-badge-approval'
                        : 'ais-badge-verified'}"
                  >
                    net: {eff?.networkAccess ?? 'unknown'}
                  </span>
                  <div class="mt-0.5 text-[11px] text-slate-400">
                    xfer: {eff?.dataTransfer ?? 'unknown'}
                  </div>
                </td>
                <td>
                  <div>
                    {eff?.costKind ?? 'unknown'} ({formatMicrosUsd(
                      eff?.estimatedUnitMicrosUsd ?? null,
                    )})
                  </div>
                  <div class="text-[11px] text-slate-400">
                    rev: {eff?.reversibility ?? 'unknown'}
                  </div>
                </td>
                <td>
                  <span class="font-mono text-[11px]">{op.idempotency}</span>
                  <div class="text-[11px] text-slate-400">cancel: {op.cancellation}</div>
                </td>
                <td>
                  <button
                    type="button"
                    class="ais-btn py-0.5 px-2 text-[11px]"
                    onclick={() => {
                      store.selectedToolOperationId = op.id;
                      const toolRev = store.capabilityRevisions.find(
                        (r) => r.id === op.toolRevisionRef,
                      );
                      if (toolRev) store.selectCapability(toolRev.capabilityId, toolRev.id);
                    }}
                  >
                    Inspect Op
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    <!-- Selected Tool Operation & 7-Dimension Effect Profile + Retry Safety Simulator -->
    <section class="ais-panel space-y-2.5 text-xs">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="scan" size={16} />
            <span>Tool Operation Inspector · {selectedOp.operationName} ({selectedOp.id})</span>
          </div>
          <p class="ais-panel-subtitle">
            Entry Point: <span class="font-mono"
              >{selectedOp.entryPointRef ?? 'NONE (Unregistered)'}</span
            >
            · Provider Ref:
            <span class="font-mono">{selectedOp.providerAdapterRef ?? 'local-sandbox'}</span>
            · Timeout: {selectedOp.timeoutMs
              ? `${selectedOp.timeoutMs} ms (configured ceiling)`
              : 'unspecified'}
          </p>
        </div>
        <span
          class="ais-badge {selectedOpEffectCheck.validForQualification
            ? 'ais-badge-verified'
            : 'ais-badge-blocked'}"
        >
          Effect Envelope: {selectedOpEffectCheck.outcome}
        </span>
      </div>

      {#if selectedOpEffect}
        <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div class="ais-panel-elevated">
            <div class="text-slate-400">1. Data / State Effects</div>
            <strong class="text-slate-100">{selectedOpEffect.dataEffects.join(', ')}</strong>
          </div>
          <div class="ais-panel-elevated">
            <div class="text-slate-400">2. Network Access</div>
            <strong class="text-slate-100">
              {selectedOpEffect.networkAccess}
              ({selectedOpEffect.destinationRefs.join(', ') || 'no remote dest'})
            </strong>
          </div>
          <div class="ais-panel-elevated">
            <div class="text-slate-400">3. Data Transfer</div>
            <strong class="text-slate-100">{selectedOpEffect.dataTransfer}</strong>
          </div>
          <div class="ais-panel-elevated">
            <div class="text-slate-400">4. Financial Effect</div>
            <strong class="text-slate-100">
              {selectedOpEffect.costKind} ({formatMicrosUsd(
                selectedOpEffect.estimatedUnitMicrosUsd,
              )})
            </strong>
          </div>
          <div class="ais-panel-elevated">
            <div class="text-slate-400">5. Reversibility</div>
            <strong class="text-slate-100">{selectedOpEffect.reversibility}</strong>
          </div>
          <div class="ais-panel-elevated">
            <div class="text-slate-400">6. Credential Reference</div>
            <strong class="font-mono text-[11px] text-slate-100">
              {selectedOpEffect.credentialRequirementRefs.join(', ') || 'none (zero raw keys)'}
            </strong>
          </div>
          <div class="ais-panel-elevated sm:col-span-2">
            <div class="text-slate-400">7. Authorized Resource Scope &amp; Permissions</div>
            <strong class="text-slate-100">
              Scopes: [{selectedOpEffect.authorizedResourceScopes.join(', ')}] · Perms: [{selectedOpEffect.requiredPermissionRefs.join(
                ', ',
              )}]
            </strong>
          </div>
        </div>
      {/if}

      <!-- Consequential Non-Idempotent Retry & Cancellation Guard (Section 14 & SKT-18) -->
      <div class="ais-panel-elevated space-y-1.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="text-slate-100">
            Retry &amp; Cancellation Safety Guard (Simulated Failure Outcome)
          </strong>
          <div class="flex items-center gap-1.5">
            <span class="text-slate-400">Failure Code:</span>
            <select
              aria-label="Select simulated tool failure code"
              class="ais-select"
              value={store.simulatedToolFailureCode}
              onchange={(e) =>
                (store.simulatedToolFailureCode = (e.currentTarget as HTMLSelectElement)
                  .value as FailureCode)}
            >
              <option value="unknown_outcome">unknown_outcome (Uncertain external result)</option>
              <option value="timeout">timeout</option>
              <option value="dependency_unavailable">dependency_unavailable</option>
            </select>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span
            class="ais-badge {store.selectedToolRetryAssessment.autoRetryPermitted
              ? 'ais-badge-verified'
              : 'ais-badge-blocked'}"
          >
            {store.selectedToolRetryAssessment.autoRetryPermitted
              ? 'Bounded Auto-Retry Eligible'
              : 'Auto-Retry Strictly Prohibited'}
          </span>
          <span class="text-slate-200">{store.selectedToolRetryAssessment.reason}</span>
        </div>
        <div class="text-[11px] text-amber-300">
          Cancellation Posture: {store.selectedToolRetryAssessment.cancellationTruth}
        </div>
      </div>
    </section>
  </div>
{:else}
  <!-- CERTIFICATION PASSPORT & 10-CHECKPOINT READINESS MODE (Section 15) -->
  <div class="space-y-3" aria-label="Scoped Certification Passport and Readiness Workbench">
    <section class="ais-panel space-y-2.5 text-xs">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="shield" size={16} />
            <span>
              10-Checkpoint Qualification Passport · {store.selectedCapabilityDefinition.id}@{store
                .selectedCapabilityRevision.version}
            </span>
          </div>
          <p class="ais-panel-subtitle">
            Replaces aggregate readiness percentages (e.g., "Readiness: 62%") with purpose-scoped
            mandatory checkpoint evaluation. Certification never grants task-specific execution
            authorization.
          </p>
        </div>
        <span
          class="ais-badge {store.selectedCapabilityReadinessV22.decision === 'eligible'
            ? 'ais-badge-verified'
            : store.selectedCapabilityReadinessV22.decision === 'review-required'
              ? 'ais-badge-approval'
              : 'ais-badge-blocked'}"
        >
          {store.capabilityReadinessPurpose}: {store.selectedCapabilityReadinessV22.decision.toUpperCase()}
        </span>
      </div>

      <!-- 5 Purpose Selector -->
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="text-slate-400">Evaluation Purpose:</span>
        {#each purposes as p (p.id)}
          <button
            type="button"
            class="skt22-mode-btn"
            aria-pressed={store.capabilityReadinessPurpose === p.id}
            onclick={() => (store.capabilityReadinessPurpose = p.id)}
          >
            {p.label}
          </button>
        {/each}
      </div>

      <!-- 10 Checkpoints Table -->
      <div class="ais-table-wrap">
        <table class="ais-table">
          <thead>
            <tr>
              <th>Checkpoint</th>
              <th>Mandatory</th>
              <th>Outcome</th>
              <th>Explanation &amp; Limitations</th>
              <th>Review Owner / Remediation</th>
            </tr>
          </thead>
          <tbody>
            {#each store.selectedCapabilityReadinessV22.checks as chk (chk.id)}
              <tr>
                <td class="font-semibold text-slate-200">{chk.label}</td>
                <td>{chk.mandatory ? 'Mandatory' : 'Conditional'}</td>
                <td>
                  <span
                    class="ais-badge {chk.outcome === 'pass'
                      ? 'ais-badge-verified'
                      : chk.outcome === 'not-applicable'
                        ? 'ais-badge-muted'
                        : chk.outcome === 'warn'
                          ? 'ais-badge-approval'
                          : 'ais-badge-blocked'}"
                  >
                    {chk.outcome}
                  </span>
                </td>
                <td>
                  <div class="text-slate-200">{chk.reason}</div>
                  <div class="text-[11px] text-slate-400">Limitation: {chk.limitations}</div>
                </td>
                <td>
                  <div class="text-slate-300">{chk.reviewOwner}</div>
                  {#if chk.remediation}
                    <div class="text-[11px] text-amber-300">{chk.remediation}</div>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    <!-- Scoped Certification Record & Non-Editable Evidence Ledger (Sections 15.3 & 15.4) -->
    <section class="ais-panel space-y-2.5 text-xs">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="check" size={16} />
            <span>
              Scoped Certification &amp; Traceable Evidence Ledger ({store
                .selectedCapabilityCertificationV22.status})
            </span>
          </div>
          <p class="ais-panel-subtitle">
            {store.selectedCapabilityCertificationV22.reasons.join(' ')}
          </p>
        </div>
      </div>

      {#if store.selectedCapabilityCertificationV22.activeCertification}
        {@const cert = store.selectedCapabilityCertificationV22.activeCertification}
        <div class="grid gap-2 md:grid-cols-3">
          <div class="ais-panel-elevated space-y-1">
            <strong class="text-[#2dd4bf]">Certified Modality &amp; Runtime Scope</strong>
            <div>
              Supported Inputs: <strong>{cert.scope.supportedInputTypes.join(', ')}</strong>
            </div>
            <div>Approved Runtimes: <strong>{cert.scope.runtimeScopeRefs.join(', ')}</strong></div>
            <div>
              Model Classes: <strong
                >{cert.scope.modelClassRefs.join(', ') || 'deterministic'}</strong
              >
            </div>
          </div>
          <div class="ais-panel-elevated space-y-1">
            <strong class="text-slate-100">Allowed Consumers &amp; Validity</strong>
            <div>Consumers: {cert.scope.allowedConsumerRefs.join(', ')}</div>
            <div>Valid Until: <span class="font-mono">{cert.validUntil ?? 'unbounded'}</span></div>
            <div>
              Origin: <span class="ais-badge ais-badge-approval">{cert.evidenceOrigin}</span>
            </div>
          </div>
          <div class="ais-panel-elevated space-y-1">
            <strong class="text-amber-300">Explicit Scope Limitations</strong>
            {#each cert.scope.limitations as lim (lim)}
              <p class="text-slate-300">• {lim}</p>
            {/each}
          </div>
        </div>
      {/if}

      <div class="ais-panel-elevated space-y-1.5">
        <strong class="text-slate-100">
          Certification Evidence Ledger (Read-Only Traceable Receipts — Never Badge-Toggled)
        </strong>
        {#each store.certificationEvidenceLedger.filter((e) => e.capabilityRevisionRef === store.selectedCapabilityRevision.id) as led (led.id)}
          <div
            class="flex flex-wrap items-center justify-between gap-2 rounded border border-[#2b3c4b]/70 bg-[#0b1118] px-2.5 py-1.5"
          >
            <div>
              <span class="font-mono font-semibold text-[#2dd4bf]">{led.id}</span>
              <span class="ml-1 font-semibold text-slate-200">[{led.category}]</span>
              <span class="ml-1 text-slate-300">{led.summary}</span>
            </div>
            <span class="text-[11px] text-slate-400">{led.reviewerOrSource} · {led.outcome}</span>
          </div>
        {:else}
          <p class="text-slate-400">
            No certification evidence receipts recorded for exact revision
            <span class="font-mono">{store.selectedCapabilityRevision.id}</span>
            (certifications are never inherited when branching a new revision).
          </p>
        {/each}
      </div>
    </section>
  </div>
{/if}
