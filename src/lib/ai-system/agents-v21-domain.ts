// Canonical V21 Domain Extensions for VAS AI System — Agents V21:
// Governed Agent Engineering, Dynamic Councils & Intelligence Lifecycle Workbench.
// Strictly Frontend-Only. Extends and reconciles AI System V20 canonical contracts without creating parallel models.

import type {
  AgentReleaseStatus,
  CouncilMode,
  ModelCapability,
  RevisionRef,
  SimulationTruthLabel,
  Version,
} from './domain.ts';

// ============================================================================
// 1. Workbench Modes, Lifecycle Separation & Taxonomy (Sections 8, 11, 32, 39.1)
// ============================================================================

export type AgentsWorkbenchMode =
  | 'registry'
  | 'architect'
  | 'relationship'
  | 'council'
  | 'compare';

export type AgentRevisionState =
  | 'draft'
  | 'prototype'
  | 'under-review'
  | 'approved'
  | 'released'
  | 'rejected'
  | 'superseded';

export type AgentAvailability =
  | 'enabled'
  | 'disabled'
  | 'quarantined'
  | 'deprecated'
  | 'retired';

export type AgentKind = 'llm-backed' | 'hybrid' | 'deterministic-validator';

export type AgentFamilyId =
  | 'coordination'
  | 'research'
  | 'creative-narrative'
  | 'production'
  | 'media'
  | 'distribution'
  | 'analytics'
  | 'knowledge'
  | 'critic-assurance'
  | 'validation-services';

export type AgentConfigurationScope =
  | { readonly kind: 'shared' }
  | { readonly kind: 'workspace'; readonly workspaceId: string };

export type AgentCreationMethod =
  | 'scratch'
  | 'role-blueprint'
  | 'capability-first'
  | 'import-manifest'
  | 'ai-assisted-draft';

export type AgentCreationState =
  | 'initial'
  | 'incomplete'
  | 'invalid'
  | 'valid-draft'
  | 'blocked-dependency'
  | 'policy-review-required'
  | 'ready-for-evaluation-request';

export const AGENT_FAMILY_LABELS: Readonly<Record<AgentFamilyId, string>> = {
  coordination: 'Coordination',
  research: 'Research',
  'creative-narrative': 'Creative & Narrative',
  production: 'Production',
  media: 'Media',
  distribution: 'Distribution',
  analytics: 'Analytics',
  knowledge: 'Knowledge',
  'critic-assurance': 'Review & Assurance',
  'validation-services': 'Validation Services',
};

/**
 * Compatibility adapter reconciling AI System V20 combined AgentReleaseStatus
 * with Agents V21 separated AgentRevisionState and AgentAvailability (Section 39.1).
 */
export function reconcileLegacyReleaseStatus(status: AgentReleaseStatus): {
  revisionState: AgentRevisionState;
  availability: AgentAvailability;
} {
  switch (status) {
    case 'draft':
      return { revisionState: 'draft', availability: 'enabled' };
    case 'prototype':
      return { revisionState: 'prototype', availability: 'enabled' };
    case 'under-review':
      return { revisionState: 'under-review', availability: 'enabled' };
    case 'released':
      return { revisionState: 'released', availability: 'enabled' };
    case 'disabled':
      return { revisionState: 'released', availability: 'disabled' };
    case 'quarantined':
      return { revisionState: 'released', availability: 'quarantined' };
    case 'deprecated':
      return { revisionState: 'superseded', availability: 'deprecated' };
  }
}

// ============================================================================
// 2. Agent DNA, Structured Mission, Instructions & Delegation Policy (Sections 12–15, 39.3)
// ============================================================================

export type AgentDnaLayerId =
  | 'identity'
  | 'mission'
  | 'behavior'
  | 'capabilities'
  | 'tools'
  | 'intelligence'
  | 'context'
  | 'memory'
  | 'authority'
  | 'collaboration'
  | 'input'
  | 'output'
  | 'execution'
  | 'reliability';

