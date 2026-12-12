<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type {
    FilterCondition,
    FilterGroup,
    MediaType,
    SearchModality,
  } from '$lib/media-intelligence/models';
  import { validateFilterAst } from '$lib/media-intelligence/validators';
  import type { MediaIntelligenceStore } from '$lib/media-intelligence/workspace.svelte';

  let {
    store,
    expanded = false,
  }: {
    store: MediaIntelligenceStore;
    expanded?: boolean;
  } = $props();

  let creating = $state(false);
  let editingId = $state('');
  let draftName = $state('');
  let draftQuery = $state('');
  let draftModality = $state<'any' | SearchModality>('any');
  let draftMediaType = $state<'any' | MediaType>('any');
  let draftRightsOnly = $state(false);
  let draftCombinator = $state<'AND' | 'OR'>('AND');

  function buildDraftAst(): FilterGroup {
    const children: FilterCondition[] = [];
    if (draftModality !== 'any') {
      children.push({
        kind: 'condition',
        field: 'modality',
        operator: 'eq',
        value: draftModality,
      });
    }
    if (draftMediaType !== 'any') {
      children.push({
        kind: 'condition',
        field: 'mediaType',
        operator: 'eq',
        value: draftMediaType,
      });
    }
    if (draftRightsOnly) {
      children.push({
        kind: 'condition',
        field: 'rightsAllowed',
        operator: 'eq',
        value: true,
      });
    }
    return { kind: 'group', combinator: draftCombinator, children };
  }

  let draftValidation = $derived(validateFilterAst(buildDraftAst()));

  function openCreate() {
    editingId = '';
    draftName = '';
    draftQuery = store.query;
    draftModality = 'any';
    draftMediaType = 'any';
    draftRightsOnly = false;
    draftCombinator = 'AND';
    creating = true;
  }

  function openEdit(id: string) {
    const col = store.workspaceCollections.find((c) => c.id === id);
    if (!col) return;
    creating = false;
    editingId = col.id;
    draftName = col.name;
    draftQuery = col.queryText;
    draftCombinator = col.filterAst.combinator;
    const modCond = col.filterAst.children.find(
      (c): c is FilterCondition =>
        c.kind === 'condition' && c.field === 'modality' && typeof c.value === 'string',
    );
    const typeCond = col.filterAst.children.find(
      (c): c is FilterCondition =>
        c.kind === 'condition' && c.field === 'mediaType' && typeof c.value === 'string',
    );
    const rightsCond = col.filterAst.children.find(
      (c): c is FilterCondition =>
        c.kind === 'condition' && c.field === 'rightsAllowed' && c.value === true,
    );
    draftModality = (modCond?.value as SearchModality) ?? 'any';
    draftMediaType = (typeCond?.value as MediaType) ?? 'any';
    draftRightsOnly = Boolean(rightsCond);
  }

  function submitForm(event: SubmitEvent) {
    event.preventDefault();
    const ast = buildDraftAst();
    if (!validateFilterAst(ast).valid) return;
    if (creating) {
      const created = store.createCollection(draftName, draftQuery, ast);
      if (created) creating = false;
    } else if (editingId) {
      store.renameCollection(editingId, draftName);
      store.updateCollectionQuery(editingId, draftQuery, ast);
      editingId = '';
    }
  }
</script>

