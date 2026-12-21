<script lang="ts">
  import ProductionLinks from '$lib/components/shared/ProductionLinks.svelte';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import {
    FilePenLine,
    Search,
    Plus,
    Focus,
    Download,
    PanelRightOpen,
    PanelLeftClose,
  } from 'lucide-svelte';
  import { projects } from '$lib/script/fixtures';
  import { types } from '$lib/script/models';
  import { ScriptWorkspace } from '$lib/script/workspace.svelte';
  import {
    buildSeriesReturnHref,
    parseScriptSeriesContext,
    type ProjectSeriesContext,
  } from '$lib/series/context';
  import Navigator from './Navigator.svelte';
  import Canvas from './Canvas.svelte';
  import Inspector from './Inspector.svelte';
  import Panels from './Panels.svelte';
  import Dialog from './Dialog.svelte';
  import '$lib/script/workspace.css';
  import { productionSession } from '$lib/integration/session';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  let {
    scoped,
    workspaceName,
  }: {
    scoped?: ScriptWorkspace;
    workspaceName?: string;
  } = $props();
  const session = productionSession();
  const w = $derived(scoped ?? session.owner(ScriptWorkspace));
  showWorkspace(
    session.workspaceLabel,
    () =>
      workspaceName ||
      (w.d.workspace === 'vas-workspace' ? 'VAS Creative Workspace' : w.d.workspace),
  );
  let hydrated = $state(false);
  let appliedQuery = $state('');
  let seriesContext = $state<ProjectSeriesContext | undefined>(undefined);
  let seriesContextNotice = $state('');
  function syncSeriesQuery(search: string) {
    if (w.scoped) return;
    if (search === appliedQuery) return;
    appliedQuery = search;
    const parsed = parseScriptSeriesContext(new URLSearchParams(search));
    if (parsed.status === 'valid' && parsed.context) {
      seriesContextNotice = '';
      seriesContext = parsed.context;
      if (w.d.project !== parsed.context.projectId) {
        w.switchProject(parsed.context.projectId);
      }
    } else if (parsed.status === 'invalid') {
      seriesContext = undefined;
      seriesContextNotice = parsed.reason ?? 'Invalid Series context.';
    } else {
      seriesContext = undefined;
      seriesContextNotice = '';
    }
  }
  onMount(() => {
    hydrated = true;
    syncSeriesQuery(page.url.search);
  });
  $effect(() => {
    if (hydrated) syncSeriesQuery(page.url.search);
  });
  function keys(e: KeyboardEvent) {
    if (w.readOnly || w.dialog || e.isComposing || !(e.ctrlKey || e.metaKey)) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      w.open(w.section ? 'Add block' : 'Add section');
      return;
    }
    if ((e.target as HTMLElement)?.closest('textarea,input,select,[contenteditable="true"]'))
      return;
    if (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'y') {
      e.preventDefault();
      w.undo(e.shiftKey || e.key.toLowerCase() === 'y');
    }
  }
</script>

<svelte:head><title>{w.scoped ? `${w.d.title} · Script · VAS` : 'Script · VAS'}</title></svelte:head
><svelte:window onkeydown={keys} />
<div
  class="sc-workspace"
  data-hydrated={hydrated}
  data-scoped={w.scoped}
  data-readonly={w.readOnly}
  class:focused={w.focus}