export interface AgentMission {
  id: string;
  revisionId: string;
  purpose: string;
  responsibilityIds: readonly string[];
  responsibilities: readonly string[];
  nonGoals: readonly string[];
  qualityRequirements: readonly string[];
  escalationConditions: readonly string[];
  failureBehavior: readonly string[];
  applicableDomains: readonly string[];
}

export interface AgentInstructionProfile {
  instructionRevisionRef: RevisionRef;
  taskBehaviorRules: readonly string[];
  decisionCriteria: readonly string[];
  communicationPreferences: readonly string[];
  requiredEvidenceBehavior: readonly string[];
  escalationRules: readonly string[];
  contextLimitations: readonly string[];
}

export interface DelegationPolicy {
  id: string;
  revisionId: string;
  name: string;
  allowOutboundDelegation: boolean;
  allowInboundDelegation: boolean;
  allowedTargetAgentIds: readonly string[];
  allowedCallerAgentIds: readonly string[];
  allowedReturnModes: readonly HandoffReturnMode[];
  maxDelegationDepth: number;
  prohibitRecursiveSelfDelegation: boolean;
  requireOperationGrant: boolean;
  escalationRule: string;
}

export interface RoleBlueprint {
  id: string;
  revisionId: string;
  name: string;
  familyRef: AgentFamilyId;
  kind: AgentKind;
  purposeDefault: string;
  responsibilityIds: readonly string[];
  responsibilities: readonly string[];
  nonGoals: readonly string[];
  requiredCapabilityCategories: readonly CapabilityMatrixDimension[];
  suggestedCapabilityIds: readonly string[];
  suggestedInputSchemaRef: RevisionRef;
  suggestedOutputSchemaRef: RevisionRef;
  requiredModelCapabilities: readonly ModelCapability[];
  suggestedContextSources: readonly string[];
  suggestedCouncilPatterns: readonly CouncilMode[];
  evaluationSuiteRefs: readonly RevisionRef[];
  inheritsExecutionGrants: false;
}

// ============================================================================
// 3. Capability Bindings, Non-Executable Activation Rules & Matrix (Sections 16–17, 39.5–39.6)
// ============================================================================

export type CapabilityRequirement = 'required' | 'optional';

export interface ContractFieldMapping {
  sourcePath: readonly string[];
  targetPath: readonly string[];
}

/** Declarative, non-executable activation rule contract (never uses eval or dynamic script strings). */
export interface ActivationRuleContract {
  id: string;
  revisionId: string;
  label: string;
  triggerField: string;
  operator: 'always' | 'equals' | 'includes' | 'present';
  expectedValue: string | null;
  degradeGracefullyWhenOptionalUnavailable: boolean;
}

export type CapabilityMatrixDimension =
  | 'research'
  | 'evidence-verification'
  | 'narrative'
  | 'script'
  | 'media'
  | 'production-planning'
  | 'packaging'
  | 'analytics'
  | 'experimentation'
  | 'review'
  | 'knowledge-extraction';

export interface AgentCapabilityBinding {
  id: string;
  agentRevisionId: string;
  capabilityRef: RevisionRef;
  capabilityKind: 'skill' | 'tool';
  requirement: CapabilityRequirement;
  responsibilityIds: readonly string[];
  activationRuleRef: RevisionRef | null;
  inputMappings: readonly ContractFieldMapping[];
  outputMappings: readonly ContractFieldMapping[];
  requiredOperationIds: readonly string[];
  fallbackCapabilityRef: RevisionRef | null;
  matrixDimension: CapabilityMatrixDimension;
  assignmentRole: 'primary' | 'supporting';
}

export type BindingEligibility =
  | 'eligible'
  | 'missing-reference'
  | 'revision-unresolved'
  | 'prototype'
  | 'certification-required'
  | 'dependency-blocked'
  | 'contract-incompatible'
  | 'permission-blocked'
  | 'runtime-unverified'
  | 'deprecated'
  | 'quarantined'
  | 'review-required';

export interface CapabilityBindingAssessment {
  bindingId: string;
  agentRevisionRef: RevisionRef;
  capabilityRevisionRef: RevisionRef;
  requirement: CapabilityRequirement;
  eligibility: BindingEligibility;
  degradedModePermitted: boolean;
  findings: readonly string[];
  evidenceRefs: readonly string[];
  simulated: true;
}

