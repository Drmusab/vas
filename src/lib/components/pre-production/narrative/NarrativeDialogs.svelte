<script lang="ts">
  import { roles, linkTypes } from '$lib/narrative/models';
  import type { PromiseStatus } from '$lib/narrative/models';
  import { label, previewProposal, proposalStale, validate } from '$lib/narrative/domain';
  import { resolveAnchor } from '$lib/narrative/catalog';
  import type { NarrativeStore } from '$lib/narrative/narrative.state.svelte';
  let { store }: { store: NarrativeStore } = $props();
  let dialog: HTMLDialogElement;
  $effect(() => {
    if (store.dialog) dialog?.showModal();
    else dialog?.close();
  });
  let anchor = $derived(store.data.anchors.find((a) => a.id === store.selection.anchorId));
  let resolved = $derived(resolveAnchor(anchor, store.data));
  let preview = $derived(store.proposal ? previewProposal(store.data, store.proposal.id) : null);
  const close = () => {
    store.dialog = null;
    store.error = '';
  };
</script>

<dialog
  class="n-dialog narrative-workspace"
  bind:this={dialog}
  aria-label="Narrative review dialog"
  oncancel={close}
  onclose={close}
>
  <header class="n-panel-head">
    <h2>
      {store.dialog === 'edit'
        ? 'Edit narrative beat'
        : store.dialog === 'source'
          ? 'Source anchor'
          : store.dialog === 'link'
            ? 'Narrative relationship'
            : store.dialog === 'promise'
              ? 'Promise and payoff review'
              : store.dialog === 'proposal'
                ? 'Editorial proposal'
                : store.dialog === 'handoff'
                  ? 'Production handoff preview'
                  : store.dialog === 'history'
                    ? 'Revisions and structural readiness'
                    : store.dialog === 'attach'
                      ? 'Add source reference'
                      : 'Remove draft beat'}
    </h2>
    <button class="button" aria-label="Close narrative dialog" onclick={close}>×</button>
  </header>
  {#if store.error}<p class="n-warning" role="alert">{store.error}</p>{/if}
  {#if store.dialog === 'edit' && store.beatDraft}{@const draft = store.beatDraft}
    <form
      onsubmit={(e) => {
        e.preventDefault();
        if (store.run(draft)) close();
      }}
    >
      <label class="n-field"
        >Beat title<input
          aria-label="Beat title"
          required
          bind:value={draft.title}
          dir="auto"
        /></label
      >
      <div class="n-form-row">
        <label class="n-field"
          >Role<select aria-label="Beat role" bind:value={draft.role}
            >{#each roles as role}<option>{role}</option>{/each}</select
          ></label
        ><label class="n-field"
          >Estimated duration (seconds)<input
            aria-label="Beat duration seconds"
            type="number"
            min="0"
            required
            value={draft.durationMs / 1000}
            oninput={(e) => (draft.durationMs = e.currentTarget.valueAsNumber * 1000)}
          /></label
        >
      </div>
      <label class="n-field"
        >Description<textarea
          aria-label="Beat description"
          bind:value={draft.description}
          dir="auto"></textarea></label
      ><label class="n-field"
        >Editorial purpose<textarea
          aria-label="Editorial purpose"
          bind:value={draft.purpose}
          dir="auto"></textarea></label
      ><label
        ><input type="checkbox" bind:checked={draft.factual} /> Contains a factual assertion requiring
        evidence</label
      >
      <fieldset>
        <legend>Narrative threads</legend>{#each store.data.threads as thread}<label
            ><input
              type="checkbox"
              checked={draft.threadIds.includes(thread.id)}
              onchange={(e) =>
                (draft.threadIds = e.currentTarget.checked
                  ? [...draft.threadIds, thread.id]
                  : draft.threadIds.filter((id) => id !== thread.id))}
            />{thread.title}</label
          >{/each}
      </fieldset>
      <p class="n-muted">
        Source anchors and timecodes remain unchanged. Editing creates a new local draft revision.
      </p>
      <footer class="n-panel-footer">
        <button class="button primary" type="submit">Save beat draft</button><button
          class="button"
          type="button"
          onclick={close}>Cancel</button
        >
      </footer>
    </form>
    {#if store.beat}<div class="n-form-row">
        <label class="n-field"
          >Move beat to chapter<select
            aria-label="Move beat to chapter"
            value={store.beat.chapterId}
            onchange={(e) => {
              const c = store.data.chapters.find((c) => c.id === e.currentTarget.value)!;
              if (
                store.run({
                  type: 'move',
                  id: store.beat!.id,
                  chapterId: c.id,
                  index: c.beatIds.length,
                })
              )
                close();
            }}
            >{#each store.data.chapters as c}<option value={c.id}>{c.title}</option>{/each}</select
          ></label
        >
      </div>{/if}
  {:else if store.dialog === 'source'}
    <span class="n-badge" class:warning={!resolved.available || resolved.stale}
      >{resolved.status}</span
    >
    <h3>{anchor?.label ?? 'Missing anchor'}</h3>
    <dl>
      <dt>Owner</dt>
      <dd>{resolved.owner}</dd>
      <dt>Target identity</dt>
      <dd><code>{anchor?.targetId ?? 'Unavailable'}</code></dd>
      <dt>Captured / current revision</dt>
      <dd>{anchor?.sourceRevision ?? '—'} / {resolved.revision ?? 'unavailable'}</dd>
      <dt>Scope</dt>
      <dd>{anchor?.workspaceId} / {anchor?.projectId}</dd>
      <dt>Media interval</dt>
      <dd>
        {anchor?.mediaAssetId ?? 'Not a timed reference'}{#if anchor?.startMs !== undefined}
          · {anchor.startMs}–{anchor.endMs} ms{/if}
      </dd>
    </dl>
    <blockquote>{resolved.text}</blockquote>
    <p class="n-muted">
      Read-only owner snapshot. A matching transcript or scene does not validate a factual claim.
      All source content here is illustrative.
    </p>
    {#if resolved.href}<a class="button" href={resolved.href}>Open owning workspace ↗</a>{/if}
  {:else if store.dialog === 'attach'}
    <label class="n-field"
      >Existing project reference<select
        aria-label="Source reference to attach"
        bind:value={store.attachId}
        >{#each store.data.anchors as a}<option value={a.id}
            >{a.type} · {a.label} · {a.targetId}</option
          >{/each}</select
      ></label
    >
    <p class="n-muted">Unavailable and stale references remain flagged after attachment.</p>
    <button
      class="button primary"
      onclick={() => {
        if (
          store.beat &&
          store.run({ type: 'anchor', id: store.beat.id, anchorId: store.attachId })
        )
          close();
      }}>Attach reference</button
    >
  {:else if store.dialog === 'link' && store.linkDraft}{@const link = store.linkDraft}
    <form
      onsubmit={(e) => {
        e.preventDefault();
        if (store.run({ type: 'link', link })) close();
      }}
    >
      <div class="n-form-row">
        <label class="n-field"
          >From beat<select
            aria-label="Relationship from"
            bind:value={link.from}
            disabled={!link.draft}
            >{#each store.ordered as b}<option value={b.id}>{b.title} · {b.id}</option
              >{/each}</select
          ></label
        ><label class="n-field"
          >To beat<select aria-label="Relationship to" bind:value={link.to} disabled={!link.draft}
            >{#each store.ordered as b}<option value={b.id}>{b.title} · {b.id}</option
              >{/each}</select
          ></label
        >
      </div>
      <label class="n-field"
        >Relationship type<select
          aria-label="Relationship type"
          bind:value={link.type}
          disabled={!link.draft}
          >{#each linkTypes as t}<option value={t}>{label(t)}</option>{/each}</select
        ></label
      ><label class="n-field"
        >Why this connection exists<textarea
          aria-label="Relationship explanation"
          required
          bind:value={link.explanation}
          disabled={!link.draft}></textarea></label
      >
      <p class="n-muted">
        Strict context and concept prerequisites cannot form cycles. Contrast, callbacks, and
        editorial references may return to earlier beats.
      </p>
      <span class="n-badge">{link.review} · {link.id || 'New connection'}</span>
      <footer class="n-panel-footer">
        {#if link.draft}<button class="button primary" type="submit">Save draft connection</button
          >{#if link.id}<button
              class="button n-danger"
              type="button"
              onclick={() => {
                if (store.run({ type: 'remove_link', id: link.id })) close();
              }}>Remove draft connection</button
            >{/if}{:else}<button
            class="button"
            type="button"
            onclick={() => {
              link.id = '';
              link.draft = true;
              link.review = 'draft';
            }}>Create editable draft connection</button
          >{/if}
      </footer>
    </form>
  {:else if store.dialog === 'promise' && store.promiseDraft}{@const p = store.promiseDraft}
    <form
      onsubmit={(e) => {
        e.preventDefault();
        if (store.run({ type: 'promise', promise: p })) close();
      }}
    >
      <label class="n-field"
        >Promise description<input
          aria-label="Promise description"
          required
          bind:value={p.description}
        /></label
      >
      <div class="n-form-row">
        <label class="n-field"
          >Setup<select aria-label="Promise setup" bind:value={p.setupId}
            >{#each store.ordered as b}<option value={b.id}>{b.title}</option>{/each}</select
          ></label
        ><label class="n-field"
          >Payoff<select
            aria-label="Promise payoff"
            value={p.payoffId ?? ''}
            onchange={(e) => (p.payoffId = e.currentTarget.value || null)}
            ><option value="">No payoff assigned</option>{#each store.ordered as b}<option
                value={b.id}>{b.title}</option
              >{/each}</select
          ></label
        >
      </div>
      <label class="n-field"
        >Expected resolution<input
          aria-label="Expected resolution"
          bind:value={p.expected}
        /></label
      ><label class="n-field"
        >Planned resolution<textarea aria-label="Planned resolution" bind:value={p.planned}
        ></textarea></label
      ><label class="n-field"
        >Status<select aria-label="Promise status" bind:value={p.status}
          >{#each ['proposed', 'active', 'resolved', 'unresolved', 'needs_review', 'intentionally_open'] as status}<option
              value={status as PromiseStatus}>{label(status)}</option
            >{/each}</select
        ></label
      ><label class="n-field"
        >Review notes<textarea aria-label="Promise review notes" bind:value={p.notes}
        ></textarea></label
      ><label class="n-field"
        >Nonlinear structure exception<textarea
          aria-label="Nonlinear exception"
          placeholder="Explain why a payoff intentionally precedes its setup"
          bind:value={p.exception}></textarea></label
      >
      <details>
        <summary>Supporting references ({p.anchorIds.length})</summary>{#each p.anchorIds as id}<p>
            <code>{store.data.anchors.find((a) => a.id === id)?.targetId ?? 'Unavailable'}</code>
          </p>{/each}
      </details>
      <p class="n-muted">
        Saving reconfirms setup revision {store.data.beats.find((b) => b.id === p.setupId)
          ?.revision}. Open promises are valid when their editorial intention is documented.
      </p>
      <button class="button primary" type="submit">Save promise review</button>
    </form>
  {:else if store.dialog === 'proposal'}
    {#if store.proposal && preview}{@const p = store.proposal}
      <span class="n-badge">{p.origin} · {p.review} · based on r{p.baseRevision}</span>
      <h3>{p.title}</h3>
      <p>{p.rationale}</p>
      <p><strong>Expected change:</strong> {p.impact}</p>
      <div class="n-compare">
        <section>
          <h4>Current · r{store.data.revision}</h4>
          {#each p.beatIds as id}<p>
              {store.data.beats.find((b) => b.id === id)?.title} · {store.data.beats.find(
                (b) => b.id === id,
              )?.review}
              <small class="n-purpose-preview"
                >{store.data.beats.find((b) => b.id === id)?.purpose}</small
              >
            </p>{/each}
          <p>
            {store.data.chapterOrder
              .map((id) => store.data.chapters.find((c) => c.id === id)?.title)
              .join(' → ')}
          </p>
        </section>
        <section>
          <h4>Proposal preview · unapplied</h4>
          {#each p.beatIds as id}<p>
              {preview.beats.find((b) => b.id === id)?.title} · {preview.beats.find(
                (b) => b.id === id,
              )?.review}
              <small class="n-purpose-preview"
                >{preview.beats.find((b) => b.id === id)?.purpose}</small
              >
            </p>{/each}
          <p>
            {preview.chapterOrder
              .map((id) => preview.chapters.find((c) => c.id === id)?.title)
              .join(' → ')}
          </p>
        </section>
      </div>
      <p>
        Review findings: {store.findings.length} → {validate(preview).length}. Source anchors
        unchanged.
      </p>
      <details>
        <summary>Supporting references ({p.anchorIds.length})</summary
        >{#each p.anchorIds as id}{@const a = store.data.anchors.find((a) => a.id === id)}
          <p>
            {a?.label} · <code>{a?.targetId ?? 'Missing'}</code> · {resolveAnchor(a, store.data)
              .status}
          </p>{/each}
      </details>
      {#if p.review === 'proposed'}{#if proposalStale(store.data, p)}<p class="n-warning">
            This proposal is stale. Refresh it against the current revision, then review the updated
            preview.
          </p>
          <button class="button" onclick={() => store.run({ type: 'refresh_proposal', id: p.id })}
            >Refresh proposal for review</button
          >{/if}<label class="n-field"
          >Review rationale<textarea aria-label="Proposal review rationale" bind:value={store.note}
          ></textarea></label
        >
        <div class="n-actions">
          <button
            class="button primary"
            disabled={proposalStale(store.data, p) || !store.note.trim()}
            onclick={() => {
              if (store.run({ type: 'decide', id: p.id, decision: 'approved', note: store.note }))
                close();
            }}>Approve local change</button
          ><button
            class="button"
            disabled={!store.note.trim()}
            onclick={() => {
              if (store.run({ type: 'decide', id: p.id, decision: 'rejected', note: store.note }))
                close();
            }}>Reject proposal</button
          >
        </div>{:else}<p class="n-muted">Decision: {p.reviewNote}</p>{/if}
    {:else}<form
        onsubmit={(e) => {
          e.preventDefault();
          store.createProposal();
        }}
      >
        <label class="n-field"
          >Proposed beat title<input
            aria-label="Proposed beat title"
            required
            bind:value={store.proposalTitle}
          /></label
        ><label class="n-field"
          >Proposed editorial purpose<textarea
            aria-label="Proposed editorial purpose"
            bind:value={store.proposalPurpose}></textarea></label
        ><label class="n-field"
          >Rationale<textarea
            aria-label="New proposal rationale"
            required
            bind:value={store.proposalReason}></textarea></label
        >
        <p class="n-muted">
          Creates a pending proposal for {store.beat?.id}. The beat is unchanged until approval.
        </p>
        <button type="submit" class="button primary">Create draft proposal</button>
      </form>{/if}
  {:else if store.dialog === 'handoff' && store.handoff}
    <h3>{store.handoff.destination} · preview only</h3>
    <p>
      Captured narrative r{store.handoff.narrativeRevision}, {store.handoff.beatIds.length} beats and
      {store.handoff.sourceAnchors.length} provenance locators.
    </p>
    <p class="n-warning">
      {store.handoff.warnings.length} unresolved review findings are included in this preview.
    </p>
    <p class="n-muted">No Script, Storyboard, Studio, or source record is created or modified.</p>
    <pre data-handoff>{JSON.stringify(store.handoff, null, 2)}</pre>
  {:else if store.dialog === 'history'}
    <h3>Structural Readiness · {store.ready.complete}/{store.ready.total} gates</h3>
    <p class="n-muted">Each gate is a boolean check, not a quality or audience forecast.</p>
    <ul>
      {#each store.ready.checks as check}<li>{check.pass ? '✓' : '○'} {check.name}</li>{/each}
    </ul>
    <button class="button" onclick={() => store.run({ type: 'structure_review' })}
      >Approve structure after review</button
    >
    <h3>Local revisions</h3>
    <div class="n-card-list">
      {#each store.data.revisions.toReversed() as event}<p>
          r{event.number} · {event.action} <small>{event.affectedIds.join(', ')}</small>
        </p>{/each}
    </div>
    <p class="n-muted">
      Undo/Redo restores complete local drafts. Reload resets this in-memory session.
    </p>
  {:else if store.dialog === 'remove'}
    <p>
      Remove “{store.beat?.title}” from this local narrative draft? Source records are retained.
      Undo can restore the beat.
    </p>
    <button
      class="button n-danger"
      onclick={() => {
        if (store.beat && store.run({ type: 'remove', id: store.beat.id, confirmed: true }))
          close();
      }}>Confirm remove draft</button
    >
  {/if}
</dialog>
