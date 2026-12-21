<script lang="ts">
  import '../app.css';
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import ReferenceTarget from '$lib/components/shared/ReferenceTarget.svelte';
  import ScopeSupportBanner from '$lib/components/shell/ScopeSupportBanner.svelte';
  import Sidebar from '$lib/components/shell/Sidebar.svelte';
  import Topbar from '$lib/components/shell/Topbar.svelte';
  import { onMount, onDestroy } from 'svelte';
  import { provideSession } from '$lib/integration/session';
  import { evaluateScopedModuleAccess, resolvePortalLocation } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';

  const production = provideSession();
  const registry = workspaceRegistry(production);
  onDestroy(() => production.dispose());
  const monitors = production.monitors;
  $effect(() => {
    for (const observe of $monitors) observe();
  });

  let { children } = $props();
  let collapsed = $state(false);
  let mobileOpen = $state(false);
  let hydrated = $state(false);

  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let portalScriptMode = $derived(
    page.url.pathname === '/home' &&
      resolvePortalLocation(registry.data, urlSearch).kind === 'script',
  );
  let scopeAccess = $derived(
    evaluateScopedModuleAccess(registry.data, page.url.pathname, urlSearch),
  );

  onMount(() => {
    try {
      collapsed = localStorage.getItem('vas-sidebar-collapsed-v1') === 'true';
    } catch {
      /* Optional preference. */
    }
    hydrated = true;
  });

  $effect(() => {
    if (hydrated) {
      try {
        localStorage.setItem('vas-sidebar-collapsed-v1', String(collapsed));
      } catch {
        /* Optional preference. */
      }
    }
  });
</script>

<div class="app-shell" class:sidebar-collapsed={collapsed} class:editor-focus={portalScriptMode}>
  {#if !portalScriptMode}
    <Sidebar bind:collapsed bind:mobileOpen />
  {/if}
  <div class="app-main">
    <Topbar
      onmenu={() => {
        if (!mobileOpen) collapsed = false;
        mobileOpen = !mobileOpen;
      }}
    />
    <main id="main-content">
      <ReferenceTarget />
      {#if scopeAccess.kind === 'pass'}
        {@render children()}
      {:else}
        <ScopeSupportBanner access={scopeAccess} />
      {/if}
    </main>
  </div>
</div>

<style>
  .app-shell.editor-focus {
    --sidebar-width: 0px;
  }
</style>
