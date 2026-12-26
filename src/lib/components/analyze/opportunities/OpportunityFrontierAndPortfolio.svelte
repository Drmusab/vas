<script lang="ts">
  import { AlertTriangle, Bookmark, GitBranch, Lock, Search, TrendingUp } from 'lucide-svelte';
  import type { OpportunityCategory, OpportunityStatus } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  const categories: readonly OpportunityCategory[] = [
    'recovery',
    'expansion',
    'efficiency',
    'transfer',
    'conversion',
    'portfolio',
    'evergreen',
    'risk-reduction',
  ];

  const statuses: readonly OpportunityStatus[] = [
    'detected',
    'investigating',
    'eligible',
    'prioritized',
    'approved-for-validation',
    'approved-for-development',
    'deferred',
    'rejected',
    'expired',
  ];

  // Linear scale bounds preserving 0 and negative values (e.g. -$1,355 on OPP-031!)
  let frontierGeometry = $derived.by(() => {
    const pts = store.paretoFrontierEval.plotted;
    if (pts.length === 0) {
      return { minX: 0, maxX: 35, minY: -1600, maxY: 1400, zeroY: 110, points: [] };
    }
    const maxX = Math.max(35, ...pts.map((p) => p.effortOrCost + 4));
    const minY = Math.min(-1600, ...pts.map((p) => p.valueMetric - 200));
    const maxY = Math.max(1400, ...pts.map((p) => p.valueMetric + 250));
    const spanY = maxY - minY || 1;
    const toX = (effort: number) => 62 + (effort / maxX) * 430;
    const toY = (val: number) => 195 - ((val - minY) / spanY) * 165;

    const points = pts.map((pt) => {
      const row = store.evaluatedV16Portfolio.find((r) => r.opportunity.id === pt.opportunityId)!;
      const lowerVal = row?.valueEstimate?.lowerScenarioValue ?? pt.valueMetric;
      const upperVal = row?.valueEstimate?.upperScenarioValue ?? pt.valueMetric;
      return {
        ...pt,
        cx: toX(pt.effortOrCost),
        cy: toY(pt.valueMetric),
        yLow: toY(lowerVal),
        yHigh: toY(upperVal),
        title: row?.opportunity.title ?? pt.opportunityId,
        status: row?.opportunity.status ?? 'detected',
      };
    });

    return {
      minX: 0,
      maxX,
      minY,
      maxY,
      zeroY: toY(0),
      points,
    };
  });

  // Branching Lifecycle Counts (Section 29: Rejected/Deferred/Expired are branches, NOT linear end-stages!)
  let lifecycleCounts = $derived.by(() => {
    const counts: Record<OpportunityStatus, number> = {
      detected: 0,
      investigating: 0,
      eligible: 0,
      prioritized: 0,
      'approved-for-validation': 0,
      'approved-for-development': 0,
      deferred: 0,
      rejected: 0,
      expired: 0,
    };
    for (const r of store.evaluatedV16Portfolio) {
      counts[r.opportunity.status]++;
    }
    return counts;
  });
</script>

