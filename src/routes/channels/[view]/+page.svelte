<script lang="ts">
  import ChannelsShell from '$lib/components/channels/ChannelsShell.svelte';
  import type { ChannelsViewId } from '$lib/channels/navigation';

  let {
    data,
  }: {
    data: {
      viewId: ChannelsViewId;
      viewLabel: string;
    };
  } = $props();
</script>

<svelte:head>
  <title>{data.viewLabel} · Channels · VAS</title>
</svelte:head>

<ChannelsShell activeView={data.viewId} />
