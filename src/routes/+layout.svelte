<script lang="ts">
  import '../app.css';
  import { onNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import ReferenceTarget from '$lib/components/shared/ReferenceTarget.svelte';
  import ScopeSupportBanner from '$lib/components/shell/ScopeSupportBanner.svelte';
  import Sidebar from '$lib/components/shell/Sidebar.svelte';
  import Topbar from '$lib/components/shell/Topbar.svelte';
  import { onMount, onDestroy, untrack } from 'svelte';
  import { writable } from 'svelte/store';
  import { provideSession } from '$lib/integration/session';
  import { evaluateScopedModuleAccess, resolvePortalLocation } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import {
    loadMemory,
    rememberHref,
    resumableHref,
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
      registry.hydrate(localStorage);
    } catch {
      registry.persistenceIssue = 'Browser storage is unavailable. Changes will stay in this tab.';
    }
    try {
      collapsed = localStorage.getItem('vas-sidebar-collapsed-v1') === 'true';
    } catch {
      /* Optional preference. */
    }
    visualMemory.set(loadMemory());
    hydrated = true;
    const sweep = () => {
      if (document.visibilityState === 'visible') registry.sweep();
    };
    const recordActivity = () => touchCurrentWorkspace(page.url.pathname, page.url.search);
    const timer = window.setInterval(sweep, 60_000);
    document.addEventListener('visibilitychange', sweep);
    document.addEventListener('pointerdown', recordActivity);
    document.addEventListener('keydown', recordActivity);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', sweep);
      document.removeEventListener('pointerdown', recordActivity);
      document.removeEventListener('keydown', recordActivity);
    };
  });

  function touchCurrentWorkspace(pathname: string, search: string, now = new Date().toISOString()) {
    const workspace = workspaceForAddress(registry.data, new URLSearchParams(search));
    if (
      document.visibilityState === 'visible' &&
      workspace?.status === 'disposable' &&
      resumableHref(registry.data, workspace.workspaceId, pathname + search)
    ) {
      registry.touch(workspace.workspaceId, now);
    }
  }

  $effect(() => {
    if (!hydrated) return;
    const pathname = page.url.pathname;
    const search = urlSearch;
    untrack(() => {
      const now = new Date().toISOString();
      registry.sweep(now);
      touchCurrentWorkspace(pathname, search, now);
    });
  });

  $effect(() => {
    if (hydrated) registry.persist(registry.data);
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
      {#if registry.persistenceIssue}
        <p class="catalog-persistence-notice" role="status">{registry.persistenceIssue}</p>
      {/if}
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
  .catalog-persistence-notice {
    padding: 10px 24px;
    color: #e9bd82;
  }

  .app-shell.editor-focus {
    --sidebar-width: 0px;
  }
</style>
