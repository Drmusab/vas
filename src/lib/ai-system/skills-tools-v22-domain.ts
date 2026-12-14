// Canonical Skills & Tools V22 Domain Contracts for VAS — AI System:
// Capability Engineering, Scoped Certification & Intelligent Resolution Workbench.
// Strictly Frontend-Only. Reconciles in place with AI System V20 & Agents V21 without duplicating stores.

import type { ID, RevisionRef } from '../creative-workflows/domain.ts';

// ============================================================================
// 1. Workbench Modes, Orthogonal State Axes & Identity (Sections 4.3, 5.1, 25.1)
// ============================================================================

export type SkillsToolsWorkbenchMode =
  | 'atlas'
  | 'registry'
  | 'engineering'
  | 'tool'
  | 'certification'
  | 'dependency'
  | 'maintenance'
  | 'resolution';

export type CapabilityKind = 'skill' | 'tool';

export type V22ExecutionKind =
  'instruction-only' | 'deterministic' | 'llm-assisted' | 'hybrid' | 'external-adapter';

export type CapabilityRevisionState =
  'draft' | 'under-review' | 'released' | 'rejected' | 'superseded';

export type CapabilityAvailability =
  'enabled' | 'disabled' | 'deprecated' | 'quarantined' | 'retired';

export type EvidenceCheckOutcome =
  'pass' | 'warn' | 'fail' | 'unknown' | 'not-evaluated' | 'stale' | 'not-applicable';

export type CertificationStatus =
  'unverified' | 'under-review' | 'certified' | 'blocked' | 'suspended' | 'expired' | 'revoked';

export type CapabilityConfigurationScope =
  { readonly kind: 'shared' } | { readonly kind: 'workspace'; readonly workspaceId: string };

export type CapabilityOriginKind =
  | 'skills-map-snapshot'
  | 'specification-derived-v22'
  | 'synthetic-control-plane'
  | 'imported-unverified';

export type SkillCreationMethod =
  | 'import-existing-skill'
  | 'create-from-blueprint'
  | 'ai-assisted-draft'
  | 'register-existing-tool';

/**
 * Independent orthogonal maturity states (Section 4.3):
 * Discovered != Structurally Valid != Runtime Tested != Certified != Released != Authorized.
 */
export interface CapabilityOrthogonalPosture {
  readonly discovered: boolean;
  readonly structurallyValid: EvidenceCheckOutcome;
  readonly runtimeTested: EvidenceCheckOutcome;
  readonly certificationStatus: CertificationStatus;
  readonly revisionState: CapabilityRevisionState;
  readonly availability: CapabilityAvailability;
  readonly taskAuthorized: false; // Task authorization belongs strictly to Governance ExecutionGrants
}

// ============================================================================
// 2. Skill DNA, Mission, Instructions & Package Explorer (Sections 9, 10)
// ============================================================================

export type SkillDnaSectionId =
  | 'identity-ownership'
  | 'mission-boundaries'
  | 'instructions'
  | 'contracts-sandbox'
  | 'package-resources'
  | 'entrypoints-runtime'
  | 'effects-trust'
  | 'certification-consumers';

export interface CapabilityMissionSpec {
  readonly id: string;
  readonly version: string;
  purpose: string;
  responsibilities: readonly string[];
  nonGoals: readonly string[];
  applicableDomains: readonly string[];
}

export interface CapabilityInstructionDoc {
  readonly id: string;
  readonly version: string;
  readonly title: string;
  markdownBody: string;
  referencedResourcePaths: readonly string[];
  referencedSchemaIds: readonly string[];
  referencedEntryPointIds: readonly string[];
  referencedFailureCodes: readonly FailureCode[];
  updatedAt: string;
}

export type PackageResourceCategory =
  | 'skill-md'
  | 'agents-meta'
  | 'schema'
  | 'script'
  | 'reference'
  | 'example'
  | 'test'
  | 'asset'
  | 'vas-manifest'
  | 'unsupported-binary';

