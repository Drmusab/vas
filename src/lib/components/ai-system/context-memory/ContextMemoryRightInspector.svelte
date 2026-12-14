<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();
  let showFullMatrix = $state<boolean>(false);

  let blk = $derived(store.selectedV24Block);
  let assembly = $derived(store.activeV24DraftAssembly);
  let sref = $derived(blk?.sourceRefs[0] ?? null);

  let scopeGate = $derived(assembly?.readiness.gates.find((g) => g.id === 'scope-gate'));
  let accessGate = $derived(assembly?.readiness.gates.find((g) => g.id === 'resource-access-gate'));
  let authGate = $derived(
    assembly?.readiness.gates.find((g) => g.id === 'instruction-authority-gate'),
  );
  let revGate = $derived(assembly?.readiness.gates.find((g) => g.id === 'revision-gate'));
  let destGate = $derived(
    assembly?.readiness.gates.find((g) => g.id === 'destination-compatibility-gate'),
  );
  let missingRights = $derived(
    assembly?.readiness.requirements.find(
      (r) => r.requirementRef === 'req-rights-evidence' && r.status !== 'satisfied',
    ) ?? null,
  );
</script>

{#if store.inspectorOpen}
  <aside
    class="ais-panel agt21-right-rail space-y-2.5 text-xs"
    class:is-drawer-open={store.ctmRightDrawerOpen}
    aria-label="Context DNA, Firewall, Coverage Passport, and Memory Promotion Inspector"
  >
    <!-- Header & Drawer Close -->
    <div class="flex items-center justify-between gap-2">
      <div>
        <div class="ais-panel-title">
          <Icon name="scan" size={15} />
          <span>Context DNA</span>
        </div>
        <div class="text-[11px] text-slate-400">Source details, scope, provenance, and trust</div>
      </div>

      <button
        type="button"
        class="ais-btn px-2 py-1"
        aria-label="Close Context DNA and Firewall inspector"
        onclick={() => {
          if (store.ctmRightDrawerOpen) {
            store.ctmRightDrawerOpen = false;
          } else {
            store.inspectorOpen = false;
          }
        }}
      >
        <Icon name="x" size={12} />
      </button>
    </div>

    <!-- 1. Context DNA Panel -->
    {#if blk}
      <div class="ais-panel-elevated space-y-1.5">
        <div class="flex flex-wrap items-center justify-between gap-1">
          <strong class="text-slate-100">
            {blk.kind === 'project-constraint' ? 'Production Brief' : blk.title}
            {#if sref?.revisionBinding.kind === 'pinned'}
              {sref.revisionBinding.revisionRef}
            {/if}
          </strong>
          <span class="ais-badge ais-badge-cap">Selected Source</span>
        </div>

        <div class="space-y-1 text-[11px]">
          <div class="flex justify-between gap-2 border-b border-[#2b3c4b]/50 pb-0.5">
            <span class="text-slate-400">Source owner:</span>
            <span class="font-medium text-slate-200">{sref?.ownerModuleRef ?? 'AI System'}</span>
          </div>
          <div class="flex justify-between gap-2 border-b border-[#2b3c4b]/50 pb-0.5">
            <span class="text-slate-400">Revision binding:</span>
            <span class="font-mono text-[#99f6e4]">
              {sref?.revisionBinding.kind === 'pinned'
                ? `${sref.revisionBinding.revisionRef} (pinned)`
                : 'unversioned'}
            </span>
          </div>
          <div class="flex justify-between gap-2 border-b border-[#2b3c4b]/50 pb-0.5">
            <span class="text-slate-400">Scope:</span>
            <span class="text-slate-200">
              {blk.scope.kind} ({store.workspaceId})
            </span>
          </div>
          <div class="flex justify-between gap-2 border-b border-[#2b3c4b]/50 pb-0.5">
            <span class="text-slate-400">Provenance:</span>
            <span class="font-mono text-sky-300">{blk.origin} · {blk.provenanceRef}</span>
          </div>
          <div class="flex justify-between gap-2 border-b border-[#2b3c4b]/50 pb-0.5">
            <span class="text-slate-400">Trust / Authority:</span>
            <span class="text-emerald-300">{blk.factualTrust} / {blk.authority}</span>
          </div>
          <div class="flex justify-between gap-2 border-b border-[#2b3c4b]/50 pb-0.5">
            <span class="text-slate-400">Access / Transfer:</span>
            <span class="text-slate-200">read-only · {blk.transferEligibility}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-slate-400">Freshness:</span>
            <span class="text-slate-200">
              {store.activeV24StaleDrift?.isStaleForNewRun
                ? 'Pinned v7 valid (v8 available)'
                : 'Up to date'}
            </span>
          </div>
        </div>

        {#if store.selectedV24BlockAuthorityCheck?.suspectedImperativeWarning}
          <div
            class="rounded border border-amber-500/40 bg-amber-950/30 p-1.5 text-[10px] text-amber-200"
          >
            {store.selectedV24BlockAuthorityCheck.suspectedImperativeWarning}
          </div>
        {/if}

        <!-- 6-Stage Context Lineage -->
        <details class="pt-1 text-[10px] text-slate-300">
          <summary class="cursor-pointer font-semibold text-[#2dd4bf]">
            6-Stage Provenance Lineage
          </summary>
          <div class="mt-1 space-y-0.5 font-mono">
            {#each store.selectedV24BlockLineage as ln (ln.stage)}
              <div class="flex justify-between gap-1">
                <span class="text-slate-400">{ln.stage}:</span>
                <span class="truncate text-slate-200">{ln.ref}</span>
              </div>
            {/each}
          </div>
        </details>
      </div>
    {/if}

    <!-- 2. Context Firewall Panel (Preview / Simulated — Non-Enforcing!) -->
    <div class="ais-panel-elevated space-y-1.5">
      <div class="flex items-center justify-between gap-1">
        <div class="flex items-center gap-1.5 font-semibold text-slate-100">
          <Icon name="shield" size={14} />
          <span>Context Firewall</span>
        </div>
        <span class="ais-badge ais-badge-muted">Preview / simulated</span>
      </div>
      <div class="text-[10px] text-slate-400">
        Context safety and boundary checks (non-enforcing frontend preview)
      </div>

      <div class="space-y-1 text-[11px]">
        <div class="flex items-center justify-between">
          <span class="text-slate-300">Scope check</span>
          <span
            class="font-semibold {scopeGate?.outcome === 'pass'
              ? 'text-emerald-300'
              : 'text-rose-300'}"
          >
            {scopeGate?.outcome === 'pass' ? 'Pass (project scope)' : 'Blocked'}
          </span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-slate-300">Policy &amp; resource check</span>
          <span
            class="font-semibold {accessGate?.outcome === 'pass'
              ? 'text-emerald-300'
              : 'text-rose-300'}"
          >
            {accessGate?.outcome === 'pass' ? 'Pass (demo policy set)' : 'Blocked'}
          </span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-slate-300">Data-only instruction boundary</span>
          <span
            class="font-semibold {authGate?.outcome === 'pass'
              ? 'text-emerald-300'
              : authGate?.outcome === 'warning'
                ? 'text-amber-300'
                : 'text-rose-300'}"
          >
            {authGate?.outcome === 'pass'
              ? 'Pass (no executable content)'
              : authGate?.outcome === 'warning'
                ? 'Warn (imperative text isolated)'
                : 'Blocked'}
          </span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-slate-300">Revision freshness</span>
          <span
            class="font-semibold {revGate?.outcome === 'pass'
              ? 'text-emerald-300'
              : 'text-amber-300'}"
          >
            {revGate?.outcome === 'pass' ? 'Pass (pinned, verified)' : (revGate?.outcome ?? '—')}
          </span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-slate-300">Destination transfer gate</span>
          <span
            class="font-semibold {destGate?.outcome === 'pass'
              ? 'text-emerald-300'
              : 'text-rose-300'}"
          >
            {destGate?.outcome === 'pass' ? 'Pass' : 'Blocked (local-only)'}
          </span>
        </div>
      </div>
    </div>

    <!-- 3. Context Coverage Matrix & 11-Gate Readiness Passport (92% Still Blocked if Mandatory Rights Missing!) -->
    {#if assembly}
      {@const rd = assembly.readiness}
      {@const pct = Math.round(rd.descriptiveCoveragePct)}
      <div class="ais-panel-elevated space-y-2">
        <div class="flex items-center justify-between gap-1">
          <div class="flex items-center gap-1.5 font-semibold text-slate-100">
            <Icon name="layers" size={14} />
            <span>Context Coverage</span>
          </div>
          <span
            class="ais-badge {rd.status === 'ready-for-authorization'
              ? 'ais-badge-verified'
              : 'ais-badge-blocked'}"
          >
            {rd.status}
          </span>
        </div>

        <div class="text-[10px] text-slate-400">
          Descriptive check score ({rd.descriptiveCheckNumerator}/{rd.descriptiveCheckDenominator})
          · demo / simulated
        </div>

        <div class="flex items-center gap-2">
          <div class="h-2.5 flex-1 overflow-hidden rounded-full bg-[#091017]">
            <div
              class="h-full rounded-full {rd.status === 'ready-for-authorization'
                ? 'bg-[#2dd4bf]'
                : 'bg-amber-400'}"
              style="width: {pct}%"
            ></div>
          </div>
          <strong class="font-mono text-xs text-slate-100">{pct}%</strong>
        </div>

        {#if missingRights}
          <div class="rounded-md border border-amber-500/45 bg-amber-950/30 p-2 space-y-1.5">
            <div class="flex items-center justify-between gap-1">
              <strong class="text-amber-200">Missing rights evidence</strong>
              <button
                type="button"
                class="ais-btn px-2 py-0.5 text-[10px]"
                onclick={() => (showFullMatrix = !showFullMatrix)}
              >
                {showFullMatrix ? 'Hide Details' : 'View Details'}
              </button>
            </div>
            <p class="text-[11px] text-amber-100/90">
              One referenced asset (AST-042) lacks explicit rights evidence. High aggregate coverage
              ({pct}%) never overrides a missing mandatory gate.
            </p>
            <button
              type="button"
              class="ais-btn ais-btn-primary w-full justify-center text-[11px]"
              onclick={() => store.authorizeV24RightsEvidence()}
            >
              Attach LIB-RIGHTS-AST042@r2
            </button>
          </div>
        {:else}
          <div class="flex items-center justify-between text-[11px] text-emerald-300">
            <span>All 6 requirements &amp; 11 hard gates evaluated.</span>
            <button
              type="button"
              class="text-[#2dd4bf] hover:underline"
              onclick={() => (showFullMatrix = !showFullMatrix)}
            >
              {showFullMatrix ? 'Hide Matrix' : 'View Matrix'}
            </button>
          </div>
        {/if}

        {#if showFullMatrix}
          <div class="space-y-1 border-t border-[#2b3c4b] pt-1.5 text-[10px]">
            <div class="font-semibold text-slate-200">
              6-Row Requirement Matrix (Pres / Rev / Acc / Evid)
            </div>
            {#each rd.requirements as r (r.requirementRef)}
              <div class="flex items-center justify-between gap-1">
                <span class="truncate text-slate-300">
                  {r.label}{r.mandatory ? ' *' : ''}
                </span>
                <span class="font-mono text-slate-200">
                  {r.presence}/{r.revision}/{r.access}/{r.evidence}
                </span>
              </div>
            {/each}

            <div class="pt-1 font-semibold text-slate-200">11 Hard Readiness Gates</div>
            {#each rd.gates as g (g.id)}
              <div class="flex items-center justify-between gap-1">
                <span class="truncate text-slate-400">{g.label}</span>
                <span
                  class="font-mono {g.outcome === 'pass'
                    ? 'text-emerald-300'
                    : g.outcome === 'warning'
                      ? 'text-amber-300'
                      : 'text-rose-300'}"
                >
                  {g.outcome}
                </span>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    {/if}

    <!-- 4. Memory Promotion Queue -->
    <div class="ais-panel-elevated space-y-1.5">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-1.5 font-semibold text-slate-100">
          <Icon name="bookmark" size={14} />
          <span>Memory Promotion Queue</span>
        </div>
        <span class="font-mono text-[10px] text-amber-300">
          {store.pendingV24MemoryCandidates.length} pending
        </span>
      </div>
      <div class="text-[10px] text-slate-400">
        Candidates for persistent operational memory (not auto-saved)
      </div>

      {#if store.pendingV24MemoryCandidates.length === 0}
        <div class="text-[11px] text-slate-400">No pending candidates in current workspace.</div>
      {:else}
        {#each store.pendingV24MemoryCandidates.slice(0, 2) as cand (cand.id)}
          <div class="rounded border border-[#2b3c4b] bg-[#0e1720] p-2 space-y-1">
            <div class="flex items-center justify-between gap-1">
              <strong class="truncate text-[11px] text-slate-100">{cand.title}</strong>
              <span class="ais-badge ais-badge-approval">Pending Review</span>
            </div>
            <div class="text-[10px] text-slate-400">
              Not auto-saved. Requires human review and explicit promotion.
            </div>
            <button
              type="button"
              class="ais-btn w-full justify-center py-0.5 text-[10px]"
              onclick={() => {
                store.ctmSelectedMemoryId = cand.id;
                store.contextMemoryMode = 'memory';
              }}
            >
              Inspect in Memory Gate
            </button>
          </div>
        {/each}
      {/if}
    </div>
  </aside>
{/if}
