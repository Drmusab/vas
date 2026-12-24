<script lang="ts">
  import '../app.css';
  import { beforeNavigate, onNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import ReferenceTarget from '$lib/components/shared/ReferenceTarget.svelte';
  import ScopeSupportBanner from '$lib/components/shell/ScopeSupportBanner.svelte';
  import Sidebar from '$lib/components/shell/Sidebar.svelte';
  import Topbar from '$lib/components/shell/Topbar.svelte';
  import { onMount, onDestroy, tick, untrack } from 'svelte';
  import { ideasSpaces } from '$lib/integration/ideas-spaces.svelte';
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
  const ideas = ideasSpaces(production);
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

  const CTX_KEY = 'vas-workspace-context-v1';
  const CTX_LIMIT = 12;
  const scrollSelectors = [
    '#main-content',
    '.app-main',
    '.board-scroll',
    '.timeline-scroll',
    '.source-grid',
    '.agent-body',
    '.dependency-flow',
  ];
  type Context = {
    href: string;
    savedAt: number;
    windowScroll: number;
    scrolls: Record<string, [number, number]>;
    selectedId: string | null;
  };
  const contexts = new Map<string, Context>();
  let resuming = false;
  let lastRestored = '';
  let generation = 0;
  let glowTarget: HTMLElement | null = null;
  let glowTimer: ReturnType<typeof setTimeout> | undefined;
  let motionPreference: MediaQueryList | undefined;
  const validOffset = (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0;

  function loadContexts() {
    try {
      const stored = JSON.parse(localStorage.getItem(CTX_KEY) ?? '{}') as Record<string, Context>;
      if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return;
      for (const [id, context] of Object.entries(stored)) {
        if (
          !context ||
          typeof context.href !== 'string' ||
          !validOffset(context.savedAt) ||
          !validOffset(context.windowScroll)
        )
          continue;
        const href = resumableHref(registry.data, id, context.href);
        if (!href) continue;
        const scrolls: Context['scrolls'] = {};
        for (const selector of scrollSelectors) {
          const position = context.scrolls?.[selector];
          if (Array.isArray(position) && validOffset(position[0]) && validOffset(position[1]))
            scrolls[selector] = [position[0], position[1]];
        }
        contexts.set(id, {
          href,
          savedAt: context.savedAt,
          windowScroll: context.windowScroll,
          scrolls,
          selectedId: typeof context.selectedId === 'string' ? context.selectedId : null,
        });
      }
      trimContexts();
    } catch {
      // Browser storage is optional.
    }
  }

  function trimContexts() {
    const oldest = [...contexts].sort((a, b) => a[1].savedAt - b[1].savedAt);
    for (const [id] of oldest.slice(0, Math.max(0, oldest.length - CTX_LIMIT))) contexts.delete(id);
  }

  function snapshotContext(url: URL) {
    if (!hydrated || resuming) return;
    const workspace = workspaceForAddress(registry.data, url.searchParams);
    if (!workspace) return;
    const id = workspace.workspaceId;
    const href = resumableHref(registry.data, id, url.pathname + url.search);
    if (!href) return;
    const scrolls: Context['scrolls'] = {};
    for (const selector of scrollSelectors) {
      const element = document.querySelector<HTMLElement>(selector);
      if (element)
        scrolls[selector] = [Math.max(0, element.scrollTop), Math.max(0, element.scrollLeft)];
    }
    const selectedId =
      url.pathname === '/pre-production/ideas' ? ideas.forWorkspace(id).selectedId : null;
    contexts.set(id, {
      href,
      savedAt: Date.now(),
      windowScroll: Math.max(0, window.scrollY),
      scrolls,
      selectedId,
    });
    trimContexts();
    try {
      localStorage.setItem(CTX_KEY, JSON.stringify(Object.fromEntries(contexts)));
    } catch {
      // Retain the in-memory snapshot.
    }
  }

  function clearGlow() {
    clearTimeout(glowTimer);
    glowTarget?.classList.remove('restore-glow', 'restore-glow-static');
    glowTarget = null;
  }
  function updateGlow() {
    if (!glowTarget) return;
    glowTarget.classList.toggle('restore-glow', !motionPreference?.matches);
    glowTarget.classList.toggle('restore-glow-static', Boolean(motionPreference?.matches));
  }
  function cancelRestore() {
    generation++;
    resuming = false;
    clearGlow();
  }
  async function restoreContext(id: string, href: string, context: Context) {
    const current = ++generation;
    resuming = true;
    try {
      await tick();
      if (generation !== current) return;
      if (href.startsWith('/pre-production/ideas?') && context.selectedId) {
        const store = ideas.forWorkspace(id);
        if (store.ideas.some((idea) => idea.id === context.selectedId))
          store.selectedId = context.selectedId;
      }
      await tick();
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      if (
        generation !== current ||
        resumableHref(registry.data, id, page.url.pathname + page.url.search) !== href
      )
        return;
      window.scrollTo({ top: context.windowScroll, behavior: 'instant' });
      for (const [selector, [top, left]] of Object.entries(context.scrolls)) {
        const element = document.querySelector<HTMLElement>(selector);
        if (element) element.scrollTo({ top, left, behavior: 'instant' });
      }
      glowTarget = context.selectedId
        ? ([...document.querySelectorAll<HTMLElement>('[data-ctx-id]')].find(
            (element) => element.dataset.ctxId === context.selectedId,
          ) ?? null)
        : null;
      glowTarget ??= document.querySelector<HTMLElement>('.idea-view-content');
      if (glowTarget) {
        updateGlow();
        glowTimer = setTimeout(clearGlow, 1000);
      }
    } finally {
      if (generation === current) resuming = false;
    }
  }

  beforeNavigate((nav) => {
    if (nav.from) snapshotContext(nav.from.url);
    cancelRestore();
    lastRestored = '';
  });

  $effect(() => {
    if (!hydrated) return;
    const url = page.url;
    const search = urlSearch;
    untrack(() => {
      const workspace = workspaceForAddress(registry.data, new URLSearchParams(search));
      if (!workspace) return;
      const id = workspace.workspaceId;
      const href = resumableHref(registry.data, id, url.pathname + search);
      const context = contexts.get(id);
      const key = id + ':' + href;
      if (!href || context?.href !== href || lastRestored === key) return;
      lastRestored = key;
      void restoreContext(id, href, context);
    });
  });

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
    loadContexts();
    visualMemory.set(
      new Map([
        ...loadMemory(),
        ...[...contexts].map(([id, context]) => [id, context.href] as const),
      ]),
    );
    motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    motionPreference.addEventListener('change', updateGlow);
    hydrated = true;
    const sweep = () => {
      if (document.visibilityState === 'visible') registry.sweep();
    };
    const recordActivity = () => touchCurrentWorkspace(page.url.pathname, page.url.search);
    const saveContext = () => snapshotContext(page.url);
    const saveHidden = () => {
      if (document.visibilityState === 'hidden') saveContext();
    };
    const timer = window.setInterval(sweep, 60_000);
    document.addEventListener('visibilitychange', sweep);
    document.addEventListener('pointerdown', recordActivity);
    document.addEventListener('keydown', recordActivity);
    window.addEventListener('pagehide', saveContext);
    document.addEventListener('visibilitychange', saveHidden);
    return () => {
      cancelRestore();
      motionPreference?.removeEventListener('change', updateGlow);
      window.removeEventListener('pagehide', saveContext);
      document.removeEventListener('visibilitychange', saveHidden);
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
