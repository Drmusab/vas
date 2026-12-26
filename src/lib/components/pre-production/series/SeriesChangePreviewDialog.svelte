<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { entityFor, previewChangeImpact } from '$lib/series/domain';
  import type {
    ChangeImpact,
    ChangeProposal,
    ImpactEpisodeDetail,
    SeriesEntityKind,
  } from '$lib/series/models';
  import type { DraftChangePreview, SeriesStore } from '$lib/series/series.state.svelte';

  let {
    store,
    draft,
    proposal,
    impactOnly,
    onclose,
  }: {
    store: SeriesStore;
    draft?: DraftChangePreview | null;
    proposal?: ChangeProposal;
    impactOnly?: ChangeImpact;
    onclose: () => void;
  } = $props();

  let dialog: HTMLDialogElement;
  let error = $state('');
  let previousFocus: HTMLElement | null = null;

  let mode = $derived<'draft' | 'proposal' | 'impact'>(
    draft ? 'draft' : proposal ? 'proposal' : 'impact',
  );
  let targetKind = $derived<SeriesEntityKind>(
    draft?.kind ?? proposal?.targetKind ?? impactOnly!.targetKind,
  );
  let targetId = $derived(draft?.targetId ?? proposal?.targetId ?? impactOnly!.targetId);
  let currentEntity = $derived(entityFor(store.data, targetKind, targetId));
  let activeImpact = $derived.by(() => {
    const base = draft?.impact ?? proposal?.impact ?? impactOnly!;
    if (base.episodeDetails?.length) return base;
    try {
      return previewChangeImpact(store.data, base.targetKind, base.targetId, store.research);
    } catch {
      return base;
    }
  });
  let freshness = $derived(proposal ? store.proposalFreshness(proposal.id) : null);
  let stale = $derived(
    mode === 'proposal' && proposal?.status !== 'applied'
      ? Boolean(freshness?.stale)
      : mode === 'draft' && draft
        ? !currentEntity || currentEntity.revision !== draft.baseRevision
        : false,
  );

  let groupedBySeason = $derived.by(() => {
    const details: ImpactEpisodeDetail[] =
      activeImpact.episodeDetails ??
      activeImpact.episodeIds.map((epId) => {
        const ep = store.data.episodes.find((e) => e.id === epId);
        return {
          episodeId: epId,
          seasonId: ep?.seasonId ?? '',
          relation: epId === targetId ? 'target' : 'direct',
          protectedLocked: activeImpact.lockedEpisodeIds.includes(epId),
          reasonPath: epId === targetId ? 'Direct edit target' : 'Linked affected episode',
          viaIds: [epId],
        };
      });
    const groups = new Map<
      string,
      { seasonId: string; seasonTitle: string; order: number; items: ImpactEpisodeDetail[] }
    >();
    for (const item of details) {
      const season = store.data.seasons.find((s) => s.id === item.seasonId);
      const key = item.seasonId || 'unscoped';
      let group = groups.get(key);
      if (!group) {
        group = {
          seasonId: key,
          seasonTitle: season?.title ?? 'Season',
          order: season?.order ?? 99,
          items: [],
        };
        groups.set(key, group);
      }
      group.items.push(item);
    }
    return [...groups.values()].toSorted((a, b) => a.order - b.order);
  });

  let directCount = $derived(
    (activeImpact.episodeDetails ?? []).filter(
      (item) => item.relation === 'target' || item.relation === 'direct',
    ).length ||
      activeImpact.directEpisodeIds?.length ||
      activeImpact.episodeIds.length,
  );
  let downstreamCount = $derived(
    (activeImpact.episodeDetails ?? []).filter((item) => item.relation === 'downstream').length ||
      activeImpact.downstreamEpisodeIds?.length ||
      0,
  );
  let linkedSources = $derived(
    activeImpact.researchReferenceIds
      .map((refId) => {
        const ref = store.data.researchReferences.find((r) => r.id === refId);
        if (!ref) return null;
        const inspected = store.researchAdapter.inspect(ref);
        return { ref, inspected };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item)),
  );

  function formatValue(val: unknown): string {
    if (val === null || val === undefined || val === '') return '— (empty)';
    if (Array.isArray(val)) return val.length ? val.join('\n') : '— (none)';
    return String(val);
  }

  function episodeTitle(epId: string): string {
    const ep = store.data.episodes.find((e) => e.id === epId);
    return ep ? `EP${String(ep.order).padStart(2, '0')} · ${ep.title}` : epId;
  }

  function relationLabel(relation: ImpactEpisodeDetail['relation']): string {
    if (relation === 'target') return 'Edited object';
    if (relation === 'direct') return 'Direct reference / downstream';
    return 'Indirect downstream';
  }

  function closeModal() {
    onclose();
    previousFocus?.focus({ preventScroll: true });
  }

  function handleCancel() {
    if (mode === 'draft') store.cancelDraftPreview();
    closeModal();
  }

  function handleSubmitDraft() {
    const id = store.submitDraftPreview();
    if (!id) error = store.notice;
    else error = '';
  }

  function handleReview(decision: 'approved' | 'rejected') {
    if (!proposal) return;
    error = store.reviewProposal(proposal.id, decision) ? '' : store.notice;
  }

  function handleApply() {
    if (!proposal) return;
    error = store.applyProposal(proposal.id) ? '' : store.notice;
  }

  function handleFreshReview() {
    if (!proposal) return;
    const freshId = store.reproposeFresh(proposal.id);
    if (!freshId) error = store.notice;
    else error = '';
  }

  function jump(kind: 'episode' | 'canon' | 'thread', id: string) {
    const label = draft?.summary ?? proposal?.summary ?? `${targetKind} ${targetId} impact`;
    store.jumpFromPreview({ kind, id }, label);
  }

  onMount(() => {
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (dialog && !dialog.open) dialog.showModal();
  });

  onDestroy(() => {
    if (dialog?.open) dialog.close();
  });
