<script lang="ts">
  import type { Snippet } from 'svelte';
  import { modal } from '$lib/components/shared/modal';
  import { X } from 'lucide-svelte';
  import type { Workspace } from '$lib/blueprint/workspace.svelte';
  let { w, children }: { w: Workspace; children: Snippet } = $props();
</script>

<dialog
  class="bp-dialog"
  class:drawer={w.dialog === 'Inspector'}
  use:modal
  aria-labelledby="bp-modal-heading"
  oncancel={(e) => {
    e.preventDefault();
    w.close();
  }}
>
  <header>
    <div>
      <small>Production Blueprint · revision {w.plan.number}</small>
      <h2 id="bp-modal-heading">{w.dialog}</h2>
    </div>
    <button aria-label="Close blueprint dialog" onclick={() => w.close()}><X /></button>
  </header>
  <div class="bp-form">
    {@render children()}{#if w.error}<p class="bp-error" role="alert">{w.error}</p>{/if}
  </div>
  <footer><button onclick={() => w.close()}>Close</button></footer>
</dialog>
