<script lang="ts">
  import {
    AlertTriangle,
    Bot,
    CheckCircle2,
    FileCheck2,
    Lock,
    Send,
    ShieldAlert,
  } from 'lucide-svelte';
  import type { OpportunityDecisionReceipt, OpportunityHandoff } from '$lib/analyze/domain';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  let decisionRationale = $state(
    'Verified evidence limits and VoI ($180 test vs $2,400 rollout); proceeding under scientific accuracy guardrails.',
  );
  let editingHypothesis = $state(false);
  let draftHypothesisText = $state('');
  let showAllCouncil = $state(false);

  const handoffTargets: readonly {
    id: OpportunityHandoff['targetModule'];
    label: string;
  }[] = [
    { id: 'experiments', label: 'Experiments' },
    { id: 'strategy', label: 'Strategy' },
    { id: 'idea-lab', label: 'Idea Lab' },
    { id: 'research-lab', label: 'Research Lab' },
    { id: 'series-studio', label: 'Series Studio' },
    { id: 'channels', label: 'Channels' },
    { id: 'learning', label: 'Learning' },
    { id: 'blueprint', label: 'Blueprint' },
    { id: 'studio', label: 'Studio' },
  ];

  function submitDecision(decision: OpportunityDecisionReceipt['decision']) {
    store.recordOpportunityDecision(decision, decisionRationale);
  }
</script>

