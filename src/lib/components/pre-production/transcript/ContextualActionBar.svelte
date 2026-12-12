<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { TranscriptStore } from '$lib/transcript/transcript.state.svelte';
  let { store }: { store: TranscriptStore } = $props();
</script>

<div class="tx-context-actions" aria-label="Selection actions">
  <div class="tx-selection-summary">
    <Icon name="check" size={14} /><strong
      >{store.wordIds.length
        ? `${store.wordIds.length} words selected`
        : 'Source segment selected'}</strong
    ><span>{store.selectedId}</span>{#if store.wordIds.length}<button
        class="tx-link"
        onclick={() => (store.wordIds = [])}>Whole segment</button
      >{/if}
  </div>
  <div class="tx-actions">
    <button class="button" onclick={() => (store.dialog = 'correction')}
      ><Icon name="file" size={13} />Correct Text</button
    >
    <button class="button" onclick={() => store.annotate('key_moment')}
      ><Icon name="bookmark" size={13} />Mark Key Moment</button
    >
    <button class="button" onclick={() => store.createProposal()}
      ><Icon name="film" size={13} />Create Clip Proposal</button
    >
    <button class="button" onclick={() => store.annotate('quote')}>Save Quote</button>
    <button class="button" onclick={() => store.prepareHandoff('Script')}>Add to Script</button>
    <button class="button" onclick={() => store.prepareHandoff('Storyboard')}
      >Add to Storyboard</button
    >
    <button class="button" onclick={() => store.open('evidence')}>Inspect Evidence</button>
    <button class="button" onclick={() => (store.dialog = 'comment')}
      ><Icon name="message" size={13} />Add Comment</button
    >
  </div>
</div>
