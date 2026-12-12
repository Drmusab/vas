<script lang="ts">
  import WorkspacePanel from '$lib/components/shared/WorkspacePanel.svelte';
  import type { Snippet } from 'svelte';
  let {
    title,
    icon = 'layers',
    detail = '',
    children,
    actions,
    collapsible = false,
    compact = false,
  }: {
    title: string;
    icon?: string;
    detail?: string;
    children: Snippet;
    actions?: Snippet;
    collapsible?: boolean;
    compact?: boolean;
  } = $props();
</script>

<WorkspacePanel prefix="tf" {title} {icon} {detail} {children} {actions} {collapsible} {compact} />
