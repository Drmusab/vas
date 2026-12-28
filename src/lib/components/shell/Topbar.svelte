<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { onMount, type Snippet } from 'svelte';
  import { Sun, Moon, Languages } from 'lucide-svelte';
  import { glass } from '$lib/shared/motion';
  import Icon from '$lib/components/Icon.svelte';
  import {
    breadcrumbsForLocation,
    findNavTrail,
    labelFor,
    locale,
    localizedCommandDestination,
    searchCommandDestinations,
    setLocale,
    tKey,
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
      return {
        href: portalHref(portalLocation.project),
        label: tKey('shell.backToProject', $locale),
      };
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
      return { href: portalHref(), label: tKey('shell.home', $locale) };
    }
    if (!isPortalRoute && scopedProject) {
      return { href: portalHref(scopedProject), label: tKey('shell.projectOverview', $locale) };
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
    const homeLabel = tKey('shell.home', $locale);
    if (portalLocation) {
      switch (portalLocation.kind) {
        case 'home':
          return [{ label: homeLabel, current: true }];
        case 'news':
          return [
            { label: homeLabel, href: portalHref(), current: false },
            { label: tKey('shell.news', $locale), current: true },
          ];
        case 'agenda':
          return [
            { label: homeLabel, href: portalHref(), current: false },
            { label: tKey('shell.calendar', $locale), current: true },
          ];
        case 'archive':
          return [
            { label: homeLabel, href: portalHref(), current: false },
            { label: tKey('shell.archive', $locale), current: true },
          ];
        case 'projects':
          return [
            { label: homeLabel, href: portalHref(), current: false },
            { label: tKey('shell.projects', $locale), current: true },
          ];
        case 'workspace':
          return [
            { label: homeLabel, href: portalHref(), current: false },
            { label: portalLocation.workspace.name, current: true },
          ];
        case 'workspace-projects':
          return [
            { label: homeLabel, href: portalHref(), current: false },
            {
              label: portalLocation.workspace.name,
              href: portalHref(portalLocation.workspace),
              current: false,
            },
            { label: tKey('shell.projects', $locale), current: true },
          ];
        case 'workspace-agenda':
          return [
            { label: homeLabel, href: portalHref(), current: false },
            {
              label: portalLocation.workspace.name,
              href: portalHref(portalLocation.workspace),
              current: false,
            },
            { label: tKey('shell.calendar', $locale), current: true },
          ];
        case 'project':
          return [
            { label: homeLabel, href: portalHref(), current: false },
            {
              label: portalLocation.workspace.name,
              href: portalHref(portalLocation.workspace),
              current: false,
            },
            { label: portalLocation.project.title, current: true },
          ];
        case 'script':
          return [
            { label: homeLabel, href: portalHref(), current: false },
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
            {
              label: portalLocation.readOnly
                ? tKey('shell.scriptReadOnly', $locale)
                : tKey('shell.script', $locale),
              current: true,
            },
          ];
        case 'invalid':
          return [
            { label: homeLabel, href: portalHref(), current: false },
            { label: tKey('shell.unavailable', $locale), current: true },
          ];
      }
    }

    if (scopedWorkspace) {
      const trail = findNavTrail(page.url.pathname, activeView);
      const leaf = trail.at(-1);
      const leafLabel = leaf ? labelFor(leaf, $locale) : tKey('shell.module', $locale);
      if (scopedProject) {
        return [
          { label: homeLabel, href: portalHref(), current: false },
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
          { label: homeLabel, href: portalHref(), current: false },
          {
            label: scopedWorkspace.name,
            href: portalHref(scopedWorkspace),
            current: false,
          },
          {
            label: tKey('shell.context.series', $locale),
            href: seriesWorkspaceHref(scopedWorkspace.workspaceId),
            current: false,
          },
          { label: leafLabel, current: true },
        ];
      }
      return [
        { label: homeLabel, href: portalHref(), current: false },
        {
          label: scopedWorkspace.name,
          href: portalHref(scopedWorkspace),
          current: false,
        },
        { label: leafLabel, current: true },
      ];
    }

    return breadcrumbsForLocation(page.url.pathname, activeView, urlSearch, $locale);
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

  let searchMatches = $derived(
    searchCommandDestinations(search, undefined, $locale).map((link) =>
      localizedCommandDestination(link, $locale),
    ),
  );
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
<header use:glass class="topbar glass-liquid">
  <div class="topbar-left">
    {#if portalLocation?.kind !== 'script'}
      <button
        type="button"
        class="icon-button mobile-menu"
        aria-label={tKey('shell.openNav', $locale)}
        onclick={onmenu}
      >
        <Icon name="menu" size={20} />
      </button>
    {/if}
    {#if backLink}
      <a class="topbar-back" href={backLink.href}>
        <Icon name="left" size={14} class="rtl-flip-icon" />
        <span dir="auto"><bdi>{backLink.label}</bdi></span>
      </a>
    {/if}
    <nav class="breadcrumbs" aria-label={tKey('shell.breadcrumb', $locale)}>
      {#each crumbs as crumb, index (`${crumb.label}-${index}`)}
        {#if index > 0}<Icon
            name="right"
            size={12}
            class={index === 2 ? 'area-chevron rtl-flip-icon' : 'rtl-flip-icon'}
          />{/if}{#if crumb.current}<strong class="crumb-view" dir="auto" aria-current="page"
            ><bdi>{crumb.label}</bdi></strong
          >{:else if crumb.href}<a
            class={index === 0
              ? 'crumb-workspace crumb-link'
              : index === 1
                ? 'crumb-area crumb-link'
                : 'crumb-link'}
            dir="auto"
            href={crumb.href}><bdi>{crumb.label}</bdi></a
          >{:else if index === 0}<span class="crumb-workspace" dir="auto"
            ><bdi>{crumb.label}</bdi></span
          >{:else if index === 1}<span class="crumb-area" dir="auto"><bdi>{crumb.label}</bdi></span
          >{:else}<span dir="auto"><bdi>{crumb.label}</bdi></span>{/if}
      {/each}
    </nav>
  </div>
  <div class="topbar-right">
    {#if scriptEpisodeHref}
      <a class="topbar-context-link" href={scriptEpisodeHref}>
        <Icon name="layers" size={14} />
        <span>{tKey('shell.openEpisode', $locale)}</span>
      </a>
    {/if}
    <div class="command-search">
      <Icon name="search" size={15} /><input
        bind:this={searchInput}
        aria-label={tKey('shell.searchPagesAria', $locale)}
        placeholder={tKey('shell.searchPlaceholder', $locale)}
        bind:value={search}
        onfocus={() => (showSearch = true)}
        oninput={() => (showSearch = true)}
        onblur={() =>
          setTimeout(() => {
            if (document.activeElement !== searchInput) showSearch = false;
          }, 150)}
      /><kbd dir="ltr">Ctrl K</kbd>
      {#if showSearch}<div
          class="command-results"
          role="region"
          aria-label={tKey('shell.jumpToRegion', $locale)}
        >
          <span class="eyebrow">{tKey('shell.jumpTo', $locale)}</span
          >{#each searchMatches as link (link.href)}<a
              href={link.href}
              onclick={() => {
                showSearch = false;
                search = '';
              }}
            >
              <Icon name="arrow" size={14} class="rtl-flip-icon" />
              <span class="command-item-text">
                <strong dir="auto"><bdi>{link.label}</bdi></strong>
                {#if link.group}<small dir="auto">{link.group}</small>{/if}
              </span>
            </a>{:else}<p>{tKey('shell.noMatchingPages', $locale)}</p>{/each}
        </div>{/if}
    </div>
    {#if isPortalRoute}
      <span class="topbar-session-pill" title={tKey('shell.catalogSavedTooltip', $locale)}>
        {tKey('shell.catalogSavedLocally', $locale)}
      </span>
    {:else if inScenes}<button
        type="button"
        class="button primary topbar-new-idea"
        onclick={() => document.getElementById('scene-search')?.focus()}
        ><Icon name="search" size={15} /><span>{tKey('shell.findScene', $locale)}</span></button
      >{:else if inTranscript}<button
        type="button"
        class="button primary topbar-new-idea"
        onclick={() => document.getElementById('transcript-search')?.focus()}
        ><Icon name="search" size={15} /><span>{tKey('shell.findInTranscript', $locale)}</span
        ></button
      >{:else}<a
        class="button primary topbar-new-idea"
        href={inSeriesStudio ? newEpisodeHref : newIdeaHref}
        aria-label={inSeriesStudio
          ? tKey('shell.createNewEpisode', $locale)
          : tKey('shell.createNewIdea', $locale)}
        ><Icon name="plus" size={15} /><span
          >{inSeriesStudio
            ? tKey('shell.newEpisode', $locale)
            : tKey('shell.newIdea', $locale)}</span
        ></a
      >{/if}
    <span class="topbar-divider"></span>
    <button
      type="button"
      class="theme-toggle locale-toggle"
      data-locale-toggle
      aria-label={$locale === 'ar'
        ? tKey('shell.switchToEnglish', 'ar')
        : tKey('shell.switchToArabic', 'en')}
      title={$locale === 'ar' ? 'English (EN)' : 'العربية (AR)'}
      onclick={() => setLocale($locale === 'ar' ? 'en' : 'ar')}
    >
      <Languages size={15} aria-hidden="true" />
      <span class="locale-tag" dir="ltr">{$locale === 'ar' ? 'EN' : 'AR'}</span>
    </button>
    <button
      type="button"
      class="theme-toggle"
      aria-label={tKey('shell.lightTheme', $locale)}
      aria-pressed={theme === 'light'}
      title={theme === 'dark'
        ? tKey('shell.switchToLight', $locale)
        : tKey('shell.switchToDark', $locale)}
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
        aria-label={tKey('shell.notifications', $locale)}
        aria-expanded={showNotifications}
        onclick={() => (showNotifications = !showNotifications)}
        ><Icon name="bell" size={18} /><span></span></button
      >{#if showNotifications}<div class="notification-popover">
          <strong>{tKey('shell.allCaughtUp', $locale)}</strong>
          <p>{tKey('shell.noNotifications', $locale)}</p>
          <small>{tKey('shell.localPreview', $locale)}</small>
        </div>{/if}
    </div>
    <span class="avatar avatar-user" title={tKey('shell.ownerTitle', $locale)}>MM</span>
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
  .locale-toggle {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    width: auto;
    padding-inline: 7px;
  }
  .locale-tag {
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.04em;
    line-height: 1;
  }
</style>