export type CapabilityMatrixCellState =
  | 'primary'
  | 'supporting'
  | 'not-assigned'
  | 'required-unavailable'
  | 'bound-blocked'
  | 'compatibility-unverified';

export interface CapabilityMatrixCell {
  agentId: string;
  agentRevisionId: string;
  dimension: CapabilityMatrixDimension;
  state: CapabilityMatrixCellState;
  bindingIds: readonly string[];
  capabilityRefs: readonly RevisionRef[];
  summary: string;
}

// ============================================================================
// 4. Input & Output Contracts + Reference MediaReview Contracts (Section 18)
// ============================================================================

export type MediaReviewDimension =
  | 'technical-quality'
  | 'visual-consistency'
  | 'continuity'
  | 'evidence-fidelity'
  | 'declared-rights';

export interface MediaReviewRequest {
  approvedBriefRef: RevisionRef;
  stagedArtifactRef: RevisionRef;
  relatedAssetRefs: readonly RevisionRef[];
  reviewDimensions: readonly MediaReviewDimension[];
}

export interface MediaReviewFinding {
  id: string;
  dimension: MediaReviewDimension;
  severity: 'info' | 'warning' | 'blocking';
  summary: string;
  evidenceRef: RevisionRef | null;
}

export interface MediaReviewReport {
  decision:
    | 'recommend-accept'
    | 'recommend-revision'
    | 'recommend-reject'
    | 'insufficient-evidence';
  findings: readonly MediaReviewFinding[];
  evidenceRefs: readonly RevisionRef[];
  limitations: readonly string[];
  recommendedNextAction: string | null;
}

export type ContractFieldType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'revision-ref'
  | 'revision-ref-array'
  | 'string-array'
  | 'enum'
  | 'structured-array';

export interface AgentContractSpecification {
  schemaRef: RevisionRef;
  name: string;
  direction: 'input' | 'output';
  requiredFields: readonly string[];
  optionalFields: readonly string[];
  fieldTypes: Readonly<Record<string, ContractFieldType>>;
  acceptedResourceTypes: readonly string[];
  allowedDataClassifications: readonly string[];
  requiredContextSources: readonly string[];
  preconditions: readonly string[];
  validationCriteria: readonly string[];
  knownFailureStates: readonly string[];
  intendedConsumers: readonly string[];
  canonicalOwnerModule: string;
  unsupportedConstructs: readonly string[];
}

export interface ContractValidationResult {
  status: 'valid' | 'invalid' | 'not-evaluated' | 'unsupported';
  reasons: readonly string[];
  missingRequiredFields: readonly string[];
}

// ============================================================================
// 5. Authority Envelope, Policy Proposals & Use-vs-Edit Separation (Section 21)
// ============================================================================

export type EffectiveAuthorityState =
  | 'allowed-by-policy'
  | 'requires-approval'
  | 'explicitly-denied'
  | 'not-granted'
  | 'unresolved'
  | 'stale-policy-reference'
  | 'scope-mismatch'
  | 'budget-blocked';

export interface AuthorityEnvelopeRow {
  operationId: string;
  operationLabel: string;
  targetOwner: string;
  resourceKind: string;
  configuredMaxState: EffectiveAuthorityState;
  taskEffectiveState: EffectiveAuthorityState;
  policyRef: RevisionRef;
  reason: string;
}

export interface PolicyChangeProposal {
  id: string;
  agentId: string;
  draftRevisionId: string;
  existingPolicyRef: RevisionRef;
  proposedPolicyRef: RevisionRef;
  requestedAuthorityExpansion: string;
  affectedOperationIds: readonly string[];
  requiredReviewRole: string;
  status: 'pending-governance-review' | 'blocked-hard-deny' | 'rejected';
  createdAt: string;
}

export type AgentManagementAction =
  | 'inspect-metadata'
  | 'reference-agent'
  | 'request-invocation'
  | 'edit-agent-draft'
  | 'change-policy-binding'
  | 'request-evaluation'
  | 'request-release'
  | 'request-quarantine'
  | 'request-retirement';

