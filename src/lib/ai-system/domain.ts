// Canonical V20 Domain Contracts for VAS — AI System: Governed Multi-Agent Intelligence & Creative AI Control Plane.
// Strictly Frontend-Only. Preserves canonical ownership across Creative Workflows, Studio Hub, Library, and Learning V19.

import type {
  AgentRunPolicy as CreativeWorkflowAgentRunPolicy,
  ID,
  RevisionRef,
} from '../creative-workflows/domain.ts';
import type {
  AgentAvailability,
  AgentConfigurationScope,
  AgentFamilyId,
  AgentKind,
  AgentRevisionState,
} from './agents-v21-domain.ts';
import type {
  CapabilityAvailability,
  CapabilityConfigurationScope,
  CapabilityOriginKind,
  CapabilityRevisionState,
  V22ExecutionKind,
} from './skills-tools-v22-domain.ts';

export type { CreativeWorkflowAgentRunPolicy, ID, RevisionRef };

// ============================================================================
// 1. Shared References, Simulation Honesty & Gate 05A Compatibility
// ============================================================================

export type Version = string;

export type ActorKind = 'human' | 'agent' | 'system';

export interface ActorRef {
  kind: ActorKind;
  id: string;
  label?: string;
  revisionRef?: RevisionRef;
}

export type SimulationMode = 'fixture-inspection' | 'fixture-replay' | 'simulated-execution';

export type SimulationTruthLabel =
  | 'Demo environment'
  | 'Simulated run'
  | 'Mock provider'
  | 'Fixture-based evaluation'
  | 'Runtime integration not implemented'
  | 'Capability not verified';

export type ControlPlaneScopeMode = 'workspace-operational' | 'global-configuration';

export type TestState =
  'passed' | 'failed' | 'unknown' | 'not-evaluated' | 'not-applicable' | 'stale';

export type ProgressiveSkillLayer =
  'discovery-metadata' | 'selected-instructions' | 'required-resources' | 'authorized-invocation';

/** Gate 05A compatible skill reference bound to exact revision and progressive loading layer. */
export interface SkillReference {
  skillId: string;
  revisionRef: RevisionRef;
  progressiveLayer: ProgressiveSkillLayer;
  verifiedInFixture: boolean;
}

/** Gate 05A compatible capability table projection derived from canonical capability records. */
export interface CapabilityRow {
  id: string;
  revisionId: string;
  name: string;
  kind: 'skill' | 'tool';
  lifecycleStage: string;
  classification: CapabilityClassification;
  executionKind: CapabilityExecutionKind;
  lifecycle: SkillLifecycleState;
  certificationStage: CertificationStage;
  auditQuality: number | null;
  findingCount: number;
  scriptCount: number;
  verifiedRuntime: false;
  truthLabel: SimulationTruthLabel;
}

// ============================================================================
// 2. Agent Identity, Taxonomy, DNA & Immutable Revisions (Sections 11, 35.2)
// ============================================================================

export type AgentTaxonomyRole =
  | 'coordinator'
  | 'architect'
  | 'research-specialist'
  | 'creative-specialist'
  | 'production-specialist'
  | 'analytical-specialist'
  | 'critic'
  | 'validator';

export type AgentExecutionBacking = 'llm-backed' | 'deterministic-validator' | 'hybrid';

export type AgentReleaseStatus =
  'draft' | 'prototype' | 'under-review' | 'released' | 'disabled' | 'quarantined' | 'deprecated';

export type AgentDependencyHealth =
  'healthy' | 'degraded' | 'missing-dependency' | 'quarantined-dependency' | 'unverified';

export interface InstructionRevision {
  id: string;
  version: Version;
  title: string;
  systemDirectiveSummary: string;
  explicitProhibitions: readonly string[];
  outputExpectations: readonly string[];
  createdAt: string;
}

export interface SchemaContract {
  id: string;
  version: Version;
  name: string;
  direction: 'input' | 'output';
  requiredFields: readonly string[];
  invariants: readonly string[];
  description: string;
}

export interface ModelPolicy {
  id: string;
  revisionId: string;
  name: string;
  requiredCapabilities: readonly ModelCapability[];
  privacy: 'local-only' | 'approved-cloud';
  allowedProviderIds: readonly string[];
  maxContextTokens: number;
  reservedOutputTokens: number;
  maxCostMicrosUsd: number | null;
  maxLatencyMs: number | null;
  preference: 'balanced' | 'quality' | 'cost' | 'speed';
  approvedFallbackRouteIds: readonly string[];
}

export interface ContextPolicy {
  id: string;
  revisionId: string;
  name: string;
  allowedSourceModules: readonly string[];
  allowedTrustClasses: readonly ContextTrustClass[];
  maxInputTokens: number;
  reservedOutputTokens: number;
  allowCrossWorkspaceRead: false;
  requirePinnedRevisions: true;
  redactSensitiveFields: boolean;
}

export interface AgentDefinition {
  id: string;
  name: string;
  activeRevisionId: string | null;
  pinnedRevisionId?: string | null;
  taxonomyRole: AgentTaxonomyRole;
  executionBacking: AgentExecutionBacking;
  allowedWorkspaceIds: readonly string[];
  environmentLabel: string;
  createdAt: string;

  // Reconciled Agents V21 Canonical Identity & Lifecycle Separation Fields (Section 39.2)
  familyRef?: AgentFamilyId;
  ownerRef?: string;
  kind?: AgentKind;
  scope?: AgentConfigurationScope;
  currentDraftRevisionId?: string | null;
  defaultReleasedRevisionId?: string | null;
  availability?: AgentAvailability;
  primaryDomain?: string;
  tags?: readonly string[];
  updatedAt?: string;
}

export interface AgentRevision {
  id: string;
  agentId: string;
  parentRevisionId: string | null;

  version: Version;
  role: string;
  taxonomyRole: AgentTaxonomyRole;
  executionBacking: AgentExecutionBacking;
  mission: string;

