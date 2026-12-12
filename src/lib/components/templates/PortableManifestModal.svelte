<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { TemplatesStore } from '$lib/templates/workspace.svelte';

  let { store }: { store: TemplatesStore } = $props();

  let copied = $state(false);

  let manifestJson = $derived(
    store.selectedPortableManifest ? JSON.stringify(store.selectedPortableManifest, null, 2) : '',
  );

  async function copyJson() {
    if (!manifestJson) return;
    try {
      await navigator.clipboard.writeText(manifestJson);
      copied = true;
      setTimeout(() => (copied = false), 1800);
    } catch {
      store.notice = 'Clipboard access unavailable; copy directly from the manifest preview.';
    }
  }

  function downloadJson() {
    if (!manifestJson || !store.selectedPortableManifest) return;
    const blob = new Blob([manifestJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${store.selectedPortableManifest.templateId}-${store.selectedPortableManifest.releaseLabel}-manifest.json`;
    a.click();
    URL.revokeObjectURL(url);
    store.notice = `Downloaded Portable Template Manifest JSON for ${store.selectedPortableManifest.templateId}.`;
  }

  function policyClass(policy: string): string {
    if (policy === 'eligible-for-inclusion') return 'ok';
    if (policy === 'reference-only') return 'info';
    if (policy === 'requires-review') return 'warn';
    return 'bad';
  }
</script>

{#if store.portableOpen && store.selectedPortableManifest}
  {@const m = store.selectedPortableManifest}
  <dialog
    class="tpl-dialog"
    use:modal
    aria-labelledby="tpl-portable-title"
    onclose={() => (store.portableOpen = false)}
  >
    <header class="tpl-dialog-head">
      <div>
        <h2 id="tpl-portable-title" style="font-size: 14px; font-weight: 600;">
          Portable Template Manifest — {m.templateId} ({m.releaseLabel})
        </h2>
        <p style="font-size: 10.5px; color: #88a9b8;">
          Explicit redistribution &amp; dependency audit without silently bundling licensed
          third-party assets.
        </p>
      </div>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Portable Manifest"
        onclick={() => (store.portableOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="tpl-dialog-body">
      <div class="tpl-finding warning">
        <strong>{m.manifestOnlyNotice}</strong>
      </div>

      <div class="tpl-finding {m.rightsForExport.status === 'allowed' ? 'info' : 'blocking'}">
        <strong>Source Package Export Rights ({m.rightsForExport.status}):</strong>
        {m.rightsForExport.reasons.join(' ')}
      </div>

      <div class="tpl-subbox">
        <div class="tpl-subbox-title">
          <span>Dependency Inclusion Classification ({m.dependencies.length})</span>
        </div>
        <div style="overflow-x: auto;">
          <table class="tpl-table">
            <thead>
              <tr>
                <th>Dependency</th>
                <th>Kind</th>
                <th>Inclusion Policy</th>
                <th>Rationale</th>
              </tr>
            </thead>
            <tbody>
              {#each m.dependencies as dep (dep.dependencyId)}
                <tr>
                  <td>{dep.label}</td>
                  <td>{dep.kind}</td>
                  <td>
                    <span class="tpl-pill {policyClass(dep.inclusionPolicy)}">
                      {dep.inclusionPolicy}
                    </span>
                  </td>
                  <td style="font-size: 10px; color: #9fc0ce;">{dep.rationale}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>

      {#if m.compatibilityLimitations.length > 0}
        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Compatibility &amp; Redistribution Limitations</span>
          </div>
          {#each m.compatibilityLimitations as lim (lim)}
            <div class="tpl-finding warning">{lim}</div>
          {/each}
        </div>
      {/if}

      <div class="tpl-subbox">
        <div class="tpl-subbox-title"><span>Manifest JSON Preview</span></div>
        <pre class="tpl-code">{manifestJson}</pre>
      </div>
    </div>

    <footer class="tpl-dialog-foot">
      <button type="button" class="tpl-btn" onclick={copyJson}>
        <Icon name="copy" size={12} />
        {copied ? 'Copied JSON' : 'Copy JSON'}
      </button>
      <button type="button" class="tpl-btn primary" onclick={downloadJson}>
        <Icon name="download" size={12} />
        Download Manifest (.json)
      </button>
      <button type="button" class="tpl-btn" onclick={() => (store.portableOpen = false)}>
        Close
      </button>
    </footer>
  </dialog>
{/if}
