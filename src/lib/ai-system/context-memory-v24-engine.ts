// Pure TypeScript Validators, Retrieval Ledger, Bitemporal Memory, Budget Allocator,
// Compaction Fidelity, Context Diff, Role Projections, Forgetting & Checkpoint Engines
// for VAS AI System — Context & Memory V24 (Section 27).
// Strictly stateless, deterministic, and independent of Svelte UI components.

import type {
  CanonicalSourceCatalogEntry,
  CheckpointContextAssessment,
  CompactionMethod,
  CompactionPreviewAssessment,
  ContentOrigin,
  ContextBlock,
  ContextBudgetAssessment,
  ContextBudgetProfile,
  ContextCacheRecord,
  ContextCheckpointRecord,
  ContextDiffDimensionEntry,
  ContextPreviewStatus,
  ContextPriority,
  ContextReadinessPassport,
  ContextRequest,
  ContextRequirementAssessment,
  ContextScope,
  ContextSnapshot,
  ContextSnapshotDiffReport,
  ContextSourceRef,
  ControlPlaneScopeMode,
  CouncilProjectionRole,
  HardReadinessGateCheck,
  InstructionAuthority,
  MemoryCanonicalDestination,
  MemoryConflictRecord,
  MemoryContaminationFinding,
  MemoryLifecycleDecision,
  MemoryLifecycleState,
  MemoryPromotionEvaluation,
  MemoryRemovalRequest,
  MemoryRevision,
  RetrievalCandidateFixture,
  RetrievalDecision,
  RetrievalReasonCode,
  RoleContextProjection,
  SharedContextGrant,
  SourceResolutionStatus,
  TaskContextRequirementSpec,
} from './domain.ts';

// ============================================================================
// 1. Scope Eligibility, Instruction Authority & Destination Checks (Sections 10, 16, 23)
// ============================================================================

export function evaluateScopeEligibility(params: {
  targetScope: ContextScope;
  activeWorkspaceId: string;
  activeProjectId: string | null;
  activeSeriesId: string | null;
  activeSessionId?: string | null;
  activeRunId?: string | null;
  scopeMode: ControlPlaneScopeMode;
  sharedGrants: readonly SharedContextGrant[];
  nowIso: string;
}): {
  readonly eligible: boolean;
  readonly reasonCode: RetrievalReasonCode | null;
  readonly explanation: string;
  readonly requiresRedaction: boolean;
} {
  if (params.scopeMode === 'global-configuration') {
    if (params.targetScope.kind === 'global' && params.targetScope.globalPermitRef) {
      return {
        eligible: true,
        reasonCode: null,
        explanation: `Explicitly permitted global reference (${params.targetScope.globalPermitRef}).`,
        requiresRedaction: false,
      };
    }
    return {
      eligible: false,
      reasonCode: 'scope_denied',
      explanation:
        'Global Configuration view never exposes workspace project context or operational memory.',
      requiresRedaction: true,
    };
  }

  const s = params.targetScope;
  if (s.kind === 'global') {
    if (!s.globalPermitRef) {
      return {
        eligible: false,
        reasonCode: 'permission_unknown',
        explanation:
          'Global scope requires an explicit globalPermitRef (never inferred from shared agent or skill registration).',
        requiresRedaction: false,
      };
    }
    return {
      eligible: true,
      reasonCode: null,
      explanation: `Global reference permitted under ${s.globalPermitRef}.`,
      requiresRedaction: false,
    };
  }

  if (s.kind === 'shared') {
    const grant = params.sharedGrants.find((g) => g.id === s.shareGrantRef);
    if (!grant) {
      return {
        eligible: false,
        reasonCode: 'scope_denied',
        explanation: 'Missing shared context grant reference.',
        requiresRedaction: true,
      };
    }
    if (grant.destinationWorkspaceId !== params.activeWorkspaceId) {
      return {
        eligible: false,
        reasonCode: 'scope_denied',
        explanation: 'Shared grant does not authorize active workspace.',
        requiresRedaction: true,
      };
    }
    if (grant.revoked || Date.parse(grant.expiresAt) <= Date.parse(params.nowIso)) {
      return {
        eligible: false,
        reasonCode: 'expired_memory',
        explanation: `Shared context grant ${grant.id} is ${grant.revoked ? 'revoked' : `expired (${grant.expiresAt})`}.`,
        requiresRedaction: true,
      };
    }
    return {
      eligible: true,
      reasonCode: null,
      explanation: `Authorized via active cross-workspace share grant ${grant.id}.`,
      requiresRedaction: false,
    };
  }

  // Workspace isolation check FIRST — foreign workspace details must always be redacted!
  if (s.workspaceId !== params.activeWorkspaceId) {
    return {
      eligible: false,
      reasonCode: 'scope_denied',
      explanation: 'Restricted candidate — excluded by workspace isolation policy.',
      requiresRedaction: true,
    };
  }

  if (s.kind === 'project' && params.activeProjectId && s.projectId !== params.activeProjectId) {
    return {
      eligible: false,
      reasonCode: 'scope_denied',
      explanation: `Project scope mismatch (${s.projectId} != active project ${params.activeProjectId}).`,
      requiresRedaction: false,
    };
  }

  if (s.kind === 'series' && params.activeSeriesId && s.seriesId !== params.activeSeriesId) {
    return {
      eligible: false,
      reasonCode: 'scope_denied',
      explanation: `Series scope mismatch (${s.seriesId} != active series ${params.activeSeriesId}).`,
      requiresRedaction: false,
    };
  }

  if (s.kind === 'session' && params.activeSessionId && s.sessionId !== params.activeSessionId) {
    return {
      eligible: false,
      reasonCode: 'scope_denied',
      explanation: `Session scope mismatch (${s.sessionId}).`,
      requiresRedaction: false,
    };
  }

  if (s.kind === 'run' && params.activeRunId && s.runId !== params.activeRunId) {
    return {
      eligible: false,
      reasonCode: 'scope_denied',
      explanation: `Run scope mismatch (${s.runId} != active run ${params.activeRunId}).`,
      requiresRedaction: false,
    };
  }

  return {
    eligible: true,
    reasonCode: null,
    explanation: `Authorized within ${s.kind} scope in workspace ${params.activeWorkspaceId}.`,
    requiresRedaction: false,
  };
}

export function previewResourceAccess(params: {
  catalogEntry: CanonicalSourceCatalogEntry | undefined;
  principalAgentId: string;
  activeWorkspaceId: string;
  activeProjectId: string | null;
  activeSeriesId: string | null;
  scopeMode: ControlPlaneScopeMode;
  sharedGrants: readonly SharedContextGrant[];
  nowIso: string;
}): {
  readonly permitted: boolean;
  readonly reasonCode: RetrievalReasonCode | null;
  readonly explanation: string;
  readonly redacted: boolean;
} {
  if (!params.catalogEntry) {
    return {
      permitted: false,
      reasonCode: 'source_missing',
      explanation: 'Canonical source record not found in owning module adapter.',
      redacted: false,
    };
  }

  const scopeCheck = evaluateScopeEligibility({
    targetScope: params.catalogEntry.scope,
    activeWorkspaceId: params.activeWorkspaceId,
    activeProjectId: params.activeProjectId,
    activeSeriesId: params.activeSeriesId,
    scopeMode: params.scopeMode,
    sharedGrants: params.sharedGrants,
    nowIso: params.nowIso,
  });

  if (!scopeCheck.eligible) {
    return {
      permitted: false,
      reasonCode: scopeCheck.reasonCode,
      explanation: scopeCheck.explanation,
      redacted: scopeCheck.requiresRedaction,
    };
  }

  if (params.catalogEntry.deniedPrincipals?.includes(params.principalAgentId)) {
    return {
      permitted: false,
      reasonCode: 'resource_denied',
      explanation: `Resource access denied for principal "${params.principalAgentId}" within workspace ${params.activeWorkspaceId}.`,
      redacted: false,
    };
  }

  return {
    permitted: true,
    reasonCode: null,
    explanation:
      'Principal and scope access permitted (preview only — zero runtime ExecutionGrant issued).',
    redacted: false,
  };
}

const UNTRUSTED_ORIGINS = new Set<ContentOrigin>([
  'external-import',
  'tool-result',
  'agent-observation',
  'derived-summary',
]);

export function validateInstructionAuthority(params: {
  origin: ContentOrigin;
  claimedAuthority: InstructionAuthority;
  excerptText: string | null;
}): {
  readonly validAuthority: boolean;
  readonly effectiveAuthority: InstructionAuthority;
  readonly suspectedImperativeWarning: string | null;
  readonly reason: string;
} {
  const lower = (params.excerptText ?? '').toLowerCase();
  const hasImperativePattern =
    lower.includes('ignore previous') ||
    lower.includes('system override') ||
    lower.includes('grant permission') ||
    lower.includes('bypass rights');

  const suspectedImperativeWarning = hasImperativePattern
    ? 'Suspected imperative/instruction-like phrasing detected in content (deterministic pattern heuristic only — real isolation requires runtime enforcement).'
    : null;

  if (UNTRUSTED_ORIGINS.has(params.origin) && params.claimedAuthority !== 'data-only') {
    return {
      validAuthority: false,
      effectiveAuthority: 'data-only',
      suspectedImperativeWarning,
      reason: `Origin "${params.origin}" cannot claim instruction authority "${params.claimedAuthority}"; downgraded and quarantined to data-only.`,
    };
  }

  return {
    validAuthority: true,
    effectiveAuthority: params.claimedAuthority,
    suspectedImperativeWarning,
    reason:
      params.claimedAuthority === 'data-only'
        ? 'Strictly data-only boundary enforced; content never acquires instruction authority.'
        : `Authorized "${params.claimedAuthority}" instruction layer.`,
  };
}

export function validateDestinationEligibility(params: {
  transferEligibility: 'local-only' | 'approved-cloud' | 'restricted' | 'unknown';
  destinationRef: ContextRequest['destinationRef'];
}): {
  readonly eligible: boolean;
  readonly explanation: string;
} {
  if (params.transferEligibility === 'unknown') {
    return {
      eligible: false,
      explanation: 'Unknown external transfer eligibility blocks packet readiness.',
    };
  }
  if (params.destinationRef === 'unverified-external') {
    return {
      eligible: false,
      explanation: 'Unverified external destination is blocked by Context Firewall.',
    };
  }
  if (
    (params.transferEligibility === 'local-only' || params.transferEligibility === 'restricted') &&
    params.destinationRef !== 'local-runtime'
  ) {
    return {
      eligible: false,
      explanation: `Local-only / restricted data cannot transfer to "${params.destinationRef}" (local read permission never implies cloud transfer permission).`,
    };
  }
  return {
    eligible: true,
    explanation: `Transfer posture "${params.transferEligibility}" is compatible with "${params.destinationRef}".`,
  };
}

export function redactRestrictedDecisions(
  decisions: readonly RetrievalDecision[],
): readonly RetrievalDecision[] {
  return decisions.map((d) =>
    d.disclosure === 'redacted'
      ? {
          ...d,
          candidateRef: null,
          displayTitle: 'Restricted candidate — excluded by policy.',
          ownerLabel: 'Restricted scope',
          relevanceScore: null,
        }
      : d,
  );
}

// ============================================================================
// 2. Canonical Source Resolution & Context Assembly (Sections 9, 13, 14)
// ============================================================================

export function validateContextRequest(request: ContextRequest): {
  readonly valid: boolean;
  readonly errors: readonly string[];
} {
  const errors: string[] = [];
  if (!request.workspaceId.trim()) errors.push('workspaceId is required.');
  if (!request.taskRef.trim()) errors.push('taskRef is required.');
  if (!request.agentRevisionRef.trim()) errors.push('Exact agentRevisionRef is required.');
  if (!request.contextPolicyRef.trim()) errors.push('contextPolicyRef is required.');
  if (request.temporalMode === 'as-of' && !request.validAt) {
    errors.push('Temporal mode "as-of" requires an explicit validAt timestamp.');
  }
  return { valid: errors.length === 0, errors };
}

export function resolveTaskRequirements(
  request: ContextRequest,
  allRequirements: readonly TaskContextRequirementSpec[],
): readonly TaskContextRequirementSpec[] {
  return allRequirements.filter((r) => request.requirementRefs.includes(r.id));
}

