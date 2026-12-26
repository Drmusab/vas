<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import {
    imagePath,
    type Idea,
    type IdeaMutation,
    type MutationDimension,
  } from '$lib/types/ideas';
  let {
    seed,
    ideas,
    mutations,
    scoped = false,
    onseed,
    ongenerate,
    onsave,
    onreject,
    onrefine,
    oncombine,
    onseries,
    oninspect,
  }: {
    seed: Idea;
    ideas: Idea[];
    mutations: IdeaMutation[];
    scoped?: boolean;
    onseed: (idea: Idea) => void;
    ongenerate: (dimensions: MutationDimension[], count: number) => void;
    onsave: (mutation: IdeaMutation) => void;
    onreject: (id: string) => void;
    onrefine: (id: string, description: string) => void;
    oncombine: (items: IdeaMutation[]) => void;
    onseries: (items: IdeaMutation[]) => void;
    oninspect?: (item: IdeaMutation) => void;
  } = $props();
  const dimensions: { id: MutationDimension; label: string; icon: string; color: string }[] = [
    { id: 'angle', label: 'Angle / Perspective', icon: 'target', color: '#ac92d9' },
    { id: 'format', label: 'Format / Structure', icon: 'play', color: '#73b7d8' },
    { id: 'audience', label: 'Audience / Expertise', icon: 'users', color: '#66d6c4' },
    { id: 'depth', label: 'Depth / Focus', icon: 'scan', color: '#d58c9c' },
    { id: 'style', label: 'Style / Presentation', icon: 'sparkles', color: '#a695d8' },
    { id: 'series', label: 'Series Potential', icon: 'layers', color: '#d8ae69' },
  ];
  let enabled = $state<MutationDimension[]>(['angle', 'format', 'audience', 'series']);
  let count = $state(1);
  let filter = $state<MutationDimension | 'all'>('all');
  let sort = $state('Newest');
  let selected = $state<string[]>([]);
  let compare = $state(false);
  let focusedId = $state('');
  let draft = $state('');
  let seedMutations = $derived(mutations.filter((item) => item.originalIdeaId === seed.id));
  let visible = $derived(
    seedMutations
      .filter((item) => filter === 'all' || item.dimension === filter)
      .toSorted((a, b) =>
        sort === 'Title'
          ? a.title.localeCompare(b.title)
          : sort === 'Type'
            ? a.dimension.localeCompare(b.dimension)
            : seedMutations.indexOf(b) - seedMutations.indexOf(a),
      ),
  );
  let chosen = $derived(
    seedMutations.filter(
      (item) => selected.includes(item.id) && item.approvalStatus !== 'rejected',
    ),
  );
  let focused = $derived(seedMutations.find((item) => item.id === focusedId));
  function toggle(id: string) {
    selected = selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
  }
  function focus(item: IdeaMutation) {
    focusedId = item.id;
    draft = item.proposedChange;
    oninspect?.(item);
  }
</script>