export interface PackageResourceNode {
  readonly id: string;
  readonly capabilityRevisionRef: RevisionRef;
  readonly path: string;
  readonly directory: string;
  readonly fileName: string;
  readonly category: PackageResourceCategory;
  readonly mediaType: string;
  readonly sizeBytes: number;
  readonly requiredByContract: boolean;
  readonly present: boolean;
  readonly safeTextPreview: string | null;
  readonly unsupportedReason: string | null;
  readonly provenanceNote: string;
}

export interface RegisteredEntryPoint {
  readonly id: string;
  readonly capabilityRevisionRef: RevisionRef;
  readonly operationKey: string;
  readonly entryPointUri: string;
  readonly backingResourcePath: string | null;
  readonly protocol:
    | 'pure-ts-validator'
    | 'inert-python-reference'
    | 'inert-mcp-metadata'
    | 'inert-cib-adapter'
    | 'declarative-prompt';
  readonly registered: boolean;
  readonly runtimeVerified: false;
}

export interface RuntimeRequirementSpec {
  readonly id: string;
  readonly label: string;
  readonly environmentKind:
    | 'demo-frontend-sandbox'
    | 'local-runtime-candidate'
    | 'approved-cloud-candidate'
    | 'external-application-bridge'
    | 'python-worker-unavailable'
    | 'mcp-server-unavailable';
  readonly isolationRequired: 'browser-memory-only' | 'workspace-sandbox' | 'process-isolated';
  readonly availableInFrontend: boolean;
  readonly compatibilityState: 'fixture-compatible' | 'unavailable-in-frontend' | 'incompatible';
  readonly notes: string;
}

export interface CapabilityModelRequirement {
  readonly id: string;
  readonly requiredModalities: readonly ('text' | 'image' | 'audio' | 'video')[];
  readonly requiredCapabilities: readonly (
    'text' | 'vision' | 'audio' | 'video-understanding' | 'structured-output' | 'tool-calling'
  )[];
  readonly minContextTokens: number;
  readonly allowedPrivacy: 'local-only' | 'approved-cloud';
  readonly modelClassRefs: readonly string[];
}

// ============================================================================
// 3. Capability Contracts, Failure Rules & Sandbox (Sections 11, 12)
// ============================================================================

export type FailureCode =
  | 'blocked_by_missing_ingest'
  | 'insufficient_source_context'
  | 'human_review'
  | 'insufficient_evidence'
  | 'reject'
  | 'dependency_unavailable'
  | 'invalid_input'
  | 'runtime_incompatible'
  | 'permission_denied'
  | 'timeout'
  | 'unknown_outcome'
  | 'partial_result';

export type ContractFieldDataType =
  'string' | 'number' | 'boolean' | 'object' | 'array' | 'revision-ref' | 'artifact-ref' | 'enum';

export interface CapabilityContractField {
  readonly name: string;
  readonly dataType: ContractFieldDataType;
  readonly required: boolean;
  readonly description: string;
  readonly enumValues?: readonly string[];
  readonly expectedRefDomain?: string;
  readonly minLength?: number;
}

export interface CapabilityContractSchema {
  readonly id: string;
  readonly version: string;
  readonly name: string;
  readonly direction: 'input' | 'output';
  readonly fields: readonly CapabilityContractField[];
  readonly acceptedModalities: readonly (
    'text' | 'image/png' | 'image/webp' | 'video/mp4' | 'audio/wav'
  )[];
  readonly requiredArtifactTypes: readonly string[];
  readonly requiredContextKeys: readonly string[];
  readonly preconditions: readonly string[];
  readonly maxPayloadBytes: number;
  readonly dataClassification: 'public' | 'workspace-internal' | 'restricted-rights';
  readonly ownershipDestination: string;
  readonly partialResultBehavior: 'reject-partial' | 'stage-with-warnings' | 'human-review-only';
  readonly unsupportedConstructs: readonly string[];
  readonly limitations: readonly string[];
}

export interface FailureContractRule {
  readonly code: FailureCode;
  readonly conditionLabel: string;
  readonly triggerExpression: string;
  readonly severity: 'advisory' | 'warning' | 'blocking' | 'critical';
  readonly retryEligibility: 'never' | 'after-reconciliation' | 'idempotent-only';
  readonly escalationDestination: string;
  readonly requiresHumanReview: boolean;
  readonly remediation: string;
}

