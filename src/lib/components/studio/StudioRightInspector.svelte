<script lang="ts">
  import {
    AlertTriangle,
    BookOpen,
    Bot,
    CheckCircle2,
    ExternalLink,
    GitBranch,
    GraduationCap,
    Lock,
    RefreshCw,
    ShieldCheck,
    Sparkles,
    Wrench,
  } from 'lucide-svelte';
  import type { AiInteractionMode, CoachLearningStep } from '$lib/studio/domain';
  import type { RightDrawerTab, StudioWorkspaceStore } from '$lib/studio/workspace.svelte';

  let { store }: { store: StudioWorkspaceStore } = $props();

  let semanticDraft = $state('');
  let practiceDiagnosticNote = $state<string | null>(null);

  const tabs: { id: RightDrawerTab; label: string }[] = [
    { id: 'ai-co-editor', label: 'AI Co-Editor' },
    { id: 'coach', label: 'Coach' },
    { id: 'skills', label: 'Skills (17)' },
    { id: 'proposal-inspector', label: 'Proposal' },
    { id: 'session-inspector', label: 'Session' },
    { id: 'dependency-radar', label: 'Deps' },
  ];

  const aiModes: { id: AiInteractionMode; label: string; desc: string }[] = [
    {
      id: 'advise',
      label: 'Advise',
      desc: 'Contextual creative & technical critique only; zero document mutation.',
    },
    {
      id: 'plan',
      label: 'Plan',
      desc: 'Compiles structured ExecutionProposals with impact & risk preview.',
    },
    {
      id: 'teach',
      label: 'Teach',
      desc: 'Guided step-by-step practice via Creative Coach without unrequested changes.',
    },
    {
      id: 'execute',
      label: 'Execute',
      desc: 'Prepares CIB command preflight; still requires explicit Stage 2 authorization.',
    },
  ];

  const coachSteps: { id: CoachLearningStep; label: string }[] = [
    { id: 'explain', label: '1. Explain' },
    { id: 'guide', label: '2. Guide' },
    { id: 'demonstrate', label: '3. Demo' },
    { id: 'observe', label: '4. Observe' },
    { id: 'diagnose', label: '5. Diagnose' },
    { id: 'offer-assistance', label: '6. Assist' },
    { id: 'review-result', label: '7. Review' },
  ];

  let sceneRecommendations = $derived(
    store.data.recommendations.filter(
      (r) => !store.activeScene || r.sceneRef.entityId === store.activeScene.id,
    ),
  );

  function submitSemanticIntent() {
    if (!semanticDraft.trim()) return;
    store.createSemanticProposalFromIntent(semanticDraft);
    semanticDraft = '';
    store.rightTab = 'proposal-inspector';
  }

  function simulateFailedPracticeAttempt() {
    const topic = store.selectedCoachTopic;
    store.coachStep = 'diagnose';
    practiceDiagnosticNote = `${topic.practiceDiagnosticHint} (Document revision remains untouched at ${store.latestDocumentSnapshot?.revisionId ?? 'v0.27'}; zero unauthorized mutations dispatched.)`;
    store.notify(
      'info',
      'Simulated failed student practice attempt: Creative Coach diagnosed pacing drift without mutating external document state.',
    );
  }
</script>

