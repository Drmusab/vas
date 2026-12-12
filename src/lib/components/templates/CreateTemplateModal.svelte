<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { AspectRatio } from '$lib/templates/models';
  import type { TemplatesStore } from '$lib/templates/workspace.svelte';

  let { store }: { store: TemplatesStore } = $props();

  let sourceCompositionId = $state('');
  let proposedName = $state('');
  let categoryId = $state('cat-editorial');
  let selectedRatios = $state<AspectRatio[]>(['16:9']);

  $effect(() => {
    if (store.authoringOpen) {
      const first = store.workspaceCaptureCompositions[0];
      if (first && !sourceCompositionId) {
        sourceCompositionId = first.id;
        proposedName = `${first.label.split('—')[1]?.trim() ?? 'Reusable Graphic'} Template`;
      }
    }
  });

  let selectedComp = $derived(
    store.workspaceCaptureCompositions.find((c) => c.id === sourceCompositionId) ??
      store.workspaceCaptureCompositions[0],
  );

  function toggleRatio(ratio: AspectRatio) {
    if (selectedRatios.includes(ratio)) {
      if (selectedRatios.length > 1) {
        selectedRatios = selectedRatios.filter((r) => r !== ratio);
      }
    } else {
      selectedRatios = [...selectedRatios, ratio];
    }
  }
</script>

{#if store.authoringOpen}
  <dialog
    class="tpl-dialog"
    use:modal
    aria-labelledby="tpl-authoring-title"
    onclose={() => (store.authoringOpen = false)}
  >
    <header class="tpl-dialog-head">
      <div>
        <h2 id="tpl-authoring-title" style="font-size: 14px; font-weight: 600;">
          Capture as Reusable Template (Studio 03L Proposal)
        </h2>
        <p style="font-size: 10.5px; color: #88a9b8;">
          Studio 03L owns composition authoring. Prepare a draft template intent here without
          duplicating a graphics editor.
        </p>
      </div>
      <button
        type="button"
        class="icon-button"
        aria-label="Close Capture Template Proposal"
        onclick={() => (store.authoringOpen = false)}
      >
        <Icon name="x" size={18} />
      </button>
    </header>

    <div class="tpl-dialog-body">
      <div class="tpl-finding info">
        <strong>Ownership Boundary:</strong> Submitting this form registers a draft Studio 03L authoring
        proposal and does NOT overwrite any live timeline or create a binary composition file.
      </div>

      <label
        style="display: flex; flex-direction: column; gap: 4px; font-size: 10.5px; color: #9ec0ce;"
      >
        <span>Source Studio Composition Fixture</span>
        <select
          class="tpl-select"
          aria-label="Source Studio composition"
          value={selectedComp?.id ?? ''}
          onchange={(e) => {
            sourceCompositionId = e.currentTarget.value;
            const found = store.workspaceCaptureCompositions.find(
              (c) => c.id === e.currentTarget.value,
            );
            if (found) {
              proposedName = `${found.label.split('—')[1]?.trim() ?? found.id} Template`;
            }
          }}
        >
          {#each store.workspaceCaptureCompositions as comp (comp.id)}
            <option value={comp.id}>{comp.label}</option>
          {/each}
        </select>
      </label>

      <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;">
        <label
          style="display: flex; flex-direction: column; gap: 4px; font-size: 10.5px; color: #9ec0ce;"
        >
          <span>Proposed Template Name</span>
          <input
            class="tpl-input"
            type="text"
            aria-label="Proposed template name"
            bind:value={proposedName}
          />
        </label>

        <label
          style="display: flex; flex-direction: column; gap: 4px; font-size: 10.5px; color: #9ec0ce;"
        >
          <span>Catalog Category</span>
          <select class="tpl-select" aria-label="Catalog category" bind:value={categoryId}>
            {#each store.dataset.categories as cat (cat.id)}
              <option value={cat.id}>{cat.label}</option>
            {/each}
          </select>
        </label>
      </div>

      <div class="tpl-subbox">
        <div class="tpl-subbox-title">
          <span>Target Adaptive Variants</span>
        </div>
        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
          {#each ['16:9', '9:16', '1:1'] as const as ratio (ratio)}
            <button
              type="button"
              class="tpl-btn sm"
              class:active={selectedRatios.includes(ratio)}
              onclick={() => toggleRatio(ratio)}
            >
              {ratio}
            </button>
          {/each}
        </div>
      </div>

      {#if selectedComp}
        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Proposed Exposed Input Keys ({selectedComp.suggestedKeys.length})</span>
          </div>
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
            {#each selectedComp.suggestedKeys as key (key)}
              <span class="tpl-pill info">{key}</span>
            {/each}
          </div>
        </div>
      {/if}

      {#if store.authoringProposals.length > 0}
        <div class="tpl-subbox">
          <div class="tpl-subbox-title">
            <span>Submitted Studio 03L Proposals ({store.authoringProposals.length})</span>
          </div>
          {#each store.authoringProposals.slice(0, 4) as prop (prop.id)}
            <div class="tpl-kv">
              <span class="tpl-kv-k">{prop.id} · {prop.proposedName}</span>
              <span class="tpl-kv-v"
                >{prop.sourceCompositionId} ({prop.aspectRatios.join(', ')})</span
              >
            </div>
          {/each}
        </div>
      {/if}
    </div>

    <footer class="tpl-dialog-foot">
      <button type="button" class="tpl-btn" onclick={() => (store.authoringOpen = false)}>
        Cancel
      </button>
      <button
        type="button"
        class="tpl-btn primary"
        disabled={!proposedName.trim() || !selectedComp}
        onclick={() => {
          if (!selectedComp) return;
          store.submitAuthoringProposal({
            sourceCompositionId: selectedComp.id,
            proposedName,
            categoryId,
            exposedKeys: [...selectedComp.suggestedKeys],
            aspectRatios: [...selectedRatios],
          });
        }}
      >
        Submit Studio 03L Proposal
      </button>
    </footer>
  </dialog>
{/if}
