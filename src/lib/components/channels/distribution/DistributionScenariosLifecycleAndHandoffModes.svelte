<script lang="ts">
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  let { mode }: { mode: 'scenarios' | 'lifecycle' | 'handoff' } = $props();
  const store = channelsWorkspace();
  const workspaceImpactReports = $derived(
    store.dataset.v29Distribution.impactReports.filter(
      (r) => r.workspaceId === store.activeWorkspaceId,
    ),
  );
</script>

{#if mode === 'scenarios'}
  <!-- Sections 17 & 22: Operational Resource-Constrained Scenario Lab & Distribution Playbooks -->
  <div class="flex flex-col gap-3">
    <section class="chn-panel flex flex-col gap-2.5" aria-label="Distribution Scenario Lab">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">
            Operational Distribution Scenario Lab (Shared Asset Economics · Zero Reach Forecasts)
          </h2>
          <p class="text-xs text-slate-400">
            Compares preparation and review workload within campaign {store.v29SelectedPlan
              ?.revisionId}. Shared production tasks are counted once, completed work contributes
            0.0h, and unknown estimates (<code>null</code>) are never treated as 0.
          </p>
        </div>
        <span class="chn-badge chn-badge-ai">
          Campaign Operational Scope · Distinct from Strategy &rarr; Scenario Lab
        </span>
      </div>

      <div class="chn-table-wrap">
        <table class="chn-table">
          <thead>
            <tr>
              <th>Scenario Alternative</th>
              <th>Bindings / Unique Dests</th>
              <th>Known Remaining Effort</th>
              <th>Shared Work (Counted Once)</th>
              <th>Unknown Est.</th>
              <th>Remaining Budget</th>
              <th>Mandatory Cov.</th>
              <th>Feasibility</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {#each store.v29ScenarioEvaluations as ev (ev.scenarioRef)}
              <tr
                class:selected-row={store.v29SelectedScenario?.id === ev.scenarioRef}
                class="cursor-pointer"
                onclick={() => (store.v29SelectedScenarioId = ev.scenarioRef)}
              >
                <td class="font-semibold text-slate-100">{ev.scenarioName}</td>
                <td>
                  {ev.bindingCount} bindings / {ev.uniqueDestinationCount} dests
                </td>
                <td class="font-mono text-slate-200">{ev.knownRemainingHours.toFixed(1)} h</td>
                <td class="font-mono text-teal-300">{ev.sharedWorkHoursCountedOnce.toFixed(1)} h</td
                >
                <td>
                  {#if ev.unknownEstimateCount > 0}
                    <span class="chn-badge chn-badge-warn">{ev.unknownEstimateCount} unknown</span>
                  {:else}
                    <span class="text-slate-400">0</span>
                  {/if}
                </td>
                <td class="font-mono">
                  {ev.remainingBudgetHours === null
                    ? 'Unbounded'
                    : `${ev.remainingBudgetHours.toFixed(1)} h`}
                </td>
                <td>
                  {ev.fullyCoveredObligationCount} / {ev.mandatoryObligationCount}
                </td>
                <td>
                  <span
                    class="chn-badge {ev.feasibility === 'eligible'
                      ? 'chn-badge-pass'
                      : ev.feasibility === 'conditional'
                        ? 'chn-badge-dist'
                        : ev.feasibility === 'unknown'
                          ? 'chn-badge-warn'
                          : 'chn-badge-block'}"
                  >
                    {ev.feasibility}
                  </span>
                </td>
                <td>
                  <div class="flex flex-wrap gap-1">
                    <button
                      type="button"
                      class="chn-btn px-2 py-0.5 text-[10px]"
                      onclick={(e) => {
                        e.stopPropagation();
                        store.v29SelectedScenarioId = ev.scenarioRef;
                        store.previewV29ScenarioAdoption(ev.scenarioRef);
                      }}
                    >
                      Diff
                    </button>
                    <button
                      type="button"
                      class="chn-btn chn-btn-primary px-2 py-0.5 text-[10px]"
                      onclick={(e) => {
                        e.stopPropagation();
                        store.adoptV29ScenarioAsDraftPlan(ev.scenarioRef);
                      }}
                    >
                      Adopt as Draft
                    </button>
                  </div>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>

      {#if store.v29ScenarioAdoptionPreviewDiff}
        <div class="chn-card border-teal-500/50 text-xs">
          <strong class="text-teal-200">Scenario Adoption Plan Revision Diff Preview:</strong>
          <div class="mt-1 grid gap-2 sm:grid-cols-3 text-[11px]">
            <div>
              Added Bindings:
              <code
                >{store.v29ScenarioAdoptionPreviewDiff.addedBindingRefs.join(', ') || 'None'}</code
              >
            </div>
            <div>
              Removed Bindings:
              <code
                >{store.v29ScenarioAdoptionPreviewDiff.removedBindingRefs.join(', ') ||
                  'None'}</code
              >
            </div>
            <div>
              Budget: {store.v29ScenarioAdoptionPreviewDiff.previousBudgetHours ?? 'null'}h &rarr;
              {store.v29ScenarioAdoptionPreviewDiff.candidateBudgetHours ?? 'null'}h
            </div>
          </div>
        </div>
      {/if}
    </section>

    <div class="grid gap-3 lg:grid-cols-2">
      <!-- 17.3 & 17.7 Deduplicated Preparation Work Items + Marginal Contribution -->
      <section class="chn-panel flex flex-col gap-2" aria-label="Shared Preparation Work Ledger">
        <h3 class="text-xs font-semibold text-slate-100">
          Unique Preparation Work Items &amp; Marginal Contribution ({store.v29SelectedBinding?.id})
        </h3>
        {#if store.v29SelectedMarginalContribution}
          <div class="chn-card text-[11px]">
            <div class="font-semibold text-slate-100">
              Marginal Impact ({store.v29SelectedMarginalContribution.action}
              {store.v29SelectedMarginalContribution.bindingRevisionRef}):
            </div>
            <div class="mt-0.5 text-slate-300">
              Delta Effort: <code
                >{store.v29SelectedMarginalContribution.deltaKnownEffortHours}h</code
              >
              · Unique Concepts:
              <code
                >{store.v29SelectedMarginalContribution.additionalUniqueConceptCoverage.join(
                  ', ',
                ) || 'Complementary purpose/locale'}</code
              >
            </div>
            <div class="mt-0.5 text-[10px] text-slate-400">
              {store.v29SelectedMarginalContribution.qualitativeReachRationale}
            </div>
          </div>
        {/if}
        <div class="chn-table-wrap">
          <table class="chn-table">
            <thead>
              <tr>
                <th>Work Item</th>
                <th>Kind</th>
                <th>Remaining</th>
                <th>Consuming Bindings</th>
              </tr>
            </thead>
            <tbody>
              {#each store.dataset.v29Distribution.workItems as wi (wi.id)}
                <tr>
                  <td>
                    <div class="font-medium text-slate-100">{wi.label}</div>
                    <div class="text-[10px] text-slate-400">{wi.ownerModuleRef} · {wi.status}</div>
                  </td>
                  <td><span class="chn-badge">{wi.kind}</span></td>
                  <td class="font-mono">
                    {wi.status === 'completed'
                      ? '0.0 h (done)'
                      : wi.estimatedRemainingHours === null
                        ? 'null (unknown)'
                        : `${wi.estimatedRemainingHours.toFixed(1)} h`}
                  </td>
                  <td class="font-mono text-[10px] text-slate-400">
                    {wi.requiredByBindingRevisionRefs.join(', ')}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>

      <!-- Section 22: Distribution Playbooks -->
      <section class="chn-panel flex flex-col gap-2" aria-label="Distribution Playbooks">
        <h3 class="text-xs font-semibold text-slate-100">
          Reusable Distribution Playbooks (Operational Patterns · Zero Stored Credentials)
        </h3>
        <div class="flex flex-col gap-1.5">
          {#each store.dataset.v29Distribution.playbooks as pb (pb.id)}
            <div class="chn-card flex flex-col gap-1 text-xs">
              <div class="flex items-center justify-between gap-2">
                <strong class="text-slate-100">{pb.name}</strong>
                <button
                  type="button"
                  class="chn-btn text-[10px]"
                  onclick={() => store.applyV29PlaybookToDraft(pb.id)}
                >
                  Apply to New Draft
                </button>
              </div>
              <p class="text-[11px] text-slate-400">{pb.description}</p>
              <div class="text-[10px] text-teal-300">
                Purposes: {pb.requiredPurposes.join(', ')} · Waves: {pb.wavePatternCodes.join(', ')}
                · Assumed Budget: {pb.assumedPrepBudgetHours}h
              </div>
            </div>
          {/each}
        </div>
      </section>
    </div>
  </div>
{:else if mode === 'lifecycle'}
  <!-- Sections 18.3, 19, 20 & 21: Validity Passport, Localization Routing, Source Revision Impact & V27 Blast Radius -->
  <div class="flex flex-col gap-3">
    <div class="grid gap-3 lg:grid-cols-2">
      <!-- Section 20: Content Validity Passport -->
      <section class="chn-panel flex flex-col gap-2" aria-label="Content Validity Passport">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-sm font-semibold text-slate-100">Content Validity Passport</h2>
          <span
            class="chn-badge {store.v29ValidityDecision.outcome === 'validity-current'
              ? 'chn-badge-pass'
              : store.v29ValidityDecision.outcome === 'validity-conditional'
                ? 'chn-badge-warn'
                : 'chn-badge-block'}"
          >
            {store.v29PlanValidityPassport?.classification ?? 'unknown'} · {store
              .v29ValidityDecision.outcome}
          </span>
        </div>
        <p class="text-xs text-slate-300">{store.v29ValidityDecision.summary}</p>
        {#if store.v29PlanValidityPassport}
          <div class="chn-card text-[11px] text-slate-400">
            <div>
              Source Revision: <code class="text-slate-200"
                >{store.v29PlanValidityPassport.sourceRevisionRef}</code
              >
              · Last Reviewed: {store.v29PlanValidityPassport.lastReviewedAt}
            </div>
            <div>
              Rights Evidence:
              <code class="text-teal-300"
                >{store.v29PlanValidityPassport.rightsEvidenceRefs.join(', ')}</code
              >
              · Analyze Ref:
              <code>{store.v29PlanValidityPassport.priorAnalyzeObservationRef ?? 'none'}</code>
            </div>
            <div class="mt-1 text-amber-200">
              {store.v29PlanValidityPassport.redistributionLimitations[0]}
            </div>
          </div>
        {/if}
      </section>

      <!-- Section 21: Localization & Market Routing -->
      <section class="chn-panel flex flex-col gap-2" aria-label="Localization and Market Routing">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-sm font-semibold text-slate-100">
            Localization &amp; Market Routing (BCP 47 + RTL)
          </h2>
          <span class="chn-badge">Translation Owned by Script</span>
        </div>
        <div class="chn-table-wrap">
          <table class="chn-table">
            <thead>
              <tr>
                <th>Binding</th>
                <th>Locale &amp; Market</th>
                <th>Source Pin</th>
                <th>Drift / Review State</th>
              </tr>
            </thead>
            <tbody>
              {#each store.v29PlanBindings as b (b.revisionId)}
                {@const stale = store.v29StaleVariants.find(
                  (s) => s.bindingRevisionRef === b.revisionId,
                )}
                <tr>
                  <td class="font-mono text-slate-200">{b.id}</td>
                  <td>
                    <code>{b.locale}</code> · {b.marketRef ?? 'GLOBAL'}
                  </td>
                  <td><code>{b.sourceRevisionRefs.join(', ')}</code></td>
                  <td>
                    {#if stale}
                      <span class="chn-badge chn-badge-block">
                        {stale.isLocalizationDrift ? 'Localization Drift' : 'Stale Source Pin'}
                      </span>
                    {:else}
                      <span class="chn-badge chn-badge-pass">{b.reviewState}</span>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <!-- Section 19: Source Revision Impact & Release Blast Radius (Preserves exact V27 compatibility!) -->
    <section
      class="chn-panel flex flex-col gap-2.5"
      aria-label="Source Revision Impact and Release Blast Radius"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-sm font-semibold text-slate-100">
            Release Blast Radius ({store.v29PlanStory?.id ?? 'ST-024'}: Pinned {store.v29PlanStory
              ?.revisionId ?? 'v7'} vs Upstream {store.v29PlanStory?.latestAvailableRevisionId ??
              'v8'}) &amp; Selective Revision Impact
          </h3>
          <p class="text-xs text-slate-400">
            Historical publications and frozen intent payloads are never rewritten; affected
            derivatives, localized bindings, and intent lifecycles receive selective invalidation
            findings.
          </p>
        </div>
        <button
          type="button"
          class="chn-btn chn-btn-warn"
          onclick={() => store.runV29ScenarioC_SourceCorrectionV7ToV8()}
        >
          Simulate Upstream Story Revision v8 (Blast Radius)
        </button>
      </div>

      {#if workspaceImpactReports.length > 0}
        {@const latestReport = workspaceImpactReports[0]}
        <div class="chn-table-wrap">
          <table class="chn-table">
            <thead>
              <tr>
                <th>Entity Kind</th>
                <th>Affected Record</th>
                <th>Owner Module</th>
                <th>Impact Classification</th>
                <th>Reason Codes</th>
              </tr>
            </thead>
            <tbody>
              {#each latestReport.items as item (`${item.entityKind}:${item.affectedEntityRef}`)}
                <tr>
                  <td><span class="chn-badge">{item.entityKind}</span></td>
                  <td class="font-medium text-slate-100">{item.label}</td>
                  <td>{item.ownerModuleRef}</td>
                  <td>
                    <span
                      class="chn-badge {item.impact === 'unaffected'
                        ? 'chn-badge-pass'
                        : item.impact === 'affected'
                          ? 'chn-badge-block'
                          : 'chn-badge-warn'}"
                    >
                      {item.impact}
                    </span>
                  </td>
                  <td class="font-mono text-[10px] text-slate-400">
                    {item.reasonCodes.join(', ')}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}

      <div class="chn-table-wrap">
        <table class="chn-table">
          <thead>
            <tr>
              <th>Downstream Record</th>
              <th>Pinned Source</th>
              <th>Upstream Latest</th>
              <th>Blast Radius Classification</th>
            </tr>
          </thead>
          <tbody>
            {#each store.releaseBlastRadius as br (`${br.entityKind}:${br.entityId}`)}
              <tr>
                <td class="font-mono text-slate-200">{br.entityId} ({br.destinationLabel})</td>
                <td><code>{br.pinnedSourceRevision}</code></td>
                <td><code class="text-amber-300">{br.upstreamLatestRevision}</code></td>
                <td>
                  <span class="chn-badge chn-badge-warn">{br.impactClassification}</span>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    <!-- Section 18.3: Negative Distribution History -->
    <section class="chn-panel flex flex-col gap-2" aria-label="Negative Distribution History">
      <h3 class="text-xs font-semibold text-slate-100">
        Negative Distribution History (Referenced from Analyze &rarr; Learning V19 · Zero Duplicate
        Registry)
      </h3>
      <div class="grid gap-2 md:grid-cols-2 text-xs">
        {#each store.dataset.v29Distribution.negativeHistory.filter((n) => n.workspaceId === store.activeWorkspaceId) as neg (neg.id)}
          <div class="chn-card">
            <div class="flex items-center justify-between gap-1">
              <strong class="text-slate-100">{neg.title}</strong>
              <code class="text-[10px] text-teal-300">{neg.sourceFindingOrLearningRef}</code>
            </div>
            <p class="mt-1 text-[11px] text-slate-300">{neg.summary}</p>
            <div class="mt-1 text-[10px] text-amber-200">
              Reconsider only if: {neg.reconsiderationCondition}
            </div>
          </div>
        {/each}
      </div>
    </section>
  </div>
{:else}
  <!-- Section 23: Deployment Handoff to Publishing & Immutable Distribution Intents -->
  <div class="flex flex-col gap-3">
    <section class="chn-panel flex flex-col gap-2.5" aria-label="Deployment Handoff Gate">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">
            15-Gate Deployment Handoff to Publishing · Immutable Distribution Intents
          </h2>
          <p class="text-xs text-slate-400">
            Strict two-level readiness separation: <strong>Planning Handoff</strong> (Distribution)
            &ne; <strong>Ready for Dispatch</strong> (owned exclusively by Publishing). Zero OAuth tokens
            or write permissions enter Distribution Intents.
          </p>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="chn-btn chn-btn-danger"
            onclick={() => store.runV29ScenarioB_MeaningDistortionGuard()}
          >
            Scenario B: Test Distorted Variant Block (DB-003)
          </button>
          <button
            type="button"
            class="chn-btn chn-btn-primary"
            onclick={() => store.prepareAndHandoffV29DistributionIntent()}
          >
            Prepare &amp; Handoff Intent for {store.v29SelectedBinding?.id ?? 'Selected'}
          </button>
          <a href="/channels/publishing" class="chn-btn">Open Publishing Preflight &rarr;</a>
        </div>
      </div>

      {#if store.v29SelectedBinding && store.v29SelectedBindingIntentCheck}
        <div class="chn-card flex flex-col gap-1.5 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-slate-100">
              Selected Binding Evaluation: {store.v29SelectedBinding.revisionId} &rarr; {store
                .v29SelectedBinding.destinationChannelRef} ({store.v29SelectedBinding
                .platformFormatRef})
            </strong>
            <span
              class="chn-badge {store.v29SelectedBindingIntentCheck.outcome === 'planning-ready'
                ? 'chn-badge-pass'
                : store.v29SelectedBindingIntentCheck.outcome === 'conditional-planning-ready'
                  ? 'chn-badge-warn'
                  : 'chn-badge-block'}"
            >
              {store.v29SelectedBindingIntentCheck.outcome}
            </span>
          </div>
          <p class="text-slate-300">{store.v29SelectedBindingIntentCheck.summary}</p>
          <div class="font-mono text-[10px] text-slate-400">
            Reason Codes: {store.v29SelectedBindingIntentCheck.reasonCodes.join(', ')}
          </div>
        </div>
      {/if}
    </section>

    <section
      class="chn-panel flex flex-col gap-2"
      aria-label="Immutable Distribution Intent Ledger"
    >
      <h3 class="text-xs font-semibold text-slate-100">
        Immutable Distribution Intent Payloads &amp; Separate Lifecycle Events ({store
          .v29WorkspaceIntents.length})
      </h3>
      {#if store.v29WorkspaceIntents.length === 0}
        <div class="chn-card text-xs text-slate-400">
          No Distribution Intents handed off in this session yet. Select an approved binding (such
          as <code>DB-001@r2</code> or conditional <code>DB-002@r2</code>) and click Prepare &amp;
          Handoff Intent.
        </div>
      {:else}
        <div class="chn-table-wrap">
          <table class="chn-table">
            <thead>
              <tr>
                <th>Immutable Intent ID</th>
                <th>Pinned Lineage (Plan / Binding / Source / Variant)</th>
                <th>Destination, Format &amp; Locale</th>
                <th>Readiness &amp; Pending Prereqs</th>
                <th>Separate Lifecycle State</th>
                <th>Publishing Intake</th>
              </tr>
            </thead>
            <tbody>
              {#each store.v29WorkspaceIntents as item (item.payload.id)}
                <tr>
                  <td>
                    <div class="font-mono font-semibold text-teal-300">{item.payload.id}</div>
                    <div class="text-[10px] text-slate-400">
                      immutableFrozen: true · grantsPublishingAuthority: false
                    </div>
                  </td>
                  <td class="font-mono text-[10px] text-slate-300">
                    <div>Plan: {item.payload.distributionPlanRevisionRef}</div>
                    <div>Bind: {item.payload.destinationBindingRevisionRef}</div>
                    <div>
                      Src: {item.payload.sourceRevisionRefs.join(',')} &rarr; {item.payload
                        .contentVariantRevisionRef}
                    </div>
                  </td>
                  <td class="text-[11px] text-slate-200">
                    <div>
                      {item.payload.destinationChannelRef} · {item.payload.platformFormatRef}
                    </div>
                    <div class="text-[10px] text-slate-400">
                      {item.payload.locale} · {item.payload.communicationPurpose} · {item.payload
                        .deliveryModePreference}
                    </div>
                  </td>
                  <td>
                    <span
                      class="chn-badge {item.payload.readiness === 'planning-ready'
                        ? 'chn-badge-pass'
                        : 'chn-badge-warn'}"
                    >
                      {item.payload.readiness}
                    </span>
                    {#if item.payload.pendingPrerequisiteRefs.length > 0}
                      <div class="mt-0.5 font-mono text-[10px] text-amber-300">
                        Pending: {item.payload.pendingPrerequisiteRefs.join(', ')}
                      </div>
                    {/if}
                  </td>
                  <td>
                    <span
                      class="chn-badge {item.lifecycle === 'acknowledged'
                        ? 'chn-badge-pass'
                        : item.lifecycle === 'invalidated'
                          ? 'chn-badge-block'
                          : 'chn-badge-conn'}"
                    >
                      {item.lifecycle} ({item.events.length} events)
                    </span>
                  </td>
                  <td>
                    {#if item.lifecycle !== 'acknowledged' && item.lifecycle !== 'invalidated'}
                      <button
                        type="button"
                        class="chn-btn text-[10px]"
                        onclick={() => store.acknowledgeV29IntentLocally(item.payload.id)}
                      >
                        Simulate Publishing Ack
                      </button>
                    {:else}
                      <span class="text-[10px] text-slate-400">Recorded</span>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </section>
  </div>
{/if}
