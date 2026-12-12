<script lang="ts">
  import { onMount } from 'svelte';
  import { X } from 'lucide-svelte';
  import type { ScriptWorkspace } from '$lib/script/workspace.svelte';
  import Inspector from './Inspector.svelte';
  import AuthoringForm from './AuthoringForm.svelte';
  import EditorialForm from './EditorialForm.svelte';
  import ProductionForm from './ProductionForm.svelte';
  let { w }: { w: ScriptWorkspace } = $props();
  let el: HTMLDialogElement;
  onMount(() => {
    const opener = document.activeElement as HTMLElement | null;
    el.showModal();
    return () => opener?.focus({ preventScroll: true });
  });
  const editorial = [
    'Rewrite proposal',
    'Evidence links',
    'Link evidence',
    'Source record',
    'Review anchor',
    'Editorial review',
    'Comments',
    'Review history',
    'Restore wording',
  ];
  const production = [
    'Production cues',
    'Add cue',
    'Edit cue',
    'Handoff preview',
    'Export script',
    'Script lexicon',
    'Edit term',
    'Skill descriptor',
    'Delivery settings',
  ];
</script>

<dialog
  class="sc-dialog"
  class:drawer={w.dialog === 'Context inspector'}
  aria-labelledby="sc-dialog-title"
  bind:this={el}
  oncancel={(e) => {
    e.preventDefault();
    w.close();
  }}
>
  <header>
    <div>
      <small>{w.d.label} · session workspace</small>
      <h2 id="sc-dialog-title">{w.dialog}</h2>
    </div>
    <button aria-label="Close script dialog" onclick={() => w.close()}><X /></button>
  </header>
  <div class="sc-dialog-body">
    {#if w.dialog === 'Context inspector'}<Inspector
        {w}
      />{:else if editorial.includes(w.dialog)}<EditorialForm
        {w}
      />{:else if production.includes(w.dialog)}<ProductionForm {w} />{:else}<AuthoringForm
        {w}
      />{/if}
    {#if w.error}<p class="sc-error" role="alert">{w.error}</p>{/if}
  </div>
  <footer><button onclick={() => w.close()}>Close</button></footer>
</dialog>
