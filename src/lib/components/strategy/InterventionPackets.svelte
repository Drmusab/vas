<script lang="ts">
  import { ref, report, type Desk } from '$lib/strategy/domain';
  import type { GrowthInterventionPlan, Operation } from '$lib/strategy/intervention';
  import {
    buildInterventionHandoff,
    submitInterventionHandoff,
    allowedResponses,
    receive,
    projectHandoffStatus,
    validateInterventionHandoff,
  } from '$lib/strategy/intervention-delivery';
  import { lookup } from '$lib/strategy/intervention-rules';
  let {
    s,
    p,
    operation,
    step,
  }: { s: Desk; p: GrowthInterventionPlan; operation: Operation; step: string } = $props();
  let packet = $derived(buildInterventionHandoff(s, p, operation, step)),
    validation = $derived(packet && validateInterventionHandoff(s, packet)),
    packets = $derived(
      s.books.packets
        .filter((h) => lookup(s, h.sourceEntityRef)?.id === p.id)
        .slice()
        .reverse(),
    );
</script>

<div class="st-stack">
  <div class="st-row">
    {#each ['Evidence', 'Protocol design', 'Capability', 'Deployment', 'Learning'] as const as op}<button
        aria-pressed={op === operation}
        onclick={() => (operation = op)}>{op}</button
      >{/each}
  </div>
  {#if operation === 'Deployment'}<label
      >Requested deliverable<select aria-label="Deployment step" bind:value={step}
        >{#each p.steps.filter((z) => z.owner !== 'Strategy') as z}<option value={z.id}
            >{z.id} · {z.owner} · {z.output}</option
          >{/each}</select
      ></label
    >{/if}
  {#if packet && validation}
    <div class="st-card">
      <b>Draft · {packet.destination} · {packet.output}</b>
      <p class="gp-payload">{packet.payloadSummary}</p>
      <small
        >{ref(p)} · {packet.decision} · {packet.commitment} · {packet.context.join(' · ')}</small
      >
      <p>{packet.limit} · Requires {packet.prerequisites.join(', ') || 'scope review'}</p>
      <p>Expected evidence · {packet.expected}</p>
      <details>
        <summary>Authorization and gate receipts</summary>{packet.authority || 'Approval missing'}
        {#each packet.receipts as r}<small>{r.id} · {r.outcome} · {r.reason}</small>{/each}
      </details>
    </div>
    <div class="st-row">
      <span class:st-bad={!validation.ok}>{validation.reason}</span><button
        class="st-primary st-push"
        disabled={!validation.ok}
        onclick={() => packet && report(s, submitInterventionHandoff(s, packet))}
        >Submit simulated request</button
      >
    </div>
  {/if}
  <h3>Receiving-module receipts · {packets.length}</h3>
  {#each packets as h}
    {@const projection = projectHandoffStatus(s, h)}
    <div class="st-card">
      <div class="st-row">
        <b>{h.sourceEntityRef} · {h.destination} · {h.output}</b><span class="st-pill"
          >{projection.state}</span
        >
      </div>
      <p>{h.payloadSummary}</p>
      <details>
        <summary>Receipt trail · {projection.events.length}</summary
        >{#each projection.events as e}<p>
            {e.id} · {e.at} · {e.issuer} · {e.action} · {e.evidence}
          </p>{/each}
      </details>
      <div class="st-row">
        {#each allowedResponses(s, h) as action}<button
            aria-label={h.step + ' ' + action}
            onclick={() => report(s, receive(s, h, action))}
            >{action === 'Cancellation requested'
              ? 'Request cancellation'
              : 'Simulate · ' + action}</button
          >{/each}
      </div>
    </div>
  {:else}<small>No owner responses yet. Closing an unsubmitted preview discards it.</small>{/each}
</div>
