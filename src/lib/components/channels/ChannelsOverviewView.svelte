<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  const store = channelsWorkspace();

  function statusBadgeClass(status: string): string {
    if (status === 'operational' || status === 'verified-simulation')
      return 'chn-badge-operational';
    if (status === 'blocked' || status === 'outcome-unknown') return 'chn-badge-block';
    if (status === 'restricted' || status === 'attention-required' || status === 'review-required')
      return 'chn-badge-warn';
    if (status === 'scheduled' || status === 'authorized-in-simulation') return 'chn-badge-conn';
    return 'chn-badge-dist';
  }
</script>

<div class="flex flex-col gap-3">
  <!-- 9.1 Channel Portfolio (Explainable operational assessments; ZERO unexplained health %!) -->
  <section class="chn-panel flex flex-col gap-2.5" aria-label="Channel Portfolio">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="text-sm font-semibold text-slate-100">
          Channel Portfolio · Explainable Operational Assessments
        </h2>
        <p class="text-xs text-slate-400">
          Separated Account & Channel entities across {store.channelPortfolioCards.length} workspace destinations
          (no unexplained health percentages).
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 text-xs">
        <span class="chn-badge chn-badge-operational">
          {store.channelPortfolioCards.filter((c) => c.operational.status === 'operational').length} Operational
        </span>
        <span class="chn-badge chn-badge-warn">
          {store.channelPortfolioCards.filter(
            (c) =>
              c.operational.status === 'attention-required' ||
              c.operational.status === 'restricted',
          ).length} Attention / Restricted
        </span>
        <span class="chn-badge chn-badge-block">
          {store.channelPortfolioCards.filter(
            (c) => c.operational.status === 'blocked' || c.operational.status === 'unknown',
          ).length} Blocked / Unknown
        </span>
        <a href="/channels/connected-channels" class="chn-btn">Manage Topology</a>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {#each store.channelPortfolioCards as card (card.destination.id)}
        <button
          type="button"
          class="chn-card-interactive flex flex-col gap-1.5"
          class:selected={store.selectedDestination?.id === card.destination.id}
          onclick={() => (store.selectedChannelId = card.destination.id)}
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-semibold text-slate-100">
              [{card.platform?.shortBadge ?? 'CH'}] {card.destination.displayName}
            </span>
            <span class="chn-badge {statusBadgeClass(card.operational.status)}">
              {card.operational.status}
            </span>
          </div>
          <div class="text-[11px] text-slate-400">
            Account: <span class="text-slate-300">{card.account?.displayName ?? 'Unbound'}</span>
            · Conn: <code class="text-sky-300">{card.connection?.status ?? 'none'}</code>
          </div>
          <div class="text-[11px] text-slate-300">{card.operational.explanation}</div>
          <div
            class="mt-auto flex flex-wrap items-center justify-between gap-1 border-t border-slate-700/60 pt-1.5 text-[10px] text-slate-400"
          >
            <span>Modes: {card.publishSnap?.deliveryModes.join('/') || 'none'}</span>
            <span>
              Pending: {card.pendingCount} · Sched: {card.scheduledCount} · Incidents: {card.openIncidentsCount}
            </span>
          </div>
        </button>
      {/each}
    </div>
  </section>

  <!-- 9.2 Distribution Flight Deck + 9.4 Release Readiness Preview -->
  <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
    <section
      class="chn-panel flex flex-col gap-2.5 xl:col-span-7"
      aria-label="Distribution Flight Deck"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">
            Distribution Flight Deck · {store.selectedStory?.title ?? 'Approved Story'}
          </h2>
          <p class="text-xs text-slate-400">
            Source: <code>{store.selectedStory?.id}@{store.selectedStory?.revisionId}</code> ·
            Series: {store.selectedStory?.seriesTitle ?? 'Standalone'} ·
            {store.planVariants.length} destination branches
          </p>
        </div>
        <a href="/channels/distribution" class="chn-btn chn-btn-primary">
          <Icon name="workflow" size={13} />
          <span>Open Flight Deck</span>
        </a>
      </div>

      <div class="grid grid-cols-1 gap-2 md:grid-cols-2">
        {#each store.planVariants as variant (variant.id)}
          {@const dest = store.workspaceDestinations.find((d) => d.id === variant.targetChannelRef)}
          {@const rel = store.activeReleases.find((r) => r.variantBindingRef === variant.id)}
          {@const stages = rel ? store.readinessByReleaseId.get(rel.revisionId) : undefined}
          <button
            type="button"
            class="chn-card-interactive flex flex-col gap-1"
            class:selected={store.selectedRelease?.revisionId === rel?.revisionId}
            onclick={() => {
              store.selectedVariantId = variant.id;
              if (rel) store.selectRelease(rel.revisionId);
            }}
          >
            <div class="flex items-center justify-between gap-1">
              <strong class="text-xs text-slate-100">
                {dest?.displayName ?? variant.targetChannelRef}
              </strong>
              <span class="chn-badge {statusBadgeClass(stages?.headlineVerdict ?? variant.status)}">
                {stages?.headlineVerdict ?? variant.status}
              </span>
            </div>
            <div class="text-[11px] text-slate-400">
              Source <code>{variant.sourceRevisionRef}</code> → Variant
              <code class="text-teal-300">{variant.canonicalVariantRevisionRef}</code> · Mode:
              <strong class="text-slate-200"
                >{rel?.deliveryMode ?? variant.proposedDeliveryMode}</strong
              >
            </div>
            {#if variant.remainingDependencies.length > 0}
              <div class="text-[10px] text-amber-300">
                Prereq: {variant.remainingDependencies.join(' · ')}
              </div>
            {:else}
              <div class="text-[10px] text-emerald-300">All variant prerequisites satisfied</div>
            {/if}
          </button>
        {/each}
      </div>
    </section>

    <!-- 9.3 Publishing Queue Preview & 9.4 Release Readiness Summary -->
    <section
      class="chn-panel flex flex-col gap-2.5 xl:col-span-5"
      aria-label="Publishing Queue Preview"
    >
      <div class="flex items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">Publishing Queue & Batch Summary</h2>
          <p class="text-xs text-slate-400">
            Campaign Verdict:
            <strong class="text-amber-300"
              >{store.partialReleaseOutcome?.campaignOverallVerdict ?? 'pending'}</strong
            >
          </p>
        </div>
        <a href="/channels/publishing" class="chn-btn">Open Publishing</a>
      </div>

      {#if store.partialReleaseOutcome}
        <div class="grid grid-cols-4 gap-1.5 text-center text-[11px]">
          <div class="chn-card py-1.5">
            <div class="text-slate-400">Planned</div>
            <strong class="text-sm text-slate-100"
              >{store.partialReleaseOutcome.totalPlannedDestinations}</strong
            >
          </div>
          <div class="chn-card py-1.5">
            <div class="text-slate-400">Verified</div>
            <strong class="text-sm text-emerald-300"
              >{store.partialReleaseOutcome.verifiedDestinations}</strong
            >
          </div>
          <div class="chn-card py-1.5">
            <div class="text-slate-400">Blocked</div>
            <strong class="text-sm text-red-300"
              >{store.partialReleaseOutcome.blockedDestinations}</strong
            >
          </div>
          <div class="chn-card py-1.5">
            <div class="text-slate-400">Manual</div>
            <strong class="text-sm text-sky-300"
              >{store.partialReleaseOutcome.manualHandoffs}</strong
            >
          </div>
        </div>
      {/if}

      <div class="flex flex-col gap-1.5">
        {#each store.queueItems.slice(0, 6) as item (item.release.revisionId)}
          <button
            type="button"
            class="chn-card-interactive flex items-center justify-between gap-2 py-2"
            class:selected={store.selectedRelease?.revisionId === item.release.revisionId}
            onclick={() => store.selectRelease(item.release.revisionId)}
          >
            <div class="min-w-0">
              <div class="truncate text-xs font-medium text-slate-100">{item.release.title}</div>
              <div class="text-[10px] text-slate-400">
                {item.destination?.displayName} · {item.release.deliveryMode} ·
                {item.calendarEvent
                  ? item.calendarEvent.windowLabel
                  : item.release.releaseWindowLabel}
              </div>
              {#if item.blockingGates.length > 0}
                <div class="text-[10px] text-red-300">
                  Blocked by: {item.blockingGates.map((g) => g.category).join(', ')}
                </div>
              {/if}
            </div>
            <span class="chn-badge {statusBadgeClass(item.queueStatus)}">{item.queueStatus}</span>
          </button>
        {/each}
      </div>
    </section>
  </div>

  <!-- 9.5 Unified Attention Queue & 9.6 Contextual Intelligence (Council, Audience, Competitors, Skill Bridges) -->
  <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
    <section
      class="chn-panel flex flex-col gap-2 xl:col-span-5"
      aria-label="Unified Attention Queue"
    >
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold text-slate-100">
          Unified Attention Queue ({store.attentionQueue.length})
        </h2>
        <a href="/channels/operations" class="chn-btn text-[10px]">Operations Workbench</a>
      </div>
      <div class="flex flex-col gap-1.5">
        {#each store.attentionQueue.slice(0, 6) as attn (attn.id)}
          <div class="chn-card flex items-start justify-between gap-2 text-xs">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span
                  class="chn-badge {attn.severity === 'critical'
                    ? 'chn-badge-block'
                    : attn.severity === 'high'
                      ? 'chn-badge-warn'
                      : 'chn-badge-conn'}"
                >
                  P{attn.priorityRank} · {attn.severity}
                </span>
                <strong class="truncate text-slate-100">{attn.title}</strong>
              </div>
              <p class="mt-1 text-[11px] text-slate-400">{attn.detail}</p>
            </div>
            <a href={`/channels/${attn.targetView}`} class="chn-btn shrink-0 text-[10px]">
              Inspect
            </a>
          </div>
        {/each}
      </div>
    </section>

    <section class="chn-panel flex flex-col gap-2 xl:col-span-4" aria-label="AI Channel Council">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold text-slate-100">Contextual AI Channel Council</h2>
        <span class="chn-badge chn-badge-ai">Minimal Task-Scoped · Fixture Only</span>
      </div>
      <div class="flex flex-col gap-1.5">
        {#each store.workspaceCouncilRecs as rec (rec.id)}
          <div class="chn-card flex flex-col gap-1 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <strong class="text-slate-100">{rec.proposalTitle}</strong>
              <span class="chn-badge chn-badge-ai">{rec.authorityBoundary}</span>
            </div>
            <div class="text-[10px] text-violet-300">
              Roles: {rec.activeContextualRoles.join(' + ')}
              {rec.canonicalAgentRefs.length > 0 ? `(${rec.canonicalAgentRefs.join(', ')})` : ''}
            </div>
            <p class="text-[11px] text-slate-300">{rec.recommendation}</p>
          </div>
        {/each}
      </div>
    </section>

    <section
      class="chn-panel flex flex-col gap-2.5 xl:col-span-3"
      aria-label="Signals and Skill Bridges"
    >
      <div>
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-semibold text-slate-100">Native Signals & Competitors</h2>
          <a href="/channels/audience" class="text-[11px] text-sky-300 underline">Audience</a>
        </div>
        <p class="mt-0.5 text-[10px] text-slate-400">
          Per-platform counts only (never summed as unique humans).
        </p>
        <div class="mt-1.5 flex flex-col gap-1 text-[11px]">
          {#each store.workspaceMetrics.slice(0, 3) as m (m.id)}
            <div class="chn-card flex items-center justify-between py-1.5">
              <span class="text-slate-300">{m.metricLabel}</span>
              <strong class="text-sky-300">
                {m.value === null ? 'null (unavailable)' : `${m.value.toLocaleString()} ${m.unit}`}
              </strong>
            </div>
          {/each}
        </div>
      </div>

      <div class="border-t border-slate-800 pt-2">
        <div class="flex items-center justify-between">
          <strong class="text-xs text-slate-200">Skill Map Bridges (12 Repurposing)</strong>
          <a href="/ai-system/skills-tools" class="text-[10px] text-teal-300 underline"
            >Skills & Tools</a
          >
        </div>
        <div class="mt-1.5 flex flex-wrap gap-1">
          {#each store.dataset.skillBridges
            .filter((s) => s.lifecycleStage === 'Distribution Repurposing')
            .slice(0, 8) as sb (sb.canonicalSkillId)}
            <span
              class="chn-badge chn-badge-dist"
              title="{sb.canonicalSkillId} · Quality {sb.auditQuality} · {sb.scriptCount} scripts · {sb.knownLimitations}"
            >
              {sb.displayName} ({sb.auditQuality})
            </span>
          {/each}
        </div>
      </div>
    </section>
  </div>
</div>
