<script lang="ts">
  import {
    AlertTriangle,
    BookOpen,
    ChevronDown,
    ChevronUp,
    ExternalLink,
    GitBranch,
    History,
    ShieldAlert,
    Wrench,
  } from 'lucide-svelte';
  import { FUTURE_EXPERIMENTS_DATA_GATE, type ExperimentDockTabId } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  const dockTabs: readonly { id: ExperimentDockTabId; label: string }[] = [
    { id: 'replication', label: 'Replication & Contradictions' },
    { id: 'failure-atlas', label: 'Failure Atlas & Null Registry' },
    { id: 'replay', label: 'Experiment Replay' },
    { id: 'deviations', label: 'Protocol Deviation Ledger' },
    { id: 'collisions', label: 'Collision Detector' },
    { id: 'provenance', label: 'Result Provenance' },
    { id: 'decisions', label: 'Decision History & Drift' },
    { id: 'learning-preview', label: 'Learning Candidate Preview' },
    { id: 'skills-map', label: 'Skills Map & Capability Gaps' },
  ];
</script>

<section
  class="an-card space-y-2.5"
  aria-label="Experiments V18 Collapsible Contextual Bottom Dock"
>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex items-center gap-2">
      <History size={14} class="text-sky-400" />
      <h3 class="text-xs font-bold text-slate-100">
        Scientific Governance Dock — {dockTabs.find((t) => t.id === store.activeExperimentDockTab)
          ?.label}
      </h3>
      <span class="an-badge sim">Progressive Disclosure · 9 Governance Views</span>
    </div>

    <button
      type="button"
      class="an-btn"
      aria-expanded={store.experimentDockOpen}
      onclick={() => (store.experimentDockOpen = !store.experimentDockOpen)}
    >
      {#if store.experimentDockOpen}
        <ChevronUp size={12} />
        <span>Collapse Dock</span>
      {:else}
        <ChevronDown size={12} />
        <span>Expand Dock</span>
      {/if}
    </button>
  </div>

  {#if store.experimentDockOpen}
    <div
      class="flex flex-wrap gap-1 border-t border-slate-800/80 pt-2"
      role="tablist"
      aria-label="Experiments contextual bottom dock tabs"
    >
      {#each dockTabs as tab (tab.id)}
        <button
          type="button"
          role="tab"
          data-exp-dock={tab.id}
          aria-selected={store.activeExperimentDockTab === tab.id}
          class="an-btn text-[9px] {store.activeExperimentDockTab === tab.id ? 'primary' : ''}"
          onclick={() => (store.activeExperimentDockTab = tab.id)}
        >
          {tab.label}
        </button>
      {/each}
    </div>

    <div class="border-t border-slate-800/80 pt-2.5 text-[9.5px]">
      {#if store.activeExperimentDockTab === 'replication'}
        <!-- 1. REPLICATION TRACKER & EVIDENCE CONTRADICTION MONITOR (Sections 29 & 30) -->
        <div class="grid grid-cols-1 gap-3 lg:grid-cols-2" data-dock-panel="replication">
          <div class="space-y-1.5">
            <strong class="inline-flex items-center gap-1 text-slate-100">
              <GitBranch size={12} class="text-purple-400" />
              <span>Replication Registry (No Automatic Pooling)</span>
            </strong>
            {#each store.data.v18Experiments.replications.filter((r) => r.workspaceId === store.activeWorkspace.id) as rep (rep.id)}
              <div class="an-card-elevated space-y-1">
                <div class="flex items-center justify-between">
                  <code class="font-bold text-teal-300">
                    {rep.originalExperimentRef.entityId} → {rep.relatedExperimentRef.entityId} ({rep.relationship})
                  </code>
                  <span
                    class="an-badge {rep.assessment === 'consistent'
                      ? 'pos'
                      : rep.assessment === 'contradicted'
                        ? 'crit'
                        : 'comp'}"
                  >
                    {rep.assessment} · {rep.comparability}
                  </span>
                </div>
                <p class="text-slate-200">{rep.contextDifferenceSummary}</p>
                <p class="text-[8.5px] text-amber-200">{rep.limitations[0]}</p>
              </div>
            {/each}
          </div>

          <div class="space-y-1.5">
            <strong class="inline-flex items-center gap-1 text-slate-100">
              <AlertTriangle size={12} class="text-amber-400" />
              <span>Evidence Contradiction Monitor</span>
            </strong>
            {#each store.workspaceContradictions as ctr (ctr.id)}
              <div class="an-card-elevated space-y-1 border border-amber-500/35">
                <strong class="block text-amber-200">{ctr.title}</strong>
                <p class="text-slate-300">Context: {ctr.contextDifference}</p>
                <p class="text-[8.5px] text-teal-300">Governance: {ctr.governanceRule}</p>
              </div>
            {/each}
          </div>
        </div>
      {:else if store.activeExperimentDockTab === 'failure-atlas'}
        <!-- 2. NULL, NEGATIVE & INCONCLUSIVE FAILURE ATLAS (Section 31) -->
        <div class="space-y-2" data-dock-panel="failure-atlas">
          <p class="text-[9px] text-slate-400">
            Preserves valid negative, inconclusive, and invalid studies to prevent cherry-picking
            and publication bias. Methodological lessons never claim creative effectiveness.
          </p>
          <div class="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
            {#each store.workspaceFailureAtlas as fa (fa.id)}
              <div class="an-card-elevated space-y-1" data-failure-entry={fa.experimentId}>
                <div class="flex items-center justify-between">
                  <code class="font-bold text-rose-200">
                    {fa.experimentId} ({fa.hypothesisId})
                  </code>
                  <span class="an-badge crit">{fa.resultClassification}</span>
                </div>
                <div class="text-[8.5px] text-amber-300">Primary Cause: {fa.primaryReason}</div>
                <p class="text-slate-200">{fa.methodologicalLesson}</p>
              </div>
            {/each}
          </div>
        </div>
      {:else if store.activeExperimentDockTab === 'replay'}
        <!-- 3. APPEND-ONLY EXPERIMENT REPLAY (Section 28) -->
        <div class="space-y-1.5" data-dock-panel="replay">
          {#each store.selectedV18ReplayEvents as ev (ev.id)}
            <div class="an-card-elevated flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="an-badge comp">{ev.category}</span>
                <strong class="ml-1.5 text-slate-100">{ev.summary}</strong>
                <span class="ml-1 text-[8.5px] text-slate-400">({ev.knownStateSummary})</span>
              </div>
              <code class="text-[8.5px] text-teal-300">{ev.timestamp} · {ev.refLabel}</code>
            </div>
          {/each}
        </div>
      {:else if store.activeExperimentDockTab === 'deviations'}
        <!-- 4. PROTOCOL DEVIATION LEDGER (Section 28) -->
        <div class="space-y-1.5" data-dock-panel="deviations">
          {#each store.data.v18Experiments.deviations.filter((d) => d.workspaceId === store.activeWorkspace.id) as dev (dev.id)}
            <div class="an-card-elevated space-y-1">
              <div class="flex items-center justify-between">
                <strong class="text-rose-200">
                  {dev.experimentId} · {dev.affectedComponent}
                </strong>
                <span class="an-badge crit">{dev.materiality}</span>
              </div>
              <p class="text-slate-200">Expected: {dev.expectedBehavior}</p>
              <p class="text-amber-200">Observed: {dev.observedDifference}</p>
              <div class="text-[8.5px] text-slate-400">Resolution: {dev.resolution}</div>
            </div>
          {/each}
        </div>
      {:else if store.activeExperimentDockTab === 'collisions'}
        <!-- 5. COLLISION DETECTOR (Section 27) -->
        <div class="space-y-2" data-dock-panel="collisions">
          {#each store.workspaceCollisions as col (col.id)}
            <div class="an-card-elevated space-y-1">
              <div class="flex items-center justify-between">
                <strong class="text-amber-300">
                  {col.experimentAId} &amp; {col.experimentBId} on
                  {col.sharedPublicationIds.join(', ')}
                </strong>
                <span class="an-badge crit">{col.outcome}</span>
              </div>
              <p class="text-slate-200">{col.attributionRiskSummary}</p>
              <p class="text-[8.5px] text-teal-300">
                Proposed Remedies: {col.proposedRemedies.join(' · ')}
              </p>
            </div>
          {/each}
        </div>
      {:else if store.activeExperimentDockTab === 'provenance'}
        <!-- 6. RESULT PROVENANCE INSPECTOR (Section 18) -->
        <div class="space-y-2" data-dock-panel="provenance">
          {#if store.selectedV18Row?.snapshot}
            {@const snap = store.selectedV18Row.snapshot}
            <div class="an-card-elevated space-y-1">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <strong class="text-teal-300">
                  Snapshot {snap.id}@{snap.revisionId} ({snap.kind})
                </strong>
                <span class="an-badge sim">Origin: {snap.origin}</span>
              </div>
              <div class="grid grid-cols-2 gap-2 text-[9px] text-slate-300 sm:grid-cols-4">
                <span>Run: <code>{snap.experimentRunId}</code></span>
                <span>Dataset: <code>{snap.datasetRevision}</code></span>
                <span>
                  Metric:
                  <code
                    >{snap.metricDefinitionRef.entityId}@{snap.metricDefinitionRef.revisionId}</code
                  >
                </span>
                <span>Unit: <code>{snap.experimentalUnit}</code></span>
              </div>
              <p class="text-[8.5px] text-amber-200">{snap.limitations[0]}</p>
            </div>
          {:else}
            <p class="text-slate-400">No observation snapshot loaded yet for selected protocol.</p>
          {/if}
        </div>
      {:else if store.activeExperimentDockTab === 'decisions'}
        <!-- 7. APPEND-ONLY SCIENTIFIC DECISION HISTORY & DRIFT (Sections 33 & 35) -->
        <div class="space-y-1.5" data-dock-panel="decisions">
          {#each store.workspaceV18Receipts as rec (rec.id)}
            <div class="an-card-elevated space-y-1" data-exp-receipt-id={rec.id}>
              <div class="flex flex-wrap items-center justify-between gap-1">
                <strong class="text-teal-300">
                  {rec.id} · {rec.experimentRef.entityId}@{rec.experimentRef.revisionId}
                </strong>
                <div class="flex gap-1">
                  <span class="an-badge pos">{rec.decision}</span>
                  <span
                    class="an-badge {rec.historicalStatus === 'flagged-for-re-evaluation'
                      ? 'crit'
                      : 'sim'}"
                  >
                    {rec.historicalStatus}
                  </span>
                </div>
              </div>
              <p class="text-slate-200">{rec.rationale}</p>
              {#if rec.driftTriggerSummary}
                <p class="text-[8.5px] text-amber-300">{rec.driftTriggerSummary}</p>
              {/if}
              <div class="text-[8px] text-slate-400">
                By {rec.decidedBy} at {rec.decidedAt} · Protocol {rec.protocolRef.entityId}@{rec
                  .protocolRef.revisionId}
              </div>
            </div>
          {/each}
        </div>
      {:else if store.activeExperimentDockTab === 'learning-preview'}
        <!-- 8. LEARNING CANDIDATE PREVIEW (Section 41 — Learning Owns Promotion!) -->
        <div class="space-y-2" data-dock-panel="learning-preview">
          <div class="flex items-center justify-between">
            <strong class="inline-flex items-center gap-1 text-slate-100">
              <BookOpen size={12} class="text-teal-400" />
              <span>Reviewable Learning Candidates (Analyze → Learning Owns Promotion)</span>
            </strong>
            <a href="/analyze/learning" class="an-btn text-[8.5px]">Open Learning Registry</a>
          </div>
          <div class="grid grid-cols-1 gap-2 md:grid-cols-2">
            {#each store.workspaceLearningCandidates as lc (lc.id)}
              <div class="an-card-elevated space-y-1" data-learning-candidate={lc.id}>
                <div class="flex items-center justify-between">
                  <code class="font-bold text-teal-300">
                    {lc.id} ← {lc.sourceExperimentRef.entityId}
                  </code>
                  <span class="an-badge comp">{lc.candidateKind}</span>
                </div>
                <p class="text-slate-200">{lc.proposedStatement}</p>
                <div class="flex items-center justify-between pt-0.5">
                  <span class="text-[8px] text-amber-200">{lc.limitations[0]}</span>
                  <button
                    type="button"
                    class="an-btn primary text-[8.5px]"
                    onclick={() =>
                      store.prepareExperimentCrossModuleHandoff('learning', lc.proposedStatement)}
                  >
                    Submit Candidate Preview
                  </button>
                </div>
              </div>
            {/each}
          </div>
        </div>
      {:else}
        <!-- 9. SKILLS MAP INTEGRATION & 25 VERIFIED SCRIPTS (Section 40) -->
        <div class="space-y-2.5" data-dock-panel="skills-map">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="inline-flex items-center gap-1 text-slate-100">
              <Wrench size={12} class="text-sky-400" />
              <span>
                Contextual Skills Map ({store.experimentCandidateSkills.length} Skills ·
                {store.experimentScripts.length} Verified Script Contracts)
              </span>
            </strong>
            <div class="flex items-center gap-2">
              <span class="an-badge sim">
                <ShieldAlert size={10} />
                <span>Deferred Gate: {FUTURE_EXPERIMENTS_DATA_GATE.gateId}</span>
              </span>
              <a
                href="/ai-system"
                class="inline-flex items-center gap-1 text-[9px] text-sky-300 hover:underline"
              >
                <span>AI System</span>
                <ExternalLink size={10} />
              </a>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {#each store.experimentCandidateSkills as sk (sk.requestedId)}
              <div class="an-card-elevated space-y-0.5 text-[9px]">
                <div class="flex items-center justify-between">
                  <code class="font-bold text-teal-300">{sk.registryId}</code>
                  <span class="an-badge sim">Simulated · {sk.scriptCount} scripts</span>
                </div>
                <p class="text-slate-300">{sk.analyzeResponsibility}</p>
              </div>
            {/each}
          </div>

          <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {#each store.experimentCapabilityGaps as gap (gap.capability)}
              <div class="rounded border border-slate-800 bg-slate-950/60 p-1.5 text-[8.5px]">
                <strong class="text-purple-300">{gap.capability}</strong>
                <p class="text-slate-300">{gap.resolution}</p>
              </div>
            {/each}
          </div>
        </div>
      {/if}
    </div>
  {/if}
</section>