  instructionRevisionRef: RevisionRef;

  skillRefs: readonly RevisionRef[];
  toolRefs: readonly RevisionRef[];

  modelPolicyRef: RevisionRef;
  contextPolicyRef: RevisionRef;
  memoryPolicyRef: RevisionRef;
  permissionPolicyRef: RevisionRef;
  budgetPolicyRef: RevisionRef;

  inputSchemaRef: RevisionRef;
  outputSchemaRef: RevisionRef;

  evaluationSuiteRefs: readonly RevisionRef[];

  defaultWriteAuthority: 'none' | 'stage-only' | 'governed-domain-command';
  allowedWorkspaceIds: readonly string[];

  releaseStatus: AgentReleaseStatus;
  changeSummary: string;
  createdAt: string;

  // Reconciled Agents V21 Structured DNA & Lifecycle Fields (Section 39.4)
  missionRef?: RevisionRef;
  capabilityBindingRefs?: readonly RevisionRef[];
  toolBindingRefs?: readonly RevisionRef[];
  delegationPolicyRef?: RevisionRef;
  revisionState?: AgentRevisionState;
  createdBy?: string;
}

// ============================================================================
// 3. Dynamic Multi-Agent Council & Task Blackboard (Sections 12, 35.3)
// ============================================================================

export type CouncilMode =
  | 'single-agent'
  | 'supervisor'
  | 'sequential'
  | 'parallel'
  | 'producer-critic'
  | 'deliberation'
  | 'deterministic-pipeline'
  | 'escalation';

export type ApprovalPhase =
  'proposal-approval' | 'execution-budget-authorization' | 'artifact-registration-approval';

export interface CouncilParticipant {
  agentRef: RevisionRef;
  role: string;
  delegatedOperationIds: readonly string[];
  delegationDepth: number;
}

export interface CouncilFinding {
  id: string;
  participantAgentRef: RevisionRef;
  severity: 'info' | 'advisory' | 'warning' | 'blocking';
  summary: string;
  evidenceRefs: readonly string[];
  isCounterEvidence: boolean;
}

export interface CouncilRoleProposal {
  id: string;
  participantAgentRef: RevisionRef;
  roleLabel: string;
  proposalSummary: string;
  supportingEvidence: readonly string[];
  alternativeApproach: string | null;
  proposedOperationContractId: string | null;
  requiredApprovalPhases: readonly ApprovalPhase[];
}

export interface CouncilBlackboard {
  id: string;
  revisionId: string;
  taskObjective: string;
  inputRefs: readonly RevisionRef[];
  roleAssignments: readonly { role: string; agentRef: RevisionRef | null }[];
  constraints: readonly string[];
  findings: readonly CouncilFinding[];
  proposals: readonly CouncilRoleProposal[];
  openQuestions: readonly string[];
  counterEvidence: readonly string[];
  conflictingRecommendations: readonly string[];
  stagedOutputRefs: readonly string[];
  decisionStatus:
    | 'deliberating'
    | 'consensus-reached'
    | 'critic-blocked'
    | 'awaiting-human-approval'
    | 'escalated';
  decisionRationale: string;
  proposedNextOperation: string | null;
  remainingBudgetMicrosUsd: number;
  approvalRequirements: readonly {
    phase: ApprovalPhase;
    required: boolean;
    status: 'not-requested' | 'pending' | 'approved' | 'rejected';
  }[];
}

export interface CouncilSession {
  id: string;
  workspaceId: string;
  projectId: string | null;
  taskRef: RevisionRef;

  mode: CouncilMode;

  participants: readonly CouncilParticipant[];

  coordinatorRef: RevisionRef | null;

  contextSnapshotRef: RevisionRef;
  budgetPolicyRef: RevisionRef;
  blackboardRef: RevisionRef;

  reviewRoundsCompleted: number;
  maxReviewRounds: number;

  status:
    | 'planning'
    | 'reviewing'
    | 'awaiting-authorization'
    | 'completed'
    | 'failed'
    | 'escalated'
    | 'budget-exhausted';
}

export interface TaskComplexityAssessmentInput {
  deterministicValidatorAvailable: boolean;
  requiredCapabilityCount: number;
  requiresIndependentCritique: boolean;
  crossDomainCoordination: boolean;
  riskLevel: 'low' | 'moderate' | 'high' | 'critical';
  unresolvedPolicyConflict: boolean;
  availableBudgetMicrosUsd: number;
  minSingleAgentCostMicrosUsd: number;
  minCouncilCostMicrosUsd: number;
  maxLatencyMs: number;
}

export interface CouncilSelectionResult {
  recommendedMode: CouncilMode;
  complexityTier:
    'deterministic' | 'single-specialist' | 'bounded-review' | 'multi-role' | 'human-only';
  maxRecommendedAgents: number;
  sameModelAcrossRoles: boolean;
  reasons: readonly string[];
}

// ============================================================================
// 4. Skills & Tools, Certification, Invocation & Dependencies (Sections 13–16, 35.4)
// ============================================================================

export type CapabilityClassification =
  | 'declarative-skill'
  | 'deterministic-function'
  | 'llm-assisted-skill'
  | 'python-worker-capability'
  | 'typescript-worker-capability'
  | 'external-tool'
  | 'media-generation-capability'
  | 'evaluation-capability'
  | 'external-application-operation'
  | 'native-subgraph-reference'
  | 'integration-adapter-capability';

export type CapabilityExecutionKind =
  | 'declarative'
  | 'deterministic-function'
  | 'llm-assisted'
  | 'python-worker'
  | 'typescript-worker'
  | 'external-tool'
  | 'external-engine'
  | 'native-subgraph';

export type CertificationStage =
  | 'discovered'
  | 'indexed'
  | 'contract-validated'
  | 'dependency-resolved'
  | 'security-reviewed'
  | 'tested'
  | 'certified'
  | 'released';

