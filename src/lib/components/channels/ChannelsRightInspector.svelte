<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { ChannelsViewId } from '$lib/channels/navigation';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  let { activeView }: { activeView: ChannelsViewId } = $props();
  const store = channelsWorkspace();

  let activeAuth = $derived(
    store.selectedRelease
      ? store.dataset.authorizations.find(
          (a) => a.releaseRevisionRef === store.selectedRelease!.revisionId && !a.revoked,
        )
      : undefined,
  );

  let activeCalendar = $derived(
    store.selectedRelease?.calendarEventRef
      ? store.dataset.calendarEvents.find((c) => c.id === store.selectedRelease!.calendarEventRef)
      : undefined,
  );
</script>

<aside
  class="chn-panel chn-right-inspector flex flex-col gap-3"
  aria-label="Release and Evidence Inspector"
>
  <div class="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
    <div>
      <span class="text-[10px] font-semibold tracking-wider text-teal-300 uppercase">
        Release & Lineage Inspector
      </span>
      <h2 class="text-xs font-semibold text-slate-100">
        {store.selectedRelease
          ? `${store.selectedRelease.revisionId} · ${store.selectedRelease.deliveryMode}`
          : `${activeView} inspector`}
      </h2>
    </div>
    <button
      type="button"
      class="chn-btn px-2 py-1"
      aria-label="Close contextual inspector"
      onclick={() => (store.inspectorOpen = false)}
    >
      <Icon name="x" size={13} />
    </button>
  </div>

  {#if store.selectedRelease && store.selectedReleaseStages}
    <div class="chn-card flex flex-col gap-1.5 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-1">
        <strong class="text-slate-100">{store.selectedRelease.title}</strong>
        <span
          class="chn-badge {store.selectedReleaseStages.headlineVerdict === 'blocked' ||
          store.selectedReleaseStages.headlineVerdict === 'outcome-requires-reconciliation'
            ? 'chn-badge-block'
            : store.selectedReleaseStages.headlineVerdict === 'verified-in-simulation' ||
                store.selectedReleaseStages.headlineVerdict === 'authorized-in-simulation'
              ? 'chn-badge-verified'
              : 'chn-badge-warn'}"
        >
          {store.selectedReleaseStages.headlineVerdict}
        </span>
      </div>
      <div class="text-[11px] text-slate-400">
        <div>
          Fingerprint:
          <code class="text-teal-300">{store.selectedRelease.releaseFingerprint ?? 'pending'}</code>
        </div>
        <div>
          Immutability:
          <strong class="text-slate-200"
            >{store.selectedRelease.immutableLocked
              ? 'Locked (create new draft revision to edit)'
              : 'Editable draft'}</strong
          >
        </div>
        <div>
          Source Pin: <code class="text-slate-200"
            >{store.selectedRelease.sourceStoryRef}@{store.selectedRelease.sourceRevisionRef}</code
          >
          · Variant
          <code class="text-slate-200">{store.selectedRelease.contentVariantRevisionRef}</code>
        </div>
      </div>
    </div>

    <!-- 7 Separate Readiness Stages (Section 13.4) -->
    <div class="chn-card flex flex-col gap-1.5 text-[11px]">
      <div class="flex items-center justify-between">
        <strong class="text-slate-200">7 Separate Readiness Stages</strong>
        <span class="text-[10px] text-slate-400">Zero % averaging</span>
      </div>
      <div class="grid grid-cols-1 gap-1 text-slate-300">
        <div class="flex justify-between">
          <span>1. Content validation</span>
          <span
            class="chn-badge {store.selectedReleaseStages.contentValidation === 'blocked'
              ? 'chn-badge-block'
              : store.selectedReleaseStages.contentValidation === 'ready'
                ? 'chn-badge-pass'
                : 'chn-badge-warn'}">{store.selectedReleaseStages.contentValidation}</span
          >
        </div>
        <div class="flex justify-between">
          <span>2. Destination capability</span>
          <span
            class="chn-badge {store.selectedReleaseStages.destinationCapability === 'blocked' ||
            store.selectedReleaseStages.destinationCapability === 'unknown'
              ? 'chn-badge-block'
              : store.selectedReleaseStages.destinationCapability === 'eligible'
                ? 'chn-badge-pass'
                : 'chn-badge-warn'}">{store.selectedReleaseStages.destinationCapability}</span
          >
        </div>
        <div class="flex justify-between">
          <span>3. Release preflight</span>
          <span
            class="chn-badge {store.selectedReleaseStages.releasePreflight === 'blocked'
              ? 'chn-badge-block'
              : store.selectedReleaseStages.releasePreflight === 'passed'
                ? 'chn-badge-pass'
                : 'chn-badge-warn'}">{store.selectedReleaseStages.releasePreflight}</span
          >
        </div>
        <div class="flex justify-between">
          <span>4. Human authorization</span>
          <span
            class="chn-badge {store.selectedReleaseStages.humanAuthorization ===
            'authorized-in-simulation'
              ? 'chn-badge-pass'
              : 'chn-badge-warn'}">{store.selectedReleaseStages.humanAuthorization}</span
          >
        </div>
        <div class="flex justify-between">
          <span>5. Schedule / manual</span>
          <span class="chn-badge chn-badge-conn"
            >{store.selectedReleaseStages.scheduleOrManualReadiness}</span
          >
        </div>
        <div class="flex justify-between">
          <span>6. Dispatch eligibility</span>
          <span
            class="chn-badge {store.selectedReleaseStages.dispatchEligibility === 'blocked'
              ? 'chn-badge-block'
              : 'chn-badge-dist'}">{store.selectedReleaseStages.dispatchEligibility}</span
          >
        </div>
        <div class="flex justify-between">
          <span>7. Publication verification</span>
          <span
            class="chn-badge {store.selectedReleaseStages.publicationVerification ===
            'verified-in-simulation'
              ? 'chn-badge-verified'
              : store.selectedReleaseStages.publicationVerification === 'outcome-unknown'
                ? 'chn-badge-block'
                : 'chn-badge-native'}">{store.selectedReleaseStages.publicationVerification}</span
          >
        </div>
      </div>
    </div>

    <!-- Release Dependency Map (Section 24.1) -->
    <div class="chn-card flex flex-col gap-1 text-[11px]">
      <strong class="text-slate-200">Release Dependency Map</strong>
      <div class="text-slate-400">
        Assets ({store.selectedRelease.assetRevisionRefs.length}):
        <span class="text-slate-200">{store.selectedRelease.assetRevisionRefs.join(', ')}</span>
      </div>
      <div class="text-slate-400">
        Rights:
        <span class="text-slate-200">{store.selectedRelease.rightsEvidenceRefs.join(', ')}</span>
      </div>
      <div class="text-slate-400">
        Authorization:
        <span class="text-slate-200"
          >{activeAuth
            ? `${activeAuth.id} (${activeAuth.governanceAuthorizationRef})`
            : 'None bound'}</span
        >
      </div>
      <div class="text-slate-400">
        Calendar:
        <span class="text-slate-200"
          >{activeCalendar
            ? `${activeCalendar.id} · ${activeCalendar.windowLabel}`
            : 'Unscheduled'}</span
        >
      </div>
    </div>

    <!-- Destination Recovery Planner (Section 24.5) -->
    {#if store.selectedReleaseStages.releasePreflight === 'blocked'}
      <div class="chn-card flex flex-col gap-1.5 border-red-900/60 text-[11px]">
        <strong class="text-red-300">Destination Recovery Planner</strong>
        {#each store.selectedReleaseGates.filter((g) => g.mandatory && (g.outcome === 'block' || g.outcome === 'unknown')) as gate (gate.id)}
          <div class="rounded bg-red-950/35 p-1.5 text-red-200">
            <div class="font-semibold">{gate.label} ({gate.outcome})</div>
            <div class="text-[10px] text-red-200/85">{gate.remediationProposal}</div>
          </div>
        {/each}
        <p class="text-[10px] text-slate-400">
          Mandatory rights and disclosure failures cannot be bypassed by switching delivery mode to
          Manual Passport.
        </p>
      </div>
    {/if}
  {:else}
    <div class="chn-card text-xs text-slate-400">
      No active release selected in this workspace. Select or create a local channel fixture to
      begin.
    </div>
  {/if}

  <!-- Cross-Module Handoff Previews -->
  <div class="chn-card flex flex-col gap-1.5 text-[11px]">
    <div class="flex items-center justify-between">
      <strong class="text-slate-200">Staged Cross-Module Handoffs</strong>
      <span class="chn-badge">{store.workspaceHandoffs.length}</span>
    </div>
    {#each store.workspaceHandoffs.slice(0, 3) as handoff (handoff.id)}
      <div class="rounded border border-slate-700/70 bg-slate-900/55 p-2">
        <div class="flex items-center justify-between gap-1">
          <span class="font-semibold text-teal-300">{handoff.destinationModule}</span>
          <a href={handoff.destinationHref} class="text-[10px] text-sky-300 underline">Open</a>
        </div>
        <div class="mt-0.5 text-slate-200">{handoff.title}</div>
        <div class="mt-0.5 text-[10px] text-slate-400">{handoff.payloadSummary}</div>
      </div>
    {:else}
      <p class="text-slate-400">No cross-module handoffs staged in this workspace yet.</p>
    {/each}
  </div>
</aside>
