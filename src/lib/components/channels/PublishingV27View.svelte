<!-- Original V27 fixture walkthrough. V30 release actions never use this queue. -->
<script lang="ts">
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  const store = channelsWorkspace();

  let draftCaptionEdit = $state('');
  let selectedCalendarId = $state('CAL-EVT-208-YTS');
  let reportedManualUrl = $state('https://tiktok.demo/@aisystemslab/video/744901204');

  let selectedMeta = $derived(
    store.selectedRelease
      ? store.dataset.metadataSnapshots.find(
          (m) => m.id === store.selectedRelease!.metadataRevisionRef,
        )
      : undefined,
  );
</script>

<div class="flex flex-col gap-3">
  <!-- 12 & 14: Destination-Specific Publishing Queue + Release Package Builder -->
  <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
    <section
      class="chn-panel flex flex-col gap-2 xl:col-span-5"
      aria-label="Operational Publishing Queue"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-sm font-semibold text-slate-100">
          Destination Release Queue ({store.queueItems.length})
        </h2>
        <select
          aria-label="Filter delivery mode"
          class="chn-select"
          bind:value={store.deliveryModeFilter}
        >
          <option value="all">All Delivery Modes</option>
          <option value="direct">Direct (Simulated)</option>
          <option value="assisted">Assisted (Preview)</option>
          <option value="manual">Manual Passport</option>
        </select>
      </div>

      <div class="flex flex-col gap-1.5">
        {#each store.queueItems as item (item.release.revisionId)}
          <button
            type="button"
            class="chn-card-interactive flex flex-col gap-1"
            class:selected={store.selectedRelease?.revisionId === item.release.revisionId}
            onclick={() => {
              store.selectRelease(item.release.revisionId);
              draftCaptionEdit =
                store.dataset.metadataSnapshots.find(
                  (m) => m.id === item.release.metadataRevisionRef,
                )?.caption ?? '';
            }}
          >
            <div class="flex items-center justify-between gap-2">
              <strong class="text-xs text-slate-100">
                {item.release.revisionId} · {item.destination?.displayName ??
                  item.release.targetChannelRef}
              </strong>
              <span
                class="chn-badge {item.queueStatus === 'blocked' ||
                item.queueStatus === 'outcome-unknown'
                  ? 'chn-badge-block'
                  : item.queueStatus === 'verified-simulation'
                    ? 'chn-badge-verified'
                    : item.queueStatus === 'manual-ready' || item.queueStatus === 'scheduled'
                      ? 'chn-badge-conn'
                      : 'chn-badge-warn'}"
              >
                {item.queueStatus}
              </span>
            </div>
            <div class="text-[11px] text-slate-300">{item.release.title}</div>
            <div class="text-[10px] text-slate-400">
              Mode: <code>{item.release.deliveryMode}</code> · Fingerprint:
              <code class="text-teal-300">{item.release.releaseFingerprint}</code>
            </div>
          </button>
        {/each}
      </div>
    </section>

    <!-- 12.1–12.3 & 14.3 Release Package Workbench, Immutability, Authorization, Calendar & Simulated Dispatch -->
    <section
      class="chn-panel flex flex-col gap-2.5 xl:col-span-7"
      aria-label="Release Package Builder"
    >
      {#if store.selectedRelease}
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="chn-badge chn-badge-dist">{store.selectedRelease.revisionId}</span>
              <h2 class="text-sm font-semibold text-slate-100">{store.selectedRelease.title}</h2>
              <span
                class="chn-badge {store.selectedRelease.immutableLocked
                  ? 'chn-badge-conn'
                  : 'chn-badge-warn'}"
              >
                {store.selectedRelease.immutableLocked
                  ? 'Immutable Locked Revision'
                  : 'Editable Draft'}
              </span>
            </div>
            <p class="mt-1 text-xs text-slate-400">
              Deterministic Payload Fingerprint:
              <code class="text-teal-300">{store.selectedRelease.releaseFingerprint}</code>
              (excludes authorization IDs; integrity aid, not provider idempotency key)
            </p>
          </div>

          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              class="chn-btn"
              onclick={() => store.branchImmutableReleaseToDraft(store.selectedRelease!.revisionId)}
            >
              Create New Draft Revision
            </button>
            <button
              type="button"
              class="chn-btn chn-btn-primary"
              onclick={() => store.authorizeReleaseInSimulation(store.selectedRelease!.revisionId)}
            >
              Authorize Fingerprint in Simulation
            </button>
          </div>
        </div>

        <!-- Immutability & Draft Caption Editor -->
        <div class="chn-card flex flex-col gap-2 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-slate-200">
              Payload Caption ({selectedMeta?.id ?? 'no-meta'})
            </strong>
            <button
              type="button"
              class="chn-btn"
              onclick={() =>
                store.updateReleaseCaptionOrBranch(
                  store.selectedRelease!.revisionId,
                  draftCaptionEdit || 'Updated draft caption preserving bounded-context caveats.',
                )}
            >
              {store.selectedRelease.immutableLocked
                ? 'Test Direct Edit on Locked Release (Must Block)'
                : 'Save Draft Caption (Undo-able)'}
            </button>
          </div>
          <textarea
            aria-label="Draft release caption"
            class="chn-textarea"
            placeholder={selectedMeta?.caption || 'Enter draft release caption...'}
            bind:value={draftCaptionEdit}></textarea>
        </div>

        <!-- Canonical Calendar Event Linker (Section 14.1) -->
        <div class="chn-card flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <strong class="text-slate-200">Canonical Calendar Reference:</strong>
            <span class="ml-1 text-slate-300">
              {store.selectedRelease.calendarEventRef ?? 'Unlinked'} ({store.selectedRelease
                .releaseWindowLabel})
            </span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <select
              aria-label="Canonical calendar event"
              class="chn-select"
              bind:value={selectedCalendarId}
            >
              {#each store.dataset.calendarEvents.filter((c) => c.workspaceId === store.activeWorkspaceId) as cal (cal.id)}
                <option value={cal.id}>{cal.id} · {cal.windowLabel}</option>
              {/each}
            </select>
            <button
              type="button"
              class="chn-btn"
              disabled={store.readOnly}
              onclick={() =>
                store.linkCalendarEventToRelease(
                  store.selectedRelease!.revisionId,
                  selectedCalendarId,
                  store.selectedRelease!.revision,
                )}
            >
              {store.selectedRelease.immutableLocked ||
              store.selectedRelease.status === 'authorized'
                ? 'Test Direct Calendar Link on Locked Release (Must Block)'
                : 'Link Calendar Event'}
            </button>
            {#if store.selectedRelease.immutableLocked || store.selectedRelease.status === 'authorized'}
              <button
                type="button"
                class="chn-btn"
                disabled={store.readOnly}
                onclick={() =>
                  store.branchReleaseForCalendarEvent(
                    store.selectedRelease!.revisionId,
                    selectedCalendarId,
                    store.selectedRelease!.revision,
                  )}
              >
                Branch Draft for Calendar Slot
              </button>
            {/if}
          </div>
        </div>

        <!-- Section 32.3 Steps 14–18: Simulated Direct Delivery Lifecycle Stepper -->
        <div class="chn-card flex flex-col gap-2 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-slate-200">
              Simulated Direct Delivery Lifecycle (Dispatch ≠ Publication ≠ Verification)
            </strong>
            <span
              class="chn-badge {store.selectedDispatchAssessment?.outcome ===
              'dispatch-eligible-in-simulation'
                ? 'chn-badge-pass'
                : 'chn-badge-block'}"
            >
              {store.selectedDispatchAssessment?.outcome}
            </span>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              class="chn-btn chn-btn-primary"
              onclick={() => store.simulateAuthorizedDispatch(store.selectedRelease!.revisionId)}
            >
              1. Simulate Authorized Dispatch
            </button>
            <button
              type="button"
              class="chn-btn"
              onclick={() => store.simulateMediaProcessing(store.selectedRelease!.revisionId)}
            >
              2. Simulate Remote Processing
            </button>
            <button
              type="button"
              class="chn-btn"
              onclick={() =>
                store.loadSyntheticPublicationReceipt(store.selectedRelease!.revisionId)}
            >
              3. Load Synthetic Receipt & Verify
            </button>
            <button
              type="button"
              class="chn-btn"
              onclick={() =>
                store.stageCrossModuleHandoffPreview(
                  'Analyze',
                  store.selectedRelease!.revisionId,
                  `Post-Publish Metric Baseline Handoff (${store.selectedRelease!.revisionId})`,
                  `Binds pinned release fingerprint ${store.selectedRelease!.releaseFingerprint} and source ${store.selectedRelease!.sourceStoryRef}@${store.selectedRelease!.sourceRevisionRef} for Analyze V14 observation tracking.`,
                )}
            >
              4. Stage Analyze Metric Handoff
            </button>
          </div>
        </div>
      {/if}
    </section>
  </div>

  <!-- 13. 15 Non-Compensatory Release Preflight Gates -->
  <section class="chn-panel flex flex-col gap-2" aria-label="Release Preflight Gates">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="text-sm font-semibold text-slate-100">
          15 Non-Compensatory Release Preflight Gates · {store.selectedRelease?.revisionId}
        </h2>
        <p class="text-xs text-slate-400">
          Mandatory rights, disclosure, capability, and authorization gates never average into a
          readiness percentage.
        </p>
      </div>
      <span class="chn-badge chn-badge-dist">
        Pass: {store.selectedReleaseGates.filter((g) => g.outcome === 'pass').length} · Warn:
        {store.selectedReleaseGates.filter((g) => g.outcome === 'warn').length} · Block/Unknown:
        {store.selectedReleaseGates.filter((g) => g.outcome === 'block' || g.outcome === 'unknown')
          .length}
      </span>
    </div>

    <div class="chn-table-wrap">
      <table class="chn-table">
        <thead>
          <tr>
            <th>Gate</th>
            <th>Mandatory</th>
            <th>Outcome</th>
            <th>Reason Codes</th>
            <th>Responsible Owner</th>
            <th>Remediation Proposal</th>
          </tr>
        </thead>
        <tbody>
          {#each store.selectedReleaseGates as gate (gate.id)}
            <tr>
              <td class="font-medium text-slate-100">{gate.label}</td>
              <td>{gate.mandatory ? 'Mandatory' : 'Optional'}</td>
              <td>
                <span
                  class="chn-badge {gate.outcome === 'pass'
                    ? 'chn-badge-pass'
                    : gate.outcome === 'block' || gate.outcome === 'unknown'
                      ? 'chn-badge-block'
                      : gate.outcome === 'warn'
                        ? 'chn-badge-warn'
                        : ''}"
                >
                  {gate.outcome}
                </span>
              </td>
              <td class="text-[10px] text-slate-400">{gate.reasonCodes.join(', ')}</td>
              <td class="text-slate-300">{gate.responsibleOwner}</td>
              <td class="text-[11px] text-slate-400">{gate.remediationProposal}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- 15. First-Class Manual Publishing Passport + 16. 5-Dimension Publication Registry -->
  <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
    <section
      class="chn-panel flex flex-col gap-2.5 xl:col-span-5"
      aria-label="Manual Publishing Passport"
    >
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold text-slate-100">First-Class Manual Publishing Passport</h2>
        <span class="chn-badge chn-badge-conn">
          {store.selectedManualPassport?.status ?? 'Select manual release'}
        </span>
      </div>
      {#if store.selectedManualPassport}
        <div class="chn-card flex flex-col gap-1.5 text-xs">
          <div>
            Passport ID: <code class="text-teal-300">{store.selectedManualPassport.id}</code> ·
            Release: <code>{store.selectedManualPassport.releaseRevisionRef}</code>
          </div>
          <div>
            Fingerprint: <code>{store.selectedManualPassport.releaseFingerprint}</code>
          </div>
          <ul class="list-disc space-y-0.5 pl-4 text-[11px] text-slate-300">
            {#each store.selectedManualPassport.instructions as step (step)}
              <li>{step}</li>
            {/each}
          </ul>
          <div class="mt-1 flex flex-wrap gap-1.5">
            <button
              type="button"
              class="chn-btn"
              onclick={() => store.openOrCopyManualPassport(store.selectedManualPassport!.id)}
            >
              Preview / Copy Metadata Package (Does Not Mark Published)
            </button>
          </div>
          <div class="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-slate-700/60 pt-2">
            <input
              type="url"
              aria-label="User-reported external publication URL"
              class="chn-input flex-1"
              bind:value={reportedManualUrl}
            />
            <button
              type="button"
              class="chn-btn chn-btn-primary"
              onclick={() =>
                store.reportManualPublicationUrl(
                  store.selectedManualPassport!.id,
                  reportedManualUrl,
                )}
            >
              Report External URL (Verification Pending)
            </button>
          </div>
        </div>
      {:else}
        <p class="text-xs text-slate-400">
          Select TikTok (<code>REL-ST024-TT-r1</code>) or Substack (<code>REL-ST024-SUB-r1</code>)
          to inspect its Manual Publishing Passport.
        </p>
      {/if}
    </section>

    <section class="chn-panel flex flex-col gap-2 xl:col-span-7" aria-label="Publication Registry">
      <h2 class="text-sm font-semibold text-slate-100">
        5-Dimension Publication Registry & Evidence Ledger ({store.workspacePublications.length})
      </h2>
      <div class="chn-table-wrap">
        <table class="chn-table">
          <thead>
            <tr>
              <th>Publication ID</th>
              <th>Release Revision</th>
              <th>1. Execution</th>
              <th>2. Outcome</th>
              <th>3. Verification</th>
              <th>4. Reconciliation</th>
              <th>Origin & Receipts</th>
            </tr>
          </thead>
          <tbody>
            {#each store.workspacePublications as pub (pub.id)}
              <tr>
                <td class="font-semibold text-slate-100">{pub.id}</td>
                <td><code>{pub.releasePackageRevisionRef}</code></td>
                <td><span class="chn-badge chn-badge-conn">{pub.executionState}</span></td>
                <td>
                  <span
                    class="chn-badge {pub.publicationOutcome === 'published'
                      ? 'chn-badge-pass'
                      : pub.publicationOutcome === 'outcome-unknown'
                        ? 'chn-badge-block'
                        : 'chn-badge-warn'}"
                  >
                    {pub.publicationOutcome}
                  </span>
                </td>
                <td>
                  <span
                    class="chn-badge {pub.verificationState === 'verified'
                      ? 'chn-badge-verified'
                      : pub.verificationState === 'user-reported'
                        ? 'chn-badge-warn'
                        : 'chn-badge-block'}"
                  >
                    {pub.verificationState}
                  </span>
                </td>
                <td><span class="chn-badge">{pub.reconciliationState}</span></td>
                <td class="text-[10px] text-slate-400">
                  {pub.origin} · Receipts: {pub.receiptRefs.join(', ') || 'none'}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
  </div>
</div>
