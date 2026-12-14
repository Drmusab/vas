// Canonical Context & Memory V24 Domain Contracts for VAS — AI System:
// Context Engineering, Governed Memory & Temporal Intelligence Fabric (Section 26).
// Strictly Frontend-Only. Reconciles cleanly with AI System V20, Agents V21, and Skills & Tools V22.

import type { ID } from '../creative-workflows/domain.ts';

// ============================================================================
// 1. Workbench Modes, Scope, Priority, Authority & Trust (Sections 5.1, 8, 10, 26.1)
// ============================================================================

export type ContextMemoryWorkbenchMode =
  | 'composer'
  | 'memory'
  | 'retrieval'
  | 'temporal'
  | 'optimization'
  | 'integrity'
  | 'lifecycle'
  | 'continuity';

export type ContextPriority = 'protected' | 'mandatory' | 'required' | 'supporting' | 'optional';

export type MemoryRecordKind =
  'working' | 'episodic' | 'semantic' | 'procedural-reference' | 'prospective';

export type LogicalMemoryTier = 'hot' | 'warm' | 'cold';

export type ContextBlockKind =
  | 'system-policy'
  | 'task-intent'
  | 'agent-instructions'
  | 'project-constraint'
  | 'artifact-reference'
  | 'evidence-reference'
  | 'skill-resource'
  | 'operational-memory'
  | 'knowledge-reference'
  | 'tool-contract'
  | 'output-contract';

export type InstructionAuthority =
  | 'system-policy'
  | 'authorized-task'
  | 'approved-agent'
  | 'project-constraint'
  | 'scoped-skill'
  | 'data-only';

export type FactualTrustStatus =
  'unverified' | 'source-linked' | 'reviewed' | 'contradicted' | 'unknown';

export type ContentOrigin =
  | 'canonical-source'
  | 'source-excerpt'
  | 'user-provided'
  | 'external-import'
  | 'tool-result'
  | 'agent-observation'
  | 'derived-summary'
  | 'synthetic';

export type DataSensitivity = 'public' | 'workspace-private' | 'restricted';

export type ContextScope =
  | { readonly kind: 'global'; readonly globalPermitRef?: string }
  | { readonly kind: 'shared'; readonly shareGrantRef: string }
  | { readonly kind: 'workspace'; readonly workspaceId: string }
  | { readonly kind: 'series'; readonly workspaceId: string; readonly seriesId: string }
  | { readonly kind: 'project'; readonly workspaceId: string; readonly projectId: string }
  | { readonly kind: 'session'; readonly workspaceId: string; readonly sessionId: string }
  | { readonly kind: 'run'; readonly workspaceId: string; readonly runId: string };

// ============================================================================
// 2. Canonical Source Reference & Resolution (Sections 13.1, 26.2)
// ============================================================================

export type SourceResolutionStatus =
  | 'resolved'
  | 'partially-available'
  | 'missing'
  | 'revision-unavailable'
  | 'stale'
  | 'revoked'
  | 'access-denied'
  | 'unsupported';

export interface ContextSourceRef {
  readonly id: string;
  readonly ownerModuleRef: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly revisionBinding:
    | { readonly kind: 'pinned'; readonly revisionRef: string }
    | { readonly kind: 'unversioned'; readonly reason: string };
  readonly scope: ContextScope;
  readonly locatorRef: string | null;
  readonly provenanceRef: string;
  readonly integrityRef: string | null;
}

export interface CanonicalSourceCatalogEntry {
  readonly id: string;
  readonly ownerModuleRef: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly title: string;
  readonly requiresRevisionControl: boolean;
  readonly availableRevisions: readonly {
    readonly revisionId: string;
    readonly status:
      'historical' | 'superseded' | 'approved-current' | 'newly-available' | 'revoked';
    readonly createdAt: string;
    readonly validFrom: string;
    readonly validUntil: string | null;
    readonly recordedAt: string;
    readonly excerptText: string;
    readonly estimatedTokens: number;
  }[];
  readonly latestApprovedRevisionId: string | null;
  readonly scope: ContextScope;
  readonly sensitivity: DataSensitivity;
  readonly transferPolicy: 'local-only' | 'approved-cloud' | 'restricted-no-external' | 'unknown';
  readonly deniedPrincipals?: readonly string[];
  readonly containsSuspectedImperativeText?: boolean;
}

