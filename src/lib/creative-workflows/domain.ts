// Canonical V12 Contracts for VAS Creative Workflows — Context-Aware Multi-Agent Creative Graph Studio.
// Strictly Frontend-Only. Preserves canonical ownership in AI System, Library, Pre-Production, and Studio Hub.

export type ID = string;

/**
 * Versioned reference contract (Section 14) compatible with VAS canonical production references
 * (`src/lib/types/production.ts`) while keeping optional scope metadata for cross-workspace isolation.
 */
export interface RevisionRef {
  entityId: ID;
  revisionId: ID;
  workspaceId?: ID;
  projectId?: ID;
  module?: string;
  entityType?: string;
  label?: string;
}

export type NodeCategory =
  | 'context'
  | 'agent'
  | 'skill'
  | 'model'
  | 'image'
  | 'video'
  | 'audio'
  | 'logic'
  | 'data'
  | 'evaluation'
  | 'human'
  | 'subgraph'
  | 'temporal'
  | 'artifact'
  | 'integration';

export type MediaType = 'image' | 'video' | 'audio' | 'graphics';

export type PortType =
  | 'text'
  | 'number'
  | 'boolean'
  | 'json'
  | 'image-ref'
  | 'video-ref'
  | 'audio-ref'
  | 'asset-ref'
  | 'artifact-ref'
  | 'context-ref'
  | 'temporal-ref'
  | 'proposal-ref'
  | 'approval-ref'
  | 'control';

export type RuntimeKind = 'vas-local' | 'nodetool' | 'comfyui' | 'skill-adapter' | 'external';

export type VerificationStatus =
  'fixture-only' | 'not-verified' | 'verified' | 'incompatible' | 'unavailable';

export type CapabilityTruthState =
  | 'local-calculation'
  | 'fixture-derived'
  | 'simulated-execution'
  | 'not-verified'
  | 'unavailable'
  | 'future-integration';

export type NodeLibraryTier = 'curated' | 'advanced' | 'provider-native';

export interface LicenseMetadata {
  spdxIdentifier: string;
  copyleftRisk: 'none' | 'weak' | 'strong-agpl-review' | 'unverified';
  redistributionAllowed: boolean;
  commercialOutputNotes: string;
  verifiedGate: boolean;
}

export interface PortDefinition {
  id: ID;
  name: string;
  direction: 'input' | 'output';
  type: PortType;
  required: boolean;
  cardinality: 'single' | 'multiple';
  schemaRef?: RevisionRef;
  requiresApprovedAsset?: boolean;
}

export interface ParameterFieldSchema {
  key: string;
  label: string;
  kind: 'text' | 'number' | 'boolean' | 'enum' | 'reference';
  required: boolean;
  description?: string;
  min?: number;
  max?: number;
  enumValues?: readonly string[];
  allowedEntityTypes?: readonly string[];
  defaultValue?: ParameterValue;
}

export interface ParameterSchema {
  id: ID;
  revisionId: ID;
  fields: readonly ParameterFieldSchema[];
}

export interface NodeDefinition {
  id: ID;
  versionId: ID;
  label: string;
  description: string;
  category: NodeCategory;
  tier: NodeLibraryTier;
  sourcePackage?: string;
  runtime: RuntimeKind;
  providerId?: ID;
  skillRef?: RevisionRef;
  subgraphRef?: RevisionRef;
  inputPorts: readonly PortDefinition[];
  outputPorts: readonly PortDefinition[];
  parameterSchemaRef: RevisionRef;
  capabilityIds: readonly ID[];
  requiredPermissionIds: readonly ID[];
  sideEffect: 'none' | 'read' | 'candidate-write' | 'owner-write-request';
  producesMedia?: MediaType;
  verificationStatus: VerificationStatus;
  truthState: CapabilityTruthState;
  deprecated?: boolean;
  resourceClass: 'cpu-light' | 'llm-bounded' | 'gpu-media' | 'external-bridge';
  deterministicCacheable: boolean;
  convertsFromTo?: { from: PortType; to: PortType };
  license?: LicenseMetadata;
}

export type ParameterValue =
  | { kind: 'text'; value: string }
  | { kind: 'number'; value: number }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'enum'; value: string }
  | { kind: 'reference'; value: RevisionRef };

export interface NodeParameter {
  key: string;
  value: ParameterValue;
}

