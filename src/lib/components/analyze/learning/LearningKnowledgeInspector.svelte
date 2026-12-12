<script lang="ts">
  import {
    AlertTriangle,
    BookMarked,
    CheckCircle2,
    Dna,
    FileCheck2,
    Lock,
    ShieldOff,
  } from 'lucide-svelte';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  let govRationale = $state('Reviewed upstream evidence integrity and scope boundaries.');
  let row = $derived(store.selectedV19Row);
</script>

<div class="space-y-2.5 text-[9.5px]" data-learning-knowledge-inspector="true">
  {#if !row}
    <div class="an-card-elevated p-3 text-slate-400">
      No authorized Learning Record selected in {store.activeWorkspace.name}.
    </div>
  {:else}
    <!-- 1. Identity & Revision Genome Header -->
    <div class="an-card-elevated space-y-1.5">
      <div class="flex flex-wrap items-center justify-between gap-1">
        <span class="inline-flex items-center gap-1 font-bold text-teal-300">
          <Dna size={13} />
          <span>Knowledge Genome · {row.identity.id}</span>
        </span>
        <span class="font-mono text-[8.5px] text-slate-300">
          v{row.revision.revisionNumber} ({row.revision.id})
        </span>
      </div>
      <strong class="block text-[10.5px] text-slate-100">{row.revision.title}</strong>
      <p class="text-slate-200">{row.revision.statement}</p>
      <div class="rounded bg-slate-950/75 p-2 text-slate-200">
        <strong class="text-teal-300">Advisory Guidance:</strong>
        {row.revision.guidance}
      </div>
      <div class="flex flex-wrap gap-1 pt-0.5">
        <span class="an-badge info">Authority: {row.revision.authority}</span>
        <span class="an-badge comp">Scope: {row.revision.scope.level}</span>
        <span
          class="an-badge {row.identity.lifecycle === 'active'
            ? 'pos'
            : row.identity.lifecycle === 'provisional'
              ? 'sim'
              : 'crit'}"
        >
          {row.identity.lifecycle}
        </span>
      </div>
    </div>

    <!-- 2. Evidence & Provenance Independence Guard (Section 14.4 & Fixture K) -->
    <div class="an-card space-y-1.5">
      <div class="flex flex-wrap items-center justify-between gap-1">
        <strong class="inline-flex items-center gap-1 text-slate-100">
          <BookMarked size={11} class="text-sky-400" />
          <span>Evidence &amp; Origin Independence</span>
        </strong>
        <span class="an-badge pos">
          {row.origins.independentOriginIds.length} Indep. Origin(s) / {row.authorizedEvidence
            .length} Refs
        </span>
      </div>

      {#if row.origins.duplicateSummaryIds.length > 0}
        <div
          class="rounded border border-amber-500/40 bg-amber-950/25 p-1.5 text-[8.5px] text-amber-100"
          data-shared-origin-guard="true"
        >
          <strong>Evidence Independence Guard:</strong>
          Collapsed {row.origins.duplicateSummaryIds.length} downstream retrospective / AI summary reference(s)
          sharing the same underlying study origin.
        </div>
      {/if}

      <div class="space-y-1">
        {#each row.authorizedEvidence as ev (ev.id)}
          <div class="rounded border border-slate-800 bg-slate-950/70 p-1.5">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <span class="font-mono text-[8.5px] text-sky-300">
                {ev.sourceModule}: {ev.sourceRef.entityId}@{ev.sourceRef.revisionId}
              </span>
              <span
                class="an-badge {ev.integrity === 'invalidated' || ev.relation === 'contradicts'
                  ? 'crit'
                  : ev.isAiGeneratedSummary
                    ? 'sim'
                    : 'pos'}"
              >
                {ev.isAiGeneratedSummary
                  ? 'AI Summary (Non-Proof)'
                  : `${ev.relation} · ${ev.integrity}`}
              </span>
            </div>
            <p class="mt-0.5 text-[8.5px] text-slate-300">{ev.title}</p>
            <div class="text-[8px] text-slate-400">
              Permitted: <code>{ev.permittedInterpretation}</code> · Origin:
              <code>{ev.originEvidenceIds.join(', ')}</code>
            </div>
          </div>
        {/each}
      </div>
    </div>

    <!-- 3. Applicability Envelope & Exclusions -->
    <div class="an-card space-y-1.5">
      <strong class="block text-slate-100">Applicability Envelope &amp; Exclusions</strong>
      {#if row.envelope}
        <div class="text-[8.5px] text-emerald-300">
          <strong>Summary:</strong>
          {row.envelope.summaryLabel}
        </div>
        <div class="text-[8.5px] text-slate-300">
          <strong>Required:</strong>
          {row.envelope.requiredConditions
            .map((c) => `${c.field} ${c.operator} [${c.values.join(', ')}]`)
            .join(' ; ')}
        </div>
      {/if}
      <div class="text-[8.5px] text-rose-300">
        <strong>Exclusions:</strong>
        {row.revision.exclusions.join(' · ')}
      </div>
      <div class="text-[8.5px] text-slate-400">
        <strong>Limitations:</strong>
        {row.revision.limitations.join(' · ')}
      </div>
    </div>

    <!-- 4. Application Outcome Coverage & Review Binding -->
    <div class="an-card space-y-1.5">
      <div class="flex flex-wrap items-center justify-between gap-1">
        <strong class="inline-flex items-center gap-1 text-slate-100">
          <FileCheck2 size={11} class="text-teal-400" />
          <span>Application &amp; Review Receipt Binding</span>
        </strong>
        <span class="an-badge {row.receiptBinding.valid ? 'pos' : 'sim'}">
          {row.receiptBinding.valid ? 'Receipt Bound' : 'New Review Needed'}
        </span>
      </div>
      <p class="text-[8.5px] text-slate-300" data-outcome-coverage-note="true">
        <strong>Reuse vs Outcome:</strong> Applied {row.outcomeCoverage.appliedCount}x · Outcome
        captured {row.outcomeCoverage.withOutcomeCount}x. {row.outcomeCoverage.note}
      </p>
      <p class="text-[8px] text-slate-400">{row.receiptBinding.reason}</p>
    </div>

    <!-- 5. Human Governance Actions (Append-Only Events) -->
    <div class="an-card space-y-1.5">
      <strong class="block text-slate-100">Human Knowledge Governance Actions</strong>
      <input
        type="text"
        aria-label="Knowledge governance rationale"
        class="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-slate-100"
        value={govRationale}
        oninput={(e) => (govRationale = e.currentTarget.value)}
      />
      <div class="flex flex-wrap gap-1.5">
        <button
          type="button"
          class="an-btn primary text-[8.5px]"
          disabled={row.identity.lifecycle === 'retracted'}
          onclick={() =>
            store.governLearningRecordLifecycle({
              learningId: row.identity.id,
              decision: 'reaffirm',
              reviewerId: 'Dr. Musab',
              rationale: govRationale,
            })}
        >
          {#if row.identity.lifecycle === 'retracted'}<Lock size={9} />{:else}<CheckCircle2
              size={9}
            />{/if}
          <span>Reaffirm</span>
        </button>

        <button
          type="button"
          class="an-btn text-[8.5px]"
          data-quarantine-btn="true"
          onclick={() =>
            store.governLearningRecordLifecycle({
              learningId: row.identity.id,
              decision: 'quarantine',
              reviewerId: 'Dr. Musab',
              rationale: govRationale,
            })}
        >
          <AlertTriangle size={9} class="text-amber-400" />
          <span>Quarantine</span>
        </button>

        <button
          type="button"
          class="an-btn text-[8.5px]"
          data-retract-btn="true"
          onclick={() =>
            store.governLearningRecordLifecycle({
              learningId: row.identity.id,
              decision: 'retract',
              reviewerId: 'Dr. Musab',
              rationale: govRationale,
            })}
        >
          <ShieldOff size={9} class="text-rose-400" />
          <span>Retract</span>
        </button>

        <button
          type="button"
          class="an-btn text-[8.5px]"
          onclick={() =>
            store.governLearningRecordLifecycle({
              learningId: row.identity.id,
              decision: 'archive',
              reviewerId: 'Dr. Musab',
              rationale: govRationale,
            })}
        >
          Archive
        </button>
      </div>
    </div>
  {/if}
</div>
