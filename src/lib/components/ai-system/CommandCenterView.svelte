<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { VerticalSliceFailurePreset } from '$lib/ai-system/workspace.svelte';
  import { aiSystemWorkspace, formatMicrosUsd } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const slicePresets: readonly { id: VerticalSliceFailurePreset; label: string }[] = [
    { id: 'happy-path', label: 'Happy Path (SC-03@r7 → Staged → AGT-014 → Library Receipt)' },
    { id: 'generation-denied', label: 'Failure: Generation Permission Denied' },
    { id: 'budget-exhausted', label: 'Failure: Budget Exhausted Before Dispatch' },
    { id: 'context-mismatch', label: 'Failure: Context Scene Revision Mismatch (r6 != r7)' },
    { id: 'invalid-output', label: 'Failure: Transport OK · Output Schema Invalid' },
    { id: 'registration-rejected', label: 'Failure: Phase 3 Library Registration Rejected' },
    { id: 'stale-approval', label: 'Failure: Stale Approval Invalidated' },
    { id: 'cancellation-unconfirmed', label: 'Edge: Cancel Requested (Provider Unconfirmed)' },
    { id: 'unknown-external-outcome', label: 'Edge: Unknown External Job Outcome' },
    { id: 'duplicate-registration-prevented', label: 'Guard: Duplicate Idempotency Key Prevented' },
  ];
</script>

