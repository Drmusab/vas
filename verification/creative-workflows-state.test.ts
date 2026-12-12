import test from 'node:test';
import assert from 'node:assert/strict';
import { simulatePlanOutputs } from '../src/lib/creative-workflows/execution.ts';

import {
  DEFAULT_MVP_AGENT_POLICY,
  type ApprovalRecord,
  type CouncilProposal,
  type GraphEdge,
  type SubgraphManifest,
  type TemporalBinding,
  type WorkflowRun,
} from '../src/lib/creative-workflows/domain.ts';
import {
  COMFY_SUBGRAPH_MANIFESTS,
  NODE_DEFINITIONS,
  PARAMETER_SCHEMAS,
  SUBGRAPH_MANIFESTS,
  createCreativeWorkflowsFixtures,
  generateBenchmarkGraph,
} from '../src/lib/creative-workflows/fixtures.ts';
import {
  COUNCIL_SPECIALISTS,
  RUNTIME_CAPABILITY_DESCRIPTORS,
  SKILLS_MAP_SNAPSHOT_SUMMARY,
  resolveCreativeSkillDescriptors,
} from '../src/lib/creative-workflows/skills-adapters.ts';
import {
  applyGraphPatch,
  buildRegistrationProposal,
  buildStudioHandoffPreview,
  calculateGraphImpact,
  compareWorkflowRevisions,
  consumeMockBudget,
  correlateNodeAttempt,
  detectGraphCycles,
  detectRecursiveSubgraphs,
  evaluateAgentPolicy,
  evaluateApprovalScope,
  evaluateCancellationState,
  exportWorkflowManifest,
  invalidateStaleApprovals,
  prepareExecutionPlan,
  prepareRetryPlan,
  previewGraphPatch,
  propagateStaleState,
  reduceRunEvent,
  resolveCompatibleNodes,
  resolveDependencyClosure,
  resolveSubgraphManifest,
  resolveTemporalBinding,
  validateArtifactLineage,
  validateConnection,
  validateGraph,
  validateGraphPatch,
  validateNodeDefinition,
  validateNodeParameters,
  validateRunTransition,
  validateWorkflowImportManifest,
  type GraphValidationContext,
  type ReducedRunState,
} from '../src/lib/creative-workflows/services.ts';

function makeContext(data = createCreativeWorkflowsFixtures()): GraphValidationContext {
  return {
    definitions: NODE_DEFINITIONS,
    parameterSchemas: PARAMETER_SCHEMAS,
    subgraphs: SUBGRAPH_MANIFESTS,
    runtimes: RUNTIME_CAPABILITY_DESCRIPTORS,
    skills: resolveCreativeSkillDescriptors(),
    entities: data.entities,
    temporalBindings: data.temporalBindings,
    approvals: data.approvals,
    policy: data.policy,
  };
}

test('Full validation rejects duplicate edge IDs even when their endpoints differ', () => {
  const ctx = makeContext();
  const { revision } = generateBenchmarkGraph(25, 'VAS', 'valley');
  const edges = revision.edges.map((edge, i) =>
    i === 1 ? { ...edge, id: revision.edges[0].id } : edge,
  );
  const result = validateGraph({ ...revision, edges }, ctx);
  assert.equal(result.summary.localSimulationEligible, false);
  assert.ok(result.findings.some((f) => f.code === 'GRAPH_DUPLICATE_EDGE_ID'));
  assert.ok(validateConnection(revision.edges[0], revision, ctx.definitions).valid);
  const bilingual = generateBenchmarkGraph(25, 'vas-workspace', 'vsa');
  assert.notEqual(bilingual.revision.workflowId, revision.workflowId);
  assert.ok(validateGraph(bilingual.revision, ctx).summary.localSimulationEligible);
});

test('Plan identity, reservations and candidate lineage follow the approved execution scope', () => {
  const data = createCreativeWorkflowsFixtures();
  const ctx = makeContext(data);
  const rev = data.revisions.find((r) => r.id === 'wf-scene04-rev-2')!;
  const prepare = (id: string) =>
    prepareExecutionPlan(
      rev,
      { kind: 'selected-node', targetNodeId: id },
      'snapshot',
      data.budgetLedger,
      data.policy,
      ctx,
    );
  const scene = prepare('n-scene-ctx');
  const generation = prepare('n-comfy-gen');
  assert.ok(scene.plan && generation.plan);
  assert.equal(generation.plan.id, prepare('n-comfy-gen').plan?.id);
  assert.notEqual(scene.plan.id, generation.plan.id);
  assert.equal(scene.budget?.generationAttempts, 0);
  assert.equal(scene.budget?.estimatedProviderSpendUsd, 0);
  assert.equal(generation.budget?.generationAttempts, 1);
  const outputs = (plan: NonNullable<typeof generation.plan>) =>
    simulatePlanOutputs(plan, rev, 'run-test', ctx.definitions, ctx.runtimes, ctx.entities);
  assert.equal(outputs(scene.plan).candidates.length, 0);
  const { candidates, events } = outputs(generation.plan);
  assert.equal(candidates.length, 1);
  const candidate = candidates[0];
  assert.equal(candidate.context.nodeId, 'n-comfy-gen');
  assert.equal(candidate.context.shotRef?.entityId, 'SH-042');
  assert.equal(candidate.seed, 408192);
  assert.equal(candidate.artifactRef.mediaType, 'image');
  assert.equal(candidate.reviewStatus, 'pending');
  const writes = events.flatMap(({ event }) =>
    event.kind === 'node-completed' && event.outputRefs.includes(candidate.id) ? [event] : [],
  );
  assert.equal(writes.length, 1);
  assert.equal(writes[0].nodeId, candidate.context.nodeId);
  assert.equal(writes[0].attemptId, candidate.context.attemptId);
  assert.ok(
    events.some(
      ({ event }) => event.kind === 'artifact-staged' && event.candidateId === candidate.id,
    ),
  );
  assert.deepEqual(outputs(generation.plan), {
    candidates,
    events,
    durationMs: (events.length - 1) * 1000,
  });
});

