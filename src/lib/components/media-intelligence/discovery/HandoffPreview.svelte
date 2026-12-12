<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';

  let { store }: { store: MediaIntelligenceStore } = $props();

  let copied = $state(false);

  async function copyPayload() {
    if (!store.handoffPreview) return;
    try {
      await navigator.clipboard?.writeText(JSON.stringify(store.handoffPreview, null, 2));
    } catch {
      /* Clipboard may be unavailable in headless mode. */
    }
    copied = true;
    store.notice = 'Copied handoff preview JSON.';
    setTimeout(() => (copied = false), 1500);
  }
</script>

{#if store.handoffPreview}
  <dialog
    class="mi-dialog"
    use:modal
    aria-labelledby="mi-handoff-title"
    onclose={() => store.closeHandoffPreview()}
  >
    <header class="mi-dialog-head">
      <div>
        <span class="eyebrow">DISCOVERY-TO-PRODUCTION HANDOFF · NON-DUPLICATING REFERENCE</span>
        <h2 id="mi-handoff-title" class="text-sm font-semibold text-[#e6f2f5]">
          Handoff Preview → {store.handoffPreview.targetModule}
        </h2>
      </div>
      <button
        class="icon-button"
        aria-label="Close Handoff Preview"
        onclick={() => store.closeHandoffPreview()}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="mi-dialog-body">
      <div class="flex flex-wrap items-center gap-2">
        <span class="mi-pill warn">Handoff Preview — Not Dispatched</span>
        <span class="mi-pill teal">Status: {store.handoffPreview.status}</span>
        <span
          class="mi-pill {store.handoffPreview.rightsStatus === 'use-allowed'
            ? 'teal'
            : store.handoffPreview.rightsStatus === 'restricted'
              ? 'danger'
              : 'warn'}"
        >
          Rights: {store.handoffPreview.rightsStatus}
        </span>
      </div>

      <p class="text-[11px] text-[#b4ccd6]">
        References canonical Library asset identity and exact revision without duplicating files or
        modifying downstream modules.
      </p>

      {#if store.handoffErrors.length > 0}
        <div
          class="rounded-md border border-[#72363d] bg-[#2a161a] p-2.5 text-[11px] text-[#f3a8b0]"
        >
          <strong>Validation errors:</strong>
          <ul class="m-0 mt-1 list-disc pl-5">
            {#each store.handoffErrors as err (err)}
              <li>{err}</li>
            {/each}
          </ul>
        </div>
      {/if}

      {#if store.handoffPreview.warnings.length > 0}
        <div
          class="rounded-md border border-[#6e5c31] bg-[#262115] p-2.5 text-[11px] text-[#ebd28b]"
        >
          <strong>Review warnings:</strong>
          <ul class="m-0 mt-1 list-disc pl-5">
            {#each store.handoffPreview.warnings as warn (warn)}
              <li>{warn}</li>
            {/each}
          </ul>
        </div>
      {/if}

      <pre class="mi-code">{JSON.stringify(store.handoffPreview, null, 2)}</pre>

      <div
        class="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3"
      >
        <div class="flex flex-wrap gap-2">
          <button class="button" onclick={copyPayload}>
            <Icon name="copy" size={13} />{copied ? 'Copied JSON' : 'Copy JSON'}
          </button>
          <button
            class="button"
            disabled={store.handoffPreview.status === 'reviewed' || store.handoffErrors.length > 0}
            onclick={() => store.markHandoffReviewed()}
          >
            <Icon name="check" size={13} />Mark Reviewed Locally
          </button>
        </div>
        <div class="flex flex-wrap gap-2">
          {#if store.handoffPreview.navigationHref}
            <a
              class="button primary"
              href={store.handoffPreview.navigationHref}
              onclick={() => store.closeHandoffPreview()}
            >
              <Icon name="external" size={13} />Open {store.handoffPreview.targetModule}
            </a>
          {/if}
          <button class="button" onclick={() => store.closeHandoffPreview()}>Close</button>
        </div>
      </div>
    </div>
  </dialog>
{/if}
