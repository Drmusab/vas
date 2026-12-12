<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import { showWorkspace } from '$lib/integration/lifetime.svelte';
  import { productionSession } from '$lib/integration/session';
  import { TemplatesStore } from '$lib/templates/workspace.svelte';
  import '$lib/templates/workspace.css';
  import CreateTemplateModal from './CreateTemplateModal.svelte';
  import MigrationLabModal from './MigrationLabModal.svelte';
  import PackageImportModal from './PackageImportModal.svelte';
  import PortableManifestModal from './PortableManifestModal.svelte';
  import StudioHandoffModal from './StudioHandoffModal.svelte';
  import TemplateAdvisorModal from './TemplateAdvisorModal.svelte';
  import TemplateExplorer from './TemplateExplorer.svelte';
  import TemplateGallery from './TemplateGallery.svelte';
  import TemplateHeader from './TemplateHeader.svelte';
  import TemplateHealthDock from './TemplateHealthDock.svelte';
  import TemplateInspector from './TemplateInspector.svelte';

  const session = productionSession();
  const store = session.owner(TemplatesStore);
  showWorkspace(session.workspaceLabel, () => store.workspaceInfo.name);

  let hydrated = $state(false);
  let searchInput = $state<HTMLInputElement | undefined>(undefined);

  onMount(() => {
    hydrated = true;
  });

  function handleWindowKeys(event: KeyboardEvent) {
    if (
      event.key === '/' &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !(event.target as HTMLElement)?.closest('input,textarea,select,[contenteditable="true"]')
    ) {
      event.preventDefault();
      searchInput?.focus();
    }
  }
</script>

<svelte:head><title>Templates · VAS</title></svelte:head>
<svelte:window onkeydown={handleWindowKeys} />

<div class="tpl-workspace" data-hydrated={hydrated}>
  <TemplateHeader {store} bind:searchInput />

  {#if store.notice}
    <div class="tpl-notice" role="status" aria-live="polite">
      <span>{store.notice}</span>
      <button
        type="button"
        class="icon-button"
        aria-label="Dismiss notice"
        onclick={() => (store.notice = '')}
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  {/if}

  <div class="tpl-grid">
    <aside class="tpl-rail" aria-label="Template Explorer rail">
      <TemplateExplorer {store} />
    </aside>

    <TemplateGallery {store} />

    <aside class="tpl-inspector-col" aria-label="Template Inspector rail">
      <TemplateInspector {store} />
    </aside>
  </div>

  {#if store.dockOpen}
    <TemplateHealthDock {store} />
  {/if}
</div>

<!-- Compact Viewport Drawers -->
{#if store.explorerDrawerOpen}
  <dialog
    class="tpl-dialog"
    use:modal
    aria-labelledby="tpl-explorer-drawer-title"
    onclose={() => (store.explorerDrawerOpen = false)}
  >
    <header class="tpl-dialog-head">
      <h2 id="tpl-explorer-drawer-title" style="font-size: 14px; font-weight: 600;">
        Template Explorer
      </h2>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Template Explorer"
        onclick={() => (store.explorerDrawerOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>
    <div class="tpl-dialog-body">
      <TemplateExplorer {store} />
    </div>
  </dialog>
{/if}

{#if store.inspectorDrawerOpen}
  <dialog
    class="tpl-dialog"
    use:modal
    aria-labelledby="tpl-inspector-drawer-title"
    onclose={() => (store.inspectorDrawerOpen = false)}
  >
    <header class="tpl-dialog-head">
      <h2 id="tpl-inspector-drawer-title" style="font-size: 14px; font-weight: 600;">
        Template Inspector
      </h2>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Template Inspector"
        onclick={() => (store.inspectorDrawerOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>
    <div class="tpl-dialog-body">
      <TemplateInspector {store} />
    </div>
  </dialog>
{/if}

<!-- Governance & Workflow Modals -->
<MigrationLabModal {store} />
<PackageImportModal {store} />
<CreateTemplateModal {store} />
<PortableManifestModal {store} />
<StudioHandoffModal {store} />
<TemplateAdvisorModal {store} />