test('Identical node and candidate IDs in another workspace stay outside a revision impact', () => {
  const data = createCreativeWorkflowsFixtures();
  const rev = data.revisions.find((r) => r.id === 'wf-scene04-rev-2')!;
  const candidate = data.candidates.find((c) => c.id === 'cand-04-doc-real')!;
  const foreign = {
    ...candidate,
    context: { ...candidate.context, workspaceId: 'another-workspace' },
  };
  const change = {
    entityId: 'SH-042',
    revisionId: 'new',
    workspaceId: rev.workspaceId,
    projectId: rev.projectId,
  };
  const impact = (ref: typeof change) =>
    propagateStaleState(
      ref,
      rev,
      NODE_DEFINITIONS,
      data.temporalBindings,
      [candidate, foreign],
      data.proposals,
      data.approvals,
    );
  assert.equal(impact(change).candidates[0].freshness, 'stale');
  assert.equal(impact(change).candidates[1], foreign);
  assert.equal(
    impact({ ...change, workspaceId: 'another-workspace' }).impact.allStaleNodeIds.length,
    0,
  );
});

test('Skills Map & Registry Integration: resolves all 8 candidate creative skills from 306-skill catalog without Python execution', () => {
  assert.equal(SKILLS_MAP_SNAPSHOT_SUMMARY.totalSkills, 306);
  assert.equal(SKILLS_MAP_SNAPSHOT_SUMMARY.lifecycleStageCount, 12);
  assert.equal(SKILLS_MAP_SNAPSHOT_SUMMARY.totalScripts, 1932);
  assert.equal(SKILLS_MAP_SNAPSHOT_SUMMARY.supportingFilesCount, 6368);
  assert.equal(SKILLS_MAP_SNAPSHOT_SUMMARY.totalFindings, 274);
  assert.equal(SKILLS_MAP_SNAPSHOT_SUMMARY.discoveryResearchSkills, 91);

  const descriptors = resolveCreativeSkillDescriptors();
  assert.equal(descriptors.length, 8);
  assert.ok(descriptors.every((d) => d.registryStatus === 'prototype'));
  assert.ok(descriptors.every((d) => d.verificationStatus === 'not-verified'));
  const manifestSkill = descriptors.find((d) => d.skillId === 'story-asset-manifest')!;
  assert.equal(manifestSkill.registryRecordId, 'story-asset-manifest-skill');
  assert.equal(COMFY_SUBGRAPH_MANIFESTS[0].verificationStatus, 'not-verified');
});

