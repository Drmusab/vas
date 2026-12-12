<script lang="ts">
  import {
    AlertTriangle,
    Bot,
    CheckCircle2,
    Dna,
    ExternalLink,
    FileCheck2,
    FlaskConical,
    GitBranch,
    RefreshCw,
    Scale,
    Send,
    ShieldAlert,
    Wrench,
  } from 'lucide-svelte';
  import { FUTURE_ANALYZE_DATA_GATE } from '$lib/analyze/domain';
  import type { AnalyzeViewId } from '$lib/analyze/navigation';
  import type { AnalyzeInspectorTab, AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';
  import AudienceEvidenceInspector from './audience/AudienceEvidenceInspector.svelte';
  import ExperimentMethodologyInspector from './experiments/ExperimentMethodologyInspector.svelte';
  import LearningKnowledgeInspector from './learning/LearningKnowledgeInspector.svelte';
  import OpportunityDecisionInspector from './opportunities/OpportunityDecisionInspector.svelte';
  import RetentionEvidenceInspector from './retention/RetentionEvidenceInspector.svelte';

  let {
    store,
    activeView,
  }: {
    store: AnalyzeWorkspaceStore;
    activeView: AnalyzeViewId;
  } = $props();

  let tabs = $derived<{ id: AnalyzeInspectorTab; label: string }[]>([
    ...(activeView === 'content-retention'
      ? [{ id: 'retention-evidence' as const, label: 'RET Inspector' }]
      : []),
    ...(activeView === 'audience'
      ? [{ id: 'audience-evidence' as const, label: 'AUD Inspector' }]
      : []),
    ...(activeView === 'opportunities'
      ? [{ id: 'opportunity-decision' as const, label: 'OPP Inspector' }]
      : []),
    ...(activeView === 'experiments'
      ? [{ id: 'experiment-methodology' as const, label: 'EXP Inspector' }]
      : []),
    ...(activeView === 'learning'
      ? [{ id: 'learning-knowledge' as const, label: 'LRN Inspector' }]
      : []),
    { id: 'ai-council', label: 'Council' },
    { id: 'metric-passport', label: 'Metric' },
    { id: 'evidence-passport', label: 'Evidence' },
    { id: 'baseline-inspector', label: 'Baseline' },
    { id: 'data-quality', label: 'Quality' },
    { id: 'confounders', label: 'Confounders' },
    { id: 'content-dna', label: 'DNA' },
    { id: 'decision-lineage', label: 'Lineage' },
    { id: 'skills-platforms', label: 'Skills/Plat' },
    { id: 'action-gateway', label: 'Handoffs' },
  ]);

  let activeSpecialists = $derived(store.activeCouncilForView(activeView));
</script>

<div class="an-rail-tabs" role="tablist" aria-label="Analyze contextual inspectors">
  {#each tabs as tab (tab.id)}
    <button
      type="button"
      role="tab"
      aria-selected={store.inspectorTab === tab.id}
      class:active={store.inspectorTab === tab.id}
      onclick={() => (store.inspectorTab = tab.id)}
    >
      {tab.label}
    </button>
  {/each}
</div>

<div class="an-rail-scroll">
  {#if store.inspectorTab === 'retention-evidence'}
    <RetentionEvidenceInspector {store} />
  {:else if store.inspectorTab === 'audience-evidence'}
    <AudienceEvidenceInspector {store} />
  {:else if store.inspectorTab === 'opportunity-decision'}
    <OpportunityDecisionInspector {store} />
  {:else if store.inspectorTab === 'experiment-methodology'}
    <ExperimentMethodologyInspector {store} />
  {:else if store.inspectorTab === 'learning-knowledge'}
    <LearningKnowledgeInspector {store} />
  {:else if store.inspectorTab === 'ai-council'}
    <div class="an-card-elevated space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="inline-flex items-center gap-1.5 text-[11px] font-bold text-purple-200">
          <Bot size={14} class="text-purple-400" />
          <span>AI Analyst Council ({activeSpecialists.length} Active)</span>
        </span>
        <a
          href="/ai-system"
          class="inline-flex items-center gap-1 text-[9.5px] text-sky-300 hover:underline"
        >
          <span>AI System</span>
          <ExternalLink size={10} />
        </a>
      </div>
      <p class="text-[9.5px] text-slate-400">
        Bounded to Coordinator + view-relevant Analyst + Evidence Critic by default. Deterministic
        TypeScript owns all math &amp; validation.
      </p>

      <div class="space-y-1">
        {#each activeSpecialists as sp (sp.id)}
          <div class="rounded border border-slate-700/70 bg-slate-900/65 px-2 py-1.5 text-[9.5px]">
            <strong class="text-purple-300">{sp.name}</strong>
            <p class="text-slate-300">{sp.summary}</p>
          </div>
        {/each}
      </div>
    </div>

    <div class="space-y-2">
      <span class="text-[10px] font-semibold text-slate-300">
        Structured Analytical Findings ({store.workspaceFindings.length})
      </span>
      {#each store.workspaceFindings as fnd (fnd.id)}
        <article class="an-card space-y-1.5 text-[9.5px]">
          <div class="flex items-center justify-between gap-1">
            <strong class="text-slate-100">{fnd.title}</strong>
            <span class="an-badge comp">{fnd.status}</span>
          </div>
          <p class="text-slate-200"><strong>1. Observation:</strong> {fnd.observation}</p>
          <p class="text-slate-400">
            <strong>2. Evidence Passport:</strong>
            <code class="text-teal-300">{fnd.evidencePassportId}</code> ({fnd.attributionLevel})
          </p>
          {#if fnd.interpretation}
            <p class="text-slate-300"><strong>3. Interpretation:</strong> {fnd.interpretation}</p>
          {/if}
          {#if fnd.hypothesis}
            <p class="text-sky-200"><strong>4. Hypothesis:</strong> {fnd.hypothesis}</p>
          {/if}
          <div>
            <strong class="text-amber-300">5. Alternative Explanations:</strong>
            <ul class="mt-0.5 space-y-0.5 text-slate-300">
              {#each fnd.alternativeExplanations as alt (alt)}
                <li>• {alt}</li>
              {/each}
            </ul>
          </div>
          <p class="text-slate-400">
            <strong>6. Limitations:</strong>
            {fnd.limitations.join(' ')}
          </p>
          {#if fnd.proposedInvestigation}
            <p class="text-teal-300">
              <strong>7. Next Investigation:</strong>
              {fnd.proposedInvestigation}
            </p>
          {/if}
          <div class="flex gap-1.5 pt-1">
            <button
              type="button"
              class="an-btn flex-1"
              onclick={() => {
                store.selectedFindingId = fnd.id;
                store.inspectorTab = 'evidence-passport';
              }}
            >
              Inspect Passport
            </button>
            <button
              type="button"
              class="an-btn primary flex-1"
              onclick={() => store.createExperimentDraftFromFinding(fnd.id)}
            >
              <FlaskConical size={11} />
              <span>Draft Experiment</span>
            </button>
          </div>
        </article>
      {:else}
        <p class="text-[10px] text-slate-400">No findings recorded in this workspace yet.</p>
      {/each}
    </div>
  {:else if store.inspectorTab === 'metric-passport'}
    {@const def = store.selectedMetricDefinition}
    <div class="an-card-elevated space-y-2 text-[10px]" data-metric-passport="true">
      <div class="flex items-center justify-between">
        <strong class="text-slate-100">Metric Passport — {def.name}</strong>
        <span class="an-badge comp">{def.version}</span>
      </div>
      <p class="text-slate-300">{def.description}</p>
      <div class="space-y-1 rounded bg-slate-950/65 p-2 text-[9.5px]">
        <div class="flex justify-between">
          <span class="text-slate-400">Platform / Native Key:</span>
          <code class="text-teal-300">{def.platform} · {def.nativeMetricKey}</code>
        </div>
        <div class="flex justify-between">
          <span class="text-slate-400">Unit / Denominator:</span>
          <span>{def.unit} / {def.denominatorLabel}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-slate-400">Aggregation Rule:</span>
          <code class="text-sky-300">{def.aggregationRule}</code>
        </div>
        <div class="flex justify-between">
          <span class="text-slate-400">Contextual Direction:</span>
          <span class="font-semibold text-amber-300">{def.direction}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-slate-400">Eligible Population:</span>
          <span>{def.eligiblePopulation}</span>
        </div>
      </div>
      <div>
        <strong class="text-[9.5px] text-amber-300">Comparability Limitations:</strong>
        <ul class="mt-1 space-y-1 text-[9.5px] text-slate-300">
          {#each def.comparabilityLimitations as lim (lim)}
            <li>• {lim}</li>
          {/each}
        </ul>
      </div>
      <div class="font-mono text-[8.5px] text-slate-400">Source: {def.definitionSourceRef}</div>
    </div>
  {:else if store.inspectorTab === 'evidence-passport'}
    {#if store.selectedPassport}
      {@const ep = store.selectedPassport}
      <div class="an-card-elevated space-y-2 text-[10px]" data-evidence-passport="true">
        <div class="flex items-center justify-between gap-1">
          <span class="inline-flex items-center gap-1.5 font-bold text-teal-300">
            <FileCheck2 size={13} />
            <span>{ep.title}</span>
          </span>
          <span class="an-badge info">{ep.evidenceKind}</span>
        </div>
        <div class="space-y-1 text-[9.5px] text-slate-300">
          <div>Passport ID: <code class="text-sky-300">{ep.id}</code></div>
          <div>Observations: <code>{ep.observationRefs.join(', ')}</code></div>
          <div>Publications: <code>{ep.publicationRefs.join(', ')}</code></div>
          <div>
            Snapshot: <code>{ep.dataSnapshotRef.entityId}@{ep.dataSnapshotRef.revisionId}</code>
          </div>
          {#if ep.baselineRef}
            <div>Baseline: <code>{ep.baselineRef.entityId}@{ep.baselineRef.revisionId}</code></div>
          {/if}
        </div>
        <div>
          <strong class="text-[9.5px] text-sky-300">Assumptions:</strong>
          <ul class="mt-0.5 space-y-0.5 text-[9.5px] text-slate-300">
            {#each ep.assumptions as a (a)}
              <li>• {a}</li>
            {/each}
          </ul>
        </div>
        <div>
          <strong class="text-[9.5px] text-amber-300">Limitations:</strong>
          <ul class="mt-0.5 space-y-0.5 text-[9.5px] text-slate-300">
            {#each ep.limitations as l (l)}
              <li>• {l}</li>
            {/each}
          </ul>
        </div>
      </div>
    {:else}
      <p class="text-[10px] text-slate-400">No EvidencePassport available in this workspace.</p>
    {/if}
  {:else if store.inspectorTab === 'baseline-inspector'}
    {#if store.activeMatchedBaseline}
      {@const bl = store.activeMatchedBaseline}
      <div class="an-card-elevated space-y-2 text-[10px]">
        <div class="flex items-center justify-between">
          <span class="inline-flex items-center gap-1.5 font-bold text-sky-300">
            <Scale size={13} />
            <span>Matched Baseline Engine</span>
          </span>
          <span class="an-badge {bl.validity === 'comparable' ? 'pos' : 'sim'}">{bl.validity}</span>
        </div>
        <p class="text-[9.5px] text-slate-300">{bl.label}</p>
        <div class="rounded bg-slate-950/65 p-2 text-[9.5px]">
          <div>
            Statistic ({bl.statistic}):
            <strong class="text-teal-300">
              {bl.value !== null ? bl.value.toLocaleString() : 'Insufficient Matched Sample'}
            </strong>
          </div>
          <div>
            Matched Sample: <strong>{bl.sampleSize} / min {bl.minimumRequiredSample}</strong>
          </div>
        </div>
        <div>
          <strong class="text-[9.5px] text-emerald-300">
            Included Publications ({bl.includedPublicationIds.length}):
          </strong>
          <p class="font-mono text-[9px] text-slate-300">
            {bl.includedPublicationIds.join(', ') || 'None'}
          </p>
        </div>
        <div>
          <strong class="text-[9.5px] text-amber-300">
            Explicitly Excluded Publications ({bl.excludedPublications.length} — Never Silently Relaxed):
          </strong>
          <ul class="mt-1 space-y-1 text-[9px] text-slate-300">
            {#each bl.excludedPublications as ex (ex.publicationId)}
              <li class="rounded bg-slate-900/70 px-2 py-1">
                <code class="text-rose-300">{ex.publicationId}</code>: {ex.reason}
              </li>
            {/each}
          </ul>
        </div>
      </div>
    {/if}
  {:else if store.inspectorTab === 'data-quality'}
    <div class="an-card-elevated space-y-1.5 text-[10px]">
      <div class="flex items-center justify-between">
        <span class="inline-flex items-center gap-1.5 font-bold text-amber-300">
          <ShieldAlert size={13} />
          <span>Data Quality Observatory</span>
        </span>
        <span class="an-badge sim">No Arbitrary % Score</span>
      </div>
      <p class="text-[9.5px] text-slate-400">
        Inspects duplicates, missing values, stale imports, missing denominators, currency
        mismatches, and revision drift.
      </p>
    </div>
    {#each store.workspaceDataQualityFindings as dq (dq.id)}
      <div class="an-card space-y-1 text-[9.5px]">
        <div class="flex items-center justify-between">
          <span
            class="an-badge {dq.severity === 'blocking'
              ? 'crit'
              : dq.severity === 'warning'
                ? 'sim'
                : 'comp'}"
          >
            {dq.category}
          </span>
          <span class="text-slate-400">{dq.severity}</span>
        </div>
        <p class="text-slate-200">{dq.summary}</p>
        <p class="text-teal-300">Fix: {dq.remediation}</p>
      </div>
    {:else}
      <p class="text-[10px] text-slate-400">Zero data-quality issues in current workspace.</p>
    {/each}
  {:else if store.inspectorTab === 'confounders'}
    <div class="an-card-elevated space-y-1 text-[10px]">
      <strong class="text-amber-300">Confounder Inspector (Observed vs Plausible)</strong>
      <p class="text-[9.5px] text-slate-400">
        Surfaces alternative explanations before attributing performance shifts to creative edits.
      </p>
    </div>
    {#each store.workspaceConfounders as cf (cf.id)}
      <div class="an-card space-y-1 text-[9.5px]">
        <div class="flex items-center justify-between">
          <strong class="text-slate-100">{cf.label}</strong>
          <span class="an-badge {cf.status === 'observed' ? 'crit' : 'sim'}">{cf.status}</span>
        </div>
        <p class="text-slate-300">{cf.explanation}</p>
        <p class="text-teal-300">Mitigation: {cf.mitigation}</p>
      </div>
    {/each}
  {:else if store.inspectorTab === 'content-dna'}
    {#if store.activeContentDna}
      {@const dna = store.activeContentDna}
      <div class="an-card-elevated space-y-2 text-[9.5px]">
        <div class="flex items-center justify-between">
          <span class="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-teal-300">
            <Dna size={13} />
            <span>Content DNA Feature Model</span>
          </span>
          <span class="an-badge">Non-Score Features</span>
        </div>
        <p class="text-slate-400">{dna.featureNote}</p>
        <div class="space-y-1 rounded bg-slate-950/65 p-2">
          <div><span class="text-slate-400">Hook:</span> <strong>{dna.hookType}</strong></div>
          <div>
            <span class="text-slate-400">Arc:</span> <strong>{dna.narrativeApproach}</strong>
          </div>
          <div>
            <span class="text-slate-400">Visual Style:</span> <strong>{dna.visualStyle}</strong>
          </div>
          <div>
            <span class="text-slate-400">Examples:</span>
            <strong class="text-amber-300">{dna.examplePlacement}</strong>
          </div>
          <div>
            <span class="text-slate-400">Scene Density:</span> <strong>{dna.sceneDensity}</strong>
          </div>
          <div>
            <span class="text-slate-400">Audio:</span> <strong>{dna.audioTreatment}</strong>
          </div>
          <div>
            <span class="text-slate-400">Evidence:</span> <strong>{dna.evidencePlacement}</strong>
          </div>
          <div>
            <span class="text-slate-400">Packaging:</span> <strong>{dna.packagingStyle}</strong>
          </div>
        </div>
      </div>
    {:else}
      <p class="text-[10px] text-slate-400">
        Select a long-form publication to inspect Content DNA features.
      </p>
    {/if}
  {:else if store.inspectorTab === 'decision-lineage'}
    {#if store.activeLineage}
      <div class="an-card-elevated space-y-1.5 text-[9.5px]">
        <span class="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-sky-300">
          <GitBranch size={13} />
          <span>Creative Decision Lineage</span>
        </span>
        <p class="text-amber-200">{store.activeLineage.nonCausalDisclaimer}</p>
      </div>
      <div class="space-y-1.5">
        {#each store.activeLineage.steps as step (step.stage)}
          <div class="an-card space-y-0.5 text-[9.5px]">
            <div class="flex items-center justify-between">
              <strong class="text-slate-100">{step.stage}</strong>
              <a href={step.href} class="font-mono text-teal-300 hover:underline">
                {step.ref.entityId}@{step.ref.revisionId} →
              </a>
            </div>
            <p class="text-slate-400">{step.ownerModule}: {step.summary}</p>
          </div>
        {/each}
      </div>
    {:else}
      <p class="text-[10px] text-slate-400">No lineage chain bound for the selected publication.</p>
    {/if}
  {:else if store.inspectorTab === 'skills-platforms'}
    <div class="an-card-elevated space-y-1.5 text-[9.5px]">
      <div class="flex items-center justify-between">
        <span class="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-teal-300">
          <Wrench size={13} />
          <span>Skills Map &amp; Platform Capabilities</span>
        </span>
        <a href="/ai-system" class="text-sky-300 hover:underline">AI System →</a>
      </div>
      <p class="text-slate-300">
        Snapshot ({store.skillsMeta.generated}): <strong>{store.skillsMeta.totalSkills}</strong>
        skills · <strong>{store.skillsMeta.lifecycleStages}</strong> stages ·
        <strong>{store.skillsMeta.totalScripts}</strong>
        scripts · <strong>{store.skillsMeta.totalFindings}</strong> findings ·
        <strong>{store.skillsMeta.reportedMeanQuality}</strong> reported quality.
      </p>
      <p class="text-sky-300">
        Verified Analytics Learning Stage: <strong
          >{store.skillsMeta.analyticsLearningSkills}</strong
        >
        skills · <strong>{store.skillsMeta.analyticsLearningScripts}</strong> scripts ·
        <strong>{store.skillsMeta.analyticsLearningFindings}</strong> findings (not runtime readiness
        proof).
      </p>
    </div>

    <div class="an-card space-y-1 text-[9px]">
      <strong class="text-amber-300">
        creator-experimentation-learning-loop-skill ({store.expLoopScripts.length} Mapped Scripts)
      </strong>
      <div class="max-h-36 space-y-1 overflow-y-auto">
        {#each store.expLoopScripts as sc (sc.scriptName)}
          <div class="rounded bg-slate-900/70 px-2 py-1">
            <code class="text-teal-300">{sc.scriptName}</code> →
            <code>{sc.frontendEngineCounterpart}</code>
          </div>
        {/each}
      </div>
    </div>

    <div class="an-card space-y-1.5 text-[9px]">
      <strong class="text-slate-200">10 Candidate Analyze Skills (`not-verified`)</strong>
      {#each store.skillPassports as sp (sp.requestedId)}
        <div class="flex items-center justify-between rounded bg-slate-900/65 px-2 py-1">
          <span class="font-mono text-slate-200">{sp.registryId}</span>
          <span class="text-slate-400">{sp.scriptCount} scripts · Q{sp.qualityScore}</span>
        </div>
      {/each}
    </div>

    <div class="an-card space-y-1.5 text-[9px]">
      <strong class="text-slate-200">
        10 Platform Capability Passports ({FUTURE_ANALYZE_DATA_GATE.gateId} Deferred)
      </strong>
      {#each store.platforms as pl (pl.platform)}
        <div class="rounded bg-slate-900/65 p-1.5">
          <div class="flex justify-between">
            <strong class="text-teal-300">{pl.platform}</strong>
            <span class="font-mono text-slate-400">{pl.metricDefinitionVersion}</span>
          </div>
          <div class="text-slate-300">Formats: {pl.supportedFormats.join(', ')}</div>
          <div class="text-rose-300">Unsupported: {pl.unsupportedMetrics.join(', ')}</div>
        </div>
      {/each}
    </div>
  {:else}
    <div class="an-card-elevated space-y-1 text-[10px]">
      <strong class="text-teal-300">Cross-Module Action Proposal Gateway</strong>
      <p class="text-[9.5px] text-slate-400">
        Approval prepares a non-destructive handoff preview only; owning modules authorize &amp;
        execute changes.
      </p>
    </div>

    {#each store.workspaceProposals as prop (prop.id)}
      <div class="an-card space-y-1.5 text-[9.5px]">
        <div class="flex items-center justify-between gap-1">
          <strong class="text-slate-100">{prop.title}</strong>
          <span
            class="an-badge {prop.status === 'stale'
              ? 'crit'
              : prop.status === 'handoff-prepared'
                ? 'pos'
                : 'comp'}"
          >
            {prop.status}
          </span>
        </div>
        <p class="text-slate-300">{prop.summary}</p>
        <div class="text-[9px] text-slate-400">
          Destination: <a href={prop.destinationHref} class="text-sky-300 hover:underline"
            >{prop.destinationModule}</a
          >
          {#if prop.targetRef}
            · Target: <code>{prop.targetRef.entityId}@{prop.targetRef.revisionId}</code>
          {/if}
        </div>
        {#if prop.status === 'stale'}
          <div
            class="rounded border border-rose-500/40 bg-rose-950/30 p-1.5 text-[9px] text-rose-200"
          >
            <AlertTriangle size={11} class="inline" /> Target advanced to {prop.currentCanonicalTargetRevisionId};
            renew review before handoff.
          </div>
          <button
            type="button"
            class="an-btn w-full"
            onclick={() => store.refreshStaleProposalTarget(prop.id)}
          >
            <RefreshCw size={11} />
            <span>Renew Review Against {prop.currentCanonicalTargetRevisionId}</span>
          </button>
        {:else}
          <button
            type="button"
            class="an-btn primary w-full"
            onclick={() => store.approveActionProposalForHandoff(prop.id)}
          >
            <CheckCircle2 size={11} />
            <Send size={11} />
            <span>Approve &amp; Open Handoff Preview</span>
          </button>
        {/if}
      </div>
    {/each}
  {/if}
</div>
