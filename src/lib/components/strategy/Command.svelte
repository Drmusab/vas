<script lang="ts">
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import {
    addEvent,
    dimensions,
    doctrine,
    edit,
    loyalty,
    modes,
    objective,
    ref,
    report,
    yes,
    type Assessment,
    type Context,
    interventions,
  } from '$lib/strategy/domain';
  import { feedbackReferences, opportunity, queue, validateTags } from '$lib/strategy/assessment';
  import {
    decisionState,
    draftHypothesis,
    evaluateDecisionFreshness,
  } from '$lib/strategy/decisions';
  import { compareFinancialScenarios, display } from '$lib/strategy/economics';
  let { q, profile }: { q: Context; profile: Assessment[] } = $props();
  let s = $derived(q.s),
    rows = $derived(queue(s, profile)),
    o = $derived(objective(s)),
    a = $derived(profile.find((z) => z.dimension === s.dimension)!),
    opp = $derived(opportunity(s));
  let search = $state('');
  let filters = $state(['', '', '', '', '', '', '']),
    meta = $derived(s.draft.metadata),
    tags = $derived(validateTags(meta));
  const labels = [
    'Objective',
    'Priority',
    'Evidence',
    'State',
    'Horizon',
    'Intervention',
    'Doctrine',
  ];
  function values(row: (typeof rows)[number]) {
    return [
      row.o.title,
      row.o.priority,
      row.assessment.status,
      row.status,
      row.o.horizon,
      row.intervention,
      row.aligned ? 'Aligned' : 'Review',
    ];
  }
  let filtered = $derived(
    rows.filter(
      (row) =>
        values(row).every((v, i) => !filters[i] || filters[i] === v) &&
        [row.o.id, row.o.outcome, row.reason, ...values(row)]
          .join(' ')
          .toLowerCase()
          .includes(search.toLowerCase().trim()),
    ),
  );
  let active = $derived(
    interventions(s).filter(
      (r) => decisionState(s, r) === 'Approved' && evaluateDecisionFreshness(q, r).ok,
    ),
  );
  const notes = [
    'Compare learner needs with feedback. Individual viewing paths remain unknown.',
    'Coverage and comments indicate possible interest. Demand still needs a test.',
    'Check that the title and thumbnail match the first example and the intended promise.',
    'Consider pacing, prerequisite knowledge and timing of the worked example.',
    'Returning viewers · Unknown. A click cannot identify a returning learner.',
    'Review words against the lesson. Ranking effects are unknown.',
    'Base assumptions per episode. Compare the cash and time commitments.',
  ];
  function request() {
    addEvent(s, 'Evidence request drafted', s.dimension, a.next, [
      ref(o),
      ...a.refs.map((e) => e.source.entityId),
    ]);
    report(
      s,
      yes('Research request saved in the local log. Routing requires an approved decision.'),
    );
  }
</script>

