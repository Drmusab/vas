<script lang="ts">
  import { getContext } from 'svelte';
  import { page } from '$app/state';
  import { RESEARCH_CONTEXT } from '$lib/research/research.state.svelte';
  import type { researchSpaces } from '$lib/integration/research-spaces.svelte';
  import { researchViews, viewForResearchPath } from '$lib/research/routes';
  import ResearchDiscovery from '$lib/components/pre-production/research/ResearchDiscovery.svelte';
  import ResearchEvidence from '$lib/components/pre-production/research/ResearchEvidence.svelte';
  import ResearchSkills from '$lib/components/pre-production/research/ResearchSkills.svelte';
  import ResearchRuns from '$lib/components/pre-production/research/ResearchRuns.svelte';
  import ResearchSynthesis from '$lib/components/pre-production/research/ResearchSynthesis.svelte';
  import ResearchVaults from '$lib/components/pre-production/research/ResearchVaults.svelte';
  const spaces = getContext<ReturnType<typeof researchSpaces>>(RESEARCH_CONTEXT);
  let store = $derived(spaces.current);
  let view = $derived(viewForResearchPath(page.url.pathname));
  let name = $derived(
    researchViews.find((item) => item.id === view)?.label ?? 'Research view unavailable',
  );
</script>

<svelte:head><title>{name} · VAS</title></svelte:head>
{#if view === 'discovery'}<ResearchDiscovery
    {store}
  />{:else if view === 'evidence'}<ResearchEvidence
    {store}
  />{:else if view === 'skills'}<ResearchSkills {store} />{:else if view === 'runs'}<ResearchRuns
    {store}
  />{:else if view === 'synthesis'}<ResearchSynthesis
    {store}
  />{:else if view === 'vaults'}<ResearchVaults {store} />{:else}<section
    class="panel research-section"
  >
    <h2>Research view unavailable</h2>
    <p>Choose an authoritative Research Lab destination from the Sidebar.</p>
  </section>{/if}