export interface GraphNode {
  id: ID;
  definitionId: ID;
  definitionVersionId: ID;
  label: string;
  parameters: readonly NodeParameter[];
  contextRefs: readonly RevisionRef[];
  enabled: boolean;
  subgraphId?: ID;
}

export interface PortEndpoint {
  nodeId: ID;
  portId: ID;
}

export type EdgeKind = 'data' | 'control' | 'approval' | 'context';

export interface GraphEdge {
  id: ID;
  source: PortEndpoint;
  target: PortEndpoint;
  kind: EdgeKind;
}

export interface NodeGroup {
  id: ID;
  label: string;
  nodeIds: readonly ID[];
  collapsed: boolean;
}

export interface NodeLayout {
  nodeId: ID;
  x: number;
  y: number;
  width?: number;
  collapsed: boolean;
  groupId?: ID;
}

export interface WorkflowRevision {
  id: ID;
  workflowId: ID;
  workspaceId: ID;
  projectId: ID;
  parentRevisionId?: ID;
  schemaVersion: string;
  nodes: readonly GraphNode[];
  edges: readonly GraphEdge[];
  contextRefs: readonly RevisionRef[];
  temporalBindingIds: readonly ID[];
  policyRef: RevisionRef;
  createdAt: string;
  summary?: string;
  published?: boolean;
}

export interface GraphLayoutRevision {
  id: ID;
  workflowId: ID;
  nodeLayouts: readonly NodeLayout[];
  groups?: readonly NodeGroup[];
  viewport: {
    x: number;
    y: number;
    zoom: number;
  };
}

export type WorkflowType =
  | 'image-generation'
  | 'video-generation'
  | 'audio-generation'
  | 'voice-production'
  | 'media-enhancement'
  | 'image-transformation'
  | 'animation-preparation'
  | 'prompt-compilation'
  | 'visual-consistency-review'
  | 'motion-graphics-preparation'
  | 'artifact-packaging'
  | 'studio-handoff';

export interface WorkflowRecord {
  id: ID;
  workspaceId: ID;
  projectId: ID;
  seriesId?: ID | null;
  episodeId?: ID | null;
  name: string;
  purpose: string;
  workflowType: WorkflowType;
  currentRevisionId: ID;
  publishedRevisionId?: ID;
  currentLayoutRevisionId: ID;
  status: 'draft' | 'published' | 'archived';
  favorite: boolean;
  recipeOriginRef?: RevisionRef;
  previewKind: 'scientific-scene' | 'voice-brief' | 'motion-pack' | 'consistency-gate' | 'diagram';
  usageRefs: readonly RevisionRef[];
  updatedAt: string;
}

export interface WorkflowRecipe {
  id: ID;
  revisionId: ID;
  workspaceId: ID;
  name: string;
  description: string;
  workflowType: WorkflowType;
  requiredContextSlots: readonly ('scene' | 'shot' | 'block' | 'asset' | 'brand-policy')[];
  templateNodes: readonly GraphNode[];
  templateEdges: readonly GraphEdge[];
  defaultLayouts: readonly NodeLayout[];
  instantiatedWorkflowIds: readonly ID[];
  createdAt: string;
}

export type GraphProjectionLayer = 'intent' | 'council' | 'execution' | 'runtime' | 'artifact';
export type SemanticZoomLevel = 'overview' | 'authoring' | 'technical';

export interface SubgraphManifest {
  id: ID;
  revisionId: ID;
  label: string;
  kind: 'vas-recipe' | 'nodetool-native' | 'comfyui-native';
  nativeGraphRef?: RevisionRef;
  childSubgraphRefs?: readonly RevisionRef[];
  internalNodeIds?: readonly ID[];
  exposedInputs: readonly PortDefinition[];
  exposedOutputs: readonly PortDefinition[];
  dependencyRefs: readonly RevisionRef[];
  requiredCapabilityIds: readonly ID[];
  verificationStatus: VerificationStatus;
  license?: LicenseMetadata;
}

