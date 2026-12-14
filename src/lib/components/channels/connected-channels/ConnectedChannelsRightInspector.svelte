<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { ALL_CHANNEL_OPERATIONS } from '$lib/channels/domain';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  const store = channelsWorkspace();

  const skillsMapBridges = [
    {
      skillId: 'caption-generator-skill',
      scriptRef: 'platform-formatter.py',
      role: 'Platform character & disclosure formatting limits',
    },
    {
      skillId: 'short-form-repurposing-manifest',
      scriptRef: 'posting-scheduler.py · cross-link-generator.py',
      role: 'Multi-destination cadence & cross-link packaging',
    },
    {
      skillId: 'channel-goal-scorecard-skill',
      scriptRef: 'adapter_capability_checker.py',
      role: 'Read-only adapter capability & entitlement preflight',
    },
    {
      skillId: 'video-editor-handoff-skill',
      scriptRef: 'scene-prompt-packager-skill',
      role: 'Manual Publishing Passport asset & spec handoff',
    },
  ] as const;

  let relevantAdvisorCards = $derived.by(() => {
    const selectedId = store.v28SelectedRow?.destination.id;
    const all = store.dataset.v28Connected.advisorRecommendations;
    if (!selectedId) return all;
    const exact = all.filter((item) => item.affectedDestinationRef === selectedId);
    const others = all.filter((item) => item.affectedDestinationRef !== selectedId);
    return [...exact, ...others.slice(0, 1)];
  });
</script>

<aside
  class="chn-panel chc-v28-right-rail flex flex-col gap-2.5"
  aria-label="Contextual Connection Inspector"
