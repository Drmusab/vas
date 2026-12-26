<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import {
    buildEp02CalculationOption,
    diffEpisodePlan,
    previewChangeImpact,
  } from '$lib/series/domain';
  import type { EpisodePlan, SeriesPatch } from '$lib/series/models';
  import type { SeriesStore } from '$lib/series/series.state.svelte';

  let {
    store,
    episode,
    onclose,
  }: {
    store: SeriesStore;
    episode: EpisodePlan;
    onclose: () => void;
  } = $props();

  let activeTab = $state<'compare' | 'current' | 'alternative'>('compare');
  let altQuestion = $state('');
  let altPromise = $state('');
  let altObjective = $state('');
  let altExamples = $state('');
  let altTakeaway = $state('');
  let altCriterion = $state('');
  let tradeOffNote = $state('');
  let trackedKey = $state('');

  let isVsaEp02 = $derived(episode.seriesId === 'vsa' && episode.id === 'vsa-s1-e02');
  let staleRef = $derived(
    episode.researchReferenceIds
      .map((id) => store.references.find((r) => r.id === id))
      .find((ref) => ref && store.researchAdapter.inspect(ref).stale),
  );

  function resetFromCurrent() {
    altQuestion = episode.centralQuestion;
    altPromise = episode.viewerPromise;
    altObjective = episode.objective;
    altExamples = episode.examples.join('\n');
    altTakeaway = episode.takeaway;
    altCriterion = episode.viewerSuccessCriterion ?? '';
    tradeOffNote = '';
  }

  $effect(() => {
    const key = `${store.data.workspace.id}:${store.seriesId}:${store.seasonId}:${episode.id}:r${episode.revision}`;
    if (trackedKey !== key) {
      trackedKey = key;
      resetFromCurrent();
      activeTab = 'compare';
    }
  });

  function applyEp02CalculationPreset() {
    const preset = buildEp02CalculationOption();
    altQuestion = preset.centralQuestion ?? altQuestion;
    altPromise = preset.viewerPromise ?? altPromise;
    altObjective = preset.objective ?? altObjective;
    altExamples = (preset.examples ?? []).join('\n');
    altTakeaway = preset.takeaway ?? altTakeaway;
    altCriterion = preset.viewerSuccessCriterion ?? altCriterion;
    tradeOffNote =
      'Narrow EP02 from empirical productivity comparison to teaching a hypothetical net-time calculation (10m saved − 4m review = 6m net) with explicit assumptions. Evidence hold remains active until claim & snapshot review.';
  }

  function parseLines(text: string): string[] {
    return [
      ...new Set(
        text
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      ),
    ];
  }

  let candidateAlternative = $derived<Partial<EpisodePlan>>({
    centralQuestion: altQuestion.trim(),
    viewerPromise: altPromise.trim(),
    objective: altObjective.trim(),
    examples: parseLines(altExamples),
    takeaway: altTakeaway.trim(),
    viewerSuccessCriterion: altCriterion.trim(),
  });

  let meaningfulDiffs = $derived(diffEpisodePlan(episode, candidateAlternative));

  let downstreamImpact = $derived.by(() => {
    try {
      return previewChangeImpact(store.data, 'episode', episode.id, store.research);
    } catch {
      return null;
    }
  });

  let downstreamDetails = $derived(
    (downstreamImpact?.episodeDetails ?? []).filter((d) => d.episodeId !== episode.id),
  );

  function buildAtomicPatch(): SeriesPatch | null {
    if (!meaningfulDiffs.length) {
      store.notify('Change at least one field in the alternative plan to preview a proposal.');
      return null;
    }
    const patch: SeriesPatch = {};
    for (const diff of meaningfulDiffs) {
      patch[diff.field] = diff.alternativeValue;
    }
    return patch;
  }

  function previewAlternativeInSharedPanel() {
    const patch = buildAtomicPatch();
    if (!patch) return;
    const summary = `Compare & revise EP${String(episode.order).padStart(2, '0')} plan (${meaningfulDiffs.length} field${meaningfulDiffs.length === 1 ? '' : 's'})`;
    const rationale =
      tradeOffNote.trim() ||
      'Selected alternative episode plan after comparing trade-offs and downstream impact.';
    store.stageDraftPreview('episode', episode.id, patch, summary, rationale);
  }

  function submitAlternativeProposal() {
    const patch = buildAtomicPatch();
    if (!patch) return;
    const summary = `Revise EP${String(episode.order).padStart(2, '0')} plan (${meaningfulDiffs.length} field${meaningfulDiffs.length === 1 ? '' : 's'})`;
    const rationale =
      tradeOffNote.trim() ||
      'Selected alternative episode plan after comparing trade-offs and downstream impact.';
    const id = store.proposeEdit('episode', episode.id, patch, summary, rationale);
    if (id) store.openProposal(id);
  }

  function epTitle(epId: string) {
    const ep = store.data.episodes.find((e) => e.id === epId);
    return ep ? `EP${String(ep.order).padStart(2, '0')} · ${ep.title}` : epId;
  }
