<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import IdeaInspector from './IdeaInspector.svelte';
  import {
    recommendations as demoRecommendations,
    sources as demoSources,
  } from '$lib/data/ideas.mock';
  import type { LinkedProjectSummary } from '$lib/data/ideas.scoped';
  import { availabilityLabel, skillCatalog } from '$lib/data/skills.adapter';
  import {
    imagePath,
    type Cluster,
    type Idea,
    type IdeaMutation,
    type Recommendation,
    type SkillProposal,
    type SkillRun,
    type Source,
  } from '$lib/types/ideas';
  let {
    idea,
    ideas,
    sources = demoSources,
    recommendations = demoRecommendations,
    scoped = false,
    linkedProject = null,
    onpromote,
    mode = $bindable('agent'),
    usedRecommendations,
    onclose,
    onuse,
    onedit,
    onupdate,
    onselect,
    onnew,
    onbrief,
    onnotify,
    runs = [],
    proposals = [],
    onrun,
    oncancel,
    onreview,
    onmutation,
    cluster,
    mutation,
  }: {
    idea?: Idea;
    ideas: Idea[];
    sources?: Source[];
    recommendations?: Recommendation[];
    scoped?: boolean;
    linkedProject?: LinkedProjectSummary | null;
    onpromote?: (idea: Idea) => void;
    mode?: 'agent' | 'inspector';
    usedRecommendations: string[];
    onclose: () => void;
    onuse: (recommendation: Recommendation) => void;
    onedit: (idea: Idea) => void;
    onupdate: (idea: Idea) => void;
    onselect: (idea: Idea) => void;
    onnew: () => void;
    onbrief: (kind?: 'research' | 'series') => void;
    onnotify: (message: string) => void;
    runs?: SkillRun[];
    proposals?: SkillProposal[];
    onrun?: (skillId: string) => void;
    oncancel?: (runId: string) => void;
    onreview?: (id: string, status: 'accepted' | 'rejected') => void;
    onmutation?: () => void;
    cluster?: Cluster;
    mutation?: IdeaMutation;
  } = $props();
  let tab = $state('Agents');
  let agent = $state('Idea Scout');
  let offset = $state(0);
  const agents = [
    {
      name: 'Idea Scout',
      description: 'Explore supplied signals and propose a bounded teaching direction.',
      icon: 'compass',
      skill: 'idea-expansion',
    },
    {
      name: 'Audience Angle',
      description: 'Frame questions for the intended learner. Audience needs require validation.',
      icon: 'users',
      skill: 'audience-avatar',
    },
    {
      name: 'Format Agent',
      description: 'Compare scope and presentation without changing the source idea.',
      icon: 'board',
      skill: 'story-angle-selector',
    },
    {
      name: 'Cluster Analyst',
      description: 'Prepare grouping, overlap, and sequencing questions for editorial review.',
      icon: 'network',
      skill: 'narrative-batching-skill',
    },
    {
      name: 'Quality Critic',
      description: 'Review clarity, evidence gaps, feasibility, and risk; no score is assigned.',
      icon: 'shield',
      skill: 'idea-quality-filter',
    },
    {
      name: 'Trend Analyzer',
      description:
        'Live trend and demand evidence is unavailable. Connect an approved evidence source first.',
      icon: 'chart',
      skill: '',
    },
  ];
  let activeAgent = $derived(agents.find((item) => item.name === agent) ?? agents[0]);
  let shownRecommendations = $derived(
    recommendations.length
      ? [...recommendations.slice(offset), ...recommendations.slice(0, offset)].slice(0, 3)
      : [],
  );
  let contextualProposals = $derived(
    idea ? proposals.filter((proposal) => proposal.targetId === idea.id) : [],
  );
  let pendingCount = $derived(
    contextualProposals.filter((proposal) => proposal.reviewStatus === 'pending').length,
  );
  let inspectorTitle = $derived(
    cluster ? 'Cluster inspector' : mutation ? 'Variation inspector' : 'Idea inspector',
  );
  let clusterMembers = $derived(
    cluster ? ideas.filter((item) => cluster.memberIdeaIds.includes(item.id)) : [],
  );
  let clusterSourceIds = $derived([...new Set(clusterMembers.flatMap((item) => item.sourceRefs))]);
  let clusterSources = $derived(sources.filter((source) => clusterSourceIds.includes(source.id)));
  let relatedConcepts = $derived(
    [...new Set(clusterMembers.flatMap((item) => item.tags))].slice(0, 8),
  );
  let mutationParent = $derived(ideas.find((item) => item.id === mutation?.originalIdeaId));
  const observedRunIds = new Set<string>();
  $effect(() => {
    if (runs.some((runItem) => runItem.status === 'running' && !observedRunIds.has(runItem.id)))
      tab = 'Runs';
    for (const runItem of runs) observedRunIds.add(runItem.id);
  });
  function run(skillId: string) {
    if (!onrun) return;
    onrun(skillId);
    tab = 'Runs';
    mode = 'agent';
  }
  function stale(proposal: SkillProposal): boolean {
    return ideas.find((item) => item.id === proposal.targetId)?.revision !== proposal.inputRevision;
  }
