<script lang="ts">
  import { getContext } from 'svelte';
  import { page } from '$app/state';
  import { SERIES_CONTEXT } from '$lib/series/series.state.svelte';
  import type { seriesSpaces } from '$lib/integration/series-spaces.svelte';
  import { seriesViews } from '$lib/series/routes';
  import SeriesBuilder from '$lib/components/pre-production/series/SeriesBuilder.svelte';
  import SeriesBible from '$lib/components/pre-production/series/SeriesBible.svelte';
  import EpisodePlanner from '$lib/components/pre-production/series/EpisodePlanner.svelte';
  import ArcTimeline from '$lib/components/pre-production/series/ArcTimeline.svelte';
  const spaces = getContext<ReturnType<typeof seriesSpaces>>(SERIES_CONTEXT);
  let store = $derived(spaces.current);
  let view = $derived(page.params.view);
  let label = $derived(seriesViews.find((v) => v.id === view)?.label ?? 'Series view unavailable');
</script>

<svelte:head><title>{label} · VAS</title></svelte:head>
{#if view === 'builder'}<SeriesBuilder {store} />{:else if view === 'bible'}<SeriesBible
    {store}
  />{:else if view === 'episodes'}<EpisodePlanner
    {store}
  />{:else if view === 'arc-timeline'}<ArcTimeline {store} />{:else}<section class="panel ss-panel">
    <h2>Series view unavailable</h2>
    <p>Choose a Series Studio destination from the Sidebar.</p>
  </section>{/if}
