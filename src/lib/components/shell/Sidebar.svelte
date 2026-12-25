<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { onMount, tick } from 'svelte';
  import { productionSession } from '$lib/integration/session';
  import Icon from '$lib/components/Icon.svelte';
  import {
    defaultExpandedGroups,
    detectRouteScope,
    isNavBranchActive,
    isNavItemActive,
    navigationForScope,
    navScopes,
    type NavItem,
    type NavScope,
  } from '$lib/data/navigation';
  import { seriesPageForPath } from '$lib/data/series-navigation';
  import { storyPageForPath } from '$lib/data/story-navigation';
  import { findProject, findWorkspace } from '$lib/workspaces/catalog';
  import { portalHref } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { getVisualMemory, resumeHref } from '$lib/workspaces/visual-memory';

  const session = productionSession();
  const workspaceLabel = session.workspaceLabel;
  const registry = workspaceRegistry(session);
  const visualMemory = getVisualMemory();

  let {
    collapsed = $bindable(false),
    mobileOpen = $bindable(false),
  }: { collapsed?: boolean; mobileOpen?: boolean } = $props();

  let expanded = $state<Record<string, boolean>>({
    ...defaultExpandedGroups(),
    workspaces: true,
  });
  let hydrated = $state(false);
  let lastRoute = $state('');
  let switcherOpen = $state(false);

  let search = $derived(browser && hydrated ? page.url.search : '');
  let searchParams = $derived(new URLSearchParams(search));
  let activeView = $derived(browser && hydrated ? (searchParams.get('view') ?? 'board') : 'board');
  let queryWorkspaceId = $derived(searchParams.get('workspace')?.trim() ?? '');
  let queryProjectId = $derived(searchParams.get('project')?.trim() ?? '');

  let routeScope = $derived<NavScope>(detectRouteScope(page.url.pathname, search));
  let scopeOverride = $state<NavScope | null>(null);
  let activeScope = $derived<NavScope>(scopeOverride ?? routeScope);

  let activeWorkspaces = $derived(registry.data.workspaces.filter((ws) => !ws.archived));
  let archivedCount = $derived(
    registry.data.workspaces.filter((ws) => ws.archived).length +
      registry.data.projects.filter((proj) => {
        if (!proj.archived) return false;
        const ws = findWorkspace(registry.data, proj.workspaceId);
        return Boolean(ws && !ws.archived);
      }).length,
  );

  let resolvedWorkspace = $derived.by(() => {
    if (!queryWorkspaceId) return undefined;
    const ws = findWorkspace(registry.data, queryWorkspaceId);
    return ws && !ws.archived ? ws : undefined;
  });

  let resolvedProject = $derived.by(() => {
    if (!resolvedWorkspace || !queryProjectId) return undefined;
    const proj = findProject(registry.data, {
      workspaceId: resolvedWorkspace.workspaceId,
      projectId: queryProjectId,
    });
    return proj && !proj.archived ? proj : undefined;
  });

  let scopedItems = $derived(
    navigationForScope(activeScope, {
      workspaces: activeWorkspaces,
      archivedCount,
      activeWorkspaceId: resolvedWorkspace?.workspaceId,
      activeProjectId: resolvedProject?.projectId,
      activeProjectRevision: resolvedProject?.revision,
      currentPathname: page.url.pathname,
      workspaceHref: (workspaceId) => resumeHref($visualMemory, registry.data, workspaceId),
    }),
  );

  let researchContext = $derived(
    page.url.pathname === '/pre-production/research' ||
      page.url.pathname.startsWith('/pre-production/research/'),
  );
  let seriesContext = $derived(Boolean(seriesPageForPath(page.url.pathname)));
  let transcriptContext = $derived(page.url.pathname === '/pre-production/transcript');
  let storyContext = $derived(Boolean(storyPageForPath(page.url.pathname)));
  let libraryContext = $derived(page.url.pathname === '/library');
  let mediaIntelligenceContext = $derived(page.url.pathname.startsWith('/media-intelligence/'));
  let creativeWorkflowsContext = $derived(
    page.url.pathname.startsWith('/pre-production/creative-workflows'),
  );
  let studioContext = $derived(
    page.url.pathname === '/studio' || page.url.pathname.startsWith('/studio/'),
  );
  let analyzeContext = $derived(
    page.url.pathname === '/analyze' || page.url.pathname.startsWith('/analyze/'),
  );
  let aiSystemContext = $derived(
    page.url.pathname === '/ai-system' || page.url.pathname.startsWith('/ai-system/'),
  );
  let channelsContext = $derived(
    page.url.pathname === '/channels' || page.url.pathname.startsWith('/channels/'),
  );

  let contextHeading = $derived.by(() => {
    if (resolvedProject) return resolvedProject.title;
    if (resolvedWorkspace) return resolvedWorkspace.name;
    if (page.url.pathname === '/home' || page.url.pathname === '/calendar') {
      return 'All Workspaces';
    }
    return (
      $workspaceLabel ||
      (researchContext || seriesContext || transcriptContext || storyContext
        ? 'VAS Creative Workspace'
        : 'Medical Media')
    );
  });

  let contextSubheading = $derived.by(() => {
    if (resolvedProject && resolvedWorkspace) {
      return `${resolvedWorkspace.name} · ${resolvedProject.status}`;
    }
    if (resolvedWorkspace) {
      return resolvedWorkspace.niche;
    }
    if (page.url.pathname === '/home' || page.url.pathname === '/calendar') {
      return `${activeWorkspaces.length} active · local catalog`;
    }
    if (storyContext) return 'Story Intelligence';
    if (transcriptContext) return 'Transcript context';
    if (seriesContext) return 'Series Studio';
    if (researchContext) return 'Research context';
    if (libraryContext) return 'Media · Library';
    if (mediaIntelligenceContext) return 'Media Intelligence';
    if (creativeWorkflowsContext) return 'Creative Workflows';
    if (studioContext) return 'Studio Hub · Execution';
    if (analyzeContext) return 'Analytics · Intelligence';
    if (aiSystemContext) return 'AI System · Control Plane';
    if (channelsContext) return 'Channels · Distribution OS';
    if (page.url.pathname.startsWith('/strategy/')) return 'Strategy · Decisions';
    return 'Personal workspace';
  });

  const scopeLabels: Record<NavScope, string> = {
    global: 'Global',
    workspace: 'Workspace',
    project: 'Project',
  };

  const scopeSectionLabels: Record<NavScope, string> = {
    global: 'GLOBAL',
    workspace: 'WORKSPACE',
    project: 'PROJECT',
  };

  onMount(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem('vas-sidebar-branches-v1') ?? 'null');
      if (!saved && page.url.pathname.startsWith('/strategy/')) {
        expanded = { ...expanded, strategy: true };
      }
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
        expanded = {
          workspaces: true,
          ...Object.fromEntries(
            Object.entries(saved).filter(
              (entry): entry is [string, boolean] => typeof entry[1] === 'boolean',
            ),
          ),
        };
      }
    } catch {
      /* Navigation remains usable when local storage is unavailable. */
    }
    hydrated = true;
  });

  const toggle = (id: string) => {
    if (collapsed) {
      collapsed = false;
      expanded = { ...expanded, [id]: true };
    } else expanded = { ...expanded, [id]: !expanded[id] };
  };

  function active(item: NavItem): boolean {
    return isNavItemActive(item, page.url.pathname, activeView, search);
  }

  function descendantActive(item: NavItem): boolean {
    return isNavBranchActive(item, page.url.pathname, activeView, search);
  }

  $effect(() => {
    const route = `${page.url.pathname}?${search}`;
    if (!hydrated || route === lastRoute) return;
    lastRoute = route;
    scopeOverride = null;
    switcherOpen = false;
    const openAncestors = (items: NavItem[]) => {
      for (const item of items) {
        if (item.id && item.children && descendantActive(item)) {
          expanded = { ...expanded, [item.id]: true };
          openAncestors(item.children);
        }
      }
    };
    openAncestors(scopedItems);
    if (page.url.pathname.startsWith('/strategy/')) {
      void tick().then(() => {
        document
          .querySelector('#navigation-strategy [aria-current="page"]')
          ?.scrollIntoView({ block: 'nearest' });
      });
    }
  });

  $effect(() => {
    if (hydrated) {
      try {
        localStorage.setItem('vas-sidebar-branches-v1', JSON.stringify(expanded));
      } catch {
        /* Optional preference. */
      }
    }
  });
