<script lang="ts">
  import { Link2 } from 'lucide-svelte';
  import type { Kind, ProjectRef } from '$lib/types/production';
  import type { ScriptWorkspace } from '$lib/script/workspace.svelte';
  import type { StoryboardWorkspace } from '$lib/storyboard/workspace.svelte';
  import type { Workspace as ShotListWorkspace } from '$lib/shot-list/workspace.svelte';
  import type { Workspace as BlueprintWorkspace } from '$lib/blueprint/workspace.svelte';
  let {
    kind,
    scope,
    script,
    storyboard,
    shotList,
    blueprint,
  }: {
    kind: Kind;
    scope?: ProjectRef;
    script?: ScriptWorkspace;
    storyboard?: StoryboardWorkspace;
    shotList?: ShotListWorkspace;
    blueprint?: BlueprintWorkspace;
  } = $props();
  let open = $state(false);
</script>

<details class="pp-links" bind:open>
  <summary><Link2 size={15} />Production references and handoffs</summary>
  {#if open}{#await import('./ProductionReview.svelte')}<p>
        Opening the scoped references…
      </p>{:then view}<view.default
        {kind}
        {scope}
        {script}
        {storyboard}
        {shotList}
        {blueprint}
      />{:catch}<p role="alert">
        The reference inspector could not load. Close and reopen it to retry.
      </p>{/await}{/if}
</details>

<style>
  .pp-links {
    margin: 0.65rem 0;
    border: 1px solid var(--border, #344956);
    border-radius: 0.5rem;
    background: var(--panel, #101e28);
    padding: 0.6rem 0.85rem;
    min-width: 0;
    color: var(--text, #d7e4ea);
  }
  summary {
    cursor: pointer;
    font-size: 0.85rem;
    font-weight: 600;
  }
  summary :global(svg) {
    vertical-align: middle;
    margin-inline-end: 0.5rem;
  }
  summary:focus-visible {
    outline: 2px solid var(--accent, #39ddda);
    outline-offset: 3px;
  }
</style>
