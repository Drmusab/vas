<script lang="ts">
  import { ref, type Context } from '$lib/strategy/domain';
  import type { GrowthCommitmentProposal } from '$lib/strategy/allocation';
  import { duration } from '$lib/strategy/capacity';
  import { proposalThesis, validateCommitmentProposal } from '$lib/strategy/allocation-workflow';
  import { evaluateCommitmentEligibility, source } from '$lib/strategy/allocation-rules';
  let { q, p }: { q: Context; p: GrowthCommitmentProposal } = $props();
  let s = $derived(q.s),
    t = $derived(proposalThesis(s, p)),
    open = $derived(['Draft', 'Ready for Review', 'Submitted'].includes(p.status)),
    validation = $derived(validateCommitmentProposal(q, p)),
    decision = $derived(s.decisions.find((z) => ref(z) === p.decision));
  let gates = $derived(
    open && t
      ? evaluateCommitmentEligibility(q, s.draft.allocation, t, p.opportunity).gates
      : decision && 'proposal' in decision
        ? decision.gates
        : p.gateEvaluations,
  );
</script>

<div class="st-stack">
  <div class="st-row">
    <b
      >{ref(p)} · {p.release ? 'Release' : p.requested} · {source(s, p.opportunity)?.title ??
        p.opportunity}</b
    ><span class="st-pill">{p.status}</span><small
      >{p.thesis} · {p.plan} · {p.envelope} · {p.scenario}</small
    >
  </div>
  <div class="st-fields">
    <div class="st-card">
      <small>Existing slice → proposed total</small><b
        >{duration(p.currentMinutes)} → {duration(p.proposedTotalMinutes)} · Δ {duration(
          p.netMinutes,
        )}</b
      >
    </div>
    <div class="st-card">
      <small>Whole plan change vs approval</small><b>{duration(p.planChangeMinutes)} · {p.cycle}</b>
    </div>
    <div class="st-card">
      <small>Destination · review by {p.reviewDue}</small><b
        >{p.receiving} · {p.execution ?? 'No execution'}</b
      >
    </div>
  </div>
  {#each [['Mechanism', t?.mechanism], ['Evidence / counterevidence', p.support.join(', ') + ' / ' + (p.counter.join(', ') || 'None linked')], ['Assumptions', p.assumptions], ['Evaluation', p.criteria], ['Reconsider when', p.falsification], ['Trade-off', p.cost], ['Reductions', p.displaced.join(', ') || 'None'], ['Alternatives', p.alternatives.join(', ')], ['Authority', p.decision ?? 'Pending human review']] as pair}<div
      class="st-pair"
    >
      <b>{pair[0]}</b><span>{pair[1]}</span>
    </div>{/each}
  {#if open && !validation.ok}<p class="st-bad">{validation.reason}</p>{/if}
  {#if decision}<p>{decision.status} · {decision.reason}</p>{/if}
  <details {open}>
    <summary>{open ? 'Current' : 'Recorded'} eligibility · {gates.length} gates</summary>
    {#each gates as g}<div class="st-line">
        <b>{g.name}<small>{g.owner}</small></b><span
          class:st-warn={g.status === 'warn' || g.status === 'unknown'}
          class:st-bad={g.status === 'block'}
          class:st-good={g.status === 'pass'}
          >{g.status} {g.mandatory ? '· required' : ''}<small>{g.requirement}</small></span
        ><span
          >{g.reason}<small>{g.evidence.join(' · ')} · Until {g.validUntil}</small>
          <details>
            <summary>Gate record</summary><small
              >{g.id} · {g.at} · Applies to {g.applies.join(', ')}</small
            >
          </details></span
        >
      </div>{/each}
  </details>
</div>
