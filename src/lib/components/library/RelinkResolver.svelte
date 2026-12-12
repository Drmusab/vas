<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import { formatBytes } from '$lib/library/storage';
  import type { LibraryStore } from '$lib/library/workspace.svelte';

  let { store }: { store: LibraryStore } = $props();

  function badgeTone(classification: string): string {
    if (classification === 'verified-content-match') return 'teal';
    if (classification === 'strong-candidate') return 'info';
    if (classification === 'ambiguous-candidate') return 'warn';
    return 'danger';
  }
</script>

{#if store.relinkOpen}
  <dialog
    class="lib-dialog"
    use:modal
    aria-labelledby="lib-relink-title"
    onclose={() => (store.relinkOpen = false)}
  >
    <header class="lib-dialog-head">
      <div>
        <span class="eyebrow">INTELLIGENT RELINK RESOLVER · EVIDENCE-BASED REVIEW</span>
        <h2 id="lib-relink-title" class="text-sm font-semibold text-[#e6f3f6]">
          Relink Candidates ({store.selectedAssetRelinkEvaluations.length})
        </h2>
      </div>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Relink Resolver"
        onclick={() => (store.relinkOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="lib-dialog-body">
      <div class="lib-subbox info text-[10.5px]">
        Relink classifies candidates strictly from deterministic evidence (checksum, size, format,
        duration, resolution, path history). Filename alone never authorizes relinking, and
        mismatched bytes cannot overwrite an immutable version.
      </div>

      {#if store.selectedAssetRelinkEvaluations.length === 0}
        <div class="lib-subbox teal">
          <strong class="text-xs">No pending relink candidates in {store.workspaceInfo.name}</strong
          >
          {#if store.dataset.relinkDecisions.length > 0}
            <p class="text-[10.5px]">Recent simulated relink decisions remain preserved below.</p>
          {/if}
        </div>
      {:else}
        {#each store.selectedAssetRelinkEvaluations as ev (ev.candidate.id)}
          {@const storage = store.workspaceStorage.find(
            (s) => s.id === ev.candidate.storageLocationId,
          )}
          <div
            class="lib-subbox {ev.canConfirmRelink
              ? 'teal'
              : ev.classification === 'rejected-candidate'
                ? 'danger'
                : 'warn'}"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong class="text-xs text-[#e6f3f6]">{ev.candidate.filename}</strong>
                <span class="ml-2 font-mono text-[10px] text-[#94b6c4]">
                  Asset {ev.candidate.assetId} · Expected {ev.candidate.expectedVersionId}
                </span>
              </div>
              <span class="lib-pill {badgeTone(ev.classification)}">
                {ev.classification}
              </span>
            </div>

            <div class="text-[10px] text-[#a9c8d6]">
              Storage: <strong>{storage?.displayName ?? ev.candidate.storageLocationId}</strong> ·
              Path: <code>{ev.candidate.relativePath}</code> · Size: {formatBytes(
                ev.candidate.sizeBytes,
              )}
            </div>

            {#if ev.evidence.length > 0}
              <div>
                <div class="text-[10px] font-semibold text-[#8be6d5]">Matching Evidence:</div>
                <ul class="m-0 list-disc pl-4 text-[10px] text-[#c7e2e8]">
                  {#each ev.evidence as item (item)}
                    <li>{item}</li>
                  {/each}
                </ul>
              </div>
            {/if}

            {#if ev.mismatches.length > 0}
              <div>
                <div class="text-[10px] font-semibold text-[#f4b0b8]">Mismatches / Blockers:</div>
                <ul class="m-0 list-disc pl-4 text-[10px] text-[#f5c4ca]">
                  {#each ev.mismatches as item (item)}
                    <li>{item}</li>
                  {/each}
                </ul>
              </div>
            {/if}

            <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span class="text-[10px] text-[#89a9b8]">
                Version Compatible: {ev.versionCompatible ? 'Yes' : 'No'}
                {#if ev.requiresNewVersionInstead}
                  · Changed bytes should be registered as a new proposed version instead.
                {/if}
              </span>
              <button
                type="button"
                class="button primary"
                disabled={!ev.canConfirmRelink}
                onclick={() => store.confirmSimulatedRelink(ev.candidate.id)}
              >
                Confirm Simulated Relink
              </button>
            </div>
          </div>
        {/each}
      {/if}

      {#if store.dataset.relinkDecisions.length > 0}
        <div class="lib-subbox">
          <strong class="text-[11px]"
            >Relink Decision Receipts ({store.dataset.relinkDecisions.length})</strong
          >
          {#each store.dataset.relinkDecisions as dec (dec.id)}
            <div class="border-t border-[#1c303b] pt-1 text-[10px]">
              <code>{dec.id}</code> · {dec.assetId} ({dec.classification}) ·
              <code>{dec.previousPath}</code> → <code>{dec.nextPath}</code>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  </dialog>
{/if}
