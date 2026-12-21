<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { productionSession } from '$lib/integration/session';
  import { resolveScopedProjectContext } from '$lib/integration/project-scope';
  import { storySpaces } from '$lib/integration/story-spaces.svelte';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { CompareWorkspace } from '$lib/compare-versions/workspace.svelte';
  import { layers } from '$lib/compare-versions/models';
  import { promiseDelta } from '$lib/compare-versions/compare';
  import VersionStack from './VersionStack.svelte';
  import Canvas from './Canvas.svelte';
  import Inspector from './Inspector.svelte';
  import ReviewPanels from './ReviewPanels.svelte';
  import Dialog from './Dialog.svelte';
  import '$lib/compare-versions/workspace.css';
  const session = productionSession();
  const registry = workspaceRegistry(session);
  const stories = storySpaces(session);
  const standaloneW = session.owner(CompareWorkspace);
  let hydrated = $state(false);
  let snapshotLabel = $state('');
  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedProjectContext(registry.data, urlSearch));
  let w = $derived(
    scopeCtx.scoped
      ? stories.compareVersionsFor(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable)
      : standaloneW,
  );
  $effect(() => {
    if (scopeCtx.scoped) {
      stories.syncCompareVersions(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable);
    }
  });
  onMount(() => {
    hydrated = true;
  });
  let pending = $derived(
    w.hasPair
      ? w.all.filter(
          (c) =>
            !w.session.review.decisions[c.id] ||
            ['Needs review', 'Request verification', 'Deferred'].includes(w.verdict(c)),
        ).length
      : 0,
  );
  function captureScopedSnapshot(event: SubmitEvent) {
    event.preventDefault();
    if (!scopeCtx.scoped || !scopeCtx.editable) return;
    const label = snapshotLabel.trim() || `Snapshot ${w.versions.length + 1}`;
    const script = registry.scriptFor(session, scopeCtx.project);
    if (script) {
      script.saveRevision('snapshot', label, 'Captured from Compare Versions');
      registry.markChanged();
      stories.syncCompareVersions(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable);
    } else {
      w.snapshot(label, false);
    }
    snapshotLabel = '';
  }
</script>

<svelte:head><title>Compare Versions · VAS</title></svelte:head>
<div
  class="cv-workspace"
  data-hydrated={hydrated}
  data-scoped={scopeCtx.scoped}
  data-readonly={scopeCtx.scoped && !scopeCtx.editable}