test('Scenario A & Graph Tests: typed port validation rejects image→audio, input→input, duplicates, cardinality, cycles, and recursive subgraphs while preserving original graph', () => {
  const data = createCreativeWorkflowsFixtures();
  const ctx = makeContext(data);
  const baseRev = data.revisions.find((r) => r.id === 'wf-scene04-rev-2')!;
  const snapshotBefore = JSON.stringify(baseRev);

  // Baseline valid graph passes structural, config, policy, and local simulation checks
  const validCheck = validateGraph(baseRev, ctx);
  assert.equal(validCheck.summary.structurallyValid, true);
  assert.equal(validCheck.summary.configurationValid, true);
  assert.equal(validCheck.summary.policyValid, true);
  assert.equal(validCheck.summary.localSimulationEligible, true);
  assert.equal(validCheck.summary.externallyExecutable, 'not-verified');

  // Add Voice Synthesis node (which has audio-only input `in-ref-audio`) to test Scenario A
  const withAudioTarget = {
    ...baseRev,
    nodes: [
      ...baseRev.nodes,
      {
        id: 'n-audio-synth',
        definitionId: 'def-audio-voice-synth',
        definitionVersionId: 'v1.0',
        label: 'Voice Synth',
        parameters: [
          { key: 'languageTag', value: { kind: 'enum' as const, value: 'en-US' } },
          { key: 'voiceDirection', value: { kind: 'text' as const, value: 'Calm' } },
        ],
        contextRefs: [],
        enabled: true,
      },
    ],
  };

  // Scenario A: Connect image-ref output (`n-comfy-gen.out-image`) to audio-only input (`n-audio-synth.in-ref-audio`)
  const badMediaEdge: GraphEdge = {
    id: 'e-bad-img-to-audio',
    source: { nodeId: 'n-comfy-gen', portId: 'out-image' },
    target: { nodeId: 'n-audio-synth', portId: 'in-ref-audio' },
    kind: 'data',
  };
  const resA = validateConnection(badMediaEdge, withAudioTarget, NODE_DEFINITIONS);
  assert.equal(resA.valid, false);
  assert.equal(resA.code, 'PORT_TYPE_INCOMPATIBLE');
  assert.match(resA.reason ?? '', /image-ref.*audio-ref/);
  // Original graph unchanged
  assert.equal(JSON.stringify(baseRev), snapshotBefore);

  // Input -> Input direction rejected
  const badDir = validateConnection(
    {
      id: 'e-in-to-in',
      source: { nodeId: 'n-comfy-gen', portId: 'in-prompt' },
      target: { nodeId: 'n-audio-synth', portId: 'in-voice-script' },
      kind: 'data',
    },
    withAudioTarget,
    NODE_DEFINITIONS,
  );
  assert.equal(badDir.valid, false);
  assert.equal(badDir.code, 'EDGE_DIRECTION_INVALID');

  // Duplicate connection rejected
  const dupRes = validateConnection(
    { ...baseRev.edges[0], id: 'e-dup' },
    baseRev,
    NODE_DEFINITIONS,
  );
  assert.equal(dupRes.valid, false);
  assert.equal(dupRes.code, 'EDGE_DUPLICATE_CONNECTION');

  // Single-cardinality input violation rejected (`n-comfy-gen.in-prompt` already connected)
  const cardRes = validateConnection(
    {
      id: 'e-card-exceeded',
      source: { nodeId: 'n-script-block', portId: 'out-narration-text' },
      target: { nodeId: 'n-comfy-gen', portId: 'in-prompt' },
      kind: 'data',
    },
    baseRev,
    NODE_DEFINITIONS,
  );
  assert.equal(cardRes.valid, false);
  assert.equal(cardRes.code, 'PORT_CARDINALITY_SINGLE_EXCEEDED');

  // Unapproved candidate -> Approved-Asset-Only Studio Handoff rejected + converter suggested
  const unapprovedHandoff = validateConnection(
    {
      id: 'e-unapproved-handoff',
      source: { nodeId: 'n-stage-artifact', portId: 'out-candidate' },
      target: { nodeId: 'n-studio-handoff', portId: 'in-approved-asset' },
      kind: 'data',
    },
    baseRev,
    NODE_DEFINITIONS,
  );
  assert.equal(unapprovedHandoff.valid, false);
  assert.equal(unapprovedHandoff.code, 'UNAPPROVED_CANDIDATE_HANDOFF_REJECTED');
  assert.equal(unapprovedHandoff.suggestedConverterDefinitionId, 'def-artifact-register-proposal');

  // Cycle detection
  const cyclicEdges: GraphEdge[] = [
    ...baseRev.edges,
    {
      id: 'e-cycle-back',
      source: { nodeId: 'n-human-select', portId: 'out-selected-candidate' },
      target: { nodeId: 'n-stage-artifact', portId: 'in-media' },
      kind: 'data',
    },
  ];
  const cycleRes = detectGraphCycles(baseRev.nodes, cyclicEdges);
  assert.equal(cycleRes.hasCycle, true);
  assert.ok(cycleRes.cycleEdgeIds.includes('e-cycle-back'));

  // Dependency closure & compatible nodes
  const closure = resolveDependencyClosure(
    baseRev,
    { kind: 'selected-node', targetNodeId: 'n-stage-artifact' },
    NODE_DEFINITIONS,
  );
  assert.ok(closure.upstreamNodeIds.includes('n-comfy-gen'));
  assert.ok(closure.upstreamNodeIds.includes('n-prompt-compile'));
  assert.ok(!closure.orderedNodeIds.includes('n-studio-handoff'));

  const imgOutPort = NODE_DEFINITIONS.find((d) => d.id === 'def-subgraph-comfy-keyframe')!
    .outputPorts[0];
  const suggestions = resolveCompatibleNodes(imgOutPort, NODE_DEFINITIONS);
  assert.ok(suggestions.some((s) => s.definition.id === 'def-image-upscale'));
  assert.ok(suggestions.some((s) => s.definition.id === 'def-artifact-stage'));

  // Recursive subgraph detection & manifest resolution
  assert.ok(
    resolveSubgraphManifest(
      { entityId: 'sg-comfy-scene-plate', revisionId: 'rev-2' },
      SUBGRAPH_MANIFESTS,
    ),
  );
  const recSubgraphs: SubgraphManifest[] = [
    {
      id: 'sg-a',
      revisionId: 'r1',
      label: 'Subgraph A',
      kind: 'vas-recipe',
      childSubgraphRefs: [{ entityId: 'sg-b', revisionId: 'r1' }],
      exposedInputs: [],
      exposedOutputs: [],
      dependencyRefs: [],
      requiredCapabilityIds: [],
      verificationStatus: 'fixture-only',
    },
    {
      id: 'sg-b',
      revisionId: 'r1',
      label: 'Subgraph B',
      kind: 'vas-recipe',
      childSubgraphRefs: [{ entityId: 'sg-a', revisionId: 'r1' }],
      exposedInputs: [],
      exposedOutputs: [],
      dependencyRefs: [],
      requiredCapabilityIds: [],
      verificationStatus: 'fixture-only',
    },
  ];
  const recRes = detectRecursiveSubgraphs(recSubgraphs);
  assert.equal(recRes.hasRecursion, true);

  // Node definition & parameter validation
  const badModelDef = {
    ...NODE_DEFINITIONS.find((d) => d.id === 'def-model-selector')!,
    sideEffect: 'owner-write-request' as const,
  };
  assert.ok(
    validateNodeDefinition(badModelDef).some((f) => f.code === 'MODEL_NODE_SIDE_EFFECT_FORBIDDEN'),
  );
  const badParamNode = {
    ...baseRev.nodes.find((n) => n.id === 'n-comfy-gen')!,
    parameters: [
      { key: 'aspectRatio', value: { kind: 'enum' as const, value: '16:9' } },
      { key: 'steps', value: { kind: 'number' as const, value: 999 } }, // max is 60
      { key: 'seed', value: { kind: 'number' as const, value: 42 } },
    ],
  };
  const paramFindings = validateNodeParameters(
    badParamNode,
    NODE_DEFINITIONS.find((d) => d.id === 'def-subgraph-comfy-keyframe')!,
    PARAMETER_SCHEMAS.find((s) => s.id === 'schema-comfy-keyframe'),
    'VAS',
    'valley',
  );
  assert.ok(paramFindings.some((f) => f.code === 'PARAMETER_OUT_OF_RANGE'));
});

