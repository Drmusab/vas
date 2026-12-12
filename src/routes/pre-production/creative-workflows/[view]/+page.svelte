<script lang="ts">
  import CreativeWorkflowsShell from '$lib/components/pre-production/creative-workflows/CreativeWorkflowsShell.svelte';

  let {
    data,
  }: {
    data: { viewId: 'library' | 'editor' | 'history'; viewLabel: string };
  } = $props();
</script>

<svelte:head>
  <title>{data.viewLabel} · Creative Workflows · VAS</title>
</svelte:head>

<CreativeWorkflowsShell activeView={data.viewId} />
