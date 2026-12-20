<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import {
    destinations,
    ref,
    report,
    responses,
    type Context,
    interventions,
    type Destination,
  } from '$lib/strategy/domain';
  import {
    decisionByRef,
    decisionState,
    draftHypothesis,
    evaluateDecisionFreshness,
  } from '$lib/strategy/decisions';
  import { advance, gate, loadOutcome, prepare, respond } from '$lib/strategy/handoffs';
  let { q }: { q: Context } = $props();
  let s = $derived(q.s),
    target = $state<Destination>('Series Studio'),
    r = $derived(decisionByRef(s, s.activeDecision));
  let packets = $derived(s.packets.filter((v) => v.sourceEntityRef === s.activeDecision)),
    p = $derived(packets.find((z) => z.id === s.activePacket));
  let outcome = $derived(s.outcomes.findLast((z) => z.decision === s.activeDecision)),
    validity = $state<'supported' | 'inconclusive' | 'not-supported'>('inconclusive');
</script>

<div class="st-columns">
  <Panel prefix="st" title="Decision history" icon="file">
    <select
      aria-label="Decision revision"
      value={s.activeDecision}
      onchange={(e) => {
        s.activeDecision = e.currentTarget.value;
        s.activePacket = packets.at(-1)?.id ?? '';
      }}
    >
      {#each interventions(s) as item}<option value={ref(item)}
          >{ref(item)} · {item.objective.title} · {decisionState(s, item)}</option
        >{/each}</select
    >
    {#if r}
      {@const fresh = evaluateDecisionFreshness(q, r)}
      <h3>{r.plan.playbook.plan.Title} · {decisionState(s, r)}</h3>
      <small>{r.reviewer} · {r.createdAt} · Review {r.plan.reviewDate}</small>
      <p>
        {r.doctrine} · {ref(r.objective)} · {ref(r.plan.hypothesis)} · {ref(r.plan.playbook)} · {ref(
          r.scenario,
        )}
      </p>
      {#each Object.entries(r.plan.decision) as [k, v]}<div class="st-pair">
          <b>{k}</b><span>{v}</span>
        </div>{/each}
      <p class:st-warn={!fresh.ok}>{fresh.reason}</p>
      {#if r.status === 'Approved' && !s.retired.includes(ref(r)) && !s.draft.plan}<button
          onclick={() => report(s, draftHypothesis(q, r!))}>Draft revision</button
        >{/if}
      {#if outcome}
        <h3>Reviewed outcome · {outcome.result.validity}</h3>
        <p>{outcome.summary}</p>
        <small
          >{outcome.result.id} · {outcome.result.reviewedByUserId} · {outcome.result.limitations.join(
            ' ',
          )}</small
        >
        {#if outcome.learning}<a href="/analyze/learning"
            >{outcome.learning.entityId} · Learning ↗</a
          >{/if}
        <div class="st-row">
          {#each responses as action}<button
              disabled={s.retired.includes(ref(r))}
              onclick={() => report(s, respond(q, action))}>{action}</button
            >{/each}
        </div>
      {/if}
    {/if}
  </Panel>
  <Panel prefix="st" title="Simulated handoffs" icon="send">
    {#if r}
      {@const permission = gate(q, r, target)}
      <p class:st-warn={!permission.ok}>{permission.reason}</p>
      <div class="st-row">
        <select aria-label="Receiving module" bind:value={target}
          >{#each Object.keys(destinations) as k}<option>{k}</option>{/each}</select
        ><button
          class="st-primary"
          disabled={!permission.ok}
          onclick={() => report(s, prepare(q, target))}>Prepare handoff</button
        >
      </div>
      {#each packets as item}<button
          aria-pressed={p?.id === item.id}
          onclick={() => (s.activePacket = item.id)}
          >{item.id} · {item.target} · {item.stage}</button
        >{/each}
      {#if p}
        <h3>{p.title} · {p.stage}</h3>
        <small>{p.sourceEntityRef} · {p.objective}</small>
        <p>{p.payloadSummary}</p>
        {#each ['deliverables', 'constraints', 'criteria', 'authority'] as const as k}<div
            class="st-pair"
          >
            <b>{k}</b><span>{p[k]}</span>
          </div>{/each}
        <p>Evidence · {p.evidence.map((e) => e.entityId + ' ' + e.revisionId).join(', ')}</p>
        {#if p.experiment}{#each Object.entries(p.experiment) as [k, v]}<div class="st-pair">
              <b>{k}</b><span>{v}</span>
            </div>{/each}{/if}
        {#if p.stage !== 'Accepted' && p.stage !== 'Returned'}
          <div class="st-row">
            <button
              class="st-primary"
              disabled={!gate(q, r, p.target).ok}
              onclick={() => report(s, advance(q))}
              >{{
                Draft: 'Review handoff',
                'Under Review': 'Mark ready',
                Ready: 'Simulate handoff',
                'Simulated Handoff': 'Simulate acceptance',
              }[p.stage]}</button
            >
            <button onclick={() => report(s, advance(q, true))}>Return handoff</button>
          </div>
        {:else if p.experiment && p.stage === 'Accepted' && !s.outcomes.some((z) => z.packet === p?.id)}
          <div class="st-row">
            <select aria-label="Reviewed result" bind:value={validity}
              ><option>inconclusive</option><option>supported</option><option>not-supported</option
              ></select
            ><button
              disabled={!gate(q, r, p.target).ok}
              onclick={() => report(s, loadOutcome(q, validity))}>Load reviewed outcome</button
            >
          </div>{/if}
        <a href={p.destinationHref}>Open {p.target} ↗</a>
      {/if}
    {/if}
  </Panel>
</div>
