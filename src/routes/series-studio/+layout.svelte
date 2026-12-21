<script lang="ts">
  import { onDestroy, setContext } from 'svelte';
  import '$lib/series/series.css';
  import { SERIES_CONTEXT } from '$lib/series/series.state.svelte';
  import { seriesSpaces } from '$lib/integration/series-spaces.svelte';
  import { productionSession } from '$lib/integration/session';
  import SeriesShell from '$lib/components/pre-production/series/SeriesShell.svelte';
  let { children } = $props();
  const spaces = seriesSpaces(productionSession());
  setContext(SERIES_CONTEXT, spaces);
  onDestroy(() => {
    spaces.appliedQuery = '';
  });
</script>

{#key spaces.current}<SeriesShell store={spaces.current} {spaces}>{@render children()}</SeriesShell
  >{/key}