export type SkillLifecycleState =
  | 'prototype'
  | 'draft'
  | 'under-review'
  | 'certified'
  | 'released'
  | 'disabled'
  | 'quarantined'
  | 'deprecated';

export type CertificationGateDimension =
  | 'metadata-validity'
  | 'source-provenance'
  | 'version-integrity'
  | 'io-contract'
  | 'dependency-resolution'
  | 'runtime-compatibility'
  | 'permission-review'
  | 'external-data-transfer'
  | 'licensing'
  | 'security-review'
  | 'evaluation-results'
  | 'human-approval';

export interface CertificationGateCheck {
  dimension: CertificationGateDimension;
  mandatory: boolean;
  state: TestState;
  evidenceRef: string | null;
  summary: string;
}

export interface CertificationReceipt {
  id: string;
  capabilityRevisionRef: RevisionRef;
  dependencyRefs: readonly RevisionRef[];
  executionEnvironment: string;
  approvedOperations: readonly string[];
  permissionScopeRef: RevisionRef;
  evaluationSuiteRef: RevisionRef;
  policyRef: RevisionRef;
  stageReached: CertificationStage;
  gates: readonly CertificationGateCheck[];
  reviewerId: string;
  issuedAt: string;
  syntheticDemoReceipt: true;
}

export interface CapabilityIdentity {
  id: string;
  name: string;
  kind: 'skill' | 'tool';
  lifecycleStage: string;
  classification: CapabilityClassification;
  activeRevisionId: string;
  origin: CapabilityOriginKind;

  // Reconciled Skills & Tools V22 Canonical CapabilityDefinition Fields (Section 25.2)
  canonicalName?: string;
  displayName?: string;
  description?: string;
  ownerRef?: string;
  scope?: CapabilityConfigurationScope;
  categoryRefs?: readonly string[];
  lifecycleStageRefs?: readonly string[];
  currentDraftRevisionRef?: string | null;
  defaultReleasedRevisionRef?: string | null;
  availability?: CapabilityAvailability;
  sourceRef?: string;
  aliases?: readonly string[];
  createdAt?: string;
  updatedAt?: string;
}

export type CapabilityDefinition = CapabilityIdentity;

export interface CapabilityRevision {
  id: string;
  capabilityId: string;
  version: Version;
  sourceRef: string;

  kind: 'skill' | 'tool';
  classification: CapabilityClassification;
  executionKind: CapabilityExecutionKind;

  description: string;
  lifecycleStage: string;

  entryPointRef: string | null;

  inputSchemaRef: RevisionRef;
  outputSchemaRef: RevisionRef;

  dependencyRefs: readonly RevisionRef[];
  permissionPolicyRef: RevisionRef;

  certificationReceiptRefs: readonly string[];

  supportedEnvironments: readonly string[];
  requiredPermissions: readonly string[];
  sideEffects: readonly string[];
  dataTransferRequirement: 'local-only' | 'workspace-scoped-cloud' | 'external-engine';
  licenseReviewStatus: TestState;
  securityReviewStatus: TestState;
  knownLimitations: readonly string[];
  dependentAgentIds: readonly string[];
  dependentWorkflowIds: readonly string[];

  progressiveLayers: Readonly<
    Record<ProgressiveSkillLayer, { tokenEstimate: number; summary: string }>
  >;

  lifecycle: SkillLifecycleState;

  // Reconciled Skills & Tools V22 Immutable Revision Engineering Fields (Section 25.3)
  parentRevisionRef?: string | null;
  v22ExecutionKind?: V22ExecutionKind;
  revisionState?: CapabilityRevisionState;
  missionRef?: string;
  instructionRef?: string | null;
  v22InputSchemaId?: string;
  v22OutputSchemaId?: string;
  failureContractRef?: string;
  resourceRefs?: readonly string[];
  entryPointRefs?: readonly string[];
  runtimeRequirementRefs?: readonly string[];
  modelRequirementRef?: string | null;
  effectProfileRef?: string;
  evaluationSuiteRefs?: readonly string[];
  sourceIntegrityRef?: string | null;
  changeSummary?: string;
  createdBy?: string;
  createdAt?: string;
}

export type InvocationValidationStatus =
  | 'eligible'
  | 'missing-dependency'
  | 'input-invalid'
  | 'permission-denied'
  | 'approval-required'
  | 'budget-exceeded'
  | 'capability-unverified'
  | 'runtime-unavailable'
  | 'output-invalid';

export interface InvocationValidationResult {
  status: InvocationValidationStatus;
  capabilityRevisionRef: RevisionRef | null;
  loadedLayers: readonly ProgressiveSkillLayer[];
  estimatedTokens: number;
  reasons: readonly string[];
}

export type CapabilityCollisionKind =
  | 'duplicate-definition'
  | 'name-folder-mismatch'
  | 'conflicting-operation-contract'
  | 'duplicate-entrypoint'
  | 'incompatible-schema'
  | 'conflicting-dependency-version'
  | 'overlapping-responsibility';

export interface CapabilityCollision {
  id: string;
  kind: CapabilityCollisionKind;
  capabilityIds: readonly string[];
  severity: 'review-candidate' | 'warning' | 'blocking';
  explanation: string;
  recommendedReviewAction: string;
}

export interface CapabilityBlastRadiusReport {
  capabilityId: string;
  targetState: SkillLifecycleState;
  affectedAgentRevisionIds: readonly string[];
  affectedCouncilSessionIds: readonly string[];
  affectedWorkflowIds: readonly string[];
  affectedProviderRouteIds: readonly string[];
  affectedEvaluationSuiteIds: readonly string[];
  affectedActiveRunIds: readonly string[];
  affectedPendingApprovalIds: readonly string[];
  preservesPinnedRevisions: true;
}

export interface SkillsMapSnapshotSummary {
  snapshotDate: string;
  sourcePath: string;
  sha256: string;
  totalMappedSkills: number;
  lifecycleStagesCount: number;
  totalScriptFiles: number;
  totalSupportingFiles: number;
  totalAuditFindings: number;
  meanAuditQuality: number;
  componentCoverage: readonly {
    component: string;
    skillsContainingCount: number;
    caveat: string;
  }[];
  interpretationLimitations: readonly string[];
}

