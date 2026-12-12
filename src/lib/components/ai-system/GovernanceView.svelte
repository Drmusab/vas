<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { AuthorityMode } from '$lib/ai-system/domain';
  import { calculateAvailableBudget, validateBudgetReservation } from '$lib/ai-system/engines';
  import { aiSystemWorkspace, formatMicrosUsd } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const authorityModes: readonly AuthorityMode[] = [
    'observe',
    'analyze',
    'advise',
    'propose',
    'stage',
    'execute-with-approval',
    'policy-based-execution',
  ];

  // Live deterministic checks for Fixtures M & N on BA-RUN-TIGHT
  let tightAccount = $derived(
    store.budgetAccounts.find((b) => b.id === 'BA-RUN-TIGHT') ?? store.budgetAccounts[0],
  );
  let tightSummary = $derived(calculateAvailableBudget(tightAccount, store.budgetReservations));
  let competingOpCheck = $derived(
    validateBudgetReservation({
      requestedMicrosUsd: 35_000,
      costCertainty: 'bounded-fixture',
      account: tightAccount,
      existingReservations: store.budgetReservations,
    }),
  );
</script>

<div class="space-y-3">
  <!-- 1. Interactive Permission Policy Simulator (Section 22) -->
  <section class="ais-panel" aria-label="Permission Policy Simulator">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="shield" size={16} />
          <span>Default-Deny Permission Evaluator & Non-Cumulative Authority Simulator</span>
        </div>
        <p class="ais-panel-subtitle">
          Authority modes are descriptive and non-cumulative (Stage ≠ Observe ≠ Register). Explicit
          deny and safety prohibitions override allow and human approval.
        </p>
      </div>
      <span
        class="ais-badge {store.permissionSimulationResult.effect === 'allow'
          ? 'ais-badge-verified'
          : store.permissionSimulationResult.effect === 'require-approval'
            ? 'ais-badge-approval'
            : 'ais-badge-blocked'}"
      >
        Effect: {store.permissionSimulationResult.effect} ({store.permissionSimulationResult
          .precedenceLayerTriggered})
      </span>
    </div>

    <div class="flex flex-wrap gap-1.5 mb-2.5">
      <button
        type="button"
        class="ais-btn"
        onclick={() =>
          (store.policySimState = {
            ...store.policySimState,
            agentId: 'AGT-014',
            operationContractId: 'op-stage-review-report',
            resourceKind: 'staged-artifact',
            resourceId: 'ART-STG-901',
            targetWorkspaceId: store.workspaceId,
            expectedRevision: 'r1',
            actualRevision: 'r1',
            authorityMode: 'stage',
          })}
      >
        Stage Review Report (Allow)
      </button>
      <button
        type="button"
        class="ais-btn"
        onclick={() =>
          (store.policySimState = {
            ...store.policySimState,
            agentId: 'AGT-014',
            operationContractId: 'op-request-asset-registration',
            resourceKind: 'staged-artifact',
            resourceId: 'ART-STG-901',
            targetWorkspaceId: store.workspaceId,
            expectedRevision: 'r1',
            actualRevision: 'r1',
            authorityMode: 'execute-with-approval',
          })}
      >
        Library Registration (Require Approval)
      </button>
      <button
        type="button"
        class="ais-btn"
        onclick={() =>
          (store.policySimState = {
            ...store.policySimState,
            agentId: 'AGT-014',
            operationContractId: 'op-request-asset-registration',
            resourceKind: 'staged-artifact',
            resourceId: 'ART-STG-901',
            targetWorkspaceId: store.workspaceId,
            expectedRevision: 'r1',
            actualRevision: 'r1',
            authorityMode: 'stage',
          })}
      >
        Non-Cumulative Check: Stage Mode on Register (Deny)
      </button>
      <button
        type="button"
        class="ais-btn"
        onclick={() =>
          (store.policySimState = {
            ...store.policySimState,
            operationContractId: 'op-autonomous-self-modify',
          })}
      >
        Prohibited Self-Modification (Safety Deny)
      </button>
      <button
        type="button"
        class="ais-btn"
        onclick={() =>
          (store.policySimState = {
            ...store.policySimState,
            targetWorkspaceId: 'foreign-unauthorized-ws',
          })}
      >
        Cross-Workspace Access (Deny)
      </button>
    </div>

    <div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs mb-2.5">
      <label class="ais-panel-elevated block">
        <span class="text-slate-400">Authority Mode:</span>
        <select
          aria-label="Simulated authority mode"
          class="ais-select mt-1 w-full"
          value={store.policySimState.authorityMode}
          onchange={(e) =>
            (store.policySimState = {
              ...store.policySimState,
              authorityMode: (e.currentTarget as HTMLSelectElement).value as AuthorityMode,
            })}
        >
          {#each authorityModes as mode (mode)}
            <option value={mode}>{mode}</option>
          {/each}
        </select>
      </label>

      <label class="ais-panel-elevated block">
        <span class="text-slate-400">Operation Contract:</span>
        <select
          aria-label="Simulated operation contract"
          class="ais-select mt-1 w-full"
          value={store.policySimState.operationContractId}
          onchange={(e) =>
            (store.policySimState = {
              ...store.policySimState,
              operationContractId: (e.currentTarget as HTMLSelectElement).value,
            })}
        >
          <option value="op-compile-image-brief">op-compile-image-brief</option>
          <option value="op-stage-generated-media">op-stage-generated-media</option>
          <option value="op-stage-review-report">op-stage-review-report</option>
          <option value="op-request-asset-registration">op-request-asset-registration</option>
          <option value="op-autonomous-self-modify">op-autonomous-self-modify (Prohibited)</option>
        </select>
      </label>

      <label class="ais-panel-elevated block">
        <span class="text-slate-400">Expected Revision:</span>
        <input
          type="text"
          aria-label="Expected resource revision"
          class="ais-input mt-1 w-full"
          value={store.policySimState.expectedRevision}
          onchange={(e) =>
            (store.policySimState = {
              ...store.policySimState,
              expectedRevision: (e.currentTarget as HTMLInputElement).value,
            })}
        />
      </label>

      <label class="ais-panel-elevated block">
        <span class="text-slate-400">Target Workspace:</span>
        <input
          type="text"
          aria-label="Target workspace ID"
          class="ais-input mt-1 w-full"
          value={store.policySimState.targetWorkspaceId}
          onchange={(e) =>
            (store.policySimState = {
              ...store.policySimState,
              targetWorkspaceId: (e.currentTarget as HTMLInputElement).value,
            })}
        />
      </label>
    </div>

    <div class="ais-panel-elevated text-xs text-slate-200">
      <strong>Deterministic Evaluation Reason:</strong>
      {store.permissionSimulationResult.reasons.join(' ')}
    </div>
  </section>

  <!-- 2. Human Approval Queue & Single-Use Execution Grants (Section 23, Fixtures J, K, L) -->
  <div class="grid gap-3 xl:grid-cols-2">
    <section class="ais-panel" aria-label="Human Approval Queue">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="checks" size={16} />
            <span>Human Approval Gateway (Bound to Immutable Operation Snapshots)</span>
          </div>
          <p class="ais-panel-subtitle">
            Approvals bind to exact operationFingerprint, resource revision, destination, and cost
            ceiling — never free-text summaries.
          </p>
        </div>
        <span class="ais-badge ais-badge-approval">{store.pendingApprovalsCount} Pending</span>
      </div>

      <div class="space-y-2 text-xs">
        {#each store.scopedApprovals as req (req.id)}
          {@const snap = store.operationSnapshots.find((s) => s.id === req.operationSnapshotId)}
          <div class="ais-panel-elevated">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="text-slate-100">{req.id} · {req.approvalPhase}</strong>
              <span
                class="ais-badge {req.status === 'approved'
                  ? 'ais-badge-verified'
                  : req.status === 'pending'
                    ? 'ais-badge-approval'
                    : 'ais-badge-blocked'}"
              >
                {req.status}
              </span>
            </div>
            <p class="mt-1 text-slate-300">{req.proposedChangesSummary}</p>
            {#if snap}
              <div class="mt-1 font-mono text-[11px] text-slate-400">
                Target: {snap.targetOwner} · {snap.targetResourceRef.entityId}@{snap
                  .targetResourceRef.revisionId} · Max: {formatMicrosUsd(
                  snap.maxEstimatedCostMicrosUsd,
                )} · {snap.operationFingerprint}
              </div>
            {/if}

            {#if req.status === 'pending'}
              <div class="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  class="ais-btn ais-btn-primary"
                  onclick={() => store.approveRequest(req.id)}
                >
                  Approve & Issue Single-Use Grant
                </button>
                <button
                  type="button"
                  class="ais-btn ais-btn-danger"
                  onclick={() => store.rejectRequest(req.id)}
                >
                  Reject Request
                </button>
              </div>
            {/if}
          </div>
        {/each}
      </div>
    </section>

    <section class="ais-panel" aria-label="Scoped Execution Grants and Replay Protection">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="clipboard" size={16} />
            <span>Execution Grants & Replay / Tamper Protection (Fixtures K & L)</span>
          </div>
          <p class="ais-panel-subtitle">
            Test single-use replay rejection, parameter tampering rejection, and grant revocation in
            pure TypeScript handlers.
          </p>
        </div>
      </div>

      <div class="space-y-2 text-xs">
        {#each store.scopedGrants as grant (grant.id)}
          <div class="ais-panel-elevated">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="font-mono text-sky-300">{grant.id} (Run {grant.runId})</strong>
              <span
                class="ais-badge {grant.revokedAt
                  ? 'ais-badge-blocked'
                  : grant.consumedUses >= grant.maxUses
                    ? 'ais-badge-muted'
                    : 'ais-badge-verified'}"
              >
                {grant.revokedAt
                  ? 'revoked'
                  : grant.consumedUses >= grant.maxUses
                    ? `consumed (${grant.consumedUses}/${grant.maxUses})`
                    : `active (${grant.consumedUses}/${grant.maxUses})`}
              </span>
            </div>
            <div class="mt-1 font-mono text-[11px] text-slate-400">
              Fingerprint: {grant.operationFingerprint} · Ceiling:
              {formatMicrosUsd(grant.maxCostMicrosUsd)}
            </div>
            <div class="mt-2 flex flex-wrap gap-1.5">
              <button type="button" class="ais-btn" onclick={() => store.testGrantReplay(grant.id)}>
                Validate / Test Replay
              </button>
              <button
                type="button"
                class="ais-btn ais-btn-warn"
                onclick={() => store.testGrantParameterTamper(grant.id)}
              >
                Simulate Parameter Tamper
              </button>
              <button
                type="button"
                class="ais-btn ais-btn-danger"
                disabled={grant.revokedAt !== null || grant.consumedUses >= grant.maxUses}
                onclick={() => store.revokeGrant(grant.id)}
              >
                Revoke Grant
              </button>
            </div>
          </div>
        {/each}

        {#if store.selectedGrantTestResult}
          <div
            class="rounded border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-xs text-amber-200"
          >
            {store.selectedGrantTestResult}
          </div>
        {/if}
      </div>
    </section>
  </div>

  <!-- 3. Authorized Domain Command Gateway & Competing Budget Reservations (Sections 24 & 25, Fixtures M & N) -->
  <div class="grid gap-3 xl:grid-cols-2">
    <section class="ais-panel" aria-label="Authorized Domain Command Gateway">
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="send" size={16} />
          <span>Authorized Domain Command Gateway Receipts (Idempotent Owner Handoffs)</span>
        </div>
      </div>

      <div class="space-y-2 text-xs">
        {#each store.scopedReceipts as rec (rec.id)}
          <div class="ais-panel-elevated">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="text-slate-100">{rec.id} → Owner: {rec.ownerModule}</strong>
              <span
                class="ais-badge {rec.outcome === 'accepted'
                  ? 'ais-badge-verified'
                  : 'ais-badge-blocked'}"
              >
                {rec.outcome}
              </span>
            </div>
            <div class="mt-0.5 font-mono text-[11px] text-slate-400">
              idempotencyKey: {rec.idempotencyKey}
            </div>
            <p class="mt-1 text-slate-300">{rec.reason}</p>
          </div>
        {/each}
      </div>
    </section>

    <section class="ais-panel" aria-label="Budget Reservation Contention">
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="chart" size={16} />
          <span>Bounded Run Reservation Contention (Fixtures M & N · {tightAccount.id})</span>
        </div>
        <span class="ais-badge ais-badge-approval">
          Available: {formatMicrosUsd(tightSummary.availableMicrosUsd)}
        </span>
      </div>

      <div class="space-y-2 text-xs">
        <div class="ais-panel-elevated">
          <div>
            Limit: <strong>{formatMicrosUsd(tightSummary.configuredLimitMicrosUsd)}</strong> ·
            Confirmed Spend:
            <strong>{formatMicrosUsd(tightSummary.confirmedSpendMicrosUsd)}</strong>
            · Active Reservation (RES-502):
            <strong>{formatMicrosUsd(tightSummary.activeReservedMicrosUsd)}</strong>
          </div>
          <p class="mt-1 text-slate-400">
            Settled reservations are never double-counted; active reservations immediately reduce
            available balance for concurrent operations.
          </p>
        </div>
        <div class="ais-panel-elevated">
          <div class="font-semibold text-rose-300">
            Competing $0.035 Operation Check: {competingOpCheck.allowed ? 'Allowed' : 'BLOCKED'}
          </div>
          <p class="mt-0.5 text-slate-300">{competingOpCheck.reasons[0]}</p>
        </div>
      </div>
    </section>
  </div>
</div>
