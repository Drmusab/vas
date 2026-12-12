<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { resolveReference } from '$lib/scenes-topics/catalog';
  import type { ScenesStore } from '$lib/scenes-topics/scenes.state.svelte';
  let { store, ids }: { store: ScenesStore; ids: string[] } = $props();
</script>

<div class="st-references">
  {#each [...new Set(ids)] as id}{@const ref = store.data.references.find(
      (r) => r.id === id,
    )}{@const resolved = resolveReference(ref)}<button
      type="button"
      class="st-reference"
      class:unavailable={!resolved.available}
      onclick={() => store.openReference(id)}
      ><Icon name={resolved.available ? 'file' : 'warning'} size={14} /><span
        ><strong>{ref?.label ?? id}</strong><small
          >{ref?.owner ?? 'Unknown owner'} · {resolved.available
            ? 'Inspect source fixture'
            : 'Unavailable · review needed'}</small
        ></span
      ><Icon name="right" size={12} /></button
    >{:else}<p class="st-muted">No source references linked.</p>{/each}
</div>
