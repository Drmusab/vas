<script lang="ts">
  import { getContext } from 'svelte';
  import { RESEARCH_CONTEXT } from '$lib/research/research.state.svelte';
  import type { researchSpaces } from '$lib/integration/research-spaces.svelte';
  import ResearchOverview from '$lib/components/pre-production/research/ResearchOverview.svelte';
  const spaces = getContext<ReturnType<typeof researchSpaces>>(RESEARCH_CONTEXT);
  let store = $derived(spaces.current);
</script>

<svelte:head><title>Research Overview · VAS</title></svelte:head>
<ResearchOverview {store} />