test('Scenario B, Scenario C & Patch Tests: structured Council GraphPatch validates, requires Gate 1 approval, commits atomically without starting execution, rejects stale revisions, and cleans orphan edges', () => {
  const data = createCreativeWorkflowsFixtures();
  const ctx = makeContext(data);
  const baseRev = data.revisions.find((r) => r.id === 'wf-scene04-rev-2')!;
  const proposal = data.proposals.find((p) => p.id === 'prop-chart-separation-01')!;

  const preview = previewGraphPatch(proposal, baseRev, ctx);
  assert.equal(preview.validToApprove, true);
  assert.equal(preview.diff.addedNodeIds.length, 2);
  assert.equal(preview.diff.parameterChanges.length, 1);

  // Applying without Gate 1 approval is blocked
  const noApp = applyGraphPatch(proposal, baseRev, undefined, ctx);
  assert.equal(noApp.ok, false);
  assert.equal(noApp.status, 'missing-approval');

  // Gate 2 execution approval CANNOT substitute for Gate 1 graph-patch approval
  const wrongGate = applyGraphPatch(proposal, baseRev, data.approvals[0], ctx);
  assert.equal(wrongGate.ok, false);
  assert.equal(wrongGate.status, 'missing-approval');

  // Scenario B: Valid Gate 1 approval commits new logical revision without starting any run
  const gate1Approval: ApprovalRecord = {
    id: 'app-gate1-test',
    kind: 'graph-patch',
    workspaceId: 'VAS',
    projectId: 'valley',
    subjectId: proposal.id,
    subjectRevisionId: baseRev.id,
    contextSnapshotId: 'ctx-snap-scn04-v1',
    policyRevisionId: data.policy.revisionId,
    decision: 'approved',
    simulation: true,
  };
  const runCountBefore = data.runs.length;
  const committed = applyGraphPatch(
    proposal,
    baseRev,
    gate1Approval,
    ctx,
    'wf-scene04-rev-3-patched',
  );
  assert.equal(committed.ok, true);
  assert.equal(committed.status, 'applied');
  assert.equal(committed.committedRevision?.parentRevisionId, baseRev.id);
  assert.equal(committed.committedRevision?.nodes.length, baseRev.nodes.length + 2);
  assert.equal(data.runs.length, runCountBefore); // Zero execution started!

  // Scenario C: Stale Graph Patch when graph advances to rev-3-patched
  const staleValidation = validateGraphPatch(proposal, committed.committedRevision!, ctx);
  assert.equal(staleValidation.stale, true);
  assert.equal(staleValidation.valid, false);
  const staleApply = applyGraphPatch(proposal, committed.committedRevision!, gate1Approval, ctx);
  assert.equal(staleApply.ok, false);
  assert.equal(staleApply.status, 'stale');

  // Atomic rollback on unknown node definition + removed-node edge cleanup check
  const removeAndFailPatch: CouncilProposal = {
    ...proposal,
    id: 'prop-rollback-test',
    baseWorkflowRevisionId: baseRev.id,
    graphPatch: [
      { op: 'remove-node', nodeId: 'n-temporal-bind' },
      {
        op: 'add-node',
        node: {
          id: 'n-unknown',
          definitionId: 'def-does-not-exist',
          definitionVersionId: 'v1',
          label: 'Unknown',
          parameters: [],
          contextRefs: [],
          enabled: true,
        },
      },
    ],
  };
  const previewCleanup = previewGraphPatch(removeAndFailPatch, baseRev, ctx);
  assert.ok(previewCleanup.cleanedOrphanEdgeIds.includes('e-reg-temporal'));
  assert.ok(previewCleanup.cleanedOrphanEdgeIds.includes('e-temp-handoff'));
  assert.equal(previewCleanup.validToApprove, false);

  const rollbackGate1: ApprovalRecord = { ...gate1Approval, subjectId: removeAndFailPatch.id };
  const rolledBack = applyGraphPatch(removeAndFailPatch, baseRev, rollbackGate1, ctx);
  assert.equal(rolledBack.ok, false);
  assert.equal(rolledBack.status, 'rejected-validation');
  assert.equal(
    baseRev.nodes.some((n) => n.id === 'n-temporal-bind'),
    true,
  ); // Original untouched
});

