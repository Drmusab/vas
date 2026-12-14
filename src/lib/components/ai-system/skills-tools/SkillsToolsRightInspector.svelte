<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { resolveV22ExecutionKind } from '$lib/ai-system/engines';
  import { aiSystemWorkspace, formatMicrosUsd } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  let def = $derived(store.selectedCapabilityDefinition);
  let rev = $derived(store.selectedCapabilityRevision);
  let posture = $derived(store.selectedCapabilityOrthogonalPosture);
  let prov = $derived(store.selectedCapabilityProvenance);
  let eff = $derived(store.selectedCapabilityEffectProfile);
  let blockingChecks = $derived(
    store.selectedCapabilityReadinessV22.checks.filter((c) =>
      store.selectedCapabilityReadinessV22.blockingCheckIds.includes(c.id),
    ),
  );
</script>

{#if store.inspectorOpen}
  <aside
    class="ais-panel agt21-right-rail space-y-2.5 text-xs"
    class:is-drawer-open={store.skillsRightDrawerOpen}
    aria-label="Capability Trust Qualification and Effect Inspector"
  >
    <div class="flex items-center justify-between gap-2">
      <div>
        <div class="ais-panel-title">
          <Icon name="shield" size={15} />
          <span>Trust, Effect &amp; Qualification</span>
        </div>
        <div class="font-mono text-[11px] text-[#2dd4bf]">
          {def.id} · {rev.version}
        </div>
      </div>

      <button
        type="button"
        class="ais-btn px-2 py-1"
        aria-label="Close capability trust inspector"
        onclick={() => {
          if (store.skillsRightDrawerOpen) {
            store.skillsRightDrawerOpen = false;
          } else {
            store.inspectorOpen = false;
          }
        }}
      >
        <Icon name="x" size={12} />
      </button>
    </div>

    <!-- 1. Identity, Owner & Scope -->
    <div class="ais-panel-elevated space-y-1">
      <div class="font-semibold text-slate-100">Identity, Owner &amp; Scope</div>
      <div>
        <span class="text-slate-400">Kind:</span> <strong>{def.kind}</strong>
        ({resolveV22ExecutionKind(rev)})
      </div>
      <div><span class="text-slate-400">Owner:</span> {def.ownerRef ?? 'VAS Domain'}</div>
      <div>
        <span class="text-slate-400">Scope:</span>
        {def.scope?.kind === 'workspace'
          ? `Workspace-isolated (${def.scope.workspaceId})`
          : 'Shared Definition'}
      </div>
      <div>
        <span class="text-slate-400">Availability:</span>
        <span
          class="ais-badge {posture.availability === 'enabled'
            ? 'ais-badge-verified'
            : 'ais-badge-blocked'}"
        >
          {posture.availability}
        </span>
      </div>
    </div>

    <!-- 2. Supply-Chain Trust & Provenance (Section 16) -->
    <div class="ais-panel-elevated space-y-1">
      <div class="flex items-center justify-between">
        <strong class="text-slate-100">Supply-Chain Provenance</strong>
        <span
          class="ais-badge {store.selectedCapabilityProvenanceCheck.trustOutcome === 'pass'
            ? 'ais-badge-verified'
            : store.selectedCapabilityProvenanceCheck.trustOutcome === 'warn'
              ? 'ais-badge-approval'
              : 'ais-badge-blocked'}"
        >
          {store.selectedCapabilityProvenanceCheck.trustOutcome}
        </span>
      </div>
      <div>
        <span class="text-slate-400">Package Integrity:</span>
        <span class="font-mono text-[11px]">{prov?.packageIntegrity ?? 'unverified'}</span>
      </div>
      <div>
        <span class="text-slate-400">Publisher Authenticity:</span>
        <span>{prov?.publisherAuthenticity ?? 'unverified-publisher'}</span>
      </div>
      {#if prov?.recordedIntegrityDigest}
        <div class="truncate text-[11px] text-slate-400">
          Snapshot SHA-256: <span class="font-mono"
            >{prov.recordedIntegrityDigest.slice(0, 18)}…</span
          >
        </div>
      {:else}
        <div class="text-[11px] text-slate-400">Digest: none recorded (never fabricated)</div>
      {/if}
      <p class="text-[11px] text-slate-400">
        {store.selectedCapabilityProvenanceCheck.integrityDistinctFromAuthenticityNote}
      </p>
      {#if prov?.mcpDiscoveryOnly}
        <div
          class="rounded border border-rose-500/40 bg-rose-950/30 p-1.5 text-[11px] text-rose-200"
        >
          MCP discovery metadata only — never establishes trust, certification, or authorization.
        </div>
      {/if}
    </div>

    <!-- 3. Multi-Dimensional Effect Envelope Summary (Section 14) -->
    <div class="ais-panel-elevated space-y-1">
      <div class="flex items-center justify-between">
        <strong class="text-slate-100">Effect Envelope</strong>
        <span
          class="ais-badge {store.selectedCapabilityEffectCheck.validForQualification
            ? 'ais-badge-cap'
            : 'ais-badge-blocked'}"
        >
          {store.selectedCapabilityEffectCheck.outcome}
        </span>
      </div>
      {#if eff}
        <div><span class="text-slate-400">Data Effects:</span> {eff.dataEffects.join(', ')}</div>
        <div>
          <span class="text-slate-400">Network / Transfer:</span>
          {eff.networkAccess} / {eff.dataTransfer}
        </div>
        <div>
          <span class="text-slate-400">Cost / Reversibility:</span>
          {eff.costKind} ({formatMicrosUsd(eff.estimatedUnitMicrosUsd)}) · {eff.reversibility}
        </div>
        <div>
          <span class="text-slate-400">Required Perms:</span>
          <span class="font-mono text-[11px]">{eff.requiredPermissionRefs.join(', ')}</span>
        </div>
      {/if}
    </div>

    <!-- 4. Scoped Qualification & Unresolved Blockers -->
    <div class="ais-panel-elevated space-y-1">
      <div class="flex items-center justify-between">
        <strong class="text-slate-100">Qualification &amp; Blockers</strong>
        <button
          type="button"
          class="text-[11px] font-semibold text-[#2dd4bf] hover:underline"
          onclick={() => (store.skillsWorkbenchMode = 'certification')}
        >
          Open Passport
        </button>
      </div>
      <div>
        <span class="text-slate-400">Scoped Cert:</span>
        <strong class="text-slate-200">{store.selectedCapabilityCertificationV22.status}</strong>
      </div>
      {#if blockingChecks.length === 0}
        <p class="text-[#34d399]">
          Zero mandatory blockers for "{store.capabilityReadinessPurpose}".
        </p>
      {:else}
        <div class="space-y-1 pt-1">
          {#each blockingChecks as b (b.id)}
            <div
              class="rounded border border-rose-500/40 bg-rose-950/25 p-1.5 text-[11px] text-rose-200"
            >
              <strong>{b.label} ({b.outcome}):</strong>
              {b.reason}
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <!-- 5. Runtime Compatibility & Known Limitations -->
    <div class="ais-panel-elevated space-y-1">
      <div class="font-semibold text-slate-100">Runtime Scope &amp; Limitations</div>
      <div class="text-[11px] text-slate-300">
        Environments: <span class="font-mono">{rev.supportedEnvironments.join(', ')}</span>
      </div>
      <ul class="list-disc space-y-0.5 pl-4 text-[11px] text-slate-400">
        {#each rev.knownLimitations as lim (lim)}
          <li>{lim}</li>
        {/each}
      </ul>
    </div>
  </aside>
{/if}
