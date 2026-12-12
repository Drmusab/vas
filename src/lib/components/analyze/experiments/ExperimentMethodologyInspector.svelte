<script lang="ts">
  import { AlertTriangle, Bot, CheckCircle2, Cpu, ShieldAlert, ShieldCheck } from 'lucide-svelte';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();
  let showAllCouncil = $state(false);
</script>

<div class="space-y-2.5" aria-label="Experiments V18 Methodology and Validity Inspector">
  {#if store.selectedV18Row}
    {@const row = store.selectedV18Row}

    <!-- 1. Provider Capability & 3-Level Feasibility Inspector (Section 15) -->
    <section class="an-card-elevated space-y-1.5 text-[9.5px]">
      <div class="flex items-center justify-between gap-1">
        <strong class="inline-flex items-center gap-1 text-[10.5px] text-teal-200">
          <Cpu size={13} class="text-teal-400" />
          <span>Provider Feasibility — {row.record.id}</span>
        </strong>
        <span class="an-badge {row.feasibility.feasible ? 'pos' : 'crit'}">
          {row.feasibility.feasible ? 'Compatible' : 'Blocked'}
        </span>
      </div>

      {#if row.capability}
        <div class="rounded border border-slate-800 bg-slate-950/75 p-2 space-y-1">
          <div class="flex items-center justify-between">
            <strong class="text-slate-100">{row.capability.providerName}</strong>
            <span class="an-badge comp">Level {row.capability.feasibilityLevel}</span>
          </div>
          <div class="grid grid-cols-2 gap-1 text-[8.5px] text-slate-400">
            <span
              >Assignment: <code class="text-sky-300">{row.capability.assignmentControl}</code
              ></span
            >
            <span
              >Granularity: <code class="text-teal-300">{row.capability.resultGranularity}</code
              ></span
            >
            <span>State: <code>{row.capability.verificationState}</code></span>
            <span>Exec: <code>{row.capability.executionMode}</code></span>
          </div>
          <p class="text-[8.5px] text-amber-200">{row.capability.limitations[0]}</p>
        </div>
      {/if}

      {#each row.feasibility.blockingReasons as br (br)}
        <p class="text-[9px] text-rose-300">• {br}</p>
      {/each}
    </section>

    <!-- 2. 11-Gate Experiment Validity Inspector (Section 22 — Non-Compensatory!) -->
    <section
      class="an-card space-y-1.5 text-[9.5px]"
      aria-label="11-Gate Experiment Validity Inspector"
    >
      <div class="flex items-center justify-between">
        <strong class="inline-flex items-center gap-1 text-[10.5px] text-slate-100">
          <ShieldCheck size={13} class="text-teal-400" />
          <span>11-Gate Validity Inspector</span>
        </strong>
        <span
          class="an-badge {row.validityEval.overallValidity === 'valid'
            ? 'pos'
            : row.validityEval.overallValidity === 'invalid'
              ? 'crit'
              : 'comp'}"
          data-v18-overall-validity={row.validityEval.overallValidity}
        >
          {row.validityEval.overallValidity} · {row.validityEval.permittedInterpretation}
        </span>
      </div>

      <p class="text-[8.5px] text-slate-400">
        Mandatory methodological failures never average away, and human review cannot convert an
        invalid run into a valid one.
      </p>

      {#if row.validityAssessment}
        <div class="space-y-1">
          {#each row.validityAssessment.gates as g (g.id)}
            <div
              class="rounded border p-1.5 text-[8.5px] {g.outcome === 'blocked'
                ? 'border-rose-500/45 bg-rose-950/25 text-rose-100'
                : g.outcome === 'warning' || g.outcome === 'not-evaluated'
                  ? 'border-amber-500/35 bg-amber-950/20 text-amber-100'
                  : 'border-slate-800 bg-slate-950/60 text-slate-300'}"
              data-validity-gate={g.kind}
              data-validity-outcome={g.outcome}
            >
              <div class="flex items-center justify-between">
                <strong class="text-slate-100">{g.label}</strong>
                <span
                  class="an-badge {g.outcome === 'passed'
                    ? 'pos'
                    : g.outcome === 'blocked'
                      ? 'crit'
                      : 'comp'}"
                >
                  {g.outcome}
                </span>
              </div>
              <p class="mt-0.5">{g.explanation}</p>
              {#if g.remediation}
                <p class="mt-0.5 text-teal-300">Remediation: {g.remediation}</p>
              {/if}
            </div>
          {/each}
        </div>
      {/if}
    </section>

    <!-- 3. Quantitative & Policy Guardrail Monitor (Section 26) -->
    <section class="an-card space-y-1.5 text-[9.5px]" aria-label="Experiment Guardrail Monitor">
      <div class="flex items-center justify-between">
        <strong class="inline-flex items-center gap-1 text-[10.5px] text-slate-100">
          <ShieldAlert size={13} class="text-amber-400" />
          <span>Guardrail Intelligence ({row.guardrails.length})</span>
        </strong>
        <span class="an-badge {row.guardrailEval.allMandatorySatisfied ? 'pos' : 'crit'}">
          {row.guardrailEval.allMandatorySatisfied ? 'Satisfied' : 'BLOCKED'}
        </span>
      </div>

      {#if row.guardrails.length === 0}
        <p class="text-[8.5px] text-slate-400">No guardrails attached to this historical record.</p>
      {:else}
        {#each row.guardrails as grd (grd.id)}
          <div
            class="rounded border p-1.5 text-[8.5px] {grd.outcome === 'breached'
              ? 'border-rose-500/50 bg-rose-950/30 text-rose-100'
              : 'border-slate-800 bg-slate-950/65 text-slate-300'}"
          >
            <div class="flex items-center justify-between">
              <strong class="text-slate-100">{grd.label}</strong>
              <span class="an-badge {grd.outcome === 'passed' ? 'pos' : 'crit'}">
                {grd.outcome === 'breached' ? 'BLOCKED' : grd.outcome}
              </span>
            </div>
            <div class="text-[8px] text-slate-400">Owner: {grd.ownerModule}</div>
            <p class="mt-0.5">{grd.observedSummary}</p>
          </div>
        {/each}
      {/if}
    </section>

    <!-- 4. Ordinal Confounder Inspector (Section 24 — Zero Arbitrary Radar Decimals!) -->
    <section class="an-card space-y-1.5 text-[9.5px]" aria-label="Ordinal Confounder Inspector">
      <div class="flex items-center justify-between">
        <strong class="inline-flex items-center gap-1 text-[10.5px] text-slate-100">
          <AlertTriangle size={12} class="text-sky-400" />
          <span>Confounder &amp; Bias Inspector</span>
        </strong>
        <span class="an-badge sim">Ordinal States Only</span>
      </div>
      {#if row.confounders.length === 0}
        <div
          class="rounded border border-slate-800 bg-slate-950/60 p-1.5 text-[8.5px] text-slate-300"
        >
          <CheckCircle2 size={10} class="mr-1 inline text-emerald-400" />
          <span>State: <code>no-detected-issue</code> under concurrent split.</span>
        </div>
      {:else}
        {#each row.confounders as cf (cf.id)}
          <div class="rounded border border-slate-800 bg-slate-950/70 p-1.5 text-[8.5px]">
            <div class="flex items-center justify-between">
              <strong class="text-sky-300">{cf.category}</strong>
              <span
                class="an-badge {cf.state === 'material-concern'
                  ? 'crit'
                  : cf.state === 'no-detected-issue'
                    ? 'pos'
                    : 'comp'}"
              >
                {cf.state}
              </span>
            </div>
            <p class="mt-0.5 text-slate-200">{cf.description}</p>
            <p class="mt-0.5 text-amber-200">Impact: {cf.interpretationImpact}</p>
          </div>
        {/each}
      {/if}
    </section>

    <!-- 5. Bounded Contextual AI Experiment Council (Section 39 — 3 MVP + 7 Optional) -->
    <section class="an-card space-y-1.5 text-[9.5px]" aria-label="AI Experiment Council">
      <div class="flex items-center justify-between">
        <strong class="inline-flex items-center gap-1 text-[10.5px] text-purple-200">
          <Bot size={13} class="text-purple-400" />
          <span>AI Experiment Council ({store.activeExperimentCouncil.length}/10)</span>
        </strong>
        <button
          type="button"
          class="an-btn text-[8.5px]"
          onclick={() => {
            showAllCouncil = !showAllCouncil;
            store.activeExtraExperimentCouncilIds = showAllCouncil
              ? store.experimentCouncilProfiles.filter((s) => !s.mvpDefault).map((s) => s.id)
              : [];
          }}
        >
          {showAllCouncil ? 'MVP 3 Only' : 'Expand All 10'}
        </button>
      </div>
      {#each store.activeExperimentCouncil as sp (sp.id)}
        <div class="rounded border border-slate-800 bg-slate-950/65 p-1.5 text-[8.5px]">
          <strong class="text-purple-300">{sp.name}</strong>
          <p class="mt-0.5 text-slate-200">{sp.simulatedAssessment}</p>
          <p class="mt-0.5 text-[8px] text-slate-400">Boundary: {sp.prohibitedBoundary}</p>
        </div>
      {/each}
    </section>
  {/if}
</div>
