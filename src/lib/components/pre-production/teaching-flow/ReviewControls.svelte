<script lang="ts">
  import type { FlowData, Reviewed, Review } from '$lib/teaching-flow/models';
  import { freshness, blockers } from '$lib/teaching-flow/domain';
  let {
    data,
    record,
    kind,
    ondecide,
    onrevalidate,
  }: {
    data: FlowData;
    record: Reviewed;
    kind: 'unit' | 'objective' | 'check' | 'proposal';
    ondecide: (to: Review, reason: string) => void;
    onrevalidate: () => void;
  } = $props();
  let reason = $state('');
  let issues = $derived(blockers(data, kind, record));
</script>

<div class="tf-review-controls">
  <div class="tf-row">
    <span class="tf-status">{record.status}</span><span
      >{freshness(data, record)} · r{record.revision}</span
    >
  </div>
  {#if issues.length}<ul class="tf-warning">
      {#each issues as issue}<li>{issue}</li>{/each}
    </ul>{/if}
  <label
    >Decision rationale<textarea
      aria-label={'Decision rationale ' + record.id}
      bind:value={reason}
      placeholder="What did you inspect, and why is this decision appropriate?"></textarea></label
  >
  <div class="tf-actions">
    {#if record.status === 'Draft'}<button
        disabled={!reason.trim()}
        onclick={() => ondecide('Needs Review', reason)}>Submit for review</button
      >
    {:else if record.status === 'Needs Review'}<button
        class="primary"
        disabled={!reason.trim() || issues.length > 0}
        onclick={() => ondecide('Approved', reason)}>Approve</button
      ><button disabled={!reason.trim()} onclick={() => ondecide('Rejected', reason)}>Reject</button
      >
    {:else}<button disabled={!reason.trim()} onclick={() => ondecide('Needs Review', reason)}
        >Reopen review</button
      >{/if}
    <button onclick={onrevalidate}>Revalidate references</button>
  </div>
</div>
