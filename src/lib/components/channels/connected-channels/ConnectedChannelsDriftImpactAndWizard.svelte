<script lang="ts">
  import {
    ALL_CHANNEL_OPERATIONS,
    type ChannelOperation,
    type ConnectionMethod,
    type TransientAuthorizationAttemptOutcome,
  } from '$lib/channels/domain';
  import { detectDuplicateDestination, validateIdentityReplacement } from '$lib/channels/engine';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  let { mode }: { mode: 'drift' | 'impact' | 'wizard' } = $props();
  const store = channelsWorkspace();

  const wizardStepLabels: { step: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10; title: string }[] = [
    { step: 1, title: '1. Platform' },
    { step: 2, title: '2. Operations' },
    { step: 3, title: '3. Method' },
    { step: 4, title: '4. Auth Reqs' },
    { step: 5, title: '5. Sim Auth' },
    { step: 6, title: '6. Discover' },
    { step: 7, title: '7. Identity' },
    { step: 8, title: '8. Capabilities' },
    { step: 9, title: '9. Binding' },
    { step: 10, title: '10. Register' },
  ];

  const connectionMethods: { id: ConnectionMethod; label: string; summary: string }[] = [
    {
      id: 'native-oauth',
      label: 'Simulated Native OAuth 2.0',
      summary: 'Direct platform route using simulated scopes (zero live redirects or tokens).',
    },
    {
      id: 'authorized-intermediary',
      label: 'Authorized Intermediary Adapter',
      summary: 'Partner bridge route with separate scope & entitlement checks.',
    },
    {
      id: 'read-only',
      label: 'Read-Only Telemetry Route',
      summary: 'Analytics, comment reading, and status observation only; publish blocked.',
    },
    {
      id: 'assisted-sharing',
      label: 'Assisted Creator Handoff',
      summary: 'Stages platform-ready draft metadata for human completion in native app.',
    },
    {
      id: 'manual',
      label: 'Manual Package Only (No OAuth)',
      summary:
        'Registers unverified destination for local Manual Publishing Passports (Scenario D).',
    },
    {
      id: 'report-import',
      label: 'Manual Report Import Only',
      summary: 'Offline CSV/JSON snapshot import without external account connection.',
    },
  ];

  const simulatedAuthOutcomes: {
    id: TransientAuthorizationAttemptOutcome;
    label: string;
  }[] = [
    { id: 'granted', label: 'Granted (All Requested Scopes)' },
    { id: 'partially-granted', label: 'Partially Granted (First Scope Only)' },
    { id: 'denied', label: 'Denied by User / Org Admin (Blocks Discovery)' },
    { id: 'cancelled', label: 'Cancelled Before Completion (Blocks Discovery)' },
    { id: 'expired', label: 'Expired Transient Session' },
    { id: 'unknown', label: 'Unknown / Unconfirmed Callback' },
  ];

  function toggleWizardOperation(op: ChannelOperation) {
    const cur = store.v28WizardDraft.requestedOperations;
    if (cur.includes(op)) {
      store.v28WizardDraft.requestedOperations = cur.filter((item) => item !== op);
    } else {
      store.v28WizardDraft.requestedOperations = [...cur, op];
    }
  }

  let selectedWizardCandidate = $derived(
    store.v28WizardDraft.discoveredCandidates.find(
      (c) => c.candidateId === store.v28WizardDraft.selectedCandidateId,
    ) ??
      store.dataset.v28Connected.wizardDiscoveryCatalog.find(
        (c) =>
          c.platformRef === store.v28WizardDraft.platformRef &&
          c.candidateId === store.v28WizardDraft.selectedCandidateId,
      ) ??
      store.dataset.v28Connected.wizardDiscoveryCatalog.find(
        (c) => c.platformRef === store.v28WizardDraft.platformRef,
      ),
  );

  let wizardDuplicateCheck = $derived.by(() => {
    const w = store.v28WizardDraft;
    const isManual = w.method === 'manual';
    return detectDuplicateDestination({
      candidate: {
        label: isManual
          ? w.manualCustomName || 'Manual Candidate'
          : (selectedWizardCandidate?.displayName ?? 'Discovered Candidate'),
        platformRef: w.platformRef,
        identifierNamespace: isManual
          ? null
          : (selectedWizardCandidate?.identifierNamespace ?? null),
        externalDestinationId: isManual
          ? null
          : (selectedWizardCandidate?.externalDestinationId ?? null),
        handle: isManual ? w.manualCustomHandle : (selectedWizardCandidate?.handle ?? null),
      },
      existingDestinations: store.dataset.v28Connected.destinations,
    });
  });

  let wizardReconnectIdentityCheck = $derived.by(() => {
    const reconnectId = store.v28WizardDraft.reconnectingExistingDestinationId;
    if (!reconnectId) return null;
    const existing = store.dataset.v28Connected.destinations.find((d) => d.id === reconnectId);
    if (!existing) return null;
    const isManual = store.v28WizardDraft.method === 'manual';
    return validateIdentityReplacement({
      existing,
      discoveredPlatformRef: store.v28WizardDraft.platformRef,
      discoveredNamespace: isManual
        ? null
        : (selectedWizardCandidate?.identifierNamespace ?? existing.identifierNamespace),
      discoveredExternalId: isManual
        ? null
        : (selectedWizardCandidate?.externalDestinationId ?? null),
    });
  });
