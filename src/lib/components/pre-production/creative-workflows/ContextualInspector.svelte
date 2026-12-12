<script lang="ts">
  import Icon from '$lib/components/Icon.svelte';
  import type { StudioHandoffPreview } from '$lib/creative-workflows/domain';
  import type {
    CreativeWorkflowsStore,
    InspectorMode,
  } from '$lib/creative-workflows/workspace.svelte';

  let { store }: { store: CreativeWorkflowsStore } = $props();

  let handoffProvider = $state<'filmcraft-pro' | 'studio-03l' | 'davinci-bridge'>('filmcraft-pro');
  let handoffOperation =
    $state<StudioHandoffPreview['requestedOperation']>('prepare-editor-package');

  const MODES: readonly { id: InspectorMode; label: string }[] = [
    { id: 'node-properties', label: 'Properties' },
    { id: 'ports-io', label: 'Ports I/O' },
    { id: 'compatibility', label: 'Passport' },
    { id: 'subgraph-inspector', label: 'Subgraph' },
    { id: 'council', label: 'Council' },
    { id: 'patch-review', label: 'Patch (Gate 1)' },
    { id: 'artifact-review', label: 'Review (Gate 3)' },
    { id: 'graph-doctor', label: 'Doctor' },
    { id: 'temporal-binding', label: 'Temporal' },
    { id: 'artifact-lineage', label: 'Lineage' },
    { id: 'studio-handoff', label: 'Handoff' },
  ];

  let activeSchema = $derived(
    store.primarySelectedNodeDef
      ? store.parameterSchemas.find(
          (s) => s.id === store.primarySelectedNodeDef!.parameterSchemaRef.entityId,
        )
      : undefined,
  );

  let selectedComfy = $derived(
    store.comfyManifests.find((m) => m.id === store.selectedSubgraphId) ?? store.comfyManifests[0],
  );

  let selectedSubgraph = $derived(
    store.subgraphs.find((s) => s.id === store.selectedSubgraphId) ?? store.subgraphs[0],
  );

  let candidateLineage = $derived(store.inspectSelectedCandidateLineage());
</script>

<aside
  class="cw-right-rail"
  class:drawer-open={store.rightDrawerOpen}
  aria-label="Contextual Inspector"
