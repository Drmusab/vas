<script lang="ts">
  import { FolderTree, Inbox, Plus, ShieldAlert } from 'lucide-svelte';
  import type { LearningCategory, LearningSavedFilterViewId } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  let showNewCandidateForm = $state(false);
  let draftTitle = $state('');
  let draftStatement = $state('');
  let draftGuidance = $state('');
  let draftObservation = $state('');
  let draftCategory = $state<LearningCategory>('narrative');

  const savedViews: { id: LearningSavedFilterViewId; label: string }[] = [
    { id: 'all-authorized', label: 'All Authorized Knowledge' },
    { id: 'active-guidance', label: 'Active Guidance Only' },
    { id: 'provisional-only', label: 'Provisional (Exploratory)' },
    { id: 'needs-revalidation', label: 'Needs Revalidation / Quarantined' },
    { id: 'negative-knowledge', label: 'Negative Knowledge & Failures' },
    { id: 'contradicted-or-mixed', label: 'Contradicted / Mixed Evidence' },
    { id: 'shared-and-global', label: 'Shared & Global Scope' },
  ];

  function submitCandidateDraft() {
    const ok = store.createLearningCandidateDraft({
      title: draftTitle,
      proposedStatement: draftStatement,
      proposedGuidance: draftGuidance,
      originalObservation: draftObservation,
      category: draftCategory,
    });
    if (ok) {
      draftTitle = '';
      draftStatement = '';
      draftGuidance = '';
      draftObservation = '';
      showNewCandidateForm = false;
    }
  }
</script>

