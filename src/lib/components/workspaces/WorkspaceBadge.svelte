<script lang="ts">
  import { BookOpen, Compass, FolderKanban, HeartPulse, Layers } from 'lucide-svelte';
  import type { WorkspaceTone } from '$lib/workspaces/catalog';

  let {
    tone = 'teal',
    large = false,
  }: {
    tone?: WorkspaceTone;
    large?: boolean;
  } = $props();
</script>

<span class="vp-space-badge" class:large data-tone={tone} aria-hidden="true">
  {#if tone === 'blue'}
    <BookOpen size={large ? 20 : 14} />
  {:else if tone === 'amber'}
    <Compass size={large ? 20 : 14} />
  {:else if tone === 'violet'}
    <Layers size={large ? 20 : 14} />
  {:else if tone === 'green'}
    <HeartPulse size={large ? 20 : 14} />
  {:else}
    <FolderKanban size={large ? 20 : 14} />
  {/if}
</span>

<style>
  .vp-space-badge {
    display: inline-grid;
    flex: none;
    place-items: center;
    border-radius: 7px;
    width: 26px;
    height: 26px;
    color: var(--ws-accent);
    background: color-mix(in srgb, var(--ws-accent) 12%, light-dark(var(--bg-elevated), #0e202b));
    border: 1px solid color-mix(in srgb, var(--ws-accent) 24%, transparent);
  }
  .vp-space-badge.large {
    width: 42px;
    height: 42px;
    border-radius: 12px;
  }
</style>
