<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import PackageTransfer from '$lib/components/shared/PackageTransfer.svelte';
  import { onMount } from 'svelte';
  import {
    CalendarRange,
    Search,
    FolderOpen,
    ListTree,
    ShieldCheck,
    GitBranch,
    Undo2,
    Redo2,
    Download,
    Activity,
    ClipboardCheck,
    History,
    PanelRight,
    FlaskConical,
    Boxes,
  } from 'lucide-svelte';
  import { Workspace } from '$lib/runway/workspace.svelte';
  import { presets, lanes, hours, stamp } from '$lib/runway/models';
  import Gantt from './Gantt.svelte';
  import Inspector from './Inspector.svelte';
  import Dock from './Dock.svelte';
  import Dialog from './Dialog.svelte';
  import '$lib/storyboard/workspace.css';
  import '$lib/runway/workspace.css';
  import { productionSession } from '$lib/integration/session';
  import { resolveScopedProjectContext, scopedModuleHref } from '$lib/integration/project-scope';
  import { productionSpaces } from '$lib/integration/production-spaces.svelte';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { buildScopedRunwaySchedule } from '$lib/workspaces/runway-calendar';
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
      ? spaces.runwayFor(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable)
      : standaloneW,
  );
  $effect(() => {
    if (scopeCtx.scoped) w.setReadOnly(!scopeCtx.editable);
  });
  $effect(() => {
    if (!scopeCtx.scoped) return;
    void w.revision;
    const plan = w.base?.plan ?? w.p;
    const result = w.base?.result ?? w.audit.result;
    registry.syncScopedRunwaySchedule(
      scopeCtx.project,
      buildScopedRunwaySchedule(scopeCtx.project, plan, w.ctx, result),
    );
  });
  showWorkspace(session.workspaceLabel, () =>
    scopeCtx.scoped ? scopeCtx.workspace.name : (w.ctx.contracts[0]?.workspace ?? 'Local schedule'),
  );
  onMount(() => {
    ready = true;
  });
  let nav = $state(false);
  let groups = $derived(
    w.group === 'Work package'
      ? w.ctx.contracts.map((c) => ({ id: c.package.id, title: c.package.label }))
      : lanes.map((l) => ({ id: l, title: l })),
  );
  function visible(id: string) {
    return w.visible.filter((i) =>
      w.group === 'Work package'
        ? i.package === id
        : w.p.tasks.find((t) => t.id === i.id)?.lane === id,
    );
  }
  function key(e: KeyboardEvent) {
    if (w.dialog || (e.target as HTMLElement).closest('input,select,textarea')) return;
    if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      w.run(() => w.repo.undo(e.shiftKey || e.key.toLowerCase() === 'y'));
    }
  }
</script>

<svelte:window onkeydown={key} />
<div
  class="sb rw"
  data-ready={ready}
  data-scoped={scopeCtx.scoped}
  data-readonly={scopeCtx.scoped && !scopeCtx.editable}
