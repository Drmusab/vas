<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace, formatMicrosUsd } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();
  let res = $derived(store.activeCapabilityResolutionResult);
</script>

<div class="space-y-3" aria-label="Intelligent Capability Resolver Workbench">
  <section class="ais-panel space-y-2.5 text-xs">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="sparkles" size={16} />
          <span>
            12-Step Intelligent Capability Resolver (Hard Gates Before Deterministic Ranking)
          </span>
        </div>
        <p class="ais-panel-subtitle">
          Blocked candidates never receive a preference score and can never win through numerical
          ranking. When no qualified candidate satisfies constraints, returns an explicit Capability
          Gap Report — never an unqualified fallback.
        </p>
      </div>
      <span
        class="ais-badge {res.kind === 'eligible-candidates'
          ? 'ais-badge-verified'
          : res.kind === 'review-required'
            ? 'ais-badge-approval'
            : 'ais-badge-blocked'}"
      >
        Outcome: {res.kind}
      </span>
    </div>

    <!-- Preset Task Selectors (Section 28 Steps 13–16 + SKT-19 & SKT-20) -->
    <div class="space-y-1.5">
      <div class="font-semibold text-slate-200">Deterministic Task Requirement Presets:</div>
      <div class="flex flex-wrap gap-1.5">
        {#each store.resolutionPresets as preset (preset.id)}
          <button
            type="button"
            class="ais-btn text-[11px]"
            class:ais-btn-primary={store.selectedResolutionPresetId === preset.id}
            onclick={() => store.selectResolutionPreset(preset.id)}
          >
            {preset.title}
          </button>
        {/each}
      </div>
    </div>

    <!-- Interactive Constraint Controls -->
    <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 ais-panel-elevated">
      <label class="flex flex-col gap-1">
        <span class="text-slate-400">Requested Input Modality</span>
        <select
          aria-label="Resolver input modality"
          class="ais-select"
          value={store.activeResolutionRequest.inputModality}
          onchange={(e) =>
            (store.activeResolutionRequest = {
              ...store.activeResolutionRequest,
              inputModality: (e.currentTarget as HTMLSelectElement).value as never,
            })}
        >
          <option value="image/png">image/png (Still Image)</option>
          <option value="image/webp">image/webp (Still Image)</option>
          <option value="video/mp4">video/mp4 (Motion Video)</option>
          <option value="audio/wav">audio/wav (Audio)</option>
          <option value="text">text</option>
        </select>
      </label>

      <label class="flex flex-col gap-1">
        <span class="text-slate-400">Model Privacy Constraint</span>
        <select
          aria-label="Resolver privacy constraint"
          class="ais-select"
          value={store.activeResolutionRequest.privacyRequirement}
          onchange={(e) =>
            (store.activeResolutionRequest = {
              ...store.activeResolutionRequest,
              privacyRequirement: (e.currentTarget as HTMLSelectElement).value as never,
            })}
        >
          <option value="approved-cloud">approved-cloud</option>
          <option value="local-only">local-only</option>
        </select>
      </label>

      <label class="flex flex-col gap-1">
        <span class="text-slate-400">Exact Capability Pin</span>
        <select
          aria-label="Resolver pinned capability ID"
          class="ais-select"
          value={store.activeResolutionRequest.pinnedCapabilityId ?? ''}
          onchange={(e) => {
            const val = (e.currentTarget as HTMLSelectElement).value;
            store.activeResolutionRequest = {
              ...store.activeResolutionRequest,
              pinnedCapabilityId: val || null,
            };
          }}
        >
          <option value="">Unpinned (Discover All Matching)</option>
          <option value="generated-media-review-skill"
            >generated-media-review-skill (Image-Only Cert)</option
          >
          <option value="generated-video-temporal-review-skill"
            >generated-video-temporal-review-skill (Video Cert)</option
          >
          <option value="scene-prompt-packager-skill"
            >scene-prompt-packager-skill (Uncertified Prototype)</option
          >
          <option value="short-form-auto-clip-skill"
            >short-form-auto-clip-skill (Quarantined)</option
          >
          <option value="vsa-private-medical-terminology-skill"
            >vsa-private-medical-terminology-skill (Foreign Workspace)</option
          >
        </select>
      </label>

      <div class="flex flex-col justify-center gap-0.5">
        <span class="text-slate-400">Consumer &amp; Budget Ceiling</span>
        <strong class="text-slate-100">
          {store.activeResolutionRequest.consumerRef.entityId}@{store.activeResolutionRequest
            .consumerRef.revisionId}
          · ≤ {formatMicrosUsd(store.activeResolutionRequest.maxBudgetMicrosUsd)}
        </strong>
      </div>
    </div>

    <!-- Resolution Decision Banner -->
    {#if res.kind === 'eligible-candidates'}
      <div class="rounded-md border border-[#34d399]/50 bg-[#34d399]/10 p-3 space-y-1">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="text-[#34d399]">
            Selection Proposal: {res.proposedSelectionRef}
          </strong>
          <span class="ais-badge ais-badge-approval">
            authorizationRequired: true (No ExecutionGrant embedded)
          </span>
        </div>
        <p class="text-slate-200">{res.selectionCriteriaSummary}</p>
      </div>
    {:else if res.kind === 'review-required'}
      <div class="rounded-md border border-amber-400/50 bg-amber-950/30 p-3 space-y-1">
        <strong class="text-amber-300">Human Governance Review Required Before Selection</strong>
        {#each res.reviewReasons as rr (rr)}
          <div class="text-slate-200">• {rr}</div>
        {/each}
      </div>
    {:else}
      <!-- Explicit Capability Gap Report (Section 21.4 & Section 28 Step 15–16) -->
      {@const gap = res.gapReport}
      <div class="rounded-md border border-rose-500/50 bg-rose-950/30 p-3 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="text-rose-200">
            Explicit Capability Gap Report ({gap.id}) — Zero Qualified Candidates
          </strong>
          <span class="ais-badge ais-badge-blocked">
            Escalate → {gap.escalationDestination}
          </span>
        </div>

        <div class="grid gap-2 md:grid-cols-2">
          <div class="rounded bg-[#0b1118]/80 p-2 space-y-1">
            <strong class="text-slate-200">Unfulfilled Requirements:</strong>
            {#each gap.unfulfilledRequirements as req (req)}
              <div class="text-rose-300">• {req}</div>
            {/each}
          </div>

          <div class="rounded bg-[#0b1118]/80 p-2 space-y-1">
            <strong class="text-slate-200">Qualified Alternatives Available:</strong>
            {#each gap.qualifiedAlternatives as alt (alt.capabilityRevisionRef)}
              <div class="text-[#34d399]">
                • <span class="font-mono font-semibold">{alt.capabilityRevisionRef}</span>:
                {alt.unlockCondition}
              </div>
            {:else}
              <div class="text-slate-400">
                No certified capability in the catalog currently covers this modality and domain.
              </div>
            {/each}
          </div>
        </div>

        <div class="text-[11px] text-slate-300">
          <strong>Recommended Remediation:</strong>
          {gap.recommendedRemediation.join(' ')}
        </div>
      </div>
    {/if}

    <!-- Candidate Hard-Gate Evaluation Table -->
    <div class="ais-table-wrap">
      <table class="ais-table">
        <thead>
          <tr>
            <th>Candidate Capability &amp; Revision</th>
            <th>Eligibility</th>
            <th>Ordinal Preference</th>
            <th>Satisfied Gates</th>
            <th>Hard Gate Exclusions / Findings</th>
          </tr>
        </thead>
        <tbody>
          {#each res.candidates as cand (cand.capabilityRevisionRef)}
            <tr>
              <td>
                <div class="font-mono font-semibold text-[#2dd4bf]">{cand.capabilityId}</div>
                <div class="text-[11px] text-slate-400">
                  {cand.version} ({cand.capabilityRevisionRef})
                </div>
              </td>
              <td>
                <span
                  class="ais-badge {cand.eligibility === 'eligible'
                    ? 'ais-badge-verified'
                    : cand.eligibility === 'review-required'
                      ? 'ais-badge-approval'
                      : 'ais-badge-blocked'}"
                >
                  {cand.eligibility}
                </span>
              </td>
              <td class="font-mono">
                {cand.preferenceScore !== null
                  ? `${cand.preferenceScore} (ordinal)`
                  : 'null (hard-gated)'}
              </td>
              <td class="text-[11px] text-slate-300">
                {cand.satisfiedRequirementIds.join(', ') || 'none'}
              </td>
              <td class="text-slate-300">
                {#each cand.findings as f (f)}
                  <div>• {f}</div>
                {/each}
              </td>
            </tr>
          {:else}
            <tr>
              <td colspan="5" class="text-slate-400">
                Zero candidates matched initial role discovery; see Capability Gap Report above.
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>
</div>
