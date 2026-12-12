<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { timecode } from '$lib/transcript/domain';
  import { resolveReference } from '$lib/scenes-topics/catalog';
  import type { ScenesStore } from '$lib/scenes-topics/scenes.state.svelte';
  import ReferenceList from './ReferenceList.svelte';
  let { store }: { store: ScenesStore } = $props();
  let dialog: HTMLDialogElement;
  $effect(() => {
    if (store.dialog) dialog?.showModal();
    else dialog?.close();
  });
  let ref = $derived(store.data.references.find((r) => r.id === store.referenceId));
  let resolved = $derived(resolveReference(ref));
  let handoff = $derived(store.data.handoffs.find((h) => h.id === store.handoffId));
</script>

<dialog
  bind:this={dialog}
  class="st-dialog"
  aria-label="Scenes and Topics review dialog"
  oncancel={() => (store.dialog = null)}
  onclose={() => (store.dialog = null)}
>
  <div class="st-dialog-heading">
    <h2>
      {store.dialog === 'boundary'
        ? 'Draft scene boundaries'
        : store.dialog === 'opportunity'
          ? 'Editorial opportunity'
          : store.dialog === 'reference'
            ? 'Source reference'
            : 'Production handoff preview'}
    </h2>
    <button
      class="icon-button"
      aria-label="Close Scenes dialog"
      onclick={() => (store.dialog = null)}><Icon name="x" size={19} /></button
    >
  </div>
  {#if store.error}<p class="st-warning" role="alert">{store.error}</p>{/if}
  {#if store.dialog === 'boundary' && store.boundary && store.scene}<p class="st-muted">
      Changes are local scene drafts. Original source media, shot boundaries, and transcript
      timecodes remain unchanged.
    </p>
    <form
      onsubmit={(e) => {
        e.preventDefault();
        store.saveBoundary();
      }}
    >
      <div class="st-form-row">
        <label class="st-field"
          >Start (seconds)<input
            aria-label="Scene boundary start seconds"
            type="number"
            min="0"
            max={store.data.asset.durationMs / 1000}
            step="0.001"
            required
            value={store.boundary.startMs / 1000}
            oninput={(e) => (store.boundary!.startMs = e.currentTarget.valueAsNumber * 1000)}
          /></label
        ><label class="st-field"
          >End (seconds)<input
            aria-label="Scene boundary end seconds"
            type="number"
            min="0"
            max={store.data.asset.durationMs / 1000}
            step="0.001"
            required
            value={store.boundary.endMs / 1000}
            oninput={(e) => (store.boundary!.endMs = e.currentTarget.valueAsNumber * 1000)}
          /></label
        >
      </div>
      <label class="st-field"
        >Editorial notes<textarea
          aria-label="Scene draft notes"
          bind:value={store.boundary.notes}
          dir="auto"
          rows="3"></textarea></label
      ><label class="st-field"
        >Reason for this revision<input
          aria-label="Scene boundary reason"
          bind:value={store.boundary.reason}
          required
          minlength="5"
        /></label
      >
      <div class="st-record">
        <h3>Change preview</h3>
        <p>Before: {timecode(store.scene.startMs)}–{timecode(store.scene.endMs)}</p>
        {#if store.boundaryImpact}<p>
            Draft: {timecode(store.boundary.startMs)}–{timecode(store.boundary.endMs)}
          </p>
          <p>
            {store.boundaryImpact.occurrenceIds.length} changed occurrence overlaps · {store
              .boundaryImpact.topicIds.length} affected topics · {store.boundaryImpact
              .opportunityIds.length} potentially stale opportunities.
          </p>
          <div class="st-tags">
            {#each store.boundaryImpact.topicIds as id}<span class="st-badge"
                >{store.data.topics.find((t) => t.id === id)?.canonicalName}</span
              >{/each}
          </div>{:else}<p class="st-warning">
            Invalid interval. Use start &lt; end within the source duration.
          </p>{/if}
      </div>
      <button class="button primary" type="submit" disabled={!store.boundaryImpact}
        >Save local boundary draft</button
      >
    </form>
  {:else if store.dialog === 'reference'}<span class="st-badge"
      >{resolved.available ? 'Read-only source fixture' : 'Unavailable reference'}</span
    >
    <h3>{ref?.label ?? store.referenceId}</h3>
    <p>{resolved.origin}</p>
    <blockquote dir="auto">{resolved.text}</blockquote>
    <p class="st-muted">{resolved.status}</p>
    <dl>
      <dt>Canonical target</dt>
      <dd>{ref?.targetId ?? 'Unknown'}</dd>
      <dt>Owner</dt>
      <dd>{ref?.owner ?? 'Unknown'}</dd>
      <dt>Source revision</dt>
      <dd>{ref?.targetRevision ?? 'Unknown'}</dd>
      {#if ref?.interval}<dt>Source time</dt>
        <dd>{timecode(ref.interval.startMs)}–{timecode(ref.interval.endMs)}</dd>{/if}
    </dl>
    <p class="st-footnote">
      This inspector reads frontend fixture snapshots. It does not edit Transcript records or verify
      Research evidence.
    </p>
  {:else if store.dialog === 'opportunity' && store.opportunity && store.opportunityDraft}{@const o =
      store.opportunity}<span class="st-badge" data-status={o.status}
      >{o.status.replace('_', ' ')} · revision {o.revision}</span
    >
    <form
      onsubmit={(e) => {
        e.preventDefault();
        store.saveOpportunity();
      }}
    >
      <label class="st-field"
        >Title<input
          aria-label="Opportunity title"
          bind:value={store.opportunityDraft.title}
          required
          disabled={o.status !== 'draft'}
        /></label
      ><label class="st-field"
        >Editorial rationale<textarea
          aria-label="Opportunity rationale"
          bind:value={store.opportunityDraft.rationale}
          rows="4"
          minlength="10"
          required
          disabled={o.status !== 'draft'}></textarea></label
      ><label class="st-field"
        >Proposed destination<select
          aria-label="Opportunity destination"
          bind:value={store.opportunityDraft.destination}
          disabled={o.status !== 'draft'}
          >{#each ['Ideas Lab', 'Script', 'Storyboard', 'Key Moments', 'Research Lab', 'Studio'] as destination}<option
              >{destination}</option
            >{/each}</select
        ></label
      >
      <p>
        {o.type.replaceAll('_', ' ')} · suggested duration {Math.round(o.durationMs / 1000)} seconds
      </p>
      <h3>Source context</h3>
      {#each o.sourceSceneIds as id}{@const s = store.data.scenes.find((s) => s.id === id)!}<button
          class="st-related-scene"
          type="button"
          onclick={() => {
            store.selectScene(id);
            store.dialog = null;
          }}><strong>{s.title}</strong><span>{id} · captured r{o.sceneRevisions[id]}</span></button
        >{/each}
      <div class="st-tags">
        {#each o.topicIds as id}<button
            class="st-chip"
            type="button"
            onclick={() => {
              store.selectTopic(id);
              store.dialog = null;
            }}>{store.data.topics.find((t) => t.id === id)?.canonicalName}</button
          >{/each}
      </div>
      <ReferenceList {store} ids={o.referenceIds} />{#if store.stale(o)}<p class="st-warning">
          Source scenes changed. Return to draft and review the current context.
        </p>{/if}
      <div class="st-controls">
        {#if o.status === 'draft'}<button class="button primary" type="submit"
            >Save opportunity draft</button
          >{:else}<button
            class="button"
            type="button"
            onclick={() => store.transition(o.id, 'draft')}>Return to draft</button
          >{/if}
      </div>
    </form>
  {:else if store.dialog === 'handoff' && handoff}<span class="st-badge"
      >{handoff.destination} · {handoff.status}</span
    >
    <dl>
      <dt>Media asset</dt>
      <dd>{handoff.mediaAssetId}</dd>
      <dt>Source revision</dt>
      <dd>{handoff.sourceRevision}</dd>
      <dt>Opportunity</dt>
      <dd>{handoff.opportunityId} · r{handoff.opportunityRevision}</dd>
    </dl>
    {#each handoff.ranges as r}<div class="st-record">
        <strong>{r.sceneId} · draft r{handoff.sceneRevisions[r.sceneId]}</strong>
        <p>{timecode(r.startMs)}–{timecode(r.endMs)}</p>
      </div>{/each}
    <h3>Source references</h3>
    <ReferenceList {store} ids={handoff.referenceIds} />
    <p class="st-warning">
      Unavailable references and fixture review states remain visible. Approval of a preview does
      not verify evidence.
    </p>
    <p>
      <strong>Applied to downstream production: no.</strong> No media or destination module is modified.
    </p>
    <button
      class="button primary"
      disabled={handoff.status === 'approved'}
      onclick={() => store.approvePreview()}>Approve local handoff preview</button
    >{/if}
</dialog>
