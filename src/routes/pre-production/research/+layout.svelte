<script lang="ts">
  import { onMount, setContext } from 'svelte';
  import { page } from '$app/state';
  import { browser } from '$app/environment';
  import '$lib/research/research.css';
  import { RESEARCH_CONTEXT } from '$lib/research/research.state.svelte';
  import { researchSpaces } from '$lib/integration/research-spaces.svelte';
  import ResearchShell from '$lib/components/pre-production/research/ResearchShell.svelte';
  import { productionSession } from '$lib/integration/session';

  let { children } = $props();
  const spaces = researchSpaces(productionSession());
  setContext(RESEARCH_CONTEXT, spaces);

  let hydrated = $state(false);
  let lastQueryKey = $state('');

  onMount(() => {
    hydrated = true;
  });

  $effect(() => {
    if (!hydrated || !browser) return;
    const params = page.url.searchParams;
    const workspaceId = params.get('workspace')?.trim() ?? '';
    const projectId = params.get('project')?.trim() ?? '';
    const queryKey = `${workspaceId}|${projectId}`;
    if (!workspaceId || queryKey === lastQueryKey) return;
    lastQueryKey = queryKey;
    try {
      spaces.open(workspaceId, projectId || undefined);
    } catch {
      /* Scope gate handles invalid workspace/project links cleanly. */
    }
  });
</script>

{#key spaces.current}<ResearchShell store={spaces.current} {spaces}
    >{@render children()}</ResearchShell
  >{/key}
