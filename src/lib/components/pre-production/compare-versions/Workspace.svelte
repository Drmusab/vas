<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { productionSession } from '$lib/integration/session';
  import { resolveScopedProjectContext } from '$lib/integration/project-scope';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import ScopedStoryView from '$lib/components/pre-production/story/ScopedStoryView.svelte';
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
  const w = session.owner(CompareWorkspace);
  let hydrated = $state(false);
  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedProjectContext(registry.data, urlSearch));
  onMount(() => {
    hydrated = true;
  });
  let pending = $derived(
    w.all.filter(
      (c) =>
        !w.session.review.decisions[c.id] ||
        ['Needs review', 'Request verification', 'Deferred'].includes(w.verdict(c)),
    ).length,
  );
</script>

<svelte:head><title>Compare Versions · VAS</title></svelte:head>
{#if scopeCtx.scoped}
  <ScopedStoryView
    kind="compare-versions"
    workspace={scopeCtx.workspace}
    project={scopeCtx.project}
    editable={scopeCtx.editable}
    {hydrated}
  />
{:else}
  <div class="cv-workspace" data-hydrated={hydrated}>
    <header class="cv-heading">
      <span class="cv-glyph"><Icon name="layers" size={34} /></span>
      <div>
        <h1>Compare Versions</h1>
        <p>Review narrative changes, trace their evidence, and choose what to carry forward.</p>
      </div>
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
    </header>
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
        disabled={!w.session.past.length}
        onclick={() => w.history()}>Undo</button
      ><button disabled={!w.session.future.length} onclick={() => w.history(true)}>Redo</button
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
  </div>
{/if}
