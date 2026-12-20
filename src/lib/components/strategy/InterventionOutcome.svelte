<script lang="ts">
  import { ref, report, type Desk } from '$lib/strategy/domain';
  import {
    dispositions,
    type GrowthInterventionPlan,
    type Evaluation,
  } from '$lib/strategy/intervention';
  import {
    loadReviewedOutcome,
    recordFollowUp,
    type Proposal,
  } from '$lib/strategy/intervention-outcome';
  import { buildOutcomeReview } from '$lib/strategy/intervention-delivery';
  import { buildLearningFeedbackProposal } from '$lib/strategy/intervention-insights';
  import { status, validateMeasurementContract } from '$lib/strategy/intervention-rules';
  let {
    s,
    p,
    feedback,
    adapt,
  }: { s: Desk; p: GrowthInterventionPlan; feedback: () => void; adapt: () => void } = $props();
  let outcome = $derived(buildOutcomeReview(s, p)),
    e = $derived(outcome.e),
    measure = $derived(validateMeasurementContract(s, p)),
    closed = $derived(status(s, p) === 'Archived'),
    candidate = $derived(buildLearningFeedbackProposal(s, p));
  let result = $state<Parameters<typeof loadReviewedOutcome>[2]>('inconclusive'),
    guard = $state<Evaluation['guard']>('Unknown'),
    message = $state('');
  let proposal = $state<Proposal>({
    action: 'Request evidence',
    worked: 'No positive effect established.',
    failed: 'Impact on audience value remains uncertain.',
    confounders: 'Topic and traffic mix may differ.',
    risks: 'The observation window may be too short.',
    notes: 'Recheck the finding on a comparable lesson before reuse.',
    resources: 'Ask Production Plan to confirm unused effort.',
    next: 'Review at the next comparable observation window.',
  });
  function submit() {
    message = report(s, recordFollowUp(s, p, proposal)).reason;
  }
</script>

<div class="st-stack">
  <div class="st-fields">
    {#each [['Execution', outcome.execution], ['Evaluation', outcome.evaluation], ['Guardrails', outcome.guard]] as pair}<div
        class="st-card"
      >
        <small>{pair[0]}</small><strong>{pair[1]}</strong>
      </div>{/each}
  </div>
  <h3>{ref(p)} · {p.mechanism}</h3>
  <p>
    Baseline · {measure.baseline ? measure.metric?.observation : 'No current baseline receipt'} · {p
      .measurement.criterion}
  </p>
  <details>
    <summary>Expected and reported deliverables</summary>
    {#each p.steps.filter((x) => x.owner !== 'Strategy') as step}
      {@const i = outcome.items.findIndex((h) => h.step === step.id)}
      <div class="st-line">
        <b>{step.output}</b><span>{step.spec}</span><span
          >{outcome.events[i]?.evidence ?? 'No receipt'}</span
        >
      </div>
    {/each}
  </details>
  {#if e}
    <div class="st-card">
      <b>{e.result.id} · {e.result.reviewedByUserId} · {e.result.evidencePassportId}</b>
      <p>{e.result.validityFindings.join(' ')} {e.result.limitations.join(' ')}</p>
      <small>{e.context} · {e.consumption}</small>
    </div>
  {:else if outcome.execution === 'Completed' && !closed}
    <div class="st-fields">
      <label
        >Reviewed sample<select aria-label="Reviewed sample" bind:value={result}
          ><option value="inconclusive">Inconclusive</option><option value="supported"
            >Supported</option
          ><option value="not-supported">Contradicted</option></select
        ></label
      >
      <label
        >Guardrail sample<select aria-label="Guardrail sample" bind:value={guard}
          ><option>Unknown</option><option>Compliant</option><option>Violated</option><option
            >Not applicable</option
          ></select
        ></label
      >
      <button onclick={() => (message = report(s, loadReviewedOutcome(s, p, result, guard)).reason)}
        >Load simulated result</button
      >
    </div>
  {:else}<small
      >A sample result needs a completion receipt for each requested external deliverable.</small
    >{/if}
  {#each s.books.followups.filter((z) => z.plan === ref(p)) as row}
    <details>
      <summary>{row.action} · {row.execution} / {row.evaluation} / {row.guard} · {row.at}</summary>
      <p>{row.notes} {row.worked} {row.failed} {row.confounders}</p>
      <p>{row.risks} {row.resources} {row.next}</p>
      {#each row.outstanding as h}<small>{h}</small>{/each}
    </details>
  {/each}
  {#if !closed}
    <h3>Follow-up proposal</h3>
    <p>
      Review the sample notes before recording. Proposals leave other modules and capacity
      unchanged. Closing archives this revision and records any outstanding handoffs.
    </p>
    <div class="st-fields">
      <label
        >Disposition<select aria-label="Disposition" bind:value={proposal.action}
          >{#each dispositions as action}<option>{action}</option>{/each}</select
        ></label
      >
      {#each [['worked', 'What worked'], ['failed', 'Failures or gaps'], ['confounders', 'Confounding changes'], ['risks', 'Residual risks'], ['resources', 'Resource release proposal'], ['next', 'Follow-up review'], ['notes', 'Rationale and suggested revision']] as const as pair}
        <label
          >{pair[1]}<textarea aria-label={pair[1]} rows="3" bind:value={proposal[pair[0]]}
          ></textarea></label
        >
      {/each}
    </div>
    <div class="st-row">
      <button class="st-primary" onclick={submit}
        >{proposal.action === 'Close' ? 'Confirm local closure' : 'Record proposal'}</button
      >
      <button onclick={adapt}>Draft adaptation</button>
      <button disabled={!candidate} onclick={feedback}>Preview Learning candidate</button>
      <small>Requires an evaluated outcome and a recorded proposal.</small>
    </div>
  {:else}<small>Archived · receiving teams retain responsibility for outstanding requests.</small
    >{/if}
  <p role="status">{message}</p>
</div>
