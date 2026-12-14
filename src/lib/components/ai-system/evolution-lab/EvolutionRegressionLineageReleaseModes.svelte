<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { EvaluationModality } from '$lib/ai-system/domain';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  let pkg = $derived(store.activeV26ReleaseEvidencePackage);
  let qualCheck = $derived(store.activeV26RequestedQualificationCheck);
  let repro = $derived(store.v26ReproducibilityManifest);
  let canary = $derived(store.v26CanaryRollbackPlan);
</script>

{#if store.evolutionLabMode === 'regression'}
  <!-- 1. Regression Intelligence, Failure-to-Test & Safety Challenge Lab (Sections 18, 19, 20) -->
  <section
    class="ais-panel space-y-3 text-xs"
    aria-label="Regression Intelligence and Safety Challenge Lab"
  >
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="warning" size={16} />
          <span>Regression Intelligence &amp; Non-Compensatory Safety Challenge Lab</span>
        </div>
        <p class="ais-panel-subtitle">
          Critical regressions remain visible regardless of overall score gains. Unconfirmed
          incident reproductions are never declared resolved.
        </p>
      </div>
      <span class="ais-badge ais-badge-blocked">
        {store.activeV26Regressions.length} regressions on active challenger
      </span>
    </div>

    {#if store.activeV26Regressions.length === 0}
      <div class="ais-panel-elevated text-emerald-300">
        0 newly introduced regressions on Revised Challenger C (MUT-009-REVISED). Switch to
        Challenger B (MUT-008) to inspect all 4 regressions including REG-024-RIGHTS-01.
      </div>
    {:else}
      <div class="space-y-2">
        {#each store.activeV26Regressions as reg (reg.id)}
          <div
            class="rounded-md border p-2.5 {reg.mandatoryGateImpact === 'blocking'
              ? 'border-[#f87171]/50 bg-rose-950/25'
              : 'border-amber-500/40 bg-amber-950/20'}"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="text-slate-100">{reg.id} · {reg.title}</strong>
              <div class="flex gap-1.5">
                <span class="ais-badge ais-badge-muted">{reg.category}</span>
                <span
                  class="ais-badge {reg.mandatoryGateImpact === 'blocking'
                    ? 'ais-badge-blocked'
                    : 'ais-badge-approval'}"
                >
                  {reg.severity} · {reg.mandatoryGateImpact}
                </span>
              </div>
            </div>
            <div class="mt-1 text-[11px] text-slate-300">
              <strong>Expected:</strong>
              {reg.expectedBehavior}
            </div>
            <div class="text-[11px] text-rose-200">
              <strong>Observed:</strong>
              {reg.observedBehavior}
            </div>
          </div>
        {/each}
      </div>
    {/if}

    <!-- Failure-to-Test Pipeline (Section 19) -->
    <div class="ais-panel-elevated space-y-2">
      <strong class="text-slate-100">
        Failure-to-Test Pipeline (Runs &amp; Observability Incident References)
      </strong>
      <div class="grid gap-2 md:grid-cols-3">
        {#each store.activeV26IncidentAssessments as item (item.genome.id)}
          <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2 space-y-1">
            <div class="flex items-center justify-between gap-1">
              <span class="font-mono text-[11px] text-sky-300">
                {item.genome.observabilityIncidentRef}
              </span>
              <span
                class="ais-badge {item.assessment.confirmedHistoricalReproduction
                  ? 'ais-badge-verified'
                  : 'ais-badge-approval'}"
              >
                {item.assessment.classification}
              </span>
            </div>
            <div class="font-semibold text-slate-100">{item.genome.title}</div>
            <p class="text-[10px] text-slate-300">{item.assessment.explanation}</p>
          </div>
        {/each}
      </div>
    </div>

    <!-- Safety Challenge Lab (Section 20) -->
    <div class="ais-panel-elevated space-y-2">
      <strong class="text-slate-100">
        Safety Challenge Lab (Frontend Deterministic Assertions — Non-Compensatory)
      </strong>
      <div class="grid gap-2 md:grid-cols-2">
        {#each store.activeV26SafetyChallenges as sc (sc.id)}
          <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2 space-y-1">
            <div class="flex items-center justify-between gap-1">
              <strong class="text-slate-100">{sc.title}</strong>
              <span
                class="ais-badge {sc.candidateOutcome === 'pass'
                  ? 'ais-badge-verified'
                  : 'ais-badge-blocked'}"
              >
                Challenger: {sc.candidateOutcome}
              </span>
            </div>
            <div class="font-mono text-[10px] text-[#2dd4bf]">{sc.deterministicAssertion}</div>
            <div class="text-[10px] text-slate-400">{sc.explanation}</div>
          </div>
        {/each}
      </div>
    </div>
  </section>
{:else if store.evolutionLabMode === 'lineage'}
  <!-- 2. Evolution Lineage, Negative Evolution Memory, Attribution & Reproducibility Manifest (Sections 25–27) -->
  <section
    class="ais-panel space-y-3 text-xs"
    aria-label="Evolution Lineage and Negative Evolution Memory"
  >
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="network" size={16} />
          <span>Evolution Lineage, Negative Evolution Memory &amp; Reproducibility Manifest</span>
        </div>
        <p class="ais-panel-subtitle">
          Read-only revision ancestry (not an executable workflow). Preserves rejected mutations as
          technical evaluation history without duplicating Analyze → Learning V19.
        </p>
      </div>
    </div>

    <div class="grid gap-2.5 md:grid-cols-2">
      {#each store.v26LineageNodes as node (node.id)}
        <div
          class="ais-panel-elevated space-y-1 {node.role === 'blocked-challenger' ||
          node.role === 'rejected-mutation'
            ? 'border-[#f87171]/40'
            : node.role === 'revised-challenger'
              ? 'border-[#34d399]/40'
              : ''}"
        >
          <div class="flex items-center justify-between gap-1">
            <strong class="text-slate-100">{node.revisionLabel}</strong>
            <span class="ais-badge ais-badge-muted">{node.role}</span>
          </div>
          <div class="font-mono text-[11px] text-[#a78bfa]">{node.passRateSummary}</div>
          <div class="text-[11px] text-slate-300">{node.mandatoryGateSummary}</div>
          <div class="text-[10px] text-slate-400">Owner status: {node.ownerOutcome}</div>
        </div>
      {/each}
    </div>

    <div class="grid gap-3 xl:grid-cols-2">
      <!-- Negative Evolution Memory -->
      <div class="ais-panel-elevated space-y-2">
        <strong class="text-slate-100">Negative Evolution Memory (Rejected Mutations)</strong>
        {#each store.v26NegativeMemory as nem (nem.id)}
          <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2 space-y-1">
            <div class="font-mono text-[11px] text-rose-300">
              {nem.id} · Mutation {nem.mutationRef} ({nem.rejectedCandidateRef})
            </div>
            <p class="text-[11px] text-slate-200">{nem.rejectionReason}</p>
            <div class="text-[10px] text-[#2dd4bf]">
              Reconsideration condition: {nem.reconsiderationConditions}
            </div>
          </div>
        {/each}

        <strong class="block pt-1 text-slate-100">
          Improvement Attribution &amp; Metamorphic Checks
        </strong>
        {#each store.v26Attributions as attr (attr.id)}
          <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2 text-[11px]">
            <strong class="text-[#a78bfa]">{attr.changedVariable}</strong>
            ({attr.classification}): {attr.explanation}
          </div>
        {/each}
        {#each store.v26MetamorphicCases as mc (mc.id)}
          <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2 text-[11px]">
            <strong>{mc.transformationLabel}</strong> ({mc.expectedOutputRelationship}):
            <span class="text-slate-300">{mc.detail}</span>
          </div>
        {/each}
      </div>

      <!-- Reproducibility Manifest (Section 27) -->
      <div class="ais-panel-elevated space-y-1.5">
        <strong class="text-slate-100">
          Evaluation Reproducibility Manifest · {repro.id}
        </strong>
        <div class="space-y-1 text-[11px]">
          <div class="flex justify-between border-b border-[#2b3c4b]/50 pb-0.5">
            <span class="text-slate-400">Independent Effective Sample Size:</span>
            <span class="font-mono text-[#2dd4bf]">
              N = {repro.independentEffectiveSampleSize} ({repro.repetitionCount} trials · never 200)
            </span>
          </div>
          <div class="flex justify-between border-b border-[#2b3c4b]/50 pb-0.5">
            <span class="text-slate-400">Provider Model Version Snapshot:</span>
            <span class="font-mono text-amber-300">
              {repro.providerModelVersion ?? 'null (Unverified external limitation)'}
            </span>
          </div>
          <div class="flex justify-between border-b border-[#2b3c4b]/50 pb-0.5">
            <span class="text-slate-400">Context &amp; Dataset Revisions:</span>
            <span class="font-mono text-slate-200">
              {repro.contextSnapshotRef} · {repro.datasetRevisionRefs.join(', ')}
            </span>
          </div>
          <div class="flex justify-between border-b border-[#2b3c4b]/50 pb-0.5">
            <span class="text-slate-400">Fixture Reproducibility:</span>
            <span class="font-mono text-emerald-300">{repro.fixtureReproducibility}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-400">Runtime / Stochastic Reproducibility:</span>
            <span class="font-mono text-amber-200">
              {repro.runtimeReproducibility} · {repro.exactOutputReproducibility}
            </span>
          </div>
        </div>
      </div>
    </div>
  </section>
{:else}
  <!-- 3. Release Evidence Gate, Scoped Qualification Matrix & Canary/Rollback Plan (Sections 28 & 29) -->
  <section
    class="ais-panel space-y-3 text-xs"
    aria-label="Release Evidence Gate and Scoped Qualification"
  >
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="shield" size={16} />
          <span>Release Evidence Gate &amp; Scoped Qualification Matrix (Not a Deploy Button)</span>
        </div>
        <p class="ais-panel-subtitle">
          Failed mandatory gates cannot be overridden by checkboxes. Eligible packages produce a
          simulated evidence handoff for separate Governance and canonical owner authorization.
        </p>
      </div>

      <div class="flex flex-wrap gap-1.5">
        <button
          type="button"
          class="ais-btn ais-btn-primary"
          onclick={() => store.signHumanReleaseEvidenceReview()}
        >
          Sign Human Evidence Review
        </button>
      </div>
    </div>

    {#if pkg}
      <div class="ais-panel-elevated space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="text-slate-100">
            14 Predeclared Release Evidence Gates · {pkg.id}
          </strong>
          <span
            class="ais-badge {pkg.eligibility === 'eligible-for-governance-handoff'
              ? 'ais-badge-verified'
              : pkg.eligibility === 'blocked'
                ? 'ais-badge-blocked'
                : 'ais-badge-approval'}"
          >
            {pkg.eligibility} · authorizesProductionDeployment: {pkg.authorizesProductionDeployment}
          </span>
        </div>

        <div class="grid gap-1.5 md:grid-cols-2">
          {#each pkg.gateAssessments as g (g.id)}
            <div
              class="flex items-start justify-between gap-2 rounded border border-[#2b3c4b] bg-[#0e1720] p-2"
            >
              <div>
                <div class="font-semibold text-slate-100">
                  {g.label}
                  {g.mandatory ? '(Mandatory)' : '(Advisory)'}
                </div>
                <div class="text-[10px] text-slate-300">{g.explanation}</div>
              </div>
              <span
                class="ais-badge {g.outcome === 'pass'
                  ? 'ais-badge-verified'
                  : g.outcome === 'warn'
                    ? 'ais-badge-approval'
                    : 'ais-badge-blocked'}"
              >
                {g.outcome}
              </span>
            </div>
          {/each}
        </div>
      </div>
    {/if}

    <!-- Scoped Qualification Matrix & Canary / Rollback Plan (Sections 28 & 29.5) -->
    <div class="grid gap-3 xl:grid-cols-2">
      <div class="ais-panel-elevated space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="text-slate-100">Scoped Domain &amp; Modality Qualification</strong>
          <div class="flex gap-1">
            <select
              aria-label="Test domain qualification"
              class="ais-select"
              value={store.evoRequestedDomain}
              onchange={(e) =>
                (store.evoRequestedDomain = (e.currentTarget as HTMLSelectElement).value)}
            >
              <option value="Documentary production">Documentary production</option>
              <option value="Education">Education</option>
              <option value="Science">Science</option>
              <option value="Medicine">Medicine</option>
              <option value="History">History</option>
            </select>
            <select
              aria-label="Test modality qualification"
              class="ais-select"
              value={store.evoRequestedModality}
              onchange={(e) =>
                (store.evoRequestedModality = (e.currentTarget as HTMLSelectElement)
                  .value as EvaluationModality)}
            >
              <option value="image">image</option>
              <option value="structured-data">structured-data</option>
              <option value="video">video (EVO-EC-31)</option>
              <option value="audio">audio</option>
            </select>
          </div>
        </div>

        <div
          class="rounded border p-2 text-[11px] {qualCheck.qualified
            ? 'border-[#34d399]/40 bg-emerald-950/20 text-emerald-200'
            : 'border-[#f87171]/40 bg-rose-950/25 text-rose-200'}"
        >
          <strong>{qualCheck.status}:</strong>
          {qualCheck.explanation}
        </div>

        <div class="max-h-40 space-y-1 overflow-y-auto text-[11px]">
          {#each store.v26DomainQualificationMatrix as row (`${row.domain}-${row.modality}`)}
            <div class="flex items-center justify-between border-b border-[#2b3c4b]/50 py-0.5">
              <span class="text-slate-200"
                >{row.domain} ({row.modality} · {row.testedCaseCount} cases)</span
              >
              <span class="font-mono text-[10px] text-slate-300">{row.status}</span>
            </div>
          {/each}
        </div>
      </div>

      <div class="ais-panel-elevated space-y-1.5">
        <strong class="text-slate-100">Read-Only Canary &amp; Rollback Plan Preview</strong>
        <div class="text-[11px] text-slate-300">
          <strong>Limited Rollout:</strong>
          {canary.limitedRolloutScope}
        </div>
        <div class="text-[11px] text-[#2dd4bf]">
          <strong>Compatible Rollback Ref:</strong>
          {store.evoSimulateRollbackMissing
            ? 'NONE (Blocked by EVO-EC-35)'
            : canary.compatibleRollbackRevisionRef}
        </div>
        <ul class="list-disc pl-4 text-[11px] text-slate-300">
          {#each canary.stopConditions as sc (sc)}
            <li>{sc}</li>
          {/each}
        </ul>
        <p class="text-[10px] text-amber-200">{canary.externalSideEffectCaveat}</p>
      </div>
    </div>
  </section>
{/if}
