<script lang="ts">
  import {
    AlertTriangle,
    CheckCircle2,
    ExternalLink,
    Lock,
    Network,
    ShieldCheck,
    ShieldOff,
    Table2,
  } from 'lucide-svelte';
  import type { ContentFormat, KnowledgeRelation } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  let reviewerName = $state('Dr. Musab');
  let reviewRationale = $state(
    'Reviewed 9 Promotion Gates, empirical evidence origins, and explicit applicability exclusions.',
  );

  const testPlatforms = ['YouTube', 'TikTok', 'Instagram', 'Substack', 'Medium'];
  const testFormats: ContentFormat[] = [
    'long-form',
    'short-video',
    'newsletter',
    'article',
    'carousel',
  ];

  const relationFilters: ('all' | KnowledgeRelation['kind'])[] = [
    'all',
    'supports',
    'contradicts',
    'excludes',
    'included-in',
    'consumed-by',
    'supersedes',
  ];

  let candRow = $derived(store.selectedV19CandidateRow);
  let selectedRow = $derived(store.selectedV19Row);
  let legacyDrift = $derived(store.selectedLearningDrift);
</script>

{#if store.learningWorkbenchMode === 'registry'}
  <div class="space-y-3" data-learning-stage="registry">
    <!-- ====================================================================== -->
    <!-- P0: KNOWLEDGE PROMOTION GATE FOR SELECTED INBOX CANDIDATE (Section 11) -->
    <!-- ====================================================================== -->
    {#if candRow}
      {@const c = candRow.candidate}
      {@const ge = candRow.gateEval}
      <section
        class="an-card space-y-2.5 text-[9.5px]"
        aria-label="Knowledge Promotion Gate"
        data-promotion-gate-card={c.id}
      >
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div class="flex flex-wrap items-center gap-1.5">
              <ShieldCheck size={14} class="text-teal-400" />
              <h3 class="text-xs font-bold text-slate-100">
                Knowledge Promotion Gate — {c.id} ({c.sourceModule})
              </h3>
              <span
                class="an-badge {ge.activePromotionEligible
                  ? 'pos'
                  : ge.provisionalPromotionEligible
                    ? 'sim'
                    : 'crit'}"
              >
                {ge.activePromotionEligible
                  ? 'Eligible for Active'
                  : ge.provisionalPromotionEligible
                    ? 'Provisional Only'
                    : 'Active Promotion Blocked'}
              </span>
              <span class="an-badge comp">Origin: {c.extractionOrigin}</span>
            </div>
            <p class="mt-0.5 text-slate-300">
              <strong>Proposed Atomic Lesson:</strong>
              {c.proposedStatement}
            </p>
          </div>

          {#if !c.proposedApplicabilityRef}
            <button
              type="button"
              class="an-btn text-[9px]"
              data-attach-envelope-btn="true"
              onclick={() => store.attachDefaultApplicabilityToCandidate(c.id)}
            >
              Bind Workspace Applicability Envelope
            </button>
          {/if}
        </div>

        <!-- 9 Promotion Gates Grid -->
        <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {#each ge.gates as gate (gate.id)}
            <div class="rounded border border-slate-800 bg-slate-950/70 px-2 py-1.5">
              <div class="flex items-center justify-between gap-1">
                <strong class="uppercase text-slate-200">{gate.kind}</strong>
                <span
                  class="an-badge {gate.outcome === 'passed'
                    ? 'pos'
                    : gate.outcome === 'warning'
                      ? 'sim'
                      : 'crit'}"
                >
                  {gate.outcome}
                </span>
              </div>
              <p class="mt-0.5 text-[8.5px] text-slate-400">{gate.explanation}</p>
            </div>
          {/each}
        </div>

        {#if candRow.duplicates.length > 0}
          <div
            class="rounded border border-amber-500/40 bg-amber-950/25 p-2 text-[9px] text-amber-100"
          >
            <strong>Deduplication Review Suggestion:</strong>
            Matches {candRow.duplicates
              .map((d) => `${d.learningId} (${d.matchReason})`)
              .join(', ')}. Lexical/origin overlap requires human semantic verification before
            promotion.
          </div>
        {/if}

        <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <label class="flex flex-col gap-0.5">
            <span class="text-[8.5px] uppercase text-slate-400">Human Reviewer</span>
            <input
              type="text"
              aria-label="Promotion reviewer name"
              class="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
              value={reviewerName}
              oninput={(e) => (reviewerName = e.currentTarget.value)}
            />
          </label>
          <label class="flex flex-col gap-0.5 sm:col-span-2">
            <span class="text-[8.5px] uppercase text-slate-400">Review Rationale</span>
            <input
              type="text"
              aria-label="Promotion review rationale"
              class="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
              value={reviewRationale}
              oninput={(e) => (reviewRationale = e.currentTarget.value)}
            />
          </label>
        </div>

        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="an-btn primary"
            data-promote-active-btn="true"
            disabled={!ge.activePromotionEligible || c.status === 'promoted'}
            title={ge.blockingReasons[0] ?? 'Promote candidate to Active Knowledge'}
            onclick={() =>
              store.reviewAndDecideCandidate({
                candidateId: c.id,
                decision: 'approve-active',
                reviewerId: reviewerName,
                rationale: reviewRationale,
              })}
          >
            {#if !ge.activePromotionEligible}<Lock size={10} />{/if}
            <span>Promote to Active</span>
          </button>

          <button
            type="button"
            class="an-btn"
            data-promote-provisional-btn="true"
            disabled={!ge.provisionalPromotionEligible || c.status === 'promoted'}
            onclick={() =>
              store.reviewAndDecideCandidate({
                candidateId: c.id,
                decision: 'approve-provisional',
                reviewerId: reviewerName,
                rationale: reviewRationale,
              })}
          >
            Promote to Provisional (Exploratory)
          </button>

          <button
            type="button"
            class="an-btn"
            onclick={() =>
              store.reviewAndDecideCandidate({
                candidateId: c.id,
                decision: 'request-validation',
                reviewerId: reviewerName,
                rationale: reviewRationale,
              })}
          >
            Request Experiment Validation
          </button>

          <button
            type="button"
            class="an-btn"
            onclick={() =>
              store.reviewAndDecideCandidate({
                candidateId: c.id,
                decision: 'reject',
                reviewerId: reviewerName,
                rationale: reviewRationale,
              })}
          >
            Reject Candidate
          </button>
        </div>
      </section>
    {/if}

    <!-- ====================================================================== -->
    <!-- P0: CANONICAL CREATIVE KNOWLEDGE REGISTRY (Section 12)                 -->
    <!-- ====================================================================== -->
    <section
      class="an-card space-y-2.5 text-[9.5px]"
      aria-label="Creative Knowledge Registry"
      data-knowledge-registry="true"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-xs font-bold text-slate-100">
            Creative Knowledge Registry ({store.filteredV19KnowledgeRows.length} Shown ·
            {store.authorizedV19Knowledge.length} Authorized)
          </h3>
          <p class="text-[9px] text-slate-400">
            Atomic, revision-pinned advisory lessons. Restricted records outside authorized
            workspace scope are excluded from queries and counts.
          </p>
        </div>
      </div>

      {#if store.filteredV19KnowledgeRows.length === 0}
        <div
          class="rounded border border-slate-800 bg-slate-950/70 p-5 text-center text-[10.5px] text-slate-300"
          data-empty-learning-registry="true"
        >
          No suitable reviewed knowledge is available for this context.
        </div>
      {:else}
        <div class="space-y-1.5">
          {#each store.filteredV19KnowledgeRows as row (row.identity.id)}
            {@const isSelected = store.selectedV19Row?.identity.id === row.identity.id}
            <button
              type="button"
              data-learning-row={row.identity.id}
              class="an-card-elevated w-full space-y-1.5 text-start {isSelected
                ? 'ring-1 ring-teal-400'
                : ''}"
              onclick={() => store.selectLearningV19Record(row.identity.id)}
            >
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="font-mono font-bold text-teal-300">{row.identity.id}</span>
                  <span class="font-mono text-[8.5px] text-slate-400">
                    v{row.revision.revisionNumber} ({row.revision.id})
                  </span>
                  <span class="an-badge comp">{row.revision.category}</span>
                  <span class="an-badge info">{row.revision.knowledgeType}</span>
                  <span
                    class="an-badge {row.identity.lifecycle === 'active'
                      ? 'pos'
                      : row.identity.lifecycle === 'provisional'
                        ? 'sim'
                        : 'crit'}"
                  >
                    {row.identity.lifecycle}
                  </span>
                  <span class="an-badge">{row.revision.scope.level}</span>
                  {#if row.viaGrantId}
                    <span class="an-badge sim">Grant: {row.viaGrantId}</span>
                  {/if}
                </div>

                <div class="flex flex-wrap items-center gap-1.5 text-[8.5px]">
                  <span
                    class="an-badge {row.retrEligibility.eligible ? 'pos' : 'crit'}"
                    title={row.retrEligibility.reason}
                  >
                    Retrieval: {row.retrEligibility.state}
                  </span>
                  <span class="text-slate-400">
                    Evidence: {row.origins.independentSupportingOriginIds.length} indep. origin(s) /
                    {row.authorizedEvidence.filter((e) => e.relation === 'contradicts').length} opposing
                  </span>
                </div>
              </div>

              <strong class="block text-[10.5px] text-slate-100">{row.revision.title}</strong>
              <p class="text-slate-300">{row.revision.statement}</p>

              <div
                class="flex flex-wrap items-center justify-between gap-2 text-[8.5px] text-slate-400"
              >
                <span>
                  <strong>Effect:</strong>
                  <span class="text-teal-300">{row.effectDisplay.label}</span>
                </span>
                <span>
                  <strong>Assessment:</strong>
                  {row.revision.evidenceAssessment} ·
                  <strong>Freshness:</strong>
                  {row.freshness} ·
                  <strong>Authority:</strong>
                  {row.revision.authority}
                </span>
              </div>
            </button>
          {/each}
        </div>
      {/if}
    </section>

    <!-- ====================================================================== -->
    <!-- SELECTED RECORD ACTIVE APPLICABILITY & DRIFT BANNER (V14 + V19 COMPAT) -->
    <!-- ====================================================================== -->
    {#if selectedRow}
      <section
        class="an-card space-y-2 text-[9.5px]"
        aria-label="Selected Lesson Applicability and Drift"
        data-selected-learning-banner={selectedRow.identity.id}
      >
        {#if selectedRow.identity.lifecycle === 'retracted' && selectedRow.identity.retractionInfo}
          <div class="rounded border border-rose-500/60 bg-rose-950/35 p-2 text-rose-200">
            <ShieldOff size={12} class="me-1 inline" />
            <strong>Retracted Record (Ordinary Retrieval Disabled):</strong>
            {selectedRow.identity.retractionInfo.reason}
          </div>
        {/if}

        {#if selectedRow.identity.lifecycle === 'quarantined' && selectedRow.identity.quarantineInfo}
          <div
            class="rounded border border-amber-500/60 bg-amber-950/35 p-2 text-amber-100"
            data-quarantined-banner="true"
          >
            <AlertTriangle size={12} class="me-1 inline text-amber-400" />
            <strong>Quarantined Knowledge ({selectedRow.identity.quarantineInfo.trigger}):</strong>
            {selectedRow.identity.quarantineInfo.reason}
          </div>
        {/if}

        {#if selectedRow.driftTriggers.length > 0 || legacyDrift?.driftDetected}
          <div
            class="rounded border border-amber-500/50 bg-amber-950/30 p-2 text-amber-200"
            data-drift-detected="true"
          >
            <AlertTriangle size={12} class="me-1 inline" />
            <strong>Learning Drift &amp; Revalidation Trigger Alert:</strong>
            <ul class="mt-1 space-y-0.5">
              {#each selectedRow.driftTriggers as trig (trig.explanation)}
                <li>• [{trig.trigger}] {trig.explanation}</li>
              {/each}
              {#if selectedRow.driftTriggers.length === 0 && legacyDrift}
                {#each legacyDrift.reasons as dr (dr)}
                  <li>• {dr}</li>
                {/each}
              {/if}
            </ul>
          </div>
        {/if}

        <!-- Quick Interactive Applicability Scope Checker (Preserves analyze-browser-smoke.mjs compatibility!) -->
        <div class="an-card-elevated space-y-2" data-applicability-tester="true">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-sky-300">
              Deterministic Applicability Check — {selectedRow.identity.id}@{selectedRow.revision
                .id}
            </strong>
            {#if selectedRow.applicabilityInSim.outcome === 'applicable'}
              <span class="an-badge pos">
                <CheckCircle2 size={10} class="me-0.5 inline" />
                Applicable
              </span>
            {:else if selectedRow.applicabilityInSim.outcome === 'conditionally-applicable'}
              <span class="an-badge sim">Conditionally Applicable</span>
            {:else}
              <span class="an-badge crit" data-scope-rejected="true">
                {selectedRow.applicabilityInSim.outcome} (Reuse Blocked / Review Required)
              </span>
            {/if}
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <label class="flex items-center gap-1">
              <span class="text-slate-400">Target Platform:</span>
              <select
                class="an-select"
                aria-label="Test learning applicability platform"
                value={store.learningApplicabilityTestPlatform}
                onchange={(e) => (store.learningApplicabilityTestPlatform = e.currentTarget.value)}
              >
                {#each testPlatforms as pl (pl)}
                  <option value={pl}>{pl}</option>
                {/each}
              </select>
            </label>

            <label class="flex items-center gap-1">
              <span class="text-slate-400">Target Format:</span>
              <select
                class="an-select"
                aria-label="Test learning applicability format"
                value={store.learningApplicabilityTestFormat}
                onchange={(e) =>
                  (store.learningApplicabilityTestFormat = e.currentTarget.value as ContentFormat)}
              >
                {#each testFormats as tf (tf)}
                  <option value={tf}>{tf}</option>
                {/each}
              </select>
            </label>

            <label class="flex items-center gap-1">
              <span class="text-slate-400">Domain:</span>
              <select
                class="an-select"
                aria-label="Test learning applicability domain"
                value={store.learningSimDomain}
                onchange={(e) => (store.learningSimDomain = e.currentTarget.value)}
              >
                <option value="science-documentary">science-documentary</option>
                <option value="technical-education">technical-education</option>
                <option value="practical-tutorial">practical-tutorial</option>
                <option value="">(Unknown Domain)</option>
              </select>
            </label>

            <label class="flex items-center gap-1">
              <span class="text-slate-400">Audience Level:</span>
              <select
                class="an-select"
                aria-label="Test learning audience level"
                value={store.learningSimAudienceLevel}
                onchange={(e) => (store.learningSimAudienceLevel = e.currentTarget.value)}
              >
                <option value="general-science">general-science</option>
                <option value="beginner">beginner</option>
                <option value="intermediate">intermediate</option>
                <option value="expert-graduate">expert-graduate</option>
                <option value="">(Unknown Audience)</option>
              </select>
            </label>
          </div>

          <p class="text-[9px] text-slate-300">{selectedRow.applicabilityInSim.explanation}</p>
        </div>
      </section>
    {/if}
  </div>
{:else if store.learningWorkbenchMode === 'graph'}
  <!-- ======================================================================== -->
  <!-- MODE 2: READ-ONLY CREATIVE KNOWLEDGE GRAPH + ACCESSIBLE TABLE (Sec 21)   -->
  <!-- ======================================================================== -->
  <section
    class="an-card space-y-2.5 text-[9.5px]"
    aria-label="Creative Knowledge Graph"
    data-learning-stage="graph"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
          <Network size={14} class="text-teal-400" />
          <span>
            Focused Creative Knowledge Graph — {selectedRow?.identity.id ?? 'None'}
            ({store.authorizedV19GraphRelations.length} Authorized Edges)
          </span>
        </h3>
        <p class="text-[9px] text-slate-400">
          Read-only semantic lineage (never an executable workflow). Unauthorized cross-workspace
          nodes and edges are excluded prior to traversal.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <select
          class="an-select"
          aria-label="Filter knowledge graph relationship type"
          value={store.selectedGraphRelationFilter}
          onchange={(e) =>
            (store.selectedGraphRelationFilter = e.currentTarget.value as
              'all' | KnowledgeRelation['kind'])}
        >
          {#each relationFilters as rf (rf)}
            <option value={rf}>{rf}</option>
          {/each}
        </select>

        <button
          type="button"
          class="an-btn text-[9px]"
          onclick={() => (store.showKnowledgeGraphTable = !store.showKnowledgeGraphTable)}
        >
          <Table2 size={11} />
          <span>{store.showKnowledgeGraphTable ? 'SVG Graph View' : 'Accessible Table'}</span>
        </button>
      </div>
    </div>

    {#if !selectedRow || store.authorizedV19GraphRelations.length === 0}
      <div class="rounded border border-slate-800 bg-slate-950/70 p-5 text-center text-slate-400">
        No authorized semantic relationships match the current lesson and filter.
      </div>
    {:else if store.showKnowledgeGraphTable}
      <div class="overflow-x-auto">
        <table class="w-full text-start text-[9.5px]" aria-label="Knowledge relationships table">
          <thead class="border-b border-slate-700 text-slate-400">
            <tr>
              <th class="py-1.5 pe-2">From Node</th>
              <th class="py-1.5 pe-2">Relation</th>
              <th class="py-1.5 pe-2">To Node</th>
              <th class="py-1.5">Rationale &amp; Owning Module</th>
            </tr>
          </thead>
          <tbody>
            {#each store.authorizedV19GraphRelations as rel (rel.id)}
              <tr class="border-b border-slate-800/70">
                <td class="py-1.5 pe-2 font-mono text-slate-200">
                  [{rel.from.kind}] {rel.from.label}
                </td>
                <td class="py-1.5 pe-2">
                  <span
                    class="an-badge {rel.kind === 'contradicts' || rel.kind === 'excludes'
                      ? 'crit'
                      : 'pos'}"
                  >
                    {rel.kind}
                  </span>
                </td>
                <td class="py-1.5 pe-2 font-mono text-slate-200">
                  [{rel.to.kind}] {rel.to.label}
                </td>
                <td class="py-1.5 text-slate-300">
                  {rel.rationale}
                  {#if rel.from.owningModuleHref}
                    <a
                      href={rel.from.owningModuleHref}
                      class="ms-1 inline-flex items-center gap-0.5 text-sky-300 hover:underline"
                    >
                      <span>Open</span>
                      <ExternalLink size={9} />
                    </a>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <svg
        viewBox="0 0 680 260"
        class="w-full rounded border border-slate-800 bg-slate-950/85"
        role="img"
        aria-label="Focused semantic knowledge relationship diagram"
      >
        <!-- Central Focus Node -->
        <rect
          x="250"
          y="102"
          width="180"
          height="54"
          rx="8"
          fill="#122634"
          stroke="#2dd4bf"
          stroke-width="1.8"
        />
        <text x="340" y="124" text-anchor="middle" fill="#2dd4bf" font-size="10" font-weight="bold">
          {selectedRow.identity.id} ({selectedRow.revision.id})
        </text>
        <text x="340" y="142" text-anchor="middle" fill="#e2e8f0" font-size="8.5">
          {selectedRow.identity.lifecycle} · {selectedRow.revision.category}
        </text>

        {#each store.authorizedV19GraphRelations.slice(0, 6) as rel, idx (rel.id)}
          {@const isLeft = idx % 2 === 0}
          {@const rowIdx = Math.floor(idx / 2)}
          {@const nx = isLeft ? 20 : 480}
          {@const ny = 24 + rowIdx * 78}
          {@const otherNode = rel.from.ref.entityId === selectedRow.identity.id ? rel.to : rel.from}
          {@const strokeColor =
            rel.kind === 'contradicts' || rel.kind === 'excludes'
              ? '#f87171'
              : rel.kind === 'supersedes'
                ? '#fbbf24'
                : '#38bdf8'}

          <line
            x1={isLeft ? 200 : 480}
            y1={ny + 24}
            x2={isLeft ? 250 : 430}
            y2="129"
            stroke={strokeColor}
            stroke-width="1.4"
            stroke-dasharray={rel.kind === 'contradicts' ? '4 3' : undefined}
          />
          <rect
            x={nx}
            y={ny}
            width="180"
            height="48"
            rx="6"
            fill="#121d28"
            stroke={strokeColor}
            stroke-width="1.1"
          />
          <text x={nx + 90} y={ny + 18} text-anchor="middle" fill={strokeColor} font-size="8.5">
            [{rel.kind}] · {otherNode.kind}
          </text>
          <text x={nx + 90} y={ny + 35} text-anchor="middle" fill="#e2e8f0" font-size="8.5">
            {otherNode.label.slice(0, 28)}
          </text>
        {/each}
      </svg>

      <div class="flex flex-wrap gap-1.5 pt-1">
        {#each store.authorizedV19GraphRelations as rel (rel.id)}
          {@const targetLearningId =
            rel.from.kind === 'learning' && rel.from.ref.entityId !== selectedRow.identity.id
              ? rel.from.ref.entityId
              : rel.to.kind === 'learning' && rel.to.ref.entityId !== selectedRow.identity.id
                ? rel.to.ref.entityId
                : null}
          {#if targetLearningId}
            <button
              type="button"
              class="an-btn text-[8.5px]"
              onclick={() => store.selectLearningV19Record(targetLearningId)}
            >
              Focus Neighbor {targetLearningId} ({rel.kind})
            </button>
          {/if}
        {/each}
      </div>
    {/if}
  </section>
{/if}
