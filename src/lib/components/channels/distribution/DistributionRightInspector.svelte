<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import {
    ALL_COMMUNICATION_PURPOSES,
    type BindingReviewState,
    type CommunicationPurpose,
    type IntendedDeliveryMode,
  } from '$lib/channels/domain';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  const store = channelsWorkspace();

  const deliveryModes: IntendedDeliveryMode[] = ['direct', 'assisted', 'manual', 'undecided'];
  const reviewStates: BindingReviewState[] = ['draft', 'under-review', 'approved', 'rejected'];
</script>

<aside
  class="chn-panel dst-v29-right-rail flex flex-col gap-2.5"
  aria-label="Variant Inspector and Distribution DNA"
>
  <div class="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
    <div>
      <span class="text-[10px] font-semibold tracking-wider text-teal-300 uppercase">
        Contextual Variant Inspector
      </span>
      <h2 class="text-xs font-semibold text-slate-100">
        {store.v29SelectedBinding
          ? `${store.v29SelectedBinding.revisionId} · ${store.v29SelectedBindingVariant?.id ?? ''}`
          : 'No Binding Selected'}
      </h2>
    </div>
    <button
      type="button"
      class="chn-btn px-2 py-1 text-[10px]"
      aria-label="Close distribution inspector"
      onclick={() => (store.inspectorOpen = false)}
    >
      <Icon name="x" size={12} />
    </button>
  </div>

  {#if !store.v29SelectedBinding}
    <div class="chn-card text-xs text-slate-400">
      Select or create a destination binding in the active campaign to inspect Distribution DNA,
      5-dimension routing state, message integrity, and handoff readiness.
    </div>
  {:else}
    {@const binding = store.v29SelectedBinding}
    {@const variant = store.v29SelectedBindingVariant}
    {@const res = store.v29SelectedBindingResolution}

    <!-- Section 15: Distribution DNA (Zero unexplained Intent Weight 0.92 & 5 independent dimensions!) -->
    <section class="chn-card flex flex-col gap-1.5 text-[11px]" aria-label="Distribution DNA">
      <div class="flex items-center justify-between gap-1">
        <strong class="text-xs text-slate-100">1. Distribution DNA (5 Orthogonal States)</strong>
        <span
          class="chn-badge {res?.eligibility === 'eligible'
            ? 'chn-badge-pass'
            : res?.eligibility === 'blocked'
              ? 'chn-badge-block'
              : 'chn-badge-warn'}"
        >
          {res?.routingClassification ?? 'unknown'}
        </span>
      </div>

      <div class="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
        <span class="text-slate-400">Assignment</span>
        <span class="text-right text-slate-200">{binding.assignmentState}</span>
        <span class="text-slate-400">Preparation</span>
        <span class="text-right text-slate-200">{res?.preparation ?? 'unknown'}</span>
        <span class="text-slate-400">Review State</span>
        <span class="text-right text-slate-200">{binding.reviewState}</span>
        <span class="text-slate-400">Route Eligibility</span>
        <span class="text-right text-slate-200">{res?.eligibility ?? 'unknown'}</span>
        <span class="text-slate-400">Delivery Pref</span>
        <span class="text-right text-slate-200">{binding.intendedDeliveryMode}</span>
        <span class="text-slate-400">Source Pin</span>
        <span class="text-right font-mono text-[10px] text-slate-200">
          {binding.sourceRevisionRefs.join(', ')}
        </span>
        <span class="text-slate-400">Destination / Format</span>
        <span class="text-right font-mono text-[10px] text-teal-300">
          {binding.destinationChannelRef} · {binding.platformFormatRef}
        </span>
        <span class="text-slate-400">Locale / Occurrence</span>
        <span class="text-right font-mono text-[10px] text-slate-300">
          {binding.locale} · {binding.occurrenceRef}
        </span>
        <span class="text-slate-400">Objectives</span>
        <span class="text-right font-mono text-[10px] text-slate-300">
          {binding.objectiveRefs.join(', ')}
        </span>
      </div>

      <p class="mt-1 border-t border-slate-800 pt-1 text-[10px] text-slate-400">
        Rationale: {binding.rationale}
      </p>

      <!-- Draft Controls (Undo/Redo supported!) -->
      <div class="mt-1 grid grid-cols-3 gap-1 border-t border-slate-800 pt-1.5 text-[10px]">
        <label class="flex flex-col gap-0.5">
          <span class="text-slate-400">Purpose</span>
          <select
            aria-label="Draft binding primary purpose"
            class="chn-select px-1 py-0.5 text-[10px]"
            value={binding.primaryPurpose}
            onchange={(e) =>
              store.updateV29BindingDraft(binding.revisionId, {
                primaryPurpose: (e.currentTarget as HTMLSelectElement)
                  .value as CommunicationPurpose,
              })}
          >
            {#each ALL_COMMUNICATION_PURPOSES as p (p)}
              <option value={p}>{p}</option>
            {/each}
          </select>
        </label>

        <label class="flex flex-col gap-0.5">
          <span class="text-slate-400">Delivery</span>
          <select
            aria-label="Draft binding delivery preference"
            class="chn-select px-1 py-0.5 text-[10px]"
            value={binding.intendedDeliveryMode}
            onchange={(e) =>
              store.updateV29BindingDraft(binding.revisionId, {
                intendedDeliveryMode: (e.currentTarget as HTMLSelectElement)
                  .value as IntendedDeliveryMode,
              })}
          >
            {#each deliveryModes as dm (dm)}
              <option value={dm}>{dm}</option>
            {/each}
          </select>
        </label>

        <label class="flex flex-col gap-0.5">
          <span class="text-slate-400">Review</span>
          <select
            aria-label="Draft binding review state"
            class="chn-select px-1 py-0.5 text-[10px]"
            value={binding.reviewState}
            onchange={(e) =>
              store.updateV29BindingDraft(binding.revisionId, {
                reviewState: (e.currentTarget as HTMLSelectElement).value as BindingReviewState,
              })}
          >
            {#each reviewStates as rs (rs)}
              <option value={rs}>{rs}</option>
            {/each}
          </select>
        </label>
      </div>
    </section>

    <!-- 2. Capability, Integrity & Dependency Diagnostics -->
    <section class="chn-card flex flex-col gap-1.5 text-[11px]" aria-label="Binding Diagnostics">
      <div class="flex items-center justify-between gap-1">
        <strong class="text-xs text-slate-100">2. Capability &amp; Integrity Evidence</strong>
        <span
          class="chn-badge {res?.integrityOutcome === 'pass'
            ? 'chn-badge-pass'
            : res?.integrityOutcome === 'block'
              ? 'chn-badge-block'
              : 'chn-badge-warn'}"
        >
          Integrity: {res?.integrityOutcome ?? 'unknown'}
        </span>
      </div>
      {#if res}
        <div class="flex flex-wrap gap-1">
          {#each res.resolvedDeliveryOptions as opt (opt.mode)}
            <span
              class="chn-badge text-[9px] {opt.outcome === 'eligible'
                ? 'chn-badge-pass'
                : opt.outcome === 'blocked'
                  ? 'chn-badge-block'
                  : 'chn-badge-warn'}"
            >
              {opt.mode}: {opt.outcome}
            </span>
          {/each}
        </div>
        <div class="font-mono text-[10px] text-slate-400">
          {res.reasonCodes.join(', ')}
        </div>
      {/if}
      {#if variant}
        <div class="text-[10px] text-slate-400">
          Concepts: <code class="text-teal-300">{variant.conceptRefs.join(', ')}</code>
        </div>
      {/if}
    </section>

    <!-- 3. Intent Handoff Readiness -->
    {#if store.v29SelectedBindingIntentCheck}
      <section
        class="chn-card flex flex-col gap-1.5 text-[11px]"
        aria-label="Intent Handoff Readiness"
      >
        <div class="flex items-center justify-between gap-1">
          <strong class="text-xs text-slate-100">3. Publishing Handoff Gate</strong>
          <span
            class="chn-badge {store.v29SelectedBindingIntentCheck.outcome === 'planning-ready'
              ? 'chn-badge-pass'
              : store.v29SelectedBindingIntentCheck.outcome === 'conditional-planning-ready'
                ? 'chn-badge-warn'
                : 'chn-badge-block'}"
          >
            {store.v29SelectedBindingIntentCheck.outcome}
          </span>
        </div>
        <p class="text-[10px] text-slate-300">{store.v29SelectedBindingIntentCheck.summary}</p>
        <button
          type="button"
          class="chn-btn chn-btn-primary w-full text-[11px]"
          onclick={() => store.prepareAndHandoffV29DistributionIntent(binding.revisionId)}
        >
          Prepare &amp; Handoff Immutable Intent
        </button>
      </section>
    {/if}

    <!-- 4. AI Distribution Advisor & Canonical Skills Map Snapshot (Sections 24 & 25) -->
    <section
      class="chn-card flex flex-col gap-1.5 text-[11px]"
      aria-label="AI Distribution Advisor"
    >
      <div class="flex items-center justify-between gap-1">
        <strong class="text-xs text-slate-100">4. AI Distribution Advisor</strong>
        <span class="chn-badge chn-badge-ai">Proposal Only</span>
      </div>
      {#each store.dataset.v29Distribution.advisorRecommendations as adv (adv.id)}
        <div class="rounded border border-violet-500/30 bg-violet-950/20 p-2">
          <div class="flex items-center justify-between gap-1 text-[10px]">
            <span class="font-semibold text-violet-200">{adv.contextualRole}</span>
            <span class="text-slate-400">{adv.destinationOwner}</span>
          </div>
          <p class="mt-1 text-[10px] text-slate-200">{adv.observation}</p>
          <p class="mt-0.5 text-[10px] text-teal-300">Proposal: {adv.proposedAction}</p>
          <div class="mt-1 font-mono text-[9px] text-slate-400">
            Skills: {adv.canonicalSkillRefs.join(', ')}
          </div>
        </div>
      {/each}

      <div class="border-t border-slate-800 pt-1 text-[10px] text-slate-400">
        Imported Skills Map Metadata (<code>{store.dataset.skillsMapRepoSnapshotDate}</code>): 12
        Distribution Repurposing skills · 50 scripts · 91.7 mean audit quality · 22 findings (inert
        references — zero Python execution).
      </div>
    </section>
  {/if}
</aside>
