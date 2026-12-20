<script lang="ts">
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  let { mode }: { mode: 'waves' | 'coverage' | 'journey' } = $props();
  const store = channelsWorkspace();
</script>

{#if mode === 'waves'}
  <!-- Section 11: Distribution Waves, Combined Cycle Detection & Calendar Boundary -->
  <div class="flex flex-col gap-3">
    <section
      class="chn-panel flex flex-col gap-2.5"
      aria-label="Distribution Waves and Dependencies"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">
            6-Wave Campaign Sequencing &amp; Combined Prerequisite Dependency Engine
          </h2>
          <p class="text-xs text-slate-400">
            Distribution owns relative wave ordering and logical prerequisites. Calendar owns exact
            scheduled events, time zones, and schedule conflict resolution.
          </p>
        </div>
        <div class="flex flex-wrap gap-1.5">
          {#if !store.v29CycleResult.hasCycle}
            <button
              type="button"
              class="chn-btn chn-btn-danger"
              onclick={() => store.runV29ScenarioE_InjectCircularDependencyTest()}
            >
              Scenario E: Test Combined Wave+Binding Cycle
            </button>
          {:else}
            <button
              type="button"
              class="chn-btn chn-btn-primary"
              onclick={() => store.clearV29ScenarioECycle()}
            >
              Remove Scenario E Test Cycle
            </button>
          {/if}
          <a href="/calendar" class="chn-btn">Open Canonical Calendar</a>
        </div>
      </div>

      {#if store.v29CycleResult.hasCycle}
        <div class="chn-card border-red-500/60 bg-red-950/35 text-xs text-red-200" role="alert">
          <strong>MANDATORY PREREQUISITE CYCLE BLOCKED:</strong>
          <p class="mt-0.5">{store.v29CycleResult.blockingReason}</p>
          <p class="mt-0.5 text-[11px] text-red-300">
            Proposed Resolution: {store.v29CycleResult.proposedResolution}
          </p>
        </div>
      {/if}

      <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {#each store.v29PlanWaves as wave (wave.id)}
          {@const waveBindings = store.v29PlanBindings.filter(
            (b) => b.waveRef === wave.id && b.assignmentState === 'assigned',
          )}
          <div class="chn-card flex flex-col gap-1.5 text-xs">
            <div class="flex items-center justify-between gap-1">
              <strong class="text-slate-100">{wave.title}</strong>
              <span class="chn-badge chn-badge-dist">Order #{wave.relativeOrder}</span>
            </div>
            <p class="text-[11px] text-slate-400">{wave.rationale}</p>
            <div class="flex flex-wrap gap-1">
              {#if waveBindings.length === 0}
                <span class="text-[10px] text-slate-500">0 assigned bindings</span>
              {:else}
                {#each waveBindings as wb (wb.revisionId)}
                  <button
                    type="button"
                    class="chn-badge cursor-pointer {store.v29SelectedBinding?.revisionId ===
                    wb.revisionId
                      ? 'chn-badge-dist'
                      : ''}"
                    onclick={() => store.selectV29Binding(wb.revisionId)}
                  >
                    {wb.id} · {wb.destinationChannelRef}
                  </button>
                {/each}
              {/if}
            </div>
            <div class="border-t border-slate-800 pt-1 text-[10px] text-slate-400">
              Calendar Request Ref: <code>{wave.calendarRequestRef ?? 'Relative offset only'}</code>
            </div>
          </div>
        {/each}
      </div>
    </section>

    <section class="chn-panel flex flex-col gap-2" aria-label="Prerequisite Dependency Ledger">
      <h3 class="text-xs font-semibold text-slate-100">
        Mandatory vs. Optional Prerequisite Dependency Ledger ({store.v29PlanDependencies.length})
      </h3>
      <div class="chn-table-wrap">
        <table class="chn-table">
          <thead>
            <tr>
              <th>Dependency ID</th>
              <th>Dependent</th>
              <th>Requires Prerequisite</th>
              <th>Condition &amp; Delay</th>
              <th>Requirement</th>
              <th>Satisfaction &amp; Conditional Handoff</th>
            </tr>
          </thead>
          <tbody>
            {#each store.v29PlanDependencies as dep (dep.id)}
              <tr>
                <td class="font-mono text-slate-200">{dep.id}</td>
                <td><code>{dep.dependent.kind}:{dep.dependent.ref}</code></td>
                <td
                  ><code class="text-teal-300">{dep.prerequisite.kind}:{dep.prerequisite.ref}</code
                  ></td
                >
                <td>
                  <div>{dep.condition}</div>
                  {#if dep.minimumDelaySeconds !== null}
                    <div class="text-[10px] text-slate-400">
                      Min delay: {dep.minimumDelaySeconds}s
                    </div>
                  {/if}
                </td>
                <td>
                  <span class="chn-badge {dep.mandatory ? 'chn-badge-warn' : ''}">
                    {dep.mandatory ? 'Mandatory' : 'Optional Preference'}
                  </span>
                </td>
                <td class="text-[11px] text-slate-300">
                  <div>
                    Satisfied Now: <strong
                      >{dep.currentlySatisfiedInFixture ? 'Yes' : 'No (Pending)'}</strong
                    >
                    · Conditional Planning OK:
                    <strong>{dep.futureConditionalAcceptable ? 'Yes' : 'No'}</strong>
                  </div>
                  <div class="text-[10px] text-slate-400">{dep.notes}</div>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
  </div>
{:else if mode === 'coverage'}
  <!-- Section 12: Narrative Coverage & Obligation Matrix + Narrative Gap Inspector -->
  <div class="flex flex-col gap-3">
    <section class="chn-panel flex flex-col gap-2.5" aria-label="Narrative Coverage Matrix">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">
            Narrative Coverage &amp; Obligation Engine · {store.v29CoverageProjection?.summary
              .displayLabel ?? 'Not applicable'}
          </h2>
          <p class="text-xs text-slate-400">
            {store.v29CoverageProjection?.summary.formulaExplanation}
          </p>
        </div>

        <div class="flex flex-wrap gap-1.5 text-xs">
          <select
            aria-label="Coverage scope"
            class="chn-select"
            bind:value={store.v29CoverageScope}
          >
            <option value="entire-plan">Scope: Entire Plan</option>
            <option value="master-story">Scope: Master Story Only</option>
            <option value="supporting-variants">Scope: Supporting Variants Only</option>
          </select>

          <select
            aria-label="Coverage assessment basis"
            class="chn-select"
            bind:value={store.v29CoverageBasis}
          >
            <option value="reviewed-eligible">Basis: Reviewed &amp; Eligible</option>
            <option value="available">Basis: Available Deliverables</option>
            <option value="planned">Basis: Planned (Includes In-Prep)</option>
          </select>
        </div>
      </div>

      {#if store.v29CoverageProjection}
        <div class="chn-table-wrap">
          <table class="chn-table">
            <thead>
              <tr>
                <th>Obligation</th>
                <th>Kind &amp; Owner</th>
                <th>Mandatory</th>
                <th>Coverage State ({store.v29CoverageBasis})</th>
                <th>Supporting Bindings</th>
                <th>Action / Gap Remediation</th>
              </tr>
            </thead>
            <tbody>
              {#each store.v29CoverageProjection.assessments as item (item.id)}
                {@const ob = store.v29PlanObligations.find((o) => o.id === item.obligationRef)}
                <tr>
                  <td>
                    <div class="font-semibold text-slate-100">
                      {ob?.label ?? item.obligationRef}
                    </div>
                    <div class="text-[10px] text-slate-400">{ob?.description}</div>
                  </td>
                  <td>
                    <span class="chn-badge">{ob?.kind}</span>
                    <div class="mt-0.5 text-[10px] text-slate-400">
                      {item.recommendedOwnerModule}
                    </div>
                  </td>
                  <td>{ob?.mandatory ? 'Mandatory' : 'Optional'}</td>
                  <td>
                    <span
                      class="chn-badge {item.state === 'covered'
                        ? 'chn-badge-pass'
                        : item.state === 'missing'
                          ? 'chn-badge-block'
                          : 'chn-badge-warn'}"
                    >
                      {item.state}
                    </span>
                  </td>
                  <td class="font-mono text-[10px] text-slate-300">
                    {item.supportingBindingRevisionRefs.join(', ') || 'None'}
                  </td>
                  <td>
                    {#if item.state !== 'covered' && item.state !== 'not-required'}
                      <button
                        type="button"
                        class="chn-btn text-[10px]"
                        onclick={() =>
                          store.requestV29DerivativePreparation(
                            ob?.requirementRef === 'ar-IQ' ? 'AR-024' : 'FM-024-GAP',
                            item.obligationRef,
                          )}
                      >
                        Request Prep ({item.recommendedOwnerModule})
                      </button>
                    {:else}
                      <span class="text-[10px] text-emerald-300">Satisfied</span>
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
{:else}
  <!-- Section 16: Intended Audience Journey & CTA Bridge Validator -->
  <div class="flex flex-col gap-3">
    <section class="chn-panel flex flex-col gap-2.5" aria-label="Audience Journey Architecture">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">
            Audience Journey Architecture &amp; CTA Bridge Validator ({store
              .v29ValidatedJourneyEdges.length} Intended Invitations)
          </h2>
          <p class="text-xs text-slate-400">
            Planned invitation paths between complementary content experiences. Never claims
            deterministic cross-platform viewer tracking or verified conversions (Analyze owns
            measured outcomes).
          </p>
        </div>
        <span class="chn-badge chn-badge-native">Intended Journey &ne; Measured Attribution</span>
      </div>

      <div class="chn-table-wrap">
        <table class="chn-table">
          <thead>
            <tr>
              <th>Edge ID</th>
              <th>Source Binding</th>
              <th>Target Experience</th>
              <th>CTA Mechanism</th>
              <th>Invitation Copy &amp; Tracking Ref</th>
              <th>CTA Validator</th>
              <th>Remediation</th>
            </tr>
          </thead>
          <tbody>
            {#each store.v29ValidatedJourneyEdges as row (row.edge.id)}
              <tr>
                <td class="font-mono text-slate-200">{row.edge.id}</td>
                <td>
                  <button
                    type="button"
                    class="font-mono text-teal-300 underline"
                    onclick={() => store.selectV29Binding(row.edge.sourceBindingRef)}
                  >
                    {row.edge.sourceBindingRef}
                  </button>
                </td>
                <td><code>{row.edge.target.kind}:{row.edge.target.ref}</code></td>
                <td><span class="chn-badge">{row.edge.mechanism}</span></td>
                <td class="text-[11px] text-slate-300">
                  <div>{row.edge.ctaText}</div>
                  {#if row.edge.linkRef}
                    <div class="font-mono text-[10px] text-slate-400">
                      Tracking Ref: {row.edge.linkRef}
                    </div>
                  {/if}
                </td>
                <td>
                  <span
                    class="chn-badge {row.validation.outcome === 'pass'
                      ? 'chn-badge-pass'
                      : row.validation.outcome === 'block'
                        ? 'chn-badge-block'
                        : 'chn-badge-warn'}"
                  >
                    {row.validation.outcome}
                  </span>
                  <div class="mt-0.5 text-[10px] text-slate-400">
                    {row.validation.reasonCodes.join(', ')}
                  </div>
                </td>
                <td>
                  {#if row.validation.outcome === 'block'}
                    <button
                      type="button"
                      class="chn-btn chn-btn-primary text-[10px]"
                      onclick={() => store.fixV29JourneyMechanism(row.edge.id, 'profile-link')}
                    >
                      Switch to Profile Link
                    </button>
                  {:else}
                    <span class="text-[10px] text-slate-400">Valid / Future Anchor</span>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
  </div>
{/if}
