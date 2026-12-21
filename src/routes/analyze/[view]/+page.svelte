<script lang="ts">
  import AnalyzeShell from '$lib/components/analyze/AnalyzeShell.svelte';
  import type { AnalyzeViewId } from '$lib/analyze/navigation';

  let {
    data,
  }: {
    data: {
      viewId: AnalyzeViewId;
      viewLabel: string;
    };
  } = $props();
</script>

<svelte:head>
  <title>{data.viewLabel} · Analytics · VAS</title>
</svelte:head>

<AnalyzeShell activeView={data.viewId} />
