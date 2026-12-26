<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { aiSystemWorkspace, ephemeralContexts } from '$lib/ai-system/workspace.svelte';
  import {
    contractAllowsEdits,
    defaultWorkspaceContextPolicy,
    findWorkspace,
    validateWorkspaceContextPolicy,
    type WorkspaceContextPolicy,
  } from '$lib/workspaces/catalog';
  import { workspaceRegistry } from '$lib/workspaces/registry.svelte';
  import { productionSession } from '$lib/integration/session';
  import ContextMemorySummaryHeader from './context-memory/ContextMemorySummaryHeader.svelte';
  import ContextMemoryLeftRail from './context-memory/ContextMemoryLeftRail.svelte';
  import ContextComposerAndRetrievalModes from './context-memory/ContextComposerAndRetrievalModes.svelte';
  import ContextMemoryAndLifecycleModes from './context-memory/ContextMemoryAndLifecycleModes.svelte';
  import ContextTemporalAndOptimizationModes from './context-memory/ContextTemporalAndOptimizationModes.svelte';
  import ContextIntegrityAndContinuityModes from './context-memory/ContextIntegrityAndContinuityModes.svelte';
  import ContextMemoryRightInspector from './context-memory/ContextMemoryRightInspector.svelte';
  import ContextMemoryBottomDock from './context-memory/ContextMemoryBottomDock.svelte';

  const store = aiSystemWorkspace();
  const burn = ephemeralContexts();
  const registry = workspaceRegistry(productionSession());
  let workspace = $derived(findWorkspace(registry.data, store.workspaceId));
  let writable = $derived(
    !store.readOnly &&
      (!store.scopedSession ||
        (!!workspace && contractAllowsEdits(registry.data, workspace.workspaceId))),
  );
  let policy = $state<WorkspaceContextPolicy>({ ...defaultWorkspaceContextPolicy });
  let payload = $state('');
  let notice = $state('');
  let busy = $state(false);
  let runRef = $state('');
  let bindRequest = $state(false);
  let revealed = $state<{ id: string; text: string } | null>(null);
  let clock = $state('');
  const now = () => new Date().toISOString();
  let contexts = $derived(burn.contexts.filter((item) => item.workspaceId === store.workspaceId));
  let scopedAudit = $derived(burn.audit.filter((entry) => entry.workspaceId === store.workspaceId));
  let pendingReviews = $derived(
    clock
      ? burn.engine.pendingReviews(clock).filter((item) => item.workspaceId === store.workspaceId)
      : [],
  );
  let liveRuns = $derived(
    store.scopedRuns.filter(
      (run) =>
        run.workspaceId === store.workspaceId &&
        !['completed', 'failed', 'cancelled'].includes(run.status) &&
        run.agentRevisionRefs.some(
          (ref) =>
            ref.entityId === store.selectedAgentId ||
            ref.revisionId === store.selectedAgentRevision?.id,
        ),
    ),
  );
  let matchingRequest = $derived(
    store.activeV24Request?.workspaceId === store.workspaceId &&
      store.activeV24Request.runRef === (runRef || null) &&
      (store.activeV24Request.agentRevisionRef.startsWith(store.selectedAgentId + '@') ||
        store.activeV24Request.agentRevisionRef === store.selectedAgentRevision?.id)
      ? store.activeV24Request
      : null,
  );
  let scopeKey = $derived(store.workspaceId + ':' + store.selectedAgentId);
  let lastScope = '';
  $effect(() => {
    const key = scopeKey;
    const current = workspace;
    untrack(() => {
      if (lastScope !== key) {
        lastScope = key;
        policy = { ...defaultWorkspaceContextPolicy, ...current?.contextPolicy };
        payload = '';
        revealed = null;
        runRef = '';
        bindRequest = false;
        notice = '';
      }
    });
  });
  $effect(() => {
    if (
      revealed &&
      !contexts.some(
        (item) =>
          item.contextId === revealed?.id &&
          !item.burnedAt &&
          item.agentRef === store.selectedAgentId,
      )
    )
      revealed = null;
  });
  onMount(() => {
    clock = now();
    const timer = window.setInterval(() => {
      clock = now();
    }, 1000);
    return () => window.clearInterval(timer);
  });
  function errorMessage(error: unknown) {
    return error instanceof Error ? error.message : 'Context operation failed.';
  }
  function savePolicy() {
    try {
      if (!writable) throw new Error('Workspace is read-only.');
      validateWorkspaceContextPolicy(policy);
      if (workspace) {
        const previous = workspace.contextPolicy ?? defaultWorkspaceContextPolicy;
        const changed =
          previous.defaultLifetime !== policy.defaultLifetime ||
          previous.ttlMinutes !== policy.ttlMinutes ||
          previous.reviewCadenceDays !== policy.reviewCadenceDays ||
          (previous.persistentJustification ?? '') !==
            (policy.persistentJustification?.trim() ?? '');
        if (!changed && workspace.contextPolicy) {
          notice = 'Workspace policy is already current.';
          return;
        }
        registry.dispatch({
          type: 'setWorkspaceContextPolicy',
          workspaceId: workspace.workspaceId,
          expected: workspace.revision,
          policy: { ...policy },
        });
        if (changed) burn.engine.burnForWorkspace(workspace.workspaceId, 'policy-change', now());
        notice = changed
          ? 'Workspace policy saved. Previous transient contexts retired.'
          : 'Workspace policy saved.';
      } else {
        notice = 'Demo policy updated for this view.';
      }
    } catch (error) {
      notice = errorMessage(error);
    }
  }
  async function createContext() {
    if (busy || !writable) return;
    busy = true;
    const key = scopeKey;
    const agentRef = store.selectedAgentId;
    const workspaceId = store.workspaceId;
    const request = matchingRequest;
    try {
      if (runRef && !liveRuns.some((run) => run.id === runRef))
        throw new Error('Select an eligible run.');
      if (bindRequest && !request)
        throw new Error('The current composer request does not match the selected run.');
      const context = await burn.engine.create({
        workspaceId,
        agentRef,
        runRef: runRef || null,
        requestId: bindRequest ? (request?.id ?? null) : null,
        payload,
        policy: { ...policy },
        nowIso: now(),
      });
      if (scopeKey !== key || !writable) {
        if (context.lifetime !== 'persistent')
          burn.engine.burn(context.contextId, 'policy-change', now());
        return;
      }
      payload = '';
      notice = 'Created ' + context.lifetime + ' context.';
    } catch (error) {
      if (scopeKey === key) notice = errorMessage(error);
    } finally {
      busy = false;
    }
  }
  async function useContext(id: string) {
    if (!writable || busy) return;
    busy = true;
    const key = scopeKey;
    const scope = { workspaceId: store.workspaceId, agentRef: store.selectedAgentId };
    revealed = null;
    try {
      const text = await burn.engine.consume(id, scope, now());
      if (scopeKey !== key || !writable) return;
      const meta = burn.contexts.find((item) => item.contextId === id);
      if (meta?.burnedAt)
        notice = 'Context used locally and burned. Payload and key are no longer available.';
      else if (meta) {
        revealed = { id, text };
        notice = 'Context opened for local review.';
      }
    } catch (error) {
      if (scopeKey === key) notice = errorMessage(error);
    } finally {
      busy = false;
    }
  }
  function retire(id: string) {
    if (
      !writable ||
      !contexts.some((item) => item.contextId === id && item.agentRef === store.selectedAgentId)
    )
      return;
    try {
      burn.engine.burn(id, 'manual', now());
      revealed = null;
      notice = 'Local context retired. Review the audit receipt.';
    } catch (error) {
      notice = errorMessage(error);
    }
  }
  function review(id: string) {
    if (!writable) return;
    try {
      burn.engine.review(
        id,
        { workspaceId: store.workspaceId, agentRef: store.selectedAgentId },
        now(),
      );
      clock = now();
      notice = 'Persistent review cadence renewed.';
    } catch (error) {
      notice = errorMessage(error);
    }
  }
