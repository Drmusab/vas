<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { grounding, label } from '$lib/narrative/domain';
  import { resolveAnchor } from '$lib/narrative/catalog';
  import type { NarrativeStore } from '$lib/narrative/narrative.state.svelte';
  let { store }: { store: NarrativeStore } = $props();
</script>

<aside class="panel n-inspector" aria-label="Selected Beat Inspector">
  <header class="n-panel-head">
    <h2><Icon name="clipboard" size={17} /> Selected beat</h2>
    <span class="n-badge"
      >{store.ordered.findIndex((b) => b.id === store.beat?.id) + 1}/{store.data.beats.length}</span
    >
  </header>
  {#if store.beat}{@const beat = store.beat}
    <div class="n-inspector-body">
      <small class="n-eyebrow">{beat.id} · r{beat.revision}</small>
      <h3 dir="auto" data-selected-beat={beat.id}>{beat.title}</h3>
      <div class="n-tags">
        <span class="n-badge">{beat.role}</span><span class="n-badge">{beat.review}</span><span
          class="n-badge"
          class:warning={grounding(store.data, beat) !== 'Grounded'}
          >{grounding(store.data, beat)}</span
        >
      </div>
      <p>{beat.description}</p>
      <dl>
        <dt>Editorial purpose</dt>
        <dd>{beat.purpose || 'Not defined'}</dd>
        <dt>Chapter</dt>
        <dd>{store.chapter?.title}</dd>
        <dt>Duration</dt>
        <dd>{beat.durationMs / 1000}s estimated editorial duration</dd>
      </dl>
      <div class="n-actions">
        <button class="button" onclick={() => store.editBeat()}>Edit draft</button><button
          class="button"
          onclick={() => store.run({ type: 'review', id: beat.id, review: 'in_review' })}
          >Mark for review</button
        ><button
          class="button"
          onclick={() => store.run({ type: 'review', id: beat.id, review: 'approved' })}
          >Approve editorial beat</button
        >
      </div>
      <section>
        <h4>
          Source anchors <button
            class="n-link"
            onclick={() => {
              store.attachId = store.data.anchors[0]?.id ?? '';
              store.dialog = 'attach';
            }}>+ Add reference</button
          >
        </h4>
        <p class="n-muted">Source existence and factual verification are separate.</p>
        <div class="n-source-list">
          {#each beat.anchorIds as id}{@const a = store.data.anchors.find(
              (a) => a.id === id,
            )}{@const r = resolveAnchor(a, store.data)}<button onclick={() => store.openSource(id)}
              ><span
                ><Icon name={a?.type === 'claim' ? 'shield' : 'file'} size={13} />{a?.label ??
                  'Missing anchor'}</span
              ><small class:n-amber={!r.available || r.stale}
                >{a?.targetId} · captured r{a?.sourceRevision}</small
              ><small>{r.status}</small></button
            >{/each}{#if !beat.anchorIds.length}<p class="n-warning">
              {beat.factual ? 'Source Required' : 'Editorial-Only'} · no source anchor invented.
            </p>{/if}
        </div>
      </section>
      <section>
        <h4>Narrative threads</h4>
        <div class="n-tags">
          {#each beat.threadIds as id}{@const thread = store.data.threads.find(
              (t) => t.id === id,
            )}<button
              class="n-badge"
              onclick={() => {
                store.selection.threadId = id;
                store.mode = 'Arc View';
              }}>{thread?.title ?? 'Missing thread'}</button
            >{/each}
        </div>
      </section>
      <section>
        <h4>Related relationships</h4>
        {#each store.data.links.filter((l) => l.from === beat.id || l.to === beat.id) as link}<button
            class="n-text-row"
            onclick={() => store.openLink(link)}>{label(link.type)} · {link.explanation}</button
          >{/each}<button class="n-link" onclick={() => store.openLink()}>+ Add dependency</button>
      </section>
      <section>
        <h4>Related workspaces</h4>
        <div class="n-related">
          <a href="/pre-production/story/scenes-topics">Scenes & Topics ↗</a><a
            href="/pre-production/story/key-moments">Key Moments ↗</a
          ><a href="/pre-production/story/teaching-flow">Teaching Flow ↗</a><a
            href="/pre-production/story/story-diagnostics">Story Diagnostics ↗</a
          >
        </div>
      </section>
      <div class="n-actions">
        <button class="button" onclick={() => store.openProposal()}>Create proposal</button><button
          class="button"
          onclick={() => store.openHandoff('Script')}>Preview Script</button
        ><button class="button" onclick={() => store.openHandoff('Storyboard')}
          >Preview Storyboard</button
        >{#if beat.draft}<button class="button n-danger" onclick={() => (store.dialog = 'remove')}
            >Remove draft</button
          >{/if}
      </div>
    </div>
  {:else}<p class="n-empty">Select a beat.</p>{/if}
</aside>
