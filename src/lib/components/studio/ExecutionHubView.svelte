<script lang="ts">
  import {
    ArrowDown,
    ArrowUp,
    CheckCircle2,
    ExternalLink,
    Layers,
    PanelLeft,
    PanelRight,
    Route,
    ShieldAlert,
    ShieldCheck,
    XCircle,
  } from 'lucide-svelte';
  import SceneContextRail from './SceneContextRail.svelte';
  import StudioPreview from './StudioPreview.svelte';
  import StudioRightInspector from './StudioRightInspector.svelte';
  import type { StudioWorkspaceStore } from '$lib/studio/workspace.svelte';

  let { store }: { store: StudioWorkspaceStore } = $props();

  let featuredProviders = $derived(store.providers.slice(0, 4));
  let gridModeClass = $derived(
    store.focusMode === 'cinema'
      ? 'focus-cinema'
      : store.focusMode === 'learning'
        ? 'focus-learning'
        : '',
  );
</script>

<div class="st-mobile-drawer-bar" aria-label="Compact viewport inspector drawers">
  <button
    type="button"
    class="st-btn"
    aria-expanded={store.leftDrawerOpen}
    onclick={() => {
      store.leftDrawerOpen = !store.leftDrawerOpen;
      if (store.leftDrawerOpen) store.rightDrawerOpen = false;
    }}
  >
    <PanelLeft size={13} />
    <span>Scene Context</span>
  </button>
  <button
    type="button"
    class="st-btn"
    aria-expanded={store.rightDrawerOpen}
    onclick={() => {
      store.rightDrawerOpen = !store.rightDrawerOpen;
      if (store.rightDrawerOpen) store.leftDrawerOpen = false;
    }}
  >
    <PanelRight size={13} />
    <span>AI Co-Editor &amp; Coach</span>
  </button>
</div>