>
  <header class="sc-heading">
    <div class="sc-emblem"><FilePenLine size={32} /></div>
    <div>
      <h1>Script</h1>
      <p>
        {w.scoped
          ? 'Project-scoped draft · session-only storage · export text to save a copy.'
          : 'Write, refine, and prepare evidence-linked passages for production.'}
      </p>
    </div>
    {#if !w.scoped}
      <label class="sc-project"
        >Demo document<select
          aria-label="Script project"
          value={w.d.project}
          onchange={(e) => w.switchProject(e.currentTarget.value)}
          >{#each projects as p}<option value={p[0]}>{p[1]}</option>{/each}</select
        ></label
      >
    {/if}
  </header>
  <div class="sc-toolbar">
    <label class="sc-search"
      ><Search /><input
        aria-label="Search script"
        placeholder="Find a passage, claim, or cue…"
        bind:value={w.query}
        oninput={() => w.stopEdit()}
      /></label
    >
    <div class="sc-filters">
      {#each ['All', ...types.slice(0, 4)] as type}<button
          class:active={w.kind === type}
          aria-pressed={w.kind === type}
          onclick={() => {
            w.stopEdit();
            w.kind = type;
          }}>{type}</button
        >{/each}
    </div>
    <button
      class:active={w.needs}
      aria-pressed={w.needs}
      onclick={() => {
        w.stopEdit();
        w.needs = !w.needs;
      }}>Needs review <b>{w.all.filter((b) => w.isPending(b)).length}</b></button
    >
    <div class="sc-actions">
      <button disabled={w.readOnly} onclick={() => w.open('New draft')}><Plus />Draft</button
      ><button aria-pressed={w.focus} class:active={w.focus} onclick={() => (w.focus = !w.focus)}
        ><Focus />{w.focus ? 'Exit focus' : 'Focus mode'}</button
      ><button onclick={() => w.open('Export script')}><Download />Export</button>
    </div>
  </div>
  <div class="sc-contextbar">
    {#if !w.focus}<button aria-pressed={w.navOpen} onclick={() => (w.navOpen = !w.navOpen)}
        ><PanelLeftClose />{w.navOpen ? 'Hide navigator' : 'Show navigator'}</button
      >{/if}<strong dir="auto">{w.d.title}</strong><span
      >{w.d.context.format} · {w.d.context.language}</span
    >{#if !w.scoped && seriesContext?.seriesId && seriesContext.projectId === w.d.project}<span
        class="sc-series-context"
        data-series-context={seriesContext.episodeId ?? seriesContext.seriesId}
        >Series: {seriesContext.seriesId}{#if seriesContext.episodeId}
          · {seriesContext.episodeId}{/if}
        · <a href={buildSeriesReturnHref(seriesContext)}>Return to Series Studio</a></span
      >{/if}<span class="sc-grow"></span><button
      class="sc-inspect-trigger"
      onclick={() => w.open('Context inspector')}><PanelRightOpen />Inspector</button
    >
  </div>
  {#if w.readOnly}
    <div class="sc-readonly-banner" role="status" data-script-readonly="true">
      <strong>Read-only script</strong>
      <span>
        {w.lockReason ||
          'Editing, Undo, and Redo are disabled while this project is locked. Draft text, revision history, and Export remain available.'}
      </span>
    </div>
  {/if}
  {#if seriesContextNotice}<p class="sc-error" role="status">{seriesContextNotice}</p>{/if}
  {#if w.error && !w.dialog}<p class="sc-error" role="alert">{w.error}</p>{/if}
  <div class="sc-grid" class:noNav={!w.navOpen || w.focus}>
    {#if w.navOpen && !w.focus}<Navigator {w} />{/if}<Canvas {w} />{#if !w.focus}<aside
        class="sc-inspector"
      >
        <Inspector {w} />
      </aside>
      <Panels {w} />{/if}
  </div>
  {#if w.focus}<div class="sc-actions">
      <button onclick={() => w.open('Sections')}>Jump to section</button><button
        onclick={() => w.open('Context inspector')}>Inspect selected block</button
      >
    </div>{/if}
  <small class="sc-feedback" role="status"
    >{w.message || 'Session-only draft · Export to keep a copy.'}</small
  >
  {#if w.dialog}{#key w.dialog + '|' + w.detail}<Dialog {w} />{/key}{/if}
  <ProductionLinks
    kind="block"
    scope={w.scoped ? { workspaceId: w.d.workspace, projectId: w.d.project } : undefined}
    script={w.scoped ? w : undefined}
  />
</div>
