<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { timelineStages } from '$lib/data/ideas.mock';
  import { imagePath, type Idea, type IdeaPhase } from '$lib/types/ideas';
  let {
    ideas,
    selectedId,
    scoped = false,
    onselect,
    taskChecks = {},
    ontaskchange,
    onoperation,
  }: {
    ideas: Idea[];
    selectedId: string;
    scoped?: boolean;
    onselect: (idea: Idea, source?: HTMLElement | null) => void;
    taskChecks?: Record<string, boolean>;
    ontaskchange?: (id: string, checked: boolean) => void;
    onoperation?: (skillId: string, idea: Idea) => void;
  } = $props();
  let scale = $state('Week');
  let stageFilter = $state('all');
  let dependencyStage = $state<IdeaPhase | null>(null);
  let stages = $derived(
    timelineStages.filter((stage) => stageFilter === 'all' || stage.id === stageFilter),
  );
  let selectedIdea = $derived(ideas.find((idea) => idea.id === selectedId));
  let inspectedStage = $derived(timelineStages.find((stage) => stage.id === dependencyStage));
  const operations = [
    ['idea-expansion', 'Expand'],
    ['story-angle-selector', 'Improve angle'],
    ['idea-quality-filter', 'Evaluate'],
    ['weak-idea-repair', 'Repair'],
    ['idea-expansion', 'Supporting ideas'],
    ['research-brief', 'Research brief'],
  ];
  function checkTask(id: string, checked: boolean) {
    taskChecks = { ...taskChecks, [id]: checked };
    ontaskchange?.(id, checked);
  }
</script>

