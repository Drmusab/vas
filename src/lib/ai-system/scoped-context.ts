// Scoped Context, Memory & Governed Execution Bridge for VAS — AI System (WPI-01 Slice 6C).
// Strictly Frontend-Only & Pure TypeScript.
// Connects existing canonical GLOBAL Agent, Skill (306 Skills Map), and Model registries
// with strictly isolated per-workspace/per-project Context Packets, Memory candidates,
// Permissions, and human-reviewed Execution Proposals — never duplicating global registries
// and never auto-executing or self-modifying.

import type { ScopedReleaseEvidenceRef } from '../channels/scoped-bridge.ts';
import type { MemoryRevision } from './context-memory-v24-domain.ts';
import type {
  ApprovalRequest,
  ContextItem,
  ContextPacket,
  ContextPolicy,
  OperationSnapshot,
} from './domain.ts';
import { buildContextPacket, computeOperationFingerprint } from './engines.ts';

export interface ScopedLibraryContextRef {
  readonly assetId: string;
  readonly assetVersionId: string;
  readonly name: string;
  readonly mediaType: string;
  readonly rightsStatus: string;
  readonly projectId?: string | null;
}

export interface ScopedAiContextInput {
  readonly workspaceId: string;
  readonly workspaceName: string;
  readonly niche?: string;
  readonly projectId: string | null;
  readonly projectTitle: string | null;
  readonly projectRevision?: number;
  readonly projectStatus?: string;
  readonly libraryAssets?: readonly ScopedLibraryContextRef[];
  readonly releaseRefs?: readonly ScopedReleaseEvidenceRef[];
}

/**
 * Builds canonical ContextItem pointers strictly scoped to (workspaceId, projectId).
 * Never injects foreign workspace data or demo SC-03 / AI Learning / VSA excerpts.
 */
export function buildScopedContextItems(input: ScopedAiContextInput): ContextItem[] {
  const items: ContextItem[] = [];
  const scopePrefix = `ctx-scoped-${input.workspaceId}-${input.projectId ?? 'ws'}`;

  items.push({
    id: `${scopePrefix}-charter`,
    workspaceId: input.workspaceId,
    projectId: input.projectId,
    category: input.projectId ? 'project-context' : 'workspace-context',
    sourceModule: 'Workspaces',
    sourceRef: {
      entityId: input.projectId ?? input.workspaceId,
      revisionId: `r${input.projectRevision ?? 1}`,
    },
    expectedLatestRevisionId: `r${input.projectRevision ?? 1}`,
    knowledgeLifecycleState: 'active',
    trustClass: 'authorized-user-requirement',
    authorizedExcerpt: input.projectId
      ? `Scoped project "${input.projectTitle ?? input.projectId}" inside workspace "${input.workspaceName}" (status: ${input.projectStatus ?? 'Active'}).`
      : `Scoped workspace "${input.workspaceName}" (${input.niche?.trim() || 'Local workspace'}).`,
    estimatedTokens: 120,
    dataClassification: 'workspace-internal',
    inclusionReason: 'Canonical active workspace/project identity binding.',
    redactionApplied: false,
  });

  for (const asset of input.libraryAssets ?? []) {
    if (input.projectId && asset.projectId && asset.projectId !== input.projectId) {
      continue;
    }
    const boundProjectId = asset.projectId ?? null;
    items.push({
      id: `${scopePrefix}-asset-${asset.assetId}`,
      workspaceId: input.workspaceId,
      projectId: boundProjectId,
      category: boundProjectId ? 'project-context' : 'workspace-context',
      sourceModule: 'Media Library',
      sourceRef: {
        entityId: asset.assetId,
        revisionId: asset.assetVersionId,
      },
      expectedLatestRevisionId: asset.assetVersionId,
      knowledgeLifecycleState: 'active',
      trustClass: 'canonical-domain-data',
      authorizedExcerpt: `Library asset "${asset.name}" (${asset.mediaType}, rights: ${asset.rightsStatus}).`,
      estimatedTokens: 90,
      dataClassification: 'workspace-internal',
      inclusionReason: 'Canonical Library asset reference (read-only; rights owned by Library).',
      redactionApplied: false,
    });
  }

  for (const rel of input.releaseRefs ?? []) {
    if (rel.workspaceId !== input.workspaceId) continue;
    if (input.projectId && rel.projectId !== input.projectId) continue;
    items.push({
      id: `${scopePrefix}-release-${rel.releaseRevisionId}`,
      workspaceId: input.workspaceId,
      projectId: rel.projectId,
      category: 'reviewed-knowledge',
      sourceModule: 'Channels',
      sourceRef: {
        entityId: rel.releaseRevisionId,
        revisionId: rel.sourceRevisionRef,
      },
      expectedLatestRevisionId: rel.sourceRevisionRef,
      knowledgeLifecycleState: 'active',
      trustClass: 'canonical-domain-data',
      authorizedExcerpt: `Canonical Channels release "${rel.title}" (${rel.releaseRevisionId}, outcome: ${rel.publicationOutcome}, evidence: ${rel.evidenceAuthenticity}, verification: ${rel.verificationState}). Zero fabricated telemetry.`,
      estimatedTokens: 110,
      dataClassification: 'workspace-internal',
      inclusionReason: 'Canonical Channels release evidence reference (read-only).',
      redactionApplied: false,
    });
  }

  return items;
}