export interface SharedContextGrant {
  readonly id: string;
  readonly sourceWorkspaceId: string;
  readonly destinationWorkspaceId: string;
  readonly allowedEntityIds: readonly string[];
  readonly approvedPurpose: string;
  readonly dataClassification: DataSensitivity;
  readonly approvalRef: string;
  readonly expiresAt: string;
  readonly revoked: boolean;
}

// ============================================================================
// 3. Context Request, Block, Immutable Snapshot & Preview Status (Sections 9, 26.3–26.6)
// ============================================================================

export interface ContextRequest {
  readonly id: string;
  readonly title: string;
  workspaceId: string;
  projectId: string | null;
  seriesId: string | null;
  sceneId: string | null;
  runRef: string | null;

  taskRef: string;
  taskObjective: string;
  agentRevisionRef: string;

  requirementRefs: readonly string[];
  requiredSourceRefs: readonly string[];
  capabilityRevisionRefs: readonly string[];

  contextPolicyRef: string;
  modelProfileRef: string;
  budgetProfileRef: string;

  destinationRef: 'local-runtime' | 'approved-cloud-provider' | 'unverified-external';
  requestedScope: ContextScope;

  temporalMode: 'current' | 'historical' | 'as-of';
  validAt: string | null;
  knownAt: string | null;

  createdAt: string;
}

export type BlockCompactionPolicy =
  'protected' | 'excerpt-only' | 'reference-only' | 'reviewed-summary' | 'optional-eviction';

export interface ContextBlock {
  readonly id: string;
  readonly packetId: string;
  readonly kind: ContextBlockKind;
  readonly title: string;
  readonly summary: string;

  readonly sourceRefs: readonly ContextSourceRef[];
  readonly payloadRef: string | null;
  readonly sanitizedExcerpt: string | null;

  readonly priority: ContextPriority;
  readonly authority: InstructionAuthority;

  readonly origin: ContentOrigin;
  readonly factualTrust: FactualTrustStatus;
  readonly sensitivity: DataSensitivity;
  readonly transferEligibility: 'local-only' | 'approved-cloud' | 'restricted' | 'unknown';

  readonly scope: ContextScope;

  readonly requirementRefs: readonly string[];
  readonly retrievalDecisionRefs: readonly string[];

  readonly tokenEstimateRef: string | null;
  readonly estimatedTokens: number;
  readonly compactedTokens?: number;
  readonly substituteReferenceResolvable?: boolean;

  readonly compactionPolicy: BlockCompactionPolicy;
  readonly provenanceRef: string;
  readonly includedByUser: boolean;
  readonly orderIndex: number;
}

export interface ContextSnapshot {
  readonly id: string;
  readonly packetId: string;
  readonly revision: number;
  readonly label: string;
  readonly boundRunRef: string | null;

  readonly parentSnapshotRef: string | null;

  readonly workspaceId: string;
  readonly projectId: string | null;
  readonly requestRef: string;

  readonly agentRevisionRef: string;
  readonly modelProfileRef: string;

  readonly blockRevisionRefs: readonly string[];
  readonly pinnedSourceSummary: Readonly<Record<string, string>>;
  readonly totalSelectedTokens: number;
  readonly destinationRef: 'local-runtime' | 'approved-cloud-provider' | 'unverified-external';
  readonly scopeSummary: string;

  readonly contextPolicyRevisionRef: string;
  readonly budgetAssessmentRef: string;
  readonly coverageAssessmentRef: string;

  readonly retrievalLedgerRef: string;
  readonly validationAssessmentRef: string;

  readonly projectionParentRef: string | null;

  readonly integrityDigest: {
    readonly algorithm: string;
    readonly value: string;
  } | null;

  readonly origin: 'local-preview' | 'synthetic-fixture' | 'imported-reference';
  readonly createdAt: string;
}

export type ContextPreviewStatus =
  | 'draft'
  | 'under-validation'
  | 'review-required'
  | 'ready-for-authorization'
  | 'budget-blocked'
  | 'blocked'
  | 'stale'
  | 'revoked';