>
  {#if scopeCtx.scoped}
    <div class="rw-scoped-banner" role="status">
      <strong>SESSION PROJECT · {scopeCtx.project.title}</strong>
      <span
        >({scopeCtx.workspace.name} · {scopeCtx.project.status}) — Canonical Runway scheduling
        engine with zero foreign demo tasks.</span
      >
      <a class="button" href={portalHref(scopeCtx.project)}>Project Overview</a>
      <a
        class="button"
        href={scopedModuleHref('/pre-production/production-plan/blueprint', scopeCtx.project)}
        >Blueprint</a
      >
      <a
        class="button"
        href={scopedModuleHref('/pre-production/production-plan/readiness', scopeCtx.project)}
        >Readiness</a
      >
    </div>
  {/if}
  <header class="rw-head">
    <span class="rw-emblem"><CalendarRange /></span>
    <div>
      <h1>Runway <span>Production scheduling & execution control</span></h1>
      <p>
        {w.ctx.project} · {w.ctx.fixture ? 'Demonstration project' : 'Imported Blueprint contracts'}
      </p>
    </div>
    <span class="grow"></span><button
      title={w.p.revision}
      aria-label="Revision history"
      onclick={() => w.open('Revision history')}
      ><History />{w.p.revision === 'SCHED-OPEN'
        ? 'Opening revision'
        : 'Revision ' + w.p.revision.slice(-6)}</button
    ><select
      aria-label="Active scenario"
      value={w.mode}
      onchange={(e) => w.switch(e.currentTarget.value as typeof w.mode)}
      >{#each presets as s}<option>{s}</option>{/each}</select
    ><button class="rw-primary" onclick={() => w.open('Approve schedule')}
      ><ClipboardCheck />Review approval</button
    >
  </header>
  <div class="rw-tools">
    <label class="rw-search"
      ><Search /><input
        aria-label="Search schedule"
        placeholder="Search tasks, packages, resources…"
        bind:value={w.search}
      /></label
    >
    <nav aria-label="Schedule filters">
      {#each ['All', 'Tasks', 'Milestones', 'Work packages', 'Execution lanes', 'Critical path'] as f}<button
          class:active={w.filter === f}
          onclick={() => {
            w.filter = f;
            if (f === 'Work packages') w.group = 'Work package';
            if (f === 'Execution lanes') w.group = 'Execution lane';
          }}>{f}</button
        >{/each}
    </nav>
    <span class="grow"></span><button onclick={() => w.open('Scenario sandbox')}
      ><FlaskConical />Sandbox</button
    ><button class:active={w.xray} aria-pressed={w.xray} onclick={() => (w.xray = !w.xray)}
      ><GitBranch />Dependency X-Ray</button
    ><button onclick={() => w.open('Revision ripple')}><ShieldCheck />Revision ripple</button
    ><button onclick={() => w.open('Export schedule')}><Download />Export</button>
  </div>
  <div class="rw-sub">
    <button class="rw-compact" onclick={() => (nav = !nav)}><ListTree />Navigator</button
    >{#if !scopeCtx.scoped}<select
        aria-label="Schedule dataset"
        value={w.dataset}
        onchange={(e) => w.load(e.currentTarget.value)}
        >{#each [...new Set( ['Documentary', 'Empty', 'Missing capacity', 'Stale source', 'Cycle', ...w.sessions.keys(), w.dataset] )] as s}<option
            >{s}</option
          >{/each}</select
      >{/if}
    <select aria-label="Filter work package" bind:value={w.pkg}
      ><option>All packages</option>{#each w.ctx.contracts as c}<option value={c.package.id}
          >{c.package.id} · {c.package.label}</option
        >{/each}</select
    ><span class="grow"></span><small role="status">{w.notice || w.status}</small><button
      aria-label="Undo schedule edit"
      disabled={w.readOnly || !(w.revision >= 0 && w.repo.branch.past.length)}
      onclick={() => w.run(() => w.repo.undo())}><Undo2 /></button
    ><button
      aria-label="Redo schedule edit"
      disabled={w.readOnly || !(w.revision >= 0 && w.repo.branch.future.length)}
      onclick={() => w.run(() => w.repo.undo(true))}><Redo2 /></button
    ><button class="rw-compact" onclick={() => w.open('Scheduling inspector')}
      ><PanelRight />Inspector</button
    >
  </div>
  {#if w.error && !w.dialog}<p class="rw-error" role="alert">{w.error}</p>{/if}
  <div class="rw-main" class:focus={w.focus}>
    <aside class="rw-nav" class:opened={nav}>
      <section class="rw-panel">
        <header><h2><FolderOpen />Work Package Navigator</h2></header>
        <div class="rw-inside">
          <div class="rw-segment">
            {#each ['Work package', 'Execution lane'] as g}<button
                class:active={w.group === g}
                onclick={() => (w.group = g)}>{g}</button
              >{/each}
          </div>
          {#each groups as g (g.id)}{@const items = visible(g.id)}{#if items.length}<details
                open={g.id === (w.item?.package ?? 'WP-004') ||
                  w.group === 'Execution lane' ||
                  !!w.search}
              >
                <summary
                  ><FolderOpen /><span>{g.id.startsWith('WP-') ? g.id + ' · ' : ''}{g.title}</span
                  ><small>{items.length}</small></summary
                >{#each items as item (item.id)}{@const t = w.p.tasks.find(
                    (t) => t.id === item.id,
                  )}<button
                    class="rw-tree"
                    class:active={w.id === item.id}
                    onclick={() => {
                      w.locate(item.id);
                      nav = false;
                    }}><span>{item.title}</span><small>{t ? hours(t.minutes) : '—'}</small></button
                  >{/each}
              </details>{/if}{/each}
          {#if !w.visible.length}<p>No matching work items.</p>{/if}<button
            onclick={() => w.open('Blueprint intake')}>Import Blueprint contract</button
          >
        </div>
      </section>
      <section class="rw-panel">
        <header><h2><Activity />Plan summary</h2></header>
        <div class="rw-inside">
          <dl>
            <dt>Work items</dt>
            <dd>{w.p.tasks.length}</dd>
            <dt>Dependencies</dt>
            <dd>{w.p.edges.length}</dd>
            <dt>Progress observed</dt>
            <dd>{w.progress ? w.progress.observed + ' / ' + w.progress.total : 'Unavailable'}</dd>
            <dt>Completed in observations</dt>
            <dd>{w.progress?.done ?? '—'}</dd>
            <dt>Delivery forecast</dt>
            <dd>{stamp(w.forecast?.result.finish ?? null)}</dd>
          </dl>
          <button onclick={() => w.open('Dependencies')}>Edit dependencies</button><button
            onclick={() => w.open('Edit milestone')}>Plan milestone</button
          >
        </div>
      </section>
    </aside>
    <Gantt {w} />
    <aside class="rw-right"><Inspector {w} /></aside>
  </div>
  <div class="rw-assist">
    <span><Boxes />Scheduling assist</span><button onclick={() => w.open('Skill descriptors')}
      >Planning descriptors</button
    ><button onclick={() => w.open('Recovery planner')} disabled={!w.task}
      >Suggest adjustments</button
    ><span class="grow"></span><button onclick={() => w.open('Contract sources')}
      >Contract sources</button
    ><button onclick={() => w.open('Forecast review')}>Forecast</button><button
      onclick={() => w.open('Export schedule')}>Handoff preview</button
    >
  </div>
  <Dock {w} />
  {#if w.dialog}{#key w.dialog}<Dialog {w} />{/key}{/if}
  <PackageTransfer
    destination="schedule"
    scope={scopeCtx.scoped ? scopeCtx.project : undefined}
    runway={scopeCtx.scoped ? w : undefined}
    readOnly={w.readOnly}
  />
</div>

<style>
  .rw-scoped-banner {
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
