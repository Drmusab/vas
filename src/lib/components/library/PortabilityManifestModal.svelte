<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import { formatBytes } from '$lib/library/storage';
  import type { LibraryStore } from '$lib/library/workspace.svelte';

  let { store }: { store: LibraryStore } = $props();

  let projectId = $state('');
  let mode = $state<'originals-required' | 'proxy-only-preview'>('originals-required');
  let copied = $state(false);

  let effectiveProjectId = $derived(
    store.workspaceProjects.some((p) => p.id === projectId)
      ? projectId
      : store.activeProjectId || store.workspaceProjects[0]?.id || '',
  );

  let manifest = $derived(
    effectiveProjectId ? store.generatePortabilityManifest(effectiveProjectId, mode) : null,
  );

  async function copyJson() {
    if (!manifest) return;
    try {
      await navigator.clipboard?.writeText(JSON.stringify(manifest, null, 2));
    } catch {
      /* Clipboard may be unavailable in headless mode. */
    }
    copied = true;
    store.notice =
      'Copied Project Portability Manifest JSON (preview manifest only; no files copied).';
    setTimeout(() => (copied = false), 1500);
  }

  function downloadJson() {
    if (!manifest) return;
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `vas-portability-${manifest.projectId}-${manifest.mode}.json`;
    link.click();
    URL.revokeObjectURL(url);
    store.notice =
      'Downloaded Project Portability Manifest JSON (manifest only; media not packed).';
  }
</script>

{#if store.portabilityOpen}
  <dialog
    class="lib-dialog"
    use:modal
    aria-labelledby="lib-port-title"
    onclose={() => (store.portabilityOpen = false)}
  >
    <header class="lib-dialog-head">
      <div>
        <span class="eyebrow">PROJECT PORTABILITY MANIFEST · MANIFEST ONLY (NO FILE PACKING)</span>
        <h2 id="lib-port-title" class="text-sm font-semibold text-[#e6f3f6]">
          Project Portability Manifest Builder
        </h2>
      </div>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Portability Manifest"
        onclick={() => (store.portabilityOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="lib-dialog-body">
      <div class="lib-subbox warn text-[10.5px]">
        Portability Manifest Only — Identifies required canonical assets, pinned versions,
        deduplicated physical files, missing/offline blockers, and redistribution warnings. No media
        files are copied, packed, or transferred.
      </div>

      <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label class="lib-field">
          Project Scope
          <select
            aria-label="Portability project"
            value={effectiveProjectId}
            onchange={(e) => (projectId = e.currentTarget.value)}
          >
            {#each store.workspaceProjects as proj (proj.id)}
              <option value={proj.id}>{proj.name} ({proj.code})</option>
            {/each}
          </select>
        </label>

        <label class="lib-field">
          Preparation Mode
          <select aria-label="Portability mode" bind:value={mode}>
            <option value="originals-required">Originals Required (Final Mastering)</option>
            <option value="proxy-only-preview">Proxy-Only Preview (Editorial Review Only)</option>
          </select>
        </label>
      </div>

      {#if manifest}
        <div class="flex flex-wrap gap-1.5">
          <span class="lib-pill info">Assets: {manifest.requiredAssetIds.length}</span>
          <span class="lib-pill teal">Versions: {manifest.requiredVersionIds.length}</span>
          <span class="lib-pill">Pinned Refs: {manifest.pinnedReferences.length}</span>
          <span class="lib-pill">Deduplicated Files: {manifest.deduplicatedFiles.length}</span>
          <span class="lib-pill">
            Est. Known Transfer: {formatBytes(manifest.estimatedKnownTransferBytes)}
          </span>
          {#if manifest.missingFiles.length > 0}
            <span class="lib-pill danger">Missing: {manifest.missingFiles.length}</span>
          {/if}
          {#if manifest.offlineFiles.length > 0}
            <span class="lib-pill warn">Offline: {manifest.offlineFiles.length}</span>
          {/if}
          {#if manifest.rightsRestrictions.length > 0}
            <span class="lib-pill warn">Rights Warnings: {manifest.rightsRestrictions.length}</span>
          {/if}
        </div>

        {#if manifest.warnings.length > 0}
          <div class="lib-subbox warn">
            <strong class="text-[11px]">Portability Findings &amp; Warnings</strong>
            <ul class="m-0 list-disc pl-4 text-[10px] text-[#ecd495]">
              {#each manifest.warnings as warn (warn)}
                <li>{warn}</li>
              {/each}
            </ul>
          </div>
        {/if}

        <pre class="lib-code">{JSON.stringify(manifest, null, 2)}</pre>

        <div
          class="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3"
        >
          <div class="flex gap-2">
            <button type="button" class="button" onclick={copyJson}>
              <Icon name="copy" size={13} />{copied ? 'Copied JSON' : 'Copy Manifest JSON'}
            </button>
            <button type="button" class="button primary" onclick={downloadJson}>
              <Icon name="download" size={13} />Download JSON Manifest
            </button>
          </div>
          <button type="button" class="button" onclick={() => (store.portabilityOpen = false)}>
            Close
          </button>
        </div>
      {/if}
    </div>
  </dialog>
{/if}
