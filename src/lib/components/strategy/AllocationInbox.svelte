<script lang="ts">
  import { mandates } from '$lib/strategy/intervention-source';
  import { startPlan, selectPlan } from '$lib/strategy/intervention-review';
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { report, type Context } from '$lib/strategy/domain';
  import { draftFromPacket } from '$lib/strategy/allocation-handoffs';
  let { q }: { q: Context } = $props();
  let s = $derived(q.s),
    packets = $derived(s.allocation.handoffs.filter((h) => h.receiver === 'Growth Playbooks'));
</script>

{#if packets.length}<Panel title="Reviewed growth commitments" prefix="st" icon="layers">
    {#each packets as h}
      {@const connected = mandates(s).some((m) => m.proposal === h.proposal)}
      {@const existing = s.books.plans.find((z) => z.commitment === h.proposal)}
      <div class="st-row">
        <div>
          <strong>{h.title} · {h.id}</strong>
          <p>{h.payloadSummary}</p>
          <small>{h.authority} · {h.deliverables} · {h.execution}</small>
        </div>
        <button
          class="st-push"
          disabled={!connected && !!s.draft.plan}
          onclick={() =>
            existing
              ? selectPlan(s, existing.id)
              : report(s, connected ? startPlan(s, h.proposal) : draftFromPacket(q, h))}
          >{existing
            ? 'Open intervention'
            : connected
              ? 'Start playbook draft'
              : 'Open decision brief'}</button
        >
      </div>{/each}
  </Panel>{/if}