</script>

<div class="space-y-3" data-context-memory-v24-mode={store.contextMemoryMode}>
  <ContextMemorySummaryHeader />

  <section class="ais-panel space-y-3" aria-label="Burn-after-use contexts">
    <div class="ais-panel-header">
      <div>
        <h2 class="ais-panel-title">Burn-after-use contexts</h2>
        <p class="ais-panel-subtitle">
          Local AES-GCM session keys. Persistent exceptions use browser storage and periodic review.
          External copies and physical erasure remain unverified.
        </p>
      </div>
      <span class="ais-badge ais-badge-muted">{store.workspaceId} · {store.selectedAgentId}</span>
    </div>
    <div class="burn-counts">
      <span>Active <strong>{contexts.filter((item) => !item.burnedAt).length}</strong></span>
      <span>Burned <strong>{scopedAudit.length}</strong></span>
      <span
        >Expired <strong
          >{scopedAudit.filter((item) => item.reason === 'ttl-expired').length}</strong
        ></span
      >
      <span>Review due <strong>{pendingReviews.length}</strong></span>
    </div>
    <form
      class="burn-form"
      onsubmit={(event) => {
        event.preventDefault();
        void createContext();
      }}
    >
      <label
        >Context lifetime <select
          class="ais-select"
          bind:value={policy.defaultLifetime}
          disabled={!writable}
          ><option value="burn-after-use">Burn after use</option><option value="ttl"
            >Time to live</option
          ><option value="persistent">Persistent research exception</option></select
        ></label
      >
      {#if policy.defaultLifetime === 'ttl'}
        <label
          >TTL minutes <input
            class="ais-input"
            type="number"
            min="1"
            max="1440"
            value={policy.ttlMinutes}
            oninput={(event) => (policy.ttlMinutes = Number(event.currentTarget.value))}
            disabled={!writable}
          /></label
        >
      {:else if policy.defaultLifetime === 'persistent'}
        <label
          >Justification <input
            class="ais-input"
            value={policy.persistentJustification ?? ''}
            oninput={(event) => (policy.persistentJustification = event.currentTarget.value)}
            disabled={!writable}
          /></label
        >
        <label
          >Review every (days) <input
            class="ais-input"
            type="number"
            min="1"
            max="36500"
            value={policy.reviewCadenceDays}
            oninput={(event) => (policy.reviewCadenceDays = Number(event.currentTarget.value))}
            disabled={!writable}
          /></label
        >
      {/if}
      <label
        >Bind to run <select
          class="ais-select"
          bind:value={runRef}
          disabled={!writable}
          onchange={() => (bindRequest = false)}
          ><option value="">Manual use</option>{#each liveRuns as run (run.id)}<option
              value={run.id}>{run.taskTitle}</option
            >{/each}</select
        ></label
      >
      {#if matchingRequest}
        <label class="burn-request"
          ><input type="checkbox" bind:checked={bindRequest} disabled={!writable} /> Link current composer
          request</label
        >
      {/if}
      <label class="burn-wide"
        >Context payload <textarea
          class="ais-input"
          rows="3"
          bind:value={payload}
          disabled={!writable}
          placeholder="Enter local context for this agent"></textarea></label
      >
      <div class="burn-actions burn-wide">
        <button
          class="ais-btn"
          type="button"
          disabled={!writable || busy}
          onclick={() => void savePolicy()}>Save workspace policy</button
        >
        <button
          class="ais-btn ais-btn-primary"
          type="submit"
          disabled={!writable || busy || !payload.trim()}>Create context</button
        >
        <button
          class="ais-btn"
          type="button"
          onclick={() => {
            const count = burn.engine.sweep(now());
            notice = String(count) + ' expired contexts retired.';
          }}>Sweep expired</button
        >
      </div>
    </form>
    {#if notice}<p role="status" class="text-xs text-slate-300">{notice}</p>{/if}
    {#if revealed}<div class="ais-panel-elevated">
        <button type="button" class="ais-btn" onclick={() => (revealed = null)}
          >Close payload</button
        >
        <pre class="burn-preview">{revealed.text}</pre>
      </div>{/if}
    {#if contexts.length}
      <div class="burn-list">
        {#each contexts as item (item.contextId)}
          <div class="burn-row">
            <div>
              <strong>{item.lifetime}</strong> · {item.agentRef}<small
                >{item.contextId} · {item.burnedAt
                  ? 'Burned (' + item.burnReason + ')'
                  : item.expiresAt
                    ? 'Expires ' + item.expiresAt
                    : item.reviewDueAt
                      ? 'Review ' + item.reviewDueAt
                      : 'Awaiting use'}{item.persistentJustification
                  ? ' · ' + item.persistentJustification
                  : ''}</small
              >
            </div>
            {#if !item.burnedAt && item.agentRef === store.selectedAgentId}
              <div class="burn-actions">
                <button
                  type="button"
                  class="ais-btn"
                  disabled={!writable || busy}
                  onclick={() => void useContext(item.contextId)}
                  >{item.lifetime === 'burn-after-use' ? 'Use once' : 'Read'}</button
                ><button
                  type="button"
                  class="ais-btn"
                  disabled={!writable || busy}
                  onclick={() => retire(item.contextId)}>Burn</button
                >{#if item.lifetime === 'persistent'}<button
                    type="button"
                    class="ais-btn"
                    disabled={!writable}
                    onclick={() => review(item.contextId)}>Review complete</button
                  >{/if}
              </div>
            {/if}
          </div>
        {/each}
      </div>
    {:else}
      <p class="text-xs text-slate-400">No local contexts in this workspace.</p>
    {/if}
    <details>
      <summary>Burn audit ({scopedAudit.length})</summary>
      {#each scopedAudit.slice().reverse() as entry (entry.id)}
        <p class="text-xs text-slate-300">
          {entry.at} · {entry.contextId} · {entry.reason} · payload {entry.localPayloadPurged
            ? 'purged'
            : 'not confirmed'} · session key {entry.keyDestroyed
            ? 'reference dropped'
            : 'not destroyed / not applicable'} · external deletion unverified
        </p>
      {/each}
    </details>
  </section>

  <div class="agt21-layout" class:right-rail-closed={!store.inspectorOpen}>
    {#if store.ctmLeftDrawerOpen}
      <button
        type="button"
        class="agt21-drawer-backdrop left-open"
        aria-label="Close Memory Atlas drawer backdrop"
        onclick={() => (store.ctmLeftDrawerOpen = false)}
      ></button>
    {/if}

    <ContextMemoryLeftRail />

    <div class="min-w-0 space-y-3" aria-label="Context and Memory V24 center workbench">
      {#if store.contextMemoryMode === 'composer' || store.contextMemoryMode === 'retrieval'}
        <ContextComposerAndRetrievalModes />
      {:else if store.contextMemoryMode === 'memory' || store.contextMemoryMode === 'lifecycle'}
        <ContextMemoryAndLifecycleModes />
      {:else if store.contextMemoryMode === 'temporal' || store.contextMemoryMode === 'optimization'}
        <ContextTemporalAndOptimizationModes />
      {:else if store.contextMemoryMode === 'integrity' || store.contextMemoryMode === 'continuity'}
        <ContextIntegrityAndContinuityModes />
      {/if}
    </div>

    {#if store.ctmRightDrawerOpen}
      <button
        type="button"
        class="agt21-drawer-backdrop right-open"
        aria-label="Close Context DNA and Firewall drawer backdrop"
        onclick={() => (store.ctmRightDrawerOpen = false)}
      ></button>
    {/if}

    <ContextMemoryRightInspector />
  </div>

  <ContextMemoryBottomDock />
</div>

<style>
  .burn-counts,
  .burn-form {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(155px, 1fr));
    gap: 10px;
  }
  .burn-counts span {
    background: var(--panel, light-dark(var(--bg-overlay), #162936));
    border: 1px solid var(--line, light-dark(var(--border), #34505d));
    padding: 10px;
    border-radius: 6px;
    font-size: 12px;
  }
  .burn-counts strong {
    float: inline-end;
    color: var(--teal);
  }
  .burn-form label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12px;
  }
  .burn-wide {
    grid-column: 1 / -1;
  }
  .burn-form .burn-request {
    flex-direction: row;
    align-items: center;
  }
  .burn-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
  .burn-list {
    max-height: 280px;
    overflow: auto;
  }
  .burn-row {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    padding: 10px 0;
    border-top: 1px solid var(--line, light-dark(var(--border), #34505d));
    font-size: 12px;
  }
  .burn-row small {
    display: block;
    color: var(--muted);
    overflow-wrap: anywhere;
  }
  .burn-preview {
    max-height: 180px;
    overflow: auto;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font-size: 12px;
  }
</style>
