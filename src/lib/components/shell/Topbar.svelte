<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { onMount, type Snippet } from 'svelte';
  import { Sun, Moon } from 'lucide-svelte';
  import Icon from '$lib/components/Icon.svelte';
  import {
    breadcrumbsForLocation,
    findNavTrail,
    searchCommandDestinations,
    type BreadcrumbSegment,
  } from '$lib/data/navigation';
  import { seriesPageForPath } from '$lib/data/series-navigation';
  import { storyPageForPath } from '$lib/data/story-navigation';
  import { productionSession } from '$lib/integration/session';
  import { findProject, findWorkspace } from '$lib/workspaces/catalog';
  import {
    episodeHref,
    portalHref,
    resolvePortalLocation,
    seriesWorkspaceHref,
  } from '$lib/workspaces/navigation';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';

  let {
    onmenu,
    theme,
    ontoggletheme,
    paletteControl,
  }: {
    onmenu: () => void;
    theme: 'dark' | 'light';
    ontoggletheme: () => void;
    paletteControl?: Snippet;
  } = $props();

  const session = productionSession();
  const registry = workspaceRegistry(session);

  let search = $state('');
  let searchInput: HTMLInputElement;
  let showSearch = $state(false);
  let showNotifications = $state(false);
  let hydrated = $state(false);

  onMount(() => {
    hydrated = true;
  });

  const ideaViews = new Set(['board', 'timeline', 'clusters', 'mutation', 'vault']);

  let urlSearch = $derived(browser && hydrated ? page.url.search : '');
  let searchParams = $derived(new URLSearchParams(urlSearch));
  let isPortalRoute = $derived(page.url.pathname === '/home' || page.url.pathname === '/calendar');
  let inIdeasLab = $derived(page.url.pathname === '/pre-production/ideas');
  let inTranscript = $derived(page.url.pathname === '/pre-production/transcript');
  let storyPage = $derived(storyPageForPath(page.url.pathname));
  let inScenes = $derived(storyPage?.id === 'scenes-topics');
  let inSeriesStudio = $derived(Boolean(seriesPageForPath(page.url.pathname)));
  let activeView = $derived(browser && hydrated ? (searchParams.get('view') ?? 'board') : 'board');

  let portalLocation = $derived(
    isPortalRoute
      ? resolvePortalLocation(
          registry.data,
          urlSearch,
          page.url.pathname === '/calendar' ? 'agenda' : undefined,
        )
      : null,
  );

  let queryWorkspaceId = $derived(searchParams.get('workspace')?.trim() ?? '');
  let queryProjectId = $derived(searchParams.get('project')?.trim() ?? '');

  let scopedWorkspace = $derived.by(() => {
    if (!queryWorkspaceId) return undefined;
    const ws = findWorkspace(registry.data, queryWorkspaceId);
    return ws && !ws.archived ? ws : undefined;
  });

  let scopedProject = $derived.by(() => {
    if (!scopedWorkspace || !queryProjectId) return undefined;
    const proj = findProject(registry.data, {
      workspaceId: scopedWorkspace.workspaceId,
      projectId: queryProjectId,
    });
    return proj && !proj.archived ? proj : undefined;
  });

  let backLink = $derived.by<{ href: string; label: string } | null>(() => {
    if (portalLocation?.kind === 'script') {
      return { href: portalHref(portalLocation.project), label: 'Back to project' };
    }
    if (portalLocation?.kind === 'project') {
      return { href: portalHref(portalLocation.workspace), label: portalLocation.workspace.name };
    }
    if (
      portalLocation?.kind === 'workspace-agenda' ||
      portalLocation?.kind === 'workspace-projects'
    ) {
      return { href: portalHref(portalLocation.workspace), label: portalLocation.workspace.name };
    }
    if (portalLocation?.kind === 'workspace') {
      return { href: portalHref(), label: 'Home' };
    }
    if (!isPortalRoute && scopedProject) {
      return { href: portalHref(scopedProject), label: 'Project Overview' };
    }
    if (!isPortalRoute && scopedWorkspace) {
      return { href: portalHref(scopedWorkspace), label: scopedWorkspace.name };
    }
    return null;
  });

  let scriptEpisodeHref = $derived(
    portalLocation?.kind === 'script' && portalLocation.project.origin
      ? episodeHref(portalLocation.workspace.workspaceId, portalLocation.project.origin)
      : null,
  );

  let crumbs = $derived.by<BreadcrumbSegment[]>(() => {
    if (portalLocation) {
      switch (portalLocation.kind) {
        case 'home':
          return [{ label: 'Home', current: true }];
        case 'news':
          return [
            { label: 'Home', href: portalHref(), current: false },
            { label: 'News', current: true },
          ];
        case 'agenda':
          return [
            { label: 'Home', href: portalHref(), current: false },
            { label: 'Calendar', current: true },
          ];
        case 'archive':
          return [
            { label: 'Home', href: portalHref(), current: false },
            { label: 'Archive', current: true },
          ];
        case 'projects':
          return [
            { label: 'Home', href: portalHref(), current: false },
            { label: 'Projects', current: true },
          ];
        case 'workspace':
          return [
            { label: 'Home', href: portalHref(), current: false },
            { label: portalLocation.workspace.name, current: true },
          ];
        case 'workspace-projects':
          return [
            { label: 'Home', href: portalHref(), current: false },
            {
              label: portalLocation.workspace.name,
              href: portalHref(portalLocation.workspace),
              current: false,
            },
            { label: 'Projects', current: true },
          ];
        case 'workspace-agenda':
          return [
            { label: 'Home', href: portalHref(), current: false },
            {
              label: portalLocation.workspace.name,
              href: portalHref(portalLocation.workspace),
              current: false,
            },
            { label: 'Calendar', current: true },
          ];
        case 'project':
          return [
            { label: 'Home', href: portalHref(), current: false },
            {
              label: portalLocation.workspace.name,
              href: portalHref(portalLocation.workspace),
              current: false,
            },
            { label: portalLocation.project.title, current: true },
          ];
        case 'script':
          return [
            { label: 'Home', href: portalHref(), current: false },
            {
              label: portalLocation.workspace.name,
              href: portalHref(portalLocation.workspace),
              current: false,
            },
            {
              label: portalLocation.project.title,
              href: portalHref(portalLocation.project),
              current: false,
            },
            { label: portalLocation.readOnly ? 'Script (Read-only)' : 'Script', current: true },
          ];
        case 'invalid':
          return [
            { label: 'Home', href: portalHref(), current: false },
            { label: 'Unavailable', current: true },
          ];
      }
    }

    if (scopedWorkspace) {
      const trail = findNavTrail(page.url.pathname, activeView);
      const leafLabel = trail.at(-1)?.label ?? 'Module';
      if (scopedProject) {
        return [
          { label: 'Home', href: portalHref(), current: false },
          {
            label: scopedWorkspace.name,
            href: portalHref(scopedWorkspace),
            current: false,
          },
          {
            label: scopedProject.title,
            href: portalHref(scopedProject),
            current: false,
          },
          { label: leafLabel, current: true },
        ];
      }
      if (inSeriesStudio) {
        return [
          { label: 'Home', href: portalHref(), current: false },
          {
            label: scopedWorkspace.name,
            href: portalHref(scopedWorkspace),
            current: false,
          },
          {
            label: 'Series Studio',
            href: seriesWorkspaceHref(scopedWorkspace.workspaceId),
            current: false,
          },
          { label: leafLabel, current: true },
        ];
      }
      return [
        { label: 'Home', href: portalHref(), current: false },
        {
          label: scopedWorkspace.name,
          href: portalHref(scopedWorkspace),
          current: false,
        },
        { label: leafLabel, current: true },
      ];
    }

    return breadcrumbsForLocation(page.url.pathname, activeView, urlSearch);
  });

  let newEpisodeHref = $derived(
    scopedWorkspace
      ? `/series-studio/episodes?workspace=${encodeURIComponent(scopedWorkspace.workspaceId)}&new=1`
      : '/series-studio/episodes?new=1',
  );

  let newIdeaHref = $derived.by(() => {
    const params = new URLSearchParams();
    if (scopedWorkspace) {
      params.set('workspace', scopedWorkspace.workspaceId);
    }
    params.set('view', inIdeasLab && ideaViews.has(activeView) ? activeView : 'board');
    params.set('new', '1');
    return `/pre-production/ideas?${params.toString()}`;
  });

  let searchMatches = $derived(searchCommandDestinations(search));