// ============================================================================
// 4. Bitemporal Governed Memory, Promotion, Contamination & Conflicts (Sections 17–19, 26.7–26.8)
// ============================================================================

export type MemoryLifecycleState =
  | 'candidate'
  | 'under-review'
  | 'active'
  | 'quarantined'
  | 'rejected'
  | 'superseded'
  | 'expired'
  | 'revoked';

export interface MemoryRevision {
  readonly id: string;
  readonly memoryId: string;
  readonly parentRevisionRef: string | null;
  readonly revision: number;

  readonly title: string;
  readonly kind: MemoryRecordKind;
  readonly tier: LogicalMemoryTier;
  readonly scope: ContextScope;

  readonly statementRef: string;
  readonly statementSummary: string | null; // Nullified when locally forgotten/removed (Section 24.4)

  readonly sourceRefs: readonly ContextSourceRef[];
  readonly originRootRefs: readonly string[]; // Traces derived summaries back to independent empirical roots (Section 18.5)
  readonly provenanceRef: string;

  readonly origin: ContentOrigin;
  readonly factualTrust: FactualTrustStatus;

  readonly sensitivity: DataSensitivity;
  readonly retentionPolicyRef: string;

  // Bitemporal half-open interval semantics [validFrom, validUntil) and [recordedAt, recordedUntil)
  readonly validFrom: string | null;
  readonly validVelocitySemantics?: 'open-ended' | 'unknown-validity';
  readonly validUntil: string | null;

  readonly recordedAt: string;
  readonly recordedUntil: string | null;

  readonly supersedesRef: string | null;
  readonly dependentPacketIds: readonly string[];
  readonly lifecycleState: MemoryLifecycleState;
  readonly payloadRemovedLocally?: boolean;
  readonly createdByRef: string;
}

export interface MemoryLifecycleDecision {
  readonly id: string;
  readonly memoryRevisionRef: string;
  readonly fromState: MemoryLifecycleState;
  readonly toState: MemoryLifecycleState;
  readonly reasonCode: string;
  readonly evidenceRefs: readonly string[];
  readonly reviewerRef: string | null;
  readonly approvalDecisionRef: string | null;
  readonly simulated: true;
  readonly decidedAt: string;
}

export type MemoryCanonicalDestination =
  | 'working-memory'
  | 'episodic-memory'
  | 'operational-semantic-memory'
  | 'analyze-learning-v19'
  | 'research-lab'
  | 'production-plan-proposal'
  | 'agents-or-skills-proposal'
  | 'calendar-reference';

export type MemoryContaminationCode =
  | 'missing-source-provenance'
  | 'unreviewed-ai-statement'
  | 'circular-source-chain'
  | 'self-reinforcing-agent-citations'
  | 'cross-workspace-reference'
  | 'contradicted-approved-constraint'
  | 'expired-evidence'
  | 'unsupported-certainty-escalation'
  | 'derived-summary-without-root';

export interface MemoryContaminationFinding {
  readonly code: MemoryContaminationCode;
  readonly severity: 'warning' | 'blocking';
  readonly explanation: string;
  readonly independentRootCount: number;
}

export interface MemoryPromotionEvaluation {
  readonly memoryRevisionId: string;
  readonly eligibleToPromote: boolean;
  readonly recommendedDestination: MemoryCanonicalDestination;
  readonly contaminationFindings: readonly MemoryContaminationFinding[];
  readonly reasons: readonly string[];
}

export type MemoryConflictKind =
  | 'direct-contradiction'
  | 'temporal-replacement'
  | 'scope-difference'
  | 'project-revision-difference'
  | 'conflicting-preferences'
  | 'conflicting-instructions'
  | 'duplicate-observations'
  | 'unsupported-interpretation';

export type MemoryConflictResolutionAction =
  | 'preserve-both'
  | 'clarify-scope'
  | 'establish-temporal-supersession'
  | 'request-source-review'
  | 'consolidate-duplicate-references'
  | 'quarantine'
  | 'reject-candidate'
  | 'request-canonical-owner-decision';