export type HumanOperatorRole =
  | 'creative-producer-invoker'
  | 'agent-engineer'
  | 'governance-lead'
  | 'read-only-auditor';

// ============================================================================
// 6. Council Profiles, Minimal Council Composer & Structured Handoffs (Sections 23–25, 39.8–39.11)
// ============================================================================

export interface CouncilRoleRequirement {
  id: string;
  roleId: string;
  label: string;
  required: boolean;
  responsibilityIds: readonly string[];
  requiredCapabilityIds: readonly string[];
  requiredInputSchemaRef: RevisionRef;
  expectedOutputSchemaRef: RevisionRef;
  pinnedAgentRevisionRef: RevisionRef | null;
  independenceFromRoleIds: readonly string[];
}

export interface CouncilProfile {
  id: string;
  revisionId: string;
  name: string;
  objective: string;
  applicableTaskCategories: readonly string[];
  pattern: CouncilMode;
  roleRequirements: readonly CouncilRoleRequirement[];
  maxParticipants: number;
  maxDelegationDepth: number;
  maxReviewRounds: number;
  budgetPolicyRef: RevisionRef;
  delegationPolicyRef: RevisionRef;
  aggregationContractRef: RevisionRef;
  escalationConditions: readonly string[];
  decisionOwnerRole: string;
}

export interface CouncilRoleAssignment {
  roleRequirementId: string;
  agentRevisionRef: RevisionRef;
}

export interface CouncilCandidateExclusion {
  agentId: string;
  revisionId: string;
  roleRequirementId: string;
  reasons: readonly string[];
}

export type CouncilCompositionResult =
  | {
      kind: 'eligible';
      assignments: readonly CouncilRoleAssignment[];
      omittedOptionalRoleIds: readonly string[];
      rationale: readonly string[];
    }
  | {
      kind: 'incomplete';
      unfilledRequiredRoleIds: readonly string[];
      findings: readonly string[];
    }
  | {
      kind: 'blocked';
      findings: readonly string[];
    };

export interface CouncilCompositionPreview {
  profileId: string;
  recommendedPattern: CouncilMode;
  result: CouncilCompositionResult;
  exclusions: readonly CouncilCandidateExclusion[];
  estimatedCoordinationCostMicrosUsd: number;
  remainingBudgetMicrosUsd: number;
  independenceSatisfied: boolean;
  requiresHumanEscalation: boolean;
  truthLabel: SimulationTruthLabel;
}

export type HandoffReturnMode = 'return-result' | 'transfer-control';

export interface AgentHandoff {
  id: string;
  workspaceId: string;
  projectId: string | null;
  sourceRunRef: string;
  parentTaskRef: RevisionRef;
  fromAgentRevisionRef: RevisionRef;
  toAgentRevisionRef: RevisionRef;
  objective: string;
  inputArtifactRefs: readonly RevisionRef[];
  contextSnapshotRef: RevisionRef;
  outputContractRef: RevisionRef;
  delegatedOperationIds: readonly string[];
  delegatedGrantRef: string | null;
  currentDelegationDepth: number;
  maxDelegationDepth: number;
  visitedAgentIds: readonly string[];
  budgetAllocationRef: string;
  allocatedBudgetMicrosUsd: number;
  returnMode: HandoffReturnMode;
  expiresAt: string;
  escalationConditions: readonly string[];
}

export interface HandoffValidationResult {
  valid: boolean;
  responsibilityOwnerId: string | null;
  effectiveDelegatedOperations: readonly string[];
  remainingDepth: number;
  cycleDetected: boolean;
  reasons: readonly string[];
}

// ============================================================================
// 7. Relationships, Overlap, Gaps, Collisions & Mission Linter (Sections 26–30, 39.13)
// ============================================================================

export type AgentRelationshipType =
  | 'uses-skill'
  | 'uses-tool'
  | 'delegates-to'
  | 'reviewed-by'
  | 'consumed-by'
  | 'implements-role'
  | 'depends-on-policy'
  | 'alternative-to'
  | 'conflicts-with'
  | 'supersedes';

