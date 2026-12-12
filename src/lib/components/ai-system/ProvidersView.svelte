<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { FUTURE_AI_RUNTIME_GATE } from '$lib/ai-system/domain';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();
</script>

<div class="space-y-3">
  <!-- 1. Distinct Provider, Runtime, Media Engine, Worker & Creative Bridge Inventory (Section 18) -->
  <section class="ais-panel" aria-label="Providers and Runtimes Inventory">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="network" size={16} />
          <span
            >Integration & Execution Fabric · Models ≠ Providers ≠ Runtimes ≠ Creative Bridges</span
          >
        </div>
        <p class="ais-panel-subtitle">
          Connectivity, authentication, compatibility, and operational readiness are tracked
          independently. Connected ≠ Authorized; Verified ≠ Production-ready.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2 text-xs">
        <label>
          Category:
          <select
            aria-label="Filter provider category"
            class="ais-select ml-1"
            value={store.providerCategoryFilter}
            onchange={(e) =>
              (store.providerCategoryFilter = (e.currentTarget as HTMLSelectElement).value)}
          >
            <option value="all">All Categories ({store.providers.length})</option>
            <option value="language-reasoning-provider">Language & Reasoning Providers</option>
            <option value="local-model-runtime">Local Model Runtimes</option>
            <option value="media-generation-provider">Media-Generation Engines</option>
            <option value="workflow-runtime">Workflow Runtimes (NodeTool)</option>
            <option value="skill-worker">Skill Workers</option>
            <option value="creative-application-bridge">Creative Bridges (FilmCraft CIB)</option>
            <option value="future-agent-integration">Future MCP / A2A Gateways</option>
          </select>
        </label>
        <span class="ais-badge ais-badge-muted">Mock provider</span>
      </div>
    </div>

    <div class="ais-table-wrap">
      <table class="ais-table">
        <thead>
          <tr>
            <th>Provider / Adapter</th>
            <th>Entity Kind</th>
            <th>Connectivity</th>
            <th>Authentication</th>
            <th>Compatibility</th>
            <th>Readiness</th>
            <th>Cancellation</th>
            <th>Mock Credential Ref</th>
            <th>Inspect</th>
          </tr>
        </thead>
        <tbody>
          {#each store.filteredProviders as prv (prv.id)}
            <tr class:is-selected={store.selectedProviderId === prv.id}>
              <td>
                <div class="font-semibold text-slate-100">{prv.name}</div>
                <div class="text-[11px] font-mono text-slate-400">
                  {prv.adapterId}@{prv.adapterVersion}
                </div>
              </td>
              <td><span class="ais-badge ais-badge-ops">{prv.entityKind}</span></td>
              <td>
                <span
                  class="ais-badge {prv.connectivityState === 'simulated-connected'
                    ? 'ais-badge-verified'
                    : 'ais-badge-blocked'}"
                >
                  {prv.connectivityState}
                </span>
              </td>
              <td>
                <span
                  class="ais-badge {prv.authenticationState === 'mock-ref-bound' ||
                  prv.authenticationState === 'not-applicable'
                    ? 'ais-badge-cap'
                    : 'ais-badge-approval'}"
                >
                  {prv.authenticationState}
                </span>
              </td>
              <td>
                <span
                  class="ais-badge {prv.compatibilityState === 'fixture-compatible'
                    ? 'ais-badge-verified'
                    : 'ais-badge-blocked'}"
                >
                  {prv.compatibilityState}
                </span>
              </td>
              <td><span class="ais-badge ais-badge-muted">{prv.operationalReadiness}</span></td>
              <td class="text-xs">{prv.cancellationSupport}</td>
              <td class="font-mono text-[11px] text-slate-400">
                {prv.mockCredentialRef ?? 'None (No API keys)'}
              </td>
              <td>
                <button
                  type="button"
                  class="ais-btn"
                  onclick={() => {
                    store.selectedProviderId = prv.id;
                    store.inspectorOpen = true;
                  }}
                >
                  Inspect
                </button>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- 2. Selected Provider Deep Inspection & Inert Protocol Boundaries -->
  <div class="grid gap-3 lg:grid-cols-2">
    {#if store.selectedProvider}
      {@const p = store.selectedProvider}
      <section class="ais-panel" aria-label="Selected Provider Details">
        <div class="ais-panel-header">
          <div class="ais-panel-title">
            <Icon name="scan" size={15} />
            <span>Adapter Contract · {p.name}</span>
          </div>
          <span class="ais-badge ais-badge-muted">Last review: {p.lastCapabilityReview}</span>
        </div>
        <div class="space-y-2 text-xs">
          <div class="ais-panel-elevated">
            <div><strong>Supported Operations:</strong> {p.supportedOperations.join(', ')}</div>
            <div class="mt-1">
              <strong>Advertised Capabilities:</strong>
              {p.advertisedCapabilities.join(', ') || 'None'}
            </div>
            <div class="mt-1">
              <strong>Fixture-Verified Capabilities:</strong>
              <span class="text-emerald-300"
                >{p.verifiedFixtureCapabilities.join(', ') || 'None verified'}</span
              >
            </div>
            <div class="mt-1">
              <strong>Pricing & Rate Limits:</strong>
              {p.pricingSummary} · {p.rateLimitSummary}
            </div>
            <div class="mt-1"><strong>Artifact Contract:</strong> {p.artifactContract}</div>
          </div>
          <div class="ais-panel-elevated">
            <div class="font-semibold text-amber-300">Known Limitations</div>
            <ul class="mt-1 list-disc pl-4 text-slate-300">
              {#each p.knownLimitations as lim (lim)}
                <li>{lim}</li>
              {/each}
            </ul>
          </div>
        </div>
      </section>
    {/if}

    <section class="ais-panel" aria-label="Reserved Protocol Boundaries and Runtime Gate">
      <div class="ais-panel-header">
        <div class="ais-panel-title">
          <Icon name="shield" size={15} />
          <span
            >Reserved Protocol Boundaries & Excluded Runtime Gate ({FUTURE_AI_RUNTIME_GATE.gateId})</span
          >
        </div>
        <span class="ais-badge ais-badge-blocked">Not implemented in frontend</span>
      </div>

      <p class="text-xs text-slate-300">{FUTURE_AI_RUNTIME_GATE.summary}</p>
      <div class="mt-2 flex flex-wrap gap-1.5">
        {#each ['MCP', 'A2A', 'ACP', 'Agent-Skills-Package', 'Tauri-IPC', 'OpenTelemetry', 'Worker-Protocol', 'Artifact-Transfer'] as proto (proto)}
          <span class="ais-badge ais-badge-muted">{proto} (Inert Boundary)</span>
        {/each}
      </div>
      <ul class="mt-2.5 list-disc space-y-1 pl-4 text-xs text-slate-400">
        {#each FUTURE_AI_RUNTIME_GATE.excludedCapabilities as item (item)}
          <li>{item}</li>
        {/each}
      </ul>
    </section>
  </div>
</div>
