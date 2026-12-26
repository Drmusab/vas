<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { phaseNames, researchPhases } from '$lib/research/events';
  import type { ResearchStore } from '$lib/research/research.state.svelte';
  import type { ResearchRequest, SearchMode } from '$lib/research/models';
  let { store }: { store: ResearchStore } = $props();
  let plannerOpen = $state(false);
  let objective = $state('');
  let mode = $state<SearchMode>('Local');
  let depth = $state<ResearchRequest['depth']>('standard');
  let scenario = $state<ResearchRequest['scenario']>('review');
  let timeoutMs = $state(30000);
  let maxSources = $state(20);
  let maxParallel = $state(2);
  let capabilities = $state('read-selected-project');
  let sourceIds = $state<string[]>([]);
  let questionIds = $state<string[]>([]);
  let skillToAdd = $state('');
  let eventFilter = $state('');
  let creating = $state(false);
  $effect(() => {
    objective = store.project.objective;
    sourceIds = store.sources.filter((source) => source.collected).map((source) => source.id);
    questionIds = store.questions.map((question) => question.id);
  });
  let run = $derived(store.selectedRun);
  let events = $derived(run ? store.runEvents(run.id) : []);
  let outputs = $derived(
    run ? store.findings.filter((finding) => run.outputIds.includes(finding.id)) : [],
  );
  let outputClaimIds = $derived([...new Set(outputs.flatMap((finding) => finding.claimIds))]);
  let completedStages = $derived(
    run ? researchPhases.filter((phase) => run.stages[phase] === 'complete').length : 0,
  );
  let runReviews = $derived(
    run
      ? store.reviews.filter((review) => review.kind === 'run' && review.entityId === run.id)
      : [],
  );
  function toggleAgent(id: string) {
    store.selectedAgentIds = store.selectedAgentIds.includes(id)
      ? store.selectedAgentIds.filter((value) => value !== id)
      : [...store.selectedAgentIds, id];
  }
  async function create() {
    if (
      !objective.trim() ||
      !Number.isSafeInteger(timeoutMs) ||
      timeoutMs < 1000 ||
      !Number.isSafeInteger(maxSources) ||
      maxSources < 1 ||
      !Number.isSafeInteger(maxParallel) ||
      maxParallel < 1
    ) {
      store.notify(
        'Add an objective and positive resource declarations; timeout must be at least 1000 ms.',
      );
      return;
    }
    creating = true;
    try {
      await store.createRun({
        objective: objective.trim(),
        mode,
        depth,
        scenario,
        sourceIds: [...sourceIds],
        questionIds: [...questionIds],
        skillIds: [...store.data.selectedSkillIds],
        agentIds: [...store.selectedAgentIds],
        budget: {
          timeoutMs,
          maxSources,
          maxParallel,
          tokenBudget: null,
          costLimit: null,
          capabilities: [
            ...new Set(
              capabilities
                .split(',')
                .map((value) => value.trim())
                .filter(Boolean),
            ),
          ],
          enforced: false,
        },
      });
      plannerOpen = false;
    } finally {
      creating = false;
    }
  }
</script>

