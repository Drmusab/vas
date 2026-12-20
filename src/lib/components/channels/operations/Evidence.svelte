<script lang="ts">
  import { Clock3, Fingerprint } from 'lucide-svelte';
  import { stamp, detected, open, columns, sev } from '$lib/channels/operations/domain';
  import type { Props } from '$lib/channels/operations/selectors';
  let { s, a, x, small }: Props = $props();
</script>

<section class="op-card feed half">
  <h2><Clock3 />Incident Timeline / Evidence Feed</h2>
  {#each a.timeline.slice(small ? -4 : 0) as item}
    <details class="op-event">
      <summary><time>{stamp(item.at).slice(6)}</time> {item.kind} · r{item.revision}</summary>
      <p>{item.body}</p>
      <small
        >{item.incident} · {item.id} · {item.actor} · recorded {stamp(item.at)} · observed {stamp(
          item.observed,
        )}</small
      >
      <p>
        {item.operation ?? 'No delivery operation'} · {item.refs.join(', ') ||
          'Reviewer observation'} · Simulation
      </p>
      {#each s.reviews.filter((r) => item.refs.includes(r.id)) as r}{#each r.checks as check}<p>
            {check.name} · {check.result} · {check.reason}
          </p>{/each}{/each}
      {#each s.grants.filter((g) => item.refs.includes(g.id)) as g}<p>
          {g.reviewer} · {g.effects.join(' / ')} · expired or expires {stamp(g.expires)}
        </p>{/each}
    </details>{/each}
  {#if small}<button onclick={() => open(s, 'Incident Focus')}
      >View all events ({a.timeline.length})</button
    >
  {:else if x.runsObservabilityTraceRef}<a href="/ai-system/runs-observability"
      >Runs &amp; Observability · {x.runsObservabilityTraceRef}</a
    >
  {:else}<small>No linked execution trace. All observations are simulated.</small>{/if}
</section>
<section class="op-card dna half">
  <h2><Fingerprint />Incident DNA</h2>
  <div class="op-pair">Case<b>{x.id} · {sev(x.severity)}</b></div>
  <div class="op-pair">Trigger<b>{x.category}</b></div>
  <div class="op-pair">Channel<b>{x.channel}</b></div>
  <div class="op-pair">Capability<b>{columns[x.cap]}</b></div>
  <div class="op-pair">Detected<b>{stamp(detected(x))}</b></div>
  <div class="op-pair">Related<b>{x.related.length} cases</b></div>
  {#if !small}<p>Signature · {x.dependency} / {x.kind}</p>
    <p>
      Detection · {x.runsObservabilityTraceRef
        ? 'Publishing trace'
        : 'Fixture route and status signals'} · {x.signals.map((z) => z.id).join(', ')}
    </p>
    <p>Operations · {x.operationRefs.join(', ') || 'No associated operation'}</p>
    {#each x.causes as hypothesis}<details>
        <summary>{hypothesis.label} · {hypothesis.status}</summary>
        <p>Supports · {hypothesis.for.join(', ')}</p>
        <p>Contradictions · {hypothesis.against.join(', ') || 'None recorded'}</p>
        <small>Needed · {hypothesis.need}</small>
      </details>{/each}
    <p>{x.related.join(', ') || 'No confirmed links'} · {x.recurrences} recurrences</p>
    <p>
      Cause · {x.causes.find((h) => h.status === 'Confirmed')?.label ?? 'Unconfirmed'}. {x.businessImpact}
    </p>{/if}
</section>
