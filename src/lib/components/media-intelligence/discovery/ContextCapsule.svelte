<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { formatTimeRange } from '$lib/media-intelligence/temporal';
  import type { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';

  let { store }: { store: MediaIntelligenceStore } = $props();

  let copied = $state(false);

  async function copyContextReference() {
    if (!store.selectedAsset || !store.selectedHit) return;
    const range =
      store.contextWindow.matched.startMs !== undefined &&
      store.contextWindow.matched.endMs !== undefined
        ? formatTimeRange(store.contextWindow.matched.startMs, store.contextWindow.matched.endMs)
        : 'asset-level';
    const text = `[${store.selectedAsset.id}@${store.selectedAsset.assetRevisionId} · ${range}] ${store.contextWindow.matched.text ?? store.selectedAsset.title}`;
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      /* Clipboard may be unavailable in headless preview. */
    }
    copied = true;
    store.notice = `Copied contextual reference for ${store.selectedAsset.id}.`;
    setTimeout(() => (copied = false), 1500);
  }
</script>

<section class="mi-card" aria-label="Context Capsule">
  <header class="mi-card-head">
    <span class="mi-card-title"><Icon name="layers" size={14} />Context Capsule</span>
    <div class="flex items-center gap-1">
      <button
        class="icon-button"
        aria-label="Previous observation context"
        title="Previous observation"
        disabled={store.selectedAssetObservations.length <= 1}
        onclick={() => store.stepObservation(-1)}
      >
        <Icon name="left" size={13} />
      </button>
      <button
        class="icon-button"
        aria-label="Next observation context"
        title="Next observation"
        disabled={store.selectedAssetObservations.length <= 1}
        onclick={() => store.stepObservation(1)}
      >
        <Icon name="arrow" size={13} />
      </button>
    </div>
  </header>
  <div class="mi-card-body">
    <div class="mi-context-box">
      <div class="flex items-center justify-between text-[9.5px] text-[#7c9aa9]">
        <strong>Before</strong>
        {#if store.contextWindow.before.startMs !== undefined && store.contextWindow.before.endMs !== undefined}
          <span
            >{formatTimeRange(
              store.contextWindow.before.startMs,
              store.contextWindow.before.endMs,
            )}</span
          >
        {/if}
      </div>
      {#if store.contextWindow.before.available}
        <p class="text-[#a5bfcb]" dir={store.contextWindow.before.direction ?? 'auto'}>
          {store.contextWindow.before.text}
        </p>
      {:else}
        <p class="text-[#698797]">{store.contextWindow.before.unavailableReason}</p>
      {/if}
    </div>

    <div class="mi-context-box matched">
      <div class="flex items-center justify-between text-[9.5px] text-[#8be6d5]">
        <strong>Matched</strong>
        {#if store.contextWindow.matched.sourceLabel}
          <span>{store.contextWindow.matched.sourceLabel}</span>
        {/if}
      </div>
      {#if store.contextWindow.matched.available}
        <p class="text-[#e2f2f5]" dir={store.contextWindow.matched.direction ?? 'auto'}>
          {store.contextWindow.matched.text}
        </p>
      {:else}
        <p class="text-[#88a8b5]">{store.contextWindow.matched.unavailableReason}</p>
      {/if}
    </div>

    <div class="mi-context-box">
      <div class="flex items-center justify-between text-[9.5px] text-[#7c9aa9]">
        <strong>After</strong>
        {#if store.contextWindow.after.startMs !== undefined && store.contextWindow.after.endMs !== undefined}
          <span
            >{formatTimeRange(
              store.contextWindow.after.startMs,
              store.contextWindow.after.endMs,
            )}</span
          >
        {/if}
      </div>
      {#if store.contextWindow.after.available}
        <p class="text-[#a5bfcb]" dir={store.contextWindow.after.direction ?? 'auto'}>
          {store.contextWindow.after.text}
        </p>
      {:else}
        <p class="text-[#698797]">{store.contextWindow.after.unavailableReason}</p>
      {/if}
    </div>

    <div class="flex flex-wrap gap-2">
      <button
        class="button"
        disabled={store.contextSteps >= 3 || !store.selectedAsset?.durationMs}
        onclick={() => store.expandContext()}
      >
        Expand Context ({store.contextSteps}/3)
      </button>
      <button class="button" disabled={!store.selectedAsset} onclick={copyContextReference}>
        <Icon name="copy" size={12} />{copied ? 'Copied Reference' : 'Copy Reference'}
      </button>
    </div>
  </div>
</section>
