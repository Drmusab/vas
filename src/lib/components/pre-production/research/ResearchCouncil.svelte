<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { ResearchStore } from '$lib/research/research.state.svelte';
  import type { ResearchView, ReviewQueueItem } from '$lib/research/models';
  let { store, onclose }: { store: ResearchStore; onclose?: () => void } = $props();
  let tab = $state('Agents');
  let skillSearch = $state('');
  let approvalFilter = $state('pending');
  let focusedAgentId = $state('strategist');
  let focusedAgent = $derived(
    store.data.agents.find((agent) => agent.id === focusedAgentId) ?? store.data.agents[0],
  );
  let suggestedSkills = $derived(
    store.skills
      .filter((skill) => {
        const query = skillSearch.trim().toLowerCase();
        return query
          ? `${skill.id} ${skill.name} ${skill.description}`.toLowerCase().includes(query)
          : store.data.selectedSkillIds.includes(skill.id) ||
              skill.lifecycleStage === 'Discovery Research';
      })
      .toSorted(
        (a, b) =>
          Number(store.data.selectedSkillIds.includes(b.id)) -
          Number(store.data.selectedSkillIds.includes(a.id)),
      )
      .slice(0, 12),
  );
  let pending = $derived(store.reviews.filter((review) => review.status === 'pending'));
  function toggleAgent(id: string) {
    store.selectedAgentIds = store.selectedAgentIds.includes(id)
      ? store.selectedAgentIds.filter((value) => value !== id)
      : [...store.selectedAgentIds, id];
  }
  function open(view: ResearchView) {
    store.navigate(view);
  }
  function inspectReview(review: ReviewQueueItem) {
    if (review.kind === 'claim') {
      store.selectClaim(review.entityId);
      open('evidence');
    } else if (review.kind === 'run') {
      store.selectRun(review.entityId);
      open('runs');
    } else if (review.kind === 'handoff') {
      store.selectedHandoffId = review.entityId;
    } else {
      const impact = store.data.impacts.find((item) => item.id === review.entityId);
      if (impact) store.selectSource(impact.sourceId);
      open('evidence');
    }
  }
  function declineRun(review: ReviewQueueItem) {
    void store
      .cancelRun(review.entityId)
      .then(() =>
        store.reviewQueue(
          review.id,
          'rejected',
          'Editor declined continuation of the local simulation.',
        ),
      );
  }
</script>

