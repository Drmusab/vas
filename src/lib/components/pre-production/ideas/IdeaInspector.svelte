<script lang="ts">
  import { tick } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { boardColumns, sources as demoSources, timelineStages } from '$lib/data/ideas.mock';
  import type { LinkedProjectSummary } from '$lib/data/ideas.scoped';
  import { imagePath, type Idea, type Source } from '$lib/types/ideas';
  let {
    idea,
    ideas,
    sources = demoSources,
    scoped = false,
    linkedProject = null,
    onpromote,
    onedit,
    onupdate,
    onselect,
    onnotify,
    onoperation,
    onmutation,
    onbrief,
  }: {
    idea: Idea;
    ideas: Idea[];
    sources?: Source[];
    scoped?: boolean;
    linkedProject?: LinkedProjectSummary | null;
    onpromote?: (idea: Idea) => void;
    onedit: (idea: Idea) => void;
    onupdate: (idea: Idea) => void;
    onselect: (idea: Idea) => void;
    onnotify: (message: string) => void;
    onoperation?: (skillId: string) => void;
    onmutation?: () => void;
    onbrief?: () => void;
  } = $props();
  let tab = $state('Details');
  let sourceToAttach = $state('');
  let related = $derived(
    ideas
      .filter(
        (item) =>
          item.id !== idea.id &&
          (item.parentIdeaId === idea.id ||
            idea.parentIdeaId === item.id ||
            item.clusterIds.some((id) => idea.clusterIds.includes(id))),
      )
      .slice(0, 4),
  );
  let linkedSources = $derived(sources.filter((source) => idea.sourceRefs.includes(source.id)));
  let evaluation = $derived([
    {
      label: 'Audience relevance',
      status: idea.audience ? 'Context supplied' : 'Missing audience',
      basis: idea.audience || 'Define the intended learner.',
      action: 'Validate the learner need with audience evidence.',
    },
    {
      label: 'Strategic fit',
      status: idea.outcome ? 'Outcome defined' : 'Needs objective',
      basis: idea.outcome || 'No learning objective recorded.',
      action: 'Confirm alignment with the project objective.',
    },
    {
      label: 'Originality / differentiation',
      status: 'Not assessed',
      basis: 'No comparison corpus or originality assessment is connected.',
      action: 'Compare against related ideas and existing material.',
    },
    {
      label: 'Evidence readiness',
      status: linkedSources.length ? 'Illustrative sources' : 'Evidence gap',
      basis: `${linkedSources.length} local source records; claims have not been verified.`,
      action: 'Verify source claims and record provenance in Research.',
    },
    {
      label: 'Format suitability',
      status: idea.duration ? 'Draft format' : 'Needs format',
      basis: `${idea.duration || 'Duration unspecified'}; ${idea.shots} planned visual examples.`,
      action: 'Review whether the chosen scope fits the format.',
    },
    {
      label: 'Production feasibility',
      status: 'Needs review',
      basis: 'No production resource or scheduling assessment is available.',
      action: 'Confirm access to cases, visuals, and reviewer time.',
    },
    {
      label: 'Rights and risk',
      status: 'Needs review',
      basis:
        idea.constraints.join(' ') ||
        'Rights, attribution, privacy, and factual accuracy are not verified.',
      action: 'Review licensing, source attribution, and factual statements.',
    },
  ]);
  function attachSource() {
    if (!sourceToAttach || idea.sourceRefs.includes(sourceToAttach)) return;
    onupdate({ ...idea, sourceRefs: [...idea.sourceRefs, sourceToAttach] });
    sourceToAttach = '';
    onnotify('Illustrative source linked to this idea.');
  }
</script>

