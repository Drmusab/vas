<script lang="ts">
  import { ALL_CHANNEL_OPERATIONS } from '$lib/channels/domain';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  let { mode }: { mode: 'permission' | 'health' } = $props();
  const store = channelsWorkspace();
</script>

{#if mode === 'permission'}
  <!-- Section 12, 13 & 16.4/16.6: 10-Layer Permission Intersection, Route Coherence, Scope Diff & Conflicting Evidence -->
  <div class="flex flex-col gap-3">
    <section class="chn-panel flex flex-col gap-2.5" aria-label="Permission Intersection Engine">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">
            10-Layer Permission Intersection Engine · {store.v28SelectedRow?.destination.v28Code} ({store
              .v28SelectedRow?.destination.displayName})
          </h2>
          <p class="text-xs text-slate-400">
            Evaluates each candidate connection route coherently (never mixing grants from Route A
            with roles from Route B). Destination eligibility remains strictly separate from Layer
            10 specific action authorization.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 text-xs">
          <select
            aria-label="Inspect permission operation"
            class="chn-select"
            bind:value={store.selectedOperation}
          >
            {#each ALL_CHANNEL_OPERATIONS as op (op)}
              <option value={op}>Operation: {op}</option>
            {/each}
          </select>

          {#if store.v28SelectedEligibleRoutes.length > 1}
            <select
              aria-label="Select coherent connection route"
              class="chn-select"
              bind:value={store.v28SelectedConnectionRouteId}
            >
              {#each store.v28SelectedEligibleRoutes as rt (rt.connection.id)}
                <option value={rt.connection.id}>
                  Route: {rt.connection.id} ({rt.connection.method} · {rt.permission
                    .destinationEligibility})
                </option>
              {/each}
            </select>
          {/if}
        </div>
      </div>

      {#if store.v28SelectedOpPermission}
        <div class="chn-table-wrap">
          <table class="chn-table">
            <thead>
              <tr>
                <th>Layer</th>
                <th>Mandatory</th>
                <th>Outcome</th>
                <th>Reason Codes</th>
                <th>Evidence References</th>
              </tr>
            </thead>
            <tbody>
              {#each store.v28SelectedOpPermission.layerResults as lr (lr.layer)}
                <tr>
                  <td class="font-medium text-slate-100">{lr.label}</td>
                  <td>{lr.mandatory ? 'Mandatory (Layers 1–9)' : 'Separate Action Gate'}</td>
                  <td>
                    <span
                      class="chn-badge {lr.outcome === 'pass'
                        ? 'chn-badge-pass'
                        : lr.outcome === 'block' || lr.outcome === 'unknown'
                          ? 'chn-badge-block'
                          : 'chn-badge-warn'}"
                    >
                      {lr.outcome}
                    </span>
                  </td>
                  <td class="text-[10px] text-slate-300">{lr.reasonCodes.join(', ')}</td>
                  <td class="text-[10px] text-slate-400">{lr.evidenceRefs.join(', ') || '—'}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </section>

    <!-- 16.4 Requested -> Granted -> Effective Scopes + 16.6 Permission Minimization Advisor + 13.4 Evidence Conflict -->
    <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
      <section
        class="chn-panel flex flex-col gap-2 xl:col-span-7"
        aria-label="Requested vs Granted Scopes"
      >
        <h3 class="text-xs font-semibold tracking-wider text-slate-200 uppercase">
          Requested → Granted → Effective Scopes &amp; Minimization Advisor
        </h3>
        {#if store.v28SelectedScopeDiff}
          <div class="grid grid-cols-1 gap-2 text-xs md:grid-cols-3">
            <div class="chn-card">
              <strong class="text-slate-200">
                1. Requested ({store.v28SelectedScopeDiff.requestedScopes.length})
              </strong>
              <div class="mt-1 text-[10px] text-slate-400">
                {store.v28SelectedScopeDiff.requestedScopes.join(', ') || 'None (Manual)'}
              </div>
            </div>
            <div class="chn-card">
              <strong class="text-sky-300">
                2. Actually Granted ({store.v28SelectedScopeDiff.grantedScopes.length})
              </strong>
              <div class="mt-1 text-[10px] text-slate-300">
                {store.v28SelectedScopeDiff.grantedScopes.join(', ') || 'None'}
              </div>
              {#if store.v28SelectedScopeDiff.missingRequestedScopes.length > 0}
                <div class="mt-1 text-[10px] text-red-300">
                  Not granted: {store.v28SelectedScopeDiff.missingRequestedScopes.join(', ')}
                </div>
              {/if}
            </div>
            <div class="chn-card">
              <strong class="text-emerald-300">
                3. Effective After Policy ({store.v28SelectedScopeDiff.effectiveScopesAfterPolicy
                  .length})
              </strong>
              <div class="mt-1 text-[10px] text-slate-300">
                {store.v28SelectedScopeDiff.effectiveScopesAfterPolicy.join(', ') || 'None'}
              </div>
            </div>
          </div>

          {#if store.v28SelectedScopeDiff.minimizationFindings.length > 0}
            <div class="chn-card border-amber-500/40 text-xs">
              <strong class="text-amber-300">
                Permission Minimization Advisor (Zero Auto-Removal)
              </strong>
              {#each store.v28SelectedScopeDiff.minimizationFindings as mf (mf.scopeRef)}
                <div class="mt-1 text-[11px] text-slate-300">
                  <code>{mf.scopeRef}</code>: {mf.reason} — <em>{mf.saferAlternative}</em>
                </div>
              {/each}
            </div>
          {/if}
        {/if}
      </section>

      <section
        class="chn-panel flex flex-col gap-2 xl:col-span-5"
        aria-label="Capability Evidence Ledger"
      >
        <h3 class="text-xs font-semibold tracking-wider text-teal-300 uppercase">
          Capability Evidence Ledger &amp; Conflict Guard
        </h3>
        {#if store.v28SelectedEvidenceConflict?.conflict}
          <div class="chn-card border-red-500/50 text-xs">
            <strong class="text-red-300">Conflicting Evidence Detected (Both Preserved)</strong>
            <ul class="mt-1 list-disc pl-4 text-[11px] text-slate-200">
              {#each store.v28SelectedEvidenceConflict.conflict.conflictingClaims as cl (cl)}
                <li>{cl}</li>
              {/each}
            </ul>
            <p class="mt-1 text-[10px] text-amber-200">
              Policy: {store.v28SelectedEvidenceConflict.conflict.resolutionPolicy}
            </p>
          </div>
        {/if}

        {#each store.v28SelectedEvidenceConflict?.matching ?? [] as ev (ev.id)}
          <div class="chn-card flex flex-col gap-1 text-xs">
            <div class="flex items-center justify-between">
              <strong class="text-slate-100">{ev.id} ({ev.evidenceSource})</strong>
              <span class="chn-badge">{ev.evidenceScope} · {ev.claimedAvailability}</span>
            </div>
            <div class="text-[10px] text-slate-400">
              Source: <code>{ev.sourceRefs.join(', ')}</code> · Observed: {ev.observedAt.slice(
                0,
                10,
              )}
            </div>
            <div class="text-[10px] text-amber-300/90">Limitation: {ev.limitations.join(' ')}</div>
          </div>
        {:else}
          <p class="text-xs text-slate-400">
            Snapshot-backed synthetic fixture evidence active for {store.selectedOperation}.
          </p>
        {/each}
      </section>
    </div>
  </div>
{:else}
  <!-- Section 15, 22 & 24: Connection Reliability, Freshness Clock, Data Availability Map & 11-Check Test Lab -->
  <div class="flex flex-col gap-3">
    {#if store.v28SelectedRow}
      <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <section
          class="chn-panel flex flex-col gap-2 xl:col-span-6"
          aria-label="Connection Freshness Clock"
        >
          <h2 class="text-sm font-semibold text-slate-100">
            9-Dimension Connection Lifecycle &amp; Freshness Clock ({store.v28SelectedRow
              .destination.v28Code})
          </h2>
          <div class="grid grid-cols-2 gap-1.5 text-xs">
            <div class="chn-card">
              Registration: <strong
                >{store.v28SelectedRow.health.dimensions.destinationRegistration}</strong
              >
            </div>
            <div class="chn-card">
              Identity: <strong
                >{store.v28SelectedRow.health.dimensions.identityVerification}</strong
              >
            </div>
            <div class="chn-card">
              Lifecycle: <strong
                >{store.v28SelectedRow.health.dimensions.connectionLifecycle}</strong
              >
            </div>
            <div class="chn-card">
              Credential: <strong
                >{store.v28SelectedRow.health.dimensions.credentialValidity}</strong
              >
            </div>
            <div class="chn-card">
              Grant Status: <strong
                >{store.v28SelectedRow.health.dimensions.externalGrantStatus}</strong
              >
            </div>
            <div class="chn-card">
              Binding: <strong
                >{store.v28SelectedRow.health.dimensions.workspaceBindingState}</strong
              >
            </div>
          </div>
          <div class="chn-card flex flex-col gap-1 text-[11px] text-slate-300">
            <div>
              Last Identity Check:
              <code>{store.v28SelectedRow.health.freshnessClock.lastIdentityVerification}</code>
            </div>
            <div>
              Last Capability Observation:
              <code>{store.v28SelectedRow.health.freshnessClock.lastCapabilityObservation}</code>
            </div>
            <div>
              Known Credential Expiration:
              <code class="text-amber-300"
                >{store.v28SelectedRow.health.freshnessClock.knownCredentialExpiration}</code
              >
            </div>
          </div>
        </section>

        <!-- 24. Data Collection Availability Map -->
        <section
          class="chn-panel flex flex-col gap-2 xl:col-span-6"
          aria-label="Data Collection Availability Map"
        >
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-semibold text-slate-100">Data Collection Availability Map</h2>
            <span class="chn-badge chn-badge-native">Historical Metrics Never Reset to 0</span>
          </div>
          <div class="flex flex-col gap-1.5">
            {#each store.v28DataCollectionMap as dc (dc.domain)}
              <div class="chn-card flex items-center justify-between gap-2 py-1.5 text-xs">
                <div>
                  <strong class="text-slate-100">{dc.label}</strong>
                  <div class="text-[10px] text-slate-400">{dc.explanation}</div>
                </div>
                <span
                  class="chn-badge {dc.status === 'current-access-available'
                    ? 'chn-badge-pass'
                    : dc.status === 'access-restricted' || dc.status === 'data-import-required'
                      ? 'chn-badge-warn'
                      : 'chn-badge-block'}"
                >
                  {dc.status}
                </span>
              </div>
            {/each}
          </div>
        </section>
      </div>
    {/if}

    <!-- 22. Non-Destructive Connection Test Lab (11 Checks) -->
    <section class="chn-panel flex flex-col gap-2" aria-label="Connection Test Lab">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">
            Non-Destructive Local Connection Test Lab (11 Contract Checks)
          </h2>
          <p class="text-xs text-slate-400">
            Never claims live platform reachability or uses real publishing as a connection test.
          </p>
        </div>
        <span class="chn-badge chn-badge-warn">Local Contract Validation Only</span>
      </div>

      <div class="chn-table-wrap">
        <table class="chn-table">
          <thead>
            <tr>
              <th>Contract Test</th>
              <th>Outcome</th>
              <th>Diagnostic Summary</th>
            </tr>
          </thead>
          <tbody>
            {#each store.v28ConnectionTests as tc (tc.id)}
              <tr>
                <td class="font-medium text-slate-100">{tc.checkName}</td>
                <td>
                  <span
                    class="chn-badge {tc.outcome === 'passed-locally'
                      ? 'chn-badge-pass'
                      : tc.outcome === 'failed-locally'
                        ? 'chn-badge-block'
                        : 'chn-badge-warn'}"
                  >
                    {tc.outcome}
                  </span>
                </td>
                <td class="text-[11px] text-slate-300">{tc.summary}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
  </div>
{/if}