export interface ComfySubgraphManifest {
  id: ID;
  revisionId: ID;
  label: string;
  nativeApiGraphRef: RevisionRef;
  exposedInputMappings: readonly {
    vasPortId: ID;
    nativeNodeId: string;
    nativeInputName: string;
  }[];
  exposedOutputMappings: readonly {
    vasPortId: ID;
    nativeNodeId: string;
    nativeOutputKey: string;
  }[];
  modelRefs: readonly RevisionRef[];
  customNodeRefs: readonly RevisionRef[];
  seedSupported: boolean;
  defaultSeed?: number;
  generationSummary: string;
  executionTarget: 'local' | 'worker' | 'cloud' | 'not-configured';
  cancellationCapability: 'confirmed' | 'best-effort' | 'unsupported' | 'not-verified';
  outputMediaTypes: readonly MediaType[];
  licenseFindings: readonly string[];
  compatibilityFindings: readonly string[];
  verificationStatus: VerificationStatus;
}

export interface RuntimeCapabilityDescriptor {
  id: ID;
  revisionId: ID;
  label: string;
  runtime: RuntimeKind;
  versionLabel?: string;
  supportedNodeDefinitionIds: readonly ID[];
  supportedMediaTypes: readonly MediaType[];
  cancellationMode: 'confirmed' | 'best-effort' | 'unsupported' | 'not-verified';
  verificationStatus: VerificationStatus;
  simulation: boolean;
  notes: string;
  licenseNotice?: string;
}

export interface SkillInvocationDescriptor {
  skillId: ID;
  registryRecordId: ID;
  skillVersionId: ID;
  label: string;
  lifecycleStage: string;
  description: string;
  scriptCount: number;
  findingCount: number;
  qualityScore: number;
  inputSchemaRef: RevisionRef;
  outputSchemaRef: RevisionRef;
  requiredPermissionIds: readonly ID[];
  dependencyRefs: readonly RevisionRef[];
  verificationStatus: VerificationStatus;
  registryStatus: 'prototype' | 'verified' | 'needs-repair' | 'unknown';
}

export interface CouncilSpecialistDescriptor {
  id: ID;
  name: string;
  role:
    | 'coordinator'
    | 'architect'
    | 'critic'
    | 'visual-director'
    | 'cinematography'
    | 'continuity'
    | 'audio-director'
    | 'animation'
    | 'graph-tutor'
    | 'technical-advisor'
    | 'rights-safety'
    | 'handoff';
  tier: 'core-deterministic' | 'initial-specialist' | 'optional-specialist';
  deterministicController: boolean;
  allowedToolIds: readonly ID[];
  summary: string;
}

export interface BlackboardContextScopes {
  projectContextRefs: readonly RevisionRef[];
  taskContextSummary: string;
  sessionMemoryNotes: readonly string[];
  runMemorySummary: string;
  allowedToolContextIds: readonly ID[];
}

export interface CouncilSession {
  id: ID;
  workspaceId: ID;
  projectId: ID;
  workflowRevisionId: ID;
  goal: string;
  contextRefs: readonly RevisionRef[];
  activeSpecialistIds: readonly ID[];
  policyRef: RevisionRef;
  reviewRoundsCompleted: number;
  scopes: BlackboardContextScopes;
  learningNotes: readonly string[];
  status:
    | 'planning'
    | 'reviewing'
    | 'waiting-user'
    | 'approved'
    | 'completed'
    | 'failed'
    | 'budget-exhausted'
    | 'cancelled';
}

export interface AgentFinding {
  id: ID;
  specialistId: ID;
  proposalId: ID;
  category: 'creative' | 'technical' | 'resource' | 'rights' | 'continuity';
  severity: 'info' | 'warning' | 'blocking';
  explanation: string;
  evidenceRefs: readonly RevisionRef[];
  suggestedAction?: string;
  basis: 'simulated-agent-assessment' | 'deterministic-validation';
}

export type GraphPatchOperation =
  | {
      op: 'add-node';
      node: GraphNode;
    }
  | {
      op: 'remove-node';
      nodeId: ID;
    }
  | {
      op: 'set-parameter';
      nodeId: ID;
      parameter: NodeParameter;
    }
  | {
      op: 'set-node-enabled';
      nodeId: ID;
      enabled: boolean;
    }
  | {
      op: 'connect-edge';
      edge: GraphEdge;
    }
  | {
      op: 'disconnect-edge';
      edgeId: ID;
    };

