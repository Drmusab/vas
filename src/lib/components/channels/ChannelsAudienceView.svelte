<script lang="ts">
  import { deriveMetricFreshness, validateMetricSnapshot } from '$lib/channels/engine';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  const store = channelsWorkspace();

  let responseEdit = $state('');
</script>

<div class="flex flex-col gap-3">
  <!-- 19.1 Platform-Native Metric Snapshots + 19.2 Metric Comparability Inspector -->
  <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
    <section
      class="chn-panel flex flex-col gap-2.5 xl:col-span-7"
      aria-label="Platform-Native Metric Snapshots"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-sm font-semibold text-slate-100">
            Platform-Native Metric Gateway (Shared Analyze Semantic Layer)
          </h2>
          <p class="text-xs text-slate-400">
            Preserves missing metrics as <code>null</code> (never <code>0</code>), distinguishes
            genuine <code>0</code> observations, and prohibits cross-platform unique follower sums.
          </p>
        </div>
        <button
          type="button"
          class="chn-btn chn-btn-primary"
          onclick={() =>
            store.stageCrossModuleHandoffPreview(
              'Analyze → Audience',
              'MSNAP-BATCH-AI-LEARNING',
              'Native Channel Metric Snapshots -> Analyze Semantic Layer',
              'Forwards denominator-tagged synthetic native snapshots without merging cross-platform audience counts.',
            )}
        >
          Handoff Snapshots to Analyze
        </button>
      </div>

      <div class="chn-table-wrap">
        <table class="chn-table">
          <thead>
            <tr>
              <th>Metric Snapshot</th>
              <th>Value & Unit</th>
              <th>Numerator / Denom</th>
              <th>Def Version</th>
              <th>Availability & Freshness</th>
              <th>Validation</th>
            </tr>
          </thead>
          <tbody>
            {#each store.workspaceMetrics as snap (snap.id)}
              {@const valCheck = validateMetricSnapshot(snap)}
              {@const fresh = deriveMetricFreshness({
                snapshot: snap,
                clockIso: store.dataset.evaluationClockIso,
              })}
              <tr>
                <td class="font-medium text-slate-100">
                  {snap.metricLabel}
                  <div class="text-[10px] text-slate-400">
                    {snap.periodStart} → {snap.periodEnd}
                  </div>
                </td>
                <td>
                  {#if snap.value === null}
                    <code class="text-amber-300">null (preserved missing)</code>
                  {:else}
                    <strong class="text-sky-300">{snap.value.toLocaleString()} {snap.unit}</strong>
                  {/if}
                </td>
                <td class="text-[11px] text-slate-300">
                  {#if snap.numerator !== null && snap.denominator !== null}
                    {snap.numerator.toLocaleString()} / {snap.denominator.toLocaleString()} ({snap.denominatorKind})
                  {:else}
                    —
                  {/if}
                </td>
                <td><code>{snap.metricDefinitionVersion}</code></td>
                <td>
                  <span
                    class="chn-badge {snap.availability === 'available'
                      ? 'chn-badge-native'
                      : 'chn-badge-warn'}"
                  >
                    {snap.availability} · {fresh}
                  </span>
                </td>
                <td class="text-[10px] text-slate-400">{valCheck.reasonCodes.join(', ')}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>

    <section
      class="chn-panel flex flex-col gap-2.5 xl:col-span-5"
      aria-label="Metric Comparability Inspector"
    >
      <div>
        <h2 class="text-sm font-semibold text-slate-100">
          Metric Comparability & Denominator Inspector
        </h2>
        <p class="text-xs text-slate-400">
          Prevents apples-to-oranges engagement comparisons and cross-platform unique viewer claims.
        </p>
      </div>

      <div class="chn-card flex flex-col gap-1.5 text-xs">
        <div class="flex items-center justify-between">
          <strong class="text-slate-100">Denominator Separation (Section 19.2)</strong>
          <span class="chn-badge chn-badge-block">
            {store.metricComparabilityDemo.erComparison?.outcome ?? 'incompatible'}
          </span>
        </div>
        <div class="grid grid-cols-2 gap-2 text-[11px]">
          <div class="rounded bg-slate-900/70 p-2">
            <div class="text-slate-400">{store.metricComparabilityDemo.reachRate.formulaLabel}</div>
            <strong class="text-sm text-sky-300">
              {store.metricComparabilityDemo.reachRate.percentage}% (240 / 8,000)
            </strong>
          </div>
          <div class="rounded bg-slate-900/70 p-2">
            <div class="text-slate-400">
              {store.metricComparabilityDemo.followersRate.formulaLabel}
            </div>
            <strong class="text-sm text-teal-300">
              {store.metricComparabilityDemo.followersRate.percentage}% (240 / 20,000)
            </strong>
          </div>
        </div>
        <p class="text-[11px] text-slate-300">
          {store.metricComparabilityDemo.erComparison?.summary}
        </p>
      </div>

      <div class="chn-card flex flex-col gap-1 text-xs">
        <div class="flex items-center justify-between">
          <strong class="text-slate-100">Cross-Platform Follower Summation Guard</strong>
          <span class="chn-badge chn-badge-block">
            {store.metricComparabilityDemo.followerSumComparison?.outcome ?? 'incompatible'}
          </span>
        </div>
        <p class="text-[11px] text-slate-300">
          {store.metricComparabilityDemo.followerSumComparison?.summary}
        </p>
        <div class="text-[10px] text-slate-400">
          Zero-denominator guard: <code>240 / 0</code> →
          <code>{String(store.metricComparabilityDemo.zeroDenomRate.percentage)}</code>
          ({store.metricComparabilityDemo.zeroDenomRate.reasonCode})
        </div>
      </div>
    </section>
  </div>

  <!-- 19.3–19.5 Community Attention Queue, Audience Question Router & Human-Reviewed Response Drafts -->
  <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
    <section
      class="chn-panel flex flex-col gap-2 xl:col-span-7"
      aria-label="Community Attention Queue"
    >
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold text-slate-100">
          Community Attention Queue & Audience Question Router ({store.workspaceInteractions
            .length})
        </h2>
        <span class="chn-badge chn-badge-warn">Single Comment ≠ Entire Audience</span>
      </div>
      <div class="flex flex-col gap-2">
        {#each store.workspaceInteractions as item (item.id)}
          <div
            class="chn-card flex flex-col gap-1.5 text-xs {store.selectedInteraction?.id === item.id
              ? 'border-teal-400'
              : ''}"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-1.5">
                <span class="chn-badge chn-badge-dist">{item.category}</span>
                <strong class="text-slate-100">{item.id} · {item.authorAnonHandle}</strong>
                <span class="chn-badge">{item.reviewStatus}</span>
              </div>
              <span class="chn-badge chn-badge-conn">Route → {item.routedModule}</span>
            </div>
            <p class="text-[11px] text-slate-200">"{item.redactedExcerpt}"</p>
            <div
              class="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400"
            >
              <span>Owner: {item.responsibleOwner}</span>
              <div class="flex gap-1.5">
                <button
                  type="button"
                  class="chn-btn text-[10px]"
                  onclick={() => {
                    store.selectedInteractionId = item.id;
                    responseEdit = item.responseDraftText;
                  }}
                >
                  Edit Response Draft
                </button>
                <button
                  type="button"
                  class="chn-btn chn-btn-primary text-[10px]"
                  onclick={() => store.routeCommunityInteraction(item.id)}
                >
                  Route to {item.routedModule}
                </button>
              </div>
            </div>
          </div>
        {/each}
      </div>
    </section>

    <section class="chn-panel flex flex-col gap-2 xl:col-span-5" aria-label="Response Draft Review">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold text-slate-100">
          Human-Reviewed Response Draft ({store.selectedInteraction?.id})
        </h2>
        <span class="chn-badge chn-badge-block">Auto-Send Strictly Prohibited</span>
      </div>
      {#if store.selectedInteraction}
        <p class="text-xs text-slate-400">
          Drafts are reviewed locally with zero personal psychological profiling and zero automated
          external replies.
        </p>
        <textarea
          aria-label="Community response draft"
          class="chn-textarea"
          value={responseEdit || store.selectedInteraction.responseDraftText}
          oninput={(e) => (responseEdit = (e.currentTarget as HTMLTextAreaElement).value)}
        ></textarea>
        <div class="flex justify-end">
          <button
            type="button"
            class="chn-btn chn-btn-primary"
            onclick={() =>
              store.updateCommunityResponseDraft(
                store.selectedInteraction!.id,
                responseEdit || store.selectedInteraction!.responseDraftText,
              )}
          >
            Save Local Reviewed Draft (Undo-able)
          </button>
        </div>
      {/if}
    </section>
  </div>
</div>
