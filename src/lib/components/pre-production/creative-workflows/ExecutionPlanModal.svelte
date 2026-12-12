<script lang="ts">
  import { modal } from '$lib/components/shared/modal';
  import type { CreativeWorkflowsStore } from '$lib/creative-workflows/workspace.svelte';

  let { store }: { store: CreativeWorkflowsStore } = $props();
</script>

{#if store.executionPlanModalOpen}
  <dialog
    use:modal
    class="cw-dialog"
    aria-labelledby="cw-exec-plan-title"
    onclose={() => (store.executionPlanModalOpen = false)}
  >
    <div class="space-y-3 text-xs">
      <div class="flex items-start justify-between gap-3">
        <div>
          <span class="cw-pill sim">Gate 2 — Execution &amp; Budget Authorization</span>
          <h2 id="cw-exec-plan-title" class="mt-1.5 text-base font-semibold text-slate-100">
            Review Scoped Execution Plan &amp; Authorize Local Simulation
          </h2>
        </div>
        <button
          type="button"
          class="cw-btn"
          aria-label="Close execution plan dialog"
          onclick={() => (store.executionPlanModalOpen = false)}
        >
          ✕
        </button>
      </div>

      <p class="text-[11px] text-slate-300">
        Gate 2 authorizes a specific immutable workflow revision ({store.activeRevision.id}),
        dependency closure, and budget reservation. It never auto-approves generated artifacts (Gate
        3 remains independent).
      </p>

      <label class="block space-y-1 text-[11px]">
        <span class="text-slate-400">Execution Scope</span>
        <select
          class="cw-select w-full"
          aria-label="Execution scope selector"
          value={store.selectedExecutionScope.kind}
          onchange={(e) => {
            const val = (e.currentTarget as HTMLSelectElement).value;
            if (val === 'entire-workflow') {
              store.selectedExecutionScope = { kind: 'entire-workflow' };
            } else if (val === 'stale-branch') {
              store.selectedExecutionScope = { kind: 'stale-branch' };
            } else if (val === 'selected-branch' && store.primarySelectedNode) {
              store.selectedExecutionScope = {
                kind: 'selected-branch',
                targetNodeId: store.primarySelectedNode.id,
              };
            } else if (val === 'selected-node' && store.primarySelectedNode) {
              store.selectedExecutionScope = {
                kind: 'selected-node',
                targetNodeId: store.primarySelectedNode.id,
              };
            }
          }}
        >
          <option value="entire-workflow"
            >Entire Workflow ({store.activeRevision.nodes.length} nodes)</option
          >
          <option value="selected-branch">
            Selected Branch ({store.primarySelectedNode?.label ?? 'Select a node'})
          </option>
          <option value="selected-node">
            Selected Node + Required Upstream ({store.primarySelectedNode?.label ??
              'Select a node'})
          </option>
          <option value="stale-branch">
            Re-run Affected Stale Branch ({store.staleNodeIds.length} stale nodes)
          </option>
        </select>
      </label>

      {#if store.preparedPlanResult.ok && store.preparedPlanResult.plan}
        {@const plan = store.preparedPlanResult.plan}
        <div
          class="break-words rounded border border-slate-700 bg-slate-950/80 p-3 space-y-1.5 text-[10.5px]"
        >
          <div><strong>Immutable Plan ID:</strong> <span class="font-mono">{plan.id}</span></div>
          <div>
            <strong>Pinned Workflow Revision:</strong>
            <span class="font-mono">{plan.workflowRevisionId}</span>
          </div>
          <div>
            <strong>Ordered Dependency Closure ({plan.nodeIds.length} nodes):</strong>
            {plan.nodeIds.join(' → ')}
          </div>
          <div>
            <strong>Requested Permissions:</strong>
            {plan.requestedPermissionIds.join(', ') || 'none'}
          </div>
          {#if store.preparedPlanResult.budget}
            {@const budget = store.preparedPlanResult.budget}
            <div>
              <strong>Simulated budget</strong> · {budget.generationAttempts} generation attempts · {budget.toolCalls}
              tool calls · ${budget.estimatedProviderSpendUsd.toFixed(2)}
            </div>
          {/if}
          <div>
            <strong>Declared Side Effects:</strong>
            {plan.sideEffectSummary.join(' · ') || 'none'}
          </div>
          <div>
            <strong>Idempotency Key Fixture:</strong>
            <span class="font-mono">{plan.idempotencyKey}</span>
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button
            type="button"
            class="cw-btn"
            onclick={() => (store.executionPlanModalOpen = false)}
          >
            Cancel
          </button>
          <button
            type="button"
            class="cw-btn primary"
            onclick={() => store.authorizeAndSimulateRun()}
          >
            Authorize Gate 2 &amp; Simulate Run
          </button>
        </div>
      {:else}
        <div
          class="rounded border border-red-500/50 bg-red-950/40 p-3 text-[10.5px] text-red-200 space-y-1"
        >
          <strong>Execution Plan Blocked:</strong>
          {#each store.preparedPlanResult.blockingReasons as reason (reason)}
            <div>• {reason}</div>
          {/each}
        </div>
      {/if}
    </div>
  </dialog>
{/if}
