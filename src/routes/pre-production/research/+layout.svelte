<script lang="ts">
  import { setContext } from 'svelte';
  import '$lib/research/research.css';
  import { RESEARCH_CONTEXT } from '$lib/research/research.state.svelte';
  import { researchSpaces } from '$lib/integration/research-spaces.svelte';
  import ResearchShell from '$lib/components/pre-production/research/ResearchShell.svelte';
  let { children } = $props();
  import { productionSession } from '$lib/integration/session';
  const spaces = researchSpaces(productionSession());
  setContext(RESEARCH_CONTEXT, spaces);
</script>

{#key spaces.current}<ResearchShell store={spaces.current} {spaces}
    >{@render children()}</ResearchShell
  >{/key}
