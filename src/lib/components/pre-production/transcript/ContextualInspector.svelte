<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { textOf, timecode } from '$lib/transcript/domain';
  import type { InspectorView } from '$lib/transcript/models';
  import type { TranscriptStore } from '$lib/transcript/transcript.state.svelte';
  import AIEditorialCouncil from './AIEditorialCouncil.svelte';
  import ClaimEvidencePanel from './ClaimEvidencePanel.svelte';
  import EditProposalPanel from './EditProposalPanel.svelte';
  let { store }: { store: TranscriptStore } = $props();
  const views: [InspectorView, string][] = [
    ['details', 'Segment Details'],
    ['moment', 'Multimodal Moment'],
    ['concepts', 'Concepts'],
    ['evidence', 'Claim & Evidence'],
    ['quotes', 'Quote Provenance'],
    ['council', 'Editorial Recommendations'],
    ['edit', 'Edit Proposal'],
    ['history', 'Revision History'],
  ];
  let translationText = $state('');
  let translation = $derived(
    store.bundle.translations.find(
      (t) => t.segmentId === store.selectedId && t.language === store.language,
    ),
  );
  $effect(() => {
    translationText = translation?.text ?? '';
  });
</script>

<aside class="panel tx-inspector" aria-label="Contextual intelligence inspector">
  <div class="tx-panel-heading">
    <h2><Icon name="sparkles" size={17} />Intelligence Inspector</h2>
    <button
      class="icon-button"
      aria-label="Collapse inspector"
      onclick={() => (store.inspectorOpen = false)}><Icon name="x" size={16} /></button
    >
  </div>
  <div class="tx-inspector-controls">
    <select aria-label="Inspector view" bind:value={store.inspector}
      >{#each views as [id, label]}<option value={id}>{label}</option>{/each}</select
    ><label class="tx-resize"
      >Width<input
        aria-label="Inspector width"
        type="range"
        min="280"
        max="400"
        step="10"
        bind:value={store.inspectorWidth}
      /></label
    >
  </div>
  <div class="tx-inspector-body">
    {#if store.inspector === 'council'}<AIEditorialCouncil {store} />
    {:else if store.inspector === 'evidence'}<ClaimEvidencePanel {store} />
    {:else if store.inspector === 'edit'}<EditProposalPanel {store} />
    {:else if store.inspector === 'details'}
      <div class="tx-inspector-intro">
        <h3>Segment Details</h3>
        <p>{store.selectedId} · source revision {store.bundle.document.revision}</p>
      </div>
      <dl class="tx-definition">
        <dt>Source media</dt>
        <dd>{store.bundle.asset.id}</dd>
        <dt>Original range</dt>
        <dd>{timecode(store.segment.startMs)} – {timecode(store.segment.endMs)}</dd>
        <dt>Speaker</dt>
        <dd>{store.bundle.speakers.find((s) => s.id === store.segment.speakerId)?.name}</dd>
        <dt>Source language</dt>
        <dd>{store.segment.language}</dd>
        <dt>Review</dt>
        <dd>{store.segment.reviewStatus}</dd>
      </dl>
      <h4 class="tx-section-title">Original transcript</h4>
      <blockquote dir="auto">{store.segment.originalText}</blockquote>
      {#if store.segment.correctedText}<h4 class="tx-section-title">Corrected text</h4>
        <blockquote dir="auto">{textOf(store.segment)}</blockquote>{/if}
      <div class="tx-actions">
        <button class="button" onclick={() => (store.dialog = 'correction')}>Correct Text</button
        ><button
          class="button"
          disabled={store.segment.reviewStatus === 'reviewed'}
          onclick={() => store.reviewSegment()}>Mark reviewed</button
        >
      </div>
      {#if translation}<form
          class="tx-translation"
          onsubmit={(e) => {
            e.preventDefault();
            store.updateTranslation(translationText, translation!.language);
          }}
        >
          <h4>Mock translation · {translation.language.toUpperCase()}</h4>
          <p>Translation r{translation.revision} · source r{translation.sourceRevision}</p>
          {#if translation.needsReview}<p class="tx-warning">
              Source correction requires a translation review.
            </p>{/if}<label class="tx-field"
            >Translated text<textarea
              aria-label="Translation text"
              dir={translation.language === 'ar' ? 'rtl' : 'ltr'}
              bind:value={translationText}
              rows="5"></textarea></label
          ><button class="button" type="submit">Save translation revision</button>
        </form>{:else}<p class="tx-hint">
          Choose Arabic or English in the header to review a separate mock translation where one
          exists.
        </p>{/if}
    {:else if store.inspector === 'moment'}
      <div class="tx-inspector-intro">
        <h3>Multimodal Moment</h3>
        <p>Speech, visual observations, OCR, and editorial notes share the same source timeline.</p>
      </div>
      <div class="tx-record">
        <h4>Speech</h4>
        <p dir="auto">{textOf(store.segment)}</p>
        <small>{timecode(store.segment.startMs)} · {store.selectedId}</small>
      </div>
      {#each store.bundle.observations.filter((o) => o.segmentId === store.selectedId) as o}<div
          class="tx-record"
        >
          <span class="tx-kicker">VISUAL FIXTURE</span>
          <h4>{o.label}</h4>
          <p>{o.description}</p>
          <small>{timecode(o.timeMs)} · {o.id}</small>
        </div>{/each}
      {#each store.bundle.ocr.filter((o) => o.segmentId === store.selectedId) as o}<div
          class="tx-record"
        >
          <span class="tx-kicker">OCR FIXTURE</span>
          <h4>{o.text}</h4>
          <p>OCR confidence: {Math.round(o.confidence * 100)}% (simulated)</p>
          <small>{timecode(o.timeMs)} · {o.id}</small>
        </div>{/each}
      <h4 class="tx-section-title">Local moments & annotations</h4>
      {#each store.bundle.annotations.filter((a) => a.segmentId === store.selectedId) as a}<div
          class="tx-record"
        >
          <span class="tx-badge">{a.type.replaceAll('_', ' ')}</span>
          <p dir="auto">{a.text}</p>
          <small>r{a.sourceRevision} · {timecode(a.startMs)} – {timecode(a.endMs)}</small
          >{#if a.needsReview}<p class="tx-warning">Source changed; review needed.</p>{/if}
        </div>{:else}<p class="tx-hint">No local annotations on this segment.</p>{/each}
    {:else if store.inspector === 'concepts'}
      <div class="tx-inspector-intro">
        <h3>Concepts</h3>
        <p>
          Choose a concept to focus the transcript on its related segments. Matching confidence is
          simulated and does not verify a claim.
        </p>
      </div>
      {#each store.bundle.concepts as c}<button
          class="tx-record tx-concept"
          class:active={store.conceptId === c.id}
          aria-pressed={store.conceptId === c.id}
          onclick={() => store.chooseConcept(c.id)}
          ><h4>{c.label}</h4>
          <p>{c.description}</p>
          <span
            >{c.segmentIds.length} segments · {Math.round(c.matchingConfidence * 100)}% match
            <small>demo</small></span
          ></button
        >{/each}{#if store.conceptId}<button class="button" onclick={() => (store.conceptId = '')}
          >Clear concept focus</button
        >{/if}
    {:else if store.inspector === 'quotes'}
      <div class="tx-inspector-intro">
        <h3>Quote Provenance</h3>
        <p>Quotes retain the text and source revision captured at selection time.</p>
      </div>
      {#each store.bundle.quotes as q}<div class="tx-record">
          <blockquote dir="auto">{q.range.text}</blockquote>
          <dl class="tx-definition">
            <dt>Media</dt>
            <dd>{q.mediaAssetId}</dd>
            <dt>Transcript</dt>
            <dd>{q.transcriptId} · r{q.sourceRevision}</dd>
            <dt>Speaker</dt>
            <dd>{store.bundle.speakers.find((s) => s.id === q.speakerId)?.name}</dd>
            <dt>Source range</dt>
            <dd>{timecode(q.range.startMs)} – {timecode(q.range.endMs)}</dd>
          </dl>
          {#if q.needsReview}<p class="tx-warning">
              Source wording changed. This captured quote needs review.
            </p>{/if}<button
            class="tx-link"
            onclick={() => store.select(q.range.segmentId, q.range.startMs)}
            >View original context</button
          >
        </div>{:else}<div class="tx-empty">
          <Icon name="bookmark" size={26} />
          <h3>No saved quotes</h3>
          <p>Select a segment or aligned words, then save a quote.</p>
          <button class="button" onclick={() => store.annotate('quote')}>Save selected quote</button
          >
        </div>{/each}
    {:else if store.inspector === 'history'}
      <div class="tx-inspector-intro">
        <h3>Revision History</h3>
        <p>
          Corrections preserve original words and timings. Local undo restores the entire previous
          state.
        </p>
      </div>
      {#each store.bundle.revisions.toReversed() as r}<article class="tx-record">
          <h4>Revision {r.revision} · {r.segmentId}</h4>
          <p>{r.reason}</p>
          <span class="tx-kicker">BEFORE</span>
          <blockquote dir="auto">{r.before}</blockquote>
          <span class="tx-kicker">AFTER</span>
          <blockquote dir="auto">{r.after}</blockquote>
          <p class="tx-warning">{r.affectedIds.length} linked uses flagged for review</p>
          <details class="tx-details">
            <summary>Affected reference IDs</summary>{#each r.affectedIds as id}<code>{id}</code
              >{:else}<p>No linked uses.</p>{/each}
          </details>
        </article>{:else}<div class="tx-empty">
          <Icon name="clock" size={25} />
          <h3>Original fixture · revision 1</h3>
          <p>Your text corrections appear here. No changes are written to disk.</p>
        </div>{/each}
    {/if}
  </div>
</aside>
