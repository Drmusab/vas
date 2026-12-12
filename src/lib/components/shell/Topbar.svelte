<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { breadcrumbsForLocation, commandPaletteLinks } from '$lib/data/navigation';
  import { seriesPageForPath } from '$lib/data/series-navigation';
  import { storyPageForPath } from '$lib/data/story-navigation';
  let { onmenu }: { onmenu: () => void } = $props();
  let search = $state('');
  let searchInput: HTMLInputElement;
  let showSearch = $state(false);
  let showNotifications = $state(false);
  let hydrated = $state(false);
  onMount(() => {
    hydrated = true;
  });
  const ideaViews = new Set(['board', 'timeline', 'clusters', 'mutation', 'vault']);
  let inIdeasLab = $derived(page.url.pathname === '/pre-production/ideas');
  let inTranscript = $derived(page.url.pathname === '/pre-production/transcript');
  let storyPage = $derived(storyPageForPath(page.url.pathname));
  let inScenes = $derived(storyPage?.id === 'scenes-topics');
  let inSeriesStudio = $derived(Boolean(seriesPageForPath(page.url.pathname)));
  let activeView = $derived(
    browser && hydrated ? (page.url.searchParams.get('view') ?? 'board') : 'board',
  );
  let crumbs = $derived(breadcrumbsForLocation(page.url.pathname, activeView));
  let newIdeaHref = $derived(
    `/pre-production/ideas?view=${inIdeasLab && ideaViews.has(activeView) ? activeView : 'board'}&new=1`,
  );
  let searchMatches = $derived(
    commandPaletteLinks.filter((link) =>
      `${link.label} ${link.group ?? ''}`.toLowerCase().includes(search.toLowerCase()),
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
  }}
/>
<header class="topbar">
  <div class="flex min-w-0 items-center gap-3">
    <button class="icon-button mobile-menu" aria-label="Open navigation" onclick={onmenu}
      ><Icon name="menu" size={20} /></button
    >
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      {#each crumbs as crumb, index (`${crumb.label}-${index}`)}
        {#if index > 0}<Icon
            name="right"
            size={12}
            class={index === 2 ? 'area-chevron' : ''}
          />{/if}{#if crumb.current}<strong class="crumb-view" aria-current="page"
            >{crumb.label}</strong
          >{:else if index === 0}<span class="crumb-workspace">{crumb.label}</span
          >{:else if index === 1}<span class="crumb-area">{crumb.label}</span>{:else}<span
            >{crumb.label}</span
          >{/if}
      {/each}
    </nav>
  </div>
  <div class="flex items-center gap-3">
    <div class="command-search">
      <Icon name="search" size={15} /><input
        bind:this={searchInput}
        aria-label="Search workspace pages"
        placeholder="Search your workspace..."
        bind:value={search}
        onfocus={() => (showSearch = true)}
        oninput={() => (showSearch = true)}
        onblur={() =>
          setTimeout(() => {
            if (document.activeElement !== searchInput) showSearch = false;
          }, 150)}
      /><kbd>Ctrl K</kbd>
      {#if showSearch}<div class="command-results">
          <span class="eyebrow">JUMP TO</span>{#each searchMatches as link (link.href)}<a
              href={link.href}
              onclick={() => {
                showSearch = false;
                search = '';
              }}><Icon name="arrow" size={14} />{link.label}</a
            >{:else}<p>No matching pages</p>{/each}
        </div>{/if}
    </div>
    {#if inScenes}<button
        class="button primary topbar-new-idea"
        onclick={() => document.getElementById('scene-search')?.focus()}
        ><Icon name="search" size={15} /><span>Find a scene</span></button
      >{:else if inTranscript}<button
        class="button primary topbar-new-idea"
        onclick={() => document.getElementById('transcript-search')?.focus()}
        ><Icon name="search" size={15} /><span>Find in Transcript</span></button
      >{:else}<a
        class="button primary topbar-new-idea"
        href={inSeriesStudio ? '/series-studio/episodes?new=1' : newIdeaHref}
        aria-label={inSeriesStudio ? 'Create new episode' : 'Create new idea'}
        ><Icon name="plus" size={15} /><span>{inSeriesStudio ? 'New Episode' : 'New Idea'}</span></a
      >{/if}
    <span class="topbar-divider"></span>
    <div class="notification-wrap">
      <button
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
