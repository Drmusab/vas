<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  let { index, label = 'Illustrative source still' }: { index: number; label?: string } = $props();
  const crops = [
    '230 269 70 45',
    '664 235 481 177',
    '230 397 70 48',
    '230 460 70 46',
    '230 524 70 46',
    '232 664 67 34',
    '232 768 67 34',
  ];
</script>

{#if crops[index]}<svg
    class="km-still"
    role="img"
    aria-label={label}
    viewBox={crops[index]}
    preserveAspectRatio="xMidYMid slice"
    ><image href="/images/moment-reference.png" width="1586" height="992" /></svg
  >
{:else}<div class="km-still km-fallback" role="img" aria-label="Transcript-only preview">
    <Icon name="transcript" size={28} />
  </div>{/if}
