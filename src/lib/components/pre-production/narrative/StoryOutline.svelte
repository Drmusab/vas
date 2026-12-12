<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { NarrativeStore } from '$lib/narrative/narrative.state.svelte';
  let { store }: { store: NarrativeStore } = $props();
  let visible = $derived(
    store.data.chapterOrder
      .map((id) => store.data.chapters.find((c) => c.id === id)!)
      .filter(
        (c) =>
          !store.query ||
          c.title.toLowerCase().includes(store.query.toLowerCase()) ||
          c.beatIds.some((id) =>
            store.data.beats
              .find((b) => b.id === id)
              ?.title.toLowerCase()
              .includes(store.query.toLowerCase()),
          ),
      ),
  );
</script>

<section class="panel n-outline" aria-label="Story Outline">
  <header class="n-panel-head">
    <div>
      <h2><Icon name="list" size={17} /> Story outline</h2>
      <p>{store.data.chapters.length} chapters · {store.data.beats.length} distinct beats</p>
    </div>
    <button class="button" onclick={() => store.addBeat()} aria-label="Add draft beat"
      ><Icon name="plus" size={15} /></button
    >
  </header>
  <div class="n-outline-tools">
    <input
      aria-label="Find narrative beat"
      type="search"
      placeholder="Find a chapter or beat…"
      bind:value={store.query}
    /><button
      class="n-link"
      onclick={() =>
        (store.expanded =
          store.expanded.length === store.data.chapters.length
            ? []
            : store.data.chapterOrder.slice())}
      >{store.expanded.length === store.data.chapters.length
        ? 'Collapse all'
        : 'Expand all'}</button
    >
  </div>
  <div class="n-outline-list">
    {#each visible as chapter (chapter.id)}{@const index = store.data.chapterOrder.indexOf(
        chapter.id,
      )}
      <div class="n-outline-chapter" class:selected={store.beat?.chapterId === chapter.id}>
        <div class="n-chapter-row">
          <button
            class="n-expand"
            aria-expanded={store.expanded.includes(chapter.id)}
            aria-label={`Toggle ${chapter.title} beats`}
            onclick={() =>
              (store.expanded = store.expanded.includes(chapter.id)
                ? store.expanded.filter((id) => id !== chapter.id)
                : [...store.expanded, chapter.id])}
            >{store.expanded.includes(chapter.id) ? '−' : '+'}</button
          ><button class="n-chapter-select" onclick={() => store.selectBeat(chapter.beatIds[0])}
            ><small>CH {String(index + 1).padStart(2, '0')} · {chapter.role}</small><strong
              dir="auto">{chapter.title}</strong
            ><small
              >{chapter.beatIds.length} beats · {Math.round(
                chapter.beatIds.reduce(
                  (sum, id) => sum + (store.data.beats.find((b) => b.id === id)?.durationMs ?? 0),
                  0,
                ) / 1000,
              )}s estimated</small
            ></button
          >
        </div>
        {#if store.expanded.includes(chapter.id)}<ol>
            {#each chapter.beatIds as id, i (id)}{@const beat = store.data.beats.find(
                (b) => b.id === id,
              )!}{@const issues = store.findings.filter((f) => f.beatIds.includes(id))}
              <li class:selected={store.selection.beatId === id}>
                <button
                  class="n-beat-select"
                  aria-label={`Select beat ${beat.id}`}
                  aria-pressed={store.selection.beatId === id}
                  onclick={() => store.selectBeat(id)}
                  ><span>{i + 1}</span>
                  <div>
                    <strong dir="auto">{beat.title}</strong><small
                      >{beat.role} · {beat.anchorIds.length} refs · {beat.review}</small
                    >{#if issues.length}<small class="n-amber"
                        >△ {issues.length} review {issues.length === 1
                          ? 'finding'
                          : 'findings'}</small
                      >{/if}
                  </div></button
                >
                <div class="n-beat-move">
                  <button
                    aria-label={`Move ${beat.id} up`}
                    disabled={i === 0}
                    onclick={() =>
                      store.run({ type: 'move', id, chapterId: chapter.id, index: i - 1 })}
                    >↑</button
                  ><button
                    aria-label={`Move ${beat.id} down`}
                    disabled={i === chapter.beatIds.length - 1}
                    onclick={() =>
                      store.run({ type: 'move', id, chapterId: chapter.id, index: i + 1 })}
                    >↓</button
                  >
                </div>
              </li>{/each}
          </ol>{/if}
      </div>{/each}{#if !visible.length}<p class="n-empty">No matching beats.</p>{/if}
  </div>
  <footer class="n-panel-footer">
    <button class="button" onclick={() => store.addBeat()}>+ Draft beat</button><button
      class="button"
      onclick={() => store.addBeat(true)}><Icon name="copy" size={13} /> Duplicate</button
    >
  </footer>
</section>
