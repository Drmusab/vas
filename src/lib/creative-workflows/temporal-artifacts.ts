// Pure TypeScript Temporal Binding, Graph Impact & Selective Stale Propagation,
// Artifact Lineage, Library Registration Proposal, Studio Handoff & Manifest Import Security Services.

import type {
  ApprovalRecord,
  ArtifactRef,
  CandidateArtifactRecord,
  CouncilProposal,
  GraphFinding,
  ID,
  LibraryRegistrationProposal,
  NodeDefinition,
  ProductionEntityRecord,
  RevisionRef,
  StudioHandoffPreview,
  SubgraphManifest,
  TemporalBinding,
  WorkflowRevision,
} from './domain.ts';
import { evaluateApprovalScope } from './execution.ts';
import {
  detectRecursiveSubgraphs,
  resolveDependencyClosure,
  validateGraph,
  type GraphValidationContext,
} from './graph-validation.ts';

export interface TemporalBindingResolution {
  valid: boolean;
  binding: TemporalBinding;
  errors: readonly string[];
  resolvedTargetEntity?: ProductionEntityRecord;
}

export interface GraphImpactReport {
  changedRef: RevisionRef;
  directlyAffectedNodeIds: readonly ID[];
  affectedDownstreamNodeIds: readonly ID[];
  allStaleNodeIds: readonly ID[];
  unaffectedNodeIds: readonly ID[];
  affectedBindingIds: readonly ID[];
  unaffectedBindingIds: readonly ID[];
  affectedCandidateIds: readonly ID[];
  unaffectedCandidateIds: readonly ID[];
  staleProposalIds: readonly ID[];
  staleApprovalIds: readonly ID[];
}

export interface PropagatedStaleState {
  impact: GraphImpactReport;
  temporalBindings: readonly TemporalBinding[];
  candidates: readonly CandidateArtifactRecord[];
  proposals: readonly CouncilProposal[];
  approvals: readonly ApprovalRecord[];
}

export interface ArtifactLineageValidation {
  valid: boolean;
  errors: readonly string[];
  lineage: {
    candidateId: ID;
    workflowRevisionId: ID;
    runId: ID;
    nodeId: ID;
    attemptId: ID;
    sceneRef?: RevisionRef;
    shotRef?: RevisionRef;
    parentArtifactId?: ID;
    registeredAssetRef?: Extract<ArtifactRef, { kind: 'registered-asset' }>;
  };
}

export interface ImportManifestValidationResult {
  valid: boolean;
  errors: readonly string[];
  revision?: WorkflowRevision;
}

const MAX_IMPORT_BYTES = 262_144; // 256 KB strict cap for declarative control-plane JSON
const MAX_IMPORT_DEPTH = 14;
const MAX_IMPORT_NODES = 350;
const MAX_IMPORT_EDGES = 800;

