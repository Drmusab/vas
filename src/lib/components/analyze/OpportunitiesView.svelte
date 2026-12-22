<script lang="ts">
  import { Compass, ExternalLink, ShieldAlert, TrendingUp } from 'lucide-svelte';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';
  import OpportunityAnalyticalDock from './opportunities/OpportunityAnalyticalDock.svelte';
  import OpportunityFrontierAndPortfolio from './opportunities/OpportunityFrontierAndPortfolio.svelte';
  import OpportunityWorkbenchToolbar from './opportunities/OpportunityWorkbenchToolbar.svelte';

  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { growthReferences, opportunityPin } from '$lib/analyze/growth-opportunities';
  let query = $derived(browser ? page.url.searchParams : null);
  let linked = $derived(
    growthReferences({
      workspaceId: query?.get('workspace') ?? '',
      channelRef: query?.get('channel') ?? '',
    }).find((o) => opportunityPin(o) === query?.get('growth')),
  );
  let { store }: { store: AnalyzeWorkspaceStore } = $props();
</script>

<div class="space-y-3" aria-label="Opportunities V16 Creative Investment and Validation Workbench">
  {#if query?.has('growth')}
    <section class="an-card space-y-2 p-4" aria-label="Referenced V16 opportunity">
      {#if linked}
        <small
          >Read-only Strategy sample · {linked.workspaceId} · {linked.channelRef} · separate from the
          portfolio below</small
        >
        <h2>{opportunityPin(linked)} · {linked.title}</h2>
        <p>{linked.description}</p>
        <p>
          {linked.evidenceStatus} · {linked.supportingEvidenceRefs
            .map((r) => r.entityId)
            .join(', ') || 'No supporting finding'} · {linked.limitations.join(' ')}
        </p>
      {:else}No matching sample in this scope.{/if}
      <a href="/strategy/growth-monetization" class="text-teal-300">Return to Strategy →</a>
    </section>
  {/if}
  {#if store.workspaceV16Opportunities.length === 0}
    <section
      class="an-card space-y-2 p-5 text-center text-xs"
      aria-label="Empty Opportunities Workspace State"
    >
      <div
        class="mx-auto inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-900"
      >
        <Compass size={18} class="text-teal-400" />
      </div>
      <h2 class="text-sm font-bold text-slate-100">
        No Performance-Derived Opportunities in "{store.activeWorkspace.name}"
      </h2>
      <p class="mx-auto max-w-xl text-[11px] text-slate-400">
        Opportunities V16 resolves candidates strictly from observed performance gaps, matched
        baselines, and audience/retention evidence — never fabricating synthetic opportunities in an
        unlaunched workspace.
      </p>
      {#if !store.scopedSession}
        <div class="pt-1">
          <button type="button" class="an-btn primary" onclick={() => store.switchWorkspace('VAS')}>
            Switch to Climate &amp; Science Documentary Workspace
          </button>
        </div>
      {/if}
    </section>
  {:else}
    <OpportunityWorkbenchToolbar {store} />

    <OpportunityFrontierAndPortfolio {store} />

    {#if !store.frontierFocusMode}
      <OpportunityAnalyticalDock {store} />

      <!-- Matched Outlier & Channels Public Competitor Privacy Reference Strip -->
      <div class="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <section class="an-card space-y-2" aria-label="Matched-cohort publication outlier signals">
          <div class="flex items-center justify-between gap-2">
            <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <TrendingUp size={13} class="text-teal-400" />
              <span>Upstream Matched-Cohort Outlier Signals (28d Content Age)</span>
            </h3>
            <span class="an-badge comp">Zero Baseline &amp; Age Guards</span>
          </div>
          <div class="space-y-1.5 text-[9.5px]">
            {#each store.publicationOutlierEvaluations as row (row.publication.publicationId)}
              <div class="an-card-elevated flex items-center justify-between gap-2">
                <div>
                  <strong class="text-slate-100">{row.publication.title}</strong>
                  <span class="ml-1 text-slate-400">
                    ({row.publication.platform} · {row.ageDays}d)
                  </span>
                </div>
                {#if row.outlier.status === 'ok'}
                  <span class="an-badge {row.outlier.value.ratio >= 1.35 ? 'pos' : 'comp'}">
                    {row.outlier.value.formattedRatio}
                  </span>
                {:else}
                  <span class="an-badge sim">{row.outlier.status}</span>
                {/if}
              </div>
            {/each}
          </div>
        </section>

        <section class="an-card space-y-2" aria-label="Public competitor benchmarks from Channels">
          <div class="flex items-center justify-between gap-2">
            <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <ShieldAlert size={13} class="text-sky-400" />
              <span>Competitor Reference Boundary (Consumed from Channels)</span>
            </h3>
            <a href="/channels" class="an-btn text-[9.5px]">
              <span>Channels</span>
              <ExternalLink size={10} />
            </a>
          </div>
          <div class="space-y-1.5 text-[9.5px]">
            {#each store.workspaceCompetitors as comp (comp.id)}
              <div class="an-card-elevated space-y-1" data-competitor-card={comp.id}>
                <div class="flex items-center justify-between">
                  <strong class="text-slate-100">{comp.channelTitle}</strong>
                  <span class="an-badge comp">
                    Public 28d Views: {comp.publicViewsAt28d.toLocaleString()}
                  </span>
                </div>
                <div class="flex flex-wrap gap-1 text-[8.5px]">
                  <span class="an-badge crit">Private CTR: {comp.privateCtrAvailability}</span>
                  <span class="an-badge crit">
                    Private Retention: {comp.privateRetentionAvailability}
                  </span>
                  <span class="an-badge crit">Private AVD: {comp.privateAvdAvailability}</span>
                  <span class="an-badge crit">
                    Private Revenue: {comp.privateRevenueAvailability}
                  </span>
                </div>
              </div>
            {/each}
          </div>
        </section>
      </div>
    {/if}
  {/if}
</div>