test('Scenario E & Council Tests: enforces specialist concurrency, review rounds, delegation depth, tool allowlist, deterministic blocker precedence, and shared budget exhaustion', () => {
  const data = createCreativeWorkflowsFixtures();
  const session = data.sessions[0];

  // Valid initial Council session (Coordinator + 2 specialists <= maxConcurrentSpecialists=2)
  const okPolicy = evaluateAgentPolicy(
    session,
    DEFAULT_MVP_AGENT_POLICY,
    COUNCIL_SPECIALISTS,
    ['tool-context-reader', 'tool-prompt-compiler'],
    1,
    [
      {
        id: 'f1',
        specialistId: 'spec-critic',
        proposalId: 'p1',
        category: 'creative',
        severity: 'blocking',
        explanation: 'Agent opinion only',
        evidenceRefs: [],
        basis: 'simulated-agent-assessment',
      },
      {
        id: 'f2',
        specialistId: 'spec-coordinator',
        proposalId: 'p1',
        category: 'rights',
        severity: 'blocking',
        explanation: 'Deterministic policy block',
        evidenceRefs: [],
        basis: 'deterministic-validation',
      },
    ],
  );
  assert.equal(okPolicy.permitted, true);
  // Agent assessment alone is advisory; only deterministic validation is an effective formal blocker
  assert.equal(okPolicy.effectiveBlockingFindings.length, 1);
  assert.equal(okPolicy.effectiveBlockingFindings[0].id, 'f2');
  assert.equal(okPolicy.advisoryOnlyFindings.length, 1);

  // Exceeding simultaneous specialists, delegation depth, and tool allowlist
  const overloadedSession = {
    ...session,
    activeSpecialistIds: [
      'spec-coordinator',
      'spec-architect',
      'spec-critic',
      'spec-visual-director',
    ],
    reviewRoundsCompleted: 3,
  };
  const violated = evaluateAgentPolicy(
    overloadedSession,
    DEFAULT_MVP_AGENT_POLICY,
    COUNCIL_SPECIALISTS,
    ['tool-arbitrary-shell'],
    2,
    [],
  );
  assert.equal(violated.permitted, false);
  assert.equal(violated.authorityViolations.length, 4);

  // Scenario E: Budget exhaustion stops new calls while preserving existing proposals/findings
  const exhausted = consumeMockBudget(data.budgetLedger, DEFAULT_MVP_AGENT_POLICY, {
    llmInputTokens: 20000,
    llmOutputTokens: 5000,
    modelCalls: 5,
  });
  assert.equal(exhausted.committed, false);
  assert.equal(exhausted.exhaustedDimension, 'maxModelCalls');
  assert.equal(exhausted.ledger.exhaustedDimension, 'maxModelCalls');
  assert.ok(data.proposals[0].findings.length > 0); // Existing findings preserved
});

test('Scenario D & Approval Tests: 3 approval gates remain independent, layout-only moves preserve Gate 2 authorization, and logical/context edits or revocations invalidate authorization', () => {
  const data = createCreativeWorkflowsFixtures();
  const rev2 = data.revisions.find((r) => r.id === 'wf-scene04-rev-2')!;

  // Gate 2 execution approval does NOT authorize Gate 3 artifact registration
  const gate3FromGate2 = evaluateApprovalScope(data.approvals, 'artifact-registration', {
    workspaceId: 'VAS',
    projectId: 'valley',
    subjectId: 'plan-scene04-rev2-full',
    subjectRevisionId: rev2.id,
    contextSnapshotId: 'ctx-snap-scn04-v1',
    policyRevisionId: data.policy.revisionId,
  });
  assert.equal(gate3FromGate2.authorized, false);

  // Scenario D: Layout-only node move changes GraphLayoutRevision, NOT WorkflowRevision; Gate 2 stays valid
  const movedLayout = {
    ...data.layouts[0],
    id: 'layout-wf-scene04-moved-2',
    nodeLayouts: data.layouts[0].nodeLayouts.map((nl) =>
      nl.nodeId === 'n-comfy-gen' ? { ...nl, x: nl.x + 120, y: nl.y + 64 } : nl,
    ),
  };
  assert.notEqual(movedLayout.id, data.layouts[0].id);
  const afterLayoutOnly = invalidateStaleApprovals(
    data.approvals,
    rev2,
    rev2, // Logical revision unchanged!
    'ctx-snap-scn04-v1',
    data.policy.revisionId,
  );
  const checkAfterMove = evaluateApprovalScope(afterLayoutOnly, 'execution', {
    workspaceId: 'VAS',
    projectId: 'valley',
    subjectId: 'plan-scene04-rev2-full',
    subjectRevisionId: rev2.id,
    contextSnapshotId: 'ctx-snap-scn04-v1',
    policyRevisionId: data.policy.revisionId,
  });
  assert.equal(checkAfterMove.authorized, true);

  // Context snapshot change invalidates execution approval
  const afterCtxChange = invalidateStaleApprovals(
    data.approvals,
    rev2,
    rev2,
    'ctx-snap-scn04-v2-changed',
    data.policy.revisionId,
  );
  assert.equal(afterCtxChange.find((a) => a.id === 'app-gate2-exec-01')?.decision, 'stale');

  // Revoked approval blocks operation
  const revokedList: ApprovalRecord[] = data.approvals.map((a) =>
    a.id === 'app-gate2-exec-01' ? { ...a, decision: 'revoked' } : a,
  );
  const revokedCheck = evaluateApprovalScope(revokedList, 'execution', {
    workspaceId: 'VAS',
    projectId: 'valley',
    subjectId: 'plan-scene04-rev2-full',
    subjectRevisionId: rev2.id,
    contextSnapshotId: 'ctx-snap-scn04-v1',
    policyRevisionId: data.policy.revisionId,
  });
  assert.equal(revokedCheck.authorized, false);
  assert.match(revokedCheck.reason ?? '', /revoked/);
});

