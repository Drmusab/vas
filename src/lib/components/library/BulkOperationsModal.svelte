<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { BulkPreflightResult, LibraryStore } from '$lib/library/workspace.svelte';

  let { store }: { store: LibraryStore } = $props();

  let action = $state<BulkPreflightResult['action']>('add-tag');
  let tagValue = $state('Reviewed-Q4');
  let collectionId = $state('');
  let notesValue = $state('');

  let effectiveCollectionId = $derived(collectionId || store.workspaceCollections[0]?.id || '');

  let preflight = $derived(
    store.preflightBulkOperation({
      action,
      tagValue,
      collectionId: effectiveCollectionId,
      notesValue,
    }),
  );

  function commit() {
    if (
      store.commitBulkOperation({
        action,
        tagValue,
        collectionId: effectiveCollectionId,
        notesValue,
      })
    ) {
      store.bulkOpen = false;
    }
  }
</script>

{#if store.bulkOpen}
  <dialog
    class="lib-dialog"
    use:modal
    aria-labelledby="lib-bulk-title"
    onclose={() => (store.bulkOpen = false)}
  >
    <header class="lib-dialog-head">
      <div>
        <span class="eyebrow">BULK OPERATIONS PREFLIGHT · ATOMIC LOCAL BATCH</span>
        <h2 id="lib-bulk-title" class="text-sm font-semibold text-[#e6f3f6]">
          Bulk Operations ({store.selectedIds.length} Selected)
        </h2>
      </div>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Bulk Operations"
        onclick={() => (store.bulkOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="lib-dialog-body">
      <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span class="lib-pill info">Scope: {preflight.scopeLabel}</span>
        <div class="flex gap-2">
          <button type="button" class="button" onclick={() => store.selectVisible()}>
            Select Visible ({store.pagedAssets.length})
          </button>
          <button type="button" class="button" onclick={() => store.selectAllMatching()}>
            Select All Matching ({store.filteredAssets.length})
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label class="lib-field">
          Batch Operation
          <select aria-label="Bulk operation action" bind:value={action}>
            <option value="add-tag">Add Tag</option>
            <option value="remove-tag">Remove Tag</option>
            <option value="add-collection">Add to Collection</option>
            <option value="remove-collection">Remove from Collection</option>
            <option value="update-notes">Update Metadata Notes</option>
            <option value="archive">Archive Selected Assets</option>
            <option value="restore">Restore Archived Assets</option>
          </select>
        </label>

        {#if action === 'add-tag' || action === 'remove-tag'}
          <label class="lib-field">
            Tag Value
            <input aria-label="Bulk tag value" bind:value={tagValue} />
          </label>
        {:else if action === 'add-collection' || action === 'remove-collection'}
          <label class="lib-field">
            Target Collection
            <select aria-label="Bulk target collection" bind:value={collectionId}>
              {#each store.workspaceCollections as col (col.id)}
                <option value={col.id}>{col.name}</option>
              {/each}
            </select>
          </label>
        {:else if action === 'update-notes'}
          <label class="lib-field">
            Metadata Notes
            <input aria-label="Bulk notes value" bind:value={notesValue} />
          </label>
        {/if}
      </div>

      <div class="lib-subbox {preflight.canCommit ? 'teal' : 'warn'}">
        <strong class="text-[11px]">
          Preflight Summary: {preflight.eligibleIds.length} eligible · {preflight.ineligible.length}
          ineligible
        </strong>
        {#if preflight.ineligible.length > 0}
          <ul class="m-0 list-disc pl-4 text-[10px] text-[#f4d482]">
            {#each preflight.ineligible as item (item.assetId)}
              <li>{item.displayName}: {item.reason}</li>
            {/each}
          </ul>
        {/if}
        {#each preflight.warnings as warn (warn)}
          <p class="text-[10px] text-[#c7dfe8]">• {warn}</p>
        {/each}
      </div>

      <div
        class="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3"
      >
        <button type="button" class="button" onclick={() => (store.portabilityOpen = true)}>
          Build Portability Manifest Instead
        </button>
        <div class="flex gap-2">
          <button type="button" class="button" onclick={() => (store.bulkOpen = false)}>
            Cancel
          </button>
          <button
            type="button"
            class="button primary"
            disabled={!preflight.canCommit}
            onclick={commit}
          >
            Apply Atomic Batch ({preflight.eligibleIds.length})
          </button>
        </div>
      </div>
    </div>
  </dialog>
{/if}
