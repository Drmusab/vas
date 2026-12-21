<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { productionSession } from '$lib/integration/session';
  import { resolveScopedProjectContext, scopedModuleHref } from '$lib/integration/project-scope';
  import { storySpaces } from '$lib/integration/story-spaces.svelte';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  import { onMount, tick } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { DiagnosticsWorkspace } from '$lib/story-diagnostics/workspace.svelte';
  import {
    categories,
    severities,
    dispositions,
    bases,
    display,
  } from '$lib/story-diagnostics/models';
  import { runReview } from '$lib/story-diagnostics/domain';
  import Queue from './Queue.svelte';
  import Evidence from './Evidence.svelte';
  import Inspector from './Inspector.svelte';
  import Analysis from './Analysis.svelte';
  import Records from './Records.svelte';
  import Dialog from './Dialog.svelte';
  import '$lib/story-diagnostics/workspace.css';
  const session = productionSession();
  const registry = workspaceRegistry(session);
  const stories = storySpaces(session);
  const standaloneW = session.owner(DiagnosticsWorkspace);
  let hydrated = $state(false);
  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedProjectContext(registry.data, urlSearch));
  let w = $derived(
    scopeCtx.scoped
      ? stories.storyDiagnosticsFor(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable)
      : standaloneW,
  );
  $effect(() => {
    if (scopeCtx.scoped) {
      stories.syncStoryDiagnostics(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable);
    }
  });
  onMount(() => {
    hydrated = true;
  });
  async function openInspector() {
    w.inspector = true;
    await tick();
    document.querySelector<HTMLButtonElement>('[aria-label="Close diagnostic inspector"]')?.focus();
  }
  function closeInspector() {
    w.inspector = false;
    document.querySelector<HTMLButtonElement>('.sd-inspector-trigger')?.focus();
  }
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.key === 'Escape' && w.inspector && !w.modal) {
      e.preventDefault();
      closeInspector();
    }
  }}
/>

<svelte:head
  ><title>Story Diagnostics · VAS</title><meta
    name="description"
    content="Narrative quality assurance, evidence review and local repair planning."
  /></svelte:head
>
<div
  class="sd-workspace"
  data-hydrated={hydrated}
  data-scoped={scopeCtx.scoped}
  data-readonly={scopeCtx.scoped && !scopeCtx.editable}