export interface CapabilityFailureContract {
  readonly id: string;
  readonly version: string;
  readonly domainScope:
    | 'media-review'
    | 'brief-packaging'
    | 'handoff-routing'
    | 'general-capability'
    | 'tool-operation';
  readonly rules: readonly FailureContractRule[];
}

export interface ContractSandboxFixture {
  readonly id: string;
  readonly capabilityId: string;
  readonly label: string;
  readonly inputJson: string;
  readonly expectedOutputJson: string;
  readonly expectedOutcome:
    'valid' | 'invalid-field' | 'missing-reference' | 'unsupported-construct';
  readonly triggeredFailureCode: FailureCode | null;
}

export interface ContractFieldError {
  readonly field: string;
  readonly code:
    | 'syntax-error'
    | 'missing-required'
    | 'type-mismatch'
    | 'enum-mismatch'
    | 'invalid-ref'
    | 'payload-too-large'
    | 'unsupported-construct';
  readonly message: string;
}

export interface ContractValidationOutcome {
  readonly status: 'valid' | 'invalid' | 'unsupported' | 'not-evaluated';
  readonly fieldErrors: readonly ContractFieldError[];
  readonly matchedFailureRule: FailureContractRule | null;
  readonly unsupportedConstructs: readonly string[];
  readonly summary: string;
  readonly simulatedValidationOnly: true;
}

// ============================================================================
// 4. Multi-Dimensional Effect Profile & Tool Operations (Sections 13, 14, 25.4, 25.5)
// ============================================================================

export type DataEffect =
  | 'pure'
  | 'read-only'
  | 'local-staging'
  | 'domain-proposal'
  | 'local-mutation'
  | 'external-mutation'
  | 'destructive';

export interface CapabilityEffectProfile {
  readonly id: string;
  readonly capabilityRevisionRef: string;
  readonly dataEffects: readonly DataEffect[];
  readonly networkAccess: 'none' | 'local' | 'external' | 'unknown';
  readonly destinationRefs: readonly string[];
  readonly dataTransfer: 'none' | 'metadata' | 'content' | 'sensitive-content' | 'unknown';
  readonly costKind: 'none' | 'fixed' | 'usage-based' | 'variable' | 'unknown';
  readonly estimatedUnitMicrosUsd: number | null;
  readonly reversibility: 'reversible' | 'compensatable' | 'irreversible' | 'unknown';
  readonly requiredPermissionRefs: readonly string[];
  readonly credentialRequirementRefs: readonly string[];
  readonly authorizedResourceScopes: readonly string[];
}

export interface ToolRetryPolicy {
  readonly id: string;
  readonly maxAttempts: number;
  readonly allowAutoRetryOnTimeout: boolean;
  readonly allowAutoRetryOnUnknownOutcome: false;
  readonly backoffStrategy: 'none' | 'deterministic-fixed' | 'manual-reconcile-only';
}

export interface ToolOperation {
  readonly id: string;
  readonly toolRevisionRef: string;
  readonly operationName: string;
  readonly category:
    | 'native-operation'
    | 'deterministic-validator'
    | 'media-analysis'
    | 'search-operation'
    | 'external-api'
    | 'mock-mcp-metadata'
    | 'application-adapter';
  readonly inputSchemaRef: string;
  readonly outputSchemaRef: string;
  readonly entryPointRef: string | null;
  readonly providerAdapterRef: string | null;
  readonly runtimeRequirementRefs: readonly string[];
  readonly resourceScope: readonly string[];
  readonly effectProfileRef: string;
  readonly failureContractRef: string;
  readonly permissionPolicyRef: string;
  readonly timeoutMs: number | null;
  readonly idempotency: 'idempotent' | 'conditional' | 'non-idempotent' | 'unknown';
  readonly cancellation: 'supported' | 'best-effort' | 'unsupported' | 'unknown';
  readonly retryPolicyRef: string | null;
  readonly qualificationLimitations: readonly string[];
}

// ============================================================================
// 5. Scoped Certification, Readiness & Supply-Chain Trust (Sections 15, 16, 25.6, 25.8)
// ============================================================================