</script>

<dialog
  bind:this={dialog}
  class="ss-dialog change-preview-dialog"
  oncancel={(e) => {
    e.preventDefault();
    handleCancel();
  }}
  aria-labelledby="series-proposal-title"
>
  <header>
    <div>
      <span class="eyebrow">
        {#if mode === 'draft'}
          CHANGE PREVIEW · NOT YET SUBMITTED
        {:else if mode === 'proposal'}
          REVIEWED EDITORIAL CHANGE · LOCAL
        {:else}
          EXPLAINABLE CHANGE IMPACT · READ-ONLY
        {/if}
      </span>
      <h2 id="series-proposal-title" dir="auto">
        {draft?.summary ?? proposal?.summary ?? `Impact preview · ${targetKind}`}
      </h2>
    </div>
    <button
      class="icon-button"
      aria-label={mode === 'impact' ? 'Close change impact' : 'Close Series proposal'}
      onclick={handleCancel}
    >
      <Icon name="x" size={18} />
    </button>
  </header>

  <div class="preview-meta">
    {#if mode === 'draft' && draft}
      <span class="ss-status proposed">draft preview</span>
      <span
        ><code class="ss-id">{draft.kind}:{draft.targetId}</code> · base r{draft.baseRevision}</span
      >
      <span>Author: {draft.actor}</span>
    {:else if mode === 'proposal' && proposal}
      <span class="ss-status {proposal.status}">{proposal.status}</span>
      <span>
        <strong>{proposal.targetKind}</strong> · <code class="ss-id">{proposal.targetId}</code> ·
        base revision {proposal.baseRevision}
      </span>
      <span>Author: {proposal.actor}</span>
    {:else}
      <span class="ss-status {activeImpact.approvalState}">{activeImpact.approvalState}</span>
      <span><code class="ss-id">{targetKind}:{targetId}</code></span>
    {/if}
  </div>

  {#if draft?.rationale || proposal?.rationale}
    <p class="preview-rationale" dir="auto">
      <strong>Reason:</strong>
      {draft?.rationale ?? proposal?.rationale}
    </p>
  {/if}

  {#if stale && freshness && proposal && proposal.status !== 'applied'}
    <section class="ss-warning-card blocking" role="alert" aria-label="Stale review differences">
      <strong>Fresh review required — the target or its consequences changed</strong>
      <p>
        Approval and application are blocked until you review the updated diff against current
        relationships and Research snapshots.
      </p>
      <ul>
        {#each freshness.reasons as reason, idx (idx)}
          <li>{reason}</li>
        {/each}
      </ul>
      {#if freshness.addedEpisodeIds.length || freshness.removedEpisodeIds.length}
        <p class="stale-diff-line">
          {#if freshness.addedEpisodeIds.length}
            Added affected episodes: {freshness.addedEpisodeIds.map(episodeTitle).join(', ')}.
          {/if}
          {#if freshness.removedEpisodeIds.length}
            No longer affected: {freshness.removedEpisodeIds.map(episodeTitle).join(', ')}.
          {/if}
        </p>
      {/if}
      {#if freshness.changedResearchVersions.length}
        <div class="ss-table-scroll">
          <table class="ss-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Reviewed version</th>
                <th>Current version</th>
              </tr>
            </thead>
            <tbody>
              {#each freshness.changedResearchVersions as ch (ch.referenceId)}
                <tr>
                  <td><code class="ss-id">{ch.referenceId}</code> ({ch.sourceId})</td>
                  <td>
                    snapshot <code class="ss-id">{ch.beforeSnapshot}</code> · claim r{ch.beforeClaimRev ??
                      '—'} · {ch.beforeIssues} issues
                  </td>
                  <td>
                    snapshot <code class="ss-id">{ch.afterSnapshot ?? 'missing'}</code> · claim r{ch.afterClaimRev ??
                      '—'} · {ch.afterIssues} issues
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
      <div class="ss-actions">
        <button class="button primary" onclick={handleFreshReview}>
          Start fresh review against current state
        </button>
      </div>
    </section>
  {/if}

  {#if draft || proposal}
    {@const patchEntries = Object.entries(draft?.changes ?? proposal?.changes ?? {})}
    <h3>
      Review the exact changes ({patchEntries.length} field{patchEntries.length === 1 ? '' : 's'})
    </h3>
    <div class="ss-table-scroll">
      <table class="ss-table diff-table">
        <thead>
          <tr>
            <th>Field</th>
            <th>Current value (r{currentEntity?.revision ?? '—'})</th>
            <th>Proposed value</th>
          </tr>
        </thead>
        <tbody>
          {#each patchEntries as [key, value] (key)}
            <tr>
              <th>{key}</th>
              <td>
                <div class="diff-cell before" dir="auto">
                  {formatValue(currentEntity ? Reflect.get(currentEntity, key) : null)}
                </div>
              </td>
              <td>
                <div class="diff-cell after" dir="auto">{formatValue(value)}</div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}

  <h3>Affected scope &amp; reason paths</h3>
  <div class="impact-summary-strip">
    <span>
      <strong>{activeImpact.episodeIds.length}</strong> total episodes
      {#if groupedBySeason.length > 1}
        ({groupedBySeason.map((g) => g.items.length).join(' + ')} across {groupedBySeason.length} seasons)
      {/if}
    </span>
    <span><strong>{directCount}</strong> direct</span>
    <span><strong>{downstreamCount}</strong> downstream</span>
    {#if activeImpact.lockedEpisodeIds.length}
      <span class="ss-protected">
        Includes {activeImpact.lockedEpisodeIds.length} protected (locked) — overlapping subset
      </span>
    {/if}
    <span><strong>{activeImpact.threadIds.length}</strong> threads</span>
    <span><strong>{activeImpact.canonEntryIds.length}</strong> canon</span>
    <span><strong>{activeImpact.researchReferenceIds.length}</strong> sources</span>
  </div>

  <div class="season-impact-groups">
    {#each groupedBySeason as group (group.seasonId)}
      <section class="season-impact-group">
        <header>
          <h4>{group.seasonTitle}</h4>
          <small>
            {group.items.length} episode{group.items.length === 1 ? '' : 's'}
            {#if group.items.some((item) => item.protectedLocked)}
              · includes {group.items.filter((item) => item.protectedLocked).length} protected
            {/if}
          </small>
        </header>
        <ul class="impact-rows">
          {#each group.items as item (item.episodeId)}
            <li class:is-protected={item.protectedLocked}>
              <button
                type="button"
                class="impact-row-btn"
                onclick={() => jump('episode', item.episodeId)}
              >
                <span class="impact-row-head">
                  <strong dir="auto">{episodeTitle(item.episodeId)}</strong>
                  <span class="tag">{relationLabel(item.relation)}</span>
                  {#if item.protectedLocked}
                    <span class="ss-protected">Protected · locked (preserved)</span>
                  {/if}
                </span>
                <small>{item.reasonPath}</small>
                <span class="impact-row-link">
                  Inspect episode (retains return to draft) <Icon name="right" size={12} />
                </span>
              </button>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  </div>

  {#if activeImpact.canonEntryIds.length || activeImpact.threadIds.length}
    <div class="linked-jump-strips">
      {#if activeImpact.canonEntryIds.length}
        <div>
          <h4>Linked definitions &amp; rules</h4>
          <div class="ss-actions">
            {#each activeImpact.canonEntryIds as cId (cId)}
              {@const entry = store.data.canon.find((c) => c.id === cId)}
              <button type="button" class="button" onclick={() => jump('canon', cId)}>
                {entry?.title ?? cId}
              </button>
            {/each}
          </div>
        </div>
      {/if}
      {#if activeImpact.threadIds.length}
        <div>
          <h4>Linked narrative threads</h4>
          <div class="ss-actions">
            {#each activeImpact.threadIds as tId (tId)}
              {@const th = store.data.threads.find((t) => t.id === tId)}
              <button type="button" class="button" onclick={() => jump('thread', tId)}>
                {th?.title ?? tId}
              </button>
            {/each}
          </div>
        </div>
      {/if}
    </div>
  {/if}

  {#if linkedSources.length}
    <h3>Linked Research Lab sources (read-only)</h3>
    <ul class="source-list">
      {#each linkedSources as item (item.ref.id)}
        <li>
          <span>
            <strong>{item.inspected.source?.title ?? item.ref.sourceId}</strong>
            <code class="ss-id">{item.ref.sourceSnapshotId}</code>
            {#if item.inspected.stale}
              <span class="ss-status warning">Stale snapshot</span>
            {:else if item.inspected.issues.length}
              <span class="ss-status blocking">{item.inspected.issues.length} review issue(s)</span>
            {:else}
              <span class="ss-status approved">Current</span>
            {/if}
          </span>
          <button
            type="button"
            class="text-button"
            onclick={() => {
              closeModal();
              store.inspectReference(item.ref.id);
            }}
          >
            Inspect source <Icon name="right" size={12} />
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  <p class="ss-flag">
    Preview, submission, human approval and application are distinct actions. Applying creates a new
    revision and flags affected episodes for review without rewriting locked content or Script text.
  </p>

  <footer>
    {#if mode === 'draft'}
      <button type="button" class="button" onclick={handleCancel}>Cancel preview</button>
      <button type="button" class="button primary" disabled={stale} onclick={handleSubmitDraft}>
        Submit proposal for review
      </button>
    {:else if mode === 'proposal' && proposal}
      <button type="button" class="button" onclick={closeModal}>Close</button>
      <button
        type="button"
        class="button"
        disabled={proposal.status !== 'pending'}
        onclick={() => handleReview('rejected')}
      >
        Reject proposal
      </button>
      <button
        type="button"
        class="button"
        disabled={proposal.status !== 'pending' || stale}
        onclick={() => handleReview('approved')}
      >
        Approve proposal
      </button>
      <button
        type="button"
        class="button primary"
        disabled={proposal.status !== 'approved' || stale}
        onclick={handleApply}
      >
        Apply approved change
      </button>
    {:else}
      <button type="button" class="button" onclick={closeModal}>Close impact preview</button>
    {/if}
  </footer>

  {#if error}
    <p role="alert" class="ss-flag">{error}</p>
  {/if}
</dialog>

<style>
  .preview-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    font-size: 11px;
    color: var(--muted);
    margin: 6px 0 10px;
  }
  .preview-rationale {
    font-size: 12px;
    color: #c5d9e0;
    margin: 6px 0 12px;
  }
  .diff-table th {
    width: 150px;
  }
  .diff-cell {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-size: 11px;
    line-height: 1.6;
    padding: 8px 10px;
    border-radius: 6px;
    border: 1px solid var(--border);
  }
  .diff-cell.before {
    background: #141f27;
    color: #9cb3be;
  }
  .diff-cell.after {
    background: #122a29;
    border-color: #36685f;
    color: #d6f0ea;
  }
  .impact-summary-strip {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 14px;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: #0d1c25;
    font-size: 11px;
    color: var(--muted);
    margin-bottom: 12px;
  }
  .impact-summary-strip strong {
    color: var(--text);
  }
  .season-impact-groups {
    display: grid;
    gap: 10px;
  }
  .season-impact-group {
    border: 1px solid var(--border);
    border-radius: 8px;
    background: #0c1a22;
    padding: 10px 12px;
  }
  .season-impact-group header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }
  .season-impact-group h4 {
    font-size: 11px;
    color: #a6d5cc;
    margin: 0;
  }
  .impact-rows {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 6px;
  }
  .impact-row-btn {
    display: grid;
    gap: 4px;
    width: 100%;
    text-align: start;
    padding: 9px 10px;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: #10222c;
    color: var(--text);
  }
  .impact-row-btn:hover {
    border-color: #4d857b;
    background: #152e38;
  }
  .is-protected .impact-row-btn {
    border-color: var(--ss-lavender-border, #5c4b7b);
    background: #1d1a2c;
  }
  .impact-row-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    font-size: 12px;
  }
  .impact-row-link {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 10px;
    color: #77d4c4;
    margin-top: 2px;
  }
  .linked-jump-strips {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-top: 12px;
  }
  .linked-jump-strips h4 {
    margin: 0 0 6px;
    font-size: 11px;
    color: var(--muted);
  }
  .source-list {
    list-style: none;
    padding: 0;
    margin: 8px 0 12px;
    display: grid;
    gap: 6px;
  }
  .source-list li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 10px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: #0d1c25;
    font-size: 11px;
  }
  .source-list li > span {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .stale-diff-line {
    font-size: 11px;
    color: #e9c2ca;
  }
  @media (max-width: 720px) {
    .linked-jump-strips {
      grid-template-columns: 1fr;
    }
  }
</style>
