<script lang="ts">
  import { ArrowRight, Calendar, ClipboardCheck, Plus, Radio, Send, X } from 'lucide-svelte';
  import type {
    AttentionCategory,
    HomeAttentionItem,
    HomeFollowUpNote,
    HomeSnoozeEntry,
  } from '$lib/workspaces/home-command-center';
  import type { Workspace } from '$lib/workspaces/catalog';

  let {
    items,
    suppressedItems,
    workspaces,
    snoozes,
    followUpNotes,
    onacknowledge,
    onsnoozetomorrow,
    onsnoozeonrevision,
    onunsnooze,
    onbatchacknowledge,
    onbatchsnoozetomorrow,
    onsavenote,
    onpromotesignal,
  }: {
    items: readonly HomeAttentionItem[];
    suppressedItems: readonly HomeAttentionItem[];
    workspaces: readonly Workspace[];
    snoozes: Readonly<Record<string, HomeSnoozeEntry>>;
    followUpNotes: Readonly<Record<string, HomeFollowUpNote>>;
    onacknowledge: (item: HomeAttentionItem) => void;
    onsnoozetomorrow: (item: HomeAttentionItem) => void;
    onsnoozeonrevision: (item: HomeAttentionItem) => void;
    onunsnooze: (itemId: string) => void;
    onbatchacknowledge: (selected: readonly HomeAttentionItem[]) => void;
    onbatchsnoozetomorrow: (selected: readonly HomeAttentionItem[]) => void;
    onsavenote: (item: HomeAttentionItem, label: string, note: string) => void;
    onpromotesignal: (workspaceId: string, signalId: string) => void;
  } = $props();

  let categoryFilter = $state<'all' | AttentionCategory>('all');
  let workspaceFilter = $state('');
  let hideNoise = $state(false);
  let showSuppressed = $state(false);
  let selectedIds = $state<string[]>([]);
  let pendingBatch = $state<'ack' | 'snooze' | null>(null);
  let noteDraft = $state<{ item: HomeAttentionItem; label: string; note: string } | null>(null);

  let filtered = $derived(
    items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (workspaceFilter && item.workspaceId !== workspaceFilter) return false;
      // Never hide hard blockers via the optional noise filter
      if (hideNoise && !item.isSignal && !item.isHardBlocker) return false;
      return true;
    }),
  );

  let noiseHiddenCount = $derived(
    hideNoise
      ? items.filter(
          (item) =>
            (categoryFilter === 'all' || item.category === categoryFilter) &&
            (!workspaceFilter || item.workspaceId === workspaceFilter) &&
            !item.isSignal &&
            !item.isHardBlocker,
        ).length
      : 0,
  );

  // Revalidate selection whenever filtered items change so stale IDs cannot be batch-acted on
  let validSelectedItems = $derived(filtered.filter((item) => selectedIds.includes(item.id)));
  let eligibleBatchItems = $derived(validSelectedItems.filter((item) => !item.isHardBlocker));
  let blockedBatchCount = $derived(validSelectedItems.length - eligibleBatchItems.length);

  function toggleSelect(id: string) {
    selectedIds = selectedIds.includes(id)
      ? selectedIds.filter((k) => k !== id)
      : [...selectedIds, id];
    pendingBatch = null;
  }

  function confirmBatch() {
    if (!pendingBatch || eligibleBatchItems.length === 0) return;
    if (pendingBatch === 'ack') onbatchacknowledge(eligibleBatchItems);
    else onbatchsnoozetomorrow(eligibleBatchItems);
    selectedIds = [];
    pendingBatch = null;
  }

  function submitNote() {
    if (!noteDraft || !noteDraft.label.trim() || !noteDraft.note.trim()) return;
    onsavenote(noteDraft.item, noteDraft.label.trim(), noteDraft.note.trim());
    noteDraft = null;
  }

  function formatAge(item: HomeAttentionItem): string {
    if (item.ageHours === null) return 'age unknown';
    const base =
      item.ageHours >= 24
        ? `waiting ${Math.floor(item.ageHours / 24)}d`
        : `waiting ${Math.round(item.ageHours)}h`;
    return item.slaHours !== null ? `${base} / SLA ${item.slaHours}h` : base;
  }
</script>