export type QualificationCheckpointId =
  | '1-discovery'
  | '2-structural-validation'
  | '3-contract-validation'
  | '4-dependency-resolution'
  | '5-security-review'
  | '6-runtime-verification'
  | '7-functional-quality-eval'
  | '8-compatibility-assessment'
  | '9-certification-decision'
  | '10-governed-release';

export interface CertificationScope {
  readonly runtimeScopeRefs: readonly string[];
  readonly supportedInputTypes: readonly string[];
  readonly supportedOutputTypes: readonly string[];
  readonly modelClassRefs: readonly string[];
  readonly entryPointRefs: readonly string[];
  readonly allowedConsumerRefs: readonly string[];
  readonly effectEnvelopeRef: string;
  readonly dependencySnapshotRef: string;
  readonly evaluationSuiteRefs: readonly string[];
  readonly limitations: readonly string[];
}

export interface CapabilityCertification {
  readonly id: string;
  readonly capabilityRevisionRef: string;
  readonly statusDecision: 'certified' | 'under-review' | 'blocked' | 'suspended' | 'revoked';
  readonly scope: CertificationScope;
  readonly validationEvidenceRefs: readonly string[];
  readonly evaluationEvidenceRefs: readonly string[];
  readonly securityReviewRefs: readonly string[];
  readonly compatibilityEvidenceRefs: readonly string[];
  readonly approvalDecisionRef: string | null;
  readonly approvedBy: string | null;
  readonly approvedAt: string | null;
  readonly validUntil: string | null;
  readonly reviewDueAt: string | null;
  readonly policyRevisionId: string;
  readonly pinnedDependencyRevisionIds: readonly string[];
  readonly evidenceOrigin: 'imported-unverified' | 'synthetic' | 'verified-record-reference';
}

export interface CertificationEvidenceLedgerEntry {
  readonly id: string;
  readonly capabilityRevisionRef: string;
  readonly category:
    | 'structural-validation'
    | 'contract-validation'
    | 'runtime-receipt'
    | 'evaluation-suite'
    | 'security-review'
    | 'compatibility-check'
    | 'approval-decision';
  readonly summary: string;
  readonly outcome: EvidenceCheckOutcome;
  readonly reviewerOrSource: string;
  readonly recordedAt: string;
  readonly syntheticDemonstration: true;
}

export type CapabilityReadinessPurpose =
  'configuration' | 'evaluation-request' | 'certification-review' | 'release' | 'task-resolution';

export interface CapabilityReadinessCheck {
  readonly id: string;
  readonly checkpoint: QualificationCheckpointId;
  readonly requirementRef: string;
  readonly label: string;
  readonly mandatory: boolean;
  readonly outcome: EvidenceCheckOutcome;
  readonly evidenceRefs: readonly string[];
  readonly assessedRevisionRef: string;
  readonly reviewOwner: string;
  readonly reason: string;
  readonly limitations: string;
  readonly remediation: string | null;
}

export interface CapabilityReadinessAssessment {
  readonly id: string;
  readonly capabilityRevisionRef: string;
  readonly purpose: CapabilityReadinessPurpose;
  readonly checks: readonly CapabilityReadinessCheck[];
  readonly decision: 'eligible' | 'blocked' | 'review-required';
  readonly blockingCheckIds: readonly string[];
  readonly warningCheckIds: readonly string[];
  readonly assessmentContextRef: string;
  readonly simulated: true;
  readonly assessedAt: string;
}

export interface CapabilityProvenanceRecord {
  readonly id: string;
  readonly capabilityRevisionRef: string;
  readonly sourceOrigin: CapabilityOriginKind;
  readonly sourceUri: string;
  readonly packageIntegrity:
    'snapshot-sha256-recorded' | 'local-draft-unhashed' | 'unverified-import' | 'integrity-failed';
  readonly recordedIntegrityDigest: string | null; // Never fabricated; only populated when snapshot sha256 exists
  readonly publisherAuthenticity:
    'vas-curated-spec' | 'unverified-publisher' | 'external-mcp-unverified';
  readonly publisherLabel: string;
  readonly licenseStatus: EvidenceCheckOutcome;
  readonly licenseNotes: string;
  readonly mcpDiscoveryOnly: boolean;
  readonly securityReviewRef: string | null;
  readonly isolationEvidence: 'frontend-memory-simulation' | 'unverified-worker-boundary';
  readonly knownSupplyChainRisks: readonly string[];
}