/**
 * Evaluates the canonical AI System Context Firewall for a scoped workspace/project.
 * Strictly blocks any foreign-workspace candidate item (`workspace-isolation`).
 */
export function evaluateScopedContextFirewall(params: {
  workspaceId: string;
  projectId: string | null;
  candidateItems: readonly ContextItem[];
  contextPolicy: ContextPolicy;
  agentId?: string;
  agentRevisionId?: string;
}): ContextPacket {
  return buildContextPacket({
    packetId: `cpkt-scoped-${params.workspaceId}-${params.projectId ?? 'ws'}`,
    workspaceId: params.workspaceId,
    projectId: params.projectId,
    taskRef: {
      entityId: params.projectId ? `TASK-${params.projectId}` : `TASK-${params.workspaceId}`,
      revisionId: 'r1',
    },
    agentRef: {
      entityId: params.agentId ?? 'AGT-014',
      revisionId: params.agentRevisionId ?? 'agt-014-rev-v12',
    },
    candidateItems: params.candidateItems,
    contextPolicy: params.contextPolicy,
    budgetAllocation: {
      trustedInstructionsTokens: 600,
      taskDescriptionTokens: 280,
      projectReferencesTokens: 1800,
      selectedSkillInstructionsTokens: 640,
      requiredResourcesTokens: 320,
      reviewedKnowledgeTokens: 420,
      operationalMemoryTokens: 240,
      expectedToolOutputTokens: 480,
      reservedModelOutputTokens: 2048,
      maxTaskInputBudgetTokens: 12000,
    },
    targetProviderLocation: 'local',
    createdAt: '2026-12-13T18:00:00Z',
  });
}

/**
 * Creates an isolated V24 MemoryRevision candidate pinned strictly to the active workspace/project.
 * Starts in 'candidate' lifecycle with 'unverified' trust — never auto-promoted to active memory.
 */
export function buildScopedMemoryCandidate(params: {
  workspaceId: string;
  projectId: string | null;
  title: string;
  summary: string;
  sourceEntityId: string;
  sourceRevisionId: string;
  sourceModule?: string;
  nowIso?: string;
  idSuffix?: string;
}): MemoryRevision {
  const now = params.nowIso ?? '2026-12-13T18:00:00Z';
  const suffix = params.idSuffix ?? '1';
  const scopeSlug = `${params.workspaceId}-${params.projectId ?? 'ws'}`;
  const memId = `MEM-SCOPED-${scopeSlug}-${suffix}`;
  const scope = params.projectId
    ? ({
        kind: 'project',
        workspaceId: params.workspaceId,
        projectId: params.projectId,
      } as const)
    : ({
        kind: 'workspace',
        workspaceId: params.workspaceId,
      } as const);
  return {
    id: `${memId}-r1`,
    memoryId: memId,
    parentRevisionRef: null,
    revision: 1,
    title: params.title.trim(),
    kind: 'episodic',
    tier: 'warm',
    scope,
    statementRef: `STMT-${memId}`,
    statementSummary: params.summary.trim(),
    sourceRefs: [
      {
        id: `SRC-${memId}`,
        ownerModuleRef: params.sourceModule ?? 'Workspaces',
        entityType: params.projectId ? 'project' : 'workspace',
        entityId: params.sourceEntityId,
        revisionBinding: { kind: 'pinned', revisionRef: params.sourceRevisionId },
        scope,
        locatorRef: null,
        provenanceRef: `PROV-${memId}`,
        integrityRef: null,
      },
    ],
    originRootRefs: [`${params.sourceEntityId}@${params.sourceRevisionId}`],
    provenanceRef: `PROV-${memId}`,
    origin: 'user-provided',
    factualTrust: 'unverified',
    sensitivity: 'workspace-private',
    retentionPolicyRef: 'RET-WORKSPACE-30D',
    validFrom: now,
    validVelocitySemantics: 'open-ended',
    validUntil: null,
    recordedAt: now,
    recordedUntil: null,
    supersedesRef: null,
    dependentPacketIds: [],
    lifecycleState: 'candidate',
    createdByRef: 'human:operator-session',
  };
}

