<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { NarrativeStore } from '$lib/narrative/narrative.state.svelte';
  import { frameworks } from '$lib/narrative/models';
  import { timecode } from '$lib/transcript/domain';
  import DigitalTwin from './DigitalTwin.svelte';
  import StoryOutline from './StoryOutline.svelte';
  import Relationships from './Relationships.svelte';
  import BeatInspector from './BeatInspector.svelte';
  import StoryCouncil from './StoryCouncil.svelte';
  import NarrativeDialogs from './NarrativeDialogs.svelte';
  import '$lib/narrative/narrative.css';
  import { productionSession } from '$lib/integration/session';
  import { resolveScopedProjectContext, scopedModuleHref } from '$lib/integration/project-scope';
  import { researchSpaces } from '$lib/integration/research-spaces.svelte';
  import { storySpaces } from '$lib/integration/story-spaces.svelte';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  const session = productionSession();
  const registry = workspaceRegistry(session);
  const stories = storySpaces(session);
  const research = researchSpaces(session);
  const standaloneStore = session.owner(NarrativeStore);
  let hydrated = $state(false);
  let chapterTitle = $state('');
  let beatTitle = $state('');
  let beatPurpose = $state('');
  let selectedResearchOption = $state('');
  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedProjectContext(registry.data, urlSearch));
  let store = $derived(
    scopeCtx.scoped
      ? stories.narrativeFor(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable)
      : standaloneStore,
  );
  $effect(() => {
    if (scopeCtx.scoped) store.setReadOnly(!scopeCtx.editable);
  });
  let staleAnchors = $derived(scopeCtx.scoped ? stories.staleAnchorsFor(scopeCtx.project) : []);
  let projectEvidenceOptions = $derived.by(() => {
    if (!scopeCtx.scoped) return [];
    try {
      const rStore = research.find(scopeCtx.workspace.workspaceId);
      const pid = scopeCtx.project.projectId;
      const items: {
        value: string;
        type: 'claim' | 'research_source';
        targetId: string;
        sourceRevision: number;
        label: string;
      }[] = [];
      for (const claim of rStore.data.claims.filter((c) => c.projectId === pid)) {
        items.push({
          value: `claim|${claim.id}`,
          type: 'claim',
          targetId: claim.id,
          sourceRevision: claim.revision,
          label: `Claim ${claim.id} (r${claim.revision} · ${claim.status}) — ${claim.text.slice(0, 80)}`,
        });
      }
      for (const source of rStore.data.sources.filter((s) => s.projectId === pid)) {
        const snap = rStore.data.snapshots.find((v) => v.id === source.currentSnapshotId);
        items.push({
          value: `research_source|${source.id}`,
          type: 'research_source',
          targetId: source.id,
          sourceRevision: snap?.version ?? 1,
          label: `Source ${source.id} (v${snap?.version ?? 1}) — ${source.title}`,
        });
      }
      return items;
    } catch {
      return [];
    }
  });
  onMount(() => {
    hydrated = true;
    if (!scopeCtx.scoped) {
      standaloneStore.councilOpen = window.innerWidth > 1250;
    }
  });
  let claimRefs = $derived(
    store.data.anchors.filter(
      (a) => a.type === 'claim' && store.data.beats.some((b) => b.anchorIds.includes(a.id)),
    ),
  );
  function createFirstBeat(event: SubmitEvent) {
    event.preventDefault();
    if (scopeCtx.scoped && !scopeCtx.editable) return;
    const id = store.createChapterAndBeat(
      chapterTitle || 'Opening Chapter',
      beatTitle,
      beatPurpose,
    );
    if (id) {
      if (scopeCtx.scoped) registry.markChanged();
      chapterTitle = '';
      beatTitle = '';
      beatPurpose = '';
    }
  }
  function attachSelectedEvidence() {
    if (!scopeCtx.scoped || !scopeCtx.editable || !store.beat || !selectedResearchOption) return;
    const found = projectEvidenceOptions.find((o) => o.value === selectedResearchOption);
    if (!found) return;
    if (
      store.attachResearchAnchor(store.beat.id, {
        type: found.type,
        targetId: found.targetId,
        sourceRevision: found.sourceRevision,
        label: found.label,
      })
    ) {
      registry.markChanged();
    }
  }
  function keys(e: KeyboardEvent) {
    if (scopeCtx.scoped && !scopeCtx.editable) return;
    if (store.dialog || ['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName))
      return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) store.redo();
      else store.undo();
    }
    if (e.altKey && ['ArrowUp', 'ArrowDown'].includes(e.key) && store.beat && store.chapter) {
      e.preventDefault();
      store.run({
        type: 'move',
        id: store.beat.id,
        chapterId: store.chapter.id,
        index: store.chapter.beatIds.indexOf(store.beat.id) + (e.key === 'ArrowUp' ? -1 : 1),
      });
    }
  }
