<script lang="ts">
  import { AlertTriangle, CheckCircle2, ShieldCheck, X } from 'lucide-svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { StudioWorkspaceStore } from '$lib/studio/workspace.svelte';

  let { store }: { store: StudioWorkspaceStore } = $props();

  let prop = $derived(store.selectedProposal);
  let validation = $derived(store.selectedProposalValidation);
  let preview = $derived(store.selectedProposalPreview);
</script>

{#if store.authorizationDialogOpen}
  <dialog
    class="st-dialog"
    use:modal
    aria-labelledby="st-auth-modal-title"
    onclose={() => (store.authorizationDialogOpen = false)}
  >
    <div class="flex items-start justify-between gap-3 border-b border-slate-700/70 pb-3">
      <div>
        <div class="flex items-center gap-2">
          <ShieldCheck size={17} class="text-teal-400" />
          <h2 id="st-auth-modal-title" class="text-sm font-bold text-slate-100">
            Stage 2 — CIB Execution Authorization &amp; Preflight
          </h2>
        </div>
        <p class="mt-1 text-[11px] text-slate-400">
          Proposal Acceptance (Stage 1) never auto-executes. Mutating commands require explicit
          Stage 2 authorization pinned to document revision, session ownership, and capability
          snapshot.
        </p>
      </div>
      <button
        type="button"
        class="st-btn"
        aria-label="Close authorization dialog"
        onclick={() => (store.authorizationDialogOpen = false)}
      >
        <X size={14} />
      </button>
    </div>

    {#if prop}
      <div class="mt-3 space-y-3 text-xs">
        <div class="st-card-elevated space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-slate-100">{prop.title}</strong>
            <div class="flex items-center gap-1.5">
              <span class="st-badge info">Risk: {prop.riskClass}</span>
              <span class="st-badge sim">Scenario: {store.adapterScenario}</span>
            </div>
          </div>
          <p class="text-[11px] text-slate-300">{prop.rationale}</p>
          <div class="grid grid-cols-2 gap-2 pt-1 text-[10px] text-slate-300">
            <div>
              Provider: <strong class="font-mono text-teal-300">{prop.proposedProviderId}</strong>
            </div>
            <div>
              Session: <strong class="font-mono text-teal-300"
                >{store.activeSession?.id ?? 'none'} ({store.activeSession?.state ??
                  'none'})</strong
              >
            </div>
            <div>
              Document Binding: <strong class="font-mono text-sky-300"
                >{prop.documentBindingId}</strong
              >
            </div>
            <div>
              Expected Revision Guard: <strong class="font-mono text-amber-300"
                >{prop.baseDocumentRevisionId}</strong
              >
              (Observed: {store.latestDocumentSnapshot?.revisionId ?? 'none'})
            </div>
            <div>
              Single-Writer Ownership: <strong
                class={store.ownershipStatus.eligible ? 'text-emerald-300' : 'text-rose-300'}
                >{store.ownershipStatus.mode}</strong
              >
            </div>
            <div>
              Capability Snapshot: <strong class="font-mono">{prop.capabilitySnapshotId}</strong>
            </div>
          </div>
        </div>

        {#if preview}
          <div class="st-card">
            <h3 class="text-[11px] font-semibold text-sky-300">
              {preview.label} (Not Yet Observed External State)
            </h3>
            <ul class="mt-1.5 space-y-1 text-[10.5px] text-slate-300">
              {#each preview.operationSummaries as ch (ch)}
                <li>• {ch}</li>
              {/each}
            </ul>
          </div>
        {/if}

        {#if validation && !validation.valid}
          <div class="rounded-lg border border-rose-500/60 bg-rose-950/40 p-3 text-rose-200">
            <div class="flex items-center gap-1.5 font-semibold">
              <AlertTriangle size={14} />
              <span>CIB Preflight Blocked — Resolve Before Dispatch</span>
            </div>
            <ul class="mt-1.5 space-y-1 text-[10.5px]">
              {#each validation.errors as reason (reason)}
                <li>✕ {reason}</li>
              {/each}
            </ul>
          </div>
        {:else}
          <div
            class="rounded-lg border border-emerald-500/40 bg-emerald-950/25 p-2.5 text-[11px] text-emerald-200"
          >
            <span class="inline-flex items-center gap-1.5 font-semibold">
              <CheckCircle2 size={14} />
              <span>Preflight Checks Passed — Ready for Simulated CIB Dispatch</span>
            </span>
          </div>
        {/if}

        <div
          class="rounded border border-amber-500/35 bg-amber-950/20 p-2.5 text-[10px] text-amber-200"
        >
          <strong>Simulation Honesty Disclosure:</strong> Confirming Stage 2 records a `StudioAuthorization`
          (`execution-authorization`), builds an idempotent `CreativeCommand`, invokes `DeterministicMockProviderAdapter.executeFixture()`,
          and reconciles a simulated `DocumentSnapshot`. Zero external processes or native files are touched.
        </div>

        <div class="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            type="button"
            class="st-btn"
            onclick={() => (store.authorizationDialogOpen = false)}
          >
            Cancel
          </button>
          <button
            type="button"
            class="st-btn primary"
            onclick={() => {
              void store.authorizeAndExecuteSelectedProposal();
            }}
          >
            <ShieldCheck size={13} />
            <span>Confirm Stage 2 Authorization &amp; Simulate Dispatch</span>
          </button>
        </div>
      </div>
    {/if}
  </dialog>
{/if}
