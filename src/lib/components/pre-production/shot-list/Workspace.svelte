<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import ProductionLinks from '$lib/components/shared/ProductionLinks.svelte';
  import { onMount } from 'svelte';
  import {
    ListVideo,
    Search,
    TriangleAlert,
    Download,
    ScanLine,
    Sparkles,
    Undo2,
    Redo2,
    History,
    ChevronRight,
    Clapperboard,
    CheckCircle2,
    Star,
    Layers,
    PanelRight,
    PanelLeft,
  } from 'lucide-svelte';
  import { Workspace } from '$lib/shot-list/workspace.svelte';
  import { methods, type Shot } from '$lib/shot-list/models';
  import ExecutionTable from './ExecutionTable.svelte';
  import EditForm from './EditForm.svelte';
  import Dialog from './Dialog.svelte';
  import Inspector from './Inspector.svelte';
  import Navigator from './Navigator.svelte';
  import Review from './Review.svelte';
  import Planning from './Planning.svelte';
  import Handoff from './Handoff.svelte';
  import Lens from './Lens.svelte';
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import { adapters } from '$lib/shot-list/adapters';
  import { reviews, executions } from '$lib/shot-list/models';
  import '$lib/storyboard/workspace.css';
  import '$lib/shot-list/workspace.css';
  import { productionSession } from '$lib/integration/session';
  import { resolveScopedProjectContext, scopedModuleHref } from '$lib/integration/project-scope';
  import { productionSpaces } from '$lib/integration/production-spaces.svelte';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  const session = productionSession();
  const registry = workspaceRegistry(session);
  const spaces = productionSpaces(session);
  const standaloneW = session.owner(Workspace);
  let ready = $state(false);
  let urlSearch = $derived(browser && ready ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedProjectContext(registry.data, urlSearch));
  let w = $derived(
    scopeCtx.scoped
      ? spaces.shotListFor(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable)
      : standaloneW,
  );
  $effect(() => {
    if (scopeCtx.scoped) w.setReadOnly(!scopeCtx.editable);
  });
  showWorkspace(session.workspaceLabel, () => (scopeCtx.scoped ? scopeCtx.workspace.name : 'VAS'));
  onMount(() => {
    ready = true;
  });
  let states = $derived(new Map<string, string>([...w.checks].map(([id, r]) => [id, r.state])));
  let rows = $derived.by(() => {
    const q = w.query.trim().toLowerCase();
    const rows = w.story.filter(
      (s) =>
        (w.method === 'All' || s.spec.kind === w.method) &&
        (w.filter === 'All' ||
          states.get(s.id) === w.filter ||
          w.filter === 'Review · ' + s.review ||
          w.filter === 'Execution · ' + s.execution) &&
        [
          s.id,
          s.number,
          s.description,
          s.intent,
          s.setup,
          s.spec.kind,
          ...s.tags,
          ...Object.values(s.spec.values),
          ...s.anchors.map((a) => a.id),
          ...s.requirements.map((r) => r.label),
          ...(w.checks.get(s.id)?.issues.map((f) => f.condition) ?? []),
        ]
          .join(' ')
          .toLowerCase()
          .includes(q),
    );
    const key = (s: Shot) =>
      w.sort === 'Duration'
        ? s.ms
        : w.sort === 'Priority'
          ? ['Essential', 'Supporting', 'Optional'].indexOf(s.priority)
          : w.sort === 'Setup'
            ? s.setup
            : w.sort === 'Method'
              ? s.spec.kind
              : w.sort === 'Status'
                ? states.get(s.id) || ''
                : w.sort === 'Shot ID'
                  ? s.id
                  : w.plan.shots.indexOf(s);
    return rows.sort((a, b) => {
      const x = key(a),
        y = key(b);
      return (
        (typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y))) * (w.desc ? -1 : 1)
      );
    });
  });
  function hotkey(e: KeyboardEvent) {
    if (w.dialog || e.isComposing || (e.target as HTMLElement)?.closest('input,select,textarea'))
      return;
    if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      w.undo(e.shiftKey || e.key === 'y');
    }
  }
</script>

<svelte:window onkeydown={hotkey} />
<div
  class="sb sl"
  data-hydrated={ready}
  data-scoped={scopeCtx.scoped}
  data-readonly={scopeCtx.scoped && !scopeCtx.editable}
