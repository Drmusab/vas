<script lang="ts">
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  const store = channelsWorkspace();
</script>

<aside
  class="chn-panel dst-v29-left-rail flex flex-col gap-2.5"
  class:drawer-open={store.v29LeftDrawerOpen}
  aria-label="Distribution Portfolio and Source Family"
>
  <!-- Section 6: Distribution Portfolio -->
  <div class="flex flex-col gap-2 border-b border-slate-800 pb-2.5">
    <div class="flex items-center justify-between gap-2">
      <div>
        <span class="text-[10px] font-semibold tracking-wider text-teal-300 uppercase">
          Campaign Inventory
        </span>
        <h2 class="text-xs font-semibold text-slate-100">
          Distribution Portfolio ({store.v29PortfolioSummary.activeCampaignCount})
        </h2>
      </div>
      {#if store.v29SelectedPlan}
        <span
          class="chn-badge {store.v29SelectedPlan.status === 'approved'
            ? 'chn-badge-pass'
            : 'chn-badge-warn'}"
        >
          {store.v29SelectedPlan.status}
        </span>
      {/if}
    </div>

    {#if store.v29WorkspacePlans.length > 0}
      <label class="flex flex-col gap-1 text-[11px]">
        <span class="text-slate-400">Active Campaign Revision</span>
        <select
          aria-label="Select distribution campaign revision"
          class="chn-select"
          bind:value={store.v29SelectedPlanRevisionId}
        >
          {#each store.v29WorkspacePlans as plan (plan.revisionId)}
            <option value={plan.revisionId}>
              {plan.revisionId} · {plan.campaignLabel} ({plan.status})
            </option>
          {/each}
        </select>
      </label>

      {#if store.v29SelectedPlan && store.v29SelectedPlan.status !== 'approved'}
        <button
          type="button"
          class="chn-btn chn-btn-primary w-full text-[11px]"
          onclick={() => store.approveV29PlanForIntentPreparation()}
        >
          Approve {store.v29SelectedPlan.revisionId} for Intent Prep
        </button>
      {/if}
    {/if}

    <!-- 6.2 Derived Portfolio Counts (Distinct Assets vs Variants vs Bindings!) -->
    <div class="grid grid-cols-3 gap-1 text-center text-[10px]">
      <div
        class="chn-card px-1.5 py-1"
        title="Distinct canonical Library asset revisions referenced"
      >
        <div class="text-slate-400">Assets</div>
        <strong class="text-xs text-sky-300">{store.v29PortfolioSummary.distinctAssetCount}</strong>
      </div>
      <div class="chn-card px-1.5 py-1" title="Assigned destination bindings">
        <div class="text-slate-400">Bindings</div>
        <strong class="text-xs text-teal-300"
          >{store.v29PortfolioSummary.assignedBindingCount}</strong
        >
      </div>
      <div class="chn-card px-1.5 py-1" title="Approved & eligible for Distribution Intent">
        <div class="text-slate-400">Intent-Elig</div>
        <strong class="text-xs text-emerald-300"
          >{store.v29PortfolioSummary.eligibleForIntentCount}</strong
        >
      </div>
      <div class="chn-card px-1.5 py-1">
        <div class="text-slate-400">Manual</div>
        <strong class="text-xs text-slate-200">{store.v29PortfolioSummary.manualRouteCount}</strong>
      </div>
      <div class="chn-card px-1.5 py-1">
        <div class="text-slate-400">Blocked</div>
        <strong class="text-xs text-red-300">{store.v29PortfolioSummary.blockedBindingCount}</strong
        >
      </div>
      <div class="chn-card px-1.5 py-1">
        <div class="text-slate-400">Missing</div>
        <strong class="text-xs text-amber-300"
          >{store.v29PortfolioSummary.missingDeliverableCount}</strong
        >
      </div>
    </div>
  </div>

  <!-- Section 7: Source Family & Content Lineage -->
  <div class="flex flex-col gap-2">
    <div class="flex items-center justify-between gap-1">
      <h3 class="text-xs font-semibold text-slate-100">
        Source Family ({store.v29ContentFamily.length} Derivatives)
      </h3>
      <span class="text-[10px] text-slate-400">Read-Only Lineage</span>
    </div>

    {#if store.v29PlanStory}
      <div class="chn-card border-teal-500/40 text-[11px]">
        <div class="flex items-center justify-between gap-1">
          <span class="chn-badge chn-badge-dist">Approved Master Story</span>
          <code class="text-[10px] text-teal-300">
            {store.v29PlanStory.id}@{store.v29PlanStory.revisionId}
          </code>
        </div>
        <strong class="mt-1 block text-xs text-slate-100">{store.v29PlanStory.title}</strong>
        <div class="mt-0.5 text-[10px] text-slate-400">
          Owner: {store.v29PlanStory.canonicalOwnerModule} · Claims:
          {store.v29PlanStory.requiredClaimIds.join(', ')}
        </div>
        {#if store.v29PlanStory.latestAvailableRevisionId !== store.v29PlanStory.revisionId}
          <div class="mt-1 rounded bg-amber-950/50 px-1.5 py-1 text-[10px] text-amber-200">
            Upstream revision <code>{store.v29PlanStory.latestAvailableRevisionId}</code> available —
            pinned bindings require revalidation.
          </div>
        {/if}
      </div>
    {/if}

    <div class="flex max-h-[540px] flex-col gap-1.5 overflow-y-auto pe-0.5">
      {#each store.v29ContentFamily as variant (variant.revisionId)}
        {@const matchingBinding = store.v29PlanBindings.find(
          (b) => b.contentVariantRevisionRef === variant.revisionId,
        )}
        <div
          class="chn-card flex flex-col gap-1 text-[11px] {store.v29SelectedBindingVariant
            ?.revisionId === variant.revisionId
            ? 'border-teal-400 bg-teal-950/20'
            : ''}"
        >
          <div class="flex items-center justify-between gap-1">
            <button
              type="button"
              class="truncate text-start font-semibold text-slate-100 hover:text-teal-300"
              dir={variant.textDirection}
              onclick={() => {
                if (matchingBinding) {
                  store.selectV29Binding(matchingBinding.revisionId);
                  store.v29LeftDrawerOpen = false;
                }
              }}
            >
              {variant.id} · {variant.title}
            </button>
            <span
              class="chn-badge text-[9px] {variant.omittedMandatoryCaveatRefs.length > 0
                ? 'chn-badge-block'
                : variant.derivativeClass === 'approved-deliverable'
                  ? 'chn-badge-pass'
                  : 'chn-badge-warn'}"
            >
              {variant.derivativeClass === 'approved-deliverable'
                ? 'approved'
                : variant.preparationState}
            </span>
          </div>

          <div class="text-[10px] text-slate-400">
            {variant.durationOrLengthLabel} · <code>{variant.languageTag}</code> · Owner:
            {variant.canonicalOwnerModule}
          </div>
          <div class="text-[10px] text-slate-400">
            Source: <code>{variant.sourceRevisionRef}</code>
            {#if variant.sourceTimeRange}
              ({variant.sourceTimeRange})
            {/if}
            · Concepts: {variant.conceptRefs.length}
          </div>

          {#if variant.derivativeClass !== 'approved-deliverable'}
            <button
              type="button"
              class="chn-btn mt-0.5 w-full py-0.5 text-[10px]"
              onclick={() => store.requestV29DerivativePreparation(variant.id)}
            >
              Request Preparation from {variant.canonicalOwnerModule}
            </button>
          {/if}
        </div>
      {/each}
    </div>
  </div>
</aside>
