<script lang="ts">
  import { CheckCircle2, FileJson2, Upload, X } from 'lucide-svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { StudioWorkspaceStore } from '$lib/studio/workspace.svelte';

  let { store }: { store: StudioWorkspaceStore } = $props();

  let exportedJson = $derived(store.manifestModalOpen ? store.exportCurrentHandoffJson() : '');
  let importBuffer = $state('');
  let validationErrors = $state<readonly string[]>([]);

  function loadCurrentExportIntoImport() {
    importBuffer = exportedJson;
    validationErrors = [];
  }

  function handleValidateImport() {
    const res = store.importDeclarativeHandoffJson(importBuffer);
    validationErrors = res.errors;
  }
</script>

{#if store.manifestModalOpen}
  <dialog
    class="st-dialog"
    use:modal
    aria-labelledby="st-manifest-modal-title"
    onclose={() => {
      store.manifestModalOpen = false;
      validationErrors = [];
    }}
  >
    <div class="flex items-start justify-between gap-2 border-b border-slate-700/70 pb-3">
      <div>
        <div class="flex items-center gap-2">
          <FileJson2 size={16} class="text-teal-400" />
          <h2 id="st-manifest-modal-title" class="text-sm font-bold text-slate-100">
            Declarative CreativeHandoffManifest JSON
          </h2>
        </div>
        <p class="mt-1 text-[11px] text-slate-400">
          Exports pinned revision references (`WP-007`, `REQ-002`, Script, Scene, Shots, Assets,
          Capabilities) and strictly rejects executable payloads or cross-workspace leakage.
        </p>
      </div>
      <button
        type="button"
        class="st-btn"
        aria-label="Close handoff JSON dialog"
        onclick={() => (store.manifestModalOpen = false)}
      >
        <X size={14} />
      </button>
    </div>

    <div class="mt-3 space-y-3 text-xs">
      <div>
        <div class="mb-1 flex items-center justify-between">
          <span class="font-semibold text-slate-200"
            >Current Scene Export Preview (`simulation: true`)</span
          >
          <button type="button" class="st-btn" onclick={loadCurrentExportIntoImport}>
            Copy to Import Validator
          </button>
        </div>
        <textarea
          readonly
          rows="7"
          aria-label="Exported CreativeHandoffManifest JSON"
          class="st-textarea w-full font-mono text-[10px]"
          value={exportedJson}></textarea>
      </div>

      <div>
        <label class="block">
          <span class="mb-1 block font-semibold text-slate-200">
            Declarative Manifest Import Validator
          </span>
          <textarea
            rows="6"
            class="st-textarea w-full font-mono text-[10px]"
            placeholder="Paste declarative CreativeHandoffManifest JSON to validate schema, workspace scope, and zero-code-execution rules..."
            bind:value={importBuffer}></textarea>
        </label>

        {#if validationErrors.length > 0}
          <ul
            class="mt-2 space-y-1 rounded border border-rose-500/60 bg-rose-950/35 p-2.5 text-[10.5px] text-rose-200"
          >
            {#each validationErrors as err (err)}
              <li>✕ {err}</li>
            {/each}
          </ul>
        {/if}

        <div class="mt-2.5 flex justify-end gap-2">
          <button type="button" class="st-btn" onclick={() => (store.manifestModalOpen = false)}>
            Close
          </button>
          <button type="button" class="st-btn primary" onclick={handleValidateImport}>
            <Upload size={13} />
            <CheckCircle2 size={13} />
            <span>Validate Declarative Import</span>
          </button>
        </div>
      </div>
    </div>
  </dialog>
{/if}
