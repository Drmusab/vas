<script lang="ts">
  import StudioShell from '$lib/components/studio/StudioShell.svelte';

  let {
    data,
  }: {
    data: {
      viewId: 'execution-hub' | 'creative-applications' | 'review-compare' | 'operations';
      viewLabel: string;
    };
  } = $props();
</script>

<svelte:head>
  <title>{data.viewLabel} · Studio Hub · VAS</title>
</svelte:head>

<StudioShell activeView={data.viewId} />