<section class="mutation-view" aria-label="Idea Mutation Canvas">
  <header class="mutation-heading">
    <div>
      <h2><Icon name="sparkles" size={19} />Idea Mutation Canvas</h2>
      <p>Explore alternative directions while preserving the original idea.</p>
    </div>
    <span class="demo-badge">SIMULATED PROPOSALS</span>
  </header>
  <div class="mutation-workspace">
    <aside class="seed-panel">
      <label class="form-label"
        >Seed idea<select
          aria-label="Choose seed idea"
          value={seed.id}
          onchange={(event) => {
            const item = ideas.find((idea) => idea.id === event.currentTarget.value);
            if (item) {
              selected = [];
              compare = false;
              focusedId = '';
              onseed(item);
            }
          }}
          >{#each ideas as idea (idea.id)}<option value={idea.id}>{idea.title}</option
            >{/each}</select
        ></label
      >
      {#if !scoped}
        <img class="seed-image" src={imagePath(seed.image)} alt="Illustrative seed reference" />
      {/if}<span class="tag teal-tag">ORIGINAL · REVISION {seed.revision}</span>
      <h3>{seed.title}</h3>
      <p>{seed.description}</p>
      <dl>
        <dt>Audience</dt>
        <dd>{seed.audience}</dd>
        <dt>References</dt>
        <dd>{seed.sourceRefs.length} illustrative sources · verification pending</dd>
        <dt>Constraints</dt>
        <dd>{seed.constraints.join(' ')}</dd>
      </dl>
      <h4>Mutation dimensions</h4>
      <div class="dimension-options">
        {#each dimensions as dimension (dimension.id)}<label
            style:--dimension-color={dimension.color}
            ><input
              type="checkbox"
              checked={enabled.includes(dimension.id)}
              onchange={(event) =>
                (enabled = event.currentTarget.checked
                  ? [...enabled, dimension.id]
                  : enabled.filter((item) => item !== dimension.id))}
            /><Icon name={dimension.icon} size={14} />{dimension.label}</label
          >{/each}
      </div>
      <label class="form-label"
        >Variations per dimension<select aria-label="Variations per dimension" bind:value={count}
          ><option value={1}>1 variation</option><option value={3}>3 variations</option></select
        ></label
      >
      <button
        class="button primary full-width"
        disabled={!enabled.length}
        onclick={() => {
          ongenerate(enabled, count);
          filter = 'all';
        }}
        ><Icon name="sparkles" size={14} />{seedMutations.length
          ? 'Generate another demo batch'
          : 'Generate demo variations'}</button
      >
      <p class="simulation-note">
        No Skill Runtime is connected. These are editable presentation samples, not AI results.
      </p>
    </aside>
    <div class="variation-workspace">
      <div class="relationship-header">
        <span class="seed-token"><Icon name="bulb" size={16} />Original idea</span><Icon
          name="arrow"
          size={17}
        /><span>Independent proposals · review before saving</span>
      </div>
      <div class="dimension-groups">
        {#each dimensions.filter( (item) => enabled.includes(item.id) ) as dimension (dimension.id)}{@const items =
            seedMutations.filter((item) => item.dimension === dimension.id)}<button
            class="dimension-group"
            style:--dimension-color={dimension.color}
            onclick={() => (filter = dimension.id)}
            ><span><Icon name={dimension.icon} size={20} /></span>
            <div>
              <strong>{dimension.label.split(' / ')[0]}</strong><small
                >{items.length} proposals</small
              >
            </div>
            <Icon name="right" size={13} /></button
          >{/each}
      </div>
      <div class="gallery-controls">
        <div class="mutation-filters">
          <button class:active={filter === 'all'} onclick={() => (filter = 'all')}
            >All ({seedMutations.length})</button
          >{#each dimensions as dimension (dimension.id)}<button
              class:active={filter === dimension.id}
              onclick={() => (filter = dimension.id)}>{dimension.id}</button
            >{/each}
        </div>
        <select class="compact-select" aria-label="Sort mutations" bind:value={sort}
          ><option>Newest</option><option>Title</option><option>Type</option></select
        >
      </div>
      <div class="mutation-actions">
        <span>{chosen.length} selected</span><button
          class="button"
          disabled={chosen.length < 2}
          onclick={() => (compare = !compare)}
          ><Icon name="layers" size={13} />{compare ? 'Close comparison' : 'Compare'}</button
        ><button
          class="button"
          disabled={chosen.length < 2 ||
            chosen.some((item) => item.inputRevision !== seed.revision)}
          onclick={() => oncombine(chosen)}>Combine selected</button
        ><button class="button" disabled={!chosen.length} onclick={() => onseries(chosen)}
          >Create Series Proposal</button
        >
      </div>
      {#if compare && chosen.length >= 2}<section
          class="comparison"
          aria-label="Mutation comparison"
        >
          {#each chosen as item (item.id)}<article>
              <span class="tag">{item.dimension}</span>
              <h3>{item.title}</h3>
              <p>{item.proposedChange}</p>
              <dl>
                <dt>Audience</dt>
                <dd>{item.audience}</dd>
                <dt>Format</dt>
                <dd>{item.format}</dd>
                <dt>Evidence</dt>
                <dd>{item.sourceRefs.length} illustrative references; unverified</dd>
                <dt>Constraints</dt>
                <dd>{item.constraints.join(' ')}</dd>
              </dl>
            </article>{/each}
        </section>{/if}
      <div class="mutations-gallery">
        {#each visible as mutation (mutation.id)}{@const dimension = dimensions.find(
            (item) => item.id === mutation.dimension,
          )!}
          <article
            class="mutation-card"
            class:selected={selected.includes(mutation.id)}
            class:rejected={mutation.approvalStatus === 'rejected'}
            style:--dimension-color={dimension.color}
          >
            <div class="variation-image">
              {#if !scoped}<img src={imagePath(seed.image)} alt="" loading="lazy" />{/if}<span
                class="tag">{mutation.dimension}</span
              ><label
                ><input
                  type="checkbox"
                  aria-label={`Select variation ${mutation.title}`}
                  checked={selected.includes(mutation.id)}
                  disabled={mutation.approvalStatus === 'rejected'}
                  onchange={() => toggle(mutation.id)}
                /></label
              >
            </div>
            <button
              class="mutation-open"
              aria-label={`Inspect variation ${mutation.title}`}
              onclick={() => focus(mutation)}
              ><h3>{mutation.title}</h3>
              <p>{mutation.proposedChange}</p></button
            >
            <div class="mutation-meta">
              <span>{mutation.audience}</span><span>{mutation.format}</span><span
                >Parent: {seed.title}</span
              ><span>{mutation.sourceRefs.length} references · unverified</span><span
                >{mutation.approvalStatus}{mutation.inputRevision !== seed.revision
                  ? ' · seed changed'
                  : ''}</span
              >
            </div>
            <footer>
              <button class="text-button" onclick={() => focus(mutation)}>Refine</button><button
                class="text-button"
                disabled={mutation.approvalStatus !== 'pending'}
                onclick={() => onreject(mutation.id)}>Reject</button
              ><button
                class="button"
                disabled={Boolean(mutation.savedIdeaId) ||
                  mutation.approvalStatus === 'rejected' ||
                  mutation.inputRevision !== seed.revision}
                onclick={() => onsave(mutation)}
                >{mutation.savedIdeaId ? 'Saved to Board' : 'Accept & save to Board'}</button
              >
            </footer>
          </article>{:else}<div class="empty-state">
            <Icon name="sparkles" size={30} /><strong
              >{seedMutations.length
                ? 'No variations in this dimension'
                : 'One idea. Several possible directions.'}</strong
            >
            <p>Choose dimensions and generate an explicitly simulated batch.</p>
          </div>{/each}
      </div>
      {#if focused}<section class="mutation-detail" aria-label="Mutation inspector">
          <div class="flex items-center justify-between">
            <h3>Variation inspector</h3>
            <button
              class="icon-button"
              aria-label="Close variation inspector"
              onclick={() => (focusedId = '')}><Icon name="x" size={15} /></button
            >
          </div>
          <span class="tag">{focused.dimension} · {focused.approvalStatus} · simulated</span>
          <h4>{focused.title}</h4>
          <label class="form-label"
            >Proposed change<textarea rows="4" bind:value={draft}></textarea></label
          >
          <p>{focused.constraints.join(' ')}</p>
          <button
            class="button"
            disabled={!draft.trim() || focused.approvalStatus !== 'pending'}
            onclick={() => onrefine(focused.id, draft.trim())}>Save proposal refinement</button
          >
        </section>{/if}
    </div>
  </div>
</section>

<style>
  .mutation-view {
    padding: 18px;
  }
  .mutation-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 20px;
  }
  .mutation-heading h2 {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 16px;
  }
  .mutation-heading h2 :global(svg) {
    color: var(--teal);
  }
  .mutation-heading p {
    color: var(--muted);
    font-size: 11px;
    margin-top: 7px;
  }
  .mutation-workspace {
    display: grid;
    grid-template-columns: 215px minmax(0, 1fr);
    gap: 20px;
  }
  .seed-panel {
    background: light-dark(var(--bg-elevated), #0d1c25);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 14px;
  }
  .seed-panel .form-label {
    margin-top: 0;
    font-size: 10px;
  }
  .seed-panel select {
    width: 100%;
    text-overflow: ellipsis;
  }
  .seed-image {
    width: 100%;
    height: 110px;
    object-fit: cover;
    object-position: 65% 55%;
    border-radius: 6px;
    margin: 12px 0;
  }
  .seed-panel h3 {
    font-size: 13px;
    line-height: 1.55;
    margin: 9px 0;
  }
  .seed-panel p,
  .seed-panel dd {
    font-size: 10px;
    line-height: 1.7;
    color: var(--muted);
  }
  dl {
    margin: 12px 0;
  }
  dt {
    color: var(--text-primary);
    font-size: 10px;
    margin-top: 9px;
  }
  dd {
    margin: 3px 0;
    overflow-wrap: anywhere;
  }
  .seed-panel h4 {
    font-size: 12px;
    margin: 18px 0 10px;
  }
  .dimension-options {
    display: grid;
    gap: 6px;
    margin-bottom: 14px;
  }
  .dimension-options label {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 10px;
    padding: 8px;
    border: 1px solid var(--border);
    border-inline-start: 2px solid var(--dimension-color);
    border-radius: 5px;
  }
  .dimension-options input,
  .variation-image input {
    accent-color: var(--teal);
  }
  .seed-panel .simulation-note {
    font-size: 10px;
    margin-top: 12px;
  }
  .relationship-header {
    display: flex;
    align-items: center;
    gap: 10px;
    color: var(--muted);
    font-size: 10px;
    margin-bottom: 14px;
  }
  .seed-token {
    display: flex;
    gap: 7px;
    align-items: center;
    padding: 8px 10px;
    background: light-dark(var(--bg-overlay), #173c3c);
    border: 1px solid light-dark(oklch(0.62 0.058 179.3), #2c6056);
    border-radius: 6px;
    color: var(--teal);
    white-space: nowrap;
  }
  .dimension-groups {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 20px;
  }
  .dimension-group {
    display: flex;
    align-items: center;
    gap: 10px;
    background: var(--raised);
    border: 1px solid var(--border);
    border-inline-start: 2px solid var(--dimension-color);
    border-radius: 8px;
    padding: 12px;
    text-align: start;
  }
  .dimension-group > span {
    color: var(--dimension-color);
  }
  .dimension-group strong {
    font-size: 12px;
  }
  .dimension-group small {
    display: block;
    color: var(--muted);
    font-size: 10px;
    margin-top: 4px;
  }
  .dimension-group > :last-child {
    margin-inline-start: auto;
  }
  .gallery-controls {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    align-items: center;
    flex-wrap: wrap;
    margin-bottom: 12px;
  }
  .mutation-filters {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
  }
  .mutation-filters button {
    background: transparent;
    padding: 6px 8px;
    color: var(--muted);
    font-size: 10px;
    border-radius: 5px;
    border: 1px solid var(--border);
    text-transform: capitalize;
  }
  .mutation-filters button.active {
    color: var(--teal);
    background: var(--teal-soft);
    border-color: light-dark(oklch(0.62 0.055 177.2), #3d6c61);
  }
  .mutation-actions {
    display: flex;
    gap: 7px;
    align-items: center;
    flex-wrap: wrap;
    margin-bottom: 14px;
  }
  .mutation-actions > span {
    color: var(--muted);
    font-size: 10px;
    margin-inline-end: auto;
  }
  .mutation-actions .button {
    font-size: 10px;
    padding: 6px 8px;
  }
  .mutations-gallery {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(205px, 1fr));
    gap: 12px;
  }
  .mutation-card {
    background: light-dark(var(--bg-elevated), #0c1b24);
    border: 1px solid var(--border);
    border-top: 2px solid var(--dimension-color);
    border-radius: 8px;
    overflow: hidden;
    min-width: 0;
  }
  .mutation-card.selected {
    border-color: var(--teal);
  }
  .mutation-card.rejected {
    opacity: 0.6;
  }
  .variation-image {
    position: relative;
    height: 95px;
    overflow: hidden;
  }
  .variation-image img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 65% 55%;
  }
  .variation-image > .tag {
    position: absolute;
    left: 8px;
    top: 8px;
    color: var(--dimension-color);
    text-transform: capitalize;
  }
  .variation-image label {
    position: absolute;
    right: 8px;
    top: 8px;
  }
  .mutation-open {
    text-align: start;
    padding: 12px;
    background: transparent;
    display: block;
    width: 100%;
  }
  .mutation-open h3 {
    font-size: 12px;
    line-height: 1.55;
    overflow-wrap: anywhere;
  }
  .mutation-open p {
    font-size: 10px;
    color: var(--muted);
    line-height: 1.7;
    margin-top: 7px;
  }
  .mutation-meta {
    display: grid;
    gap: 5px;
    padding: 0 12px 12px;
    font-size: 9px;
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .mutation-card footer {
    border-top: 1px solid var(--border);
    display: flex;
    gap: 8px;
    padding: 10px;
    flex-wrap: wrap;
    align-items: center;
  }
  .mutation-card footer > .button {
    font-size: 9px;
    padding: 5px 7px;
    width: 100%;
  }
  .comparison {
    display: flex;
    overflow-x: auto;
    gap: 12px;
    margin-bottom: 16px;
    padding-bottom: 10px;
  }
  .comparison article {
    flex: 1 0 220px;
    padding: 14px;
    border: 1px solid light-dark(oklch(0.62 0.049 164.9), #446858);
    border-radius: 8px;
    background: light-dark(var(--bg-overlay), #11282b);
  }
  .comparison h3 {
    font-size: 12px;
    line-height: 1.6;
    margin: 9px 0;
  }
  .comparison p,
  .comparison dd {
    font-size: 11px;
    color: var(--muted);
    line-height: 1.7;
  }
  .mutation-detail {
    padding: 16px;
    border: 1px solid var(--border);
    border-radius: 8px;
    margin-top: 16px;
  }
  .mutation-detail h3 {
    font-size: 14px;
  }
  .mutation-detail h4 {
    font-size: 12px;
    margin: 12px 0;
  }
  .mutation-detail p {
    font-size: 11px;
    color: var(--muted);
    line-height: 1.7;
    margin-bottom: 12px;
  }
  .mutations-gallery > .empty-state {
    grid-column: 1/-1;
  }
  .text-button:disabled {
    opacity: 0.4;
  }
  @media (max-width: 760px) {
    .mutation-workspace {
      grid-template-columns: 1fr;
    }
    .seed-panel {
      display: grid;
      grid-template-columns: 1fr;
      gap: 4px;
    }
    .seed-image {
      height: 140px;
    }
    .mutation-heading {
      align-items: start;
      flex-wrap: wrap;
    }
    .mutation-heading h2 {
      font-size: 15px;
    }
    .dimension-options {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .mutation-view {
      padding: 12px;
    }
    .mutations-gallery {
      grid-template-columns: 1fr;
    }
    .relationship-header {
      flex-wrap: wrap;
    }
    .dimension-group {
      padding: 10px;
    }
    .dimension-group strong {
      font-size: 10px;
    }
  }
</style>