>
  <div class="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
    <div>
      <span class="text-[10px] font-semibold tracking-wider text-teal-300 uppercase">
        Contextual Connection Inspector
      </span>
      <h2 class="text-xs font-semibold text-slate-100">
        {store.v28SelectedRow
          ? `${store.v28SelectedRow.destination.v28Code} · ${store.v28SelectedRow.destination.displayName}`
          : 'No Destination Selected'}
      </h2>
    </div>
    <button
      type="button"
      class="chn-btn px-2 py-1 text-[10px]"
      aria-label="Close contextual inspector"
      onclick={() => (store.inspectorOpen = false)}
    >
      <Icon name="x" size={12} />
    </button>
  </div>

  {#if !store.v28SelectedRow}
    <div class="chn-card text-xs text-slate-400">
      Select or register a channel destination in the active workspace to inspect Connection DNA,
      Capability Passport, Health Freshness Clock, and Delivery Eligibility.
    </div>
  {:else}
    {@const row = store.v28SelectedRow}
    <!-- 1. Connection DNA (Section 14.2) -->
    <section class="chn-card flex flex-col gap-1.5 text-[11px]" aria-label="Connection DNA">
      <div class="flex items-center justify-between gap-1">
        <strong class="text-xs text-slate-100">1. Connection DNA</strong>
        <span
          class="chn-badge {row.destination.identityStatus === 'verified'
            ? 'chn-badge-verified'
            : row.destination.identityStatus === 'mismatch'
              ? 'chn-badge-block'
              : 'chn-badge-warn'}"
        >
          {row.destination.identityStatus}
        </span>
      </div>
      <div class="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
        <span class="text-slate-400">Platform / Handle</span>
        <span class="text-right text-slate-200">
          {row.destination.platformRef} · {row.destination.handle ?? '—'}
        </span>
        <span class="text-slate-400">External ID</span>
        <span
          class="truncate text-right font-mono text-[10px] text-slate-200"
          title={row.destination.externalDestinationId ?? 'null'}
        >
          {row.destination.externalDestinationId ?? 'null (unverified manual)'}
        </span>
        <span class="text-slate-400">Namespace</span>
        <span class="text-right font-mono text-[10px] text-slate-300">
          {row.destination.identifierNamespace ?? 'none'}
        </span>
        <span class="text-slate-400">Primary Route</span>
        <span class="text-right font-mono text-[10px] text-slate-200">
          {row.connection ? `${row.connection.id} (${row.connection.method})` : 'No connection'}
        </span>
        <span class="text-slate-400">Controlling Identity</span>
        <span class="text-right text-[10px] text-slate-300">
          {row.identity?.maskedIdentifier ?? 'None / Manual'}
        </span>
        <span class="text-slate-400">Credential State</span>
        <span class="text-right text-slate-200">
          {row.credential?.state ?? 'not-required'} (Zero secrets)
        </span>
        <span class="text-slate-400">Workspace Binding</span>
        <span class="text-right text-slate-200">
          {row.binding
            ? `${row.binding.sharingPolicy} · ${row.binding.accessLevel} (${row.binding.status})`
            : 'Unassigned'}
        </span>
      </div>

      {#if row.binding}
        <div class="mt-1 flex flex-wrap gap-1 border-t border-slate-800 pt-1.5">
          <button
            type="button"
            class="chn-btn px-2 py-0.5 text-[10px]"
            onclick={() => store.toggleV28WorkspaceBindingAccess(row.destination.id, 'read-only')}
          >
            Set Read-Only
          </button>
          <button
            type="button"
            class="chn-btn px-2 py-0.5 text-[10px]"
            onclick={() =>
              store.toggleV28WorkspaceBindingAccess(row.destination.id, 'full-allowed-ops')}
          >
            Full Ops
          </button>
          {#if row.binding.status === 'active'}
            <button
              type="button"
              class="chn-btn chn-btn-warn px-2 py-0.5 text-[10px]"
              onclick={() => store.toggleV28WorkspaceBindingAccess(row.destination.id, 'suspend')}
            >
              Suspend Binding
            </button>
          {:else}
            <button
              type="button"
              class="chn-btn chn-btn-primary px-2 py-0.5 text-[10px]"
              onclick={() => store.toggleV28WorkspaceBindingAccess(row.destination.id, 'activate')}
            >
              Activate Binding
            </button>
          {/if}
        </div>
      {/if}
    </section>

    <!-- 2. Capability Passport (Section 14.3 — Zero 100% readiness scores!) -->
    <section class="chn-card flex flex-col gap-1.5 text-[11px]" aria-label="Capability Passport">
      <div class="flex items-center justify-between gap-1">
        <strong class="text-xs text-slate-100">2. Capability Passport</strong>
        <span class="chn-badge chn-badge-conn">
          Snapshot rev {row.pubSnap?.revision ?? 1} · Frozen
        </span>
      </div>
      <div class="flex flex-wrap gap-1">
        {#each ALL_CHANNEL_OPERATIONS as op (op)}
          {@const perm = row.permissionsByOp.get(op)}
          <button
            type="button"
            class="chn-badge cursor-pointer {perm?.displayStatus === 'available'
              ? 'chn-badge-pass'
              : perm?.displayStatus === 'restricted' || perm?.displayStatus === 'stale'
                ? 'chn-badge-warn'
                : perm?.displayStatus === 'not-granted' || perm?.displayStatus === 'denied'
                  ? 'chn-badge-block'
                  : ''}"
            onclick={() => {
              store.selectedOperation = op;
              store.v28Mode = 'permission';
            }}
          >
            {op}: {perm?.displayStatus ?? 'unknown'}
          </button>
        {/each}
      </div>
      <div class="text-[10px] text-slate-400">
        Entitlement: <span class="text-slate-200"
          >{row.pubSnap?.applicationEntitlement ?? 'unverified'}</span
        >
        · Quota: <span class="text-slate-200">{row.pubSnap?.quotaState ?? 'not-reported'}</span>
        · Manual Pkg Prep:
        <span class="text-teal-300"
          >{row.pubSnap?.supportsManualPackagePrep ? 'Supported' : 'No'}</span
        >
      </div>
    </section>

    <!-- 3. Connection Health Passport & Freshness Clock (Section 15.3–15.5) -->
    <section
      class="chn-card flex flex-col gap-1.5 text-[11px]"
      aria-label="Connection Health Passport"
    >
      <div class="flex items-center justify-between gap-1">
        <strong class="text-xs text-slate-100">3. Connection Health Passport</strong>
        <span
          class="chn-badge {row.health.category === 'operational-for-selected-operation'
            ? 'chn-badge-pass'
            : row.health.category === 'blocked-for-selected-operation' ||
                row.health.category === 'disconnected'
              ? 'chn-badge-block'
              : 'chn-badge-warn'}"
        >
          {row.health.category}
        </span>
      </div>
      <p class="text-[11px] text-slate-300">{row.health.headlineAssessment}</p>
      <div class="grid grid-cols-2 gap-x-2 gap-y-0.5 border-t border-slate-800 pt-1 text-[10px]">
        <span class="text-slate-400">Identity Verified</span>
        <span class="text-right text-slate-200"
          >{row.health.freshnessClock.lastIdentityVerification}</span
        >
        <span class="text-slate-400">Capability Observed</span>
        <span class="text-right text-slate-200"
          >{row.health.freshnessClock.lastCapabilityObservation}</span
        >
        <span class="text-slate-400">Credential Expiry</span>
        <span class="text-right text-slate-200"
          >{row.health.freshnessClock.knownCredentialExpiration}</span
        >
        <span class="text-slate-400">Recommended Review</span>
        <span class="text-right text-slate-200"
          >{row.health.freshnessClock.nextRecommendedReview}</span
        >
      </div>
    </section>

    <!-- 4. Delivery Eligibility (Section 13: Direct / Assisted / Manual independently evaluated) -->
    <section class="chn-card flex flex-col gap-1.5 text-[11px]" aria-label="Delivery Eligibility">
      <div class="flex items-center justify-between gap-1">
        <strong class="text-xs text-slate-100">4. Delivery Route Eligibility</strong>
        <span class="text-[10px] text-slate-400">Eligibility &ne; Release Approval</span>
      </div>
      {#each row.deliveryEligibilities as deliv (deliv.mode)}
        <div class="rounded border border-slate-800 bg-slate-950/45 px-2 py-1">
          <div class="flex items-center justify-between gap-1">
            <span class="font-semibold capitalize text-slate-200">{deliv.mode} Delivery</span>
            <span
              class="chn-badge {deliv.outcome === 'eligible'
                ? 'chn-badge-pass'
                : deliv.outcome === 'conditional'
                  ? 'chn-badge-warn'
                  : 'chn-badge-block'}"
            >
              {deliv.outcome}
            </span>
          </div>
          <div class="mt-0.5 text-[10px] text-slate-400">
            {deliv.limitations[0] ?? deliv.reasonCodes.join(', ')}
          </div>
        </div>
      {/each}
    </section>

    <!-- 5. AI Channel Connection Advisor & Skills Map Bridges (Sections 24 & 25) -->
    <section
      class="chn-card flex flex-col gap-1.5 text-[11px]"
      aria-label="AI Channel Connection Advisor"
    >
      <div class="flex items-center justify-between gap-1">
        <strong class="text-xs text-slate-100">5. AI Connection Advisor</strong>
        <span class="chn-badge chn-badge-ai">Proposal Only</span>
      </div>
      {#each relevantAdvisorCards as adv (adv.id)}
        <div class="rounded border border-violet-500/30 bg-violet-950/20 p-2">
          <div class="flex items-center justify-between gap-1 text-[10px]">
            <span class="font-semibold text-violet-200">{adv.contextualRole}</span>
            <span class="font-mono text-slate-400">{adv.canonicalAgentRef}</span>
          </div>
          <p class="mt-1 text-[11px] text-slate-200">{adv.observedProblem}</p>
          <p class="mt-0.5 text-[10px] text-emerald-300">
            Preserved: {adv.unaffectedCapabilitiesSummary}
          </p>
          <p class="mt-0.5 text-[10px] text-slate-300">Action: {adv.recommendedAction}</p>
          <button
            type="button"
            class="chn-btn mt-1.5 w-full text-[10px]"
            onclick={() =>
              store.stageCrossModuleHandoffPreview(
                'Channels → Operations',
                adv.affectedDestinationRef,
                `${adv.contextualRole}: ${adv.affectedDestinationRef}`,
                adv.recommendedAction,
              )}
          >
            Stage Operations Review Proposal
          </button>
        </div>
      {/each}

      <div class="mt-1 border-t border-slate-800 pt-1.5">
        <div class="text-[10px] font-semibold text-slate-300">
          Skills Map Architectural Bridges (Inert References — Zero Python Execution)
        </div>
        <div class="mt-1 flex flex-col gap-1">
          {#each skillsMapBridges as br (br.skillId)}
            <div class="rounded border border-slate-800 bg-slate-900/50 px-2 py-1 text-[10px]">
              <div class="font-mono text-teal-300">{br.skillId}</div>
              <div class="font-mono text-[9px] text-slate-400">{br.scriptRef}</div>
              <div class="text-slate-400">{br.role}</div>
            </div>
          {/each}
        </div>
      </div>
    </section>
  {/if}
</aside>
