<script lang="ts">
  import AiSystemShell from '$lib/components/ai-system/AiSystemShell.svelte';
  import type { AiSystemViewId } from '$lib/ai-system/navigation';

  let {
    data,
  }: {
    data: {
      viewId: AiSystemViewId;
      viewLabel: string;
    };
  } = $props();
</script>

<svelte:head>
  <title>{data.viewLabel} · AI System · VAS</title>
</svelte:head>

<AiSystemShell activeView={data.viewId} />