</script>

<aside
  class="panel agent-panel studio-v3"
  aria-label={mode === 'agent' ? 'AI Idea Agent Studio' : inspectorTitle}
>
  <header class="panel-heading">
    <span class="agent-avatar"><Icon name={mode === 'agent' ? 'bot' : 'scan'} size={21} /></span>
    <div>
      <h2>{mode === 'agent' ? 'AI Idea Agent Studio' : inspectorTitle}</h2>
      <p>
        {mode === 'agent' ? 'Creative capabilities · frontend demo' : 'Shared selection context'}
      </p>
    </div>
    <button class="icon-button" aria-label="Close AI and inspector panel" onclick={onclose}
      ><Icon name="x" size={15} /></button
    >
  </header>
  <div class="agent-mode-tabs">
    <button
      class:active={mode === 'agent'}
      aria-pressed={mode === 'agent'}
      onclick={() => (mode = 'agent')}><Icon name="sparkles" size={13} />Agent studio</button
    ><button
      class:active={mode === 'inspector'}
      aria-pressed={mode === 'inspector'}
      onclick={() => (mode = 'inspector')}><Icon name="scan" size={13} />Inspector</button
    >
  </div>
  {#if mode === 'inspector'}
    {#if cluster}
      <section class="entity-inspector" aria-label="Selected cluster details">
        <span class="eyebrow">CLUSTER · REVISION {cluster.revision}</span>
        <h3>{cluster.name}</h3>
        <div class="entity-tags">
          <span class="tag">{cluster.category}</span><span class="tag">{cluster.status}</span><span
            class="tag">{clusterMembers.length} ideas</span
          >
        </div>
        <h4>Main theme</h4>
        <p>{cluster.description}</p>
        <h4>Grouping rationale</h4>
        <p>{cluster.rationale}</p>
        <h4>Editorial opportunity</h4>
        <p>{cluster.editorialOpportunity}</p>
        <h4>Included ideas</h4>
        <div class="entity-members">
          {#each clusterMembers as member (member.id)}<button onclick={() => onselect(member)}
              >{#if scoped}<Icon name="bulb" size={14} />{:else}<img
                  src={imagePath(member.image)}
                  alt=""
                />{/if}<span>{member.title}</span><Icon name="right" size={12} /></button
            >{:else}<p>No ideas in this cluster.</p>{/each}
        </div>
        <h4>Related concepts</h4>
        <div class="entity-tags">
          {#each relatedConcepts as concept}<span class="tag">{concept}</span>{:else}<p>
              No shared tags recorded.
            </p>{/each}
        </div>
        <h4>Overlap</h4>
        <p>
          {clusterMembers.filter((member) => member.clusterIds.length > 1).length} included ideas belong
          to multiple clusters. Review repeated examples before merging.
        </p>
        <h4>Evidence availability</h4>
        {#each clusterSources as source (source.id)}<p class="entity-source">
            <strong>{source.title}</strong><small
              >{source.publisher} · illustrative, unverified</small
            >
          </p>{:else}<p>
            No linked source records. Evidence needs collection and verification.
          </p>{/each}
        <h4>Suggested review</h4>
        <p>
          Check the shared learning objective, remove duplicate examples, and review foundational
          concepts before advanced applications.
        </p>
        <p class="entity-guidance">
          Use the cluster workspace to review rename, merge, split, and series proposals.
        </p>
      </section>
    {:else if mutation}
      <section class="entity-inspector" aria-label="Selected variation details">
        <span class="eyebrow">VARIATION · SIMULATED PROPOSAL</span>
        <h3>{mutation.title}</h3>
        <div class="entity-tags">
          <span class="tag">{mutation.dimension}</span><span class="tag"
            >{mutation.approvalStatus}</span
          >
        </div>
        <h4>Proposed change</h4>
        <p class="proposed-content">{mutation.proposedChange}</p>
        <h4>Parent idea</h4>
        {#if mutationParent}<button
            class="entity-parent"
            onclick={() => mutationParent && onselect(mutationParent)}
            >{mutationParent.title}<Icon name="right" size={12} /></button
          >{:else}<p>{mutation.originalIdeaId} · parent no longer available</p>{/if}
        <p>
          Input revision {mutation.inputRevision}{#if mutationParent}
            · current revision {mutationParent.revision}{/if}
        </p>
        {#if mutationParent && mutationParent.revision !== mutation.inputRevision}<p
            class="entity-warning"
          >
            The seed changed. Generate a fresh variation before accepting changes.
          </p>{/if}
        <h4>Audience</h4>
        <p>{mutation.audience}</p>
        <h4>Suggested format</h4>
        <p>{mutation.format}</p>
        <h4>Constraints</h4>
        {#each mutation.constraints as constraint}<p>{constraint}</p>{:else}<p>
            No constraints recorded.
          </p>{/each}
        <h4>Existing sources</h4>
        {#each sources.filter( (source) => mutation.sourceRefs.includes(source.id) ) as source (source.id)}<p
            class="entity-source"
          >
            <strong>{source.title}</strong><small
              >{source.publisher} · illustrative, unverified</small
            >
          </p>{:else}<p>No linked source records. This proposal supplies no new evidence.</p>{/each}
        {#if mutation.savedIdeaId}<p>
            Saved as a separate derived idea. The original was preserved.
          </p>{/if}
        <p class="entity-guidance">
          Use the variation workspace to compare, refine, accept, or reject this proposal.
        </p>
      </section>
    {:else if idea}
      <IdeaInspector
        {idea}
        {ideas}
        {sources}
        {scoped}
        {linkedProject}
        {onpromote}
        {onedit}
        {onupdate}
        {onselect}
        {onnotify}
        {onmutation}
        onbrief={() => onbrief('research')}
        onoperation={onrun ? run : undefined}
      />
    {:else}
      <div class="entity-inspector">
        <div class="empty-state">
          <Icon name="bulb" size={26} />
          <strong>No idea selected yet</strong>
          <p>
            Create an original idea in this workspace to inspect details, approve its premise, or
            promote it to a Draft project.
          </p>
          <button class="button primary" onclick={onnew}
            ><Icon name="plus" size={14} />New idea</button
          >
        </div>
      </div>
    {/if}
  {:else}
    <div class="studio-tabs" aria-label="Agent Studio sections">
      {#each ['Agents', 'Skills', 'Runs', 'Insights'] as item}<button
          class:active={tab === item}
          aria-pressed={tab === item}
          onclick={() => (tab = item)}
          >{item}{#if item === 'Runs' && runs.some((run) => run.status === 'running')}<span
              class="status-dot"
            ></span>{/if}{#if item === 'Insights' && pendingCount}<span>{pendingCount}</span
            >{/if}</button
        >{/each}
    </div>
    <div class="studio-body">
      <p class="runtime-disclosure">
        <Icon name="warning" size={14} />No Skill Runtime is connected. Simulations use fixed local
        templates and require your review.
      </p>
      <div class="context-label">
        <span>SELECTED IDEA</span>{#if idea}<button onclick={() => (mode = 'inspector')}
            >{idea.title}<Icon name="right" size={12} /></button
          >{:else}<p class="section-copy">No idea created in this workspace yet.</p>{/if}
      </div>
      {#if tab === 'Agents'}
        <div class="role-list">
          {#each agents as item (item.name)}<button
              class:chosen={agent === item.name}
              aria-pressed={agent === item.name}
              onclick={() => (agent = item.name)}
              ><span class="role-icon"><Icon name={item.icon} size={18} /></span><span
                ><strong>{item.name}</strong><small
                  >{item.skill ? 'Needs configuration' : 'Unavailable'}</small
                ></span
              ><Icon name="right" size={12} /></button
            >{/each}
        </div>
        <article class="agent-description">
          <h3>{activeAgent.name}</h3>
          <p>{activeAgent.description}</p>
          <button
            class="button full-width"
            disabled={!idea ||
              !activeAgent.skill ||
              !onrun ||
              runs.some((item) => item.status === 'running' && item.targetId === idea.id)}
            onclick={() => run(activeAgent.skill)}
            >{activeAgent.skill
              ? 'Simulate proposal'
              : 'Evidence source required'}{#if activeAgent.skill}<span class="demo-badge"
                >DEMO</span
              >{/if}</button
          >
        </article>
        <div class="handoff-actions">
          <button class="button primary" disabled={!idea} onclick={() => onbrief('research')}
            ><Icon name="flask" size={13} />Research brief</button
          ><button class="button" disabled={!idea} onclick={() => onbrief('series')}
            ><Icon name="layers" size={13} />Series proposal</button
          ><button class="button" onclick={onnew}><Icon name="plus" size={13} />New idea</button>
        </div>
      {:else if tab === 'Skills'}
        {#each ['Generate', 'Analyze', 'Refine', 'Structure', 'Handoff'] as group}<section
            class="skill-group"
          >
            <h3>{group}</h3>
            {#each skillCatalog.filter((skill) => skill.group === group) as skill (skill.id)}{@const running =
                runs.some((run) => run.skillId === skill.id && run.status === 'running')}
              <article class="skill-row">
                <div>
                  <strong>{skill.name}</strong><span class:running
                    >{running
                      ? 'Simulated run in progress'
                      : availabilityLabel(skill.availability)}</span
                  >
                </div>
                <p>{skill.description}</p>
                <small>Inputs: {skill.inputs.join(' · ')}</small><button
                  class="button"
                  disabled={!idea || !skill.canSimulate || !onrun || running}
                  onclick={() => run(skill.id)}
                  >{skill.canSimulate
                    ? 'Simulate'
                    : 'Contract unavailable'}{#if skill.canSimulate}<span class="demo-badge"
                      >DEMO</span
                    >{/if}</button
                >
              </article>{/each}
          </section>{/each}
      {:else if tab === 'Runs'}
        <div class="section-heading">
          <h3>Local simulations</h3>
          <span>{runs.length} runs</span>
        </div>
        {#each [...runs].reverse() as runItem (runItem.id)}<article class="run-card">
            <div>
              <strong
                >{skillCatalog.find((skill) => skill.id === runItem.skillId)?.name ??
                  runItem.skillId}</strong
              ><span class="tag">{runItem.status}</span>
            </div>
            <small
              >{ideas.find((item) => item.id === runItem.targetId)?.title ??
                'Idea no longer available'} · r{runItem.inputRevision}</small
            ><progress
              aria-label={`Simulation progress for ${runItem.skillId}`}
              value={runItem.progress}
              max="100"
            ></progress><span class="run-progress"
              >{runItem.progress}% · {runItem.version} · DEMO</span
            >{#each runItem.warnings as warning}<p>
                {warning}
              </p>{/each}{#each runItem.errors as error}<p class="run-error">
                {error}
              </p>{/each}{#if runItem.status === 'cancelled'}<p>
                Simulation cancelled. No proposal was produced.
              </p>{:else if runItem.status === 'failed' && !runItem.errors.length}<p
                class="run-error"
              >
                Simulation failed. No result is available; try a new simulation.
              </p>{/if}{#if runItem.status === 'running' && oncancel}<button
                class="button"
                onclick={() => oncancel?.(runItem.id)}>Cancel simulation</button
              >{:else if runItem.status === 'completed' && proposals.some((proposal) => proposal.runId === runItem.id)}<button
                class="text-button"
                onclick={() => {
                  const target = ideas.find((item) => item.id === runItem.targetId);
                  if (target) onselect(target);
                  mode = 'agent';
                  tab = 'Insights';
                }}>Review proposal<Icon name="right" size={12} /></button
              >{/if}
          </article>{:else}<div class="empty-state">
            <Icon name="workflow" size={23} /><strong>No simulations yet</strong>
            <p>Choose an agent or capability to preview a local proposal.</p>
          </div>{/each}
      {:else}
        <div class="section-heading">
          <h3>Proposals for this idea</h3>
          <span>{contextualProposals.length}</span>
        </div>
        {#each [...contextualProposals].reverse() as proposal (proposal.id)}<article
            class="proposal-card"
          >
            <div>
              <span class="demo-badge">DEMO PROPOSAL</span><span class="tag"
                >{proposal.reviewStatus}</span
              >
            </div>
            <p>{proposal.rationale}</p>
            {#each Object.entries(proposal.changes) as [field, value]}<div class="proposed-field">
                <strong>{field}</strong>
                <p>{value}</p>
              </div>{/each}<small
              >{proposal.evidenceRefs.length} illustrative source references · input revision {proposal.inputRevision}</small
            >{#if stale(proposal) && proposal.reviewStatus === 'pending'}<p class="stale-message">
                Idea changed since this proposal. Run a fresh simulation before accepting.
              </p>{/if}{#if proposal.reviewStatus === 'pending'}<div class="proposal-actions">
                <button
                  class="button primary"
                  disabled={stale(proposal) || !onreview}
                  onclick={() => onreview?.(proposal.id, 'accepted')}>Accept changes</button
                ><button
                  class="button"
                  disabled={!onreview}
                  onclick={() => onreview?.(proposal.id, 'rejected')}>Reject</button
                >
              </div>{/if}
          </article>{:else}<p class="section-copy">
            No proposals for the selected idea. Run a simulation to preview changes.
          </p>{/each}
        {#if recommendations.length}
          <div class="section-heading">
            <h3>Illustrative directions</h3>
            <button
              class="icon-button"
              aria-label="Rotate demo directions"
              onclick={() => (offset = (offset + 1) % recommendations.length)}
              ><Icon name="refresh" size={13} /></button
            >
          </div>
          <p class="section-copy">
            Fixed sample concepts, not measured demand or live recommendations.
          </p>
          {#each shownRecommendations as recommendation (recommendation.id)}<article
              class="direction-card"
            >
              <img src={imagePath(recommendation.image)} alt="" />
              <div>
                <strong>{recommendation.title}</strong><small
                  >Editorial hypothesis · {recommendation.cluster}</small
                >
              </div>
              <button
                class="icon-button"
                disabled={usedRecommendations.includes(recommendation.id)}
                aria-label={`Add demo idea: ${recommendation.title}`}
                onclick={() => onuse(recommendation)}
                ><Icon
                  name={usedRecommendations.includes(recommendation.id) ? 'check' : 'plus'}
                  size={14}
                /></button
              >
            </article>{/each}
        {:else}
          <div class="section-heading">
            <h3>Workspace suggestions</h3>
          </div>
          <p class="section-copy">
            No sample recommendations are injected into this workspace. Create original ideas or run
            a local demo proposal on your selected idea.
          </p>
        {/if}
      {/if}
    </div>
  {/if}
</aside>

<style>
  .studio-v3 {
    min-width: 0;
  }
  .entity-inspector {
    padding: 16px;
    max-height: calc(100dvh - 190px);
    overflow-y: auto;
  }
  .entity-inspector h3 {
    font-size: 17px;
    line-height: 1.5;
    margin: 9px 0 12px;
    overflow-wrap: anywhere;
  }
  .entity-inspector h4 {
    font-size: 10px;
    color: var(--teal);
    margin: 21px 0 8px;
    text-transform: uppercase;
    letter-spacing: 0.6px;
  }
  .entity-inspector p {
    font-size: 12px;
    line-height: 1.75;
    color: var(--muted);
    margin: 7px 0;
    overflow-wrap: anywhere;
  }
  .entity-tags {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
  }
  .entity-members {
    display: grid;
    gap: 7px;
  }
  .entity-members button {
    display: flex;
    align-items: center;
    gap: 9px;
    border: 1px solid var(--border);
    border-radius: 7px;
    background: light-dark(var(--bg-elevated), #10242c);
    padding: 9px;
    text-align: start;
  }
  .entity-members img {
    width: 35px;
    height: 40px;
    object-fit: cover;
    border-radius: 4px;
  }
  .entity-members span {
    font-size: 11px;
    line-height: 1.6;
    flex: 1;
  }
  .entity-source {
    padding: 9px 0;
    border-bottom: 1px solid var(--border);
  }
  .entity-source strong {
    font-size: 11px;
    font-weight: 500;
    display: block;
  }
  .entity-source small {
    font-size: 10px;
    display: block;
    margin-top: 3px;
  }
  .entity-inspector .entity-guidance {
    padding: 12px;
    border: 1px solid var(--border);
    border-radius: 7px;
    margin-top: 20px;
    font-size: 11px;
  }
  .entity-parent {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px;
    width: 100%;
    background: light-dark(var(--bg-overlay), #15332f);
    border: 1px solid light-dark(var(--border), #355c52);
    border-radius: 6px;
    font-size: 11px;
    line-height: 1.6;
    text-align: start;
  }
  .entity-inspector .entity-warning {
    color: light-dark(oklch(0.45 0.09 88.8), #d7bd7b);
  }
  .entity-inspector .proposed-content {
    white-space: pre-wrap;
  }
  .studio-v3 .panel-heading {
    min-height: 68px;
  }
  .studio-v3 .panel-heading h2 {
    font-size: 13px;
  }
  .studio-v3 .panel-heading p {
    font-size: 10px;
  }
  .studio-tabs {
    display: flex;
    padding: 4px 12px 0;
    gap: 3px;
    border-bottom: 1px solid var(--border);
  }
  .studio-tabs > button {
    flex: 1;
    background: transparent;
    color: var(--muted);
    padding: 10px 4px;
    border-bottom: 2px solid transparent;
    font-size: 11px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
  }
  .studio-tabs > button.active {
    border-color: var(--teal);
    color: var(--teal);
  }
  .studio-tabs > button > span:not(.status-dot) {
    font-size: 8px;
    padding: 1px 4px;
    border-radius: 4px;
    background: light-dark(var(--bg-overlay), #22453e);
  }
  .studio-body {
    padding: 13px;
    max-height: calc(100dvh - 220px);
    overflow-y: auto;
  }
  .runtime-disclosure {
    font-size: 10px;
    line-height: 1.7;
    padding: 10px;
    border: 1px solid light-dark(var(--border), #41504d);
    background: light-dark(var(--bg-overlay), #1d2c2b);
    border-radius: 7px;
    color: var(--text-primary);
    display: flex;
    gap: 7px;
  }
  .context-label {
    margin: 15px 0;
  }
  .context-label > span {
    font-size: 8px;
    letter-spacing: 1.2px;
    color: var(--muted);
  }
  .context-label > button {
    display: flex;
    gap: 7px;
    justify-content: space-between;
    align-items: center;
    background: transparent;
    text-align: start;
    width: 100%;
    font-size: 11px;
    line-height: 1.5;
    margin-top: 5px;
    color: var(--text);
  }
  .role-list {
    display: grid;
    gap: 6px;
  }
  .role-list > button {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    background: light-dark(var(--bg-elevated), #0f222c);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 10px;
    text-align: start;
  }
  .role-list > button.chosen {
    border-color: light-dark(oklch(0.62 0.055 181), #45766d);
    background: light-dark(var(--bg-overlay), #18362f);
  }
  .role-icon {
    width: 29px;
    height: 31px;
    border-radius: 7px;
    background: light-dark(var(--bg-overlay), #1b3d3e);
    color: var(--teal);
    display: grid;
    place-items: center;
  }
  .role-list > button > span:nth-child(2) {
    flex: 1;
  }
  .role-list strong {
    font-size: 12px;
    font-weight: 550;
    display: block;
  }
  .role-list small {
    font-size: 9px;
    color: var(--muted);
    display: block;
    margin-top: 4px;
  }
  .agent-description {
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 12px;
    margin-top: 12px;
  }
  .agent-description h3,
  .skill-group > h3,
  .section-heading h3 {
    font-size: 12px;
    font-weight: 600;
  }
  .agent-description p {
    font-size: 11px;
    line-height: 1.7;
    color: var(--muted);
    margin: 8px 0 12px;
  }
  .agent-description .button {
    font-size: 11px;
    gap: 10px;
  }
  .handoff-actions {
    display: flex;
    gap: 7px;
    flex-wrap: wrap;
    margin-top: 12px;
  }
  .handoff-actions .button {
    font-size: 10px;
    flex: 1;
    min-width: 95px;
  }
  .skill-group {
    margin: 18px 0;
  }
  .skill-group > h3 {
    letter-spacing: 0.5px;
    color: var(--teal);
    margin-bottom: 9px;
  }
  .skill-row {
    padding: 12px 0;
    border-bottom: 1px solid var(--border);
  }
  .skill-row > div {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    justify-content: space-between;
  }
  .skill-row strong {
    font-size: 12px;
    font-weight: 550;
  }
  .skill-row > div > span {
    font-size: 9px;
    color: light-dark(oklch(0.45 0.073 93.3), #c4b47f);
    max-width: 96px;
    text-align: end;
  }
  .skill-row > div > span.running {
    color: var(--teal);
  }
  .skill-row p {
    font-size: 11px;
    line-height: 1.6;
    color: var(--muted);
    margin: 7px 0;
  }
  .skill-row small {
    font-size: 9px;
    line-height: 1.6;
    color: var(--muted);
    display: block;
  }
  .skill-row .button {
    font-size: 10px;
    margin-top: 8px;
    gap: 8px;
  }
  .section-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 17px 0 10px;
  }
  .section-heading > span {
    font-size: 10px;
    color: var(--muted);
  }
  .run-card,
  .proposal-card {
    padding: 12px;
    border: 1px solid var(--border);
    border-radius: 8px;
    margin-bottom: 10px;
    background: light-dark(var(--bg-elevated), #10232d);
  }
  .run-card > div,
  .proposal-card > div:first-child {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .run-card strong {
    font-size: 12px;
  }
  .run-card > small,
  .proposal-card > small {
    display: block;
    font-size: 9px;
    line-height: 1.6;
    color: var(--muted);
    margin: 7px 0;
  }
  .run-card progress {
    width: 100%;
    height: 5px;
    accent-color: var(--teal);
    margin-top: 4px;
  }
  .run-progress {
    display: block;
    text-align: end;
    color: var(--muted);
    font-size: 8px;
    margin-top: 4px;
  }
  .run-card p,
  .proposal-card > p {
    font-size: 10px;
    line-height: 1.6;
    color: var(--muted);
    margin: 8px 0;
  }
  .run-card p.run-error {
    color: light-dark(oklch(0.45 0.082 16.3), #e7a2a5);
  }
  .run-card .button,
  .run-card .text-button {
    margin-top: 9px;
    font-size: 10px;
  }
  .proposal-card .proposed-field {
    border-inline-start: 2px solid light-dark(oklch(0.62 0.06 174.4), #46796b);
    padding-inline-start: 9px;
    margin: 10px 0;
  }
  .proposed-field > strong {
    text-transform: capitalize;
    color: var(--teal);
    font-size: 9px;
  }
  .proposed-field > p {
    font-size: 11px;
    line-height: 1.65;
    white-space: pre-wrap;
    margin-top: 4px;
    overflow-wrap: anywhere;
  }
  .proposal-card p.stale-message {
    color: light-dark(oklch(0.45 0.09 88.8), #d7bd7b);
  }
  .proposal-actions {
    display: flex;
    gap: 6px;
    margin-top: 12px;
  }
  .proposal-actions .button {
    font-size: 10px;
  }
  .section-copy {
    font-size: 11px;
    line-height: 1.7;
    color: var(--muted);
  }
  .direction-card {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 10px 0;
    border-bottom: 1px solid var(--border);
  }
  .direction-card > img {
    width: 38px;
    height: 44px;
    border-radius: 5px;
    object-fit: cover;
  }
  .direction-card > div {
    flex: 1;
  }
  .direction-card strong {
    font-size: 11px;
    line-height: 1.5;
    display: block;
    font-weight: 500;
  }
  .direction-card small {
    font-size: 9px;
    line-height: 1.5;
    color: var(--muted);
    display: block;
    margin-top: 4px;
  }
  .direction-card > .icon-button {
    width: 23px;
  }
  @media (max-width: 1400px) {
    .studio-body {
      max-height: none;
    }
    .role-list {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .handoff-actions .button {
      flex: 0 1 auto;
    }
    .studio-tabs {
      max-width: 500px;
    }
    .runtime-disclosure {
      max-width: 680px;
    }
  }
  @media (max-width: 760px) {
    .role-list {
      grid-template-columns: 1fr;
    }
    .studio-v3 .panel-heading h2 {
      font-size: 13px;
    }
  }
</style>
