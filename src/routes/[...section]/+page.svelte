<script lang="ts">
  import { page } from '$app/state';
  import { legacySeriesPath } from '$lib/data/series-navigation';
  import { legacyStoryPath } from '$lib/data/story-navigation';
  import LegacySeriesRedirect from '$lib/components/shell/LegacySeriesRedirect.svelte';
  import LegacyStoryRedirect from '$lib/components/shell/LegacyStoryRedirect.svelte';
  import WorkspacePlaceholder from '$lib/components/shell/WorkspacePlaceholder.svelte';
  let storyDestination = $derived(legacyStoryPath(page.url.pathname));
  let seriesDestination = $derived(legacySeriesPath(page.url.pathname));
</script>

{#if storyDestination}<LegacyStoryRedirect
    destination={storyDestination}
  />{:else if seriesDestination}<LegacySeriesRedirect
    destination={seriesDestination}
  />{:else}<WorkspacePlaceholder />{/if}
