<script lang="ts">
  import '../app.css';
  import { page } from '$app/state';
  import ReferenceTarget from '$lib/components/shared/ReferenceTarget.svelte';
  import { onMount, onDestroy } from 'svelte';
  import { provideSession } from '$lib/integration/session';
  const production = provideSession();
  onDestroy(() => production.dispose());
  const monitors = production.monitors;
  $effect(() => {
    for (const observe of $monitors) observe();
  });
  import Sidebar from '$lib/components/shell/Sidebar.svelte';
  import Topbar from '$lib/components/shell/Topbar.svelte';
  let { children } = $props();
  let collapsed = $state(false);
  let mobileOpen = $state(false);
  let hydrated = $state(false);
  let portalRoute = $derived(page.url.pathname === '/home' || page.url.pathname === '/calendar');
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

{#if portalRoute}
  <ReferenceTarget />{@render children()}
{:else}
  <div class="app-shell" class:sidebar-collapsed={collapsed}>
    <Sidebar bind:collapsed bind:mobileOpen />
    <div class="app-main">
      <Topbar
        onmenu={() => {
          if (!mobileOpen) collapsed = false;
          mobileOpen = !mobileOpen;
        }}
      />
      <main id="main-content"><ReferenceTarget />{@render children()}</main>
    </div>
  </div>
{/if}