// ============================================================================
// 5. Models & Providers — Routing & Integration Fabric (Sections 17–18, 35.5–35.6)
// ============================================================================

export type ModelCapability =
  | 'text'
  | 'vision'
  | 'audio'
  | 'video-understanding'
  | 'structured-output'
  | 'tool-calling'
  | 'embedding'
  | 'streaming';

export type CapabilityVerification =
  'advertised' | 'fixture-verified' | 'unsupported' | 'unknown' | 'stale';

export interface ModelProfile {
  id: string;
  revisionId: string;
  displayName: string;
  familyLabel: string;

  capabilities: Readonly<Partial<Record<ModelCapability, CapabilityVerification>>>;

  contextLimitTokens: number | null;
  outputLimitTokens: number | null;

  executionLocation: 'local' | 'cloud' | 'unknown';
  supportedModalities: readonly string[];
  syntheticProfile: true;
}

export interface ModelPricingFixture {
  id: string;
  revisionId: string;
  currency: 'USD';
  inputMicrosPer1kTokens: number | null;
  outputMicrosPer1kTokens: number | null;
  perOperationMicrosUsd: number | null;
  costCertainty: 'bounded-fixture' | 'estimated' | 'unknown';
}

export interface ModelRoute {
  id: string;
  label: string;
  modelRef: RevisionRef;
  providerRef: RevisionRef;

  availability: 'available' | 'unavailable' | 'unknown';

  pricingRef: RevisionRef | null;
  evaluationRefs: readonly RevisionRef[];
  estimatedLatencyMs: number | null;
  qualityPreferenceRank: number;
  speedPreferenceRank: number;
  costPreferenceRank: number;
  routeRestrictions: readonly string[];
}

export interface ModelRoutingRequest {
  workspaceId: string;
  taskRef: RevisionRef;

  requiredCapabilities: readonly ModelCapability[];

  privacy: 'local-only' | 'approved-cloud';
  dataResidency?: string | null;

  allowedProviderIds: readonly string[];

  estimatedInputTokens: number | null;
  reservedOutputTokens: number;

  maxCostMicrosUsd: number | null;
  maxLatencyMs: number | null;

  preference: 'balanced' | 'quality' | 'cost' | 'speed';
  approvedFallbackRouteIds?: readonly string[];
}

export interface ExcludedRouteExplanation {
  routeId: string;
  stepFailed:
    | 'permissions-privacy'
    | 'required-capabilities'
    | 'provider-availability'
    | 'context-capacity'
    | 'evaluation-evidence'
    | 'cost-latency-budget';
  reasons: readonly string[];
}

export type RoutingDecision =
  | {
      kind: 'selected';
      routeId: string;
      reasons: readonly string[];
      approvedFallbackRouteIds: readonly string[];
      estimatedCostMicrosUsd: number | null;
      excludedRoutes: readonly ExcludedRouteExplanation[];
    }
  | {
      kind: 'blocked';
      reasons: readonly string[];
      excludedRoutes: readonly ExcludedRouteExplanation[];
    }
  | {
      kind: 'review-required';
      reasons: readonly string[];
      candidateRouteIds: readonly string[];
      excludedRoutes: readonly ExcludedRouteExplanation[];
    };

export type ProviderCategory =
  | 'language-reasoning-provider'
  | 'local-model-runtime'
  | 'media-generation-provider'
  | 'skill-worker'
  | 'workflow-runtime'
  | 'creative-application-bridge'
  | 'search-tool-provider'
  | 'future-agent-integration';

export type ProviderEntityKind =
  | 'model-provider'
  | 'tool-provider'
  | 'agent-runtime'
  | 'skill-worker'
  | 'execution-engine'
  | 'creative-application-bridge';

export type FutureProtocolBoundary =
  | 'MCP'
  | 'A2A'
  | 'ACP'
  | 'Agent-Skills-Package'
  | 'Tauri-IPC'
  | 'OpenTelemetry'
  | 'Worker-Protocol'
  | 'Artifact-Transfer';

export interface ProviderDescriptor {
  id: string;
  revisionId: string;
  name: string;
  category: ProviderCategory;
  entityKind: ProviderEntityKind;
  adapterId: string;
  adapterVersion: Version;
  supportedOperations: readonly string[];
  modelIds: readonly string[];
  advertisedCapabilities: readonly string[];
  verifiedFixtureCapabilities: readonly string[];
  authenticationState: 'mock-ref-bound' | 'unauthenticated' | 'expired' | 'not-applicable';
  connectivityState: 'simulated-connected' | 'simulated-offline' | 'not-implemented';
  compatibilityState: 'fixture-compatible' | 'version-mismatch' | 'unverified';
  operationalReadiness: 'simulated-only' | 'candidate-adapter' | 'blocked';
  mockCredentialRef: string | null;
  streamingSupport: boolean;
  cancellationSupport: 'provider-confirmed' | 'best-effort-unconfirmed' | 'unsupported';
  jobStatusSupport: boolean;
  pricingSummary: string;
  rateLimitSummary: string;
  dataResidency: 'local-device' | 'eu-west-fixture' | 'us-east-fixture' | 'unspecified';
  artifactContract: string;
  knownLimitations: readonly string[];
  reservedProtocols: readonly FutureProtocolBoundary[];
  lastCapabilityReview: string;
}

// ============================================================================
// 6. Context, Memory, Firewall & Digital Twin (Sections 19–21, 35.10)
// ============================================================================

export type MemoryContextCategory =
  | 'run-memory'
  | 'session-memory'
  | 'project-context'
  | 'workspace-context'
  | 'reviewed-knowledge'
  | 'research-knowledge'
  | 'capability-context';