>
  <div class="cw-rail-tabs" role="tablist" aria-label="Inspector modes">
    {#each MODES as mode (mode.id)}
      <button
        type="button"
        role="tab"
        aria-selected={store.inspectorMode === mode.id}
        class:active={store.inspectorMode === mode.id}
        onclick={() => (store.inspectorMode = mode.id)}
      >
        {mode.label}
      </button>
    {/each}
    {#if store.rightDrawerOpen}
      <button
        type="button"
        aria-label="Close right inspector"
        onclick={() => (store.rightDrawerOpen = false)}
      >
        ✕
      </button>
    {/if}
  </div>

  <div class="cw-rail-scroll">
    {#if store.inspectorMode === 'node-properties'}
      {#if store.primarySelectedNode && store.primarySelectedNodeDef}
        {@const node = store.primarySelectedNode}
        {@const def = store.primarySelectedNodeDef}
        <div class="cw-card space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="cw-pill info">{def.category} · {def.runtime}</span>
            <button type="button" class="cw-btn" onclick={() => store.toggleNodeEnabled(node.id)}>
              {node.enabled ? 'Disable Node' : 'Enable Node'}
            </button>
          </div>

          <label class="block space-y-1 text-[10px]">
            <span class="text-slate-400">Instance Label</span>
            <input
              class="cw-input w-full"
              dir="auto"
              aria-label="Selected node label"
              value={node.label}
              onchange={(e) =>
                store.renameNode(node.id, (e.currentTarget as HTMLInputElement).value)}
            />
          </label>

          <div class="border-t border-slate-800 pt-2">
            <strong class="block text-[10px] text-slate-300">
              Versioned Schema Parameters ({activeSchema?.id ?? 'none'})
            </strong>
            <div class="mt-2 space-y-2">
              {#each activeSchema?.fields ?? [] as field (field.key)}
                {@const existing = node.parameters.find((p) => p.key === field.key)}
                {#if field.kind === 'text'}
                  <label class="block space-y-1 text-[10px]">
                    <span class="text-slate-400">{field.label}</span>
                    <textarea
                      class="cw-textarea w-full"
                      rows="2"
                      dir="auto"
                      value={existing?.value.kind === 'text' ? existing.value.value : ''}
                      onchange={(e) =>
                        store.updateNodeParameter(node.id, field.key, {
                          kind: 'text',
                          value: (e.currentTarget as HTMLTextAreaElement).value,
                        })}></textarea>
                  </label>
                {:else if field.kind === 'number'}
                  <label class="block space-y-1 text-[10px]">
                    <span class="text-slate-400">
                      {field.label} ({field.min ?? 0}–{field.max ?? '∞'})
                    </span>
                    <input
                      type="number"
                      class="cw-input w-full"
                      value={existing?.value.kind === 'number' ? existing.value.value : 0}
                      onchange={(e) =>
                        store.updateNodeParameter(node.id, field.key, {
                          kind: 'number',
                          value: Number((e.currentTarget as HTMLInputElement).value),
                        })}
                    />
                  </label>
                {:else if field.kind === 'boolean'}
                  <label class="flex items-center justify-between gap-2 text-[10px]">
                    <span class="text-slate-300">{field.label}</span>
                    <input
                      type="checkbox"
                      checked={existing?.value.kind === 'boolean' ? existing.value.value : false}
                      onchange={(e) =>
                        store.updateNodeParameter(node.id, field.key, {
                          kind: 'boolean',
                          value: (e.currentTarget as HTMLInputElement).checked,
                        })}
                    />
                  </label>
                {:else if field.kind === 'enum'}
                  <label class="block space-y-1 text-[10px]">
                    <span class="text-slate-400">{field.label}</span>
                    <select
                      class="cw-select w-full"
                      value={existing?.value.kind === 'enum' ? existing.value.value : ''}
                      onchange={(e) =>
                        store.updateNodeParameter(node.id, field.key, {
                          kind: 'enum',
                          value: (e.currentTarget as HTMLSelectElement).value,
                        })}
                    >
                      {#each field.enumValues ?? [] as opt (opt)}
                        <option value={opt}>{opt}</option>
                      {/each}
                    </select>
                  </label>
                {:else if field.kind === 'reference'}
                  <label class="block space-y-1 text-[10px]">
                    <span class="text-slate-400">{field.label}</span>
                    <select
                      class="cw-select w-full"
                      aria-label={`Reference parameter ${field.key}`}
                      value={existing?.value.kind === 'reference'
                        ? existing.value.value.entityId
                        : ''}
                      onchange={(e) => {
                        const chosenId = (e.currentTarget as HTMLSelectElement).value;
                        const ent = store.workspaceEntities.find(
                          (x) => x.ref.entityId === chosenId,
                        );
                        if (ent) {
                          store.updateNodeParameter(node.id, field.key, {
                            kind: 'reference',
                            value: ent.ref,
                          });
                        }
                      }}
                    >
                      {#each store.workspaceEntities as ent (ent.ref.entityId)}
                        <option value={ent.ref.entityId}>
                          [{ent.workspaceId}] {ent.title} ({ent.ref.entityId}@{ent.ref.revisionId})
                        </option>
                      {/each}
                    </select>
                  </label>
                {/if}
              {/each}
            </div>
          </div>

          <div class="border-t border-slate-800 pt-2 text-[9.5px] text-slate-400">
            <strong class="block text-slate-300">Pinned Context References</strong>
            {#each node.contextRefs as r (`${r.entityId}-${r.revisionId}`)}
              <span class="cw-pill mr-1 mt-1">{r.entityId}@{r.revisionId}</span>
            {:else}
              <span>None pinned on instance.</span>
            {/each}
          </div>
        </div>
      {:else}
        <p class="text-[10px] text-slate-400">Select a node on Canvas to edit properties.</p>
      {/if}
    {:else if store.inspectorMode === 'ports-io'}
      {#if store.primarySelectedNode && store.primarySelectedNodeDef}
        {@const node = store.primarySelectedNode}
        {@const def = store.primarySelectedNodeDef}
        <div class="cw-card space-y-2.5 text-[10px]">
          <strong class="block text-slate-100">{node.label} — Typed Port Contracts</strong>
          <div>
            <div class="font-semibold text-cyan-300">Inputs ({def.inputPorts.length})</div>
            {#each def.inputPorts as ip (ip.id)}
              <div class="mt-1 rounded border border-slate-800 bg-slate-950/60 p-2">
                <div class="flex justify-between">
                  <strong>{ip.name}</strong>
                  <span class="cw-pill">{ip.type} · {ip.cardinality}</span>
                </div>
                <div class="text-[9px] text-slate-400">
                  Required: {ip.required ? 'Yes' : 'No'}
                  {#if ip.requiresApprovedAsset}
                    · Requires Approved Registered Asset
                  {/if}
                </div>
              </div>
            {:else}
              <p class="text-slate-400">No input ports (source context node).</p>
            {/each}
          </div>
          <div>
            <div class="font-semibold text-teal-300">Outputs ({def.outputPorts.length})</div>
            {#each def.outputPorts as op (op.id)}
              <div class="mt-1 rounded border border-slate-800 bg-slate-950/60 p-2">
                <div class="flex justify-between">
                  <strong>{op.name}</strong>
                  <span class="cw-pill">{op.type} · {op.cardinality}</span>
                </div>
                <button
                  type="button"
                  class="cw-btn mt-1.5 w-full text-[9px]"
                  onclick={() => (store.pendingSourcePort = { nodeId: node.id, portId: op.id })}
                >
                  Select Output Port for Connection
                </button>
              </div>
            {/each}
          </div>
        </div>
      {/if}
    {:else if store.inspectorMode === 'compatibility'}
      {#if store.primarySelectedNodeDef}
        {@const def = store.primarySelectedNodeDef}
        <div class="cw-card space-y-2 text-[10px]" aria-label="Node Compatibility Passport">
          <div class="flex items-center justify-between">
            <strong class="text-slate-100">Node Compatibility Passport</strong>
            <span class="cw-pill sim">{def.truthState}</span>
          </div>
          <dl class="space-y-1 text-slate-300">
            <div><span class="text-slate-500">Node Type ID:</span> {def.id}@{def.versionId}</div>
            <div><span class="text-slate-500">Library Tier:</span> {def.tier}</div>
            <div>
              <span class="text-slate-500">Source Package:</span>
              {def.sourcePackage ?? 'vas-core'}
            </div>
            <div><span class="text-slate-500">Delegated Runtime:</span> {def.runtime}</div>
            <div>
              <span class="text-slate-500">Verification State:</span>
              {def.verificationStatus}
            </div>
            <div><span class="text-slate-500">Side Effects:</span> {def.sideEffect}</div>
            <div><span class="text-slate-500">Resource Class:</span> {def.resourceClass}</div>
            <div>
              <span class="text-slate-500">Deterministic Cacheable:</span>
              {def.deterministicCacheable ? 'Yes' : 'No (Non-deterministic)'}
            </div>
            <div>
              <span class="text-slate-500">Capabilities:</span>
              {def.capabilityIds.join(', ') || 'none'}
            </div>
            <div>
              <span class="text-slate-500">Tool Permissions:</span>
              {def.requiredPermissionIds.join(', ') || 'none'}
            </div>
          </dl>
          {#if def.license}
            <div
              class="rounded border border-amber-500/40 bg-amber-950/30 p-2 text-[9.5px] text-amber-200"
            >
              <strong>License Notice ({def.license.spdxIdentifier}):</strong>
              <p class="mt-0.5">{def.license.commercialOutputNotes}</p>
              <p class="mt-0.5 text-amber-300">
                Copyleft Risk: {def.license.copyleftRisk} · Legal gate verified:
                {def.license.verifiedGate ? 'Yes' : 'No (UI metadata only)'}
              </p>
            </div>
          {/if}
        </div>
      {/if}
    {:else if store.inspectorMode === 'subgraph-inspector'}
      <div class="cw-card space-y-2.5 text-[10px]">
        <div class="flex items-center justify-between">
          <strong class="text-slate-100">Subgraph &amp; Native ComfyUI Inspector</strong>
          <span class="cw-pill sim">Encapsulated</span>
        </div>

        <label class="block space-y-1">
          <span class="text-slate-400">Select Subgraph Manifest</span>
          <select class="cw-select w-full" bind:value={store.selectedSubgraphId}>
            {#each store.subgraphs as sg (sg.id)}
              <option value={sg.id}>{sg.label} ({sg.id}@{sg.revisionId})</option>
            {/each}
          </select>
        </label>

        {#if selectedSubgraph}
          <div class="rounded border border-slate-800 bg-slate-950/70 p-2 space-y-1">
            <div><strong>Kind:</strong> {selectedSubgraph.kind}</div>
            <div>
              <strong>Pinned Revision:</strong>
              {selectedSubgraph.id}@{selectedSubgraph.revisionId}
            </div>
            <div><strong>Verification:</strong> {selectedSubgraph.verificationStatus}</div>
          </div>
        {/if}

        {#if selectedComfy && selectedSubgraph?.kind === 'comfyui-native'}
          <div class="flex gap-1">
            {#each ['creative', 'advanced', 'native'] as lvl (lvl)}
              <button
                type="button"
                class="cw-btn flex-1 text-[9px]"
                class:primary={store.comfyDetailLevel === lvl}
                onclick={() => (store.comfyDetailLevel = lvl as 'creative' | 'advanced' | 'native')}
              >
                {lvl}
              </button>
            {/each}
          </div>

          {#if store.comfyDetailLevel === 'creative'}
            <div class="rounded border border-slate-800 bg-slate-950/60 p-2 space-y-1">
              <strong>Creative Summary:</strong>
              <p class="text-slate-300">{selectedComfy.generationSummary}</p>
            </div>
          {:else if store.comfyDetailLevel === 'advanced'}
            <div class="rounded border border-slate-800 bg-slate-950/60 p-2 space-y-1.5">
              <div><strong>Target:</strong> {selectedComfy.executionTarget}</div>
              <div><strong>Cancellation:</strong> {selectedComfy.cancellationCapability}</div>
              <div>
                <strong>Required AI System Model Refs:</strong>
                {#each selectedComfy.modelRefs as m (m.entityId)}
                  <div class="text-teal-300">
                    • {m.label ?? m.entityId} ({m.entityId}@{m.revisionId})
                  </div>
                {/each}
              </div>
              <div>
                <strong>Required Custom Nodes:</strong>
                {#each selectedComfy.customNodeRefs as cn (cn.entityId)}
                  <div class="text-slate-300">• {cn.label ?? cn.entityId}@{cn.revisionId}</div>
                {/each}
              </div>
            </div>
          {:else}
            <div
              class="rounded border border-slate-800 bg-slate-950 p-2 font-mono text-[9px] text-slate-300"
            >
              <div>
                Read-Only Native API Graph Ref: {selectedComfy.nativeApiGraphRef
                  .entityId}@{selectedComfy.nativeApiGraphRef.revisionId}
              </div>
              {#each selectedComfy.exposedInputMappings as im (im.vasPortId)}
                <div>In {im.vasPortId} → Node #{im.nativeNodeId}.{im.nativeInputName}</div>
              {/each}
              {#each selectedComfy.exposedOutputMappings as om (om.vasPortId)}
                <div>Out {om.vasPortId} ← Node #{om.nativeNodeId}.{om.nativeOutputKey}</div>
              {/each}
            </div>
          {/if}

          <ul class="space-y-1 text-[9px] text-amber-200">
            {#each [...selectedComfy.licenseFindings, ...selectedComfy.compatibilityFindings] as note (note)}
              <li>• {note}</li>
            {/each}
          </ul>
        {/if}
      </div>
    {:else if store.inspectorMode === 'council'}
      <!-- Creative Council Chamber & Shared Blackboard (Sections 21, 22, 24) -->
      {@const session = store.activeCouncilSession}
      {#if session}
        <div class="space-y-2.5 text-[10px]" aria-label="Creative Council Chamber">
          <div class="cw-card space-y-1.5">
            <div class="flex items-center justify-between">
              <strong class="text-slate-100">Creative Council Chamber</strong>
              <span class="cw-pill agent">{session.status}</span>
            </div>
            <p class="text-slate-300"><strong>Goal Brief:</strong> {session.goal}</p>
            <div class="text-[9px] text-slate-400">
              Rounds: {session.reviewRoundsCompleted} / {store.data.policy.maxCouncilReviewRounds} · Max
              Concurrent Specialists: {store.data.policy.maxConcurrentSpecialists}
            </div>
            <button
              type="button"
              class="cw-btn council w-full"
              disabled={session.reviewRoundsCompleted >= store.data.policy.maxCouncilReviewRounds}
              onclick={() => store.simulateCouncilReviewRound()}
            >
              <Icon name="sparkles" size={12} />
              <span>Simulate Bounded Review Round</span>
            </button>
          </div>

          <div class="cw-card space-y-1.5">
            <strong class="block text-slate-200">Active Governance &amp; Specialists</strong>
            {#each store.specialists.filter( (s) => session.activeSpecialistIds.includes(s.id) ) as sp (sp.id)}
              <div class="rounded border border-slate-800 bg-slate-950/60 p-1.5">
                <div class="flex items-center justify-between">
                  <strong>{sp.name}</strong>
                  <span class="cw-pill"
                    >{sp.deterministicController ? 'Deterministic' : 'Simulated AI'}</span
                  >
                </div>
                <p class="mt-0.5 text-[9px] text-slate-400">{sp.summary}</p>
              </div>
            {/each}
          </div>

          <div class="cw-card space-y-1.5">
            <strong class="block text-slate-200">Shared Blackboard Findings</strong>
            {#each store.selectedProposal?.findings ?? [] as fnd (fnd.id)}
              <div class="rounded border border-slate-800 bg-slate-950/70 p-2">
                <div class="flex items-center justify-between">
                  <span class="cw-pill" class:err={fnd.severity === 'blocking'}>
                    {fnd.category} · {fnd.severity}
                  </span>
                  <span class="text-[8.5px] text-slate-400">{fnd.basis}</span>
                </div>
                <p class="mt-1 text-slate-200">{fnd.explanation}</p>
                {#if fnd.suggestedAction}
                  <p class="mt-1 text-[9px] text-teal-300">Action: {fnd.suggestedAction}</p>
                {/if}
              </div>
            {/each}
          </div>

          <div class="cw-card space-y-1.5">
            <strong class="block text-slate-200">Alternatives Decision Matrix</strong>
            {#each store.selectedProposal?.alternatives ?? [] as alt (alt.id)}
              <div class="rounded border border-slate-800 bg-slate-950/60 p-1.5">
                <strong class="text-slate-100">{alt.title}</strong>
                <p class="text-[9px] text-slate-300">{alt.rationale}</p>
                <p class="text-[8.5px] text-amber-200">Trade-off: {alt.tradeoff}</p>
              </div>
            {/each}
            <button
              type="button"
              class="cw-btn primary w-full"
              onclick={() => (store.inspectorMode = 'patch-review')}
            >
              Review Typed Graph Patch (Gate 1) →
            </button>
          </div>
        </div>
      {:else}
        <p class="cw-card" role="status">No Council session is configured for this workflow.</p>
      {/if}
    {:else if store.inspectorMode === 'patch-review'}
      <!-- Gate 1: Typed Graph Patch Review -->
      <div class="space-y-2.5 text-[10px]" aria-label="Graph Patch Review">
        <div class="cw-card space-y-2">
          <div class="flex items-center justify-between">
            <strong class="text-slate-100">Gate 1 — Graph Patch Review</strong>
            <span
              class="cw-pill"
              class:ok={store.selectedProposal?.status === 'applied'}
              class:err={store.selectedProposal?.status === 'stale' ||
                store.selectedPatchPreview?.staleAgainstCurrent}
            >
              {store.selectedPatchPreview?.staleAgainstCurrent
                ? 'stale'
                : (store.selectedProposal?.status ?? 'none')}
            </span>
          </div>

          <select class="cw-select w-full" bind:value={store.selectedProposalId}>
            {#each store.workspaceProposals as p (p.id)}
              <option value={p.id}>{p.title} ({p.status})</option>
            {/each}
          </select>

          {#if store.selectedProposal && store.selectedPatchPreview}
            {@const prop = store.selectedProposal}
            {@const prev = store.selectedPatchPreview}
            <p class="text-slate-300">{prop.summary}</p>
            <div class="rounded border border-slate-800 bg-slate-950/70 p-2 space-y-1 text-[9.5px]">
              <div>Base Revision: <span class="font-mono">{prop.baseWorkflowRevisionId}</span></div>
              <div>Current Revision: <span class="font-mono">{store.activeRevision.id}</span></div>
              <div>
                Added Nodes: +{prev.diff.addedNodeIds.length} ({prev.diff.addedNodeIds.join(', ') ||
                  '0'})
              </div>
              <div>Modified Nodes: {prev.diff.modifiedNodeIds.length}</div>
              <div>Added Edges: +{prev.diff.addedEdgeIds.length}</div>
              <div>Downstream Impact: {prev.affectedDownstreamNodeIds.length} node(s)</div>
              <div>Validation Blockers: {prev.blockingFindings.length}</div>
            </div>

            {#if prev.staleAgainstCurrent}
              <div class="rounded border border-amber-500/50 bg-amber-950/40 p-2 text-amber-200">
                Proposal is <strong>stale</strong> because the graph changed after the proposal was
                created. Automatic application is prevented.
                <button
                  type="button"
                  class="cw-btn mt-1.5 w-full"
                  onclick={() => store.refreshStaleProposalBase(prop.id)}
                >
                  Rebase &amp; Revalidate Against {store.activeRevision.id}
                </button>
              </div>
            {:else if prop.status !== 'applied' && prop.status !== 'rejected'}
              <button
                type="button"
                class="cw-btn primary w-full"
                disabled={!prev.validToApprove}
                onclick={() => store.approveAndApplySelectedPatch()}
              >
                <Icon name="check" size={12} />
                <span>Approve Gate 1 &amp; Commit New Revision</span>
              </button>
              <p class="text-[9px] text-slate-400">
                Approving Gate 1 commits an atomic graph revision only; it never triggers execution.
              </p>
            {/if}
          {/if}
        </div>
      </div>
    {:else if store.inspectorMode === 'artifact-review'}
      <!-- Gate 3: Candidate Review & Library Registration Proposal -->
      <div class="space-y-2.5 text-[10px]" aria-label="Candidate Artifact Review">
        <div class="cw-card space-y-2">
          <div class="flex items-center justify-between">
            <strong class="text-slate-100">Gate 3 — Candidate Review &amp; Registration</strong>
            <span class="cw-pill sim">Decoupled from Runtime</span>
          </div>

          <select class="cw-select w-full" bind:value={store.selectedCandidateId}>
            {#each store.workspaceCandidates as cand (cand.id)}
              <option value={cand.id}>
                {cand.label} [{cand.quarantinedLateArrival ? 'QUARANTINED' : cand.reviewStatus}]
              </option>
            {/each}
          </select>

          {#if store.selectedCandidate}
            {@const cand = store.selectedCandidate}
            {#if cand.artifactRef.previewRef}
              <img
                src={cand.artifactRef.previewRef}
                alt={cand.label}
                class="h-28 w-full rounded border border-slate-700 object-cover"
              />
            {/if}
            <div class="space-y-1 text-[9.5px] text-slate-300">
              <div>
                <strong>Staging Ref:</strong>
                <span class="font-mono">{cand.artifactRef.stagingRef}</span>
              </div>
              <div>
                <strong>Freshness:</strong>
                {cand.freshness} · <strong>Review:</strong>
                {cand.reviewStatus}
              </div>
              <div>
                <strong>Producing node</strong> · {cand.context.nodeId} · {cand.artifactRef
                  .mediaType}
              </div>
              <div>
                <strong>Run / Attempt:</strong>
                {cand.context.runId} / {cand.context.attemptId}
              </div>
              {#if cand.registeredAssetRef}
                <div class="text-emerald-300">
                  <strong>Registered Library Ref:</strong>
                  {cand.registeredAssetRef.assetId}@{cand.registeredAssetRef.assetVersionId}
                </div>
              {/if}
            </div>

            <div class="space-y-1 border-t border-slate-800 pt-1.5">
              <strong class="block text-slate-300">Defined Evaluation Rubric (No Fake %)</strong>
              {#each cand.rubric as item (item.criterion)}
                <div class="flex items-center justify-between text-[9px]">
                  <span>{item.criterion}: {item.basis}</span>
                  <span class="cw-pill" class:ok={item.status === 'pass'}>{item.status}</span>
                </div>
              {/each}
            </div>

            {#if cand.quarantinedLateArrival}
              <div class="rounded border border-red-500/50 bg-red-950/40 p-2 text-red-200">
                Late candidate arrived after cancellation request. Quarantined from automatic
                registration.
                <button
                  type="button"
                  class="cw-btn mt-1.5 w-full"
                  onclick={() => store.releaseQuarantineForReview(cand.id)}
                >
                  Release Quarantine for Explicit Human Review
                </button>
              </div>
            {:else}
              <div class="flex gap-1.5 pt-1">
                <button
                  type="button"
                  class="cw-btn primary flex-1"
                  onclick={() => store.approveAndRegisterCandidate(cand.id)}
                >
                  Approve Gate 3 &amp; Register
                </button>
                <button
                  type="button"
                  class="cw-btn danger"
                  onclick={() => store.rejectCandidate(cand.id)}
                >
                  Reject
                </button>
              </div>
            {/if}
          {/if}
        </div>
      </div>
    {:else if store.inspectorMode === 'graph-doctor'}
      <!-- Deterministic Graph Doctor (Section 27) -->
      {@const s = store.graphValidation.summary}
      <div class="space-y-2.5 text-[10px]" aria-label="Graph Doctor Diagnostics">
        <div class="cw-card space-y-1.5">
          <strong class="block text-slate-100">Graph Doctor — Separated Validation Levels</strong>
          <div class="grid grid-cols-2 gap-1 text-[9px]">
            <span class="cw-pill" class:ok={s.structurallyValid} class:err={!s.structurallyValid}>
              Structural: {s.structurallyValid ? 'Valid' : 'Blocked'}
            </span>
            <span class="cw-pill" class:ok={s.configurationValid} class:err={!s.configurationValid}>
              Config: {s.configurationValid ? 'Valid' : 'Blocked'}
            </span>
            <span class="cw-pill" class:ok={s.policyValid} class:err={!s.policyValid}>
              Policy: {s.policyValid ? 'Valid' : 'Blocked'}
            </span>
            <span
              class="cw-pill"
              class:ok={s.localSimulationEligible}
              class:err={!s.localSimulationEligible}
            >
              Local Sim: {s.localSimulationEligible ? 'Eligible' : 'Blocked'}
            </span>
            <span class="cw-pill sim col-span-2">
              External Runtime Execution: {s.externallyExecutable} (Frontend Only)
            </span>
          </div>
        </div>

        {#each store.graphValidation.findings as fnd (fnd.id)}
          <div class="cw-card space-y-1">
            <div class="flex items-center justify-between">
              <span
                class="cw-pill"
                class:err={fnd.severity === 'blocking'}
                class:sim={fnd.severity === 'warning'}
              >
                {fnd.severity} · {fnd.code}
              </span>
              {#if fnd.nodeIds[0]}
                <button
                  type="button"
                  class="text-[9px] text-teal-300 underline"
                  onclick={() => (store.selectedNodeIds = [fnd.nodeIds[0]])}
                >
                  Focus Node
                </button>
              {/if}
            </div>
            <p class="text-slate-200">{fnd.message}</p>
            <p class="text-[9px] text-slate-400">Constraint: {fnd.constraint}</p>
            {#if fnd.code === 'STALE_CONTEXT_REVISION' && fnd.relatedRefs[1]}
              <button
                type="button"
                class="cw-btn mt-1 w-full"
                onclick={() => store.acceptReferenceRevision(fnd.id)}
              >
                Update graph references to {fnd.relatedRefs[1].entityId}@{fnd.relatedRefs[1]
                  .revisionId}
              </button>
            {:else if fnd.suggestedFix}
              <button
                type="button"
                class="cw-btn mt-1 w-full text-[9px]"
                onclick={() => store.applySuggestedDoctorFix(fnd.id)}
              >
                Apply Reviewed Fix ({fnd.suggestedFix.op})
              </button>
            {/if}
          </div>
        {:else}
          <div class="cw-card text-emerald-300">Zero blocking or warning findings.</div>
        {/each}
      </div>
    {:else if store.inspectorMode === 'temporal-binding'}
      <div class="space-y-2.5 text-[10px]" aria-label="Temporal Binding Inspector">
        <div class="cw-card space-y-1.5">
          <strong class="block text-slate-100">Temporal Content-Time Associations</strong>
          <p class="text-[9px] text-slate-400">
            Associates workflow outputs with Scene, Shot, Beat, or Content-Time windows. Frame/track
            editing remains owned by Studio &amp; external editors.
          </p>
          {#each store.workspaceTemporalBindings as res (res.binding.id)}
            <div class="rounded border border-slate-800 bg-slate-950/70 p-2 space-y-1">
              <div class="flex items-center justify-between">
                <strong>{res.binding.label}</strong>
                <span
                  class="cw-pill"
                  class:ok={res.binding.status === 'current'}
                  class:sim={res.binding.status === 'stale'}
                  class:err={res.binding.status === 'unresolved'}
                >
                  {res.binding.status}
                </span>
              </div>
              <div class="text-[9px] text-slate-400">
                Asset:
                {res.binding.registeredAssetRef
                  ? `${res.binding.registeredAssetRef.assetId}@${res.binding.registeredAssetRef.assetVersionId}`
                  : `Candidate ${res.binding.candidateArtifactId ?? 'Unbound'}`}
              </div>
            </div>
          {/each}
        </div>
      </div>
    {:else if store.inspectorMode === 'artifact-lineage'}
      <div class="cw-card space-y-2 text-[10px]" aria-label="Artifact Lineage Viewer">
        <strong class="block text-slate-100">Artifact Provenance &amp; Lineage Chain</strong>
        {#if store.selectedCandidate && candidateLineage}
          {@const lin = candidateLineage.lineage}
          <ol class="space-y-1.5 border-l-2 border-teal-500/50 pl-3 text-[9.5px]">
            <li>
              <strong>1. Scene / Shot Context:</strong>
              {lin.sceneRef?.entityId ?? '—'} · {lin.shotRef?.entityId ?? '—'}
            </li>
            <li>
              <strong>2. Workflow Revision:</strong>
              <span class="font-mono">{lin.workflowRevisionId}</span>
            </li>
            <li><strong>3. Execution Run:</strong> {lin.runId}</li>
            <li>
              <strong>4. Generating Node &amp; Attempt:</strong>
              {lin.nodeId} ({lin.attemptId})
            </li>
            <li><strong>5. Staged Candidate:</strong> {lin.candidateId}</li>
            <li>
              <strong>6. Canonical Library Asset:</strong>
              {lin.registeredAssetRef
                ? `${lin.registeredAssetRef.assetId}@${lin.registeredAssetRef.assetVersionId}`
                : 'Not yet registered in Library'}
            </li>
          </ol>
        {/if}
      </div>
    {:else if store.inspectorMode === 'studio-handoff'}
      <div class="cw-card space-y-2.5 text-[10px]" aria-label="Studio Hub CIB Handoff">
        <div class="flex items-center justify-between">
          <strong class="text-slate-100">Studio Hub / CIB Handoff Preview</strong>
          <span class="cw-pill sim">One-Writer Safe</span>
        </div>
        <p class="text-[9px] text-slate-400">
          Prepares versioned asset &amp; temporal packages for FilmCraft or Studio 03L without
          directly mutating external timelines.
        </p>
        <label class="block space-y-1">
          <span class="text-slate-400">Selected artifact</span>
          <select class="cw-select w-full" bind:value={store.selectedCandidateId}>
            {#each store.workspaceCandidates as candidate (candidate.id)}
              <option value={candidate.id}>{candidate.label} · {candidate.reviewStatus}</option>
            {/each}
          </select>
        </label>
        <label class="block space-y-1">
          <span class="text-slate-400">Target Creative Provider</span>
          <select class="cw-select w-full" bind:value={handoffProvider}>
            <option value="filmcraft-pro">FilmCraft Pro (Initial External Target)</option>
            <option value="studio-03l">VAS Studio Gate 03L</option>
            <option value="davinci-bridge">DaVinci Resolve CIB Adapter</option>
          </select>
        </label>
        <label class="block space-y-1">
          <span class="text-slate-400">Requested Operation</span>
          <select class="cw-select w-full" bind:value={handoffOperation}>
            <option value="prepare-editor-package">Prepare Editor Package</option>
            <option value="import-media">Import Approved Media Refs</option>
            <option value="open-external-editor">Open External Editor (Readiness Checked)</option>
          </select>
        </label>
        <button
          type="button"
          class="cw-btn primary w-full"
          onclick={() => store.createStudioHandoff(handoffProvider, handoffOperation)}
        >
          Prepare Versioned CIB Handoff Preview
        </button>

        {#each store.data.handoffPreviews.filter((h) => h.workspaceId === store.activeWorkspace.id) as hp (hp.id)}
          <div class="rounded border border-slate-800 bg-slate-950/80 p-2 space-y-1 text-[9px]">
            <div class="flex items-center justify-between">
              <strong>{hp.targetProviderId} · {hp.requestedOperation}</strong>
              <span
                class="cw-pill"
                class:ok={hp.status === 'reviewed'}
                class:err={hp.status === 'blocked'}
              >
                {hp.status} (Simulated)
              </span>
            </div>
            <div>Approved Registered Assets: {hp.approvedArtifactRefs.length}</div>
            {#if hp.blockingReasons.length > 0}
              <div class="text-red-300">Blocked: {hp.blockingReasons.join(' ')}</div>
            {/if}
          </div>
        {/each}
      </div>
    {/if}
  </div>
</aside>
