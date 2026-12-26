<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { imagePath, type Cluster, type Idea } from '$lib/types/ideas';
  let {
    ideas,
    allIdeas,
    clusters,
    selectedClusterId = '',
    scoped = false,
    onselect,
    onfocus,
    onclusterselect,
    onrename,
    onmerge,
    onsplit,
    onmove,
    onaddmember,
    onseries,
    onrefine,
  }: {
    ideas: Idea[];
    allIdeas?: Idea[];
    clusters: Cluster[];
    selectedClusterId?: string;
    scoped?: boolean;
    onselect: (idea: Idea) => void;
    onfocus: (cluster: string) => void;
    onclusterselect?: (id: string) => void;
    onrename?: (id: string, name: string) => void;
    onmerge?: (sourceId: string, targetId: string) => void;
    onsplit?: (id: string, memberIds: string[], name: string) => void;
    onmove?: (ideaId: string, clusterName: string) => void;
    onseries?: (cluster: Cluster) => void;
    onaddmember?: (ideaId: string, clusterId: string) => void;
    onrefine?: (id: string, description: string) => void;
  } = $props();
  let presentation = $state<'grid' | 'list'>('grid');
  let group = $state('All');
  let sort = $state('Name');
  let localSelection = $state('');
  let draftName = $state('');
  let mergeTarget = $state('');
  let splitName = $state('');
  let splitIds = $state<string[]>([]);
  let addIdeaId = $state('');
  let movingIdeaId = $state('');
  let destination = $state('');
  let draftDescription = $state('');
  let action = $state<'rename' | 'merge' | 'split' | 'refine' | null>(null);
  let dataset = $derived(allIdeas ?? ideas);
  let selected = $derived(
    clusters.find((cluster) => cluster.id === (selectedClusterId || localSelection)),
  );
  let selectedMembers = $derived(selected ? membersOf(selected) : []);
  let categories = $derived(['All', ...new Set(clusters.map((cluster) => cluster.category))]);
  let visible = $derived(
    clusters
      .filter(
        (cluster) =>
          (group === 'All' || cluster.category === group) &&
          (cluster.memberIdeaIds.length === 0 ||
            membersOf(cluster).some((member) => ideas.some((idea) => idea.id === member.id))),
      )
      .toSorted((a, b) =>
        sort === 'Idea count'
          ? membersOf(b).length - membersOf(a).length
          : a.name.localeCompare(b.name),
      ),
  );
  let targetCluster = $derived(clusters.find((cluster) => cluster.id === mergeTarget));
  let overlapping = $derived(
    selected
      ? clusters.filter(
          (cluster) =>
            cluster.id !== selected.id &&
            membersOf(cluster).some((idea) =>
              selectedMembers.some((member) => member.tags.some((tag) => idea.tags.includes(tag))),
            ),
        )
      : [],
  );
  let nameTaken = $derived(
    Boolean(
      selected &&
      clusters.some(
        (cluster) =>
          cluster.id !== selected.id &&
          cluster.name.toLowerCase() === draftName.trim().toLowerCase(),
      ),
    ),
  );
  let splitNameTaken = $derived(
    clusters.some((cluster) => cluster.name.toLowerCase() === splitName.trim().toLowerCase()),
  );
  function membersOf(cluster: Cluster) {
    return dataset.filter((idea) => cluster.memberIdeaIds.includes(idea.id));
  }
  function inspect(cluster: Cluster) {
    localSelection = cluster.id;
    onclusterselect?.(cluster.id);
    action = null;
    draftName = cluster.name;
    splitName = `${cluster.name} — focused group`;
    splitIds = [];
    draftDescription = cluster.description;
    mergeTarget = '';
    addIdeaId = '';
    movingIdeaId = '';
    destination = '';
  }
  function startAction(next: typeof action) {
    if (!selected) return;
    action = action === next ? null : next;
    draftName = selected.name;
    draftDescription = selected.description;
  }
  function toggleSplit(id: string) {
    splitIds = splitIds.includes(id) ? splitIds.filter((value) => value !== id) : [...splitIds, id];
  }
