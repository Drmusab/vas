<script lang="ts">
  import { report, ref, type Context } from '$lib/strategy/domain';
  import { duration, hours, hoursToMinutes } from '$lib/strategy/capacity';
  import type { GrowthCommitmentProposal } from '$lib/strategy/allocation';
  import { attachOutcome } from '$lib/strategy/allocation-handoffs';
  import { reassessmentActions, proposeReallocation } from '$lib/strategy/allocation-draft';
  import { createCommitmentProposal } from '$lib/strategy/allocation-workflow';
  let { q, p, show }: { q: Context; p: GrowthCommitmentProposal; show: (name: string) => void } =
    $props();
  let s = $derived(q.s),
    packet = $derived(s.allocation.handoffs.find((h) => h.proposal === ref(p))),
    outcome = $derived(s.allocation.outcomes.find((z) => z.decision === p.decision)?.result),
    action = $state<(typeof reassessmentActions)[number]>('Continue'),
    target = $state<number>(),
    error = $state('');
  function revise() {
    const n = s.allocation.revision;
    const r = report(
      s,
      proposeReallocation(
        s,
        p,
        action,
        hoursToMinutes(target ?? hours(p.proposedTotalMinutes)) ?? -1,
      ),
    );
    if (s.allocation.revision === n) {
      error = r.reason;
      return;
    }
    if (!r.ok) {
      show('');
      return;
    }
    const draft = report(
      s,
      createCommitmentProposal(q, action === 'Release capacity' || action === 'Retire thesis'),
    );
    if (draft.ok) show('Commitment proposal');
    else error = draft.reason;
  }
</script>

<div class="st-stack st-card">
  <b
    >Reassessment · {p.decision} · {duration(p.proposedTotalMinutes)} approved · review by {p.reviewDue}</b
  >
  {#if outcome}<p>
      {outcome.id} · {outcome.validityFindings.join(' ')}
      {outcome.limitations.join(' ')}
    </p>
  {:else if packet}<div class="st-row">
      Simulate a reviewed Analyze outcome
      {#each ['supported', 'inconclusive', 'not-supported'] as const as value}
        <button onclick={() => report(s, attachOutcome(s, packet!.id, value))}>{value}</button
        >{/each}
    </div>
  {:else}<small>Reviewed outcomes can be linked after handoff.</small>{/if}
  <div class="st-fields">
    <label
      >Follow-up<select aria-label="Follow-up" bind:value={action}
        >{#each reassessmentActions as option}<option>{option}</option>{/each}</select
      ></label
    >
    {#if ['Increase', 'Reduce', 'Revalidate'].includes(action)}<label
        >New total hours<input
          type="number"
          aria-label="Revised total"
          placeholder={String(hours(p.proposedTotalMinutes))}
          bind:value={target}
        /></label
      >{/if}
    <button onclick={revise}>Prepare follow-up draft</button>
  </div>
  <small
    >Deferring leaves prior approval in place. Release and retirement require a new human decision.
    Operational reservations stay with Production Plan.</small
  >
  {#if error}<span class="st-bad">{error}</span>{/if}
</div>