<div class="st-hub-grid {gridModeClass}">
  {#if store.focusMode !== 'cinema' && store.focusMode !== 'learning'}
    <aside
      class="st-left-rail {store.leftDrawerOpen ? 'drawer-open' : ''}"
      aria-label="Scene Context Rail"
    >
      <SceneContextRail {store} />
    </aside>
  {/if}

  <div class="st-center-stage">
    <StudioPreview {store} />

    {#if store.focusMode !== 'cinema'}
      <!-- 2x2 Governed Creative Execution Cockpit -->
      <div class="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <!-- 1. Creative Applications Summary -->
        <section class="st-card space-y-2" aria-label="Creative applications summary">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
                <Layers size={14} class="text-teal-400" />
                <span>Creative Applications</span>
              </h3>
              <p class="text-[9.5px] text-slate-400">
                Delegated external execution providers (separated session &amp; verification states)
              </p>
            </div>
            <a href="/studio/creative-applications" class="st-btn">
              <span>All 7 &amp; Gate 03</span>
              <ExternalLink size={11} />
            </a>
          </div>

          <div class="space-y-1.5">
            {#each featuredProviders as prov (prov.id)}
              {@const sess = store.data.sessions.find(
                (s) => s.workspaceId === store.activeWorkspace.id && s.providerId === prov.id,
              )}
              {@const inst = store.data.installations.find((i) => i.providerId === prov.id)}
              <button
                type="button"
                class="flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-start transition {store.selectedProviderId ===
                prov.id
                  ? 'border-teal-400 bg-teal-950/25'
                  : 'border-slate-800 bg-slate-900/55 hover:border-slate-600'}"
                onclick={() => (store.selectedProviderId = prov.id)}
              >
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <strong class="text-[11px] text-slate-100">{prov.displayName}</strong>
                    <span class="text-[9px] text-slate-400">({prov.integrationPriority})</span>
                  </div>
                  <p class="truncate text-[9.5px] text-slate-400">{prov.roleSummary}</p>
                </div>
                <div class="flex shrink-0 flex-col items-end gap-1">
                  <span
                    class="st-badge {sess?.state === 'ready' || sess?.state === 'active'
                      ? 'ok'
                      : inst?.availability === 'simulated-available'
                        ? 'info'
                        : 'sim'}"
                  >
                    {sess?.state === 'ready' || sess?.state === 'active'
                      ? `Session: ${sess.state}`
                      : `Install: ${inst?.availability ?? 'candidate'}`}
                  </span>
                </div>
              </button>
            {/each}
          </div>
        </section>

        <!-- 2. Adaptive Capability Routing -->
        <section class="st-card space-y-2" aria-label="Capability routing matrix">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
                <Route size={14} class="text-sky-400" />
                <span>Capability Routing</span>
              </h3>
              <p class="text-[9.5px] text-slate-400">
                Evidence-aware task routing across verified, conditional, or manual fallbacks
              </p>
            </div>
            <span class="st-badge info">Zero Silent Drop</span>
          </div>

          <div class="space-y-1.5">
            {#each store.sceneCapabilityRoutes as row (row.capId)}
              {@const top = row.routes[0]}
              <div
                class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/55 px-2.5 py-1.5 text-[10px]"
              >
                <div class="min-w-0">
                  <div class="font-medium text-slate-100">{row.label}</div>
                  <div class="truncate text-[9px] text-slate-400">
                    {top?.reasons[0] ?? top?.manualGuidance ?? 'Manual fallback required'}
                  </div>
                </div>
                <div class="flex items-center gap-1.5">
                  <span class="font-mono text-[9.5px] text-teal-300">
                    → {top?.providerId ?? 'manual'}
                  </span>
                  <span
                    class="st-badge {top?.suitability === 'eligible-for-simulation'
                      ? 'ok'
                      : top?.suitability === 'conditional'
                        ? 'info'
                        : 'err'}"
                  >
                    {top?.suitability ?? 'blocked'}
                  </span>
                </div>
              </div>
            {/each}
          </div>
        </section>

        <!-- 3. Governed Execution Queue -->
        <section class="st-card space-y-2" aria-label="Execution proposal queue">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="text-xs font-bold text-slate-100">
                Execution Queue ({store.workspaceProposals.length})
              </h3>
              <p class="text-[9.5px] text-slate-400">
                Proposed edit operations awaiting review &amp; Stage 2 CIB authorization
              </p>
            </div>
            <span class="st-badge sim">Human Gate Required</span>
          </div>

          <div class="space-y-1.5">
            {#each store.workspaceProposals as prop (prop.id)}
              <div
                class="rounded-lg border p-2 transition {store.selectedProposalId === prop.id
                  ? 'border-teal-400 bg-teal-950/20'
                  : 'border-slate-800 bg-slate-900/55'}"
              >
                <div class="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    class="min-w-0 flex-1 text-start"
                    onclick={() => {
                      store.selectedProposalId = prop.id;
                      store.rightTab = 'proposal-inspector';
                    }}
                  >
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="st-badge ai">{prop.priority}</span>
                      <strong class="text-[10.5px] text-slate-100">{prop.title}</strong>
                      <span
                        class="st-badge {prop.status === 'approved'
                          ? 'ok'
                          : prop.status === 'blocked' || prop.status === 'stale'
                            ? 'err'
                            : 'info'}"
                      >
                        {prop.status}
                      </span>
                    </div>
                    <p class="mt-0.5 line-clamp-1 text-[9.5px] text-slate-400">
                      {prop.rationale}
                    </p>
                  </button>

                  <div class="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      class="st-btn"
                      aria-label={`Move ${prop.title} up`}
                      onclick={() => store.reorderProposal(prop.id, -1)}
                    >
                      <ArrowUp size={11} />
                    </button>
                    <button
                      type="button"
                      class="st-btn"
                      aria-label={`Move ${prop.title} down`}
                      onclick={() => store.reorderProposal(prop.id, 1)}
                    >
                      <ArrowDown size={11} />
                    </button>
                  </div>
                </div>

                <div class="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[9px]">
                  <span class="font-mono text-slate-400">
                    {prop.proposedProviderId} · base {prop.baseDocumentRevisionId} · {prop.riskClass}
                  </span>
                  <div class="flex items-center gap-1">
                    <button
                      type="button"
                      class="st-btn"
                      onclick={() => store.acceptProposalPlan(prop.id)}
                    >
                      Accept Plan
                    </button>
                    <button
                      type="button"
                      class="st-btn"
                      aria-label={`Reject ${prop.title}`}
                      onclick={() => store.rejectProposal(prop.id)}
                    >
                      <XCircle size={11} />
                    </button>
                    <button
                      type="button"
                      class="st-btn primary"
                      onclick={() => {
                        store.selectedProposalId = prop.id;
                        store.authorizationDialogOpen = true;
                      }}
                    >
                      Authorize
                    </button>
                  </div>
                </div>
              </div>
            {/each}
          </div>
        </section>

        <!-- 4. Five-Stage Review & Delivery Gate -->
        <section class="st-card space-y-2" aria-label="Review and delivery gate summary">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100">
                <ShieldCheck size={14} class="text-amber-400" />
                <span>Review Gate &amp; Delivery Readiness</span>
              </h3>
              <p class="text-[9.5px] text-slate-400">
                Active Candidate: {store.selectedCandidate?.versionLabel ?? 'None'} ({store
                  .selectedCandidate?.title ?? ''})
              </p>
            </div>
            <a href="/studio/review-compare" class="st-btn">
              <span>Review &amp; Compare</span>
              <ExternalLink size={11} />
            </a>
          </div>

          <div class="space-y-1.5 text-[10px]">
            <div class="flex items-center justify-between rounded bg-slate-900/60 px-2.5 py-1.5">
              <span>1. Creative Suitability Approval ({store.selectedCandidate?.versionLabel})</span
              >
              <span
                class="st-badge {store.selectedCandidate?.reviewState === 'approved'
                  ? 'ok'
                  : 'sim'}"
              >
                {store.selectedCandidate?.reviewState ?? 'pending'}
              </span>
            </div>
            <div class="flex items-center justify-between rounded bg-slate-900/60 px-2.5 py-1.5">
              <span>2. Evidence-Backed Technical &amp; Safety QC</span>
              <span class="st-badge {store.selectedCandidateQc?.allRequiredPassed ? 'ok' : 'err'}">
                {store.selectedCandidateQc?.allRequiredPassed
                  ? 'Fixture QC Passed'
                  : 'Attention Required'}
              </span>
            </div>
            <div class="flex items-center justify-between rounded bg-slate-900/60 px-2.5 py-1.5">
              <span>3. Canonical Library Asset Registration</span>
              <span
                class="st-badge {store.selectedCandidate?.registrationState ===
                'simulated-registered'
                  ? 'ok'
                  : 'sim'}"
              >
                {store.selectedCandidate?.registrationState ?? 'not-requested'}
              </span>
            </div>
            <div class="flex items-center justify-between rounded bg-slate-900/60 px-2.5 py-1.5">
              <span>4. Delivery Readiness Eligibility</span>
              {#if store.selectedCandidateDelivery?.eligible}
                <span class="st-badge ok">
                  <CheckCircle2 size={11} />
                  <span>Delivery Ready</span>
                </span>
              {:else}
                <span class="st-badge err">
                  <ShieldAlert size={11} />
                  <span
                    >Blocked ({store.selectedCandidateDelivery?.blockingReasons.length ?? 0})</span
                  >
                </span>
              {/if}
            </div>
          </div>

          {#if store.selectedCandidateDelivery && !store.selectedCandidateDelivery.eligible}
            <p
              class="rounded border border-amber-500/35 bg-amber-950/25 px-2.5 py-1.5 text-[9.5px] text-amber-200"
            >
              Next Gate Requirement: {store.selectedCandidateDelivery.blockingReasons[0]}
            </p>
          {/if}
        </section>
      </div>

      <!-- Studio Architecture Pipeline -->
      <section class="st-card" aria-label="Studio architecture pipeline">
        <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-xs font-bold text-slate-100">
            Studio Architecture Pipeline — Governed Creative Integration Bridge (CIB)
          </h3>
          <span class="text-[9.5px] text-slate-400">
            VAS orchestrates context, proposals, and review; specialized external editors execute
            media mutations.
          </span>
        </div>
        <div class="grid grid-cols-1 gap-2 md:grid-cols-4">
          <div class="st-card-elevated">
            <div class="text-[10.5px] font-bold text-sky-300">1. VAS Orchestrator</div>
            <p class="mt-1 text-[9.5px] text-slate-300">
              Resolves pinned Script, Storyboard, Shot, Evidence, and Creative Workflow lineage +
              Intent Lock.
            </p>
          </div>
          <div class="st-card-elevated">
            <div class="text-[10.5px] font-bold text-purple-300">
              2. Creative Integration Bridge
            </div>
            <p class="mt-1 text-[9.5px] text-slate-300">
              Validates capability evidence, single-writer ownership, revision guard, and Stage 2
              authorization.
            </p>
          </div>
          <div class="st-card-elevated">
            <div class="text-[10.5px] font-bold text-teal-300">3. External Creative Providers</div>
            <p class="mt-1 text-[9.5px] text-slate-300">
              FilmCraft, ComfyUI, Blender, REAPER execute bounded commands and emit reconcilable
              snapshots.
            </p>
          </div>
          <div class="st-card-elevated">
            <div class="text-[10.5px] font-bold text-emerald-300">4. Library &amp; Readiness</div>
            <p class="mt-1 text-[9.5px] text-slate-300">
              Reviewed candidate versions (`V01`–`V04`) undergo QC, Library registration, and
              Channels handoff.
            </p>
          </div>
        </div>
      </section>
    {/if}
  </div>

  {#if store.focusMode !== 'cinema'}
    <aside
      class="st-right-rail {store.rightDrawerOpen ? 'drawer-open' : ''}"
      aria-label="Contextual AI and CIB Inspector"
    >
      <StudioRightInspector {store} />
    </aside>
  {/if}
</div>