export interface AgentRelationshipEdge {
  id: string;
  fromId: string;
  fromLabel: string;
  fromEntityKind: 'agent-revision' | 'agent' | 'council-profile';
  toId: string;
  toLabel: string;
  toEntityKind:
    | 'skill'
    | 'tool'
    | 'agent'
    | 'agent-revision'
    | 'consumer-module'
    | 'role-blueprint'
    | 'policy'
    | 'council-profile';
  relationship: AgentRelationshipType;
  derivation: 'declared' | 'inferred';
  evidenceRef: string;
  summary: string;
}

export type OverlapDimension =
  | 'mission'
  | 'capability-identity'
  | 'capability-revision'
  | 'output-contract'
  | 'consumers'
  | 'authority'
  | 'behavior';

export interface OverlapDimensionResult {
  dimension: OverlapDimension;
  comparability: 'comparable' | 'limited' | 'not-comparable';
  similarityRatio: number | null;
  numerator: number | null;
  denominator: number | null;
  methodology: string;
  sharedRefs: readonly string[];
  evidenceRefs: readonly string[];
  limitations: readonly string[];
}

export type AgentOverlapClassification =
  | 'potential-duplicate'
  | 'shared-capability-specialization'
  | 'complementary-agents'
  | 'conflicting-mission-boundaries'
  | 'equivalent-output-contract-candidate'
  | 'distinct-authority-requirements'
  | 'insufficient-comparison-evidence';

export interface AgentOverlapAssessment {
  id: string;
  leftAgentRevisionRef: RevisionRef;
  rightAgentRevisionRef: RevisionRef;
  classifications: readonly AgentOverlapClassification[];
  dimensions: readonly OverlapDimensionResult[];
  recommendations: readonly string[];
  simulated: true;
}

export type CapabilityGapClassification =
  | 'covered-by-eligible-agent'
  | 'covered-by-available-capability'
  | 'candidate-available-unverified'
  | 'partially-covered'
  | 'requires-additional-evidence'
  | 'requires-new-capability'
  | 'blocked-by-authority'
  | 'blocked-by-model-compatibility'
  | 'blocked-by-context'
  | 'outside-ai-authority';

export interface TaskCapabilityRequirementItem {
  id: string;
  requirementLabel: string;
  requiredResponsibilityId: string;
  requiredCapabilityId: string | null;
  requiredOperationId: string | null;
  requiresAuthoritativeExternalEvidence?: boolean;
  outsideAiAuthorityReason?: string;
}

export interface CapabilityGapItemAssessment {
  requirementId: string;
  requirementLabel: string;
  classification: CapabilityGapClassification;
  coveringAgentIds: readonly string[];
  candidateCapabilityIds: readonly string[];
  explanation: string;
}

export interface CapabilityGapReport {
  taskTitle: string;
  items: readonly CapabilityGapItemAssessment[];
  orderedRecommendation: {
    stepRank: 1 | 2 | 3 | 4 | 5 | 6;
    action:
      | 'reuse-existing-eligible-agent'
      | 'narrow-existing-role-profile'
      | 'bind-capability-to-draft'
      | 'compose-minimal-council'
      | 'escalate-to-human'
      | 'propose-new-agent';
    rationale: string;
  };
}

export type BoundaryCollisionDimension =
  | 'overlapping-canonical-write-targets'
  | 'conflicting-output-ownership'
  | 'competing-domain-responsibilities'
  | 'contradictory-instructions'
  | 'incompatible-authority-assumptions'
  | 'conflicting-revision-expectations'
  | 'concurrent-modification-proposals';

export interface BoundaryCollisionFinding {
  id: string;
  dimension: BoundaryCollisionDimension;
  leftAgentRevisionRef: RevisionRef;
  rightAgentRevisionRef: RevisionRef;
  canonicalOwnerModule: string;
  targetResourceRef: RevisionRef;
  severity: 'advisory' | 'review-required' | 'blocking';
  summary: string;
  resolutionRule: string;
}

