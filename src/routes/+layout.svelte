<script lang="ts">
  import '../app.css';
  import { onNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import ReferenceTarget from '$lib/components/shared/ReferenceTarget.svelte';
  import ScopeSupportBanner from '$lib/components/shell/ScopeSupportBanner.svelte';
  import Sidebar from '$lib/components/shell/Sidebar.svelte';
  import Topbar from '$lib/components/shell/Topbar.svelte';
  import { onMount, onDestroy } from 'svelte';
  import { writable } from 'svelte/store';
  import { provideSession } from '$lib/integration/session';
  import { evaluateScopedModuleAccess, resolvePortalLocation } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import {
    loadMemory,
    rememberHref,
    setVisualMemory,
    workspaceForAddress,
  } from '$lib/workspaces/visual-memory';

  const production = provideSession();
  const registry = workspaceRegistry(production);
  const visualMemory = setVisualMemory(writable<ReadonlyMap<string, string>>(new Map()));
  onDestroy(() => production.dispose());
  const monitors = production.monitors;
  $effect(() => {
    for (const observe of $monitors) observe();
  });

  let { children } = $props();
  let collapsed = $state(false);
  let mobileOpen = $state(false);
  let hydrated = $state(false);
  let animateWorkspace = $state(false);

  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let activeWorkspace = $derived(
    workspaceForAddress(registry.data, new URLSearchParams(urlSearch)),
  );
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
    visualMemory.set(loadMemory());
    hydrated = true;
  });

  onNavigate((nav) => {
    const from = nav.from && workspaceForAddress(registry.data, nav.from.url.searchParams);
    const to = nav.to && workspaceForAddress(registry.data, nav.to.url.searchParams);
    if (from?.workspaceId === to?.workspaceId) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    animateWorkspace = true;
    if (!document.startViewTransition) return;
    return new Promise<void>((resolve) => {
      try {
        const transition = document.startViewTransition(async () => {
          resolve();
          await nav.complete;
        });
        void transition.ready.catch(() => {});
        void transition.finished.then(resolve, resolve);
      } catch {
        resolve();
      }
    });
  });

  $effect(() => {
    if (hydrated && activeWorkspace) {
      rememberHref(
        visualMemory,
        registry.data,
        activeWorkspace.workspaceId,
        page.url.pathname + urlSearch,
      );
    }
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

<div
  class="app-shell"
  data-tone={activeWorkspace?.tone ?? 'teal'}
  class:workspace-motion={animateWorkspace}
  class:sidebar-collapsed={collapsed}
  class:editor-focus={portalScriptMode}
>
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