/**
 * Creates a canonical OperationSnapshot + pending ApprovalRequest bound to a global Agent & Skill.
 * Never auto-executes; requires explicit human authorization in Governance to mint a single-use grant.
 */
export function buildScopedExecutionProposal(params: {
  workspaceId: string;
  projectId: string | null;
  targetEntityId: string;
  targetRevisionId: string;
  targetOwner?: string;
  agentId?: string;
  agentRevisionId?: string;
  skillId?: string;
  summary: string;
  nowIso?: string;
  expiresAtIso?: string;
  idSuffix?: string;
}): { snapshot: OperationSnapshot; request: ApprovalRequest } {
  const now = params.nowIso ?? '2026-12-13T18:00:00Z';
  const expiresAt = params.expiresAtIso ?? '2026-12-30T23:59:59Z';
  const suffix = params.idSuffix ?? '1';
  const scopeSlug = `${params.workspaceId}-${params.projectId ?? 'ws'}`;
  const snapId = `OPSNAP-SCOPED-${scopeSlug}-${suffix}`;
  const reqId = `APR-SCOPED-${scopeSlug}-${suffix}`;
  const baseSnapshot: Omit<OperationSnapshot, 'operationFingerprint'> = {
    id: snapId,
    runId: `RUN-SCOPED-${scopeSlug}-${suffix}`,
    workspaceId: params.workspaceId,
    projectId: params.projectId,
    requestingAgentRef: {
      entityId: params.agentId ?? 'AGT-014',
      revisionId: params.agentRevisionId ?? 'agt-014-rev-v12',
    },
    operationContractRef: {
      entityId: params.skillId ?? 'generated-media-review',
      revisionId: 'v1.0-audit-ref',
    },
    targetOwner: params.targetOwner ?? 'Studio / Channels Review',
    targetResourceRef: {
      entityId: params.targetEntityId,
      revisionId: params.targetRevisionId,
    },
    validatedParameters: {
      workspaceId: params.workspaceId,
      projectId: params.projectId,
      mode: 'human-reviewed-proposal-only',
    },
    providerRouteId: null,
    externalDestinationRefs: [],
    maxEstimatedCostMicrosUsd: 0,
    policyRef: {
      entityId: 'POL-GOV-HUMAN-APPROVAL',
      revisionId: 'v1',
    },
    idempotencyKey: `idem-scoped-${params.workspaceId}-${params.projectId ?? 'ws'}-${params.targetEntityId}-${params.targetRevisionId}`,
  };
  const fingerprint = computeOperationFingerprint(baseSnapshot);
  const snapshot: OperationSnapshot = {
    ...baseSnapshot,
    operationFingerprint: fingerprint,
  };
  const request: ApprovalRequest = {
    id: reqId,
    operationSnapshotId: snapId,
    approvalPhase: 'proposal-approval',
    proposedChangesSummary: params.summary.trim(),
    potentialSideEffects: [
      'Proposal only — no live model inference, no external API call, no automatic mutation.',
      'Requires explicit human authorization bound to exact operation fingerprint.',
    ],
    reversibility: 'reversible',
    status: 'pending',
    requestedAt: now,
    expiresAt,
  };
  return { snapshot, request };
}
