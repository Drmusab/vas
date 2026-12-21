<script lang="ts">
  import { page } from '$app/state';
  import Icon from '$lib/components/Icon.svelte';
  import { findNavItemForPath } from '$lib/data/navigation';
  let item = $derived(findNavItemForPath(page.url.pathname));
  let name = $derived(item?.label ?? 'Page not found');
  let preProduction = $derived(page.url.pathname.startsWith('/pre-production/'));
  let eyebrow = $derived(preProduction ? 'PRE-PRODUCTION · SCIENTIFIC WORKFLOW' : 'VAS WORKSPACE');
</script>

<svelte:head><title>{name} · VAS</title></svelte:head>
<div class="placeholder-page">
  <div class="eyebrow">{eyebrow}</div>
  <h1>{name}</h1>
  <p class="muted">
    {item
      ? 'Local workspace configuration and shell route.'
      : 'The requested route does not exist in VAS.'}
  </p>
  <section class="panel placeholder-panel">
    <span class="placeholder-icon"><Icon name={item?.icon ?? 'folder'} size={34} /></span><span
      class="subtle-badge">{item ? 'Workspace shell' : 'Unavailable route'}</span
    >
    <h2>
      {item ? `${name}, ready for what’s next.` : 'This page isn’t part of the workspace.'}
    </h2>
    <p>
      {item
        ? 'This section is a placeholder shell in the current frontend build. Return to Home to manage workspaces, projects, calendar dates, and isolated Script drafts.'
        : 'The address does not match an active workspace destination. Return to Home to choose a workspace or project.'}
    </p>
    <a class="button primary" href="/home"><Icon name="left" size={15} />Back to Home</a>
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
