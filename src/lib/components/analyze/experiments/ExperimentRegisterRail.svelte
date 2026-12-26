<script lang="ts">
  import { AlertTriangle, FlaskConical, GitBranch, Plus, Search } from 'lucide-svelte';
  import type {
    ExperimentDomain,
    ExperimentLifecycle,
    ExperimentOutcome,
    ExperimentSavedViewId,
    StudyDesign,
  } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  let showNewHypothesisForm = $state(false);
  let newHypTitle = $state('Subject-Led Science Diagram Callout');
  let newHypDomain = $state<ExperimentDomain>('packaging');
  let newHypStatement = $state(
    'Adding a calibrated 1-line physical scale cue to Episode 04 thumbnail increases qualified CTR by >= +0.50 pp.',
  );
  let newHypIntervention = $state('1-line physical scale cue thumbnail');
  let newHypComparison = $state('Existing unannotated ridge frame');
  let newHypScope = $state('Organic YouTube Browse long-form impressions');
  let newHypMue = $state(0.5);
  let newHypAlt = $state('Topic demand variance across Browse cohorts.');

  const savedViews: readonly { id: ExperimentSavedViewId; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'active-review', label: 'Active' },
    { id: 'null-negative-inconclusive', label: 'Null / Inconcl.' },
    { id: 'replications', label: 'Replications' },
    { id: 'collisions', label: 'Collisions' },
  ];

  const lifecycles: readonly ExperimentLifecycle[] = [
    'draft',
    'approved',
    'running',
    'paused',
    'completed',
    'archived',
  ];

  const designs: readonly StudyDesign[] = [
    'randomized-ab',
    'switchback',
    'before-after',
    'provider-undisclosed',
    'matched-comparison',
  ];

  const outcomes: readonly ExperimentOutcome[] = [
    'supported',
    'inconclusive',
    'not-supported',
    'not-interpretable',
    'pending',
  ];
</script>