test('Scenario F, G, H, I & Execution Tests: missing runtime blocks plan, event reducer handles duplicates/out-of-order, cancellation states remain truthful, late artifacts quarantine, and human review never suspends runs', () => {
  const data = createCreativeWorkflowsFixtures();
  const ctx = makeContext(data);

  // Scenario F: Missing / unavailable cloud runtime (`wf-consistency-rev-1`)
  const unavailRev = data.revisions.find((r) => r.id === 'wf-consistency-rev-1')!;
  const docRes = validateGraph(unavailRev, ctx);
  assert.equal(docRes.summary.localSimulationEligible, false);
  assert.ok(docRes.findings.some((f) => f.code === 'RUNTIME_UNAVAILABLE'));
  const blockedPlan = prepareExecutionPlan(
    unavailRev,
    { kind: 'entire-workflow' },
    'ctx-snap-scn04-v1',
    data.budgetLedger,
    data.policy,
    ctx,
  );
  assert.equal(blockedPlan.ok, false);

  // Valid vs invalid run transitions
  assert.equal(validateRunTransition('queued', 'running').valid, true);
  assert.equal(validateRunTransition('completed', 'running').valid, false);

  // Event reducer: duplicates ignored, out-of-order rejected, late artifacts quarantined
  const run106 = data.runs.find((r) => r.id === 'RUN-106')!;
  const init: ReducedRunState = {
    run: { ...run106, status: 'queued', externalJobStatus: 'queued' },
    nodeStates: {},
    attempts: [],
    stagedCandidateIds: [],
    quarantinedLateCandidateIds: [],
    processedEventIds: [],
    lastSequence: 0,
    rejectedEvents: [],
  };
  let state = init;
  for (const env of data.runEvents['RUN-106']) {
    state = reduceRunEvent(state, env);
  }
  // Replay duplicate event -> idempotent no-op
  const afterDup = reduceRunEvent(state, data.runEvents['RUN-106'][0]);
  assert.equal(afterDup.lastSequence, state.lastSequence);
  // Out-of-order sequence -> recorded in rejectedEvents
  const afterOutOfOrder = reduceRunEvent(state, {
    eventId: 'ev-out-of-order',
    sequence: 2,
    timestamp: '2026-11-28T08:03:00Z',
    event: { kind: 'cancellation-requested', runId: 'RUN-106' },
    simulation: true,
  });
  assert.equal(afterOutOfOrder.rejectedEvents.length, 1);

  // Scenario H: Late artifact arriving after cancel is quarantined and never auto-registered
  assert.deepEqual(state.quarantinedLateCandidateIds, ['cand-04-late-quarantined']);
  const lateCand = data.candidates.find((c) => c.id === 'cand-04-late-quarantined')!;
  assert.equal(lateCand.quarantinedLateArrival, true);
  assert.equal(lateCand.registeredAssetRef, undefined);
  const blockedReg = buildRegistrationProposal(
    lateCand,
    data.approvals,
    data.policy.revisionId,
    true,
  );
  assert.equal(blockedReg.ok, false);

  // Scenario G: External job remains active after local cancel (`RUN-104`)
  const run104 = data.runs.find((r) => r.id === 'RUN-104')!;
  const cancel104 = evaluateCancellationState(run104, data.candidates);
  assert.equal(cancel104.mode, 'best-effort-active');
  assert.equal(cancel104.localStopped, true);
  assert.equal(cancel104.externalConfirmedStopped, false);
  assert.equal(cancel104.gpuReleaseConfirmed, false);
  assert.equal(cancel104.providerSpendStoppedConfirmed, false);

  // Unknown outcome (`RUN-105`) blocks retry
  const run105 = data.runs.find((r) => r.id === 'RUN-105')!;
  const rev2 = data.revisions.find((r) => r.id === 'wf-scene04-rev-2')!;
  const blockedRetry = prepareRetryPlan(
    run105,
    rev2,
    data.approvals,
    'ctx-snap-scn04-v1',
    data.budgetLedger,
    data.policy,
    ctx,
    data.candidates,
  );
  assert.equal(blockedRetry.ok, false);

  // Failed attempt (`RUN-102`) with inactive external job allows governed retry plan with parentRunId & idempotencyKey
  const run102: WorkflowRun = data.runs.find((r) => r.id === 'RUN-102')!;
  const okRetry = prepareRetryPlan(
    run102,
    rev2,
    data.approvals,
    'ctx-snap-scn04-v1',
    data.budgetLedger,
    data.policy,
    ctx,
    data.candidates,
  );
  assert.equal(okRetry.ok, true);
  assert.equal(okRetry.newRunSeed?.parentRunId, 'RUN-102');
  assert.match(okRetry.retryPlan?.idempotencyKey ?? '', /^idem-retry-RUN-102/);

  // Scenario I: Run A (`RUN-101`) completed while 3 candidates await independent human review
  const run101 = data.runs.find((r) => r.id === 'RUN-101')!;
  assert.equal(run101.status, 'completed');
  const run101Cands = data.candidates.filter((c) => c.context.runId === 'RUN-101');
  assert.equal(run101Cands.length, 3);
  assert.ok(run101Cands.every((c) => c.reviewStatus === 'pending'));
  const corr = correlateNodeAttempt(run101, data.attempts, data.candidates, 'att-101-comfy');
  assert.equal(corr.candidateArtifactIds.length, 3);
});

