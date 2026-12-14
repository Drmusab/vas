<script lang="ts">
  import type { ReconciliationProposal } from '$lib/channels/domain';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  const store = channelsWorkspace();

  let recAction = $state<ReconciliationProposal['proposedAction']>('request-user-evidence');
  let recNotes = $state('');

  let unknownPub = $derived(
    store.workspacePublications.find((p) => p.id === 'PUB-ST022-FB-UNKNOWN') ??
      store.workspacePublications.find((p) => p.publicationOutcome === 'outcome-unknown'),
  );
</script>

<div class="flex flex-col gap-3">
  <!-- 21.1–21.3 Operational Incident Queue + 17. Unknown-Outcome Reconciliation Workbench -->
  <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
    <section
      class="chn-panel flex flex-col gap-2 xl:col-span-7"
      aria-label="Operational Incident Queue"
    >
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">
            Channel Reliability & Operational Incident Queue ({store.workspaceIncidents.length})
          </h2>
          <p class="text-xs text-slate-400">
            Manages business consequences of channel problems; low-level spans remain owned by AI
            System → Runs & Observability.
          </p>
        </div>
      </div>

      <div class="flex flex-col gap-2">
        {#each store.workspaceIncidents as inc (inc.id)}
          <div
            class="chn-card flex flex-col gap-1.5 text-xs {store.selectedIncident?.id === inc.id
              ? 'border-teal-400'
              : ''}"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-1.5">
                <span
                  class="chn-badge {inc.severity === 'critical'
                    ? 'chn-badge-block'
                    : inc.severity === 'high'
                      ? 'chn-badge-warn'
                      : 'chn-badge-conn'}"
                >
                  {inc.severity} · {inc.kind}
                </span>
                <strong class="text-slate-100">{inc.id}</strong>
              </div>
              <span class="chn-badge">{inc.status}</span>
            </div>
            <div class="font-medium text-slate-100">{inc.title}</div>
            <p class="text-[11px] text-slate-300">{inc.businessImpact}</p>
            <div class="text-[10px] text-slate-400">
              Owner: {inc.responsibleOwner} · Next: {inc.recommendedNextStep}
            </div>
            <div class="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                class="chn-btn text-[10px]"
                onclick={() => (store.selectedIncidentId = inc.id)}
              >
                Inspect Reconciliation
              </button>
              {#if inc.runsObservabilityTraceRef}
                <a href="/ai-system/runs-observability" class="chn-btn text-[10px]">
                  Trace: {inc.runsObservabilityTraceRef}
                </a>
              {/if}
              {#if inc.evolutionLabCaseProposalId}
                <button
                  type="button"
                  class="chn-btn chn-btn-primary text-[10px]"
                  onclick={() =>
                    store.stageCrossModuleHandoffPreview(
                      'AI System → Evolution Lab',
                      inc.id,
                      `Adapter Regression Case Proposal (${inc.evolutionLabCaseProposalId})`,
                      `Proposes Evolution Lab evaluation case from ${inc.id} so publishing adapters never auto-retry on unknown outcome.`,
                    )}
                >
                  Propose Evolution Lab Case ({inc.evolutionLabCaseProposalId})
                </button>
              {/if}
            </div>
          </div>
        {/each}
      </div>
    </section>

    <!-- 17.1–17.3 & 32.4 Separate Unknown-Outcome Safe Retry Guard & Reconciliation Workbench -->
    <section
      class="chn-panel flex flex-col gap-2.5 xl:col-span-5"
      aria-label="Reconciliation Workbench"
    >
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold text-slate-100">Reconciliation & Unknown-Outcome Guard</h2>
        <span class="chn-badge chn-badge-block">Auto-Retry Blocked</span>
      </div>

      {#if unknownPub}
        <div class="chn-card flex flex-col gap-1.5 border-red-900/60 text-xs">
          <div class="flex items-center justify-between">
            <strong class="text-red-200"
              >{unknownPub.id} ({unknownPub.releasePackageRevisionRef})</strong
            >
            <span class="chn-badge chn-badge-block">{unknownPub.publicationOutcome}</span>
          </div>
          <p class="text-[11px] text-slate-300">
            Separate Scenario (Section 32.4): Release passed all mandatory gates and simulated
            dispatch succeeded, but remote response was lost. External ID:
            <code>{String(unknownPub.externalPublicationId)}</code>.
          </p>
          <div class="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              class="chn-btn chn-btn-danger"
              onclick={() => store.attemptRetryOnPublication(unknownPub!.id)}
            >
              Attempt Blind Retry (Must Block)
            </button>
            <button
              type="button"
              class="chn-btn chn-btn-warn"
              onclick={() => store.confirmUnknownOutcomeAsFailedWithEvidence(unknownPub!.id)}
            >
              Confirm Failure w/ Authoritative Evidence
            </button>
          </div>
        </div>
      {/if}

      {#if store.selectedIncident}
        <div class="chn-card flex flex-col gap-2 text-xs">
          <strong class="text-slate-200">
            Draft Local Reconciliation Proposal ({store.selectedIncident.id})
          </strong>
          <select
            aria-label="Reconciliation proposed action"
            class="chn-select"
            bind:value={recAction}
          >
            <option value="inspect-status">Inspect remote status via future adapter</option>
            <option value="request-user-evidence">Request user-provided feed evidence</option>
            <option value="match-publication">Match discovered external post</option>
            <option value="confirm-failure">Confirm failure with authoritative evidence</option>
            <option value="request-authorized-retry">Request new authorized retry</option>
            <option value="accept-remote-observation">Accept remote observation into ledger</option>
            <option value="escalate">Escalate unresolved mismatch</option>
          </select>
          <textarea
            aria-label="Reconciliation proposal notes"
            class="chn-textarea"
            placeholder="Document reconciliation evidence (never executes live external API operations)..."
            bind:value={recNotes}></textarea>
          <button
            type="button"
            class="chn-btn chn-btn-primary self-start"
            onclick={() =>
              store.proposeReconciliationAction(store.selectedIncident!.id, recAction, recNotes)}
          >
            Stage Non-Executing Reconciliation Proposal
          </button>
        </div>
      {/if}
    </section>
  </div>

  <!-- 17.4 Three-Way Native vs. VAS Drift Comparison + 18. Partial Multi-Platform Release Management -->
  <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
    <section class="chn-panel flex flex-col gap-2.5 xl:col-span-7" aria-label="Native vs VAS Drift">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold text-slate-100">
          Three-Way Native vs. VAS Drift Comparison (Zero Auto-Overwrite)
        </h2>
        <span class="chn-badge chn-badge-warn">Preserves External Edits</span>
      </div>

      {#each store.remoteDriftComparisons as entry (entry.record.id)}
        <div class="chn-card flex flex-col gap-2 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-slate-100">
              {entry.record.id} · {entry.record.publicationRecordRef} (Changed:
              {entry.comparison.changedFromApproved.join(', ')})
            </strong>
            <span class="chn-badge chn-badge-warn">{entry.record.resolutionProposal}</span>
          </div>
          <div class="grid grid-cols-1 gap-2 md:grid-cols-3">
            <div class="rounded bg-slate-900/75 p-2">
              <div class="text-[10px] font-semibold text-teal-300 uppercase">
                1. Originally Approved VAS
              </div>
              <div class="mt-1 font-medium text-slate-200">
                {entry.record.originallyApproved.title}
              </div>
              <div class="mt-0.5 text-[10px] text-slate-400">
                Thumb: {entry.record.originallyApproved.thumbnailRef}
              </div>
            </div>
            <div class="rounded bg-slate-900/75 p-2">
              <div class="text-[10px] font-semibold text-sky-300 uppercase">
                2. Last Known Remote
              </div>
              <div class="mt-1 font-medium text-slate-200">
                {entry.record.lastKnownRemote.title}
              </div>
              <div class="mt-0.5 text-[10px] text-slate-400">
                Thumb: {entry.record.lastKnownRemote.thumbnailRef}
              </div>
            </div>
            <div class="rounded border border-amber-500/40 bg-amber-950/20 p-2">
              <div class="text-[10px] font-semibold text-amber-300 uppercase">
                3. Current Observed Remote
              </div>
              <div class="mt-1 font-medium text-amber-100">
                {entry.record.currentObservedRemote.title}
              </div>
              <div class="mt-0.5 text-[10px] text-amber-200/80">
                Thumb: {entry.record.currentObservedRemote.thumbnailRef}
              </div>
            </div>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              class="chn-btn text-[10px]"
              onclick={() =>
                store.updateRemoteDriftProposal(entry.record.id, 'accept-remote-observation')}
            >
              Accept Observation into History
            </button>
            <button
              type="button"
              class="chn-btn text-[10px]"
              onclick={() =>
                store.updateRemoteDriftProposal(entry.record.id, 'investigate-difference')}
            >
              Mark Investigating
            </button>
            <button
              type="button"
              class="chn-btn text-[10px]"
              onclick={() =>
                store.updateRemoteDriftProposal(entry.record.id, 'prepare-authorized-modification')}
            >
              Prepare Authorized Modification Request
            </button>
          </div>
        </div>
      {/each}
    </section>

    <section
      class="chn-panel flex flex-col gap-2 xl:col-span-5"
      aria-label="Partial Multi-Platform Recovery"
    >
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold text-slate-100">
          Partial Multi-Platform Campaign Recovery
        </h2>
        <span class="chn-badge chn-badge-warn">
          {store.partialReleaseOutcome?.campaignOverallVerdict}
        </span>
      </div>
      <p class="text-xs text-slate-400">
        One verified destination never marks the entire 7-destination campaign complete. Recover
        blocked or unknown destinations individually without repeating succeeded publications.
      </p>
      {#if store.partialReleaseOutcome}
        <div class="chn-card grid grid-cols-2 gap-2 text-xs">
          <div>
            Planned Destinations: <strong
              >{store.partialReleaseOutcome.totalPlannedDestinations}</strong
            >
          </div>
          <div>
            Verified (Sim): <strong class="text-emerald-300"
              >{store.partialReleaseOutcome.verifiedDestinations}</strong
            >
          </div>
          <div>
            Pending / Scheduled: <strong class="text-sky-300"
              >{store.partialReleaseOutcome.pendingDestinations}</strong
            >
          </div>
          <div>
            Blocked Gates: <strong class="text-red-300"
              >{store.partialReleaseOutcome.blockedDestinations}</strong
            >
          </div>
          <div>
            Unknown Outcomes: <strong class="text-amber-300"
              >{store.partialReleaseOutcome.unknownOutcomes}</strong
            >
          </div>
          <div>
            Manual Passports: <strong class="text-teal-300"
              >{store.partialReleaseOutcome.manualHandoffs}</strong
            >
          </div>
        </div>
      {/if}
    </section>
  </div>
</div>
