<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { CapabilityMatrixCellState } from '$lib/ai-system/domain';
  import { ALL_CAPABILITY_MATRIX_DIMENSIONS } from '$lib/ai-system/engines';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  let selectedRelationshipFilter = $state<string>('all');

  let filteredRelationships = $derived(
    selectedRelationshipFilter === 'all'
      ? store.selectedAgentRelationships
      : store.selectedAgentRelationships.filter(
          (r) => r.relationship === selectedRelationshipFilter,
        ),
  );

  let selectedMatrixCell = $derived(
    store.selectedMatrixCellKey
      ? (store.agentCapabilityMatrix.find(
          (c) => `${c.agentId}:${c.dimension}` === store.selectedMatrixCellKey,
        ) ?? null)
      : null,
  );

  function cellBadge(state: CapabilityMatrixCellState): { cls: string; short: string } {
    switch (state) {
      case 'primary':
        return { cls: 'ais-badge-verified', short: 'Primary' };
      case 'supporting':
        return { cls: 'ais-badge-cap', short: 'Support' };
      case 'not-assigned':
        return { cls: 'ais-badge-muted', short: '—' };
      case 'required-unavailable':
        return { cls: 'ais-badge-blocked', short: 'Req Missing' };
      case 'bound-blocked':
        return { cls: 'ais-badge-blocked', short: 'Blocked' };
      case 'compatibility-unverified':
        return { cls: 'ais-badge-approval', short: 'Unverified' };
    }
  }
</script>

