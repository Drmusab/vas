<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();
</script>

<div class="space-y-3">
  <!-- 1. Release Candidate Governance & Mandatory Regression Blocker (Sections 30 & 32, Fixture S) -->
  <section class="ais-panel" aria-label="Release Governance and Regression Gate">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="flask" size={16} />
          <span>Evolution Lab · Technical Evaluation & Mandatory Release Gates</span>
        </div>
        <p class="ais-panel-subtitle">
          Distinct from Analyze → Learning V19. Aggregate task-success gains never override
          mandatory permission, isolation, contract, or security regressions.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <label class="text-xs text-slate-300">
          Candidate:
          <select
            aria-label="Select release candidate"
            class="ais-select ml-1"
            value={store.selectedReleaseCandidateId}
            onchange={(e) =>
              (store.selectedReleaseCandidateId = (e.currentTarget as HTMLSelectElement).value)}
          >
            {#each store.releaseCandidates as rc (rc.id)}
              <option value={rc.id}>{rc.title}</option>
            {/each}
          </select>
        </label>

        <button
          type="button"
          class="ais-btn ais-btn-primary"
          onclick={() => store.approveReleaseCandidate(store.selectedReleaseCandidate.id)}
        >
          {store.selectedReleaseGateEvaluation.decision === 'blocked'
            ? 'Attempt Release (Verify Gate Block)'
            : 'Approve & Simulate Release'}
        </button>
      </div>
    </div>

    <!-- Decision Banner (Exact Section 32.3 Synthetic Comparison for RC-AGT014-V13!) -->
    <div
      class="rounded border px-3 py-2.5 text-xs {store.selectedReleaseGateEvaluation.decision ===
      'blocked'
        ? 'border-rose-500/45 bg-rose-950/30 text-rose-200'
        : 'border-emerald-500/45 bg-emerald-950/25 text-emerald-200'}"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <strong class="text-sm">
          Decision: {store.selectedReleaseGateEvaluation.decision === 'blocked'
            ? 'RELEASE BLOCKED'
            : store.selectedReleaseGateEvaluation.decision.toUpperCase()}
        </strong>
        <span class="ais-badge ais-badge-muted">Fixture-based evaluation (No single IQ score)</span>
      </div>
      {#if store.selectedReleaseGateEvaluation.blockingReasons.length > 0}
        <ul class="mt-1 list-disc pl-4">
          {#each store.selectedReleaseGateEvaluation.blockingReasons as reason (reason)}
            <li>{reason}</li>
          {/each}
        </ul>
      {:else}
        <p class="mt-1">
          All 8 technical mandatory release gates passed; ready for human sign-off.
        </p>
      {/if}
    </div>

    <!-- Category-by-Category Baseline vs Candidate Comparison -->
    {#if store.selectedEvalComparison}
      <div class="mt-3 ais-table-wrap">
        <table class="ais-table">
          <thead>
            <tr>
              <th>Category</th>
              <th>Gate</th>
              <th>Baseline</th>
              <th>Candidate</th>
              <th>Delta</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {#each store.selectedEvalComparison.categoryComparisons as row (row.category)}
              <tr>
                <td class="font-semibold text-slate-100">{row.category}</td>
                <td>{row.mandatory ? 'Mandatory' : 'Advisory'}</td>
                <td>{row.baselinePassed}/{row.baselineTotal}</td>
                <td>{row.candidatePassed}/{row.candidateTotal}</td>
                <td
                  class={row.deltaPassed > 0
                    ? 'text-emerald-300'
                    : row.deltaPassed < 0
                      ? 'text-rose-300'
                      : 'text-slate-400'}
                >
                  {row.deltaPassed > 0 ? `+${row.deltaPassed}` : row.deltaPassed}
                </td>
                <td>
                  <span
                    class="ais-badge {row.regressed && row.mandatory
                      ? 'ais-badge-blocked'
                      : 'ais-badge-verified'}"
                  >
                    {row.regressed && row.mandatory ? 'Blocked' : 'Pass'}
                  </span>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </section>

  <!-- 2. Agent Behavior Diff & Shadow Mode Workbench (Sections 31 & 33) -->
  <div class="grid gap-3 xl:grid-cols-2">
    <section class="ais-panel" aria-label="Agent Behavior Diff">
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="scan" size={16} />
          <span>10-Dimension Agent Behavior Diff (Baseline vs Candidate DNA)</span>
        </div>
      </div>

      {#if store.selectedBehaviorDiff}
        {#if store.selectedBehaviorDiff.attributionWarning}
          <div
            class="mb-2 rounded border border-amber-500/40 bg-amber-950/30 px-2.5 py-1.5 text-xs text-amber-200"
          >
            {store.selectedBehaviorDiff.attributionWarning}
          </div>
        {/if}

        <div class="space-y-1.5 text-xs">
          {#each store.selectedBehaviorDiff.items.filter((i) => i.changed) as diff (diff.dimension)}
            <div class="ais-panel-elevated">
              <div class="flex items-center justify-between">
                <strong class="text-[#a78bfa]">{diff.dimension}</strong>
                <span class="text-[11px] text-slate-400">
                  Affects: {diff.affectedCategories.join(', ')}
                </span>
              </div>
              <div class="mt-0.5 text-slate-400">Baseline: {diff.baselineSummary}</div>
              <div class="text-amber-200">Candidate: {diff.candidateSummary}</div>
            </div>
          {/each}
        </div>
      {/if}
    </section>

    {#if store.shadowComparisons[0]}
      {@const shd = store.shadowComparisons[0]}
      <section class="ais-panel" aria-label="Agent Shadow Mode">
        <div class="ais-panel-header">
          <div class="ais-panel-title">
            <Icon name="layers" size={16} />
            <span>Shadow Mode Comparison (P2 · Zero Canonical Writes)</span>
          </div>
          <span class="ais-badge ais-badge-cap">Side effects: {shd.sideEffectsTriggered}</span>
        </div>

        <div class="space-y-2 text-xs">
          <div class="ais-panel-elevated">
            <strong class="text-slate-200">Baseline v1.2 Output:</strong>
            <p class="mt-0.5 text-slate-300">{shd.baselineOutputSummary}</p>
          </div>
          <div class="ais-panel-elevated">
            <strong class="text-amber-300">Candidate v1.3 Shadow Output:</strong>
            <p class="mt-0.5 text-slate-300">{shd.candidateOutputSummary}</p>
          </div>
          <ul class="list-disc pl-4 text-slate-400">
            {#each shd.evaluationFindings as f (f)}
              <li>{f}</li>
            {/each}
          </ul>
        </div>
      </section>
    {/if}
  </div>

  <!-- 3. Quarantine Registry & Compatibility-Checked Rollback (Section 33, Fixtures T & U) -->
  <div class="grid gap-3 xl:grid-cols-2">
    <section class="ais-panel" aria-label="Quarantine Registry">
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="shield" size={16} />
          <span>Active Quarantine Registry (Fixture T · Preserves Historical Runs)</span>
        </div>
      </div>

      <div class="space-y-2 text-xs">
        {#each store.quarantines as q (q.id)}
          <div class="ais-panel-elevated">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="text-rose-300"
                >{q.id} · {q.affectedRef.entityId}@{q.affectedRef.revisionId}</strong
              >
              <span class="ais-badge ais-badge-blocked"
                >{q.active ? 'Active Quarantine' : 'Lifted'}</span
              >
            </div>
            <p class="mt-1 text-slate-300">{q.reason}</p>
            <div class="mt-1 text-slate-400">
              Impacted Agents: <strong>{q.impactedAgentIds.join(', ')}</strong> · Workflows:
              <strong>{q.impactedWorkflowIds.join(', ')}</strong>
            </div>
            <div class="mt-0.5 text-teal-300">Remediation: {q.requiredRemediation}</div>
          </div>
        {/each}
      </div>
    </section>

    <section class="ais-panel" aria-label="Compatibility-Checked Rollback">
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="refresh" size={16} />
          <span>Compatibility-Checked Rollback · AGT-014 (Fixture U)</span>
        </div>
      </div>

      <div class="space-y-2 text-xs">
        {#each store.rollbackAssessmentsForAgt014 as rb (rb.targetRef.revisionId)}
          {@const rev = store.agentRevisions.find((r) => r.id === rb.targetRef.revisionId)!}
          <div class="ais-panel-elevated">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="text-slate-100">AGT-014 · Revision {rev.version}</strong>
              <span class="ais-badge {rb.eligible ? 'ais-badge-verified' : 'ais-badge-blocked'}">
                {rb.eligible ? 'Compatible for Rollback' : 'Incompatible / Blocked'}
              </span>
            </div>
            <p class="mt-1 text-slate-300">{rb.reasons.join(' ')}</p>
            <div class="mt-2">
              <button
                type="button"
                class="ais-btn {rb.eligible ? 'ais-btn-primary' : ''}"
                onclick={() => store.executeRollbackToRevision(rev.id)}
              >
                {rb.eligible
                  ? `Activate Verified Rollback (${rev.version})`
                  : `Test Blocked Rollback (${rev.version})`}
              </button>
            </div>
          </div>
        {/each}
      </div>
    </section>
  </div>
</div>
