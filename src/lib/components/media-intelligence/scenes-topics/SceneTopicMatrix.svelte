<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { ScenesStore } from '$lib/scenes-topics/scenes.state.svelte';
  let { store }: { store: ScenesStore } = $props();
  let lookup = $derived(new Map(store.cells.map((c) => [`${c.sceneId}|${c.topicId}`, c])));
  function moveFocus(e: KeyboardEvent) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
    const cell = (e.currentTarget as HTMLElement).closest('td')!;
    const row = cell.parentElement as HTMLTableRowElement;
    const table = row.closest('table')!;
    let column = cell.cellIndex;
    let rowIndex = row.rowIndex;
    if (e.key === 'ArrowLeft') column--;
    if (e.key === 'ArrowRight') column++;
    if (e.key === 'ArrowUp') rowIndex--;
    if (e.key === 'ArrowDown') rowIndex++;
    if (e.key === 'Home') column = 1;
    if (e.key === 'End') column = row.cells.length - 1;
    e.preventDefault();
    table.rows[Math.max(1, Math.min(table.rows.length - 1, rowIndex))]?.cells[
      Math.max(1, Math.min(row.cells.length - 1, column))
    ]
      ?.querySelector('button')
      ?.focus();
  }
</script>

<section class="panel st-matrix" aria-label="Scene Topic Matrix">
  <div class="st-panel-heading">
    <h2><Icon name="grid" size={16} />Scene–Topic Matrix</h2>
    <span class="st-muted">H / M / L · fixture strength</span>
  </div>
  <div class="st-matrix-scroll" role="region" aria-label="Scrollable relationship matrix">
    <table>
      <thead
        ><tr
          ><th>Topic / Scene</th>{#each store.data.scenes as scene}<th
              class:selected={store.selection.sceneId === scene.id}
              ><button
                title={scene.title}
                aria-label={`Matrix scene ${scene.number}`}
                onclick={() => store.selectScene(scene.id)}
                >{String(scene.number).padStart(2, '0')}</button
              ></th
            >{/each}</tr
        ></thead
      ><tbody
        >{#each store.visibleTopics as topic}<tr
            class:selected={store.selection.topicId === topic.id}
            ><th
              ><button title={topic.canonicalName} onclick={() => store.selectTopic(topic.id)}
                >{topic.canonicalName}</button
              ></th
            >{#each store.data.scenes as scene}{@const cell = lookup.get(
                `${scene.id}|${topic.id}`,
              )!}<td class:selected={store.selection.sceneId === scene.id}
                ><button
                  class="st-matrix-cell"
                  class:active={store.view === 'relationship' &&
                    store.selection.sceneId === scene.id &&
                    store.selection.topicId === topic.id}
                  class:rejected={cell.reviewStatus === 'rejected'}
                  data-strength={cell.strength}
                  title={`${topic.canonicalName} · ${scene.title} · ${cell.strength} simulated strength · ${cell.reviewStatus}${cell.needsReview ? ' · needs review' : ''}`}
                  aria-label={`Inspect ${topic.canonicalName} in scene ${scene.number}: ${cell.reviewStatus}`}
                  onclick={() => store.selectCell(scene.id, topic.id)}
                  onkeydown={moveFocus}
                  >{cell.reviewStatus === 'rejected'
                    ? '×'
                    : cell.strength === 'none'
                      ? '—'
                      : cell.strength[0].toUpperCase()}{#if cell.needsReview}<sup>!</sup
                    >{/if}</button
                ></td
              >{/each}</tr
          >{/each}</tbody
      >
    </table>
    {#if !store.data.topics.length}<p class="st-empty">No relationships to display.</p>{/if}
  </div>
  <p class="st-footnote">
    H High · M Medium · L Low · × Rejected · — No link · ! Needs review. Strength is simulated, not
    evidence verification.
  </p>
</section>
