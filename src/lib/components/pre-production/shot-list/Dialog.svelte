<script lang="ts">
  import type { Snippet } from 'svelte';
  import { modal } from '$lib/components/shared/modal';
  import { X } from 'lucide-svelte';
  import type { Workspace } from '$lib/shot-list/workspace.svelte';
  let { w, children }: { w: Workspace; children: Snippet } = $props();
</script>

<dialog
  use:modal
  class="sl-dialog"
  class:drawer={w.dialog === 'Shot inspector'}
  aria-labelledby="sl-dialog-title"
  oncancel={(e) => {
    e.preventDefault();
    w.close();
  }}
>
  <header>
    <div>
      <small>Shot List · draft {w.plan.number}</small>
      <h2 id="sl-dialog-title">{w.dialog}</h2>
    </div>
    <button aria-label="Close shot dialog" onclick={() => w.close()}><X /></button>
  </header>
  <div class="sl-dialog-body">
    {@render children()}{#if w.error}<p role="alert" class="sl-error">{w.error}</p>{/if}
  </div>
  <footer><button onclick={() => w.close()}>Close</button></footer>
</dialog>