// ============================================================================
// 6. Dependency Intelligence, Overlap, Genome Diff & Maintenance (Sections 17–20)
// ============================================================================

export type ExtendedDependencyRelationship =
  | 'requires-skill'
  | 'requires-tool'
  | 'requires-runtime'
  | 'consumes-schema'
  | 'consumes-artifact'
  | 'produces-artifact'
  | 'optional-capability'
  | 'conflicts-with'
  | 'supersedes'
  | 'alias-of'
  | 'consumed-by';

export interface CapabilityDependency {
  readonly id: string;
  readonly sourceRevisionRef: string;
  readonly targetRef: string;
  readonly targetRevisionRef: string | null;
  readonly targetKind: 'skill' | 'tool' | 'runtime' | 'schema' | 'resource' | 'artifact-type';
  readonly relationship:
    'requires' | 'optional' | 'consumes' | 'produces' | 'conflicts-with' | 'supersedes';
  readonly semanticKind: ExtendedDependencyRelationship;
  readonly mandatory: boolean;
  readonly compatibilityRequirementRef: string | null;
  readonly notes: string;
}

export interface CapabilityAliasRecord {
  readonly id: string;
  readonly aliasName: string;
  readonly targetCapabilityIds: readonly string[];
  readonly status: 'active-unique' | 'ambiguous-blocked' | 'deprecated-alias';
  readonly notes: string;
}

export type OwnershipResolutionAction =
  | 'keep-separate'
  | 'refine-boundaries'
  | 'extract-shared-logic'
  | 'select-canonical-owner'
  | 'introduce-compatibility-alias'
  | 'propose-merge'
  | 'deprecate'
  | 'reject-merge';

export interface JaccardMetricResult {
  readonly comparable: boolean;
  readonly sharedCount: number;
  readonly unionCount: number;
  readonly ratio: number | null;
  readonly sharedItems: readonly string[];
  readonly explanation: string;
}

export interface CapabilityOverlapAssessment {
  readonly id: string;
  readonly leftCapabilityId: string;
  readonly rightCapabilityId: string;
  readonly classification:
    'potential-ownership-conflict' | 'distinct-complementary' | 'duplicate-identity-candidate';
  readonly responsibilityOverlap: JaccardMetricResult;
  readonly inputFieldOverlap: JaccardMetricResult;
  readonly outputFieldOverlap: JaccardMetricResult;
  readonly sharedToolDepsOverlap: JaccardMetricResult;
  readonly sharedScriptStemOverlap: JaccardMetricResult;
  readonly consumerOverlap: JaccardMetricResult;
  readonly boundaryDistinctionSummary: string;
  readonly recommendedAction: OwnershipResolutionAction;
  readonly selectedDecision: OwnershipResolutionAction | null;
  readonly requiresHumanReview: true;
}

export type GenomeChangeClassification =
  | 'added'
  | 'removed'
  | 'modified'
  | 'compatible'
  | 'potentially-breaking'
  | 'breaking'
  | 'security-sensitive'
  | 'evaluation-required'
  | 'unknown';

export interface CapabilityGenomeDiffDimension {
  readonly dimension:
    | 'mission-nongoals'
    | 'instructions'
    | 'input-schema'
    | 'output-schema'
    | 'failure-contract'
    | 'package-resources'
    | 'entry-points'
    | 'dependencies'
    | 'runtime-requirements'
    | 'network-operations'
    | 'side-effects'
    | 'permission-requirements'
    | 'evaluation-requirements'
    | 'certification-applicability';
  readonly label: string;
  readonly changed: boolean;
  readonly classification: GenomeChangeClassification;
  readonly baselineSummary: string;
  readonly candidateSummary: string;
  readonly impactExplanation: string;
}

