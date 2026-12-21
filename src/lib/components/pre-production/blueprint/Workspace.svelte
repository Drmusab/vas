<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import ProductionLinks from '$lib/components/shared/ProductionLinks.svelte';
  import { onMount } from 'svelte';
  import {
    PanelsTopLeft,
    Search,
    Layers,
    Plus,
    FileCheck2,
    TriangleAlert,
    Undo2,
    Redo2,
    GitBranch,
    Sparkles,
    Link2,
    FileStack,
    History,
    Folder,
    ChevronRight,
    PanelLeft,
    PanelRight,
    Download,
    ArrowUpRight,
  } from 'lucide-svelte';
  import { Workspace, filters, type View } from '$lib/blueprint/workspace.svelte';
  import { categories, modules, connected } from '$lib/blueprint/models';
  import { disposition } from '$lib/blueprint/analysis';
  import Panel from '$lib/components/shared/WorkspacePanel.svelte';
  import Canvas from './Canvas.svelte';
  import Matrix from './Matrix.svelte';
  import Inspector from './Inspector.svelte';
  import Editor from './Editor.svelte';
  import Dialog from './Dialog.svelte';
  import Diagnostics from './Diagnostics.svelte';
  import Contract from './Contract.svelte';
  import '$lib/storyboard/workspace.css';
  import '$lib/blueprint/workspace.css';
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
  let ready = $state(false),
    narrow = $state(false);
  let urlSearch = $derived(browser && ready ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedProjectContext(registry.data, urlSearch));
  let w = $derived(
    scopeCtx.scoped
      ? spaces.blueprintFor(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable)
      : standaloneW,
  );
  $effect(() => {
    if (scopeCtx.scoped) w.setReadOnly(!scopeCtx.editable);
  });
  showWorkspace(session.workspaceLabel, () =>
    scopeCtx.scoped ? scopeCtx.workspace.name : w.plan.workspace,
  );
  onMount(() => {
    ready = true;
    const q = matchMedia('(max-width:1050px)');
    const sync = () => (narrow = q.matches);
    sync();
    q.addEventListener('change', sync);
    return () => q.removeEventListener('change', sync);
  });
  const views: View[] = ['Requirements', 'Work packages', 'Deliverables', 'Contracts', 'Gaps'];
  let counts = $derived(w.report.counts);
  let packageId = $derived(
    w.selected?.kind === 'Work package'
      ? w.id
      : ((w.selected?.kind === 'Deliverable'
          ? connected(w.plan, w.id, 'Ownership', true)
          : connected(w.plan, w.id, 'Assignment'))[0] ?? ''),
  );
  let dep = $derived(
    w.plan.links.filter(
      (l) => l.kind === 'Dependency' && (l.from === packageId || l.to === packageId),
    ),
  );
  let openCandidates = $derived(
    w.report.candidates.filter((s) => !disposition(w.plan, s.id, s.basis)),
  );
  let visibleGaps = $derived(
    w.report.findings.filter((f) =>
      (f.message + ' ' + f.target + ' ' + f.rule).toLowerCase().includes(w.search.toLowerCase()),
    ),
  );
  let visibleContracts = $derived(
    w.report.packages.filter((n) =>
      (n.title + ' ' + n.id + ' ' + n.scope).toLowerCase().includes(w.search.toLowerCase()),
    ),
  );
  function key(e: KeyboardEvent) {
    if (w.dialog || e.isComposing || (e.target as HTMLElement)?.closest('input,select,textarea'))
      return;
    if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      w.undo(e.shiftKey || e.key.toLowerCase() === 'y');
    }
  }
</script>

<svelte:window onkeydown={key} />
<div
  class="sb bp"
  data-hydrated={ready}
  data-scoped={scopeCtx.scoped}
  data-readonly={scopeCtx.scoped && !scopeCtx.editable}