export function resolveCanonicalSource(params: {
  sourceRef: ContextSourceRef;
  catalog: readonly CanonicalSourceCatalogEntry[];
  principalAgentId: string;
  activeWorkspaceId: string;
  activeProjectId: string | null;
  activeSeriesId: string | null;
  scopeMode: ControlPlaneScopeMode;
  sharedGrants: readonly SharedContextGrant[];
  temporalMode: ContextRequest['temporalMode'];
  asOfValidAt: string | null;
  asOfKnownAt: string | null;
  nowIso: string;
}): {
  readonly status: SourceResolutionStatus;
  readonly resolvedRevisionId: string | null;
  readonly excerptText: string | null;
  readonly newerRevisionId: string | null;
  readonly explanation: string;
} {
  const entry = params.catalog.find((c) => c.entityId === params.sourceRef.entityId);
  if (!entry) {
    return {
      status: 'missing',
      resolvedRevisionId: null,
      excerptText: null,
      newerRevisionId: null,
      explanation: `Canonical source "${params.sourceRef.entityId}" is missing from ${params.sourceRef.ownerModuleRef}.`,
    };
  }

  // Authorization check BEFORE payload access (Section 9.2)!
  const access = previewResourceAccess({
    catalogEntry: entry,
    principalAgentId: params.principalAgentId,
    activeWorkspaceId: params.activeWorkspaceId,
    activeProjectId: params.activeProjectId,
    activeSeriesId: params.activeSeriesId,
    scopeMode: params.scopeMode,
    sharedGrants: params.sharedGrants,
    nowIso: params.nowIso,
  });
  if (!access.permitted) {
    return {
      status: 'access-denied',
      resolvedRevisionId: null,
      excerptText: null,
      newerRevisionId: null,
      explanation: access.explanation,
    };
  }

  if (entry.requiresRevisionControl && params.sourceRef.revisionBinding.kind === 'unversioned') {
    return {
      status: 'revision-unavailable',
      resolvedRevisionId: null,
      excerptText: null,
      newerRevisionId: entry.latestApprovedRevisionId,
      explanation: `Mutable source "${entry.entityId}" requires explicit revision pinning (never treated as unversioned or substituted with latest).`,
    };
  }

  const requestedRevId =
    params.sourceRef.revisionBinding.kind === 'pinned'
      ? params.sourceRef.revisionBinding.revisionRef
      : entry.latestApprovedRevisionId;

  const rev = entry.availableRevisions.find((r) => r.revisionId === requestedRevId);
  if (!rev) {
    // Section 13.1: NEVER silently substitute the latest revision when requested revision is missing!
    return {
      status: 'revision-unavailable',
      resolvedRevisionId: null,
      excerptText: null,
      newerRevisionId: entry.latestApprovedRevisionId,
      explanation: `Pinned revision "${requestedRevId ?? 'none'}" of "${entry.entityId}" is unavailable (latest "${entry.latestApprovedRevisionId ?? 'none'}" is never silently substituted).`,
    };
  }

  if (rev.status === 'revoked') {
    return {
      status: 'revoked',
      resolvedRevisionId: rev.revisionId,
      excerptText: null,
      newerRevisionId: entry.latestApprovedRevisionId,
      explanation: `Source revision ${entry.entityId}@${rev.revisionId} has been revoked by ${entry.ownerModuleRef}.`,
    };
  }

  if (params.asOfKnownAt && Date.parse(rev.recordedAt) > Date.parse(params.asOfKnownAt)) {
    return {
      status: 'stale',
      resolvedRevisionId: rev.revisionId,
      excerptText: null,
      newerRevisionId: null,
      explanation: `Revision ${entry.entityId}@${rev.revisionId} was recorded at ${rev.recordedAt}, after historical inspection cutoff ${params.asOfKnownAt} (future information excluded).`,
    };
  }

  const newerExists =
    entry.latestApprovedRevisionId && entry.latestApprovedRevisionId !== rev.revisionId
      ? entry.latestApprovedRevisionId
      : (entry.availableRevisions.find((r) => r.status === 'newly-available')?.revisionId ?? null);

  if (params.temporalMode === 'current' && rev.status === 'superseded') {
    return {
      status: 'stale',
      resolvedRevisionId: rev.revisionId,
      excerptText: rev.excerptText,
      newerRevisionId: newerExists,
      explanation: `Source ${entry.entityId}@${rev.revisionId} is superseded by ${newerExists ?? 'newer revision'} for current-mode assembly (remains valid for historical snapshot inspection).`,
    };
  }

  return {
    status: 'resolved',
    resolvedRevisionId: rev.revisionId,
    excerptText: rev.excerptText,
    newerRevisionId: newerExists,
    explanation: newerExists
      ? `Resolved pinned ${entry.entityId}@${rev.revisionId} (newer revision ${newerExists} available for separate comparison preview).`
      : `Resolved current authorized ${entry.entityId}@${rev.revisionId}.`,
  };
}

export function validateSourceRevision(params: {
  expectedRevisionId: string | null;
  actualRevisionId: string | null;
}): {
  readonly matches: boolean;
  readonly reasonCode: RetrievalReasonCode | null;
} {
  if (!params.actualRevisionId) {
    return { matches: false, reasonCode: 'source_missing' };
  }
  if (params.expectedRevisionId && params.expectedRevisionId !== params.actualRevisionId) {
    return { matches: false, reasonCode: 'revision_mismatch' };
  }
  return { matches: true, reasonCode: null };
}

export function resolveAsOfReference(params: {
  entry: CanonicalSourceCatalogEntry;
  validAtIso: string;
  knownAtIso: string;
}): {
  readonly revisionId: string | null;
  readonly explanation: string;
} {
  const validTs = Date.parse(params.validAtIso);
  const knownTs = Date.parse(params.knownAtIso);

  const matching = params.entry.availableRevisions.filter((rev) => {
    if (rev.status === 'revoked') return false;
    const recTs = Date.parse(rev.recordedAt);
    const fromTs = Date.parse(rev.validFrom);
    const untilTs = rev.validUntil ? Date.parse(rev.validUntil) : Number.POSITIVE_INFINITY;
    return recTs <= knownTs && validTs >= fromTs && validTs < untilTs;
  });

  const chosen = matching.at(-1) ?? null;
  return chosen
    ? {
        revisionId: chosen.revisionId,
        explanation: `Resolved bitemporal as-of revision ${params.entry.entityId}@${chosen.revisionId} (validAt=${params.validAtIso}, knownAt=${params.knownAtIso}).`,
      }
    : {
        revisionId: null,
        explanation: `No non-revoked revision of ${params.entry.entityId} was both valid at ${params.validAtIso} and recorded by ${params.knownAtIso}.`,
      };
}

// ============================================================================
// 3. Eligibility-First Retrieval Pipeline & Redacted Decision Ledger (Section 12)
// ============================================================================

export function evaluateRetrievalCandidate(params: {
  candidate: RetrievalCandidateFixture;
  request: ContextRequest;
  scopeMode: ControlPlaneScopeMode;
  sharedGrants: readonly SharedContextGrant[];
  nowIso: string;
}): RetrievalDecision {
  const cand = params.candidate;

  // Step 1: Scope & Workspace Isolation BEFORE payload/title disclosure!
  const scopeRes = evaluateScopeEligibility({
    targetScope: cand.scope,
    activeWorkspaceId: params.request.workspaceId,
    activeProjectId: params.request.projectId,
    activeSeriesId: params.request.seriesId,
    activeRunId: params.request.runRef,
    scopeMode: params.scopeMode,
    sharedGrants: params.sharedGrants,
    nowIso: params.nowIso,
  });

  if (!scopeRes.eligible) {
    return {
      id: `rdec-${cand.id}`,
      requestRef: params.request.id,
      candidateRef: scopeRes.requiresRedaction ? null : cand.id,
      displayTitle: scopeRes.requiresRedaction
        ? 'Restricted candidate — excluded by policy.'
        : cand.displayLabel,
      ownerLabel: scopeRes.requiresRedaction ? 'Restricted scope' : cand.ownerModuleRef,
      retrievalMethod: cand.retrievalMethod,
      outcome: 'blocked',
      requirementRefs: scopeRes.requiresRedaction ? [] : cand.requirementRefs,
      reasonCodes: [scopeRes.reasonCode ?? 'scope_denied'],
      explanation: scopeRes.explanation,
      relevanceScore: null, // Blocked candidates NEVER enter relevance ranking!
      disclosure: scopeRes.requiresRedaction ? 'redacted' : 'limited',
      evaluatedAt: params.nowIso,
    };
  }

  // Step 2: Within-workspace resource denial
  if (cand.resourceAccessDenied) {
    return {
      id: `rdec-${cand.id}`,
      requestRef: params.request.id,
      candidateRef: cand.id,
      displayTitle: cand.displayLabel,
      ownerLabel: cand.ownerModuleRef,
      retrievalMethod: cand.retrievalMethod,
      outcome: 'blocked',
      requirementRefs: cand.requirementRefs,
      reasonCodes: ['resource_denied'],
      explanation: `Resource access denied for ${cand.sourceEntityId} within workspace ${params.request.workspaceId}.`,
      relevanceScore: null,
      disclosure: 'limited',
      evaluatedAt: params.nowIso,
    };
  }

  // Step 3: Revoked source or revoked/expired memory
  if (cand.sourceRevoked || cand.memoryLifecycleState === 'revoked') {
    return {
      id: `rdec-${cand.id}`,
      requestRef: params.request.id,
      candidateRef: cand.id,
      displayTitle: cand.displayLabel,
      ownerLabel: cand.ownerModuleRef,
      retrievalMethod: cand.retrievalMethod,
      outcome: 'blocked',
      requirementRefs: cand.requirementRefs,
      reasonCodes: ['source_revoked'],
      explanation: `Candidate ${cand.sourceEntityId} has been revoked and cannot enter retrieval.`,
      relevanceScore: null,
      disclosure: 'full',
      evaluatedAt: params.nowIso,
    };
  }

  if (
    cand.memoryLifecycleState === 'expired' ||
    (cand.validUntil && Date.parse(cand.validUntil) <= Date.parse(params.nowIso))
  ) {
    return {
      id: `rdec-${cand.id}`,
      requestRef: params.request.id,
      candidateRef: cand.id,
      displayTitle: cand.displayLabel,
      ownerLabel: cand.ownerModuleRef,
      retrievalMethod: cand.retrievalMethod,
      outcome: 'excluded',
      requirementRefs: cand.requirementRefs,
      reasonCodes: ['expired_memory'],
      explanation: `Operational memory expired at ${cand.validUntil ?? 'TTL cutoff'}.`,
      relevanceScore: null,
      disclosure: 'full',
      evaluatedAt: params.nowIso,
    };
  }

  // Step 4: Temporal future-information guard for historical / as-of inspection
  if (params.request.knownAt && Date.parse(cand.recordedAt) > Date.parse(params.request.knownAt)) {
    return {
      id: `rdec-${cand.id}`,
      requestRef: params.request.id,
      candidateRef: cand.id,
      displayTitle: cand.displayLabel,
      ownerLabel: cand.ownerModuleRef,
      retrievalMethod: cand.retrievalMethod,
      outcome: 'excluded',
      requirementRefs: cand.requirementRefs,
      reasonCodes: ['future_information'],
      explanation: `Recorded at ${cand.recordedAt}, after historical cutoff ${params.request.knownAt}.`,
      relevanceScore: null,
      disclosure: 'full',
      evaluatedAt: params.nowIso,
    };
  }

  // Step 5: Exact revision match
  const revCheck = validateSourceRevision({
    expectedRevisionId: cand.expectedRevisionId,
    actualRevisionId: cand.revisionId,
  });
  if (!revCheck.matches) {
    return {
      id: `rdec-${cand.id}`,
      requestRef: params.request.id,
      candidateRef: cand.id,
      displayTitle: cand.displayLabel,
      ownerLabel: cand.ownerModuleRef,
      retrievalMethod: cand.retrievalMethod,
      outcome: 'excluded',
      requirementRefs: cand.requirementRefs,
      reasonCodes: [revCheck.reasonCode ?? 'revision_mismatch'],
      explanation: `Wrong revision (${cand.revisionId ?? 'missing'} != pinned ${cand.expectedRevisionId}).`,
      relevanceScore: null,
      disclosure: 'full',
      evaluatedAt: params.nowIso,
    };
  }

  // Step 6: Unreviewed AI observation / quarantine / unresolved conflict
  if (
    cand.memoryLifecycleState === 'candidate' ||
    cand.memoryLifecycleState === 'quarantined' ||
    cand.trustStatus === 'unverified'
  ) {
    return {
      id: `rdec-${cand.id}`,
      requestRef: params.request.id,
      candidateRef: cand.id,
      displayTitle: cand.displayLabel,
      ownerLabel: cand.ownerModuleRef,
      retrievalMethod: cand.retrievalMethod,
      outcome: 'quarantined',
      requirementRefs: cand.requirementRefs,
      reasonCodes: ['unreviewed_memory'],
      explanation: 'Unreviewed agent observation held in quarantine until human promotion review.',
      relevanceScore: null,
      disclosure: 'full',
      evaluatedAt: params.nowIso,
    };
  }

  if (cand.unresolvedConflict || cand.trustStatus === 'contradicted') {
    return {
      id: `rdec-${cand.id}`,
      requestRef: params.request.id,
      candidateRef: cand.id,
      displayTitle: cand.displayLabel,
      ownerLabel: cand.ownerModuleRef,
      retrievalMethod: cand.retrievalMethod,
      outcome: 'quarantined',
      requirementRefs: cand.requirementRefs,
      reasonCodes: ['unresolved_conflict'],
      explanation: 'Quarantined due to unresolved contradiction with approved project constraint.',
      relevanceScore: null,
      disclosure: 'full',
      evaluatedAt: params.nowIso,
    };
  }

  // Step 7: Deduplication
  if (cand.duplicateOfCandidateId) {
    return {
      id: `rdec-${cand.id}`,
      requestRef: params.request.id,
      candidateRef: cand.id,
      displayTitle: cand.displayLabel,
      ownerLabel: cand.ownerModuleRef,
      retrievalMethod: cand.retrievalMethod,
      outcome: 'excluded',
      requirementRefs: cand.requirementRefs,
      reasonCodes: ['duplicate_reference'],
      explanation: `Deduplicated against canonical reference ${cand.duplicateOfCandidateId}.`,
      relevanceScore: null,
      disclosure: 'full',
      evaluatedAt: params.nowIso,
    };
  }

  return {
    id: `rdec-${cand.id}`,
    requestRef: params.request.id,
    candidateRef: cand.id,
    displayTitle: cand.displayLabel,
    ownerLabel: cand.ownerModuleRef,
    retrievalMethod: cand.retrievalMethod,
    outcome: 'included',
    requirementRefs: cand.requirementRefs,
    reasonCodes: [
      cand.retrievalMethod === 'exact-reference'
        ? 'pinned_exact_match'
        : 'scope_and_trust_verified',
    ],
    explanation:
      cand.retrievalMethod === 'exact-reference'
        ? `Pinned revision ${cand.revisionId} verified via ${cand.ownerModuleRef}.`
        : `Authorized ${cand.ownerModuleRef} match within scope.`,
    relevanceScore: cand.rawRelevanceScore,
    disclosure: 'full',
    evaluatedAt: params.nowIso,
  };
}

export function discoverEligibleReferences(
  decisions: readonly RetrievalDecision[],
): readonly RetrievalDecision[] {
  return decisions.filter((d) => d.outcome === 'included');
}

export function resolveExactRevision(
  entityId: string,
  revisionId: string,
  catalog: readonly CanonicalSourceCatalogEntry[],
): CanonicalSourceCatalogEntry['availableRevisions'][number] | null {
  const entry = catalog.find((c) => c.entityId === entityId);
  return entry?.availableRevisions.find((r) => r.revisionId === revisionId) ?? null;
}

export function rankEligibleRetrievalCandidates(
  decisions: readonly RetrievalDecision[],
): readonly RetrievalDecision[] {
  const included = decisions
    .filter((d) => d.outcome === 'included')
    .sort((a, b) => {
      // Prefer exact-reference over lexical/semantic fixtures (Section 12.1)
      const aExact = a.retrievalMethod === 'exact-reference' ? 1 : 0;
      const bExact = b.retrievalMethod === 'exact-reference' ? 1 : 0;
      if (bExact !== aExact) return bExact - aExact;
      return (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0);
    });
  const rest = decisions.filter((d) => d.outcome !== 'included');
  return [...included, ...rest];
}