<div class="st-rail-tabs" role="tablist" aria-label="Studio contextual inspector tabs">
  {#each tabs as tab (tab.id)}
    <button
      type="button"
      role="tab"
      aria-selected={store.rightTab === tab.id}
      class:active={store.rightTab === tab.id}
      onclick={() => (store.rightTab = tab.id)}
    >
      {tab.label}
    </button>
  {/each}
</div>

<div class="st-rail-scroll">
  {#if store.rightTab === 'ai-co-editor'}
    <div class="st-card-elevated space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="inline-flex items-center gap-1.5 text-[11px] font-bold text-purple-200">
          <Bot size={14} class="text-purple-400" />
          <span>AI Co-Editor · Bounded Council</span>
        </span>
        <a
          href="/ai-system"
          class="inline-flex items-center gap-1 text-[9.5px] text-sky-300 hover:underline"
        >
          <span>AI System</span>
          <ExternalLink size={10} />
        </a>
      </div>

      <div class="grid grid-cols-4 gap-1">
        {#each aiModes as mode (mode.id)}
          <button
            type="button"
            class="st-btn {store.aiMode === mode.id ? 'ai' : ''}"
            onclick={() => {
              store.aiMode = mode.id;
              if (mode.id === 'teach') store.rightTab = 'coach';
            }}
          >
            {mode.label}
          </button>
        {/each}
      </div>
      <p class="text-[9.5px] text-slate-400">
        {aiModes.find((m) => m.id === store.aiMode)?.desc}
      </p>
    </div>

    <div class="st-card space-y-2">
      <div class="flex items-center justify-between">
        <span class="text-[10.5px] font-semibold text-teal-300">
          Semantic Creative Intent → Proposal
        </span>
        <span class="st-badge ai">No Raw Prompt Dispatch</span>
      </div>
      <label class="block">
        <span class="sr-only">Semantic creative intent</span>
        <textarea
          rows="2"
          class="st-textarea w-full"
          placeholder="e.g., Tighten opening pause by 6 frames while preserving warm SC-02 grade..."
          bind:value={semanticDraft}></textarea>
      </label>
      <button
        type="button"
        class="st-btn primary w-full"
        disabled={!semanticDraft.trim()}
        onclick={submitSemanticIntent}
      >
        <Sparkles size={12} />
        <span>Compile Structured Proposal</span>
      </button>
    </div>

    <div class="space-y-2">
      <div class="flex items-center justify-between text-[10px] text-slate-400">
        <span>Bounded Specialist Recommendations ({sceneRecommendations.length})</span>
        <span class="st-badge">Deterministic Coordinator</span>
      </div>

      {#each sceneRecommendations as rec (rec.id)}
        {@const spec = store.specialists.find((s) => s.id === rec.specialistId)}
        <div class="st-card space-y-1.5">
          <div class="flex items-center justify-between gap-1.5">
            <span class="text-[10px] font-bold text-purple-300">
              {spec?.name ?? rec.specialistId}
            </span>
            <span class="st-badge">{rec.verificationState}</span>
          </div>
          <p class="text-[10.5px] font-semibold text-slate-100">{rec.title}</p>
          <p class="text-[9.5px] text-slate-300">{rec.rationale}</p>
          <div
            class="flex flex-wrap items-center justify-between gap-1 pt-1 text-[9px] text-slate-400"
          >
            <span>Cap: <code class="text-teal-300">{rec.requiredCapabilityId}</code></span>
            <span>Risk: {rec.riskClass}</span>
          </div>
          {#if rec.linkedProposalId}
            <button
              type="button"
              class="st-btn w-full"
              onclick={() => {
                store.selectedProposalId = rec.linkedProposalId!;
                store.rightTab = 'proposal-inspector';
              }}
            >
              Inspect Linked Proposal ({rec.linkedProposalId})
            </button>
          {/if}
        </div>
      {/each}
    </div>
  {:else if store.rightTab === 'coach'}
    {@const topic = store.selectedCoachTopic}
    <div class="st-card-elevated space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-200">
          <GraduationCap size={14} class="text-amber-400" />
          <span>Creative Coach · Guided Learning</span>
        </span>
        <span class="st-badge sim">Zero Auto-Mutation</span>
      </div>

      <label class="block">
        <span class="sr-only">Select Creative Coach topic</span>
        <select
          class="st-select w-full"
          aria-label="Creative Coach learning topic"
          value={store.selectedCoachTopicId}
          onchange={(e) => {
            store.selectedCoachTopicId = e.currentTarget.value;
            practiceDiagnosticNote = null;
          }}
        >
          {#each store.coachTopics as t (t.id)}
            <option value={t.id}>{t.title}</option>
          {/each}
        </select>
      </label>

      <div class="flex flex-wrap gap-1">
        {#each coachSteps as st (st.id)}
          <button
            type="button"
            class="st-btn {store.coachStep === st.id ? 'ai' : ''}"
            onclick={() => (store.coachStep = st.id)}
          >
            {st.label}
          </button>
        {/each}
      </div>
    </div>

    <div class="st-card space-y-2 text-[10px]">
      <div class="flex items-center justify-between">
        <strong class="text-slate-100">{topic.title}</strong>
        <span class="st-badge info">Step: {store.coachStep}</span>
      </div>
      <p class="text-slate-300"><strong>Goal:</strong> {topic.goal}</p>
      <p class="text-slate-300">
        <strong>Why Current Cut Drifts:</strong>
        {topic.whyCurrentFeelsSlowOrFlat}
      </p>
      <p class="text-teal-300"><strong>Technique:</strong> {topic.proposedTechnique}</p>
      <p class="text-slate-400"><strong>Principle:</strong> {topic.creativePrinciple}</p>

      <div class="rounded border border-slate-700/70 bg-slate-900/60 p-2">
        <strong class="block text-[9.5px] text-sky-300">External Editor Practice Steps:</strong>
        <ol class="mt-1 list-decimal space-y-1 pl-4 text-[9.5px] text-slate-300">
          {#each topic.normalExternalWorkflowSteps as step (step)}
            <li>{step}</li>
          {/each}
        </ol>
      </div>

      <p class="text-[9.5px] text-slate-300">
        <strong>Inspect Afterward:</strong>
        {topic.whatToInspectAfterward}
      </p>

      {#if practiceDiagnosticNote}
        <div
          class="rounded border border-amber-400/50 bg-amber-950/30 p-2 text-[9.5px] text-amber-200"
          data-coach-diagnostic="true"
        >
          <strong>Coach Diagnostic Feedback:</strong>
          {practiceDiagnosticNote}
        </div>
      {/if}

      <div class="flex flex-col gap-1.5 pt-1">
        <button type="button" class="st-btn" onclick={simulateFailedPracticeAttempt}>
          <BookOpen size={12} />
          <span>Simulate Failed Practice Attempt (Safe Diagnostic)</span>
        </button>
        <button
          type="button"
          class="st-btn primary"
          onclick={() => {
            store.coachStep = 'offer-assistance';
            store.rightTab = 'proposal-inspector';
          }}
        >
          <ShieldCheck size={12} />
          <span>Offer Governed Proposal Assistance</span>
        </button>
      </div>
    </div>
  {:else if store.rightTab === 'skills'}
    <div class="st-card-elevated space-y-1.5">
      <div class="flex items-center justify-between">
        <span class="inline-flex items-center gap-1.5 text-[11px] font-bold text-teal-300">
          <Wrench size={13} />
          <span>Skills Map Bridge</span>
        </span>
        <a href="/ai-system" class="text-[9.5px] text-sky-300 hover:underline"
          >Canonical Registry →</a
        >
      </div>
      <p class="text-[9.5px] text-slate-300">
        Snapshot ({store.skillsSnapshotMeta.generated}):
        <strong>{store.skillsSnapshotMeta.totalSkills}</strong>
        skills · <strong>{store.skillsSnapshotMeta.lifecycleStages}</strong> stages ·
        <strong>{store.skillsSnapshotMeta.totalScripts}</strong>
        scripts · <strong>{store.skillsSnapshotMeta.supportingFilesCount}</strong> files ·
        <strong>{store.skillsSnapshotMeta.totalFindings}</strong>
        findings · <strong>{store.skillsSnapshotMeta.reportedAverageQuality}</strong> reported avg quality
        (not runtime verification).
      </p>
    </div>

    <div class="st-card space-y-1.5">
      <strong class="text-[10.5px] text-amber-300">
        video-editor-handoff-skill ({store.handoffScripts.length} Script Roles · Fixture Only)
      </strong>
      <div class="max-h-40 space-y-1 overflow-y-auto pr-1 text-[9px]">
        {#each store.handoffScripts as sc (sc.scriptName)}
          <div class="rounded bg-slate-900/70 px-2 py-1">
            <code class="text-teal-300">{sc.scriptName}</code>
            <p class="text-slate-400">{sc.fixtureOutputRole}</p>
          </div>
        {/each}
      </div>
    </div>

    <div class="space-y-1.5">
      <span class="text-[10px] font-semibold text-slate-300">
        17 Studio-Relevant Skill Passports
      </span>
      {#each store.skillPassports as sp (sp.requestedId)}
        <div class="st-card space-y-1 text-[9.5px]">
          <div class="flex items-center justify-between gap-1">
            <strong class="font-mono text-slate-100">{sp.registryId}</strong>
            <span class="st-badge sim">{sp.verificationState}</span>
          </div>
          <p class="line-clamp-2 text-slate-400">{sp.description}</p>
          <div class="flex flex-wrap gap-1.5 text-[8.5px] text-slate-300">
            <span>Stage: {sp.lifecycleStage}</span>
            <span>· Scripts: {sp.scriptCount}</span>
            <span>· Quality: {sp.qualityScore}</span>
          </div>
        </div>
      {/each}
    </div>
  {:else if store.rightTab === 'proposal-inspector'}
    {#if store.selectedProposal}
      {@const prop = store.selectedProposal}
      <div class="st-card-elevated space-y-2 text-[10px]">
        <div class="flex items-center justify-between gap-2">
          <strong class="text-slate-100">{prop.title}</strong>
          <span
            class="st-badge {prop.status === 'approved'
              ? 'ok'
              : prop.status === 'blocked' || prop.status === 'stale'
                ? 'err'
                : 'info'}"
          >
            {prop.status}
          </span>
        </div>
        <p class="text-slate-300">{prop.rationale}</p>
        <div class="grid grid-cols-2 gap-1.5 text-[9.5px] text-slate-300">
          <div>Origin: <strong>{prop.origin}</strong></div>
          <div>Risk: <strong>{prop.riskClass}</strong></div>
          <div>
            Provider: <strong class="font-mono text-teal-300">{prop.proposedProviderId}</strong>
          </div>
          <div>
            Base Rev: <strong class="font-mono text-amber-300">{prop.baseDocumentRevisionId}</strong
            >
          </div>
        </div>
      </div>

      {#if store.selectedProposalPreview}
        <div class="st-card space-y-1.5 text-[9.5px]">
          <strong class="text-sky-300">{store.selectedProposalPreview.label}</strong>
          {#each store.selectedProposalPreview.operationSummaries as ch (ch)}
            <p class="text-slate-300">• {ch}</p>
          {/each}
        </div>
      {/if}

      {#if store.selectedProposalValidation}
        <div class="st-card space-y-1.5 text-[9.5px]">
          <div class="flex items-center gap-1.5 font-semibold">
            {#if store.selectedProposalValidation.valid}
              <CheckCircle2 size={13} class="text-emerald-400" />
              <span class="text-emerald-300">Proposal Contract Valid</span>
            {:else}
              <AlertTriangle size={13} class="text-rose-400" />
              <span class="text-rose-300">Proposal Blocked / Stale</span>
            {/if}
          </div>
          {#each store.selectedProposalValidation.errors as b (b)}
            <p class="text-rose-300">✕ {b}</p>
          {/each}
        </div>
      {/if}

      <div class="flex flex-col gap-1.5">
        {#if prop.status === 'stale'}
          <button
            type="button"
            class="st-btn"
            onclick={() => store.rebaseProposalToLatestRevision(prop.id)}
          >
            <RefreshCw size={12} />
            <span>Rebase Proposal onto {store.latestDocumentSnapshot?.revisionId}</span>
          </button>
        {/if}
        <button type="button" class="st-btn" onclick={() => store.acceptProposalPlan(prop.id)}>
          Stage 1: Accept Creative Plan Only
        </button>
        <button
          type="button"
          class="st-btn primary"
          onclick={() => (store.authorizationDialogOpen = true)}
        >
          <ShieldCheck size={12} />
          <span>Stage 2: Authorize &amp; Execute via CIB</span>
        </button>
      </div>
    {/if}
  {:else if store.rightTab === 'session-inspector'}
    <div class="st-card-elevated space-y-2 text-[10px]">
      <strong class="text-slate-100">Separated CIB Truth Layers</strong>
      <div class="space-y-1.5 text-[9.5px]">
        <div class="flex justify-between">
          <span class="text-slate-400">1. Session Connection:</span>
          <span class="font-mono text-teal-300">{store.activeSession?.state ?? 'disconnected'}</span
          >
        </div>
        <div class="flex justify-between">
          <span class="text-slate-400">2. Bound Document:</span>
          <span class="font-mono text-sky-300">{store.activeBinding?.title ?? 'none'}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-slate-400">3. Single-Writer Mode:</span>
          <span
            class="font-mono {store.ownershipStatus.eligible
              ? 'text-emerald-300'
              : 'text-rose-300'}"
          >
            {store.ownershipStatus.mode}
          </span>
        </div>
        <div class="flex justify-between">
          <span class="text-slate-400">4. Observed Revision:</span>
          <span class="font-mono text-amber-300"
            >{store.latestDocumentSnapshot?.revisionId ?? 'unknown'}</span
          >
        </div>
        <div class="flex justify-between">
          <span class="text-slate-400">5. Capability Snapshot:</span>
          <span class="font-mono">{store.activeCapabilitySnapshot?.id ?? 'none'}</span>
        </div>
      </div>
      <p class="text-[9.5px] text-slate-400">{store.ownershipStatus.reason}</p>
    </div>

    <div class="st-card space-y-2">
      <strong class="block text-[10px] text-amber-300">Safety &amp; Concurrency Simulators</strong>
      <button
        type="button"
        class="st-btn danger w-full"
        onclick={() => store.simulateSingleWriterConflict()}
      >
        <Lock size={12} />
        <span>Simulate Single-Writer Conflict</span>
      </button>
      <button
        type="button"
        class="st-btn w-full"
        onclick={() => store.resolveSingleWriterConflict()}
      >
        Resolve Exclusive Writer Ownership
      </button>
      <button
        type="button"
        class="st-btn w-full"
        onclick={() => store.simulateExternalDocumentRevisionBump()}
      >
        <RefreshCw size={12} />
        <span>Simulate External Revision Bump</span>
      </button>
    </div>
  {:else}
    <div class="st-card-elevated space-y-2 text-[10px]">
      <div class="flex items-center justify-between">
        <span class="inline-flex items-center gap-1.5 font-bold text-amber-300">
          <GitBranch size={13} />
          <span>Selective Dependency Radar</span>
        </span>
        <span class="st-badge info">Targeted Invalidation</span>
      </div>
      <p class="text-[9.5px] text-slate-300">
        Upstream Script, Storyboard, Shot, Asset, or Creative Graph revisions invalidate ONLY
        dependent scenes, proposals, authorizations, and candidate artifacts.
      </p>
      <button
        type="button"
        class="st-btn w-full"
        onclick={() => store.simulateUpstreamScriptBlockChange()}
      >
        Simulate Script Block BLK-03-01 Change
      </button>
    </div>

    {#if store.lastDependencyImpact}
      {@const imp = store.lastDependencyImpact}
      <div class="st-card space-y-1.5 text-[9.5px]" data-dependency-impact="true">
        <div>
          <strong class="text-amber-300">Affected Scenes:</strong>
          <span class="font-mono text-slate-100"> {imp.affectedSceneIds.join(', ') || 'None'}</span>
        </div>
        <div>
          <strong class="text-emerald-300">Unaffected Scenes (Preserved):</strong>
          <span class="font-mono text-slate-100"> {imp.unaffectedSceneIds.join(', ')}</span>
        </div>
        <div>
          <strong class="text-rose-300">Stale Proposals ({imp.staleProposalIds.length}):</strong>
          <span class="font-mono text-slate-300"> {imp.staleProposalIds.join(', ') || 'None'}</span>
        </div>
        <div>
          <strong class="text-rose-300">Stale Candidates ({imp.staleCandidateIds.length}):</strong>
          <span class="font-mono text-slate-300">
            {imp.staleCandidateIds.join(', ') || 'None'}</span
          >
        </div>
      </div>
    {/if}
  {/if}
</div>