<aside class="an-card space-y-2.5" aria-label="Experiment and Hypothesis Register">
  <div class="flex flex-wrap items-center justify-between gap-1.5">
    <div class="flex gap-1" role="tablist" aria-label="Register entity switcher">
      <button
        type="button"
        role="tab"
        aria-selected={store.experimentRegisterTab === 'experiments'}
        class="an-btn text-[9.5px] {store.experimentRegisterTab === 'experiments' ? 'primary' : ''}"
        onclick={() => (store.experimentRegisterTab = 'experiments')}
      >
        <FlaskConical size={11} />
        <span>Experiments ({store.filteredV18Experiments.length})</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={store.experimentRegisterTab === 'hypotheses'}
        class="an-btn text-[9.5px] {store.experimentRegisterTab === 'hypotheses' ? 'primary' : ''}"
        onclick={() => (store.experimentRegisterTab = 'hypotheses')}
      >
        <GitBranch size={11} />
        <span>Hypotheses ({store.workspaceV18Hypotheses.length})</span>
      </button>
    </div>

    <button
      type="button"
      class="an-btn text-[9px]"
      title="Draft a new falsifiable hypothesis"
      onclick={() => (showNewHypothesisForm = !showNewHypothesisForm)}
    >
      <Plus size={11} />
      <span>New Hyp</span>
    </button>
  </div>

  {#if showNewHypothesisForm}
    <div class="an-card-elevated space-y-1.5 text-[9.5px]" data-new-hypothesis-form="true">
      <strong class="block text-teal-300">New Falsifiable Hypothesis Draft</strong>
      <input
        type="text"
        aria-label="New hypothesis title"
        placeholder="Title"
        class="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
        value={newHypTitle}
        oninput={(e) => (newHypTitle = e.currentTarget.value)}
      />
      <textarea
        rows="2"
        aria-label="New hypothesis statement"
        class="w-full rounded border border-slate-700 bg-slate-950 p-1.5 text-slate-100"
        value={newHypStatement}
        oninput={(e) => (newHypStatement = e.currentTarget.value)}></textarea>
      <div class="grid grid-cols-2 gap-1">
        <input
          type="text"
          aria-label="New hypothesis intervention"
          placeholder="Intervention"
          class="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
          value={newHypIntervention}
          oninput={(e) => (newHypIntervention = e.currentTarget.value)}
        />
        <input
          type="number"
          step="0.1"
          aria-label="Minimum useful effect in pp"
          class="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-slate-100"
          value={newHypMue}
          oninput={(e) => (newHypMue = Number(e.currentTarget.value))}
        />
      </div>
      <div class="flex gap-1">
        <button
          type="button"
          class="an-btn primary flex-1 justify-center"
          onclick={() => {
            const ok = store.createHypothesisV18Draft({
              title: newHypTitle,
              domain: newHypDomain,
              statement: newHypStatement,
              intervention: newHypIntervention,
              comparisonConcept: newHypComparison,
              populationScope: newHypScope,
              metricId: 'impressions-ctr',
              muePp: newHypMue,
              alternativeExplanation: newHypAlt,
            });
            if (ok) showNewHypothesisForm = false;
          }}
        >
          Save Hypothesis Draft
        </button>
        <button type="button" class="an-btn" onclick={() => (showNewHypothesisForm = false)}>
          Cancel
        </button>
      </div>
    </div>
  {/if}

  <label class="relative flex items-center">
    <Search size={11} class="pointer-events-none absolute start- text-slate-400" />
    <input
      type="search"
      aria-label="Search experiments and hypotheses"
      placeholder="Search EXP / HYP / title..."
      class="w-full rounded border border-slate-700/80 bg-slate-950/80 py-1 pe-2 ps-6 text-[9.5px] text-slate-100"
      value={store.experimentSearchQuery}
      oninput={(e) => (store.experimentSearchQuery = e.currentTarget.value)}
    />
  </label>

  {#if store.experimentRegisterTab === 'experiments'}
    <!-- Saved Filter Views -->
    <div class="flex flex-wrap gap-1">
      {#each savedViews as sv (sv.id)}
        <button
          type="button"
          data-exp-saved-view={sv.id}
          class="an-btn text-[8.5px] {store.experimentSavedView === sv.id ? 'primary' : ''}"
          onclick={() => (store.experimentSavedView = sv.id)}
        >
          {sv.label}
        </button>
      {/each}
    </div>

    <div class="grid grid-cols-3 gap-1 text-[9px]">
      <select
        class="an-select"
        aria-label="Filter experiments by lifecycle"
        value={store.experimentLifecycleFilter}
        onchange={(e) =>
          (store.experimentLifecycleFilter = e.currentTarget.value as 'all' | ExperimentLifecycle)}
      >
        <option value="all">All Lifecycles</option>
        {#each lifecycles as lc (lc)}
          <option value={lc}>{lc}</option>
        {/each}
      </select>

      <select
        class="an-select"
        aria-label="Filter experiments by study design"
        value={store.experimentDesignFilter}
        onchange={(e) =>
          (store.experimentDesignFilter = e.currentTarget.value as 'all' | StudyDesign)}
      >
        <option value="all">All Designs</option>
        {#each designs as ds (ds)}
          <option value={ds}>{ds}</option>
        {/each}
      </select>

      <select
        class="an-select"
        aria-label="Filter experiments by outcome"
        value={store.experimentOutcomeFilter}
        onchange={(e) =>
          (store.experimentOutcomeFilter = e.currentTarget.value as 'all' | ExperimentOutcome)}
      >
        <option value="all">All Outcomes</option>
        {#each outcomes as oc (oc)}
          <option value={oc}>{oc}</option>
        {/each}
      </select>
    </div>

    <!-- Canonical Experiment Register List -->
    <div class="max-h-[680px] space-y-1.5 overflow-y-auto pe-0.5">
      {#each store.filteredV18Experiments as item (item.record.id)}
        {@const isSel = store.selectedV18Row?.record.id === item.record.id}
        <button
          type="button"
          data-exp-register-card={item.record.id}
          class="an-card-elevated w-full space-y-1 text-start text-[9.5px] {isSel
            ? 'ring-1 ring-teal-400'
            : ''}"
          onclick={() => store.selectExperimentV18(item.record.id)}
        >
          <div class="flex flex-wrap items-center justify-between gap-1">
            <span class="font-mono font-bold text-teal-300">{item.record.id}</span>
            <div class="flex items-center gap-1">
              <span class="an-badge sim">{item.lifecycle}</span>
              <span
                class="an-badge {item.validityEval.overallValidity === 'valid'
                  ? 'pos'
                  : item.validityEval.overallValidity === 'invalid'
                    ? 'crit'
                    : 'comp'}"
              >
                {item.validityEval.overallValidity}
              </span>
            </div>
          </div>

          <strong class="block text-slate-100">
            {item.record.title.replace(`${item.record.id} — `, '')}
          </strong>

          <div
            class="flex flex-wrap items-center justify-between gap-1 text-[8.5px] text-slate-400"
          >
            <span>
              <code>{item.protocol.design}</code> · <code>{item.protocol.status}</code>
            </span>
            <span
              class="font-mono {item.outcome === 'supported'
                ? 'text-emerald-300'
                : item.outcome === 'not-interpretable' || item.outcome === 'not-supported'
                  ? 'text-rose-300'
                  : 'text-amber-300'}"
            >
              {item.outcome}
            </span>
          </div>

          {#if !item.guardrailEval.allMandatorySatisfied}
            <div class="inline-flex items-center gap-1 text-[8.5px] text-rose-300">
              <AlertTriangle size={9} />
              <span>Guardrail BLOCKED</span>
            </div>
          {/if}
        </button>
      {/each}
    </div>
  {:else}
    <!-- Canonical Hypothesis Registry + Hypothesis Families -->
    {#if store.workspaceV18Families.length > 0}
      {#each store.workspaceV18Families as fam (fam.id)}
        <div class="rounded border border-purple-500/35 bg-purple-950/20 p-2 text-[9px]">
          <strong class="block text-purple-300">{fam.title}</strong>
          <p class="mt-0.5 text-slate-300">{fam.scopeDisclaimer}</p>
          <div class="mt-1 font-mono text-[8.5px] text-teal-300">
            Members: {fam.memberHypothesisIds.join(' · ')}
          </div>
        </div>
      {/each}
    {/if}

    <div class="max-h-[600px] space-y-1.5 overflow-y-auto pe-0.5">
      {#each store.workspaceV18Hypotheses as hyp (hyp.id)}
        {@const isHypSel = store.selectedV18Hypothesis?.id === hyp.id}
        <button
          type="button"
          data-hyp-card={hyp.id}
          class="an-card-elevated w-full space-y-1 text-start text-[9.5px] {isHypSel
            ? 'ring-1 ring-sky-400'
            : ''}"
          onclick={() => {
            store.selectedHypothesisV18Id = hyp.id;
            const linkedExp = store.evaluatedV18Experiments.find(
              (e) => e.record.hypothesisRef.entityId === hyp.id,
            );
            if (linkedExp) {
              store.selectedExperimentV18Id = linkedExp.record.id;
            }
          }}
        >
          <div class="flex items-center justify-between">
            <code class="font-bold text-sky-300">{hyp.id}@{hyp.revisionId}</code>
            <span class="an-badge comp">{hyp.status}</span>
          </div>
          <strong class="block text-slate-100">{hyp.title.replace(`${hyp.id} — `, '')}</strong>
          <p class="line-clamp-2 text-[9px] text-slate-300">{hyp.statement}</p>
          <div class="text-[8.5px] text-slate-400">
            Metric: <code class="text-teal-300">{hyp.candidateMetricRef?.entityId ?? '—'}</code>
            {#if hyp.minimumUsefulEffect}
              · MUE: +{hyp.minimumUsefulEffect.value} {hyp.minimumUsefulEffect.unit}
            {/if}
          </div>
        </button>
      {/each}
    </div>
  {/if}
</aside>