<div class="space-y-3">
  <!-- 1. Separated Operational Metrics vs Historical Skills Map Audit Snapshot -->
  <section class="ais-panel" aria-label="Operational summary">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="compass" size={16} />
          <span>Operational Intelligence Summary</span>
        </div>
        <p class="ais-panel-subtitle">
          Simulated control-plane metrics are strictly separated from the dated Skills Map audit
          snapshot ({store.skillsMapSummary.snapshotDate}).
        </p>
      </div>
      <span class="ais-badge ais-badge-muted">Fixture-based evaluation</span>
    </div>

    <div class="ais-kpi-strip">
      <a href="/ai-system/agents" class="ais-kpi-card no-underline">
        <span class="ais-kpi-label">Registered Agents</span>
        <span class="ais-kpi-value">{store.operationalSummary.registeredAgentsCount}</span>
        <span class="ais-kpi-meta"
          >{store.operationalSummary.releasedAgentsCount} released & eligible</span
        >
      </a>
      <a href="/ai-system/skills-tools" class="ais-kpi-card no-underline">
        <span class="ais-kpi-label">Demo-Certified Caps</span>
        <span class="ais-kpi-value text-[#2dd4bf]"
          >{store.operationalSummary.demoCertifiedCount}</span
        >
        <span class="ais-kpi-meta">Synthetic receipts only</span>
      </a>
      <a href="/ai-system/skills-tools" class="ais-kpi-card no-underline">
        <span class="ais-kpi-label">Prototype Skills</span>
        <span class="ais-kpi-value text-amber-300"
          >{store.operationalSummary.prototypeCapabilitiesCount}</span
        >
        <span class="ais-kpi-meta">Capability not verified</span>
      </a>
      <a href="/ai-system/skills-tools" class="ais-kpi-card no-underline">
        <span class="ais-kpi-label">Skills Map Snapshot</span>
        <span class="ais-kpi-value">{store.skillsMapSummary.totalMappedSkills}</span>
        <span class="ais-kpi-meta"
          >{store.skillsMapSummary.totalScriptFiles.toLocaleString()} scripts ·
          {store.skillsMapSummary.meanAuditQuality} audit avg</span
        >
      </a>
      <a href="/ai-system/governance" class="ais-kpi-card no-underline">
        <span class="ais-kpi-label">Pending Approvals</span>
        <span class="ais-kpi-value text-amber-300"
          >{store.operationalSummary.pendingApprovalsCount}</span
        >
        <span class="ais-kpi-meta">Scoped snapshot binding</span>
      </a>
      <a href="/ai-system/runs-observability" class="ais-kpi-card no-underline">
        <span class="ais-kpi-label">Simulated Runs</span>
        <span class="ais-kpi-value text-sky-300">{store.scopedRuns.length}</span>
        <span class="ais-kpi-meta"
          >{store.operationalSummary.reconciliationRunsCount} awaiting reconciliation</span
        >
      </a>
      <a href="/ai-system/evolution-lab" class="ais-kpi-card no-underline">
        <span class="ais-kpi-label">Release Blockers</span>
        <span class="ais-kpi-value text-rose-300"
          >{store.operationalSummary.releaseBlockersCount}</span
        >
        <span class="ais-kpi-meta">AGT-014 v1.3 gate blocked</span>
      </a>
    </div>
  </section>

  {#if store.sceneAvailable}
    {@const run = store.sceneRun}
    {@const snap = store.sceneSnapshot}
    {@const req = store.sceneRequest}
    {@const art = store.sceneArtifact}
    <section class="ais-panel" aria-label="Scene image simulation">
      <div class="ais-panel-header">
        <div>
          <h2 class="ais-panel-title"><Icon name="workflow" size={16} />Scene image approval</h2>
          <p class="ais-panel-subtitle">
            Review the generation budget, inspect the staged image reference, then decide whether to
            register it in Library.
          </p>
        </div>
        <span class="ais-badge ais-badge-cap">Simulation · {run?.status ?? 'Ready'}</span>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <select
          aria-label="Approved scene"
          class="ais-select"
          disabled={!!run}
          bind:value={store.sceneId}
        >
          {#each store.sceneChoices as scene (scene.id)}
            <option value={scene.sourceRef.entityId}
              >{scene.sourceRef.entityId} · {scene.sourceRef.revisionId}</option
            >
          {/each}
        </select>
        <select
          aria-label="Scenario"
          class="ais-select max-w-full"
          disabled={!!run}
          value={store.verticalSlice.preset}
          onchange={(e) =>
            store.setVerticalSlicePreset(e.currentTarget.value as VerticalSliceFailurePreset)}
        >
          {#each slicePresets as p (p.id)}<option value={p.id}
              >{p.id === 'happy-path' ? 'Standard review' : p.label}</option
            >{/each}
        </select>
        {#if run}
          <button
            class="ais-btn"
            onclick={() => store.setVerticalSlicePreset(store.verticalSlice.preset)}
            >{run.status === 'awaiting-authorization'
              ? 'Withdraw and start over'
              : 'New scenario'}</button
          >
          <a
            class="ais-btn"
            href="/ai-system/runs-observability"
            onclick={() => {
              store.selectedRunId = run.id;
              store.runStatusFilter = 'all';
              store.searchQuery = '';
            }}>Inspect run ↗</a
          >
        {/if}
      </div>
      <p class="my-3 text-sm text-slate-200">
        {store.sceneChoices.find((i) => i.sourceRef.entityId === store.sceneId)?.authorizedExcerpt}
      </p>
      <ol class="grid gap-2 sm:grid-cols-2 xl:grid-cols-4 text-xs">
        {#each [['Scene', run?.sourceTaskRef.entityId ?? store.sceneId], ['Model route', run?.selectedRouteId ?? 'Pending checks'], ['Media review', run?.outputValidity ?? 'Pending'], ['Library', art?.canonicalLibraryAssetRef?.entityId ?? 'Unregistered']] as item (item[0])}
          <li class="ais-panel-elevated break-words">
            <div class="text-slate-400">{item[0]}</div>
            <strong>{item[1]}</strong>
          </li>
        {/each}
      </ol>
      {#if art}<p class="mt-3 text-xs">
          Staged image · {art.id} · {art.lifecycleStatus} · Synthetic reference only · Rights unverified
        </p>{/if}
      {#if snap && req && run?.status === 'awaiting-authorization'}
        <div class="ais-panel-elevated mt-3 text-xs break-words">
          <strong>{req.proposedChangesSummary}</strong> · {req.status}
          <p>
            {snap.requestingAgentRef.revisionId} → {snap.targetOwner} · {snap.targetResourceRef
              .entityId}@{snap.targetResourceRef.revisionId}
          </p>
          <p>
            Destination · {snap.externalDestinationRefs.join(', ') || snap.targetOwner} (simulated) ·
            {snap.policyRef.revisionId} · One use · Expires {req.expiresAt}
          </p>
          <details>
            <summary>Operation parameters · {snap.operationFingerprint}</summary><code
              class="break-all">{JSON.stringify(snap.validatedParameters)}</code
            >
          </details>
        </div>
      {/if}
      <div class="mt-3 flex flex-wrap gap-2">
        {#if !run}
          <button class="ais-btn ais-btn-primary" onclick={() => store.startScenario()}
            >Check scene and reserve budget</button
          >
        {:else if run.status === 'awaiting-authorization' && req}
          {#if req.status === 'pending'}
            <button class="ais-btn ais-btn-primary" onclick={() => store.approveRequest(req.id)}
              >{art ? 'Approve registration' : 'Approve generation'}</button
            >
            <button class="ais-btn" onclick={() => store.rejectRequest(req.id)}
              >Reject request</button
            >
          {:else if req.status === 'approved'}
            <button class="ais-btn ais-btn-primary" onclick={() => store.dispatchScenario()}
              >{art ? 'Submit to simulated Library' : 'Simulate generation'}</button
            >
          {/if}
          <a class="ais-btn" href="/ai-system/governance">Inspect permissions and grants</a>
        {:else if art?.lifecycleStatus === 'under-review'}
          <button class="ais-btn ais-btn-primary" onclick={() => store.reviewScenario()}
            >Run media review</button
          >
        {:else if art?.canonicalLibraryAssetRef}
          <button class="ais-btn" onclick={() => store.retryRegistration()}
            >Test duplicate registration</button
          >
        {/if}
      </div>
      <ol aria-live="polite" class="mt-3 space-y-1 text-xs text-slate-300">
        {#each store.sceneEvents as event (event.id)}
          <li class="border-l-2 border-teal-500 pl-2">{event.summary}</li>
        {/each}
      </ol>
    </section>
  {:else}
    <p class="ais-panel">
      The scene image simulation uses approved scenes in the Climate &amp; Science Documentary
      workspace. Select its operational view to review a scene.
    </p>
  {/if}

  <!-- 3. Primary Operational Cockpit Cards -->
  <div class="grid gap-3 lg:grid-cols-2">
    <!-- Intelligence Topology -->
    <section class="ais-panel" aria-label="Intelligence Topology">
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="network" size={15} />
          <span>Intelligence Topology (Read-Only Task Binding)</span>
        </div>
        <a href="/ai-system/agents" class="ais-btn no-underline">Agents & Councils</a>
      </div>
      <div class="grid gap-2 sm:grid-cols-2 text-xs">
        <div class="ais-panel-elevated">
          <span class="text-slate-400">Domain Owner:</span>
          <strong class="ml-1 text-slate-100">Storyboard → Media Library</strong>
        </div>
        <div class="ais-panel-elevated">
          <span class="text-slate-400">Council Pattern:</span>
          <strong class="ml-1 text-[#a78bfa]">Producer–Critic (CS-201 · 2 roles)</strong>
        </div>
        <div class="ais-panel-elevated">
          <span class="text-slate-400">Capabilities:</span>
          <strong class="ml-1 text-[#2dd4bf]"
            >image-generation-brief + generated-media-review</strong
          >
        </div>
        <div class="ais-panel-elevated">
          <span class="text-slate-400">Model & Provider:</span>
          <strong class="ml-1 text-[#60a5fa]">Beta Vision Pro · Mock Cloud Beta</strong>
        </div>
        <div class="ais-panel-elevated">
          <span class="text-slate-400">Context Snapshot:</span>
          <strong class="ml-1 text-slate-200"
            >{store.assembledContextPacket.estimatedInputTokens} est. tok (Task-sized, not 128K)</strong
          >
        </div>
        <div class="ais-panel-elevated">
          <span class="text-slate-400">Authority Envelope:</span>
          <strong class="ml-1 text-amber-300">Stage allowed · Registration requires grant</strong>
        </div>
      </div>
    </section>

    <!-- Capability Readiness & Evolution Summary -->
    <section class="ais-panel" aria-label="Capability Readiness and Evolution Summary">
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="flask" size={15} />
          <span>Capability Readiness & Evolution Gate</span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <a href="/ai-system/skills-tools" class="ais-btn no-underline">Skills & Tools</a>
          <a href="/ai-system/evolution-lab" class="ais-btn no-underline">Evolution Lab</a>
        </div>
      </div>
      <div class="space-y-2 text-xs">
        <div class="ais-panel-elevated flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong class="text-rose-300">RELEASE BLOCKED · AGT-014 v1.2 → v1.3</strong>
            <p class="text-slate-400">
              Task success improved 94/100 → 98/100, but mandatory permission tests regressed 24/24
              → 22/24.
            </p>
          </div>
          <span class="ais-badge ais-badge-blocked">Mandatory Gate Failed</span>
        </div>
        <div class="ais-panel-elevated flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong class="text-amber-300">Quarantined Skill · short-form-auto-clip-skill</strong>
            <p class="text-slate-400">
              Active quarantine QRN-701 removes dependent agent AGT-031 from ordinary routing.
            </p>
          </div>
          <span class="ais-badge ais-badge-approval">1 Agent Impacted</span>
        </div>
        <div class="ais-panel-elevated flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong class="text-slate-200">Missing Schemas in Historical Skills Map</strong>
            <p class="text-slate-400">
              78 of 306 mapped skills lack schema manifests; 1,932 scripts remain non-executable
              metadata.
            </p>
          </div>
          <span class="ais-badge ais-badge-muted">Unverified Snapshot</span>
        </div>
      </div>
    </section>
  </div>

  <!-- 4. Live Simulated Intelligence Operations Table -->
  <section class="ais-panel" aria-label="Live simulated intelligence operations">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="chart" size={15} />
          <span>Live Intelligence Operations (Simulated Runs)</span>
        </div>
        <p class="ais-panel-subtitle">
          Click any run to inspect its context snapshot, grant bindings, and external job state.
        </p>
      </div>
      <a href="/ai-system/runs-observability" class="ais-btn no-underline">
        Open AI Flight Recorder
        <Icon name="arrow" size={12} />
      </a>
    </div>

    {#if store.scopedRuns.length === 0}
      <div class="ais-panel-elevated text-xs text-slate-400">
        {store.scopeMode === 'global-configuration'
          ? 'Global Configuration mode is active: workspace operational runs are intentionally isolated and hidden.'
          : 'No simulated runs exist in this workspace.'}
      </div>
    {:else}
      <div class="ais-table-wrap">
        <table class="ais-table">
          <thead>
            <tr>
              <th>Run ID</th>
              <th>Task</th>
              <th>Module</th>
              <th>Run Status</th>
              <th>Output Validity</th>
              <th>Failure / Guard</th>
              <th>Inspect</th>
            </tr>
          </thead>
          <tbody>
            {#each store.scopedRuns as run (run.id)}
              <tr class:is-selected={store.selectedRun?.id === run.id}>
                <td class="font-mono font-semibold text-sky-300">{run.id}</td>
                <td>{run.taskTitle}</td>
                <td>{run.sourceModule}</td>
                <td>
                  <span
                    class="ais-badge {run.status === 'completed'
                      ? 'ais-badge-verified'
                      : run.status === 'blocked' || run.status === 'failed'
                        ? 'ais-badge-blocked'
                        : 'ais-badge-approval'}"
                  >
                    {run.status}
                  </span>
                </td>
                <td>{run.outputValidity}</td>
                <td class="text-slate-400">{run.failureCategory}</td>
                <td>
                  <button
                    type="button"
                    class="ais-btn"
                    onclick={() => {
                      store.selectedRunId = run.id;
                      store.inspectorOpen = true;
                    }}
                  >
                    Select
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </section>

  <!-- 5. Deterministic Scenarios A–V Matrix -->
  <section class="ais-panel" aria-label="Deterministic Fixture Scenarios A to V">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="clipboard" size={15} />
          <span>Deterministic Control-Plane Scenarios (Fixtures A–V · 22 Verified Cases)</span>
        </div>
        <p class="ais-panel-subtitle">
          Every scenario is backed by pure TypeScript validators and directly inspectable in its
          owning workbench.
        </p>
      </div>
      <span class="ais-badge ais-badge-cap">{formatMicrosUsd(0)} live API cost</span>
    </div>

    <div class="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {#each store.fixtureScenarios as sc (sc.code)}
        <a
          href="/ai-system/{sc.workbench}"
          class="ais-panel-elevated block no-underline hover:border-sky-400/60"
        >
          <div class="flex items-center justify-between gap-2 text-xs">
            <strong class="text-slate-100">Fixture {sc.code} · {sc.title}</strong>
            <span class="ais-badge ais-badge-ops">{sc.workbench}</span>
          </div>
          <div class="mt-1 text-[11px] font-medium text-teal-300">{sc.expectedOutcome}</div>
          <p class="mt-0.5 text-[11px] text-slate-400">{sc.summary}</p>
        </a>
      {/each}
    </div>
  </section>
</div>
