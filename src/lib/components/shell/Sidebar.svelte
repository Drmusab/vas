<script lang="ts">
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import { onMount, tick } from 'svelte';
  import { productionSession } from '$lib/integration/session';
  import Icon from '$lib/components/Icon.svelte';
  import {
    navigation,
    defaultExpandedGroups,
    isNavItemActive,
    isNavBranchActive,
    type NavItem,
  } from '$lib/data/navigation';
  import { seriesPageForPath } from '$lib/data/series-navigation';
  import { storyPageForPath } from '$lib/data/story-navigation';
  const workspaceLabel = productionSession().workspaceLabel;
  let {
    collapsed = $bindable(false),
    mobileOpen = $bindable(false),
  }: { collapsed?: boolean; mobileOpen?: boolean } = $props();
  let expanded = $state<Record<string, boolean>>(defaultExpandedGroups());
  let hydrated = $state(false);
  let lastRoute = $state('');
  let activeView = $derived(
    browser && hydrated ? (page.url.searchParams.get('view') ?? 'board') : 'board',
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
  onMount(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem('vas-sidebar-branches-v1') ?? 'null');
      if (!saved && page.url.pathname.startsWith('/strategy/')) expanded = { strategy: true };
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
        expanded = Object.fromEntries(
          Object.entries(saved).filter(
            (entry): entry is [string, boolean] => typeof entry[1] === 'boolean',
          ),
        );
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
    return isNavItemActive(item, page.url.pathname, activeView);
  }
  function descendantActive(item: NavItem): boolean {
    return isNavBranchActive(item, page.url.pathname, activeView);
  }
  $effect(() => {
    const route = `${page.url.pathname}?${activeView}`;
    if (!hydrated || route === lastRoute) return;
    lastRoute = route;
    const openAncestors = (items: NavItem[]) => {
      for (const item of items) {
        if (item.id && item.children && descendantActive(item)) {
          expanded = { ...expanded, [item.id]: true };
          openAncestors(item.children);
        }
      }
    };
    openAncestors(navigation);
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
    if (event.key === 'Escape') mobileOpen = false;
  }}
/>
{#if mobileOpen}<button
    class="sidebar-backdrop"
    aria-label="Close navigation"
    onclick={() => (mobileOpen = false)}
  ></button>{/if}
<aside class:collapsed class:mobile-open={mobileOpen} class="sidebar">
  <a class="brand" href="/pre-production/ideas" aria-label="VAS Ideas home">
    <span class="brand-mark"><Icon name="bot" size={25} /></span>
    {#if !collapsed}<span
        ><strong>VAS<span class="brand-period">.</span></strong><small>VIDEO AGENT STUDIO</small
        ></span
      >{/if}
  </a>
  <div class="sidebar-workspace">
    {#if !collapsed}<span class="workspace-symbol"><Icon name="brain" size={19} /></span><span
        class="workspace-context-label"
        ><strong
          >{$workspaceLabel ||
            (researchContext || seriesContext || transcriptContext || storyContext
              ? 'VAS Creative Workspace'
              : 'Medical Media')}</strong
        ><small
          >{storyContext
            ? 'Story Intelligence'
            : transcriptContext
              ? 'Transcript context'
              : seriesContext
                ? 'Series Studio'
                : researchContext
                  ? 'Research context'
                  : libraryContext
                    ? 'Media · Library'
                    : mediaIntelligenceContext
                      ? 'Media Intelligence'
                      : creativeWorkflowsContext
                        ? 'Creative Workflows'
                        : studioContext
                          ? 'Studio · Execution Hub'
                          : analyzeContext
                            ? 'Analyze · Intelligence'
                            : aiSystemContext
                              ? 'AI System · Control Plane'
                              : channelsContext
                                ? 'Channels · Distribution OS'
                                : page.url.pathname.startsWith('/strategy/')
                                  ? 'Strategy · Decisions'
                                  : 'Personal workspace'}</small
        ></span
      ><Icon name="down" size={14} />{:else}<Icon name="brain" size={22} />{/if}
  </div>
  <div class="nav-section-label">{collapsed ? '•••' : 'WORKSPACE'}</div>
  <nav aria-label="Main navigation" class="nav-scroll">
    {#snippet branch(items: NavItem[], depth = 0)}
      {#each items as item (item.id ?? item.href ?? item.label)}
        {#if item.children && item.id}
          <button
            class="nav-item"
            class:parent-active={descendantActive(item)}
            class:root={depth === 0}
            class:branch-open={expanded[item.id]}
            title={collapsed ? item.label : undefined}
            aria-expanded={Boolean(expanded[item.id]) && !collapsed}
            aria-controls={`navigation-${item.id}`}
            onclick={() => toggle(item.id!)}
          >
            <Icon name={item.icon} size={depth === 0 ? 18 : 15} /><span>{item.label}</span><Icon
              name={expanded[item.id] ? 'down' : 'right'}
              size={13}
              class="nav-chevron"
            />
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
            <Icon name={item.icon} size={depth === 0 ? 18 : 14} /><span>{item.label}</span
            >{#if active(item)}<span class="active-dot"></span>{/if}
          </a>
        {/if}
      {/each}
    {/snippet}
    {@render branch(navigation)}
  </nav>
  <div class="sidebar-bottom">
    {#if !collapsed}<div class="workspace-status">
        <span class="status-dot"></span><span>Local workspace</span><span class="version">v0.4</span
        >
      </div>{/if}
    <button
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
  .workspace-context-label {
    min-width: 0;
  }
  .workspace-context-label strong {
    display: block;
    white-space: normal;
    line-height: 1.45;
  }
</style>
