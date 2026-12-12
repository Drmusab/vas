<script lang="ts">
  import { page } from '$app/state';
  import { legacySeriesPath } from '$lib/data/series-navigation';
  import LegacySeriesRedirect from '$lib/components/shell/LegacySeriesRedirect.svelte';
  import WorkspacePlaceholder from '$lib/components/shell/WorkspacePlaceholder.svelte';
  let destination = $derived(legacySeriesPath(page.url.pathname));
</script>

{#if destination}<LegacySeriesRedirect {destination} />{:else}<WorkspacePlaceholder />{/if}