<div class="inspector-tabs" aria-label="Inspector sections">
  {#each ['Details', 'Evaluation', 'Sources', 'Notes', 'History'] as item}
    <button class:active={tab === item} aria-pressed={tab === item} onclick={() => (tab = item)}
      >{item}{#if item === 'Sources'}<span>{linkedSources.length}</span>{/if}</button
    >
  {/each}
</div>
<div class="inspector-content inspector-v3" data-shared-target={idea.id}>
  <div class="inspector-hero" class:scoped-hero={scoped}>
    {#if scoped}
      <div class="inspector-hero-empty" aria-hidden="true">
        <Icon name="bulb" size={24} />
        <span>No visual reference attached</span>
      </div>
    {:else}
      <img src={imagePath(idea.image)} alt={`Illustrative visual for ${idea.title}`} />
    {/if}<span class="tag teal-tag">{idea.priority} priority</span>
  </div>
  <div class="identity">
    <span class="eyebrow">IDEA · REVISION {idea.revision}</span>
    <h3 class="inspector-title" data-shared-title dir="auto"><bdi>{idea.title}</bdi></h3>
    {#if idea.parentIdeaId}<span class="tag">Derived from another idea</span>{/if}
  </div>
  {#if tab === 'Details'}
    <p class="inspector-description" dir="auto">{idea.description}</p>
    <div class="inspector-properties">
      <label
        ><span>Workflow</span><select
          value={idea.status}
          onchange={async (event) => {
            const control = event.currentTarget;
            onupdate({ ...idea, status: control.value as Idea['status'] });
            await tick();
            control.value = idea.status;
          }}
          >{#each boardColumns as column}<option value={column.id}>{column.label}</option
            >{/each}</select
        ></label
      >
      <label
        ><span>Development</span><select
          value={idea.phase}
          onchange={async (event) => {
            const control = event.currentTarget;
            onupdate({ ...idea, phase: control.value as Idea['phase'] });
            await tick();
            control.value = idea.phase;
          }}
          >{#each timelineStages as stage}<option value={stage.id}>{stage.label}</option
            >{/each}</select
        ></label
      >
      <div><span>Target duration</span><strong>{idea.duration}</strong></div>
      <div><span>Estimated shots</span><strong>{idea.shots} shots</strong></div>
    </div>
    <div class="inspector-section">
      <h4>Editorial angle</h4>
      <p>{idea.hook}</p>
    </div>
    <div class="inspector-section">
      <h4>Audience</h4>
      <p>{idea.audience}</p>
    </div>
    <div class="inspector-section">
      <h4>Learning outcome</h4>
      <p>{idea.outcome}</p>
    </div>
    <div class="inspector-section">
      <h4>Tags</h4>
      <div class="flex flex-wrap gap-1.5">
        {#each idea.tags as tag}<span class="tag">{tag}</span>{/each}
      </div>
    </div>
    <label class="approval-control"
      ><input
        type="checkbox"
        checked={idea.editorialApproval === 'approved'}
        onchange={(event) =>
          onupdate({
            ...idea,
            editorialApproval: event.currentTarget.checked ? 'approved' : 'pending',
          })}
      /><span
        >Editorial approval for Research<small
          >A local editorial decision; sources still require verification.</small
        ></span
      ></label
    >
    {#if scoped}
      <div class="inspector-section promotion-box">
        <h4>Project promotion</h4>
        {#if linkedProject}
          {#if linkedProject.archived}
            <p class="promotion-note">
              Promoted to <strong><bdi>{linkedProject.title}</bdi></strong> (<span dir="ltr"
                >{linkedProject.projectId}</span
              >), which is currently archived. Restore it from Archive to continue editing or
              Research intake.
            </p>
          {:else}
            <p class="promotion-note">
              Promoted to Draft/production project <strong><bdi>{linkedProject.title}</bdi></strong>
              ({linkedProject.status} · <span dir="ltr">{linkedProject.projectId}</span>). Repeated
              promotion is blocked.
            </p>
            <div class="inspector-actions">
              <a class="button" href={linkedProject.overviewHref}
                ><Icon name="folder" size={13} />Open project</a
              ><a class="button" href={linkedProject.scriptHref}
                ><Icon name="file" size={13} />{linkedProject.editable
                  ? 'Open Script'
                  : 'Inspect Script'}</a
              >
            </div>
          {/if}
        {:else if idea.projectId.trim()}
          <p class="promotion-note">
            Linked project ID: <code>{idea.projectId}</code> (unavailable in this session).
          </p>
        {:else}
          <p class="promotion-note">
            Workspace-level concept with no project ID yet. Confirm promotion once to create a Draft
            project in this workspace.
          </p>
          {#if onpromote}
            <button class="button primary full-width" onclick={() => onpromote?.(idea)}
              ><Icon name="plus" size={13} />Promote to Draft project</button
            >
          {/if}
        {/if}
      </div>
    {/if}
    {#if related.length}<div class="inspector-section">
        <h4>Related ideas and variations</h4>
        <div class="related-ideas">
          {#each related as item (item.id)}<button onclick={() => onselect(item)}
              >{#if scoped}<Icon name="bulb" size={14} />{:else}<img
                  src={imagePath(item.image)}
                  alt=""
                />{/if}<span>{item.title}</span><Icon name="right" size={12} /></button
            >{/each}
        </div>
      </div>{/if}
    <div class="inspector-actions">
      <button class="button primary" onclick={() => onedit(idea)}
        ><Icon name="file" size={13} />Edit idea</button
      ><button class="button" onclick={() => (tab = 'Sources')}
        ><Icon name="image" size={13} />Sources</button
      >
    </div>
    <div class="inspector-actions">
      {#if onmutation}<button class="button" onclick={onmutation}
          ><Icon name="sparkles" size={13} />Explore variations</button
        >{/if}{#if onbrief}<button class="button" onclick={onbrief}
          ><Icon name="flask" size={13} />Research brief</button
        >{/if}
    </div>
    {#if onoperation}<div class="operation-grid">
        {#each [{ id: 'idea-expansion', label: 'Expand' }, { id: 'idea-quality-filter', label: 'Evaluate' }, { id: 'story-angle-selector', label: 'Improve angle' }, { id: 'weak-idea-repair', label: 'Repair' }] as operation}<button
            class="button"
            onclick={() => onoperation?.(operation.id)}
            >{operation.label}<span class="demo-badge">DEMO</span></button
          >{/each}
      </div>{/if}
  {:else if tab === 'Evaluation'}
    <div class="evaluation-intro">
      <Icon name="shield" size={18} />
      <p>
        Metadata checks only. No AI evaluation or numeric score is available. Confidence is low
        until an editor verifies the evidence.
      </p>
    </div>
    {#each evaluation as item (item.label)}<article class="evaluation-row">
        <div>
          <h4>{item.label}</h4>
          <span>{item.status}</span>
        </div>
        <p>{item.basis}</p>
        <small>{item.action}</small>
      </article>{/each}
    <p class="muted tiny">
      Ranking does not determine eligibility. Editorial approval and evidence gaps are tracked
      separately.
    </p>
    {#if onoperation}<button
        class="button full-width"
        onclick={() => onoperation?.('idea-quality-filter')}>Simulate evaluation proposal</button
      >{/if}
  {:else if tab === 'Sources'}
    <p class="section-copy">
      Local reference records are illustrative. Linking a source does not verify its claims or
      rights.
    </p>
    {#each linkedSources as source (source.id)}<article class="linked-source">
        <img src={imagePath(source.image)} alt="" />
        <div>
          <strong>{source.title}</strong><small>{source.publisher} · {source.type}</small><span
            class="tag">Unverified reference</span
          >
        </div>
        <button
          class="icon-button"
          aria-label={`Unlink ${source.title}`}
          onclick={() =>
            onupdate({ ...idea, sourceRefs: idea.sourceRefs.filter((id) => id !== source.id) })}
          ><Icon name="x" size={13} /></button
        >
      </article>{:else}<p class="section-copy">
        No linked sources. Record evidence gaps in the Research brief.
      </p>{/each}
    <label class="form-label"
      >Add a local source<select bind:value={sourceToAttach}
        ><option value="">Choose a reference</option
        >{#each sources.filter((source) => !idea.sourceRefs.includes(source.id)) as source (source.id)}<option
            value={source.id}>{source.title}</option
          >{/each}</select
      ></label
    ><button class="button" disabled={!sourceToAttach} onclick={attachSource}
      ><Icon name="plus" size={13} />Link source</button
    >
    <div class="inspector-section">
      <h4>Visual reference</h4>
      {#if scoped}
        <p class="section-copy">No visual reference is attached to this workspace idea yet.</p>
      {:else}
        <img
          class="media-preview"
          src={imagePath(idea.image)}
          alt={`Illustrative visual reference for ${idea.title}`}
        />
      {/if}
    </div>
  {:else if tab === 'Notes'}
    <label class="note-label" for="idea-notes">Development notes</label><textarea
      id="idea-notes"
      class="notes-field"
      placeholder="A question, constraint, or connection worth keeping…"
      value={idea.notes}
      oninput={(event) => onupdate({ ...idea, notes: event.currentTarget.value })}></textarea>
    <p class="tiny muted">
      {scoped ? 'Saved in current workspace session only.' : 'Saved in this browser as you type.'}
    </p>
    <div class="inspector-section">
      <h4>Constraints</h4>
      {#each idea.constraints as constraint}<p>{constraint}</p>{:else}<p>
          No constraints recorded.
        </p>{/each}
    </div>
  {:else}
    <p class="section-copy">
      Revision {idea.revision}. Proposals created against an older revision require a fresh review.
    </p>
    {#each [...idea.history].reverse() as revision (revision.revision)}<article class="history-row">
        <span>r{revision.revision}</span>
        <div><strong>{revision.summary}</strong><small>{revision.at}</small></div>
      </article>{:else}<p class="section-copy">No local revisions yet.</p>{/each}
  {/if}
</div>

<style>
  .inspector-tabs {
    overflow-x: auto;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .inspector-tabs button {
    font-size: 10px;
    padding: 9px 8px;
  }
  .inspector-v3 {
    display: block !important;
    max-height: calc(100dvh - 190px);
    overflow-y: auto;
    font-size: 12px;
    padding: 15px !important;
  }
  .inspector-v3 .inspector-title {
    font-size: 16px;
    margin: 7px 0 12px;
    line-height: 1.5;
  }
  .identity {
    margin-top: 13px;
  }
  .inspector-v3 .inspector-hero {
    height: 130px;
  }
  .inspector-v3 .inspector-hero.scoped-hero {
    display: grid;
    place-items: center;
    background: linear-gradient(135deg, #10242e 0%, #15343c 100%);
    border: 1px solid var(--border);
    border-radius: 8px;
  }
  .inspector-hero-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    color: var(--teal);
    font-size: 11px;
  }
  .inspector-hero-empty span {
    color: #90b1bc;
  }
  .inspector-v3 .inspector-description,
  .inspector-v3 .inspector-section p {
    font-size: 12px;
    line-height: 1.7;
  }
  .inspector-v3 .inspector-section h4 {
    font-size: 10px;
  }
  .inspector-v3 .inspector-properties {
    font-size: 11px;
  }
  .inspector-v3 .inspector-properties select {
    max-width: 150px;
  }
  .inspector-v3 .inspector-section {
    margin: 16px 0;
  }
  .approval-control {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    line-height: 1.5;
    border: 1px solid var(--border);
    padding: 12px;
    border-radius: 8px;
    color: var(--text);
  }
  .approval-control input {
    accent-color: var(--teal);
    margin-top: 3px;
  }
  .approval-control small {
    display: block;
    color: var(--muted);
    font-size: 10px;
    margin-top: 4px;
  }
  .operation-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    margin-top: 9px;
  }
  .operation-grid .button {
    justify-content: space-between;
    padding: 8px;
    font-size: 10px;
  }
  .operation-grid .demo-badge {
    font-size: 6px;
  }
  .evaluation-intro {
    display: flex;
    gap: 9px;
    color: var(--muted);
    line-height: 1.7;
    margin: 16px 0;
  }
  .evaluation-row {
    padding: 12px 0;
    border-bottom: 1px solid var(--border);
  }
  .evaluation-row > div {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .evaluation-row h4 {
    font-size: 12px;
  }
  .evaluation-row span {
    color: var(--teal);
    font-size: 10px;
  }
  .evaluation-row p {
    font-size: 11px;
    line-height: 1.6;
    margin: 7px 0;
    color: var(--muted);
  }
  .evaluation-row small {
    font-size: 10px;
    line-height: 1.6;
    color: var(--text-primary);
  }
  .evaluation-row ~ .tiny {
    margin: 14px 0;
  }
  .section-copy {
    color: var(--muted);
    font-size: 11px;
    line-height: 1.7;
    margin: 12px 0;
  }
  .linked-source {
    display: flex;
    gap: 10px;
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 9px;
    margin: 9px 0;
  }
  .linked-source img {
    width: 43px;
    height: 48px;
    object-fit: cover;
    border-radius: 5px;
  }
  .linked-source strong {
    font-size: 11px;
    line-height: 1.5;
    display: block;
  }
  .linked-source small {
    display: block;
    color: var(--muted);
    font-size: 9px;
    margin: 4px 0;
  }
  .linked-source .icon-button {
    margin-inline-start: auto;
    width: 20px;
  }
  .inspector-v3 .form-label {
    margin-bottom: 9px;
  }
  .history-row {
    display: flex;
    gap: 12px;
    border-bottom: 1px solid var(--border);
    padding: 14px 0;
  }
  .history-row > span {
    color: var(--teal);
    font-size: 11px;
  }
  .history-row strong {
    font-size: 11px;
    font-weight: 500;
  }
  .history-row small {
    display: block;
    font-size: 9px;
    color: var(--muted);
    margin-top: 6px;
  }
  .inspector-v3 .notes-field {
    min-height: 220px;
    font-size: 12px;
    line-height: 1.7;
  }
  .promotion-box {
    border: 1px solid light-dark(var(--border), #2b4c52);
    border-radius: 8px;
    padding: 11px;
    background: light-dark(var(--bg-elevated), #0f242c);
  }
  .promotion-note {
    font-size: 11px;
    line-height: 1.65;
    color: var(--muted);
    margin: 6px 0 10px;
  }
  .promotion-note code {
    color: var(--teal);
    font-size: 10px;
  }
  @media (max-width: 1400px) {
    .inspector-v3 {
      max-height: none;
    }
    .inspector-v3 .inspector-hero {
      height: 150px;
    }
    .inspector-v3 .identity {
      margin-top: 15px;
    }
  }
</style>