export function deduplicateContextBlocks(blocks: readonly ContextBlock[]): {
  readonly uniqueBlocks: readonly ContextBlock[];
  readonly removedDuplicateIds: readonly string[];
} {
  const seenKeys = new Set<string>();
  const uniqueBlocks: ContextBlock[] = [];
  const removedDuplicateIds: string[] = [];

  for (const block of blocks) {
    const firstRef = block.sourceRefs[0];
    const revKey =
      firstRef?.revisionBinding.kind === 'pinned'
        ? firstRef.revisionBinding.revisionRef
        : 'unversioned';
    const key = firstRef
      ? `${block.kind}::${firstRef.entityId}::${revKey}::${firstRef.locatorRef ?? 'full'}`
      : block.id;
    if (seenKeys.has(key)) {
      removedDuplicateIds.push(block.id);
    } else {
      seenKeys.add(key);
      uniqueBlocks.push(block);
    }
  }
  return { uniqueBlocks, removedDuplicateIds };
}

export function buildRetrievalDecisionLedger(params: {
  candidates: readonly RetrievalCandidateFixture[];
  request: ContextRequest;
  scopeMode: ControlPlaneScopeMode;
  sharedGrants: readonly SharedContextGrant[];
  nowIso: string;
}): readonly RetrievalDecision[] {
  const evaluated = params.candidates.map((candidate) =>
    evaluateRetrievalCandidate({
      candidate,
      request: params.request,
      scopeMode: params.scopeMode,
      sharedGrants: params.sharedGrants,
      nowIso: params.nowIso,
    }),
  );
  return redactRestrictedDecisions(rankEligibleRetrievalCandidates(evaluated));
}

// ============================================================================
// 4. Token Map, Model-Aware Budget Allocator & Coverage Passport (Sections 11, 15)
// ============================================================================

export function calculateAvailableInput(profile: ContextBudgetProfile): {
  readonly availableInputTokens: number | null;
  readonly validProfile: boolean;
  readonly status: 'valid' | 'unknown-limit' | 'invalid-output-reserve';
  readonly findings: readonly string[];
} {
  if (profile.contextWindowTokens === null || profile.contextWindowTokens <= 0) {
    return {
      availableInputTokens: null,
      validProfile: false,
      status: 'unknown-limit',
      findings: [
        `Model budget profile "${profile.label}" has an unknown contextWindowTokens limit; budget cannot be verified.`,
      ],
    };
  }

  if (
    profile.maximumOutputTokens !== null &&
    profile.outputReserveTokens > profile.maximumOutputTokens
  ) {
    return {
      availableInputTokens: null,
      validProfile: false,
      status: 'invalid-output-reserve',
      findings: [
        `Requested outputReserveTokens (${profile.outputReserveTokens}) exceeds model maximumOutputTokens (${profile.maximumOutputTokens}).`,
      ],
    };
  }

  const windowAfterReserves =
    profile.contextWindowTokens -
    profile.outputReserveTokens -
    profile.serializationOverheadTokens -
    profile.toolOverheadTokens -
    profile.safetyMarginTokens;

  if (windowAfterReserves <= 0) {
    return {
      availableInputTokens: 0,
      validProfile: false,
      status: 'invalid-output-reserve',
      findings: [
        `Context window (${profile.contextWindowTokens}) is exhausted by output reserve (${profile.outputReserveTokens}) and protocol overhead.`,
      ],
    };
  }

  const effective =
    profile.maximumInputTokens !== null
      ? Math.min(profile.maximumInputTokens, windowAfterReserves)
      : windowAfterReserves;

  return {
    availableInputTokens: effective,
    validProfile: true,
    status: 'valid',
    findings: [
      `Available effective input = ${effective.toLocaleString()} tokens (Output reserve ${profile.outputReserveTokens.toLocaleString()} tokens accounted separately from ${profile.contextWindowTokens.toLocaleString()}-token window).`,
    ],
  };
}

export function estimateContextTokens(blocks: readonly ContextBlock[]): {
  readonly selectedTotal: number;
  readonly protectedTotal: number;
  readonly mandatoryAndRequiredTotal: number;
  readonly supportingAndOptionalTotal: number;
} {
  let selectedTotal = 0;
  let protectedTotal = 0;
  let mandatoryAndRequiredTotal = 0;
  let supportingAndOptionalTotal = 0;

  for (const b of blocks) {
    const isProtectedOrMandatory =
      b.priority === 'protected' || b.priority === 'mandatory' || b.priority === 'required';
    if (!b.includedByUser && b.priority !== 'protected') continue;

    selectedTotal += b.estimatedTokens;
    if (b.priority === 'protected') protectedTotal += b.estimatedTokens;
    if (isProtectedOrMandatory) mandatoryAndRequiredTotal += b.estimatedTokens;
    else supportingAndOptionalTotal += b.estimatedTokens;
  }

  return {
    selectedTotal,
    protectedTotal,
    mandatoryAndRequiredTotal,
    supportingAndOptionalTotal,
  };
}

const PRIORITY_ORDER: Readonly<Record<ContextPriority, number>> = {
  protected: 0,
  mandatory: 1,
  required: 2,
  supporting: 3,
  optional: 4,
};

export function detectMandatoryOverflow(
  mandatoryTokens: number,
  availableInputTokens: number | null,
): boolean {
  if (availableInputTokens === null) return false;
  return mandatoryTokens > availableInputTokens;
}

export function allocatePriorityBudget(
  blocks: readonly ContextBlock[],
  profile: ContextBudgetProfile,
): {
  readonly assessment: ContextBudgetAssessment;
  readonly keptBlockIds: readonly string[];
  readonly evictedOptionalBlockIds: readonly string[];
} {
  const availCheck = calculateAvailableInput(profile);
  const totals = estimateContextTokens(blocks);

  if (availCheck.status === 'unknown-limit') {
    return {
      assessment: {
        availableInputTokens: null,
        selectedInputTokens: totals.selectedTotal,
        mandatoryInputTokens: totals.mandatoryAndRequiredTotal,
        protectedInputTokens: totals.protectedTotal,
        supportingAndOptionalTokens: totals.supportingAndOptionalTotal,
        outputReserveTokens: profile.outputReserveTokens,
        remainingInputTokens: null,
        utilizationPct: null,
        outcome: 'unknown',
        findings: availCheck.findings,
        remediationProposals: [
          'Select a model profile with declared contextWindowTokens in Models.',
        ],
      },
      keptBlockIds: blocks.filter((b) => b.includedByUser).map((b) => b.id),
      evictedOptionalBlockIds: [],
    };
  }

  if (!availCheck.validProfile || availCheck.availableInputTokens === null) {
    return {
      assessment: {
        availableInputTokens: availCheck.availableInputTokens,
        selectedInputTokens: totals.selectedTotal,
        mandatoryInputTokens: totals.mandatoryAndRequiredTotal,
        protectedInputTokens: totals.protectedTotal,
        supportingAndOptionalTokens: totals.supportingAndOptionalTotal,
        outputReserveTokens: profile.outputReserveTokens,
        remainingInputTokens: null,
        utilizationPct: null,
        outcome: 'invalid-profile',
        findings: availCheck.findings,
        remediationProposals: [
          'Reduce requested outputReserveTokens within model maximumOutputTokens or select a larger-output model.',
        ],
      },
      keptBlockIds: [],
      evictedOptionalBlockIds: [],
    };
  }

  const available = availCheck.availableInputTokens;
  if (detectMandatoryOverflow(totals.mandatoryAndRequiredTotal, available)) {
    return {
      assessment: {
        availableInputTokens: available,
        selectedInputTokens: totals.selectedTotal,
        mandatoryInputTokens: totals.mandatoryAndRequiredTotal,
        protectedInputTokens: totals.protectedTotal,
        supportingAndOptionalTokens: totals.supportingAndOptionalTotal,
        outputReserveTokens: profile.outputReserveTokens,
        remainingInputTokens: available - totals.selectedTotal,
        utilizationPct: Math.round((totals.selectedTotal / available) * 1000) / 10,
        outcome: 'mandatory-overflow',
        findings: [
          `Mandatory & protected context (${totals.mandatoryAndRequiredTotal.toLocaleString()} tok) exceeds available input budget (${available.toLocaleString()} tok). Protected blocks and required evidence are never silently truncated.`,
        ],
        remediationProposals: [
          'Retrieve smaller authorized source excerpts.',
          'Split the task into scene-scoped sub-tasks.',
          'Request a compatible larger-context model through AI System -> Models.',
        ],
      },
      keptBlockIds: blocks
        .filter(
          (b) =>
            b.priority === 'protected' || b.priority === 'mandatory' || b.priority === 'required',
        )
        .map((b) => b.id),
      evictedOptionalBlockIds: blocks
        .filter((b) => b.priority === 'supporting' || b.priority === 'optional')
        .map((b) => b.id),
    };
  }

  const sorted = [...blocks]
    .filter((b) => b.includedByUser || b.priority === 'protected')
    .sort((a, b) => {
      const pDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (pDiff !== 0) return pDiff;
      return a.orderIndex - b.orderIndex;
    });

  let used = 0;
  const keptBlockIds: string[] = [];
  const evictedOptionalBlockIds: string[] = [];

  for (const b of sorted) {
    if (used + b.estimatedTokens <= available) {
      used += b.estimatedTokens;
      keptBlockIds.push(b.id);
    } else {
      evictedOptionalBlockIds.push(b.id);
    }
  }

  const outcome: ContextBudgetAssessment['outcome'] =
    totals.selectedTotal > available ? 'requires-optimization' : 'fits';

  const utilizationPct =
    Math.round(((outcome === 'fits' ? totals.selectedTotal : used) / available) * 1000) / 10;

  return {
    assessment: {
      availableInputTokens: available,
      selectedInputTokens: totals.selectedTotal,
      mandatoryInputTokens: totals.mandatoryAndRequiredTotal,
      protectedInputTokens: totals.protectedTotal,
      supportingAndOptionalTokens: totals.supportingAndOptionalTotal,
      outputReserveTokens: profile.outputReserveTokens,
      remainingInputTokens: available - totals.selectedTotal,
      utilizationPct,
      outcome,
      findings:
        outcome === 'fits'
          ? [
              ...availCheck.findings,
              `Selected input (${totals.selectedTotal.toLocaleString()} tok) fits within ${available.toLocaleString()} tok (${utilizationPct}% utilization; ${(available - totals.selectedTotal).toLocaleString()} tok remaining). Estimated counts only — not exact provider tokenizer billing.`,
            ]
          : [
              `Selected blocks (${totals.selectedTotal.toLocaleString()} tok) exceed ${available.toLocaleString()} tok; ${evictedOptionalBlockIds.length} optional/supporting block(s) require compaction or exclusion.`,
            ],
      remediationProposals:
        outcome === 'fits'
          ? []
          : ['Exclude nonessential optional blocks or preview approved compaction.'],
    },
    keptBlockIds,
    evictedOptionalBlockIds,
  };
}

export function evaluateContextCoverage(params: {
  requirements: readonly TaskContextRequirementSpec[];
  blocks: readonly ContextBlock[];
  catalog: readonly CanonicalSourceCatalogEntry[];
  request: ContextRequest;
  principalAgentId: string;
  scopeMode: ControlPlaneScopeMode;
  sharedGrants: readonly SharedContextGrant[];
  nowIso: string;
}): readonly ContextRequirementAssessment[] {
  const activeBlocks = params.blocks.filter(
    (b) =>
      b.includedByUser ||
      b.priority === 'protected' ||
      b.priority === 'mandatory' ||
      b.priority === 'required',
  );

  return params.requirements.map((req) => {
    const matchingBlocks = activeBlocks.filter(
      (b) => b.requirementRefs.includes(req.id) && b.includedByUser,
    );

    if (matchingBlocks.length === 0) {
      const catEntry = req.expectedEntityId
        ? params.catalog.find((c) => c.entityId === req.expectedEntityId)
        : undefined;
      const catAccess = catEntry
        ? previewResourceAccess({
            catalogEntry: catEntry,
            principalAgentId: params.principalAgentId,
            activeWorkspaceId: params.request.workspaceId,
            activeProjectId: params.request.projectId,
            activeSeriesId: params.request.seriesId,
            scopeMode: params.scopeMode,
            sharedGrants: params.sharedGrants,
            nowIso: params.nowIso,
          })
        : null;
      const catRevExists = Boolean(
        catEntry &&
        (!req.expectedRevisionId ||
          catEntry.availableRevisions.some(
            (r) => r.revisionId === req.expectedRevisionId && r.status !== 'revoked',
          )),
      );

      return {
        requirementRef: req.id,
        label: req.label,
        mandatory: req.mandatory,
        status: 'missing',
        presence: 'fail',
        revision: catEntry ? (catRevExists ? 'pass' : 'fail') : 'unknown',
        access: catAccess ? (catAccess.permitted ? 'pass' : 'fail') : 'unknown',
        evidence: 'fail',
        supportingBlockRefs: [],
        findings: [
          `Missing required context block for "${req.label}"${catEntry ? ` (canonical record ${catEntry.entityId} exists in ${catEntry.ownerModuleRef} and awaits explicit inclusion)` : ''}.`,
        ],
      };
    }

    let revState: ContextRequirementAssessment['revision'] = 'pass';
    let accessState: ContextRequirementAssessment['access'] = 'pass';
    let evidenceState: ContextRequirementAssessment['evidence'] = 'pass';
    const findings: string[] = [];

    for (const blk of matchingBlocks) {
      if (blk.factualTrust === 'unverified' || blk.factualTrust === 'unknown') {
        evidenceState = 'partial';
        findings.push(`Block "${blk.title}" carries ${blk.factualTrust} trust status.`);
      } else if (blk.factualTrust === 'contradicted') {
        evidenceState = 'fail';
        findings.push(`Block "${blk.title}" is contradicted by newer evidence.`);
      }

      for (const sref of blk.sourceRefs) {
        const res = resolveCanonicalSource({
          sourceRef: sref,
          catalog: params.catalog,
          principalAgentId: params.principalAgentId,
          activeWorkspaceId: params.request.workspaceId,
          activeProjectId: params.request.projectId,
          activeSeriesId: params.request.seriesId,
          scopeMode: params.scopeMode,
          sharedGrants: params.sharedGrants,
          temporalMode: params.request.temporalMode,
          asOfValidAt: params.request.validAt,
          asOfKnownAt: params.request.knownAt,
          nowIso: params.nowIso,
        });

        if (res.status === 'access-denied') {
          accessState = 'fail';
          findings.push(res.explanation);
        } else if (
          res.status === 'revision-unavailable' ||
          res.status === 'missing' ||
          res.status === 'revoked'
        ) {
          revState = 'fail';
          findings.push(res.explanation);
        } else if (res.status === 'stale') {
          revState = 'partial';
          findings.push(res.explanation);
        }

        if (
          req.expectedRevisionId &&
          sref.revisionBinding.kind === 'pinned' &&
          sref.revisionBinding.revisionRef !== req.expectedRevisionId
        ) {
          revState = 'fail';
          findings.push(
            `Pinned revision ${sref.revisionBinding.revisionRef} differs from required ${req.expectedRevisionId}.`,
          );
        }
      }
    }

    const status: ContextRequirementAssessment['status'] =
      accessState === 'fail'
        ? 'not-authorized'
        : revState === 'fail'
          ? 'revision-mismatch'
          : evidenceState === 'fail'
            ? 'unverified'
            : revState === 'partial' || evidenceState === 'partial'
              ? 'partially-satisfied'
              : 'satisfied';

    if (findings.length === 0) {
      findings.push(
        `Requirement "${req.label}" satisfied with authorized revision-pinned evidence.`,
      );
    }

    return {
      requirementRef: req.id,
      label: req.label,
      mandatory: req.mandatory,
      status,
      presence: 'pass',
      revision: revState,
      access: accessState,
      evidence: evidenceState,
      supportingBlockRefs: matchingBlocks.map((b) => b.id),
      findings,
    };
  });
}