export interface CouncilProposal {
  id: ID;
  sessionId: ID;
  title: string;
  summary: string;
  expectedBenefit: string;
  baseWorkflowRevisionId: ID;
  contextRefs: readonly RevisionRef[];
  graphPatch: readonly GraphPatchOperation[];
  findings: readonly AgentFinding[];
  alternatives: readonly {
    id: ID;
    title: string;
    rationale: string;
    tradeoff: string;
  }[];
  estimatedAdditionalModelCalls: number;
  estimatedAdditionalMediaRuns: number;
  status: 'draft' | 'validated' | 'rejected' | 'approved' | 'applied' | 'stale';
}

export interface AgentRunPolicy {
  id: ID;
  revisionId: ID;
  maxModelCalls: number;
  maxToolCalls: number;
  maxTotalTokens: number;
  maxWallTimeMs: number;
  maxCouncilReviewRounds: number;
  maxGenerationAttempts: number;
  maxConcurrentSpecialists: number;
  maxDelegationDepth: number;
  maxCostUsd?: number;
  allowedToolIds: readonly ID[];
  allowCloudExecution: boolean;
  requireApprovalForWrites: true;
  stopOnBudgetExhaustion: true;
}

export interface BudgetLedger {
  id: ID;
  revisionId: ID;
  policyRef: RevisionRef;
  llmInputTokens: number;
  llmOutputTokens: number;
  modelCalls: number;
  toolCalls: number;
  councilReviewRounds: number;
  generationAttempts: number;
  reasoningDurationMs: number;
  mediaProcessingDurationMs: number;
  estimatedProviderSpendUsd: number;
  gpuResourceClassRequired: 'none' | 'local-vram-12gb' | 'local-vram-24gb' | 'cloud-disallowed';
  exhaustedDimension?: string;
  simulation: true;
}

export type ApprovalKind = 'graph-patch' | 'execution' | 'artifact-registration';

export interface ApprovalRecord {
  id: ID;
  kind: ApprovalKind;
  workspaceId: ID;
  projectId: ID;
  subjectId: ID;
  subjectRevisionId: ID;
  contextSnapshotId: ID;
  policyRevisionId: ID;
  readinessReceiptRef?: RevisionRef;
  reviewer?: string;
  decision: 'pending' | 'approved' | 'rejected' | 'stale' | 'revoked';
  rationale?: string;
  decidedAt?: string;
  simulation: true;
}

export interface GraphFinding {
  id: ID;
  code: string;
  category:
    | 'structure'
    | 'definition'
    | 'port'
    | 'cardinality'
    | 'parameter'
    | 'cycle'
    | 'runtime'
    | 'asset'
    | 'skill'
    | 'subgraph'
    | 'policy'
    | 'rights'
    | 'budget'
    | 'context'
    | 'approval'
    | 'scope';
  severity: 'info' | 'warning' | 'blocking';
  message: string;
  constraint: string;
  nodeIds: readonly ID[];
  edgeIds: readonly ID[];
  relatedRefs: readonly RevisionRef[];
  suggestedFix?: GraphPatchOperation;
}

export interface ValidationReadinessSummary {
  structurallyValid: boolean;
  configurationValid: boolean;
  policyValid: boolean;
  localSimulationEligible: boolean;
  externallyExecutable: 'not-verified';
  blockingCount: number;
  warningCount: number;
  infoCount: number;
}

export type ExecutionScope =
  | { kind: 'entire-workflow' }
  | { kind: 'selected-branch'; targetNodeId: ID }
  | { kind: 'selected-node'; targetNodeId: ID }
  | { kind: 'selected-scene'; sceneRef: RevisionRef }
  | { kind: 'selected-shot'; shotRef: RevisionRef }
  | { kind: 'stale-branch' };

export interface ExecutionPlan {
  id: ID;
  workflowRevisionId: ID;
  workspaceId: ID;
  projectId: ID;
  scope: ExecutionScope;
  contextSnapshotId: ID;
  policyRevisionId: ID;
  runtimeCapabilityRefs: readonly RevisionRef[];
  nodeIds: readonly ID[];
  dependencyRefs: readonly RevisionRef[];
  temporalBindingIds: readonly ID[];
  estimatedBudgetRef: RevisionRef;
  requestedPermissionIds: readonly ID[];
  approvalRequirementIds: readonly ID[];
  sideEffectSummary: readonly string[];
  idempotencyKey: string;
  simulation: true;
}

