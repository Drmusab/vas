<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  let camp = $derived(store.selectedV26Campaign);
  let proto = $derived(store.activeV26Protocol);
  let passport = $derived(store.activeV26ProtocolIntegrity);
  let ds = $derived(store.selectedV26Dataset);
  let holdout = $derived(store.activeV26HoldoutIndependence);
</script>

{#if store.evolutionLabMode === 'campaigns'}
  <section
    class="ais-panel space-y-3 text-xs"
    aria-label="Evolution Campaign and Locked Protocol Designer"
  >
    {#if !camp}
      <div class="ais-panel-elevated text-slate-300" data-empty-scene="compact">
        No evolution campaigns exist in {store.workspaceId}. Switch to <strong>VAS</strong> or
        <strong>AI Learning</strong> to inspect EVO-024.
      </div>
    {:else}
      <div class="ais-panel-header">
        <div>
          <div class="ais-panel-title">
            <Icon name="target" size={16} />
            <span>{camp.title}</span>
          </div>
          <p class="ais-panel-subtitle">
            Campaign status remains strictly separate from candidate status, run status, and
            Governance release authorization.
          </p>
        </div>

        <button
          type="button"
          class="ais-btn ais-btn-danger"
          onclick={() => store.attemptModifyOrLockProtocol(true)}
        >
          Test Post-Lock Protocol Tampering (EVO-EC-08)
        </button>
      </div>

      {#if store.evoLastGuardBlockMessage}
        <div class="rounded border border-[#f87171]/50 bg-rose-950/30 p-2 text-rose-200">
          {store.evoLastGuardBlockMessage}
        </div>
      {/if}

      <div class="grid gap-2.5 md:grid-cols-2">
        <div class="ais-panel-elevated space-y-1.5">
          <strong class="text-slate-100">Problem Statement &amp; Source Incident</strong>
          <p class="text-slate-300">{camp.problemStatement}</p>
          <div class="font-mono text-[11px] text-[#2dd4bf]">
            Source Incidents: {camp.incidentRefs.join(', ') || 'None'} · Validation:
            {store.selectedV26CampaignValidation?.valid ? 'VALID' : 'BLOCKED'}
          </div>
        </div>

        <div class="ais-panel-elevated space-y-1.5">
          <strong class="text-slate-100">Editable Draft Hypothesis Note (Undo/Redo Scoped)</strong>
          <textarea
            aria-label="Campaign hypothesis draft note"
            rows="2"
            class="ais-input w-full"
            value={camp.hypothesis}
            onchange={(e) =>
              store.updateEvoDraftHypothesis((e.currentTarget as HTMLTextAreaElement).value)}
          ></textarea>
          <div class="text-[10px] text-slate-400">
            Expected improvement: {camp.expectedImprovementSummary}
          </div>
        </div>
      </div>

      <!-- 12-Check Protocol Integrity Passport (Section 10.1) -->
      {#if proto && passport}
        <div class="ais-panel-elevated space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-slate-100">
              12-Check Protocol Integrity Passport · {proto.title}
            </strong>
            <span
              class="ais-badge {passport.handoffEligible
                ? 'ais-badge-verified'
                : 'ais-badge-blocked'}"
            >
              {passport.handoffEligible ? 'Integrity Verified' : 'Handoff Blocked'}
            </span>
          </div>

          <div class="grid gap-1.5 md:grid-cols-2">
            {#each passport.items as item (item.id)}
              <div
                class="flex items-start justify-between gap-2 rounded border border-[#2b3c4b] bg-[#0e1720] p-2"
              >
                <div>
                  <div class="font-semibold text-slate-100">{item.label}</div>
                  <div class="text-[10px] text-slate-400">{item.detail}</div>
                </div>
                <span
                  class="ais-badge {item.state === 'pass'
                    ? 'ais-badge-verified'
                    : item.state === 'warning'
                      ? 'ais-badge-approval'
                      : 'ais-badge-blocked'}"
                >
                  {item.state}
                </span>
              </div>
            {/each}
          </div>
        </div>
      {/if}
    {/if}
  </section>
{:else}
  <!-- Benchmarks, Requirement Coverage & Sealed Holdout Governance (Sections 11 & 12) -->
  <section
    class="ais-panel space-y-3 text-xs"
    aria-label="Benchmark Foundry and Sealed Holdout Governance"
  >
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="layers" size={16} />
          <span>Benchmark Foundry &amp; Sealed Holdout Governance · {ds.title}</span>
        </div>
        <p class="ais-panel-subtitle">
          Frozen dataset revisions cannot be edited to drop failing cases. Capabilities never serve
          as their own sole judge.
        </p>
      </div>

      <div class="flex flex-wrap gap-1.5">
        <button
          type="button"
          class="ais-btn ais-btn-danger"
          onclick={() => store.attemptEditFrozenOrDraftDataset('dsrev-ds014-v3')}
        >
          Test Editing Frozen DS-014 v3 (EVO-EC-07)
        </button>
        <button
          type="button"
          class="ais-btn ais-btn-warn"
          onclick={() => store.recordHoldoutContaminationSimulation()}
        >
          Simulate Holdout Contamination (EVO-EC-29)
        </button>
      </div>
    </div>

    {#if store.evoLastGuardBlockMessage}
      <div class="rounded border border-[#f87171]/50 bg-rose-950/30 p-2 text-rose-200">
        {store.evoLastGuardBlockMessage}
      </div>
    {/if}

    <!-- Requirement Coverage Matrix (Section 11.4) -->
    <div class="ais-panel-elevated space-y-2">
      <strong class="text-slate-100">
        Capability Requirement → Case → Independent Evaluator Coverage Matrix
      </strong>
      <div class="ais-table-wrap">
        <table class="ais-table">
          <thead>
            <tr>
              <th>Requirement</th>
              <th>Mandatory</th>
              <th>Reviewed Cases</th>
              <th>Evaluators</th>
              <th>Coverage Status</th>
            </tr>
          </thead>
          <tbody>
            {#each store.activeV26RequirementCoverage as row (row.requirementId)}
              <tr>
                <td class="font-semibold text-slate-100">{row.label}</td>
                <td>{row.mandatory ? 'Yes' : 'Advisory'}</td>
                <td class="font-mono text-sky-300">{row.coveringCaseIds.length} cases</td>
                <td class="font-mono text-[11px] text-slate-300">{row.evaluatorIds.join(', ')}</td>
                <td>
                  <span
                    class="ais-badge {row.status === 'covered'
                      ? 'ais-badge-verified'
                      : 'ais-badge-blocked'}"
                  >
                    {row.status}
                  </span>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>

    <!-- Sealed Holdout Exposure Ledger & Frontend Limitation Notice (Section 12) -->
    <div class="ais-panel-elevated space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <strong class="text-slate-100">Sealed Holdout Exposure Ledger (DS-014-HOLDOUT v1)</strong>
        <span
          class="ais-badge {holdout.status === 'preserved'
            ? 'ais-badge-verified'
            : holdout.status === 'contaminated'
              ? 'ais-badge-blocked'
              : 'ais-badge-approval'}"
        >
          {holdout.status}
        </span>
      </div>
      <p class="text-slate-300">{holdout.explanation}</p>
      <div class="rounded border border-sky-400/30 bg-sky-950/20 p-2 text-[11px] text-sky-200">
        <strong>Section 12.3 Frontend Honesty Limitation:</strong> Holdout sealing in this client-only
        build is a simulated lifecycle workflow; datasets bundled in browser fixtures are not cryptographically
        secret from bundle inspection.
      </div>
    </div>
  </section>
{/if}