<aside class="panel research-council" aria-label="Research AI Council">
  <header class="council-heading">
    <span class="council-symbol"><Icon name="bot" size={22} /></span>
    <div>
      <h2>Research Council</h2>
      <p>Shared project operations · Gate A</p>
    </div>
    {#if onclose}<button class="icon-button" aria-label="Close Research Council" onclick={onclose}
        ><Icon name="x" size={16} /></button
      >{/if}
  </header>
  <div class="council-tabs" aria-label="Research Council sections">
    {#each ['Agents', 'Skills', 'Runs', 'Findings', 'Approvals'] as section (section)}<button
        class:active={tab === section}
        aria-pressed={tab === section}
        onclick={() => (tab = section)}
        >{section}{#if section === 'Approvals' && pending.length}<span>{pending.length}</span
          >{/if}</button
      >{/each}
  </div>
  <div class="council-body">
    <div class="council-context">
      <span class="eyebrow">{store.lens.toUpperCase()} LENS</span><strong
        >{store.project.title}</strong
      >
      <p>{store.project.objective}</p>
    </div>
    <p class="connection-note">
      <Icon name="warning" size={14} />Configured agents are disconnected. Skill selections prepare
      local plans; no AI execution is available.
    </p>
    {#if tab === 'Agents'}
      <h3>Research responsibilities</h3>
      <div class="agent-roster">
        {#each store.data.agents as agent (agent.id)}<article
            class:focused={focusedAgentId === agent.id}
          >
            <button
              class="agent-open"
              aria-label={`Inspect ${agent.name}`}
              onclick={() => (focusedAgentId = agent.id)}
              ><span class="agent-icon"
                ><Icon
                  name={agent.id === 'strategist'
                    ? 'compass'
                    : agent.id.includes('critic') || agent.id.includes('verifier')
                      ? 'shield'
                      : 'bot'}
                  size={17}
                /></span
              ><span
                ><strong>{agent.name}</strong><small
                  >{agent.configured ? 'Configured' : 'Not configured'} · disconnected</small
                ></span
              ></button
            ><label class="assignment-toggle"
              ><input
                type="checkbox"
                aria-label={`Assign ${agent.name} to run plan`}
                checked={store.selectedAgentIds.includes(agent.id)}
                onchange={() => toggleAgent(agent.id)}
              /><span>Plan</span></label
            >
          </article>{/each}
      </div>
      {#if focusedAgent}<section class="context-card">
          <h3>{focusedAgent.name}</h3>
          <p>{focusedAgent.responsibility}</p>
          <small class="identifier">Agent ID: {focusedAgent.id}</small>
          <h4>Bounded skill references</h4>
          {#each focusedAgent.skillIds as id (id)}<p class="identifier">{id}</p>{:else}<p>
              No skill references configured.
            </p>{/each}<span class="tag">Connection: disconnected</span>
        </section>{/if}
      <details class="tool-contracts">
        <summary>External tools · separate from agents</summary
        >{#each store.data.tools as tool (tool.id)}<article>
            <strong>{tool.name}</strong>
            <p>{tool.description}</p>
            <small>{tool.id} · {tool.kind} · disconnected</small>
          </article>{/each}
        <p>Gate B must validate providers, permissions, dependencies, and resource enforcement.</p>
      </details>
      <button class="button primary full-width" onclick={() => open('runs')}
        ><Icon name="workflow" size={14} />Open run planner</button
      >
    {:else if tab === 'Skills'}
      <div class="section-title">
        <h3>Capabilities for the plan</h3>
        <span>{store.selectedSkills.length} selected</span>
      </div>
      <label class="search-field council-search"
        ><Icon name="search" size={14} /><input
          aria-label="Search Council skills"
          placeholder="Search registry capabilities…"
          bind:value={skillSearch}
        /></label
      >
      <p class="section-copy">
        The {store.lens} lens guides planning context. Registry phases and capabilities remain inspectable
        in Research Skills.
      </p>
      {#each suggestedSkills as skill (skill.id)}<article class="skill-card">
          <div>
            <strong>{skill.name}</strong><label class="selection-toggle"
              ><input
                type="checkbox"
                aria-label={`Select ${skill.name} for research plan`}
                checked={store.data.selectedSkillIds.includes(skill.id)}
                onchange={() => store.selectSkill(skill.id)}
              /></label
            >
          </div>
          <small class="identifier">{skill.id}</small>
          <p>{skill.description}</p>
          <div class="card-tags">
            <span class="tag">{skill.manifest.executableStatus}</span><span class="tag"
              >{skill.registryStatus}</span
            >
          </div>
          <details>
            <summary>Declared contract requirements</summary>
            <p>Runtime: {skill.manifest.runtime ?? 'not supplied'}</p>
            <p>
              Required capabilities: {skill.manifest.requiredCapabilities?.join(', ') ||
                'not supplied'}
            </p>
            <p>Dependencies: {skill.manifest.dependencies?.join(', ') || 'not supplied'}</p>
            <p>Workflow: {skill.phases.join(' · ') || 'unmapped'}</p>
            <p>
              {skill.manifest.auditStatus}. No execution readiness is inferred from registry
              quality.
            </p>
          </details>
        </article>{:else}<p class="section-copy">No registry matches. Broaden the search.</p>{/each}
      <button class="button full-width" onclick={() => open('skills')}
        >Inspect full Skill Registry<Icon name="arrow" size={13} /></button
      >
    {:else if tab === 'Runs'}
      <div class="section-title">
        <h3>Project run activity</h3>
        <span>{store.runs.length} runs</span>
      </div>
      {#each [...store.runs].reverse().slice(0, 5) as run (run.id)}<article class="activity-card">
          <div class="card-tags">
            <span class="tag">{run.status}</span><span class="tag">MOCK</span>
          </div>
          <strong>{run.objective}</strong><small class="identifier">{run.id}</small>
          <p>
            {run.phase} · sequence {run.lastSequence} · {run.request.skillIds.length} skill plans · {run
              .request.agentIds.length} agents
          </p>
          <div class="card-actions">
            <button
              class="button"
              onclick={() => {
                store.selectRun(run.id);
                open('runs');
              }}>Inspect events</button
            >{#if run.status === 'running'}<button
                class="button"
                onclick={() => store.advanceRun(run.id)}>Advance demo</button
              >{:else if run.status === 'needs-review' || run.status === 'blocked'}<button
                class="button"
                onclick={() => {
                  store.selectRun(run.id);
                  open('runs');
                }}>Review gate</button
              >{/if}
          </div>
        </article>{:else}<p class="section-copy">
          No project runs. Create a local plan to inspect the deterministic event lifecycle.
        </p>{/each}
      <button class="button primary full-width" onclick={() => open('runs')}
        ><Icon name="plus" size={14} />Plan mock research run</button
      >
    {:else if tab === 'Findings'}
      <h3>Findings with provenance</h3>
      <p class="section-copy">
        These records reference canonical claims and evidence. Review status and limitations travel
        with production previews.
      </p>
      {#each store.findings as finding (finding.id)}<article class="finding-card">
          <span class="tag">{finding.reviewStatus}</span>
          <h4>{finding.title}</h4>
          <p>{finding.summary}</p>
          <small class="identifier">{finding.id} · revision {finding.revision}</small>
          <p class="identifier">Claims: {finding.claimIds.join(', ')}</p>
          <p class="identifier">Evidence: {finding.evidenceIds.join(', ')}</p>
          {#each finding.limitations as limitation}<p class="limitation">
              {limitation}
            </p>{/each}<button
            class="text-button"
            onclick={() => {
              store.selectFinding(finding.id);
              open('synthesis');
            }}>Inspect in Synthesis<Icon name="right" size={13} /></button
          >
        </article>{:else}<p class="section-copy">No findings recorded for this project.</p>{/each}
    {:else}
      <div class="section-title">
        <h3>Review queue</h3>
        <span>{pending.length} pending</span>
      </div>
      <label class="approval-filter"
        >Show<select
          class="compact-select"
          aria-label="Filter Council approvals"
          bind:value={approvalFilter}
          ><option value="pending">Pending</option><option value="all">All decisions</option><option
            value="approved">Approved</option
          ><option value="rejected">Rejected</option></select
        ></label
      >
      {#each store.reviews.filter((review) => approvalFilter === 'all' || review.status === approvalFilter) as review (review.id)}<article
          class="approval-card"
        >
          <div class="card-tags">
            <span class="tag">{review.kind}</span><span class="tag">{review.status}</span>
          </div>
          <h4>{review.title}</h4>
          <p>{review.rationale}</p>
          <small class="identifier">Review {review.id}</small><small class="identifier"
            >Target {review.entityId}</small
          >
          <div class="card-actions">
            <button class="button" onclick={() => inspectReview(review)}
              >{review.kind === 'handoff'
                ? 'Inspect payload'
                : review.kind === 'claim'
                  ? 'Open claim review'
                  : 'Inspect context'}</button
            >{#if review.status === 'pending' && review.kind === 'run'}<button
                class="button"
                onclick={() => void store.resolveRunReview(review.entityId)}>Continue demo</button
              ><button class="button" onclick={() => declineRun(review)}>Decline & cancel</button
              >{:else if review.status === 'pending' && review.kind === 'revision'}<button
                class="button"
                onclick={() =>
                  store.reviewQueue(
                    review.id,
                    'approved',
                    'Revision impact acknowledged locally; downstream artifacts still require editorial review.',
                  )}>Acknowledge impact</button
              >{/if}
          </div>
          {#if review.kind === 'run'}<p class="section-copy">
              Continuation only advances the simulation. Claims and production handoffs retain
              separate review decisions.
            </p>{/if}
        </article>{:else}<p class="section-copy">No reviews match this filter.</p>{/each}
    {/if}
  </div>
</aside>

<style>
  .research-council {
    min-width: 0;
    overflow: hidden;
  }
  .council-heading {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 17px 14px;
    border-bottom: 1px solid var(--border);
  }
  .council-heading h2 {
    font-size: 15px;
    font-weight: 600;
  }
  .council-heading p {
    font-size: 10px;
    color: var(--muted);
    margin-top: 5px;
  }
  .council-heading > .icon-button {
    margin-inline-start: auto;
  }
  .council-symbol {
    width: 35px;
    height: 38px;
    display: grid;
    place-items: center;
    border-radius: 9px;
    border: 1px solid #38675f;
    background: #163a33;
    color: var(--teal);
  }
  .council-tabs {
    display: flex;
    gap: 0;
    border-bottom: 1px solid var(--border);
    overflow: auto;
    padding: 0 7px;
  }
  .council-tabs > button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    flex: 1;
    font-size: 10px;
    padding: 12px 6px;
    color: var(--muted);
    background: transparent;
    border-bottom: 2px solid transparent;
    white-space: nowrap;
  }
  .council-tabs > button.active {
    color: var(--teal);
    border-bottom-color: var(--teal);
  }
  .council-tabs > button > span {
    font-size: 8px;
    border-radius: 3px;
    background: #23483e;
    padding: 1px 4px;
  }
  .council-body {
    padding: 14px;
    max-height: calc(100dvh - 210px);
    overflow: auto;
  }
  .council-context {
    margin-bottom: 15px;
  }
  .council-context strong {
    display: block;
    font-size: 13px;
    line-height: 1.6;
    margin: 6px 0;
  }
  .council-context p,
  .section-copy {
    font-size: 11px;
    line-height: 1.7;
    color: var(--muted);
  }
  .connection-note {
    display: flex;
    align-items: start;
    gap: 7px;
    padding: 10px;
    margin-bottom: 17px;
    border: 1px solid #4c5141;
    border-radius: 7px;
    background: #272c24;
    color: #bfc1a2;
    font-size: 10px;
    line-height: 1.7;
  }
  h3 {
    font-size: 12px;
    font-weight: 600;
    margin: 13px 0;
  }
  h4 {
    font-size: 12px;
    line-height: 1.6;
    margin: 10px 0;
  }
  .agent-roster {
    display: grid;
    gap: 7px;
  }
  .agent-roster > article {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 8px;
    border: 1px solid var(--border);
    border-radius: 7px;
    background: #10232c;
  }
  .agent-roster > article.focused {
    border-color: #47786c;
    background: #17362e;
  }
  .agent-open {
    display: flex;
    align-items: center;
    gap: 8px;
    background: transparent;
    text-align: start;
    padding: 0;
    min-width: 0;
    flex: 1;
  }
  .agent-icon {
    width: 26px;
    height: 29px;
    display: grid;
    place-items: center;
    color: #86c9c0;
    flex-shrink: 0;
  }
  .agent-open strong {
    font-size: 11px;
    font-weight: 500;
    display: block;
    line-height: 1.5;
  }
  .agent-open small {
    font-size: 9px;
    color: var(--muted);
    display: block;
    margin-top: 4px;
  }
  .assignment-toggle {
    display: grid;
    justify-items: center;
    gap: 4px;
    font-size: 8px;
    color: var(--muted);
    padding-inline-start: 4px;
  }
  .assignment-toggle input,
  .selection-toggle input {
    accent-color: var(--teal);
  }
  .context-card,
  .skill-card,
  .activity-card,
  .finding-card,
  .approval-card {
    padding: 12px;
    border: 1px solid var(--border);
    border-radius: 7px;
    background: #10232c;
    margin: 12px 0;
  }
  .context-card p,
  .skill-card p,
  .activity-card p,
  .finding-card p,
  .approval-card p {
    font-size: 11px;
    color: var(--muted);
    line-height: 1.7;
    margin: 8px 0;
    overflow-wrap: anywhere;
  }
  .identifier {
    font-size: 9px !important;
    color: var(--muted);
    line-height: 1.6;
    overflow-wrap: anywhere;
    display: block;
    margin-top: 5px;
  }
  .context-card h4 {
    font-size: 10px;
    margin-top: 17px;
  }
  .context-card .tag {
    margin-top: 9px;
  }
  .tool-contracts {
    padding: 10px 0 15px;
    margin: 12px 0;
    border-top: 1px solid var(--border);
  }
  summary {
    font-size: 10px;
    line-height: 1.7;
    color: var(--teal);
    cursor: pointer;
  }
  .tool-contracts article {
    padding: 12px 0;
    border-bottom: 1px solid var(--border);
  }
  .tool-contracts strong {
    font-size: 11px;
  }
  .tool-contracts p,
  .tool-contracts small {
    font-size: 10px;
    line-height: 1.7;
    color: var(--muted);
    margin: 6px 0;
  }
  .section-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin: 7px 0 11px;
  }
  .section-title h3 {
    margin: 0;
  }
  .section-title > span {
    font-size: 9px;
    color: var(--muted);
  }
  .council-search {
    margin: 13px 0;
    height: 34px;
  }
  .council-search input {
    font-size: 11px;
  }
  .skill-card > div:first-child {
    display: flex;
    gap: 8px;
    align-items: start;
    justify-content: space-between;
  }
  .skill-card strong,
  .activity-card > strong {
    font-size: 12px;
    line-height: 1.6;
    font-weight: 500;
  }
  .skill-card details {
    margin-top: 11px;
    border-top: 1px solid var(--border);
    padding-top: 8px;
  }
  .card-tags {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
    margin: 8px 0;
  }
  .card-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 12px;
  }
  .card-actions .button {
    font-size: 10px;
    padding: 7px 9px;
  }
  .activity-card > strong {
    display: block;
    margin-top: 9px;
  }
  .finding-card .limitation {
    font-size: 10px;
    border-inline-start: 2px solid #7e6b3e;
    padding-inline-start: 8px;
    color: #bcb086;
  }
  .finding-card .text-button {
    font-size: 10px;
    margin-top: 9px;
  }
  .approval-filter {
    display: flex;
    align-items: center;
    gap: 9px;
    font-size: 11px;
    color: var(--muted);
    margin-bottom: 15px;
  }
  .approval-filter select {
    flex: 1;
    font-size: 10px;
  }
  .council-body > .full-width {
    font-size: 11px;
    margin-top: 12px;
  }
  .section-copy {
    margin: 10px 0;
  }
  @media (max-width: 1439px) {
    .council-body {
      max-height: none;
    }
  }
  :global(.research-lab.compact) .council-body {
    padding: 10px;
  }
  :global(.research-lab.compact) .agent-roster > article {
    padding: 6px;
  }
  :global(.research-lab.compact) .context-card,
  :global(.research-lab.compact) .skill-card,
  :global(.research-lab.compact) .activity-card,
  :global(.research-lab.compact) .finding-card,
  :global(.research-lab.compact) .approval-card {
    padding: 9px;
    margin: 9px 0;
  }
</style>
