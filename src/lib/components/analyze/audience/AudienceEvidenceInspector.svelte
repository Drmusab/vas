<script lang="ts">
  import { AlertTriangle, Bot, CheckCircle2, FileCheck2, Scale, Send, Users } from 'lucide-svelte';
  import type { AudienceHandoffProposal, AudienceReviewStatus } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  const handoffTargets: readonly {
    id: AudienceHandoffProposal['targetModule'];
    label: string;
  }[] = [
    { id: 'experiments', label: 'Experiments' },
    { id: 'strategy', label: 'Strategy' },
    { id: 'idea-lab', label: 'Idea Lab' },
    { id: 'series-studio', label: 'Series Studio' },
    { id: 'channels', label: 'Channels' },
    { id: 'opportunities', label: 'Opportunities' },
    { id: 'learning', label: 'Learning' },
    { id: 'research-lab', label: 'Research Lab' },
    { id: 'studio', label: 'Studio' },
  ];

  const reviewStatuses: readonly AudienceReviewStatus[] = [
    'reviewed',
    'under-review',
    'draft',
    'rejected',
  ];

  let showAllSpecialists = $state(false);
</script>

<div class="space-y-2.5" aria-label="Audience V17 Evidence Inspector and Handoff Bridge">
  <!-- Selected Audience Finding & Sample Denominator Passport -->
  {#if store.selectedAudienceFinding}
    {@const fnd = store.selectedAudienceFinding}
    <section class="an-card-elevated space-y-2 text-[9.5px]">
      <div class="flex items-center justify-between gap-1.5">
        <span class="inline-flex items-center gap-1 text-[10.5px] font-bold text-teal-200">
          <FileCheck2 size={13} class="text-teal-400" />
          <span>Audience Evidence Inspector</span>
        </span>
        <span
          class="an-badge {fnd.reviewStatus === 'reviewed'
            ? 'pos'
            : fnd.reviewStatus === 'stale'
              ? 'crit'
              : 'comp'}"
        >
          {fnd.reviewStatus}
        </span>
      </div>

      <label class="flex flex-col gap-0.5 text-slate-400">
        <span class="text-[8.5px] font-semibold uppercase">Inspect Finding</span>
        <select
          class="an-select"
          aria-label="Select Audience V17 finding in inspector"
          value={fnd.id}
          onchange={(e) => store.selectAudienceFinding(e.currentTarget.value)}
        >
          {#each store.workspaceAudienceFindings as item (item.id)}
            <option value={item.id}>
              [{item.reviewStatus}] {item.title}
            </option>
          {/each}
        </select>
      </label>

      <div
        class="grid grid-cols-3 gap-1.5 rounded border border-slate-800 bg-slate-950/70 p-1.5 text-center"
      >
        <div>
          <div class="text-[8px] text-slate-400 uppercase">Numerator</div>
          <div class="font-mono text-[10.5px] font-bold text-slate-100">
            {fnd.numerator !== undefined && fnd.numerator !== null
              ? fnd.numerator.toLocaleString()
              : '—'}
          </div>
        </div>
        <div>
          <div class="text-[8px] text-slate-400 uppercase">Denominator</div>
          <div class="font-mono text-[10.5px] font-bold text-teal-300">
            {fnd.denominator !== undefined && fnd.denominator !== null
              ? fnd.denominator.toLocaleString()
              : (fnd.sampleSize?.toLocaleString() ?? '—')}
          </div>
        </div>
        <div>
          <div class="text-[8px] text-slate-400 uppercase">Evidence</div>
          <div class="font-mono text-[10.5px] font-bold text-sky-300">{fnd.evidenceStatus}</div>
        </div>
      </div>

      <div class="space-y-1">
        <p class="text-slate-100">
          <strong class="text-teal-300">1. Measured / Expressed Observation:</strong>
          {fnd.observation}
        </p>
        {#if fnd.interpretation}
          <p class="text-slate-300">
            <strong class="text-sky-300">2. Bounded Interpretation:</strong>
            {fnd.interpretation}
          </p>
        {/if}
        <div>
          <strong class="text-amber-300">3. Alternative Explanations:</strong>
          <ul class="mt-0.5 list-disc space-y-0.5 pl-4 text-slate-300">
            {#each fnd.alternativeExplanations as alt (alt)}
              <li>{alt}</li>
            {/each}
          </ul>
        </div>
        <div class="rounded border border-amber-500/35 bg-amber-950/20 p-1.5 text-amber-100">
          <strong class="inline-flex items-center gap-1 text-amber-300">
            <Scale size={10} />
            <span>Population &amp; Silent-Majority Guard:</span>
          </strong>
          <p class="mt-0.5">{fnd.populationLimitations[0]}</p>
        </div>
      </div>

      <!-- Human Review Governance -->
      <div class="space-y-1 border-t border-slate-800/80 pt-1.5">
        <span class="block text-[8.5px] font-semibold text-slate-400 uppercase">
          Human Review Status Override
        </span>
        <div class="flex flex-wrap gap-1">
          {#each reviewStatuses as st (st)}
            <button
              type="button"
              class="an-btn {fnd.reviewStatus === st ? 'primary' : ''}"
              onclick={() => store.updateAudienceFindingReview(fnd.id, st)}
            >
              {st}
            </button>
          {/each}
        </div>
      </div>
    </section>

    <!-- Approval-Gated Evidence-to-Action Bridge (9 Destinations — Section 28) -->
    <section
      class="an-card space-y-2 text-[9.5px]"
      aria-label="Audience V17 Evidence-to-Action Bridge"
    >
      <div class="flex items-center justify-between gap-1">
        <strong class="inline-flex items-center gap-1 text-[10.5px] text-slate-100">
          <Send size={12} class="text-sky-400" />
          <span>Evidence-to-Action Bridge (9 Destinations)</span>
        </strong>
        <span class="an-badge pos">Approval Required</span>
      </div>
      <p class="text-[9px] text-slate-400">
        Prepares a local read-only handoff proposal with full evidence &amp; sample limits. Never
        mutates Strategy, Channels, Studio, or Learning automatically.
      </p>

      {#if fnd.reviewStatus === 'stale' || fnd.reviewStatus === 'rejected'}
        <div class="rounded border border-rose-500/40 bg-rose-950/25 p-1.5 text-rose-200">
          <AlertTriangle size={11} class="mr-1 inline text-rose-400" />
          Handoff blocked while finding status is <code>{fnd.reviewStatus}</code>. Re-evaluate
          against current definitions first.
        </div>
      {/if}

      <div class="grid grid-cols-3 gap-1">
        {#each handoffTargets as tgt (tgt.id)}
          <button
            type="button"
            data-audience-bridge={tgt.id}
            class="an-btn justify-center text-[9px] {fnd.proposedDestination === tgt.id
              ? 'primary'
              : ''}"
            onclick={() => store.createAudienceBridgeProposal(tgt.id)}
          >
            {tgt.label}
          </button>
        {/each}
      </div>

      {#if store.workspaceAudienceHandoffs.length > 0}
        <div class="space-y-1 border-t border-slate-800/80 pt-1.5">
          <span class="text-[8.5px] font-semibold text-slate-400 uppercase">
            Audience Handoff Drafts ({store.workspaceAudienceHandoffs.length})
          </span>
          {#each store.workspaceAudienceHandoffs.slice(0, 3) as hp (hp.id)}
            <div class="rounded border border-slate-800 bg-slate-950/60 p-1.5">
              <div class="flex items-center justify-between gap-1">
                <strong class="text-sky-300">→ {hp.targetModule}</strong>
                <span class="an-badge comp">{hp.status}</span>
              </div>
              <p class="mt-0.5 text-slate-300">{hp.summary}</p>
              {#if hp.status === 'draft'}
                <button
                  type="button"
                  class="an-btn primary mt-1 w-full justify-center"
                  onclick={() => store.approveAudienceHandoffPreview(hp.id)}
                >
                  <CheckCircle2 size={10} />
                  <span>Approve Read-Only Preview</span>
                </button>
              {/if}
            </div>
          {/each}
        </div>
      {/if}
    </section>
  {/if}

  <!-- Focused Cohort Passport -->
  {#if store.selectedV17Segment}
    {@const seg = store.selectedV17Segment}
    <section class="an-card space-y-1.5 text-[9.5px]">
      <div class="flex items-center justify-between gap-1">
        <strong class="inline-flex items-center gap-1 text-slate-100">
          <Users size={12} class="text-teal-400" />
          <span>Cohort Passport: {seg.label}</span>
        </strong>
        <code class="text-[8.5px] text-teal-300">{seg.definitionVersion}</code>
      </div>
      <p class="text-slate-300">{seg.description}</p>
      <div class="text-[9px] text-slate-400">
        Overlap: <code class="text-sky-300">{seg.overlapState}</code> · Unit:
        <code>{seg.measurementUnit}</code>
      </div>
      <p class="text-[9px] text-amber-200">{seg.limitations[0]}</p>
    </section>
  {/if}

  <!-- Bounded AI Audience Council (MVP 3 Default + Expandable to 9 Specialists — Section 25) -->
  <section class="an-card space-y-2 text-[9.5px]" aria-label="AI Audience Analyst Council">
    <div class="flex items-center justify-between gap-1">
      <strong class="inline-flex items-center gap-1 text-[10.5px] text-purple-200">
        <Bot size={13} class="text-purple-400" />
        <span>AI Audience Council ({store.activeAudienceCouncil.length}/9 Active)</span>
      </strong>
      <button
        type="button"
        class="an-btn text-[8.5px]"
        onclick={() => {
          showAllSpecialists = !showAllSpecialists;
          store.activeExtraAudienceCouncilIds = showAllSpecialists
            ? store.audienceCouncilProfiles.filter((s) => !s.mvpDefault).map((s) => s.id)
            : [];
        }}
      >
        {showAllSpecialists ? 'MVP 3 Only' : 'Expand All 9'}
      </button>
    </div>
    <p class="text-[8.5px] text-slate-400">
      Simulated multi-role synthesis — deterministic TypeScript owns all counts, shares, and
      affinity math.
    </p>

    <div class="space-y-1.5">
      {#each store.activeAudienceCouncil as sp (sp.id)}
        <div class="rounded border border-slate-800 bg-slate-950/65 p-1.5">
          <div class="flex items-center justify-between gap-1">
            <strong class="text-purple-300">{sp.name}</strong>
            <span class="an-badge {sp.mvpDefault ? 'pos' : 'ai'}">
              {sp.mvpDefault ? 'MVP Default' : 'Specialist'}
            </span>
          </div>
          <p class="mt-0.5 text-slate-300">{sp.simulatedAssessment}</p>
        </div>
      {/each}
    </div>
  </section>
</div>