</script>

<svelte:window onkeydown={keys} />
<div
  class="narrative-workspace"
  class:n-compact={store.compact}
  data-hydrated={hydrated}
  data-scoped={scopeCtx.scoped}
>
  {#if scopeCtx.scoped}
    <div class="n-scoped-banner" role="status">
      <span class="n-badge">SESSION PROJECT</span>
      <span>
        Scoped Narrative Structure for <strong dir="auto">{scopeCtx.project.title}</strong>
        ({scopeCtx.workspace.name} · {scopeCtx.project.status}). Zero foreign CT/VSA fixtures
        attached.
      </span>
      <div class="n-actions">
        <a class="button" href={portalHref(scopeCtx.project)}>Project Overview</a>
        <a
          class="button"
          href={scopedModuleHref('/pre-production/research/sources-evidence', scopeCtx.project)}
          >Research Lab</a
        >
        <a class="button" href={scopedModuleHref('/pre-production/transcript', scopeCtx.project)}
          >Transcript</a
        >
        <a class="button primary" href={portalHref(scopeCtx.project, 'script')}>
          {scopeCtx.editable ? 'Open Script' : 'Inspect Script (read-only)'}
        </a>
      </div>
    </div>
    {#if !scopeCtx.editable}
      <p class="n-warning" role="status">
        Read-only ({scopeCtx.project.status}): Narrative editing is locked while this project is
        {scopeCtx.project.status}. Existing chapters, beats, and Research anchors remain
        inspectable.
      </p>
    {/if}
    {#if staleAnchors.length > 0}
      <div class="n-warning n-stale-panel" role="alert" aria-label="Stale Research anchors">
        <strong>Stale Research evidence detected ({staleAnchors.length}):</strong>
        <ul>
          {#each staleAnchors as item (item.anchorId)}
            <li>{item.message}</li>
          {/each}
        </ul>
      </div>
    {/if}
  {/if}
  <header class="n-heading">
    <div>
      <span class="n-eyebrow">STORY INTELLIGENCE / NARRATIVE ARCHITECTURE</span>
      <h1>
        Narrative Structure <span class="n-badge"
          >{scopeCtx.scoped ? 'Project draft' : 'V4 · Local draft'}</span
        >
      </h1>
      <p>Shape the story. Preserve its sources.</p>
    </div>
    <div class="n-actions">
      <button
        class="button"
        disabled={!store.history.past.length || (scopeCtx.scoped && !scopeCtx.editable)}
        onclick={() => store.undo()}
        title="Ctrl/⌘ Z">↶ Undo</button
      ><button
        class="button"
        disabled={!store.history.future.length || (scopeCtx.scoped && !scopeCtx.editable)}
        onclick={() => store.redo()}
        title="Ctrl/⌘ Shift Z">↷ Redo</button
      ><button class="button" onclick={() => (store.dialog = 'history')}
        ><Icon name="clock" size={14} /> Revisions</button
      ><button
        class="button"
        disabled={scopeCtx.scoped && !store.hasBeats}
        aria-pressed={store.councilOpen}
        onclick={() => (store.councilOpen = !store.councilOpen)}
        ><Icon name="bot" size={15} /> Council</button
      >
    </div>
  </header>
  {#if scopeCtx.scoped && !store.hasBeats}
    <section class="panel n-empty-project" aria-label="Empty project narrative">
      <span class="n-eyebrow">EMPTY NARRATIVE ARCHITECTURE · {scopeCtx.project.title}</span>
      <h2>No chapters or story beats in this project yet.</h2>
      <p>
        Create your first chapter and story beat below, then anchor it to verified Research claims
        or sources from <strong dir="auto">{scopeCtx.project.title}</strong> and hand it off to Script
        via human review.
      </p>
      {#if scopeCtx.editable}
        <form class="n-empty-form" onsubmit={createFirstBeat}>
          <div class="n-empty-grid">
            <label>
              First chapter title
              <input
                aria-label="First chapter title"
                dir="auto"
                required
                placeholder="e.g. خرائط بغداد التاريخية"
                bind:value={chapterTitle}
              />
            </label>
            <label>
              First story beat title
              <input
                aria-label="First story beat title"
                dir="auto"
                required
                placeholder="e.g. كيف غيّر نهر دجلة حدود المدينة"
                bind:value={beatTitle}
              />
            </label>
          </div>
          <label>
            Beat purpose / editorial intent
            <input
              aria-label="First beat purpose"
              dir="auto"
              placeholder="What this beat proves or explains for viewers"
              bind:value={beatPurpose}
            />
          </label>
          <div class="n-actions">
            <button type="submit" class="button primary"
              ><Icon name="plus" size={14} />Create first chapter &amp; beat</button
            >
          </div>
        </form>
      {/if}
    </section>
  {:else}
    <section class="panel n-context" aria-label="Narrative project context">
      {#if store.data.asset.thumbnail}<img
          src={store.data.asset.thumbnail}
          alt="Illustrative CT reference"
        />{:else}<span class="n-project-icon"><Icon name="workflow" size={30} /></span>{/if}
      <div class="n-project-text">
        {#if scopeCtx.scoped}
          <strong dir="auto">{store.data.title}</strong>
        {:else}
          <select
            aria-label="Narrative project"
            value={store.datasetId}
            onchange={(e) => store.switchDataset(e.currentTarget.value)}
            >{#each store.datasets as d}<option value={d.id}>{d.title}</option>{/each}</select
          >
        {/if}
        <p>
          {timecode(store.data.asset.durationMs).slice(3)} source edition · {store.data.asset.id} · source
          r1 · narrative r{store.data.revision}
        </p>
      </div>
      <label class="n-field"
        >Narrative framework<select
          aria-label="Narrative framework"
          disabled={scopeCtx.scoped && !scopeCtx.editable}
          value={store.data.framework}
          onchange={(e) => store.run({ type: 'framework', value: e.currentTarget.value })}
          >{#each frameworks as f}<option>{f}</option>{/each}</select
        ></label
      >
      <span class="n-badge">{store.data.review} review</span>
    </section>
    {#if scopeCtx.scoped}
      <section class="panel n-research-bridge" aria-label="Canonical Research evidence bridge">
        <div>
          <strong>Link canonical Research evidence to selected beat</strong>
          <small>
            {#if store.beat}
              Selected beat: <code dir="auto">{store.beat.id}</code> · {store.beat.title} (r{store
                .beat.revision}) · {store.beat.anchorIds.length} anchor{store.beat.anchorIds
                .length === 1
                ? ''
                : 's'}
            {:else}
              Select a beat below to anchor Research evidence.
            {/if}
          </small>
        </div>
        {#if projectEvidenceOptions.length > 0 && scopeCtx.editable}
          <div class="n-bridge-controls">
            <select aria-label="Project Research evidence" bind:value={selectedResearchOption}>
              <option value="">Choose a Research claim or source…</option>
              {#each projectEvidenceOptions as opt (opt.value)}
                <option value={opt.value}>{opt.label}</option>
              {/each}
            </select>
            <button
              type="button"
              class="button primary"
              disabled={!store.beat || !selectedResearchOption}
              onclick={attachSelectedEvidence}
            >
              Anchor to selected beat
            </button>
          </div>
        {:else}
          <small>
            No Research sources or claims recorded in this project yet. Add one in
            <a
              href={scopedModuleHref('/pre-production/research/sources-evidence', scopeCtx.project)}
              >Research Lab</a
            >
            to ground beats with traceable revisions.
          </small>
        {/if}
      </section>
    {:else}
      <p class="n-disclosure">
        {store.data.projectId === 'ct'
          ? 'Sample educational project · not clinically verified.'
          : 'Illustrative technical project.'} In-memory editing · reload resets drafts · council recommendations
        are simulated.
      </p>
    {/if}
    <div class="n-metrics" aria-label="Structural overview">
      <button onclick={() => (store.view = 'Beats')}
        ><Icon name="layers" size={17} /><strong>{store.data.chapters.length}</strong> Chapters</button
      >
      <button onclick={() => (store.view = 'Beats')}
        ><Icon name="list" size={17} /><strong>{store.data.beats.length}</strong> Story beats</button
      >
      <button onclick={() => (store.mode = 'Arc View')}
        ><Icon name="network" size={17} /><strong>{store.data.threads.length}</strong> Threads</button
      >
      <button
        onclick={() => {
          store.view = 'Beats';
          const linked = store.data.beats.find((b) =>
            b.anchorIds.some((id) => claimRefs.some((a) => a.id === id)),
          );
          if (linked) store.selectBeat(linked.id);
        }}
        title={`${claimRefs.length} references across ${new Set(claimRefs.map((a) => a.targetId)).size} unique Research claims`}
        ><Icon name="shield" size={17} /><strong
          >{new Set(claimRefs.map((a) => a.targetId)).size}</strong
        >
        Claims <small>· {claimRefs.length} refs</small></button
      >
      <button
        onclick={() => {
          store.view = 'Dependencies';
          document.getElementById('n-review')?.scrollIntoView({ block: 'nearest' });
        }}
        ><Icon name="warning" size={17} /><strong>{store.findings.length}</strong> Open findings</button
      >
      <button onclick={() => (store.dialog = 'history')}
        ><Icon name="clipboard" size={17} /><strong
          >{store.ready.complete}/{store.ready.total}</strong
        > Readiness gates</button
      >
    </div>
    <nav class="n-toolbar" aria-label="Narrative workspace views">
      <div class="n-tabs">
        {#each ['Overview', 'Beats', 'Dependencies', 'Promise / Payoff', 'Proposals'] as view}<button
            class:active={store.view === view}
            aria-pressed={store.view === view}
            onclick={() => (store.view = view as typeof store.view)}>{view}</button
          >{/each}
      </div>
      <div class="n-actions">
        <label><input type="checkbox" bind:checked={store.compact} /> Compact</label><button
          class="button"
          aria-pressed={store.inspectorOpen}
          onclick={() => (store.inspectorOpen = !store.inspectorOpen)}>Inspector</button
        >
      </div>
    </nav>
    {#if store.error && !store.dialog}<p role="alert" class="n-warning">{store.error}</p>{/if}
    <div class="n-layout" class:with-council={store.councilOpen}>
      <main class="n-editor">
        <DigitalTwin {store} />
        <div class="n-work-grid" class:without-inspector={!store.inspectorOpen}>
          <StoryOutline {store} />
          <Relationships {store} />
          {#if store.inspectorOpen}<BeatInspector {store} />{/if}
        </div>
      </main>
      {#if store.councilOpen}<StoryCouncil {store} />{/if}
    </div>
    <footer class="n-status" role="status">
      {store.notice || 'Select a beat to inspect its sources and relationships.'}<span
        >Alt ↑/↓ reorder selected beat · Ctrl/⌘ Z undo</span
      >
    </footer>
    <NarrativeDialogs {store} />
  {/if}
</div>

<style>
  .n-scoped-banner {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    padding: 10px 14px;
    margin-bottom: 14px;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: var(--panel, #101e28);
    font-size: 12px;
  }
  .n-scoped-banner .n-actions {
    margin-inline-start: auto;
  }
  .n-stale-panel ul {
    margin: 6px 0 0;
    padding-inline-start: 18px;
  }
  .n-empty-project {
    max-width: 780px;
    padding: 24px;
    display: grid;
    gap: 14px;
    margin-top: 12px;
  }
  .n-empty-project h2,
  .n-empty-project p {
    margin: 0;
  }
  .n-empty-form {
    display: grid;
    gap: 12px;
  }
  .n-empty-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 10px;
  }
  .n-empty-form label {
    display: grid;
    gap: 4px;
    font-size: 12px;
    color: var(--muted);
  }
  .n-empty-form input,
  .n-bridge-controls select {
    padding: 8px 10px;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: #11252f;
    color: var(--text);
    font-size: 13px;
  }
  .n-research-bridge {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
    padding: 12px 16px;
    margin: 12px 0;
  }
  .n-research-bridge > div:first-child {
    display: grid;
    gap: 3px;
  }
  .n-research-bridge small {
    color: var(--muted);
    font-size: 12px;
  }
  .n-bridge-controls {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
  }
</style>