const UNSAFE_CONTENT_PATTERNS: readonly { pattern: RegExp; reason: string }[] = [
  { pattern: /<script\b/i, reason: 'Executable <script> markup is prohibited.' },
  { pattern: /\beval\s*\(/i, reason: 'Dynamic JavaScript eval() expressions are prohibited.' },
  { pattern: /\bnew\s+Function\s*\(/i, reason: 'Function constructor payloads are prohibited.' },
  {
    pattern: /\b(?:import|require)\s*\(/i,
    reason: 'Dynamic module loading is prohibited in declarative manifests.',
  },
  {
    pattern: /\b(?:rm\s+-rf|powershell\s+-enc|cmd\.exe|\/bin\/sh|subprocess\.Popen)\b/i,
    reason: 'Shell or process execution commands are prohibited.',
  },
  {
    pattern: /(?:sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z-_]{30,}|ghp_[A-Za-z0-9]{25,})/,
    reason: 'Embedded API keys or secrets are rejected.',
  },
  {
    pattern: /data:(?:video|image|audio)\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]{256,}/i,
    reason: 'Heavy inline Base64 media payloads belong in the Data Plane, not Graph JSON.',
  },
  {
    pattern: /(?:^|[\\/])\.\.(?:[\\/]|$)|^[A-Za-z]:\\|^\/(?:etc|usr|var|Users|home)\//,
    reason: 'Unsafe host filesystem or traversal paths are prohibited.',
  },
];

export function resolveTemporalBinding(
  binding: TemporalBinding,
  entities: readonly ProductionEntityRecord[],
): TemporalBindingResolution {
  const errors: string[] = [];

  const checkRefScopeAndExistence = (ref: RevisionRef, expectedKind?: string) => {
    if (ref.workspaceId && ref.workspaceId !== binding.workspaceId) {
      errors.push(
        `Temporal target "${ref.entityId}" belongs to workspace "${ref.workspaceId}", outside "${binding.workspaceId}".`,
      );
      return undefined;
    }
    if (ref.projectId && ref.projectId !== binding.projectId) {
      errors.push(
        `Temporal target "${ref.entityId}" belongs to project "${ref.projectId}", outside "${binding.projectId}".`,
      );
      return undefined;
    }
    const match = entities.find((e) => e.ref.entityId === ref.entityId);
    if (!match) {
      errors.push(`Referenced ${expectedKind ?? 'entity'} "${ref.entityId}" does not exist.`);
      return undefined;
    }
    if (match.workspaceId !== binding.workspaceId || match.projectId !== binding.projectId) {
      errors.push(
        `Entity "${ref.entityId}" belongs to ${match.workspaceId}/${match.projectId}, violating scope isolation.`,
      );
      return undefined;
    }
    return match;
  };

  let resolvedTargetEntity: ProductionEntityRecord | undefined;
  const t = binding.target;

  if (t.kind === 'scene') {
    resolvedTargetEntity = checkRefScopeAndExistence(t.sceneRef, 'scene');
  } else if (t.kind === 'shot') {
    resolvedTargetEntity = checkRefScopeAndExistence(t.shotRef, 'shot');
  } else if (t.kind === 'beat') {
    resolvedTargetEntity = checkRefScopeAndExistence(t.beatRef, 'beat');
  } else if (t.kind === 'content-range') {
    if (!Number.isFinite(t.startMs) || t.startMs < 0) {
      errors.push(`Content-range startMs (${t.startMs}) must be non-negative.`);
    }
    if (!Number.isFinite(t.endMs) || t.endMs <= t.startMs) {
      errors.push(`Content-range endMs (${t.endMs}) must exceed startMs (${t.startMs}).`);
    }
    resolvedTargetEntity = checkRefScopeAndExistence(t.timelineContextRef, 'content-time context');
    if (
      resolvedTargetEntity?.durationMs !== undefined &&
      t.endMs > resolvedTargetEntity.durationMs
    ) {
      errors.push(
        `Content-range endMs (${t.endMs} ms) exceeds declared context duration (${resolvedTargetEntity.durationMs} ms).`,
      );
    }
  }

  let status: TemporalBinding['status'] = binding.status;
  if (errors.length > 0) {
    status = 'unresolved';
  } else if (resolvedTargetEntity) {
    const pinnedRev =
      t.kind === 'scene'
        ? t.sceneRef.revisionId
        : t.kind === 'shot'
          ? t.shotRef.revisionId
          : t.kind === 'beat'
            ? t.beatRef.revisionId
            : t.timelineContextRef.revisionId;
    if (resolvedTargetEntity.ref.revisionId !== pinnedRev) {
      status = 'stale';
    }
  }

  return {
    valid: errors.length === 0,
    binding: { ...binding, status },
    errors,
    resolvedTargetEntity,
  };
}

export function calculateGraphImpact(
  changedRef: RevisionRef,
  revision: WorkflowRevision,
  definitions: readonly NodeDefinition[],
  temporalBindings: readonly TemporalBinding[],
  candidates: readonly CandidateArtifactRecord[],
  proposals: readonly CouncilProposal[],
  approvals: readonly ApprovalRecord[],
): GraphImpactReport {
  if (
    (changedRef.workspaceId && changedRef.workspaceId !== revision.workspaceId) ||
    (changedRef.projectId && changedRef.projectId !== revision.projectId)
  ) {
    return {
      changedRef,
      directlyAffectedNodeIds: [],
      affectedDownstreamNodeIds: [],
      allStaleNodeIds: [],
      unaffectedNodeIds: revision.nodes.map((n) => n.id),
      affectedBindingIds: [],
      unaffectedBindingIds: temporalBindings.map((b) => b.id),
      affectedCandidateIds: [],
      unaffectedCandidateIds: candidates.map((c) => c.id),
      staleProposalIds: [],
      staleApprovalIds: [],
    };
  }
  const directlyAffected = new Set<ID>();

  for (const node of revision.nodes) {
    const def = definitions.find((d) => d.id === node.definitionId);
    const matchesContext = node.contextRefs.some((r) => r.entityId === changedRef.entityId);
    const matchesParamRef = node.parameters.some(
      (p) => p.value.kind === 'reference' && p.value.value.entityId === changedRef.entityId,
    );
    const matchesSubgraph = def?.subgraphRef?.entityId === changedRef.entityId;
    const matchesSkill = def?.skillRef?.entityId === changedRef.entityId;
    if (matchesContext || matchesParamRef || matchesSubgraph || matchesSkill) {
      directlyAffected.add(node.id);
    }
  }

  const inRevision = (record: { workspaceId: ID; projectId: ID; workflowRevisionId: ID }) =>
    record.workspaceId === revision.workspaceId &&
    record.projectId === revision.projectId &&
    record.workflowRevisionId === revision.id;
  for (const tb of temporalBindings) {
    if (!inRevision(tb)) continue;
    const targetEntityId =
      tb.target.kind === 'scene'
        ? tb.target.sceneRef.entityId
        : tb.target.kind === 'shot'
          ? tb.target.shotRef.entityId
          : tb.target.kind === 'beat'
            ? tb.target.beatRef.entityId
            : tb.target.timelineContextRef.entityId;
    if (targetEntityId === changedRef.entityId && tb.nodeId) {
      directlyAffected.add(tb.nodeId);
    }
  }

  const closure = resolveDependencyClosure(
    revision,
    { kind: 'stale-branch' },
    definitions,
    directlyAffected,
    temporalBindings,
  );

  const allStaleSet = new Set<ID>([...directlyAffected, ...closure.downstreamNodeIds]);
  const unaffectedNodeIds = revision.nodes.map((n) => n.id).filter((id) => !allStaleSet.has(id));

  const affectedBindingIds: ID[] = [];
  const unaffectedBindingIds: ID[] = [];
  for (const tb of temporalBindings) {
    const targetEntityId =
      tb.target.kind === 'scene'
        ? tb.target.sceneRef.entityId
        : tb.target.kind === 'shot'
          ? tb.target.shotRef.entityId
          : tb.target.kind === 'beat'
            ? tb.target.beatRef.entityId
            : tb.target.timelineContextRef.entityId;
    if (
      inRevision(tb) &&
      (targetEntityId === changedRef.entityId || (tb.nodeId && allStaleSet.has(tb.nodeId)))
    ) {
      affectedBindingIds.push(tb.id);
    } else {
      unaffectedBindingIds.push(tb.id);
    }
  }

  const affectedCandidateIds: ID[] = [];
  const unaffectedCandidateIds: ID[] = [];
  for (const cand of candidates) {
    const matchesShotOrScene =
      cand.context.shotRef?.entityId === changedRef.entityId ||
      cand.context.sceneRef?.entityId === changedRef.entityId ||
      cand.sourceAssetRefs.some((r) => r.entityId === changedRef.entityId);
    const generatedByAffectedNode =
      allStaleSet.has(cand.context.nodeId) &&
      // Only mark candidate stale if it isn't scoped to a DIFFERENT specific shot that remained untouched
      (!cand.context.shotRef ||
        cand.context.shotRef.entityId === changedRef.entityId ||
        cand.context.sceneRef?.entityId === changedRef.entityId);

    if (inRevision(cand.context) && (matchesShotOrScene || generatedByAffectedNode)) {
      affectedCandidateIds.push(cand.id);
    } else {
      unaffectedCandidateIds.push(cand.id);
    }
  }

  const staleProposalIds = proposals
    .filter(
      (p) =>
        p.baseWorkflowRevisionId === revision.id &&
        p.status !== 'applied' &&
        p.status !== 'rejected' &&
        (p.contextRefs.some((r) => r.entityId === changedRef.entityId) || allStaleSet.size > 0),
    )
    .map((p) => p.id);

  const staleApprovalIds = approvals
    .filter(
      (a) =>
        (a.decision === 'approved' || a.decision === 'pending') &&
        a.workspaceId === revision.workspaceId &&
        a.projectId === revision.projectId &&
        a.subjectRevisionId === revision.id &&
        (a.kind === 'execution' || a.kind === 'graph-patch') &&
        allStaleSet.size > 0,
    )
    .map((a) => a.id);

  return {
    changedRef,
    directlyAffectedNodeIds: [...directlyAffected],
    affectedDownstreamNodeIds: closure.downstreamNodeIds,
    allStaleNodeIds: [...allStaleSet],
    unaffectedNodeIds,
    affectedBindingIds,
    unaffectedBindingIds,
    affectedCandidateIds,
    unaffectedCandidateIds,
    staleProposalIds,
    staleApprovalIds,
  };
}

/**
 * Selectively marks affected bindings, candidate usage associations, proposals, and approvals stale.
 * Historical artifact provenance (`context`, `parametersSnapshot`, `runId`) is NEVER mutated.
 */
export function propagateStaleState(
  changedRef: RevisionRef,
  revision: WorkflowRevision,
  definitions: readonly NodeDefinition[],
  temporalBindings: readonly TemporalBinding[],
  candidates: readonly CandidateArtifactRecord[],
  proposals: readonly CouncilProposal[],
  approvals: readonly ApprovalRecord[],
): PropagatedStaleState {
  const impact = calculateGraphImpact(
    changedRef,
    revision,
    definitions,
    temporalBindings,
    candidates,
    proposals,
    approvals,
  );

  const affectedBindingsSet = new Set(impact.affectedBindingIds);
  const affectedCandidatesSet = new Set(impact.affectedCandidateIds);
  const staleProposalsSet = new Set(impact.staleProposalIds);
  const staleApprovalsSet = new Set(impact.staleApprovalIds);

  return {
    impact,
    temporalBindings: temporalBindings.map((tb) =>
      affectedBindingsSet.has(tb.id) &&
      tb.workspaceId === revision.workspaceId &&
      tb.projectId === revision.projectId &&
      tb.workflowRevisionId === revision.id
        ? { ...tb, status: 'stale' }
        : tb,
    ),
    candidates: candidates.map((cand) =>
      affectedCandidatesSet.has(cand.id) &&
      cand.context.workspaceId === revision.workspaceId &&
      cand.context.projectId === revision.projectId &&
      cand.context.workflowRevisionId === revision.id
        ? {
            ...cand,
            freshness: 'stale',
            reviewStatus: cand.reviewStatus === 'approved' ? 'stale' : cand.reviewStatus,
          }
        : cand,
    ),
    proposals: proposals.map((p) =>
      staleProposalsSet.has(p.id) && p.baseWorkflowRevisionId === revision.id
        ? { ...p, status: 'stale' }
        : p,
    ),
    approvals: approvals.map((a) =>
      staleApprovalsSet.has(a.id) &&
      a.workspaceId === revision.workspaceId &&
      a.projectId === revision.projectId &&
      a.subjectRevisionId === revision.id
        ? { ...a, decision: 'stale' }
        : a,
    ),
  };
}

export function validateArtifactLineage(
  candidate: CandidateArtifactRecord,
  expectedWorkspaceId: ID,
  expectedProjectId: ID,
): ArtifactLineageValidation {
  const errors: string[] = [];

  if (candidate.context.workspaceId !== expectedWorkspaceId) {
    errors.push(
      `Candidate "${candidate.id}" belongs to workspace "${candidate.context.workspaceId}", outside "${expectedWorkspaceId}".`,
    );
  }
  if (candidate.context.projectId !== expectedProjectId) {
    errors.push(
      `Candidate "${candidate.id}" belongs to project "${candidate.context.projectId}", outside "${expectedProjectId}".`,
    );
  }
  if (
    !candidate.context.workflowRevisionId.trim() ||
    !candidate.context.runId.trim() ||
    !candidate.context.nodeId.trim() ||
    !candidate.context.attemptId.trim()
  ) {
    errors.push(
      `Candidate "${candidate.id}" is missing required workflow/run/node/attempt provenance IDs.`,
    );
  }
  if (
    candidate.artifactRef.stagingRef.startsWith('data:') ||
    candidate.artifactRef.stagingRef.length > 512
  ) {
    errors.push(
      `Candidate "${candidate.id}" embeds raw data payload in stagingRef; Control Plane must hold opaque staging IDs only.`,
    );
  }
  if (candidate.quarantinedLateArrival && candidate.registeredAssetRef) {
    errors.push(
      `Quarantined late-arrival candidate "${candidate.id}" cannot hold a registered asset reference without explicit release.`,
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    lineage: {
      candidateId: candidate.id,
      workflowRevisionId: candidate.context.workflowRevisionId,
      runId: candidate.context.runId,
      nodeId: candidate.context.nodeId,
      attemptId: candidate.context.attemptId,
      sceneRef: candidate.context.sceneRef,
      shotRef: candidate.context.shotRef,
      parentArtifactId: candidate.parentArtifactId,
      registeredAssetRef: candidate.registeredAssetRef,
    },
  };
}

export function buildRegistrationProposal(
  candidate: CandidateArtifactRecord,
  approvals: readonly ApprovalRecord[],
  policyRevisionId: ID,
  simulateOwnerConfirmation = false,
): {
  ok: boolean;
  proposal?: LibraryRegistrationProposal;
  blockingReasons: readonly string[];
} {
  const blockingReasons: string[] = [];

  if (candidate.quarantinedLateArrival) {
    blockingReasons.push(
      `Candidate "${candidate.label}" arrived after cancellation and is quarantined; clear quarantine disposition first.`,
    );
  }
  if (candidate.reviewStatus === 'rejected') {
    blockingReasons.push(
      `Rejected candidate "${candidate.label}" cannot be proposed for Library registration.`,
    );
  }
  if (candidate.freshness === 'stale') {
    blockingReasons.push(
      `Candidate "${candidate.label}" is marked stale against revised scene/shot context.`,
    );
  }
  if (!candidate.rightsRef)
    blockingReasons.push('Link a scoped rights reference before registering this candidate.');

  const gate3 = evaluateApprovalScope(approvals, 'artifact-registration', {
    workspaceId: candidate.context.workspaceId,
    projectId: candidate.context.projectId,
    subjectId: candidate.id,
    subjectRevisionId: candidate.context.workflowRevisionId,
    contextSnapshotId: candidate.context.contextSnapshotId,
    policyRevisionId,
  });

  if (!gate3.authorized || !gate3.matchingApproval) {
    blockingReasons.push(`Gate 3 (artifact-registration) authorization required: ${gate3.reason}`);
  }

  const lineageCheck = validateArtifactLineage(
    candidate,
    candidate.context.workspaceId,
    candidate.context.projectId,
  );
  if (!lineageCheck.valid) {
    blockingReasons.push(...lineageCheck.errors);
  }

  if (blockingReasons.length > 0 || !gate3.matchingApproval || !candidate.rightsRef) {
    return { ok: false, blockingReasons };
  }

  const registeredAssetRef: Extract<ArtifactRef, { kind: 'registered-asset' }> | undefined =
    simulateOwnerConfirmation
      ? {
          kind: 'registered-asset',
          assetId: `LIB-ASSET-${candidate.id.toUpperCase()}`,
          assetVersionId: 'v1.0-sim',
          mediaType: candidate.artifactRef.mediaType,
        }
      : candidate.registeredAssetRef;

  return {
    ok: true,
    blockingReasons: [],
    proposal: {
      id: `reg-prop-${candidate.id}`,
      workspaceId: candidate.context.workspaceId,
      projectId: candidate.context.projectId,
      candidateId: candidate.id,
      workflowRevisionId: candidate.context.workflowRevisionId,
      runId: candidate.context.runId,
      approvalId: gate3.matchingApproval.id,
      proposedDisplayName: candidate.label,
      mediaType: candidate.artifactRef.mediaType,
      provenanceSummary: `Workflow ${candidate.context.workflowRevisionId} · Run ${candidate.context.runId} · Attempt ${candidate.context.attemptId}`,
      rightsRef: candidate.rightsRef,
      status: simulateOwnerConfirmation ? 'simulated-registered' : 'approved-for-registration',
      ...(registeredAssetRef ? { registeredAssetRef } : {}),
      simulation: true,
    },
  };
}

export function buildStudioHandoffPreview(input: {
  workspaceId: ID;
  projectId: ID;
  workflowRevisionId: ID;
  targetProviderId: ID;
  targetDocumentRef?: RevisionRef;
  artifacts: readonly ArtifactRef[];
  registrations?: readonly LibraryRegistrationProposal[];
  temporalBindings: readonly TemporalBinding[];
  requestedOperation: StudioHandoffPreview['requestedOperation'];
  approvals: readonly ApprovalRecord[];
  entities: readonly ProductionEntityRecord[];
  reviewNotes: string;
}): StudioHandoffPreview {
  const blockingReasons: string[] = [];
  const approvedArtifactRefs: Extract<ArtifactRef, { kind: 'registered-asset' }>[] = [];
  const approvalIds = new Set<ID>();

  if (input.artifacts.length === 0) {
    blockingReasons.push(
      'Select at least one registered Library asset version for Studio handoff.',
    );
  }

  for (const art of input.artifacts) {
    if (art.kind === 'candidate') {
      blockingReasons.push(
        `Unapproved candidate "${art.candidateId}" cannot be handed off to Studio Hub; complete Gate 3 Library registration first.`,
      );
    } else {
      if (!art.assetId.trim() || !art.assetVersionId.trim()) {
        blockingReasons.push(
          'Registered asset reference must specify exact assetId and assetVersionId.',
        );
      } else {
        const receipt = input.registrations?.find(
          (r) =>
            r.workspaceId === input.workspaceId &&
            r.projectId === input.projectId &&
            r.workflowRevisionId === input.workflowRevisionId &&
            r.status === 'simulated-registered' &&
            r.registeredAssetRef?.assetId === art.assetId &&
            r.registeredAssetRef.assetVersionId === art.assetVersionId &&
            r.registeredAssetRef.mediaType === art.mediaType,
        );
        const approval =
          receipt &&
          input.approvals.findLast(
            (a) =>
              a.kind === 'artifact-registration' &&
              a.workspaceId === input.workspaceId &&
              a.projectId === input.projectId &&
              a.subjectId === receipt.candidateId,
          );
        if (
          !receipt ||
          !approval ||
          approval.id !== receipt.approvalId ||
          approval.subjectRevisionId !== receipt.workflowRevisionId ||
          approval.decision !== 'approved'
        ) {
          blockingReasons.push(
            `Asset ${art.assetId}@${art.assetVersionId} requires its current Gate 3 registration receipt.`,
          );
        } else {
          approvedArtifactRefs.push(art);
          approvalIds.add(approval.id);
        }
      }
    }
  }

  if (input.targetDocumentRef) {
    if (
      input.targetDocumentRef.workspaceId &&
      input.targetDocumentRef.workspaceId !== input.workspaceId
    ) {
      blockingReasons.push(
        `Target document "${input.targetDocumentRef.entityId}" belongs to workspace "${input.targetDocumentRef.workspaceId}", violating workspace isolation.`,
      );
    }
    if (
      input.targetDocumentRef.projectId &&
      input.targetDocumentRef.projectId !== input.projectId
    ) {
      blockingReasons.push(
        `Target document "${input.targetDocumentRef.entityId}" belongs to project "${input.targetDocumentRef.projectId}", violating project isolation.`,
      );
    }
  }

  for (const tb of input.temporalBindings) {
    if (tb.workspaceId !== input.workspaceId || tb.projectId !== input.projectId) {
      blockingReasons.push(`Temporal binding "${tb.id}" violates workspace/project scope.`);
    }
    if (tb.status === 'stale' || tb.status === 'unresolved') {
      blockingReasons.push(
        `Temporal binding "${tb.label}" (${tb.id}) is ${tb.status}; resolve or rerun before Studio handoff.`,
      );
    }
  }

  // Check Readiness receipt when opening external editor
  if (input.requestedOperation === 'open-external-editor') {
    const readinessGate = input.entities.find(
      (e) =>
        e.entityType === 'readiness-gate' &&
        e.workspaceId === input.workspaceId &&
        e.projectId === input.projectId,
    );
    if (!readinessGate?.readinessApproved) {
      blockingReasons.push(
        'External editor launch requires an approved Readiness gate for this project.',
      );
    }
  }

  const requiredCapabilities =
    input.targetProviderId === 'filmcraft-pro'
      ? ['cib-manifest-v1', 'versioned-asset-import', 'temporal-marker-read']
      : ['cib-manifest-v1', 'versioned-asset-import'];

  return {
    id: `handoff-${input.workflowRevisionId}-${input.targetProviderId}`,
    workspaceId: input.workspaceId,
    projectId: input.projectId,
    workflowRevisionId: input.workflowRevisionId,
    targetProviderId: input.targetProviderId,
    targetDocumentRef: input.targetDocumentRef,
    approvedArtifactRefs,
    temporalBindingIds: input.temporalBindings.map((t) => t.id),
    requestedOperation: input.requestedOperation,
    requiredCapabilityIds: requiredCapabilities,
    approvalIds: [...approvalIds],
    reviewNotes: input.reviewNotes,
    blockingReasons,
    status: blockingReasons.length > 0 ? 'blocked' : 'reviewed',
    simulation: true,
  };
}

function measureJsonDepth(value: unknown, currentDepth = 0): number {
  if (currentDepth > MAX_IMPORT_DEPTH + 2) return currentDepth;
  if (value === null || typeof value !== 'object') return currentDepth;
  if (Array.isArray(value)) {
    let max = currentDepth + 1;
    for (const item of value) {
      max = Math.max(max, measureJsonDepth(item, currentDepth + 1));
      if (max > MAX_IMPORT_DEPTH) return max;
    }
    return max;
  }
  let max = currentDepth + 1;
  for (const v of Object.values(value as Record<string, unknown>)) {
    max = Math.max(max, measureJsonDepth(v, currentDepth + 1));
    if (max > MAX_IMPORT_DEPTH) return max;
  }
  return max;
}

function scanStringsForUnsafeContent(value: unknown, errors: string[]) {
  if (typeof value === 'string') {
    for (const rule of UNSAFE_CONTENT_PATTERNS) {
      if (rule.pattern.test(value)) {
        errors.push(rule.reason);
      }
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) scanStringsForUnsafeContent(item, errors);
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') {
        errors.push(`Prototype-pollution key "${k}" is rejected.`);
      }
      scanStringsForUnsafeContent(v, errors);
    }
  }
}

