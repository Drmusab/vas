<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { Snippet } from 'svelte';
  let {
    title,
    icon = 'layers',
    detail = '',
    children,
    actions,
    collapsible = false,
    compact = false,
    prefix = 'sd',
  }: {
    title: string;
    icon?: string;
    detail?: string;
    children: Snippet;
    actions?: Snippet;
    collapsible?: boolean;
    compact?: boolean;
    prefix?: string;
  } = $props();
</script>

{#snippet heading()}<span class={prefix + '-panel-title'}><Icon name={icon} />{title}</span
  >{#if detail}<small>{detail}</small>{/if}{/snippet}
{#if collapsible}<details class={prefix + '-panel'} open={!compact}>
    <summary>{@render heading()}</summary>
    <div class={prefix + '-panel-body'}>{@render children()}</div>
  </details>
{:else}<section class={prefix + '-panel'}>
    <header>
      {@render heading()}{#if actions}<div class={prefix + '-panel-actions'}>
          {@render actions()}
        </div>{/if}
    </header>
    <div class={prefix + '-panel-body'}>{@render children()}</div>
  </section>{/if}
