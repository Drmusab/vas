<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import ProductionLinks from '$lib/components/shared/ProductionLinks.svelte';
  import { onMount, onDestroy } from 'svelte';
  import {
    Clapperboard,
    Search,
    Layers,
    LayoutGrid,
    ScanLine,
    GitBranch,
    Download,
    Undo2,
    Redo2,
    ListFilter,
    PanelLeft,
    PanelRight,
    Link2,
    Clock3,
    Flag,
    Images,
    CheckCheck,
    History,
    Plus,
  } from 'lucide-svelte';
  import { StoryboardWorkspace } from '$lib/storyboard/workspace.svelte';
  import { projects } from '$lib/storyboard/fixtures';
  import { clock, modalities, reviews } from '$lib/storyboard/models';
  import { coverage, status } from '$lib/storyboard/planning';
  import Navigator from './Navigator.svelte';
  import Canvas from './Canvas.svelte';
  import Inspector from './Inspector.svelte';
  import Strip from './Strip.svelte';
  import Dialog from './Dialog.svelte';
  import '$lib/storyboard/workspace.css';
  import { productionSession } from '$lib/integration/session';
  import { resolveScopedProjectContext, scopedModuleHref } from '$lib/integration/project-scope';
  import { productionSpaces } from '$lib/integration/production-spaces.svelte';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  const session = productionSession();
  const registry = workspaceRegistry(session);
  const spaces = productionSpaces(session);
  const standaloneW = session.owner(StoryboardWorkspace);
  let ready = $state(false);
  let urlSearch = $derived(browser && ready ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedProjectContext(registry.data, urlSearch));
  let w = $derived(
    scopeCtx.scoped
      ? spaces.storyboardFor(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable)
      : standaloneW,
  );
  $effect(() => {
    if (scopeCtx.scoped) w.setReadOnly(!scopeCtx.editable);
  });
  showWorkspace(session.workspaceLabel, () => (scopeCtx.scoped ? scopeCtx.workspace.name : 'VAS'));
  onMount(() => {
    ready = true;
  });
  onDestroy(() => {
    w.playing = false;
  });
  let mapped = $derived(coverage(w.b, w.sources).filter((c) => c.panels.length).length);
  let pending = $derived(
    w.panels.filter((p) =>
      ['In review', 'Needs review', 'Stale', 'Rejected'].includes(status(p, w.sources)),
    ).length,
  );
  let missing = $derived(
    new Set(w.openWarnings.filter((x) => x.category === 'Materials').map((x) => x.panel)).size,
  );
  let available = $derived(
    w.panels.filter(
      (p) => status(p, w.sources) === 'Approved' && !w.openWarnings.some((x) => x.panel === p.id),
    ).length,
  );
  function keys(e: KeyboardEvent) {
    if (w.dialog || e.isComposing || (e.target as HTMLElement)?.closest('textarea,input,select'))
      return;
    if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      w.undo(e.shiftKey || e.key.toLowerCase() === 'y');
    }
    if (e.key === 'Escape') {
      w.nav = false;
      w.focus = false;
      w.playing = false;
    }
  }
</script>

<svelte:window onkeydown={keys} />
<div
  class="sb"
  class:sb-focus={w.focus}
  data-hydrated={ready}
  data-scoped={scopeCtx.scoped}
  data-readonly={scopeCtx.scoped && !scopeCtx.editable}
