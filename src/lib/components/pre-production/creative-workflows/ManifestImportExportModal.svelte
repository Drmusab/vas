<script lang="ts">
  import { modal } from '$lib/components/shared/modal';
  import type { CreativeWorkflowsStore } from '$lib/creative-workflows/workspace.svelte';

  let { store }: { store: CreativeWorkflowsStore } = $props();

  let importText = $state('');
  let importErrors = $state<readonly string[]>([]);
  let exportedJson = $derived(store.exportCurrentManifest());

  function handleImport() {
    const res = store.importWorkflowManifestJson(importText);
    importErrors = res.errors;
    if (res.ok) {
      importText = '';
      importErrors = [];
    }
  }
</script>

{#if store.importExportModalOpen}
  <dialog
    use:modal
    class="cw-dialog"
    aria-labelledby="cw-manifest-modal-title"
    onclose={() => (store.importExportModalOpen = false)}
  >
    <div class="space-y-3 text-xs">
      <div class="flex items-center justify-between">
        <h2 id="cw-manifest-modal-title" class="text-base font-semibold text-slate-100">
          Declarative Workflow Manifest JSON (Export &amp; Untrusted Import Validator)
        </h2>
        <button
          type="button"
          class="cw-btn"
          aria-label="Close manifest dialog"
          onclick={() => (store.importExportModalOpen = false)}
        >
          ✕
        </button>
      </div>

      <div class="space-y-1">
        <strong class="block text-[10.5px] text-slate-300">
          Current Control-Plane Manifest ({store.activeRevision.id})
        </strong>
        <textarea
          readonly
          rows="6"
          class="cw-textarea w-full font-mono text-[9.5px]"
          aria-label="Exported workflow manifest JSON"
          value={exportedJson}></textarea>
      </div>

      <div class="space-y-1.5 border-t border-slate-800 pt-2.5">
        <strong class="block text-[10.5px] text-slate-300">
          Import Declarative Manifest (Strict Schema, Scope, Size, Depth &amp; Payload Validator)
        </strong>
        <p class="text-[9.5px] text-slate-400">
          Rejects executable JS/shell expressions, embedded secrets, Base64 media blobs, path
          traversal, oversized graphs, and cross-workspace IDs.
        </p>
        <textarea
          rows="5"
          class="cw-textarea w-full font-mono text-[9.5px]"
          aria-label="Paste workflow manifest JSON to import"
          placeholder="Paste declarative cw-v12.1 JSON manifest..."
          bind:value={importText}></textarea>

        {#if importErrors.length > 0}
          <div class="rounded border border-red-500/50 bg-red-950/40 p-2 text-[10px] text-red-200">
            {#each importErrors as err (err)}
              <div>• {err}</div>
            {/each}
          </div>
        {/if}

        <div class="flex justify-end gap-2">
          <button type="button" class="cw-btn" onclick={() => (importText = exportedJson)}>
            Copy Current Export into Import Box
          </button>
          <button
            type="button"
            class="cw-btn primary"
            disabled={!importText.trim()}
            onclick={handleImport}
          >
            Validate &amp; Import Manifest
          </button>
        </div>
      </div>
    </div>
  </dialog>
{/if}