<aside class="an-card space-y-2.5" aria-label="Learning Inbox and Knowledge Explorer">
  <div class="flex flex-wrap items-center justify-between gap-1.5">
    <div class="flex flex-wrap gap-1" role="tablist" aria-label="Left knowledge rail tabs">
      <button
        type="button"
        role="tab"
        aria-selected={store.learningLeftRailTab === 'inbox'}
        class="an-btn text-[9.5px] {store.learningLeftRailTab === 'inbox' ? 'primary' : ''}"
        onclick={() => (store.learningLeftRailTab = 'inbox')}
      >
        <Inbox size={11} />
        <span>Inbox ({store.workspaceV19Candidates.length})</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={store.learningLeftRailTab === 'explorer'}
        class="an-btn text-[9.5px] {store.learningLeftRailTab === 'explorer' ? 'primary' : ''}"
        onclick={() => (store.learningLeftRailTab = 'explorer')}
      >
        <FolderTree size={11} />
        <span>Explorer &amp; Families</span>
      </button>
    </div>

    <button
      type="button"
      class="an-btn text-[9px]"
      data-new-candidate-toggle="true"
      onclick={() => {
        store.learningLeftRailTab = 'inbox';
        showNewCandidateForm = !showNewCandidateForm;
      }}
    >
      <Plus size={11} />
      <span>New Candidate</span>
    </button>
  </div>

  {#if showNewCandidateForm}
    <div class="an-card-elevated space-y-1.5 text-[9.5px]" data-new-candidate-form="true">
      <strong class="block text-teal-300">Draft Atomic Learning Candidate</strong>
      <input
        type="text"
        aria-label="Candidate title"
        placeholder="Candidate title (e.g., Early map scale cue)"
        class="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
        value={draftTitle}
        oninput={(e) => (draftTitle = e.currentTarget.value)}
      />
      <textarea
        rows="2"
        aria-label="Candidate atomic statement"
        placeholder="Single falsifiable/atomic lesson statement..."
        class="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
        value={draftStatement}
        oninput={(e) => (draftStatement = e.currentTarget.value)}></textarea>
      <input
        type="text"
        aria-label="Candidate advisory guidance"
        placeholder="Advisory guidance for creators..."
        class="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
        value={draftGuidance}
        oninput={(e) => (draftGuidance = e.currentTarget.value)}
      />
      <div class="flex flex-wrap items-center justify-between gap-1.5">
        <select
          class="an-select"
          aria-label="Candidate category"
          value={draftCategory}
          onchange={(e) => (draftCategory = e.currentTarget.value as LearningCategory)}
        >
          <option value="narrative">narrative</option>
          <option value="packaging">packaging</option>
          <option value="audience">audience</option>
          <option value="production">production</option>
          <option value="creative-pattern">creative-pattern</option>
          <option value="failure">failure</option>
        </select>
        <button
          type="button"
          class="an-btn primary text-[9px]"
          data-submit-candidate-btn="true"
          onclick={submitCandidateDraft}
        >
          Save Candidate Draft
        </button>
      </div>
    </div>
  {/if}

  {#if store.learningLeftRailTab === 'inbox'}
    <p class="text-[9px] text-slate-400">
      Findings enter as reviewable candidates — never auto-promoted into active knowledge.
    </p>
    {#if store.workspaceV19Candidates.length === 0}
      <div class="rounded border border-slate-800 bg-slate-950/60 p-3 text-[9.5px] text-slate-400">
        No Learning Candidates in {store.activeWorkspace.name}.
      </div>
    {:else}
      <div class="space-y-1.5">
        {#each store.workspaceV19Candidates as item (item.candidate.id)}
          {@const c = item.candidate}
          <button
            type="button"
            data-candidate-item={c.id}
            class="an-card-elevated w-full space-y-1 text-start text-[9.5px] {store.selectedLearningCandidateId ===
            c.id
              ? 'ring-1 ring-teal-400'
              : ''}"
            onclick={() => {
              store.selectedLearningCandidateId = c.id;
              store.learningWorkbenchMode = 'registry';
            }}
          >
            <div class="flex flex-wrap items-center justify-between gap-1">
              <span class="font-mono font-bold text-teal-300">{c.id}</span>
              <span
                class="an-badge {item.gateEval.activePromotionEligible
                  ? 'pos'
                  : item.gateEval.provisionalPromotionEligible
                    ? 'sim'
                    : 'crit'}"
              >
                {c.status === 'promoted' ? 'promoted' : c.readinessLabel}
              </span>
            </div>
            <strong class="block text-slate-100">{c.title}</strong>
            <div class="flex flex-wrap items-center gap-1 text-[8.5px] text-slate-400">
              <span>From: {c.sourceModule}</span>
              <span>·</span>
              <span>Origin: {c.extractionOrigin}</span>
            </div>
            {#if c.extractionOrigin === 'simulated-advisor'}
              <div class="text-[8.5px] text-amber-300">
                <ShieldAlert size={9} class="me-0.5 inline" />
                AI extraction — requires empirical proof
              </div>
            {/if}
          </button>
        {/each}
      </div>
    {/if}
  {:else}
    <!-- Explorer: Saved Views & Knowledge Families -->
    <div class="space-y-2 text-[9.5px]">
      <div>
        <strong class="mb-1 block text-[9px] uppercase text-slate-400">Saved Local Views</strong>
        <div class="space-y-1">
          {#each savedViews as sv (sv.id)}
            <button
              type="button"
              data-saved-learning-view={sv.id}
              class="an-btn w-full justify-between text-[9px] {store.learningSavedFilterView ===
              sv.id
                ? 'primary'
                : ''}"
              onclick={() => {
                store.learningSavedFilterView = sv.id;
                store.learningWorkbenchMode = 'registry';
              }}
            >
              <span>{sv.label}</span>
            </button>
          {/each}
        </div>
      </div>

      {#if store.workspaceV19Families.length > 0}
        <div class="border-t border-slate-800 pt-2">
          <strong class="mb-1 block text-[9px] uppercase text-slate-400">
            Knowledge Families ({store.workspaceV19Families.length})
          </strong>
          <div class="space-y-1.5">
            {#each store.workspaceV19Families as fam (fam.id)}
              <div class="an-card-elevated space-y-1 text-[9px]">
                <strong class="block text-teal-300">{fam.title}</strong>
                <p class="text-slate-300">{fam.domainSummary}</p>
                <p class="text-[8.5px] text-amber-200/90">{fam.nonUniformityNote}</p>
                <div class="flex flex-wrap gap-1 pt-0.5">
                  {#each fam.memberLearningIds as mId (mId)}
                    <button
                      type="button"
                      class="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[8.5px] text-slate-200 hover:border-teal-400"
                      onclick={() => store.selectLearningV19Record(mId)}
                    >
                      {mId}
                    </button>
                  {/each}
                </div>
              </div>
            {/each}
          </div>
        </div>
      {/if}
    </div>
  {/if}
</aside>