<section class="mi-card" aria-label="Smart Collections">
  <header class="mi-card-head">
    <span class="mi-card-title"><Icon name="folder" size={14} />Smart Collections</span>
    <button
      class="icon-button"
      aria-label="Create Smart Collection"
      title="Create Smart Collection"
      onclick={openCreate}
    >
      <Icon name="plus" size={15} />
    </button>
  </header>
  <div class="mi-card-body">
    <p class="mi-meta-line">
      Saved query definitions (no duplicate asset files). Membership recomputes dynamically from
      local fixtures.
    </p>

    {#if creating || editingId}
      <form
        class="flex flex-col gap-2 rounded-md border border-[#2c4b59] bg-[#0b1821] p-2.5"
        onsubmit={submitForm}
      >
        <label class="mi-field">
          Collection name
          <input
            aria-label="Smart Collection name"
            required
            placeholder="e.g. Glacier OCR Evidence"
            bind:value={draftName}
          />
        </label>
        <label class="mi-field">
          Query text
          <input
            aria-label="Smart Collection query"
            placeholder="Optional search text"
            bind:value={draftQuery}
          />
        </label>
        <div class="mi-check-grid">
          <label class="mi-field">
            Modality rule
            <select aria-label="Smart Collection modality rule" bind:value={draftModality}>
              <option value="any">Any modality</option>
              <option value="transcript">Transcript</option>
              <option value="visual">Visual</option>
              <option value="ocr">OCR</option>
              <option value="audio">Audio</option>
              <option value="metadata">Metadata</option>
            </select>
          </label>
          <label class="mi-field">
            Media type rule
            <select aria-label="Smart Collection media type rule" bind:value={draftMediaType}>
              <option value="any">Any type</option>
              <option value="video">Video</option>
              <option value="audio">Audio</option>
              <option value="image">Image</option>
            </select>
          </label>
        </div>
        <div class="flex items-center justify-between gap-2">
          <label class="mi-check">
            <input type="checkbox" bind:checked={draftRightsOnly} />
            <span>Use-Allowed only</span>
          </label>
          <select
            class="compact-select"
            aria-label="Filter combinator"
            bind:value={draftCombinator}
          >
            <option value="AND">Match ALL (AND)</option>
            <option value="OR">Match ANY (OR)</option>
          </select>
        </div>
        {#if !draftValidation.valid}
          <p class="mi-pill danger">{draftValidation.errors[0]}</p>
        {/if}
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="button"
            onclick={() => {
              creating = false;
              editingId = '';
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            class="button primary"
            disabled={!draftName.trim() || !draftValidation.valid}
          >
            {creating ? 'Save Collection' : 'Update Collection'}
          </button>
        </div>
      </form>
    {/if}

    <div class="mi-collection-list">
      {#each store.collectionEvaluations as entry (entry.collection.id)}
        {@const isActive = store.activeCollectionId === entry.collection.id}
        <div class="mi-collection-row">
          <button
            class="mi-collection-btn"
            class:active={isActive}
            aria-pressed={isActive}
            onclick={() => store.selectCollection(entry.collection.id)}
          >
            <span class="truncate">{entry.collection.name}</span>
            <span class="mi-count-chip">{entry.hits.length}</span>
          </button>
          <button
            class="icon-button"
            aria-label={`Edit ${entry.collection.name}`}
            title="Edit query rules"
            onclick={() => openEdit(entry.collection.id)}
          >
            <Icon name="settings" size={13} />
          </button>
          <button
            class="icon-button"
            aria-label={`Delete ${entry.collection.name}`}
            title="Delete collection"
            onclick={() => store.deleteCollection(entry.collection.id)}
          >
            <Icon name="trash" size={13} />
          </button>
        </div>
      {:else}
        <p class="mi-meta-line">No Smart Collections in this workspace yet.</p>
      {/each}
    </div>

    {#if store.activeCollection || expanded}
      {@const col = store.activeCollection ?? store.workspaceCollections[0]}
      {#if col}
        <div
          class="flex flex-col gap-2 rounded-md border border-[#233c48] bg-[#0c1a23] p-2.5 text-[10px]"
        >
          <div class="flex items-center justify-between gap-2">
            <strong>{col.name}</strong>
            <span class="mi-pill info">v{col.querySchemaVersion}</span>
          </div>
          <p class="text-[#88a5b3]">
            Query: <code>{col.queryText || '(all matching rules)'}</code> · AST
            <code>{col.filterAst.combinator}</code> ({col.filterAst.children.length} rule(s))
          </p>
          <div class="flex flex-wrap gap-2">
            <button class="button" onclick={() => store.saveCollectionSnapshot(col.id)}>
              <Icon name="bookmark" size={12} />Save Snapshot
            </button>
            <button class="button" onclick={() => openEdit(col.id)}>Edit Rules</button>
          </div>
          {#if col.snapshotRevisionId && store.activeCollection?.id === col.id && store.activeCollectionDiff}
            <div class="rounded border border-[#2a4a55] bg-[#09151d] p-2">
              <div class="font-semibold text-[#97dcd0]">
                Snapshot {col.snapshotRevisionId} vs Live
              </div>
              <div class="mt-1 flex flex-wrap gap-2 text-[#a7c0cc]">
                <span>Unchanged: {store.activeCollectionDiff.unchangedIds.length}</span>
                <span>Added: +{store.activeCollectionDiff.addedIds.length}</span>
                <span>Removed: -{store.activeCollectionDiff.removedIds.length}</span>
              </div>
            </div>
          {/if}
        </div>
      {/if}
    {/if}
  </div>
</section>