export interface MemoryConflictRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly leftMemoryRevisionRef: string;
  readonly rightMemoryRevisionRef: string;
  readonly conflictKind: MemoryConflictKind;
  readonly summary: string;
  readonly possibleInterpretations: readonly string[];
  readonly recommendedResolution: MemoryConflictResolutionAction;
  readonly selectedResolution: MemoryConflictResolutionAction | null;
  readonly autoMerged: false;
}

// ============================================================================
// 5. Retrieval Decision Ledger, Token Budget & Coverage Passport (Sections 11, 12, 15, 26.9–26.11)
// ============================================================================

export type RetrievalDecisionOutcome = 'included' | 'excluded' | 'blocked' | 'quarantined';

export type RetrievalReasonCode =
  | 'pinned_exact_match'
  | 'scope_and_trust_verified'
  | 'scope_denied'
  | 'resource_denied'
  | 'permission_unknown'
  | 'revision_mismatch'
  | 'source_missing'
  | 'source_revoked'
  | 'expired_memory'
  | 'future_information'
  | 'unreviewed_memory'
  | 'unresolved_conflict'
  | 'duplicate_reference'
  | 'budget_excluded'
  | 'not_relevant'
  | 'unsupported_modality';

export interface RetrievalCandidateFixture {
  readonly id: string;
  readonly workspaceId: string;
  readonly displayLabel: string;
  readonly ownerModuleRef: string;
  readonly sourceEntityId: string;
  readonly revisionId: string | null;
  readonly expectedRevisionId: string | null;
  readonly scope: ContextScope;
  readonly retrievalMethod:
    'exact-reference' | 'lexical' | 'metadata' | 'temporal' | 'relationship' | 'semantic-fixture';
  readonly requirementRefs: readonly string[];
  readonly trustStatus: FactualTrustStatus;
  readonly authority: InstructionAuthority;
  readonly memoryLifecycleState?: MemoryLifecycleState;
  readonly recordedAt: string;
  readonly validUntil: string | null;
  readonly rawRelevanceScore: number;
  readonly estimatedTokens: number;
  readonly resourceAccessDenied?: boolean;
  readonly sourceRevoked?: boolean;
  readonly unresolvedConflict?: boolean;
  readonly duplicateOfCandidateId?: string;
}

export interface RetrievalDecision {
  readonly id: string;
  readonly requestRef: string;
  readonly candidateRef: string | null; // Strictly null when disclosure === 'redacted' (Section 12.4)
  readonly displayTitle: string; // 'Restricted candidate — excluded by policy.' when redacted
  readonly ownerLabel: string;
  readonly retrievalMethod:
    'exact-reference' | 'lexical' | 'metadata' | 'temporal' | 'relationship' | 'semantic-fixture';
  readonly outcome: RetrievalDecisionOutcome;
  readonly requirementRefs: readonly string[];
  readonly reasonCodes: readonly RetrievalReasonCode[];
  readonly explanation: string;
  readonly relevanceScore: number | null; // Null on blocked/quarantined candidates so relevance never ranks blocked items!
  readonly disclosure: 'full' | 'limited' | 'redacted';
  readonly evaluatedAt: string;
}

export interface TokenEstimate {
  readonly id: string;
  readonly estimatedTokens: number;
  readonly method: 'fixture' | 'local-heuristic' | 'local-tokenizer' | 'imported-measurement';
  readonly modelProfileRef: string;
  readonly includesOverhead: boolean;
  readonly limitations: readonly string[];
}

export interface ContextBudgetProfile {
  readonly id: string;
  readonly label: string;
  readonly modelProfileRef: string;
  readonly contextWindowTokens: number | null;
  readonly maximumInputTokens: number | null;
  readonly maximumOutputTokens: number | null;
  readonly outputReserveTokens: number;
  readonly serializationOverheadTokens: number;
  readonly toolOverheadTokens: number;
  readonly safetyMarginTokens: number;
}

export interface ContextBudgetAssessment {
  readonly availableInputTokens: number | null;
  readonly selectedInputTokens: number | null;
  readonly mandatoryInputTokens: number | null;
  readonly protectedInputTokens: number | null;
  readonly supportingAndOptionalTokens: number | null;
  readonly outputReserveTokens: number;
  readonly remainingInputTokens: number | null;
  readonly utilizationPct: number | null;
  readonly outcome:
    'fits' | 'requires-optimization' | 'mandatory-overflow' | 'unknown' | 'invalid-profile';
  readonly findings: readonly string[];
  readonly remediationProposals: readonly string[];
}

