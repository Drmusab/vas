<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { report, modes, ref, type Context } from '$lib/strategy/domain';
  import {
    statusFor,
    decideCommercial,
    evaluateMonetizationReadiness,
  } from '$lib/strategy/commercial-review';
  import { investment } from '$lib/strategy/commercial-selectors';
  import { usd } from '$lib/shared/economics/money';
  let { q }: { q: Context } = $props();
  let s = $derived(q.s),
    e = $derived(s.economy),
    pending = $derived(e.proposals.filter((p) => statusFor(s, p) === 'Submitted')),
    p = $derived(pending.find((z) => ref(z) === e.review) ?? pending[0]),
    reason = $state('');
</script>

{#if p}
  {@const g = evaluateMonetizationReadiness(s, p)}
  <Panel prefix="st" title="Economic review · Growth Command Center" icon="shield">
    <select
      aria-label="Submitted proposal"
      value={ref(p)}
      onchange={(ev) => {
        e.review = ev.currentTarget.value;
        reason = '';
      }}
      >{#each pending as z}<option value={ref(z)}>{ref(z)} · {z.title}</option>{/each}</select
    >
    <h3>{p.intent} · {p.offer}</h3>
    <p>{p.rationale} · {p.model} · {p.scenario} · {p.policy}</p>
    <p>
      Modeled pilot · {usd(investment(p).total)} over {p.months} months · {investment(p).hours} h · Loss
      limit {usd(p.loss)}
    </p>
    <p>{p.criteria} {p.trust} {p.stop}</p>
    <p>
      Authority covers {p.intent === 'Investigation'
        ? 'evidence requests only'
        : 'planning requests only'}. No launch or spending authority.
    </p>
    <div class="st-row">
      {#each g.checks as z}<span class="st-pill" class:st-warn={z.state !== 'Pass'}
          >{z.title} · {z.state}</span
        >{/each}
    </div>
    <label
      >Human decision rationale<input
        aria-label="Economic review reason"
        bind:value={reason}
      /></label
    >
    <div class="st-row">
      {#each ['Approved', 'Deferred', 'Rejected'] as const as status, i}<button
          disabled={!reason.trim() || (status === 'Approved' && !g.ok)}
          onclick={() => report(s, decideCommercial(q, p, status, reason))}
          >{['Approve scope', 'Defer proposal', 'Reject proposal'][i]}</button
        >{/each}
      <button
        onclick={() => {
          s.mode = modes[3];
          e.episode = false;
          e.focus = ref(p);
        }}>Inspect proposal</button
      >
    </div>
  </Panel>
{/if}
