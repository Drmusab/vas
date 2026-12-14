<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type {
    ConsumerImpactClassification,
    ReadinessOutcome,
    ReadinessPurpose,
    RevisionChangeClassification,
  } from '$lib/ai-system/domain';
  import { resolveAgentRevisionState } from '$lib/ai-system/engines';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const purposes: ReadonlyArray<{ id: ReadinessPurpose; label: string; question: string }> = [
    {
      id: 'configuration',
      label: '1. Configuration Validity',
      question: 'Is the agent definition structurally valid?',
    },
    {
      id: 'evaluation-request',
      label: '2. Evaluation Eligibility',
      question: 'Can the draft be submitted to Evolution Lab?',
    },
    {
      id: 'release',
      label: '3. Release Eligibility',
      question: 'Have mandatory release gates been satisfied?',
    },
    {
      id: 'simulated-invocation',
      label: '4. Simulated Invocation',
      question: 'Does this released revision satisfy task, workspace, policy & budget?',
    },
  ];

  function outcomeBadge(outcome: ReadinessOutcome): string {
    switch (outcome) {
      case 'pass':
        return 'ais-badge-verified';
      case 'warn':
        return 'ais-badge-approval';
      case 'not-applicable':
        return 'ais-badge-muted';
      case 'fail':
      case 'stale':
      case 'unknown':
      case 'not-evaluated':
        return 'ais-badge-blocked';
    }
  }

  function changeBadge(cls: RevisionChangeClassification): string {
    if (cls === 'breaking' || cls === 'security-sensitive') return 'ais-badge-blocked';
    if (cls === 'potentially-breaking' || cls === 'expanded' || cls === 'compatibility-unknown') {
      return 'ais-badge-approval';
    }
    if (cls === 'compatible') return 'ais-badge-verified';
    return 'ais-badge-ops';
  }

  function impactBadge(impact: ConsumerImpactClassification): string {
    if (impact === 'compatible') return 'ais-badge-verified';
    if (impact === 'confirmed-compatibility-failure' || impact === 'transitive-dependency-impact') {
      return 'ais-badge-blocked';
    }
    return 'ais-badge-approval';
  }
</script>

