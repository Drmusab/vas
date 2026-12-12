<script lang="ts">
  import {
    Activity,
    AlertOctagon,
    Cpu,
    Database,
    RefreshCw,
    ShieldAlert,
    Terminal,
  } from 'lucide-svelte';
  import type { StudioWorkspaceStore } from '$lib/studio/workspace.svelte';

  let { store }: { store: StudioWorkspaceStore } = $props();

  let workspaceSessions = $derived(
    store.data.sessions.filter((s) => s.workspaceId === store.activeWorkspace.id),
  );
</script>

<div class="st-center-stage space-y-4" aria-label="Studio operations, reconciliation, and recovery">
  <!-- Active Sessions & Single-Writer Ownership Health -->
  <section class="st-card space-y-2.5">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
          <Activity size={14} class="text-teal-400" />
          <span>Active CIB Sessions &amp; Single-Writer Ownership ({workspaceSessions.length})</span
          >
        </h2>
        <p class="text-[10px] text-slate-400">
          Monitors simulated session connections, permission scopes, and canonical single-writer
          document locks.
        </p>
      </div>
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="st-btn danger"
          onclick={() => store.simulateSingleWriterConflict()}
        >
          Simulate Writer Conflict
        </button>
        <button type="button" class="st-btn" onclick={() => store.resolveSingleWriterConflict()}>
          Resolve Writer Lock
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-2.5 md:grid-cols-3">
      {#each workspaceSessions as sess (sess.id)}
        <div class="st-card-elevated space-y-1 text-[10px]">
          <div class="flex items-center justify-between">
            <strong class="font-mono text-slate-100">{sess.id}</strong>
            <span
              class="st-badge {sess.state === 'ready' || sess.state === 'active'
                ? 'ok'
                : sess.state === 'error'
                  ? 'err'
                  : 'sim'}"
            >
              {sess.state}
            </span>
          </div>
          <div class="text-[9.5px] text-slate-300">
            Provider: <strong class="text-teal-300">{sess.providerId}</strong> · Observed Rev:
            <strong class="font-mono text-amber-300">{sess.observedRevisionId ?? 'none'}</strong>
          </div>
          <div class="text-[9px] text-slate-400">
            Scopes: {sess.permissionScopeIds.join(', ') || 'none'}
          </div>
        </div>
      {/each}
    </div>
  </section>

  <!-- Commands, Receipts, Unknown-Outcome & Partial-Batch Recovery Inspector -->
  <section class="st-card space-y-3" aria-label="Command receipt and retry safety inspector">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
          <Terminal size={14} class="text-amber-400" />
          <span>Command Receipts, Reconciliation &amp; Retry Safety</span>
        </h2>
        <p class="text-[10px] text-slate-400">
          Unknown-outcome commands (`lost-acknowledgment`) and partial batches (`2/3 succeeded`)
          strictly block blind automatic resends.
        </p>
      </div>

      <label class="flex items-center gap-1.5 text-[10px]">
        <span class="text-slate-300">Inspect Command:</span>
        <select
          class="st-select"
          aria-label="Select CIB command to inspect"
          value={store.selectedCommandId}
          onchange={(e) => (store.selectedCommandId = e.currentTarget.value)}
        >
          {#each store.data.commands as cmd (cmd.id)}
            <option value={cmd.id}>
              {cmd.id} · editor.{cmd.operation.kind} (expected {cmd.expectedRevisionId ?? 'any'})
            </option>
          {/each}
        </select>
      </label>
    </div>

    {#if store.selectedCommand}
      {@const cmd = store.selectedCommand}
      {@const rcpt = store.selectedCommandReceipt}
      {@const recon = store.selectedCommandReconciliation}
      {@const retryEval = store.selectedCommandRetryEval}
      {@const unknownEval = store.selectedCommandUnknownEval}

      <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div class="st-card-elevated space-y-2 text-[10px]">
          <div class="flex items-center justify-between">
            <strong class="font-mono text-slate-100">{cmd.id} (`{cmd.idempotencyKey}`)</strong>
            <span
              class="st-badge {rcpt?.status === 'succeeded'
                ? 'ok'
                : rcpt?.status === 'unknown-outcome' || rcpt?.status === 'partial'
                  ? 'err'
                  : 'sim'}"
            >
              Receipt: {rcpt?.status ?? 'unacknowledged'}
            </span>
          </div>

          <div class="grid grid-cols-2 gap-1.5 text-[9.5px] text-slate-300">
            <div>Operation: <code class="text-teal-300">editor.{cmd.operation.kind}</code></div>
            <div>Risk Class: <strong>{cmd.riskClass}</strong></div>
            <div>
              Before Rev: <strong class="font-mono"
                >{rcpt?.beforeRevisionId ?? cmd.expectedRevisionId ?? 'unknown'}</strong
              >
            </div>
            <div>
              Reported After: <strong class="font-mono text-amber-300"
                >{rcpt?.reportedAfterRevisionId ?? 'unreported'}</strong
              >
            </div>
          </div>

          {#if rcpt && rcpt.stepOutcomes.length > 0}
            <div class="space-y-1 pt-1">
              <strong class="text-[9.5px] text-sky-300">Per-Step Execution Outcomes:</strong>
              {#each rcpt.stepOutcomes as step (step.operationIndex)}
                <div
                  class="flex items-center justify-between rounded bg-slate-950/60 px-2 py-1 text-[9px]"
                >
                  <span>#{step.operationIndex + 1} {step.operationKind}: {step.detail}</span>
                  <span
                    class="st-badge {step.status === 'succeeded'
                      ? 'ok'
                      : step.status === 'failed'
                        ? 'err'
                        : 'sim'}"
                  >
                    {step.status}
                  </span>
                </div>
              {/each}
            </div>
          {/if}
        </div>

        <div class="st-card-elevated space-y-2 text-[10px]">
          <div class="flex items-center justify-between">
            <strong class="text-slate-100">Reconciliation &amp; Retry Eligibility</strong>
            {#if retryEval?.manualRetryReviewEligible}
              <span class="st-badge ok">Guarded Manual Retry Permitted</span>
            {:else}
              <span class="st-badge err" data-auto-retry-blocked="true">
                <ShieldAlert size={11} />
                <span>Automatic Retry Blocked</span>
              </span>
            {/if}
          </div>

          {#if unknownEval?.isUnknownOutcome}
            <div
              class="rounded border border-rose-500/50 bg-rose-950/35 p-2 text-[9.5px] text-rose-200"
            >
              <AlertOctagon size={12} class="inline" />
              <strong> Unknown Outcome Detected:</strong>
              {unknownEval.explanation}
            </div>
          {/if}

          <p class="text-[9.5px] text-slate-300">
            <strong>Retry Policy Verdict:</strong>
            {retryEval?.blockingReasons[0] ??
              'Auto-retry is always disabled; manual retry review permitted after snapshot reconciliation.'}
          </p>

          {#if recon}
            <div class="rounded bg-slate-950/60 p-2 text-[9.5px] text-slate-300">
              <div>
                Reconciliation Result: <strong class="text-amber-300">{recon.result}</strong> ·
                Recommended Action: <strong class="text-teal-300">{recon.recommendedAction}</strong>
              </div>
              {#each recon.findings as f (f)}
                <p class="mt-0.5 text-slate-400">• {f}</p>
              {/each}
            </div>
          {/if}

          <button
            type="button"
            class="st-btn"
            disabled={!retryEval?.manualRetryReviewEligible}
            title={retryEval?.blockingReasons[0] ?? 'Prepare guarded manual retry'}
          >
            <RefreshCw size={12} />
            <span>
              {retryEval?.manualRetryReviewEligible
                ? 'Prepare Guarded Retry'
                : 'Auto-Resend Disabled Until Snapshot Reconciled'}
            </span>
          </button>
        </div>
      </div>
    {/if}
  </section>

  <!-- Render & Processing Jobs (Studio State vs External Provider State) -->
  <section class="st-card space-y-2.5" aria-label="Studio render and processing jobs">
    <h2 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
      <Cpu size={14} class="text-sky-400" />
      <span
        >Render &amp; Processing Jobs ({store.workspaceJobs.length} · Separated VAS vs External State)</span
      >
    </h2>

    <div class="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
      {#each store.workspaceJobs as job (job.id)}
        <div class="st-card-elevated space-y-1.5 text-[10px]">
          <div class="flex flex-wrap items-center justify-between gap-1.5">
            <strong class="text-slate-100">{job.title}</strong>
            <div class="flex items-center gap-1">
              <span class="st-badge info">VAS: {job.state}</span>
              <span
                class="st-badge {job.externalState === 'completed'
                  ? 'ok'
                  : job.externalState === 'unknown' || job.externalState === 'failed'
                    ? 'err'
                    : 'sim'}"
              >
                Ext: {job.externalState}
              </span>
            </div>
          </div>
          <div class="flex flex-wrap gap-2 text-[9px] text-slate-400">
            <span>Provider: <strong class="text-teal-300">{job.providerId}</strong></span>
            <span>Doc Rev: <strong class="font-mono">{job.documentRevisionId}</strong></span>
            <span>Resource Budget: {job.gpuResourceClass} · ~{job.estimatedMemoryGb}GB RAM</span>
          </div>
          {#each job.failureFindings as ff (ff)}
            <p class="text-[9.5px] text-amber-200">! {ff}</p>
          {/each}
          {#each job.recoveryOptions as recOpt (recOpt)}
            <p class="text-[9px] text-sky-300">Recovery: {recOpt}</p>
          {/each}
        </div>
      {/each}
    </div>
  </section>

  <!-- Library Registration Requests Ledger -->
  <section class="st-card space-y-2" aria-label="Library registration requests">
    <h2 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
      <Database size={14} class="text-emerald-400" />
      <span>Library Registration Requests ({store.data.registrationRequests.length})</span>
    </h2>
    <div class="grid grid-cols-1 gap-2 md:grid-cols-2">
      {#each store.data.registrationRequests as req (req.id)}
        <div class="st-card-elevated flex items-center justify-between gap-2 text-[10px]">
          <div>
            <strong class="text-slate-100">{req.proposedAssetName}</strong>
            <div class="font-mono text-[9px] text-slate-400">
              Candidate: {req.candidateArtifactId} → {req.registeredAssetRef
                ? `${req.registeredAssetRef.assetId}@${req.registeredAssetRef.assetVersionId}`
                : 'Unregistered'}
            </div>
          </div>
          <span class="st-badge {req.status === 'simulated-registered' ? 'ok' : 'err'}">
            {req.status}
          </span>
        </div>
      {/each}
    </div>
  </section>
</div>