export type NodeExecutionState =
  'idle' | 'ready' | 'queued' | 'running' | 'completed' | 'failed' | 'skipped' | 'cancelled';

export type FreshnessStatus = 'current' | 'stale' | 'unresolved';

export type ReviewStatus = 'not-required' | 'pending' | 'approved' | 'rejected' | 'stale';

export type WorkflowRunStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'budget-exhausted'
  | 'cancel-requested'
  | 'cancelling'
  | 'cancelled'
  | 'unknown-outcome'
  | 'completed-after-cancel';

export type ExternalJobStatus =
  'not-dispatched' | 'queued' | 'active' | 'cancel-confirmed' | 'completed' | 'failed' | 'unknown';

export type NodeVisualBadgeState =
  | 'ready'
  | 'running'
  | 'completed'
  | 'failed'
  | 'stale'
  | 'review-required'
  | 'disabled'
  | 'proposed'
  | 'unavailable';

export interface NodeAttemptRecord {
  attemptId: ID;
  runId: ID;
  nodeId: ID;
  state: NodeExecutionState;
  providerJobId?: string;
  outputCandidateIds: readonly ID[];
  errorCode?: string;
  errorMessage?: string;
  startedAt?: string;
  completedAt?: string;
}

export interface WorkflowRun {
  id: ID;
  planId: ID;
  workflowId: ID;
  workflowRevisionId: ID;
  workspaceId: ID;
  projectId: ID;
  authorizationId: ID;
  scopeLabel: string;
  status: WorkflowRunStatus;
  externalJobStatus: ExternalJobStatus;
  providerJobId?: string;
  parentRunId?: ID;
  idempotencyKey?: string;
  simulatedDurationMs: number;
  createdAt: string;
  simulation: true;
}

export type RunEvent =
  | {
      kind: 'run-started';
      runId: ID;
    }
  | {
      kind: 'node-started';
      runId: ID;
      nodeId: ID;
      attemptId: ID;
    }
  | {
      kind: 'node-completed';
      runId: ID;
      nodeId: ID;
      attemptId: ID;
      outputRefs: readonly ID[];
    }
  | {
      kind: 'node-failed';
      runId: ID;
      nodeId: ID;
      attemptId: ID;
      errorCode: string;
      message: string;
    }
  | {
      kind: 'artifact-staged';
      runId: ID;
      candidateId: ID;
    }
  | {
      kind: 'budget-exhausted';
      runId: ID;
      dimension: string;
    }
  | {
      kind: 'cancellation-requested';
      runId: ID;
    }
  | {
      kind: 'external-status-changed';
      runId: ID;
      status: ExternalJobStatus;
    }
  | {
      kind: 'run-finished';
      runId: ID;
      status: WorkflowRunStatus;
    };

export interface RunEventEnvelope {
  eventId: ID;
  sequence: number;
  timestamp: string;
  event: RunEvent;
  simulation: true;
}

export type ArtifactRef =
  | {
      kind: 'candidate';
      candidateId: ID;
      mediaType: MediaType;
      stagingRef: string;
      sizeBytes?: number;
      previewRef?: string;
    }
  | {
      kind: 'registered-asset';
      assetId: ID;
      assetVersionId: ID;
      mediaType: MediaType;
    };

export interface CreativeArtifactContext {
  workspaceId: ID;
  projectId: ID;
  workflowRevisionId: ID;
  runId: ID;
  nodeId: ID;
  attemptId: ID;
  variantId: ID;
  contextSnapshotId: ID;
  sceneRef?: RevisionRef;
  shotRef?: RevisionRef;
}

export interface CandidateEvaluationRubric {
  criterion:
    | 'scene-relevance'
    | 'intent-alignment'
    | 'continuity'
    | 'technical-suitability'
    | 'brand-compatibility'
    | 'rights-clearance';
  status: 'pass' | 'review-needed' | 'fail';
  basis: string;
}

export interface CandidateArtifactRecord {
  id: ID;
  label: string;
  branchId?: ID;
  approachTitle: string;
  artifactRef: Extract<ArtifactRef, { kind: 'candidate' }>;
  context: CreativeArtifactContext;
  parentArtifactId?: ID;
  sourceAssetRefs: readonly RevisionRef[];
  subgraphRef?: RevisionRef;
  skillRef?: RevisionRef;
  runtimeDescriptorId: ID;
  parametersSnapshot: readonly NodeParameter[];
  seed?: number;
  rightsRef?: RevisionRef;
  freshness: FreshnessStatus;
  reviewStatus: ReviewStatus;
  quarantinedLateArrival: boolean;
  reviewerNotes: string;
  rubric: readonly CandidateEvaluationRubric[];
  registeredAssetRef?: Extract<ArtifactRef, { kind: 'registered-asset' }>;
  createdAt: string;
}

