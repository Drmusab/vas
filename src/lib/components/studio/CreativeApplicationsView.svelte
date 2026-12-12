<script lang="ts">
  import { Link2, Plug, PlugZap, Search, Shield } from 'lucide-svelte';
  import { FUTURE_CIB_GATES, type ProviderDomain } from '$lib/studio/domain';
  import type { StudioWorkspaceStore } from '$lib/studio/workspace.svelte';

  let { store }: { store: StudioWorkspaceStore } = $props();

  const domains: ('all' | ProviderDomain)[] = [
    'all',
    'editorial',
    'motion',
    'color',
    'audio',
    'graphics',
    'vfx',
    'restoration',
    'timing',
    'captions',
    'templates',
    'dynamic-data',
    'delivery',
    'generation',
  ];
</script>

<div class="st-center-stage space-y-4" aria-label="Creative applications and capability registry">
  <!-- Provider Registry Header & Search -->
  <section class="st-card space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-sm font-bold text-slate-100">
          Creative Applications Registry &amp; Adapter Passports ({store.filteredProviders
            .length}/{store.providers.length})
        </h2>
        <p class="text-[10.5px] text-slate-400">
          Provider-agnostic registry separating Documentation, Local Installation Fixture, Session
          State, Capability Evidence, and Simulation Eligibility.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <label class="relative">
          <span class="sr-only">Search creative applications</span>
          <Search size={13} class="absolute top-2 left-2.5 text-slate-400" />
          <input
            type="search"
            class="st-input with-icon"
            placeholder="Search FilmCraft, Blender, REAPER..."
            bind:value={store.appSearch}
          />
        </label>

        <label>
          <span class="sr-only">Filter by capability domain</span>
          <select
            class="st-select"
            aria-label="Filter applications by domain"
            value={store.appDomainFilter}
            onchange={(e) => {
              store.appDomainFilter = e.currentTarget.value as 'all' | ProviderDomain;
            }}
          >
            {#each domains as d (d)}
              <option value={d}>{d === 'all' ? 'All Domains' : d}</option>
            {/each}
          </select>
        </label>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {#each store.filteredProviders as prov (prov.id)}
        {@const inst = store.data.installations.find((i) => i.providerId === prov.id)}
        {@const sess = store.data.sessions.find(
          (s) => s.workspaceId === store.activeWorkspace.id && s.providerId === prov.id,
        )}
        {@const snap = store.data.capabilitySnapshots.find((cs) => cs.providerId === prov.id)}
        <article class="st-card-elevated flex flex-col justify-between gap-2.5">
          <div class="space-y-1.5">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="text-xs font-bold text-slate-100">{prov.displayName}</h3>
                <span class="text-[9.5px] text-slate-400"
                  >{prov.vendorOrProject} · {prov.licenseRef}</span
                >
              </div>
              <span
                class="st-badge {prov.integrationPriority === 'primary-poc'
                  ? 'ok'
                  : prov.integrationPriority === 'secondary'
                    ? 'info'
                    : 'sim'}"
              >
                {prov.integrationPriority}
              </span>
            </div>

            <p class="text-[10px] text-slate-300">{prov.roleSummary}</p>

            <div class="grid grid-cols-2 gap-1.5 rounded bg-slate-950/60 p-2 text-[9.5px]">
              <div>
                <span class="text-slate-400">Installation:</span>
                <strong class="block font-mono text-sky-300">
                  {inst?.availability ?? 'unknown'}
                </strong>
              </div>
              <div>
                <span class="text-slate-400">CIB Session:</span>
                <strong
                  class="block font-mono {sess?.state === 'ready' || sess?.state === 'active'
                    ? 'text-emerald-300'
                    : 'text-amber-300'}"
                >
                  {sess?.state ?? 'not-connected'}
                </strong>
              </div>
              <div>
                <span class="text-slate-400">Transports:</span>
                <span class="block font-mono text-slate-200">
                  {prov.candidateTransportModes.join(', ')}
                </span>
              </div>
              <div>
                <span class="text-slate-400">Observed Caps:</span>
                <span class="block font-mono text-teal-300">
                  {snap?.capabilities.length ?? 0} entries (sim)
                </span>
              </div>
            </div>

            <div class="flex flex-wrap gap-1">
              {#each prov.domains as dom (dom)}
                <span class="st-badge">{dom}</span>
              {/each}
            </div>

            <ul class="space-y-0.5 text-[9px] text-slate-400">
              {#each prov.knownLimitations.slice(0, 2) as lim (lim)}
                <li>• {lim}</li>
              {/each}
            </ul>
          </div>

          <div class="flex items-center justify-between gap-2 border-t border-slate-700/60 pt-2">
            <span class="text-[9px] text-slate-400">
              Formats: {prov.supportedFormats.slice(0, 3).join(', ')}
            </span>
            {#if sess && (sess.state === 'ready' || sess.state === 'active')}
              <button
                type="button"
                class="st-btn"
                onclick={() => {
                  void store.simulateDisconnectProvider(prov.id);
                }}
              >
                <Plug size={12} />
                <span>Disconnect Sim</span>
              </button>
            {:else}
              <button
                type="button"
                class="st-btn primary"
                onclick={() => {
                  void store.simulateConnectProvider(prov.id);
                }}
              >
                <PlugZap size={12} />
                <span>Simulate Connect</span>
              </button>
            {/if}
          </div>
        </article>
      {/each}
    </div>
  </section>

  <!-- Many-to-Many Document Bindings & Shared Asset Bridge -->
  <section
    class="st-card space-y-2.5"
    aria-label="Many-to-many external document and asset bindings"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
          <Link2 size={14} class="text-sky-400" />
          <span>Many-to-Many Document Bindings &amp; Shared Library Asset Bridge</span>
        </h2>
        <p class="text-[10px] text-slate-400">
          One VAS project binds multiple external documents (`main-cut`, `vertical-cut`, `motion`,
          `audio`) while sharing canonical Library `AssetVersionRef`s without duplicating media
          ownership.
        </p>
      </div>
      <a href="/library" class="st-btn">Canonical Library →</a>
    </div>

    <div class="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
      {#each store.workspaceBindings as bind (bind.id)}
        {@const boundMedia = store.data.mediaBindings.filter(
          (m) => m.documentBindingId === bind.id,
        )}
        <div class="st-card-elevated space-y-1 text-[10px]">
          <div class="flex items-center justify-between gap-2">
            <strong class="text-slate-100">{bind.title}</strong>
            <span class="st-badge info">{bind.purpose}</span>
          </div>
          <div class="font-mono text-[9px] text-slate-400">{bind.nativeDocumentRef}</div>
          <div class="flex items-center justify-between text-[9.5px]">
            <span>Provider: <strong class="text-teal-300">{bind.providerId}</strong></span>
            <span
              >Observed Rev: <strong class="font-mono text-amber-300"
                >{bind.lastObservedRevisionId ?? 'none'}</strong
              ></span
            >
          </div>
          {#if boundMedia.length > 0}
            <div class="pt-1 text-[9px] text-slate-300">
              Shared Assets: {boundMedia
                .map((m) => `${m.assetRef.assetId}@${m.assetRef.assetVersionId}`)
                .join(', ')}
            </div>
          {/if}
        </div>
      {/each}
    </div>
  </section>

  <!-- Gate 03 12-Domain Creative Capability Coverage Explorer -->
  <section class="st-card space-y-3" aria-label="Gate 03 12-domain capability coverage map">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
          <Shield size={14} class="text-amber-400" />
          <span
            >Gate 03 — 12-Domain Creative Capability Coverage Map ({store.filteredGate03Capabilities
              .length}/{store.gate03Map.length})</span
          >
        </h2>
        <p class="text-[10px] text-slate-400">
          Preserves every Gate 03 requirement (`editorial`, `motion`, `color`, `audio`, `graphics`,
          `vfx`, `restoration`, `timing`, `captions`, `templates`, `dynamic-data`, `delivery`) with
          explicit limitations and manual fallbacks.
        </p>
      </div>

      <label class="relative">
        <span class="sr-only">Search Gate 03 capabilities</span>
        <Search size={13} class="absolute top-2 left-2.5 text-slate-400" />
        <input
          type="search"
          class="st-input with-icon"
          placeholder="Search domain, HDR, rotoscope, RTL..."
          bind:value={store.gate03Search}
        />
      </label>
    </div>

    <div class="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
      {#each store.filteredGate03Capabilities as item (item.id)}
        <div class="st-card-elevated space-y-1 text-[10px]">
          <div class="flex flex-wrap items-center justify-between gap-1.5">
            <div class="flex items-center gap-1.5">
              <span class="st-badge info uppercase">{item.domain}</span>
              <strong class="text-slate-100">{item.label}</strong>
            </div>
            <span
              class="st-badge {item.coverageState === 'unsupported'
                ? 'err'
                : item.coverageState === 'documented-by-provider'
                  ? 'ok'
                  : 'sim'}"
            >
              {item.coverageState}
            </span>
          </div>
          <p class="text-[9.5px] text-slate-300">{item.expectedBehavior}</p>
          <div class="grid grid-cols-1 gap-1 pt-1 text-[9px] text-slate-400 sm:grid-cols-2">
            <div>
              Candidates: <strong class="text-teal-300"
                >{item.candidateProviderIds.join(', ')}</strong
              >
            </div>
            <div>Evidence: <strong>{item.verificationEvidence}</strong></div>
            <div>Limitations: <span class="text-amber-200">{item.knownLimitations}</span></div>
            <div>Fallback: <span class="text-sky-200">{item.manualFallback}</span></div>
          </div>
        </div>
      {/each}
    </div>
  </section>

  <!-- Deferred CIB Gates Roadmap -->
  <section class="st-card space-y-2" aria-label="Future CIB verification gates">
    <h2 class="text-xs font-bold text-slate-100">
      Future Creative Integration Bridge Gates (`CIB-00` through `CIB-05` · Deferred Documentation
      Only)
    </h2>
    <div class="grid grid-cols-1 gap-2 md:grid-cols-3">
      {#each FUTURE_CIB_GATES as gate (gate.gateId)}
        <div class="rounded border border-slate-800 bg-slate-900/60 p-2.5 text-[9.5px]">
          <div class="flex items-center justify-between">
            <strong class="font-mono text-teal-300">{gate.gateId} — {gate.title}</strong>
            <span class="st-badge sim">Deferred</span>
          </div>
          <p class="mt-1 text-slate-400">{gate.scope}</p>
        </div>
      {/each}
    </div>
  </section>
</div>
