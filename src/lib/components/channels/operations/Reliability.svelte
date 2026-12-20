<script lang="ts">
  import { Radar, Database, Activity } from 'lucide-svelte';
  import { open, message, stamp } from '$lib/channels/operations/domain';
  import { edit, backfill } from '$lib/channels/operations/actions';
  import { calculateDataRecoveryCoverage } from '$lib/channels/operations/safety';
  import type { Props } from '$lib/channels/operations/selectors';
  let { s, q, x, a, m, small }: Props = $props();
  let data = $derived(calculateDataRecoveryCoverage(x.gaps));
  let cells = $derived(m.matrix.filter((c) => c.id === x.channel));
  let risks = $derived([
    [
      'Permission drift',
      x.fault === 'Restricted',
      'Missing effective grant can stop delivery. Check current scope.',
      'Capability Health',
      x.channel,
    ],
    [
      'Verification gap',
      a.outcome.unknown,
      'A receipt is missing. Confirm the remote object.',
      'Reconciliation',
      x.op?.attempt,
    ],
    [
      'Historical gaps',
      data.missing.length > 0,
      'Reports may be incomplete. Check interval coverage.',
      'Reliability',
      data.missing.map((g) => g.id).join(', '),
    ],
    [
      'Unknown dependencies',
      x.unknownDependency,
      'Impact is uncertain. Obtain a current dependency map.',
      'Blast Radius',
      x.dependency,
    ],
    [
      'Unobserved capability',
      cells.some((c) => c.state === 'Unknown'),
      'Coverage is uncertain. Inspect missing route evidence.',
      'Capability Health',
      cells
        .filter((c) => c.state === 'Unknown')
        .map((h) => h.cap)
        .join(', '),
    ],
    [
      'Stale health',
      cells.some((c) => c.state === 'Stale'),
      'A permission may have changed. Refresh the route evidence.',
      'Capability Health',
      cells
        .filter((c) => c.state === 'Stale')
        .map((h) => h.cap)
        .join(', '),
    ],
    [
      'Deadline compression',
      m.works.some((w) => w.channel === x.channel && w.slack !== null && w.slack <= 480),
      'Slack ≤ 8 h. Review release estimates with Calendar.',
      'Creative Continuity',
      x.affectedReleaseRefs.join(', '),
    ],
    [
      'Duplicate risk',
      !!x.op && a.outcome.outcome !== 'Confirmed failure',
      'Another submission may duplicate a delivery. Inspect attempt receipts.',
      'Reconciliation',
      x.op?.operationRef,
    ],
    [
      'Unverified procedure',
      !x.review && x.phase !== 'Closed',
      'Restoration is unverified. Collect an independent review.',
      'Recovery',
      x.book,
    ],
  ] as const);
  let visible = $derived(risks.filter((r) => r[1]));
</script>

{#if !small}
  <section class="op-card">
    <h2><Activity />Reliability intelligence · {s.filters.days} days</h2>
    <p>
      Filtered primary cases by detection date. Operational coverage and deadlines use current
      channel snapshots. Missing observations limit all estimates.
    </p>
    <div class="op-metrics">
      {#each m.insights as metric}<div>
          {metric[0]}<b>{metric[1]}</b><small>{metric[2]}</small>
        </div>{/each}
    </div>
  </section>
  <section class="op-card half">
    <h2><Database />Data Recovery Map</h2>
    {#if x.gaps.length}
      <p>
        {data.covered} / {data.expected} known slots · {data.minutes} min affected · {data.blocked
          .length} unresolved checks
      </p>
      <label
        >Follow-up owner<input
          aria-label="Follow-up owner"
          value={x.draft.owner}
          oninput={(e) => edit(q, x, { owner: e.currentTarget.value })}
        /></label
      >
      {#each x.gaps as gap}
        <div class="op-box">
          <div class="op-row">
            <b>{gap.id} · {gap.state}</b>{stamp(gap.start)} – {stamp(gap.end)}<span class="op-chip"
              >{gap.mandatory ? 'Required' : 'Reviewable'}</span
            >
          </div>
          <p>
            {gap.owner} · {gap.version} · {gap.covered ?? '?'} / {gap.slots ?? '?'} unique samples · {gap.duplicates}
            duplicates excluded
          </p>
          <small
            >{gap.stableIds ? 'Stable IDs' : 'Unknown IDs'} · {gap.compatible
              ? 'Compatible schema'
              : 'Unknown schema'} · {gap.retain ? 'Retained' : 'Outside retention'}</small
          >
          {#if gap.state !== 'Complete'}
            <p>
              Residual impact · Audience reporting may be incomplete. Owner · {gap.followUp ||
                'Unassigned'}
            </p>
            <div class="op-row">
              {#if gap.retain && gap.stableIds && gap.compatible}<button
                  onclick={() => message(s, backfill(q, x, gap.id))}>Check coverage {gap.id}</button
                >{/if}
              {#if !gap.mandatory}<button onclick={() => message(s, backfill(q, x, gap.id, true))}
                  >Assign residual {gap.id}</button
                >{/if}
            </div>{/if}
        </div>{/each}
    {:else}<p>No historical intervals supplied for this case. Completeness is unknown.</p>
      {#each m.list.filter((y) => y.gaps.length) as y}<button
          onclick={() => open(s, 'Reliability', y)}>Inspect {y.id}</button
        >{/each}{/if}
    <p>
      Coverage checks require a scoped recovery grant and a successful probe. Missing messages are
      never reconstructed.
    </p>
    <button onclick={() => open(s, 'Recovery')}>Review recovery</button>
  </section>{/if}
<section class="op-card blind half">
  <h2><Radar />Operational Blind Spot Map</h2>
  {#if small}<div class="op-radar">
      <div aria-hidden="true"></div>
      <b>{visible.length} flagged</b>
    </div>{/if}
  {#each small ? visible.slice(0, 3) : risks as r}
    <button class="op-action" onclick={() => open(s, r[3])}
      ><b
        data-state={!r[1]
          ? 'Unknown'
          : r[0] === 'Duplicate risk' || r[0] === 'Verification gap'
            ? 'critical'
            : 'Pending'}>{r[0]}</b
      >{#if !small}<small
          >{r[1]
            ? r[0] === 'Duplicate risk' || r[0] === 'Verification gap'
              ? 'High'
              : 'Review'
            : 'No signal'} · {x.id} · {r[4] || 'No direct reference'} · {r[2]}</small
        >{/if}</button
    >
  {/each}
  {#if small}<button class="op-link" onclick={() => open(s, 'Reliability')}
      >Inspect reliability →</button
    >
  {:else}<small
      >High means a possible duplicate or unverified side effect. Review means missing or
      constrained operational evidence. No signal gives no assurance of coverage.</small
    >{/if}
</section>
