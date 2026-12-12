<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { TranscriptStore } from '$lib/transcript/transcript.state.svelte';
  let { store }: { store: TranscriptStore } = $props();
</script>

<section class="panel tx-insights" aria-label="Transcript insights">
  <div class="tx-panel-heading">
    <h2><Icon name="chart" size={17} />Review & Story Signals</h2>
    <span class="tx-muted">Derived from this local session</span>
  </div>
  <div class="tx-metrics">
    <button onclick={() => store.open('details')}
      ><strong>{store.reviewedCount}<small> / {store.bundle.segments.length}</small></strong><span
        >Segments reviewed</span
      ><progress
        value={store.reviewedCount}
        max={store.bundle.segments.length}
        aria-label="Segment review progress"
      ></progress></button
    ><button
      onclick={() => {
        store.kind = 'key_moment';
        store.searchOpen = true;
        store.query = '';
        store.open('moment');
      }}><strong>{store.bundle.moments.length}</strong><span>Key moments</span></button
    ><button onclick={() => store.open('evidence')}
      ><strong
        >{store.bundle.claims.filter((c) => c.needsReview || c.status !== 'supported')
          .length}</strong
      ><span>Claims needing review</span></button
    ><button onclick={() => store.open('edit')}
      ><strong>{store.bundle.proposals.length}</strong><span>Edit proposals</span></button
    >
  </div>
</section>