</script>

{#if mode === 'drift'}
  <!-- Section 16: Capability Drift & Immutable Snapshot Comparison -->
  <div class="flex flex-col gap-3">
    <section class="chn-panel flex flex-col gap-2.5" aria-label="Capability Drift Ledger">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">
            Capability Drift & Immutable Snapshot Diff ({store.v28CapabilityDrifts.length} Detected Changes)
          </h2>
          <p class="text-xs text-slate-400">
            Compares frozen historical capability snapshots against current snapshots. Unverified
            root causes remain explicitly labeled &ldquo;Unknown cause (not inferred)&rdquo;.
          </p>
        </div>
        <button type="button" class="chn-btn" onclick={() => (store.v28Mode = 'permission')}>
          Open Requested &rarr; Granted &rarr; Effective Scope Diff
        </button>
      </div>

      {#if store.v28CapabilityDrifts.length === 0}
        <div class="chn-card text-xs text-slate-400">
          No capability drift detected between historical and current snapshots in this workspace.
        </div>
      {:else}
        <div class="chn-table-wrap">
          <table class="chn-table">
            <thead>
              <tr>
                <th>Destination</th>
                <th>Operation &amp; Kind</th>
                <th>Snapshot Lineage</th>
                <th>Previous &rarr; Current</th>
                <th>Change</th>
                <th>Confirmed Cause</th>
                <th>Recommended Remediation</th>
              </tr>
            </thead>
            <tbody>
              {#each store.v28CapabilityDrifts as drift (drift.id)}
                {@const dest = store.dataset.v28Connected.destinations.find(
                  (d) => d.id === drift.destinationRef,
                )}
                <tr
                  class:selected-row={store.selectedChannelId === drift.destinationRef &&
                    store.selectedOperation === drift.operation}
                  class="cursor-pointer"
                  onclick={() => {
                    store.selectedChannelId = drift.destinationRef;
                    store.selectedOperation = drift.operation;
                  }}
                >
                  <td>
                    <div class="font-semibold text-slate-100">
                      {dest?.v28Code ?? drift.destinationRef} · {dest?.displayName ??
                        drift.destinationRef}
                    </div>
                    <div class="text-[10px] text-slate-400">{dest?.platformRef}</div>
                  </td>
                  <td>
                    <div class="font-mono text-slate-200">{drift.operation}</div>
                    <span class="chn-badge">{drift.kind}</span>
                  </td>
                  <td class="font-mono text-[10px] text-slate-400">
                    <div>{drift.previousSnapshotRef}</div>
                    <div>&darr; {drift.currentSnapshotRef}</div>
                  </td>
                  <td class="text-[11px]">
                    <div class="text-slate-400">{drift.previousValue}</div>
                    <div class="font-medium text-slate-100">&rarr; {drift.currentValue}</div>
                  </td>
                  <td>
                    <span
                      class="chn-badge {drift.change === 'removed' ||
                      drift.change === 'reduced' ||
                      drift.change === 'expired'
                        ? 'chn-badge-block'
                        : drift.change === 'added' || drift.change === 'expanded'
                          ? 'chn-badge-pass'
                          : 'chn-badge-warn'}"
                    >
                      {drift.change}
                    </span>
                  </td>
                  <td class="text-[11px] text-slate-300">
                    {drift.confirmedCauseRef ?? 'Unknown cause (not inferred)'}
                  </td>
                  <td class="text-[11px] text-slate-300">{drift.recommendedNextStep}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </section>

    {#if store.v28SelectedScopeDiff}
      <section
        class="chn-panel flex flex-col gap-2"
        aria-label="Selected Destination Scope Diff Summary"
      >
        <h3 class="text-xs font-semibold text-slate-100">
          Selected Destination Scope Summary · {store.v28SelectedRow?.destination.v28Code} ({store
            .v28SelectedRow?.destination.displayName})
        </h3>
        <div class="grid gap-2 sm:grid-cols-3 text-xs">
          <div class="chn-card">
            <div class="text-[10px] text-slate-400 uppercase">Requested Scopes</div>
            <div class="mt-1 font-mono text-[11px] text-slate-200">
              {store.v28SelectedScopeDiff.requestedScopes.join(', ') || 'None (Manual / No OAuth)'}
            </div>
          </div>
          <div class="chn-card">
            <div class="text-[10px] text-slate-400 uppercase">Missing From External Grant</div>
            <div class="mt-1 font-mono text-[11px] text-amber-300">
              {store.v28SelectedScopeDiff.missingRequestedScopes.join(', ') || 'None missing'}
            </div>
          </div>
          <div class="chn-card">
            <div class="text-[10px] text-slate-400 uppercase">Minimization Findings</div>
            <div class="mt-1 text-[11px] text-slate-200">
              {store.v28SelectedScopeDiff.minimizationFindings.length} broader-than-needed scope(s) flagged
            </div>
          </div>
        </div>
      </section>
    {/if}
  </div>
{:else if mode === 'impact'}
  <!-- Sections 17–23, 26 & 36: Operation-Level Impact Analyzer, Scenarios A–E, Disconnect/Revoke & Migration -->
  <div class="flex flex-col gap-3">
    <section
      class="chn-panel flex flex-col gap-2.5"
      aria-label="Reference Scenarios and Recovery Controls"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">
            Connection Impact Analyzer, Shared Grant Blast Radius &amp; Safe Recovery Lab
          </h2>
          <p class="text-xs text-slate-400">
            Evaluates exact operation-level dependencies so losing comment reply permission never
            falsely suspends scheduled publishing. Recovery never auto-resumes blocked releases.
          </p>
        </div>
      </div>

      <div class="flex flex-wrap gap-1.5">
        <button
          type="button"
          class="chn-btn chn-btn-primary"
          onclick={() => store.runV28ScenarioA_ExpireAndRecoverYouTubePublish()}
        >
          Scenario A: CH-001 Expiry &amp; Snapshot Rev+1 Recovery
        </button>
        <button
          type="button"
          class="chn-btn"
          onclick={() => store.runV28ScenarioB_IgGranularReplyLoss()}
        >
          Scenario B: CH-002 Granular Reply Loss
        </button>
        <button
          type="button"
          class="chn-btn chn-btn-danger"
          onclick={() => store.runV28ScenarioC_WrongAccountReconnection()}
        >
          Scenario C: Wrong-Account Reconnection Block
        </button>
        <button
          type="button"
          class="chn-btn chn-btn-warn"
          onclick={() => store.runV28ScenarioE_SharedGrantBlastRadius()}
        >
          Scenario E: Shared Meta Grant Blast Radius
        </button>
        <button
          type="button"
          class="chn-btn"
          onclick={() => store.previewV28DisconnectOrRevoke('disconnect')}
        >
          Preview Local Disconnect
        </button>
        <button
          type="button"
          class="chn-btn"
          onclick={() => store.previewV28DisconnectOrRevoke('revoke')}
        >
          Preview Simulated External Revocation
        </button>
        {#if store.v28SelectedRow}
          <button
            type="button"
            class="chn-btn"
            onclick={() =>
              store.openV28ConnectionWizard(store.v28SelectedRow?.destination.id ?? null)}
          >
            Reconnect {store.v28SelectedRow.destination.v28Code} via Wizard
          </button>
        {/if}
      </div>
    </section>

    {#if store.v28ActiveDisconnectPreview}
      <section
        class="chn-panel flex flex-col gap-2 border-amber-500/50"
        aria-label="Disconnect or Revocation Preview"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span class="chn-badge chn-badge-warn">
              {store.v28ActiveDisconnectPreview.kind}
            </span>
            <strong class="text-xs text-slate-100">
              Connection {store.v28ActiveDisconnectPreview.connectionRef} · Zero External Provider Contact
            </strong>
          </div>
          <span class="chn-badge chn-badge-conn">
            revokesRealExternalToken: false · contactsExternalProvider: false
          </span>
        </div>
        <p class="text-xs text-amber-200">{store.v28ActiveDisconnectPreview.disclosure}</p>
        <div class="grid gap-2 sm:grid-cols-4 text-xs">
          <div class="chn-card">
            <div class="text-[10px] text-slate-400">Affected Destinations</div>
            <div class="mt-0.5 font-mono text-slate-100">
              {store.v28ActiveDisconnectPreview.affectedDestinationRefs.join(', ') || 'None'}
            </div>
          </div>
          <div class="chn-card">
            <div class="text-[10px] text-slate-400">Alternative Routes</div>
            <div class="mt-0.5 font-mono text-emerald-300">
              {store.v28ActiveDisconnectPreview.alternativeRouteRefs.join(', ') || 'Manual only'}
            </div>
          </div>
          <div class="chn-card">
            <div class="text-[10px] text-slate-400">Preserved Historical Pubs</div>
            <div class="mt-0.5 font-mono text-slate-200">
              {store.v28ActiveDisconnectPreview.preservedPublicationRecordRefs.length} preserved
            </div>
          </div>
          <div class="chn-card">
            <div class="text-[10px] text-slate-400">Unresolved Unknown Outcomes</div>
            <div class="mt-0.5 font-mono text-amber-300">
              {store.v28ActiveDisconnectPreview.unresolvedUnknownPublicationRefs.join(', ') ||
                '0 unresolved'}
            </div>
          </div>
        </div>
      </section>
    {/if}

    {#if store.v28DefaultImpactReport}
      <section class="chn-panel flex flex-col gap-2.5" aria-label="Connection Impact Report">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-xs font-semibold text-slate-100">
              Impact Report {store.v28DefaultImpactReport.id} · Trigger: {store
                .v28DefaultImpactReport.triggerKind} ({store.v28DefaultImpactReport.triggerRef})
            </h3>
            <p class="text-[11px] text-slate-400">
              Affected Destinations: {store.v28DefaultImpactReport.affectedDestinationRefs.join(
                ', ',
              )} · Redacted Foreign-Workspace Bindings: {store.v28DefaultImpactReport
                .hiddenForeignWorkspaceDependencyCount}
            </p>
          </div>
          <span
            class="chn-badge {store.v28DefaultImpactReport.severity === 'critical' ||
            store.v28DefaultImpactReport.severity === 'high'
              ? 'chn-badge-block'
              : store.v28DefaultImpactReport.severity === 'medium'
                ? 'chn-badge-warn'
                : 'chn-badge-pass'}"
          >
            Severity: {store.v28DefaultImpactReport.severity}
          </span>
        </div>

        <div class="grid gap-2 sm:grid-cols-2 text-xs">
          <div class="chn-card">
            <div class="text-[10px] text-red-300 uppercase">Affected Operations</div>
            <div class="mt-1 font-mono text-[11px] text-slate-100">
              {store.v28DefaultImpactReport.affectedOperations.join(', ') || 'None'}
            </div>
          </div>
          <div class="chn-card">
            <div class="text-[10px] text-emerald-300 uppercase">
              Unaffected Operations (Preserved)
            </div>
            <div class="mt-1 font-mono text-[11px] text-slate-100">
              {store.v28DefaultImpactReport.unaffectedOperations.join(', ') || 'None'}
            </div>
          </div>
        </div>

        <div class="chn-table-wrap">
          <table class="chn-table">
            <thead>
              <tr>
                <th>Owner Module</th>
                <th>Consumer Entity</th>
                <th>Operation</th>
                <th>Dependency</th>
                <th>Impact</th>
                <th>Reason &amp; Alternative Route</th>
              </tr>
            </thead>
            <tbody>
              {#each store.v28DefaultImpactReport.items as item (`${item.ownerModule}:${item.affectedEntityRef}`)}
                <tr>
                  <td><span class="chn-badge">{item.ownerModule}</span></td>
                  <td>
                    <div class="font-medium text-slate-100">{item.entityLabel}</div>
                    <div class="font-mono text-[10px] text-slate-400">
                      {item.affectedEntityRef}
                    </div>
                  </td>
                  <td class="font-mono text-[11px] text-slate-300">
                    {item.operation ?? 'record-lineage'}
                  </td>
                  <td>{item.dependency}</td>
                  <td>
                    <span
                      class="chn-badge {item.impact === 'blocked'
                        ? 'chn-badge-block'
                        : item.impact === 'unaffected'
                          ? 'chn-badge-pass'
                          : 'chn-badge-warn'}"
                    >
                      {item.impact}
                    </span>
                  </td>
                  <td class="text-[11px] text-slate-300">
                    <div>{item.reasonCodes.join(', ')}</div>
                    {#if item.alternativeRouteRefs.length > 0}
                      <div class="text-[10px] text-teal-300">
                        Alt routes: {item.alternativeRouteRefs.join(', ')}
                      </div>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>
    {/if}

    {#if store.v28MigrationPreview}
      <section class="chn-panel flex flex-col gap-2" aria-label="Connection Migration Planner">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-xs font-semibold text-slate-100">
            Connection Migration Planner · {store.v28MigrationPreview.fromConnectionRef} &rarr; {store
              .v28MigrationPreview.toConnectionRef}
          </h3>
          <span
            class="chn-badge {store.v28MigrationPreview.outcome === 'migration-preview-eligible'
              ? 'chn-badge-pass'
              : 'chn-badge-block'}"
          >
            {store.v28MigrationPreview.outcome}
          </span>
        </div>
        <p class="text-xs text-slate-300">{store.v28MigrationPreview.notes}</p>
        <div class="text-[11px] text-slate-400">
          Identity Consistent: <strong class="text-slate-200"
            >{store.v28MigrationPreview.identityConsistent ? 'Yes' : 'No'}</strong
          >
          · Dependent Releases Requiring Re-Authorization:
          <strong class="text-slate-200"
            >{store.v28MigrationPreview.dependentReleaseRefs.join(', ') || 'None'}</strong
          >
          · Silent Authorization Transfer:
          <strong class="text-amber-300">Prohibited (false)</strong>
        </div>
      </section>
    {/if}

    <section
      class="chn-panel flex flex-col gap-2"
      aria-label="Recovery Proposals and Identity Guard Ledger"
    >
      <h3 class="text-xs font-semibold text-slate-100">
        Governed Recovery Proposals &amp; Identity Guard Ledger ({store.dataset.v28Connected
          .recoveryProposals.length})
      </h3>
      <div class="chn-table-wrap">
        <table class="chn-table">
          <thead>
            <tr>
              <th>Proposal ID</th>
              <th>Destination &amp; Action</th>
              <th>Identity Guard Outcome</th>
              <th>External ID Comparison</th>
              <th>Execution Safety</th>
              <th>Allowed Next Options</th>
            </tr>
          </thead>
          <tbody>
            {#each store.dataset.v28Connected.recoveryProposals as prop (prop.id)}
              <tr>
                <td class="font-mono text-slate-200">{prop.id}</td>
                <td>
                  <div class="font-medium text-slate-100">{prop.destinationRef}</div>
                  <div class="text-[10px] text-slate-400">{prop.action} · {prop.status}</div>
                </td>
                <td>
                  <span
                    class="chn-badge {prop.identityCheck.outcome === 'same-identity-verified'
                      ? 'chn-badge-pass'
                      : prop.identityCheck.outcome === 'blocked-identity-mismatch'
                        ? 'chn-badge-block'
                        : 'chn-badge-warn'}"
                  >
                    {prop.identityCheck.outcome}
                  </span>
                </td>
                <td class="font-mono text-[10px] text-slate-300">
                  <div>Prev: {prop.identityCheck.previousExternalId ?? 'null'}</div>
                  <div>Cand: {prop.identityCheck.candidateExternalId ?? 'null'}</div>
                </td>
                <td class="text-[10px] text-slate-300">
                  <div>Auto-resume: false</div>
                  <div>External call: false</div>
                </td>
                <td class="text-[10px] text-slate-300">
                  {prop.identityCheck.allowedOptions.join(', ')}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
  </div>
{:else}
  <!-- Section 10: 10-Step Intelligent Connection Wizard (Strictly Zero Credentials / Tokens) -->
  <section class="chn-panel flex flex-col gap-3" aria-label="10-Step Intelligent Connection Wizard">
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
      <div>
        <span class="chn-badge chn-badge-dist">
          Simulated Onboarding &amp; Reconnection · Zero Credentials Collected
        </span>
        <h2 class="mt-1 text-sm font-semibold text-slate-100">
          10-Step Intelligent Connection Wizard
          {#if store.v28WizardDraft.reconnectingExistingDestinationId}
            · Reconnecting {store.v28WizardDraft.reconnectingExistingDestinationId}
          {/if}
        </h2>
      </div>
      <div class="flex flex-wrap gap-1.5">
        <button type="button" class="chn-btn" onclick={() => store.cancelV28Wizard(true)}>
          Cancel (Save Session Draft)
        </button>
        <button type="button" class="chn-btn" onclick={() => store.cancelV28Wizard(false)}>
          Discard Draft
        </button>
      </div>
    </div>

    <!-- Stepper Indicator -->
    <ol class="grid list-none grid-cols-5 gap-1 p-0 sm:grid-cols-10" aria-label="Wizard steps">
      {#each wizardStepLabels as item (item.step)}
        <li>
          <button
            type="button"
            class="w-full rounded border px-1.5 py-1 text-start text-[10px] font-medium {store
              .v28WizardDraft.step === item.step
              ? 'border-teal-400 bg-teal-950/50 text-teal-200'
              : store.v28WizardDraft.step > item.step
                ? 'border-emerald-700/60 bg-emerald-950/25 text-emerald-300'
                : 'border-slate-800 bg-slate-900/50 text-slate-400'}"
            onclick={() => {
              if (item.step <= store.v28WizardDraft.step) {
                store.v28WizardDraft.step = item.step;
              }
            }}
          >
            {item.title}
          </button>
        </li>
      {/each}
    </ol>

    {#if store.v28WizardDraft.step === 1}
      <div class="chn-card flex flex-col gap-2.5 text-xs">
        <h3 class="font-semibold text-slate-100">
          Step 1 — Select Platform &amp; Destination Type
        </h3>
        <div class="grid gap-2 sm:grid-cols-2">
          <label class="flex flex-col gap-1">
            <span class="text-slate-400">Target Platform</span>
            <select class="chn-select" bind:value={store.v28WizardDraft.platformRef}>
              {#each store.dataset.platforms as plat (plat.id)}
                <option value={plat.id}>{plat.displayName} ({plat.targetTier})</option>
              {/each}
            </select>
          </label>
          <label class="flex flex-col gap-1">
            <span class="text-slate-400">Expected Destination Role / Account Type</span>
            <input
              type="text"
              class="chn-input"
              bind:value={store.v28WizardDraft.expectedDestinationType}
              placeholder="e.g., Brand Channel / Creator Profile"
            />
          </label>
        </div>
      </div>
    {:else if store.v28WizardDraft.step === 2}
      <div class="chn-card flex flex-col gap-2.5 text-xs">
        <h3 class="font-semibold text-slate-100">
          Step 2 — Select Intended Operations (Least-Privilege Scope Planning)
        </h3>
        <div class="grid gap-1.5 sm:grid-cols-3">
          {#each ALL_CHANNEL_OPERATIONS as op (op)}
            <label class="chn-card flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={store.v28WizardDraft.requestedOperations.includes(op)}
                onchange={() => toggleWizardOperation(op)}
              />
              <span class="font-mono text-[11px] text-slate-200">{op}</span>
            </label>
          {/each}
        </div>
        <label class="mt-1 flex cursor-pointer items-center gap-2 text-slate-300">
          <input type="checkbox" bind:checked={store.v28WizardDraft.includeManualPackagePrep} />
          <span>
            Enable Local Manual Package Preparation (kept strictly separate from external API
            permissions)
          </span>
        </label>
      </div>
    {:else if store.v28WizardDraft.step === 3}
      <div class="chn-card flex flex-col gap-2 text-xs">
        <h3 class="font-semibold text-slate-100">Step 3 — Choose Connection Method</h3>
        <div class="grid gap-2 sm:grid-cols-2">
          {#each connectionMethods as cm (cm.id)}
            <label
              class="chn-card flex cursor-pointer items-start gap-2 {store.v28WizardDraft.method ===
              cm.id
                ? 'border-teal-400'
                : ''}"
            >
              <input
                type="radio"
                name="v28-wizard-method"
                value={cm.id}
                bind:group={store.v28WizardDraft.method}
              />
              <div>
                <div class="font-semibold text-slate-100">{cm.label}</div>
                <div class="text-[11px] text-slate-400">{cm.summary}</div>
              </div>
            </label>
          {/each}
        </div>
      </div>
    {:else if store.v28WizardDraft.step === 4}
      <div class="chn-card flex flex-col gap-2 text-xs">
        <h3 class="font-semibold text-slate-100">Step 4 — Inspect Authorization Requirements</h3>
        <p class="text-slate-300">
          No external login popups, OAuth redirects, client secrets, passwords, or refresh tokens
          are collected in VAS Frontend Edition.
        </p>
        <div class="chn-card font-mono text-[11px] text-teal-200">
          {#if store.v28WizardDraft.method === 'manual'}
            Manual mode selected: 0 external OAuth scopes required. Destination will be marked
            identityStatus=&quot;unverified&quot; with externalDestinationId=null.
          {:else}
            Simulated Scopes Planned:
            {store.v28WizardDraft.requestedOperations
              .map((op) => `${store.v28WizardDraft.platformRef}.${op}.sim`)
              .join(', ') || 'None'}
          {/if}
        </div>
      </div>
    {:else if store.v28WizardDraft.step === 5}
      <div class="chn-card flex flex-col gap-2 text-xs">
        <h3 class="font-semibold text-slate-100">Step 5 — Simulate Authorization Outcome</h3>
        {#if store.v28WizardDraft.method === 'manual'}
          <p class="text-emerald-300">
            Manual-only destination registration bypasses external OAuth grant simulation. Click
            Next Step to enter destination metadata.
          </p>
        {:else}
          <label class="flex flex-col gap-1">
            <span class="text-slate-400">Simulated External Callback Outcome</span>
            <select class="chn-select" bind:value={store.v28WizardDraft.simulatedAuthOutcome}>
              {#each simulatedAuthOutcomes as out (out.id)}
                <option value={out.id}>{out.label}</option>
              {/each}
            </select>
          </label>
          <p class="text-[11px] text-slate-400">
            Selecting Denied or Cancelled deterministically blocks advancing to Step 6 without
            mutating any existing channel connections.
          </p>
        {/if}
      </div>
    {:else if store.v28WizardDraft.step === 6}
      <div class="chn-card flex flex-col gap-2.5 text-xs">
        <h3 class="font-semibold text-slate-100">Step 6 — Discover or Declare Destination</h3>
        {#if store.v28WizardDraft.method === 'manual'}
          <div class="grid gap-2 sm:grid-cols-2">
            <label class="flex flex-col gap-1">
              <span class="text-slate-400">Manual Channel Display Name</span>
              <input
                type="text"
                class="chn-input"
                aria-label="Manual channel display name"
                bind:value={store.v28WizardDraft.manualCustomName}
              />
            </label>
            <label class="flex flex-col gap-1">
              <span class="text-slate-400">Mutable Public Handle</span>
              <input
                type="text"
                class="chn-input"
                aria-label="Manual channel handle"
                bind:value={store.v28WizardDraft.manualCustomHandle}
              />
            </label>
          </div>
        {:else if store.v28WizardDraft.discoveredCandidates.length === 0}
          <p class="text-amber-300">
            No simulated discovery fixtures cataloged for {store.v28WizardDraft.platformRef}; switch
            to Manual method or select YouTube / TikTok / Instagram / Twitch.
          </p>
        {:else}
          <div class="flex flex-col gap-1.5">
            {#each store.v28WizardDraft.discoveredCandidates as cand (cand.candidateId)}
              <label class="chn-card flex cursor-pointer items-start gap-2">
                <input
                  type="radio"
                  name="v28-discovered-cand"
                  value={cand.candidateId}
                  bind:group={store.v28WizardDraft.selectedCandidateId}
                />
                <div>
                  <div class="font-semibold text-slate-100">
                    {cand.displayName} ({cand.handle})
                  </div>
                  <div class="font-mono text-[10px] text-slate-400">
                    {cand.identifierNamespace}: {cand.externalDestinationId} · {cand.accountType}
                  </div>
                </div>
              </label>
            {/each}
          </div>
        {/if}
      </div>
    {:else if store.v28WizardDraft.step === 7}
      <div class="chn-card flex flex-col gap-2 text-xs">
        <h3 class="font-semibold text-slate-100">
          Step 7 — Verify Destination Identity &amp; Duplicate Guard
        </h3>
        <div class="chn-card">
          <div class="flex items-center justify-between gap-2">
            <span class="font-semibold text-slate-200">Duplicate Classification</span>
            <span
              class="chn-badge {wizardDuplicateCheck.classification === 'confirmed-duplicate'
                ? 'chn-badge-block'
                : wizardDuplicateCheck.classification === 'distinct-destination'
                  ? 'chn-badge-pass'
                  : 'chn-badge-warn'}"
            >
              {wizardDuplicateCheck.classification}
            </span>
          </div>
          <p class="mt-1 text-[11px] text-slate-300">{wizardDuplicateCheck.explanation}</p>
          <div class="mt-1 text-[10px] text-slate-400">
            autoMergePermitted: {String(wizardDuplicateCheck.autoMergePermitted)}
          </div>
        </div>

        {#if wizardReconnectIdentityCheck}
          <div class="chn-card border-amber-500/50">
            <div class="flex items-center justify-between gap-2">
              <span class="font-semibold text-slate-100">Reconnection Identity Guard</span>
              <span
                class="chn-badge {wizardReconnectIdentityCheck.outcome === 'same-identity-verified'
                  ? 'chn-badge-pass'
                  : 'chn-badge-block'}"
              >
                {wizardReconnectIdentityCheck.outcome}
              </span>
            </div>
            <p class="mt-1 text-[11px] text-slate-200">
              {wizardReconnectIdentityCheck.explanation}
            </p>
          </div>
        {/if}
      </div>
    {:else if store.v28WizardDraft.step === 8}
      <div class="chn-card flex flex-col gap-2 text-xs">
        <h3 class="font-semibold text-slate-100">Step 8 — Resolve Initial Capability Snapshot</h3>
        <div class="chn-table-wrap">
          <table class="chn-table">
            <thead>
              <tr>
                <th>Operation</th>
                <th>Technical Availability</th>
                <th>Simulated Grant</th>
              </tr>
            </thead>
            <tbody>
              {#each store.v28WizardDraft.requestedOperations as op (op)}
                {@const isManual = store.v28WizardDraft.method === 'manual'}
                {@const granted =
                  !isManual &&
                  (store.v28WizardDraft.simulatedAuthOutcome !== 'partially-granted' ||
                    op === store.v28WizardDraft.requestedOperations[0])}
                <tr>
                  <td class="font-mono text-slate-100">{op}</td>
                  <td>{isManual ? 'unsupported (manual only)' : 'supported'}</td>
                  <td>
                    <span class="chn-badge {granted ? 'chn-badge-pass' : 'chn-badge-warn'}">
                      {granted ? 'granted (sim)' : 'not-granted'}
                    </span>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>
    {:else if store.v28WizardDraft.step === 9}
      <div class="chn-card flex flex-col gap-2.5 text-xs">
        <h3 class="font-semibold text-slate-100">Step 9 — Configure Workspace Channel Binding</h3>
        <div class="grid gap-2 sm:grid-cols-3">
          <label class="flex flex-col gap-1">
            <span class="text-slate-400">Target Workspace</span>
            <select class="chn-select" bind:value={store.v28WizardDraft.targetWorkspaceId}>
              {#each store.dataset.workspaces as ws (ws.id)}
                <option value={ws.id}>{ws.label}</option>
              {/each}
            </select>
          </label>
          <label class="flex flex-col gap-1">
            <span class="text-slate-400">Sharing Policy</span>
            <select class="chn-select" bind:value={store.v28WizardDraft.sharingPolicy}>
              <option value="exclusive">Exclusive to Workspace</option>
              <option value="explicitly-shared">Explicitly Shared</option>
            </select>
          </label>
          <label class="flex flex-col gap-1">
            <span class="text-slate-400">Access Level</span>
            <select class="chn-select" bind:value={store.v28WizardDraft.accessLevel}>
              <option value="full-allowed-ops">Full Allowed Operations</option>
              <option value="read-only">Read-Only</option>
              <option value="restricted-operation-set">Restricted Operation Set</option>
            </select>
          </label>
        </div>
      </div>
    {:else}
      <div class="chn-card flex flex-col gap-2 text-xs">
        <h3 class="font-semibold text-slate-100">
          Step 10 — Final Review &amp; Atomic Local Registration
        </h3>
        <div class="grid gap-2 sm:grid-cols-2">
          <div class="chn-card">
            <div class="text-[10px] text-slate-400">Platform &amp; Method</div>
            <div class="font-semibold text-slate-100">
              {store.v28WizardDraft.platformRef} · {store.v28WizardDraft.method}
            </div>
          </div>
          <div class="chn-card">
            <div class="text-[10px] text-slate-400">Destination &amp; Identity Status</div>
            <div class="font-semibold text-slate-100">
              {store.v28WizardDraft.method === 'manual'
                ? `${store.v28WizardDraft.manualCustomName} (unverified · null external ID)`
                : `${selectedWizardCandidate?.displayName ?? 'Candidate'} (${selectedWizardCandidate?.externalDestinationId ?? 'null'})`}
            </div>
          </div>
          <div class="chn-card">
            <div class="text-[10px] text-slate-400">Workspace Binding</div>
            <div class="text-slate-200">
              {store.v28WizardDraft.targetWorkspaceId} · {store.v28WizardDraft.sharingPolicy} · {store
                .v28WizardDraft.accessLevel}
            </div>
          </div>
          <div class="chn-card">
            <div class="text-[10px] text-slate-400">Security &amp; Honesty Guarantee</div>
            <div class="text-emerald-300">
              Zero credentials stored · Synchronizes canonical V27 + V28 registry
            </div>
          </div>
        </div>
      </div>
    {/if}

    <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2">
      <button
        type="button"
        class="chn-btn"
        disabled={store.v28WizardDraft.step === 1}
        onclick={() => store.backV28WizardStep()}
      >
        &larr; Previous Step
      </button>

      {#if store.v28WizardDraft.step < 10}
        <button
          type="button"
          class="chn-btn chn-btn-primary"
          onclick={() => store.advanceV28WizardStep()}
        >
          Next Step ({store.v28WizardDraft.step}/10) &rarr;
        </button>
      {:else}
        <button
          type="button"
          class="chn-btn chn-btn-primary"
          onclick={() => store.commitV28WizardRegistration()}
        >
          Commit Local Registration
        </button>
      {/if}
    </div>
  </section>
{/if}
