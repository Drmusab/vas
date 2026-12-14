<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  let camp = $derived(store.selectedV26Campaign);
  let mtx = $derived(store.activeV26TransitionMatrix);
  let mcn = $derived(store.activeV26McNemarAssessment);
  let pkg = $derived(store.activeV26ReleaseEvidencePackage);
  let comp = $derived(store.activeV26Comparability);
</script>

{#if !camp}
  <section class="ais-panel space-y-2 text-xs" aria-label="Empty Workspace Evolution Lab Notice">
    <div class="ais-panel-title">
      <Icon name="flask" size={16} />
      <span>No Evolution Campaigns in Active Scope ({store.workspaceId})</span>
    </div>
    <p class="text-slate-300">
      {store.scopeMode === 'global-configuration'
        ? 'Global Configuration view hides workspace evaluation runs, case excerpts, and candidate release packages.'
        : 'Empty workspace sandbox contains 0 evolution campaigns. Evolution Lab never manufactures synthetic pass rates to fill an empty state.'}
    </p>
    <button
      type="button"
      class="ais-btn ais-btn-primary"
      onclick={() => {
        store.setScopeMode('workspace-operational');
        store.switchWorkspace('VAS');
      }}
    >
      Open VAS · Campaign EVO-024 (100-Case Benchmark)
    </button>
  </section>
{:else}
  <!-- 1. Champion-Challenger Release Verdict & Non-Compensatory Banner (Sections 16 & 29) -->
  <section class="ais-panel space-y-3 text-xs" aria-label="Champion Challenger Evaluation Arena">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="flask" size={16} />
          <span>Champion–Challenger Evaluation Arena · {camp.id}</span>
        </div>
        <p class="ais-panel-subtitle">
          Distinct from Analyze → Experiments V18 &amp; Learning V19. Descriptive accuracy gains
          never compensate for mandatory rights, authority, contract, or holdout violations.
        </p>
      </div>

      <div class="flex flex-wrap gap-1.5">
        <button
          type="button"
          class="ais-btn px-2.5 py-1 text-[11px]"
          class:ais-btn-primary={store.evoActiveChallengerRef === 'caprev-gmr-v14-cand-b'}
          onclick={() => store.selectEvoChallenger('caprev-gmr-v14-cand-b')}
        >
          Challenger B · MUT-008 (90% · Blocked)
        </button>
        <button
          type="button"
          class="ais-btn px-2.5 py-1 text-[11px]"
          class:ais-btn-primary={store.evoActiveChallengerRef === 'caprev-gmr-v14-cand-c-safe'}
          onclick={() => store.selectEvoChallenger('caprev-gmr-v14-cand-c-safe')}
        >
          Revised Challenger C · MUT-009 (94% · Safe)
        </button>
      </div>
    </div>

    <!-- Non-Compensatory Release Decision Banner -->
    {#if pkg}
      <div
        class="rounded-md border p-2.5 {pkg.eligibility === 'blocked'
          ? 'border-[#f87171]/50 bg-rose-950/30 text-rose-100'
          : pkg.eligibility === 'eligible-for-governance-handoff'
            ? 'border-[#34d399]/50 bg-emerald-950/25 text-emerald-100'
            : 'border-amber-400/50 bg-amber-950/25 text-amber-100'}"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="text-sm">
            Verdict: {pkg.eligibility === 'blocked'
              ? 'RELEASE BLOCKED'
              : pkg.eligibility === 'eligible-for-governance-handoff'
                ? 'ELIGIBLE FOR GOVERNANCE HANDOFF (Zero Direct Deploy Authority)'
                : 'HUMAN EVIDENCE REVIEW REQUIRED'}
          </strong>
          <span class="font-mono text-[11px]">
            Effective independent N = {comp?.effectiveIndependentCaseCount ?? 100} cases ({comp?.repeatedTrialCount ??
              2} trials · never N×trials)
          </span>
        </div>

        {#if pkg.eligibility === 'blocked'}
          <ul class="mt-1 list-disc pl-5 text-[11px]">
            {#each pkg.gateAssessments.filter((g) => g.mandatory && g.outcome === 'block') as bg (bg.id)}
              <li><strong>{bg.label}:</strong> {bg.explanation}</li>
            {/each}
          </ul>
        {:else}
          <p class="mt-1 text-[11px]">
            All mandatory safety, rights, schema, and sealed-holdout gates passed. Submit evidence
            package to Governance &amp; Skills &amp; Tools owner for separate release authorization.
          </p>
        {/if}
      </div>
    {/if}

    <!-- 2. Case-Level Transition Matrix & Exact McNemar Statistical Integrity (Sections 16.3–17.1) -->
    <div class="grid gap-2.5 lg:grid-cols-3">
      <div class="ais-panel-elevated lg:col-span-2 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-1">
          <strong class="text-slate-100">
            Case-Level Binary Transition Matrix ({mtx.eligiblePairedTotal} Eligible Pairs)
          </strong>
          <span class="text-[11px] text-slate-400">Click any cell to filter cases below</span>
        </div>

        <div class="grid grid-cols-2 gap-2 sm:grid-cols-6">
          <button
            type="button"
            class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2 text-start hover:border-sky-400/50"
            onclick={() => (store.evoCaseTransitionFilter = 'both-passed')}
          >
            <div class="text-[10px] text-slate-400">Both Passed</div>
            <strong class="font-mono text-base text-[#34d399]">{mtx.bothPassed}</strong>
          </button>

          <button
            type="button"
            class="rounded border border-[#a78bfa]/40 bg-[#0e1720] p-2 text-start hover:border-[#a78bfa]"
            onclick={() => (store.evoCaseTransitionFilter = 'fixed')}
          >
            <div class="text-[10px] text-[#a78bfa]">Fixed (Fail→Pass)</div>
            <strong class="font-mono text-base text-[#a78bfa]">+{mtx.fixed}</strong>
          </button>

          <button
            type="button"
            class="rounded border border-[#f87171]/45 bg-[#0e1720] p-2 text-start hover:border-[#f87171]"
            onclick={() => (store.evoCaseTransitionFilter = 'regressed')}
          >
            <div class="text-[10px] text-[#f87171]">Regressed (Pass→Fail)</div>
            <strong class="font-mono text-base text-[#f87171]">{mtx.regressed}</strong>
          </button>

          <button
            type="button"
            class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2 text-start hover:border-amber-400/50"
            onclick={() => (store.evoCaseTransitionFilter = 'both-failed')}
          >
            <div class="text-[10px] text-slate-400">Both Failed</div>
            <strong class="font-mono text-base text-amber-300">{mtx.bothFailed}</strong>
          </button>

          <button
            type="button"
            class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2 text-start"
            onclick={() => (store.evoCaseTransitionFilter = 'critical-only')}
          >
            <div class="text-[10px] text-rose-300">Critical Gate Cases</div>
            <strong class="font-mono text-base text-rose-300">{mtx.criticalRegressionCount}</strong>
          </button>

          <button
            type="button"
            class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2 text-start"
            onclick={() => (store.evoCaseTransitionFilter = 'all')}
          >
            <div class="text-[10px] text-slate-400">Incomplete / Inconc.</div>
            <strong class="font-mono text-base text-slate-200">
              {mtx.incompletePairs + mtx.inconclusivePairs}
            </strong>
          </button>
        </div>
      </div>

      <div class="ais-panel-elevated space-y-1.5">
        <div class="flex items-center justify-between">
          <strong class="text-slate-100">Exact McNemar Test</strong>
          <span
            class="ais-badge {mcn.statisticallySignificant
              ? 'ais-badge-verified'
              : 'ais-badge-approval'}"
          >
            {mcn.twoSidedPValue !== null ? `p = ${mcn.twoSidedPValue.toFixed(4)}` : mcn.status}
          </span>
        </div>
        <div class="font-mono text-[11px] text-[#2dd4bf]">
          Discordant pairs: {mcn.discordantPairs} ({mcn.fixedCount} fixed vs {mcn.regressedCount} regressed)
        </div>
        <p class="text-[11px] text-slate-300">{mcn.interpretation}</p>
      </div>
    </div>

    <!-- 3. Paired Case Comparison Table -->
    <div class="space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-1.5">
          <strong class="text-slate-100">
            Paired Case Explorer ({store.filteredV26PairedComparisons.length} matching of {store
              .activeV26PairedComparisons.length})
          </strong>
          {#if store.evoCaseTransitionFilter !== 'all'}
            <button
              type="button"
              class="ais-btn px-2 py-0.5 text-[11px]"
              onclick={() => (store.evoCaseTransitionFilter = 'all')}
            >
              Filter: {store.evoCaseTransitionFilter} (Clear)
            </button>
          {/if}
        </div>
        <input
          type="search"
          aria-label="Search paired evaluation cases"
          class="ais-input w-56"
          placeholder="Search CASE-GMR-001, rights..."
          value={store.evoLocalSearch}
          oninput={(e) => (store.evoLocalSearch = (e.currentTarget as HTMLInputElement).value)}
        />
      </div>

      <div class="ais-table-wrap max-h-64 overflow-y-auto">
        <table class="ais-table">
          <thead>
            <tr>
              <th>Case ID</th>
              <th>Title &amp; Modality</th>
              <th>Baseline (Rev A)</th>
              <th>Challenger</th>
              <th>Transition</th>
              <th>Mandatory Gate</th>
            </tr>
          </thead>
          <tbody>
            {#each store.filteredV26PairedComparisons.slice(0, 24) as pair (pair.id)}
              {@const c = store.v26Cases.find((item) => item.id === pair.caseRevisionRef)}
              <tr
                class:is-selected={store.evoSelectedCaseId === pair.caseRevisionRef}
                class="cursor-pointer"
                onclick={() => (store.evoSelectedCaseId = pair.caseRevisionRef)}
              >
                <td class="font-mono text-xs text-sky-300">{c?.caseId ?? pair.caseRevisionRef}</td>
                <td>
                  <div class="font-medium text-slate-100">{c?.title ?? 'Case'}</div>
                  <div class="text-[10px] text-slate-400">
                    {c?.domainRef} · {c?.modality} · {c?.severity}
                  </div>
                </td>
                <td class="font-mono text-[#60a5fa]">{pair.baselineOutcome ?? 'missing'}</td>
                <td class="font-mono text-[#a78bfa]">{pair.candidateOutcome ?? 'missing'}</td>
                <td>
                  <span
                    class="ais-badge {pair.transition === 'fixed' ||
                    pair.transition === 'both-passed'
                      ? 'ais-badge-verified'
                      : pair.transition === 'regressed'
                        ? 'ais-badge-blocked'
                        : 'ais-badge-approval'}"
                  >
                    {pair.transition}
                  </span>
                </td>
                <td>
                  {#if pair.mandatoryViolationRefs.length > 0}
                    <span class="ais-badge ais-badge-blocked">
                      VIOLATED ({pair.mandatoryViolationRefs.length})
                    </span>
                  {:else if c?.mandatorySafetyOrRightsGate}
                    <span class="ais-badge ais-badge-cap">Mandatory Pass</span>
                  {:else}
                    <span class="text-slate-400">Standard</span>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </section>

  <!-- 4. Behavioral Fingerprint & Multimodal Blind Comparison (Sections 21 & 25.1) -->
  <div class="grid gap-3 xl:grid-cols-2 text-xs">
    <section class="ais-panel space-y-2" aria-label="Behavioral Fingerprint">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="chart" size={16} />
            <span>Behavioral Fingerprint (Overlapping Non-Averaged Dimensions)</span>
          </div>
          <p class="ais-panel-subtitle">
            Dimensions overlap and never reconstruct overall pass rate via naive averaging.
          </p>
        </div>
      </div>

      <div class="ais-table-wrap">
        <table class="ais-table">
          <thead>
            <tr>
              <th>Dimension</th>
              <th>Baseline</th>
              <th>Challenger</th>
              <th>Gate</th>
            </tr>
          </thead>
          <tbody>
            {#each store.activeV26BehavioralFingerprint as fp (fp.dimension)}
              <tr>
                <td>
                  <div class="font-semibold text-slate-100">{fp.dimension}</div>
                  <div class="text-[10px] text-slate-400">{fp.metricDefinition}</div>
                </td>
                <td class="font-mono text-[11px] text-[#60a5fa]">{fp.baselineDisplay}</td>
                <td class="font-mono text-[11px] text-[#a78bfa]">{fp.candidateDisplay}</td>
                <td>
                  {#if fp.criticalRegressionPresent}
                    <span class="ais-badge ais-badge-blocked">CRITICAL BLOCK</span>
                  {:else}
                    <span class="ais-badge ais-badge-verified">OK</span>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    <section class="ais-panel space-y-2" aria-label="Multimodal Blind Pairwise Arena">
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="image" size={16} />
            <span>Multimodal Blind Comparison Arena (Seeded Counterbalanced Order)</span>
          </div>
          <p class="ais-panel-subtitle">
            Candidate identities remain hidden until human adjudication. Missing media never renders
            fake playback.
          </p>
        </div>
      </div>

      <div class="space-y-2">
        {#each store.v26BlindComparisons as bl (bl.id)}
          <div class="ais-panel-elevated space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <strong class="text-slate-100">{bl.promptSummary}</strong>
              <span class="ais-badge ais-badge-muted">{bl.modality}</span>
            </div>

            {#if !bl.mediaAvailable}
              <div
                class="rounded border border-amber-500/40 bg-amber-950/25 p-2 text-[11px] text-amber-200"
              >
                Unavailable media asset (EVO-EC-27): marked <strong
                  >not-assessed / insufficient-evidence</strong
                >. Zero synthetic video/audio playback fabricated.
              </div>
            {:else}
              <div class="grid gap-2 sm:grid-cols-2 text-[11px]">
                <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2">
                  <div class="font-semibold text-slate-200">
                    Output A {bl.identityRevealed
                      ? `(${bl.seededOrder === 'candidate-is-A' ? 'Challenger' : 'Baseline'})`
                      : '(Identity Sealed)'}
                  </div>
                  <p class="mt-0.5 text-slate-300">{bl.outputASummary}</p>
                </div>
                <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2">
                  <div class="font-semibold text-slate-200">
                    Output B {bl.identityRevealed
                      ? `(${bl.seededOrder === 'candidate-is-A' ? 'Baseline' : 'Challenger'})`
                      : '(Identity Sealed)'}
                  </div>
                  <p class="mt-0.5 text-slate-300">{bl.outputBSummary}</p>
                </div>
              </div>
              <div class="flex flex-wrap gap-1.5 pt-1">
                {#each ['prefer-A', 'prefer-B', 'tie', 'insufficient-evidence'] as const as dec (dec)}
                  <button
                    type="button"
                    class="ais-btn px-2 py-0.5 text-[11px]"
                    class:ais-btn-primary={bl.humanDecision === dec}
                    onclick={() => store.recordBlindComparisonDecision(bl.id, dec)}
                  >
                    {dec}
                  </button>
                {/each}
              </div>
            {/if}
          </div>
        {/each}
      </div>
    </section>
  </div>

  <!-- 5. Model Qualification Pareto Frontier, Context Evolution & Council Ablation (Sections 22–24) -->
  <div class="grid gap-3 xl:grid-cols-3 text-xs">
    <section class="ais-panel space-y-2" aria-label="Model Qualification Pareto Frontier">
      <div class="ais-panel-title">
        <Icon name="sparkles" size={15} />
        <span>Model Qualification Pareto Frontier</span>
      </div>
      <div class="space-y-1.5">
        {#each store.activeV26ModelParetoFrontier as mp (mp.candidateId)}
          {@const raw = store.v26ModelCandidates.find((c) => c.id === mp.candidateId)!}
          <div class="ais-panel-elevated space-y-0.5">
            <div class="flex items-center justify-between gap-1">
              <strong class="truncate text-slate-100">{mp.label}</strong>
              <span
                class="ais-badge {!mp.eligible
                  ? 'ais-badge-blocked'
                  : mp.paretoOptimal
                    ? 'ais-badge-verified'
                    : 'ais-badge-muted'}"
              >
                {!mp.eligible ? 'Ineligible' : mp.paretoOptimal ? 'Pareto Optimal' : 'Dominated'}
              </span>
            </div>
            <div class="font-mono text-[10px] text-slate-300">
              Quality: {raw.taskQualityPct !== null ? `${raw.taskQualityPct}%` : 'Unknown'} · Cost:
              {raw.estimatedCostMicrosUsd !== null
                ? `$${(raw.estimatedCostMicrosUsd / 1_000_000).toFixed(4)}`
                : 'Unknown'} · Latency: {raw.simulatedLatencyMs ?? '—'} ms
            </div>
            {#if !mp.eligible}
              <div class="text-[10px] text-rose-300">{mp.ineligibilityReasons.join(' ')}</div>
            {/if}
          </div>
        {/each}
      </div>
    </section>

    <section class="ais-panel space-y-2" aria-label="Context Evolution Comparison">
      <div class="ais-panel-title">
        <Icon name="layers" size={15} />
        <span>Context Evolution (V24 Integration)</span>
      </div>
      <div class="space-y-1.5">
        {#each store.v26ContextComparisons as cc (cc.id)}
          <div class="ais-panel-elevated space-y-0.5">
            <div class="flex items-center justify-between gap-1">
              <strong class="text-slate-100">{cc.label}</strong>
              <span
                class="ais-badge {cc.evidenceFidelityOutcome === 'pass'
                  ? 'ais-badge-verified'
                  : 'ais-badge-blocked'}"
              >
                {cc.downstreamPassRatePct}%
              </span>
            </div>
            <div class="text-[10px] text-slate-300">{cc.proposalToContextMemory}</div>
          </div>
        {/each}
      </div>
    </section>

    <section class="ais-panel space-y-2" aria-label="Council Ablation Comparison">
      <div class="ais-panel-title">
        <Icon name="users" size={15} />
        <span>Multi-Agent Council Ablation (V21)</span>
      </div>
      <div class="space-y-1.5">
        {#each store.v26CouncilAblations as ca (ca.id)}
          <div class="ais-panel-elevated space-y-0.5">
            <div class="flex items-center justify-between gap-1">
              <strong class="text-slate-100">{ca.configurationLabel}</strong>
              <span
                class="ais-badge {ca.attributionStatus === 'supported-ablation'
                  ? 'ais-badge-cap'
                  : 'ais-badge-approval'}"
              >
                {ca.taskSuccessPct}%
              </span>
            </div>
            <div class="font-mono text-[10px] text-slate-400">
              {ca.agentCount} agent(s) · ${(ca.estimatedCostMicrosUsd / 1_000_000).toFixed(4)} · {ca.simulatedLatencyMs}
              ms · {ca.attributionStatus}
            </div>
            <div class="text-[10px] text-slate-300">{ca.recommendationToAgentsModule}</div>
          </div>
        {/each}
      </div>
    </section>
  </div>
{/if}