<section class="vp-panel vp-panel-body" aria-label="Unified Decision Queue">
  <div class="vp-head">
    <h2>Decision Queue &amp; Signal Inbox</h2>
    <span class="vp-chip tabular"
      >{filtered.length} visible · {suppressedItems.length} suppressed</span
    >
  </div>

  <div class="dq-controls">
    <div class="vp-filter-bar" role="group" aria-label="Decision category filter">
      {#each [{ id: 'all', label: 'All' }, { id: 'approval', label: 'Approvals' }, { id: 'release', label: 'Release / Handoff' }, { id: 'review', label: 'Reviews' }, { id: 'conflict', label: 'Conflicts' }, { id: 'permission', label: 'Permissions' }, { id: 'signal', label: 'Signals' }, { id: 'lifecycle', label: 'Lifecycle' }] as f (f.id)}
        <button
          type="button"
          class="vp-filter-pill"
          class:active={categoryFilter === f.id}
          aria-pressed={categoryFilter === f.id}
          onclick={() => (categoryFilter = f.id as 'all' | AttentionCategory)}
        >
          {f.label}
        </button>
      {/each}
    </div>

    <div class="dq-secondary-filters">
      <label class="dq-select-label">
        Workspace
        <select aria-label="Filter queue by workspace" bind:value={workspaceFilter}>
          <option value="">All active workspaces</option>
          {#each workspaces as ws (ws.workspaceId)}
            <option value={ws.workspaceId}>{ws.name}</option>
          {/each}
        </select>
      </label>

      <button
        type="button"
        class="vp-filter-pill"
        class:active={hideNoise}
        aria-pressed={hideNoise}
        onclick={() => (hideNoise = !hideNoise)}
      >
        {hideNoise ? `Noise hidden (${noiseHiddenCount})` : 'Hide low-signal noise'}
      </button>

      {#if suppressedItems.length > 0}
        <button
          type="button"
          class="vp-filter-pill"
          class:active={showSuppressed}
          aria-expanded={showSuppressed}
          onclick={() => (showSuppressed = !showSuppressed)}
        >
          {showSuppressed ? 'Hide' : 'Show'} snoozed/acked ({suppressedItems.length})
        </button>
      {/if}
    </div>
  </div>

  {#if validSelectedItems.length > 0}
    <div class="dq-batch-bar" role="region" aria-label="Batch queue actions">
      <span class="vp-chip">{validSelectedItems.length} selected</span>
      <button
        type="button"
        class="vp-secondary"
        disabled={eligibleBatchItems.length === 0}
        onclick={() => (pendingBatch = 'ack')}
      >
        <ClipboardCheck size={14} /><span>Preview batch acknowledge</span>
      </button>
      <button
        type="button"
        class="vp-secondary"
        disabled={eligibleBatchItems.length === 0}
        onclick={() => (pendingBatch = 'snooze')}
      >
        <Calendar size={14} /><span>Preview batch snooze (24h)</span>
      </button>
      <button
        type="button"
        class="vp-icon-btn"
        aria-label="Clear selection"
        onclick={() => {
          selectedIds = [];
          pendingBatch = null;
        }}
      >
        <X size={14} />
      </button>
    </div>

    {#if pendingBatch}
      <div class="vp-banner" role="status">
        <span>
          <strong
            >Batch preview ({pendingBatch === 'ack'
              ? 'Acknowledge'
              : 'Snooze until tomorrow'}):</strong
          >
          Will update visibility for {eligibleBatchItems.length} non-blocking item(s) in this session
          only.
          {#if blockedBatchCount > 0}
            {blockedBatchCount} hard blocker(s) excluded (cannot be batch-dismissed).
          {/if}
          Never executes approvals or publishing.
        </span>
        <div class="vp-actions">
          <button type="button" class="vp-primary" onclick={confirmBatch}>Confirm batch</button>
          <button type="button" class="vp-secondary" onclick={() => (pendingBatch = null)}
            >Cancel</button
          >
        </div>
      </div>
    {/if}
  {/if}

  {#if filtered.length}
    <div class="dq-list" role="list" aria-label="Decision queue items">
      {#each filtered as item (item.id)}
        {@const note = followUpNotes[item.id]}
        <div class="vp-row dq-row" role="listitem">
          <input
            type="checkbox"
            aria-label={`Select ${item.title}`}
            checked={selectedIds.includes(item.id)}
            onchange={() => toggleSelect(item.id)}
          />
          <span
            class="vp-chip health-chip"
            data-health={item.severity === 'info' ? 'unknown' : item.severity}
          >
            {item.category}
          </span>
          <span class="vp-grow">
            <strong dir="auto">{item.title}</strong>
            <small dir="auto" class="dq-meta">
              {item.detail} · <span class="tabular">{formatAge(item)}</span> · Owner: {item.sourceOwner}
              {#if item.isHardBlocker}
                · <strong>Hard blocker</strong>{/if}
              {#if note}
                · Local follow-up note ({note.label}): {note.note}
              {/if}
            </small>
          </span>

          <div class="vp-actions dq-item-actions">
            {#if item.promoteSignalId}
              <button
                type="button"
                class="vp-secondary"
                onclick={() => onpromotesignal(item.workspaceId, item.promoteSignalId!)}
              >
                <Plus size={14} /><span>Promote…</span>
              </button>
            {:else}
              <a class="vp-secondary" href={item.href}>
                <span>{item.actionLabel}</span>
                <ArrowRight size={14} />
              </a>
            {/if}

            <button
              type="button"
              class="vp-icon-btn"
              title="Snooze visibility until tomorrow (session only)"
              aria-label={`Snooze ${item.title} until tomorrow`}
              onclick={() => onsnoozetomorrow(item)}
            >
              <Calendar size={14} />
            </button>
            <button
              type="button"
              class="vp-icon-btn"
              title="Snooze visibility until workspace revision changes (session only)"
              aria-label={`Snooze ${item.title} until revision changes`}
              onclick={() => onsnoozeonrevision(item)}
            >
              <Radio size={14} />
            </button>
            <button
              type="button"
              class="vp-icon-btn"
              title="Add local follow-up note (does not transfer authority)"
              aria-label={`Add follow-up note for ${item.title}`}
              onclick={() =>
                (noteDraft = {
                  item,
                  label: note?.label ?? '',
                  note: note?.note ?? '',
                })}
            >
              <Send size={14} />
            </button>
            {#if !item.isHardBlocker}
              <button
                type="button"
                class="vp-icon-btn"
                title="Acknowledge locally (visibility only)"
                aria-label={`Acknowledge ${item.title}`}
                onclick={() => onacknowledge(item)}
              >
                <X size={14} />
              </button>
            {/if}
          </div>
        </div>

        {#if noteDraft?.item.id === item.id}
          <div class="vp-banner dq-note-form">
            <span class="dq-note-fields">
              <input
                aria-label="Follow-up owner or tag"
                placeholder="Follow-up tag (local note only)…"
                bind:value={noteDraft.label}
              />
              <input
                aria-label="Follow-up note"
                placeholder="Reminder / next check…"
                bind:value={noteDraft.note}
              />
              <button type="button" class="vp-secondary" onclick={submitNote}
                >Save local note</button
              >
              <button
                type="button"
                class="vp-icon-btn"
                aria-label="Cancel follow-up note"
                onclick={() => (noteDraft = null)}
              >
                <X size={14} />
              </button>
            </span>
          </div>
        {/if}
      {/each}
    </div>
  {:else}
    <p class="vp-empty">
      No matching items in the visible queue.
      {#if noiseHiddenCount > 0}
        ({noiseHiddenCount} low-signal notice(s) hidden by your filter.)
      {/if}
    </p>
  {/if}

  {#if showSuppressed && suppressedItems.length > 0}
    <div class="dq-suppressed" aria-label="Suppressed queue items">
      <h3>Snoozed or acknowledged in this session ({suppressedItems.length})</h3>
      {#each suppressedItems as item (item.id)}
        {@const snz = snoozes[item.id]}
        <div class="vp-row">
          <span class="vp-chip">{snz ? 'Snoozed' : 'Acknowledged'}</span>
          <span class="vp-grow">
            <strong dir="auto">{item.title}</strong>
            <small dir="auto">
              {item.workspaceName}
              {#if snz?.untilIso}
                · until {snz.untilIso.slice(0, 16).replace('T', ' ')} UTC{/if}
              {#if snz?.revisionAtSnooze !== undefined}
                · until r{snz.revisionAtSnooze} changes{/if}
            </small>
          </span>
          {#if snz}
            <button type="button" class="vp-secondary" onclick={() => onunsnooze(item.id)}>
              Restore
            </button>
          {/if}
          <a class="vp-secondary" href={item.href}>Open</a>
        </div>
      {/each}
    </div>
  {/if}

  <p class="vp-note">
    Decisions and approvals execute only in their canonical owner modules (Governance, Calendar,
    Channels, Publishing, Workspace). Snooze and follow-up notes are session-only presentation
    metadata and never suppress hard validation blockers at owner handoff.
  </p>
</section>

<style>
  .dq-controls {
    display: grid;
    gap: 8px;
    margin-bottom: 12px;
  }
  .dq-secondary-filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .dq-select-label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--vp-sub);
  }
  .dq-select-label select {
    padding: 4px 8px;
    border-radius: 6px;
    border: 1px solid var(--vp-hair);
    background: var(--bg-elevated, #10242e);
    color: var(--text-primary);
    font-size: 12px;
  }
  .dq-batch-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
  }
  .dq-row {
    align-items: center;
  }
  .dq-meta {
    display: block;
    color: var(--vp-sub);
  }
  .dq-item-actions {
    flex-shrink: 0;
  }
  .dq-note-form {
    margin: 6px 0;
  }
  .dq-note-fields {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  .dq-note-fields input {
    padding: 5px 8px;
    border-radius: 6px;
    border: 1px solid var(--vp-hair);
    background: var(--bg-elevated, #10242e);
    color: var(--text-primary);
    font-size: 12px;
  }
  .dq-suppressed {
    border-top: 1px solid var(--vp-hair);
    margin-top: 12px;
    padding-top: 12px;
    opacity: 0.86;
  }
  .dq-suppressed h3 {
    font-size: 13px;
    margin: 0 0 8px;
  }
  .tabular {
    font-variant-numeric: tabular-nums;
  }
</style>