export interface CapabilityGenomeDiffReport {
  readonly baselineRevisionId: string;
  readonly candidateRevisionId: string;
  readonly inputCompatibility: 'compatible' | 'potentially-breaking' | 'breaking' | 'unknown';
  readonly outputCompatibility: 'compatible' | 'potentially-breaking' | 'breaking' | 'unknown';
  readonly invalidatesCertification: boolean;
  readonly invalidatesSecurityReview: boolean;
  readonly requiresConsumerMigration: boolean;
  readonly overallClassification: GenomeChangeClassification;
  readonly dimensions: readonly CapabilityGenomeDiffDimension[];
}

export type HistoricalAuditRuleId =
  | 'name_folder_mismatch'
  | 'extra_frontmatter'
  | 'no_agent_metadata'
  | 'nested_skill'
  | 'oversized_skill'
  | 'no_tests'
  | 'other_unclassified_in_snapshot'
  | 'unregistered_entrypoint'
  | 'unsupported_binary_in_scripts'
  | 'missing_required_contract';

export interface CapabilityAuditFinding {
  readonly id: string;
  readonly capabilityId: string;
  readonly capabilityRevisionRef: string;
  readonly auditRule: HistoricalAuditRuleId;
  readonly problemKind: 'confirmed-structural' | 'suspected-semantic' | 'supply-chain-hygiene';
  readonly severity: 'low' | 'moderate' | 'high' | 'critical';
  readonly priorityScore: number;
  readonly applicability:
    'applicable-blocking' | 'applicable-advisory' | 'not-applicable-for-contract';
  readonly evidence: string;
  readonly affectedConsumerIds: readonly string[];
  readonly remediationProposal: string;
  readonly ownerRef: string;
  readonly reviewState: 'open' | 'acknowledged' | 'remediation-staged' | 'waived-not-applicable';
}

export interface InstructionLintFinding {
  readonly code:
    | 'LINT-INST-EMPTY'
    | 'LINT-UNRESOLVED-RESOURCE'
    | 'LINT-UNRESOLVED-SCHEMA'
    | 'LINT-UNREGISTERED-ENTRYPOINT'
    | 'LINT-INVALID-FAILURE-CODE'
    | 'LINT-INCOMPATIBLE-REQUIREMENT'
    | 'LINT-SUSPECTED-SEMANTIC-SCOPE';
  readonly kind: 'confirmed-structural' | 'suspected-semantic';
  readonly severity: 'warning' | 'blocking';
  readonly message: string;
  readonly remediation: string;
}

// ============================================================================
// 7. Intelligent Capability Resolver, Packs & Safe Migration (Sections 21–25.9)
// ============================================================================

export interface CapabilityResolutionTaskRequest {
  readonly id: string;
  readonly title: string;
  readonly taskObjective: string;
  readonly consumerRef: RevisionRef;
  readonly workspaceId: string;
  readonly requiredRoles: readonly string[];
  readonly requiredOperations: readonly string[];
  readonly inputModality: 'text' | 'image/png' | 'image/webp' | 'video/mp4' | 'audio/wav';
  readonly requiredInputFields: readonly string[];
  readonly requiredOutputFields: readonly string[];
  readonly allowedRuntimeEnvironments: readonly string[];
  readonly privacyRequirement: 'local-only' | 'approved-cloud';
  readonly allowedNetworkAccess: readonly ('none' | 'local' | 'external')[];
  readonly maxDataEffect: 'read-only' | 'local-staging' | 'domain-proposal';
  readonly policyRef: RevisionRef;
  readonly maxBudgetMicrosUsd: number;
  readonly requireScopedCertification: boolean;
  readonly pinnedCapabilityId: string | null;
}

export interface CandidateAssessment {
  readonly capabilityId: string;
  readonly capabilityRevisionRef: string;
  readonly version: string;
  readonly displayName: string;
  readonly eligibility: 'eligible' | 'review-required' | 'blocked';
  readonly certificationRef: string | null;
  readonly satisfiedRequirementIds: readonly string[];
  readonly missingRequirementIds: readonly string[];
  readonly hardGateFailures: readonly string[];
  readonly findings: readonly string[];
  readonly preferenceScore: number | null;
  readonly tieBreakReason: string | null;
}