<div class="space-y-3" aria-label="Opportunity Frontier and Portfolio Registry">
  <div
    class="grid grid-cols-1 gap-3 {store.frontierFocusMode ? 'xl:grid-cols-1' : 'xl:grid-cols-12'}"
  >
    <!-- REGION 1: OPPORTUNITY FRONTIER & PARETO INTELLIGENCE (Section 16) -->
    <section
      class="an-card space-y-2.5 {store.frontierFocusMode ? '' : 'xl:col-span-5'}"
      aria-label="Opportunity Frontier Pareto Scatter"
    >
      <div class="flex flex-wrap items-center justify-between gap-1.5">
        <div>
          <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
            <TrendingUp size={14} class="text-teal-400" />
            <span>Opportunity Frontier — Value vs. Effort (Pareto Lens)</span>
          </h3>
          <p class="text-[9.5px] text-slate-400">
            Linear scale preserving <code class="text-slate-200">$0</code> and negative net outcomes
            (<code class="text-rose-300">OPP-031 = -$1,355</code>). Whiskers show
            Conservative–Optimistic scenario ranges (never statistical CIs).
          </p>
        </div>
        <span class="an-badge comp">
          Unit: {store.activeWorkspace.id === 'VAS' ? 'USD · 90d' : 'watch-hours · 90d'}
        </span>
      </div>

      <div class="rounded-lg border border-slate-800/90 bg-slate-950/75 p-2.5">
        <svg
          viewBox="0 0 515 228"
          class="{store.frontierFocusMode ? 'h-72' : 'h-52'} w-full"
          role="img"
          aria-label="Opportunity Frontier linear scatter plotting Production Effort Hours against Base Scenario Value with zero and negative value line"
        >
          <!-- Break-even $0 Reference Line -->
          <line
            x1="62"
            y1={frontierGeometry.zeroY}
            x2="495"
            y2={frontierGeometry.zeroY}
            stroke="rgba(248, 113, 113, 0.55)"
            stroke-width="1.2"
            stroke-dasharray="4 3"
          />
          <text
            x="56"
            y={frontierGeometry.zeroY + 3}
            text-anchor="end"
            fill="#fca5a5"
            font-size="8.5"
            font-weight="700"
          >
            0
          </text>

          <!-- Top & Bottom Bounds -->
          <line x1="62" y1="30" x2="495" y2="30" stroke="rgba(51, 65, 85, 0.4)" />
          <text x="56" y="33" text-anchor="end" fill="#94a3b8" font-size="8">
            +{Math.round(frontierGeometry.maxY)}
          </text>
          <line x1="62" y1="195" x2="495" y2="195" stroke="rgba(51, 65, 85, 0.6)" />
          <text x="56" y="198" text-anchor="end" fill="#94a3b8" font-size="8">
            {Math.round(frontierGeometry.minY)}
          </text>

          <!-- X-Axis Effort Ticks -->
          {#each [0, 10, 20, 30] as hr (hr)}
            {@const xPos = 62 + (hr / frontierGeometry.maxX) * 430}
            <line
              x1={xPos}
              y1="30"
              x2={xPos}
              y2="195"
              stroke="rgba(51, 65, 85, 0.3)"
              stroke-dasharray="2 3"
            />
            <text x={xPos} y="208" text-anchor="middle" fill="#94a3b8" font-size="8.5">
              {hr}h
            </text>
          {/each}

          <text x="278" y="222" text-anchor="middle" fill="#cbd5e1" font-size="9" font-weight="600">
            X: Estimated Production Effort (Hours — Lower Preferred)
          </text>
          <text
            x="14"
            y="112"
            text-anchor="middle"
            fill="#cbd5e1"
            font-size="8.5"
            font-weight="600"
            transform="rotate(-90 14 112)"
          >
            Y: Base Scenario Net Value
          </text>

          <!-- Plotted Opportunities + Scenario Range Whiskers -->
          {#each frontierGeometry.points as pt (pt.opportunityId)}
            {@const isSel = store.selectedOpportunityV16Id === pt.opportunityId}
            <g
              class="cursor-pointer"
              data-frontier-point={pt.opportunityId}
              data-pareto-optimal={pt.paretoOptimal}
              role="button"
              tabindex="0"
              aria-label={`${pt.opportunityId}: ${pt.effortOrCost}h effort, ${pt.valueMetric} base value, Pareto optimal: ${pt.paretoOptimal}`}
              onclick={() => store.selectOpportunityV16(pt.opportunityId)}
              onkeydown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  store.selectOpportunityV16(pt.opportunityId);
                }
              }}
            >
              <!-- Scenario Range Whisker -->
              <line
                x1={pt.cx}
                y1={pt.yHigh}
                x2={pt.cx}
                y2={pt.yLow}
                stroke={pt.paretoOptimal ? '#2dd4bf' : '#94a3b8'}
                stroke-width="1.5"
                opacity="0.7"
              />
              <circle
                cx={pt.cx}
                cy={pt.cy}
                r={isSel ? 10 : 7.5}
                fill={pt.valueMetric < 0
                  ? 'rgba(248, 113, 113, 0.3)'
                  : pt.paretoOptimal
                    ? 'rgba(45, 212, 191, 0.32)'
                    : 'rgba(56, 189, 248, 0.22)'}
                stroke={pt.valueMetric < 0 ? '#f87171' : pt.paretoOptimal ? '#2dd4bf' : '#38bdf8'}
                stroke-width={isSel ? '2.5' : '1.8'}
              />
              <text
                x={pt.cx}
                y={pt.cy - 12}
                text-anchor="middle"
                fill="#f8fafc"
                font-size="8.5"
                font-weight="700"
              >
                {pt.opportunityId}{pt.paretoOptimal ? ' ★' : ''}
              </text>
            </g>
          {/each}
        </svg>
      </div>

      {#if store.paretoFrontierEval.unplottableIds.length > 0}
        <div
          class="rounded border border-slate-800 bg-slate-900/65 px-2.5 py-1.5 text-[9px] text-slate-300"
        >
          <strong class="text-amber-300"
            >Unplottable on Current Frontier Axis (Preserved in Portfolio):</strong
          >
          <code>{store.paretoFrontierEval.unplottableIds.join(', ')}</code> (incompatible currency/horizon
          or unestimated effort — never coerced onto the USD 90d axis).
        </div>
      {/if}
    </section>

    {#if !store.frontierFocusMode}
      <!-- REGION 2: CANONICAL OPPORTUNITY PORTFOLIO & SHORTLIST (Section 11) -->
      <section
        class="an-card space-y-2.5 xl:col-span-7"
        aria-label="Canonical Opportunity Portfolio Table"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-xs font-bold text-slate-100">
              Opportunity Portfolio ({store.filteredSortedV16Portfolio.length} /
              {store.evaluatedV16Portfolio.length})
            </h3>
            <p class="text-[9.5px] text-slate-400">
              Priority scores rank eligible candidates only (<code class="text-slate-200"
                >85/100</code
              >
              ≠ <code class="text-slate-200">85%</code> probability). Blocked and incomplete candidates
              are excluded from investment ranking.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-1.5 text-[10px]">
            <label class="relative inline-flex items-center">
              <Search size={11} class="pointer-events-none absolute start- text-slate-400" />
              <input
                type="search"
                placeholder="Search ID, title, goal..."
                aria-label="Search opportunities portfolio"
                class="rounded border border-slate-700/80 bg-slate-900/80 py-1 pe-2 ps-6 text-[10px] text-slate-100"
                value={store.opportunitySearchQuery}
                oninput={(e) => (store.opportunitySearchQuery = e.currentTarget.value)}
              />
            </label>

            <select
              class="an-select"
              aria-label="Filter opportunities by category"
              value={store.opportunityCategoryFilter}
              onchange={(e) =>
                (store.opportunityCategoryFilter = e.currentTarget.value as
                  'all' | OpportunityCategory)}
            >
              <option value="all">All 8 Categories</option>
              {#each categories as cat (cat)}
                <option value={cat}>{cat}</option>
              {/each}
            </select>

            <select
              class="an-select"
              aria-label="Filter opportunities by lifecycle status"
              value={store.opportunityStatusFilter}
              onchange={(e) =>
                (store.opportunityStatusFilter = e.currentTarget.value as
                  'all' | OpportunityStatus)}
            >
              <option value="all">All Statuses</option>
              {#each statuses as st (st)}
                <option value={st}>{st}</option>
              {/each}
            </select>

            <select
              class="an-select"
              aria-label="Sort opportunities portfolio"
              value={store.opportunitySortBy}
              onchange={(e) =>
                (store.opportunitySortBy = e.currentTarget.value as
                  'priority' | 'value' | 'effort')}
            >
              <option value="priority">Sort: Priority Policy</option>
              <option value="value">Sort: Base Value</option>
              <option value="effort">Sort: Lowest Effort</option>
            </select>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-start text-[9.5px]">
            <thead>
              <tr class="border-b border-slate-800 text-[8.5px] text-slate-400 uppercase">
                <th class="py-1.5 pe-1.5">Shortlist</th>
                <th class="py-1.5 pe-2">Opportunity</th>
                <th class="py-1.5 pe-2">Category</th>
                <th class="py-1.5 pe-2">Base Value</th>
                <th class="py-1.5 pe-2">Effort</th>
                <th class="py-1.5 pe-2">Evidence</th>
                <th class="py-1.5 pe-2">Eligibility</th>
                <th class="py-1.5 pe-2">Priority</th>
                <th class="py-1.5 pe-2">Lifecycle</th>
                <th class="py-1.5">Owner</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/70">
              {#each store.filteredSortedV16Portfolio as row (row.opportunity.id)}
                {@const isSel = store.selectedOpportunityV16Id === row.opportunity.id}
                <tr
                  data-opp-row={row.opportunity.id}
                  data-priority-status={row.priority.status}
                  class="hover:bg-slate-900/60 {isSel ? 'bg-teal-950/25' : ''}"
                >
                  <td class="py-1.5 pe-1.5 text-center">
                    <button
                      type="button"
                      aria-label={`Toggle shortlist for ${row.opportunity.id}`}
                      aria-pressed={Boolean(row.opportunity.shortlisted)}
                      class="text-slate-400 hover:text-amber-300"
                      onclick={() => store.toggleOpportunityShortlist(row.opportunity.id)}
                    >
                      <Bookmark
                        size={12}
                        class={row.opportunity.shortlisted ? 'fill-amber-300 text-amber-300' : ''}
                      />
                    </button>
                  </td>
                  <td class="py-1.5 pe-2">
                    <button
                      type="button"
                      class="text-start font-bold text-slate-100 hover:text-teal-300"
                      onclick={() => store.selectOpportunityV16(row.opportunity.id)}
                    >
                      <span class="font-mono text-teal-300">{row.opportunity.id}</span>
                      <span class="block text-[9px] font-normal text-slate-300">
                        {row.opportunity.title.replace(`${row.opportunity.id} — `, '')}
                      </span>
                    </button>
                  </td>
                  <td class="py-1.5 pe-2">
                    <span class="an-badge comp">{row.opportunity.category}</span>
                  </td>
                  <td class="py-1.5 pe-2 font-mono">
                    {#if row.valueEstimate?.baseScenarioValue !== undefined && row.valueEstimate?.baseScenarioValue !== null}
                      <span
                        class={row.valueEstimate.baseScenarioValue < 0
                          ? 'text-rose-300'
                          : 'text-slate-100'}
                      >
                        {row.valueEstimate.currency === 'USD'
                          ? `${row.valueEstimate.baseScenarioValue < 0 ? '-' : '+'}$${Math.abs(row.valueEstimate.baseScenarioValue).toLocaleString()}`
                          : `${row.valueEstimate.baseScenarioValue.toLocaleString()} ${row.valueEstimate.unit}`}
                      </span>
                    {:else}
                      <span class="text-slate-500">Unestimated</span>
                    {/if}
                  </td>
                  <td class="py-1.5 pe-2 font-mono text-slate-200">
                    {row.feasibility?.estimatedEffortHours !== null &&
                    row.feasibility?.estimatedEffortHours !== undefined
                      ? `${row.feasibility.estimatedEffortHours}h`
                      : '—'}
                  </td>
                  <td class="py-1.5 pe-2">
                    <span
                      class="an-badge {row.opportunity.evidenceStatus === 'supported'
                        ? 'pos'
                        : row.opportunity.evidenceStatus === 'mixed' ||
                            row.opportunity.evidenceStatus === 'preliminary'
                          ? 'comp'
                          : 'sim'}"
                    >
                      {row.opportunity.evidenceStatus}
                    </span>
                  </td>
                  <td class="py-1.5 pe-2">
                    {#if !row.eligibilityByAction.prioritize.eligible}
                      <span class="an-badge crit">
                        <Lock size={9} />
                        <span>Blocked</span>
                      </span>
                    {:else if !row.eligibilityByAction['approve-for-development'].eligible}
                      <span class="an-badge comp">Validate Only</span>
                    {:else}
                      <span class="an-badge pos">Dev-Eligible</span>
                    {/if}
                  </td>
                  <td class="py-1.5 pe-2 font-mono">
                    {#if row.priority.status === 'rankable'}
                      <strong class="text-teal-300">{row.priority.score}/100</strong>
                    {:else}
                      <span class="an-badge crit">{row.priority.status}</span>
                    {/if}
                  </td>
                  <td class="py-1.5 pe-2">
                    <span class="an-badge sim">{row.opportunity.status}</span>
                    {#if row.opportunity.freshness !== 'current'}
                      <span class="ms-0.5 text-[8px] text-amber-300">
                        ({row.opportunity.freshness})
                      </span>
                    {/if}
                  </td>
                  <td class="py-1.5 font-mono text-[9px] text-sky-300">
                    {row.opportunity.nextOwnerModule}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>

        <!-- Shortlist Capacity, Benefit Overlap & Duplicate Candidate Guards -->
        <div
          class="grid grid-cols-1 gap-2 border-t border-slate-800/80 pt-2 text-[9.5px] md:grid-cols-2"
        >
          <div
            class="rounded border p-2 {store.portfolioCapacityEval.exceedsRunwayCapacity
              ? 'border-amber-500/45 bg-amber-950/25 text-amber-100'
              : 'border-slate-800 bg-slate-950/60 text-slate-300'}"
            data-capacity-exceeded={store.portfolioCapacityEval.exceedsRunwayCapacity}
          >
            <strong class="text-slate-100">
              Investment Shortlist vs. Runway Capacity Snapshot:
            </strong>
            <span class="ms-1 font-mono text-teal-300">
              {store.portfolioCapacityEval.totalShortlistedHours}h shortlisted /
              {store.portfolioCapacityEval.availableRunwayHours ?? '—'}h available
            </span>
            {#if store.portfolioCapacityEval.exceedsRunwayCapacity}
              <p class="mt-0.5 text-amber-200">
                Opportunity Cost Alert: Shortlist exceeds Runway snapshot by +{store
                  .portfolioCapacityEval.displacedHours}h (local portfolio comparison only — Runway
                retains scheduling authority).
              </p>
            {/if}
          </div>

          <div class="rounded border border-slate-800 bg-slate-950/60 p-2 text-slate-300">
            {#if store.portfolioOverlapEval.hasOverlapOrIncompatibility}
              <strong class="inline-flex items-center gap-1 text-amber-300">
                <AlertTriangle size={11} />
                <span>Benefit Overlap &amp; Non-Additivity Guard:</span>
              </strong>
              <p class="mt-0.5 text-[9px] text-amber-100">
                {store.portfolioOverlapEval.warnings[0]}
              </p>
            {:else}
              <strong class="text-teal-300">Shortlist Overlap Check:</strong>
              <span>No shared-publication or currency conflicts in current shortlist.</span>
            {/if}
          </div>
        </div>

        {#if store.duplicateV16Findings.length > 0}
          {#each store.duplicateV16Findings as dup (dup.id)}
            <div
              class="flex flex-wrap items-center justify-between gap-2 rounded border border-sky-500/35 bg-sky-950/20 px-2.5 py-1.5 text-[9.5px]"
              data-duplicate-guard={dup.id}
            >
              <span class="text-sky-100">{dup.summary}</span>
              <div class="flex gap-1">
                <button
                  type="button"
                  class="an-btn"
                  onclick={() =>
                    store.resolveDuplicateCandidateFlag(dup.candidateIds[1], 'preserved-distinct')}
                >
                  Preserve Distinct
                </button>
                <button
                  type="button"
                  class="an-btn primary"
                  onclick={() => store.resolveDuplicateCandidateFlag(dup.candidateIds[1], 'linked')}
                >
                  Link Candidates
                </button>
              </div>
            </div>
          {/each}
        {/if}
      </section>
    {/if}
  </div>

  <!-- Branching Opportunity Lifecycle Strip (Section 29 — Never Linear Through Rejected/Deferred!) -->
  <section
    class="an-card flex flex-wrap items-center justify-between gap-2 py-2 text-[9.5px]"
    aria-label="Branching Opportunity Lifecycle Summary"
  >
    <div class="flex flex-wrap items-center gap-1.5">
      <span class="inline-flex items-center gap-1 font-bold text-slate-200">
        <GitBranch size={12} class="text-teal-400" />
        <span>Main Progression:</span>
      </span>
      <span class="an-badge sim">Detected ({lifecycleCounts.detected})</span>
      <span>→</span>
      <span class="an-badge comp">Investigating ({lifecycleCounts.investigating})</span>
      <span>→</span>
      <span class="an-badge pos">Eligible ({lifecycleCounts.eligible})</span>
      <span>→</span>
      <span class="an-badge pos">Prioritized ({lifecycleCounts.prioritized})</span>
      <span>→</span>
      <span class="an-badge ai">
        Approved: Validate ({lifecycleCounts['approved-for-validation']}) | Develop ({lifecycleCounts[
          'approved-for-development'
        ]})
      </span>
    </div>

    <div class="flex flex-wrap items-center gap-1.5 border-s border-slate-800 ps-2">
      <span class="font-semibold text-slate-400">Branching Exits:</span>
      <span class="an-badge sim">Deferred ({lifecycleCounts.deferred})</span>
      <span class="an-badge crit">Rejected ({lifecycleCounts.rejected})</span>
      <span class="an-badge sim">Expired ({lifecycleCounts.expired})</span>
    </div>
  </section>
</div>
