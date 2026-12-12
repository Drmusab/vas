<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import Passport from './Passport.svelte';
  import EditorialReview from './EditorialReview.svelte';
  import CutSandbox from './CutSandbox.svelte';
  import Handoff from './Handoff.svelte';
  import Compare from './Compare.svelte';
  import CandidateImport from './CandidateImport.svelte';
  import { panels, type Workspace, type Panel } from '$lib/key-moments/workspace.svelte';
  import { skills } from '$lib/key-moments/fixtures';
  import { councilDecision, filterMoments, inspect, portfolio } from '$lib/key-moments/domain';
  import {
    councilRoles,
    display,
    relationTypes,
    clock,
    span,
    statuses,
  } from '$lib/key-moments/models';
  let { w, panel }: { w: Workspace; panel: Panel } = $props();
  let dialog: HTMLDialogElement;
  onMount(() => {
    dialog.showModal();
    return () => dialog.close();
  });
  let p = $derived(w.project),
    m = $derived(w.moment);
  let all = $state(false),
    specialist = $state('All'),
    edge = $state('All'),
    notes = $state<Record<string, string>>({});
  let stats = $derived(portfolio(p, w.checked));
</script>

<dialog
  bind:this={dialog}
  class="km-dialog"
  aria-labelledby="km-dialog-title"
  oncancel={() => w.open(null)}
>
  <header class="km-dialog-head">
    <div>
      <small>{p.genre} · {m.id}</small>
      <h2 id="km-dialog-title">{panels[panel]}</h2>
    </div>
    <button class="button" aria-label="Close inspector" onclick={() => w.open(null)}
      ><Icon name="x" /></button
    >
  </header>
  <div class="km-dialog-body">
    {#if panel === 'passport'}<Passport {w} />
    {:else if panel === 'review' || panel === 'trust'}<EditorialReview
        {w}
        trust={panel === 'trust'}
      />
    {:else if panel === 'cuts'}<CutSandbox {w} />
    {:else if panel === 'handoff'}<Handoff {w} />
    {:else if panel === 'compare'}<Compare {w} />
    {:else if panel === 'import'}<CandidateImport {w} />
    {:else if panel === 'council'}
      <div class="km-controls">
        <label
          >Specialist<select aria-label="Council specialist" bind:value={specialist}
            ><option>All</option>{#each councilRoles as role}<option>{role}</option>{/each}</select
          ></label
        ><label class="km-inline"
          ><input type="checkbox" bind:checked={all} /> All project moments</label
        >
      </div>
      {#each p.recommendations.filter((r) => (all || r.momentId === m.id) && (specialist === 'All' || r.role === specialist)) as r}<details
        >
          <summary>{r.title} · {r.status}</summary><small
            >{r.origin} · {r.role} · {r.priority} priority · {r.momentId}</small
          >
          <p>{r.rationale}</p>
          <h4>Referenced passages</h4>
          {#each r.refs as id}<p>{id} · {p.records[id]?.summary ?? 'Unavailable'}</p>{/each}
          <h4>Proposed change</h4>
          <p>{r.action} {r.impact}</p>
          {#if r.status === 'pending'}<label
              >Review note<input
                aria-label={'Review note ' + r.id}
                bind:value={notes[r.id]}
              /></label
            >
            <div class="km-actions">
              {#each ['accepted', 'rejected', 'dismissed'] as const as action}<button
                  class="button"
                  disabled={!notes[r.id]?.trim()}
                  onclick={() =>
                    w.edit(
                      (p) =>
                        councilDecision(
                          p,
                          p.recommendations.find((x) => x.id === r.id)!,
                          action,
                          notes[r.id],
                        ),
                      'Council recommendation reviewed locally.',
                    )}
                  >{action === 'accepted'
                    ? 'Accept into draft'
                    : action === 'rejected'
                      ? 'Reject'
                      : 'Dismiss'}</button
                >{/each}
            </div>{:else}<p>Review note · {r.reviewNote}</p>
            {#each p.proposals.filter((v) => v.recommendationId === r.id) as draft}<p>
                {draft.id} · {draft.status} · {draft.text}
              </p>{/each}{/if}
        </details>{:else}<p>No recommendations for this selection.</p>{/each}
    {:else if panel === 'skills'}<p>
        10 mapped descriptors from the 306-skill inventory. All previews are illustrative.
        Connections are unavailable.
      </p>
      {#each skills as s}<details>
          <summary>{s.name}</summary><small>{s.id} · {s.status}</small>
          <p>{s.capability}</p>
          <p>{s.role} · example output · {s.output}</p>
        </details>{/each}
    {:else if panel === 'graph'}<label
        >Relationship type<select bind:value={edge}
          ><option>All</option>{#each relationTypes as r}<option>{r}</option>{/each}</select
        ></label
      >
      {#each p.relationships.filter((r) => (r.from === m.id || r.to === m.id) && (edge === 'All' || r.type === edge)) as r}{@const other =
          p.moments.find((x) => x.id === (r.from === m.id ? r.to : r.from))!}
        <div class="km-inset">
          <div class="km-edge"><b>{r.from}</b><span>→ {r.type} →</span><b>{r.to}</b></div>
          <p>{r.reason}</p>
          <small>{r.refs.join(' · ')}</small><button
            class="km-link"
            onclick={() => {
              w.select(other.id);
              w.open('passport');
            }}>Open {other.title} ↗</button
          >
        </div>{:else}<p>No recorded relationships match this selection.</p>{/each}
    {:else if panel === 'portfolio'}<h3>
        {w.checked.length ? 'Checked moments' : 'Full project collection'} · {stats.count} moments · {clock(
          stats.duration,
        )}
      </h3>
      <div class="km-pair">
        <div>
          <h4>Role distribution</h4>
          {#each stats.distribution as d}<p>{d.role} · {d.count}</p>{/each}
        </div>
        <div>
          <h4>Review status</h4>
          {#each statuses as s}<p>{display(s)} · {stats.counts[s]}</p>{/each}
          <p>{stats.flags} open findings</p>
        </div>
      </div>
      <h3>Editorial observations</h3>
      {#each stats.observations as obs}<p>{obs}</p>{/each}
    {:else if panel === 'queue'}<p>Open reviews, ordered by priority and original source time.</p>
      {#each filterMoments( p, { q: '', role: 'All', status: 'All', priority: true, warnings: false } ).filter((row) => row.status !== 'rejected' && (row.status !== 'approved' || inspect(p, row).length)) as row}<button
          class="km-queue-row"
          onclick={() => {
            w.select(row.id);
            w.open('review');
          }}
          ><span><b>{row.title}</b><small>{row.id} · {span(row.range)}</small></span><span
            >{display(row.status)} ↗</span
          ></button
        >{:else}<p>The review queue is empty.</p>{/each}
    {/if}
  </div>
  <footer class="km-dialog-foot">
    <span role="status">{w.error || w.notice || 'Local editorial session'}</span><button
      class="button"
      onclick={() => w.open(null)}>Done</button
    >
  </footer>
</dialog>