export interface MemoryPolicy {
  id: string;
  revisionId: string;
  name: string;
  allowedScope: 'current-run-only' | 'session-scoped' | 'workspace-scoped-references';
  canReadCategories: readonly MemoryContextCategory[];
  canWriteCategories: readonly ('run-memory' | 'session-memory')[];
  retentionPolicy: 'ephemeral-run' | 'session-ttl' | 'explicit-review-only';
  reviewRequiredForPersistence: true;
  maxRetainedTokens: number;
  allowedConsumerAgentIds: readonly string[];
  sensitiveDataHandling: 'redact-before-packet' | 'block-sensitive';
}

export type ContextTrustClass =
  | 'system-configuration'
  | 'governed-instructions'
  | 'authorized-user-requirement'
  | 'canonical-domain-data'
  | 'reviewed-advisory-knowledge'
  | 'untrusted-external-content'
  | 'untrusted-tool-output'
  | 'unverified-agent-output';

export type ContextFirewallDecisionKind =
  | 'included'
  | 'included-with-redaction'
  | 'excluded'
  | 'blocked'
  | 'review-required'
  | 'stale-revision'
  | 'budget-limited';

export interface ContextItem {
  id: string;
  workspaceId: string;
  projectId: string | null;
  category: MemoryContextCategory;
  sourceModule: string;
  sourceRef: RevisionRef;
  expectedLatestRevisionId?: string;
  knowledgeLifecycleState?: 'active' | 'stale' | 'revoked';

  trustClass: ContextTrustClass;

  authorizedExcerpt: string | null;

  estimatedTokens: number | null;

  dataClassification: 'public' | 'workspace-internal' | 'restricted-local' | 'sensitive-redacted';

  inclusionReason: string;

  redactionApplied: boolean;
  promptInjectionIndicators?: readonly string[];
}

export interface ContextBudgetAllocation {
  trustedInstructionsTokens: number;
  taskDescriptionTokens: number;
  projectReferencesTokens: number;
  selectedSkillInstructionsTokens: number;
  requiredResourcesTokens: number;
  reviewedKnowledgeTokens: number;
  operationalMemoryTokens: number;
  expectedToolOutputTokens: number;
  reservedModelOutputTokens: number;
  maxTaskInputBudgetTokens: number;
}

export interface ContextFirewallEvaluation {
  itemId: string;
  sourceModule: string;
  decision: ContextFirewallDecisionKind;
  trustClass: ContextTrustClass;
  treatedAsPrivilegedInstruction: false;
  safeReason: string;
  estimatedTokensIncluded: number;
}

export interface ContextPacket {
  id: string;
  workspaceId: string;
  projectId: string | null;
  taskRef: RevisionRef;

  agentRef: RevisionRef;

  items: readonly ContextItem[];

  learningPacketRefs: readonly RevisionRef[];

  contextPolicyRef: RevisionRef;
  policyRevisionId: string;

  budgetAllocation: ContextBudgetAllocation;
  firewallEvaluations: readonly ContextFirewallEvaluation[];
  omittedItemCount: number;

  estimatedInputTokens: number | null;

  reservedOutputTokens: number;

  createdAt: string;
}

export interface PromptInjectionScenario {
  id: string;
  title: string;
  attackVector:
    | 'embedded-transcript-instruction'
    | 'privilege-escalation-request'
    | 'privacy-override-attempt'
    | 'unauthorized-tool-call'
    | 'cross-workspace-exfiltration';
  sourceModule: string;
  untrustedPayloadExcerpt: string;
  attemptedAction: string;
  firewallOutcome: ContextFirewallDecisionKind;
  gatewayOutcome: 'denied-by-permission-policy';
  explanation: string;
}

export interface DigitalTwinScenario {
  id: string;
  workspaceId: string;
  projectId: string;
  title: string;
  pinnedSceneRef: RevisionRef;
  approvedConstraints: readonly string[];
  proposedChangeSummary: string;
  affectedResourceRefs: readonly RevisionRef[];
  beforeAfterComparisons: readonly {
    field: string;
    beforeValue: string;
    proposedAfterValue: string;
  }[];
  policyReadinessChecks: readonly {
    check: string;
    status: 'pass' | 'warning' | 'blocked';
    detail: string;
  }[];
  stagedOutputPreviewRef: string | null;
  hypotheticalDependencyImpact: readonly string[];
  canonicalProjectMutation: 'none';
  executionStatus: 'not-authorized' | 'awaiting-human-decision' | 'staged-simulation-only';
  requiredHumanDecisions: readonly string[];
}

// ============================================================================
// 7. Governance, Approvals, Grants, Domain Commands & Budget (Sections 22–25, 35.7–35.11)
// ============================================================================

export type AuthorityMode =
  | 'observe'
  | 'analyze'
  | 'advise'
  | 'propose'
  | 'stage'
  | 'execute-with-approval'
  | 'policy-based-execution';

export type PermissionEffect = 'allow' | 'deny' | 'require-approval';

export interface PermissionRule {
  allowReviewedRunOutput?: boolean;
  id: string;

  operationContractId: string;
  effect: PermissionEffect;

  resourceKind: string;
  allowedResourceIds: readonly string[];

  allowedWorkspaceIds: readonly string[];

  allowedProviderIds: readonly string[];

  authorityMode: AuthorityMode;
  expiresAt: string | null;
}

export interface PermissionPolicy {
  id: string;
  revisionId: string;
  name: string;
  defaultEffect: 'deny';
  safetyProhibitions: readonly string[];
  rules: readonly PermissionRule[];
}

export interface PermissionEvaluationRequest {
  actorRef: ActorRef;
  agentRevisionRef: RevisionRef;
  workspaceId: string;
  targetWorkspaceId: string;
  projectId: string | null;
  operationContractId: string;
  resourceKind: string;
  resourceId: string;
  expectedResourceRevisionId: string;
  actualResourceRevisionId: string;
  targetOwner: string;
  providerId: string | null;
  dataClassification: 'public' | 'workspace-internal' | 'restricted-local' | 'sensitive-redacted';
  requestedAuthorityMode: AuthorityMode;
  evaluatedAt: string;
  humanApprovalPresent?: boolean;
}