>
  {#if scopeCtx.scoped}
    <div class="bp-scoped-banner" role="status">
      <strong>SESSION PROJECT · {scopeCtx.project.title}</strong>
      <span
        >({scopeCtx.workspace.name} · {scopeCtx.project.status}) — Canonical Blueprint engine with
        zero foreign documentary requirements.</span
      >
      <a class="button" href={portalHref(scopeCtx.project)}>Project Overview</a>
      <a class="button" href={scopedModuleHref('/pre-production/shot-list', scopeCtx.project)}
        >Shot List</a
      >
      <a
        class="button"
        href={scopedModuleHref('/pre-production/production-plan/runway', scopeCtx.project)}
        >Runway</a
      >
    </div>
  {/if}
  <header class="bp-head">
    <span class="bp-emblem"><PanelsTopLeft /></span>
    <div>
      <h1>Production Plan <span>/</span> Blueprint</h1>
      <p>Production Requirements Architecture</p>
    </div>
    <span class="grow"></span><button onclick={() => w.open('History')}
      ><History />Revision {w.plan.number}</button
    ><button onclick={() => w.open('Revision ripple')}
      ><Link2 />{w.report.requirements.filter((r) => r.origins.some((o) => o.kind === 'external'))
        .length} source-linked</button
    >{#if !scopeCtx.scoped}<select
        aria-label="Blueprint project"
        value={w.session}
        onchange={(e) => w.switchProject(e.currentTarget.value)}
        ><option value="documentary">Restoring the Valley</option><option value="empty"
          >Empty blueprint</option
        ><option value="cycle">Dependency review fixture</option></select
      >{/if}
  </header>
  <div class="bp-toolbar">
    <label class="bp-search"
      ><Search /><input
        aria-label="Search blueprint"
        placeholder="Find requirements, packages, deliverables…"
        bind:value={w.search}
      /></label
    >
    <nav aria-label="Blueprint collections">
      {#each views as v}<button class:active={w.view === v} onclick={() => w.switchView(v)}
          >{v}</button
        >{/each}
    </nav>
    <span class="grow"></span><button class="primary" onclick={() => w.open('Add requirement', '')}
      ><Plus />Add requirement</button
    ><button onclick={() => w.open('Compile contract', packageId)}
      ><FileCheck2 />Compile contract</button
    ><button onclick={() => w.open('Review gaps', '')}><TriangleAlert />Review gaps</button>
  </div>
  <div class="bp-strip">
    <button class="compact-only" onclick={() => (w.nav = !w.nav)}><PanelLeft />Explorer</button
    ><strong>{w.plan.project}</strong><ChevronRight /><span>{w.view}</span><span class="grow"
    ></span><span class="bp-status" role="status">{w.notice || 'Session draft'}</span><select
      aria-label="Workspace focus"
      bind:value={w.focus}
      ><option>Split</option><option>Focus matrix</option><option>Focus blueprint</option></select
    ><button
      aria-label="Undo blueprint change"
      disabled={w.readOnly || !w.canUndo}
      onclick={() => w.undo()}><Undo2 /></button
    ><button
      aria-label="Redo blueprint change"
      disabled={w.readOnly || !w.canRedo}
      onclick={() => w.undo(true)}><Redo2 /></button
    ><button class="compact-only" disabled={!w.selected} onclick={() => w.open('Inspector')}
      ><PanelRight />Inspector</button
    >
  </div>
  {#if w.error && !w.dialog}<p class="bp-error" role="alert">{w.error}</p>{/if}
  <div class="bp-main" class:focused={w.focus !== 'Split'}>
    <aside class="bp-explorer bp-panel" class:opened={w.nav}>
      <header><h2><Layers />Requirement Explorer</h2></header>
      <div class="bp-inside">
        <div class="bp-filter-list">
          {#each filters as f}<button
              class:active={w.view === 'Requirements' && w.filter === f}
              onclick={() => w.group(f)}
              ><span>{f}</span><b>{w.report.requirements.filter((n) => w.matches(n, f)).length}</b
              ></button
            >{/each}
        </div>
        <small>Counts overlap across filters.</small>
        {#each [['Categories', categories, 'Category'], ['Origin modules', [...modules, 'Manual'], 'Origin'], ['Work packages', w.report.packages.map((k) => k.id), 'Package']] as item}{@const values =
            item[1] as readonly string[]}
          <details open={item[0] !== 'Work packages'}>
            <summary><Folder />{item[0]}</summary>
            <div class="bp-filter-list">
              {#each values as value}{@const key = item[2] + ' · ' + value}{@const total =
                  w.report.requirements.filter((n) =>
                    w.matches(n, key),
                  ).length}{#if total || item[0] === 'Categories'}<button
                    class:active={w.filter === key}
                    onclick={() => w.group(key)}><span>{value}</span><b>{total}</b></button
                  >{/if}{/each}
            </div>
          </details>{/each}
      </div>
    </aside>
    <main class="bp-center">
      {#if w.focus !== 'Focus blueprint'}
        {#if w.view === 'Gaps'}<section class="bp-panel">
            <header>
              <h2><TriangleAlert />Specification gaps</h2>
              <small>{visibleGaps.length} findings</small>
            </header>
            <div class="bp-index">
              {#each visibleGaps as f}<button
                  onclick={() => {
                    w.select(f.target);
                    w.open('Review gaps', f.target);
                  }}><span><b>{f.target}</b> · {f.message}</span><small>{f.level}</small></button
                >{:else}<p>No matching gaps.</p>{/each}
            </div>
          </section>
        {:else if w.view === 'Contracts'}<section class="bp-panel">
            <header>
              <h2><FileStack />Package contracts</h2>
              <small>{w.manifests.length} compiled locally</small>
            </header>
            <div class="bp-index">
              {#each visibleContracts as k}<button
                  onclick={() => {
                    w.select(k.id);
                    w.open('Compile contract', k.id);
                  }}><span><b>{k.id}</b> · {k.title}</span><ArrowUpRight /></button
                >{:else}<p>No matching packages.</p>{/each}
            </div>
          </section>
        {:else}<Matrix {w} />{/if}{/if}
      {#if w.focus !== 'Focus matrix'}<Canvas {w} />{/if}
    </main>
    <aside class="bp-right"><Inspector {w} /></aside>
  </div>
  <div class="bp-lower">
    <details class="bp-panel" open={!narrow}>
      <summary><GitBranch />Dependency Preview</summary>
      <div class="bp-inside">
        <small>{packageId || 'No assigned package'}</small>{#each dep as l}<button
            class="bp-entry"
            onclick={() => w.open('Relationships', packageId)}
            ><span>{l.from} → {l.to}<small>{l.reason}</small></span></button
          >{:else}<p>No declared package dependencies.</p>{/each}<button
          onclick={() => w.open('Import shot references')}
          ><Download />Import shot references</button
        >
      </div>
    </details>
    <Panel prefix="bp" title="Coverage Proof" icon="scan" collapsible compact={narrow}
      ><div class="bp-inside">
        {#each [['Requirements covered', counts.covered, counts.eligible], ['Complete deliverables', counts.complete, counts.deliverables], ['With required criteria', counts.withCriteria, counts.deliverables]] as m}<div
            class="bp-metric"
          >
            <span>{m[0]}</span><b>{m[1]} / {m[2]}</b><progress
              max={Number(m[2]) || 1}
              value={Number(m[1])}
            ></progress>
          </div>{/each}<small
          >Eligible obligations exclude archived, superseded and justified omissions. Covered
          obligations need complete linked specifications.</small
        ><button onclick={() => w.open('Review gaps', '')}
          >{w.report.findings.length} unresolved findings</button
        >
      </div></Panel
    >
    <Panel prefix="bp" title="Assumption Ledger" icon="clipboard" collapsible compact={narrow}
      ><div class="bp-inside">
        {#each w.plan.assumptions as a}<button
            class="bp-entry"
            onclick={() => w.open('Assumption', a.id)}
            ><span>{a.statement}<small>{a.owner} · {a.state}</small></span></button
          >{:else}<small>No assumptions recorded.</small>{/each}<button
          onclick={() => w.open('Assumption', '')}><Plus />Add assumption</button
        >
      </div></Panel
    >
    <details class="bp-panel" open={!narrow}>
      <summary><Sparkles />Blueprint Advisor</summary>
      <div class="bp-inside">
        <button class="bp-entry" onclick={() => w.open('Advisor')}
          ><span
            >{openCandidates[0]?.title ?? 'Inspect planning suggestions'}<small
              >{openCandidates.length} open local suggestions</small
            ></span
          ><ChevronRight /></button
        ><button class="bp-entry" onclick={() => w.open('Conflict review')}
          ><span>Compare conflicting specifications</span><b>{w.report.conflicts.length}</b></button
        >
      </div>
    </details>
  </div>
  {#if w.dialog}{#key w.dialog + '|' + w.target}<Dialog {w}
        >{#if w.dialog === 'Inspector'}<Inspector
            {w}
          />{:else if w.dialog === 'Compile contract'}<Contract
            {w}
          />{:else if ['Add requirement', 'Add work package', 'Add deliverable', 'Edit record', 'Bulk actions', 'Record actions', 'Relationships', 'Criterion'].includes(w.dialog)}<Editor
            {w}
          />{:else}<Diagnostics {w} />{/if}</Dialog
      >{/key}{/if}
  <ProductionLinks
    kind="requirement"
    scope={scopeCtx.scoped ? scopeCtx.project : undefined}
    blueprint={scopeCtx.scoped ? w : undefined}
  />
</div>

<style>
  .bp-scoped-banner {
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