>
  {#if scopeCtx.scoped}
    <div class="sd-scoped-banner" role="status">
      <strong>SESSION PROJECT · {scopeCtx.project.title}</strong>
      <span
        >({scopeCtx.workspace.name} · {scopeCtx.project.status}) — Canonical Story Diagnostics
        engine synced live to project Research, Narrative, and Script records.</span
      >
      <a class="button" href={portalHref(scopeCtx.project)}>Project Overview</a>
      <a
        class="button"
        href={scopedModuleHref('/pre-production/research/sources-evidence', scopeCtx.project)}
        >Research Lab</a
      >
      <a class="button" href={portalHref(scopeCtx.project, 'script')}>Open Script</a>
    </div>
  {/if}
  <header class="sd-heading">
    <div class="sd-heading-icon"><Icon name="chart" size={28} /></div>
    <div>
      <h1>Story Diagnostics</h1>
      <p>Narrative quality assurance — trace problems, compare repairs, and inspect the results.</p>
    </div>
    <span class="sd-boundary"><Icon name="shield" /> Narrative QA · Editorial review</span>
  </header>
  <div class="sd-project">
    <div>
      <strong>{w.data.title}</strong><small
        >{scopeCtx.scoped
          ? 'Project-scoped live diagnostics · session only'
          : w.data.id === 'valley'
            ? 'Fictional documentary fixture'
            : 'Technical fixture · mixed Arabic / English'} · {w.r.asset.durationMs / 1000 === 516
          ? '08:36'
          : 'Source-linked'} · In-memory review</small
      >
    </div>
    {#if !scopeCtx.scoped}
      <label
        >Project <select
          aria-label="Diagnostic project"
          value={w.data.id}
          onchange={(e) => w.switchProject(e.currentTarget.value)}
          ><option value="valley">Restoring the Valley</option><option value="vsa"
            >Virtual Assistant Systems</option
          ></select
        ></label
      >
    {/if}
    <label
      >Source <select
        aria-label="Source revision"
        value={w.data.currentRevisionId}
        disabled={w.readOnly ||
          Object.values(w.data.revisions).filter((r) => !r.sandbox).length < 2}
        onchange={(e) => w.revision(e.currentTarget.value)}
        >{#each Object.values(w.data.revisions).filter((r) => !r.sandbox) as r}<option value={r.id}
            >{r.label}</option
          >{/each}</select
      ></label
    ><button disabled={w.readOnly || !w.past.length} onclick={() => w.undo()}>Undo</button><button
      disabled={w.readOnly || !w.future.length}
      onclick={() => w.redo()}>Redo</button
    >
  </div>
  <div class="sd-toolbar">
    <label class="sd-search"
      ><Icon name="search" /><input
        aria-label="Search diagnostic findings"
        placeholder="Search findings, beats, scenes or issue descriptions…"
        bind:value={w.filters.query}
      /></label
    >
    <div class="sd-categories">
      {#each ['All', ...categories] as c}<button
          class:sd-active={w.filters.category === c}
          aria-pressed={w.filters.category === c}
          onclick={() => (w.filters.category = c)}>{display(c)}</button
        >{/each}
    </div>
    <button
      onclick={() => {
        w.act((d) => runReview(d), 'Local rule review completed.');
        w.open('run');
      }}><Icon name="play" />Run local checks</button
    ><button onclick={() => w.open('import')}><Icon name="file" />Import report</button><button
      onclick={() => w.open('compare')}
      disabled={w.repairs.length < 2}>Compare fixes</button
    ><button onclick={() => w.open('export')}><Icon name="download" />Export QA</button>
  </div>
  <div class="sd-filters">
    <label
      >Severity <select aria-label="Severity filter" bind:value={w.filters.severity}
        >{#each ['All', ...severities] as v}<option>{v}</option>{/each}</select
      ></label
    ><label
      >Status <select aria-label="Status filter" bind:value={w.filters.status}
        >{#each ['All', ...dispositions] as v}<option value={v}>{display(v)}</option>{/each}</select
      ></label
    ><label
      >Basis <select aria-label="Basis filter" bind:value={w.filters.basis}
        >{#each ['All', ...bases] as v}<option value={v}>{display(v)}</option>{/each}</select
      ></label
    ><label
      >Freshness <select aria-label="Freshness filter" bind:value={w.filters.freshness}
        >{#each ['All', 'current', 'stale', 'source-unavailable'] as v}<option value={v}
            >{display(v)}</option
          >{/each}</select
      ></label
    ><span
      >{w.data.findings.length} findings · {w.data.repairs.filter(
        (p) => p.status === 'approved' || p.status === 'previewed',
      ).length} approved drafts · {w.data.receipts.length} sandbox receipts</span
    >
  </div>
  {#if w.message}<p class="sd-feedback" role="status">
      {w.message}
    </p>{/if}{#if w.error && !w.modal}<p class="sd-error" role="alert">{w.error}</p>{/if}
  {#if w.hasFindings}
    <div class="sd-primary-grid">
      <Queue {w} /><Evidence {w} />
      <aside class="sd-inspector-host" class:sd-open={w.inspector}>
        <Inspector {w} {closeInspector} />
      </aside>
    </div>
    <button class="sd-inspector-trigger sd-primary" onclick={openInspector}
      >Open diagnostic inspector · {w.f.id}</button
    >
    <Analysis {w} />
  {:else}
    <section class="sd-empty-project" aria-label="Empty project Story Diagnostics">
      <h2>No open diagnostic findings in this project yet</h2>
      <p>
        No stale Research revisions, missing references, or unverified anchors are currently flagged
        for <strong>{w.data.title}</strong>. Findings appear here automatically inside the canonical
        Story Diagnostics engine whenever pinned Research or Narrative evidence drifts.
      </p>
    </section>
  {/if}
  <Records {w} />
  <footer class="sd-workspace-note">
    Frontend demonstration · Changes stay in this session. Export a QA report to keep a copy.
    Sandbox verification and handoff previews do not update production systems.
  </footer>
  {#if w.modal && (w.hasFindings || w.modal === 'run' || w.modal === 'export')}{#key w.modal + w.modalId}<Dialog
        {w}
      />{/key}{/if}
</div>

<style>
  .sd-scoped-banner {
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
  .sd-empty-project {
    padding: 20px;
    margin: 12px 0;
    border-radius: 12px;
    border: 1px solid rgba(148, 163, 184, 0.25);
    background: rgba(15, 23, 42, 0.55);
  }
</style>