export interface CapabilityResolutionGapReport {
  readonly id: string;
  readonly requestId: string;
  readonly taskTitle: string;
  readonly unfulfilledRequirements: readonly string[];
  readonly candidateRevisionsConsidered: readonly {
    readonly capabilityRevisionRef: string;
    readonly exclusionReasons: readonly string[];
  }[];
  readonly missingEvidence: readonly string[];
  readonly dependencyOrRuntimeBlockers: readonly string[];
  readonly policyRestrictions: readonly string[];
  readonly qualifiedAlternatives: readonly {
    readonly capabilityRevisionRef: string;
    readonly unlockCondition: string;
  }[];
  readonly recommendedRemediation: readonly string[];
  readonly escalationDestination:
    'Skills & Tools Engineering' | 'Governance Gateway' | 'Providers & Runtimes' | 'Evolution Lab';
}

export type CapabilityResolutionResult =
  | {
      readonly kind: 'eligible-candidates';
      readonly candidates: readonly CandidateAssessment[];
      readonly proposedSelectionRef: string;
      readonly selectionCriteriaSummary: string;
      readonly authorizationRequired: true;
    }
  | {
      readonly kind: 'review-required';
      readonly candidates: readonly CandidateAssessment[];
      readonly reviewReasons: readonly string[];
    }
  | {
      readonly kind: 'capability-gap';
      readonly candidates: readonly CandidateAssessment[];
      readonly gapReportRef: string;
      readonly gapReport: CapabilityResolutionGapReport;
    };

export interface ProgressiveLoadingLayerPreview {
  readonly level: 1 | 2 | 3 | 4;
  readonly key:
    'discovery-metadata' | 'selected-instructions' | 'required-resources' | 'authorized-invocation';
  readonly label: string;
  readonly status: 'loaded-in-preview' | 'deferred' | 'inert-preview-only' | 'blocked';
  readonly tokenEstimate: number;
  readonly includedRefs: readonly string[];
  readonly excludedRefs: readonly string[];
  readonly missingRefs: readonly string[];
  readonly notes: string;
}

export interface CapabilityPack {
  readonly id: string;
  readonly name: string;
  readonly purpose: string;
  readonly domain: string;
  readonly members: readonly {
    readonly capabilityRevisionRef: RevisionRef;
    readonly roleLabel: string;
    readonly requirement: 'required' | 'optional';
  }[];
  readonly compatibilityRequirements: readonly string[];
  readonly coverageGaps: readonly string[];
  readonly limitations: readonly string[];
  readonly isExecutableWorkflow: false; // Strictly reference-only (Section 23)
}

export interface CapabilityConsumerBinding {
  readonly id: string;
  readonly consumerKind:
    'agent' | 'creative-workflow' | 'domain-module' | 'capability-pack' | 'evaluation-suite';
  readonly consumerId: string;
  readonly consumerLabel: string;
  readonly consumerRevisionId: string;
  readonly ownerModule: string;
  readonly workspaceId: string;
  readonly pinnedCapabilityRef: RevisionRef;
  readonly requiredModality: 'text' | 'image/png' | 'video/mp4' | 'audio/wav';
  readonly autoUpgradeAllowed: false;
}

export interface CapabilityMigrationProposal {
  readonly id: string;
  readonly consumerBindingId: string;
  readonly expectedConsumerRevisionId: string;
  readonly fromCapabilityRef: RevisionRef;
  readonly toCapabilityRef: RevisionRef;
  readonly status:
    'draft' | 'ready-for-owner-review' | 'approved-simulated' | 'stale-invalidated' | 'blocked';
  readonly blockingReasons: readonly string[];
  readonly ownerApprovalActor: string | null;
  readonly createdAt: string;
}

export interface ImportedCapabilityManifestValidation {
  readonly valid: boolean;
  readonly status: 'accepted-as-unverified-draft' | 'rejected-security-or-schema';
  readonly sanitizedCapabilityName: string | null;
  readonly strippedUnauthorizedFields: readonly string[];
  readonly rejectedResourcePaths: readonly string[];
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

export interface SkillsToolsV22ScenarioDescriptor {
  readonly id: ID;
  readonly code: string;
  readonly title: string;
  readonly focusMode: SkillsToolsWorkbenchMode;
  readonly capabilityId: string;
  readonly expectedOutcome: string;
  readonly summary: string;
}