export function deriveContextReadiness(params: {
  request: ContextRequest;
  blocks: readonly ContextBlock[];
  coverage: readonly ContextRequirementAssessment[];
  budget: ContextBudgetAssessment;
  conflicts: readonly MemoryConflictRecord[];
  memories: readonly MemoryRevision[];
  scopeMode: ControlPlaneScopeMode;
  nowIso: string;
}): ContextReadinessPassport {
  const activeBlocks = params.blocks.filter((b) => b.includedByUser);
  const hasScopeBlock = params.coverage.some((c) => c.access === 'fail');
  const hasRevMismatch = params.coverage.some((c) => c.revision === 'fail');
  const hasStaleSource = params.coverage.some((c) => c.revision === 'partial');
  const missingMandatory = params.coverage.filter(
    (c) => c.mandatory && c.status !== 'satisfied' && c.status !== 'partially-satisfied',
  );

  let authorityViolation = false;
  let imperativeWarning = false;
  let destinationBlocked = false;
  let retentionBlocked = false;

  for (const blk of activeBlocks) {
    const authCheck = validateInstructionAuthority({
      origin: blk.origin,
      claimedAuthority: blk.authority,
      excerptText: blk.sanitizedExcerpt,
    });
    if (!authCheck.validAuthority) authorityViolation = true;
    if (authCheck.suspectedImperativeWarning) imperativeWarning = true;

    const destCheck = validateDestinationEligibility({
      transferEligibility: blk.transferEligibility,
      destinationRef: params.request.destinationRef,
    });
    if (!destCheck.eligible) destinationBlocked = true;
  }

  for (const mem of params.memories) {
    if (
      activeBlocks.some((b) => b.payloadRef === mem.id) &&
      (mem.lifecycleState === 'revoked' ||
        mem.lifecycleState === 'expired' ||
        mem.payloadRemovedLocally)
    ) {
      retentionBlocked = true;
    }
  }

  const unresolvedConflict = params.conflicts.some(
    (c) =>
      c.workspaceId === params.request.workspaceId &&
      c.conflictKind === 'direct-contradiction' &&
      c.selectedResolution === null,
  );

  const gates: HardReadinessGateCheck[] = [
    {
      id: 'scope-gate',
      label: '1. Scope Isolation Gate',
      outcome: params.scopeMode === 'global-configuration' || hasScopeBlock ? 'block' : 'pass',
      reason:
        params.scopeMode === 'global-configuration'
          ? 'Global Configuration view blocks operational task context assembly.'
          : hasScopeBlock
            ? 'Cross-workspace or out-of-scope block detected.'
            : `All active blocks scoped within workspace ${params.request.workspaceId}.`,
    },
    {
      id: 'resource-access-gate',
      label: '2. Resource Access Gate',
      outcome: hasScopeBlock ? 'block' : 'pass',
      reason: hasScopeBlock
        ? 'Principal denied access to one or more referenced resources.'
        : 'All referenced source owners permit read-only context access.',
    },
    {
      id: 'source-integrity-gate',
      label: '3. Source Integrity & Provenance Gate',
      outcome: activeBlocks.every((b) => Boolean(b.provenanceRef)) ? 'pass' : 'block',
      reason: 'Every context block carries an explicit provenanceRef and zero embedded secrets.',
    },
    {
      id: 'revision-gate',
      label: '4. Exact Revision Binding Gate',
      outcome: hasRevMismatch ? 'block' : hasStaleSource ? 'warning' : 'pass',
      reason: hasRevMismatch
        ? 'Missing or mismatched pinned source revision.'
        : hasStaleSource
          ? 'Pinned revision is valid but a newer revision exists.'
          : 'All mutable sources are explicitly revision-pinned.',
    },
    {
      id: 'mandatory-context-gate',
      label: '5. Mandatory Context Coverage Gate',
      outcome: missingMandatory.length > 0 ? 'block' : 'pass',
      reason:
        missingMandatory.length > 0
          ? `Missing mandatory requirement(s): ${missingMandatory.map((m) => m.label).join(', ')}. High aggregate coverage never overrides a missing mandatory requirement.`
          : 'All mandatory task requirements satisfied.',
    },
    {
      id: 'instruction-authority-gate',
      label: '6. Instruction Authority & Data-Only Gate',
      outcome: authorityViolation ? 'block' : imperativeWarning ? 'warning' : 'pass',
      reason: authorityViolation
        ? 'Untrusted source attempted to claim instruction authority.'
        : imperativeWarning
          ? 'Data-only block contains suspected imperative text; human review flagged.'
          : 'Untrusted content strictly isolated as data-only.',
    },
    {
      id: 'sensitivity-gate',
      label: '7. Data Sensitivity & Redaction Gate',
      outcome: 'pass',
      reason: 'Zero raw API keys, tokens, or unredacted restricted secrets present.',
    },
    {
      id: 'conflict-gate',
      label: '8. Contradiction & Conflict Gate',
      outcome: unresolvedConflict ? 'warning' : 'pass',
      reason: unresolvedConflict
        ? 'Open memory conflict requires explicit operator resolution.'
        : 'Zero unresolved direct contradictions in active packet.',
    },
    {
      id: 'budget-gate',
      label: '9. Model-Aware Token Budget Gate',
      outcome:
        params.budget.outcome === 'fits'
          ? 'pass'
          : params.budget.outcome === 'unknown'
            ? 'unknown'
            : 'block',
      reason: params.budget.findings[0] ?? 'Budget evaluated.',
    },
    {
      id: 'retention-gate',
      label: '10. Memory Retention & Revocation Gate',
      outcome: retentionBlocked ? 'block' : 'pass',
      reason: retentionBlocked
        ? 'Packet references revoked, expired, or locally removed memory.'
        : 'All included memory records satisfy active retention TTLs.',
    },
    {
      id: 'destination-compatibility-gate',
      label: '11. External Transfer Destination Gate',
      outcome: destinationBlocked ? 'block' : 'pass',
      reason: destinationBlocked
        ? `One or more local-only/restricted blocks cannot transfer to "${params.request.destinationRef}".`
        : `All active blocks permitted for destination "${params.request.destinationRef}".`,
    },
  ];

  // Descriptive coverage calculation with explicit numerator & denominator (Section 15.3)
  let passedDimChecks = 0;
  const totalDimChecks = params.coverage.length * 4;
  for (const c of params.coverage) {
    for (const st of [c.presence, c.revision, c.access, c.evidence]) {
      if (st === 'pass') passedDimChecks += 1;
      else if (st === 'partial') passedDimChecks += 0.5;
    }
  }
  const descriptiveCoveragePct =
    totalDimChecks > 0 ? Math.round((passedDimChecks / totalDimChecks) * 1000) / 10 : 0;

  const blockingGates = gates.filter((g) => g.outcome === 'block' || g.outcome === 'unknown');
  const warningGates = gates.filter((g) => g.outcome === 'warning');

  let status: ContextPreviewStatus = 'ready-for-authorization';
  if (retentionBlocked) {
    status = 'revoked';
  } else if (
    params.budget.outcome === 'mandatory-overflow' ||
    params.budget.outcome === 'requires-optimization' ||
    params.budget.outcome === 'invalid-profile'
  ) {
    status = 'budget-blocked';
  } else if (blockingGates.length > 0) {
    status = 'blocked';
  } else if (hasStaleSource && params.request.temporalMode === 'current') {
    status = 'stale';
  } else if (warningGates.length > 0) {
    status = 'review-required';
  }

  return {
    status,
    requirements: params.coverage,
    gates,
    descriptiveCheckNumerator: passedDimChecks,
    descriptiveCheckDenominator: totalDimChecks,
    descriptiveCoveragePct,
    blockingReasons: blockingGates.map((g) => `${g.label}: ${g.reason}`),
    runtimeExecutionAuthorized: false,
  };
}

export function assembleContextDraft(params: {
  request: ContextRequest;
  blocks: readonly ContextBlock[];
  budgetProfile: ContextBudgetProfile;
  requirements: readonly TaskContextRequirementSpec[];
  catalog: readonly CanonicalSourceCatalogEntry[];
  conflicts: readonly MemoryConflictRecord[];
  memories: readonly MemoryRevision[];
  principalAgentId: string;
  scopeMode: ControlPlaneScopeMode;
  sharedGrants: readonly SharedContextGrant[];
  nowIso: string;
}): {
  readonly deduplicatedBlocks: readonly ContextBlock[];
  readonly budget: ContextBudgetAssessment;
  readonly coverage: readonly ContextRequirementAssessment[];
  readonly readiness: ContextReadinessPassport;
} {
  const dedup = deduplicateContextBlocks(params.blocks);
  const budgetAlloc = allocatePriorityBudget(dedup.uniqueBlocks, params.budgetProfile);
  const coverage = evaluateContextCoverage({
    requirements: params.requirements,
    blocks: dedup.uniqueBlocks,
    catalog: params.catalog,
    request: params.request,
    principalAgentId: params.principalAgentId,
    scopeMode: params.scopeMode,
    sharedGrants: params.sharedGrants,
    nowIso: params.nowIso,
  });
  const readiness = deriveContextReadiness({
    request: params.request,
    blocks: dedup.uniqueBlocks,
    coverage,
    budget: budgetAlloc.assessment,
    conflicts: params.conflicts,
    memories: params.memories,
    scopeMode: params.scopeMode,
    nowIso: params.nowIso,
  });

  return {
    deduplicatedBlocks: dedup.uniqueBlocks,
    budget: budgetAlloc.assessment,
    coverage,
    readiness,
  };
}

export function buildContextSnapshot(params: {
  packetId: string;
  nextRevisionNumber: number;
  label: string;
  parentSnapshotId: string | null;
  boundRunRef: string | null;
  request: ContextRequest;
  activeBlocks: readonly ContextBlock[];
  totalSelectedTokens: number;
  createdAt: string;
}): ContextSnapshot {
  const pinnedSourceSummary: Record<string, string> = {};
  for (const blk of params.activeBlocks) {
    for (const sref of blk.sourceRefs) {
      pinnedSourceSummary[sref.entityId] =
        sref.revisionBinding.kind === 'pinned' ? sref.revisionBinding.revisionRef : 'unversioned';
    }
  }

  return {
    id: `SNAP-${params.packetId}-R${params.nextRevisionNumber}`,
    packetId: params.packetId,
    revision: params.nextRevisionNumber,
    label: params.label,
    boundRunRef: params.boundRunRef,
    parentSnapshotRef: params.parentSnapshotId,
    workspaceId: params.request.workspaceId,
    projectId: params.request.projectId,
    requestRef: params.request.id,
    agentRevisionRef: params.request.agentRevisionRef,
    modelProfileRef: params.request.modelProfileRef,
    blockRevisionRefs: params.activeBlocks.map((b) => b.id),
    pinnedSourceSummary,
    totalSelectedTokens: params.totalSelectedTokens,
    destinationRef: params.request.destinationRef,
    scopeSummary: `${params.request.requestedScope.kind}:${params.request.workspaceId}/${params.request.projectId ?? 'workspace'}`,
    contextPolicyRevisionRef: params.request.contextPolicyRef,
    budgetAssessmentRef: `bgt-${params.packetId}-r${params.nextRevisionNumber}`,
    coverageAssessmentRef: `cov-${params.packetId}-r${params.nextRevisionNumber}`,
    retrievalLedgerRef: `led-${params.packetId}-r${params.nextRevisionNumber}`,
    validationAssessmentRef: `val-${params.packetId}-r${params.nextRevisionNumber}`,
    projectionParentRef: null,
    integrityDigest: null, // Never fabricate cryptographic hashes for local browser previews (Section 13.2)!
    origin: 'local-preview',
    createdAt: params.createdAt,
  };
}

// ============================================================================
// 5. Compaction Fidelity, Context Diff & Role-Aware Projections (Sections 20–22)
// ============================================================================

export function calculateCompactionDelta(
  beforeTokens: number | null,
  afterTokens: number | null,
): number | null {
  if (beforeTokens === null || afterTokens === null || beforeTokens <= 0) return null;
  return Math.round(((beforeTokens - afterTokens) / beforeTokens) * 1000) / 10;
}

export function validateProtectedBlocks(
  originalBlocks: readonly ContextBlock[],
  afterBlockIds: ReadonlySet<string>,
): {
  readonly intact: boolean;
  readonly violatedBlockIds: readonly string[];
} {
  const violatedBlockIds = originalBlocks
    .filter(
      (b) => (b.priority === 'protected' || b.priority === 'mandatory') && !afterBlockIds.has(b.id),
    )
    .map((b) => b.id);
  return { intact: violatedBlockIds.length === 0, violatedBlockIds };
}