{#snippet profileView()}
  <Panel title="Growth Constraint Profile" prefix="st" icon="chart">
    {#each profile as item}
      <button
        class="st-metric"
        aria-pressed={s.dimension === item.dimension}
        onclick={() => {
          s.dimension = item.dimension;
          s.allocation.view = 'Evidence';
          s.mode = modes[1];
        }}
      >
        <span>{item.dimension}</span><span class:st-warn={item.condition === 'Constrained'}
          >{item.condition}</span
        ><small>{item.status}</small></button
      >
    {/each}
    <small>Condition and evidence quality are assessed independently.</small>
  </Panel>
{/snippet}
{#if s.mode === modes[0]}
  <div class="st-stats">
    {#each [['Objectives', rows.length], ['Open decisions', rows.filter((z) => !z.last || z.status === 'Deferred' || z.status === 'Under Review' || z.status === 'Proposed').length], ['Evidence gaps', rows.filter((z) => z.assessment.status !== 'Available').length], ['Constraints', profile.filter((z) => z.condition === 'Constrained').length], ['Open hypotheses', s.draft.plan ? 1 : 0], ['Active playbooks', active.length], ['Reviewed outcomes', s.outcomes.length]] as stat}
      <div><b>{stat[1]}</b>{stat[0]}</div>{/each}
  </div>
  <Panel prefix="st" title="Decision Attention Queue" icon="timeline">
    {#snippet actions()}<div class="st-row">
        <input
          style="width:190px;margin:0"
          type="search"
          placeholder="Find objective or intervention…"
          aria-label="Search decision queue"
          bind:value={search}
        />
        <button
          onclick={() => {
            filters = labels.map(() => '');
            search = '';
          }}>Clear filters</button
        >
      </div>{/snippet}
    <div class="st-filters">
      {#each labels as name, i}<select aria-label={'Filter by ' + name} bind:value={filters[i]}
          ><option value="">{name}</option
          >{#each [...new Set(rows.map((r) => values(r)[i]))] as v}<option>{v}</option
            >{/each}</select
        >{/each}
    </div>
    <small>High priority first, then earliest review. Select a row to inspect its evidence.</small>
    {#each filtered as row}
      <button
        class="st-queue"
        aria-pressed={s.selected === row.o.id}
        onclick={() => {
          s.selected = row.o.id;
          s.dimension = row.o.dimension;
          s.allocation.view = 'Evidence';
          s.mode = modes[1];
        }}
      >
        <span
          ><b>{row.o.title}</b><small>{row.o.priority} · {row.o.horizon} · {row.o.due}</small></span
        >
        <span
          >{row.last?.status === 'Approved' && !evaluateDecisionFreshness(q, row.last).ok
            ? 'Reassess decision'
            : row.reason}<small>{row.assessment.status} · {row.assessment.condition}</small></span
        >
        <span>{row.intervention}</span><span class="st-pill">{row.status}</span></button
      >
    {:else}<p>No objectives match. Clear the filters to see all decisions.</p>{/each}
  </Panel>
  <div class="st-columns">
    {@render profileView()}
    <div class="st-stack">
      <Panel prefix="st" title={o.title} icon="target"
        ><h3>{o.outcome}</h3>
        <p>{o.criterion}</p>
        <p>{a.observation}</p>
        <p class="st-warn">{a.limit}</p>
        <button
          class="st-primary"
          onclick={() => {
            s.allocation.view = 'Evidence';
            s.mode = modes[1];
          }}>Inspect evidence →</button
        >
        <button
          onclick={() => {
            s.books.brief = true;
            s.mode = modes[2];
          }}>Open playbooks</button
        >
      </Panel>
      <Panel prefix="st" title="Economic contribution" icon="chart"
        >{#each compareFinancialScenarios(s.draft.scenarios) as row}<div class="st-row">
            {row.f.label}<b class="st-push"
              >{row.f.currency} {display(row.r.economicContribution)}</b
            >
          </div>{/each}<small>Conditional estimates · includes creator time</small>
        {#each s.outcomes as z}<p>{z.result.id} · {z.result.validity}</p>{/each}
      </Panel>
    </div>
  </div>
{:else}
  <div class="st-columns">
    <div class="st-stack">
      {@render profileView()}
      <Panel prefix="st" title="Opportunity Reference" icon="compass">
        {#if opp}<h3>{opp.id} · {opp.title}</h3>
          <p>{opp.observedPattern}</p>
          <small>{opp.estimatedRelevance} · {opp.knownLimitations.join(' ')}</small>{:else}<p>
            No eligible Analyze opportunity for the selected scope.
          </p>{/if}
        {#if opp}
          <details>
            <summary>Audience context · {feedbackReferences(q).length} pending comments</summary>
            <small>Self-selected feedback. These comments do not establish broader demand.</small>
            {#each feedbackReferences(q) as note}
              <p>{note.redactedExcerpt}</p>
              <small
                >{note.id} · {note.publicationRef} · {note.observedAt.slice(0, 10)} · {note.reviewStatus}</small
              >
            {/each}
            <a href="/channels/audience">Review in Audience ↗</a>
          </details>
        {/if}
        <div class="st-row">
          <a href="/analyze/opportunities">Analyze ↗</a><a href="/channels/competitors"
            >Competitors ↗</a
          ><a href="/pre-production/research/sources-evidence">Research Lab ↗</a>
        </div>
      </Panel>
      {#if s.dimension === dimensions[5]}
        <Panel prefix="st" title="Metadata & Tags Inspector" icon="search">
          {#each ['intent', 'title', 'description', 'tags'] as const as k}<label
              >{k}<input
                aria-label={'Metadata ' + k}
                value={meta[k]}
                oninput={(e) => edit(s, (d) => (d.metadata[k] = e.currentTarget.value))}
              /></label
            >{/each}
          {#each tags.issues as issue}<p class="st-warn">{issue}</p>{/each}
          {#each tags.tags as t}<div class="st-row">
              {t.tag}<small class="st-push">{t.issue}</small>
            </div>{/each}
        </Panel>{/if}
    </div>
    <Panel prefix="st" title={a.dimension} icon="search">
      <div class="st-row">
        <span class="st-pill">{a.condition}</span><span>{a.status}</span><small
          >{a.at.slice(0, 10)} · {s.window} days</small
        >
      </div>
      <p>Objective · {ref(o)} · {o.title} · {o.priority}</p>
      <p>{o.audience} · {doctrine(s).pillars.find((p) => p.id === o.pillar)?.['Audience value']}</p>
      <blockquote>{a.observation}</blockquote>
      <p>{notes[dimensions.indexOf(a.dimension)]}</p>
      <div class="st-pair"><b>Measure</b><span>{a.definition}</span></div>
      <div class="st-pair"><b>Baseline</b><span>{o.baseline}</span></div>
      <div class="st-pair"><b>Limits</b><span class="st-warn">{a.limit}</span></div>
      <div class="st-pair"><b>Alternative</b><span>{a.alternatives}</span></div>
      <div class="st-pair"><b>Next step</b><span>{a.next}</span></div>
      {#each a.refs as e}<details>
          <summary>{e.source.entityId} · {e.relation} · {e.status}</summary>
          <p>{e.observation}</p>
          <p>{e.owner} · {e.source.revisionId} · {e.kind} · {e.observed} · {e.window} days</p>
          <p>{e.population} · {e.platform} · {e.unit} · {e.policy}</p>
          <p>{e.channelRef} · {e.metric} · {e.workspaceId}</p>
          <p>Derive {e.derive} · Share {s.sharePermission} · Retain until {e.retainUntil}</p>
          <small>{e.limit}</small>
        </details>
      {:else}<small>Load the reviewed 28-day sample on AI Systems Lab, or request evidence.</small
        >{/each}
      {#if a.dimension === loyalty}<a href="/analyze/audience">Analyze / Audience ↗</a>{/if}
      <div class="st-row">
        <button
          class="st-primary"
          onclick={() => (s.draft.plan ? (s.mode = modes[2]) : report(s, draftHypothesis(q)))}
          >{s.draft.plan ? 'Resume proposal' : 'Draft hypothesis'}</button
        >
        <button onclick={request}>Request evidence</button>
      </div>
    </Panel>
  </div>
{/if}
