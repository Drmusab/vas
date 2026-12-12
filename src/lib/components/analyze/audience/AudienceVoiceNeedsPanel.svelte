<script lang="ts">
  import {
    AlertTriangle,
    CheckCircle2,
    Dna,
    Globe,
    HelpCircle,
    MessageSquare,
    Search,
    Send,
    Tag,
  } from 'lucide-svelte';
  import type { AudienceFeedbackKind, AudienceJobCategory, ID } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let {
    store,
    compactPreview = false,
  }: {
    store: AnalyzeWorkspaceStore;
    compactPreview?: boolean;
  } = $props();

  let editingFeedbackId = $state<ID | null>(null);
  let draftKind = $state<AudienceFeedbackKind>('practical-need');
  let draftJob = $state<AudienceJobCategory>('apply');
  let draftRationale = $state<string>('');
  let draftTranslationByFeedback = $state<Record<string, string>>({});

  const feedbackKindOptions: readonly AudienceFeedbackKind[] = [
    'practical-need',
    'clarification-request',
    'question',
    'continuation-request',
    'preference',
    'expectation-mismatch',
    'correction',
    'disagreement',
    'appreciation',
    'accessibility',
  ];

  const jobOptions: readonly AudienceJobCategory[] = [
    'understand',
    'learn',
    'apply',
    'explore',
    'evaluate',
    'connect',
    'experience',
    'verify',
  ];
</script>

