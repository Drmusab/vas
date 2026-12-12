<script lang="ts">
  import { onMount } from 'svelte';
  import { X } from 'lucide-svelte';
  import type { StoryboardWorkspace } from '$lib/storyboard/workspace.svelte';
  import Inspector from './Inspector.svelte';
  import EditForm from './EditForm.svelte';
  import ReviewForm from './ReviewForm.svelte';
  import ProductionForm from './ProductionForm.svelte';
  import Sketch from './Sketch.svelte';
  let { w }: { w: StoryboardWorkspace } = $props();
  let el: HTMLDialogElement;
  onMount(() => {
    const prev = document.activeElement as HTMLElement;
    el.showModal();
    return () => prev?.focus({ preventScroll: true });
  });
</script>

<dialog
  bind:this={el}
  class="sb-dialog"
  class:drawer={w.dialog === 'Frame inspector'}
  aria-labelledby="sb-dialog-title"
  oncancel={(e) => {
    e.preventDefault();
    w.close();
  }}
>
  <header>
    <div>
      <small>{w.b.title} · draft {w.b.number}</small>
      <h2 id="sb-dialog-title">{w.dialog}</h2>
    </div>
    <button aria-label="Close storyboard dialog" onclick={() => w.close()}><X /></button>
  </header>
  <div class="sb-dialog-body">
    {#if w.dialog === 'Frame inspector'}<Inspector
        {w}
      />{:else if w.dialog === 'Composition sketch'}<Sketch
        {w}
      />{:else if ['Add sequence', 'Sequence settings', 'Remove sequence', 'Add frame', 'Edit frame', 'Frame actions', 'Remove frame', 'Visual references', 'Script anchors'].includes(w.dialog)}<EditForm
        {w}
      />{:else if ['Visual truth passport', 'Visual coverage', 'Continuity settings', 'Continuity review', 'Script ripple', 'Material ledger', 'Panel review'].includes(w.dialog)}<ReviewForm
        {w}
      />{:else}<ProductionForm {w} />{/if}{#if w.err}<p class="sb-error" role="alert">
        {w.err}
      </p>{/if}
  </div>
  <footer><button onclick={() => w.close()}>Close</button></footer>
</dialog>
