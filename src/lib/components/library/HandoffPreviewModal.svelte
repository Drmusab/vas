<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { LibraryStore } from '$lib/library/workspace.svelte';

  let { store }: { store: LibraryStore } = $props();
  let copied = $state(false);

  async function copyPayload() {
    if (!store.handoffPreview) return;
    try {
      await navigator.clipboard?.writeText(JSON.stringify(store.handoffPreview, null, 2));
    } catch {
      /* Clipboard may be unavailable in headless mode. */
    }
    copied = true;
    store.notice = 'Copied cross-module handoff preview JSON.';
    setTimeout(() => (copied = false), 1500);
  }
</script>

{#if store.handoffPreview}
  {@const ho = store.handoffPreview}
  <dialog
    class="lib-dialog"
    use:modal
    aria-labelledby="lib-handoff-title"
    onclose={() => (store.handoffPreview = null)}
  >
    <header class="lib-dialog-head">
      <div>
        <span class="eyebrow">CROSS-MODULE REFERENCE HANDOFF · NON-DESTRUCTIVE PREVIEW</span>
        <h2 id="lib-handoff-title" class="text-sm font-semibold text-[#e6f3f6]">
          Reference Preview → {ho.targetModule}
        </h2>
      </div>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Handoff Preview"
        onclick={() => (store.handoffPreview = null)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="lib-dialog-body">
      <div class="flex flex-wrap gap-1.5">
        <span class="lib-pill warn">UI-Only Handoff Preview — Not Dispatched</span>
        <span class="lib-pill info">Asset: {ho.assetId}</span>
        <span class="lib-pill teal">
          Binding: {ho.versionBinding.kind === 'pinned'
            ? `Pinned ${ho.versionBinding.assetVersionId}`
            : 'Follow Current'}
        </span>
        <span class="lib-pill">Rights: {ho.rightsContextStatus}</span>
        <span class="lib-pill">Availability: {ho.availabilityStatus}</span>
      </div>

      <p class="text-[11px] text-[#bfd6e0]">{ho.uiPreviewOnlyNotice}</p>

      {#if ho.warnings.length > 0}
        <div class="lib-subbox warn">
          <strong class="text-[11px]">Integration &amp; Rights Warnings</strong>
          <ul class="m-0 list-disc pl-4 text-[10.5px] text-[#eed495]">
            {#each ho.warnings as warn (warn)}
              <li>{warn}</li>
            {/each}
          </ul>
        </div>
      {/if}

      <pre class="lib-code">{JSON.stringify(ho, null, 2)}</pre>

      <div
        class="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3"
      >
        <button type="button" class="button" onclick={copyPayload}>
          <Icon name="copy" size={13} />{copied ? 'Copied JSON' : 'Copy Preview JSON'}
        </button>
        <div class="flex gap-2">
          <a
            class="button primary"
            href={ho.targetRoute}
            onclick={() => (store.handoffPreview = null)}
          >
            <Icon name="external" size={13} />Open {ho.targetModule}
          </a>
          <button type="button" class="button" onclick={() => (store.handoffPreview = null)}>
            Close
          </button>
        </div>
      </div>
    </div>
  </dialog>
{/if}