<section class="research-runs" aria-label="Research Run Manager">
  <header class="runs-heading">
    <div>
      <span class="eyebrow">DETERMINISTIC LOCAL WORKFLOWS</span>
      <h2>Plan, inspect, and replay research runs</h2>
      <p>Each advance records one ordered event. No provider, model, or skill script runs.</p>
    </div>
    <button
      class="button primary"
      aria-expanded={plannerOpen}
      onclick={() => (plannerOpen = !plannerOpen)}
      ><Icon name="plus" size={15} />{plannerOpen ? 'Close planner' : 'Plan mock run'}</button
    >
  </header>
  {#if plannerOpen}
    <form
      class="panel run-planner"
      onsubmit={(event) => {
        event.preventDefault();
        void create();
      }}
    >
      <h3>Mock run request</h3>
      <label class="field"
        >Research objective<textarea rows="3" bind:value={objective} required></textarea></label
      >
      <div class="form-grid">
        <label class="field"
          >Search mode<select bind:value={mode}
            ><option>Local</option><option>Web</option><option>Academic</option></select
          ></label
        ><label class="field"
          >Depth<select bind:value={depth}
            ><option value="quick">Quick</option><option value="standard">Standard</option><option
              value="deep">Deep</option
            ></select
          ></label
        ><label class="field"
          >Demonstration scenario<select
            aria-label="Run demonstration scenario"
            bind:value={scenario}
            ><option value="complete">Complete progression</option><option value="review"
              >Request review at Verify</option
            ><option value="blocked">Block at Discover</option><option value="failure"
              >Fail at Extract</option
            ></select
          ></label
        >
      </div>
      <div class="planning-columns">
        <fieldset>
          <legend>Questions</legend>{#each store.questions as question (question.id)}<label
              class="check-label"
              ><input type="checkbox" value={question.id} bind:group={questionIds} /><span
                >{question.text}<small>{question.id}</small></span
              ></label
            >{/each}
        </fieldset>
        <fieldset>
          <legend>Source inputs</legend>{#each store.sources as source (source.id)}<label
              class="check-label"
              ><input type="checkbox" value={source.id} bind:group={sourceIds} /><span
                >{source.title}<small>{source.id} · illustrative</small></span
              ></label
            >{/each}
        </fieldset>
      </div>
      <fieldset>
        <legend>Configured agents · disconnected</legend>
        <div class="agent-options">
          {#each store.data.agents as agent (agent.id)}<label class="check-label"
              ><input
                type="checkbox"
                checked={store.selectedAgentIds.includes(agent.id)}
                onchange={() => toggleAgent(agent.id)}
              /><span
                >{agent.name}<small
                  >{agent.id} · {agent.configured ? 'configured' : 'not configured'}</small
                ></span
              ></label
            >{/each}
        </div>
      </fieldset>
      <fieldset>
        <legend>Selected skills · plans only</legend>
        <div class="selected-skill-list">
          {#each store.selectedSkills as skill (skill.id)}<label class="check-label"
              ><input type="checkbox" checked onchange={() => store.selectSkill(skill.id)} /><span
                >{skill.name}<small>{skill.id} · {skill.manifest.executableStatus}</small></span
              ></label
            >{:else}<p>
              No skills selected. A run can demonstrate the event lifecycle without executing
              skills.
            </p>{/each}
        </div>
        <div class="add-skill">
          <label class="field"
            >Add a registry capability<select
              aria-label="Add skill to run plan"
              bind:value={skillToAdd}
              ><option value="">Choose a skill</option
              >{#each store.skills.filter((skill) => !store.data.selectedSkillIds.includes(skill.id)) as skill (skill.id)}<option
                  value={skill.id}>{skill.name}</option
                >{/each}</select
            ></label
          ><button
            class="button"
            type="button"
            disabled={!skillToAdd}
            onclick={() => {
              store.selectSkill(skillToAdd);
              skillToAdd = '';
            }}>Add to plan</button
          >
        </div>
      </fieldset>
      <fieldset>
        <legend>Declared resource and capability requirements</legend>
        <div class="form-grid">
          <label class="field"
            >Timeout (ms)<input
              type="number"
              min="1000"
              step="1000"
              bind:value={timeoutMs}
            /></label
          ><label class="field"
            >Maximum sources<input type="number" min="1" bind:value={maxSources} /></label
          ><label class="field"
            >Parallel tasks<input type="number" min="1" bind:value={maxParallel} /></label
          >
        </div>
        <label class="field"
          >Capability declarations (comma separated)<input bind:value={capabilities} /></label
        >
        <p class="muted-copy">
          Declarations are stored for inspection. Gate A does not enforce permissions or resource
          limits. Token and cost budgets are unknown; no charge is calculated.
        </p>
      </fieldset>
      <footer>
        <span>Project {store.projectId} · lens {store.lens}</span><button
          class="button primary"
          type="submit"
          disabled={creating}>{creating ? 'Creating local plan…' : 'Create mock run'}</button
        >
      </footer>
    </form>
  {/if}
  <div class="runs-layout">
    <aside class="panel run-list" aria-label="Project research runs">
      <header>
        <h3>Run history</h3>
        <span>{store.runs.length}</span>
      </header>
      {#each [...store.runs].reverse() as item (item.id)}<button
          class:selected={item.id === store.selectedRunId}
          aria-pressed={item.id === store.selectedRunId}
          onclick={() => store.selectRun(item.id)}
          ><span
            class="run-state"
            class:problem={['failed', 'blocked', 'needs-review'].includes(item.status)}
            >{item.status}</span
          ><strong>{item.objective}</strong><small>{item.id}</small><span
            >{phaseNames[item.phase]} · event {item.lastSequence}</span
          ></button
        >{:else}<p class="muted-copy">
          No runs for this project. Create a mock plan to inspect the lifecycle.
        </p>{/each}
    </aside>
    {#if run}
      <section class="panel run-inspector" aria-label="Selected research run">
        <header class="inspector-heading">
          <div>
            <span class="eyebrow">MOCK RUN · {run.request.scenario} SCENARIO</span>
            <h3>{run.objective}</h3>
            <p>{run.id}</p>
          </div>
          <span
            class="run-state"
            class:problem={['failed', 'blocked', 'needs-review'].includes(run.status)}
            >{run.status}</span
          >
        </header>
        <div class="run-context">
          <span>Project <strong>{store.project.title}</strong></span><span
            >Mode <strong>{run.request.mode} · {run.request.depth}</strong></span
          ><span>Journal <strong>sequence {run.lastSequence}</strong></span>
        </div>
        <div class="stage-scroll">
          <ol class="run-stages" aria-label="Research phase state">
            {#each researchPhases as phase, index (phase)}<li
                class:current={run.phase === phase}
                class:complete={run.stages[phase] === 'complete'}
                class:blocked={run.stages[phase] === 'blocked'}
              >
                <span>{index + 1}</span><strong>{phaseNames[phase]}</strong><small
                  >{run.stages[phase]}</small
                >
              </li>{/each}
          </ol>
        </div>
        <div class="run-progress">
          <progress aria-label="Completed research phases" value={completedStages} max={7}
          ></progress><span>{completedStages} / 7 phases complete</span>
        </div>
        <div class="run-controls">
          <button
            class="button primary"
            disabled={run.status !== 'running'}
            onclick={() => store.advanceRun(run.id)}
            ><Icon name="play" size={14} />Advance mock event</button
          >{#if run.status === 'needs-review' || run.status === 'blocked'}<button
              class="button"
              onclick={() => void store.resolveRunReview(run.id)}
              >Acknowledge demo continuation</button
            >{/if}<button
            class="button"
            disabled={['completed', 'cancelled', 'failed'].includes(run.status)}
            onclick={() => void store.cancelRun(run.id)}>Cancel run</button
          ><button class="button" onclick={() => store.replayRun(run.id)}
            ><Icon name="refresh" size={13} />Replay journal</button
          ><button class="button" onclick={() => void store.resyncRun(run.id)}>Resynchronize</button
          >
        </div>
        {#if run.status === 'needs-review' || run.status === 'blocked'}<div class="review-callout">
            <Icon name="warning" size={17} />
            <p>
              Review the warnings below before continuing this simulation. Acknowledgment does not
              verify claims, connect a provider, or approve a production handoff.
            </p>
          </div>{/if}
        {#if run.status === 'cancelled'}<p class="muted-copy inset">
            This simulation was cancelled. Prior events are retained; further progression is
            disabled.
          </p>{:else if run.status === 'failed'}<p class="failure-copy inset">
            The selected failure scenario stopped this simulation. Inspect the event journal and
            create a new plan to try another scenario.
          </p>{/if}
        <div class="run-detail-grid">
          <section>
            <h4>Sources in this request · {run.request.sourceIds.length}</h4>
            {#each run.request.sourceIds as id (id)}{@const source = store.sources.find(
                (item) => item.id === id,
              )}<button
                class="record-link"
                onclick={() => {
                  store.selectSource(id);
                  store.navigate('evidence');
                }}><span>{source?.title ?? id}</span><small>{id}</small></button
              >{:else}<p>No source inputs declared.</p>{/each}
            <h4>Questions</h4>
            {#each run.request.questionIds as id (id)}<p>
                {store.questions.find((item) => item.id === id)?.text ?? id}<small class="record-id"
                  >{id}</small
                >
              </p>{/each}
          </section>
          <section>
            <h4>Agent assignments</h4>
            {#each run.request.agentIds as id (id)}<p>
                {store.data.agents.find((item) => item.id === id)?.name ?? id}<small
                  class="record-id">{id} · disconnected</small
                >
              </p>{:else}<p>No agents assigned.</p>{/each}
            <h4>Skill execution plans</h4>
            {#each run.request.skillIds as id (id)}<p>
                {store.skills.find((item) => item.id === id)?.name ?? id}<small class="record-id"
                  >{id} · no execution</small
                >
              </p>{:else}<p>No skills selected.</p>{/each}
          </section>
        </div>
        <section class="run-section">
          <h4>Warnings and review requirements</h4>
          <ul>
            {#each run.warnings as warning, index (index)}<li>{warning}</li>{/each}
          </ul>
          {#each runReviews as review (review.id)}<div class="review-record">
              <span class="tag">{review.status}</span>
              <p>{review.title}<small class="record-id">{review.id}</small></p>
              <p>{review.rationale}</p>
            </div>{/each}
        </section>
        <section class="run-section">
          <h4>Referenced findings · {outputs.length}</h4>
          <p>
            Completion references existing fixture findings. No new claims were automatically
            verified.
          </p>
          {#each outputs as finding (finding.id)}<button
              class="record-link"
              onclick={() => {
                store.selectFinding(finding.id);
                store.navigate('synthesis');
              }}
              ><span>{finding.title}</span><small>{finding.id} · {finding.reviewStatus}</small
              ></button
            >{:else}<p>No output references yet.</p>{/each}
          <h4>Claims linked through outputs · {outputClaimIds.length}</h4>
          {#each outputClaimIds as id (id)}<button
              class="record-link"
              onclick={() => {
                store.selectClaim(id);
                store.navigate('evidence');
              }}
              ><span>{store.claims.find((claim) => claim.id === id)?.text ?? id}</span><small
                >{id}</small
              ></button
            >{/each}
        </section>
        <details class="run-section">
          <summary>Declared budget, capabilities, and request</summary>
          <p>Not enforced in Gate A. Cost and token usage are unknown.</p>
          <pre>{JSON.stringify(run.request, null, 2)}</pre>
        </details>
        <section class="run-section">
          <div class="event-heading">
            <h4>Event journal · {events.length}</h4>
            <label class="field"
              >Filter events<input
                aria-label="Filter run events"
                placeholder="Type or sequence…"
                bind:value={eventFilter}
              /></label
            >
          </div>
          <p>
            Replay rebuilds this run from its canonical journal. Resynchronization reapplies events
            idempotently; duplicate IDs do not duplicate results.
          </p>
          <ol class="event-journal">
            {#each events.filter((event) => `${event.type} ${event.sequence} ${event.eventId}`
                .toLowerCase()
                .includes(eventFilter.toLowerCase())) as event (event.eventId)}<li>
                <span class="event-sequence">{event.sequence}</span>
                <div>
                  <strong>{event.type}</strong><small>{event.eventId}</small><time
                    datetime={event.emittedAt}>{event.emittedAt}</time
                  >
                  <details>
                    <summary>Event payload · schema v{event.schemaVersion}</summary>
                    <pre>{JSON.stringify(event.data, null, 2)}</pre>
                  </details>
                </div>
              </li>{:else}<li>No matching events.</li>{/each}
          </ol>
        </section>
        <section class="run-section">
          <h4>Project research gaps</h4>
          {#each store.gaps.filter((gap) => gap.status === 'open') as gap (gap.id)}<p>
              {gap.title}<small class="record-id">{gap.id} · {gap.kind}</small>
            </p>{:else}<p>No open gaps recorded.</p>{/each}
        </section>
      </section>
    {:else}<section class="panel empty-state">
        <Icon name="workflow" size={30} /><strong>Select a run</strong>
        <p>The inspector preserves its request, stage state, and event history.</p>
      </section>{/if}
  </div>
</section>

<style>
  .research-runs {
    min-width: 0;
  }
  .runs-heading {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 18px;
    margin-bottom: 19px;
  }
  .runs-heading h2 {
    font-size: 21px;
    line-height: 1.4;
    margin: 7px 0;
  }
  .runs-heading p,
  .muted-copy {
    font-size: 12px;
    line-height: 1.7;
    color: var(--muted);
  }
  .runs-heading > .button {
    flex-shrink: 0;
  }
  .runs-layout {
    display: grid;
    grid-template-columns: 230px minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .run-list {
    overflow: hidden;
  }
  .run-list > header {
    display: flex;
    justify-content: space-between;
    padding: 15px;
    border-bottom: 1px solid var(--border);
    font-size: 12px;
  }
  .run-list > header h3 {
    font-size: 13px;
  }
  .run-list > button {
    display: block;
    width: 100%;
    text-align: start;
    background: transparent;
    padding: 14px;
    border-bottom: 1px solid var(--border);
  }
  .run-list > button.selected {
    background: #183932;
    border-inline-start: 2px solid var(--teal);
  }
  .run-list strong {
    font-size: 12px;
    line-height: 1.65;
    display: block;
    margin: 7px 0;
  }
  .run-list small {
    font-size: 9px;
    color: var(--muted);
    overflow-wrap: anywhere;
    display: block;
    margin: 4px 0;
  }
  .run-list > button > span:last-child {
    font-size: 10px;
    color: var(--muted);
  }
  .run-state {
    display: inline-flex;
    padding: 4px 7px;
    border-radius: 5px;
    border: 1px solid #365c50;
    background: #1c3b33;
    color: #9bd8c1;
    font-size: 10px;
    white-space: nowrap;
  }
  .run-state.problem {
    border-color: #665c3d;
    background: #382f20;
    color: #dac386;
  }
  .run-inspector {
    min-width: 0;
    overflow: hidden;
  }
  .inspector-heading {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 16px;
    padding: 20px;
    border-bottom: 1px solid var(--border);
  }
  .inspector-heading h3 {
    font-size: 17px;
    line-height: 1.55;
    margin: 8px 0;
  }
  .inspector-heading p {
    font-size: 10px;
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .run-context {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 22px;
    padding: 15px 20px;
    font-size: 10px;
    color: var(--muted);
  }
  .run-context strong {
    display: block;
    font-size: 12px;
    font-weight: 500;
    color: var(--text);
    margin-top: 5px;
  }
  .stage-scroll {
    overflow: auto;
    padding: 2px 20px 12px;
  }
  .run-stages {
    list-style: none;
    display: grid;
    grid-template-columns: repeat(7, minmax(82px, 1fr));
    gap: 7px;
    padding: 0;
    margin: 0;
    min-width: 600px;
  }
  .run-stages li {
    background: #0e2029;
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 10px 8px;
    display: grid;
    gap: 7px;
  }
  .run-stages li > span {
    font-size: 10px;
    color: var(--muted);
  }
  .run-stages strong {
    font-size: 11px;
  }
  .run-stages small {
    font-size: 9px;
    color: var(--muted);
  }
  .run-stages li.current {
    border-color: #497c70;
    background: #17372f;
  }
  .run-stages li.complete {
    border-color: #355c4a;
  }
  .run-stages li.blocked {
    border-color: #8a6f35;
    background: #342e20;
  }
  .run-progress {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 20px 16px;
  }
  .run-progress progress {
    flex: 1;
    height: 5px;
    accent-color: var(--teal);
  }
  .run-progress span {
    font-size: 10px;
    color: var(--muted);
    white-space: nowrap;
  }
  .run-controls {
    display: flex;
    gap: 7px;
    flex-wrap: wrap;
    padding: 0 20px 18px;
  }
  .run-controls .button {
    font-size: 10px;
  }
  .review-callout {
    display: flex;
    align-items: start;
    gap: 9px;
    background: #302d22;
    border: 1px solid #655b37;
    padding: 13px;
    margin: 0 20px 15px;
    border-radius: 7px;
    color: #d8c58a;
    font-size: 11px;
    line-height: 1.7;
  }
  .run-detail-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    border-top: 1px solid var(--border);
  }
  .run-detail-grid > section {
    min-width: 0;
    padding: 18px 20px;
  }
  .run-detail-grid > section + section {
    border-inline-start: 1px solid var(--border);
  }
  h4 {
    font-size: 11px;
    color: #b9d4d6;
    margin: 0 0 12px;
  }
  h4:not(:first-child) {
    margin-top: 21px;
  }
  .run-detail-grid p,
  .run-section p {
    font-size: 12px;
    line-height: 1.7;
    color: var(--muted);
    margin: 9px 0;
    overflow-wrap: anywhere;
  }
  .record-id {
    display: block;
    font-size: 9px;
    color: var(--muted);
    line-height: 1.6;
    margin-top: 4px;
    overflow-wrap: anywhere;
  }
  .record-link {
    background: #0d2029;
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 10px;
    text-align: start;
    width: 100%;
    margin-bottom: 7px;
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
    margin-top: 4px;
    overflow-wrap: anywhere;
  }
  .run-section {
    padding: 19px 20px;
    border-top: 1px solid var(--border);
  }
  .run-section ul {
    padding-inline-start: 18px;
    margin: 0;
  }
  .run-section li {
    font-size: 11px;
    line-height: 1.8;
    color: var(--muted);
    margin-bottom: 7px;
  }
  .run-section summary {
    font-size: 11px;
    color: var(--teal);
    cursor: pointer;
  }
  .run-section pre {
    font-size: 10px;
    line-height: 1.7;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    max-height: 260px;
    overflow: auto;
    color: var(--muted);
  }
  .review-record {
    border: 1px solid var(--border);
    border-radius: 7px;
    margin-top: 12px;
    padding: 12px;
  }
  .event-heading {
    display: flex;
    gap: 15px;
    align-items: center;
    justify-content: space-between;
  }
  .event-heading > .field {
    width: 180px;
  }
  .event-journal {
    list-style: none;
    padding: 0;
    margin: 15px 0 0;
  }
  .event-journal > li {
    display: flex;
    gap: 11px;
    padding: 12px 0;
    border-bottom: 1px solid var(--border);
  }
  .event-sequence {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    align-self: start;
    width: 26px;
    height: 26px;
    background: #1b3b35;
    color: var(--teal);
    border-radius: 5px;
  }
  .event-journal > li > div {
    min-width: 0;
    flex: 1;
  }
  .event-journal strong {
    font-size: 11px;
    font-weight: 500;
  }
  .event-journal small,
  .event-journal time {
    font-size: 9px;
    display: block;
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .event-journal details {
    margin-top: 7px;
  }
  .inset {
    margin: 0 20px 17px;
  }
  .failure-copy {
    color: #e1a4a4;
    font-size: 12px;
    line-height: 1.7;
  }
  .run-planner {
    padding: 21px;
    margin-bottom: 20px;
  }
  .run-planner h3 {
    font-size: 17px;
    margin-bottom: 15px;
  }
  .field {
    display: grid;
    gap: 7px;
    font-size: 11px;
    color: #b1cad0;
  }
  .field input,
  .field select,
  .field textarea {
    width: 100%;
    background: #0e222c;
    border: 1px solid #34505b;
    padding: 9px;
    border-radius: 6px;
    color: var(--text);
    font-size: 12px;
    line-height: 1.6;
  }
  .field textarea {
    resize: vertical;
  }
  .form-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    margin: 15px 0;
  }
  .planning-columns {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
  }
  .run-planner fieldset {
    border: 1px solid var(--border);
    border-radius: 7px;
    margin: 13px 0;
    padding: 13px;
    min-width: 0;
  }
  .run-planner legend {
    font-size: 11px;
    padding: 0 5px;
    color: #acc8cd;
  }
  .check-label {
    display: flex;
    gap: 9px;
    align-items: start;
    font-size: 11px;
    line-height: 1.7;
    margin: 8px 0;
  }
  .check-label input {
    accent-color: var(--teal);
    margin-top: 4px;
  }
  .check-label small {
    font-size: 9px;
    display: block;
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .agent-options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px 14px;
  }
  .selected-skill-list p {
    font-size: 11px;
    color: var(--muted);
  }
  .add-skill {
    display: flex;
    align-items: end;
    gap: 9px;
    margin-top: 13px;
  }
  .add-skill .field {
    flex: 1;
    min-width: 0;
  }
  .run-planner footer {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    align-items: center;
    margin-top: 17px;
  }
  .run-planner footer > span {
    color: var(--muted);
    font-size: 10px;
  }
  .run-planner .muted-copy {
    font-size: 11px;
    margin-top: 12px;
  }
  .run-list > .muted-copy {
    padding: 18px;
  }
  @media (max-width: 1200px) {
    .runs-layout {
      grid-template-columns: 1fr;
    }
    .run-list {
      max-height: 245px;
      overflow: auto;
    }
    .run-list > button {
      padding: 11px 15px;
    }
    .run-list strong {
      margin: 5px 0;
    }
    .run-detail-grid {
      grid-template-columns: 1fr;
    }
    .run-detail-grid > section + section {
      border-inline-start: 0;
      border-top: 1px solid var(--border);
    }
  }
  @media (max-width: 760px) {
    .runs-heading {
      flex-wrap: wrap;
    }
    .runs-heading h2 {
      font-size: 19px;
    }
    .form-grid,
    .planning-columns,
    .agent-options {
      grid-template-columns: 1fr;
    }
    .event-heading {
      flex-wrap: wrap;
    }
    .event-heading > .field {
      width: 100%;
    }
    .run-planner footer {
      flex-wrap: wrap;
    }
    .inspector-heading {
      padding: 16px;
    }
    .run-stages {
      min-width: 600px;
    }
  }
</style>
