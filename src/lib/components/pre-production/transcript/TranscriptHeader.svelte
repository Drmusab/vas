<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { TranscriptStore } from '$lib/transcript/transcript.state.svelte';
  let { store }: { store: TranscriptStore } = $props();
</script>

<div class="tx-titlebar">
  <div>
    <span class="tx-kicker">PRE-PRODUCTION / TRANSCRIPT</span>
    <h1>
      <Icon name="transcript" size={24} />Transcript Intelligence <span class="tx-version">V3</span>
    </h1>
    <p>Review the words. Connect the context. Shape the story.</p>
  </div>
  <div class="tx-actions">
    <button class="button" disabled={!store.undoStack.length} onclick={() => store.undo()}
      ><Icon name="refresh" size={14} />Undo</button
    ><button class="button" onclick={() => store.open('history')}
      ><Icon name="clock" size={14} />Revision history</button
    ><button
      class="button"
      aria-pressed={store.inspectorOpen}
      onclick={() => (store.inspectorOpen = !store.inspectorOpen)}
      ><Icon name="panel" size={14} />Inspector</button
    >
  </div>
</div>
<section class="panel tx-context" aria-label="Active transcript">
  {#if store.bundle.asset.thumbnail}<img
      src={store.bundle.asset.thumbnail}
      alt="Illustrative CT reference thumbnail"
    />{:else}<div class="tx-project-icon"><Icon name="workflow" size={30} /></div>{/if}
  <div class="tx-project">
    <label class="tx-label"
      >Active project<select
        aria-label="Active transcript project"
        value={store.documentId}
        onchange={(e) => store.switchDocument(e.currentTarget.value)}
        >{#each store.bundles as b}<option value={b.document.id}>{b.document.title}</option
          >{/each}</select
      ></label
    >
    <p>{store.bundle.document.subtitle}</p>
    <div class="tx-actions">
      <span class="tx-badge">In-memory demo</span><span class="tx-muted"
        >{store.bundle.segments.length} segments · {store.reviewedCount} reviewed</span
      >
    </div>
  </div>
  <div class="tx-context-meta">
    <label class="tx-label"
      >Transcript view<select
        aria-label="Transcript language"
        bind:value={store.language}
        onchange={() => {
          store.wordIds = [];
        }}
        ><option value="original"
          >Original · {store.bundle.document.language === 'mixed'
            ? 'Arabic / English'
            : 'English'}</option
        ><option value="en">English</option><option value="ar">العربية · Arabic</option></select
      ></label
    ><span class="tx-badge">Revision {store.bundle.document.revision}</span><span class="tx-muted"
      >{store.bundle.document.status === 'reviewed'
        ? 'Editorial review complete'
        : 'Editorial review in progress'}</span
    >
  </div>
</section>
<p class="tx-disclosure">
  <Icon name="compass" size={13} />Frontend prototype · All transcripts, timings, confidence scores,
  references, and agent results are fixtures. Changes reset on reload.
</p>