test('Scenario J, K, L, M & Artifact/Temporal Tests: selective stale propagation, zero media duplication, Studio Hub CIB handoff preconditions, and cross-workspace isolation', () => {
  const data = createCreativeWorkflowsFixtures();
  const ctx = makeContext(data);
  const rev2 = data.revisions.find((r) => r.id === 'wf-scene04-rev-2')!;

  // Scenario J: Revise Shot 02 (`SH-042`) -> Shot 02 bindings/candidates/proposals go stale; Shot 01 & Shot 03 stay Current!
  const shot02Revised = {
    entityId: 'SH-042',
    revisionId: 'rev-99',
    workspaceId: 'VAS',
    projectId: 'valley',
  };
  const impactCheck = calculateGraphImpact(
    shot02Revised,
    rev2,
    NODE_DEFINITIONS,
    data.temporalBindings,
    data.candidates,
    data.proposals,
    data.approvals,
  );
  assert.ok(impactCheck.affectedBindingIds.includes('tb-scn04-shot02'));
  assert.ok(!impactCheck.affectedBindingIds.includes('tb-scn04-shot01'));
  assert.ok(!impactCheck.affectedBindingIds.includes('tb-scn04-shot03'));

  const propagated = propagateStaleState(
    shot02Revised,
    rev2,
    NODE_DEFINITIONS,
    data.temporalBindings,
    data.candidates,
    data.proposals,
    data.approvals,
  );
  assert.equal(
    propagated.temporalBindings.find((b) => b.id === 'tb-scn04-shot01')?.status,
    'current',
  );
  assert.equal(
    propagated.temporalBindings.find((b) => b.id === 'tb-scn04-shot02')?.status,
    'stale',
  );
  assert.equal(
    propagated.temporalBindings.find((b) => b.id === 'tb-scn04-shot03')?.status,
    'current',
  );
  // Historical artifact provenance preserved untouched
  const b1After = propagated.candidates.find((c) => c.id === 'cand-04-doc-real')!;
  assert.equal(b1After.freshness, 'stale');
  assert.equal(b1After.context.runId, 'RUN-101');
  assert.equal(b1After.seed, 408192);

  // Temporal range validation rejects invalid start/end or out-of-bounds range
  const badRangeBinding: TemporalBinding = {
    id: 'tb-bad-range',
    workspaceId: 'VAS',
    projectId: 'valley',
    workflowRevisionId: rev2.id,
    target: {
      kind: 'content-range',
      timelineContextRef: {
        entityId: 'TL-CTX-EP04',
        revisionId: 'rev-1',
        workspaceId: 'VAS',
        projectId: 'valley',
      },
      startMs: 30000,
      endMs: 15000,
    },
    label: 'Invalid Range',
    status: 'current',
  };
  const rangeRes = resolveTemporalBinding(badRangeBinding, data.entities);
  assert.equal(rangeRes.valid, false);
  assert.equal(rangeRes.binding.status, 'unresolved');

  // Scenario K: Multiple nodes reference shared video asset `LIB-VIDEO-ARCHIVE-09@v2.0` with zero binary duplication
  const motionRev = data.revisions.find((r) => r.id === 'wf-motion-rev-1')!;
  const serializedMotion = JSON.stringify(motionRev);
  assert.ok(!serializedMotion.includes('data:video'));
  assert.equal(
    motionRev.nodes.filter(
      (n) =>
        n.parameters[0]?.value.kind === 'reference' &&
        n.parameters[0].value.value.entityId === 'LIB-VIDEO-ARCHIVE-09',
    ).length,
    2,
  );

  // Scenario L: Studio Handoff rejects unapproved candidate and accepts Gate-3-registered Library asset version
  const candB1 = data.candidates.find((c) => c.id === 'cand-04-doc-real')!;
  assert.equal(validateArtifactLineage(candB1, 'VAS', 'valley').valid, true);
  const blockedHandoff = buildStudioHandoffPreview({
    workspaceId: 'VAS',
    projectId: 'valley',
    workflowRevisionId: rev2.id,
    targetProviderId: 'filmcraft-pro',
    artifacts: [candB1.artifactRef],
    temporalBindings: [data.temporalBindings[0]],
    requestedOperation: 'prepare-editor-package',
    approvals: data.approvals,
    entities: data.entities,
    reviewNotes: 'Try unapproved candidate',
  });
  assert.equal(blockedHandoff.status, 'blocked');

  // Approve Gate 3 -> build registration proposal -> prepare valid simulated Studio Handoff
  const gate3App: ApprovalRecord = {
    id: 'app-gate3-b1',
    kind: 'artifact-registration',
    workspaceId: 'VAS',
    projectId: 'valley',
    subjectId: candB1.id,
    subjectRevisionId: candB1.context.workflowRevisionId,
    contextSnapshotId: candB1.context.contextSnapshotId,
    policyRevisionId: data.policy.revisionId,
    decision: 'approved',
    simulation: true,
  };
  const regRes = buildRegistrationProposal(
    { ...candB1, reviewStatus: 'approved' },
    [...data.approvals, gate3App],
    data.policy.revisionId,
    true,
  );
  assert.equal(regRes.ok, true);
  assert.equal(regRes.proposal?.status, 'simulated-registered');

  const validHandoff = buildStudioHandoffPreview({
    workspaceId: 'VAS',
    projectId: 'valley',
    workflowRevisionId: rev2.id,
    targetProviderId: 'filmcraft-pro',
    artifacts: [regRes.proposal!.registeredAssetRef!],
    registrations: [regRes.proposal!],
    temporalBindings: [data.temporalBindings[0]],
    requestedOperation: 'prepare-editor-package',
    approvals: [...data.approvals, gate3App],
    entities: data.entities,
    reviewNotes: 'Approved registered asset handoff',
  });
  assert.equal(validHandoff.status, 'reviewed');
  assert.equal(validHandoff.simulation, true);
  assert.deepEqual(validHandoff.approvalIds, [gate3App.id]);
  const handoffInput = {
    ...validHandoff,
    artifacts: [regRes.proposal!.registeredAssetRef!],
    registrations: [regRes.proposal!],
    temporalBindings: [],
    entities: data.entities,
    approvals: [gate3App],
  };
  assert.equal(buildStudioHandoffPreview({ ...handoffInput, registrations: [] }).status, 'blocked');
  assert.equal(
    buildStudioHandoffPreview({ ...handoffInput, approvals: [...data.approvals] }).status,
    'blocked',
  );
  assert.equal(
    buildStudioHandoffPreview({
      ...handoffInput,
      approvals: [gate3App, { ...gate3App, id: 'later-revocation', decision: 'revoked' }],
    }).status,
    'blocked',
  );
  assert.equal(
    buildStudioHandoffPreview({
      ...handoffInput,
      requestedOperation: 'open-external-editor',
      entities: [],
    }).status,
    'blocked',
  );

  // Scenario M: Cross-Workspace asset reference (`vas-workspace` asset inside `VAS` workflow) rejected!
  const crossWsNode = {
    ...motionRev.nodes[0],
    parameters: [
      {
        key: 'entityRef',
        value: {
          kind: 'reference' as const,
          value: {
            entityId: 'LIB-VSA-DIAGRAM-01',
            revisionId: 'v1.1',
            workspaceId: 'vas-workspace',
            projectId: 'vsa',
          },
        },
      },
    ],
  };
  const crossWsRev = {
    ...motionRev,
    nodes: [crossWsNode, ...motionRev.nodes.slice(1)],
  };
  const crossCheck = validateGraph(crossWsRev, ctx);
  assert.equal(crossCheck.summary.policyValid, false);
  assert.ok(crossCheck.findings.some((f) => f.code === 'CROSS_WORKSPACE_REFERENCE_REJECTED'));
});

