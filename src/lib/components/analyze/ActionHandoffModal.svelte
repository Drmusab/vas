<script lang="ts">
  import { ExternalLink, Send, ShieldCheck, X } from 'lucide-svelte';
  import { modal } from '$lib/components/shared/modal';
  import type { AnalyzeWorkspaceStore } from '$lib/analyze/workspace.svelte';

  let { store }: { store: AnalyzeWorkspaceStore } = $props();

  let prop = $derived(store.selectedProposal);
</script>

{#if store.handoffModalOpen && prop}
  <dialog
    class="an-dialog"
    use:modal
    aria-labelledby="an-handoff-modal-title"
    onclose={() => (store.handoffModalOpen = false)}
  >
    <div class="flex items-start justify-between gap-3 border-b border-slate-700/70 pb-3">
      <div>
        <div class="flex items-center gap-2">
          <Send size={16} class="text-teal-400" />
          <h2 id="an-handoff-modal-title" class="text-sm font-bold text-slate-100">
            Cross-Module Action Proposal Handoff Preview
          </h2>
        </div>
        <p class="mt-1 text-[11px] text-slate-400">
          Approval authorizes handoff preparation only. Owning VAS modules retain exclusive
          authority over content edits, experiments, and publishing.
        </p>
      </div>
      <button
        type="button"
        class="an-btn"
        aria-label="Close handoff preview dialog"
        onclick={() => (store.handoffModalOpen = false)}
      >
        <X size={14} />
      </button>
    </div>

    <div class="mt-3 space-y-3 text-xs">
      <div class="an-card-elevated space-y-1.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="text-slate-100">{prop.title}</strong>
          <span class="an-badge pos">{prop.status}</span>
        </div>
        <p class="text-[11px] text-slate-300">{prop.summary}</p>
        <div class="grid grid-cols-2 gap-2 pt-1 text-[10px] text-slate-300">
          <div>
            Destination Module: <strong class="uppercase text-teal-300"
              >{prop.destinationModule}</strong
            >
          </div>
          <div>
            Target Entity:
            <code class="text-sky-300">
              {prop.targetRef
                ? `${prop.targetRef.entityId}@${prop.targetRef.revisionId}`
                : 'Module Inbox'}
            </code>
          </div>
          <div>Evidence Refs: <code>{prop.evidenceIds.join(', ')}</code></div>
          <div>
            Learning Refs:
            <code
              >{prop.learningRecordRefs.map((r) => `${r.entityId}@${r.revisionId}`).join(', ') ||
                'None'}</code
            >
          </div>
        </div>
      </div>

      <div class="an-card space-y-1.5 text-[10.5px]">
        <div><strong>Rationale:</strong> {prop.rationale}</div>
        <div><strong>Expected Benefit:</strong> {prop.expectedBenefit}</div>
        <div><strong>Known Uncertainties:</strong> {prop.uncertainties.join('; ')}</div>
        <div>
          <strong class="text-amber-300">Mandatory Quality Guardrails:</strong>
          <ul class="mt-1 space-y-0.5 text-slate-300">
            {#each prop.qualityGuardrails as g (g)}
              <li>• {g}</li>
            {/each}
          </ul>
        </div>
      </div>

      <div
        class="rounded border border-amber-500/40 bg-amber-950/25 p-2.5 text-[10px] text-amber-200"
      >
        <ShieldCheck size={13} class="inline" />
        <strong> Simulation &amp; Ownership Boundary:</strong> Upstream creative artifacts in `{prop.destinationModule}`
        have NOT been mutated. Open the destination workspace to review and adopt this proposal
        locally.
      </div>

      <div class="flex justify-end gap-2">
        <button type="button" class="an-btn" onclick={() => (store.handoffModalOpen = false)}>
          Close
        </button>
        <a
          href={prop.destinationHref}
          class="an-btn primary"
          onclick={() => (store.handoffModalOpen = false)}
        >
          <span>Open {prop.destinationModule} Workspace</span>
          <ExternalLink size={12} />
        </a>
      </div>
    </div>
  </dialog>
{/if}