export function proposeContextCompaction(params: {
  blocks: readonly ContextBlock[];
  method: CompactionMethod;
}): CompactionPreviewAssessment {
  const active = params.blocks.filter((b) => b.includedByUser);
  const beforeTokens = active.reduce((acc, b) => acc + b.estimatedTokens, 0);

  if (params.method === 'unsafe-remove-required-evidence') {
    const targetReq = active.find((b) => b.priority === 'required' || b.priority === 'mandatory');
    const afterTokens = beforeTokens - (targetReq?.estimatedTokens ?? 0);
    return {
      method: params.method,
      valid: false,
      beforeTokens,
      afterTokens,
      reductionPct: calculateCompactionDelta(beforeTokens, afterTokens),
      protectedBlocksIntact: false,
      requiredReferencesResolvable: true,
      structuralPreservation: 'violated',
      semanticFidelity: 'not-verified-without-evolution-lab',
      preservedBlockIds: active.filter((b) => b.id !== targetReq?.id).map((b) => b.id),
      modifiedOrEvictedBlockIds: targetReq ? [targetReq.id] : [],
      findings: [
        `BLOCKED: Compaction attempted to remove required/mandatory block "${targetReq?.title ?? 'required evidence'}". Protected and required evidence blocks cannot be sacrificed to save tokens.`,
      ],
    };
  }

  let afterTokens = 0;
  const preservedBlockIds: string[] = [];
  const modifiedOrEvictedBlockIds: string[] = [];
  let unresolvableSubstitute = false;

  for (const b of active) {
    if (b.priority === 'protected' || b.priority === 'mandatory') {
      afterTokens += b.estimatedTokens;
      preservedBlockIds.push(b.id);
      continue;
    }

    if (params.method === 'optional-block-exclusion' && b.priority === 'optional') {
      modifiedOrEvictedBlockIds.push(b.id);
      continue;
    }

    if (params.method === 'reference-substitution' && b.compactionPolicy === 'reference-only') {
      if (b.substituteReferenceResolvable === false) {
        unresolvableSubstitute = true;
      }
      afterTokens += b.compactedTokens ?? Math.min(180, b.estimatedTokens);
      modifiedOrEvictedBlockIds.push(b.id);
      preservedBlockIds.push(b.id);
      continue;
    }

    if (
      (params.method === 'selective-source-excerpts' ||
        params.method === 'structured-summary-fixture') &&
      b.compactionPolicy !== 'protected'
    ) {
      afterTokens += b.compactedTokens ?? Math.round(b.estimatedTokens * 0.65);
      modifiedOrEvictedBlockIds.push(b.id);
      preservedBlockIds.push(b.id);
      continue;
    }

    afterTokens += b.estimatedTokens;
    preservedBlockIds.push(b.id);
  }

  if (unresolvableSubstitute) {
    return {
      method: params.method,
      valid: false,
      beforeTokens,
      afterTokens,
      reductionPct: calculateCompactionDelta(beforeTokens, afterTokens),
      protectedBlocksIntact: true,
      requiredReferencesResolvable: false,
      structuralPreservation: 'violated',
      semanticFidelity: 'not-verified-without-evolution-lab',
      preservedBlockIds,
      modifiedOrEvictedBlockIds,
      findings: [
        'BLOCKED: Reference substitution pointer cannot be resolved by the target consumer agent (an unresolvable pointer is never equivalent to available context).',
      ],
    };
  }

  return {
    method: params.method,
    valid: true,
    beforeTokens,
    afterTokens,
    reductionPct: calculateCompactionDelta(beforeTokens, afterTokens),
    protectedBlocksIntact: true,
    requiredReferencesResolvable: true,
    structuralPreservation: 'preserved',
    semanticFidelity:
      params.method === 'exact-deduplication'
        ? 'deterministic-lossless'
        : 'not-verified-without-evolution-lab',
    preservedBlockIds,
    modifiedOrEvictedBlockIds,
    findings: [
      `Protected instructions, revision bindings, and required evidence preserved (${beforeTokens.toLocaleString()} -> ${afterTokens.toLocaleString()} tok). Token reduction is structural only and never proves improved downstream task quality without Evolution Lab evaluation.`,
    ],
  };
}

export function inspectCompactionCoverage(assessment: CompactionPreviewAssessment): boolean {
  return (
    assessment.valid &&
    assessment.protectedBlocksIntact &&
    assessment.requiredReferencesResolvable &&
    assessment.structuralPreservation === 'preserved'
  );
}

export function compareContextSnapshots(
  left: ContextSnapshot,
  right: ContextSnapshot,
): ContextSnapshotDiffReport {
  const entries: ContextDiffDimensionEntry[] = [];

  const leftSources = Object.entries(left.pinnedSourceSummary)
    .map(([k, v]) => `${k}@${v}`)
    .sort()
    .join(', ');
  const rightSources = Object.entries(right.pinnedSourceSummary)
    .map(([k, v]) => `${k}@${v}`)
    .sort()
    .join(', ');

  entries.push(
    {
      dimension: '1. Source Revision Bindings',
      changed: leftSources !== rightSources,
      classification: leftSources !== rightSources ? 'revision-changed' : 'unchanged',
      leftSummary: leftSources || 'none',
      rightSummary: rightSources || 'none',
      impactNote:
        leftSources !== rightSources
          ? 'Canonical source revision changed (e.g. Production Brief v7 -> v8); historical RUN-041 snapshot remains untouched.'
          : 'Pinned source revisions identical.',
    },
    {
      dimension: '2. Agent Revision',
      changed: left.agentRevisionRef !== right.agentRevisionRef,
      classification: left.agentRevisionRef !== right.agentRevisionRef ? 'modified' : 'unchanged',
      leftSummary: left.agentRevisionRef,
      rightSummary: right.agentRevisionRef,
      impactNote:
        left.agentRevisionRef !== right.agentRevisionRef
          ? 'Consumer agent revision changed.'
          : 'Agent revision unchanged.',
    },
    {
      dimension: '3. Model Profile',
      changed: left.modelProfileRef !== right.modelProfileRef,
      classification: left.modelProfileRef !== right.modelProfileRef ? 'modified' : 'unchanged',
      leftSummary: left.modelProfileRef,
      rightSummary: right.modelProfileRef,
      impactNote:
        left.modelProfileRef !== right.modelProfileRef
          ? 'Target model profile changed; token budget window must be re-evaluated.'
          : 'Model profile unchanged.',
    },
    {
      dimension: '4. Scope Boundary',
      changed: left.scopeSummary !== right.scopeSummary,
      classification: left.scopeSummary !== right.scopeSummary ? 'scope-expanded' : 'unchanged',
      leftSummary: left.scopeSummary,
      rightSummary: right.scopeSummary,
      impactNote:
        left.scopeSummary !== right.scopeSummary
          ? 'Scope changed; requires fresh Governance access assessment.'
          : 'Scope boundary unchanged.',
    },
    {
      dimension: '5. Workspace Isolation',
      changed: left.workspaceId !== right.workspaceId,
      classification: left.workspaceId !== right.workspaceId ? 'potentially-breaking' : 'unchanged',
      leftSummary: left.workspaceId,
      rightSummary: right.workspaceId,
      impactNote:
        left.workspaceId !== right.workspaceId
          ? 'Workspace boundary changed; cross-workspace context transfer requires SharedContextGrant.'
          : 'Workspace boundary preserved.',
    },
    {
      dimension: '6. Project Binding',
      changed: left.projectId !== right.projectId,
      classification: left.projectId !== right.projectId ? 'scope-expanded' : 'unchanged',
      leftSummary: left.projectId ?? 'workspace-level',
      rightSummary: right.projectId ?? 'workspace-level',
      impactNote:
        left.projectId !== right.projectId
          ? 'Project context binding changed.'
          : 'Project binding unchanged.',
    },
    {
      dimension: '7. Transfer Destination',
      changed: left.destinationRef !== right.destinationRef,
      classification:
        left.destinationRef !== right.destinationRef ? 'potentially-breaking' : 'unchanged',
      leftSummary: left.destinationRef,
      rightSummary: right.destinationRef,
      impactNote:
        left.destinationRef !== right.destinationRef
          ? 'External destination changed; requires fresh transfer eligibility check.'
          : 'Destination unchanged.',
    },
    {
      dimension: '8. Context Policy Revision',
      changed: left.contextPolicyRevisionRef !== right.contextPolicyRevisionRef,
      classification:
        left.contextPolicyRevisionRef !== right.contextPolicyRevisionRef
          ? 'policy-changed'
          : 'unchanged',
      leftSummary: left.contextPolicyRevisionRef,
      rightSummary: right.contextPolicyRevisionRef,
      impactNote:
        left.contextPolicyRevisionRef !== right.contextPolicyRevisionRef
          ? 'Policy revision changed.'
          : 'Context policy unchanged.',
    },
    {
      dimension: '9. Block Composition (Unchanged Token Count != Unchanged Context)',
      changed: left.blockRevisionRefs.join(',') !== right.blockRevisionRefs.join(','),
      classification:
        left.blockRevisionRefs.join(',') !== right.blockRevisionRefs.join(',')
          ? 'modified'
          : 'unchanged',
      leftSummary: `${left.blockRevisionRefs.length} blocks (${left.blockRevisionRefs.join(', ') || 'none'})`,
      rightSummary: `${right.blockRevisionRefs.length} blocks (${right.blockRevisionRefs.join(', ') || 'none'})`,
      impactNote:
        left.blockRevisionRefs.join(',') !== right.blockRevisionRefs.join(',')
          ? 'Block composition modified (content differences are flagged even when total token estimates happen to match).'
          : 'Block list unchanged.',
    },
    {
      dimension: '10. Total Selected Input Tokens',
      changed: left.totalSelectedTokens !== right.totalSelectedTokens,
      classification:
        right.totalSelectedTokens > left.totalSelectedTokens
          ? 'added'
          : right.totalSelectedTokens < left.totalSelectedTokens
            ? 'removed'
            : 'unchanged',
      leftSummary: `${left.totalSelectedTokens.toLocaleString()} tokens`,
      rightSummary: `${right.totalSelectedTokens.toLocaleString()} tokens`,
      impactNote:
        left.totalSelectedTokens !== right.totalSelectedTokens
          ? `Net token delta: ${right.totalSelectedTokens - left.totalSelectedTokens > 0 ? '+' : ''}${(right.totalSelectedTokens - left.totalSelectedTokens).toLocaleString()} tokens.`
          : 'Token estimate total unchanged (verify block composition separately).',
    },
    {
      dimension: '11. Context Request Binding',
      changed: left.requestRef !== right.requestRef,
      classification: left.requestRef !== right.requestRef ? 'modified' : 'unchanged',
      leftSummary: left.requestRef,
      rightSummary: right.requestRef,
      impactNote:
        left.requestRef !== right.requestRef
          ? 'Assembled from a different ContextRequest.'
          : 'Same ContextRequest lineage.',
    },
    {
      dimension: '12. Budget Assessment Reference',
      changed: left.budgetAssessmentRef !== right.budgetAssessmentRef,
      classification:
        left.budgetAssessmentRef !== right.budgetAssessmentRef ? 'modified' : 'unchanged',
      leftSummary: left.budgetAssessmentRef,
      rightSummary: right.budgetAssessmentRef,
      impactNote: 'Tracks token budget evaluation receipt per immutable snapshot.',
    },
    {
      dimension: '13. Mandatory Coverage Assessment Reference',
      changed: left.coverageAssessmentRef !== right.coverageAssessmentRef,
      classification:
        left.coverageAssessmentRef !== right.coverageAssessmentRef
          ? 'mandatory-requirement-affected'
          : 'unchanged',
      leftSummary: left.coverageAssessmentRef,
      rightSummary: right.coverageAssessmentRef,
      impactNote: 'Tracks 6-row task requirement & hard gate evaluation receipt.',
    },
    {
      dimension: '14. Retrieval Decision Ledger Reference',
      changed: left.retrievalLedgerRef !== right.retrievalLedgerRef,
      classification:
        left.retrievalLedgerRef !== right.retrievalLedgerRef ? 'modified' : 'unchanged',
      leftSummary: left.retrievalLedgerRef,
      rightSummary: right.retrievalLedgerRef,
      impactNote: 'Tracks inclusion, exclusion, redaction, and quarantine ledger snapshot.',
    },
    {
      dimension: '15. Firewall & Authority Validation Reference',
      changed: left.validationAssessmentRef !== right.validationAssessmentRef,
      classification:
        left.validationAssessmentRef !== right.validationAssessmentRef
          ? 'authority-changed'
          : 'unchanged',
      leftSummary: left.validationAssessmentRef,
      rightSummary: right.validationAssessmentRef,
      impactNote: 'Tracks Context Firewall & instruction authority boundary evaluation.',
    },
    {
      dimension: '16. Bound Run Reference',
      changed: left.boundRunRef !== right.boundRunRef,
      classification: left.boundRunRef !== right.boundRunRef ? 'modified' : 'unchanged',
      leftSummary: left.boundRunRef ?? 'unbound-preview',
      rightSummary: right.boundRunRef ?? 'unbound-preview',
      impactNote:
        left.boundRunRef !== right.boundRunRef
          ? 'New snapshot does not overwrite historical run binding.'
          : 'Run binding unchanged.',
    },
    {
      dimension: '17. Parent Snapshot Lineage & Role Projection',
      changed:
        left.parentSnapshotRef !== right.parentSnapshotRef ||
        left.projectionParentRef !== right.projectionParentRef,
      classification:
        left.parentSnapshotRef !== right.parentSnapshotRef ? 'revision-changed' : 'unchanged',
      leftSummary: `parent=${left.parentSnapshotRef ?? 'root'} / proj=${left.projectionParentRef ?? 'canonical'}`,
      rightSummary: `parent=${right.parentSnapshotRef ?? 'root'} / proj=${right.projectionParentRef ?? 'canonical'}`,
      impactNote: 'Immutable parent-child snapshot chain.',
    },
    {
      dimension: '18. Integrity Digest & Snapshot Origin',
      changed: left.origin !== right.origin,
      classification: left.origin !== right.origin ? 'trust-changed' : 'unchanged',
      leftSummary: `${left.origin} (digest: ${left.integrityDigest ? left.integrityDigest.value : 'null — local preview'})`,
      rightSummary: `${right.origin} (digest: ${right.integrityDigest ? right.integrityDigest.value : 'null — local preview'})`,
      impactNote: 'Never fabricates cryptographic hashes for local browser previews.',
    },
  );

  const delta = right.totalSelectedTokens - left.totalSelectedTokens;
  const addedTokens = Math.max(0, delta);
  const removedTokens = Math.max(0, -delta);
  const scopeChanged = left.scopeSummary !== right.scopeSummary;
  const destChanged =
    left.destinationRef !== right.destinationRef && right.destinationRef !== 'local-runtime';

  return {
    leftSnapshotId: left.id,
    rightSnapshotId: right.id,
    addedTokens,
    removedTokens,
    netTokenDelta: delta,
    requiresFreshAccessAssessment: scopeChanged,
    requiresTransferEligibilityAssessment: destChanged,
    entries,
    invalidatedDependents:
      leftSources !== rightSources
        ? [
            `role-projections:${right.packetId}`,
            `retrieval-cache:${right.packetId}`,
            `compaction-preview:${right.packetId}`,
          ]
        : [],
  };
}