<div class="space-y-3">
  <!-- 1. Read-Only Agent Relationship Explorer: Progressive SVG Graph + Accessible Table (Section 26) -->
  <section class="ais-panel space-y-2.5" aria-label="Read-Only Agent Relationship Explorer">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="network" size={16} />
          <span>
            Agent Relationship Explorer · {store.selectedAgent.id} ({store.selectedAgentRevision
              .version}) — Read-Only Intelligence (Not a Workflow Graph Editor)
          </span>
        </div>
        <p class="ais-panel-subtitle">
          Distinguishes declared canonical bindings from inferred overlap/conflict candidates;
          redacts unauthorized foreign-workspace consumer metadata.
        </p>
      </div>

      <label class="text-xs text-slate-300">
        Edge Type:
        <select
          aria-label="Filter agent relationships by type"
          class="ais-select ml-1"
          value={selectedRelationshipFilter}
          onchange={(e) =>
            (selectedRelationshipFilter = (e.currentTarget as HTMLSelectElement).value)}
        >
          <option value="all">All ({store.selectedAgentRelationships.length})</option>
          <option value="uses-skill">uses-skill</option>
          <option value="uses-tool">uses-tool</option>
          <option value="depends-on-policy">depends-on-policy</option>
          <option value="consumed-by">consumed-by</option>
          <option value="delegates-to">delegates-to</option>
          <option value="reviewed-by">reviewed-by</option>
          <option value="implements-role">implements-role</option>
          <option value="alternative-to">alternative-to</option>
          <option value="conflicts-with">conflicts-with</option>
          <option value="supersedes">supersedes</option>
        </select>
      </label>
    </div>

    <!-- Progressive Read-Only SVG Hub Visualization -->
    <div class="ais-panel-elevated overflow-x-auto">
      <svg
        viewBox="0 0 760 210"
        class="h-44 w-full min-w-[560px]"
        role="img"
        aria-label="Read-only relationship radial summary for {store.selectedAgent.id}"
      >
        <rect
          x="295"
          y="76"
          width="170"
          height="56"
          rx="10"
          fill="#1a2936"
          stroke="#a78bfa"
          stroke-width="2"
        />
        <text x="380" y="100" text-anchor="middle" fill="#e2e8f0" font-size="12" font-weight="700">
          {store.selectedAgent.id} · {store.selectedAgentRevision.version}
        </text>
        <text x="380" y="118" text-anchor="middle" fill="#a78bfa" font-size="10">
          {store.selectedAgent.name}
        </text>

        {#each filteredRelationships.slice(0, 8) as edge, idx (edge.id)}
          {@const isLeft = idx < 4}
          {@const rowIdx = idx % 4}
          {@const targetX = isLeft ? 12 : 538}
          {@const targetY = 14 + rowIdx * 47}
          {@const lineStartX = isLeft ? 295 : 465}
          {@const lineEndX = isLeft ? 222 : 538}
          <line
            x1={lineStartX}
            y1="104"
            x2={lineEndX}
            y2={targetY + 18}
            stroke={edge.derivation === 'inferred' ? '#fbbf24' : '#2dd4bf'}
            stroke-dasharray={edge.derivation === 'inferred' ? '4 3' : undefined}
            stroke-width="1.4"
          />
          <rect
            x={targetX}
            y={targetY}
            width="210"
            height="36"
            rx="7"
            fill="#0f1822"
            stroke={edge.derivation === 'inferred' ? '#fbbf24' : '#2b3c4b'}
          />
          <text x={targetX + 8} y={targetY + 14} fill="#38bdf8" font-size="9.5" font-weight="600">
            {edge.relationship} ({edge.derivation})
          </text>
          <text x={targetX + 8} y={targetY + 28} fill="#cbd5e1" font-size="9.5">
            {edge.toLabel.slice(0, 31)}
          </text>
        {/each}
      </svg>
    </div>

    <!-- Equivalent Accessible Relationship Table -->
    <div class="ais-table-wrap">
      <table class="ais-table" aria-label="Accessible agent relationship table">
        <thead>
          <tr>
            <th>Relationship</th>
            <th>Target Entity</th>
            <th>Derivation</th>
            <th>Evidence Ref</th>
            <th>Explanation</th>
          </tr>
        </thead>
        <tbody>
          {#each filteredRelationships as edge (edge.id)}
            <tr>
              <td><span class="ais-badge ais-badge-ops">{edge.relationship}</span></td>
              <td class="font-mono text-xs text-slate-200">{edge.toLabel}</td>
              <td>
                <span
                  class="ais-badge {edge.derivation === 'declared'
                    ? 'ais-badge-verified'
                    : 'ais-badge-approval'}"
                >
                  {edge.derivation}
                </span>
              </td>
              <td class="font-mono text-[11px] text-slate-400">{edge.evidenceRef}</td>
              <td class="text-xs text-slate-300">{edge.summary}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- 2. Explainable Multi-Dimensional Agent Overlap Detector (Section 27 — Exact 4/7 = 57.14% Jaccard!) -->
  <section class="ais-panel space-y-2.5" aria-label="Explainable Agent Overlap Detector">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="scan" size={16} />
          <span>
            Explainable Agent Overlap Detector · Jaccard J(A,B) = |A ∩ B| / |A ∪ B| (Never Opaque
            "0.72" Scores)
          </span>
        </div>
        <p class="ais-panel-subtitle">
          Missing behavioral evidence remains not-comparable (never imputed as 0). Similarity never
          triggers automatic agent merging.
        </p>
      </div>

      <label class="text-xs text-slate-300">
        Compare {store.selectedAgent.id} against:
        <select
          aria-label="Select partner agent for overlap analysis"
          class="ais-select ml-1"
          value={store.overlapPartnerAgent.id}
          onchange={(e) =>
            (store.overlapPartnerAgentId = (e.currentTarget as HTMLSelectElement).value)}
        >
          {#each store.agents.filter((a) => a.id !== store.selectedAgent.id) as partner (partner.id)}
            <option value={partner.id}>{partner.id} · {partner.name}</option>
          {/each}
        </select>
      </label>
    </div>

    <div class="flex flex-wrap gap-1.5">
      {#each store.selectedOverlapAssessment.classifications as cls (cls)}
        <span
          class="ais-badge {cls === 'distinct-authority-requirements'
            ? 'ais-badge-approval'
            : cls === 'potential-duplicate'
              ? 'ais-badge-blocked'
              : 'ais-badge-agent'}"
        >
          {cls}
        </span>
      {/each}
    </div>

    <div class="ais-table-wrap">
      <table class="ais-table">
        <thead>
          <tr>
            <th>Overlap Dimension</th>
            <th>Comparability</th>
            <th>Deterministic Ratio</th>
            <th>Shared References</th>
            <th>Methodology &amp; Caveat</th>
          </tr>
        </thead>
        <tbody>
          {#each store.selectedOverlapAssessment.dimensions as dim (dim.dimension)}
            <tr>
              <td class="font-semibold text-slate-200">{dim.dimension}</td>
              <td>
                <span
                  class="ais-badge {dim.comparability === 'comparable'
                    ? 'ais-badge-verified'
                    : dim.comparability === 'limited'
                      ? 'ais-badge-approval'
                      : 'ais-badge-muted'}"
                >
                  {dim.comparability}
                </span>
              </td>
              <td class="font-mono font-bold text-[#2dd4bf]">
                {#if dim.similarityRatio !== null}
                  {(dim.similarityRatio * 100).toFixed(2)}% ({dim.numerator} / {dim.denominator})
                {:else}
                  Not comparable
                {/if}
              </td>
              <td class="font-mono text-[11px] text-slate-300">
                {dim.sharedRefs.join(', ') || 'None'}
              </td>
              <td class="text-xs text-slate-400">
                <div>{dim.methodology}</div>
                <div class="text-[11px] text-slate-500">{dim.limitations[0]}</div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    <div class="ais-panel-elevated text-xs">
      <strong class="text-slate-200">Governed Recommendations (Human Review Only):</strong>
      <ul class="mt-1 list-disc space-y-0.5 pl-4 text-slate-300">
        {#each store.selectedOverlapAssessment.recommendations as rec (rec)}
          <li>{rec}</li>
        {/each}
      </ul>
    </div>
  </section>

  <!-- 3. Cross-Agent 11-Dimension Capability Matrix (Section 17) -->
  <section class="ais-panel space-y-2.5" aria-label="Cross-Agent Capability Matrix">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="grid" size={16} />
          <span>Cross-Agent Capability Assignment &amp; Eligibility Matrix (11 Dimensions)</span>
        </div>
        <p class="ais-panel-subtitle">
          Assignment state reflects canonical capability bindings and preflight eligibility — not
          measured competence. Click any assigned cell to inspect underlying bindings.
        </p>
      </div>
    </div>

    <div class="ais-table-wrap">
      <table class="ais-table">
        <thead>
          <tr>
            <th>Agent</th>
            {#each ALL_CAPABILITY_MATRIX_DIMENSIONS as dim (dim)}
              <th>{dim}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each store.agents as agent (agent.id)}
            <tr>
              <td class="font-mono text-xs font-semibold text-[#a78bfa]">
                {agent.id}
                <div class="font-sans text-[10px] font-normal text-slate-400">{agent.name}</div>
              </td>
              {#each ALL_CAPABILITY_MATRIX_DIMENSIONS as dim (dim)}
                {@const cell = store.agentCapabilityMatrix.find(
                  (c) => c.agentId === agent.id && c.dimension === dim,
                )}
                <td>
                  {#if cell}
                    {@const b = cellBadge(cell.state)}
                    <button
                      type="button"
                      class="ais-badge {b.cls} cursor-pointer"
                      title={cell.summary}
                      onclick={() => (store.selectedMatrixCellKey = `${agent.id}:${dim}`)}
                    >
                      {b.short}
                    </button>
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    {#if selectedMatrixCell}
      <div class="ais-panel-elevated flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <strong class="text-slate-200">
            Cell Inspector · {selectedMatrixCell.agentId} × {selectedMatrixCell.dimension}:
          </strong>
          <span class="ml-1 text-slate-300">{selectedMatrixCell.summary}</span>
          {#if selectedMatrixCell.capabilityRefs.length > 0}
            <span class="ml-2 font-mono text-[#2dd4bf]">
              [{selectedMatrixCell.capabilityRefs
                .map((r) => `${r.entityId}@${r.revisionId}`)
                .join(', ')}]
            </span>
          {/if}
        </div>
        <button type="button" class="ais-btn" onclick={() => (store.selectedMatrixCellKey = null)}>
          Clear Cell
        </button>
      </div>
    {/if}
  </section>

  <!-- 4. Capability Gap Detector & Boundary Collision Detector (Sections 28 & 29) -->
  <div class="grid gap-3 xl:grid-cols-2">
    <section class="ais-panel space-y-2 text-xs" aria-label="Agent Capability Gap Detector">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="compass" size={15} />
            <span>Capability Gap Detector (Before Creating New Agents)</span>
          </div>
          <p class="ais-panel-subtitle">{store.mediaAuthenticityGapReport.taskTitle}</p>
        </div>
        <span class="ais-badge ais-badge-approval">
          Step {store.mediaAuthenticityGapReport.orderedRecommendation.stepRank}/6:
          {store.mediaAuthenticityGapReport.orderedRecommendation.action}
        </span>
      </div>

      <div class="space-y-1.5">
        {#each store.mediaAuthenticityGapReport.items as item (item.requirementId)}
          <div class="ais-panel-elevated">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <strong class="text-slate-200">{item.requirementLabel}</strong>
              <span
                class="ais-badge {item.classification === 'covered-by-eligible-agent'
                  ? 'ais-badge-verified'
                  : item.classification === 'outside-ai-authority'
                    ? 'ais-badge-blocked'
                    : 'ais-badge-approval'}"
              >
                {item.classification}
              </span>
            </div>
            <p class="mt-0.5 text-[11px] text-slate-400">{item.explanation}</p>
          </div>
        {/each}
      </div>

      <p class="text-[11px] text-slate-300">
        <strong>Recommendation Rationale:</strong>
        {store.mediaAuthenticityGapReport.orderedRecommendation.rationale}
      </p>
    </section>

    <section class="ais-panel space-y-2 text-xs" aria-label="Agent Boundary Collision Detector">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="workflow" size={15} />
            <span>Agent Boundary &amp; Write-Target Collision Detector</span>
          </div>
          <p class="ais-panel-subtitle">
            Prevents concurrent direct overwrites on canonical domain artifacts (e.g. Script
            SC-03@r7).
          </p>
        </div>
      </div>

      <div class="space-y-2">
        {#each store.boundaryCollisions as col (col.id)}
          <div class="ais-panel-elevated space-y-1">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <strong class="text-amber-300">
                {col.leftAgentRevisionRef.entityId} ↔ {col.rightAgentRevisionRef.entityId} · Owner:
                {col.canonicalOwnerModule}
              </strong>
              <span class="ais-badge ais-badge-approval">{col.dimension}</span>
            </div>
            <p class="text-slate-300">{col.summary}</p>
            <p class="text-[11px] text-emerald-300">
              <strong>Governed Resolution:</strong>
              {col.resolutionRule}
            </p>
          </div>
        {/each}
      </div>
    </section>
  </div>
</div>
