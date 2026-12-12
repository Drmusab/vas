<script lang="ts">
  import {
    Bot,
    ChevronDown,
    ChevronUp,
    GitCompare,
    HeartPulse,
    Scale,
    Share2,
    ShieldOff,
    Sliders,
    Wrench,
  } from 'lucide-svelte';
  import {
    FUTURE_LEARNING_DATA_GATE,
    type ContradictionResolutionAction,
    type LearningDockTabId,
  } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  let ctrResolution = $state<ContradictionResolutionAction>('restrict');
  let ctrRationale = $state(
    'Separated mystery-anomaly episodes from field-dispatch episodes pending replication.',
  );

  const dockTabs: { id: LearningDockTabId; label: string }[] = [
    { id: 'contradictions', label: 'Contradiction Explorer' },
    { id: 'health', label: 'Knowledge Health & Debt' },
    { id: 'revision-diff', label: 'Revision Comparison' },
    { id: 'applicability-sim', label: 'Applicability Simulator' },
    { id: 'dependencies', label: 'Dependency Impact' },
    { id: 'transfer-sandbox', label: 'Transfer Sandbox & Grants' },
    { id: 'applications', label: 'Negative Knowledge' },
    { id: 'ai-advisor', label: 'AI Advisor & Skills Map' },
  ];

  let selectedRow = $derived(store.selectedV19Row);
  let revDiff = $derived(store.selectedV19RevisionComparison);
  let debt = $derived(store.workspaceV19MaintenanceDebt);
  let transferEval = $derived(store.transferSandboxEval);
</script>

<section
  class="an-card space-y-2.5 text-[9.5px]"
  aria-label="Learning V19 Contextual Governance Dock"
  data-learning-bottom-dock="true"