</script>

<svelte:window
  onkeydown={(event) => {
    if (event.key === 'Escape') {
      mobileOpen = false;
      switcherOpen = false;
    }
  }}
/>
{#if mobileOpen}<button
    class="sidebar-backdrop"
    aria-label="Close navigation"
    onclick={() => (mobileOpen = false)}
  ></button>{/if}
<aside class:collapsed class:mobile-open={mobileOpen} class="sidebar" data-nav-scope={activeScope}>
  <a class="brand" href="/home" aria-label="VAS Home">
    <span class="brand-mark"><Icon name="bot" size={25} /></span>
    {#if !collapsed}<span
        ><strong>VAS<span class="brand-period">.</span></strong><small>VIDEO AGENT STUDIO</small
        ></span
      >{/if}
  </a>

  <div class="sidebar-context-wrap">
    <button
      type="button"
      class="sidebar-workspace sidebar-switcher-trigger"
      aria-expanded={switcherOpen}
      aria-label="Switch workspace or context"
      onclick={() => {
        if (collapsed) collapsed = false;
        switcherOpen = !switcherOpen;
      }}
    >
      {#if !collapsed}
        <span class="workspace-symbol"><Icon name="brain" size={19} /></span>
        <span class="workspace-context-label">
          <strong dir="auto">{contextHeading}</strong>
          <small dir="auto">{contextSubheading}</small>
        </span>
        <Icon name={switcherOpen ? 'down' : 'right'} size={14} />
      {:else}
        <Icon name="brain" size={22} />
      {/if}
    </button>

    {#if switcherOpen && !collapsed}
      <div class="sidebar-switcher-menu" role="region" aria-label="Workspace switcher">
        <a
          class="switcher-row"
          href={portalHref()}
          onclick={() => {
            switcherOpen = false;
            mobileOpen = false;
          }}
        >
          <Icon name="home" size={14} />
          <span>All Workspaces (Home)</span>
        </a>
        {#if resolvedWorkspace && resolvedProject}
          <a
            class="switcher-row"
            href={portalHref(resolvedWorkspace)}
            onclick={() => {
              switcherOpen = false;
              mobileOpen = false;
            }}
          >
            <Icon name="left" size={14} />
            <span dir="auto">Back to {resolvedWorkspace.name}</span>
          </a>
        {/if}
        <div class="switcher-divider"></div>
        {#each activeWorkspaces as ws (ws.workspaceId)}
          <a
            class="switcher-row"
            class:current={resolvedWorkspace?.workspaceId === ws.workspaceId}
            href={resumeHref($visualMemory, registry.data, ws.workspaceId)}
            onclick={() => {
              switcherOpen = false;
              mobileOpen = false;
            }}
          >
            <Icon name="folder" size={14} />
            <span dir="auto">{ws.name}</span>
          </a>
        {/each}
        <div class="switcher-divider"></div>
        <a
          class="switcher-row"
          href="/home?new=workspace"
          onclick={() => {
            switcherOpen = false;
            mobileOpen = false;
          }}
        >
          <Icon name="plus" size={14} />
          <span>New workspace</span>
        </a>
        <a
          class="switcher-row"
          href={portalHref(undefined, 'archive')}
          onclick={() => {
            switcherOpen = false;
            mobileOpen = false;
          }}
        >
          <Icon name="bookmark" size={14} />
          <span>Archive{archivedCount > 0 ? ` (${archivedCount})` : ''}</span>
        </a>
      </div>
    {/if}
  </div>

  {#if !collapsed}
    <div class="scope-switcher" role="group" aria-label="Navigation scope">
      {#each navScopes as scope (scope)}
        <button
          type="button"
          class="scope-pill-btn"
          class:active={activeScope === scope}
          aria-pressed={activeScope === scope}
          onclick={() => {
            scopeOverride = scope === routeScope ? null : scope;
          }}
        >
          {scopeLabels[scope]}
        </button>
      {/each}
    </div>
  {/if}

  <div class="nav-section-label">{collapsed ? '•••' : scopeSectionLabels[activeScope]}</div>
  <nav aria-label="Main navigation" class="nav-scroll">
    {#snippet branch(items: NavItem[], depth = 0)}
      {#each items as item (item.id ?? item.href ?? item.label)}
        {#if item.children && item.id}
          <button
            type="button"
            class="nav-item"
            class:parent-active={descendantActive(item)}
            class:root={depth === 0}
            class:branch-open={expanded[item.id]}
            title={collapsed ? item.label : undefined}
            aria-expanded={Boolean(expanded[item.id]) && !collapsed}
            aria-controls={`navigation-${item.id}`}
            onclick={() => toggle(item.id!)}
          >
            <Icon name={item.icon} size={depth === 0 ? 18 : 15} /><span dir="auto"
              >{item.label}</span
            ><Icon name={expanded[item.id] ? 'down' : 'right'} size={13} class="nav-chevron" />
          </button>
          {#if expanded[item.id] && !collapsed}<div class="nav-branch" id={`navigation-${item.id}`}>
              {@render branch(item.children, depth + 1)}
            </div>{/if}
        {:else}
          <a
            class="nav-item"
            class:active={active(item)}
            class:root={depth === 0}
            href={item.href}
            aria-current={active(item) ? 'page' : undefined}
            title={collapsed ? item.label : undefined}
            onclick={() => (mobileOpen = false)}
          >
            <Icon name={item.icon} size={depth === 0 ? 18 : 14} /><span dir="auto"
              >{item.label}</span
            >{#if active(item)}<span class="active-dot"></span>{/if}
          </a>
        {/if}
      {/each}
    {/snippet}
    {@render branch(scopedItems)}
  </nav>
  <div class="sidebar-bottom">
    {#if !collapsed}<div class="workspace-status">
        <span class="status-dot"></span><span>Local workspace</span><span class="version">v0.4</span
        >
      </div>{/if}
    <button
      type="button"
      class="collapse-button"
      onclick={() => (collapsed = !collapsed)}
      aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      ><Icon name={collapsed ? 'expand' : 'collapse'} size={17} />{#if !collapsed}<span
          >Collapse sidebar</span
        >{/if}</button
    >
  </div>
</aside>

<style>
  .sidebar-context-wrap {
    position: relative;
  }
  .sidebar-switcher-trigger {
    width: calc(100% - 26px);
    text-align: left;
    margin-bottom: 12px;
  }
  .sidebar-switcher-trigger:hover {
    border-color: light-dark(var(--border), #3a5c6c);
    background: light-dark(var(--bg-overlay), #162c38);
  }
  .collapsed .sidebar-switcher-trigger {
    width: calc(100% - 24px);
    margin-bottom: 18px;
  }
  .sidebar-switcher-menu {
    position: absolute;
    left: 13px;
    right: 13px;
    top: calc(100% - 6px);
    z-index: 60;
    background: light-dark(var(--bg-elevated), #12242e);
    border: 1px solid light-dark(var(--border), #32505e);
    border-radius: 10px;
    padding: 6px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    box-shadow: 0 16px 36px #0008;
  }
  .switcher-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 8px;
    border-radius: 6px;
    font-size: 11px;
    color: var(--text-primary);
    min-width: 0;
  }
  .switcher-row span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .switcher-row:hover {
    background: light-dark(var(--bg-overlay), #1b3642);
    color: var(--text-primary);
  }
  .switcher-row.current {
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }
  .switcher-divider {
    height: 1px;
    background: light-dark(var(--bg-overlay), #243b47);
    margin: 4px 2px;
  }
  .scope-switcher {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 3px;
    margin: 0 13px 14px;
    padding: 3px;
    border-radius: 8px;
    border: 1px solid light-dark(var(--border), #223844);
    background: light-dark(var(--bg-elevated), #0d1d26);
  }
  .scope-pill-btn {
    padding: 5px 4px;
    border-radius: 6px;
    font-size: 10px;
    font-weight: 560;
    color: var(--text-muted);
    background: transparent;
    text-align: center;
    white-space: nowrap;
  }
  .scope-pill-btn:hover {
    color: var(--text-primary);
    background: light-dark(var(--bg-overlay), #142a36);
  }
  .scope-pill-btn.active {
    background: var(--accent-soft);
    color: var(--accent);
  }
  .workspace-context-label {
    min-width: 0;
  }
  .workspace-context-label strong {
    display: block;
    white-space: normal;
    line-height: 1.4;
  }
  @media (max-width: 980px) {
    .sidebar-switcher-trigger {
      width: calc(100% - 20px);
    }
    .scope-switcher {
      margin: 0 10px 12px;
    }
    .scope-pill-btn {
      font-size: 9px;
      padding: 4px 2px;
    }
  }
</style>