<section class="timeline-view">
  <div class="view-intro">
    <div>
      <h2>Idea development timeline</h2>
      <p>Explore, develop, refine, and approve ideas for Research.</p>
    </div>
    <div class="timeline-controls">
      <select class="compact-select" aria-label="Filter timeline by stage" bind:value={stageFilter}
        ><option value="all">All stages</option>{#each timelineStages as stage (stage.id)}<option
            value={stage.id}>{stage.label}</option
          >{/each}</select
      >
      <div class="segmented-control" aria-label="Timeline presentation">
        {#each ['Day', 'Week', 'Roadmap'] as item}<button
            class:active={scale === item}
            aria-pressed={scale === item}
            onclick={() => (scale = item)}>{item}</button
          >{/each}
      </div>
    </div>
  </div>
  <p class="timeline-disclosure">
    <span class="demo-badge">DEMO</span> Illustrative schedule · Idea milestones are separate from project
    production stages.
  </p>
  {#if selectedIdea}<div class="timeline-selection">
      <span><Icon name="bulb" size={14} /><strong>{selectedIdea.title}</strong></span
      >{#if onoperation}<div>
          {#each operations as [skillId, label], index (index)}<button
              class="button"
              onclick={() => onoperation?.(skillId, selectedIdea)}>{label}</button
            >{/each}
        </div>{/if}
    </div>{/if}
  <div class="timeline-scroll">
    <div
      class="timeline-grid"
      class:day-scale={scale === 'Day'}
      class:roadmap-scale={scale === 'Roadmap'}
      style:grid-template-columns={`113px repeat(${stages.length}, minmax(${scale === 'Day' ? 190 : scale === 'Roadmap' ? 125 : 150}px, 1fr))`}
      style:min-width={`${113 + stages.length * (scale === 'Day' ? 198 : scale === 'Roadmap' ? 133 : 158)}px`}
    >
      <div class="timeline-row-label timeline-corner">
        <Icon name="calendar" size={15} /><span>ILLUSTRATIVE PLAN</span>
      </div>
      {#each stages as stage (stage.id)}<div
          class="timeline-stage"
          style:--stage-color={stage.color}
        >
          <span>{timelineStages.indexOf(stage) + 1}</span>
          <div>
            <strong>{stage.label}</strong><small
              >{scale === 'Roadmap' ? 'Development milestone' : stage.date}</small
            >
          </div>
        </div>{/each}
      <div class="timeline-row-label">
        <Icon name="bulb" size={16} />
        <div>
          Main ideas<small
            >{ideas.filter((idea) => stageFilter === 'all' || idea.phase === stageFilter).length} ideas</small
          >
        </div>
      </div>
      {#each stages as stage (stage.id)}<div
          class="timeline-cell main-ideas-cell"
          style:--stage-color={stage.color}
        >
          {#each ideas.filter((idea) => idea.phase === stage.id) as idea (idea.id)}<button
              class="timeline-idea"
              class:selected={selectedId === idea.id}
              data-ctx-id={idea.id}
              data-shared-hero={idea.id}
              aria-pressed={selectedId === idea.id}
              onclick={(event) => onselect(idea, event.currentTarget)}
              ><span data-shared-title>{idea.title}</span>{#if !scoped}<img
                  src={imagePath(idea.image)}
                  alt=""
                />{/if}<small><Icon name="camera" size={11} />{idea.shots} estimated shots</small
              ></button
            >{:else}<span class="timeline-empty">No matching ideas</span>{/each}
        </div>{/each}
      <div class="timeline-row-label">
        <Icon name="network" size={16} />
        <div>Supporting ideas<small>Illustrative prompts</small></div>
      </div>
      {#each stages as stage (stage.id)}<div
          class="timeline-cell supporting-cell"
          style:--stage-color={stage.color}
        >
          <Icon name="layers" size={13} /><span>{stage.supporting}</span>
        </div>{/each}
      <div class="timeline-row-label">
        <Icon name="image" size={16} />
        <div>Visual references<small>Project thumbnails</small></div>
      </div>
      {#each stages as stage (stage.id)}<div class="timeline-cell timeline-references">
          {#if scoped}
            <span class="timeline-empty">No linked visuals</span>
          {:else}
            {#each ideas
              .filter((idea) => idea.phase === stage.id)
              .slice(0, 3) as idea (idea.id)}<button
                aria-label={`Inspect reference for ${idea.title}`}
                onclick={() => onselect(idea)}
                ><img src={imagePath(idea.image)} alt={idea.title} /></button
              >{:else}<span class="timeline-empty">No linked visuals</span>{/each}
          {/if}
        </div>{/each}
      <div class="timeline-row-label">
        <Icon name="warning" size={16} />
        <div>Key questions<small>Editorial prompts</small></div>
      </div>
      {#each stages as stage (stage.id)}<div
          class="timeline-cell question-cell"
          style:--stage-color={stage.color}
        >
          <Icon name="message" size={12} />
          <p>{stage.question}</p>
        </div>{/each}
      <div class="timeline-row-label">
        <Icon name="clipboard" size={16} />
        <div>Tasks & actions<small>Saved with this workspace</small></div>
      </div>
      {#each stages as stage (stage.id)}<div class="timeline-cell task-cell">
          {#each stage.tasks as task, index (task)}<label
              ><input
                type="checkbox"
                checked={Boolean(taskChecks[`${stage.id}-${index}`])}
                onchange={(event) => checkTask(`${stage.id}-${index}`, event.currentTarget.checked)}
              /><span>{task}</span></label
            >{/each}
        </div>{/each}
    </div>
  </div>
  <div class="dependency-section">
    <div class="dependency-heading">
      <h3><Icon name="workflow" size={16} />Idea dependencies & flow</h3>
      <span class="tiny muted">Suggested editorial order · Select a milestone to inspect</span>
    </div>
    <div class="dependency-flow">
      {#each timelineStages as stage, index (stage.id)}{@const members = ideas.filter(
          (idea) => idea.phase === stage.id,
        )}<button
          class="dependency-node"
          class:dependency-selected={dependencyStage === stage.id}
          aria-pressed={dependencyStage === stage.id}
          style:--stage-color={stage.color}
          onclick={() => (dependencyStage = dependencyStage === stage.id ? null : stage.id)}
          ><span>{String(index + 1).padStart(2, '0')}</span>
          <div>
            <strong>{stage.label}</strong><small
              >{members.length} ideas · {members.reduce((sum, idea) => sum + idea.shots, 0)} estimated
              shots</small
            >
          </div></button
        >{#if index < timelineStages.length - 1}<Icon
            name="arrow"
            size={14}
            class="dependency-arrow"
          />{/if}{/each}
    </div>
    {#if inspectedStage}<div class="dependency-detail">
        <strong>{inspectedStage.label}</strong>
        <p>
          {inspectedStage.id === 'ready'
            ? 'Editorial approval and source review are required before Research handoff. This milestone does not mark research or script work complete.'
            : `Suggested prerequisite: ${timelineStages.indexOf(inspectedStage) > 0 ? timelineStages[timelineStages.indexOf(inspectedStage) - 1].label.toLowerCase() : 'a captured idea and a clear learning question'}. Review the questions and tasks before advancing.`}
        </p>
        <div>
          {#each ideas.filter((idea) => idea.phase === inspectedStage.id) as idea (idea.id)}<button
              class="button"
              onclick={() => onselect(idea)}>{idea.title}</button
            >{:else}<span class="muted">No matching ideas in this milestone.</span>{/each}
        </div>
      </div>{/if}
  </div>
</section>

<style>
  .timeline-controls {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
  }
  .timeline-disclosure {
    padding: 0 17px 12px;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 10px;
    line-height: 1.6;
    color: var(--text-muted, light-dark(var(--text-muted), #829aa9));
  }
  .timeline-selection {
    margin: 0 15px 15px;
    padding: 11px;
    border: 1px solid var(--line);
    border-radius: 7px;
    background: light-dark(var(--bg-overlay), #122731);
    display: grid;
    gap: 10px;
  }
  .timeline-selection > span {
    display: flex;
    gap: 7px;
    align-items: flex-start;
    font-size: 11px;
    color: var(--text-primary);
  }
  .timeline-selection strong {
    font-weight: 500;
    line-height: 1.6;
  }
  .timeline-selection > div {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
  }
  .timeline-selection .button {
    font-size: 10px;
    padding: 6px 8px;
  }
  .timeline-stage strong {
    white-space: normal;
    font-size: 11px;
  }
  .timeline-stage small {
    font-size: 9px;
  }
  .timeline-idea > small {
    font-size: 9px;
  }
  .timeline-row-label {
    font-size: 11px;
  }
  .timeline-row-label small {
    font-size: 9px;
    line-height: 1.5;
  }
  .supporting-cell {
    font-size: 11px;
  }
  .question-cell > p {
    font-size: 11px;
  }
  .task-cell label {
    font-size: 10px;
    gap: 6px;
    line-height: 1.5;
  }
  .task-cell input {
    height: 12px;
    width: 12px;
  }
  .timeline-empty {
    font-size: 10px;
  }
  .dependency-heading {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
  .dependency-node {
    text-align: start;
    color: inherit;
  }
  .dependency-node strong {
    font-size: 10px;
    white-space: normal;
  }
  .dependency-node small {
    font-size: 8px;
  }
  .dependency-selected {
    box-shadow: inset 0 0 0 1px var(--stage-color);
  }
  .dependency-detail {
    padding: 12px;
    margin-top: 12px;
    border: 1px solid var(--line);
    border-radius: 6px;
    font-size: 11px;
    line-height: 1.7;
  }
  .dependency-detail strong {
    font-size: 12px;
  }
  .dependency-detail p {
    margin: 6px 0 10px;
    color: var(--text-muted);
  }
  .dependency-detail > div {
    display: flex;
    gap: 7px;
    flex-wrap: wrap;
  }
  .dependency-detail .button {
    font-size: 10px;
    max-width: 100%;
    white-space: normal;
    text-align: start;
  }
  @media (max-width: 760px) {
    .timeline-controls {
      margin-top: 12px;
    }
    .timeline-controls .segmented-control {
      margin-top: 0;
    }
    .timeline-disclosure {
      flex-wrap: wrap;
      padding: 0 12px 10px;
    }
    .timeline-selection {
      margin: 0 10px 12px;
    }
    .timeline-row-label {
      font-size: 10px;
    }
  }
</style>