</script>

<svelte:window
  onkeydown={(event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      showSearch = true;
      searchInput?.focus();
    }
    if (event.key === 'Escape') {
      if (showSearch) {
        showSearch = false;
        searchInput?.blur();
      }
      if (showNotifications) {
        showNotifications = false;
      }
    }
  }}
/>
<header class="topbar">
  <div class="topbar-left">
    {#if portalLocation?.kind !== 'script'}
      <button
        type="button"
        class="icon-button mobile-menu"
        aria-label="Open navigation"
        onclick={onmenu}
      >
        <Icon name="menu" size={20} />
      </button>
    {/if}
    {#if backLink}
      <a class="topbar-back" href={backLink.href}>
        <Icon name="left" size={14} />
        <span dir="auto">{backLink.label}</span>
      </a>
    {/if}
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      {#each crumbs as crumb, index (`${crumb.label}-${index}`)}
        {#if index > 0}<Icon
            name="right"
            size={12}
            class={index === 2 ? 'area-chevron' : ''}
          />{/if}{#if crumb.current}<strong class="crumb-view" dir="auto" aria-current="page"
            >{crumb.label}</strong
          >{:else if crumb.href}<a
            class={index === 0
              ? 'crumb-workspace crumb-link'
              : index === 1
                ? 'crumb-area crumb-link'
                : 'crumb-link'}
            dir="auto"
            href={crumb.href}>{crumb.label}</a
          >{:else if index === 0}<span class="crumb-workspace" dir="auto">{crumb.label}</span
          >{:else if index === 1}<span class="crumb-area" dir="auto">{crumb.label}</span
          >{:else}<span dir="auto">{crumb.label}</span>{/if}
      {/each}
    </nav>
  </div>
  <div class="topbar-right">
    {#if scriptEpisodeHref}
      <a class="topbar-context-link" href={scriptEpisodeHref}>
        <Icon name="layers" size={14} />
        <span>Open episode</span>
      </a>
    {/if}
    <div class="command-search">
      <Icon name="search" size={15} /><input
        bind:this={searchInput}
        aria-label="Search workspace pages"
        placeholder="Search pages, Studio, Analyze..."
        bind:value={search}
        onfocus={() => (showSearch = true)}
        oninput={() => (showSearch = true)}
        onblur={() =>
          setTimeout(() => {
            if (document.activeElement !== searchInput) showSearch = false;
          }, 150)}
      /><kbd>Ctrl K</kbd>
      {#if showSearch}<div class="command-results" role="region" aria-label="Jump to destination">
          <span class="eyebrow">JUMP TO</span>{#each searchMatches as link (link.href)}<a
              href={link.href}
              onclick={() => {
                showSearch = false;
                search = '';
              }}
            >
              <Icon name="arrow" size={14} />
              <span class="command-item-text">
                <strong>{link.label}</strong>
                {#if link.group}<small>{link.group}</small>{/if}
              </span>
            </a>{:else}<p>No matching pages</p>{/each}
        </div>{/if}
    </div>
    {#if isPortalRoute}
      <span
        class="topbar-session-pill"
        title="The workspace catalog is saved in this browser. Module drafts, calendar bookings, and other working data may stay in the current session."
      >
        Catalog saved locally
      </span>
    {:else if inScenes}<button
        type="button"
        class="button primary topbar-new-idea"
        onclick={() => document.getElementById('scene-search')?.focus()}
        ><Icon name="search" size={15} /><span>Find a scene</span></button
      >{:else if inTranscript}<button
        type="button"
        class="button primary topbar-new-idea"
        onclick={() => document.getElementById('transcript-search')?.focus()}
        ><Icon name="search" size={15} /><span>Find in Transcript</span></button
      >{:else}<a
        class="button primary topbar-new-idea"
        href={inSeriesStudio ? newEpisodeHref : newIdeaHref}
        aria-label={inSeriesStudio ? 'Create new episode' : 'Create new idea'}
        ><Icon name="plus" size={15} /><span>{inSeriesStudio ? 'New Episode' : 'New Idea'}</span></a
      >{/if}
    <span class="topbar-divider"></span>
    <button
      type="button"
      class="theme-toggle"
      aria-label="Light theme"
      aria-pressed={theme === 'light'}
      title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      onclick={ontoggletheme}
    >
      {#if theme === 'dark'}<Sun size={17} aria-hidden="true" />{:else}<Moon
          size={17}
          aria-hidden="true"
        />{/if}
    </button>
    {@render paletteControl?.()}
    <div class="notification-wrap">
      <button
        type="button"
        class="icon-button notification-button"
        aria-label="Notifications"
        aria-expanded={showNotifications}
        onclick={() => (showNotifications = !showNotifications)}
        ><Icon name="bell" size={18} /><span></span></button
      >{#if showNotifications}<div class="notification-popover">
          <strong>You’re all caught up</strong>
          <p>No new project notifications.</p>
          <small>Local preview workspace</small>
        </div>{/if}
    </div>
    <span class="avatar avatar-user" title="Dr. Musab — workspace owner">MM</span>
  </div>
</header>

<style>
  .topbar-left {
    display: flex;
    min-width: 0;
    align-items: center;
    gap: 10px;
  }
  .topbar-right {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }
  .topbar-back {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: light-dark(oklch(0.45 0.107 179.4), #6ad9c4);
    font-size: 11px;
    font-weight: 560;
    padding: 4px 8px;
    border-radius: 6px;
    white-space: nowrap;
    max-width: 180px;
  }
  .topbar-back span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .topbar-back:hover {
    background: light-dark(var(--bg-overlay), #143238);
    color: light-dark(oklch(0.45 0.091 179.5), #a4ffec);
  }
  .topbar-context-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 9px;
    border-radius: 6px;
    border: 1px solid light-dark(var(--border), #2b4553);
    background: light-dark(var(--bg-elevated), #12242e);
    color: var(--text-primary);
    font-size: 11px;
    font-weight: 550;
    white-space: nowrap;
  }
  .topbar-context-link:hover {
    background: light-dark(var(--bg-overlay), #183440);
    color: light-dark(oklch(0.45 0.096 178.9), #84e4d0);
    border-color: light-dark(oklch(0.62 0.051 186.8), #3d6b66);
  }
  .topbar-session-pill {
    display: inline-flex;
    align-items: center;
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid light-dark(var(--border), #27404c);
    background: light-dark(var(--bg-elevated), #10212b);
    color: var(--text-muted);
    font-size: 10px;
    white-space: nowrap;
  }
  .crumb-link:hover {
    color: light-dark(oklch(0.45 0.096 179.7), #82e2cf);
  }
  .command-results {
    max-height: 360px;
    overflow-y: auto;
  }
  .command-item-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.3;
  }
  .command-item-text strong {
    font-weight: 550;
    font-size: 11px;
    color: inherit;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .command-item-text small {
    font-size: 9px;
    color: var(--text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .topbar-new-idea {
    white-space: nowrap;
    min-height: 29px;
    padding: 5px 9px;
    font-size: 10px;
  }
  .crumb-view {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  @media (max-width: 1180px) {
    .topbar-session-pill {
      display: none;
    }
  }
  @media (max-width: 1100px) {
    .breadcrumbs .crumb-workspace,
    .breadcrumbs > :global(svg:first-of-type) {
      display: none;
    }
  }
  @media (max-width: 760px) {
    .breadcrumbs .crumb-area,
    .breadcrumbs > :global(.area-chevron) {
      display: none;
    }
    .topbar-new-idea {
      padding: 5px 7px;
    }
    .topbar-new-idea span {
      display: none;
    }
  }
</style>
