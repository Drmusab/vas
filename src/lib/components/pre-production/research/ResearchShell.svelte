<script lang="ts">
  import { onMount, tick, type Snippet } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { browser } from '$app/environment';
  import Icon from '$lib/components/Icon.svelte';
  import ResearchCouncil from './ResearchCouncil.svelte';
  import ResearchHandoffDialog from './ResearchHandoffDialog.svelte';
  import { researchViews, viewForResearchPath } from '$lib/research/routes';
  import type { ResearchStore } from '$lib/research/research.state.svelte';
  import type { researchSpaces } from '$lib/integration/research-spaces.svelte';
  import { productionSession } from '$lib/integration/session';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  import { findProject, findWorkspace } from '$lib/workspaces/catalog';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  let {
    store,
    children,
    spaces,
  }: { store: ResearchStore; children: Snippet; spaces: ReturnType<typeof researchSpaces> } =
    $props();
  const session = productionSession();
  const registry = workspaceRegistry(session);
  let councilOpen = $state(false),
    hydrated = $state(false);
  let councilToggle = $state<HTMLButtonElement>();
  showWorkspace(session.workspaceLabel, () => store.data.workspace.name);
  let portalProjectBackHref = $derived.by(() => {
    const ws = findWorkspace(registry.data, store.data.workspace.id);
    if (!ws || ws.archived) return null;
    const proj = findProject(registry.data, {
      workspaceId: ws.workspaceId,
      projectId: store.projectId,
    });
    if (proj && !proj.archived) return portalHref(proj);
    return store.sessionOnly ? portalHref(ws) : null;
  });
  let current = $derived(
    researchViews.find((view) => view.id === viewForResearchPath(page.url.pathname)) ??
      researchViews[0],
  );
  let handoff = $derived(store.handoffs.find((item) => item.id === store.selectedHandoffId));
  onMount(() => {
    store.hydrate();
    councilOpen = window.matchMedia('(min-width:1440px)').matches;
    hydrated = true;
  });
  $effect(() => {
    store.onNavigate = (view) => {
      const targetPath = researchViews.find((item) => item.id === view)!.path;
      let suffix = '';
      if (browser && hydrated && page.url.searchParams.has('workspace')) {
        const ws = findWorkspace(registry.data, store.data.workspace.id);
        if (ws && !ws.archived) {
          const proj = findProject(registry.data, {
            workspaceId: ws.workspaceId,
            projectId: store.projectId,
          });
          const next = new URLSearchParams();
          next.set('workspace', ws.workspaceId);
          if (proj && !proj.archived) next.set('project', proj.projectId);
          suffix = `?${next.toString()}`;
        }
      }
      void goto(`${targetPath}${suffix}`, { noScroll: true });
    };
  });
  $effect(() => {
    if (hydrated) store.persist();
  });
  function closeCouncil() {
    councilOpen = false;
    councilToggle?.focus({ preventScroll: true });
  }
  function openCouncil() {
    councilOpen = true;
    void tick().then(() =>
      document
        .querySelector<HTMLButtonElement>(
          '.research-council-wrap button[aria-label="Close Research Council"]',
        )
        ?.focus({ preventScroll: true }),
    );
  }
  function exportProject() {
    const snapshot = JSON.stringify(
      { schemaVersion: 1, gate: 'A', activeProjectId: store.projectId, data: store.data },
      null,
      2,
    );
    const url = URL.createObjectURL(new Blob([snapshot], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'vas-research-workspace.json';
    link.click();
    URL.revokeObjectURL(url);
  }
</script>

<svelte:window
  onkeydown={(event) => {
    if (event.key === 'Escape' && !handoff && councilOpen) closeCouncil();
  }}
/>
<div class="research-lab" class:compact={store.density === 'compact'}>
  <header class="research-top-heading">
    <div>
      <span class="eyebrow">PRE-PRODUCTION · RESEARCH INTELLIGENCE</span>
      <h1>{current.label}</h1>
      <p>{store.project.subtitle}</p>
    </div>
    <div class="research-top-actions">
      <label
        >Workspace<select
          class="compact-select"
          aria-label="Research workspace"
          value={store.data.workspace.id}
          onchange={(e) => spaces.open(e.currentTarget.value)}
        >
          {#each spaces.workspaces as option (option.workspaceId)}<option value={option.workspaceId}
              >{option.name}{option.sessionOnly ? ' (Session)' : ''}</option
            >{/each}</select
        ></label
      >
      <label
        >Density<select
          class="compact-select"
          aria-label="Research density"
          bind:value={store.density}
          ><option value="comfortable">Comfortable</option><option value="compact">Compact</option
          ></select
        ></label
      ><button class="button" onclick={exportProject}
        ><Icon name="download" size={14} />Export workspace</button
      ><button
        bind:this={councilToggle}
        class="button"
        aria-expanded={councilOpen}
        onclick={() => (councilOpen ? closeCouncil() : openCouncil())}
        ><Icon name="bot" size={15} />{councilOpen ? 'Close Council' : 'Research Council'}</button
      >
    </div>
  </header>
  <section class="panel research-project" aria-label="Research project context">
    <div class="research-project-identity">
      <span class="research-project-symbol"
        ><Icon
          name={store.project.domain === 'medical'
            ? 'flask'
            : store.project.domain === 'history'
              ? 'clock'
              : 'workflow'}
          size={25}
        /></span
      >
      <div class="min-w-0 flex-1">
        <label class="research-label"
          ><span class="eyebrow">{store.data.workspace.name} · {store.project.status}</span><select
            aria-label="Active research project"
            value={store.projectId}
            onchange={(event) => store.switchProject(event.currentTarget.value)}
            >{#each store.data.projects as project (project.id)}<option value={project.id}
                >{project.title}</option
              >{/each}</select
          ></label
        >
        <p>{store.project.objective}</p>
        <div class="flex flex-wrap gap-1.5">
          {#each store.project.tags as tag (tag)}<span class="tag">{tag}</span>{/each}
        </div>
      </div>
    </div>
    <ol class="research-stage-list" aria-label="Read-only production status">
      {#each store.project.productionStages as stage (stage.name)}<li
          class:current={stage.name === 'Research'}
          aria-current={stage.name === 'Research' ? 'step' : undefined}
        >
          <strong>{stage.name}</strong><small>{stage.status}</small>
        </li>{/each}
    </ol>
  </section>
  <p class="research-disclosure">
    {#if store.sessionOnly}
      <span class="tag">SESSION ONLY · SIMULATED BOUNDARY</span>
      <span
        >Session-scoped Research workspace for <strong>{store.data.workspace.name}</strong>. No live
        search providers, model runtimes, or foreign demo fixtures are attached; reloading resets
        session workspaces.</span
      >
    {:else}
      <span class="tag">GATE A · LOCAL MOCK</span><span
        >Fixtures, quotations, reviews and runs are illustrative. No search provider, model, or
        skill script is connected.</span
      >
    {/if}
    {#if portalProjectBackHref}
      <a class="text-button" style="margin-left: auto;" href={portalProjectBackHref}
        ><Icon name="left" size={13} />Return to Portal</a
      >
    {/if}
  </p>
  <div class="research-layout" class:council-hidden={!councilOpen}>
    <section class="research-main" aria-label={current.label}>{@render children()}</section>
    {#if councilOpen}<div class="research-council-wrap">
        <ResearchCouncil {store} onclose={closeCouncil} />
      </div>{/if}
  </div>
  <footer class="research-footer">
    <span
      >{store.sessionOnly
        ? 'Session-only Research workspace — reload resets new work (localStorage untouched)'
        : store.storageAvailable
          ? 'Research state saved in this browser'
          : 'In-memory session — browser persistence unavailable'}</span
    ><span>VAS owns canonical records · Source context is preserved</span>
  </footer>
</div>
<div aria-live="polite" role="status">
  {#if store.notice}<div class="research-toast">
      <Icon name="message" size={16} /><span>{store.notice}</span><button
        class="icon-button"
        aria-label="Dismiss research notification"
        onclick={() => (store.notice = '')}><Icon name="x" size={14} /></button
      >
    </div>{/if}
</div>
{#if handoff}<ResearchHandoffDialog
    {store}
    {handoff}
    onclose={() => (store.selectedHandoffId = '')}
  />{/if}
