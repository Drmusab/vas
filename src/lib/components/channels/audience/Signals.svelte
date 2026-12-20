<script lang="ts">
  import { deriveMetricFreshness, validateMetricSnapshot } from '$lib/channels/engine';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  const store = channelsWorkspace();
  let model = $derived(store.metricComparabilityDemo);
  function display(rate: number | null, snap: typeof model.erReach) {
    if (!snap || rate === null) return 'Unavailable';
    return (
      rate +
      '% (' +
      snap.numerator?.toLocaleString('en-US') +
      ' / ' +
      snap.denominator?.toLocaleString('en-US') +
      ')'
    );
  }
</script>

{#if !store.workspaceMetrics.length}<section class="au-card">
    <h2>No native metric snapshots for this workspace</h2>
    <p>Missing measurements remain unknown.</p>
  </section>{:else}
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
            disabled={!store.workspaceMetrics.length}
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
                  clockIso: store.community?.now ?? store.dataset.evaluationClockIso,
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
                      <strong class="text-sky-300">{snap.value.toLocaleString()} {snap.unit}</strong
                      >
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
            Prevents apples-to-oranges engagement comparisons and cross-platform unique viewer
            claims.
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
              <div class="text-slate-400">
                {store.metricComparabilityDemo.reachRate.formulaLabel}
              </div>
              <strong class="text-sm text-sky-300">
                {display(model.reachRate.percentage, model.erReach)}
              </strong>
            </div>
            <div class="rounded bg-slate-900/70 p-2">
              <div class="text-slate-400">
                {store.metricComparabilityDemo.followersRate.formulaLabel}
              </div>
              <strong class="text-sm text-teal-300">
                {display(model.followersRate.percentage, model.erFollowers)}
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
            Zero-denominator guard: <code>{model.erReach?.numerator ?? '—'} / 0</code> →
            <code>{String(store.metricComparabilityDemo.zeroDenomRate.percentage)}</code>
            ({store.metricComparabilityDemo.zeroDenomRate.reasonCode})
          </div>
        </div>
      </section>
    </div>
  </div>
{/if}
