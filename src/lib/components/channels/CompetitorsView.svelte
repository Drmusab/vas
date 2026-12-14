<script lang="ts">
  import { validateCompetitorObservation } from '$lib/channels/engine';
  import { channelsWorkspace } from '$lib/channels/workspace.svelte';

  const store = channelsWorkspace();

  let obsCategory = $state<'distribution' | 'packaging' | 'format' | 'frequency' | 'topic'>(
    'distribution',
  );
  let obsText = $state('');
  let obsUrl = $state('pub-url://youtube.demo/@frametheory-demo/dec2026-playlist');
</script>

<div class="flex flex-col gap-3">
  <!-- 20.1, 20.2 & 20.4 Canonical VAS Competitor Registry & Explainable Positioning Matrix -->
  <section class="chn-panel flex flex-col gap-2.5" aria-label="Canonical Competitor Registry">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="text-sm font-semibold text-slate-100">
          Canonical VAS Competitor Registry & Explainable Positioning Matrix ({store
            .workspaceCompetitors.length})
        </h2>
        <p class="text-xs text-slate-400">
          Single canonical observatory feeding Idea Lab, Research Lab, Analyze → Opportunities,
          Strategy, and Media Intelligence. Zero fabricated private CTR, retention, or revenue.
        </p>
      </div>
      <span class="chn-badge chn-badge-dist">Publicly Observable Evidence Only</span>
    </div>

    <div class="chn-table-wrap">
      <table class="chn-table">
        <thead>
          <tr>
            <th>Competitor</th>
            <th>Non-Exclusive Taxonomy</th>
            <th>Topic / Format Proximity</th>
            <th>Observed Public Cadence</th>
            <th>Editorial Positioning & Depth</th>
            <th>Public Platforms</th>
          </tr>
        </thead>
        <tbody>
          {#each store.workspaceCompetitors as comp (comp.id)}
            <tr
              class:selected-row={store.selectedCompetitor?.id === comp.id}
              onclick={() => (store.selectedCompetitorId = comp.id)}
            >
              <td class="font-semibold text-slate-100">{comp.displayName}</td>
              <td>
                <div class="flex flex-wrap gap-1">
                  {#each comp.taxonomyTags as tag (tag)}
                    <span class="chn-badge chn-badge-conn">{tag}</span>
                  {/each}
                </div>
              </td>
              <td>
                Topic: <strong>{comp.topicProximity}</strong> · Format:
                <strong>{comp.formatSimilarity}</strong>
              </td>
              <td class="text-slate-300">{comp.observedCadenceLabel}</td>
              <td class="text-[11px] text-slate-300">
                <div>{comp.editorialPositioning}</div>
                <div class="text-[10px] text-slate-400">{comp.contentDepthClassification}</div>
              </td>
              <td class="text-[10px] text-slate-400">{comp.publicPlatformRefs.join(', ')}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- 20.3 Dated Public Observation Ledger + Anti-Fabrication Guard -->
  <div class="grid grid-cols-1 gap-3 xl:grid-cols-12">
    <section
      class="chn-panel flex flex-col gap-2 xl:col-span-7"
      aria-label="Competitor Observation Ledger"
    >
      <h2 class="text-sm font-semibold text-slate-100">
        Dated Public Observation Ledger ({store.workspaceCompetitorObservations.length})
      </h2>
      <div class="flex flex-col gap-2">
        {#each store.workspaceCompetitorObservations as obs (obs.id)}
          {@const comp = store.workspaceCompetitors.find((c) => c.id === obs.competitorRef)}
          {@const check = validateCompetitorObservation({
            observation: obs,
            clockIso: store.dataset.evaluationClockIso,
          })}
          <div class="chn-card flex flex-col gap-1.5 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong class="text-slate-100">
                {obs.id} · {comp?.displayName ?? obs.competitorRef} ({obs.category})
              </strong>
              <span
                class="chn-badge {check.outcome === 'public-observation-valid'
                  ? 'chn-badge-pass'
                  : check.outcome === 'stale-public-observation'
                    ? 'chn-badge-warn'
                    : 'chn-badge-block'}"
              >
                {check.outcome}
              </span>
            </div>
            <p class="text-[11px] text-slate-200">{obs.observation}</p>
            <div class="text-[10px] text-slate-400">
              Observed: {obs.observedAt.slice(0, 10)} · Source:
              <code>{obs.publicSourceRefs.join(', ')}</code>
              {obs.publicViewCountObserved !== null
                ? ` · Public views: ${obs.publicViewCountObserved.toLocaleString()}`
                : ''}
            </div>
            <div class="text-[10px] text-amber-300/90">
              Limitation: {obs.limitations.join(' ')}
            </div>
            <div class="flex flex-wrap gap-1.5 pt-1">
              {#each obs.recommendedHandoffTargets as target (target)}
                <button
                  type="button"
                  class="chn-btn text-[10px]"
                  onclick={() =>
                    store.stageCrossModuleHandoffPreview(
                      target,
                      obs.id,
                      `Competitor Public Observation (${comp?.displayName}) -> ${target}`,
                      `${obs.observation} [Source: ${obs.publicSourceRefs[0]}]`,
                    )}
                >
                  Handoff → {target}
                </button>
              {/each}
            </div>
          </div>
        {/each}
      </div>
    </section>

    <section
      class="chn-panel flex flex-col gap-2.5 xl:col-span-5"
      aria-label="Add Public Competitor Observation"
    >
      <div>
        <h2 class="text-sm font-semibold text-slate-100">
          Record Public Observation (Anti-Fabrication Guard)
        </h2>
        <p class="text-xs text-slate-400">
          Requires a dated public source reference. Any attempt to record fabricated private CTR,
          internal retention, revenue, or budget is deterministically blocked.
        </p>
      </div>

      {#if store.selectedCompetitor}
        <label class="flex flex-col gap-1 text-xs text-slate-300">
          <span>Observation Category for {store.selectedCompetitor.displayName}</span>
          <select
            aria-label="Competitor observation category"
            class="chn-select"
            bind:value={obsCategory}
          >
            <option value="distribution">Distribution Pattern</option>
            <option value="packaging">Public Packaging / Title</option>
            <option value="format">Format Structure</option>
            <option value="frequency">Publishing Frequency</option>
            <option value="topic">Topic Shift</option>
          </select>
        </label>

        <label class="flex flex-col gap-1 text-xs text-slate-300">
          <span>Public Source Reference</span>
          <input
            type="text"
            aria-label="Public source reference"
            class="chn-input"
            bind:value={obsUrl}
          />
        </label>

        <textarea
          aria-label="Competitor observation text"
          class="chn-textarea"
          placeholder="Describe publicly observable packaging, series structure, or cadence..."
          bind:value={obsText}></textarea>

        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="chn-btn chn-btn-primary"
            onclick={() => {
              const res = store.addPublicCompetitorObservation({
                competitorRef: store.selectedCompetitor!.id,
                category: obsCategory,
                observation:
                  obsText ||
                  'Publicly observed chapter-pinned summary card linking master video to technical essay.',
                publicSourceUrl: obsUrl,
              });
              if (res.outcome === 'public-observation-valid') obsText = '';
            }}
          >
            Record Public Observation
          </button>
          <button
            type="button"
            class="chn-btn chn-btn-danger"
            onclick={() =>
              store.addPublicCompetitorObservation({
                competitorRef: store.selectedCompetitor!.id,
                category: 'public-performance',
                observation:
                  'Claimed competitor private CTR is 11.4% with internal retention curve.',
                publicSourceUrl: obsUrl,
                privateMetricClaimAttempted: 'private CTR 11.4%',
              })}
          >
            Test Private CTR Claim (Must Block)
          </button>
        </div>
      {/if}
    </section>
  </div>
</div>