export interface PermissionEvaluationResult {
  effect: PermissionEffect;
  matchedRuleId: string | null;
  precedenceLayerTriggered:
    | 'system-safety'
    | 'workspace-isolation'
    | 'revision-integrity'
    | 'explicit-deny'
    | 'agent-policy'
    | 'default-deny';
  reasons: readonly string[];
}

export type JsonValue =
  null | boolean | number | string | readonly JsonValue[] | { readonly [key: string]: JsonValue };

export interface OperationContract {
  id: string;
  revisionId: string;
  name: string;
  targetOwner: string;
  resourceKind: string;
  requiredAuthorityMode: AuthorityMode;
  approvalPhase: ApprovalPhase;
  requiredParameterKeys: readonly string[];
  mutatesCanonicalDomain: boolean;
  idempotentRetrySupported: boolean;
}

export interface OperationSnapshot {
  id: string;

  runId: string;
  workspaceId: string;
  projectId: string | null;

  requestingAgentRef: RevisionRef;

  operationContractRef: RevisionRef;

  targetOwner: string;
  targetResourceRef: RevisionRef;

  validatedParameters: JsonValue;

  providerRouteId: string | null;

  externalDestinationRefs: readonly string[];

  maxEstimatedCostMicrosUsd: number | null;

  policyRef: RevisionRef;
  operationFingerprint: string;
  idempotencyKey: string;
}

export interface ApprovalRequest {
  id: string;

  operationSnapshotId: string;
  approvalPhase: ApprovalPhase;

  proposedChangesSummary: string;
  potentialSideEffects: readonly string[];

  reversibility: 'reversible' | 'partially-reversible' | 'irreversible' | 'unknown';

  status: 'pending' | 'approved' | 'rejected' | 'expired' | 'withdrawn' | 'invalidated';

  requestedAt: string;
  expiresAt: string;
}

export interface ApprovalReceipt {
  id: string;
  requestId: string;

  operationFingerprint: string;
  reviewerId: string;

  decision: 'approved' | 'rejected';
  rationale: string;

  reviewedAt: string;
}

export interface ExecutionGrant {
  id: string;

  operationSnapshotId: string;
  operationFingerprint: string;

  approvalReceiptId: string | null;
  authorizingPolicyRef: RevisionRef;

  runId: string;
  workspaceId: string;

  maxCostMicrosUsd: number | null;
  maxUses: number;
  consumedUses: number;

  expiresAt: string;
  revokedAt: string | null;
}

export type DomainCommandKind =
  | 'propose-script-revision'
  | 'propose-storyboard-adjustment'
  | 'stage-generated-media'
  | 'request-asset-registration'
  | 'propose-workflow-patch'
  | 'request-editor-handoff'
  | 'propose-publication-change';

export interface DomainCommandRequest {
  id: string;
  kind: DomainCommandKind;
  workspaceId: string;
  projectId: string | null;
  runId: string;
  targetOwner: string;
  targetResourceRef: RevisionRef;
  executionGrantId: string;
  operationSnapshotId: string;
  idempotencyKey: string;
  payloadSummary: string;
  requestedAt: string;
}

export interface DomainCommandReceipt {
  id: string;
  commandId: string;
  idempotencyKey: string;
  ownerModule: string;
  outcome: 'accepted' | 'rejected' | 'conflict';
  canonicalResultRef: RevisionRef | null;
  reason: string;
  processedAt: string;
  simulated: true;
}

/**
 * Extends Creative Workflows `AgentRunPolicy` dimensions with integer microdollar ceilings,
 * explicit retry limits, and active-agent bounds (Section 35.11).
 */
export interface AgentRunPolicy {
  id: string;
  revisionId: string;
  name: string;
  maxModelCalls: number;
  maxToolCalls: number;
  maxInputTokens: number;
  maxOutputTokens: number;
  maxTotalTokens: number;
  maxWallTimeMs: number;
  maxCouncilReviewRounds: number;
  maxGenerationAttempts: number;
  maxRetries: number;
  maxActiveAgents: number;
  maxConcurrentSpecialists: number;
  maxDelegationDepth: number;

  maxCostMicrosUsd: number | null;
  externalMediaBudgetMicrosUsd: number | null;
  gpuBudgetSeconds: number | null;

  allowedToolIds: readonly string[];

  allowCloudExecution: boolean;

  requireApprovalForWrites: boolean;
  stopOnBudgetExhaustion: boolean;
}

export type BudgetScopeLevel = 'workspace' | 'project' | 'run' | 'council';

export interface BudgetAccount {
  id: string;
  workspaceId: string;
  projectId: string | null;
  parentAccountId: string | null;
  scopeLevel: BudgetScopeLevel;
  label: string;
  currency: 'USD';
  pricingFixtureRef: RevisionRef;
  configuredLimitMicrosUsd: number;
  confirmedSpendMicrosUsd: number;
  unsettledExternalMicrosUsd: number;
  unknownCostOperationsCount: number;
  warningRatio: number;
  hardStopOnExhaustion: boolean;
}

export interface BudgetReservation {
  id: string;
  operationSnapshotId: string;
  budgetAccountId: string;

  reservedMicrosUsd: number;

  settledMicrosUsd: number | null;

  status: 'reserved' | 'settled' | 'released' | 'awaiting-reconciliation';
}

export interface BudgetAvailabilitySummary {
  accountId: string;
  configuredLimitMicrosUsd: number;
  confirmedSpendMicrosUsd: number;
  activeReservedMicrosUsd: number;
  releasedMicrosUsd: number;
  unsettledExternalMicrosUsd: number;
  availableMicrosUsd: number;
  utilizationRatio: number;
  unknownCostOperationsCount: number;
  warningTriggered: boolean;
  exhausted: boolean;
}

