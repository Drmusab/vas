<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { IngestMode } from '$lib/library/models';
  import { formatBytes } from '$lib/library/storage';
  import type { LibraryStore } from '$lib/library/workspace.svelte';

  let { store }: { store: LibraryStore } = $props();

  let sourceId = $state('');
  let mode = $state<IngestMode>('verified-ingest');
  let displayName = $state('');
  let targetStorageId = $state('');
  let collectionId = $state('');
  let tagsText = $state('Ingested, Local Fixture');
  let licenseDecision = $state<'unknown' | 'documented' | 'cleared-internal'>('unknown');
  let duplicateReviewAcknowledged = $state(false);

  function selectSource(nextId: string) {
    sourceId = nextId;
    const src = store.workspaceIngestSources.find((s) => s.id === nextId);
    if (src) {
      displayName = src.displayName;
      licenseDecision = src.knownRights ? 'cleared-internal' : 'unknown';
      duplicateReviewAcknowledged = false;
    }
  }

  let effectiveSourceId = $derived(
    store.workspaceIngestSources.some((s) => s.id === sourceId)
      ? sourceId
      : (store.workspaceIngestSources[0]?.id ?? ''),
  );

  let effectiveSource = $derived(
    store.workspaceIngestSources.find((s) => s.id === effectiveSourceId),
  );

  let effectiveStorageId = $derived(
    store.workspaceStorage.some((s) => s.id === targetStorageId)
      ? targetStorageId
      : (store.workspaceStorage.find((s) => s.kind === 'nas')?.id ??
          store.workspaceStorage[0]?.id ??
          ''),
  );

  let effectiveDisplayName = $derived(displayName || effectiveSource?.displayName || '');

  let plan = $derived(
    store.evaluateIngestPlan({
      sourceId: effectiveSourceId,
      mode,
      displayName: effectiveDisplayName,
      targetStorageId: effectiveStorageId,
      collectionId: collectionId || undefined,
      tags: tagsText.split(','),
      licenseDecision,
      duplicateReviewAcknowledged,
    }),
  );

  function handleConfirm() {
    if (store.commitSimulatedIngest(plan)) {
      store.ingestOpen = false;
    }
  }
</script>

