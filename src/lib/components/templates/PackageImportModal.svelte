<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { TemplatesStore } from '$lib/templates/workspace.svelte';

  let { store }: { store: TemplatesStore } = $props();

  let selectedFixtureId = $state('IMP-FIX-01');
  let packageFilename = $state('packages/callout-badge-v1.vas-template.json');
  let rawJson = $state('');

  $effect(() => {
    if (store.importOpen && !rawJson) {
      const first = store.workspaceImportFixtures[0];
      if (first) {
        selectedFixtureId = first.id;
        packageFilename = first.packageFilename;
        rawJson = first.rawJson;
      }
    }
  });

  function loadFixture(fixtureId: string) {
    const found = store.workspaceImportFixtures.find((f) => f.id === fixtureId);
    if (!found) return;
    selectedFixtureId = found.id;
    packageFilename = found.packageFilename;
    rawJson = found.rawJson;
  }

  let validation = $derived(store.previewImportManifest(rawJson, packageFilename));
</script>

{#if store.importOpen}
  <dialog
    class="tpl-dialog"
    use:modal
    aria-labelledby="tpl-import-title"
    onclose={() => (store.importOpen = false)}
  >
    <header class="tpl-dialog-head">
      <div>
        <h2 id="tpl-import-title" style="font-size: 14px; font-weight: 600;">
          Import Template Package Metadata (Data-Only)
        </h2>
        <p style="font-size: 10.5px; color: #88a9b8;">
          Strict JSON schema &amp; security validator. Executable code, unsafe OS paths, and remote
          fetches are strictly rejected.
        </p>
      </div>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Import Wizard"
        onclick={() => (store.importOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="tpl-dialog-body">
      {#if store.workspaceImportFixtures.length > 0}
        <label
          style="display: flex; flex-direction: column; gap: 4px; font-size: 10.5px; color: #9ec0ce;"
        >
          <span>Load Test Fixture Package</span>
          <select
            class="tpl-select"
            aria-label="Import fixture selector"
            value={selectedFixtureId}
            onchange={(e) => loadFixture(e.currentTarget.value)}
          >
            {#each store.workspaceImportFixtures as fix (fix.id)}
              <option value={fix.id}>{fix.label}</option>
            {/each}
          </select>
        </label>
      {/if}

      <label
        style="display: flex; flex-direction: column; gap: 4px; font-size: 10.5px; color: #9ec0ce;"
      >
        <span>Relative Package Filename</span>
        <input
          class="tpl-input"
          type="text"
          aria-label="Package filename"
          bind:value={packageFilename}
        />
      </label>

      <label
        style="display: flex; flex-direction: column; gap: 4px; font-size: 10.5px; color: #9ec0ce;"
      >
        <span>Template Manifest JSON (Data-Only)</span>
        <textarea
          class="tpl-textarea"
          rows="8"
          aria-label="Template manifest JSON"
          bind:value={rawJson}></textarea>
      </label>

      <div class="tpl-subbox">
        <div class="tpl-subbox-title">
          <span>Validation Preview</span>
          <span class="tpl-pill {validation.valid ? 'ok' : 'bad'}">
            {validation.valid ? 'Valid Data-Only Manifest' : 'Blocked / Rejected'}
          </span>
        </div>

        {#if validation.duplicateKind && validation.duplicateKind !== 'none'}
          <div class="tpl-finding warning">
            <strong>Duplicate Classification ({validation.duplicateKind}):</strong>
            Matches existing template <code>{validation.duplicateTargetId}</code>. Registering will
            preserve separate identity and will NEVER auto-merge.
          </div>
        {/if}

        {#each validation.errors as err (err)}
          <div class="tpl-finding blocking">{err}</div>
        {/each}

        {#each validation.warnings as warn (warn)}
          <div class="tpl-finding warning">{warn}</div>
        {/each}
      </div>

      {#if store.dataset.importDecisions.length > 0}
        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Recent Import Decisions ({store.dataset.importDecisions.length})</span>
          </div>
          {#each store.dataset.importDecisions.slice(0, 4) as dec (dec.id)}
            <div class="tpl-kv">
              <span class="tpl-kv-k">{dec.packageFilename}</span>
              <span class="tpl-kv-v">{dec.outcome} — {dec.note}</span>
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <footer class="tpl-dialog-foot">
      <button type="button" class="tpl-btn" onclick={() => (store.importOpen = false)}>
        Cancel
      </button>
      <button
        type="button"
        class="tpl-btn primary"
        disabled={!validation.valid}
        onclick={() => store.registerImportedPackage(rawJson, packageFilename)}
      >
        Register Local Catalog Entry
      </button>
    </footer>
  </dialog>
{/if}