export interface CreativeBranchRecord {
  id: ID;
  workflowId: ID;
  baseWorkflowRevisionId: ID;
  title: string;
  objective: string;
  sceneRef: RevisionRef;
  parameterOverrides: readonly NodeParameter[];
  candidateIds: readonly ID[];
  simulatedAttempts: number;
  simulatedMediaCostUsd: number;
}

export interface LibraryRegistrationProposal {
  id: ID;
  workspaceId: ID;
  projectId: ID;
  candidateId: ID;
  workflowRevisionId: ID;
  runId: ID;
  approvalId: ID;
  proposedDisplayName: string;
  mediaType: MediaType;
  provenanceSummary: string;
  rightsRef: RevisionRef;
  status: 'draft' | 'approved-for-registration' | 'simulated-registered' | 'rejected';
  registeredAssetRef?: Extract<ArtifactRef, { kind: 'registered-asset' }>;
  simulation: true;
}

export type TemporalTarget =
  | {
      kind: 'scene';
      sceneRef: RevisionRef;
    }
  | {
      kind: 'shot';
      shotRef: RevisionRef;
    }
  | {
      kind: 'beat';
      beatRef: RevisionRef;
    }
  | {
      kind: 'content-range';
      timelineContextRef: RevisionRef;
      startMs: number;
      endMs: number;
    };

export interface TemporalBinding {
  id: ID;
  workspaceId: ID;
  projectId: ID;
  workflowRevisionId: ID;
  nodeId?: ID;
  candidateArtifactId?: ID;
  registeredAssetRef?: Extract<ArtifactRef, { kind: 'registered-asset' }>;
  runId?: ID;
  target: TemporalTarget;
  label: string;
  status: 'current' | 'stale' | 'unresolved';
}

export interface StudioHandoffPreview {
  id: ID;
  workspaceId: ID;
  projectId: ID;
  workflowRevisionId: ID;
  targetProviderId: ID;
  targetDocumentRef?: RevisionRef;
  approvedArtifactRefs: readonly Extract<ArtifactRef, { kind: 'registered-asset' }>[];
  temporalBindingIds: readonly ID[];
  requestedOperation: 'import-media' | 'prepare-editor-package' | 'open-external-editor';
  requiredCapabilityIds: readonly ID[];
  approvalIds: readonly ID[];
  reviewNotes: string;
  blockingReasons: readonly string[];
  status: 'draft' | 'reviewed' | 'blocked' | 'simulated-accepted';
  simulation: true;
}

export interface ProductionEntityRecord {
  ref: RevisionRef;
  workspaceId: ID;
  projectId: ID;
  entityType:
    | 'scene'
    | 'shot'
    | 'block'
    | 'panel'
    | 'beat'
    | 'claim'
    | 'asset'
    | 'brand-policy'
    | 'deliverable'
    | 'timeline-context'
    | 'readiness-gate';
  title: string;
  summary: string;
  durationMs?: number;
  rightsCleared?: boolean;
  readinessApproved?: boolean;
}

export interface ApprovedArchitecturalDecision {
  id: string;
  title: string;
  direction: string;
  frontendEnforcement: string;
}

