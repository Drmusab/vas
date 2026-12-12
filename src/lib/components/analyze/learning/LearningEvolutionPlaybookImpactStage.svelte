<script lang="ts">
  import {
    Activity,
    AlertTriangle,
    BookOpen,
    CheckCircle2,
    Clock,
    FileText,
    History,
    Plus,
    RefreshCw,
    ShieldAlert,
    Sparkles,
  } from 'lucide-svelte';
  import type { PlaybookCategory } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  let draftRevStatement = $state('');
  let draftRevGuidance = $state('');
  let draftRevReason = $state('Clarified applicability bounds and updated guidance.');
  let draftRevAuthor = $state('Dr. Musab');

  let newPbTitle = $state('');
  let newPbPurpose = $state('');
  let newPbCategory = $state<PlaybookCategory>('documentary-storytelling');

  let selectedRow = $derived(store.selectedV19Row);
  let pbRow = $derived(store.selectedV19PlaybookRow);
  let pktRow = $derived(store.selectedV19PacketRow);
  let funnel = $derived(store.workspaceV19Funnel);
</script>

{#if store.learningWorkbenchMode === 'evolution'}
  <!-- ====================================================================== -->
  <!-- MODE 3: KNOWLEDGE EVOLUTION, REVALIDATION QUEUE & TIME MACHINE         -->
  <!-- ====================================================================== -->
  <div class="space-y-3" data-learning-stage="evolution">
    {#if selectedRow}
      <section class="an-card space-y-2.5 text-[9.5px]" aria-label="Immutable Revision History">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <History size={14} class="text-teal-400" />
              <span>
                Immutable Revision History — {selectedRow.identity.id}
                ({store.selectedV19RevisionHistory.length} Revision{store.selectedV19RevisionHistory
                  .length === 1
                  ? ''
                  : 's'})
              </span>
            </h3>
            <p class="text-[9px] text-slate-400">
              Approved revisions are never overwritten in place. Material edits create a new draft
              revision requiring a fresh revision-bound review receipt.
            </p>
          </div>
        </div>

        <div class="space-y-1.5">
          {#each store.selectedV19RevisionHistory as rev (rev.id)}
            <div class="an-card-elevated space-y-1">
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="font-mono font-bold text-teal-300">
                    v{rev.revisionNumber} ({rev.id})
                  </span>
                  <span
                    class="an-badge {rev.status === 'approved'
                      ? 'pos'
                      : rev.status === 'draft'
                        ? 'sim'
                        : 'comp'}"
                  >
                    {rev.status}
                  </span>
                  <span class="text-[8.5px] text-slate-400">
                    by {rev.authoredBy} · {rev.authoredAt.slice(0, 10)}
                  </span>
                </div>

                {#if rev.status === 'draft'}
                  <button
                    type="button"
                    class="an-btn primary text-[8.5px]"
                    data-approve-draft-rev-btn={rev.id}
                    onclick={() =>
                      store.approveLearningRevisionDraft(
                        rev.id,
                        draftRevAuthor,
                        `Approved revision ${rev.id} after revalidation.`,
                      )}
                  >
                    <CheckCircle2 size={10} />
                    <span>Approve Draft Revision ({rev.id})</span>
                  </button>
                {/if}
              </div>
              <p class="text-slate-200">{rev.statement}</p>
              <p class="text-[8.5px] text-slate-400">
                <strong>Change Reason:</strong>
                {rev.changeReason}
              </p>
            </div>
          {/each}
        </div>

        <!-- Draft New Immutable Revision Composer -->
        <div class="rounded border border-slate-800 bg-slate-950/75 p-2.5 space-y-1.5">
          <strong class="block text-teal-300">
            Propose New Revision Draft (v{selectedRow.revision.revisionNumber + 1}) Without Mutating
            {selectedRow.revision.id}
          </strong>
          <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <input
              type="text"
              aria-label="New revision statement"
              placeholder={selectedRow.revision.statement}
              class="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
              value={draftRevStatement}
              oninput={(e) => (draftRevStatement = e.currentTarget.value)}
            />
            <input
              type="text"
              aria-label="New revision guidance"
              placeholder={selectedRow.revision.guidance}
              class="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
              value={draftRevGuidance}
              oninput={(e) => (draftRevGuidance = e.currentTarget.value)}
            />
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              aria-label="Revision change reason"
              class="flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
              value={draftRevReason}
              oninput={(e) => (draftRevReason = e.currentTarget.value)}
            />
            <button
              type="button"
              class="an-btn primary text-[9px]"
              data-create-revision-draft-btn="true"
              onclick={() =>
                store.createNewLearningRevisionDraft({
                  learningId: selectedRow.identity.id,
                  statement: draftRevStatement,
                  guidance: draftRevGuidance,
                  changeReason: draftRevReason,
                  authoredBy: draftRevAuthor,
                })}
            >
              <Plus size={10} />
              <span>Create Draft Revision</span>
            </button>
          </div>
        </div>
      </section>
    {/if}

    <!-- Revalidation Queue & Knowledge Time Machine (Fixture L) -->
    <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <section class="an-card space-y-2 text-[9.5px]" aria-label="Revalidation Queue">
        <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
          <RefreshCw size={13} class="text-amber-400" />
          <span>Revalidation Queue ({store.workspaceV19RevalidationQueue.length})</span>
        </h3>
        <p class="text-[8.5px] text-slate-400">
          Review expiration means human reconsideration is due — never automatic falsehood.
        </p>
        {#each store.workspaceV19RevalidationQueue as req (req.id)}
          <div class="an-card-elevated space-y-1">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <span class="font-mono text-teal-300">
                {req.learningRef.entityId}@{req.learningRef.revisionId}
              </span>
              <span class="an-badge {req.status === 'resolved' ? 'pos' : 'crit'}">
                {req.trigger} · {req.status}
              </span>
            </div>
            <p class="text-slate-300">{req.rationale}</p>
            <div class="flex flex-wrap gap-1.5 pt-0.5">
              <button
                type="button"
                class="an-btn text-[8.5px]"
                onclick={() => store.selectLearningV19Record(req.learningRef.entityId)}
              >
                Inspect Record
              </button>
              {#if req.status !== 'resolved'}
                <button
                  type="button"
                  class="an-btn primary text-[8.5px]"
                  onclick={() =>
                    store.governLearningRecordLifecycle({
                      learningId: req.learningRef.entityId,
                      decision: 'reaffirm',
                      reviewerId: 'Dr. Musab',
                      rationale: `Reaffirmed after reviewing ${req.trigger}.`,
                    })}
                >
                  Reaffirm Scope
                </button>
              {/if}
            </div>
          </div>
        {/each}
      </section>

      <section
        class="an-card space-y-2 text-[9.5px]"
        aria-label="Knowledge Time Machine"
        data-time-machine="true"
      >
        <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
          <Clock size={13} class="text-purple-400" />
          <span>Knowledge Time Machine (Historical Snapshots)</span>
        </h3>
        <p class="text-[8.5px] text-slate-400">
          Answers what knowledge revision was approved and delivered at a historical decision point
          without replaying stale snapshots as current guidance.
        </p>
        {#each store.workspaceV19ContextPackets as item (item.packet.id)}
          <div class="an-card-elevated space-y-1" data-packet-snapshot={item.packet.id}>
            <div class="flex flex-wrap items-center justify-between gap-1">
              <strong class="font-mono text-sky-300">
                {item.packet.id} → {item.packet.consumerModule}
              </strong>
              <span class="an-badge {item.revalidation.validForCurrentReuse ? 'pos' : 'crit'}">
                {item.revalidation.validForCurrentReuse
                  ? 'Current Eligible'
                  : 'Historical Only (Stale)'}
              </span>
            </div>
            <p class="text-slate-300">{item.packet.context.task}</p>
            <div class="text-[8.5px] text-slate-400">
              Delivered:
              {item.packet.lessons
                .map((l) => `${l.learningRef.entityId}@${l.learningRef.revisionId}`)
                .join(', ') || 'None'}
            </div>
            {#if !item.revalidation.validForCurrentReuse}
              <p class="text-[8.5px] text-amber-200">
                {item.revalidation.staleOrBlockedReasons.join(' · ')}
              </p>
            {/if}
          </div>
        {/each}
      </section>
    </div>
  </div>
{:else if store.learningWorkbenchMode === 'playbook'}
  <!-- ====================================================================== -->
  <!-- MODE 4: CREATIVE PLAYBOOKS & VERSION-PINNED DEPENDENCIES (Section 22)  -->
  <!-- ====================================================================== -->
  <div class="space-y-3" data-learning-stage="playbook">
    <section class="an-card space-y-2.5 text-[9.5px]" aria-label="Creative Playbooks Library">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
            <BookOpen size={14} class="text-teal-400" />
            <span>Conditional Creative Playbooks ({store.authorizedV19Playbooks.length})</span>
          </h3>
          <p class="text-[9px] text-slate-400">
            Playbooks pin exact LearningRevision IDs and never copy mutable text or execute
            workflows. Retracted/quarantined dependencies block unreviewed compilation.
          </p>
        </div>
      </div>

      <div class="flex flex-wrap gap-1.5">
        {#each store.authorizedV19Playbooks as item (item.playbook.id)}
          <button
            type="button"
            data-playbook-tab={item.playbook.playbookId}
            class="an-btn text-[9.5px] {pbRow?.playbook.id === item.playbook.id ? 'primary' : ''}"
            onclick={() => (store.selectedPlaybookRevisionId = item.playbook.id)}
          >
            <span>{item.playbook.playbookId} (v{item.playbook.revisionNumber})</span>
            <span
              class="an-badge {item.dependencyEval.dependencyHealth === 'healthy'
                ? 'pos'
                : item.dependencyEval.dependencyHealth === 'upgrade-available'
                  ? 'sim'
                  : 'crit'}"
            >
              {item.dependencyEval.dependencyHealth}
            </span>
          </button>
        {/each}
      </div>

      {#if pbRow}
        {@const pb = pbRow.playbook}
        {@const dep = pbRow.dependencyEval}
        <div
          class="an-card-elevated space-y-2"
          data-selected-playbook={pb.playbookId}
          data-playbook-health={dep.dependencyHealth}
        >
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <strong class="text-xs text-slate-100">{pb.title}</strong>
              <p class="text-slate-300">{pb.purpose}</p>
            </div>
            {#if dep.dependencyHealth !== 'healthy'}
              <button
                type="button"
                class="an-btn primary text-[9px]"
                data-upgrade-playbook-btn={pb.id}
                onclick={() => store.createPlaybookUpgradeDraft(pb.id)}
              >
                <RefreshCw size={11} />
                <span>Prepare Clean Upgrade Draft</span>
              </button>
            {/if}
          </div>

          <div class="space-y-1.5">
            {#each pb.entries as entry (entry.id)}
              {@const fnd = dep.findings.find((f) => f.entryId === entry.id)}
              <div class="rounded border border-slate-800 bg-slate-950/70 p-2">
                <div class="flex flex-wrap items-center justify-between gap-1">
                  <strong class="text-slate-100">{entry.sectionTitle}</strong>
                  <div class="flex flex-wrap items-center gap-1">
                    <code class="text-teal-300">
                      {entry.learningRef.entityId}@{entry.learningRef.revisionId}
                    </code>
                    {#if fnd}
                      <span
                        class="an-badge {fnd.status === 'healthy-pinned'
                          ? 'pos'
                          : fnd.status === 'newer-revision-available'
                            ? 'sim'
                            : 'crit'}"
                      >
                        {fnd.status}
                      </span>
                    {/if}
                  </div>
                </div>
                <p class="mt-0.5 text-slate-300">{entry.guidanceNote}</p>
                {#if fnd}
                  <p class="mt-0.5 text-[8.5px] text-slate-400">{fnd.explanation}</p>
                {/if}
              </div>
            {/each}
          </div>

          <!-- Conditional Task Compilation Preview -->
          <div class="rounded border border-slate-800 bg-slate-950/90 p-2.5 space-y-1">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <strong class="text-sky-300">
                Conditional Task Guidance Preview ({store.learningSimConsumer} ·
                {store.learningApplicabilityTestPlatform} · {store.learningApplicabilityTestFormat})
              </strong>
              <span
                class="an-badge {pbRow.compiledPreview.status === 'compiled-advisory'
                  ? 'pos'
                  : 'crit'}"
              >
                {pbRow.compiledPreview.status}
              </span>
            </div>
            {#if pbRow.compiledPreview.status === 'restricted-dependencies'}
              <p class="text-rose-200">
                <AlertTriangle size={11} class="mr-1 inline text-rose-400" />
                Compilation blocked until retracted/quarantined dependencies ({pbRow.compiledPreview.unresolvedDependencies
                  .map((d) => d.pinnedRef.entityId)
                  .join(', ')}) are resolved via a new Playbook revision.
              </p>
            {:else if pbRow.compiledPreview.includedEntries.length === 0}
              <p class="text-slate-400">
                No playbook entries match the selected platform/format context.
              </p>
            {:else}
              <ul class="space-y-0.5 text-slate-200">
                {#each pbRow.compiledPreview.includedEntries as inc (inc.entry.id)}
                  <li>
                    • <strong>{inc.entry.learningRef.entityId}:</strong>
                    {inc.entry.guidanceNote} ({inc.outcome})
                  </li>
                {/each}
              </ul>
            {/if}
          </div>
        </div>
      {/if}

      <!-- New Playbook Draft Composer -->
      <div class="rounded border border-slate-800 bg-slate-950/65 p-2.5 space-y-1.5">
        <strong class="block text-teal-300">Compose New Conditional Playbook Draft</strong>
        <div class="flex flex-wrap items-center gap-1.5">
          <input
            type="text"
            aria-label="New playbook title"
            placeholder="Playbook title..."
            class="min-w-[180px] flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
            value={newPbTitle}
            oninput={(e) => (newPbTitle = e.currentTarget.value)}
          />
          <input
            type="text"
            aria-label="New playbook purpose"
            placeholder="Intended creative purpose..."
            class="min-w-[180px] flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
            value={newPbPurpose}
            oninput={(e) => (newPbPurpose = e.currentTarget.value)}
          />
          <select
            class="an-select"
            aria-label="New playbook category"
            value={newPbCategory}
            onchange={(e) => (newPbCategory = e.currentTarget.value as PlaybookCategory)}
          >
            <option value="documentary-storytelling">documentary-storytelling</option>
            <option value="technical-education">technical-education</option>
            <option value="packaging-integrity">packaging-integrity</option>
            <option value="failure-prevention">failure-prevention</option>
          </select>
          <button
            type="button"
            class="an-btn primary text-[9px]"
            onclick={() => {
              if (
                store.createNewPlaybookDraft({
                  title: newPbTitle,
                  category: newPbCategory,
                  purpose: newPbPurpose,
                })
              ) {
                newPbTitle = '';
                newPbPurpose = '';
              }
            }}
          >
            <Plus size={10} />
            <span>Create Playbook Draft</span>
          </button>
        </div>
      </div>
    </section>
  </div>
{:else if store.learningWorkbenchMode === 'impact'}
  <!-- ====================================================================== -->
  <!-- MODE 5: CONTEXTUAL RETRIEVAL, PACKETS, FUNNEL & APPLICATION LEDGER     -->
  <!-- ====================================================================== -->
  <div class="space-y-3" data-learning-stage="impact">
    <!-- Governed Contextual Retrieval & Knowledge Context Packet (Sections 23 & 24) -->
    <section
      class="an-card space-y-2.5 text-[9.5px]"
      aria-label="Knowledge Context Packet Builder"
      data-context-packet-panel="true"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
            <Sparkles size={14} class="text-teal-400" />
            <span>Governed Contextual Retrieval &amp; Knowledge Context Packet</span>
          </h3>
          <p class="text-[9px] text-slate-400">
            Packets are advisory data snapshots (never system prompts, never rewriting SKILL.md, and
            never stripping mandatory counter-evidence to fit budget).
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <label class="inline-flex items-center gap-1 text-slate-300">
            <input
              type="checkbox"
              checked={store.retrievalExploratoryMode}
              onchange={(e) => (store.retrievalExploratoryMode = e.currentTarget.checked)}
            />
            <span>Exploratory (Include Provisional)</span>
          </label>
          <button
            type="button"
            class="an-btn primary text-[9px]"
            onclick={() => store.simulateContextualRetrieval()}
          >
            Generate Context Packet
          </button>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <select
          class="an-select"
          aria-label="Consumer module for retrieval"
          value={store.learningSimConsumer}
          onchange={(e) => (store.learningSimConsumer = e.currentTarget.value)}
        >
          <option value="Script">Script</option>
          <option value="Story Intelligence">Story Intelligence</option>
          <option value="Storyboard">Storyboard</option>
          <option value="Channels">Channels</option>
          <option value="Studio">Studio</option>
        </select>

        <input
          type="text"
          aria-label="Contextual retrieval task query"
          class="min-w-[200px] flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
          value={store.retrievalQueryText}
          oninput={(e) => (store.retrievalQueryText = e.currentTarget.value)}
        />

        <select
          class="an-select"
          aria-label="Select inspectable Context Packet"
          value={store.selectedContextPacketId}
          onchange={(e) => (store.selectedContextPacketId = e.currentTarget.value)}
        >
          {#each store.workspaceV19ContextPackets as p (p.packet.id)}
            <option value={p.packet.id}>
              {p.packet.id} ({p.packet.consumerModule} · {p.packet.mode})
            </option>
          {/each}
        </select>
      </div>

      {#if pktRow}
        {@const pkt = pktRow.packet}
        <div class="an-card-elevated space-y-2" data-active-context-packet={pkt.id}>
          <div class="flex flex-wrap items-center justify-between gap-1.5">
            <div class="flex flex-wrap items-center gap-1.5">
              <strong class="font-mono text-teal-300">{pkt.id}</strong>
              <span class="an-badge info">Consumer: {pkt.consumerModule}</span>
              <span class="an-badge comp">Authority: {pkt.authority}</span>
              <span class="an-badge crit">Execution: Not Authorized</span>
            </div>
            <span class="an-badge {pktRow.revalidation.validForCurrentReuse ? 'pos' : 'sim'}">
              {pktRow.revalidation.validForCurrentReuse
                ? 'Fresh Snapshot'
                : 'Stale Historical Snapshot'}
            </span>
          </div>

          {#if pkt.lessons.length === 0}
            <div
              class="rounded border border-slate-800 bg-slate-950/75 p-3 text-slate-300"
              data-no-suitable-knowledge="true"
            >
              No suitable reviewed knowledge is available for this context.
            </div>
          {:else}
            <div class="space-y-1.5">
              {#each pkt.lessons as l (l.learningRef.revisionId)}
                <div class="rounded border border-slate-800 bg-slate-950/75 p-2">
                  <div class="flex flex-wrap items-center justify-between gap-1">
                    <strong class="text-slate-100">
                      {l.learningRef.entityId}@{l.learningRef.revisionId} — {l.title}
                    </strong>
                    <span class="an-badge {l.applicability === 'applicable' ? 'pos' : 'sim'}">
                      {l.applicability}
                    </span>
                  </div>
                  <p class="mt-0.5 text-slate-200">{l.guidance}</p>
                  {#if l.counterEvidenceSummary}
                    <p class="mt-0.5 text-[8.5px] text-amber-200">{l.counterEvidenceSummary}</p>
                  {/if}
                  <p class="mt-0.5 text-[8.5px] text-slate-400">
                    Limitations: {l.limitations.join(' · ')}
                  </p>
                </div>
              {/each}
            </div>
          {/if}
        </div>
      {/if}
    </section>

    <!-- Utilization Funnel & Learning Application Ledger (Sections 26 & 27) -->
    <div class="grid grid-cols-1 gap-3 lg:grid-cols-12">
      <section
        class="an-card space-y-2 text-[9.5px] lg:col-span-5"
        aria-label="Knowledge Utilization Funnel"
      >
        <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
          <Activity size={13} class="text-teal-400" />
          <span>Utilization Funnel ({funnel.cohortTotal} Cohort Records)</span>
        </h3>
        <p class="text-[8.5px] text-slate-400">
          Consistent application-record cohort unit. Retrieval ≠ Application ≠ Causal Effectiveness.
        </p>

        {#each [funnel.proposalInclusionRate, funnel.approvalRate, funnel.applicationRate, funnel.outcomeCoverageRate, funnel.repeatedErrorRate] as m (m.metricId)}
          <div class="rounded border border-slate-800 bg-slate-950/70 px-2.5 py-1.5">
            <div class="flex items-center justify-between gap-1">
              <strong class="text-slate-200">{m.label}</strong>
              <span class="font-mono text-teal-300">
                {m.ratePct !== null
                  ? `${m.ratePct}% (${m.numerator}/${m.denominator})`
                  : 'Unavailable (0 denom)'}
              </span>
            </div>
            <p class="text-[8px] text-slate-400">{m.countingUnit} · {m.missingnessLimitations}</p>
          </div>
        {/each}
      </section>

      <section
        class="an-card space-y-2 text-[9.5px] lg:col-span-7"
        aria-label="Learning Application Ledger"
      >
        <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
          <FileText size={13} class="text-sky-400" />
          <span>Learning Application Ledger ({store.workspaceV19Applications.length})</span>
        </h3>
        <div class="space-y-1.5">
          {#each store.workspaceV19Applications as app (app.id)}
            <div class="an-card-elevated space-y-1" data-application-row={app.id}>
              <div class="flex flex-wrap items-center justify-between gap-1">
                <span class="font-mono text-sky-300">
                  {app.id} · {app.learningRef.entityId}@{app.learningRef.revisionId} →
                  {app.destinationLabel}
                </span>
                <div class="flex flex-wrap items-center gap-1">
                  <span class="an-badge comp">{app.lifecycle}</span>
                  <span
                    class="an-badge {app.attribution === 'positive-association' ||
                    app.attribution === 'causal-within-assumptions'
                      ? 'pos'
                      : 'sim'}"
                  >
                    {app.attribution}
                  </span>
                </div>
              </div>
              <p class="text-slate-300">{app.outcomeSummary}</p>
            </div>
          {/each}
        </div>

        {#if store.workspaceV19AiEvolutionFindings.length > 0}
          <div class="rounded border border-purple-500/40 bg-purple-950/20 p-2 space-y-1">
            <strong class="inline-flex items-center gap-1 text-purple-200">
              <ShieldAlert size={11} class="text-purple-400" />
              <span>AI System Evolution Advisory Handoff Preview (Inert)</span>
            </strong>
            {#each store.workspaceV19AiEvolutionFindings as evo (evo.id)}
              <p class="text-[8.5px] text-slate-300">
                <strong>{evo.id} ({evo.affectedCapabilityRef.entityId}):</strong>
                {evo.observedIssue} — <em>{evo.proposedEvaluationTask}</em> (Zero autonomous modification).
              </p>
            {/each}
          </div>
        {/if}
      </section>
    </div>
  </div>
{/if}