</script>

<section class="clusters-view">
  <div class="cluster-view-heading">
    <div>
      <h2>Thematic idea clusters</h2>
      <p>Organize connected ideas and prepare a coherent series.</p>
    </div>
    <span class="demo-badge">LOCAL WORKSPACE</span>
  </div>
  <div class="cluster-controls">
    <div class="cluster-group-filters">
      <span>Category</span>{#each categories as item (item)}<button
          class:active={group === item}
          aria-pressed={group === item}
          onclick={() => (group = item)}>{item}</button
        >{/each}
    </div>
    <div class="flex items-center gap-2">
      <select class="compact-select" aria-label="Sort clusters" bind:value={sort}
        ><option>Name</option><option>Idea count</option></select
      >
      <div class="segmented-control">
        <button
          class:active={presentation === 'grid'}
          aria-label="Cluster grid view"
          aria-pressed={presentation === 'grid'}
          onclick={() => (presentation = 'grid')}><Icon name="grid" size={14} /></button
        ><button
          class:active={presentation === 'list'}
          aria-label="Cluster list view"
          aria-pressed={presentation === 'list'}
          onclick={() => (presentation = 'list')}><Icon name="list" size={14} /></button
        >
      </div>
    </div>
  </div>
  <div class="cluster-grid" class:list-presentation={presentation === 'list'}>
    {#each visible as cluster (cluster.id)}
      {@const members = membersOf(cluster)}
      <article
        class="cluster-card"
        class:cluster-selected={selected?.id === cluster.id}
        style:--cluster-color={cluster.color}
      >
        <header>
          <span class="cluster-icon"><Icon name={cluster.icon} size={20} /></span>
          <div>
            <h3>
              <button class="cluster-title" onclick={() => inspect(cluster)}>{cluster.name}</button>
            </h3>
            <p>
              {members.length}
              {members.length === 1 ? 'idea' : 'ideas'}<span>·</span>{cluster.category}
            </p>
          </div>
          <button
            class="icon-button"
            aria-label={`Inspect ${cluster.name}`}
            aria-pressed={selected?.id === cluster.id}
            onclick={() => inspect(cluster)}><Icon name="panel" size={15} /></button
          >
        </header>
        <p class="cluster-description">{cluster.description}</p>
        <div class="cluster-facts">
          <span
            ><Icon name="clipboard" size={13} />{cluster.status === 'reviewed'
              ? 'Editorially reviewed'
              : 'Editorial review pending'}</span
          ><span
            ><Icon name="file" size={13} />{members.filter((idea) => idea.sourceRefs.length > 0)
              .length}/{members.length} with source references</span
          >
        </div>
        <div class="cluster-examples">
          {#each members.slice(0, 3) as idea (idea.id)}<button onclick={() => onselect(idea)}
              >{#if scoped}<Icon name="bulb" size={14} />{:else}<img
                  src={imagePath(idea.image)}
                  alt=""
                />{/if}<span
                >{idea.title}<small
                  >{idea.tags[0] ?? 'Idea'} · {idea.editorialApproval === 'approved'
                    ? 'Approved'
                    : 'Review pending'}</small
                ></span
              ><Icon name="right" size={12} /></button
            >{:else}<p class="cluster-empty">Add an idea using the cluster inspector.</p>{/each}
        </div>
        <button class="cluster-explore" onclick={() => onfocus(cluster.name)}
          >Open {members.length}
          {members.length === 1 ? 'idea' : 'ideas'} on Board<Icon name="arrow" size={13} /></button
        >
      </article>
    {:else}<div class="empty-state">
        <Icon name="network" size={30} /><strong>No matching clusters</strong>
        <p>Change your search or category filter to see more.</p>
      </div>{/each}
  </div>
  {#if selected}
    <section class="cluster-detail" aria-label="Cluster inspector">
      <header>
        <div>
          <span class="eyebrow">CLUSTER INSPECTOR · REVISION {selected.revision}</span>
          <h3>{selected.name}</h3>
        </div>
        <span class="tag">{selected.status}</span>
      </header>
      <div class="cluster-detail-grid">
        <div>
          <h4>Main theme & grouping rationale</h4>
          <p>{selected.rationale}</p>
        </div>
        <div>
          <h4>Editorial opportunity</h4>
          <p>{selected.editorialOpportunity}</p>
        </div>
        <div>
          <h4>Evidence & strategic fit</h4>
          <p>
            {selectedMembers.filter((idea) => idea.sourceRefs.length > 0).length} of {selectedMembers.length}
            ideas have illustrative source references. Fit is an editorial hypothesis; audience demand
            has not been verified.
          </p>
        </div>
        <div>
          <h4>Related concepts & possible overlap</h4>
          <p>
            {[...new Set(selectedMembers.flatMap((idea) => idea.tags))].slice(0, 6).join(' · ') ||
              'No concepts tagged yet.'}
          </p>
          <p>
            {overlapping.length
              ? `Shared tags with ${overlapping.map((cluster) => cluster.name).join(', ')}. Tag overlap is a local heuristic, not semantic similarity.`
              : 'No shared-tag overlap found in this local workspace.'}
          </p>
        </div>
      </div>
      <div class="cluster-action-buttons">
        {#if onrename}<button class="button" onclick={() => startAction('rename')}>Rename</button
          >{/if}{#if onrefine}<button class="button" onclick={() => startAction('refine')}
            >Refine</button
          >{/if}{#if onmerge}<button
            class="button"
            disabled={clusters.length < 2}
            onclick={() => startAction('merge')}>Merge preview</button
          >{/if}{#if onsplit}<button
            class="button"
            disabled={selectedMembers.length < 2}
            title={selectedMembers.length < 2
              ? 'A split requires at least two ideas.'
              : 'Preview a focused group'}
            onclick={() => startAction('split')}>Split preview</button
          >{/if}{#if onseries}<button
            class="button primary"
            disabled={selectedMembers.length === 0}
            onclick={() => onseries?.(selected)}>Create series proposal</button
          >{/if}
      </div>
      {#if action === 'rename'}<form
          class="cluster-action-preview"
          onsubmit={(event) => {
            event.preventDefault();
            if (selected && draftName.trim() && !nameTaken) {
              onrename?.(selected.id, draftName.trim());
              action = null;
            }
          }}
        >
          <label
            >Cluster name<input
              class="text-input"
              aria-label="Cluster name"
              maxlength="100"
              bind:value={draftName}
              required
            /></label
          >{#if nameTaken}<p role="alert">This cluster name is already in use.</p>{/if}
          <div>
            <button class="button primary" disabled={!draftName.trim() || nameTaken}
              >Save name</button
            ><button type="button" class="button" onclick={() => (action = null)}>Cancel</button>
          </div>
        </form>
      {:else if action === 'refine'}<form
          class="cluster-action-preview"
          onsubmit={(event) => {
            event.preventDefault();
            if (selected && draftDescription.trim()) {
              onrefine?.(selected.id, draftDescription.trim());
              action = null;
            }
          }}
        >
          <span class="demo-badge">MANUAL REFINEMENT</span>
          <p>
            Suggested improvement: narrow the teaching promise, check source gaps, and remove
            duplicate examples. This guidance is a local editorial prompt.
          </p>
          <label
            >Revised description<textarea
              class="text-input"
              aria-label="Revised cluster description"
              rows="3"
              bind:value={draftDescription}
              required></textarea></label
          >
          <div>
            <button class="button primary" disabled={!draftDescription.trim()}
              >Apply refinement</button
            ><button type="button" class="button" onclick={() => (action = null)}>Reject</button>
          </div>
        </form>
      {:else if action === 'merge'}<div class="cluster-action-preview">
          <span class="demo-badge">DEMO PROPOSAL PREVIEW</span><label
            >Merge into<select
              class="compact-select"
              aria-label="Merge target cluster"
              bind:value={mergeTarget}
              ><option value="">Choose a target cluster</option
              >{#each clusters.filter((cluster) => cluster.id !== selected?.id) as cluster (cluster.id)}<option
                  value={cluster.id}>{cluster.name}</option
                >{/each}</select
            ></label
          >{#if targetCluster}<p>
              <strong>{selected.name}</strong> will be removed after its {selectedMembers.length} ideas
              move into <strong>{targetCluster.name}</strong>. The target will contain {new Set([
                ...selected.memberIdeaIds,
                ...targetCluster.memberIdeaIds,
              ]).size} ideas. Source ideas retain their contents.
            </p>
            <p>
              Rationale: an editor chose these groups for consolidation. Review thematic fit and
              evidence before applying.
            </p>{/if}
          <div>
            <button
              class="button primary"
              disabled={!targetCluster}
              onclick={() => {
                if (selected && targetCluster) {
                  onmerge?.(selected.id, targetCluster.id);
                  action = null;
                }
              }}>Apply demo merge</button
            ><button class="button" onclick={() => (action = null)}>Reject</button>
          </div>
        </div>
      {:else if action === 'split'}<div class="cluster-action-preview">
          <span class="demo-badge">DEMO PROPOSAL PREVIEW</span><label
            >New cluster name<input
              class="text-input"
              aria-label="New split cluster name"
              maxlength="100"
              bind:value={splitName}
            /></label
          >
          <p>Choose ideas for a focused group. Keep at least one idea in the original cluster.</p>
          <div class="split-members">
            {#each selectedMembers as idea (idea.id)}<label
                ><input
                  type="checkbox"
                  checked={splitIds.includes(idea.id)}
                  onchange={() => toggleSplit(idea.id)}
                />{idea.title}</label
              >{/each}
          </div>
          {#if splitNameTaken}<p role="alert">Choose a unique cluster name.</p>{/if}
          <p>
            {splitIds.length} selected · {selectedMembers.length - splitIds.length} remain in {selected.name}
          </p>
          <div>
            <button
              class="button primary"
              disabled={!splitName.trim() ||
                splitNameTaken ||
                splitIds.length === 0 ||
                splitIds.length >= selectedMembers.length}
              onclick={() => {
                if (selected) {
                  onsplit?.(selected.id, splitIds, splitName.trim());
                  action = null;
                  splitIds = [];
                }
              }}>Apply demo split</button
            ><button class="button" onclick={() => (action = null)}>Reject</button>
          </div>
        </div>{/if}
      <div class="cluster-members">
        <h4>Included ideas</h4>
        {#each selectedMembers as idea (idea.id)}<button onclick={() => onselect(idea)}
            ><Icon name="bulb" size={13} />{idea.title}<Icon name="right" size={12} /></button
          >{:else}<p class="muted">This cluster has no ideas yet.</p>{/each}
      </div>
      {#if onmove}<div class="cluster-membership-actions">
          <label
            >Add idea to this cluster<select
              class="compact-select"
              aria-label="Idea to add to cluster"
              bind:value={addIdeaId}
              ><option value="">Choose an idea</option
              >{#each dataset.filter((idea) => !selected?.memberIdeaIds.includes(idea.id)) as idea (idea.id)}<option
                  value={idea.id}>{idea.title}</option
                >{/each}</select
            ></label
          ><button
            class="button"
            disabled={!addIdeaId}
            onclick={() => {
              if (selected && addIdeaId) {
                if (onaddmember) onaddmember(addIdeaId, selected.id);
                else onmove?.(addIdeaId, selected.name);
                addIdeaId = '';
              }
            }}>Add to cluster</button
          >
          <p>
            Add preserves existing associations. Move assigns the destination as the primary cluster
            across all views.
          </p>
          <label
            >Move included idea<select
              class="compact-select"
              aria-label="Included idea to move"
              bind:value={movingIdeaId}
              ><option value="">Choose an included idea</option
              >{#each selectedMembers as idea (idea.id)}<option value={idea.id}>{idea.title}</option
                >{/each}</select
            ></label
          ><label
            >Destination cluster<select
              class="compact-select"
              aria-label="Destination cluster"
              bind:value={destination}
              ><option value="">Choose a destination</option
              >{#each clusters.filter((cluster) => cluster.id !== selected?.id) as cluster (cluster.id)}<option
                  value={cluster.name}>{cluster.name}</option
                >{/each}</select
            ></label
          ><button
            class="button"
            disabled={!movingIdeaId || !destination}
            onclick={() => {
              if (movingIdeaId && destination) {
                onmove?.(movingIdeaId, destination);
                movingIdeaId = '';
                destination = '';
              }
            }}>Move idea</button
          >
        </div>{/if}
      <div class="cluster-progression">
        <h4>Potential series progression</h4>
        <p>
          Suggested local order, pending editorial review. Review the candidate episode order in the
          Series Proposal before handoff.
        </p>
        <ol>
          {#each selectedMembers.toSorted((a, b) => ['inspiration', 'research', 'development', 'refinement', 'approval', 'ready'].indexOf(a.phase) - ['inspiration', 'research', 'development', 'refinement', 'approval', 'ready'].indexOf(b.phase)) as idea (idea.id)}<li
            >
              <button onclick={() => onselect(idea)}>{idea.title}</button>
            </li>{/each}
        </ol>
      </div>
    </section>
  {:else}<div class="cluster-insight">
      <span class="insight-icon"><Icon name="panel" size={19} /></span>
      <div>
        <strong>Select a cluster to inspect and organize it.</strong>
        <p>
          Preview merge and split proposals, review evidence gaps, and prepare a series. All
          suggestions remain subject to your review.
        </p>
      </div>
    </div>{/if}
</section>

<style>
  .cluster-view-heading {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 10px;
    margin: 3px 0 16px;
  }
  .cluster-view-heading h2 {
    font-size: 15px;
    font-weight: 550;
  }
  .cluster-view-heading p {
    font-size: 11px;
    color: var(--text-muted);
    line-height: 1.7;
    margin-top: 5px;
  }
  .cluster-title {
    text-align: start;
    color: inherit;
    background: none;
    font-size: inherit;
    font-weight: inherit;
    padding: 0;
  }
  .cluster-title:hover {
    color: light-dark(oklch(0.45 0.07 178.8), #9ee0d1);
  }
  .cluster-selected {
    outline: 1px solid var(--cluster-color);
    outline-offset: 1px;
  }
  .cluster-description {
    min-height: 0;
  }
  .cluster-facts {
    display: grid;
    gap: 7px;
    margin: 5px 10px 12px;
    font-size: 10px;
    line-height: 1.6;
    color: var(--text-muted);
  }
  .cluster-facts > span {
    display: flex;
    gap: 5px;
    align-items: start;
  }
  .cluster-facts :global(svg) {
    flex-shrink: 0;
    margin-top: 2px;
    color: var(--cluster-color);
  }
  .cluster-empty {
    font-size: 11px;
    padding: 12px;
    color: var(--text-muted);
  }
  .cluster-detail {
    border: 1px solid light-dark(var(--border), #36515b);
    background: light-dark(var(--bg-overlay), #10252e);
    border-radius: 8px;
    margin-top: 17px;
    padding: 16px;
    min-width: 0;
  }
  .cluster-detail > header {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 10px;
  }
  .cluster-detail h3 {
    font-size: 16px;
    margin-top: 7px;
  }
  .cluster-detail h4 {
    font-size: 11px;
    font-weight: 550;
    color: var(--text-primary);
    margin-bottom: 6px;
  }
  .cluster-detail p {
    font-size: 11px;
    color: var(--text-muted);
    line-height: 1.8;
  }
  .cluster-detail-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    margin-top: 20px;
  }
  .cluster-action-buttons {
    display: flex;
    gap: 7px;
    flex-wrap: wrap;
    margin-top: 17px;
  }
  .cluster-action-buttons .button,
  .cluster-action-preview .button,
  .cluster-membership-actions .button {
    font-size: 11px;
    white-space: normal;
  }
  .cluster-action-preview {
    padding: 14px;
    margin-top: 13px;
    border: 1px solid light-dark(var(--border), #3a535d);
    border-radius: 6px;
    display: grid;
    gap: 12px;
    background: light-dark(var(--bg-overlay), #152e37);
  }
  .cluster-action-preview > div:last-child {
    display: flex;
    gap: 7px;
    flex-wrap: wrap;
  }
  .cluster-action-preview label,
  .cluster-membership-actions label {
    display: grid;
    gap: 7px;
    font-size: 11px;
    color: var(--text-primary);
    min-width: 0;
  }
  .cluster-action-preview .text-input {
    width: 100%;
    background: light-dark(var(--bg-elevated), #0e212b);
    border: 1px solid light-dark(var(--border), #3a5661);
    color: var(--text-primary);
    padding: 9px;
    border-radius: 5px;
    font-size: 12px;
    resize: vertical;
  }
  .cluster-action-preview select,
  .cluster-membership-actions select {
    width: 100%;
    max-width: 100%;
    font-size: 11px;
  }
  .split-members {
    display: grid !important;
    gap: 9px;
  }
  .split-members label {
    display: flex;
    align-items: start;
    line-height: 1.6;
    gap: 7px;
  }
  .split-members input {
    accent-color: #71c3ad;
    margin-top: 3px;
    flex-shrink: 0;
  }
  .cluster-members {
    display: grid;
    gap: 6px;
    margin-top: 18px;
  }
  .cluster-members > button {
    display: flex;
    align-items: start;
    gap: 7px;
    background: light-dark(var(--bg-overlay), #122c35);
    color: var(--text-primary);
    text-align: start;
    border: 1px solid light-dark(var(--border), #2c4853);
    padding: 9px;
    border-radius: 5px;
    font-size: 11px;
    line-height: 1.7;
  }
  .cluster-members > button :global(svg) {
    flex-shrink: 0;
    margin-top: 3px;
  }
  .cluster-members > button :global(svg:last-child) {
    margin-inline-start: auto;
  }
  .cluster-membership-actions {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
    gap: 12px;
    margin-top: 17px;
    padding-top: 17px;
    border-top: 1px solid var(--line);
  }
  .cluster-membership-actions p {
    grid-column: 1/-1;
  }
  .cluster-progression {
    margin-top: 18px;
    padding-top: 17px;
    border-top: 1px solid var(--line);
  }
  .cluster-progression ol {
    list-style: decimal;
    padding-inline-start: 20px;
    margin-top: 10px;
    color: light-dark(oklch(0.45 0.079 180.8), #6bb7a9);
    display: grid;
    gap: 7px;
  }
  .cluster-progression li button {
    padding: 0;
    text-align: start;
    color: var(--text-primary);
    font-size: 11px;
    background: none;
    line-height: 1.7;
  }
  .cluster-grid.list-presentation .cluster-facts {
    grid-column: 1;
  }
  @media (max-width: 760px) {
    .cluster-detail {
      padding: 12px;
    }
    .cluster-detail-grid {
      grid-template-columns: 1fr;
    }
    .cluster-membership-actions {
      grid-template-columns: minmax(0, 1fr);
    }
    .cluster-membership-actions p {
      grid-column: auto;
    }
    .cluster-view-heading {
      flex-wrap: wrap;
    }
  }
</style>