>
  {#if scopeCtx.scoped}
    <div class="sl-scoped-banner" role="status">
      <strong>SESSION PROJECT · {scopeCtx.project.title}</strong>
      <span
        >({scopeCtx.workspace.name} · {scopeCtx.project.status}) — Canonical Shot List engine with
        zero foreign documentary shots.</span
      >
      <a class="button" href={portalHref(scopeCtx.project)}>Project Overview</a>
      <a class="button" href={scopedModuleHref('/pre-production/storyboard', scopeCtx.project)}
        >Storyboard</a
      >
      <a
        class="button"
        href={scopedModuleHref('/pre-production/production-plan/blueprint', scopeCtx.project)}
        >Blueprint</a
      >
    </div>
  {/if}
  <header class="sl-head">
    <span class="sl-logo"><ListVideo /></span>
    <div>
      <h1>Shot List</h1>
      <p>Plan how each storyboard frame will be captured, acquired or built.</p>
    </div>
    <div class="grow"></div>
    {#if !scopeCtx.scoped}
      <select
        aria-label="Shot plan project"
        value={w.mode}
        onchange={(e) => w.switch(e.currentTarget.value as typeof w.mode)}
        ><option value="valley">Restoring the Valley</option><option value="empty"
          >Empty shot plan</option
        ><option value="exceptions">Review exceptions</option></select
      >
    {/if}
    <button onclick={() => w.open('Revision history')}><History />Draft {w.plan.number}</button>
  </header>
  <div class="sl-tools">
    <label class="sl-search"
      ><Search /><input
        aria-label="Search shots"
        placeholder="Search shots, setups, notes or assets…"
        bind:value={w.query}
      /></label
    ><select aria-label="Method filter" bind:value={w.method}
      ><option value="All">All methods</option>{#each methods as m}<option>{m}</option
        >{/each}</select
    ><select aria-label="Status filter" bind:value={w.filter}
      ><option value="All">All statuses</option
      >{#each ['Ready', 'Incomplete', 'Unknown', 'Stale', 'Blocked', ...reviews.map((r) => 'Review · ' + r), ...executions.map((r) => 'Execution · ' + r)] as s}<option
          >{s}</option
        >{/each}</select
    ><span class="grow"
    ></span>{#each [['Generate shots', Sparkles], ['Validate coverage', ScanLine], ['Review blockers', TriangleAlert], ['Export handoff', Download]] as a}{@const I =
        a[1] as typeof Download}<button
        onclick={() =>
          w.open(
            a[0] === 'Generate shots'
              ? 'Shot suggestions'
              : a[0] === 'Validate coverage'
                ? 'Coverage contract'
                : a[0] === 'Review blockers'
                  ? 'Blocker review'
                  : 'Handoff preview',
          )}><I />{a[0]}</button
      >{/each}
  </div>
  <div class="sl-metrics">
    {#each [[Layers, 'Scenes', w.plan.scenes.length], [Clapperboard, 'Total shots', w.plan.shots.length], [CheckCircle2, 'Ready', [...states.values()].filter((v) => v === 'Ready').length], [History, 'Awaiting review', w.plan.shots.filter( (s) => ['Needs review', 'In review'].includes(s.review) ).length], [TriangleAlert, 'Blocked', [...states.values()].filter((v) => v === 'Blocked').length], [Star, 'Critical', w.plan.shots.filter((s) => s.critical).length], [ScanLine, 'Coverage met', w.required.filter((r) => r.state === 'Covered').length + ' / ' + w.required.length], [Layers, 'Setups', w.groups.length]] as a}{@const I =
        a[0] as typeof Star}
      <div><I /><span>{a[1]}<strong>{a[2]}</strong></span></div>{/each}
  </div>
  <div class="sl-context">
    <button class="mobile" onclick={() => (w.nav = !w.nav)}><PanelLeft />Scenes</button><strong
      >{scopeCtx.scoped
        ? scopeCtx.project.title
        : w.mode === 'empty'
          ? 'Empty shot plan'
          : 'Restoring the Valley'}</strong
    ><ChevronRight />{w.scene
      ? w.plan.scenes.find((s) => s.id === w.scene)?.title
      : 'All scenes'}<span class="grow"></span><small role="status"
      >{w.notice || 'Session-only plan'}</small
    ><button
      disabled={w.readOnly || !w.canUndo}
      aria-label="Undo shot change"
      onclick={() => w.undo()}><Undo2 /></button
    ><button
      disabled={w.readOnly || !w.canRedo}
      aria-label="Redo shot change"
      onclick={() => w.undo(true)}><Redo2 /></button
    ><button class="mobile" disabled={!w.selected} onclick={() => w.open('Shot inspector')}
      ><PanelRight />Inspector</button
    >
  </div>
  {#if w.error && !w.dialog}<p class="sl-error" role="alert">{w.error}</p>{/if}
  <div class="sl-layout">
    <aside class="sl-nav" class:opened={w.nav}>
      <Navigator {w} /><Panel prefix="sl" title="Coverage Contract" icon="shield"
        ><Lens {w} lens="Coverage" compact /></Panel
      ><Panel prefix="sl" title="Execution Readiness" icon="scan"
        ><Lens {w} lens="Readiness" compact /></Panel
      >
    </aside>
    <div class="sl-center">
      <ExecutionTable {w} {rows} {states} /><Panel
        prefix="sl"
        title="Setup Groups & Execution Order"
        icon="layers"><Lens {w} lens="Setup groups" compact /></Panel
      >
      <Panel prefix="sl" title="Shot Planning Assistants" icon="bot"
        ><div class="sl-assist">
          {#each adapters as d}<button
              disabled={!w.selected}
              onclick={() => w.open('Planning assistants', d.id)}>{d.name}</button
            >{/each}
        </div>
        <small>Local planning samples · Skills Map registry</small></Panel
      >
    </div>
    <aside class="sl-inspector"><Inspector {w} /></aside>
  </div>
  {#if w.dialog}{#key w.dialog}<Dialog {w}
        >{#if w.dialog === 'Shot inspector'}<Inspector
            {w}
          />{:else if ['Shot review', 'Blocker review', 'Revision ripple', 'Coverage contract'].includes(w.dialog)}<Review
            {w}
          />{:else if ['Execution routes', 'Setup proposal', 'Shot suggestions', 'Planning assistants'].includes(w.dialog)}<Planning
            {w}
          />{:else if ['Handoff preview', 'Revision history'].includes(w.dialog)}<Handoff
            {w}
          />{:else}<EditForm {w} />{/if}</Dialog
      >{/key}{/if}
  <ProductionLinks
    kind="shot"
    scope={scopeCtx.scoped ? scopeCtx.project : undefined}
    shotList={scopeCtx.scoped ? w : undefined}
  />
</div>

<style>
  .sl-scoped-banner {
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