>
  {#if scopeCtx.scoped}
    <div class="cv-scoped-banner" role="status">
      <strong>SESSION PROJECT · {scopeCtx.project.title}</strong>
      <span
        >({scopeCtx.workspace.name} · {scopeCtx.project.status}) — Canonical Compare Versions engine
        backed by this project's real Script snapshots.</span
      >
      <a class="button" href={portalHref(scopeCtx.project)}>Project Overview</a>
      <a class="button" href={portalHref(scopeCtx.project, 'script')}>Open Script</a>
    </div>
  {/if}
  <header class="cv-heading">
    <span class="cv-glyph"><Icon name="layers" size={34} /></span>
    <div>
      <h1>Compare Versions</h1>
      <p>Review narrative changes, trace their evidence, and choose what to carry forward.</p>
    </div>
    {#if !scopeCtx.scoped}
      <label class="cv-project"
        ><small>DEMO PROJECT</small><select
          aria-label="Comparison project"
          value={w.project}
          onchange={(e) => w.switchProject(e.currentTarget.value)}
          ><option value="valley">Restoring the Valley · Documentary</option><option value="vsa"
            >Intelligent Delegation · Technical</option
          ></select
        ></label
      >
    {/if}
  </header>
  {#if !w.hasPair}
    <section class="cv-empty-project" aria-label="Empty project Compare Versions">
      <h2>Not enough project revisions to compare yet</h2>
      <p>
        This project currently has <strong>{w.versions.length}</strong> recorded revision. Capture another
        snapshot of your Script working draft below (or from Script) to open a side-by-side comparison
        in the canonical Compare Versions engine.
      </p>
      {#if !w.readOnly}
        <form class="cv-empty-form" onsubmit={captureScopedSnapshot}>
          <input
            aria-label="Comparison snapshot label"
            dir="auto"
            placeholder="Snapshot label (e.g. Draft v1 baseline)"
            bind:value={snapshotLabel}
          />
          <button type="submit" class="button primary">Capture project snapshot</button>
        </form>
      {/if}
    </section>
  {:else}
    <div class="cv-toolbar">
      <label class="cv-search"
        ><Icon name="search" /><input
          aria-label="Search changes"
          placeholder="Search changes, beats, references…"
          bind:value={w.query}
        /></label
      >
      <div class="cv-tabs">
        {#each ['All', ...layers] as l}<button
            class:active={w.layer === l}
            aria-pressed={w.layer === l}
            onclick={() => (w.layer = l)}>{l}</button
          >{/each}
      </div>
      <button onclick={() => w.open('Create snapshot')}><Icon name="camera" />Snapshot</button
      ><button onclick={() => w.open('Three-way compare')}
        ><Icon name="network" />Three-way compare</button
      ><button onclick={() => w.open('Export review')}><Icon name="download" />Export review</button
      >
    </div>
    <div class="cv-health">
      <strong><Icon name="chart" />Comparison health</strong><b>{w.all.length} changes</b><span
        data-risk="High"
        >{w.all.filter((c) => c.risk === 'High' && c.warning).length} high-risk shifts</span
      ><span
        >{w.b.units.flatMap((u) => u.refs).filter((r) => !r.available || r.current !== r.version)
          .length} reference warnings</span
      ><span>{pending} pending</span>{#if w.merge}<span
          >{w.merge.conflicts.filter(
            (c) =>
              !w.session.review.resolutions[c.id] ||
              w.session.review.resolutions[c.id].choice === 'Defer',
          ).length} open conflicts</span
        >{/if}<label class="cv-inline"
        ><input type="checkbox" aria-label="Blind compare" bind:checked={w.blind} />Blind compare</label
      ><button onclick={() => w.open('Narrative promise')}>{promiseDelta(w.a, w.b)} ↗</button>
    </div>
    {#if w.blind}<div class="cv-notice">
        Version identities hidden. Preliminary preference <select
          aria-label="Blind preference"
          value={w.session.review.preference}
          onchange={(e) => w.prefer(e.currentTarget.value)}
          ><option value="">Undecided</option><option>Version A</option><option>Version B</option
          ><option>No preference</option></select
        >
      </div>{:else if w.session.review.preference}<div class="cv-notice">
        Blind preference · {w.session.review.preference}
        {w.session.review.preference === 'Version A'
          ? '(' + w.a.label + ')'
          : w.session.review.preference === 'Version B'
            ? '(' + w.b.label + ')'
            : ''} · review decisions remain separate.
      </div>{/if}
    <div class="cv-filterbar">
      <label
        >Type <select aria-label="Filter change type" bind:value={w.kind}
          >{#each ['All', 'Moved', 'Added', 'Removed', 'Modified', 'Split', 'Merged', 'Unresolved'] as kind}<option
              >{kind}</option
            >{/each}</select
        ></label
      >
      <label
        >Risk <select aria-label="Filter risk" bind:value={w.risk}
          >{#each ['All', 'High', 'Medium', 'Low'] as x}<option>{x}</option>{/each}</select
        ></label
      ><label
        >Decision <select aria-label="Filter decision" bind:value={w.status}
          >{#each ['All', 'Pending', 'Accepted', 'Rejected', 'Deferred', 'Needs review', 'Request verification', 'Confirmed shift', 'Dismissed'] as x}<option
              >{x}</option
            >{/each}</select
        ></label
      ><label
        >Sort <select aria-label="Sort ledger" bind:value={w.sort}
          ><option>Narrative order</option><option>Layer</option><option>Risk</option></select
        ></label
      ><span class="cv-spacer"></span><button
        disabled={w.readOnly || !w.session.past.length}
        onclick={() => w.history()}>Undo</button
      ><button disabled={w.readOnly || !w.session.future.length} onclick={() => w.history(true)}
        >Redo</button
      ><button class="cv-inspector-trigger" onclick={() => w.open('Change Inspector')}
        >Open inspector</button
      >
    </div>
    {#if w.message}<p class="cv-feedback" role="status">
        {w.message}
      </p>{/if}{#if w.error && !w.dialog}<p class="cv-error" role="alert">{w.error}</p>{/if}
    <div class="cv-main">
      <VersionStack {w} /><Canvas {w} />
      <aside class="cv-inspector"><Inspector {w} /></aside>
    </div>
    <ReviewPanels {w} />{#if w.dialog}{#key w.dialog + w.detail}<Dialog {w} />{/key}{/if}
  {/if}
</div>

<style>
  .cv-scoped-banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    margin-bottom: 12px;
    border-radius: 10px;
    border: 1px solid rgba(115, 207, 198, 0.35);
    background: rgba(15, 23, 42, 0.7);
    font-size: 0.85rem;
  }
  .cv-empty-project {
    padding: 20px;
    margin: 12px 0;
    border-radius: 12px;
    border: 1px solid rgba(148, 163, 184, 0.25);
    background: rgba(15, 23, 42, 0.55);
  }
  .cv-empty-form {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }
  .cv-empty-form input {
    flex: 1 1 220px;
    padding: 7px 10px;
    border-radius: 8px;
    border: 1px solid rgba(148, 163, 184, 0.35);
    background: rgba(15, 23, 42, 0.7);
    color: inherit;
  }
</style>