export type RequirementCheckState = 'pass' | 'partial' | 'fail' | 'unknown' | 'not-applicable';

export interface TaskContextRequirementSpec {
  readonly id: string;
  readonly label: string;
  readonly mandatory: boolean;
  readonly expectedOwnerModule: string;
  readonly expectedEntityId?: string;
  readonly expectedRevisionId?: string;
}

export interface ContextRequirementAssessment {
  readonly requirementRef: string;
  readonly label: string;
  readonly mandatory: boolean;
  readonly status:
    | 'satisfied'
    | 'partially-satisfied'
    | 'missing'
    | 'revision-mismatch'
    | 'not-authorized'
    | 'unverified'
    | 'not-applicable';
  readonly presence: RequirementCheckState;
  readonly revision: RequirementCheckState;
  readonly access: RequirementCheckState;
  readonly evidence: RequirementCheckState;
  readonly supportingBlockRefs: readonly string[];
  readonly findings: readonly string[];
}

export type HardReadinessGateId =
  | 'scope-gate'
  | 'resource-access-gate'
  | 'source-integrity-gate'
  | 'revision-gate'
  | 'mandatory-context-gate'
  | 'instruction-authority-gate'
  | 'sensitivity-gate'
  | 'conflict-gate'
  | 'budget-gate'
  | 'retention-gate'
  | 'destination-compatibility-gate';

export interface HardReadinessGateCheck {
  readonly id: HardReadinessGateId;
  readonly label: string;
  readonly outcome: 'pass' | 'warning' | 'block' | 'unknown' | 'not-applicable';
  readonly reason: string;
}

export interface ContextReadinessPassport {
  readonly status: ContextPreviewStatus;
  readonly requirements: readonly ContextRequirementAssessment[];
  readonly gates: readonly HardReadinessGateCheck[];
  readonly descriptiveCheckNumerator: number;
  readonly descriptiveCheckDenominator: number;
  readonly descriptiveCoveragePct: number;
  readonly blockingReasons: readonly string[];
  readonly runtimeExecutionAuthorized: false;
}

// ============================================================================
// 6. Compaction, Context Diff, Role Projections, Forgetting & Checkpoints (Sections 20–25, 26.12–26.13)
// ============================================================================

export type CompactionMethod =
  | 'exact-deduplication'
  | 'optional-block-exclusion'
  | 'selective-source-excerpts'
  | 'reference-substitution'
  | 'structured-summary-fixture'
  | 'unsafe-remove-required-evidence';

export interface CompactionPreviewAssessment {
  readonly method: CompactionMethod;
  readonly valid: boolean;
  readonly beforeTokens: number;
  readonly afterTokens: number;
  readonly reductionPct: number | null;
  readonly protectedBlocksIntact: boolean;
  readonly requiredReferencesResolvable: boolean;
  readonly structuralPreservation: 'preserved' | 'violated';
  readonly semanticFidelity: 'not-verified-without-evolution-lab' | 'deterministic-lossless';
  readonly preservedBlockIds: readonly string[];
  readonly modifiedOrEvictedBlockIds: readonly string[];
  readonly findings: readonly string[];
}

export type ContextDiffClassification =
  | 'added'
  | 'removed'
  | 'modified'
  | 'revision-changed'
  | 'authority-changed'
  | 'trust-changed'
  | 'scope-narrowed'
  | 'scope-expanded'
  | 'sensitive-data-introduced'
  | 'evidence-lost'
  | 'mandatory-requirement-affected'
  | 'policy-changed'
  | 'potentially-breaking'
  | 'unchanged';

export interface ContextDiffDimensionEntry {
  readonly dimension: string;
  readonly changed: boolean;
  readonly classification: ContextDiffClassification;
  readonly leftSummary: string;
  readonly rightSummary: string;
  readonly impactNote: string;
}

export interface ContextSnapshotDiffReport {
  readonly leftSnapshotId: string;
  readonly rightSnapshotId: string;
  readonly addedTokens: number;
  readonly removedTokens: number;
  readonly netTokenDelta: number;
  readonly requiresFreshAccessAssessment: boolean;
  readonly requiresTransferEligibilityAssessment: boolean;
  readonly entries: readonly ContextDiffDimensionEntry[];
  readonly invalidatedDependents: readonly string[];
}