export type MissionLintClassification =
  | 'deterministically-invalid'
  | 'potential-conflict'
  | 'human-review-required'
  | 'not-evaluated';

export interface MissionLintFinding {
  ruleId: string;
  field: string;
  classification: MissionLintClassification;
  message: string;
  remediation: string;
}

// ============================================================================
// 8. Readiness Passport, Diffs, Consumer Atlas, Migration, Replacement & Manifest (Sections 31–38, 39.7, 39.12, 39.14)
// ============================================================================

export type ReadinessOutcome =
  | 'pass'
  | 'warn'
  | 'fail'
  | 'unknown'
  | 'not-evaluated'
  | 'stale'
  | 'not-applicable';

export type ReadinessPurpose =
  | 'configuration'
  | 'evaluation-request'
  | 'release'
  | 'simulated-invocation';

export type ReadinessDimension =
  | 'identity'
  | 'mission'
  | 'capability'
  | 'compatibility'
  | 'authority'
  | 'contracts'
  | 'context'
  | 'dependencies'
  | 'reliability'
  | 'release';

export interface AgentReadinessCheck {
  id: string;
  dimension: ReadinessDimension;
  evidenceSource: string;
  exactRevision: string;
  mandatory: boolean;
  outcome: ReadinessOutcome;
  evidenceRefs: readonly string[];
  reason: string;
  remediation: string | null;
}

export interface AgentReadinessAssessment {
  id: string;
  agentRevisionRef: RevisionRef;
  purpose: ReadinessPurpose;
  taskRef: RevisionRef | null;
  checks: readonly AgentReadinessCheck[];
  satisfiedMandatoryCount: number;
  totalMandatoryCount: number;
  decision: 'eligible' | 'blocked' | 'review-required';
  assessedAt: string;
  simulated: true;
}

export type RevisionChangeClassification =
  | 'added'
  | 'removed'
  | 'modified'
  | 'narrowed'
  | 'expanded'
  | 'compatible'
  | 'potentially-breaking'
  | 'breaking'
  | 'compatibility-unknown'
  | 'security-sensitive';

export interface AgentRevisionDiffEntry {
  field:
    | 'mission'
    | 'responsibilities'
    | 'nonGoals'
    | 'instructions'
    | 'skillBindings'
    | 'toolBindings'
    | 'modelPolicy'
    | 'contextPolicy'
    | 'memoryPolicy'
    | 'permissionPolicy'
    | 'ioSchemas'
    | 'delegationRules'
    | 'budgetPolicy'
    | 'evaluationSuites';
  label: string;
  beforeSummary: string;
  afterSummary: string;
  changed: boolean;
  classifications: readonly RevisionChangeClassification[];
  reviewNote: string;
}

export interface AgentRevisionComparisonV21 {
  agentId: string;
  baselineRevisionId: string;
  candidateRevisionId: string;
  entries: readonly AgentRevisionDiffEntry[];
  hasBreakingChange: boolean;
  hasSecuritySensitiveChange: boolean;
  decisionSummary: string;
}

export interface AgentConsumerBinding {
  id: string;
  workspaceId: string;
  projectId: string | null;
  consumerModule: string;
  consumerLabel: string;
  consumerResourceRef: RevisionRef;
  agentRevisionRef: RevisionRef;
  requiredRoleId: string;
  expectedInputSchemaRef: RevisionRef;
  expectedOutputSchemaRef: RevisionRef;
  requiredCapabilityIds: readonly string[];
  bindingRevision: number;
  ownerActorId: string;
}

export type ConsumerImpactClassification =
  | 'compatible'
  | 'direct-impact'
  | 'transitive-dependency-impact'
  | 'potential-impact'
  | 'confirmed-compatibility-failure'
  | 'unknown-compatibility';

export interface ConsumerImpactRecord {
  consumerBindingId: string;
  consumerModule: string;
  displayLabel: string;
  pinnedRevisionId: string;
  targetRevisionId: string;
  impact: ConsumerImpactClassification;
  scopeRedacted: boolean;
  reasons: readonly string[];
}