export const APPROVED_V12_ADRS: readonly ApprovedArchitecturalDecision[] = [
  {
    id: 'NT-ADR-001',
    title: 'Embedded NodeTool SDK & Kernel Boundary',
    direction: 'Embedded NodeTool SDK & Kernel as a future delegated execution foundation.',
    frontendEnforcement:
      'Represented strictly via provider-agnostic RuntimeCapabilityDescriptor mocks; zero NodeTool packages installed or executed.',
  },
  {
    id: 'NT-ADR-002',
    title: 'VAS Curated + Advanced Node Library',
    direction:
      'Curated production nodes first, with inspectable Advanced and Provider-Native tiers.',
    frontendEnforcement:
      'Smart Node Library separates VAS Curated, Advanced, Provider Native, and Recipes without granting extra permissions in Advanced mode.',
  },
  {
    id: 'NT-ADR-003',
    title: 'Central VAS AI Governance',
    direction: 'Agents, skills, models, providers, and tool permissions remain owned by AI System.',
    frontendEnforcement:
      'Model and Skill nodes reference canonical AI System descriptors; zero duplicate Model Manager or Python execution.',
  },
  {
    id: 'NT-ADR-004',
    title: 'Native ComfyUI Subgraphs',
    direction:
      'Encapsulate ComfyUI workflows as versioned native subgraphs rather than flattening.',
    frontendEnforcement:
      'ComfySubgraphManifest exposes Creative, Advanced, and Read-Only Native inspection levels without rebuilding ComfyUI.',
  },
  {
    id: 'NT-ADR-005',
    title: 'Council-First Product Priority',
    direction: 'Collaborative Creative Council experience backed by deterministic validation.',
    frontendEnforcement:
      'Deterministic Coordinator + Architect & Critic structured Blackboard and typed GraphPatch review; zero unbounded chat.',
  },
  {
    id: 'NT-ADR-006',
    title: 'Personal Private Edition',
    direction: 'Single-user local-first creative desktop focus without SaaS bloat.',
    frontendEnforcement:
      'Workspace and project isolation, explicit local approvals, and bounded budgets without enterprise multi-tenancy.',
  },
] as const;

export const CANDIDATE_NODETOOL_PACKAGES: readonly {
  packageName: string;
  role: string;
  status: 'candidate-not-installed';
  licenseReview: string;
}[] = [
  {
    packageName: '@nodetool-ai/node-sdk',
    role: 'Typed node descriptor & contract bindings (future Worker gate)',
    status: 'candidate-not-installed',
    licenseReview: 'AGPL-3.0 / upstream license verification required before installation',
  },
  {
    packageName: '@nodetool-ai/kernel',
    role: 'Low-level actor scheduling & execution runtime (future Worker gate)',
    status: 'candidate-not-installed',
    licenseReview: 'AGPL-3.0 copyleft isolation review required; process boundary alone unverified',
  },
  {
    packageName: '@nodetool-ai/workflow-runner',
    role: 'Delegated graph execution runner',
    status: 'candidate-not-installed',
    licenseReview: 'Pending future runtime feasibility & license gate',
  },
  {
    packageName: '@nodetool-ai/protocol',
    role: 'Worker IPC event protocol candidate',
    status: 'candidate-not-installed',
    licenseReview: 'Pending future runtime feasibility & license gate',
  },
  {
    packageName: '@nodetool-ai/runtime',
    role: 'Managed worker execution environment',
    status: 'candidate-not-installed',
    licenseReview: 'Pending future runtime feasibility & license gate',
  },
  {
    packageName: '@nodetool-ai/core-nodes',
    role: 'Standard media transform descriptors',
    status: 'candidate-not-installed',
    licenseReview: 'Pending future runtime feasibility & license gate',
  },
  {
    packageName: '@nodetool-ai/agents',
    role: 'Bounded delegated specialist tasks',
    status: 'candidate-not-installed',
    licenseReview: 'Pending future runtime feasibility & license gate',
  },
  {
    packageName: '@nodetool-ai/dsl',
    role: 'Declarative graph serialization helper',
    status: 'candidate-not-installed',
    licenseReview: 'Pending future runtime feasibility & license gate',
  },
] as const;

export const DEFAULT_MVP_AGENT_POLICY: AgentRunPolicy = {
  id: 'POL-CW-MVP-DEFAULT',
  revisionId: 'rev-1',
  maxModelCalls: 6,
  maxToolCalls: 12,
  maxTotalTokens: 24000,
  maxWallTimeMs: 120000,
  maxCouncilReviewRounds: 2,
  maxGenerationAttempts: 3,
  maxConcurrentSpecialists: 2,
  maxDelegationDepth: 1,
  maxCostUsd: 2.5,
  allowedToolIds: [
    'tool-context-reader',
    'tool-prompt-compiler',
    'tool-graph-patch-drafter',
    'tool-media-quality-rubric',
    'tool-rights-preflight-read',
  ],
  allowCloudExecution: false,
  requireApprovalForWrites: true,
  stopOnBudgetExhaustion: true,
};