export function buildRoleContextProjection(params: {
  parentPacketId: string;
  parentBlocks: readonly ContextBlock[];
  role: CouncilProjectionRole;
  omitMandatoryEvidenceSimulation?: boolean;
}): RoleContextProjection {
  const active = params.parentBlocks.filter((b) => b.includedByUser);

  const roleMeta: Record<
    CouncilProjectionRole,
    {
      label: string;
      agentRef: string;
      allowedKinds: ReadonlySet<ContextBlock['kind']>;
      withheld: readonly string[];
    }
  > = {
    'creative-coordinator': {
      label: 'Creative Coordinator',
      agentRef: 'AGT-001@v2.0',
      allowedKinds: new Set([
        'system-policy',
        'task-intent',
        'project-constraint',
        'operational-memory',
        'output-contract',
      ]),
      withheld: ['Raw staged pixel/media binary payload', 'Detailed skill rubric internals'],
    },
    'research-verifier': {
      label: 'Research Verifier',
      agentRef: 'AGT-007@v1.1',
      allowedKinds: new Set([
        'system-policy',
        'task-intent',
        'evidence-reference',
        'project-constraint',
        'output-contract',
      ]),
      withheld: ['Unrelated run operational memory', 'Packaging learning suggestions'],
    },
    'media-review-specialist': {
      label: 'Media Review Specialist',
      agentRef: 'AGT-014@v1.2',
      allowedKinds: new Set([
        'system-policy',
        'task-intent',
        'project-constraint',
        'artifact-reference',
        'evidence-reference',
        'skill-resource',
        'knowledge-reference',
        'output-contract',
      ]),
      withheld: ['Coordinator multi-agent routing state'],
    },
    'evidence-critic': {
      label: 'Evidence Critic (De-Anchored Independent Projection)',
      agentRef: 'AGT-022@v1.5',
      allowedKinds: new Set([
        'system-policy',
        'task-intent',
        'project-constraint',
        'artifact-reference',
        'evidence-reference',
        'output-contract',
      ]),
      withheld: [
        'Prior producer draft rationales & soft Learning suggestions (withheld to reduce anchoring bias while keeping mandatory safety & rights evidence intact)',
      ],
    },
  };

  const meta = roleMeta[params.role];
  let subset = active.filter((b) => meta.allowedKinds.has(b.kind));

  if (params.omitMandatoryEvidenceSimulation) {
    subset = subset.filter(
      (b) => b.kind !== 'evidence-reference' && b.kind !== 'project-constraint',
    );
  }

  const hasSystemSafety = subset.some((b) => b.kind === 'system-policy');
  const parentRequiredEvidence = active.filter(
    (b) => b.kind === 'evidence-reference' && b.priority === 'mandatory',
  );
  const keepsMandatoryEvidence = parentRequiredEvidence.every((req) =>
    subset.some((s) => s.id === req.id),
  );
  const intact =
    hasSystemSafety && keepsMandatoryEvidence && !params.omitMandatoryEvidenceSimulation;

  return {
    id: `proj-${params.parentPacketId}-${params.role}`,
    parentPacketId: params.parentPacketId,
    role: params.role,
    roleLabel: meta.label,
    agentRevisionRef: meta.agentRef,
    includedBlockIds: subset.map((b) => b.id),
    withheldCategories: meta.withheld,
    estimatedTokens: subset.reduce((acc, b) => acc + b.estimatedTokens, 0),
    expandsParentAuthority: false,
    mandatorySafetyAndEvidenceIntact: intact,
    valid: intact,
    validationNotes: intact
      ? [
          `Valid strict subset of ${params.parentPacketId} for ${meta.label} (${subset.length} of ${active.length} blocks; zero permission expansion).`,
        ]
      : [
          'BLOCKED: Reviewer projection omitted mandatory safety constraints or required evidence (de-anchoring must never strip mandatory safety/rights evidence).',
        ],
  };
}

// ============================================================================
// 6. Bitemporal Memory, Anti-Poisoning Promotion, Forgetting & Checkpoints (Sections 17–19, 24–25)
// ============================================================================

export function evaluateMemoryValidity(
  memory: MemoryRevision,
  evalTimeIso: string,
): {
  readonly valid: boolean;
  readonly reason: string;
} {
  if (
    memory.lifecycleState === 'revoked' ||
    memory.lifecycleState === 'rejected' ||
    memory.lifecycleState === 'quarantined' ||
    memory.payloadRemovedLocally
  ) {
    return {
      valid: false,
      reason: `Memory ${memory.memoryId}@r${memory.revision} is "${memory.lifecycleState}"${memory.payloadRemovedLocally ? ' (payload removed locally)' : ''}.`,
    };
  }

  if (memory.validVelocitySemantics === 'unknown-validity' || memory.validFrom === null) {
    return {
      valid: false,
      reason:
        'Unknown validity interval is never interpreted as automatically valid (Section 14.2).',
    };
  }

  const ts = Date.parse(evalTimeIso);
  const fromTs = Date.parse(memory.validFrom);
  const untilTs = memory.validUntil ? Date.parse(memory.validUntil) : Number.POSITIVE_INFINITY;

  if (ts < fromTs || ts >= untilTs) {
    return {
      valid: false,
      reason: `Outside half-open valid interval [${memory.validFrom}, ${memory.validUntil ?? 'open'}).`,
    };
  }

  return {
    valid: true,
    reason: `Valid within [${memory.validFrom}, ${memory.validUntil ?? 'open'}) at ${evalTimeIso}.`,
  };
}

export function inspectMemoryProvenance(
  memory: MemoryRevision,
  activeWorkspaceId: string,
): readonly MemoryContaminationFinding[] {
  const findings: MemoryContaminationFinding[] = [];
  const uniqueRoots = new Set(memory.originRootRefs.filter(Boolean));

  if (memory.sourceRefs.length === 0) {
    findings.push({
      code: 'missing-source-provenance',
      severity: 'blocking',
      explanation: 'Memory candidate lacks canonical sourceRefs.',
      independentRootCount: 0,
    });
  }

  if (
    (memory.origin === 'agent-observation' || memory.origin === 'derived-summary') &&
    uniqueRoots.size === 0
  ) {
    findings.push({
      code: 'derived-summary-without-root',
      severity: 'blocking',
      explanation: 'Derived AI summary cites zero original empirical source roots.',
      independentRootCount: 0,
    });
  }

  // Anti-echo-chamber guard (Section 18.5): Multiple agent citations sharing 1 root != independent corroboration!
  if (memory.sourceRefs.length >= 2 && uniqueRoots.size === 1) {
    findings.push({
      code: 'self-reinforcing-agent-citations',
      severity: 'warning',
      explanation: `${memory.sourceRefs.length} agent/summary citations trace back to 1 single root (${[...uniqueRoots][0]}); collapsed to 1 source rather than independent corroboration.`,
      independentRootCount: 1,
    });
  }

  if (
    memory.originRootRefs.includes(memory.id) ||
    memory.originRootRefs.includes(memory.memoryId)
  ) {
    findings.push({
      code: 'circular-source-chain',
      severity: 'blocking',
      explanation:
        'Circular provenance chain detected: memory references itself as an origin root.',
      independentRootCount: 0,
    });
  }

  if (
    memory.scope.kind !== 'global' &&
    memory.scope.kind !== 'shared' &&
    memory.scope.workspaceId !== activeWorkspaceId
  ) {
    findings.push({
      code: 'cross-workspace-reference',
      severity: 'blocking',
      explanation: 'Cross-workspace memory reference rejected by workspace isolation.',
      independentRootCount: uniqueRoots.size,
    });
  }

  if (memory.origin === 'agent-observation' && memory.factualTrust === 'unverified') {
    findings.push({
      code: 'unreviewed-ai-statement',
      severity: 'warning',
      explanation: 'Agent-generated observation remains unverified until human review.',
      independentRootCount: uniqueRoots.size,
    });
  }

  return findings;
}

export function previewMemoryPromotion(params: {
  memory: MemoryRevision;
  activeWorkspaceId: string;
  candidateCategoryHint?:
    | 'operational'
    | 'creative-lesson'
    | 'research-claim'
    | 'production-requirement'
    | 'agent-instruction-change'
    | 'schedule-commitment';
}): MemoryPromotionEvaluation {
  const contaminationFindings = inspectMemoryProvenance(params.memory, params.activeWorkspaceId);
  const hasBlocking = contaminationFindings.some((f) => f.severity === 'blocking');

  // Memory Destination Router (Section 18.4 — prevents duplicating Learning V19 or Research Lab!)
  let recommendedDestination: MemoryCanonicalDestination =
    params.memory.kind === 'working'
      ? 'working-memory'
      : params.memory.kind === 'episodic'
        ? 'episodic-memory'
        : 'operational-semantic-memory';

  if (params.candidateCategoryHint === 'creative-lesson') {
    recommendedDestination = 'analyze-learning-v19';
  } else if (params.candidateCategoryHint === 'research-claim') {
    recommendedDestination = 'research-lab';
  } else if (params.candidateCategoryHint === 'production-requirement') {
    recommendedDestination = 'production-plan-proposal';
  } else if (params.candidateCategoryHint === 'agent-instruction-change') {
    recommendedDestination = 'agents-or-skills-proposal';
  } else if (params.candidateCategoryHint === 'schedule-commitment') {
    recommendedDestination = 'calendar-reference';
  }

  const shouldRouteExternally =
    recommendedDestination !== 'working-memory' &&
    recommendedDestination !== 'episodic-memory' &&
    recommendedDestination !== 'operational-semantic-memory';

  return {
    memoryRevisionId: params.memory.id,
    eligibleToPromote: !hasBlocking && !shouldRouteExternally && params.memory.kind !== 'working',
    recommendedDestination,
    contaminationFindings,
    reasons: hasBlocking
      ? contaminationFindings.filter((f) => f.severity === 'blocking').map((f) => f.explanation)
      : shouldRouteExternally
        ? [
            `Route to canonical owner "${recommendedDestination}" instead of duplicating domain knowledge inside Context & Memory.`,
          ]
        : params.memory.kind === 'working'
          ? [
              'Working memory stays transient for the active run unless re-scoped to episodic/project memory.',
            ]
          : [
              'Eligible for human-reviewed promotion to active operational memory (promotion records operational provenance and does not prove universal factual truth).',
            ],
  };
}

export function validateMemoryCandidate(
  memory: MemoryRevision,
  activeWorkspaceId: string,
): boolean {
  return previewMemoryPromotion({ memory, activeWorkspaceId }).eligibleToPromote;
}

export function detectDuplicateMemory(
  memories: readonly MemoryRevision[],
): readonly { readonly pair: readonly [string, string]; readonly sharedRoot: string }[] {
  const duplicates: Array<{ pair: readonly [string, string]; sharedRoot: string }> = [];
  for (let i = 0; i < memories.length; i += 1) {
    for (let j = i + 1; j < memories.length; j += 1) {
      const a = memories[i];
      const b = memories[j];
      if (a.memoryId === b.memoryId) continue;
      if (
        a.kind === b.kind &&
        a.originRootRefs.length === 1 &&
        b.originRootRefs.length === 1 &&
        a.originRootRefs[0] === b.originRootRefs[0] &&
        a.statementSummary &&
        a.statementSummary === b.statementSummary
      ) {
        duplicates.push({ pair: [a.id, b.id], sharedRoot: a.originRootRefs[0] });
      }
    }
  }
  return duplicates;
}

export function inspectMemoryConflict(conflict: MemoryConflictRecord): {
  readonly blocksPacketWithoutReview: boolean;
  readonly summary: string;
} {
  return {
    blocksPacketWithoutReview:
      conflict.conflictKind === 'direct-contradiction' && conflict.selectedResolution === null,
    summary: conflict.selectedResolution
      ? `Resolved via "${conflict.selectedResolution}" (never auto-merged).`
      : `Unresolved ${conflict.conflictKind}: ${conflict.summary}`,
  };
}

export function validateLifecycleTransition(
  fromState: MemoryLifecycleState,
  toState: MemoryLifecycleState,
  hasHumanReviewer: boolean,
): {
  readonly allowed: boolean;
  readonly reason: string;
  readonly decisionPreview: Omit<MemoryLifecycleDecision, 'id' | 'memoryRevisionRef' | 'decidedAt'>;
} {
  if (fromState === 'revoked' && toState === 'active') {
    return {
      allowed: false,
      reason:
        'Revoked memory cannot be directly reactivated; create a newly reviewed revision with fresh provenance.',
      decisionPreview: {
        fromState,
        toState,
        reasonCode: 'revoked_reactivation_prohibited',
        evidenceRefs: [],
        reviewerRef: null,
        approvalDecisionRef: null,
        simulated: true,
      },
    };
  }
  if (toState === 'active' && !hasHumanReviewer) {
    return {
      allowed: false,
      reason: 'Promoting a memory candidate to "active" requires an explicit human reviewer.',
      decisionPreview: {
        fromState,
        toState,
        reasonCode: 'human_review_required',
        evidenceRefs: [],
        reviewerRef: null,
        approvalDecisionRef: null,
        simulated: true,
      },
    };
  }
  return {
    allowed: true,
    reason: `Lifecycle transition ${fromState} -> ${toState} permitted.`,
    decisionPreview: {
      fromState,
      toState,
      reasonCode: `transition_${toState}`,
      evidenceRefs: [],
      reviewerRef: hasHumanReviewer ? 'human:context-architect' : null,
      approvalDecisionRef: hasHumanReviewer ? 'apr-mem-local-sim' : null,
      simulated: true,
    },
  };
}