>
  {#if scopeCtx.scoped}
    <div class="sb-scoped-banner" role="status">
      <strong>SESSION PROJECT · {scopeCtx.project.title}</strong>
      <span
        >({scopeCtx.workspace.name} · {scopeCtx.project.status}) — Canonical Storyboard engine with
        zero foreign documentary fixtures.</span
      >
      <a class="button" href={portalHref(scopeCtx.project)}>Project Overview</a>
      <a class="button" href={portalHref(scopeCtx.project, 'script')}>Script</a>
      <a class="button" href={scopedModuleHref('/pre-production/shot-list', scopeCtx.project)}
        >Shot List</a
      >
    </div>
  {/if}
  <header class="sb-page-head">
    <div class="sb-brand"><Clapperboard size={30} /></div>
    <div>
      <h1>Storyboard</h1>
      <p>Plan the frames, timing and visual evidence for your script.</p>
    </div>
    {#if !scopeCtx.scoped}
      <label class="sb-project"
        >Visual plan<select
          aria-label="Storyboard project"
          value={w.b.project}
          onchange={(e) => w.switch(e.currentTarget.value)}
          >{#each projects as [key, title]}<option value={key}>{title}</option>{/each}</select
        ></label
      >
    {/if}
    <button onclick={() => w.open('Revision history')}><History />Draft {w.b.number}</button>
  </header>
  <div class="sb-tools">
    <label class="sb-search"
      ><Search /><input
        aria-label="Search storyboard"
        placeholder="Find frames, scenes or script lines…"
        bind:value={w.query}
      /></label
    ><select aria-label="Visual modality filter" bind:value={w.modality}
      ><option value="All">All modalities</option>{#each modalities as m}<option>{m}</option
        >{/each}</select
    ><select aria-label="Review status filter" bind:value={w.reviewFilter}
      ><option value="All">All statuses</option>{#each reviews as s}<option>{s}</option
        >{/each}</select
    ><span class="sb-space"></span><button
      onclick={() => w.open(w.seq ? 'Add frame' : 'Add sequence')}
      class="sb-primary"><Plus />Frame</button
    ><button disabled={!w.panel} onclick={() => w.open('Panel review')}><CheckCheck />Review</button
    ><button disabled={!w.panel} onclick={() => w.open('Visual alternatives')}
      ><GitBranch />Branch visual</button
    ><button disabled={!w.panels.length} onclick={() => w.open('Export handoff')}
      ><Download />Export handoff</button
    >
  </div>
  <div class="sb-metrics">
    {#each [[Layers, 'Sequences', w.b.sequences.length], [LayoutGrid, 'Frames', w.panels.length], [Link2, 'Script coverage', mapped + ' / ' + w.sources.length], [Flag, 'In review', pending], [Images, 'Material gaps', missing], [CheckCheck, 'Handoff ready', available + ' / ' + w.panels.length]] as row}{@const I =
        row[0] as typeof Layers}
      <div><I size={18} /><span>{row[1]}<b>{row[2]}</b></span></div>{/each}
  </div>
  <div class="sb-session">
    <button class="sb-mobile" onclick={() => (w.nav = !w.nav)}><PanelLeft />Sequences</button
    ><strong>{w.b.title}</strong><small><Clock3 />{clock(w.total)} planned</small><span
      class="sb-space"
    ></span><button
      aria-label="Undo storyboard change"
      disabled={w.readOnly || !w.past.length}
      onclick={() => w.undo()}><Undo2 /></button
    ><button
      aria-label="Redo storyboard change"
      disabled={w.readOnly || !w.future.length}
      onclick={() => w.undo(true)}><Redo2 /></button
    ><button class="sb-mobile" disabled={!w.panel} onclick={() => w.open('Frame inspector')}
      ><PanelRight />Inspector</button
    >
  </div>
  {#if w.err && !w.dialog}<p role="alert" class="sb-error">{w.err}</p>{/if}
  <div class="sb-grid">
    <aside class="sb-nav" class:visible={w.nav}><Navigator {w} /></aside>
    <div class="sb-main"><Canvas {w} /><Strip {w} /></div>
    <aside class="sb-inspector"><Inspector {w} /></aside>
  </div>
  <div class="sb-desk-actions">
    <button onclick={() => w.open('Visual coverage')}><ScanLine />Visual coverage</button><button
      onclick={() => w.open('Continuity review')}><GitBranch />Continuity</button
    ><button onclick={() => w.open('Script ripple')}><Link2 />Script ripple</button><button
      onclick={() => w.open('Material ledger')}><Images />Material ledger</button
    ><button onclick={() => w.open('Planning assistants')}><ListFilter />Planning assistants</button
    ><button onclick={() => w.open('Revision history')}><History />Revisions</button><span
      class="sb-space"
    ></span><small role="status">{w.message || 'Session-only visual plan'}</small>
  </div>
  {#if w.dialog}{#key w.dialog + '|' + w.detail}<Dialog {w} />{/key}{/if}
  <ProductionLinks
    kind="panel"
    scope={scopeCtx.scoped ? scopeCtx.project : undefined}
    storyboard={scopeCtx.scoped ? w : undefined}
  />
</div>

<style>
  .sb-scoped-banner {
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
</style>