<div class="space-y-3" aria-label="Voice of Audience and Jobs-to-be-Done Needs Intelligence">
  <!-- Voice of Audience Workbench -->
  <section class="an-card space-y-3" aria-label="Voice of Audience feedback themes and excerpts">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
          <MessageSquare size={14} class="text-purple-400" />
          <span>
            Voice of Audience — Sampled Feedback Intelligence (420 Eligible Items · 18 Publications)
          </span>
        </h3>
        <p class="text-[9.5px] text-slate-400">
          Sample-denominator rule:
          <strong class="text-amber-200">
            20.5% (86/420) means 20.5% of sampled comments — NEVER 20.5% of all 100,000 monthly
            viewers.
          </strong>
          Multi-label themes may exceed 100% in sum; never rendered as a donut chart.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        {#if store.deduplicatedV17FeedbackMeta.removedDuplicateCount > 0}
          <span class="an-badge comp" data-duplicates-collapsed="true">
            Collapsed {store.deduplicatedV17FeedbackMeta.removedDuplicateCount} duplicate cross-post(s)
          </span>
        {/if}
        <span class="an-badge ai">Redacted · Multilingual (EN / MSA / Iraqi / AR–EN)</span>
      </div>
    </div>

    {#if !compactPreview}
      <div
        class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2"
      >
        <div class="flex flex-wrap items-center gap-1" role="tablist" aria-label="Voice view tabs">
          <button
            type="button"
            role="tab"
            aria-selected={store.voiceViewTab === 'themes'}
            class="an-btn {store.voiceViewTab === 'themes' ? 'primary' : ''}"
            onclick={() => (store.voiceViewTab = 'themes')}
          >
            Theme Prevalence ({store.activeVoiceThemesWithPrevalence.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={store.voiceViewTab === 'excerpts'}
            class="an-btn {store.voiceViewTab === 'excerpts' ? 'primary' : ''}"
            onclick={() => (store.voiceViewTab = 'excerpts')}
          >
            Multilingual Excerpts &amp; Review ({store.filteredV17Feedback.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={store.voiceViewTab === 'questions'}
            class="an-btn {store.voiceViewTab === 'questions' ? 'primary' : ''}"
            onclick={() => (store.voiceViewTab = 'questions')}
          >
            Recurring Question Registry ({store.workspaceRecurringQuestions.length})
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 text-[10px]">
          <Globe size={12} class="text-sky-400" />
          <select
            class="an-select"
            aria-label="Filter feedback excerpts by language or dialect"
            value={store.voiceLanguageFilter}
            onchange={(e) => {
              store.voiceLanguageFilter = e.currentTarget.value as
                'all' | 'en' | 'ar' | 'code-switched';
              store.voiceViewTab = 'excerpts';
            }}
          >
            <option value="all">All Languages &amp; Dialects</option>
            <option value="en">English (`en`)</option>
            <option value="ar">Arabic (`ar-msa` &amp; `ar-iraqi`)</option>
            <option value="code-switched">AR–EN Code-Switched</option>
          </select>

          <label class="relative inline-flex items-center">
            <Search size={11} class="pointer-events-none absolute left-2 text-slate-400" />
            <input
              type="search"
              placeholder="Search redacted excerpts..."
              aria-label="Search redacted audience feedback excerpts"
              class="rounded border border-slate-700/80 bg-slate-900/80 py-1 pr-2 pl-6 text-[10px] text-slate-100"
              value={store.voiceSearchQuery}
              oninput={(e) => {
                store.voiceSearchQuery = e.currentTarget.value;
                store.voiceViewTab = 'excerpts';
              }}
            />
          </label>
        </div>
      </div>
    {/if}

    {#if compactPreview || store.voiceViewTab === 'themes'}
      <div class="grid grid-cols-1 gap-2.5 lg:grid-cols-5">
        {#each store.activeVoiceThemesWithPrevalence as entry (entry.theme.id)}
          {@const pct =
            entry.prevalence.status === 'ok'
              ? entry.prevalence.value.prevalenceAmongSampledCommentsPct
              : null}
          <article
            class="an-card-elevated flex flex-col justify-between space-y-2 text-[10px] {store.selectedVoiceThemeId ===
            entry.theme.id
              ? 'ring-1 ring-purple-400/70'
              : ''}"
          >
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-1">
                <span class="an-badge comp">{entry.theme.primaryJob}</span>
                <span class="font-mono font-bold text-teal-300">
                  {pct !== null
                    ? `${pct}% (${entry.theme.matchingFeedbackCount}/${entry.theme.eligibleSampledComments})`
                    : 'Unavailable'}
                </span>
              </div>
              <button
                type="button"
                class="text-left font-bold text-slate-100 hover:text-purple-300"
                onclick={() => {
                  store.selectedVoiceThemeId = entry.theme.id;
                  if (compactPreview) {
                    store.audienceWorkbenchMode = 'voice-needs';
                  }
                }}
              >
                {entry.theme.label}
              </button>
              {#if pct !== null}
                <div class="h-1.5 w-full overflow-hidden rounded bg-slate-900">
                  <div
                    class="h-full bg-purple-400"
                    style={`width: ${Math.min(100, pct * 3)}%`}
                  ></div>
                </div>
              {/if}
              <p class="text-[9px] text-slate-400">
                {entry.theme.distinctCommenterCount ?? '—'} commenters · {entry.theme
                  .publicationsRepresentedCount} publications
              </p>
              <p class="text-[9px] text-amber-200/90">{entry.theme.limitations[0]}</p>
            </div>
          </article>
        {/each}
      </div>
    {:else if store.voiceViewTab === 'excerpts'}
      <div class="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
        {#each store.filteredV17Feedback as item (item.feedback.id)}
          <article
            class="an-card-elevated space-y-2 text-[10px]"
            data-feedback-id={item.feedback.id}
          >
            <div class="flex flex-wrap items-center justify-between gap-1.5">
              <div class="flex flex-wrap items-center gap-1">
                <span class="an-badge pos">{item.feedback.privacyState}</span>
                <span class="an-badge comp">
                  Lang: {item.feedback.language} ({item.feedback.languageLabel})
                </span>
                {#if item.feedback.ambiguityFlags.length > 0}
                  <span class="an-badge crit">
                    <AlertTriangle size={10} />
                    <span>Ambiguity: {item.feedback.ambiguityFlags.join(', ')}</span>
                  </span>
                {/if}
              </div>
              <code class="text-[9px] text-slate-400">{item.feedback.id}</code>
            </div>

            <!-- Original Text Preserved with dir="auto" for RTL Arabic / Dialectal / Code-Switched Integrity -->
            <blockquote
              dir="auto"
              class="rounded border-l-2 border-purple-400/70 bg-slate-950/75 px-2.5 py-1.5 text-[10.5px] text-slate-100"
            >
              {item.feedback.redactedExcerpt}
            </blockquote>

            <!-- Non-Destructive Translation Layer -->
            {#if item.feedback.language !== 'en'}
              <div class="rounded border border-slate-800 bg-slate-900/60 p-2 text-[9.5px]">
                {#if item.translation}
                  <div class="flex items-center justify-between gap-1">
                    <strong class="text-sky-300">English Translation (Original Preserved):</strong>
                    <span
                      class="an-badge {item.translation.meaningPreservationStatus === 'verified'
                        ? 'pos'
                        : 'sim'}"
                    >
                      {item.translation.meaningPreservationStatus}
                    </span>
                  </div>
                  <p class="mt-0.5 text-slate-200">{item.translation.translatedText}</p>
                {:else}
                  <div class="space-y-1.5">
                    <span class="text-amber-300">
                      Translation status: Missing — original Arabic excerpt preserved without
                      machine fabrication.
                    </span>
                    <div class="flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder="Add human-verified English translation..."
                        aria-label={`Add verified translation for ${item.feedback.id}`}
                        class="flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[9.5px] text-slate-100"
                        value={draftTranslationByFeedback[item.feedback.id] ?? ''}
                        oninput={(e) =>
                          (draftTranslationByFeedback = {
                            ...draftTranslationByFeedback,
                            [item.feedback.id]: e.currentTarget.value,
                          })}
                      />
                      <button
                        type="button"
                        class="an-btn primary"
                        onclick={() =>
                          store.verifyFeedbackTranslation(
                            item.feedback.id,
                            draftTranslationByFeedback[item.feedback.id] ||
                              'Could you share the raw radar dataset paper links for independent verification?',
                          )}
                      >
                        Verify Translation
                      </button>
                    </div>
                  </div>
                {/if}
              </div>
            {/if}

            <!-- Multi-Label Classification & Non-Destructive Human Correction -->
            <div
              class="flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-800/70 pt-1.5"
            >
              <div class="flex flex-wrap items-center gap-1">
                <Tag size={10} class="text-teal-400" />
                {#each item.classification?.classifications ?? [] as cls (cls)}
                  <span class="an-badge comp">{cls}</span>
                {/each}
                {#each item.classification?.jobRefs ?? [] as jb (jb)}
                  <span class="an-badge ai">JTBD: {jb}</span>
                {/each}
                <span class="text-[9px] text-slate-400">
                  ({item.classification?.method ?? 'unclassified'})
                </span>
              </div>

              <button
                type="button"
                class="an-btn"
                onclick={() => {
                  editingFeedbackId =
                    editingFeedbackId === item.feedback.id ? null : item.feedback.id;
                  draftKind = item.classification?.classifications[0] ?? 'practical-need';
                  draftJob = item.classification?.jobRefs[0] ?? 'apply';
                }}
              >
                Review Labels
              </button>
            </div>

            {#if editingFeedbackId === item.feedback.id}
              <div
                class="grid grid-cols-1 gap-1.5 rounded border border-teal-500/35 bg-slate-950/85 p-2 sm:grid-cols-3"
              >
                <select
                  class="an-select"
                  aria-label="Primary feedback classification"
                  value={draftKind}
                  onchange={(e) => (draftKind = e.currentTarget.value as AudienceFeedbackKind)}
                >
                  {#each feedbackKindOptions as opt (opt)}
                    <option value={opt}>{opt}</option>
                  {/each}
                </select>
                <select
                  class="an-select"
                  aria-label="Jobs to be done category"
                  value={draftJob}
                  onchange={(e) => (draftJob = e.currentTarget.value as AudienceJobCategory)}
                >
                  {#each jobOptions as jobOpt (jobOpt)}
                    <option value={jobOpt}>JTBD: {jobOpt}</option>
                  {/each}
                </select>
                <button
                  type="button"
                  class="an-btn primary"
                  onclick={() => {
                    store.correctFeedbackClassification({
                      feedbackId: item.feedback.id,
                      classifications: [draftKind],
                      jobRefs: [draftJob],
                      rationale:
                        draftRationale ||
                        'Human review verified multi-label intent without altering original text.',
                    });
                    editingFeedbackId = null;
                  }}
                >
                  Save Human Review
                </button>
              </div>
            {/if}
          </article>
        {/each}
      </div>
    {:else}
      <!-- Recurring Question Registry (Section 13.8) -->
      <div class="grid grid-cols-1 gap-2.5 md:grid-cols-3">
        {#each store.workspaceRecurringQuestions as rq (rq.id)}
          <article class="an-card-elevated flex flex-col justify-between space-y-2 text-[10px]">
            <div class="space-y-1">
              <div class="flex items-center justify-between gap-1">
                <span class="an-badge comp">{rq.category}</span>
                <span class="font-mono text-teal-300">{rq.recurrenceCount} occurrences</span>
              </div>
              <strong class="block text-slate-100">
                <HelpCircle size={11} class="mr-1 inline text-sky-400" />
                {rq.questionText}
              </strong>
              <p class="text-[9px] text-slate-400">
                Languages: {rq.languages.join(', ')} · Status:
                <code class="text-amber-200">{rq.clarificationStatus}</code>
              </p>
            </div>
            <button
              type="button"
              class="an-btn w-full justify-center"
              onclick={() =>
                store.createAudienceBridgeProposal(
                  rq.suggestedOwningModule === 'story-intelligence'
                    ? 'studio'
                    : rq.suggestedOwningModule,
                  `Recurring Question Handoff (${rq.recurrenceCount} items): ${rq.questionText}`,
                )}
            >
              <Send size={11} />
              <span>Prepare {rq.suggestedOwningModule} Handoff</span>
            </button>
          </article>
        {/each}
      </div>
    {/if}
  </section>

  <!-- Audience Needs Matrix & Non-Persona Needs DNA (Section 15) -->
  {#if !compactPreview}
    <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
      <section
        class="an-card space-y-2.5 xl:col-span-7"
        aria-label="Audience Jobs-to-be-Done Needs Matrix"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-xs font-bold text-slate-100">
              Audience Needs Matrix (8-Category Jobs-to-be-Done)
            </h3>
            <p class="text-[9.5px] text-slate-400">
              Evaluated across sample frequency, publication recurrence, persistence, source
              diversity, explicitness, and counter-evidence.
            </p>
          </div>
          <span class="an-badge pos">
            <CheckCircle2 size={10} />
            <span>Zero Fictional Personas</span>
          </span>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-left text-[10px]">
            <thead>
              <tr class="border-b border-slate-800 text-[9px] text-slate-400 uppercase">
                <th class="py-1.5 pr-2">Expressed Audience Need</th>
                <th class="py-1.5 pr-2">JTBD</th>
                <th class="py-1.5 pr-2">Sample Share</th>
                <th class="py-1.5 pr-2">Pubs</th>
                <th class="py-1.5 pr-2">Evidence</th>
                <th class="py-1.5">Cohort Link</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/70">
              {#each store.activeNeedSignalsWithSummary as item (item.need.id)}
                {@const isSelected = store.selectedAudienceNeedId === item.need.id}
                <tr
                  class="cursor-pointer hover:bg-slate-900/60 {isSelected ? 'bg-teal-950/25' : ''}"
                  onclick={() => (store.selectedAudienceNeedId = item.need.id)}
                >
                  <td class="py-1.5 pr-2 font-semibold text-slate-100">{item.need.title}</td>
                  <td class="py-1.5 pr-2">
                    <div class="flex flex-wrap gap-1">
                      {#each item.need.jobs as job (job)}
                        <span class="an-badge comp">{job}</span>
                      {/each}
                    </div>
                  </td>
                  <td class="py-1.5 pr-2 font-mono text-teal-300">
                    {item.summary.prevalenceResult.status === 'ok'
                      ? `${item.summary.prevalenceResult.value.prevalenceAmongSampledCommentsPct}% (${item.need.matchingFeedbackCount}/${item.need.eligibleSampleDenominator})`
                      : '—'}
                  </td>
                  <td class="py-1.5 pr-2 font-mono text-slate-200">
                    {item.need.publicationsRepresentedCount}
                  </td>
                  <td class="py-1.5 pr-2">
                    <span
                      class="an-badge {item.need.evidenceStatus === 'supported'
                        ? 'pos'
                        : item.need.evidenceStatus === 'mixed'
                          ? 'comp'
                          : 'sim'}"
                    >
                      {item.need.evidenceStatus}
                    </span>
                  </td>
                  <td class="py-1.5 font-mono text-[9px] text-amber-200">
                    {item.need.segmentLinkageState}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>

      <!-- Audience Needs DNA Card (Replaces Fictional Demographic Personas!) -->
      <section
        class="an-card space-y-2.5 xl:col-span-5"
        aria-label="Evidence-bound Audience Needs DNA"
      >
        <div class="flex items-center justify-between gap-2">
          <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
            <Dna size={14} class="text-teal-400" />
            <span>Audience Needs DNA (Evidence Chain)</span>
          </h3>
          <span class="an-badge ai">Replaces Fictional Avatars</span>
        </div>

        {#if store.selectedAudienceNeedEntry}
          {@const entry = store.selectedAudienceNeedEntry}
          <div class="an-card-elevated space-y-2 text-[10px]">
            <strong class="block text-slate-100">{entry.need.title}</strong>
            <p class="text-slate-300">{entry.need.description}</p>

            <div class="grid grid-cols-1 gap-1 border-t border-slate-800/80 pt-1.5 text-[9.5px]">
              {#each entry.summary.dimensions as dim (dim.label)}
                <div class="flex items-center justify-between gap-2">
                  <span class="text-slate-400">{dim.label}:</span>
                  <strong class="text-right text-slate-200">{dim.value}</strong>
                </div>
              {/each}
            </div>

            <div class="rounded border border-teal-500/30 bg-teal-950/20 p-2 text-[9.5px]">
              <strong class="text-teal-300">Possible Creative Response:</strong>
              <p class="mt-0.5 text-slate-200">{entry.need.possibleCreativeResponse}</p>
            </div>

            <p class="text-[9px] text-amber-200">
              Limitation: {entry.need.limitations[0]}
            </p>

            <button
              type="button"
              class="an-btn primary w-full justify-center"
              onclick={() =>
                store.createAudienceBridgeProposal(
                  entry.need.suggestedDestination,
                  entry.need.possibleCreativeResponse,
                )}
            >
              <Send size={11} />
              <span>Prepare {entry.need.suggestedDestination} Proposal</span>
            </button>
          </div>
        {/if}
      </section>
    </div>
  {/if}
</div>
