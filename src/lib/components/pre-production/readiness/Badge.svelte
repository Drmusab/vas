<script lang="ts">
  import { Check, AlertTriangle, Minus, CircleX } from 'lucide-svelte';
  import { tone } from '$lib/readiness/workspace.svelte';
  let { value }: { value: string } = $props();
  let color = $derived(tone(value));
</script>

<span class={'rd-badge ' + color}
  >{#if color === 'positive'}<Check />{:else if color === 'amber'}<AlertTriangle
    />{:else if color === 'danger'}<CircleX />{:else}<Minus />{/if}{value}</span
>
