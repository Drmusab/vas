<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { AiSystemViewId } from '$lib/ai-system/navigation';
  import { aiSystemWorkspace, formatMicrosUsd } from '$lib/ai-system/workspace.svelte';

  let { activeView }: { activeView: AiSystemViewId } = $props();
  const store = aiSystemWorkspace();
</script>

<aside class="ais-panel ais-inspector-drawer" aria-label="AI System contextual inspector">
  <div class="ais-panel-header">
    <div class="ais-panel-title">
      <Icon name="scan" size={15} />
      <span>Control & Provenance Inspector</span>
    </div>
    <button
      type="button"
      class="ais-btn"
      aria-label="Close contextual inspector"
      onclick={() => (store.inspectorOpen = false)}
    >
      <Icon name="x" size={13} />
      Close
    </button>
  </div>

  {#if activeView === 'agents'}
    {@const agent = store.selectedAgent}
    {@const rev = store.selectedAgentRevision}
    <div class="space-y-2.5 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-1">
        <strong class="text-sm text-slate-100">{agent.id} · {agent.name}</strong>
        <span class="ais-badge ais-badge-agent">{rev.version} · {rev.releaseStatus}</span>
      </div>
      <p class="text-slate-300">{rev.mission}</p>

      <div class="ais-panel-elevated space-y-1">
        <div class="font-semibold text-slate-200">12-Section Agent DNA Summary</div>
        <div>
          <span class="text-slate-400">1. Identity:</span>
          {agent.id} ({agent.environmentLabel})
        </div>
        <div>
          <span class="text-slate-400">2. Role:</span>
          {rev.taxonomyRole} ({rev.executionBacking})
        </div>
        <div>
          <span class="text-slate-400">3. Instructions:</span>
          {rev.instructionRevisionRef.entityId}@{rev.instructionRevisionRef.revisionId}
        </div>
        <div>
          <span class="text-slate-400">4. Skills/Tools:</span>
          {rev.skillRefs.length} skills · {rev.toolRefs.length} tools
        </div>
        <div>
          <span class="text-slate-400">5. Model Policy:</span>
          {rev.modelPolicyRef.entityId}@{rev.modelPolicyRef.revisionId}
        </div>
        <div>
          <span class="text-slate-400">6. Context Access:</span>
          {rev.contextPolicyRef.entityId}@{rev.contextPolicyRef.revisionId}
        </div>
        <div>
          <span class="text-slate-400">7. Memory Policy:</span>
          {rev.memoryPolicyRef.entityId}@{rev.memoryPolicyRef.revisionId}
        </div>
        <div>
          <span class="text-slate-400">8. Permissions:</span>
          {rev.permissionPolicyRef.entityId}@{rev.permissionPolicyRef.revisionId} (Write:
          {rev.defaultWriteAuthority})
        </div>
        <div>
          <span class="text-slate-400">9. I/O Schemas:</span>
          {rev.inputSchemaRef.entityId} → {rev.outputSchemaRef.entityId}@{rev.outputSchemaRef
            .revisionId}
        </div>
        <div>
          <span class="text-slate-400">10. Budget Policy:</span>
          {rev.budgetPolicyRef.entityId}@{rev.budgetPolicyRef.revisionId}
        </div>
        <div>
          <span class="text-slate-400">11. Eval Suites:</span>
          {rev.evaluationSuiteRefs.map((s) => `${s.entityId}@${s.revisionId}`).join(', ')}
        </div>
        <div>
          <span class="text-slate-400">12. Workspaces:</span>
          {rev.allowedWorkspaceIds.join(', ')}
        </div>
      </div>

      <div class="ais-panel-elevated space-y-1">
        <div class="font-semibold text-slate-200">Eligibility & Dependency Gate</div>
        <span
          class="ais-badge {store.selectedAgentEligibility.eligible
            ? 'ais-badge-verified'
            : 'ais-badge-blocked'}"
        >
          {store.selectedAgentEligibility.eligible
            ? 'Eligible for Workspace'
            : 'Ineligible / Blocked'}
        </span>
        <ul class="mt-1 list-disc space-y-0.5 pl-4 text-slate-300">
          {#each store.selectedAgentEligibility.reasons as reason (reason)}
            <li>{reason}</li>
          {/each}
        </ul>
      </div>
    </div>
  {:else if activeView === 'skills-tools'}
    {@const cap = store.selectedCapabilityRevision}
    {@const cert = store.selectedCapabilityCertification}
    <div class="space-y-2.5 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-1">
        <strong class="text-sm text-slate-100">{cap.capabilityId}</strong>
        <span class="ais-badge ais-badge-cap">{cap.kind} · {cap.version}</span>
      </div>
      <p class="text-slate-300">{cap.description}</p>
      <div class="ais-panel-elevated space-y-1">
        <div><span class="text-slate-400">Source Ref:</span> {cap.sourceRef}</div>
        <div><span class="text-slate-400">Classification:</span> {cap.classification}</div>
        <div><span class="text-slate-400">Execution Kind:</span> {cap.executionKind}</div>
        <div>
          <span class="text-slate-400">Entry Point:</span>
          {cap.entryPointRef ?? 'None (never inferred from filename)'}
        </div>
        <div>
          <span class="text-slate-400">Lifecycle:</span>
          {cap.lifecycle} (Cert stage: {cert.effectiveStage})
        </div>
        <div><span class="text-slate-400">Data Transfer:</span> {cap.dataTransferRequirement}</div>
        <div>
          <span class="text-slate-400">License / Security:</span>
          {cap.licenseReviewStatus} / {cap.securityReviewStatus}
        </div>
        <div>
          <span class="text-slate-400">Consumers:</span>
          Agents [{cap.dependentAgentIds.join(', ') || 'none'}] · Workflows [{cap.dependentWorkflowIds.join(
            ', ',
          ) || 'none'}]
        </div>
      </div>
      <div class="ais-panel-elevated space-y-1">
        <div class="font-semibold text-slate-200">Known Limitations</div>
        <ul class="list-disc space-y-0.5 pl-4 text-slate-300">
          {#each cap.knownLimitations as lim (lim)}
            <li>{lim}</li>
          {/each}
        </ul>
      </div>
    </div>
  {:else if activeView === 'providers' || activeView === 'models'}
    {@const prv = store.selectedProvider}
    <div class="space-y-2.5 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-1">
        <strong class="text-sm text-slate-100">{prv.name}</strong>
        <span class="ais-badge ais-badge-ops">{prv.entityKind}</span>
      </div>
      <div class="ais-panel-elevated space-y-1">
        <div>
          <span class="text-slate-400">Adapter:</span>
          {prv.adapterId} ({prv.adapterVersion})
        </div>
        <div><span class="text-slate-400">Connectivity:</span> {prv.connectivityState}</div>
        <div><span class="text-slate-400">Authentication:</span> {prv.authenticationState}</div>
        <div><span class="text-slate-400">Compatibility:</span> {prv.compatibilityState}</div>
        <div><span class="text-slate-400">Readiness:</span> {prv.operationalReadiness}</div>
        <div>
          <span class="text-slate-400">Credential Ref:</span>
          {prv.mockCredentialRef ?? 'None (no secrets stored)'}
        </div>
        <div><span class="text-slate-400">Cancellation:</span> {prv.cancellationSupport}</div>
        <div><span class="text-slate-400">Data Residency:</span> {prv.dataResidency}</div>
        <div><span class="text-slate-400">Artifact Contract:</span> {prv.artifactContract}</div>
        <div>
          <span class="text-slate-400">Reserved Protocols:</span>
          {prv.reservedProtocols.join(', ') || 'None'}
        </div>
      </div>
    </div>
  {:else if store.selectedRun}
    {@const run = store.selectedRun}
    <div class="space-y-2.5 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-1">
        <strong class="text-sm text-slate-100">{run.id}</strong>
        <span class="ais-badge ais-badge-ops">{run.status}</span>
      </div>
      <p class="font-medium text-slate-200">{run.taskTitle}</p>
      <div class="ais-panel-elevated space-y-1">
        <div><span class="text-slate-400">Source Module:</span> {run.sourceModule}</div>
        <div>
          <span class="text-slate-400">Agents:</span>
          {run.agentRevisionRefs.map((a) => `${a.entityId}@${a.revisionId}`).join(', ')}
        </div>
        <div>
          <span class="text-slate-400">Context Snapshot:</span>
          {run.contextSnapshotRef.entityId}@{run.contextSnapshotRef.revisionId}
        </div>
        <div>
          <span class="text-slate-400">Selected Route:</span>
          {run.selectedRouteId ?? 'None'}
        </div>
        <div><span class="text-slate-400">Output Validity:</span> {run.outputValidity}</div>
        <div>
          <span class="text-slate-400">Execution Grants:</span>
          {run.executionGrantIds.join(', ') || 'None'}
        </div>
        <div>
          <span class="text-slate-400">Wall-Clock Latency:</span>
          {store.selectedRunTiming.wallClockMs} ms
        </div>
        <div>
          <span class="text-slate-400">Staged Artifacts:</span>
          {run.artifactRefs.join(', ') || 'None'}
        </div>
      </div>
      {#if store.selectedRunEvents.length > 0}
        {@const latest = store.selectedRunEvents[store.selectedRunEvents.length - 1]}
        <div class="ais-panel-elevated space-y-1">
          <div class="font-semibold text-slate-200">Latest Flight Event</div>
          <div class="text-sky-300">{latest.eventType} · {latest.occurredAt}</div>
          <p class="text-slate-300">{latest.summary}</p>
        </div>
      {/if}
    </div>
  {:else}
    <div class="ais-panel-elevated text-xs text-slate-400">
      No active workspace operational record selected. Switch to workspace <strong>VAS</strong> in Workspace
      Operational mode to inspect live simulated runs, context packets, and approvals.
    </div>
  {/if}

  <div class="mt-3 border-t border-[#2b3c4b]/70 pt-2.5 text-[11px] text-slate-400">
    <div class="font-semibold text-slate-300">Ownership Invariant</div>
    <p class="mt-0.5">
      Creative Workflows owns graphs · Studio Hub owns CIB sessions · Learning V19 owns experiential
      lessons · Media Library owns canonical assets ({formatMicrosUsd(0)} real spend).
    </p>
  </div>
</aside>
