<script lang="ts">
  import { ListChecks, GitMerge, Microscope, ArrowRight } from 'lucide-svelte';
  import {
    correlateOperationalSignals,
    mergeIncidentCases,
    splitIncidentCase,
    reviewCause,
    severityReview,
    changePhase,
  } from '$lib/channels/operations/actions';
  import {
    open,
    sev,
    severities,
    stamp,
    message,
    detected,
    events,
    type Severity,
  } from '$lib/channels/operations/domain';
  import { channelName } from '$lib/channels/operations/impact';
  import type { Props } from '$lib/channels/operations/selectors';
  let { q, x, s, m, small }: Props = $props();
  let rationale = $state(''),
    level = $state<Severity>('medium'),
    peer = $state(''),
    proof = $state(''),
    review = $state(false);
  let options = $derived(
    m.all
      .filter((y) => y.id !== x.id)
      .sort(
        (a, b) => Number(b.dependency === x.dependency) - Number(a.dependency === x.dependency),
      ),
  );
  let other = $derived(options.find((y) => y.id === peer) ?? options[0]);
</script>

<section class="op-card queue">
  <div class="op-row">
    <h2><ListChecks />Incident Command Queue</h2>
    <select class="right" aria-label="Order incidents" bind:value={s.filters.sort}
      ><option>Impact</option><option>Newest</option><option>Activity</option></select
    >
  </div>
  <div class="op-scroll">
    <table>
      <thead
        ><tr
          ><th>Incident / issue</th><th>Sev.</th><th>State</th><th>Channel</th>{#if !small}<th
              >Release</th
            ><th>Owner</th><th>Last activity</th>{/if}</tr
        ></thead
      >
      <tbody
        >{#each m.list as y (y.id)}
          <tr class:chosen={x.id === y.id}
            ><td
              ><button
                class="op-link"
                aria-label={'Inspect ' + y.id}
                onclick={() => open(s, 'Incident Focus', y)}>{y.title}</button
              ><small>{y.id} · {y.cap}</small></td
            >
            <td><span class="op-chip" data-state={y.severity}>{sev(y.severity)}</span></td><td
              >{y.mergedInto ? 'Grouped' : y.phase}</td
            ><td>{channelName(q, y.channel)}</td>
            {#if !small}<td>{y.affectedReleaseRefs.join(', ') || '—'}</td><td
                >{y.responsibleOwner}</td
              ><td>{stamp(m.activity(y))}</td>{/if}
          </tr>{/each}</tbody
      >
    </table>
  </div>
  {#if !small}
    <div class="op-row">
      <h3>{x.id} · {x.category} · r{x.revision}</h3>
      <span class="op-chip">{x.phase}</span><span
        >{stamp(detected(x))} · {x.signals.length} signals</span
      >
      <button class="right" onclick={() => open(s, 'Blast Radius')}>Inspect impact</button><button
        class="primary"
        onclick={() => open(s, 'Recovery')}>Open {x.book}<ArrowRight /></button
      >
    </div>
    <p>{x.businessImpact}</p>
    {#if x.mergedInto}<button
        onclick={() =>
          open(
            s,
            'Incident Focus',
            m.all.find((z) => z.id === x.mergedInto),
          )}>Open primary {x.mergedInto}</button
      >
    {:else if x.phase !== 'Closed'}<div class="op-row">
        {#if x.phase === 'Detected'}<button onclick={() => message(s, changePhase(q, x, 'Triaged'))}
            >Acknowledge and triage</button
          >
        {:else if x.phase === 'Triaged' || x.phase === 'Reopened'}<button
            onclick={() => message(s, changePhase(q, x, 'Investigating'))}
            >Begin investigation</button
          >{/if}
        <select aria-label="Reviewed severity" bind:value={level}
          >{#each severities as v}<option value={v}>{sev(v)}</option>{/each}</select
        ><input
          aria-label="Business impact rationale"
          placeholder="Business impact rationale"
          bind:value={rationale}
        /><button
          onclick={() => {
            if (message(s, severityReview(q, x, level, rationale)).ok) rationale = '';
          }}>Record severity review</button
        >
      </div>
      <small
        >SEV-1 major launch risk · SEV-2 multi-operation disruption · SEV-3 localized impairment ·
        SEV-4 minor maintenance.</small
      >{/if}
  {/if}
</section>
{#if !small}
  <section class="op-card half">
    <h2><Microscope />Cause hypotheses</h2>
    {#each x.signals as signal}<p>
        {signal.id} · {stamp(signal.observed)} · {signal.description}
      </p>{/each}
    <select aria-label="Hypothesis evidence" bind:value={proof}
      ><option value="">Select evidence for review</option>{#each x.signals as item}<option
          value={item.id}>{item.id}</option
        >{/each}{#each events(q, x) as ev}<option value={ev.id}>{ev.id} · {ev.kind}</option
        >{/each}</select
    >
    {#each x.causes as h, i}<div class="op-box">
        <div class="op-row"><b>{h.label}</b><span class="op-chip">{h.status}</span></div>
        <p>
          Support · {h.for.join(', ')}. Contrary · {h.against.join(', ') || 'None recorded'}. Needed
          · {h.need}.
        </p>
        {#if h.at}<small>{h.reviewer} · {stamp(h.at)}</small>{/if}
        <div class="op-row">
          {#if h.status === 'Proposed' || h.status === 'Unresolved'}<button
              onclick={() => message(s, reviewCause(q, x, i, 'Investigating', proof))}
              >Investigate</button
            >
          {:else if h.status === 'Investigating' || h.status === 'Supported'}<button
              onclick={() =>
                message(
                  s,
                  reviewCause(q, x, i, h.status === 'Supported' ? 'Confirmed' : 'Supported', proof),
                )}>{h.status === 'Supported' ? 'Confirm with proof' : 'Mark supported'}</button
            >
            <button onclick={() => message(s, reviewCause(q, x, i, 'Rejected', proof))}
              >Reject</button
            ><button onclick={() => message(s, reviewCause(q, x, i, 'Unresolved', proof))}
              >Unresolved</button
            >{/if}
        </div>
      </div>{/each}
  </section>
  <section class="op-card half">
    <h2><GitMerge />Correlation review</h2>
    {#if other}
      {@const result = correlateOperationalSignals(q, x, other)}
      <select
        aria-label="Peer incident"
        value={other.id}
        onchange={(e) => {
          peer = e.currentTarget.value;
          review = false;
        }}
        >{#each options as y}<option value={y.id}>{y.id} · {y.title}</option>{/each}</select
      >
      <p>{result.reason}</p>
      <p>{x.dependency} ↔ {other.dependency}</p>
      {#each other.signals as signal}<p>
          {signal.id} · {stamp(signal.observed)} · {signal.description}
        </p>{/each}
      <p>
        {other.mergedInto === x.id
          ? 'Splitting returns the signals to their original case.'
          : 'Grouping assigns the displayed signals to the primary timeline while preserving the source incident. Linking keeps both active.'}
      </p>
      <label
        ><input type="checkbox" bind:checked={review} /> I reviewed the signal ownership and impact</label
      >
      <div class="op-row">
        {#if other.mergedInto === x.id}<button
            disabled={!review}
            onclick={() => {
              message(s, splitIncidentCase(q, x, other));
              review = false;
            }}>Split cases</button
          >
        {:else}<button
            disabled={!review}
            onclick={() => {
              message(s, mergeIncidentCases(q, x, other, true));
              review = false;
            }}>Link independent cases</button
          ><button
            disabled={!review}
            onclick={() => {
              message(s, mergeIncidentCases(q, x, other));
              review = false;
            }}>Merge duplicate</button
          >{/if}
      </div>
    {:else}<p>No other incidents in this workspace.</p>{/if}
  </section>{/if}