export type MigrationOutcomeClassification =
  | 'compatible'
  | 'compatible-with-config-changes'
  | 'evaluation-required'
  | 'incompatible'
  | 'blocked-by-policy'
  | 'dependency-unavailable'
  | 'review-required';

export interface AgentMigrationProposal {
  id: string;
  consumerBindingId: string;
  expectedBindingRevision: number;
  previousAgentRevisionRef: RevisionRef;
  proposedAgentRevisionRef: RevisionRef;
  outcomeClassification: MigrationOutcomeClassification;
  compatibilityAssessmentRefs: readonly string[];
  requiredReviewRefs: readonly string[];
  status:
    | 'draft'
    | 'review-required'
    | 'blocked'
    | 'approved'
    | 'accepted-by-owner'
    | 'rejected'
    | 'stale';
  createdAt: string;
  acceptedByOwnerAt?: string | null;
  receiptId?: string | null;
}

export interface ReplacementCandidateEvaluation {
  candidateAgentId: string;
  candidateRevisionId: string;
  eligible: boolean;
  passedChecks: readonly string[];
  blockingReasons: readonly string[];
}

export interface ReplacementAdvisorAssessment {
  unavailableAgentRevisionRef: RevisionRef;
  recommendation: 'eligible-substitute-found' | 'no-eligible-replacement';
  selectedSubstituteRef: RevisionRef | null;
  candidates: readonly ReplacementCandidateEvaluation[];
  summary: string;
}

export interface AgentRetirementPlan {
  agentId: string;
  targetAvailability: 'deprecated' | 'quarantined' | 'retired';
  reason: string;
  affectedRevisionIds: readonly string[];
  activeConsumerBindingIds: readonly string[];
  affectedCouncilProfileIds: readonly string[];
  historicalRunIdsPreserved: readonly string[];
  recommendedSubstituteRef: RevisionRef | null;
  canCompleteWithoutBreakingPins: boolean;
  remediationSteps: readonly string[];
}

export type ManifestConflictMode =
  | 'create-new-draft-identity'
  | 'import-as-proposed-revision'
  | 'reject-on-conflict';

export interface AgentManifestPackage {
  manifestSchemaVersion: 'vas.agent-manifest.v1';
  exportedAt: string;
  sanitized: true;
  agentIdentity: {
    id: string;
    name: string;
    familyRef: AgentFamilyId;
    ownerRef: string;
    kind: AgentKind;
    scope: AgentConfigurationScope;
    primaryDomain: string;
    tags: readonly string[];
  };
  revision: {
    id: string;
    version: Version;
    mission: Omit<AgentMission, 'id' | 'revisionId'>;
    instructionRevisionRef: RevisionRef;
    capabilityBindings: readonly Omit<AgentCapabilityBinding, 'id' | 'agentRevisionId'>[];
    inputSchemaRef: RevisionRef;
    outputSchemaRef: RevisionRef;
    modelPolicyRef: RevisionRef;
    contextPolicyRef: RevisionRef;
    memoryPolicyRef: RevisionRef;
    permissionPolicyRef: RevisionRef;
    budgetPolicyRef: RevisionRef;
    delegationPolicyRef: RevisionRef;
    evaluationSuiteRefs: readonly RevisionRef[];
    changeSummary: string;
  };
}

export interface ManifestValidationIssue {
  code:
    | 'oversized-payload'
    | 'invalid-json'
    | 'unsupported-schema-version'
    | 'missing-required-field'
    | 'prohibited-secret-or-credential'
    | 'prohibited-executable-content'
    | 'prohibited-permission-grant'
    | 'unverified-certification-claim'
    | 'duplicate-identity'
    | 'duplicate-revision'
    | 'missing-reference'
    | 'unauthorized-workspace';
  severity: 'blocking' | 'downgraded-to-draft-warning';
  field: string;
  message: string;
}

export interface ManifestImportValidationResult {
  acceptedAsDraft: boolean;
  parsedManifest: AgentManifestPackage | null;
  issues: readonly ManifestValidationIssue[];
  unresolvedRefs: readonly string[];
  strippedPrivilegeClaims: readonly string[];
}
