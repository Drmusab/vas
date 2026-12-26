<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { isTechAiScopeSeries } from '$lib/series/domain';
  import type { SeriesStore } from '$lib/series/series.state.svelte';
  import type { ContinuityIssue } from '$lib/series/models';
  let { store, onclose }: { store: SeriesStore; onclose?: () => void } = $props();
  const contextualSkillRoles = [
    {
      id: 'story-series-builder-skill',
      contribution: "Compare the season promise with each episode's distinct contribution.",
      techOnly: false,
    },
    {
      id: 'series-universe-skill',
      contribution: 'Identify shared vocabulary and context a newcomer may lack.',
      techOnly: false,
    },
    {
      id: 'canon-keeper-skill',
      contribution: 'Trace a wording change to its prior version, rule and affected episodes.',
      techOnly: false,
    },
    {
      id: 'long-form-episode-architect-skill',
      contribution: 'Suggest a text outline only where its declared technology or AI scope fits.',
      techOnly: true,
    },
    {
      id: 'research-to-script-skill',
      contribution:
        'Prepare a traceable brief and list evidence gaps, with no claim of verification.',
      techOnly: false,
    },
    {
      id: 'series-arc-orchestrator-skill',
      contribution: 'Identify open setups and candidate returns across episodes.',
      techOnly: false,
    },
  ] as const;
  let techScopeFits = $derived(isTechAiScopeSeries(store.series));
  let section = $state('Agents');
  let selectedAgentId = $state('');
  let approvalFilter = $state('all');
  let activityFilter = $state('all');
  let agents = $derived(store.data.agents);
  let agent = $derived(agents.find((item) => item.id === selectedAgentId) ?? agents[0]);
  let selectedEpisode = $derived(
    store.data.episodes.find(
      (episode) => episode.id === store.selectedEpisodeId && episode.seriesId === store.series.id,
    ),
  );
  let selectedCanon = $derived(
    store.data.canon.find(
      (entry) => entry.id === store.selectedCanonId && entry.seriesId === store.series.id,
    ),
  );
  let recommendations = $derived(
    store.data.agentProposals.filter((proposal) => proposal.seriesId === store.series.id),
  );
  let proposals = $derived(
    store.data.proposals.filter((proposal) => proposal.seriesId === store.series.id),
  );
  let handoffs = $derived(
    store.data.handoffs.filter((handoff) => handoff.seriesId === store.series.id),
  );
  let events = $derived(store.data.events.filter((event) => event.seriesId === store.series.id));
  let runs = $derived(store.data.agentRuns.filter((run) => run.seriesId === store.series.id));
  let pendingCount = $derived(
    proposals.filter((proposal) => proposal.status === 'pending').length +
      handoffs.filter((handoff) => handoff.status === 'pending').length,
  );
  let lastRun = $derived([...runs].reverse().find((run) => run.agentId === agent?.id));
  let assignments = $derived(
    store.data.skillAssignments.filter((assignment) => assignment.agentId === agent?.id),
  );
  function label(value: string) {
    return value
      .split('-')
      .map((word) => word[0]?.toUpperCase() + word.slice(1))
      .join(' ');
  }
  function evaluate() {
    if (!agent) return;
    store.evaluateCouncil(agent.id);
    section = 'Recommendations';
  }
  function inspectIssue(issue: ContinuityIssue) {
    if (issue.canonEntryIds[0]) {
      store.selectCanon(issue.canonEntryIds[0]);
      store.navigate('bible');
    } else if (issue.episodeIds[0]) {
      store.selectEpisode(issue.episodeIds[0]);
      store.navigate('episodes');
    } else store.navigate('arc-timeline');
    store.notify(`${issue.title}: ${issue.suggestedAction}`);
  }
</script>