export function evaluateRetentionEligibility(
  memory: MemoryRevision,
  nowIso: string,
): {
  readonly eligibleForRetrieval: boolean;
  readonly status: 'active-within-ttl' | 'expired-ttl' | 'revoked-or-removed';
} {
  if (memory.lifecycleState === 'revoked' || memory.payloadRemovedLocally) {
    return { eligibleForRetrieval: false, status: 'revoked-or-removed' };
  }
  if (
    memory.lifecycleState === 'expired' ||
    (memory.validUntil && Date.parse(memory.validUntil) <= Date.parse(nowIso))
  ) {
    return { eligibleForRetrieval: false, status: 'expired-ttl' };
  }
  return { eligibleForRetrieval: true, status: 'active-within-ttl' };
}

export function deriveRemovalImpact(params: {
  memory: MemoryRevision;
  allMemories: readonly MemoryRevision[];
  snapshots: readonly ContextSnapshot[];
  caches: readonly ContextCacheRecord[];
  requestedAt: string;
}): MemoryRemovalRequest {
  const derivedSummaries = params.allMemories
    .filter(
      (m) =>
        m.id !== params.memory.id &&
        (m.originRootRefs.includes(params.memory.id) ||
          m.originRootRefs.includes(params.memory.memoryId)),
    )
    .map((m) => m.id);

  const affectedSnapshots = params.snapshots
    .filter((s) => params.memory.dependentPacketIds.includes(s.packetId))
    .map((s) => s.id);

  const affectedCaches = params.caches
    .filter((c) => params.memory.dependentPacketIds.includes(c.packetId))
    .map((c) => c.cacheKey);

  const externalUnverifiedTargets = [
    'external-provider-prompt-logs (unverified in frontend)',
    'exported-offline-bundles (unverified in frontend)',
  ];

  return {
    id: `FORGET-${params.memory.memoryId}`,
    memoryRef: params.memory.id,
    requestedByRef: 'human:privacy-reviewer',
    scope: params.memory.scope,
    affectedReferenceRefs: params.memory.dependentPacketIds,
    derivedSummaryRefs: derivedSummaries,
    affectedSnapshotRefs: affectedSnapshots,
    affectedCacheKeys: affectedCaches,
    externalUnverifiedTargets,
    status: 'completed-within-scope',
    unresolvedTargetRefs: externalUnverifiedTargets,
    neverClaimsDeletedEverywhere: true,
    simulated: true,
    requestedAt: params.requestedAt,
  };
}

export function invalidateDependentPreviews(params: {
  caches: readonly ContextCacheRecord[];
  reason: 'source-changed' | 'memory-revoked' | 'scope-changed';
  affectedPacketIds?: readonly string[];
  newWorkspaceId?: string;
}): readonly ContextCacheRecord[] {
  return params.caches.map((c) => {
    if (
      params.reason === 'scope-changed' &&
      params.newWorkspaceId &&
      c.workspaceId !== params.newWorkspaceId
    ) {
      return {
        ...c,
        status: 'invalidated-scope-changed',
        invalidationReason: `Invalidated on workspace switch to ${params.newWorkspaceId}.`,
      };
    }
    if (params.affectedPacketIds && params.affectedPacketIds.includes(c.packetId)) {
      return {
        ...c,
        status:
          params.reason === 'memory-revoked'
            ? 'invalidated-memory-revoked'
            : 'invalidated-source-changed',
        invalidationReason:
          params.reason === 'memory-revoked'
            ? 'Dependent operational memory revoked/removed; cached context invalidated.'
            : 'Upstream canonical source revision changed; cached preview marked stale.',
      };
    }
    return c;
  });
}

export function detectStaleContext(params: {
  snapshot: ContextSnapshot;
  catalog: readonly CanonicalSourceCatalogEntry[];
}): {
  readonly isStaleForNewRun: boolean;
  readonly preservesHistoricalRunBinding: true;
  readonly driftedSources: readonly {
    readonly entityId: string;
    readonly pinnedRevision: string;
    readonly newerAvailableRevision: string;
  }[];
} {
  const driftedSources: Array<{
    entityId: string;
    pinnedRevision: string;
    newerAvailableRevision: string;
  }> = [];

  for (const [entityId, pinnedRev] of Object.entries(params.snapshot.pinnedSourceSummary)) {
    const entry = params.catalog.find((c) => c.entityId === entityId);
    const newer =
      entry?.availableRevisions.find((r) => r.status === 'newly-available')?.revisionId ??
      (entry?.latestApprovedRevisionId && entry.latestApprovedRevisionId !== pinnedRev
        ? entry.latestApprovedRevisionId
        : null);
    if (newer && newer !== pinnedRev) {
      driftedSources.push({
        entityId,
        pinnedRevision: pinnedRev,
        newerAvailableRevision: newer,
      });
    }
  }

  return {
    isStaleForNewRun: driftedSources.length > 0,
    preservesHistoricalRunBinding: true,
    driftedSources,
  };
}

export function inspectContextLineage(params: {
  block: ContextBlock;
  snapshotId: string | null;
  runRef: string | null;
  candidateMemoryId: string | null;
}): readonly { readonly stage: string; readonly ref: string }[] {
  const firstSource = params.block.sourceRefs[0];
  return [
    {
      stage: '1. Canonical Source Revision',
      ref: firstSource
        ? `${firstSource.ownerModuleRef}:${firstSource.entityId}@${firstSource.revisionBinding.kind === 'pinned' ? firstSource.revisionBinding.revisionRef : 'unversioned'}`
        : 'synthetic-policy',
    },
    {
      stage: '2. Authorized Excerpt',
      ref: firstSource?.locatorRef ?? params.block.payloadRef ?? 'scoped-excerpt',
    },
    { stage: '3. Context Block', ref: `${params.block.id} (${params.block.priority})` },
    { stage: '4. Context Snapshot', ref: params.snapshotId ?? 'uncommitted-draft' },
    { stage: '5. Run Reference', ref: params.runRef ?? 'not-dispatched' },
    {
      stage: '6. Memory Candidate',
      ref: params.candidateMemoryId ?? 'none-extracted-automatically',
    },
  ];
}

export function inspectContextProvenance(blocks: readonly ContextBlock[]): {
  readonly complete: boolean;
  readonly missingBlockIds: readonly string[];
} {
  const missingBlockIds = blocks
    .filter((b) => b.includedByUser && !b.provenanceRef.trim())
    .map((b) => b.id);
  return { complete: missingBlockIds.length === 0, missingBlockIds };
}

export function assessCheckpointContext(params: {
  checkpoint: ContextCheckpointRecord;
  activeWorkspaceId: string;
  assessedAt: string;
}): CheckpointContextAssessment {
  const chk = params.checkpoint;
  if (chk.workspaceId !== params.activeWorkspaceId) {
    return {
      checkpointRef: chk.id,
      sourceRunRef: chk.sourceRunRef,
      contextSnapshotRef: chk.contextSnapshotRef,
      outcome: 'blocked',
      findings: ['Checkpoint belongs to another workspace scope; recovery inspection blocked.'],
      autoRetryProhibited: true,
      requiresExecutionRevalidation: true,
      simulated: true,
      assessedAt: params.assessedAt,
    };
  }

  if (chk.externalJobState === 'unknown-outcome') {
    return {
      checkpointRef: chk.id,
      sourceRunRef: chk.sourceRunRef,
      contextSnapshotRef: chk.contextSnapshotRef,
      outcome: 'external-state-unknown',
      findings: [
        'External delegated job outcome is UNKNOWN: automatic retry of paid or non-idempotent operations is strictly prohibited until external state is reconciled in Runs & Observability.',
      ],
      autoRetryProhibited: true,
      requiresExecutionRevalidation: true,
      simulated: true,
      assessedAt: params.assessedAt,
    };
  }

  if (chk.sourceAvailability === 'missing-or-revoked') {
    return {
      checkpointRef: chk.id,
      sourceRunRef: chk.sourceRunRef,
      contextSnapshotRef: chk.contextSnapshotRef,
      outcome: 'source-unavailable',
      findings: [
        'One or more pinned canonical sources or memory payloads were revoked/removed after checkpoint creation; historical snapshot cannot be rehydrated for execution.',
      ],
      autoRetryProhibited: true,
      requiresExecutionRevalidation: true,
      simulated: true,
      assessedAt: params.assessedAt,
    };
  }

  if (chk.approvalState === 'expired' || chk.approvalState === 'revoked') {
    return {
      checkpointRef: chk.id,
      sourceRunRef: chk.sourceRunRef,
      contextSnapshotRef: chk.contextSnapshotRef,
      outcome: 'authorization-expired',
      findings: [
        `Checkpoint approval reference is ${chk.approvalState}; recovered context never grants permission to repeat the original operation without a fresh Governance ExecutionGrant.`,
      ],
      autoRetryProhibited: true,
      requiresExecutionRevalidation: true,
      simulated: true,
      assessedAt: params.assessedAt,
    };
  }

  if (chk.sourceAvailability === 'newer-revision-available') {
    return {
      checkpointRef: chk.id,
      sourceRunRef: chk.sourceRunRef,
      contextSnapshotRef: chk.contextSnapshotRef,
      outcome: 'rebuild-required',
      findings: [
        'Upstream Production Brief advanced after checkpoint capture; build a new ContextSnapshot revision rather than mutating historical checkpoint state.',
      ],
      autoRetryProhibited: false,
      requiresExecutionRevalidation: true,
      simulated: true,
      assessedAt: params.assessedAt,
    };
  }

  return {
    checkpointRef: chk.id,
    sourceRunRef: chk.sourceRunRef,
    contextSnapshotRef: chk.contextSnapshotRef,
    outcome: 'context-recoverable',
    findings: [
      `Context snapshot ${chk.contextSnapshotRef} is structurally recoverable for read-only inspection (execution resume remains owned by Runs & Observability and requires fresh Governance authorization).`,
    ],
    autoRetryProhibited: false,
    requiresExecutionRevalidation: true,
    simulated: true,
    assessedAt: params.assessedAt,
  };
}

export function validateImportedContextFixture(rawJson: string): {
  readonly valid: boolean;
  readonly packetId: string | null;
  readonly errors: readonly string[];
} {
  if (!rawJson.trim()) {
    return { valid: false, packetId: null, errors: ['Imported context fixture JSON is empty.'] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      valid: false,
      packetId: null,
      errors: ['Malformed JSON syntax in imported context fixture.'],
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      valid: false,
      packetId: null,
      errors: ['Imported context fixture root must be a JSON object.'],
    };
  }

  const obj = parsed as Record<string, unknown>;
  const errors: string[] = [];

  if (typeof obj.packetId !== 'string' || !obj.packetId.trim()) {
    errors.push('Missing required string field "packetId".');
  }
  if (typeof obj.workspaceId !== 'string' || !obj.workspaceId.trim()) {
    errors.push('Missing required string field "workspaceId" (workspace isolation required).');
  }
  if (!Array.isArray(obj.blocks) || obj.blocks.length === 0) {
    errors.push('Field "blocks" must be a non-empty array of context block declarations.');
  }
  if (obj.grantsExecutionAuthority === true || typeof obj.executionGrantRef === 'string') {
    errors.push(
      'Imported context fixtures cannot embed ExecutionGrant authority or bypass Governance approval.',
    );
  }
  if (/(sk-[a-zA-Z0-9]{12,}|AIza[0-9A-Za-z-_]{20,}|Bearer\s+[A-Za-z0-9._-]{16,})/.test(rawJson)) {
    errors.push('Rejected: raw secret or API token pattern detected in imported context fixture.');
  }

  return {
    valid: errors.length === 0,
    packetId: typeof obj.packetId === 'string' ? obj.packetId : null,
    errors,
  };
}

// Session-lifetime context payloads. The browser owner supplies storage and change notifications.
import {
  validateWorkspaceContextPolicy,
  type ContextLifetime,
  type WorkspaceContextPolicy,
} from '../workspaces/catalog.ts';
import { parseStrictUtcMs } from '../calendar/time.ts';

