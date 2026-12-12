<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';
  import ContextCapsule from './ContextCapsule.svelte';
  import ExplainableRetrieval from './ExplainableRetrieval.svelte';
  import RetrievalPassport from './RetrievalPassport.svelte';

  let { store }: { store: MediaIntelligenceStore } = $props();

  let storyboardEligible = $derived(
    store.eligibleTargets.find((t) => t.target === 'storyboard')?.eligible ?? false,
  );
  let shotListEligible = $derived(
    store.eligibleTargets.find((t) => t.target === 'shot-list')?.eligible ?? false,
  );
  let storyEligible = $derived(
    store.eligibleTargets.find((t) => t.target === 'story-intelligence')?.eligible ?? false,
  );
</script>

<div class="flex flex-col gap-3" aria-label="Temporal Inspector">
  <RetrievalPassport {store} />
  <ExplainableRetrieval {store} />
  <ContextCapsule {store} />

  <section class="mi-card" aria-label="Usage Actions">
    <header class="mi-card-head">
      <span class="mi-card-title"><Icon name="send" size={14} />Usage Actions</span>
      <span class="mi-pill">Non-destructive</span>
    </header>
    <div class="mi-card-body">
      <div class="mi-actions-grid">
        <a class="button" href="/library">
          <Icon name="folder" size={13} />Open in Library
        </a>
        <button
          class="button"
          disabled={!store.selectedHit}
          onclick={() => store.openHandoffPreview('research')}
        >
          <Icon name="flask" size={13} />Create Source Ref
        </button>
        <button
          class="button"
          disabled={!store.selectedAsset}
          onclick={() => store.openMediaDetail('transcript')}
        >
          <Icon name="transcript" size={13} />Media Detail (6)
        </button>
        <button
          class="button primary"
          disabled={!store.selectedHit}
          onclick={() => store.openHandoffPreview('studio')}
        >
          <Icon name="film" size={13} />Handoff to Studio
        </button>
        <button
          class="button"
          disabled={!storyboardEligible}
          onclick={() => store.openHandoffPreview('storyboard')}
        >
          <Icon name="board" size={13} />Link to Storyboard
        </button>
        <button
          class="button"
          disabled={!shotListEligible}
          onclick={() => store.openHandoffPreview('shot-list')}
        >
          <Icon name="camera" size={13} />Link to Shot List
        </button>
        <button
          class="button"
          disabled={!storyEligible}
          onclick={() => store.openHandoffPreview('story-intelligence')}
        >
          <Icon name="workflow" size={13} />Story Reference
        </button>
        <button
          class="button"
          disabled={!store.selectedHit}
          onclick={() => store.openHandoffPreview('blueprint')}
        >
          <Icon name="clipboard" size={13} />Blueprint Ref
        </button>
      </div>
      <p class="mi-meta-line">
        Handoffs reference canonical Library asset IDs without copying media or modifying downstream
        modules.
      </p>
    </div>
  </section>
</div>
