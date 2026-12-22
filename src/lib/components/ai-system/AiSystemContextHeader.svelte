<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { AI_SYSTEM_WORKSPACES } from '$lib/ai-system/fixtures';
  import type { AiSystemNavPage } from '$lib/ai-system/navigation';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  let { currentPage }: { currentPage: AiSystemNavPage } = $props();
  const store = aiSystemWorkspace();
</script>

<header class="ais-panel" aria-label="AI System context header">
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div class="flex flex-wrap items-center gap-2.5">
      <span
        class="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#2b3c4b] bg-[#1a2936] text-[#2dd4bf]"
      >
        <Icon name={currentPage.icon} size={18} />
      </span>
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="text-base font-bold tracking-tight text-slate-100">
            VAS AI System · {currentPage.label}
          </h1>
          <span class="ais-badge ais-badge-cap">
            <Icon name="shield" size={12} />
            Control Plane V20
          </span>
          <span class="ais-badge ais-badge-muted">Demo environment</span>
          <span class="ais-badge ais-badge-ops">Simulated run</span>
        </div>
        <p class="mt-0.5 text-xs text-slate-400">{currentPage.description}</p>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      {#if !store.scopedSession}
        <label class="flex items-center gap-1.5 text-xs text-slate-300">
          <span class="text-slate-400">Workspace:</span>
          <select
            aria-label="AI System workspace"
            class="ais-select"
            value={store.workspaceId}
            onchange={(e) => store.switchWorkspace((e.currentTarget as HTMLSelectElement).value)}
          >
            {#each AI_SYSTEM_WORKSPACES as ws (ws.id)}
              <option value={ws.id}>{ws.label} ({ws.id})</option>
            {/each}
          </select>
        </label>
      {/if}

      <label class="flex items-center gap-1.5 text-xs text-slate-300">
        <span class="text-slate-400">View Scope:</span>
        <select
          aria-label="Control plane scope mode"
          class="ais-select"
          value={store.scopeMode}
          onchange={(e) =>
            store.setScopeMode(
              (e.currentTarget as HTMLSelectElement).value as
                'workspace-operational' | 'global-configuration',
            )}
        >
          <option value="workspace-operational">Workspace Operational</option>
          <option value="global-configuration">VAS Global (Config Only · Zero Project Data)</option>
        </select>
      </label>

      <label class="flex items-center gap-1.5 text-xs text-slate-300">
        <span class="text-slate-400">Window:</span>
        <select
          aria-label="Reporting window"
          class="ais-select"
          value={store.reportingPeriod}
          onchange={(e) =>
            (store.reportingPeriod = (e.currentTarget as HTMLSelectElement).value as
              '7d' | '28d' | '90d')}
        >
          <option value="7d">Last 7 days</option>
          <option value="28d">Last 28 days</option>
          <option value="90d">Last 90 days</option>
        </select>
      </label>
    </div>
  </div>

  <div
    class="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#2b3c4b]/70 pt-2.5"
  >
    <div class="flex flex-wrap items-center gap-2 text-xs">
      <span class="ais-badge ais-badge-model">
        Project: {store.scopeMode === 'global-configuration'
          ? 'Hidden in Global Config Mode'
          : store.activeWorkspaceMeta.projectLabel}
      </span>
      <a
        href={store.scopedSession
          ? `/ai-system/governance?workspace=${encodeURIComponent(store.workspaceId)}${store.scopedProjectId ? `&project=${encodeURIComponent(store.scopedProjectId)}` : ''}`
          : '/ai-system/governance'}
        class="ais-badge ais-badge-approval no-underline"
      >
        <Icon name="clock" size={12} />
        Pending Approvals: {store.pendingApprovalsCount}
      </a>
      <span class="ais-badge ais-badge-muted">Runtime integration not implemented</span>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <div class="relative flex items-center">
        <input
          type="search"
          aria-label="Search AI System metadata"
          placeholder="Search agents, skills, providers, runs..."
          class="ais-input w-60 max-w-full"
          value={store.searchQuery}
          oninput={(e) => (store.searchQuery = (e.currentTarget as HTMLInputElement).value)}
        />
      </div>

      <button
        type="button"
        class="ais-btn"
        aria-pressed={store.focusMode}
        onclick={() => (store.focusMode = !store.focusMode)}
      >
        <Icon name="maximize" size={13} />
        {store.focusMode ? 'Exit Focus' : 'Focus'}
      </button>

      <button
        type="button"
        class="ais-btn"
        aria-expanded={store.inspectorOpen}
        onclick={() => (store.inspectorOpen = !store.inspectorOpen)}
      >
        <Icon name="panel" size={13} />
        {store.inspectorOpen ? 'Hide Inspector' : 'Inspector'}
      </button>
    </div>
  </div>

  {#if store.statusNotice}
    <div
      role="status"
      class="mt-2 flex flex-wrap items-center justify-between gap-2 rounded border border-sky-500/35 bg-sky-950/35 px-2.5 py-1.5 text-xs text-sky-200"
    >
      <span>{store.statusNotice}</span>
      <button
        type="button"
        class="text-xs text-sky-300 underline"
        onclick={() => (store.statusNotice = null)}
      >
        Dismiss
      </button>
    </div>
  {/if}
</header>
