<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { DuplicateDisposition } from '$lib/library/models';
  import type { LibraryStore } from '$lib/library/workspace.svelte';

  let { store }: { store: LibraryStore } = $props();

  const actions: { id: DuplicateDisposition; label: string }[] = [
    { id: 'keep-both', label: 'Keep Both' },
    { id: 'rejected', label: 'Reject Relationship' },
    { id: 'redundant-copy-proposed', label: 'Propose Copy Removal' },
    { id: 'deferred', label: 'Defer Review' },
  ];
</script>

{#if store.duplicatesOpen}
  <dialog
    class="lib-dialog"
    use:modal
    aria-labelledby="lib-dup-title"
    onclose={() => (store.duplicatesOpen = false)}
  >
    <header class="lib-dialog-head">
      <div>
        <span class="eyebrow">DUPLICATE RELATIONSHIP INSPECTOR · RIGHTS-SAFE REVIEW</span>
        <h2 id="lib-dup-title" class="text-sm font-semibold text-[#e6f3f6]">
          Duplicate Candidates ({store.workspaceDuplicates.length})
        </h2>
      </div>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Duplicate Inspector"
        onclick={() => (store.duplicatesOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="lib-dialog-body">
      <div class="lib-subbox warn text-[10.5px]">
        Content equality ≠ rights equality. Matching checksums never authorize automatic merging or
        automatic deletion of canonical Asset Records.
      </div>

      {#each store.workspaceDuplicates as item (item.relationship.id)}
        {@const rel = item.relationship}
        {@const cls = item.classification}
        <div
          class="lib-subbox {cls.rightsDiffer
            ? 'danger'
            : rel.disposition === 'pending'
              ? 'warn'
              : 'teal'}"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-xs text-[#e5f3f6]">
              {item.assetA?.displayName ?? rel.assetAId} ↔ {item.assetB?.displayName ??
                rel.assetBId}
            </strong>
            <div class="flex flex-wrap gap-1">
              <span class="lib-pill {cls.rightsDiffer ? 'danger' : 'info'}">{cls.kind}</span>
              <span class="lib-pill">{rel.disposition}</span>
            </div>
          </div>

          <div class="text-[10px] text-[#98b8c6]">
            IDs: <code>{rel.assetAId}</code> vs <code>{rel.assetBId}</code>
            {#if cls.rightsDiffer}
              · <strong class="text-[#f7a8b1]">Separate Legal Rights Preserved</strong>
            {/if}
          </div>

          <ul class="m-0 list-disc pl-4 text-[10px] text-[#c7dfe8]">
            {#each cls.evidence as ev (ev)}
              <li>{ev}</li>
            {/each}
          </ul>

          <p class="text-[10px] text-[#8db2c0]">{cls.guidance}</p>

          <div class="flex flex-wrap gap-1.5 pt-1">
            {#each actions as act (act.id)}
              <button
                type="button"
                class="button {rel.disposition === act.id ? 'primary' : ''}"
                disabled={act.id === 'redundant-copy-proposed' && cls.rightsDiffer}
                onclick={() => store.setDuplicateDisposition(rel.id, act.id)}
              >
                {act.label}
              </button>
            {/each}
          </div>
        </div>
      {:else}
        <p class="text-xs text-[#8ba8b6]">
          No duplicate relationships flagged in {store.workspaceInfo.name}.
        </p>
      {/each}
    </div>
  </dialog>
{/if}