>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex flex-wrap items-center gap-1.5">
      <strong class="text-xs text-slate-100">
        Knowledge Governance Dock —
        {dockTabs.find((t) => t.id === store.activeLearningDockTab)?.label}
      </strong>
      <span class="an-badge sim">Progressive Disclosure · 8 Views</span>
    </div>

    <button
      type="button"
      class="an-btn text-[9px]"
      aria-expanded={store.learningDockOpen}
      onclick={() => (store.learningDockOpen = !store.learningDockOpen)}
    >
      {#if store.learningDockOpen}
        <ChevronUp size={11} />
        <span>Collapse Dock</span>
      {:else}
        <ChevronDown size={11} />
        <span>Expand Dock</span>
      {/if}
    </button>
  </div>

  <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Learning governance dock views">
    {#each dockTabs as tab (tab.id)}
      <button
        type="button"
        role="tab"
        data-learning-dock-tab={tab.id}
        aria-selected={store.activeLearningDockTab === tab.id}
        class="an-btn text-[9px] {store.activeLearningDockTab === tab.id ? 'primary' : ''}"
        onclick={() => {
          store.activeLearningDockTab = tab.id;
          store.learningDockOpen = true;
        }}
      >
        <span>{tab.label}</span>
      </button>
    {/each}
  </div>

  {#if store.learningDockOpen}
    <div class="border-t border-slate-800 pt-2.5">
      {#if store.activeLearningDockTab === 'contradictions'}
        <!-- 1. Contradiction Explorer (Section 19 & Fixtures C/D) -->
        <div class="space-y-2" data-contradiction-explorer="true">
          {#if store.workspaceV19Contradictions.length === 0}
            <p class="text-slate-400">No contradiction records in {store.activeWorkspace.name}.</p>
          {:else}
            {#each store.workspaceV19Contradictions as ctr (ctr.id)}
              <div class="an-card-elevated space-y-1.5" data-contradiction-card={ctr.id}>
                <div class="flex flex-wrap items-center justify-between gap-1.5">
                  <strong class="text-slate-100">
                    <Scale size={11} class="mr-1 inline text-amber-400" />
                    {ctr.id}: {ctr.title}
                  </strong>
                  <div class="flex flex-wrap items-center gap-1">
                    <span class="an-badge comp">{ctr.comparability}</span>
                    <span class="an-badge {ctr.materiality === 'material' ? 'crit' : 'sim'}">
                      {ctr.materiality}
                    </span>
                    <span class="an-badge {ctr.status === 'resolved' ? 'pos' : 'crit'}">
                      {ctr.status}
                    </span>
                  </div>
                </div>
                <p class="text-slate-300">{ctr.explanation}</p>
                {#if ctr.status !== 'resolved'}
                  <div class="flex flex-wrap items-center gap-1.5 pt-1">
                    <select
                      class="an-select"
                      aria-label={`Resolution action for ${ctr.id}`}
                      value={ctr.proposedResolution ?? ctrResolution}
                      onchange={(e) =>
                        (ctrResolution = e.currentTarget.value as ContradictionResolutionAction)}
                    >
                      <option value="coexist">coexist (distinct contexts only)</option>
                      <option value="restrict">restrict scope</option>
                      <option value="refine">refine statement</option>
                      <option value="request-replication">request-replication</option>
                      <option value="suspend">suspend</option>
                    </select>
                    <input
                      type="text"
                      aria-label={`Resolution rationale for ${ctr.id}`}
                      class="min-w-[180px] flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
                      value={ctrRationale}
                      oninput={(e) => (ctrRationale = e.currentTarget.value)}
                    />
                    <button
                      type="button"
                      class="an-btn primary text-[8.5px]"
                      onclick={() =>
                        store.resolveLearningContradiction({
                          contradictionId: ctr.id,
                          action: ctrResolution,
                          reviewerId: 'Dr. Musab',
                          rationale: ctrRationale,
                        })}
                    >
                      Record Resolution Receipt
                    </button>
                  </div>
                {/if}
              </div>
            {/each}
          {/if}
        </div>
      {:else if store.activeLearningDockTab === 'health'}
        <!-- 2. Multi-Dimensional Knowledge Health & Maintenance Debt (Section 18 — Zero Opaque % Score!) -->
        <div class="grid grid-cols-1 gap-2.5 lg:grid-cols-2" data-knowledge-health-panel="true">
          {#if selectedRow}
            {@const h = selectedRow.health}
            <div class="an-card-elevated space-y-1.5">
              <strong class="inline-flex items-center gap-1 text-teal-300">
                <HeartPulse size={12} />
                <span>
                  9 Independent Health Dimensions — {selectedRow.identity.id} (No Fake % Score)
                </span>
              </strong>
              <div class="grid grid-cols-2 gap-1.5 text-[8.5px]">
                <div><strong>Evidence Integrity:</strong> {h.evidenceIntegrity}</div>
                <div><strong>Evidence Strength:</strong> {h.evidenceStrength}</div>
                <div>
                  <strong>Independent Origins:</strong>
                  {h.independentOriginCount} ({h.totalReferenceCount}
                  refs)
                </div>
                <div><strong>Consistency:</strong> {h.evidenceConsistency}</div>
                <div><strong>Review Status:</strong> {h.reviewStatus}</div>
                <div><strong>Freshness:</strong> {h.contextFreshness}</div>
                <div><strong>Applicability Clarity:</strong> {h.applicabilityClarity}</div>
                <div><strong>Dependency Integrity:</strong> {h.dependencyIntegrity}</div>
                <div class="col-span-2">
                  <strong>Transfer &amp; Generalizability:</strong>
                  {h.transferEligibility} ·
                  {h.generalizability}
                </div>
              </div>
            </div>
          {/if}

          <div class="an-card-elevated space-y-1.5">
            <strong class="text-amber-300">Workspace Maintenance Debt (Derived Counts)</strong>
            <div class="grid grid-cols-2 gap-1.5 text-[8.5px]">
              <div>Overdue Reviews: <strong>{debt.overdueReviewsCount}</strong></div>
              <div>Unresolved Conflicts: <strong>{debt.unresolvedContradictionsCount}</strong></div>
              <div>Invalidated Sources: <strong>{debt.invalidatedSourceRefsCount}</strong></div>
              <div>Quarantined Records: <strong>{debt.quarantinedRecordsCount}</strong></div>
              <div>Stale Playbooks: <strong>{debt.stalePlaybooksCount}</strong></div>
              <div>Unreviewed Transfers: <strong>{debt.unreviewedTransfersCount}</strong></div>
            </div>
          </div>
        </div>
      {:else if store.activeLearningDockTab === 'revision-diff'}
        <!-- 3. Revision Comparison (Section 17.3) -->
        <div class="space-y-2" data-revision-diff-panel="true">
          {#if !revDiff}
            <p class="text-slate-400">
              Selected record currently has 1 revision. Select `LR-014`, `lr-warm-doc-packaging`,
              `LR-052`, or `LR-079` (or create a draft revision) to compare versions.
            </p>
          {:else}
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="inline-flex items-center gap-1 text-teal-300">
                <GitCompare size={12} />
                <span>
                  Comparing {revDiff.older.id} (v{revDiff.older.revisionNumber}) →
                  {revDiff.newer.id} (v{revDiff.newer.revisionNumber})
                </span>
              </strong>
              <span class="an-badge {revDiff.cycleCheck.hasCycle ? 'crit' : 'pos'}">
                {revDiff.cycleCheck.hasCycle ? 'Cycle Detected' : 'Acyclic Lineage Verified'}
              </span>
            </div>
            <div class="space-y-1">
              {#each revDiff.diffs.filter((d) => d.changed) as d (d.field)}
                <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
                  <strong class="uppercase text-sky-300">{d.field}</strong>
                  <div class="mt-0.5 text-[8.5px] text-rose-300">− Prior: {d.before}</div>
                  <div class="text-[8.5px] text-emerald-300">+ Newer: {d.after}</div>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      {:else if store.activeLearningDockTab === 'applicability-sim'}
        <!-- 4. Context Applicability Simulator Across All Authorized Records (Section 15.4) -->
        <div class="space-y-2" data-applicability-simulator-dock="true">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="inline-flex items-center gap-1 text-sky-300">
              <Sliders size={12} />
              <span>
                Workspace-Wide Applicability Matrix ({store.learningApplicabilityTestPlatform} ·
                {store.learningApplicabilityTestFormat} · {store.learningSimDomain ||
                  'Unknown Domain'})
              </span>
            </strong>
            <span class="text-[8.5px] text-slate-400">
              Tests declared rules; never proves destination success.
            </span>
          </div>
          <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {#each store.evaluatedV19KnowledgeRows as r (r.identity.id)}
              <div class="rounded border border-slate-800 bg-slate-950/70 p-2">
                <div class="flex items-center justify-between gap-1">
                  <span class="font-mono font-bold text-slate-200">{r.identity.id}</span>
                  <span
                    class="an-badge {r.applicabilityInSim.outcome === 'applicable'
                      ? 'pos'
                      : r.applicabilityInSim.outcome === 'conditionally-applicable'
                        ? 'sim'
                        : 'crit'}"
                  >
                    {r.applicabilityInSim.outcome}
                  </span>
                </div>
                <p class="mt-0.5 text-[8.5px] text-slate-400">
                  {r.applicabilityInSim.explanation}
                </p>
              </div>
            {/each}
          </div>
        </div>
      {:else if store.activeLearningDockTab === 'dependencies'}
        <!-- 5. Downstream Dependency Impact (Section 29.1) -->
        <div class="space-y-1.5" data-dependency-impact-panel="true">
          {#if !selectedRow || selectedRow.dependencyImpacts.length === 0}
            <p class="text-slate-400">
              No downstream Playbooks, Packets, Grants, or Applications reference the selected
              lesson.
            </p>
          {:else}
            {#each selectedRow.dependencyImpacts as dep (`${dep.entityKind}-${dep.entityId}-${dep.pinnedRevisionId}`)}
              <div
                class="rounded border border-slate-800 bg-slate-950/75 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span class="an-badge info mr-1">{dep.entityKind}</span>
                  <strong class="text-slate-200">{dep.summary}</strong>
                </div>
                <span
                  class="an-badge {dep.classification === 'retrieval-blocked' ||
                  dep.classification === 'playbook-update-required'
                    ? 'crit'
                    : 'sim'}"
                >
                  {dep.classification}
                </span>
              </div>
            {/each}
          {/if}
        </div>
      {:else if store.activeLearningDockTab === 'transfer-sandbox'}
        <!-- 6. Cross-Workspace Transfer Sandbox & Sharing Grants (Section 25 & Fixtures G/H) -->
        <div class="space-y-2.5" data-transfer-sandbox="true">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="inline-flex items-center gap-1 text-teal-300">
              <Share2 size={12} />
              <span>Knowledge Transfer Sandbox &amp; Version-Pinned Grants</span>
            </strong>
            <label class="flex items-center gap-1">
              <span class="text-slate-400">Destination Workspace:</span>
              <select
                class="an-select"
                aria-label="Select transfer sandbox destination workspace"
                value={store.transferTargetWorkspaceId}
                onchange={(e) => (store.transferTargetWorkspaceId = e.currentTarget.value)}
              >
                {#each store.data.v19Learning.transferWorkspaces as ws (ws.id)}
                  <option value={ws.id}>{ws.name} ({ws.domainLabel})</option>
                {/each}
              </select>
            </label>
          </div>

          {#if transferEval}
            <div class="an-card-elevated space-y-1.5">
              <div class="flex flex-wrap items-center justify-between gap-1">
                <span class="text-slate-200">
                  <strong>{selectedRow?.identity.id}@{selectedRow?.revision.id}:</strong>
                  {transferEval.sourceWorkspace.name} → {transferEval.destinationWorkspace.name}
                </span>
                <span
                  class="an-badge {transferEval.destinationAccessCurrentlyAllowed ? 'pos' : 'crit'}"
                >
                  {transferEval.destinationAccessCurrentlyAllowed
                    ? 'Authorized in Destination'
                    : 'Access Denied Without Grant'}
                </span>
              </div>
              <p class="text-[8.5px] text-slate-300">
                {transferEval.comparison.requiredValidationNote}
              </p>
              {#if !transferEval.sanitizedPublicCheck.accessible}
                <p class="text-[8.5px] text-amber-200" data-sanitized-denial="true">
                  Sanitized Consumer Boundary: "{transferEval.sanitizedPublicCheck
                    .genericExplanation}" (Zero restricted IDs or excerpts leaked).
                </p>
              {/if}
            </div>
          {/if}

          <!-- Active Sharing Grants + Revocation Control (Fixture H) -->
          <div class="grid grid-cols-1 gap-2 lg:grid-cols-2">
            <div class="space-y-1.5">
              <strong class="block text-slate-200">
                Version-Scoped Sharing Grants ({store.workspaceV19SharingGrants.length})
              </strong>
              {#each store.workspaceV19SharingGrants as g (g.id)}
                <div class="rounded border border-slate-800 bg-slate-950/75 p-2 space-y-1">
                  <div class="flex flex-wrap items-center justify-between gap-1">
                    <code class="text-teal-300">
                      {g.id}: {g.sourceLearningRef.entityId}@{g.sourceLearningRef.revisionId}
                    </code>
                    <span class="an-badge {g.revokedAt ? 'crit' : 'pos'}">
                      {g.revokedAt ? 'Revoked' : 'Active'}
                    </span>
                  </div>
                  <p class="text-[8.5px] text-slate-400">{g.sanitizedSummary}</p>
                  {#if !g.revokedAt}
                    <button
                      type="button"
                      class="an-btn text-[8.5px]"
                      data-revoke-grant-btn={g.id}
                      onclick={() => store.revokeSharingGrant(g.id)}
                    >
                      Revoke Grant ({g.id})
                    </button>
                  {/if}
                </div>
              {/each}
            </div>

            <div class="space-y-1.5">
              <strong class="block text-slate-200">
                Transfer Review Queue ({store.workspaceV19TransferRequests.length})
              </strong>
              {#each store.workspaceV19TransferRequests as tr (tr.id)}
                <div class="rounded border border-slate-800 bg-slate-950/75 p-2 space-y-1">
                  <div class="flex flex-wrap items-center justify-between gap-1">
                    <strong class="text-slate-200">
                      {tr.id}: {tr.sourceLearningRef.entityId} → {tr.destinationWorkspaceId}
                    </strong>
                    <span class="an-badge {tr.status === 'approved' ? 'pos' : 'sim'}">
                      {tr.status}
                    </span>
                  </div>
                  <p class="text-[8.5px] text-slate-300">{tr.purpose}</p>
                  {#if tr.status === 'under-review' || tr.status === 'draft'}
                    <button
                      type="button"
                      class="an-btn primary text-[8.5px]"
                      onclick={() => store.approveTransferRequest(tr.id, 'Dr. Musab')}
                    >
                      Approve Version-Scoped Grant
                    </button>
                  {/if}
                </div>
              {/each}
            </div>
          </div>
        </div>
      {:else if store.activeLearningDockTab === 'applications'}
        <!-- 7. Negative Knowledge Library & Failure Prevention (Section 28 & Fixture I) -->
        <div class="space-y-1.5" data-negative-knowledge-library="true">
          <strong class="inline-flex items-center gap-1 text-rose-300">
            <ShieldOff size={12} />
            <span>
              Negative Knowledge &amp; Failure Prevention (Filtered View of Canonical Registry)
            </span>
          </strong>
          {#each store.evaluatedV19KnowledgeRows.filter((r) => r.revision.category === 'failure' || r.revision.knowledgeType === 'anti-pattern' || r.revision.knowledgeType === 'rejected-belief' || r.identity.lifecycle === 'retracted' || r.identity.lifecycle === 'quarantined') as neg (neg.identity.id)}
            <div class="rounded border border-rose-500/35 bg-rose-950/20 p-2 space-y-0.5">
              <div class="flex flex-wrap items-center justify-between gap-1">
                <strong class="text-slate-100">{neg.identity.id} — {neg.revision.title}</strong>
                <span class="an-badge crit"
                  >{neg.identity.lifecycle} · {neg.revision.knowledgeType}</span
                >
              </div>
              <p class="text-slate-300">{neg.revision.statement}</p>
              <p class="text-[8.5px] text-amber-200">
                Rejected Belief Governance: Reconsidering this intervention requires explicit
                changed-context or new empirical evidence justification.
              </p>
            </div>
          {/each}
        </div>
      {:else if store.activeLearningDockTab === 'ai-advisor'}
        <!-- 8. Contextual AI Learning Advisor & Verified Skills Map (Sections 30 & 32) -->
        <div class="grid grid-cols-1 gap-2.5 lg:grid-cols-2" data-learning-advisor-skills="true">
          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <strong class="inline-flex items-center gap-1 text-purple-300">
                <Bot size={12} />
                <span>
                  Contextual Learning Advisor ({store.activeLearningAdvisors.length}/10 Active)
                </span>
              </strong>
              <span class="an-badge sim">Simulated Advisory · Zero Self-Approval</span>
            </div>
            {#each store.activeLearningAdvisors as adv (adv.id)}
              <div class="rounded border border-slate-800 bg-slate-950/75 p-2 space-y-0.5">
                <strong class="text-purple-200">{adv.name}</strong>
                <p class="text-slate-300">{adv.simulatedAssessment}</p>
                <p class="text-[8px] text-rose-300">Boundary: {adv.prohibitedBoundary}</p>
              </div>
            {/each}
            <div class="flex flex-wrap gap-1 pt-1">
              {#each store.learningAdvisorProfiles.filter((a) => !a.mvpDefault) as extra (extra.id)}
                <button
                  type="button"
                  class="an-btn text-[8px] {store.activeExtraLearningAdvisorIds.includes(extra.id)
                    ? 'primary'
                    : ''}"
                  onclick={() => store.toggleLearningAdvisorSpecialist(extra.id)}
                >
                  {extra.name}
                </button>
              {/each}
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <strong class="inline-flex items-center gap-1 text-teal-300">
                <Wrench size={12} />
                <span>
                  Contextual Skills Map ({store.learningCandidateSkills.length} Skills ·
                  {store.learningScripts.length} Scripts)
                </span>
              </strong>
              <span class="an-badge comp">{FUTURE_LEARNING_DATA_GATE.gateId} Deferred</span>
            </div>
            <div class="flex flex-wrap gap-1">
              {#each store.learningCandidateSkills as sk (sk.registryId)}
                <span class="an-badge info" title={sk.analyzeResponsibility}>
                  {sk.registryId} ({sk.registryStatus} · {sk.scriptCount} scripts)
                </span>
              {/each}
            </div>
            <div class="space-y-1 pt-1">
              {#each store.learningScripts as sc (sc.scriptName)}
                <div class="rounded border border-slate-800 bg-slate-950/70 px-2 py-1 text-[8px]">
                  <code class="text-teal-300">{sc.scriptName}</code> →
                  <span class="text-slate-300">{sc.frontendEngineCounterpart}</span>
                  <span class="an-badge ml-1 {sc.verifiedInRegistry ? 'pos' : 'sim'}">
                    {sc.verifiedInRegistry ? 'registry-verified' : 'unverified'}
                  </span>
                </div>
              {/each}
            </div>
          </div>
        </div>
      {/if}
    </div>
  {/if}
</section>
