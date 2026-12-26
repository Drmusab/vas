<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { ModelCapability } from '$lib/ai-system/domain';
  import { aiSystemWorkspace, formatMicrosUsd } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const capabilitiesList: readonly ModelCapability[] = [
    'text',
    'vision',
    'audio',
    'video-understanding',
    'structured-output',
    'tool-calling',
    'embedding',
    'streaming',
  ];
</script>

<div class="space-y-3">
  <!-- 1. Synthetic Model Capability Matrix (Section 17.1) -->
  <section class="ais-panel" aria-label="Model Capability Matrix">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="brain" size={16} />
          <span>Provider-Neutral Model Capability Matrix (Synthetic Profiles)</span>
        </div>
        <p class="ais-panel-subtitle">
          Distinguishes fixture-verified capabilities from advertised, stale, unknown, or
          unsupported states without fabricating real-model benchmarks.
        </p>
      </div>
      <span class="ais-badge ais-badge-model">Synthetic profiles only</span>
    </div>

    <div class="ais-table-wrap">
      <table class="ais-table">
        <thead>
          <tr>
            <th>Model Profile</th>
            <th>Location</th>
            <th>Context / Output</th>
            {#each capabilitiesList as cap (cap)}
              <th>{cap}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each store.models as model (model.id)}
            <tr class:is-selected={store.selectedModelId === model.id}>
              <td>
                <button
                  type="button"
                  class="text-start font-semibold text-[#60a5fa] hover:underline"
                  onclick={() => (store.selectedModelId = model.id)}
                >
                  <bdi>{model.displayName}</bdi>
                </button>
                <div class="text-[11px] text-slate-400" dir="ltr">
                  {model.id}@{model.revisionId}
                </div>
              </td>
              <td>
                <span
                  class="ais-badge {model.executionLocation === 'local'
                    ? 'ais-badge-cap'
                    : 'ais-badge-model'}"
                >
                  {model.executionLocation}
                </span>
              </td>
              <td class="text-xs">
                {model.contextLimitTokens?.toLocaleString() ?? 'Unknown'} /
                {model.outputLimitTokens?.toLocaleString() ?? 'Unknown'} tok
              </td>
              {#each capabilitiesList as cap (cap)}
                {@const state = model.capabilities[cap] ?? 'unsupported'}
                <td>
                  <span
                    class="ais-badge {state === 'fixture-verified'
                      ? 'ais-badge-verified'
                      : state === 'advertised' || state === 'stale' || state === 'unknown'
                        ? 'ais-badge-approval'
                        : 'ais-badge-muted'}"
                  >
                    {state}
                  </span>
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- 2. Interactive 8-Step Eligibility-First Model Routing Simulator (Sections 17.3 & 17.4) -->
  <section class="ais-panel" aria-label="Model Routing Simulator">
    <div class="ais-panel-header">
      <div>
        <div class="ais-panel-title">
          <Icon name="compass" size={16} />
          <span>8-Step Eligibility-First Model Routing Simulator</span>
        </div>
        <p class="ais-panel-subtitle">
          Evaluates 1. Privacy → 2. Capabilities → 3. Provider Availability → 4. Context Capacity →
          5. Evaluation Evidence → 6. Cost/Latency → 7. Fallback → 8. Preference Ranking.
        </p>
      </div>
      <span
        class="ais-badge {store.routingDecision.kind === 'selected'
          ? 'ais-badge-verified'
          : store.routingDecision.kind === 'review-required'
            ? 'ais-badge-approval'
            : 'ais-badge-blocked'}"
      >
        Decision: {store.routingDecision.kind === 'blocked'
          ? 'No eligible route (Blocked)'
          : store.routingDecision.kind}
      </span>
    </div>

    <!-- Preset Scenario Triggers -->
    <div class="flex flex-wrap gap-1.5 mb-3">
      <button
        type="button"
        class="ais-btn ais-btn-primary"
        onclick={() =>
          (store.routingSimRequest = {
            ...store.routingSimRequest,
            requiredCapabilities: ['text', 'vision', 'structured-output'],
            privacy: 'approved-cloud',
            estimatedInputTokens: 5640,
            reservedOutputTokens: 2048,
            maxCostMicrosUsd: 65_000,
            preference: 'balanced',
          })}
      >
        Preset: Approved Cloud Vision (Eligible)
      </button>
      <button
        type="button"
        class="ais-btn"
        onclick={() =>
          (store.routingSimRequest = {
            ...store.routingSimRequest,
            requiredCapabilities: ['text', 'vision'],
            privacy: 'local-only',
            estimatedInputTokens: 4200,
            reservedOutputTokens: 1024,
            maxCostMicrosUsd: 50_000,
          })}
      >
        Preset: Local-Only + Vision (Fixture F · Blocked)
      </button>
      <button
        type="button"
        class="ais-btn"
        onclick={() =>
          (store.routingSimRequest = {
            ...store.routingSimRequest,
            requiredCapabilities: ['text', 'vision'],
            privacy: 'approved-cloud',
            allowedProviderIds: ['prv-cloud-alpha-inference'],
            estimatedInputTokens: 210_000,
            reservedOutputTokens: 4096,
            maxCostMicrosUsd: 500_000,
          })}
      >
        Preset: Context Capacity Exceeded (Fixture G · Blocked)
      </button>
      <button
        type="button"
        class="ais-btn"
        onclick={() =>
          (store.routingSimRequest = {
            ...store.routingSimRequest,
            requiredCapabilities: ['video-understanding'],
            privacy: 'approved-cloud',
            allowedProviderIds: ['prv-cloud-beta-vision'],
            estimatedInputTokens: 8000,
            reservedOutputTokens: 2048,
            maxCostMicrosUsd: null,
          })}
      >
        Preset: Advertised-Only Video Modality (Review Required)
      </button>
    </div>

    <!-- Interactive Simulator Controls -->
    <div class="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs mb-3">
      <label class="ais-panel-elevated block">
        <span class="text-slate-400">Privacy Policy:</span>
        <select
          aria-label="Routing privacy policy"
          class="ais-select mt-1 w-full"
          value={store.routingSimRequest.privacy}
          onchange={(e) =>
            (store.routingSimRequest = {
              ...store.routingSimRequest,
              privacy: (e.currentTarget as HTMLSelectElement).value as
                'local-only' | 'approved-cloud',
            })}
        >
          <option value="approved-cloud">approved-cloud</option>
          <option value="local-only">local-only</option>
        </select>
      </label>

      <label class="ais-panel-elevated block">
        <span class="text-slate-400">Input Tokens Estimate:</span>
        <input
          type="number"
          aria-label="Estimated input tokens"
          class="ais-input mt-1 w-full"
          value={store.routingSimRequest.estimatedInputTokens ?? 0}
          onchange={(e) =>
            (store.routingSimRequest = {
              ...store.routingSimRequest,
              estimatedInputTokens: Number((e.currentTarget as HTMLInputElement).value),
            })}
        />
      </label>

      <label class="ais-panel-elevated block">
        <span class="text-slate-400">Hard Cost Ceiling (micros USD):</span>
        <input
          type="number"
          aria-label="Maximum cost in microdollars"
          class="ais-input mt-1 w-full"
          value={store.routingSimRequest.maxCostMicrosUsd ?? 65000}
          onchange={(e) =>
            (store.routingSimRequest = {
              ...store.routingSimRequest,
              maxCostMicrosUsd: Number((e.currentTarget as HTMLInputElement).value),
            })}
        />
      </label>

      <label class="ais-panel-elevated block">
        <span class="text-slate-400">Preference Order:</span>
        <select
          aria-label="Routing preference"
          class="ais-select mt-1 w-full"
          value={store.routingSimRequest.preference}
          onchange={(e) =>
            (store.routingSimRequest = {
              ...store.routingSimRequest,
              preference: (e.currentTarget as HTMLSelectElement).value as
                'balanced' | 'quality' | 'cost' | 'speed',
            })}
        >
          <option value="balanced">balanced</option>
          <option value="quality">quality</option>
          <option value="speed">speed</option>
          <option value="cost">cost</option>
        </select>
      </label>
    </div>

    <!-- Decision & Exclusion Breakdown -->
    <div class="grid gap-3 lg:grid-cols-2 text-xs">
      <div class="ais-panel-elevated space-y-1.5">
        <div class="font-semibold text-slate-200">Routing Decision Outcome</div>
        {#if store.routingDecision.kind === 'selected'}
          <div class="text-emerald-300 font-semibold">
            Selected Route: {store.routingDecision.routeId} (Est.
            {formatMicrosUsd(store.routingDecision.estimatedCostMicrosUsd)})
          </div>
          <div>
            Approved Fallbacks:
            <strong
              >{store.routingDecision.approvedFallbackRouteIds.join(', ') ||
                'None eligible'}</strong
            >
          </div>
        {:else if store.routingDecision.kind === 'review-required'}
          <div class="text-amber-300 font-semibold">
            Human Capability Review Required ({store.routingDecision.candidateRouteIds.join(', ')})
          </div>
        {:else}
          <div class="text-rose-300 font-semibold">No eligible route</div>
        {/if}
        <ul class="list-disc ps-4 text-slate-300">
          {#each store.routingDecision.reasons as reason (reason)}
            <li>{reason}</li>
          {/each}
        </ul>
      </div>

      <div class="ais-panel-elevated space-y-1.5">
        <div class="font-semibold text-slate-200">
          Excluded Routes & Exact Rejection Reasons ({store.routingDecision.excludedRoutes.length})
        </div>
        <ul class="space-y-1 text-slate-300">
          {#each store.routingDecision.excludedRoutes as ex (ex.routeId)}
            <li>
              <strong class="text-rose-300">{ex.routeId}</strong>
              <span class="ais-badge ais-badge-muted ms-1">{ex.stepFailed}</span>:
              {ex.reasons.join(' ')}
            </li>
          {/each}
        </ul>
      </div>
    </div>
  </section>
</div>