<aside class="panel series-council" aria-label="AI Series Council">
  <header class="council-heading">
    <span class="council-symbol"><Icon name="bot" size={22} /></span>
    <div>
      <h2>AI Series Council</h2>
      <p>Editorial roles · deterministic local review</p>
    </div>
    {#if onclose}<button class="icon-button" aria-label="Close Series Council" onclick={onclose}
        ><Icon name="x" size={16} /></button
      >{/if}
  </header>
  <div class="council-sections" aria-label="Series Council sections">
    {#each ['Agents', 'Recommendations', 'Review Queue', 'Activity', 'Approvals'] as tab (tab)}<button
        class:active={section === tab}
        aria-pressed={section === tab}
        onclick={() => (section = tab)}
        >{tab}{#if tab === 'Approvals' && pendingCount}<span>{pendingCount}</span>{/if}</button
      >{/each}
  </div>
  <div class="council-body">
    <section class="context-summary">
      <span class="eyebrow">CURRENT EDITORIAL CONTEXT</span><strong>{store.series.title}</strong>
      <p>{store.season.title}</p>
      {#if selectedEpisode}<small>Episode: {selectedEpisode.title}</small
        >{/if}{#if selectedCanon}<small>Canon: {selectedCanon.title}</small>{/if}
    </section>
    <p class="mock-disclosure">
      <Icon name="warning" size={14} />Local rules and fixtures only. Agents are disconnected, and
      skill scripts are not executed.
    </p>
    {#if section === 'Agents'}
      <div class="agent-roster">
        {#each agents as item (item.id)}<button
            class:selected={agent?.id === item.id}
            aria-pressed={agent?.id === item.id}
            onclick={() => (selectedAgentId = item.id)}
            ><span class="agent-icon"
              ><Icon
                name={item.name.includes('Guardian')
                  ? 'shield'
                  : item.name.includes('Research')
                    ? 'flask'
                    : item.name.includes('Architect')
                      ? 'network'
                      : 'compass'}
                size={17}
              /></span
            ><span
              ><strong>{item.name}</strong><small
                >{item.configured ? 'Configured' : 'Not configured'} · disconnected</small
              ></span
            ><Icon name="right" size={12} /></button
          >{/each}
      </div>
      {#if agent}<article class="council-card agent-detail">
          <span class="eyebrow">COORDINATION ROLE</span>
          <h3>{agent.name}</h3>
          <p>{agent.role}</p>
          <h4>Assigned capability</h4>
          <p>{agent.capability}</p>
          <small class="identifier">Agent {agent.id}</small>
          <div class="state-labels">
            <span class="tag"
              >{agent.configured ? 'Configured locally' : 'Configuration required'}</span
            ><span class="tag">Connection unavailable</span>
          </div>
          <h4>Registry capability references</h4>
          {#each assignments as assignment (assignment.id)}{@const skill = assignment.skillId
              ? store.skillCatalog.resolve(assignment.skillId)
              : undefined}{@const scopeMismatch =
              assignment.skillId === 'long-form-episode-architect-skill' && !techScopeFits}
            <details class="skill-assignment">
              <summary>{skill?.name ?? assignment.requestedSkillId}</summary>
              <p>{assignment.capability}</p>
              <small class="identifier">Requested ID: {assignment.requestedSkillId}</small><small
                class="identifier"
                >Catalog availability: {skill
                  ? `Resolved (${skill.id})`
                  : 'Unavailable in supplied registry'}</small
              >
              <small class="identifier">
                Local deterministic preview:
                {#if !skill}
                  Unavailable (unmatched token — never guessed)
                {:else if scopeMismatch}
                  Disabled — outside declared technology/AI scope for {store.series.domain}
                {:else}
                  Available via local rules (no model or script execution)
                {/if}
              </small>
              <small class="identifier">
                Runtime execution: Unavailable ({skill?.manifest.executableStatus ??
                  'not connected'})
              </small>
              <p>Context: {assignment.views.map(label).join(' · ')}</p>
              <p>{assignment.mappingBasis}</p>
              {#if scopeMismatch}
                <p class="warning-copy">
                  This skill's declared scope covers technology, AI, software, and engineering
                  episodes; outline suggestions are disabled for {store.series.category} ({store
                    .series.domain}).
                </p>
              {/if}
              {#if skill}<p>
                  Registry status: {skill.registryStatus} · lifecycle: {skill.lifecycleStage}
                </p>
                <p>{skill.manifest.auditStatus}</p>{:else}<p class="warning-copy">
                  This capability mapping cannot be resolved. No replacement ID or executable status
                  is invented.
                </p>{/if}
            </details>{:else}<p>No capability assignments recorded for this role.</p>{/each}
          <h4>Contextual VAS Skills Map guidance (6 roles)</h4>
          <ul class="contextual-skill-list">
            {#each contextualSkillRoles as role (role.id)}
              {@const resolved = store.skillCatalog.resolve(role.id)}
              {@const disabledScope = role.techOnly && !techScopeFits}
              <li>
                <strong class="ss-id">{role.id}</strong>
                <span>{role.contribution}</span>
                <small>
                  Catalog: {resolved ? resolved.registryStatus : 'missing'} · Local preview:
                  {disabledScope ? 'Disabled (non-tech/AI domain)' : 'Rule-based only'} · Runtime: Unavailable
                </small>
              </li>
            {/each}
          </ul>
          <h4>Last local evaluation</h4>
          {#if lastRun}<p>{lastRun.summary}</p>
            <small class="identifier">{lastRun.id} · {lastRun.at}</small>{:else}<p>
              No local evaluation for this series yet.
            </p>{/if}<button class="button primary full-width" onclick={evaluate}
            ><Icon name="scan" size={14} />Run local editorial review</button
          >
          <p class="small-copy">
            This applies deterministic review rules and produces reviewable recommendations. It does
            not call an LLM.
          </p>
        </article>{/if}
    {:else if section === 'Recommendations'}
      <div class="section-heading">
        <h3>Reviewable recommendations</h3>
        <span>{recommendations.length}</span>
      </div>
      {#each [...recommendations].reverse() as recommendation (recommendation.id)}{@const change =
          proposals.find((proposal) => proposal.id === recommendation.changeProposalId)}
        <article class="council-card">
          <div class="state-labels">
            <span class="tag">LOCAL DEMO</span><span class="tag">{recommendation.status}</span>
          </div>
          <h4>{recommendation.title}</h4>
          <p><strong>Reason:</strong> {recommendation.explanation}</p>
          <p class="small-copy">
            <strong>Uncertainty:</strong> Deterministic rule signal only — not factual verification, editorial
            judgment, or a confidence score.
          </p>
          <small class="identifier">Supporting record: {recommendation.id}</small><small
            class="identifier"
            >Role: {agents.find((item) => item.id === recommendation.agentId)?.name ??
              recommendation.agentId}</small
          >{#if recommendation.episodeIds.length}<h4>Affected episodes</h4>
            {#each recommendation.episodeIds as id (id)}<button
                class="record-link"
                onclick={() => {
                  store.selectEpisode(id);
                  store.navigate('episodes');
                }}
                ><span>{store.data.episodes.find((episode) => episode.id === id)?.title ?? id}</span
                ><small>{id}</small></button
              >{/each}{/if}{#if change}<div class="proposal-snapshot">
              <span class="tag">Change proposal · {change.status}</span>
              <p>{change.summary}</p>
              <small>Target {change.targetId} · base revision {change.baseRevision}</small>
              <pre>{JSON.stringify(change.changes, null, 2)}</pre>
              <p>
                {change.impact.episodeIds.length} affected episodes · {change.impact
                  .lockedEpisodeIds.length} locked plans
              </p>
              <button class="button" onclick={() => store.openProposal(change.id)}
                >Inspect changes & impact</button
              >
            </div>{:else if recommendation.status === 'pending'}<div class="council-actions">
              <button
                class="button"
                onclick={() => store.reviewRecommendation(recommendation.id, 'approved')}
                >Acknowledge recommendation</button
              ><button
                class="button"
                onclick={() => store.reviewRecommendation(recommendation.id, 'rejected')}
                >Reject</button
              >
            </div>
            <p class="small-copy">
              Acknowledgment records an editorial review; it does not rewrite canon or episodes.
            </p>{/if}
        </article>{:else}<div class="ss-empty">
          <Icon name="sparkles" size={26} />
          <h3>No recommendations yet</h3>
          <p>Select a role and run a local review.</p>
          <button class="button" onclick={() => (section = 'Agents')}>Inspect Council roles</button>
        </div>{/each}
    {:else if section === 'Review Queue'}
      <div class="section-heading">
        <h3>Continuity & editorial issues</h3>
        <span>{store.issues.length}</span>
      </div>
      <p class="small-copy">
        Rule findings remain distinct from agent suggestions and editorial approval decisions.
      </p>
      {#each store.issues as issue (issue.id)}<article class="council-card">
          <span
            class="ss-status"
            class:blocked={issue.severity === 'blocking'}
            class:warning={issue.severity === 'warning'}>{label(issue.severity)}</span
          >
          <h4>{issue.title}</h4>
          <p>{issue.explanation}</p>
          <small class="identifier">{issue.id} · {issue.code}</small>
          <p>{issue.suggestedAction}</p>
          <p class="small-copy">
            Episodes: {issue.episodeIds.join(', ') || 'None'}<br />Threads: {issue.threadIds.join(
              ', ',
            ) || 'None'}<br />Canon: {issue.canonEntryIds.join(', ') || 'None'}
          </p>
          <button class="button" onclick={() => inspectIssue(issue)}
            >Inspect affected context</button
          >
        </article>{:else}<p class="ss-empty">
          No deterministic issues for the current season.
        </p>{/each}
      <h3>Pending change reviews</h3>
      {#each proposals.filter((proposal) => proposal.status === 'pending') as proposal (proposal.id)}<button
          class="record-link"
          onclick={() => store.openProposal(proposal.id)}
          ><span>{proposal.summary}</span><small
            >{proposal.targetKind} · {proposal.targetId} · {proposal.impact.episodeIds.length} affected
            episodes</small
          ></button
        >{:else}<p class="small-copy">No pending change proposals.</p>{/each}
    {:else if section === 'Activity'}
      <div class="section-heading">
        <h3>Editorial audit trail</h3>
        <span>{events.length} events</span>
      </div>
      <label class="filter-field"
        >Event type<select
          class="compact-select"
          aria-label="Filter Series Council activity"
          bind:value={activityFilter}
          ><option value="all">All activity</option
          >{#each [...new Set(events.map((event) => event.type))] as type (type)}<option
              value={type}>{label(type)}</option
            >{/each}</select
        ></label
      >
      <ol class="activity-list">
        {#each [...events]
          .reverse()
          .filter((event) => activityFilter === 'all' || event.type === activityFilter) as event (event.id)}<li
          >
            <span class="event-sequence">{event.sequence}</span>
            <div>
              <strong>{label(event.type)}</strong>
              <p>{event.message}</p>
              <small>{event.at}</small><small class="identifier">{event.id}</small><small
                class="identifier">Target {event.entityId}</small
              >
            </div>
          </li>{:else}<li>No matching activity records.</li>{/each}
      </ol>
      <h3>Local evaluation runs</h3>
      {#each [...runs].reverse() as run (run.id)}<article class="council-card">
          <span class="tag">Completed local evaluation</span>
          <h4>{agents.find((item) => item.id === run.agentId)?.name ?? run.agentId}</h4>
          <p>{run.summary}</p>
          <small class="identifier">Run {run.id}</small><small class="identifier">{run.at}</small>
          <p class="small-copy">
            {run.proposalIds.length} recommendation records · simulated, no skill execution
          </p>
        </article>{:else}<p class="small-copy">No local evaluation runs in this series.</p>{/each}
    {:else}
      <div class="section-heading">
        <h3>Editorial approvals</h3>
        <span>{pendingCount} pending</span>
      </div>
      <label class="filter-field"
        >Change status<select
          class="compact-select"
          aria-label="Filter Series approvals"
          bind:value={approvalFilter}
          ><option value="all">All change decisions</option><option value="pending">Pending</option
          ><option value="approved">Approved, not applied</option><option value="applied"
            >Applied</option
          ><option value="rejected">Rejected</option></select
        ></label
      >
      <p class="small-copy">
        Inspect the changes and impact before approval. Canonical updates require a separate apply
        action.
      </p>
      {#each [...proposals]
        .reverse()
        .filter((proposal) => approvalFilter === 'all' || proposal.status === approvalFilter) as proposal (proposal.id)}<article
          class="council-card"
        >
          <span class="tag">{proposal.status}</span>
          <h4>{proposal.summary}</h4>
          <p>{proposal.rationale}</p>
          <small class="identifier">{proposal.id} · r{proposal.baseRevision}</small>
          <p class="small-copy">
            {proposal.impact.episodeIds.length} episodes · {proposal.impact.threadIds.length} threads
            · {proposal.impact.lockedEpisodeIds.length} locked plans
          </p>
          <button class="button" onclick={() => store.openProposal(proposal.id)}
            >Inspect proposal & decision</button
          >
        </article>{:else}<p class="small-copy">No proposals match this status.</p>{/each}
      <h3>Production handoff previews</h3>
      {#each [...handoffs].reverse() as handoff (handoff.id)}<article class="council-card">
          <span class="tag">{handoff.status}</span>
          <h4>
            {handoff.destination} · {store.data.episodes.find(
              (episode) => episode.id === handoff.episodeId,
            )?.title ?? handoff.episodeId}
          </h4>
          <p>{handoff.requestedAction}</p>
          <small class="identifier">{handoff.id}</small>
          <p class="small-copy">
            {handoff.researchReferenceIds.length} research references · {handoff.openIssues.length} open
            issues · applied to production: no
          </p>
          <button class="button" onclick={() => (store.selectedHandoffId = handoff.id)}
            >Inspect handoff payload</button
          >
        </article>{:else}<p class="small-copy">No production handoff previews.</p>{/each}
    {/if}
  </div>
</aside>

<style>
  .series-council {
    min-width: 0;
    overflow: hidden;
  }
  .council-heading {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 16px 13px;
    border-bottom: 1px solid var(--border);
  }
  .council-heading h2 {
    font-size: 15px !important;
    line-height: 1.5;
  }
  .council-heading p {
    font-size: 9px;
    color: var(--muted);
    margin-top: 5px;
  }
  .council-heading > .icon-button {
    margin-inline-start: auto;
  }
  .council-symbol {
    width: 33px;
    height: 37px;
    display: grid;
    place-items: center;
    border: 1px solid #3c6b60;
    border-radius: 8px;
    color: var(--teal);
    background: #183b33;
    flex-shrink: 0;
  }
  .council-sections {
    display: flex;
    gap: 0;
    overflow: auto;
    padding: 0 6px;
    border-bottom: 1px solid var(--border);
  }
  .council-sections button {
    background: transparent;
    border-bottom: 2px solid transparent;
    color: var(--muted);
    font-size: 9px;
    padding: 11px 7px;
    white-space: nowrap;
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }
  .council-sections button.active {
    color: var(--teal);
    border-bottom-color: var(--teal);
  }
  .council-sections button > span {
    font-size: 8px;
    background: #22493f;
    padding: 1px 4px;
    border-radius: 3px;
  }
  .council-body {
    padding: 14px;
    max-height: calc(100dvh - 220px);
    overflow: auto;
  }
  .context-summary {
    border-bottom: 1px solid var(--border);
    padding-bottom: 13px;
    margin-bottom: 13px;
  }
  .context-summary > strong {
    display: block;
    font-size: 13px;
    line-height: 1.6;
    margin: 6px 0;
  }
  .context-summary p {
    font-size: 11px;
    color: var(--muted);
    margin: 5px 0;
  }
  .context-summary small {
    display: block;
    font-size: 10px;
    line-height: 1.65;
    color: #9dbdb9;
    margin: 5px 0;
  }
  .mock-disclosure {
    display: flex;
    gap: 7px;
    align-items: start;
    border: 1px solid #4d5140;
    border-radius: 7px;
    background: #272b22;
    padding: 10px;
    font-size: 10px;
    line-height: 1.7;
    color: #c0c4a5;
    margin-bottom: 16px;
  }
  .agent-roster {
    display: grid;
    gap: 7px;
  }
  .agent-roster > button {
    display: flex;
    align-items: center;
    gap: 8px;
    border: 1px solid var(--border);
    border-radius: 7px;
    background: #10232c;
    padding: 10px 8px;
    text-align: start;
  }
  .agent-roster > button.selected {
    background: #17372f;
    border-color: #477b6c;
  }
  .agent-roster > button > span:nth-child(2) {
    flex: 1;
  }
  .agent-icon {
    color: #8dbcb5;
    display: grid;
    place-items: center;
    width: 25px;
    flex-shrink: 0;
  }
  .agent-roster strong {
    display: block;
    font-size: 11px;
    font-weight: 500;
    line-height: 1.6;
  }
  .agent-roster small {
    display: block;
    font-size: 9px;
    color: var(--muted);
    margin-top: 4px;
  }
  .council-card {
    padding: 12px;
    border: 1px solid var(--border);
    border-radius: 7px;
    background: #10232b;
    margin: 12px 0;
  }
  .council-card h3 {
    font-size: 14px !important;
    line-height: 1.5;
    margin: 8px 0;
  }
  .council-card h4 {
    font-size: 11px !important;
    line-height: 1.6;
    margin: 12px 0 8px;
  }
  .council-card p {
    font-size: 11px;
    line-height: 1.75;
    color: var(--muted);
    margin: 8px 0;
    overflow-wrap: anywhere;
  }
  .council-card .full-width {
    font-size: 11px;
    margin-top: 16px;
  }
  .identifier {
    display: block;
    font-size: 9px !important;
    line-height: 1.7;
    color: var(--muted);
    overflow-wrap: anywhere;
    margin: 5px 0;
  }
  .state-labels {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
    margin: 9px 0;
  }
  .skill-assignment {
    border-top: 1px solid var(--border);
    padding: 10px 0;
  }
  .skill-assignment summary {
    font-size: 11px;
    color: var(--teal);
    cursor: pointer;
    line-height: 1.6;
  }
  .skill-assignment p {
    font-size: 10px;
  }
  .skill-assignment .warning-copy {
    color: #d2bd83;
  }
  .contextual-skill-list {
    list-style: none;
    padding: 0;
    margin: 6px 0 12px;
    display: grid;
    gap: 6px;
  }
  .contextual-skill-list li {
    padding: 7px 8px;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: #0d1d26;
    display: grid;
    gap: 3px;
    font-size: 10px;
    color: #b7ccd4;
  }
  .contextual-skill-list small {
    font-size: 9px;
    color: var(--muted);
  }
  .small-copy {
    font-size: 10px !important;
    line-height: 1.75;
    color: var(--muted);
    margin: 10px 0;
  }
  .section-heading {
    display: flex;
    align-items: center;
    gap: 8px;
    justify-content: space-between;
    margin: 9px 0 15px;
  }
  .section-heading h3 {
    font-size: 12px !important;
  }
  .section-heading > span {
    font-size: 9px;
    color: var(--muted);
    white-space: nowrap;
  }
  .proposal-snapshot {
    margin: 14px 0 0;
    padding-top: 12px;
    border-top: 1px solid var(--border);
  }
  .proposal-snapshot small {
    font-size: 9px;
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .proposal-snapshot pre {
    font-size: 10px;
    line-height: 1.7;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    max-height: 180px;
    overflow: auto;
    padding: 9px;
    border-inline-start: 2px solid #416e5c;
    color: #bacdc8;
    background: #11292c;
  }
  .proposal-snapshot .button,
  .council-card > .button {
    font-size: 10px;
    margin-top: 10px;
  }
  .record-link {
    display: block;
    width: 100%;
    padding: 10px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: #122930;
    text-align: start;
    margin: 9px 0;
  }
  .record-link span {
    display: block;
    font-size: 11px;
    line-height: 1.6;
  }
  .record-link small {
    display: block;
    font-size: 9px;
    color: var(--muted);
    overflow-wrap: anywhere;
    margin-top: 5px;
  }
  .council-actions {
    display: flex;
    gap: 7px;
    flex-wrap: wrap;
    margin-top: 14px;
  }
  .council-actions .button {
    font-size: 10px;
  }
  .filter-field {
    display: flex;
    gap: 9px;
    align-items: center;
    font-size: 10px;
    color: var(--muted);
    margin: 12px 0;
  }
  .filter-field select {
    flex: 1;
    font-size: 10px;
    min-width: 0;
  }
  .activity-list {
    list-style: none;
    padding: 0;
    margin: 15px 0;
  }
  .activity-list li {
    display: flex;
    gap: 10px;
    padding: 12px 0;
    border-bottom: 1px solid var(--border);
    font-size: 11px;
    color: var(--muted);
    line-height: 1.7;
  }
  .activity-list li > div {
    min-width: 0;
  }
  .activity-list strong {
    font-size: 11px;
    color: #c5d8d5;
    font-weight: 500;
  }
  .activity-list p {
    font-size: 11px;
    line-height: 1.7;
    margin: 7px 0;
  }
  .activity-list small {
    font-size: 9px;
    display: block;
    color: var(--muted);
  }
  .event-sequence {
    display: grid;
    place-items: center;
    width: 25px;
    height: 25px;
    align-self: start;
    flex-shrink: 0;
    background: #1d3f35;
    border-radius: 5px;
    color: var(--teal);
    font-size: 9px;
  }
  :global(.series-studio.compact) .council-body {
    padding: 10px;
  }
  :global(.series-studio.compact) .council-card {
    padding: 9px;
    margin: 9px 0;
  }
  :global(.series-studio.compact) .agent-roster > button {
    padding: 8px;
  }
  .council-body > h3 {
    font-size: 12px;
    margin: 18px 0 12px;
  }
  @media (max-width: 1439px) {
    .council-body {
      max-height: none;
    }
  }
</style>