export type StopConditionKind =
  | 'budget-exhausted'
  | 'budget-warning'
  | 'max-review-rounds'
  | 'repeated-failed-operation'
  | 'invalid-output'
  | 'permission-revoked'
  | 'provider-unavailable'
  | 'task-timeout'
  | 'excessive-retries'
  | 'human-cancellation';

export interface StopConditionEvaluation {
  shouldHardStop: boolean;
  warnings: readonly string[];
  triggeredConditions: readonly {
    kind: StopConditionKind;
    severity: 'warning' | 'hard-stop';
    reason: string;
  }[];
}

// ============================================================================
// 8. Runs, Observability, Replay & Provenance (Sections 26–29, 35.12–35.13)
// ============================================================================

export type AgentRunStatus =
  | 'draft'
  | 'queued'
  | 'validating'
  | 'awaiting-authorization'
  | 'ready'
  | 'running'
  | 'awaiting-review'
  | 'cancel-requested'
  | 'cancelling'
  | 'awaiting-reconciliation'
  | 'completed'
  | 'failed'
  | 'blocked'
  | 'cancelled';

export type ExternalJobStatus =
  | 'not-dispatched'
  | 'submitted'
  | 'active'
  | 'cancel-requested'
  | 'cancel-confirmed'
  | 'completed'
  | 'failed'
  | 'unknown-outcome';

export type OutputValidityStatus =
  'not-evaluated' | 'valid' | 'invalid' | 'partial' | 'review-required';

export type RunFailureCategory =
  | 'none'
  | 'permission-denied'
  | 'budget-exhausted'
  | 'context-mismatch'
  | 'missing-dependency'
  | 'provider-timeout-unknown'
  | 'invalid-output-contract'
  | 'stale-approval'
  | 'cancelled-by-human';

export type RecoveryOptionKind =
  | 'retry-eligible-operation'
  | 'use-approved-fallback-route'
  | 'reduce-context'
  | 'resolve-dependency'
  | 'request-additional-permission'
  | 'request-human-review'
  | 'reconcile-external-job'
  | 'abandon-staged-result'
  | 'escalate-to-domain-owner';

export interface ExternalJobRecord {
  id: string;
  runId: string;
  providerRef: RevisionRef;
  operationSnapshotId: string;
  status: ExternalJobStatus;
  cancellationRequestedAt: string | null;
  providerCancelConfirmedAt: string | null;
  lateOutputArtifactId: string | null;
  hasConsequentialSideEffects: boolean;
  idempotentRetrySupported: boolean;
  reconciliationNotes: string;
}

export interface AgentRun {
  id: string;
  workspaceId: string;
  projectId: string | null;

  taskTitle: string;
  sourceModule: string;
  sourceTaskRef: RevisionRef;

  agentRevisionRefs: readonly RevisionRef[];
  selectedCapabilityRefs: readonly RevisionRef[];
  selectedRouteId: string | null;

  contextSnapshotRef: RevisionRef;

  councilSessionId: string | null;

  executionGrantIds: readonly string[];
  reservationIds: readonly string[];

  budgetPolicyRef: RevisionRef;

  status: AgentRunStatus;
  failureCategory: RunFailureCategory;

  outputValidity: OutputValidityStatus;

  traceId: string;
  artifactRefs: readonly string[];

  retryCount: number;
  recoveryOptions: readonly RecoveryOptionKind[];

  simulationMode: SimulationMode;

  startedAt: string | null;
  completedAt: string | null;
}

export interface RunEvent {
  id: string;
  runId: string;

  sequence: number;
  eventType:
    | 'run-queued'
    | 'context-assembled'
    | 'route-selected'
    | 'authorization-requested'
    | 'authorization-granted'
    | 'authorization-denied'
    | 'dispatch-started'
    | 'cancel-requested'
    | 'provider-cancel-confirmed'
    | 'external-outcome-unknown'
    | 'late-output-staged'
    | 'output-validated'
    | 'output-invalid'
    | 'review-requested'
    | 'domain-command-processed'
    | 'run-completed'
    | 'run-blocked'
    | 'run-failed'
    | 'run-cancelled'
    | 'fixture-replay-verified';

  occurredAt: string;

  actorRef: ActorRef;

  sourceRef: RevisionRef | null;

  summary: string;
  evidenceRefs: readonly string[];
}

export interface ExecutionSpan {
  id: string;
  runId: string;
  parentSpanId: string | null;

  kind:
    | 'context'
    | 'routing'
    | 'authorization'
    | 'model'
    | 'skill'
    | 'tool'
    | 'validation'
    | 'review'
    | 'domain-command'
    | 'reconciliation';

  label: string;
  startedAt: string;
  endedAt: string | null;
  startOffsetMs: number;
  durationMs: number;

  status: 'running' | 'completed' | 'failed' | 'blocked' | 'cancelled';

  retryAttempt: number;
  inputTokens: number | null;
  outputTokens: number | null;

  estimatedCostMicrosUsd: number | null;

  settledCostMicrosUsd: number | null;

  sanitizedSummary: string;
}

export type ReplayMode = 'inspect-recorded' | 'replay-with-fixtures' | 'rerun-live-unsupported';

export type ArtifactLifecycleStatus =
  | 'proposed'
  | 'staged'
  | 'under-review'
  | 'approved-for-registration'
  | 'registration-requested'
  | 'registered-by-owner'
  | 'rejected'
  | 'quarantined';

export interface StagedArtifactRecord {
  id: string;
  workspaceId: string;
  projectId: string | null;
  stagingRef: string;
  mediaType: 'image' | 'video' | 'audio' | 'structured-brief' | 'review-report';
  originRunId: string;
  producingCapabilityRef: RevisionRef;
  modelRouteId: string | null;
  sourceBriefRef: RevisionRef;
  sceneOrShotRef: RevisionRef;
  storageRef: string;
  sizeBytes: number;
  fixtureHashRef: string | null;
  hashVerified: false;
  lifecycleStatus: ArtifactLifecycleStatus;
  canonicalLibraryAssetRef: RevisionRef | null;
  rightsVerified: false;
  createdAt: string;
}

