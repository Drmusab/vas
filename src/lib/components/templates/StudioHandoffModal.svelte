<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { TemplatesStore } from '$lib/templates/workspace.svelte';

  let { store }: { store: TemplatesStore } = $props();

  let copied = $state(false);

  let payloadJson = $derived(
    store.handoffPreview ? JSON.stringify(store.handoffPreview, null, 2) : '',
  );

  async function copyPayload() {
    if (!payloadJson) return;
    try {
      await navigator.clipboard.writeText(payloadJson);
      copied = true;
      setTimeout(() => (copied = false), 1800);
    } catch {
      store.notice = 'Clipboard unavailable; copy directly from the handoff preview.';
    }
  }
</script>

{#if store.handoffPreview}
  {@const h = store.handoffPreview}
  <dialog
    class="tpl-dialog"
    use:modal
    aria-labelledby="tpl-handoff-title"
    onclose={() => (store.handoffPreview = null)}
  >
    <header class="tpl-dialog-head">
      <div>
        <h2 id="tpl-handoff-title" style="font-size: 14px; font-weight: 600;">
          Studio 03L Handoff Preview — {h.templateName} ({h.versionLabel})
        </h2>
        <p style="font-size: 10.5px; color: #88a9b8;">
          Operation: <strong>{h.intendedOperation}</strong> · Target:
          <strong>{h.targetModule}</strong>
          · Receipt {h.preflightReceiptId}
        </p>
      </div>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Studio Handoff Preview"
        onclick={() => (store.handoffPreview = null)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="tpl-dialog-body">
      <div style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center;">
        <span
          class="tpl-pill {h.status === 'reviewed' ? 'ok' : h.status === 'draft' ? 'info' : 'bad'}"
        >
          Status: {h.status}
        </span>
        <span class="tpl-pill muted">Pinned Version: {h.versionId}</span>
        {#if h.variantId}
          <span class="tpl-pill muted">Variant: {h.variantId}</span>
        {/if}
        <span class="tpl-pill muted">Rights: {h.rightsStatus}</span>
      </div>

      {#if h.blockingFindings.length > 0}
        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Blocking Findings ({h.blockingFindings.length})</span>
          </div>
          {#each h.blockingFindings as bf (bf)}
            <div class="tpl-finding blocking">{bf}</div>
          {/each}
        </div>
      {/if}

      <div class="tpl-subbox">
        <div class="tpl-subbox-title">
          <span>Warnings &amp; Boundary Disclosures ({h.warnings.length})</span>
        </div>
        {#each h.warnings as w (w)}
          <div class="tpl-finding warning">{w}</div>
        {/each}
      </div>

      <div class="tpl-subbox">
        <div class="tpl-subbox-title">
          <span>Version-Pinned Handoff Payload (JSON)</span>
        </div>
        <pre class="tpl-code">{payloadJson}</pre>
      </div>
    </div>

    <footer class="tpl-dialog-foot">
      <button type="button" class="tpl-btn" onclick={copyPayload}>
        <Icon name="copy" size={12} />
        {copied ? 'Copied Payload' : 'Copy JSON'}
      </button>
      {#if h.status === 'draft'}
        <button
          type="button"
          class="tpl-btn primary"
          onclick={() => store.markHandoffReviewed(h.id)}
        >
          <Icon name="check" size={12} />
          Mark Reviewed Locally
        </button>
      {/if}
      <a class="tpl-btn" href="/studio" onclick={() => (store.handoffPreview = null)}>
        <Icon name="external" size={12} />
        Open Studio Route
      </a>
      <button type="button" class="tpl-btn" onclick={() => (store.handoffPreview = null)}>
        Close
      </button>
    </footer>
  </dialog>
{/if}
