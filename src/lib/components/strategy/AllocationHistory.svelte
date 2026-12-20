<script lang="ts">
  import { ref, report, type Context } from '$lib/strategy/domain';
  import {
    compareAllocationRevisions,
    currentPlan,
    duration,
    revision,
  } from '$lib/strategy/capacity';
  import {
    compareThesisRevisions,
    restoreBranch,
    saveBranch,
    resetAllocation,
    snapshot,
  } from '$lib/strategy/allocation-draft';
  import { calculateStrategicRevisionDiff } from '$lib/strategy/doctrine';
  import CommitmentDetails from './CommitmentDetails.svelte';
  import { modal } from '$lib/components/shared/modal';
  let { q, close }: { q: Context; close: () => void } = $props();
  let s = $derived(q.s),
    a = $derived(s.allocation),
    d = $derived(s.draft.allocation),
    title = $state(''),
    base = $derived(currentPlan(s)),
    r = $derived(revision(s, a.comparison) ?? a.revisions[0]);
</script>

<dialog use:modal aria-label="Allocation history" onclose={close}>
  <header>
    <h2>Commitment History / Allocation Log</h2>
    <button onclick={close}>Close history</button>
  </header>
  <div class="st-row">
    <label>Alternative name<input aria-label="Alternative name" bind:value={title} /></label>
    <button
      disabled={!title.trim()}
      onclick={() => {
        report(s, saveBranch(s, title));
        a.comparison = snapshot(s);
        title = '';
      }}>Save draft revision</button
    >
    <button
      onclick={() => {
        report(s, resetAllocation(s));
        close();
      }}>Reset to {base ? 'approved' : 'initial'} plan</button
    >
  </div>
  {#if r}
    {@const diff = compareThesisRevisions(r, d)}
    <label
      >Compare saved revision to {ref(d.plan)}<select
        aria-label="Compare saved revision"
        value={ref(r.plan)}
        onchange={(e) => (a.comparison = e.currentTarget.value)}
        >{#each a.revisions as z}<option value={ref(z.plan)}
            >{ref(z.plan)} · {z.plan.summary}
            {a.approved.some((b) => ref(b) === ref(z.plan)) ? ' · Approved' : ''}</option
          >{/each}</select
      ></label
    >
    <p>
      {r.plan.envelope} → {d.plan.envelope} · Reserve Δ {duration(diff.reserve)} · Changed theses {diff.theses.join(
        ', ',
      ) || 'None'}
    </p>
    {#each compareAllocationRevisions(r.plan, d.plan) as row}<div class="st-line">
        <b>{row.id}</b><span
          >{duration(row.from)} → {duration(row.to)} · Δ {duration(row.delta)}</span
        ><small
          >{row.children
            .map((z) => z.key + ' ' + duration(z.from) + ' → ' + duration(z.to))
            .join(' · ')}</small
        >
      </div>{/each}
    <details>
      <summary>Compare thesis fields</summary>
      {#each r.theses as old}
        {@const changes = calculateStrategicRevisionDiff(
          old,
          d.theses.find((t) => t.id === old.id),
        )}
        {#if changes.length}<b>{ref(old)}</b>{#each changes as change}<div class="st-line">
              <span>{change.field}</span><span>{change.before}</span><span>{change.after}</span>
            </div>{/each}{/if}
      {/each}
    </details>
    <details>
      <summary>Inspect saved thesis revisions</summary>{#each r.theses as t}<div class="st-card">
          <b>{ref(t)} · {t.title}</b>
          <p>{t.mechanism} {t.assumptions} {t.falsification}</p>
          <small>{t.opportunities.join(' · ')} · {t.criteria} · {t.cost}</small>
        </div>{/each}
    </details>
    <button
      onclick={() => {
        report(s, restoreBranch(s, ref(r.plan)));
        close();
      }}>Branch from selected revision</button
    >
  {/if}
  <h3>Proposal and decision history</h3>
  {#each [...a.proposals].reverse() as p}<details>
      <summary>{ref(p)} · {p.status} · {p.plan} · {p.decision ?? 'No decision'}</summary
      ><CommitmentDetails {q} {p} />
    </details>{:else}<p>No proposed commitments yet.</p>{/each}
</dialog>