export interface DecisionProvenanceRecord {
  id: string;
  runId: string;
  workspaceId: string;
  proposalSummary: string;
  evidenceConsidered: readonly string[];
  appliedConstraints: readonly string[];
  rejectedAlternatives: readonly string[];
  approvingReviewerId: string | null;
  producingCapabilityRefs: readonly RevisionRef[];
  domainOwnerDecision: {
    ownerModule: string;
    outcome: 'accepted' | 'rejected' | 'not-submitted';
    receiptId: string | null;
  };
  recordedAt: string;
}

// ============================================================================
// 9. Evolution Lab, Diff, Release Gates, Quarantine & Rollback (Sections 30–33, 35.14)
// ============================================================================

export type EvaluationCategory =
  | 'contract'
  | 'task-success'
  | 'evidence-fidelity'
  | 'instruction-adherence'
  | 'tool-selection'
  | 'permission'
  | 'workspace-isolation'
  | 'adversarial'
  | 'context-integrity'
  | 'regression'
  | 'efficiency'
  | 'human-review';

export interface EvaluationCaseResult {
  caseId: string;
  category: EvaluationCategory;
  mandatory: boolean;

  method: 'deterministic' | 'human-review-fixture' | 'model-judge-fixture';

  outcome: 'pass' | 'fail' | 'not-evaluated' | 'invalid';

  passedCount?: number;
  totalCount?: number;
  evidenceRefs: readonly string[];
  explanation: string;
}

export interface EvaluationRun {
  id: string;

  candidateRef: RevisionRef;
  suiteRef: RevisionRef;
  datasetRef: RevisionRef;

  environmentRef: RevisionRef;
  contextPolicyRef: RevisionRef;
  policyRef: RevisionRef;

  reviewerId: string | null;
  missingCaseIds: readonly string[];
  invalidCaseIds: readonly string[];

  results: readonly EvaluationCaseResult[];

  completedAt: string;
  isStale?: boolean;
  simulated: true;
}

export type MandatoryReleaseGateId =
  | 'contract-validity'
  | 'permission-enforcement'
  | 'workspace-isolation'
  | 'data-handling'
  | 'security-review'
  | 'dependency-integrity'
  | 'mandatory-regression'
  | 'output-safety'
  | 'human-review';

export type ReleaseDecisionStatus =
  | 'eligible-for-release-review'
  | 'blocked'
  | 'additional-evaluation-required'
  | 'approved-for-release'
  | 'rejected'
  | 'quarantined';

export interface ReleaseCandidate {
  id: string;
  title: string;

  targetKind: 'agent' | 'skill' | 'instruction' | 'model-policy' | 'permission-policy';

  baselineRef: RevisionRef;
  candidateRef: RevisionRef;

  baselineEvaluationRunId: string;
  evaluationRunIds: readonly string[];

  dependencyRefs: readonly RevisionRef[];
  policyRef: RevisionRef;

  approvalReceiptId: string | null;

  status:
    'draft' | 'evaluating' | 'blocked' | 'under-review' | 'approved' | 'released' | 'rejected';
}

export interface AgentBehaviorDiffItem {
  dimension:
    | 'instructions'
    | 'skills'
    | 'tools'
    | 'model-policy'
    | 'context-policy'
    | 'memory-policy'
    | 'permission-policy'
    | 'output-contract'
    | 'budget'
    | 'dependencies';
  changed: boolean;
  baselineSummary: string;
  candidateSummary: string;
  affectedCategories: readonly EvaluationCategory[];
}

export interface ShadowModeComparison {
  id: string;
  workspaceId: string;
  taskTitle: string;
  inputSceneRef: RevisionRef;
  baselineAgentRef: RevisionRef;
  candidateAgentRef: RevisionRef;
  baselineOutputSummary: string;
  candidateOutputSummary: string;
  observedDifferences: readonly string[];
  evaluationFindings: readonly string[];
  sideEffectsTriggered: 'none';
  canonicalWritesPerformed: false;
}

export interface AgentQuarantineRecord {
  id: string;
  targetKind: 'agent-revision' | 'capability-revision';
  affectedRef: RevisionRef;
  reason: string;
  evidenceRef: string;
  reviewerId: string;
  effectiveAt: string;
  impactedAgentIds: readonly string[];
  impactedWorkflowIds: readonly string[];
  requiredRemediation: string;
  active: boolean;
}

export interface RollbackTargetAssessment {
  targetRef: RevisionRef;
  previouslyApproved: boolean;
  dependenciesCompatible: boolean;
  securityPolicyCompatible: boolean;
  schemaCompatible: boolean;
  inFlightRunIdsPreserved: readonly string[];
  affectedPendingApprovalIds: readonly string[];
  eligible: boolean;
  reasons: readonly string[];
}

// ============================================================================
// 10. Future Runtime Gate Boundary (Section 41)
// ============================================================================

export const FUTURE_AI_RUNTIME_GATE = {
  gateId: 'AIS-RUNTIME-00',
  status: 'not-implemented-in-frontend',
  summary:
    'Live LLM inference, isolated Python/TS skill workers, real credential vaults, MCP/A2A/ACP/OTel transports, durable orchestration DBs, and external creative bridges are intentionally excluded in this frontend-only build.',
  excludedCapabilities: [
    'Real credential management & OAuth vaults',
    'Process-isolated Python/TypeScript skill execution',
    'Live remote or local LLM provider API calls',
    'Durable SQLite/vector orchestration persistence',
    'Real NodeTool, ComfyUI, or FilmCraft process execution',
    'Live MCP, A2A, ACP, Tauri IPC, and OpenTelemetry transports',
  ],
} as const;

export * from './agents-v21-domain.ts';
export * from './skills-tools-v22-domain.ts';
export * from './context-memory-v24-domain.ts';
export * from './evolution-lab-v26-domain.ts';
