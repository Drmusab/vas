<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { legacySeriesDestination } from '$lib/data/series-navigation';
  let { destination }: { destination: string } = $props();
  let hydrated = $state(false);
  let failed = $state(false);
  onMount(() => {
    hydrated = true;
  });
  let target = $derived(
    hydrated ? (legacySeriesDestination(page.url) ?? destination) : destination,
  );
  $effect(() => {
    if (!hydrated) return;
    failed = false;
    let cancelled = false;
    void goto(target, { replaceState: true }).catch(() => {
      if (!cancelled) failed = true;
    });
    return () => {
      cancelled = true;
    };
  });
</script>

<svelte:head><title>Series Studio · VAS</title></svelte:head>
<section class="placeholder-page" aria-label="Series Studio route compatibility">
  <h1>Series Studio has moved</h1>
  <p role="status">
    {failed ? 'Use the link below to continue.' : 'Opening Workspace → Series Studio…'}
  </p>
  <a class="button primary" href={target}>Continue to the canonical page</a>
</section>