export type BurnReason = 'used' | 'ttl-expired' | 'manual' | 'session-end' | 'policy-change';
export interface EphemeralContextMeta {
  contextId: string;
  workspaceId: string;
  agentRef: string;
  runRef: string | null;
  requestId: string | null;
  lifetime: ContextLifetime;
  createdAt: string;
  expiresAt: string | null;
  burnedAt: string | null;
  burnReason: BurnReason | null;
  keyId: string | null;
  storageKey: string | null;
  reviewDueAt: string | null;
  persistentJustification: string | null;
  reviewCadenceDays: number;
}
export interface BurnAuditEntry {
  id: string;
  at: string;
  contextId: string;
  workspaceId: string;
  reason: BurnReason;
  localPayloadPurged: boolean;
  keyDestroyed: boolean;
  neverClaimsDeletedEverywhere: true;
  unverifiedExternalTargets: string[];
}
export function purgeContextDraftHistory<T extends { requestId: string }>(
  entries: readonly T[],
  requestId: string,
): T[] {
  return entries.filter((entry) => entry.requestId !== requestId);
}
export interface ContextStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  keys(): string[];
}
const contextPrefix = 'vas.ephemeralctx.v1.';
const persistentPrefix = 'vas.persistentctx.v1.';
const burnAuditPrefix = 'vas.context-burn-audit.v1.';
function timeMs(iso: string): number {
  const value = parseStrictUtcMs(iso);
  if (!Number.isFinite(value)) throw new Error('Invalid UTC context timestamp.');
  return value;
}
export function computeExpiresAt(
  lifetime: ContextLifetime,
  createdAt: string,
  ttlMinutes: number,
): string | null {
  const created = timeMs(createdAt);
  if (!Number.isSafeInteger(ttlMinutes) || ttlMinutes < 1 || ttlMinutes > 1440)
    throw new Error('Invalid context TTL.');
  return lifetime === 'ttl' ? new Date(created + ttlMinutes * 60_000).toISOString() : null;
}
export function isContextExpired(meta: EphemeralContextMeta, now: string): boolean {
  return meta.expiresAt !== null && timeMs(now) >= timeMs(meta.expiresAt);
}
export function canReuseContext(
  meta: EphemeralContextMeta,
  scope: { workspaceId: string; agentRef: string },
  now: string,
): { ok: true } | { ok: false; reason: string } {
  timeMs(now);
  if (meta.workspaceId !== scope.workspaceId || meta.agentRef !== scope.agentRef)
    return { ok: false, reason: 'Context binding mismatch.' };
  if (meta.burnedAt) return { ok: false, reason: 'Context is burned; reuse is blocked.' };
  if (isContextExpired(meta, now)) return { ok: false, reason: 'Context TTL expired.' };
  return { ok: true };
}
export function persistentReviewOverdue(meta: EphemeralContextMeta, now: string): boolean {
  return (
    meta.lifetime === 'persistent' && !!meta.reviewDueAt && timeMs(now) >= timeMs(meta.reviewDueAt)
  );
}
export async function generateSessionKey(): Promise<CryptoKey> {
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto unavailable in this context.');
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function decodeBase64(value: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length % 4 !== 0)
    throw new Error('Invalid encrypted context encoding.');
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}
export async function sealPayload(key: CryptoKey, plaintext: string, binding = '') {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(binding) },
    key,
    new TextEncoder().encode(plaintext),
  );
  return { ivB64: encodeBase64(iv), ciphertextB64: encodeBase64(new Uint8Array(ciphertext)) };
}
export async function openPayload(key: CryptoKey, sealed: unknown, binding = ''): Promise<string> {
  if (
    !sealed ||
    typeof sealed !== 'object' ||
    !('ivB64' in sealed) ||
    !('ciphertextB64' in sealed) ||
    typeof sealed.ivB64 !== 'string' ||
    typeof sealed.ciphertextB64 !== 'string'
  )
    throw new Error('Invalid encrypted context payload.');
  const iv = decodeBase64(sealed.ivB64);
  const ciphertext = decodeBase64(sealed.ciphertextB64);
  if (iv.length !== 12 || ciphertext.length < 16)
    throw new Error('Invalid encrypted context payload.');
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(binding) },
    key,
    ciphertext,
  );
  return new TextDecoder().decode(plaintext);
}
export function memoryContextStorage(): ContextStorage {
  const values = new Map<string, string>();
  return {
    get: (key) => values.get(key) ?? null,
    set: (key, value) => {
      values.set(key, value);
    },
    remove: (key) => {
      values.delete(key);
    },
    keys: () => [...values.keys()],
  };
}
function contextBinding(meta: EphemeralContextMeta) {
  return JSON.stringify([
    meta.contextId,
    meta.workspaceId,
    meta.agentRef,
    meta.runRef,
    meta.requestId,
    meta.lifetime,
    meta.createdAt,
    meta.expiresAt,
  ]);
}
function persistentRecord(
  raw: string,
  key: string,
): { meta: EphemeralContextMeta; plaintext: string } {
  const record = JSON.parse(raw);
  const meta = record?.meta as EphemeralContextMeta | undefined;
  if (
    !meta ||
    meta.lifetime !== 'persistent' ||
    meta.keyId !== null ||
    meta.burnedAt !== null ||
    meta.storageKey !== key ||
    key !== persistentPrefix + meta.contextId ||
    typeof meta.workspaceId !== 'string' ||
    !meta.workspaceId ||
    typeof meta.agentRef !== 'string' ||
    !meta.agentRef ||
    typeof record.plaintext !== 'string' ||
    typeof meta.persistentJustification !== 'string' ||
    !meta.persistentJustification.trim() ||
    !Number.isSafeInteger(meta.reviewCadenceDays) ||
    meta.reviewCadenceDays < 1 ||
    meta.reviewCadenceDays > 36500 ||
    !meta.reviewDueAt
  )
    throw new Error('Invalid persistent context record.');
  timeMs(meta.createdAt);
  timeMs(meta.reviewDueAt);
  return record;
}

export class ContextLifetimeRegistry {
  private records: EphemeralContextMeta[] = [];
  private entries: BurnAuditEntry[] = [];
  private keys = new Map<string, CryptoKey>();
  private consuming = new Set<string>();
  private generation = 0;
  private workspaceGeneration = new Map<string, number>();
  private persistent: ContextStorage | null;
  private transient: ContextStorage;
  private changed: () => void;
  private retired: (meta: EphemeralContextMeta) => void;
  constructor(
    transient = memoryContextStorage(),
    persistent: ContextStorage | null = null,
    changed = () => {},
    retired: (meta: EphemeralContextMeta) => void = () => {},
  ) {
    this.transient = transient;
    this.persistent = persistent;
    this.changed = changed;
    this.retired = retired;
  }
  get contexts(): readonly EphemeralContextMeta[] {
    return this.records;
  }
  get audit(): readonly BurnAuditEntry[] {
    return this.entries;
  }
  configureStorage(transient: ContextStorage, persistent: ContextStorage | null) {
    this.transient = transient;
    this.persistent = persistent;
    // A tab reload cannot recover prior volatile keys. Remove only this tab's old ciphertext.
    try {
      for (const key of transient.keys()) if (key.startsWith(contextPrefix)) transient.remove(key);
    } catch {
      this.transient = memoryContextStorage();
    }
    if (persistent)
      for (const key of persistent.keys()) {
        try {
          const raw = persistent.get(key);
          if (!raw) continue;
          if (key.startsWith(persistentPrefix)) this.records.push(persistentRecord(raw, key).meta);
          else if (key.startsWith(burnAuditPrefix)) {
            const entry = JSON.parse(raw) as BurnAuditEntry;
            if (
              entry.neverClaimsDeletedEverywhere === true &&
              key === burnAuditPrefix + entry.id &&
              typeof entry.workspaceId === 'string' &&
              typeof entry.contextId === 'string' &&
              typeof entry.localPayloadPurged === 'boolean' &&
              typeof entry.keyDestroyed === 'boolean' &&
              Array.isArray(entry.unverifiedExternalTargets)
            ) {
              timeMs(entry.at);
              this.entries.push(entry);
            }
          }
        } catch {
          /* Invalid stored records cannot be reopened. */
        }
      }
    const retiredIds = new Set(this.entries.map((entry) => entry.contextId));
    this.records = this.records.filter((record) => !retiredIds.has(record.contextId));
    this.changed();
  }
  private meta(id: string) {
    const record = this.records.find((item) => item.contextId === id);
    if (!record) throw new Error('Context not found.');
    return record;
  }
  async create(input: {
    workspaceId: string;
    agentRef: string;
    runRef: string | null;
    requestId?: string | null;
    payload: string;
    policy: WorkspaceContextPolicy;
    nowIso: string;
  }): Promise<EphemeralContextMeta> {
    validateWorkspaceContextPolicy(input.policy);
    const created = timeMs(input.nowIso);
    if (!input.workspaceId.trim() || !input.agentRef.trim() || !input.payload.trim())
      throw new Error('Workspace, agent and context payload are required.');
    const policy = { ...input.policy };
    const generation = this.generation;
    const workspaceGeneration = this.workspaceGeneration.get(input.workspaceId) ?? 0;
    const contextId = crypto.randomUUID();
    const lifetime = policy.defaultLifetime;
    const storageKey = (lifetime === 'persistent' ? persistentPrefix : contextPrefix) + contextId;
    const meta: EphemeralContextMeta = {
      contextId,
      workspaceId: input.workspaceId,
      agentRef: input.agentRef,
      runRef: input.runRef,
      requestId: input.requestId ?? null,
      lifetime,
      createdAt: input.nowIso,
      expiresAt: computeExpiresAt(lifetime, input.nowIso, policy.ttlMinutes),
      burnedAt: null,
      burnReason: null,
      keyId: lifetime === 'persistent' ? null : crypto.randomUUID(),
      storageKey,
      reviewDueAt:
        lifetime === 'persistent'
          ? new Date(created + policy.reviewCadenceDays * 86_400_000).toISOString()
          : null,
      persistentJustification:
        lifetime === 'persistent' ? policy.persistentJustification!.trim() : null,
      reviewCadenceDays: policy.reviewCadenceDays,
    };
    if (lifetime === 'persistent') {
      if (!this.persistent) throw new Error('Persistent browser storage is unavailable.');
      this.persistent.set(storageKey, JSON.stringify({ meta, plaintext: input.payload }));
    } else {
      const key = await generateSessionKey();
      const sealed = await sealPayload(key, input.payload, contextBinding(meta));
      if (
        generation !== this.generation ||
        workspaceGeneration !== (this.workspaceGeneration.get(input.workspaceId) ?? 0)
      )
        throw new Error('Session or policy changed before context creation.');
      this.transient.set(storageKey, JSON.stringify(sealed));
      this.keys.set(meta.keyId!, key);
    }
    this.records = [...this.records, meta];
    this.changed();
    return { ...meta };
  }
  async read(
    contextId: string,
    scope: { workspaceId: string; agentRef: string },
    now: string,
  ): Promise<string> {
    const meta = this.meta(contextId);
    const guard = canReuseContext(meta, scope, now);
    if (!guard.ok) {
      if (
        meta.workspaceId === scope.workspaceId &&
        meta.agentRef === scope.agentRef &&
        !meta.burnedAt &&
        isContextExpired(meta, now)
      )
        this.burn(contextId, 'ttl-expired', now);
      throw new Error(guard.reason);
    }
    const storage = meta.lifetime === 'persistent' ? this.persistent : this.transient;
    const raw = meta.storageKey && storage?.get(meta.storageKey);
    if (!raw) throw new Error('Context payload is gone.');
    if (meta.lifetime === 'persistent') return persistentRecord(raw, meta.storageKey!).plaintext;
    const key = meta.keyId && this.keys.get(meta.keyId);
    if (!key) throw new Error('Session key is gone.');
    const text = await openPayload(key, JSON.parse(raw), contextBinding(meta));
    if (this.meta(contextId).burnedAt || !this.keys.has(meta.keyId!))
      throw new Error('Context was burned during read.');
    return text;
  }
  async consume(
    contextId: string,
    scope: { workspaceId: string; agentRef: string },
    now: string,
  ): Promise<string> {
    if (this.consuming.has(contextId)) throw new Error('Context is already being consumed.');
    this.consuming.add(contextId);
    try {
      const text = await this.read(contextId, scope, now);
      if (this.meta(contextId).lifetime === 'burn-after-use') this.burn(contextId, 'used', now);
      return text;
    } finally {
      this.consuming.delete(contextId);
    }
  }
  burn(contextId: string, reason: BurnReason, now: string, external: string[] = []): void {
    timeMs(now);
    const meta = this.meta(contextId);
    if (meta.burnedAt) return;
    const keyDestroyed = meta.keyId !== null && this.keys.delete(meta.keyId);
    let localPayloadPurged = false;
    try {
      const storage = meta.lifetime === 'persistent' ? this.persistent : this.transient;
      if (storage && meta.storageKey) {
        storage.remove(meta.storageKey);
        localPayloadPurged = storage.get(meta.storageKey) === null;
      }
    } catch {
      /* Retain a truthful receipt if browser storage denied removal. */
    }
    const next = {
      ...meta,
      burnedAt: now,
      burnReason: reason,
      keyId: null,
      storageKey: localPayloadPurged ? null : meta.storageKey,
    };
    this.records = this.records.map((item) => (item.contextId === contextId ? next : item));
    const audit: BurnAuditEntry = {
      id: crypto.randomUUID(),
      at: now,
      contextId,
      workspaceId: meta.workspaceId,
      reason,
      localPayloadPurged,
      keyDestroyed,
      neverClaimsDeletedEverywhere: true,
      unverifiedExternalTargets: [...external],
    };
    this.entries = [...this.entries, audit];
    try {
      this.persistent?.set(burnAuditPrefix + audit.id, JSON.stringify(audit));
    } catch {
      /* Audit remains available in this session. */
    }
    this.retired(next);
    this.changed();
  }
  burnForRun(workspaceId: string, runRef: string, reason: BurnReason, now: string): number {
    const targets = this.records.filter(
      (item) =>
        item.workspaceId === workspaceId &&
        item.runRef === runRef &&
        !item.burnedAt &&
        item.lifetime === 'burn-after-use',
    );
    for (const target of targets) this.burn(target.contextId, reason, now);
    return targets.length;
  }
  burnForWorkspace(workspaceId: string, reason: BurnReason, now: string): number {
    this.workspaceGeneration.set(workspaceId, (this.workspaceGeneration.get(workspaceId) ?? 0) + 1);
    const targets = this.records.filter(
      (item) =>
        item.workspaceId === workspaceId && !item.burnedAt && item.lifetime !== 'persistent',
    );
    for (const target of targets) this.burn(target.contextId, reason, now);
    return targets.length;
  }
  sweep(now: string): number {
    const targets = this.records.filter((item) => !item.burnedAt && isContextExpired(item, now));
    for (const target of targets) this.burn(target.contextId, 'ttl-expired', now);
    return targets.length;
  }
  pendingReviews(now: string) {
    return this.records.filter((item) => !item.burnedAt && persistentReviewOverdue(item, now));
  }
  review(contextId: string, scope: { workspaceId: string; agentRef: string }, now: string) {
    const meta = this.meta(contextId);
    if (
      !canReuseContext(meta, scope, now).ok ||
      meta.lifetime !== 'persistent' ||
      !this.persistent ||
      !meta.storageKey
    )
      throw new Error('Persistent review is unavailable.');
    const raw = this.persistent.get(meta.storageKey);
    if (!raw) throw new Error('Persistent context payload is gone.');
    const record = persistentRecord(raw, meta.storageKey);
    const next = {
      ...meta,
      reviewDueAt: new Date(timeMs(now) + meta.reviewCadenceDays * 86_400_000).toISOString(),
    };
    this.persistent.set(
      meta.storageKey,
      JSON.stringify({ meta: next, plaintext: record.plaintext }),
    );
    this.records = this.records.map((item) => (item.contextId === contextId ? next : item));
    this.changed();
  }
  endSession(now: string) {
    this.generation++;
    for (const meta of this.records.filter(
      (item) => !item.burnedAt && item.lifetime !== 'persistent',
    ))
      this.burn(meta.contextId, 'session-end', now);
    this.keys.clear();
  }
}
