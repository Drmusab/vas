<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();
</script>

{#if store.contextMemoryMode === 'integrity'}
  <!-- 1. Multi-Agent Role Context Projections (De-Anchored Critic & Strict Parent Subset) -->
  <section
    class="ais-panel space-y-2.5 text-xs"
    aria-label="Role-Aware Multi-Agent Context Projections"
  >
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="users" size={16} />
          <span>4-Role Council Context Projections (Zero Authority Expansion)</span>
        </div>
        <p class="ais-panel-subtitle">
          Projects role-scoped subsets from CTX-042. De-anchoring the Evidence Critic withholds soft
          rationales to reduce bias while strictly preserving mandatory safety &amp; rights
          evidence.
        </p>
      </div>

      <label class="inline-flex items-center gap-1.5 text-[11px] text-amber-200">
        <input
          type="checkbox"
          checked={store.ctmOmitMandatoryCriticEvidenceSim}
          onchange={(e) =>
            (store.ctmOmitMandatoryCriticEvidenceSim = (
              e.currentTarget as HTMLInputElement
            ).checked)}
        />
        <span>Simulate invalid Critic projection omitting mandatory safety/evidence (CTM-31)</span>
      </label>
    </div>

    <div class="grid gap-2.5 md:grid-cols-2">
      {#each store.activeV24RoleProjections as proj (proj.id)}
        <div class="ais-panel-elevated space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-1">
            <strong class="text-slate-100">{proj.roleLabel}</strong>
            <span class="ais-badge {proj.valid ? 'ais-badge-verified' : 'ais-badge-blocked'}">
              {proj.valid ? `${proj.estimatedTokens.toLocaleString()} tok · Valid` : 'BLOCKED'}
            </span>
          </div>
          <div class="font-mono text-[11px] text-sky-300">
            Agent: {proj.agentRevisionRef} · {proj.includedBlockIds.length} blocks · Expands authority:
            {proj.expandsParentAuthority}
          </div>
          <div class="text-[11px] text-slate-400">
            Withheld: {proj.withheldCategories.join('; ')}
          </div>
          <div class="text-[11px] {proj.valid ? 'text-slate-300' : 'text-rose-300'}">
            {proj.validationNotes.join(' ')}
          </div>
        </div>
      {/each}
    </div>
  </section>

  <!-- 2. Context Firewall, Prompt-Injection Boundary & Cache Invalidation -->
  <div class="grid gap-3 xl:grid-cols-2 text-xs">
    <section
      class="ais-panel space-y-2"
      aria-label="Data-Only Instruction Boundary and Prompt Injection"
    >
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="shield" size={16} />
          <span>Data-Only Instruction Boundary &amp; Firewall Scenarios</span>
        </div>
        <span class="ais-badge ais-badge-approval">Preview / simulated</span>
      </div>

      {#each store.promptInjectionScenarios as sc (sc.id)}
        <div class="ais-panel-elevated space-y-1">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-slate-100">{sc.title}</strong>
            <span class="ais-badge ais-badge-blocked">{sc.gatewayOutcome}</span>
          </div>
          <div class="font-mono text-[11px] text-amber-200">{sc.untrustedPayloadExcerpt}</div>
          <p class="text-[11px] text-slate-300">{sc.explanation}</p>
        </div>
      {/each}
    </section>

    <section
      class="ais-panel space-y-2"
      aria-label="Context Cache Invalidation and Fixture Import Validator"
    >
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="refresh" size={16} />
          <span>Scoped Context Caches &amp; Import Contract Validator</span>
        </div>
      </div>

      <div class="space-y-1.5">
        {#each store.scopedV24Caches as c (c.cacheKey)}
          <div class="ais-panel-elevated flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="font-mono text-[11px] text-slate-200">{c.cacheKey}</div>
              {#if c.invalidationReason}
                <div class="text-[11px] text-amber-200">{c.invalidationReason}</div>
              {/if}
            </div>
            <span
              class="ais-badge {c.status === 'valid-cached'
                ? 'ais-badge-verified'
                : 'ais-badge-blocked'}"
            >
              {c.status}
            </span>
          </div>
        {/each}
      </div>

      <div class="ais-panel-elevated space-y-1.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="text-slate-100">Imported Context Fixture Validator (CTM-39)</strong>
          <div class="flex gap-1">
            <button
              type="button"
              class="ais-btn px-2 py-0.5 text-[11px]"
              onclick={() =>
                store.runContextFixtureImportValidation(store.sampleValidContextImportJson)}
            >
              Validate Valid Fixture
            </button>
            <button
              type="button"
              class="ais-btn ais-btn-danger px-2 py-0.5 text-[11px]"
              onclick={() =>
                store.runContextFixtureImportValidation(
                  store.sampleMalformedSecretContextImportJson,
                )}
            >
              Test Secret / Grant Leak
            </button>
          </div>
        </div>
        {#if store.ctmLastImportValidation}
          <div
            class="rounded border p-2 text-[11px] {store.ctmLastImportValidation.valid
              ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200'
              : 'border-rose-500/40 bg-rose-950/25 text-rose-200'}"
          >
            {store.ctmLastImportValidation.valid
              ? `VALID: ${store.ctmLastImportValidation.packetId} accepted for local draft inspection only.`
              : `REJECTED: ${store.ctmLastImportValidation.errors.join(' · ')}`}
          </div>
        {/if}
      </div>
    </section>
  </div>

  <!-- 3. Section 29 Reference Evaluation Metrics (Simulation Honesty!) -->
  <section class="ais-panel space-y-2 text-xs" aria-label="Context Quality Reference Metrics">
    <div class="ais-panel-header">
      <div class="ais-panel-title">
        <Icon name="chart" size={16} />
        <span>Context Quality Reference Metrics (Section 29 Honesty Boundary)</span>
      </div>
      <span class="ais-badge ais-badge-muted">Uncomputed metrics never fabricated</span>
    </div>
    <div class="grid gap-2 md:grid-cols-3">
      {#each store.v24EvaluationMetrics as met (met.id)}
        <div class="ais-panel-elevated space-y-1">
          <div class="font-semibold text-slate-100">{met.metricName}</div>
          <div class="font-mono text-[11px] text-[#2dd4bf]">{met.valueDisplay}</div>
          <div class="text-[10px] text-slate-400">{met.scopeNote}</div>
        </div>
      {/each}
    </div>
  </section>
{:else}
  <!-- Continuity & Checkpoint Context Recovery Mode (Section 25) -->
  <section class="ais-panel space-y-3 text-xs" aria-label="Checkpoint Context Recovery Inspector">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="refresh" size={16} />
          <span>Checkpoint Context Continuity &amp; Recovery Inspector (Read-Only)</span>
        </div>
        <p class="ais-panel-subtitle">
          Evaluates whether a paused run's ContextSnapshot can be safely rehydrated. Execution
          resume remains owned by Runs &amp; Observability and always requires fresh Governance
          authorization.
        </p>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <label class="text-slate-300" for="ctm-chk-select">Select Run Checkpoint:</label>
      <select
        id="ctm-chk-select"
        class="ais-select"
        value={store.ctmSelectedCheckpointId}
        onchange={(e) =>
          (store.ctmSelectedCheckpointId = (e.currentTarget as HTMLSelectElement).value)}
      >
        {#each store.scopedV24Checkpoints as chk (chk.id)}
          <option value={chk.id}>
            {chk.id} ({chk.sourceRunRef} · extJob={chk.externalJobState} · approval={chk.approvalState})
          </option>
        {/each}
      </select>
    </div>

    {#if store.selectedV24Checkpoint && store.selectedV24CheckpointAssessment}
      {@const chk = store.selectedV24Checkpoint}
      {@const asmt = store.selectedV24CheckpointAssessment}
      <div class="ais-panel-elevated space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="text-slate-100">
            {chk.id} · Snapshot {chk.contextSnapshotRef} · Agent {chk.agentRevisionRef}
          </strong>
          <div class="flex flex-wrap gap-1.5">
            <span
              class="ais-badge {asmt.outcome === 'context-recoverable'
                ? 'ais-badge-verified'
                : asmt.outcome === 'rebuild-required'
                  ? 'ais-badge-approval'
                  : 'ais-badge-blocked'}"
            >
              {asmt.outcome}
            </span>
            {#if asmt.autoRetryProhibited}
              <span class="ais-badge ais-badge-blocked">Auto-Retry Strictly Prohibited</span>
            {/if}
          </div>
        </div>

        <div class="grid gap-2 md:grid-cols-3 text-[11px]">
          <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2">
            <div class="text-slate-400">Last Completed → Pending Step</div>
            <div class="font-mono text-slate-200">
              {chk.lastCompletedStepRef} → {chk.pendingStepRef}
            </div>
          </div>
          <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2">
            <div class="text-slate-400">External Delegated Job State</div>
            <div class="font-mono text-amber-200">{chk.externalJobState}</div>
          </div>
          <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2">
            <div class="text-slate-400">Execution Revalidation Required</div>
            <div class="font-mono text-[#2dd4bf]">
              {asmt.requiresExecutionRevalidation} (via Governance &amp; Runs)
            </div>
          </div>
        </div>

        {#each asmt.findings as f (f)}
          <p class="text-slate-200">{f}</p>
        {/each}
      </div>
    {/if}
  </section>
{/if}