</script>

<section class="panel ss-panel plan-options-panel" aria-label="Compare episode plan options">
  <header class="ss-heading">
    <div>
      <span class="eyebrow">PLAN OPTIONS · SPECULATIVE DRAFT (OUTSIDE APPROVED BRIEF)</span>
      <h3>Compare current plan with an editable alternative</h3>
      <p>
        Both options stay available while inspecting downstream consequences. Speculative wording
        never enters the approved writer brief until reviewed and applied as one coherent proposal.
      </p>
    </div>
    <button type="button" class="icon-button" aria-label="Close plan options" onclick={onclose}>
      <Icon name="x" size={16} />
    </button>
  </header>

  {#if isVsaEp02}
    <div class="ep02-choices" role="region" aria-label="VSA EP02 editorial choices">
      <article class="choice-card">
        <span class="tag">OPTION A · KEEP COMPARISON</span>
        <h4>Keep productivity comparison &amp; review stale source</h4>
        <p>
          Retain the current evidence-based comparison question and review stale snapshot
          <code class="ss-id">{staleRef?.sourceSnapshotId ?? 'vsa-s2-v1'}</code> in Research Lab.
        </p>
        <div class="ss-actions">
          {#if staleRef}
            <button
              type="button"
              class="button"
              onclick={() => store.inspectReference(staleRef.id)}
            >
              Inspect {staleRef.sourceSnapshotId}
            </button>
          {/if}
          <a class="text-button" href="/pre-production/research/sources-evidence">
            Open Research Lab <Icon name="external" size={12} />
          </a>
        </div>
      </article>
      <article class="choice-card alt">
        <span class="tag">OPTION B · NARROW TO CALCULATION</span>
        <h4>Teach the net-time calculation with explicit assumptions</h4>
        <p>
          Use an explicitly hypothetical example (10 minutes saved minus 4 minutes of review leaves
          6 minutes net), avoid claims of observed benefit, and test viewer calculation skill.
        </p>
        <button
          type="button"
          class="button primary"
          disabled={episode.status === 'locked'}
          onclick={applyEp02CalculationPreset}
        >
          Load calculation alternative into editor
        </button>
      </article>
    </div>
  {/if}

  <div class="ss-tabs" role="tablist" aria-label="Plan comparison view">
    {#each [['compare', 'Side-by-side compare'], ['current', 'Current approved plan'], ['alternative', 'Edit alternative']] as [tabId, tabLabel] (tabId)}
      <button
        type="button"
        aria-pressed={activeTab === tabId}
        onclick={() => (activeTab = tabId as 'compare' | 'current' | 'alternative')}
      >
        {tabLabel}
      </button>
    {/each}
  </div>

  <div class="options-grid" class:single={activeTab !== 'compare'}>
    {#if activeTab !== 'alternative'}
      <section class="option-column current-col" aria-label="Current approved plan">
        <span class="eyebrow">CURRENT APPROVED PLAN · r{episode.revision}</span>
        <dl class="option-dl">
          <dt>Central question</dt>
          <dd dir="auto">{episode.centralQuestion || 'Not defined'}</dd>
          <dt>Viewer promise</dt>
          <dd dir="auto">{episode.viewerPromise || 'Not defined'}</dd>
          <dt>Objective</dt>
          <dd dir="auto">{episode.objective || 'Not defined'}</dd>
          <dt>Planned examples</dt>
          <dd dir="auto">{episode.examples.join('; ') || 'None'}</dd>
          <dt>Key takeaway</dt>
          <dd dir="auto">{episode.takeaway || 'Not defined'}</dd>
          <dt>Viewer success criterion</dt>
          <dd dir="auto">{episode.viewerSuccessCriterion || 'Not specified'}</dd>
          <dt>Required claims (preserved)</dt>
          <dd>
            {#each episode.requiredClaimIds as cid (cid)}
              <code class="ss-id">{cid}</code>{' '}
            {:else}
              None declared (required before script eligibility)
            {/each}
          </dd>
        </dl>
      </section>
    {/if}

    {#if activeTab !== 'current'}
      <section class="option-column alt-col" aria-label="Editable alternative plan">
        <span class="eyebrow">EDITABLE ALTERNATIVE · SPECULATIVE</span>
        <div class="ss-form">
          <label class="ss-field">
            Central question
            <textarea rows="2" dir="auto" bind:value={altQuestion}></textarea>
          </label>
          <label class="ss-field">
            Viewer promise
            <textarea rows="2" dir="auto" bind:value={altPromise}></textarea>
          </label>
          <label class="ss-field">
            Episode objective
            <textarea rows="2" dir="auto" bind:value={altObjective}></textarea>
          </label>
          <label class="ss-field">
            Planned examples (one per line)
            <textarea rows="2" dir="auto" bind:value={altExamples}></textarea>
          </label>
          <label class="ss-field">
            Key takeaway
            <textarea rows="2" dir="auto" bind:value={altTakeaway}></textarea>
          </label>
          <label class="ss-field">
            Viewer success criterion
            <textarea rows="2" dir="auto" bind:value={altCriterion}></textarea>
          </label>
          <label class="ss-field">
            Trade-off rationale (recorded with proposal)
            <textarea
              rows="2"
              dir="auto"
              placeholder="Explain why this trade-off is worth the downstream review cost…"
              bind:value={tradeOffNote}></textarea>
          </label>
        </div>
      </section>
    {/if}
  </div>

  <!-- Meaningful changes & Downstream commitments -->
  <div class="tradeoff-summary">
    <section class="tradeoff-card">
      <h4>Meaningful changes ({meaningfulDiffs.length})</h4>
      {#if meaningfulDiffs.length}
        <ul>
          {#each meaningfulDiffs as diff (diff.field)}
            <li>
              <strong>{diff.label}:</strong>
              <span class="diff-snippet" dir="auto">
                {Array.isArray(diff.alternativeValue)
                  ? diff.alternativeValue.join('; ')
                  : diff.alternativeValue || '—'}
              </span>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="ss-muted">No fields differ from the current plan yet.</p>
      {/if}
    </section>

    <section class="tradeoff-card">
      <h4>Evidence hold &amp; downstream commitments</h4>
      <p class="ss-flag">
        <strong>Evidence rule preserved:</strong> Changing the question or promise does not clear
        the evidence hold, drop required claim IDs (<code class="ss-id"
          >{episode.requiredClaimIds.join(', ') || 'none'}</code
        >), invent a supporting source, or auto-approve evidence.
      </p>
      {#if downstreamDetails.length}
        <ul class="downstream-list">
          {#each downstreamDetails as item (item.episodeId)}
            <li class:is-protected={item.protectedLocked}>
              <strong dir="auto">{epTitle(item.episodeId)}</strong>
              <span class="tag"
                >{item.relation === 'direct' ? 'Direct downstream' : 'Indirect'}</span
              >
              {#if item.protectedLocked}
                <span class="ss-protected">Protected · locked</span>
              {/if}
              <small>{item.reasonPath}</small>
              {#if isVsaEp02 && item.episodeId === 'vsa-s1-e05'}
                <small class="ep05-note">
                  Can still rely on: the “Net time saved” calculation formula. Now needs review:
                  cannot assume EP02 established observed real-world productivity gains.
                </small>
              {:else if isVsaEp02 && item.episodeId === 'vsa-s1-e06'}
                <small class="ep05-note">
                  Protected synthesis episode: preserved intact and flagged for review if EP02
                  changes are applied.
                </small>
              {/if}
            </li>
          {/each}
        </ul>
      {:else}
        <p class="ss-muted">No downstream dependent episodes recorded in this season.</p>
      {/if}
    </section>
  </div>

  <footer class="ss-actions options-footer">
    <button type="button" class="button" onclick={resetFromCurrent}>Reset alternative</button>
    <button type="button" class="button" onclick={onclose}>Cancel without saving</button>
    <button
      type="button"
      class="button"
      disabled={!meaningfulDiffs.length || episode.status === 'locked'}
      onclick={previewAlternativeInSharedPanel}
    >
      Preview impact &amp; diff
    </button>
    <button
      type="button"
      class="button primary"
      disabled={!meaningfulDiffs.length || episode.status === 'locked'}
      onclick={submitAlternativeProposal}
    >
      Submit alternative as coherent proposal
    </button>
  </footer>
</section>

<style>
  .plan-options-panel {
    margin: 14px 0;
    border-color: #366460;
    background: #0e2028;
  }
  .ep02-choices {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 14px;
  }
  .choice-card {
    padding: 12px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: #10242e;
    display: grid;
    gap: 7px;
    align-content: start;
  }
  .choice-card.alt {
    border-color: #3f766d;
    background: #112929;
  }
  .choice-card h4 {
    font-size: 12px;
    margin: 0;
  }
  .choice-card p {
    font-size: 11px;
    color: var(--muted);
    line-height: 1.6;
  }
  .options-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }
  .options-grid.single {
    grid-template-columns: 1fr;
  }
  .option-column {
    padding: 12px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: #0b1922;
  }
  .option-column.alt-col {
    border-color: #35635c;
  }
  .option-dl {
    margin: 10px 0 0;
    display: grid;
    gap: 8px;
    font-size: 11px;
  }
  .option-dl dt {
    font-size: 9px;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    color: var(--muted);
  }
  .option-dl dd {
    margin: 0;
    color: #c5d8e0;
    line-height: 1.6;
  }
  .tradeoff-summary {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-top: 14px;
  }
  .tradeoff-card {
    padding: 12px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: #0c1b24;
    display: grid;
    gap: 8px;
    align-content: start;
    font-size: 11px;
  }
  .tradeoff-card ul {
    margin: 0;
    padding-inline-start: 16px;
    display: grid;
    gap: 6px;
  }
  .downstream-list {
    list-style: none;
    padding: 0 !important;
  }
  .downstream-list li {
    padding: 8px;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: #10222b;
    display: grid;
    gap: 4px;
  }
  .downstream-list li.is-protected {
    border-color: var(--ss-lavender-border, #5c4b7b);
    background: #1c182a;
  }
  .diff-snippet {
    color: #9fe0d1;
  }
  .ep05-note {
    color: #a9d5ca;
    line-height: 1.5;
  }
  .options-footer {
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid var(--border);
  }
  @media (max-width: 960px) {
    .ep02-choices,
    .options-grid,
    .tradeoff-summary {
      grid-template-columns: 1fr;
    }
  }
</style>