<div class="space-y-2.5" aria-label="Opportunities V16 Authoritative Decision Inspector">
  {#if store.selectedV16Row}
    {@const row = store.selectedV16Row}
    {@const opp = row.opportunity}

    <!-- 1. Identity, Scope, Priority & Hypothesis -->
    <section class="an-card-elevated space-y-2 text-[9.5px]">
      <div class="flex items-center justify-between gap-1.5">
        <span class="inline-flex items-center gap-1 text-[10.5px] font-bold text-teal-200">
          <FileCheck2 size={13} class="text-teal-400" />
          <span>Decision Inspector — {opp.id}</span>
        </span>
        <span class="an-badge comp">{opp.status}</span>
      </div>

      <label class="flex flex-col gap-0.5 text-slate-400">
        <span class="text-[8.5px] font-semibold uppercase">Selected Opportunity</span>
        <select
          class="an-select"
          aria-label="Select Opportunity V16 in Decision Inspector"
          value={opp.id}
          onchange={(e) => store.selectOpportunityV16(e.currentTarget.value)}
        >
          {#each store.evaluatedV16Portfolio as item (item.opportunity.id)}
            <option value={item.opportunity.id}>
              {item.opportunity.id} [{item.opportunity.status}] — {item.opportunity.category}
            </option>
          {/each}
        </select>
      </label>

      <div
        class="grid grid-cols-3 gap-1.5 rounded border border-slate-800 bg-slate-950/75 p-1.5 text-center"
      >
        <div>
          <div class="text-[8px] text-slate-400 uppercase">Base Value</div>
          <div class="font-mono text-[10.5px] font-bold text-slate-100">
            {row.valueEstimate?.baseScenarioValue !== undefined &&
            row.valueEstimate?.baseScenarioValue !== null
              ? `${row.valueEstimate.currency === 'USD' ? '$' : ''}${row.valueEstimate.baseScenarioValue}`
              : '—'}
          </div>
        </div>
        <div>
          <div class="text-[8px] text-slate-400 uppercase">Effort</div>
          <div class="font-mono text-[10.5px] font-bold text-sky-300">
            {row.feasibility?.estimatedEffortHours !== null &&
            row.feasibility?.estimatedEffortHours !== undefined
              ? `${row.feasibility.estimatedEffortHours}h`
              : '—'}
          </div>
        </div>
        <div>
          <div class="text-[8px] text-slate-400 uppercase">Priority</div>
          <div class="font-mono text-[10.5px] font-bold text-teal-300">
            {row.priority.status === 'rankable' ? `${row.priority.score}/100` : row.priority.status}
          </div>
        </div>
      </div>

      <div class="space-y-1">
        <div class="flex items-center justify-between">
          <strong class="text-teal-300">Hypothesis ({opp.revisionId}):</strong>
          <button
            type="button"
            class="an-btn text-[8.5px]"
            onclick={() => {
              editingHypothesis = !editingHypothesis;
              draftHypothesisText = opp.hypothesis;
            }}
          >
            {editingHypothesis ? 'Cancel' : 'Edit Draft'}
          </button>
        </div>
        {#if editingHypothesis}
          <div class="space-y-1">
            <textarea
              rows="2"
              aria-label="Edit opportunity draft hypothesis"
              class="w-full rounded border border-slate-700 bg-slate-950 p-1.5 text-[9.5px] text-slate-100"
              value={draftHypothesisText}
              oninput={(e) => (draftHypothesisText = e.currentTarget.value)}></textarea>
            <button
              type="button"
              class="an-btn primary w-full justify-center"
              onclick={() => {
                store.updateOpportunityHypothesisDraft(opp.id, draftHypothesisText);
                editingHypothesis = false;
              }}
            >
              Save Draft Revision
            </button>
          </div>
        {:else}
          <p class="text-slate-200">{opp.hypothesis}</p>
        {/if}
        <p class="text-slate-300"><strong>Intervention:</strong> {opp.proposedIntervention}</p>
      </div>

      <!-- Supporting vs Opposing Evidence Passport & Contradiction Detector -->
      <div class="space-y-1 border-t border-slate-800/80 pt-1.5">
        <div class="flex items-center justify-between">
          <strong class="text-sky-300">
            Evidence Passport ({row.evidenceSummary.supportingCount} Sup /
            {row.evidenceSummary.opposingCount} Opp)
          </strong>
          <span class="an-badge comp">{opp.evidenceStatus}</span>
        </div>

        {#if store.selectedOpportunityContradiction}
          <div
            class="rounded border border-amber-500/40 bg-amber-950/25 p-1.5 text-[9px] text-amber-100"
            data-opp-contradiction="true"
          >
            <strong class="text-amber-300">Contradiction Detector:</strong>
            {store.selectedOpportunityContradiction.summary}
          </div>
        {/if}

        {#each store.selectedOpportunityEvidenceItems as ev (ev.id)}
          <div class="rounded border border-slate-800 bg-slate-950/60 p-1.5 text-[9px]">
            <div class="flex justify-between">
              <span
                class="an-badge {ev.direction === 'supporting'
                  ? 'pos'
                  : ev.direction === 'opposing'
                    ? 'crit'
                    : 'comp'}"
              >
                {ev.direction} · {ev.comparability}
              </span>
              <code class="text-[8px] text-slate-400">{ev.sourceRef.entityId}</code>
            </div>
            <p class="mt-0.5 text-slate-200">{ev.observation}</p>
          </div>
        {/each}
      </div>

      <!-- Action-Specific Hard Gate Engine (Overrides Priority Score!) -->
      <div class="space-y-1 border-t border-slate-800/80 pt-1.5">
        <strong class="inline-flex items-center gap-1 text-slate-100">
          <ShieldAlert size={11} class="text-amber-400" />
          <span>Action-Scoped Hard Gates (7-Gate Policy)</span>
        </strong>

        <div class="grid grid-cols-2 gap-1 text-[8.5px]">
          {#each ['investigate', 'prioritize', 'approve-for-validation', 'approve-for-development'] as act (act)}
            {@const check = row.eligibilityByAction[act as keyof typeof row.eligibilityByAction]}
            <div
              class="rounded border p-1 {check.eligible
                ? 'border-emerald-500/35 bg-emerald-950/20 text-emerald-200'
                : 'border-rose-500/40 bg-rose-950/25 text-rose-200'}"
              data-gate-action={act}
              data-gate-eligible={check.eligible}
            >
              <div class="font-bold">{act}</div>
              <div>{check.eligible ? 'Eligible' : 'Blocked'}</div>
            </div>
          {/each}
        </div>

        {#each store.selectedOpportunityGates.filter((g) => g.outcome === 'block' || g.outcome === 'warn' || g.outcome === 'unknown') as g (g.id)}
          <div class="rounded border border-slate-800 bg-slate-950/70 p-1.5 text-[8.5px]">
            <div class="flex items-center justify-between">
              <strong
                class={g.outcome === 'block' || g.outcome === 'unknown'
                  ? 'text-rose-300'
                  : 'text-amber-300'}
              >
                [{g.gate} · {g.action}] {g.outcome.toUpperCase()}
              </strong>
              {#if g.outcome === 'warn' && !g.acknowledgedByUser}
                <button
                  type="button"
                  class="an-btn text-[8px]"
                  onclick={() => store.acknowledgeOpportunityGateWarning(g.id)}
                >
                  Acknowledge
                </button>
              {/if}
            </div>
            <p class="text-slate-300">{g.reason}</p>
          </div>
        {/each}
      </div>

      <!-- Kill Criteria Alert -->
      {#if store.selectedOpportunityKillEval.anyTriggered}
        <div
          class="rounded border border-rose-500/45 bg-rose-950/30 p-1.5 text-[9px] text-rose-200"
        >
          <strong class="text-rose-300">Kill Criterion Triggered:</strong>
          {store.selectedOpportunityKillEval.triggeredCriteria[0].triggerDetail ??
            store.selectedOpportunityKillEval.triggeredCriteria[0].conditionLabel}
        </div>
      {/if}

      <!-- Validation Feedback Loop Summary -->
      {#if store.selectedOpportunityValidationResultEval}
        {@const vf = store.selectedOpportunityValidationResultEval}
        <div class="rounded border border-purple-500/35 bg-purple-950/20 p-1.5 text-[9px]">
          <strong class="text-purple-300">
            Experiment Feedback ({vf.result.outcome}):
          </strong>
          <p class="mt-0.5 text-slate-200">{vf.interpretation.summary}</p>
        </div>
      {/if}
    </section>

    <!-- 2. Human Decision Gate Controls (Creates Append-Only Decision Receipt) -->
    <section
      class="an-card space-y-2 text-[9.5px]"
      aria-label="Human Opportunity Decision Controls"
    >
      <strong class="block text-[10.5px] text-slate-100">
        Human Decision Gate (Readiness Retains Production GO/NO-GO)
      </strong>

      <label class="flex flex-col gap-0.5 text-slate-400">
        <span class="text-[8.5px] uppercase">Decision Rationale (Required for Receipt)</span>
        <input
          type="text"
          aria-label="Opportunity decision rationale"
          class="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[9.5px] text-slate-100"
          value={decisionRationale}
          oninput={(e) => (decisionRationale = e.currentTarget.value)}
        />
      </label>

      <div class="grid grid-cols-2 gap-1">
        <button
          type="button"
          class="an-btn justify-center"
          onclick={() => submitDecision('investigate')}
        >
          Investigate
        </button>

        <button
          type="button"
          class="an-btn justify-center"
          disabled={!row.eligibilityByAction.prioritize.eligible}
          title={row.eligibilityByAction.prioritize.blockingReasons[0] ?? 'Mark prioritized'}
          onclick={() => submitDecision('prioritize')}
        >
          {#if !row.eligibilityByAction.prioritize.eligible}<Lock size={10} />{/if}
          <span>Prioritize</span>
        </button>

        <button
          type="button"
          class="an-btn primary justify-center"
          data-approve-validation-btn="true"
          disabled={!row.eligibilityByAction['approve-for-validation'].eligible}
          title={row.eligibilityByAction['approve-for-validation'].blockingReasons[0] ??
            'Approve for validation proposal'}
          onclick={() => submitDecision('approve-for-validation')}
        >
          {#if !row.eligibilityByAction['approve-for-validation'].eligible}
            <Lock size={10} />
          {/if}
          <span>Approve Validation</span>
        </button>

        <button
          type="button"
          class="an-btn justify-center"
          data-approve-development-btn="true"
          disabled={!row.eligibilityByAction['approve-for-development'].eligible}
          title={row.eligibilityByAction['approve-for-development'].blockingReasons[0] ??
            'Approve for development handoff'}
          onclick={() => submitDecision('approve-for-development')}
        >
          {#if !row.eligibilityByAction['approve-for-development'].eligible}
            <Lock size={10} />
          {/if}
          <span>Approve Development</span>
        </button>

        <button type="button" class="an-btn justify-center" onclick={() => submitDecision('defer')}>
          Defer
        </button>

        <button
          type="button"
          class="an-btn justify-center"
          onclick={() => submitDecision('reject')}
        >
          Reject
        </button>
      </div>

      {#if !row.eligibilityByAction['approve-for-development'].eligible}
        <p class="text-[8.5px] text-amber-200">
          <AlertTriangle size={9} class="mr-0.5 inline text-amber-400" />
          Dev Approval Disabled: {row.eligibilityByAction['approve-for-development']
            .blockingReasons[0]}
        </p>
      {/if}
    </section>

    <!-- 3. Controlled Cross-Module Handoff Bridge (9 Destinations) -->
    <section
      class="an-card space-y-2 text-[9.5px]"
      aria-label="Opportunities V16 Cross-Module Handoff Bridge"
    >
      <div class="flex items-center justify-between">
        <strong class="inline-flex items-center gap-1 text-[10.5px] text-slate-100">
          <Send size={12} class="text-sky-400" />
          <span>Controlled Handoff (9 Destinations)</span>
        </strong>
        <span class="an-badge pos">Preview Only</span>
      </div>

      <div class="grid grid-cols-3 gap-1">
        {#each handoffTargets as tgt (tgt.id)}
          <button
            type="button"
            data-opp-handoff={tgt.id}
            class="an-btn justify-center text-[9px] {opp.nextOwnerModule === tgt.id
              ? 'primary'
              : ''}"
            onclick={() => store.prepareOpportunityBridgeHandoff(tgt.id)}
          >
            {tgt.label}
          </button>
        {/each}
      </div>

      {#if store.workspaceV16Handoffs.length > 0}
        <div class="space-y-1 border-t border-slate-800/80 pt-1.5">
          {#each store.workspaceV16Handoffs.slice(0, 2) as hnd (hnd.id)}
            <div class="rounded border border-slate-800 bg-slate-950/60 p-1.5 text-[9px]">
              <div class="flex justify-between">
                <strong class="text-sky-300">→ {hnd.targetModule}</strong>
                <span class="an-badge comp">{hnd.status}</span>
              </div>
              <p class="mt-0.5 text-slate-300">{hnd.requestedAction}</p>
              {#if hnd.status === 'draft'}
                <button
                  type="button"
                  class="an-btn primary mt-1 w-full justify-center"
                  onclick={() => store.approveOpportunityV16HandoffPreview(hnd.id)}
                >
                  <CheckCircle2 size={10} />
                  <span>Approve Structured Preview</span>
                </button>
              {/if}
            </div>
          {/each}
        </div>
      {/if}
    </section>

    <!-- 4. Bounded Contextual AI Opportunity Council (3 MVP + 6 Optional) -->
    <section class="an-card space-y-2 text-[9.5px]" aria-label="AI Opportunity Council">
      <div class="flex items-center justify-between">
        <strong class="inline-flex items-center gap-1 text-[10.5px] text-purple-200">
          <Bot size={13} class="text-purple-400" />
          <span>AI Opportunity Council ({store.activeOpportunityCouncil.length}/9)</span>
        </strong>
        <button
          type="button"
          class="an-btn text-[8.5px]"
          onclick={() => {
            showAllCouncil = !showAllCouncil;
            store.activeExtraOpportunityCouncilIds = showAllCouncil
              ? store.opportunityCouncilProfiles.filter((s) => !s.mvpDefault).map((s) => s.id)
              : [];
          }}
        >
          {showAllCouncil ? 'MVP 3 Only' : 'Expand All 9'}
        </button>
      </div>
      {#each store.activeOpportunityCouncil as sp (sp.id)}
        <div class="rounded border border-slate-800 bg-slate-950/65 p-1.5 text-[9px]">
          <strong class="text-purple-300">{sp.name}</strong>
          <p class="mt-0.5 text-slate-300">{sp.simulatedAssessment}</p>
        </div>
      {/each}
    </section>
  {/if}
</div>
