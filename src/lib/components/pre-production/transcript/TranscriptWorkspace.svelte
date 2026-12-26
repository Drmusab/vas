<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { productionSession } from '$lib/integration/session';
  import { resolveScopedProjectContext, scopedModuleHref } from '$lib/integration/project-scope';
  import { storySpaces } from '$lib/integration/story-spaces.svelte';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { portalHref } from '$lib/workspaces/navigation';
  import { onMount } from 'svelte';
  import { TranscriptStore } from '$lib/transcript/transcript.state.svelte';
  import '$lib/transcript/transcript.css';
  import TranscriptHeader from './TranscriptHeader.svelte';
  import TranscriptSearch from './TranscriptSearch.svelte';
  import TranscriptEditor from './TranscriptEditor.svelte';
  import MediaPreview from './MediaPreview.svelte';
  import ContextualInspector from './ContextualInspector.svelte';
  import TranscriptDialogs from './TranscriptDialogs.svelte';
  import TranscriptInsights from './TranscriptInsights.svelte';
  const session = productionSession();
  const registry = workspaceRegistry(session);
  const stories = storySpaces(session);
  const standaloneStore = session.owner(TranscriptStore);
  let hydrated = $state(false);
  let manualSpeaker = $state('Narrator');
  let manualText = $state('');
  let manualDuration = $state(15);
  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let scopeCtx = $derived(resolveScopedProjectContext(registry.data, urlSearch));
  let store = $derived(
    scopeCtx.scoped
      ? stories.transcriptFor(scopeCtx.workspace, scopeCtx.project, !scopeCtx.editable)
      : standaloneStore,
  );
  $effect(() => {
    if (scopeCtx.scoped) store.setReadOnly(!scopeCtx.editable);
  });
  onMount(() => {
    hydrated = true;
  });
  function addFirstSegment(event: SubmitEvent) {
    event.preventDefault();
    if (scopeCtx.scoped && !scopeCtx.editable) return;
    if (store.addManualSegment(manualSpeaker, manualText, manualDuration)) {
      if (scopeCtx.scoped) registry.markChanged();
      manualText = '';
    }
  }
  function keyboard(event: KeyboardEvent) {
    const target = event.target as HTMLElement;
    if (
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
      target.isContentEditable ||
      store.dialog
    )
      return;
    if (event.key === '/') {
      event.preventDefault();
      document.getElementById('transcript-search')?.focus();
    }
    if ((event.ctrlKey || event.metaKey) && event.key === 'z') {
      event.preventDefault();
      store.undo();
    }
  }
</script>

<svelte:window onkeydown={keyboard} />
<div
  class="transcript-workspace"
  data-hydrated={hydrated}
  data-scoped={scopeCtx.scoped}
  style={`--tx-inspector-width:${store.inspectorWidth}px`}
>
  {#if scopeCtx.scoped}
    <div class="tx-scoped-banner" role="status">
      <span class="tx-scoped-tag">SESSION PROJECT</span>
      <span>
        Scoped Transcript for <strong dir="auto">{scopeCtx.project.title}</strong> ({scopeCtx
          .workspace.name} · {scopeCtx.project.status}). Zero foreign demo clips or CT/VSA text
        attached.
      </span>
      <div class="tx-scoped-links">
        <a class="button" href={portalHref(scopeCtx.project)}>Project Overview</a>
        <a
          class="button"
          href={scopedModuleHref('/pre-production/story/narrative-structure', scopeCtx.project)}
          >Narrative Structure</a
        >
        <a class="button primary" href={portalHref(scopeCtx.project, 'script')}>
          {scopeCtx.editable ? 'Open Script' : 'Inspect Script (read-only)'}
        </a>
      </div>
    </div>
    {#if !scopeCtx.editable}
      <div class="tx-notice tx-warning" role="status">
        Read-only ({scopeCtx.project.status}): adding or editing transcript segments is disabled
        while this project is locked.
      </div>
    {/if}
  {/if}
  {#if scopeCtx.scoped && !store.hasSegments}
    <section class="panel tx-empty-project" aria-label="Empty project transcript">
      <span class="tx-scoped-tag">NO SOURCE MEDIA ATTACHED</span>
      <h1>Transcript Intelligence</h1>
      <p>
        <strong dir="auto">{scopeCtx.project.title}</strong> has no recorded audio, video, or timed transcript
        segments yet. Add a manual timed excerpt below to start working in this session, or move straight
        to Research Lab, Narrative Structure, or Script.
      </p>
      {#if scopeCtx.editable}
        <form class="tx-empty-form" onsubmit={addFirstSegment}>
          <div class="tx-empty-row">
            <label>
              Speaker
              <input
                aria-label="Transcript speaker"
                dir="auto"
                bind:value={manualSpeaker}
                placeholder="Narrator"
              />
            </label>
            <label>
              Duration (seconds)
              <input
                aria-label="Segment duration seconds"
                type="number"
                min="3"
                max="300"
                bind:value={manualDuration}
              />
            </label>
          </div>
          <label>
            Transcript segment text
            <textarea
              aria-label="Transcript segment text"
              dir="auto"
              rows="3"
              required
              placeholder="Paste or type a source excerpt for this project…"
              bind:value={manualText}></textarea>
          </label>
          <div class="tx-scoped-links">
            <button type="submit" class="button primary">Add timed segment</button>
          </div>
        </form>
      {/if}
    </section>
  {:else}
    <TranscriptHeader {store} /><TranscriptSearch {store} />
    {#if store.error}<div class="tx-notice tx-warning" role="alert">
        {store.error}<button class="tx-link" onclick={() => (store.error = '')}>Dismiss</button>
      </div>{/if}
    <div class="tx-statusline" role="status" aria-live="polite">
      {store.notice ||
        'Select a segment to explore its source context. All edits stay in this session.'}
    </div>
    <div class="tx-workspace-grid" class:without-inspector={!store.inspectorOpen}>
      <div class="tx-primary">
        <div class="tx-source-grid"><TranscriptEditor {store} /><MediaPreview {store} /></div>
        <TranscriptInsights {store} />
      </div>
      {#if store.inspectorOpen}<ContextualInspector {store} />{/if}
    </div>
    <TranscriptDialogs {store} />
  {/if}
</div>

<style>
  .tx-scoped-banner {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    padding: 10px 14px;
    margin-bottom: 14px;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: var(--panel, #101e28);
    font-size: 12px;
  }
  .tx-scoped-tag {
    display: inline-flex;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.06em;
    border: 1px solid rgba(68, 225, 213, 0.45);
    color: #7eece4;
    background: rgba(68, 225, 213, 0.1);
  }
  .tx-scoped-links {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-inline-start: auto;
  }
  .tx-empty-project {
    max-width: 760px;
    padding: 24px;
    display: grid;
    gap: 14px;
  }
  .tx-empty-project h1 {
    margin: 0;
    font-size: 22px;
  }
  .tx-empty-project p {
    margin: 0;
    color: var(--muted);
    font-size: 13px;
  }
  .tx-empty-form {
    display: grid;
    gap: 12px;
  }
  .tx-empty-row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 10px;
  }
  .tx-empty-form label {
    display: grid;
    gap: 4px;
    font-size: 12px;
    color: var(--muted);
  }
  .tx-empty-form input,
  .tx-empty-form textarea {
    padding: 8px 10px;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: #11252f;
    color: var(--text);
    font-size: 13px;
  }
</style>
