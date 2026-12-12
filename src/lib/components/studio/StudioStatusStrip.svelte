<script lang="ts">
  import { Activity, AlertTriangle, CheckCircle2, Lock, RefreshCw } from 'lucide-svelte';
  import type { StudioWorkspaceStore } from '$lib/studio/workspace.svelte';

  let { store }: { store: StudioWorkspaceStore } = $props();

  let connectedCount = $derived(
    store.data.sessions.filter(
      (s) =>
        s.workspaceId === store.activeWorkspace.id && (s.state === 'ready' || s.state === 'active'),
    ).length,
  );

  let totalSessions = $derived(
    store.data.sessions.filter((s) => s.workspaceId === store.activeWorkspace.id).length,
  );

  let unknownOutcomeCommands = $derived(
    store.data.receipts.filter((r) => r.status === 'unknown-outcome').length,
  );
</script>

<footer class="st-status-strip" aria-label="Session, ownership, and revision sync status">
  <div class="flex flex-wrap items-center gap-3">
    <span class="inline-flex items-center gap-1.5 text-slate-200">
      <Activity size={12} class="text-teal-400" />
      <strong>Session / Ownership:</strong>
      <span
        >{store.activeSession?.id ?? 'none'} ({store.activeSession?.state ?? 'disconnected'})</span
      >
    </span>

    <span
      class="inline-flex items-center gap-1.5 {store.ownershipStatus.eligible
        ? 'text-emerald-300'
        : 'text-rose-300'}"
    >
      <Lock size={12} />
      <span>
        Ownership: {store.ownershipStatus.mode}
        {store.ownershipStatus.eligible ? '(single-writer safe)' : '(mutations blocked)'}
      </span>
    </span>

    <span class="inline-flex items-center gap-1.5 text-sky-300">
      <CheckCircle2 size={12} />
      <span>
        Adapter Health: {connectedCount}/{totalSessions} Active (Simulated)
      </span>
    </span>

    <span
      class="inline-flex items-center gap-1.5 {store.revisionGuardStatus.valid
        ? 'text-teal-300'
        : 'text-amber-300'}"
    >
      <RefreshCw size={12} />
      <span>
        Revision Sync: {store.latestDocumentSnapshot?.revisionId ?? 'unknown'} ({store
          .revisionGuardStatus.syncState})
      </span>
    </span>
  </div>

  <div class="flex flex-wrap items-center gap-3">
    {#if unknownOutcomeCommands > 0}
      <a
        href="/studio/operations"
        class="inline-flex items-center gap-1 text-amber-300 hover:underline"
      >
        <AlertTriangle size={12} />
        <span>{unknownOutcomeCommands} Unknown-Outcome Receipt (Auto-Retry Blocked)</span>
      </a>
    {/if}
    <span>
      Canonical Owners: Library (Assets) · AI System (Agents/Skills) · Creative Workflows (Graphs) ·
      Channels (Distribution)
    </span>
  </div>
</footer>
