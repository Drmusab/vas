<script lang="ts">
  import { page } from '$app/state';
  import { legacyStoryPath } from '$lib/data/story-navigation';
  import LegacyStoryRedirect from '$lib/components/shell/LegacyStoryRedirect.svelte';
  let destination = $derived(legacyStoryPath(page.url.pathname)!);
</script>

<LegacyStoryRedirect {destination} />
