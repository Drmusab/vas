<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace, formatMicrosUsd } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  let completedValidCount = $derived(
    store.scopedRuns.filter((r) => r.status === 'completed' && r.outputValidity === 'valid').length,
  );
  let totalScopedCount = $derived(store.scopedRuns.length);
  let reconciliationCount = $derived(
    store.scopedRuns.filter((r) => r.status === 'awaiting-reconciliation').length,
  );
</script>

<div class="space-y-3">
  <!-- 1. Operational Metrics with Explicit Denominators (Section 27.5) -->
  <section class="ais-panel" aria-label="Flight Recorder Operational Metrics">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="chart" size={16} />
          <span>AI Flight Recorder · Operational Telemetry (Denominators Explicitly Exposed)</span>
        </div>
        <p class="ais-panel-subtitle">
          Separates transport/run status, external job status, and semantic output validity across
          workspace runs.
        </p>
      </div>
      <span class="ais-badge ais-badge-ops">Simulated run traces</span>
    </div>

    <div class="ais-kpi-strip">
      <div class="ais-kpi-card">
        <span class="ais-kpi-label">Valid Task Completion</span>
        <span class="ais-kpi-value">
          {totalScopedCount > 0
            ? `${Math.round((completedValidCount / totalScopedCount) * 100)}%`
            : 'Unavailable'}
        </span>
        <span class="ais-kpi-meta">{completedValidCount} / {totalScopedCount} workspace runs</span>
      </div>
      <div class="ais-kpi-card">
        <span class="ais-kpi-label">Unknown External Outcomes</span>
        <span class="ais-kpi-value text-amber-300">{reconciliationCount}</span>
        <span class="ais-kpi-meta"
          >{reconciliationCount} / {totalScopedCount} awaiting reconciliation</span
        >
      </div>
      <div class="ais-kpi-card">
        <span class="ais-kpi-label">Selected Trace Wall-Clock</span>
        <span class="ais-kpi-value text-sky-300">
          {(store.selectedRunTiming.wallClockMs / 1000).toFixed(1)}s
        </span>
        <span class="ais-kpi-meta">
          Merged intervals ({(store.selectedRunTiming.summedSpanWorkMs / 1000).toFixed(1)}s summed
          work)
        </span>
      </div>
      <div class="ais-kpi-card">
        <span class="ais-kpi-label">Base64 Blobs in Trace</span>
        <span class="ais-kpi-value text-emerald-300">0 bytes</span>
        <span class="ais-kpi-meta">Reference-only artifact provenance</span>
      </div>
    </div>
  </section>

  <!-- 2. Run Explorer & Safe Run Replay Controls (Sections 27.1 & 28) -->
  <section class="ais-panel" aria-label="Run Explorer and Safe Replay">
    <div class="ais-panel-header">
      <div class="ais-panel-title">
        <Icon name="list" size={16} />
        <span>Run Explorer & Safe Run Replay Modes</span>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <label class="text-xs text-slate-300">
          Status:
          <select
            aria-label="Filter runs by status"
            class="ais-select ml-1"
            value={store.runStatusFilter}
            onchange={(e) => (store.runStatusFilter = (e.currentTarget as HTMLSelectElement).value)}
          >
            <option value="all">All Statuses</option>
            <option value="completed">completed</option>
            <option value="awaiting-review">awaiting-review</option>
            <option value="awaiting-reconciliation">awaiting-reconciliation</option>
            <option value="blocked">blocked</option>
            <option value="failed">failed</option>
          </select>
        </label>

        <button
          type="button"
          class="ais-btn"
          onclick={() => store.executeSafeReplay('inspect-recorded')}
        >
          Inspect Recorded Run
        </button>
        <button
          type="button"
          class="ais-btn ais-btn-primary"
          onclick={() => store.executeSafeReplay('replay-with-fixtures')}
        >
          Replay With Recorded Fixtures ($0.00)
        </button>
        <button
          type="button"
          class="ais-btn"
          disabled
          title="Live rerun requires future runtime gate AIS-RUNTIME-00"
        >
          Rerun Live (Unsupported in Frontend)
        </button>
      </div>
    </div>

    {#if store.lastReplaySummary}
      <div
        class="mb-2.5 rounded border border-teal-500/40 bg-teal-950/30 px-3 py-1.5 text-xs text-teal-200"
      >
        {store.lastReplaySummary}
      </div>
    {/if}

    <div class="ais-table-wrap">
      <table class="ais-table">
        <thead>
          <tr>
            <th>Run ID</th>
            <th>Task</th>
            <th>Run Status</th>
            <th>External Job Status</th>
            <th>Output Validity</th>
            <th>Failure / Guard</th>
            <th>Select</th>
          </tr>
        </thead>
        <tbody>
          {#each store.scopedRuns as run (run.id)}
            {@const extJob = store.externalJobs.find((j) => j.runId === run.id)}
            <tr class:is-selected={store.selectedRun?.id === run.id}>
              <td class="font-mono font-semibold text-sky-300">{run.id}</td>
              <td>{run.taskTitle}</td>
              <td>
                <span
                  class="ais-badge {run.status === 'completed'
                    ? 'ais-badge-verified'
                    : run.status === 'failed' || run.status === 'blocked'
                      ? 'ais-badge-blocked'
                      : 'ais-badge-approval'}"
                >
                  {run.status}
                </span>
              </td>
              <td>
                <span class="ais-badge ais-badge-muted">
                  {extJob?.status ?? 'not-dispatched'}
                </span>
              </td>
              <td>
                <span
                  class="ais-badge {run.outputValidity === 'valid'
                    ? 'ais-badge-verified'
                    : run.outputValidity === 'invalid'
                      ? 'ais-badge-blocked'
                      : 'ais-badge-approval'}"
                >
                  {run.outputValidity}
                </span>
              </td>
              <td class="text-xs text-slate-400">{run.failureCategory}</td>
              <td>
                <button
                  type="button"
                  class="ais-btn"
                  onclick={() => (store.selectedRunId = run.id)}
                >
                  Inspect Trace
                </button>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- 3. Parallel-Aware Trace Waterfall & Cancellation/Reconciliation Workbench -->
  {#if store.selectedRun}
    {@const run = store.selectedRun}
    {@const wallMax = Math.max(1, store.selectedRunTiming.wallClockMs)}
    <section class="ais-panel" aria-label="Recorded decisions">
      <h2 class="ais-panel-title">Flight Recorder · {run.id}</h2>
      <ol class="space-y-2 text-xs">
        {#each store.selectedRunEvents as event (event.id)}
          <li class="border-l-2 border-teal-600 pl-3 break-words">
            <strong>{event.sequence} · {event.eventType}</strong> · {event.occurredAt} · {event
              .actorRef.id}
            <p>{event.summary}</p>
            <small>{event.evidenceRefs.join(' · ')}</small>
          </li>
        {:else}<li>No recorded events for this fixture.</li>{/each}
      </ol>
    </section>
    <div class="grid gap-3 xl:grid-cols-2">
      <section class="ais-panel" aria-label="Parallel-Aware Trace Waterfall">
        <div class="ais-panel-header">
          <div>
            <div class="ais-panel-title">
              <Icon name="timeline" size={16} />
              <span
                >Trace Waterfall · {run.id} (Merged Wall-Clock: {store.selectedRunTiming
                  .wallClockMs} ms)</span
              >
            </div>
            <p class="ais-panel-subtitle">
              Parallel overlapping spans save {store.selectedRunTiming.parallelSavingsMs} ms — never summed
              as sequential latency.
            </p>
          </div>
        </div>

        {#if store.selectedRunSpans.length === 0}
          <div class="ais-panel-elevated text-xs text-slate-400">
            Select <strong>RUN-2041</strong> to inspect the full 7-span parallel waterfall, or see
            event log on the right for {run.id}.
          </div>
        {:else}
          <div class="space-y-2 text-xs">
            {#each store.selectedRunSpans as sp (sp.id)}
              {@const leftPct = Math.min(95, (sp.startOffsetMs / wallMax) * 100)}
              {@const widthPct = Math.max(
                4,
                Math.min(100 - leftPct, (sp.durationMs / wallMax) * 100),
              )}
              <div class="ais-panel-elevated">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="font-semibold text-slate-200">
                    {sp.parentSpanId ? '↳ ' : ''}{sp.label}
                  </span>
                  <span class="font-mono text-[11px] text-slate-400">
                    +{sp.startOffsetMs}ms · {sp.durationMs}ms · {formatMicrosUsd(
                      sp.settledCostMicrosUsd ?? 0,
                    )}
                  </span>
                </div>
                <div class="mt-1.5 h-2.5 w-full rounded bg-[#0b1118] relative overflow-hidden">
                  <div
                    class="h-full rounded bg-gradient-to-r from-[#38bdf8] to-[#2dd4bf]"
                    style="margin-inline-start: {leftPct}%; width: {widthPct}%;"
                  ></div>
                </div>
                <div class="mt-1 text-[11px] text-slate-400">{sp.sanitizedSummary}</div>
              </div>
            {/each}
          </div>
        {/if}
      </section>

      <section class="ais-panel" aria-label="Cancellation, Retry Safety and Reconciliation">
        <div class="ais-panel-header">
          <div class="ais-panel-title">
            <Icon name="refresh" size={16} />
            <span>Cancellation, Retry Safety & External Reconciliation ({run.id})</span>
          </div>
          <button
            type="button"
            class="ais-btn ais-btn-warn"
            onclick={() => store.requestCancelSelectedRun()}
          >
            Request Cancel
          </button>
        </div>

        <div class="space-y-2 text-xs">
          {#if store.selectedRunCancellation}
            <div class="ais-panel-elevated">
              <div class="font-semibold text-slate-200">
                Cancellation State: {store.selectedRunCancellation.state}
              </div>
              <p class="mt-0.5 text-slate-300">{store.selectedRunCancellation.explanation}</p>
            </div>
          {/if}

          {#if store.selectedRunRetryCheck}
            <div class="ais-panel-elevated">
              <div class="flex items-center justify-between">
                <strong class="text-slate-200">Retry Safety Gate</strong>
                <span
                  class="ais-badge {store.selectedRunRetryCheck.eligible
                    ? 'ais-badge-verified'
                    : 'ais-badge-blocked'}"
                >
                  {store.selectedRunRetryCheck.eligible ? 'Retry Eligible' : 'Retry Blocked'}
                </span>
              </div>
              <p class="mt-1 text-slate-300">{store.selectedRunRetryCheck.reasons.join(' ')}</p>
            </div>
          {/if}

          {#each store.selectedRunJobs as job (job.id)}
            <div class="ais-panel-elevated">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <strong class="font-mono text-amber-300">{job.id} ({job.status})</strong>
                {#if job.status === 'unknown-outcome'}
                  <div class="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      class="ais-btn"
                      onclick={() => store.reconcileJob(job.id, 'confirmed-cancelled')}
                    >
                      Reconcile: Confirmed Cancelled
                    </button>
                    <button
                      type="button"
                      class="ais-btn ais-btn-primary"
                      onclick={() => store.reconcileJob(job.id, 'completed-staged-output')}
                    >
                      Reconcile: Recover Staged Output
                    </button>
                  </div>
                {/if}
              </div>
              <p class="mt-1 text-slate-400">{job.reconciliationNotes}</p>
            </div>
          {/each}
        </div>
      </section>
    </div>
  {/if}

  <!-- 4. Staged Artifact & Decision Provenance (Section 29: Reference-Only, Zero Base64) -->
  <section class="ais-panel" aria-label="Staged Artifact and Decision Provenance">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="folder" size={16} />
          <span>Artifact & Decision Provenance (Staging ≠ Canonical Media Library Asset)</span>
        </div>
        <p class="ais-panel-subtitle">
          Stores lightweight references and unverified fixture hashes only. Media Library retains
          canonical asset, revision, and rights ownership.
        </p>
      </div>
      <a href="/library" class="ais-btn no-underline">Open Media Library</a>
    </div>

    <div class="grid gap-2.5 lg:grid-cols-2 text-xs">
      {#each store.scopedArtifacts as art (art.id)}
        <div class="ais-panel-elevated">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="font-mono text-teal-300">{art.id} ({art.mediaType})</strong>
            <span
              class="ais-badge {art.lifecycleStatus === 'registered-by-owner'
                ? 'ais-badge-verified'
                : 'ais-badge-approval'}"
            >
              {art.lifecycleStatus}
            </span>
          </div>
          <div class="mt-1 text-slate-300">
            Staging Ref: <span class="font-mono">{art.stagingRef}</span>
          </div>
          <div class="mt-0.5 text-slate-400">
            Origin: {art.originRunId} · Scene: {art.sceneOrShotRef.entityId}@{art.sceneOrShotRef
              .revisionId} · Hash verified: false · Rights verified: false
          </div>
          <div class="mt-0.5 text-sky-300">
            Canonical Library Ref:
            {art.canonicalLibraryAssetRef
              ? `${art.canonicalLibraryAssetRef.entityId}@${art.canonicalLibraryAssetRef.revisionId}`
              : 'None (Staged only)'}
          </div>
        </div>
      {/each}
    </div>
  </section>
</div>