<div class="space-y-3">
  <!-- 1. Agent Readiness Passport — 4 Separate Purposes × 10 Mandatory Dimensions (Section 31) -->
  <section class="ais-panel space-y-2.5" aria-label="Agent Readiness Passport">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="shield" size={16} />
          <span>
            Agent Readiness Passport · {store.selectedAgent.id} ({store.selectedAgentRevision
              .version}) — Mandatory Evidence Gates (Zero Fake Aggregate %)
          </span>
        </div>
        <p class="ais-panel-subtitle">
          Replaces opaque readiness percentages (e.g. "96%") with 4 distinct eligibility questions.
          Any mandatory failed, stale, unknown, or unevaluated gate blocks the corresponding
          decision.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <span
          class="ais-badge {store.activeReadinessPassport.decision === 'eligible'
            ? 'ais-badge-verified'
            : store.activeReadinessPassport.decision === 'review-required'
              ? 'ais-badge-approval'
              : 'ais-badge-blocked'}"
        >
          Decision: {store.activeReadinessPassport.decision}
        </span>
        <span class="ais-badge ais-badge-muted">
          Checklist Coverage: {store.activeReadinessPassport.satisfiedMandatoryCount} / {store
            .activeReadinessPassport.totalMandatoryCount} mandatory gates
        </span>
      </div>
    </div>

    <div class="flex flex-wrap gap-1.5">
      {#each purposes as p (p.id)}
        {@const item = store.readinessByPurpose[p.id]}
        <button
          type="button"
          class="ais-btn"
          class:ais-btn-primary={store.readinessPurpose === p.id}
          title={p.question}
          onclick={() => (store.readinessPurpose = p.id)}
        >
          <span>{p.label}</span>
          <span
            class="ais-badge !text-[10px] {item.decision === 'eligible'
              ? 'ais-badge-verified'
              : item.decision === 'review-required'
                ? 'ais-badge-approval'
                : 'ais-badge-blocked'}"
          >
            {item.decision} ({item.satisfiedMandatoryCount}/{item.totalMandatoryCount})
          </span>
        </button>
      {/each}
    </div>

    <div class="ais-table-wrap">
      <table class="ais-table">
        <thead>
          <tr>
            <th>Dimension</th>
            <th>Mandatory</th>
            <th>Outcome</th>
            <th>Evidence Source &amp; Revision</th>
            <th>Reason &amp; Remediation</th>
          </tr>
        </thead>
        <tbody>
          {#each store.activeReadinessPassport.checks as chk (chk.id)}
            <tr>
              <td class="font-semibold text-slate-200">{chk.dimension}</td>
              <td>{chk.mandatory ? 'Mandatory' : 'Advisory'}</td>
              <td>
                <span class="ais-badge {outcomeBadge(chk.outcome)}">{chk.outcome}</span>
              </td>
              <td class="text-xs">
                <div class="text-slate-200">{chk.evidenceSource}</div>
                <div class="font-mono text-[11px] text-slate-400">{chk.exactRevision}</div>
              </td>
              <td class="text-xs">
                <div class="text-slate-300">{chk.reason}</div>
                {#if chk.remediation}
                  <div class="mt-0.5 text-[11px] text-amber-300">
                    Remediation: {chk.remediation}
                  </div>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- 2. 14-Field Agent DNA Revision Comparison & Agent-to-Agent Comparison (Section 33) -->
  <section class="ais-panel space-y-2.5" aria-label="Agent DNA Revision Diff">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="scan" size={16} />
          <span>14-Dimension Agent DNA Revision Diff · {store.selectedAgent.id}</span>
        </div>
        <p class="ais-panel-subtitle">
          Requested authority expansions remain proposals until Governance approves; behavioral
          regression testing remains owned by Evolution Lab.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2 text-xs">
        <label class="flex items-center gap-1">
          <span class="text-slate-400">Baseline:</span>
          <select
            aria-label="Select baseline revision for DNA diff"
            class="ais-select"
            value={store.compareBaselineRevision.id}
            onchange={(e) =>
              (store.compareBaselineRevisionId = (e.currentTarget as HTMLSelectElement).value)}
          >
            {#each store.selectedAgentRevisions as r (r.id)}
              <option value={r.id}>{r.version} ({resolveAgentRevisionState(r)})</option>
            {/each}
          </select>
        </label>

        <label class="flex items-center gap-1">
          <span class="text-slate-400">Candidate:</span>
          <select
            aria-label="Select candidate revision for DNA diff"
            class="ais-select"
            value={store.compareCandidateRevision.id}
            onchange={(e) =>
              (store.compareCandidateRevisionId = (e.currentTarget as HTMLSelectElement).value)}
          >
            {#each store.selectedAgentRevisions as r (r.id)}
              <option value={r.id}>{r.version} ({resolveAgentRevisionState(r)})</option>
            {/each}
          </select>
        </label>
      </div>
    </div>

    <div class="ais-panel-elevated flex flex-wrap items-center justify-between gap-2 text-xs">
      <div class="text-slate-200">
        <strong>Diff Verdict:</strong>
        {store.selectedRevisionDiffV21.decisionSummary}
      </div>
      <div class="flex flex-wrap gap-1">
        {#if store.selectedRevisionDiffV21.hasBreakingChange}
          <span class="ais-badge ais-badge-blocked">Breaking Change</span>
        {/if}
        {#if store.selectedRevisionDiffV21.hasSecuritySensitiveChange}
          <span class="ais-badge ais-badge-approval">Security-Sensitive Proposal</span>
        {/if}
      </div>
    </div>

    <div class="ais-table-wrap">
      <table class="ais-table">
        <thead>
          <tr>
            <th>DNA Layer</th>
            <th>Baseline ({store.compareBaselineRevision.version})</th>
            <th>Candidate ({store.compareCandidateRevision.version})</th>
            <th>Classification</th>
            <th>Review Note</th>
          </tr>
        </thead>
        <tbody>
          {#each store.selectedRevisionDiffV21.entries as entry (entry.field)}
            <tr>
              <td class="font-semibold text-slate-200">{entry.label}</td>
              <td class="max-w-xs text-xs text-slate-400">{entry.beforeSummary}</td>
              <td class="max-w-xs text-xs text-slate-200">{entry.afterSummary}</td>
              <td>
                <div class="flex flex-wrap gap-1">
                  {#each entry.classifications as cls (cls)}
                    <span class="ais-badge {changeBadge(cls)}">{cls}</span>
                  {/each}
                </div>
              </td>
              <td class="text-xs text-slate-400">{entry.reviewNote}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- 3. Agent Consumer Atlas & Governed Safe Consumer Migration (Sections 34 & 35) -->
  <section class="ais-panel space-y-2.5 text-xs" aria-label="Agent Consumer Atlas and Migration">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="layers" size={16} />
          <span>
            Agent Consumer Atlas &amp; Safe Consumer Migration (Pinned Revisions Never
            Auto-Replaced)
          </span>
        </div>
        <p class="ais-panel-subtitle">
          Unauthorized foreign-workspace consumer names, IDs, and project metadata are redacted.
          Only the consumer owner may accept a migration receipt; historical runs retain original
          revision references.
        </p>
      </div>
    </div>

    <div class="ais-table-wrap">
      <table class="ais-table">
        <thead>
          <tr>
            <th>Consumer Module &amp; Resource</th>
            <th>Pinned Revision</th>
            <th>Target Candidate</th>
            <th>Impact Classification</th>
            <th>Compatibility Findings</th>
            <th>Migration Action</th>
          </tr>
        </thead>
        <tbody>
          {#each store.selectedConsumerImpact as item (item.consumerBindingId + item.displayLabel)}
            <tr>
              <td>
                <div class="font-semibold text-slate-200">{item.displayLabel}</div>
                {#if item.scopeRedacted}
                  <span class="ais-badge ais-badge-muted mt-0.5">Restricted Scope Summary</span>
                {/if}
              </td>
              <td class="font-mono text-[#a78bfa]">{item.pinnedRevisionId}</td>
              <td class="font-mono text-slate-300">{item.targetRevisionId}</td>
              <td>
                <span class="ais-badge {impactBadge(item.impact)}">{item.impact}</span>
              </td>
              <td class="text-slate-300">{item.reasons.join(' ')}</td>
              <td>
                <button
                  type="button"
                  class="ais-btn"
                  disabled={item.scopeRedacted || item.pinnedRevisionId === item.targetRevisionId}
                  onclick={() =>
                    store.createMigrationProposalForConsumer(
                      item.consumerBindingId,
                      item.targetRevisionId,
                    )}
                >
                  Propose Migration
                </button>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <!-- Migration Proposals Ledger (including Fixture T Stale Migration Detection) -->
    <div class="ais-panel-elevated space-y-1.5">
      <strong class="text-slate-200">
        Consumer Migration Proposals ({store.evaluatedMigrationProposals.length})
      </strong>
      <div class="space-y-1.5">
        {#each store.evaluatedMigrationProposals as mp (mp.proposal.id)}
          <div class="rounded border border-[#2b3c4b] bg-[#0f1822] p-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="font-mono font-semibold text-sky-300">{mp.proposal.id}</span>
                <span class="ml-1 text-slate-200">
                  Consumer: {mp.consumerBinding?.consumerModule ?? mp.proposal.consumerBindingId} ·
                  {mp.proposal.previousAgentRevisionRef.revisionId} →
                  {mp.proposal.proposedAgentRevisionRef.revisionId}
                </span>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                <span
                  class="ais-badge {mp.check.nextStatus === 'accepted-by-owner'
                    ? 'ais-badge-verified'
                    : mp.check.nextStatus === 'stale' || mp.check.nextStatus === 'blocked'
                      ? 'ais-badge-blocked'
                      : 'ais-badge-approval'}"
                >
                  Status: {mp.check.nextStatus} · {mp.check.outcome}
                </span>
                <button
                  type="button"
                  class="ais-btn ais-btn-primary !py-1 !text-[11px]"
                  disabled={mp.proposal.status === 'accepted-by-owner'}
                  onclick={() => store.acceptMigrationProposalByConsumerOwner(mp.proposal.id)}
                >
                  {mp.proposal.status === 'accepted-by-owner'
                    ? `Accepted (${mp.proposal.receiptId})`
                    : 'Simulate Owner Acceptance'}
                </button>
              </div>
            </div>
            <p class="mt-1 text-[11px] text-slate-400">{mp.check.reasons.join(' ')}</p>
          </div>
        {/each}
      </div>
    </div>
  </section>

  <!-- 4. Agent Replacement Advisor & Retirement / Deprecation / Quarantine Planner (Sections 36 & 37) -->
  <div class="grid gap-3 xl:grid-cols-2 text-xs">
    <section class="ais-panel space-y-2" aria-label="Agent Replacement Advisor">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="refresh" size={15} />
            <span>Agent Replacement Advisor · {store.selectedAgent.id}</span>
          </div>
          <p class="ais-panel-subtitle">
            Never selects substitutes solely by overlap or broadens authority silently.
          </p>
        </div>
        <span
          class="ais-badge {store.selectedReplacementAssessment.recommendation ===
          'eligible-substitute-found'
            ? 'ais-badge-verified'
            : 'ais-badge-blocked'}"
        >
          {store.selectedReplacementAssessment.recommendation === 'eligible-substitute-found'
            ? `Proposal: ${store.selectedReplacementAssessment.selectedSubstituteRef?.entityId}`
            : 'No eligible replacement'}
        </span>
      </div>

      <p class="text-slate-300">{store.selectedReplacementAssessment.summary}</p>

      <div class="max-h-48 space-y-1 overflow-y-auto pr-1">
        {#each store.selectedReplacementAssessment.candidates.slice(0, 6) as cand (cand.candidateAgentId)}
          <div class="ais-panel-elevated">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <span class="font-mono font-semibold text-slate-200">
                {cand.candidateAgentId} ({cand.candidateRevisionId})
              </span>
              <span class="ais-badge {cand.eligible ? 'ais-badge-verified' : 'ais-badge-blocked'}">
                {cand.eligible ? 'Eligible Proposal' : 'Excluded'}
              </span>
            </div>
            {#if cand.blockingReasons.length > 0}
              <div class="mt-0.5 text-[11px] text-rose-300">{cand.blockingReasons[0]}</div>
            {:else}
              <div class="mt-0.5 text-[11px] text-emerald-300">
                Passed: {cand.passedChecks.join(', ')}
              </div>
            {/if}
          </div>
        {/each}
      </div>
    </section>

    <section class="ais-panel space-y-2" aria-label="Agent Retirement and Quarantine Planner">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="clock" size={15} />
            <span>Deprecation, Quarantine &amp; Retirement Planner (Non-Destructive)</span>
          </div>
          <p class="ais-panel-subtitle">
            Historical revisions and Flight Recorder runs are never deleted.
          </p>
        </div>

        <select
          aria-label="Target availability lifecycle state"
          class="ais-select"
          value={store.retirementTargetAvailability}
          onchange={(e) =>
            (store.retirementTargetAvailability = (e.currentTarget as HTMLSelectElement).value as
              'deprecated' | 'quarantined' | 'retired')}
        >
          <option value="deprecated">deprecated</option>
          <option value="quarantined">quarantined</option>
          <option value="retired">retired</option>
        </select>
      </div>

      <div class="ais-panel-elevated space-y-1">
        <div>
          <span class="text-slate-400">Affected Revisions Preserved:</span>
          {store.selectedRetirementPlan.affectedRevisionIds.join(', ')}
        </div>
        <div>
          <span class="text-slate-400">Active Pinned Consumers:</span>
          {store.selectedRetirementPlan.activeConsumerBindingIds.length}
        </div>
        <div>
          <span class="text-slate-400">Historical Runs Preserved:</span>
          {store.selectedRetirementPlan.historicalRunIdsPreserved.join(', ') || '0 runs'}
        </div>
        <div>
          <span class="text-slate-400">Safe Without Breaking Pins:</span>
          <strong
            class={store.selectedRetirementPlan.canCompleteWithoutBreakingPins
              ? 'text-emerald-300'
              : 'text-rose-300'}
          >
            {store.selectedRetirementPlan.canCompleteWithoutBreakingPins
              ? 'Yes'
              : 'Blocked — migrate pinned consumers first'}
          </strong>
        </div>
      </div>

      <ul class="list-disc space-y-0.5 pl-4 text-[11px] text-slate-300">
        {#each store.selectedRetirementPlan.remediationSteps as step (step)}
          <li>{step}</li>
        {/each}
      </ul>
    </section>
  </div>
</div>
