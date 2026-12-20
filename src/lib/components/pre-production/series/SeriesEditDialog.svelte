<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import type { SeriesEntityKind, SeriesPatch } from '$lib/series/models';
  import type { SeriesStore } from '$lib/series/series.state.svelte';
  import { entityFor } from '$lib/series/domain';
  let {
    store,
    kind,
    targetId,
    title,
    fields,
    onclose,
  }: {
    store: SeriesStore;
    kind: SeriesEntityKind;
    targetId: string;
    title: string;
    fields: { key: string; label: string; options?: string[]; list?: boolean }[];
    onclose: () => void;
  } = $props();
  let dialog: HTMLDialogElement;
  let values = $state<Record<string, string>>({});
  let baseRevision = 0;
  let error = $state('');
  let previousFocus: HTMLElement | null = null;
  function closeModal() {
    onclose();
    previousFocus?.focus({ preventScroll: true });
  }
  onMount(() => {
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const entity = entityFor(store.data, kind, targetId);
    baseRevision = entity?.revision ?? 0;
    values = Object.fromEntries(
      fields.map((f) => {
        const value = entity ? Reflect.get(entity, f.key) : '';
        return [f.key, Array.isArray(value) ? value.join('\n') : String(value ?? '')];
      }),
    );
    dialog.showModal();
  });
  onDestroy(() => {
    if (dialog?.open) dialog.close();
  });
  function submit() {
    const entity = entityFor(store.data, kind, targetId);
    if (entity?.revision !== baseRevision) {
      error =
        'This record changed while you edited it. Close and reopen the editor to review the current revision.';
      return;
    }
    const patch: SeriesPatch = {};
    for (const f of fields) {
      const value = f.list
        ? values[f.key]
            .split('\n')
            .map((v) => v.trim())
            .filter(Boolean)
        : values[f.key].trim();
      if (JSON.stringify(value) !== JSON.stringify(Reflect.get(entity, f.key)))
        patch[f.key] = value;
    }
    if (!Object.keys(patch).length) {
      error = 'Change at least one field to prepare a proposal.';
      return;
    }
    if (store.proposeEdit(kind, targetId, patch, title)) onclose();
    else error = store.notice;
  }
</script>

<dialog
  bind:this={dialog}
  class="ss-dialog"
  oncancel={(e) => {
    e.preventDefault();
    closeModal();
  }}
  aria-labelledby="series-edit-title"
>
  <header>
    <span class="eyebrow">EDITORIAL DRAFT · REVIEW BEFORE APPLYING</span><button
      class="icon-button"
      aria-label="Close Series editor"
      onclick={closeModal}><Icon name="x" size={17} /></button
    >
  </header>
  <h2 id="series-edit-title">{title}</h2>
  <form
    class="ss-form"
    onsubmit={(e) => {
      e.preventDefault();
      submit();
    }}
  >
    {#each fields as field (field.key)}<label
        >{field.label}{#if field.options}<select bind:value={values[field.key]}
            >{#each field.options as option (option)}<option value={option}>{option}</option
              >{/each}</select
          >{:else}<textarea rows={field.list ? 4 : 3} bind:value={values[field.key]}
          ></textarea>{/if}{#if field.list}<small class="ss-muted">One item per line</small
          >{/if}</label
      >{/each}{#if error}<p role="alert" class="ss-flag">{error}</p>{/if}
    <footer>
      <button type="button" class="button" onclick={closeModal}>Discard draft</button><button
        class="button primary"
        type="submit">Review proposed changes</button
      >
    </footer>
  </form>
</dialog>
