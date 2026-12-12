<script lang="ts">
  import { productionSession } from '$lib/integration/session';
  import { onMount } from 'svelte';
  import { TranscriptStore } from '$lib/transcript/transcript.state.svelte';
  import '$lib/transcript/transcript.css';
  import TranscriptHeader from './TranscriptHeader.svelte';
  import TranscriptSearch from './TranscriptSearch.svelte';
  import TranscriptEditor from './TranscriptEditor.svelte';
  import MediaPreview from './MediaPreview.svelte';
  import ContextualInspector from './ContextualInspector.svelte';
  import TranscriptDialogs from './TranscriptDialogs.svelte';
  import TranscriptInsights from './TranscriptInsights.svelte';
  const store = productionSession().owner(TranscriptStore);
  let hydrated = $state(false);
  onMount(() => {
    hydrated = true;
  });
  function keyboard(event: KeyboardEvent) {
    const target = event.target as HTMLElement;
    if (
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
      target.isContentEditable ||
      store.dialog
    )
      return;
    if (event.key === '/') {
      event.preventDefault();
      document.getElementById('transcript-search')?.focus();
    }
    if ((event.ctrlKey || event.metaKey) && event.key === 'z') {
      event.preventDefault();
      store.undo();
    }
  }
</script>

<svelte:window onkeydown={keyboard} />
<div
  class="transcript-workspace"
  data-hydrated={hydrated}
  style={`--tx-inspector-width:${store.inspectorWidth}px`}
>
  <TranscriptHeader {store} /><TranscriptSearch {store} />
  {#if store.error}<div class="tx-notice tx-warning" role="alert">
      {store.error}<button class="tx-link" onclick={() => (store.error = '')}>Dismiss</button>
    </div>{/if}
  <div class="tx-statusline" role="status" aria-live="polite">
    {store.notice ||
      'Select a segment to explore its source context. All edits stay in this session.'}
  </div>
  <div class="tx-workspace-grid" class:without-inspector={!store.inspectorOpen}>
    <div class="tx-primary">
      <div class="tx-source-grid"><TranscriptEditor {store} /><MediaPreview {store} /></div>
      <TranscriptInsights {store} />
    </div>
    {#if store.inspectorOpen}<ContextualInspector {store} />{/if}
  </div>
  <TranscriptDialogs {store} />
</div>
