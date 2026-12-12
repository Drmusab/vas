<script lang="ts">
  import { page } from '$app/state';
  import Icon from '$lib/components/Icon.svelte';
  import { findNavItemForPath } from '$lib/data/navigation';
  let item = $derived(findNavItemForPath(page.url.pathname));
  let name = $derived(item?.label ?? 'Page not found');
  let sourceStage = $derived(
    ['Transcript', 'Scenes & Topics', 'Key Moments', 'Narrative Structure'].includes(name),
  );
  let preProduction = $derived(page.url.pathname.startsWith('/pre-production/'));
  let isLibrary = $derived(page.url.pathname === '/library');
  let isMediaIntelligence = $derived(page.url.pathname.startsWith('/media-intelligence/'));
  let eyebrow = $derived(
    preProduction
      ? 'PRE-PRODUCTION · SCIENTIFIC WORKFLOW'
      : isLibrary
        ? 'MEDIA · CANONICAL ASSET LIBRARY'
        : isMediaIntelligence
          ? 'MEDIA · MEDIA INTELLIGENCE'
          : 'VAS WORKSPACE',
  );
</script>

<svelte:head><title>{name} · VAS</title></svelte:head>
<div class="placeholder-page">
  <div class="eyebrow">{eyebrow}</div>
  <h1>{name}</h1>
  <p class="muted">CT Interpretation Ep. 2 · Medical Media</p>
  <section class="panel placeholder-panel">
    <span class="placeholder-icon"><Icon name={item?.icon ?? 'folder'} size={34} /></span><span
      class="subtle-badge"
      >{sourceStage
        ? 'No source material'
        : isLibrary
          ? 'Canonical asset catalog'
          : isMediaIntelligence
            ? 'Discovery & analysis'
            : 'Workspace preview'}</span
    >
    <h2>
      {sourceStage
        ? 'A place for your source material.'
        : item
          ? `${name}, ready for what’s next.`
          : 'This page isn’t part of the workspace.'}
    </h2>
    <p>
      {sourceStage
        ? 'Add recorded source material when your project needs it. Original projects can continue directly from ideas to research and script development.'
        : isLibrary
          ? 'Library owns canonical assets, metadata, versions, and reusable media independently of Media Intelligence indexing.'
          : isMediaIntelligence
            ? 'Media Intelligence provides semantic discovery and smart collections over referenced Library assets by stable ID.'
            : preProduction
              ? 'This stage is a navigation shell. Develop your project in the Ideas workspace, then bring the next stage to life.'
              : 'This module is outside the Ideas implementation. Your existing VAS prototypes remain available in the project folder.'}
    </p>
    <a class="button primary" href="/pre-production/ideas"
      ><Icon name="left" size={15} />Back to Ideas</a
    >
  </section>
  {#if preProduction}<div class="workflow-note">
      <Icon name="workflow" size={18} />
      <p>
        <strong>One connected creative workflow</strong>Ideation → Research → Source transcription →
        Topic & scene analysis → Key moments → Narrative → Script → Storyboard → Shot planning →
        Production planning
      </p>
    </div>{/if}
</div>
