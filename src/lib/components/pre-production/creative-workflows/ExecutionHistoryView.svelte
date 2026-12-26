<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { correlateNodeAttempt } from '$lib/creative-workflows/services';
  import type { CreativeWorkflowsStore } from '$lib/creative-workflows/workspace.svelte';

  let { store }: { store: CreativeWorkflowsStore } = $props();
</script>

<section class="flex flex-1 flex-col" aria-label="Execution History and Event Replay">
  <div class="border-b border-slate-800 px-4 py-3">
    <div class="eyebrow">PRE-PRODUCTION · CREATIVE WORKFLOWS V12</div>
    <h1 class="text-lg font-semibold text-slate-100">
      Execution History, Truthful Cancellation &amp; Deterministic Replay
    </h1>
    <p class="text-[11px] text-slate-400">
      Separates local workflow run status, external provider job status, candidate artifact
      freshness, and human review. Replay reconstructs recorded mock events without re-running media
      engines.
    </p>
  </div>

  <div class="grid flex-1 gap-4 p-4 lg:grid-cols-[1.15fr_1fr]">
    <!-- Run List -->
    <div class="space-y-2.5" aria-label="Simulated workflow runs">
      {#each store.workspaceRuns as run (run.id)}
        <button
          type="button"
          data-run-row={run.id}
          class="cw-card w-full text-start transition {store.selectedRun?.id === run.id
            ? 'border-teal-400 bg-slate-900'
            : ''}"
          onclick={() => (store.selectedRunId = run.id)}
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <strong class="font-mono text-xs text-teal-300">{run.id}</strong>
              <span class="text-xs font-semibold text-slate-100">{run.scopeLabel}</span>
            </div>
            <div class="flex items-center gap-1.5">
              <span
                class="cw-pill"
                class:ok={run.status === 'completed'}
                class:err={run.status === 'failed' ||
                  run.status === 'unknown-outcome' ||
                  run.status === 'budget-exhausted'}
                class:sim={run.status === 'cancel-requested' ||
                  run.status === 'cancelled' ||
                  run.status === 'completed-after-cancel'}
              >
                Run: {run.status}
              </span>
              <span class="cw-pill">External Job: {run.externalJobStatus}</span>
            </div>
          </div>

          <div class="mt-2 flex flex-wrap gap-3 text-[10px] text-slate-400">
            <span>Revision: <strong class="text-slate-200">{run.workflowRevisionId}</strong></span>
            <span>Plan: <strong class="text-slate-200">{run.planId}</strong></span>
            <span>Auth: <strong class="text-slate-200">{run.authorizationId}</strong></span>
            {#if run.providerJobId}
              <span>Provider Job: <strong class="text-slate-200">{run.providerJobId}</strong></span>
            {/if}
            <span>Sim Duration: {(run.simulatedDurationMs / 1000).toFixed(1)}s</span>
          </div>
        </button>
      {/each}
    </div>

    <!-- Selected Run Diagnosis, Cancellation Truth & Replay Inspector -->
    {#if store.selectedRun && store.selectedRunReduced && store.selectedRunCancellation}
      {@const run = store.selectedRun}
      {@const reduced = store.selectedRunReduced}
      {@const cancelInfo = store.selectedRunCancellation}
      {@const envelopes = store.data.runEvents[run.id] ?? []}
      {@const recordedAttempts = store.data.attempts.filter((a) => a.runId === run.id)}
      {@const runAttempts = recordedAttempts.length ? recordedAttempts : reduced.attempts}

      <div class="space-y-3">
        <!-- Cancellation & Outcome Governance Card -->
        <div class="cw-card space-y-2 text-[10.5px]">
          <div class="flex items-center justify-between">
            <strong class="text-slate-100"
              >Cancellation, Outcome &amp; Retry Governance ({run.id})</strong
            >
            <span class="cw-pill sim">Simulated Telemetry</span>
          </div>

          <div class="rounded border border-slate-800 bg-slate-950/80 p-2.5 space-y-1 text-[10px]">
            <div><strong>Cancellation Mode:</strong> {cancelInfo.mode}</div>
            <div>
              <strong>External Job Stop Confirmed:</strong>
              {cancelInfo.externalConfirmedStopped ? 'Yes (mock ack)' : 'No'}
            </div>
            <div>
              <strong>Hardware GPU / VRAM Release Confirmed:</strong>
              No (Frontend-only; never claimed without runtime verification)
            </div>
            <div>
              <strong>Provider Spend Stopped Confirmed:</strong>
              {cancelInfo.providerSpendStoppedConfirmed ? 'Simulated Ack' : 'Unconfirmed'}
            </div>
            <p class="pt-1 text-amber-200">{cancelInfo.explanation}</p>
          </div>

          <div class="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              class="cw-btn"
              onclick={() => store.requestRunCancellation(run.id, 'best-effort-active')}
            >
              Simulate Best-Effort Cancel (External Active)
            </button>
            <button
              type="button"
              class="cw-btn"
              onclick={() => store.requestRunCancellation(run.id, 'confirmed')}
            >
              Simulate Confirmed Cancel Ack
            </button>
            <button
              type="button"
              class="cw-btn primary"
              onclick={() => store.prepareRetryForSelectedRun()}
            >
              <Icon name="refresh" size={12} />
              <span>Prepare Governed Retry Plan</span>
            </button>
          </div>
        </div>

        <!-- Correlation Chain: VAS Run -> Node Attempt -> Provider Job -> Candidate Artifacts -->
        <div class="cw-card space-y-2 text-[10px]">
          <strong class="block text-slate-100">
            Traceable Correlation (Run → Attempt → Provider Job → Candidates)
          </strong>
          {#each runAttempts as att (att.attemptId)}
            {@const corr = correlateNodeAttempt(
              run,
              runAttempts,
              store.workspaceCandidates,
              att.attemptId,
            )}
            <div class="rounded border border-slate-800 bg-slate-950/70 p-2 space-y-1">
              <div class="flex justify-between">
                <span class="font-mono text-teal-300">{att.attemptId} (Node: {att.nodeId})</span>
                <span class="cw-pill" class:err={att.state === 'failed'}>{att.state}</span>
              </div>
              <div class="text-slate-400">
                Provider Job: {corr.providerJobId ?? 'local'} · Candidates:
                {corr.candidateArtifactIds.join(', ') || 'none'}
              </div>
              {#if att.errorCode}
                <div class="text-red-300">
                  [{att.errorCode}] {att.errorMessage}
                </div>
              {/if}
            </div>
          {:else}
            <p class="text-slate-400">Summary fixture run (inspect event envelopes below).</p>
          {/each}
        </div>

        <!-- Deterministic Event Replay Controls -->
        <div class="cw-card space-y-2 text-[10px]">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-slate-100">
              Historical Event Replay ({store.replayEventLimitByRun[run.id] ?? envelopes.length} / {envelopes.length})
            </strong>
            <div class="flex gap-1">
              <button
                type="button"
                class="cw-btn text-[9px]"
                onclick={() => store.resetReplayToStart(run.id)}
              >
                Reset
              </button>
              <button
                type="button"
                class="cw-btn text-[9px]"
                onclick={() => store.stepReplay(run.id, -1)}
              >
                −1
              </button>
              <button
                type="button"
                class="cw-btn text-[9px]"
                onclick={() => store.stepReplay(run.id, 1)}
              >
                +1
              </button>
              <button
                type="button"
                class="cw-btn text-[9px]"
                onclick={() => store.completeReplay(run.id)}
              >
                All
              </button>
            </div>
          </div>
          <p class="text-[9px] text-slate-400">
            Playback steps through immutable recorded mock envelopes; it never re-executes
            non-deterministic models.
          </p>
          <ol
            class="max-h-52 space-y-1 overflow-y-auto border-t border-slate-800 pt-2 font-mono text-[9px]"
          >
            {#each envelopes.slice(0, store.replayEventLimitByRun[run.id] ?? envelopes.length) as env (env.eventId)}
              <li class="flex items-center justify-between rounded bg-slate-950/70 px-2 py-1">
                <span>#{env.sequence} [{env.event.kind}]</span>
                <span class="text-slate-500">{env.timestamp}</span>
              </li>
            {:else}
              <li class="text-slate-400">No recorded event sequence for this summary fixture.</li>
            {/each}
          </ol>
          {#if reduced.quarantinedLateCandidateIds.length > 0}
            <div class="rounded border border-amber-500/40 bg-amber-950/30 p-2 text-amber-200">
              Quarantined Late Candidates: {reduced.quarantinedLateCandidateIds.join(', ')}
            </div>
          {/if}
        </div>
      </div>
    {/if}
  </div>
</section>