{#if store.ingestOpen}
  <dialog
    class="lib-dialog"
    use:modal
    aria-labelledby="lib-ingest-title"
    onclose={() => (store.ingestOpen = false)}
  >
    <header class="lib-dialog-head">
      <div>
        <span class="eyebrow">NON-DESTRUCTIVE INGEST WIZARD · SIMULATED LOCAL REGISTRATION</span>
        <h2 id="lib-ingest-title" class="text-sm font-semibold text-[#e6f3f6]">
          Ingest Fixture Source ({store.workspaceInfo.name})
        </h2>
      </div>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Ingest Wizard"
        onclick={() => (store.ingestOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="lib-dialog-body">
      <div class="flex flex-wrap gap-2">
        <span class="lib-pill warn">Simulated Ingest — No OS Files Copied or Scanned</span>
        <span class="lib-pill info">Placement: {plan.placementStrategy}</span>
        <span class="lib-pill {plan.verificationRequired ? 'teal' : ''}">
          Verification Required: {plan.verificationRequired ? 'Yes' : 'No'}
        </span>
      </div>

      <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label class="lib-field">
          1. Select Fixture Source
          <select
            aria-label="Ingest fixture source"
            value={effectiveSourceId}
            onchange={(e) => selectSource(e.currentTarget.value)}
          >
            {#each store.workspaceIngestSources as src (src.id)}
              <option value={src.id}>
                {src.displayName} ({formatBytes(src.sizeBytes)})
              </option>
            {/each}
          </select>
        </label>

        <label class="lib-field">
          2. Choose Ingest Mode
          <select aria-label="Ingest mode" bind:value={mode}>
            <option value="reference-in-place">Mode A — Reference in Place (No Copy)</option>
            <option value="managed-copy">Mode B — Managed Copy (Simulated)</option>
            <option value="verified-ingest"
              >Mode C — Verified Ingest (Simulated Checksum Gate)</option
            >
          </select>
        </label>

        <label class="lib-field">
          3. Display Name
          <input
            aria-label="Ingest display name"
            value={effectiveDisplayName}
            oninput={(e) => (displayName = e.currentTarget.value)}
          />
        </label>

        <label class="lib-field">
          4. Target Managed Storage
          <select
            aria-label="Ingest target storage"
            disabled={mode === 'reference-in-place'}
            value={effectiveStorageId}
            onchange={(e) => (targetStorageId = e.currentTarget.value)}
          >
            {#each store.workspaceStorage as loc (loc.id)}
              <option value={loc.id}>
                {loc.displayName} ({loc.connectivity})
              </option>
            {/each}
          </select>
        </label>

        <label class="lib-field">
          5. Initial Rights Classification
          <select aria-label="Ingest rights classification" bind:value={licenseDecision}>
            <option value="unknown">UNKNOWN (No clearance record yet)</option>
            <option value="documented">DOCUMENTED (License on file, context review pending)</option>
            <option value="cleared-internal">Cleared for Internal Production (Fixture)</option>
          </select>
        </label>

        <label class="lib-field">
          6. Add to Collection (Optional Reference)
          <select aria-label="Ingest target collection" bind:value={collectionId}>
            <option value="">None</option>
            {#each store.workspaceCollections as col (col.id)}
              <option value={col.id}>{col.name}</option>
            {/each}
          </select>
        </label>
      </div>

      <label class="lib-field">
        Tags (comma-separated)
        <input aria-label="Ingest tags" bind:value={tagsText} />
      </label>

      {#if effectiveSource}
        <div class="lib-subbox">
          <strong class="text-[11px]">Inspected Fixture Source Details</strong>
          <div class="text-[10.5px] text-[#bfd6e0]">
            Path: <code>{effectiveSource.relativePath}</code> · Format:
            {effectiveSource.technical.containerFormat} · Size: {formatBytes(
              effectiveSource.sizeBytes,
            )} · Source Available: {effectiveSource.sourceAvailable ? 'Yes' : 'NO (Missing)'}
          </div>
          <div class="text-[10px] text-[#8ba8b6]">
            SHA-256 Fixture: <code>{effectiveSource.sha256?.slice(0, 16) ?? 'none'}…</code> ·
            Provenance: {effectiveSource.provenanceSource} ({effectiveSource.originKind})
          </div>
          <p class="text-[10px] text-[#95b8c7]">{effectiveSource.note}</p>
        </div>
      {/if}

      {#if plan.matchedExistingAssetIds.length > 0}
        <div class="lib-subbox warn">
          <strong class="text-[11px] text-[#f4d482]">
            Duplicate Candidate Detected ({plan.matchedExistingAssetIds.join(', ')})
          </strong>
          <p class="text-[10.5px]">
            Matching content bytes do not authorize automatic merging. Confirm explicit identity
            &amp; rights review before registering a separate canonical Asset Record.
          </p>
          <label class="flex items-center gap-2 text-[10.5px]">
            <input
              type="checkbox"
              aria-label="Acknowledge duplicate review"
              bind:checked={duplicateReviewAcknowledged}
            />
            <span>I reviewed identity &amp; rights and want a separate logical Asset Record</span>
          </label>
        </div>
      {/if}

      {#if plan.errors.length > 0}
        <div class="lib-subbox danger" aria-label="Ingest validation errors">
          <strong class="text-[11px] text-[#f8a7b0]">Validation Errors (Ingest Blocked)</strong>
          <ul class="m-0 list-disc pl-4 text-[10.5px] text-[#f8c1c7]">
            {#each plan.errors as err (err)}
              <li>{err}</li>
            {/each}
          </ul>
        </div>
      {/if}

      {#if plan.warnings.length > 0}
        <div class="lib-subbox warn">
          <strong class="text-[11px] text-[#f4d482]">Ingest Disclosures &amp; Warnings</strong>
          <ul class="m-0 list-disc pl-4 text-[10px] text-[#e7d4a1]">
            {#each plan.warnings as warn (warn)}
              <li>{warn}</li>
            {/each}
          </ul>
        </div>
      {/if}

      <div
        class="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3"
      >
        <button
          type="button"
          class="button"
          onclick={() => store.cancelSimulatedIngest(plan.id, effectiveDisplayName)}
        >
          Cancel Without Partial Records
        </button>
        <div class="flex gap-2">
          <button
            type="button"
            class="button primary"
            disabled={!plan.valid}
            onclick={handleConfirm}
          >
            Confirm Simulated {mode}
          </button>
        </div>
      </div>
    </div>
  </dialog>
{/if}