test('Import Security & Benchmark Stress Tests: validates declarative manifests, rejects unsafe/oversized/recursive payloads, and evaluates 25/100/300-node graphs', () => {
  const data = createCreativeWorkflowsFixtures();
  const ctx = makeContext(data);
  const rev2 = data.revisions.find((r) => r.id === 'wf-scene04-rev-2')!;

  const exported = exportWorkflowManifest(rev2);
  const validImport = validateWorkflowImportManifest(exported, 'VAS', 'valley', ctx);
  assert.equal(validImport.valid, true);
  assert.equal(validImport.revision?.nodes.length, rev2.nodes.length);

  // Invalid schemaVersion
  const badSchema = validateWorkflowImportManifest(
    JSON.stringify({
      schemaVersion: 'unknown-v0',
      id: 'x',
      workflowId: 'w',
      workspaceId: 'VAS',
      projectId: 'valley',
      nodes: [],
      edges: [],
    }),
    'VAS',
    'valley',
    ctx,
  );
  assert.equal(badSchema.valid, false);

  // Unsafe executable payload (`eval(...)`)
  const unsafeJs = validateWorkflowImportManifest(
    exported.replace('Scene 04 Reference', 'eval("alert(1)")'),
    'VAS',
    'valley',
    ctx,
  );
  assert.equal(unsafeJs.valid, false);

  // Oversized payload (> 256 KB)
  const hugePayload = 'x'.repeat(300_000);
  const oversized = validateWorkflowImportManifest(hugePayload, 'VAS', 'valley', ctx);
  assert.equal(oversized.valid, false);

  // Untrusted executable nodeDefinitions rejected
  const withExecDefs = validateWorkflowImportManifest(
    JSON.stringify({
      revision: rev2,
      nodeDefinitions: [{ id: 'custom-evil' }],
    }),
    'VAS',
    'valley',
    ctx,
  );
  assert.equal(withExecDefs.valid, false);

  // 25, 100, and 300-node performance evaluation scenarios
  for (const count of [25, 100, 300] as const) {
    const { revision } = generateBenchmarkGraph(count, 'VAS', 'valley');
    assert.equal(revision.nodes.length, count);
    const diffCheck = compareWorkflowRevisions(rev2, revision);
    assert.equal(diffCheck.executionRelevantChanged, true);
    const check = validateGraph(revision, ctx);
    assert.equal(check.summary.structurallyValid, true);
    assert.equal(check.summary.localSimulationEligible, true);
  }
});
