<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import { resolveAgentRevisionState } from '$lib/ai-system/engines';
  import { aiSystemWorkspace } from '$lib/ai-system/workspace.svelte';

  const store = aiSystemWorkspace();

  const sliceStageLabels: ReadonlyArray<{ stage: 1 | 2 | 3 | 4 | 5 | 6; label: string }> = [
    { stage: 1, label: '1. Inspect AGT-014 v1.2' },
    { stage: 2, label: '2. Branch v1.3-draft' },
    { stage: 3, label: '3. Detect Broken Dep' },
    { stage: 4, label: '4. Resolve + Compare' },
    { stage: 5, label: '5. Evolution Lab Eval' },
    { stage: 6, label: '6. Release + Keep Pins' },
  ];
</script>

<section class="ais-panel space-y-2.5 text-xs" aria-label="Agents V21 contextual bottom dock">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <div class="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        class="ais-btn"
        class:ais-btn-primary={store.agentsBottomDockTab === 'vertical-slice'}
        onclick={() => {
          store.agentsBottomDockTab = 'vertical-slice';
          store.agentsBottomDockOpen = true;
        }}
      >
        <Icon name="play" size={13} />
        AGT-014 End-to-End Slice (Stage {store.agt014SliceStage}/6)
      </button>

      <button
        type="button"
        class="ais-btn"
        class:ais-btn-primary={store.agentsBottomDockTab === 'revisions'}
        onclick={() => {
          store.agentsBottomDockTab = 'revisions';
          store.agentsBottomDockOpen = true;
        }}
      >
        <Icon name="clock" size={13} />
        Revision Lineage ({store.selectedAgentRevisions.length})
      </button>

      <button
        type="button"
        class="ais-btn"
        class:ais-btn-primary={store.agentsBottomDockTab === 'migration'}
        onclick={() => {
          store.agentsBottomDockTab = 'migration';
          store.agentsBottomDockOpen = true;
        }}
      >
        <Icon name="shield" size={13} />
        Governance Policy Proposals ({store.policyProposals.length})
      </button>
    </div>

    <button
      type="button"
      class="ais-btn"
      aria-expanded={store.agentsBottomDockOpen}
      onclick={() => (store.agentsBottomDockOpen = !store.agentsBottomDockOpen)}
    >
      {store.agentsBottomDockOpen ? 'Collapse Dock' : 'Expand Dock'}
    </button>
  </div>

  {#if store.agentsBottomDockOpen}
    {#if store.agentsBottomDockTab === 'vertical-slice'}
      <div class="ais-panel-elevated space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong class="text-slate-100">
              Section 43 Governed Revision Lifecycle · AGT-014 Media Review Specialist (Simulated)
            </strong>
            <p class="text-[11px] text-slate-400">
              Demonstrates immutable baseline → draft → broken dependency detection → resolution →
              diff &amp; consumer impact → Evolution Lab receipt → owner release preserving pinned
              consumers.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              class="ais-btn ais-btn-primary"
              disabled={store.agt014SliceStage >= 6}
              onclick={() => store.advanceAgt014VerticalSlice()}
            >
              <Icon name="play" size={12} />
              {store.agt014SliceStage >= 6
                ? 'Slice Complete (Pins Preserved)'
                : `Advance to Stage ${store.agt014SliceStage + 1}`}
            </button>
            <button type="button" class="ais-btn" onclick={() => store.resetAgt014VerticalSlice()}>
              Reset Slice
            </button>
          </div>
        </div>

        <div class="flex flex-wrap gap-1.5">
          {#each sliceStageLabels as st (st.stage)}
            <span
              class="ais-badge {store.agt014SliceStage > st.stage
                ? 'ais-badge-verified'
                : store.agt014SliceStage === st.stage
                  ? 'ais-badge-agent'
                  : 'ais-badge-muted'}"
            >
              {st.label}
            </span>
          {/each}
        </div>

        <ul class="list-disc space-y-0.5 pl-4 text-[11px] text-slate-300">
          {#each store.agt014SliceLog as entry (entry)}
            <li>{entry}</li>
          {/each}
        </ul>
      </div>
    {:else if store.agentsBottomDockTab === 'revisions'}
      <div class="ais-table-wrap">
        <table class="ais-table">
          <thead>
            <tr>
              <th>Revision ID</th>
              <th>Version</th>
              <th>Parent</th>
              <th>Lifecycle State</th>
              <th>Write Authority</th>
              <th>Change Summary</th>
              <th>Select</th>
            </tr>
          </thead>
          <tbody>
            {#each store.selectedAgentRevisions as rev (rev.id)}
              <tr class:is-selected={store.selectedAgentRevision.id === rev.id}>
                <td class="font-mono text-[#a78bfa]">{rev.id}</td>
                <td class="font-mono font-semibold text-slate-100">{rev.version}</td>
                <td class="font-mono text-slate-400">{rev.parentRevisionId ?? 'root'}</td>
                <td>
                  <span class="ais-badge ais-badge-ops">{resolveAgentRevisionState(rev)}</span>
                </td>
                <td>{rev.defaultWriteAuthority}</td>
                <td class="text-slate-300">{rev.changeSummary}</td>
                <td>
                  <button
                    type="button"
                    class="ais-btn !py-1 !text-[11px]"
                    onclick={() => (store.selectedAgentRevisionId = rev.id)}
                  >
                    Inspect
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else}
      <div class="space-y-1.5">
        {#each store.policyProposals as prop (prop.id)}
          <div class="ais-panel-elevated flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="font-mono font-semibold text-amber-300">{prop.id}</span>
              <span class="ml-1 text-slate-200">
                {prop.agentId} ({prop.draftRevisionId}): {prop.existingPolicyRef.entityId}@{prop
                  .existingPolicyRef.revisionId} → {prop.proposedPolicyRef.entityId}@{prop
                  .proposedPolicyRef.revisionId}
              </span>
              <p class="text-[11px] text-slate-400">{prop.requestedAuthorityExpansion}</p>
            </div>
            <span class="ais-badge ais-badge-approval">{prop.status}</span>
          </div>
        {/each}
      </div>
    {/if}
  {/if}
</section>
