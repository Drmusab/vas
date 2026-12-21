<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { productionSession } from '$lib/integration/session';
  import { resolveScopedProjectContext } from '$lib/integration/project-scope';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import ScopedStoryView from '$lib/components/pre-production/story/ScopedStoryView.svelte';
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
  const w = session.owner(DiagnosticsWorkspace);
  let hydrated = $state(false);
  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedProjectContext(registry.data, urlSearch));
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
{#if scopeCtx.scoped}
  <ScopedStoryView
    kind="story-diagnostics"
    workspace={scopeCtx.workspace}
    project={scopeCtx.project}
    editable={scopeCtx.editable}
    {hydrated}
  />
{:else}
  <div class="sd-workspace" data-hydrated={hydrated}>
    <header class="sd-heading">
      <div class="sd-heading-icon"><Icon name="chart" size={28} /></div>
      <div>
        <h1>Story Diagnostics</h1>
        <p>
          Narrative quality assurance — trace problems, compare repairs, and inspect the results.
        </p>
      </div>
      <span class="sd-boundary"><Icon name="shield" /> Narrative QA · Editorial review</span>
    </header>
    <div class="sd-project">
      <div>
        <strong>{w.data.title}</strong><small
          >{w.data.id === 'valley'
            ? 'Fictional documentary fixture'
            : 'Technical fixture · mixed Arabic / English'} · {w.r.asset.durationMs / 1000 === 516
            ? '08:36'
            : 'Source-linked'} · In-memory review</small
        >
      </div>
      <label
        >Project <select
          aria-label="Diagnostic project"
          value={w.data.id}
          onchange={(e) => w.switchProject(e.currentTarget.value)}
          ><option value="valley">Restoring the Valley</option><option value="vsa"
            >Virtual Assistant Systems</option
          ></select
        ></label
      ><label
        >Source <select
          aria-label="Source revision"
          value={w.data.currentRevisionId}
          onchange={(e) => w.revision(e.currentTarget.value)}
          >{#each Object.values(w.data.revisions).filter((r) => !r.sandbox) as r}<option
              value={r.id}>{r.label}</option
            >{/each}</select
        ></label
      ><button disabled={!w.past.length} onclick={() => w.undo()}>Undo</button><button
        disabled={!w.future.length}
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
          >{#each ['All', ...dispositions] as v}<option value={v}>{display(v)}</option
            >{/each}</select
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
    <div class="sd-primary-grid">
      <Queue {w} /><Evidence {w} />
      <aside class="sd-inspector-host" class:sd-open={w.inspector}>
        <Inspector {w} {closeInspector} />
      </aside>
    </div>
    <button class="sd-inspector-trigger sd-primary" onclick={openInspector}
      >Open diagnostic inspector · {w.f.id}</button
    >
    <Analysis {w} /><Records {w} />
    <footer class="sd-workspace-note">
      Frontend demonstration · Changes stay in this session. Export a QA report to keep a copy.
      Sandbox verification and handoff previews do not update production systems.
    </footer>
    {#if w.modal}{#key w.modal + w.modalId}<Dialog {w} />{/key}{/if}
  </div>
{/if}
