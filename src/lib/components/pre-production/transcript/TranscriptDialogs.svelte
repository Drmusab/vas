<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { textOf, timecode } from '$lib/transcript/domain';
  import type { TranscriptStore } from '$lib/transcript/transcript.state.svelte';
  let { store }: { store: TranscriptStore } = $props();
  let dialog: HTMLDialogElement;
  let corrected = $state(''),
    reason = $state(''),
    comment = $state(''),
    revision = $state(1);
  $effect(() => {
    const mode = store.dialog;
    if (mode) {
      if (mode === 'correction') {
        corrected = textOf(store.segment);
        reason = '';
        revision = store.bundle.document.revision;
      }
      if (mode === 'comment') comment = '';
      dialog?.showModal();
    } else dialog?.close();
  });
  let reference = $derived(store.bundle.references.find((r) => r.id === store.referenceId));
</script>

<dialog
  bind:this={dialog}
  class="tx-dialog"
  aria-label={store.dialog === 'correction'
    ? 'Correct transcript text'
    : store.dialog === 'comment'
      ? 'Add transcript comment'
      : store.dialog === 'reference'
        ? 'Evidence reference'
        : 'Production handoff preview'}
  oncancel={() => (store.dialog = null)}
  onclose={() => (store.dialog = null)}
>
  <div class="tx-dialog-heading">
    <h2>
      {store.dialog === 'correction'
        ? 'Correct transcript text'
        : store.dialog === 'comment'
          ? 'Add comment'
          : store.dialog === 'reference'
            ? 'Evidence reference'
            : `${store.handoff?.destination ?? 'Production'} handoff preview`}
    </h2>
    <button
      class="icon-button"
      aria-label="Close transcript dialog"
      onclick={() => (store.dialog = null)}><Icon name="x" size={19} /></button
    >
  </div>
  {#if store.error}<p class="tx-warning" role="alert">{store.error}</p>{/if}
  {#if store.dialog === 'correction'}<p class="tx-hint">
      Edit the source wording, not a translation. This preserves the original media and timecodes;
      linked uses will need review.
    </p>
    <form
      onsubmit={(e) => {
        e.preventDefault();
        store.correct(corrected, reason, revision);
      }}
    >
      <label class="tx-field"
        >Corrected text<textarea
          aria-label="Corrected text"
          dir="auto"
          rows="5"
          bind:value={corrected}
          required></textarea></label
      ><label class="tx-field"
        >Correction reason<input
          aria-label="Correction reason"
          bind:value={reason}
          minlength="5"
          required
          placeholder="Describe what changed and why"
        /></label
      >
      <div class="tx-dialog-footer">
        <span>Source r{revision} · {store.selectedId}</span><button
          class="button primary"
          type="submit">Save correction</button
        >
      </div>
    </form>
  {:else if store.dialog === 'comment'}<form
      onsubmit={(e) => {
        e.preventDefault();
        store.annotate('comment', comment);
        if (!store.error) store.dialog = null;
      }}
    >
      <label class="tx-field"
        >Comment<textarea aria-label="Comment text" rows="4" bind:value={comment} required
        ></textarea></label
      ><button class="button primary" type="submit">Save comment</button>
    </form>
  {:else if store.dialog === 'reference' && reference}<span class="tx-badge"
      >Mock source · not verified</span
    >
    <h3>{reference.title}</h3>
    <p>{reference.publisher}</p>
    <blockquote>{reference.excerpt}</blockquote>
    <p class="tx-warning">{reference.limitations}</p>
    <dl class="tx-definition">
      <dt>Reference ID</dt>
      <dd>{reference.id}</dd>
      <dt>Linked claims</dt>
      <dd>
        {store.bundle.claims
          .filter((c) => c.sourceIds.includes(reference.id))
          .map((c) => c.id)
          .join(', ') || 'None'}
      </dd>
    </dl>
    <button
      class="button"
      onclick={() => {
        store.requestReview(
          store.bundle.claims.find((c) => c.sourceIds.includes(reference!.id))?.id ?? null,
        );
      }}>Prepare reference review</button
    >
  {:else if store.dialog === 'handoff' && store.handoff}<div class="tx-handoff-preview">
      <span class="tx-badge">Frontend-only · {store.handoff.status}</span>
      <p>
        This structured preview retains the source context for a future {store.handoff.destination} handoff.
      </p>
      <dl class="tx-definition">
        <dt>Media asset</dt>
        <dd>{store.handoff.mediaAssetId}</dd>
        <dt>Transcript</dt>
        <dd>{store.handoff.transcriptId}</dd>
        <dt>Source revision</dt>
        <dd>{store.handoff.sourceTranscriptRevision}</dd>
        <dt>Proposal</dt>
        <dd>{store.handoff.proposalId ?? 'Direct selection'}</dd>
        <dt>Linked claims</dt>
        <dd>{store.handoff.claimIds.join(', ') || 'None'}</dd>
      </dl>
      {#each store.handoff.ranges as r}<div class="tx-record">
          <strong>{timecode(r.startMs)} – {timecode(r.endMs)} · {r.segmentId}</strong>
          <p dir="auto">{r.text}</p>
          <small
            >{r.wordIds.length
              ? `${r.wordIds.length} fixture-aligned words`
              : 'Full segment range'}</small
          >
        </div>{/each}
      <p class="tx-warning">
        Claims retain their mock review status. Approval here does not verify evidence.
      </p>
      <p>
        <strong>Applied to downstream production: no.</strong> No media, project, or timeline is modified.
      </p>
      {#if store.handoff.sourceTranscriptRevision !== store.bundle.document.revision}<p
          class="tx-warning"
        >
          Source revision changed. Prepare a fresh preview.
        </p>{/if}<button
        class="button primary"
        disabled={store.handoff.status === 'approved' ||
          store.handoff.sourceTranscriptRevision !== store.bundle.document.revision}
        onclick={() => store.approvePreview()}>Approve local preview</button
      >
    </div>{/if}
</dialog>