export function validateWorkflowImportManifest(
  rawInput: string | unknown,
  expectedWorkspaceId: ID,
  expectedProjectId: ID,
  ctx: GraphValidationContext,
  extraSubgraphs: readonly SubgraphManifest[] = [],
): ImportManifestValidationResult {
  const errors: string[] = [];
  let parsed: unknown = rawInput;

  if (typeof rawInput === 'string') {
    const byteLength = new TextEncoder().encode(rawInput).byteLength;
    if (byteLength > MAX_IMPORT_BYTES) {
      return {
        valid: false,
        errors: [
          `Imported manifest size (${byteLength} bytes) exceeds maximum allowed limit (${MAX_IMPORT_BYTES} bytes).`,
        ],
      };
    }
    try {
      parsed = JSON.parse(rawInput) as unknown;
    } catch {
      return { valid: false, errors: ['Malformed JSON: unable to parse workflow manifest.'] };
    }
  } else {
    const serialized = JSON.stringify(rawInput);
    if (serialized && serialized.length > MAX_IMPORT_BYTES) {
      return {
        valid: false,
        errors: [`Imported manifest exceeds maximum allowed size (${MAX_IMPORT_BYTES} bytes).`],
      };
    }
  }

  const depth = measureJsonDepth(parsed);
  if (depth > MAX_IMPORT_DEPTH) {
    return {
      valid: false,
      errors: [
        `Manifest nesting depth (${depth}) exceeds maximum allowed depth (${MAX_IMPORT_DEPTH}).`,
      ],
    };
  }

  scanStringsForUnsafeContent(parsed, errors);
  if (errors.length > 0) {
    return { valid: false, errors: [...new Set(errors)] };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, errors: ['Workflow manifest root must be a JSON object.'] };
  }

  const rec = parsed as Record<string, unknown>;
  const revCandidate = (
    rec.revision && typeof rec.revision === 'object' ? rec.revision : rec
  ) as Record<string, unknown>;

  if (revCandidate.schemaVersion !== 'cw-v12.1') {
    errors.push(
      `Unsupported or missing schemaVersion "${String(revCandidate.schemaVersion ?? '')}" (expected "cw-v12.1").`,
    );
  }
  if (typeof revCandidate.id !== 'string' || !revCandidate.id.trim()) {
    errors.push('Manifest revision "id" must be a non-empty string.');
  }
  if (typeof revCandidate.workflowId !== 'string' || !revCandidate.workflowId.trim()) {
    errors.push('Manifest "workflowId" must be a non-empty string.');
  }
  if (revCandidate.workspaceId !== expectedWorkspaceId) {
    errors.push(
      `Manifest workspaceId "${String(revCandidate.workspaceId)}" does not match active workspace "${expectedWorkspaceId}".`,
    );
  }
  if (revCandidate.projectId !== expectedProjectId) {
    errors.push(
      `Manifest projectId "${String(revCandidate.projectId)}" does not match active project "${expectedProjectId}".`,
    );
  }
  if (!Array.isArray(revCandidate.nodes)) {
    errors.push('Manifest "nodes" must be an array.');
  } else if (revCandidate.nodes.length > MAX_IMPORT_NODES) {
    errors.push(
      `Manifest node count (${revCandidate.nodes.length}) exceeds maximum (${MAX_IMPORT_NODES}).`,
    );
  }
  if (!Array.isArray(revCandidate.edges)) {
    errors.push('Manifest "edges" must be an array.');
  } else if (revCandidate.edges.length > MAX_IMPORT_EDGES) {
    errors.push(
      `Manifest edge count (${revCandidate.edges.length}) exceeds maximum (${MAX_IMPORT_EDGES}).`,
    );
  }
  if (Array.isArray(rec.nodeDefinitions) && rec.nodeDefinitions.length > 0) {
    errors.push('Untrusted executable nodeDefinitions inside imported manifests are rejected.');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const subgraphsCombined = [...ctx.subgraphs, ...extraSubgraphs];
  const recSub = detectRecursiveSubgraphs(subgraphsCombined);
  if (recSub.hasRecursion) {
    return {
      valid: false,
      errors: [`Recursive subgraph reference rejected: ${recSub.recursiveChains[0]?.join(' → ')}.`],
    };
  }

  // Narrow nodes and edges safely
  const narrowedNodes = (revCandidate.nodes as unknown[]).map((n, i) => {
    if (!n || typeof n !== 'object') {
      errors.push(`Node at index ${i} is not an object.`);
      return null;
    }
    const no = n as Record<string, unknown>;
    if (
      typeof no.id !== 'string' ||
      typeof no.definitionId !== 'string' ||
      typeof no.definitionVersionId !== 'string' ||
      typeof no.label !== 'string' ||
      typeof no.enabled !== 'boolean' ||
      !Array.isArray(no.parameters) ||
      !Array.isArray(no.contextRefs)
    ) {
      errors.push(`Node at index ${i} has invalid required fields.`);
      return null;
    }
    return {
      id: no.id,
      definitionId: no.definitionId,
      definitionVersionId: no.definitionVersionId,
      label: no.label,
      parameters: no.parameters as WorkflowRevision['nodes'][number]['parameters'],
      contextRefs: no.contextRefs as WorkflowRevision['nodes'][number]['contextRefs'],
      enabled: no.enabled,
    };
  });

  const narrowedEdges = (revCandidate.edges as unknown[]).map((e, i) => {
    if (!e || typeof e !== 'object') {
      errors.push(`Edge at index ${i} is not an object.`);
      return null;
    }
    const eo = e as Record<string, unknown>;
    const src = eo.source as Record<string, unknown> | undefined;
    const tgt = eo.target as Record<string, unknown> | undefined;
    if (
      typeof eo.id !== 'string' ||
      typeof eo.kind !== 'string' ||
      !src ||
      typeof src.nodeId !== 'string' ||
      typeof src.portId !== 'string' ||
      !tgt ||
      typeof tgt.nodeId !== 'string' ||
      typeof tgt.portId !== 'string'
    ) {
      errors.push(`Edge at index ${i} has invalid endpoints.`);
      return null;
    }
    return {
      id: eo.id,
      source: { nodeId: src.nodeId, portId: src.portId },
      target: { nodeId: tgt.nodeId, portId: tgt.portId },
      kind: eo.kind as WorkflowRevision['edges'][number]['kind'],
    };
  });

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const constructed: WorkflowRevision = {
    id: revCandidate.id as string,
    workflowId: revCandidate.workflowId as string,
    workspaceId: expectedWorkspaceId,
    projectId: expectedProjectId,
    schemaVersion: 'cw-v12.1',
    nodes: narrowedNodes.filter((x): x is NonNullable<typeof x> => x !== null),
    edges: narrowedEdges.filter((x): x is NonNullable<typeof x> => x !== null),
    contextRefs: Array.isArray(revCandidate.contextRefs)
      ? (revCandidate.contextRefs as RevisionRef[])
      : [],
    temporalBindingIds: Array.isArray(revCandidate.temporalBindingIds)
      ? (revCandidate.temporalBindingIds as ID[])
      : [],
    policyRef:
      revCandidate.policyRef && typeof revCandidate.policyRef === 'object'
        ? (revCandidate.policyRef as RevisionRef)
        : { entityId: 'POL-CW-MVP-DEFAULT', revisionId: 'rev-1' },
    createdAt:
      typeof revCandidate.createdAt === 'string' ? revCandidate.createdAt : '2026-11-28T09:00:00Z',
  };

  const graphCheck = validateGraph(constructed, { ...ctx, subgraphs: subgraphsCombined });
  const blocking: readonly GraphFinding[] = graphCheck.findings.filter(
    (f) => f.severity === 'blocking',
  );
  if (blocking.length > 0) {
    return {
      valid: false,
      errors: blocking.map((b) => `[${b.code}] ${b.message}`),
    };
  }

  return {
    valid: true,
    errors: [],
    revision: constructed,
  };
}

export function exportWorkflowManifest(revision: WorkflowRevision): string {
  return JSON.stringify(
    {
      manifestKind: 'vas-creative-workflow-manifest',
      exportedAt: '2026-11-28T09:30:00Z',
      simulationNotice:
        'Declarative Control-Plane Workflow Manifest only. Contains zero media blobs and zero executable code.',
      revision,
    },
    null,
    2,
  );
}