export type CouncilProjectionRole =
  'creative-coordinator' | 'research-verifier' | 'media-review-specialist' | 'evidence-critic';

export interface RoleContextProjection {
  readonly id: string;
  readonly parentPacketId: string;
  readonly role: CouncilProjectionRole;
  readonly roleLabel: string;
  readonly agentRevisionRef: string;
  readonly includedBlockIds: readonly string[];
  readonly withheldCategories: readonly string[];
  readonly estimatedTokens: number;
  readonly expandsParentAuthority: false;
  readonly mandatorySafetyAndEvidenceIntact: boolean;
  readonly valid: boolean;
  readonly validationNotes: readonly string[];
}

export interface MemoryRemovalRequest {
  readonly id: string;
  readonly memoryRef: string;
  readonly requestedByRef: string;
  readonly scope: ContextScope;
  readonly affectedReferenceRefs: readonly string[];
  readonly derivedSummaryRefs: readonly string[];
  readonly affectedSnapshotRefs: readonly string[];
  readonly affectedCacheKeys: readonly string[];
  readonly externalUnverifiedTargets: readonly string[];
  readonly status:
    | 'requested'
    | 'under-review'
    | 'retrieval-revoked'
    | 'invalidation-pending'
    | 'local-removal-complete'
    | 'partially-verified'
    | 'completed-within-scope'
    | 'failed';
  readonly unresolvedTargetRefs: readonly string[];
  readonly neverClaimsDeletedEverywhere: true;
  readonly simulated: true;
  readonly requestedAt: string;
}

export interface ContextCacheRecord {
  readonly cacheKey: string;
  readonly workspaceId: string;
  readonly principalAgentRef: string;
  readonly packetId: string;
  readonly pinnedSourceRevisions: Readonly<Record<string, string>>;
  readonly policyRevisionId: string;
  readonly modelProfileRef: string;
  readonly destinationRef: string;
  readonly status:
    | 'valid-cached'
    | 'invalidated-source-changed'
    | 'invalidated-memory-revoked'
    | 'invalidated-scope-changed';
  readonly invalidationReason: string | null;
}

export interface ContextCheckpointRecord {
  readonly id: string;
  readonly sourceRunRef: string;
  readonly workspaceId: string;
  readonly contextSnapshotRef: string;
  readonly agentRevisionRef: string;
  readonly capabilityRevisionRefs: readonly string[];
  readonly pinnedProjectRevisions: Readonly<Record<string, string>>;
  readonly lastCompletedStepRef: string;
  readonly pendingStepRef: string;
  readonly externalJobState: 'none' | 'completed-verified' | 'unknown-outcome';
  readonly approvalState: 'valid' | 'expired' | 'revoked';
  readonly sourceAvailability: 'available' | 'missing-or-revoked' | 'newer-revision-available';
  readonly createdAt: string;
}

export interface CheckpointContextAssessment {
  readonly checkpointRef: string;
  readonly sourceRunRef: string;
  readonly contextSnapshotRef: string;
  readonly outcome:
    | 'context-recoverable'
    | 'rebuild-required'
    | 'human-review-required'
    | 'source-unavailable'
    | 'authorization-expired'
    | 'external-state-unknown'
    | 'blocked';
  readonly findings: readonly string[];
  readonly autoRetryProhibited: boolean;
  readonly requiresExecutionRevalidation: true;
  readonly simulated: true;
  readonly assessedAt: string;
}

export interface ContextEvaluationMetricRef {
  readonly id: string;
  readonly metricName: string;
  readonly purpose: string;
  readonly valueDisplay: string;
  readonly origin: 'synthetic-benchmark-fixture' | 'not-computed-missing-labeled-set';
  readonly scopeNote: string;
}

export interface ContextMemoryV24ScenarioDescriptor {
  readonly id: ID;
  readonly code: string;
  readonly title: string;
  readonly focusMode: ContextMemoryWorkbenchMode;
  readonly expectedOutcome: string;
  readonly summary: string;
}
